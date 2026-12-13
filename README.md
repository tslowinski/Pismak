# Pismak

**English** · [Polski](README.pl.md)

**Turn your handwriting into a font on your device.** Print a sheet, photograph it, or draw directly in the editor. Pismak runs in your browser without an account. The interface is available in English and Polish.

[Repository tree](docs/repository-tree.md) · [Privacy](docs/privacy.md) · [License](docs/licensing.md) · [Changelog](CHANGELOG.md)

## Create a font

1. Combine character sets from 32 languages, select individual characters, add custom Unicode text or include symbols and ligatures. Shared letters appear once. You can request up to five forms of each character.
2. Choose A3, A4, A5 or US Letter and the orientation. **Fit to paper** minimizes the page count, then picks the largest possible cells. A4 fits up to 192 cells in portrait or 180 in landscape (at least 15 mm per side). On A5, select 80 cells for the default Polish set on a single page or 30 for larger writing. Use **Print** (up to 20 pages) or download a PDF. Select the matching paper size and print at 100%.
3. Write below each label in dark ink. Rest letters on the lowest guide, leaving room below for descenders. Keep borders clear. Photograph one flat sheet at a time in even light. Include all four corner markers and the QR code. You can reprint an individual page.
4. Add JPEG, PNG or PDF files in any order. Each batch supports 20 pages, 48 MB and 32 megapixels per image. The QR identifies the page and its cells. For long custom selections, keep your project to recover the full selection across devices. The [original Polish sample](Pismak-PL.pdf) also works.
5. Choose a page from the latest scan batch and click a cell. Compare the scan with the result, adjust sensitivity before retouching, fix the strokes and save the glyph. Changing sensitivity again rebuilds the glyph from the scan. Crops stay in tab memory. The project keeps the saved outlines. Inspect flagged or missing cells and reprint just the missing ones. Edit a glyph with a pointer, stylus or Shift and arrow keys. Use Space to draw a dot. To work from family papers, import your own cropped image of one character in the editor with permission from the author.
6. Set spacing, baseline alignment, slant, weight and font metadata. Preview your writing before downloading TTF, OTF, WOFF or WOFF2. Export a PDF specimen, SVG outlines or a ZIP with all font formats, outlines and the editable project.
7. Save a **.pismak** backup before switching devices. Use **Project** for child handwriting, family, calligraphy and symbol presets. Use **Scans → Try demo** to explore a synthetic example.

## Make a font from a handwritten page

In **Scans → Free handwriting**, add one JPEG, PNG or single-page PDF without a QR code. For best results, use dark ink on plain light paper, with separate left-to-right lines. Photograph the page straight on and crop away the background.

1. Choose local Polish or English recognition (Tesseract.js) or manual transcription. OCR often misreads cursive. Check each line. Paste a transcript with matching line breaks or type just the lines you need. Each line supports up to 180 characters.
2. Correct the text before moving the boundaries. Editing a line recalculates its cuts. Drag the blue lines to adjust them. If two rows merge, upload separate crops.
3. Click samples to compare occurrences. Uncheck poor cuts. Confirm the table and review each glyph in the editor, especially dots, accents and joins. Replacing an existing base variant requires confirmation.
4. The font only includes saved characters. Draw missing letters, import another page or print a sheet of missing cells. Preview and download the font.

## Run locally

Version 0.9.0 is a development release. The default branch is `main`. Use Python 3.12 and Node.js 24. From the repository root on Linux or macOS run

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python app.py
```

Open [English](http://localhost:3000/en.html) or [Polish](http://localhost:3000/). The development server listens on all interfaces. Use a trusted network. Serve the built `dist/` directory at the origin root over HTTPS for deployment. Mirror the security headers in [app/server.py](app/server.py). Wait for **Ready offline** before disconnecting. A new build takes effect after closing all open Pismak tabs and reopening the app.

## Verify

```bash
npx playwright install chromium
npm test
npm run check
```

[Browser code](static/js/) uses [catalogues](data/) and [translations](locales/). [Sheet generation](app/templates/), [scan processing](app/processing/) and [FontTools](app/fonts/) run locally. Rebuild after changing source files. See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md).

## Limits

The grid position determines the character. Pismak cannot correct a letter written in the wrong cell. Empty cells are skipped. The preview may use a system font for missing characters. NFC normalization covers decomposed input with precomposed equivalents. Complex scripts and arbitrary combining sequences require additional shaping support. Kerning covers selected pairs. Automatic strokes connecting lowercase letters are experimental. Alternates and ligatures depend on OpenType support in the receiving application. Test a real print and scan before relying on a final font.
