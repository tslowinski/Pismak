# Pismak

**English** · [Polski](README.pl.md)

**Turn your handwriting into a font on your device.** Print a sheet, photograph it, or draw directly in the editor. Pismak runs in your browser without an account. The interface is available in English and Polish.

[Repository tree](docs/repository-tree.md) · [Privacy](docs/privacy.md) · [License](docs/licensing.md) · [Changelog](CHANGELOG.md)

**Noncommercial use of Pismak is free. Commercial use requires a separate paid license in advance.**

[Beta testing guide](docs/beta.md) · Start with a synthetic digit check in **Help**. You can review and download the results before reporting a problem.

**Beta download.** Sign in to GitHub and open a successful [0.23.0 push run](https://github.com/tslowinski/Pismak/actions/workflows/repository-check.yml?query=branch%3Acodex%2Fpismak-0.23.0+event%3Apush). Under Artifacts, download `Pismak-0.23.0-beta` within 14 days of the build. Extract it and read `START.txt`. The included source ZIP contains the full documentation.

## Try the beta

With Python 3.12 installed, obtain `Pismak-0.23.0.pyz` from the release package. Run `python3 Pismak-0.23.0.pyz --en` in its folder (Windows: `py Pismak-0.23.0.pyz --en`). Only the standard library is needed. The launcher opens [local Pismak](http://127.0.0.1:8765/en.html). Use Ctrl+C to stop the server. Omit `--en` for Polish or add `--no-browser` to prevent automatic opening.

Try the demo in **Scans** or download the [Polish A4 sample](Pismak-PL.pdf). Save a project backup before switching devices, browsers, domains or ports. Browser storage is separate for each origin. On a shared computer, clear site data and remove downloaded copies after use.

**First print.** Download the [short Polish A4 starter](examples/Start-A4.pdf). Fill in the 16 cells on the first page. The second page has an optional continuous writing exercise. Print at 100% and include all four corner markers and the QR code in the scan. Use sheet mode to import it. Review the glyphs, type “Zażółć gęślą jaźń!” in the preview and download your font.

[Try connected writing](docs/beta.md) with the same page in both modes. The [measurement guide](docs/recognition.md) covers synthetic joins, punctuation and an optional offline five-font comparison.

[Polish illustrated guide](docs/Poradnik-PL.pdf) · [Blank starter project](examples/Start.pismak) · [Matching A4 worksheet](examples/Start-A4.pdf). Back up your work before opening the starter project.

## Create a font

1. Combine character sets from 40 languages, select individual characters, add custom Unicode text or include symbols and ligatures. Shared letters appear once. You can request up to five forms of each character.
2. Choose 4 to 16 cells per A4 page (210 × 297 mm), portrait or landscape. With the writing exercise, the default 80 characters take 6 pages at 16 cells, 11 at 8 cells or 21 at 4 cells. Use **Print** (up to 20 pages) or download a PDF. Longer sets come in a ZIP containing PDFs of up to 20 pages each. Print on A4 at 100%.
3. Write below each label in dark ink. Rest letters on the lowest guide, leaving room below for descenders. Keep borders clear. Photograph one flat sheet at a time in even light. Include all four corner markers and the QR code. You can reprint an individual page.
4. Add JPEG, PNG or PDF files in any order. Each batch supports 20 pages, 48 MB and 32 megapixels per image. The QR identifies the page and its cells. For long custom selections, keep your project to recover the full selection across devices. The [six-page Polish A4 sample with 80 characters](Pismak-PL.pdf) also works.
5. Choose a page from the latest scan batch and click a cell. Compare the scan with the result, adjust sensitivity before retouching, fix the strokes and save the glyph. Changing sensitivity again rebuilds the glyph from the scan. Crops stay in tab memory. The project keeps the saved outlines. Inspect flagged or missing cells and reprint just the missing ones. Edit a glyph with a pointer, stylus or Shift and arrow keys. Use Space to draw a dot. To work from family papers, import your own cropped image of one character in the editor with permission from the author. Search for **ą** or **Ą** in the gallery. Search is case-sensitive. **Save and next** works through the filtered results or cells on the selected scan page. On phones, **Show scan** opens a comparison. **Guides** only affects the editor display. Use Ctrl+Z to undo and Ctrl+Shift+Z to redo. On Mac, use Command instead of Ctrl.
6. Set spacing, baseline alignment, slant, weight and font metadata. Preview your writing before downloading TTF, OTF, WOFF or WOFF2. Export a PDF specimen, SVG outlines or a ZIP with all font formats and SVG outlines. This ZIP omits the editable project and excluded glyphs.
7. Repeated sheet scans fill gaps by default. Compare samples to replace a glyph or add a variant. Blank cells preserve saved outlines.
8. If tabs conflict, download the extra copy under **Project**. Reopen the downloaded copy in a freshly loaded tab. For unsupported data, download the original record. You can confirm archiving it under **Project** to resume saving.
9. Save a **.pismak** backup before switching devices. Use **Project** for child handwriting, family, calligraphy and symbol presets. Use **Scans → Try demo** to explore a synthetic example.

**Transfer the library.** Save the current project as a named copy first. In the project library, download a `.pismak-library` file. Import it on another device. The app checks all entries before adding any. Existing IDs are skipped. The open project and automatic recovery records are independent. The unencrypted backup is limited to 64 MB.

## Several projects on one device

Choose **Project → My projects**, enter a name and select **Save a copy in this browser**. Each save creates a separate version. Open it in the editor, download it or remove just that copy. Opening a copy replaces your current work after confirmation. Save the current version first if you need both. The project ID stays the same so printed sheets still match.

Copies belong to this site, port and browser profile. Download important projects as `.pismak` files before clearing site data. After a tab conflict, save the older tab’s work in the library and reopen the copy after reloading.

If browser storage is blocked, you can still draw and export fonts. Use **Save project .pismak** in the warning before closing the tab. Theme changes apply in the current tab.

While a local save is running, only the most recent pending state is kept. Use the interface language selector to save before switching languages. If a browser blocks storage or another tab owns a newer version, download a project file before closing.

In **Project → Add glyphs from another project**, select another `.pismak` and check the counts. Only active drawings are copied. The same character and variant number identify the same slot. Excluded characters and occupied slots are skipped. The target keeps its settings, name and spacing pairs. Undo before the next glyph change if necessary.

After importing a library, check the message above the list for errors or the number of copies added. Reopening the project dialog clears the message.

## Sheet layout

Choose a preset or any integer from 4 to 16 (default 16). If fewer than four characters would remain on the last page, Pismak moves characters from earlier pages where possible. Leave unlabeled cells blank. The scanner skips them. **Custom cell size** supports 10–35 mm in 0.5 mm steps independently of the cell count. Older scans retain their original layout during recognition. After import, Pismak recalculates the print layout for A4.

The last exercise contains a passage in the first selected language, runs of all selected letters and space for handwriting. Large alphabets may span more pages. Turn off **Append a continuous handwriting exercise** for grids only.

Copy one printed line onto each rule. In sheet mode, add one PDF containing grids and the exercise or full-page photos. Include the QR code and all four corner markers. The QR code stores the selection or, for large sets, the printed lines. Older 0.14.5 sheets may require the original project.

Pismak matches the printed model to the positions of handwritten lines. Compare each suggestion with the scan and select **Confirm text** or correct the text. Check the letter boundaries. You may need to transcribe very short fragments. Clear a field to omit the row. **Import grids only** skips the whole exercise. If a letter occurs in both sources, compare the samples, replace the glyph or keep a variant. If the selection is known, extra characters from the passage are unchecked by default. Select them in the sample table to include them. Closing the review before approval leaves the project unchanged.

New projects start with a grid, dots and faint letter shadows. Under **Print settings**, turn the grid or letter shadows on or off independently. Use **Guide marks** to select dots, droplets or no marks. Trace the pale letters in dark ink. Scan a test sheet first to check whether your printer darkens the background.

In **Pages to print or download**, enter e.g. `1, 3–5` to select pages 1, 3, 4 and 5. Leave it empty for the entire set. Pismak skips duplicates and preserves the original order and page numbers in QR codes. Use the selector below the preview to jump to any page and download it separately. Check the range again if the page count changes.

**Fit to paper** compares portrait and landscape. It keeps an explicit cell size and can change preset counts. The margin of 7–20 mm sets a minimum clearance. Some edges have more space to preserve marker proportions.

Under **Print settings**, the **Calibration sheet** button lists up to six characters from your selection. It respects exclusions and looks for capitals, lowercase forms and accents. For a smaller selection it includes additional selected variants. Layout and cell dimensions match the final PDF. Print at 100%. The reference line should measure 50 mm. If it differs, disable printer scaling. Use version 0.14.2 or later to read new sheets with PS6 codes.

There are 40 sheet languages. The first selected language supplies the practice passage. Choose one language to practise a particular passage. These sets are separate from the OCR language menu.

Search the language list for `Cymraeg`, `Welsh` or `cy`. You can omit accents. Exact two-letter codes take priority. Languages keep their selection order even if you switch the interface language.

## Make a font from a handwritten page

In **Scans → Free handwriting**, add JPEGs, PNGs or multi-page PDFs without a QR code. Each batch supports up to 20 pages and 48 MB, with 32 megapixels per photo. Split dense documents into smaller batches if needed. Use left-to-right text. For automatic perspective correction, photograph a light sheet on a dark background with all four corners visible. Turn off rule removal if it erases strokes.

For uncertain readings, Pismak retries OCR on a straightened copy of the line. When results differ, use **Alternative reading** to compare them and return to your manual correction. This extra pass takes more time. Samples retain their original slant.

1. Choose local OCR in Polish, English, German, French, Spanish or Ukrainian, or transcribe manually. Each line shows the lowest word confidence reported by OCR. Check every assignment for cursive writing. Blank pages are skipped.
2. Select a page. Merge fragments or place the cursor at the text break and select the cut height as a percentage from the top. Paste the current page transcript with matching line breaks (up to 180 characters per line). Clear lines to skip them. Drag the blue boundaries last, since editing a line recalculates its cuts.
3. The table combines all pages. Choose up to five variants per character. Click the large sample to cycle through primary forms. Disable unwanted thumbnails. Replacing existing variants requires confirmation. Review accents, dots and joins in the editor.
4. Draw missing letters or print missing cells. Adjust outline smoothing in the font settings and refresh the preview. Zero preserves the original contours. Automatic alternation requires OpenType `calt` support.

Where strokes overlap, Pismak looks for a path between letters. Moving a boundary manually forces a straight cut. **Show only samples needing review** highlights uncertain text, strokes at the boundary and potentially missing dots. These are heuristic hints. Check the other crops too, especially in cursive writing. The filter only changes the view. All checked samples are compared with the project.

In the editor, expand the missing characters list. For a letter with three variants, two missing variants count as one character and two slots. Download the missing cells PDF to fill just those gaps.

In continuous handwriting review, **Undo correction** and **Redo correction** cover text edits, pasted pages, cuts, splits and joins. History spans pages and stores up to 25 actions in memory while the dialog is open. Use **Reset letter cuts** to restore automatic cuts for one row. The transcript box keeps a separate draft for each page until you close the review.

Expand **Replace a single word** when the OCR readings disagree and their word boxes match. Select a replacement and compare it with the original. Other words and spaces stay intact. If the word count changes, edit the line manually.

Check narrow letters against the original, especially in slanted handwriting. Automatic segmentation uses the amount of ink in each row. Adjust the boundaries manually as needed.

If you know what the page says, type the transcript or paste the text one line at a time. For letters and digits, Pismak checks whether clear gaps match the number of characters. If they do, the editor follows those gaps even with uneven handwriting. Check connected strokes and drag any misplaced boundary.

**Digits only (beta).** On an unruled page, leave clear gaps between digits. Select the digit mode under free handwriting. Check even high-scoring predictions and type missing digits before accepting. A score ranks readings and does not indicate a probability. Joined strokes, separators and letters can be misread. The [digit model](docs/licenses/pen-digits.txt) runs locally. To rebuild it with NumPy and gzip, download the original UCI ZIP from the linked source and run `OPENBLAS_NUM_THREADS=1 python scripts/train-digits.py pen.zip model.json`.

Use the page and line link below a sample to select its source in the transcript. Replacing a letter preserves manual cuts if the number of characters stays the same. Inserting or removing a letter recalculates the row.

**Write on screen.** In free handwriting mode, use a finger, stylus or mouse to write up to three lines. Add the page to the import list. Choose a language, digit mode or manual transcription. Review before importing. The temporary PNG stays in the tab until removed or reloaded.

If the first readings are uncertain, Pismak tries a slightly slanted copy without altering the source strokes. For Ukrainian, this extra pass only suggests alternatives to an existing transcription. Cycle through the numbered readings to return to a correction. Always check accents, punctuation and spaces.

Use the position selector next to each file to reorder scans before reading. Pages within a PDF keep their order. Save any on-screen notes as PNG before accepting the import, switching languages or leaving the page. A browser may suppress its exit warning.

**Page transcripts.** Under the scanned page, open the transcript section. Download the current lines or load a UTF-8 text file up to 256 KB. Keep a blank line for each skipped row. Check the line count and apply the draft. One undo restores the entire page. The TXT file contains readable text. Store it privately.

**Keep all strokes.** If the editor shows a clipping warning after a transform, choose **Center and fit glyph** before drawing again. The tool uses the uncut image, preserves rotation and aspect ratio and leaves a six-pixel margin. Undo restores the previous controls.

If the browser interrupts a drawing or a boundary drag, the editor cancels that gesture. When the device reports the eraser end of a stylus, it erases for that stroke only.

Large projects keep the full keyboard order in the editor. Thumbnails load as you scroll. Filtering a character leaves its original variants available.

**My glyphs** is an experimental option for a second sheet from the same writer. Save clear, reviewed letters and digits first. In continuous text mode, choose this option and leave a horizontal gap between characters. Only characters in the project can be suggested. Insert spaces and correct labels, then confirm each row before importing. [Method and limits](docs/recognition.md).

For a joined word, first check its transcription and spaces. Pismak now looks for narrow connections across the whole word. It keeps clear gaps between separate letters. Check the blue cuts before adding samples, especially near loops, dots and pairs such as `rn`.

**My connected writing** compares multiple candidate cuts against your saved letters and digits. Start with several variants from the same person. Leave a wider gap between words. Check spaces, letters and the blue boundaries. A missing character may look like a different reference. Correct the proposal or enter the whole line, then confirm. All matching happens on this device.

Only samples without warnings take part in matching. Alternatives always refer to different characters. You can stop a long recognition run without replacing the current project.

Editing a transcript keeps manual boundaries outside the changed span when there is room. Check the new cuts around an insertion or deletion. Undo restores the previous text and boundaries together.

For a language OCR model, enable two extra readings before scanning to try a thinner stroke and a wider, slant-corrected copy. Only uncertain rows get these slower passes. The source glyphs stay intact. For Ukrainian, additional readings of nonempty rows are suggestions only. Compare the alternatives and check the accents.

Choose **Zoom cuts** below a line to see the selected pair. Use Previous or Next to move along the word and Left or Right to shift its boundary by one source pixel. Undo and redo retain the selection.

For a sentence, leave a small gap before a final punctuation mark so the app can isolate it from the last letter. Check both marks when using quotation marks.

On a keyboard, use Up and Down to choose a cut, then Left or Right to adjust it. Hold Shift to move five pixels. The selected pair and position are available to screen readers.

## Review and text checks

**Batch import.** When a photo or PDF page has unreadable markers, review the list of skipped pages. Choose **Back to files** to adjust the selection or **Use readable pages** to continue. Skipped pages still count towards the 20-page limit. This also works for continuous handwriting. A corrupt photo, invalid PDF or password-protected document counts as one slot. Blank pages are skipped with their positions preserved. Resource limits, PDF rendering errors and cancellation stop the batch. **Stop reading** preserves the file list and saved project.

**Touch-up.** Filter for glyphs needing review to find faint strokes or potentially missing dots. Review hints persist after closing the tab. Saving a checked glyph without editing clears the warning and preserves its outline. Zoom between 100% and 300%. Above 100%, select **Pan** and drag the view or use the arrow keys. Select the pen or eraser to resume editing. Zoom affects only the view.

**Sample text.** Type a sentence in the font preview. **Draw missing characters in order** opens the first empty slot of each missing character in the selection. **Add characters outside the selection** adds new characters and restores listed exclusions. Only that button changes the selection. Sample text is not stored in the project. This check uses NFC, ignores whitespace and does not assess glyph shapes.

For grid scans, **Try separating strokes** appears if another sensitivity gives the expected number of parts and retains at least 75% of the ink. Compare the result before saving. Undo or restore the original to try again.

Open an empty **ą** after drawing **a**, then select **Use as a base**. Draw the ogonek and save. This copies only the drawing. The original stays unchanged. If a matching variant is unavailable, the editor offers another reviewed variant from the selected characters.

## Adjust letters and pairs

1. In **Font**, type a sentence and open **Edit characters in the sample**. Drawings follow the order of first appearance. Choose a numbered variant, save your changes and close the editor. Pismak refreshes the same text.
2. If a letter sits too low, open **Baseline and spacing** and increase **Vertical shift**. Adjust either side independently. Changes apply to one variant. Undo or reset the adjustments, or use the **Adjusted spacing** filter to find edited variants. The three-letter preview is approximate. Check the result after saving.
3. To fix spacing in a specific combination, open **Pair spacing** and select two drawn characters such as “A” and “V”. A value of −40 brings them 0.04 em closer. Choose **Save pair and refresh**. The manual value replaces automatic kerning for all variants of that pair. Zero turns off kerning for the pair. **Remove** restores the global setting. Your target application must support OpenType kerning.

The `.pismak` file stores up to 256 pairs and individual adjustments. Save a copy before opening it in an older version that might discard those settings. SVGs contain outlines in drawing coordinates. The exported font includes baseline and spacing adjustments.

Use **Cancel font generation** or Esc to stop the generator and retry with your edits intact. PDF samples support up to 20 A4 pages and wrap long words without compressing letters.

## Handwriting variants and web export

Under **Typography and metadata**, choose **Default letter variant**. **Alternate automatically** uses OpenType `calt`. A fixed number selects that sheet slot for each character or falls back to the first ready form. Other drawings remain available through `salt` in compatible programs. Refresh the preview to see your choice.

For your website select **ZIP · web kit**. Host the two font files next to `font.css` and include it on your page. The `.pismak-hand` class applies the font. Serve `index.html` over HTTP to try it. The example uses exported characters. The fonts include the metadata you provided, so check it before publishing.

Select **Only characters in the preview text** to export a smaller font or archive. Missing characters block that export. The file name includes `-subset`. The project and full preview stay intact. PDF always prints the preview text. Anyone receiving a subset may infer which characters were used.

## Run locally

Version 0.23.0 is a beta release. The default branch is `main`. Use Python 3.12 and Node.js 24. From the repository root on Linux or macOS run

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python app.py
```

Open [English](http://localhost:3000/en.html) or [Polish](http://localhost:3000/). The development server listens on all interfaces. Use a trusted network. Wait for **Ready offline** before disconnecting. A new build takes effect after closing all open Pismak tabs and reopening the app.

The portable launcher streams assets in 64 KiB chunks. Closing a tab during a download leaves the local server running. Stop it with Ctrl+C.

## Preparing a release

After installing dependencies, run `npm run release`. The script builds in a fresh temporary directory and compares both packages. The `release/` directory contains the PYZ launcher, web archive and SHA-256 checksums. On Linux, run `sha256sum -c Pismak-0.23.0-SHA256SUMS.txt` in that directory. Use a checksum file obtained from a trusted source. The compatibility report receives the app version at build time. Changes to npm scripts alone leave the offline cache intact.

Extract `Pismak-0.23.0-web.zip` to the root of a dedicated HTTPS origin. Use a host that supports `_headers` or configure [equivalent headers](static/headers.json). Serve `.mjs` as JavaScript, `.wasm` as `application/wasm` and `.traineddata.gz` as gzip files without transparent decoding. Keep original paths, the license and third-party notices. Do not rewrite missing resources to index.html.

Before opening access, test both languages, offline reload, PDF import and TTF export on the target domain. Verify real scans with permission, a private security reporting channel and a public commercial license contact. Separately review Git history and distribution rights before making the repository public.

[Recognition results and methodology](docs/recognition.md) · Run `npm run test:ocr` after `npm run release`. With the original UCI ZIP, use `npm run test:digits -- /path/to/pen.zip`. Append `--photos` after the ZIP path to measure digit recognition with JPEG compression, blur, shadow and rotation. Both runs report aggregate counts.

Both packages are built in a temporary directory, checked together and replaced one file at a time. Restart an existing launcher to use the new release. Close it before rebuilding on systems that lock open files. The checksums are published last.

## Verify

```bash
npx playwright install chromium
npm test
npm run check
```

After building the app, run `npm run test:fonts` to check 20 fonts in Chromium. The full run `npm run test:fonts -- --full` covers 40 languages separately and one combined set across five profiles and four formats, producing 820 files in memory. It prints one JSON record per profile and set. The test checks font loading, glyph visibility and rendered advances at 96 px, allowing up to 2 px of rounding difference for CFF-based OTF relative to TTF. Outlines come from synthetic samples made with the bundled DejaVu Sans font.

After building the app, optionally run `npm run test:scans`. The test generates synthetic grids with stems, detached dots and empty cells. Run `npm run test:scans -- --full` to cover four image variants for each language, orientation and cell count from 4 to 16. Add `--stress` to run seven more demanding conditions instead. Split longer runs with `--shard=1/2` and `--shard=2/2`. Use `--json` for one record per page on standard output. Unreadable pages, mapping errors, empty glyphs, missing second contours or ink in empty cells fail the run. Extra contours are reported separately. These tests measure synthetic stroke recovery and do not assess handwriting OCR accuracy.

[Browser code](static/js/) uses [catalogues](data/) and [translations](locales/). [Sheet generation](app/templates/), [scan processing](app/processing/) and [FontTools](app/fonts/) run locally. Rebuild after changing source files. See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md).

To compare project patterns locally, see [recognition tests](docs/recognition.md) and run `npm run test:patterns -- /path/to/character+trajectories.zip`. The optional test requires NumPy and SciPy. A normal installation does not need these packages.

Recheck faint JPEG strokes with `npm run test:scans -- --full --stress --mode=light --json`. The command also checks that the original pixels are untouched and that a real white gap remains open. `extra` counts cells with more than two outlines, including holes or fragmented lines.

A QR code that fails the usual sampling sizes gets one additional attempt at 300 × 300 pixels if the crop resembles a QR code. Keep all four markers and the code visible.

For very small grids, check faint strokes in the scan preview. Automatic cleanup ignores tiny pale traces on printed lines in otherwise blank letter cells and on digits 0–9. Adjust the threshold in the editor to revisit the original crop.

To measure connected strokes, run `npm run test:patterns -- /path/to/character+trajectories.zip --joined` after building. See [recognition tests](docs/recognition.md) for what the artificial joins measure.

## Limits

The grid position determines the character. Pismak cannot correct a letter written in the wrong cell. Empty cells are skipped. The preview may use a system font for missing characters. NFC normalization covers decomposed input with precomposed equivalents. Complex scripts and arbitrary combining sequences require additional shaping support. Automatic kerning covers selected pairs. Add manual pairs for other combinations. Automatic strokes connecting lowercase letters are experimental. Alternates and ligatures depend on OpenType support in the receiving application. Test a real print and scan before relying on a final font.
