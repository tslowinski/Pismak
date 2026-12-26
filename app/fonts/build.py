"""Build and validate OpenType fonts from vector outlines in a browser worker."""

import io
import re
import unicodedata as ud
from binascii import crc32
from collections import defaultdict

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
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


def features(groups, cmap, metrics, profiles, kern):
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
    if kern:
        pairs = []
        # Include diacritics while measuring the actual accented outlines.
        # Uwzględnij litery diakrytyczne, mierząc ich rzeczywiste kontury.
        def matching(letters):
            return [
                c for c in groups
                if len(c) == 1 and ud.normalize("NFD", c)[0] in letters
            ]

        for a in matching("ATVWYFLPrvwyŁ"):
            for b in matching('AVWTYoaeu.,"„”'):
                for left in groups.get(a, []):
                    for right in groups.get(b, []):
                        gaps = [
                            metrics[left][0] - x[1] + profiles[right][y][0]
                            for y, x in profiles[left].items()
                            if y in profiles[right]
                        ]
                        if gaps:
                            delta = min(0, max(-130, 75 - min(gaps)))
                            if delta:
                                pairs.append(f"pos {left} {right} {delta};")
        if pairs:
            rules.append("feature kern { " + " ".join(pairs) + " } kern;")
    return "\n".join(rules)


def build(payload, fmt="ttf"):
    options = payload["options"]
    cff = fmt == "otf"
    fb = FontBuilder(1000, isTTF=not cff)
    cmap = {32: "space", 160: "space"}
    metrics = {".notdef": (500, 0), "space": (int(options.get("space", 330)), 0)}
    paths = {".notdef": [], "space": []}
    profiles = {}
    groups = defaultdict(list)
    for i, item in enumerate(payload["glyphs"]):
        key = ud.normalize("NFC", item["char"])
        lines = item["paths"]
        if not lines:
            continue
        name = f"g{i}"
        symbol = {"fi": "ﬁ", "fl": "ﬂ", "ff": "ﬀ", "ffi": "ﬃ", "ffl": "ﬄ"}.get(key, key)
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
        metrics[name] = (max(80, high - low + 2 * pad), bearing)
        paths[name] = [[(x - low + pad, y) for x, y in line] for line in lines]
        rows = defaultdict(list)
        # Sample long segments as well as vertices / Uwzględnij też długie odcinki.
        for line in lines:
            for (x, y), (x2, y2) in zip(line, line[1:] + line[:1]):
                steps = 1 + abs(y2 - y) // 24
                for j in range(steps):
                    row = (y + (y2 - y) * j // steps) // 48
                    rows[row].append(x + (x2 - x) * j // steps - low + pad)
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
    rules = features(groups, cmap, metrics, profiles, options.get("kern", True))
    if rules:
        addOpenTypeFeaturesFromString(fb.font, rules)
    fb.font.flavor = fmt if fmt in ("woff", "woff2") else None
    data = io.BytesIO()
    fb.save(data)
    with TTFont(data, checkChecksums=2) as test:
        if test.getBestCmap() != cmap or len(test.getGlyphOrder()) != len(metrics):
            raise ValueError("cmap")
        for tag in ("name", "hmtx", "CFF " if cff else "glyf"):
            test[tag]
    return data.getvalue()
