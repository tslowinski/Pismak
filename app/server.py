"""Serve only the built app. No endpoints receive documents or handwriting."""

import json
from pathlib import Path

from flask import Flask

HEADERS = json.loads((Path(__file__).resolve().parents[1] / "static/headers.json").read_text())

app = Flask(__name__, static_folder="../dist", static_url_path="")


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.after_request
def secure(response):
    response.headers.update(HEADERS)
    return response
