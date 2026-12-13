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

    def test_accented_kerning(self):
        glyphs = [
            {"char": c, "paths": [[[0, 0], [0, h], [300, h], [300, 0]]]}
            for c, h in [("Ł", 610), ("ą", 420)]
        ]
        for kern in (True, False):
            data = build({"options": {"kern": kern}, "glyphs": glyphs})
            font = TTFont(io.BytesIO(data))
            self.assertEqual("GPOS" in font, kern)
