"""Serve only the built app. No endpoints receive documents or handwriting."""

from flask import Flask

app = Flask(__name__, static_folder="../dist", static_url_path="")


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.after_request
def secure(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; "
        "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
        "worker-src 'self' blob:; font-src 'self' data: blob:; "
        "connect-src 'self' blob: data:; object-src 'none'; "
        "base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    )
    response.headers["Cache-Control"] = "no-cache"
    return response
