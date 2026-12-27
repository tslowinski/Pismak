"""Regression checks for the portable launcher and repeatable packaging."""

import os
import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from scripts import portable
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

    def test_streams_assets_in_chunks_and_skips_body_on_head(self):
        payload = bytes(range(256)) * 2049
        (self.site / "Pismak-PL.pdf").write_bytes(payload)
        self.build()
        with ZipFile(self.output / "Pismak-test.pyz") as bundle:
            path = "/Pismak-PL.pdf"
            info = bundle.getinfo("web" + path)
            handler = portable.Handler.__new__(portable.Handler)
            handler.path = path
            handler.headers = {"Host": "127.0.0.1:8765"}
            handler.request_version = "HTTP/1.1"
            handler.requestline = "GET /Pismak-PL.pdf HTTP/1.1"
            with patch.multiple(portable, create=True, bundle=bundle, assets={path: info},
                                headers={}, address=handler.headers["Host"]):
                for command in ["GET", "HEAD"]:
                    handler.command = command
                    handler.wfile = BytesIO()
                    with patch.object(handler.wfile, "write", wraps=handler.wfile.write) as write:
                        handler.do_GET()
                        self.assertLessEqual(max(len(call.args[0]) for call in write.call_args_list), 65536)
                    header, body = handler.wfile.getvalue().split(b"\r\n\r\n", 1)
                    self.assertIn(f"Content-Length: {len(payload)}".encode(), header)
                    self.assertEqual(body, payload if command == "GET" else b"")

    def test_interrupted_download_only_silences_transport_errors(self):
        handler = portable.Handler.__new__(portable.Handler)
        for error in (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            handler.close_connection = False
            with patch.object(handler, "handle_one_request", side_effect=error):
                handler.handle()
            self.assertTrue(handler.close_connection)
        with patch.object(handler, "handle_one_request", side_effect=OSError("read failed")):
            with self.assertRaisesRegex(OSError, "read failed"):
                handler.handle()
