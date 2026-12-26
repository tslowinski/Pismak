"""Build and validate OpenType fonts from vector outlines in a browser worker."""

import io
import re
import unicodedata as ud
from binascii import crc32
from collections import defaultdict

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.otlLib.builder import buildLookup, buildPairPosGlyphsSubtable, buildValue
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont


def postscript_name(family):
    """Keep PostScript names ASCII and distinguish families after transliteration."""
    base = re.sub("[^a-zA-Z0-9]", "", ud.normalize("NFKD", family)) or "Pismak"
    suffix = "-Regular"
    if base != family or len(base + suffix) > 63:
        # A short, stable discriminator for names such as Łukasz and ukasz.
        suffix = f"-{crc32(family.encode('utf-8')):08X}{suffix}"
    return base[: 63 - len(suffix)] + suffix


def midpoint(a, b):
    return tuple(round((i + j) / 2) for i, j in zip(a, b))


def outline(paths, cff, width):
    pen = T2CharStringPen(width, None) if cff else TTGlyphPen(None)
    for points in paths:
        pen.moveTo(midpoint(points[-1], points[0]))
        for i, point in enumerate(points):
            pen.qCurveTo(tuple(point), midpoint(point, points[(i + 1) % len(points)]))
        pen.closePath()
    return pen.getCharString() if cff else pen.glyph()


def substitutions(groups, cmap, cycle_forms=True):
    rules = []
    liga = []
    for key, names in groups.items():
        if len(key) > 1 and all(ord(c) in cmap for c in key):
            liga.append(f"sub {' '.join(cmap[ord(c)] for c in key)} by {names[0]};")
    if liga:
        rules.append("feature liga { " + " ".join(liga) + " } liga;")
    alternates = {k: v for k, v in groups.items() if len(v) > 1}
    if alternates:
        rules.append(
            "feature salt { "
            + " ".join(
                f"sub {v[0]} from [{' '.join(v[1:])}];" for v in alternates.values()
            )
            + " } salt;"
        )
        if not cycle_forms:
            return "\n".join(rules)
        # EN: Cycle the available forms in runs of handwritten letters.
        # PL: Dobieraj kolejne dostępne warianty w ciągach liter.
        cycle = []
        for i in range(5):
            current = [v[i] for v in alternates.values() if len(v) > i]
            if not current:
                break
            rules.append(f"@prev{i} = [{' '.join(current)}];")
            base = [v[0] for v in alternates.values() if (i + 1) % len(v)]
            next_form = [
                v[(i + 1) % len(v)] for v in alternates.values() if (i + 1) % len(v)
            ]
            if base:
                cycle.append(
                    f"sub @prev{i} [{' '.join(base)}]' by [{' '.join(next_form)}];"
                )
        rules.append("feature calt { " + " ".join(cycle) + " } calt;")
    return "\n".join(rules)


def kern_pairs(groups, metrics, profiles, automatic, overrides):
    """Manual pairs override the measured value, including explicit zero."""
    def matching(letters):
        return [
            c for c in groups
            if len(c) == 1 and ud.normalize("NFD", c)[0] in letters
        ]

    pairs = defaultdict(dict)
    if automatic:
        candidates = matching('AVWTYoaeu.,"„”')
        for a in matching("ATVWYFLPrvwyŁ"):
            for b in candidates:
                if a + b in overrides:
                    continue
                for left in groups[a]:
                    for right in groups[b]:
                        other = profiles[right]
                        gaps = [
                            metrics[left][0] - x[1] + other[y][0]
                            for y, x in profiles[left].items() if y in other
                        ]
                        if gaps:
                            delta = min(0, max(-130, 75 - min(gaps)))
                            if delta:
                                pairs[left][right] = delta
    for (a, b), delta in overrides.items():
        if delta:
            for left in groups.get(a, ()):
                for right in groups.get(b, ()):
                    pairs[left][right] = delta
    return pairs


def layout(font, rules, pairs):
    if not pairs:
        if rules:
            addOpenTypeFeaturesFromString(font, rules)
        return
    # Register kern with the same default script as GSUB. Only this feature
    # creates GPOS. Populate its lookup directly instead of parsing each pair.
    first = next(iter(pairs))
    second = next(iter(pairs[first]))
    seed = f"feature kern {{ pos {first} {second} {pairs[first][second]}; }} kern;"
    addOpenTypeFeaturesFromString(font, rules + "\n" + seed)
    glyph_map = font.getReverseGlyphMap()
    subtables = []
    values = {}
    batch = {}
    budget = 0

    def flush():
        subtables.append(buildPairPosGlyphsSubtable(batch, glyph_map, 4, 0))
        batch.clear()

    # Each record uses four bytes. Keep whole rows together, with room for
    # coverage and 16-bit offsets. Use 32-bit extension offsets between chunks.
    for left, row in pairs.items():
        row_bytes = 4 * len(row) + 10
        if batch and budget + row_bytes > 58000:
            flush()
            budget = 0
        budget += row_bytes
        for right, delta in row.items():
            if delta not in values:
                values[delta] = (buildValue({"XAdvance": delta}), None)
            batch[left, right] = values[delta]
    flush()
    lookups = font["GPOS"].table.LookupList
    lookups.Lookup[0] = buildLookup(
        subtables, table="GPOS", extension=len(subtables) > 1
    )


def build(payload, fmt="ttf"):
    options = payload["options"]
    cff = fmt == "otf"
    fb = FontBuilder(1000, isTTF=not cff)
    cmap = {32: "space", 160: "space"}
    metrics = {".notdef": (500, 0), "space": (int(options.get("space", 330)), 0)}
    paths = {".notdef": [], "space": []}
    profiles = {}
    groups = defaultdict(list)
    preferred = options.get("defaultForm", "auto")
    for i, item in enumerate(payload["glyphs"]):
        key = ud.normalize("NFC", item["char"])
        lines = item["paths"]
        if not lines:
            continue
        name = f"g{i}"
        symbol = {"fi": "ﬁ", "fl": "ﬂ", "ff": "ﬀ", "ffi": "ﬃ", "ffl": "ﬄ"}.get(key, key)
        # Select by sheet slot, even with holes in the set of ready forms.
        # Numer wariantu na arkuszu pozostaje stały mimo brakujących próbek.
        if preferred != "auto" and str(item.get("variant", -1) + 1) == preferred:
            groups[key].insert(0, name)
            if len(symbol) == 1:
                cmap[ord(symbol)] = name
        else:
            if len(symbol) == 1:
                cmap.setdefault(ord(symbol), name)
            groups[key].append(name)
        coordinates = [pt for line in lines for pt in line]
        low, high = min(p[0] for p in coordinates), max(p[0] for p in coordinates)
        pad = int(options.get("spacing", 55))
        bearing = pad
        if options.get("join") and key.islower() and high - low >= 80:
            pad = 22
            bearing = -6  # Each connector extends beyond the advance by six units.
            # EN: Extend the lower strokes to a common joining point.
            # PL: Łącz dolne kreski na wspólnej wysokości.
            lines = list(lines)
            for sign, edge in [(-1, low), (1, high)]:
                x, y = min(
                    coordinates,
                    key=lambda pt: abs(pt[0] - edge) + abs(pt[1] - 80) * 1.3,
                )
                end = edge + sign * (pad + 6)
                connector = [(x, y - 14), (x, y + 14), (end, 94), (end, 66)]
                lines.append(connector if sign > 0 else connector[::-1])
        # Side-bearing corrections are relative to the global or joined spacing.
        # Korekty odsadek są względne wobec odstępów globalnych lub połączeń.
        adjustments = item.get("metrics", {})
        left = adjustments.get("lsb", 0)
        right = adjustments.get("rsb", 0)
        advance = max(80, high - low + 2 * pad + left + right)
        metrics[name] = (advance, bearing + left)
        origin = low - pad - left
        paths[name] = [[(x - origin, y) for x, y in line] for line in lines]
        rows = defaultdict(list)
        # Sample long segments as well as vertices / Uwzględnij też długie odcinki.
        for line in lines:
            for (x, y), (x2, y2) in zip(line, line[1:] + line[:1]):
                steps = 1 + abs(y2 - y) // 24
                for j in range(steps):
                    row = (y + (y2 - y) * j // steps) // 48
                    rows[row].append(x + (x2 - x) * j // steps - origin)
        profiles[name] = {y: (min(row), max(row)) for y, row in rows.items()}
    if not groups:
        raise ValueError("empty")
    fb.setupGlyphOrder(list(metrics))
    fb.setupCharacterMap(cmap)
    pens = {n: outline(p, cff, metrics[n][0]) for n, p in paths.items()}
    family = options.get("name", "").strip()[:48] or "Pismak"
    ps = postscript_name(family)
    if cff:
        fb.setupCFF(
            ps, {"FullName": family.encode("ascii", "ignore").decode() or ps}, pens, {}
        )
    else:
        fb.setupGlyf(pens)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=950, descent=-350)
    fb.setupNameTable(
        {
            "familyName": family,
            "styleName": "Regular",
            "fullName": family,
            "psName": ps,
            "designer": options.get("author", ""),
            "licenseDescription": options.get("license", ""),
            "copyright": options.get("copyright", ""),
            "version": "Version " + options.get("version", "1.000"),
        }
    )
    fb.setupOS2(
        sTypoAscender=950, sTypoDescender=-350, usWinAscent=1100, usWinDescent=450
    )
    if re.fullmatch(r"\d{1,4}(?:\.\d{1,4})?", options.get("version", "")):
        fb.font["head"].fontRevision = float(options["version"])
    fb.setupPost()
    pairs = kern_pairs(
        groups, metrics, profiles, options.get("kern", True), payload.get("kerning", {})
    )
    layout(fb.font, substitutions(groups, cmap, preferred == "auto"), pairs)
    return serialize(fb.font, fmt)


def webfont(source, fmt):
    """Wrap the exact preview TTF without redoing layout or outline tracing."""
    if fmt not in ("woff", "woff2"):
        raise ValueError("format")
    with TTFont(io.BytesIO(source), recalcTimestamp=False) as font:
        if font.flavor or "glyf" not in font:
            raise ValueError("source")
        return serialize(font, fmt)


def serialize(font, fmt):
    cmap = font.getBestCmap()
    order = font.getGlyphOrder()
    font.flavor = fmt if fmt in ("woff", "woff2") else None
    data = io.BytesIO()
    font.save(data)
    with TTFont(data, checkChecksums=2) as test:
        if test.getBestCmap() != cmap or test.getGlyphOrder() != order:
            raise ValueError("cmap")
        for tag in ("name", "hmtx", "CFF " if fmt == "otf" else "glyf"):
            test[tag]
    return data.getvalue()
