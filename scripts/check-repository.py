import argparse
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs/repository-tree.md"
NOTES = {
    ".gitignore": "Local files excluded from Git / pliki lokalne pomijane przez Git",
    "README.md": "English guide / instrukcja angielska",
    "README.pl.md": "Polish guide / instrukcja polska",
    "Pismak-PL.pdf": "Polish A4 sample / polski szablon A4",
    "app.py": "Local launcher / uruchamianie lokalne",
    "requirements.txt": "Python dependencies / zależności Pythona",
    "tests/": "Browser and font tests / testy przeglądarki i fontów",
    ".github/": "Automation and issue templates / automatyzacja i szablony zgłoszeń",
    "app/": "Server and browser modules / serwer i moduły przeglądarki",
    "app/fonts/": "OpenType export / eksport OpenType",
    "app/processing/": "Scan recognition / rozpoznawanie skanów",
    "app/templates/": "Printable sheets / arkusze do druku",
    "assets/": "Fonts, licenses and icons / fonty, licencje i ikony",
    "data/": "Character catalogues / katalogi znaków",
    "examples/Start-A4.pdf": "Two-page A4 starter / dwustronicowy arkusz startowy A4",
    "examples/": "Synthetic handwriting / sztuczne próbki pisma",
    "locales/": "Interface translations / tłumaczenia interfejsu",
    "scripts/build.py": "Offline build / budowanie aplikacji offline",
    "docs/": "Documentation / dokumentacja",
    "docs/repository-tree.md": "Generated tree / wygenerowane drzewo",
    "scripts/": "Maintenance scripts / skrypty pomocnicze",
    "scripts/check-repository.py": "Tree generator and check / generowanie i kontrola drzewa",
    "static/": "Browser interface / interfejs przeglądarkowy",
    "static/index.html": "Page layout / układ strony",
    "static/js/main.js": "Template setup and uploads / konfiguracja szablonu i przesyłanie plików",
    "static/css/style.css": "Page styles / style strony",
}


def index_tree():
    paths = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
    tree = {}
    for path in paths.decode().split("\0"):
        if not path:
            continue
        node = tree
        *folders, name = path.split("/")
        for folder in folders:
            node = node.setdefault(folder + "/", {})
        node[name] = None
    return tree


def render(tree, prefix="", parent=""):
    for i, name in enumerate(sorted(tree)):
        last = i == len(tree) - 1
        path = parent + name
        line = prefix + ("└── " if last else "├── ") + name
        yield f"{line:<34} # {NOTES[path]}" if path in NOTES else line
        if tree[name]:
            yield from render(tree[name], prefix + ("    " if last else "│   "), path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--write-tree", action="store_true")
    args = parser.parse_args()
    version = json.loads((ROOT / "package.json").read_text())["version"]
    lock = json.loads((ROOT / "package-lock.json").read_text())
    if not version == lock["version"] == lock["packages"][""]["version"]:
        raise SystemExit("Package version mismatch / Niezgodne wersje pakietu")
    for suffix in (".md", ".pl.md"):
        log = (ROOT / ("CHANGELOG" + suffix)).read_text()
        latest = re.search(r"^## (\d+\.\d+\.\d+) ", log, re.M)
        if not latest or latest[1] != version or version not in (ROOT / ("README" + suffix)).read_text():
            raise SystemExit("Update README and CHANGELOG / Zaktualizuj README i historię zmian")
    original = DOC.read_text(encoding="utf-8")
    before, block = original.split("```text\n", 1)
    _, after = block.split("```", 1)
    tree = "\n".join(render(index_tree()))
    expected = f"{before}```text\nPismak/\n{tree}\n```{after}"
    if args.write_tree:
        DOC.write_text(expected, encoding="utf-8")
    elif original != expected:
        raise SystemExit(
            "Tree out of date / Nieaktualne drzewo. Run / Uruchom python scripts/check-repository.py --write-tree"
        )
    for file in [*ROOT.glob("*.md"), *ROOT.glob("docs/*.md")]:
        body = file.read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^)]+)\)", body):
            if "://" not in link and not (file.parent / link.split("#")[0]).exists():
                raise SystemExit(f"{file}: {link}")
        if file != DOC:
            other = (
                file.name.replace(".pl.md", ".md")
                if file.name.endswith(".pl.md")
                else file.stem + ".pl.md"
            )
            if f"]({other})" not in body:
                raise SystemExit(f"{file}: {other}")
    labels = [
        json.loads((ROOT / "locales" / f"{lang}.json").read_text())
        for lang in ("pl", "en")
    ]
    if labels[0].keys() != labels[1].keys():
        raise SystemExit("Locale mismatch / Niezgodne klucze tłumaczeń")
    print("Repository tree OK / Drzewo zgodne z indeksem Git")


if __name__ == "__main__":
    main()
