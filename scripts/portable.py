"""Loopback-only launcher for a self-contained Pismak zipapp."""

import argparse
import json
import shutil
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

TYPES = {
    ".js": "text/javascript", ".mjs": "text/javascript",
    ".wasm": "application/wasm", ".webmanifest": "application/manifest+json",
    ".gz": "application/gzip", ".py": "text/plain", ".ttf": "font/ttf",
    ".html": "text/html; charset=utf-8", ".css": "text/css",
    ".txt": "text/plain; charset=utf-8", ".json": "application/json",
    ".pdf": "application/pdf", ".png": "image/png", ".zip": "application/zip",
}


class Handler(BaseHTTPRequestHandler):
    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            # The browser can cancel assets while closing a tab or restarting offline.
            # Zamknięcie karty może przerwać trwające pobieranie zasobów.
            self.close_connection = True

    def end_headers(self):
        for key, value in headers.items():
            self.send_header(key, value)
        super().end_headers()

    def do_GET(self):
        if self.headers.get("Host") != address:
            return self.send_error(403)
        path = urlsplit(self.path).path
        if path == "/":
            path = "/index.html"
        if path not in assets:
            return self.send_error(404)
        item = assets[path]
        mime = TYPES.get(Path(path).suffix)
        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(item.file_size))
        self.end_headers()
        if self.command == "GET":
            with bundle.open(item) as source:
                shutil.copyfileobj(source, self.wfile, length=64 * 1024)

    do_HEAD = do_GET

    def reject_write(self):
        # The portable server only serves bundled assets. Never read a request body.
        if self.headers.get("Host") != address:
            return self.send_error(403)
        self.send_response(405)
        self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Length", "0")
        self.end_headers()

    do_POST = do_PUT = do_PATCH = do_DELETE = reject_write

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Pismak")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--en", action="store_true")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Port 0–65535")
    with ZipFile(sys.argv[0]) as bundle:
        assets = {i.filename.removeprefix("web"): i for i in bundle.infolist() if i.filename.startswith("web/")}
        headers = json.loads(bundle.read("headers.json"))
        try:
            server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
        except OSError as exc:
            sys.exit(f"Port {args.port}: {exc}. Spróbuj / Try --port 8766")
        with server:
            address = f"127.0.0.1:{server.server_port}"
            url = f"http://{address}/" + ("en.html" if args.en else "")
            print(url, flush=True)
            print("Ctrl+C - stop", flush=True)
            if not args.no_browser:
                webbrowser.open(url)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
