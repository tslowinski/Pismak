import io
import unittest

from fontTools.ttLib import TTFont

from app.fonts.build import build


class Fonts(unittest.TestCase):
    def test_formats(self):
        for fmt in ("ttf", "otf", "woff"):
            data = build(
                {
                    "options": {"name": "Ół", "author": "Łukasz"},
                    "glyphs": [
                        {
                            "char": char,
                            "paths": [[[0, 0], [0, 450], [250, 450], [250, 0]]],
                        }
                        for char in ["A", "A", "V", "i", "f", "fi", "n\u0301", "😀"]
                    ],
                },
                fmt,
            )
            font = TTFont(io.BytesIO(data))
            self.assertIn(ord("ń"), font.getBestCmap())
            self.assertIn(ord("😀"), font.getBestCmap())
            self.assertIn("GSUB", font)
            self.assertIn("GPOS", font)
            self.assertEqual(font["name"].getDebugName(1), "Ół")
            self.assertEqual("CFF " in font, fmt == "otf")
            self.assertEqual(font.flavor == "woff", fmt == "woff")

    def test_blank(self):
        with self.assertRaises(ValueError):
            build({"options": {}, "glyphs": []})

    def test_variant_groups_and_ligatures(self):
        glyphs = []
        for char, variants in (("a", 5), ("b", 2), ("ffi", 3), ("f", 1), ("i", 1)):
            for offset in range(variants):
                glyphs.append(
                    {
                        "char": char,
                        "paths": [[[0, 0], [0, 420], [300 + offset, 420], [300, 0]]],
                    }
                )
        for fmt in ("ttf", "otf"):
            font = TTFont(
                io.BytesIO(
                    build(
                        {"options": {"join": True, "version": "2.1"}, "glyphs": glyphs},
                        fmt,
                    )
                )
            )
            self.assertIn(0xFB03, font.getBestCmap())
            self.assertEqual(len(font.getGlyphOrder()), 14)
            self.assertEqual(
                {r.FeatureTag for r in font["GSUB"].table.FeatureList.FeatureRecord},
                {"calt", "salt", "liga"},
            )
            self.assertAlmostEqual(font["head"].fontRevision, 2.1, places=4)

    def test_fixed_variant_preserves_other_forms_and_ligatures(self):
        glyphs = [
            {"char": ch, "variant": slot, "paths": [[[0, 0], [0, 420], [width, 0]]]}
            for ch, slot, width in (
                ("ą", 0, 200), ("ą", 2, 400), ("Ż", 1, 150),
                ("f", 0, 160), ("i", 0, 100), ("fi", 0, 300), ("fi", 2, 360)
            )
        ]
        for fmt in ("ttf", "otf", "woff"):
            for slot, widths in (("3", (400, 150, 360)), ("2", (200, 150, 300))):
                payload = {"options": {"defaultForm": slot, "spacing": 0}, "glyphs": glyphs}
                font = TTFont(io.BytesIO(build(payload, fmt)))
                self.assertEqual(len(font.getGlyphOrder()), 9)
                self.assertEqual(
                    tuple(font["hmtx"][font.getBestCmap()[ord(c)]][0] for c in "ąŻﬁ"),
                    widths,
                )
                self.assertEqual(
                    {r.FeatureTag for r in font["GSUB"].table.FeatureList.FeatureRecord},
                    {"salt", "liga"},
                )

    def test_accented_kerning(self):
        glyphs = [
            {"char": c, "paths": [[[0, 0], [0, h], [300, h], [300, 0]]]}
            for c, h in [("Ł", 610), ("ą", 420)]
        ]
        for kern in (True, False):
            data = build({"options": {"kern": kern}, "glyphs": glyphs})
            font = TTFont(io.BytesIO(data))
            self.assertEqual("GPOS" in font, kern)

    def test_postscript_names_are_distinct_and_portable(self):
        names = ["Pismak", "Мій шрифт", "Власне письмо", "Łukasz", "ukasz", "ﬃ" * 48]
        expected = {}
        for fmt in ("ttf", "otf", "woff"):
            for name in names:
                glyph = {"char": "Ą", "paths": [[[0, 0], [0, 500], [200, 500]]]}
                data = build({"options": {"name": name}, "glyphs": [glyph]}, fmt)
                with TTFont(io.BytesIO(data)) as font:
                    ps = font["name"].getDebugName(6)
                    self.assertRegex(ps, r"^[A-Za-z0-9-]{1,63}$")
                    self.assertEqual(ps, expected.setdefault(name, ps))
                    self.assertEqual(font["name"].getDebugName(1), name)
                    if fmt == "otf":
                        self.assertEqual(font["CFF "].cff.fontNames[0], ps)
        self.assertEqual(expected["Pismak"], "Pismak-Regular")
        self.assertEqual(len(set(expected.values())), len(names))

    def test_join_metrics_match_the_outline(self):
        for fmt in ("ttf", "otf", "woff"):
            for join in (True, False):
                data = build({
                    "options": {"join": join},
                    "glyphs": [
                        {"char": "a", "paths": [[[20, 0], [20, 550], [390, 550], [390, 0]]]}
                    ],
                }, fmt)
                with TTFont(io.BytesIO(data)) as font:
                    glyph = font.getBestCmap()[ord("a")]
                    advance, bearing = font["hmtx"][glyph]
                    self.assertEqual(bearing, font["head"].xMin)
                    self.assertEqual(advance - font["head"].xMax, bearing)
                    self.assertEqual(bearing, -6 if join else 55)

    def test_independent_bearings_across_formats_and_variants(self):
        for fmt in ("ttf", "otf", "woff"):
            for join in (True, False):
                paths = [[[20, 0], [20, 550], [390, 550], [390, 0]]]
                data = build({
                    "options": {"join": join},
                    "glyphs": [
                        {"char": "a", "paths": paths},
                        {"char": "a", "paths": paths, "metrics": {"lsb": -35, "rsb": 70}},
                    ],
                }, fmt)
                with TTFont(io.BytesIO(data)) as font:
                    base, adjusted = font.getGlyphOrder()[-2:]
                    advance, bearing = font["hmtx"][base]
                    self.assertEqual(font["hmtx"][adjusted], (advance + 35, bearing - 35))
                    self.assertEqual(font["head"].xMin, bearing - 35)

    def test_explicit_kerning_overrides_zero_and_large_lookups(self):
        def read_pairs(font):
            pairs = {}
            for lookup in font["GPOS"].table.LookupList.Lookup:
                for sub in lookup.SubTable:
                    table = getattr(sub, "ExtSubTable", sub)
                    for left, row in zip(table.Coverage.glyphs, table.PairSet, strict=True):
                        for rec in row.PairValueRecord:
                            key = (left, rec.SecondGlyph)
                            self.assertNotIn(key, pairs)
                            pairs[key] = rec.Value1.XAdvance
            return pairs

        def glyph(char):
            return {"char": char, "paths": [[[0, 0], [0, 400], [300, 400], [300, 0]]]}

        for fmt in ("ttf", "otf", "woff"):
            for auto in (False, True):
                payload = {
                    "options": {"kern": auto},
                    "kerning": {"AV": 0, "Żą": -75, "Я💧": 125, "xx": 150},
                    "glyphs": [glyph(c) for c in "AVŻŻąąЯ💧"],
                }
                with TTFont(io.BytesIO(build(payload, fmt))) as font:
                    pairs = read_pairs(font)
                    self.assertNotIn(("g0", "g1"), pairs)
                    for left in ["g2", "g3"]:
                        for right in ["g4", "g5"]:
                            self.assertEqual(pairs[left, right], -75)
                    self.assertEqual(pairs["g6", "g7"], 125)
                    self.assertEqual(("g1", "g0") in pairs, auto)

        # 160 variants of accented capitals produce more than 64 KiB of positioning data.
        letters = "AÁÂÃÄÅĀĂĄǍẠẢẤẦẨẪẬẮẰẲẴẶVWYŴẀẂẄÝŶỲ"
        glyphs = [glyph(char) for char in letters for _ in range(5)]
        with TTFont(io.BytesIO(build({"options": {}, "glyphs": glyphs}))) as font:
            pairs = read_pairs(font)
            self.assertEqual(len(pairs), len(glyphs)**2)
            self.assertEqual(set(pairs.values()), {-35})
            self.assertEqual(font["GPOS"].table.LookupList.Lookup[0].LookupType, 9)
