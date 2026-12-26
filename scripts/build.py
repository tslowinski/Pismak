import argparse
import hashlib
import tempfile
import json
import re
import shutil
import subprocess
import zipfile
from importlib.metadata import distribution
from pathlib import Path

import fontTools

parser = argparse.ArgumentParser()
parser.add_argument("--release", action="store_true")
args = parser.parse_args()
stage = tempfile.TemporaryDirectory() if args.release else None
out = Path(stage.name) if stage else Path("dist")
node = Path("node_modules")
runtime = out / "runtime"
runtime.mkdir(parents=True, exist_ok=True)
# Local OCR assets / lokalne zasoby OCR
shutil.copy(node / "tesseract.js/dist/worker.min.js", runtime)
shutil.copy(node / "tesseract.js-core/tesseract-core-lstm.wasm.js", runtime)
for lang in ("pol", "eng", "deu", "fra", "spa", "ukr"):
    shutil.copy(node / f"@tesseract.js-data/{lang}/4.0.0_best_int/{lang}.traineddata.gz", runtime)
for f in ("brotli_wasm.js", "brotli_wasm_bg.wasm"):
    shutil.copy(node / "brotli-wasm/pkg.web" / f, runtime)
for path in (node / "pyodide").iterdir():
    if (
        path.suffix in (".mjs", ".wasm", ".zip", ".json")
        and path.name != "package.json"
    ):
        shutil.copy(path, runtime)
for name in ("pdf.min.mjs", "pdf.worker.min.mjs"):
    shutil.copy(node / "pdfjs-dist/build" / name, runtime)
shutil.copytree(node / "pdfjs-dist/wasm", runtime / "wasm", dirs_exist_ok=True)
for path in [
    *(Path("assets/fonts") / name for name in (
        "Caveat.ttf", "Caveat-OFL.txt", "DejaVuSans.ttf", "DejaVu-license.txt",
        "Manrope.ttf", "Manrope-OFL.txt",
    )),
    Path("assets/icons/icon.png"),
    Path("assets/icons/small.png"),
    Path("app/fonts/build.py"),
    Path("Pismak-PL.pdf"),
    Path("static/css/style.css"),
    Path("static/manifest.webmanifest"),
]:
    shutil.copy(path, out)
shutil.copy("LICENSE", out / "LICENSE.txt")
with zipfile.ZipFile(out / "fonttools.zip", "w", zipfile.ZIP_DEFLATED) as z:
    library = Path(fontTools.__file__).parent
    for f in sorted(library.rglob("*.py")):
        z.writestr(zipfile.ZipInfo(f.relative_to(library.parent).as_posix()),
                   f.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
catalog = {
    key: {
        f.stem: json.loads(f.read_text())
        for f in sorted(Path("data", folder).glob("*.json"))
    }
    for key, folder in (
        ("languages", "languages"),
        ("sets", "character-sets"),
        ("scripts", "scripts"),
    )
}
(out / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False))
version = json.loads(Path("package.json").read_text())["version"]
for lang, name in (("pl", "index"), ("en", "en")):
    text = Path("static/index.html").read_text().replace('lang="pl"', f'lang="{lang}"')
    labels = json.loads(Path("locales", lang + ".json").read_text())
    labels["appVersion"] = version
    (out / (name + ".html")).write_text(
        re.sub(r"{{(\w+)}}", lambda m, labels=labels: labels[m[1]], text)
    )
for src, name in (
    ("static/js/main.js", "main"),
    ("app/fonts/worker.js", "font"),
    ("app/processing/worker.js", "scan"),
):
    subprocess.run(
        [
            str(node / ".bin/esbuild"),
            src,
            "--bundle",
            "--alias:@pismak/catalog=" + str((out / "catalog.json").resolve()),
            # Keep unrelated npm scripts out of the minifier's symbol frequency table.
            # Zmiany poleceń testowych nie powinny unieważniać pamięci offline.
            "--define:PISMAK_VERSION=" + json.dumps(version),
            "--format=esm",
            "--platform=browser",
            "--minify",
            "--external:/runtime/*",
            "--external:fs",
            "--external:path",
            "--external:crypto",
            "--outfile=" + str(out / (name + ".js")),
        ],
        check=True,
    )
notices = [
    "Tesseract OCR and language models / Tesseract OCR i modele językowe "
    "(pol, eng, deu, fra, spa, ukr) · Apache-2.0 · https://github.com/tesseract-ocr/tessdata_fast",
    Path("LICENSE").read_text(),
    "Pyodide source / źródła: https://github.com/pyodide/pyodide/tree/"
    + json.loads((node / "pyodide/package.json").read_text())["version"],
]
for f in sorted(Path("docs/licenses").glob("*.txt")):
    notices.append(f.read_text())
for f in sorted((runtime / "wasm").glob("LICENSE*")):
    notices.append(f.read_text())
for f in (out / name for name in ("Caveat-OFL.txt", "DejaVu-license.txt", "Manrope-OFL.txt")):
    notices.append(f.read_text())
for f in distribution("fonttools").files:
    if "LICENSE" in str(f):
        notices.append(f.locate().read_text())
for path, pkg in json.loads(Path("package-lock.json").read_text())["packages"].items():
    if not path or pkg.get("dev") or not Path(path).exists():
        continue
    notices.append(f"{path} {pkg['version']} {pkg.get('license', '')}")
    for f in sorted(Path(path).iterdir()):
        if f.is_file() and f.name.lower().startswith(
            ("license", "licence", "notice", "copying")
        ):
            notices.append(f.read_text(errors="replace"))
(out / "notices.txt").write_text("\n\n".join(notices))
files = sorted(p for p in out.rglob("*") if p.is_file() and p.name != "sw.js")
paths = ["/"] + ["/" + p.relative_to(out).as_posix() for p in files]
sw = Path("static/js/sw.js").read_text()
digest = hashlib.sha256(sw.encode())
for file in files:
    digest.update(file.relative_to(out).as_posix().encode())
    digest.update(file.read_bytes())
(out / "sw.js").write_text(
    f'const VERSION="{digest.hexdigest()}", PATHS={json.dumps(paths)};\n' + sw
)

if stage:
    from release import package

    package(out, version, paths)
    stage.cleanup()
