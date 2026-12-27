# Changelog

**English** · [Polski](CHANGELOG.pl.md)

## 0.23.0 · 2026-12-27

- Add a repeatable benchmark for joined, mixed and thick strokes and a dedicated beta report template.
- Place letter boundaries jointly inside connected words using the original and deskewed column densities. Keep explicit gaps and manually fixed cuts.
- Add experimental connected handwriting recognition from local glyphs. Propose characters and cuts together, with word gaps, alternatives and explicit review.
- Reuse per-column bounds and skip references that cannot reach the first two positions. Test cancellation, duplicate variants and excluded samples.
- Keep manual cuts outside a corrected span when the number of characters changes.
- Add optional OCR passes for uncertain lines with stroke thinning, width and slant adjustment, and comparison of matching word boxes.
- Add zoom and one-pixel controls for neighboring letters on narrow screens.
- Keep joined letter cuts beside a separated punctuation mark and add a period benchmark.
- Keep import errors and restored copy counts visible after an asynchronous library refresh.
- Extend portable beta checks, document data handling and publish an optional five-font OCR comparison.
- Announce both letters of a selected cut and show static single-letter previews without an inactive slider.
- Include an editable blank A4 project and a four-page illustrated Polish guide in the beta package.
- Stream bundled files in 64 KiB chunks and handle browser disconnects without hiding unrelated read failures.

## 0.22.0 · 2026-12-27

- Added input reordering, PNG downloads for on-screen notes and warnings before discarding them.
- Page transcripts now round-trip through UTF-8 TXT with a draft preview, length checks and one-step undo.
- The editor detects clipping and can center and fit the original ink, including detached marks, after rotation or scaling.
- Cancelled gestures restore strokes, pan position, redo history and manual letter boundaries. A pen eraser works without switching the drawing tool.
- Added offline export and atomic import of named library copies, with duplicate detection.
- Large galleries now render nearby thumbnails on demand and release previous previews on project changes.
- Compare separated handwriting locally with project variants and flag unverified suggestions before import.
- Export only glyphs used by the preview text. Check missing characters and retain variants, ligatures and spacing.
- Coalesce rapid changes during autosave while retaining conflict recovery between tabs.
- Fill empty project slots from another file with a count before import and a single undo.
- Add A4 alphabets and practice sentences in Albanian, Basque, Bosnian, Irish, Macedonian, Maltese, Scottish Gaelic and Welsh.
- Find sheet languages by local, English or Polish name or two-letter code. Preserve selection order across UI languages.
- Add an offline regression benchmark for project patterns using a separately supplied UCI archive.
- Repair five-pixel gaps in pale JPEG strokes only when the entire gap is within four levels of the ink threshold. Add horizontal and vertical gap tests.
- Stage and verify replacement packages before replacing a live launcher. Add portable regression checks and bilingual beta and privacy notes.
- Retry a difficult QR crop at 300 × 300 pixels and test an upside-down landscape sheet.
- Suppress tiny pale guide fragments on otherwise blank letter cells and ASCII digits. Preserve punctuation and detached marks on letters.

## 0.21.0 · 2026-12-26

- For separated handwritten letters, match gaps on both the original and the deskewed line before estimating character widths.
- Added offline digit transcription with per-digit alternatives, a reproducible training script and CC BY 4.0 model attribution.
- Linked each candidate to its position in the transcript. Kept manual cuts during same-length corrections, including composed accents.
- Added a local compatibility test, a previewable TXT report and a public beta testing guide.
- Added a temporary handwriting pad with undo and redo. Its pages join the existing OCR queue without the guides.
- Verify checksums and test beta features in the portable package before uploading the temporary Actions artifact on the 0.21.0 branch.
- Added a third local OCR pass for uncertain lines, unique alternatives with a position counter, and two-way checks before replacing a word.
- Added four simulated photo conditions for handwritten digit tests.
- Added reproducible offline text and digit measurements, including mismatched line lengths and limits of the evaluation.
- Isolated the app version at build time so changing npm test scripts no longer invalidates the offline cache.

## 0.20.0 · 2026-12-26

- Keep named project copies in a local library with dates and variant counts. Open, download and delete copies independently of the active project.
- Stay in the current view if a language switch encounters a conflicting tab or storage error.
- Full-resolution A4 sensitivity adjustments and reversible suggestions for merged punctuation and dots.
- Start a missing accented letter from a reviewed base, with variant matching and undo.
- Website kit with WOFF2, WOFF fallback, CSS and an editable example generated from the exported characters.
- Continuous handwriting import preserves page positions and supports partial recovery from corrupt photos, invalid PDFs and password-protected documents.
- Undo and redo line corrections, restore automatic letter cuts and keep separate transcript drafts when switching pages. Splitting at the start of the row now respects the cursor.
- Fixed default handwriting variant for preview and font export. Retains stylistic alternates and ligatures and handles missing variant numbers.
- Replace one uncertain OCR word without changing the rest of the line. Keep review hints on the other words.
- Start the app, change themes and download a project backup even when browser storage is blocked.
- The A4 calibration sheet now previews a selection of characters from the current project before download.
- Two-page [A4 starter sheet](examples/Start-A4.pdf) with Polish characters, punctuation and a continuous writing exercise.
- Improved continuous writing segmentation in WebKit to retain a narrow stem between wider letters.

## 0.19.0 · 2026-12-26

- Grid and handwriting imports flag punctuation with potentially merged strokes or missing dots for manual review.
- Edit variants directly from the sample and return to the same sentence.
- Adjust baseline and left and right spacing per variant with preview and undo on desktop and mobile.
- Store up to 256 manual kerning pairs, including accented characters, in each project.
- Preserve the proportions of tall marks and repair small JPEG gaps in faint strokes.
- Build large kerning tables more efficiently and reuse the TTF preview in ZIP exports. Stop font generation and retry.
- Wrap long words in A4 samples, reserving room for accents and descenders. Limit samples to 20 pages.
- Repeatable Chromium matrix for TTF, OTF, WOFF and WOFF2 export.
- The portable server rejects write methods with HTTP 405 and lists GET and HEAD in its Allow header.

## 0.18.0 · 2026-12-26

- The OCR comparison uses revised confidence thresholds for uncertain readings. Alternate readings and manual corrections remain available.
- Stop imports without losing the file list and review partially read batches before accepting valid sheets.
- The scanner retries small QR codes, recovers faint ink and flags possible missing dots. Projects keep review hints without source crops.
- Zoom to 300%, pan, use the landscape phone layout and find missing glyphs directly from the font sample.
- Font export preserves uppercase ogoneks and corrects joined glyph bearings and non-Latin PostScript name collisions.
- A repeatable A4 scan matrix covers different resolutions, lighting and rotations.

## 0.17.0 · 2026-12-21

- Search the filtered gallery by character and save directly to advance through matches or scan cells.
- Mobile editing includes larger controls, sticky save buttons and optional scan comparison. Additional touches no longer connect separate strokes.
- Undo and redo shortcuts, discard confirmation and validation of imported images protect edits. Redo now preserves explicit glyph deletion.

## 0.16.0 · 2026-12-20

- A portable PYZ launcher runs with standard Python. The web archive includes headers for static HTTPS hosting.
- The app includes licensing terms, privacy information and an offline sample PDF. Offline installation can be retried.
- Release builds compare packaged assets, write SHA-256 checksums and test local offline export. Tagged builds upload GitHub Actions artifacts for 14 days.

## 0.15.1 · 2026-12-17

- Improve narrow letter separation in handwriting and retain the lighter threshold for punctuation.
- Sample confirmation becomes available after the last transcript edit is processed. The table no longer moves the button during confirmation.

## 0.15.0 · 2026-12-17

- Import a single PDF or photos containing both grids and continuous writing. Pismak straightens pages and separates handwritten lines from the printed model.
- Check the suggested text for each rule. Adjust boundaries, compare samples and keep variants before committing.
- The exercise QR stores the selection or printed lines. Older 0.14.5 sheets may need the original project. Tests include simulated scans and photos.

## 0.14.5 · 2026-12-15

- The Polish sample includes five grids and a sixth A4 page with a passage covering the alphabet, lowercase and uppercase sequences and ruled space for handwriting.
- Sample sentences are available in 32 languages. The sequences cover letters from all selected sets.
- The exercise is optional and skipped during grid scanning.

## 0.14.4 · 2026-12-15

- The preview, printed sheets and PDF support a grid, dots or droplets and faint letters to trace on every page.
- Existing projects retain their backgrounds. The updated Polish sample includes 80 models on five A4 pages.

## 0.14.3 · 2026-12-15

- Choose pages for print or download and jump directly to a preview page. QR codes retain the original page numbers.
- Fit to paper reuses character counts for each group.
- The Polish A4 sample now contains 5 pages of 16 cells each. Tests still cover reading the older 30-cell layout.

## 0.14.2 · 2026-12-15

- All A4 sheets support 4 to 16 cells per page. The default 80 characters take 5 pages.
- Pismak distributes characters across pages to keep at least four cells without repeating letters. The scanner skips unlabeled cells.
- New sheets use PS6 codes. Older scans and projects remain readable.

## 0.14.1 · 2026-12-15

- All sheets, including calibration and missing-cell sheets, now use A4. Both orientations, presets, custom cell sizes and reading older formats remain available.

## 0.14.0 · 2026-12-15

- Six print profiles, automatic orientation selection and warnings for small cells.
- Cell sizes from 10 to 35 mm in 0.5 mm steps and minimum margins from 7 to 20 mm. QR restores the dimensions while earlier sheets remain readable.
- Vector markers, QR, borders, guides and a 50 mm reference line in PDF. Calibration sheets keep the selected layout.

## 0.13.0 · 2026-12-14

- Letter boundaries can follow gaps between overlapping strokes. Manual adjustments remain available.
- Sample cards show the page, line and reasons for warnings. Filter samples needing review.
- Repeated free handwriting imports keep existing letters by default. Compare, replace or add variants.
- A progress bar and a list of missing characters and variants help prepare a follow-up sheet.

## 0.12.0 · 2026-12-13

- Noncommercial use of Pismak is free. Commercial use requires a separate paid license in advance.
- Protect work against tab conflicts, unsupported project records and failed outline tracing.
- Compare duplicate sheet scans, preserve exclusions and clear stale previews on undo.
- Separate shareable fonts from project backups, retry PDF recognition at higher resolution and split sheets into batches of 20.
- Adjust letter boundaries with the keyboard in free handwriting mode.

## 0.11.0 · 2026-12-13

- Retry uncertain lines using a straightened copy and compare suggestions with the “Alternative reading” button.
- Improve faint handwriting detection, remove small specks and associate detached dots with letters below.

## 0.10.0 · 2026-12-13

- Scan review and corrections, A5 printing and A4 grids with up to 192 cells.
- Font creation from plain handwriting without a QR code and an app version in the footer.
- Multi-page handwriting import, six OCR languages, grid removal, perspective correction, line editing and up to five variants per character.
- Adjustable smoothing, kerning for accented letters and FontTools 4.69.1 with bounded WOFF2 verification.

## 0.9.0 · 2026-12-13

- Moved scans and font creation into the browser. Removed PyMuPDF and the server-side `/template` and `/font` endpoints. Rebuild with Node.js 24 and Python 3.12.
- Added 32 language sets, English and Polish UI, printable QR sheets, a glyph editor, local projects, offline mode and multiple export formats.
- Added MIT terms for original code and automated checks. The original Polish PDF remains supported.
