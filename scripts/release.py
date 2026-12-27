"""Package a freshly built site, independently of local dist/ and project data."""

import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def write(archive, key, data):
    # Stable timestamps and file permissions across clean builds.
    item = ZipInfo(key)
    item.create_system = 3
    item.external_attr = 0o100644 << 16
    archive.writestr(item, data, compress_type=ZIP_DEFLATED)


def package(site, version, paths, output=Path("release")):
    output.mkdir(exist_ok=True)
    # Never truncate a running launcher. Keep the staging area on the same
    # filesystem and replace each validated file, publishing checksums last.
    # Nie nadpisuj działającego serwera. Najpierw sprawdź oba archiwa.
    with TemporaryDirectory(dir=output) as temp:
        files = build_archives(site, version, paths, Path(temp))
        for file in files:
            file.replace(output / file.name)
        print(*(output / file.name for file in files))


def build_archives(site, version, paths, output):
    name = f"Pismak-{version}"
    web_file = output / f"{name}-web.zip"
    local_file = output / f"{name}.pyz"
    assets = sorted(p for p in site.rglob("*") if p.is_file())
    headers = json.loads(Path("static/headers.json").read_text())
    rules = "/*\n" + "".join(f"  {k}: {v}\n" for k, v in headers.items())
    with ZipFile(web_file, "w") as web, ZipFile(local_file, "w") as local:
        write(web, "_headers", rules)
        write(local, "headers.json", Path("static/headers.json").read_bytes())
        write(local, "__main__.py", Path("scripts/portable.py").read_bytes())
        for path in assets:
            key = path.relative_to(site).as_posix()
            data = path.read_bytes()
            write(web, key, data)
            write(local, "web/" + key, data)
    with ZipFile(web_file) as web, ZipFile(local_file) as local:
        expected = {p[1:] for p in paths if p != "/"} | {"sw.js"}
        required = {"index.html", "en.html", "LICENSE.txt", "notices.txt", "Pismak-PL.pdf"}
        if not required <= expected or set(web.namelist()) != expected | {"_headers"}:
            raise RuntimeError("Unexpected site contents")
        if set(local.namelist()) != {"__main__.py", "headers.json"} | {"web/" + k for k in expected}:
            raise RuntimeError("Unexpected launcher contents")
        for key in expected:
            if web.read(key) != local.read("web/" + key):
                raise RuntimeError(key)
    checksums = output / f"{name}-SHA256SUMS.txt"
    checksums.write_text("".join(
        f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n"
        for p in (web_file, local_file)
    ))
    return local_file, web_file, checksums
