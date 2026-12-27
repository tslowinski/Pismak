"""Regression checks for a rebuild while an older launcher is serving files."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from scripts.release import package


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        self.output = root / "release"
        self.site = root / "site"
        self.site.mkdir()
        self.paths = ["/index.html", "/en.html", "/LICENSE.txt", "/notices.txt", "/Pismak-PL.pdf"]
        for path in self.paths + ["/sw.js"]:
            (self.site / path[1:]).write_bytes(b"first")
        self.build()

    def build(self):
        package(self.site, "test", self.paths, self.output)

    def test_bad_build_leaves_previous_files_intact(self):
        original = {f.name: f.read_bytes() for f in self.output.iterdir()}
        self.assertEqual(len(original), 3)
        (self.site / "en.html").unlink()
        with self.assertRaises(RuntimeError):
            self.build()
        self.assertEqual(original, {f.name: f.read_bytes() for f in self.output.iterdir()})

    @unittest.skipIf(os.name == "nt", "Windows can lock an open executable")
    def test_old_launcher_remains_readable(self):
        launcher = self.output / "Pismak-test.pyz"
        with ZipFile(launcher) as old:
            (self.site / "index.html").write_bytes(b"new content")
            self.build()
            self.assertEqual(old.read("web/index.html"), b"first")
            with ZipFile(launcher) as new:
                self.assertEqual(new.read("web/index.html"), b"new content")
