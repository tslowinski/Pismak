# Pismak

**English** · [Polski](README.pl.md) · [Repository tree](docs/repository-tree.md) · [Sample PDF](Pismak-PL.pdf)

**Pismak turns your handwriting into a TrueType font (TTF).** Print an A4 template, fill in the characters and upload photos or a scan. Before downloading the font, you can type your own sample text and check which characters are missing.

### Create a font

1. **Choose your characters.** Combine character sets from 16 languages, including letters with diacritics. Select uppercase and lowercase letters, digits or punctuation. Shared characters appear only once. The interface is in Polish.
2. **Download and print the PDF.** Choose 20, 30, 42 or 56 cells per page. The [Polish sample template](Pismak-PL.pdf) contains 80 characters across three pages with up to 30 cells each.
3. **Fill in the cells.** Write below each label with a dark pen, using the lower solid line as the baseline. Leave space around the edges. Photograph the whole sheet in even light with all four corner markers visible.
4. **Upload PDF, JPG or PNG files.** Pages from the same template can be in any order. Each upload is limited to 20 pages and 48 MB. Your browser remembers the settings for the last template you downloaded. If you switch devices, select the same settings again.
5. **Name and generate your font.** Preview your handwriting, check the list of missing characters and download the TTF file.

### How Pismak reads characters

The server uses ArUco markers to identify each page and correct perspective. It then traces the ink outlines to create glyphs. Each cell determines the Unicode code point. For example, if you write “a” in the “ą” cell, typing “ą” will display “a”. Pismak skips empty cells. Shadows and smudges may appear in the font. The application does not archive uploaded scans.

### Run locally

Use Python 3.12 and run these commands from the project directory on Linux or macOS.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python test_app.py
python app.py
```

Open [localhost:3000](http://localhost:3000). The development server listens on all network interfaces. Use it on a trusted network.

Before deploying publicly, configure a production WSGI server, set upload limits and isolate document processing. Review the PyMuPDF licensing terms (AGPL or commercial license). The bundled font licenses are in [static](static/).

## Repository layout

[app.py](app.py) runs the Flask server and generates PDFs and fonts. [static/](static/) contains the browser interface, fonts and licenses. [test_app.py](test_app.py) checks scan processing. See the [complete repository tree](docs/repository-tree.md) for all tracked paths. Run `python scripts/check-repository.py` from the repository root to verify the tree.
