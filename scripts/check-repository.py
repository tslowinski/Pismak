import argparse
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs/repository-tree.md"
NOTES = {
    ".gitignore": "Local files excluded from Git / pliki lokalne pomijane przez Git",
    "README.md": "English guide / instrukcja angielska",
    "README.pl.md": "Polish guide / instrukcja polska",
    "Pismak-PL.pdf": "Polish A4 sample / polski szablon A4",
    "app.py": "Flask server and font generator / serwer Flask i generator fontów",
    "requirements.txt": "Python dependencies / zależności Pythona",
    "test_app.py": "Scan processing tests / testy przetwarzania skanów",
    "docs/": "Documentation / dokumentacja",
    "docs/repository-tree.md": "Generated tree / wygenerowane drzewo",
    "scripts/": "Maintenance scripts / skrypty pomocnicze",
    "scripts/check-repository.py": "Tree generator and check / generowanie i kontrola drzewa",
    "static/": "Web interface, fonts and licenses / interfejs, fonty i licencje",
    "static/index.html": "Page layout / układ strony",
    "static/main.js": "Template setup and uploads / konfiguracja szablonu i przesyłanie plików",
    "static/style.css": "Page styles / style strony",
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
    original = DOC.read_text(encoding="utf-8")
    before, block = original.split("```text\n", 1)
    _, after = block.split("```", 1)
    tree = "\n".join(render(index_tree()))
    expected = f"{before}```text\nPismak/\n{tree}\n```{after}"
    if args.write_tree:
        DOC.write_text(expected, encoding="utf-8")
    elif original != expected:
        raise SystemExit("Tree out of date / Nieaktualne drzewo. Run / Uruchom python scripts/check-repository.py --write-tree")
    print("Repository tree OK / Drzewo zgodne z indeksem Git")


if __name__ == "__main__":
    main()
