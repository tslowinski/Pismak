# Handwriting recognition in 0.23.0

**English** · [Polski](recognition.pl.md) · [Beta tasks](beta.md)

These measurements use controlled images in Chromium on Linux. They cannot establish accuracy on phone photos or cursive notebooks. Review the transcript and cuts before importing. Keep a project backup when changing versions.

## Connected writing

Use the UCI ZIP described below. Run `npm run test:patterns -- /path/to/character+trajectories.zip --joined`. The test renders 2758 held-out single-stroke letters from one writer in 276 rows. It connects the edges of successive letters with artificial Bézier strokes. The same examples appear in three versions. The thin bridge is 3 px wide, the thick one is 6 px, and the mixed version leaves a gap after every third letter. Each character has five separate reference samples. These are controlled combinations of real pen movements. They do not measure naturally written cursive.

**Recognition** uses only the image and the reference bank. `edits` sums row-level Levenshtein distances. `exact` counts identical rows. `correct` and `topTwo` are positional counts for equal-length rows only, and `unaligned` counts letters in the remaining rows.

**Segmentation** receives the correct transcript but no OCR boxes. `near` counts cuts within 8 px of the bridge midpoint at mid-height out of 2482 `boundaries`. It measures placement, not how the final glyph looks. The 0.22.0 baseline placed 1050, 996 and 796 cuts within tolerance for joined, mixed and thick strokes. Its isolated-glyph reader needed 2736, 2383 and 2733 edits respectively.

Results for 0.23.0 with **My connected writing** and five examples per letter. These samples were used to compare methods during development.

| Connection | Edits | Exact rows / 276 | Nearby cuts / 2482 |
|---|---:|---:|---:|
| Thin | 439 | 59 | 1512 |
| Mixed | 415 | 62 | 1722 |
| Thick | 713 | 13 | 1045 |

Even on these controlled joins, most lines require a correction. For thick strokes, start with the transcript if available. Inspect overlapping letters and small marks before importing.

Replace `--joined` with `--punctuation` for the same rows with a synthetic period. With a known transcript, `dots` counts final boundaries in the gap between the last stroke and the period. This test does not measure recognition of punctuation.

For thin, mixed and thick strokes respectively, 0.23.0 placed 257, 258 and 252 cuts in the final gap out of 276. Before treating punctuation separately (commit `4fa3a33`) these counts were 141, 116 and 145. The dot is a fixed 9 × 10 px rectangle placed after the last letter.

## My glyphs in 0.22.0

This optional mode matches separate marks against existing project letters and digits without warning flags. It compares ink coverage, edge directions and aspect ratio. Similarity out of 100 is not a probability. A character absent from the reference set can be mistaken for another. Touching letters can become one suggestion. An empty result can be transcribed manually. Check alternatives and add word spaces before confirming.

Exploratory test using [Ben Williams, Character Trajectories, UCI](https://doi.org/10.24432/C58G7V) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). We integrated stylus velocities, cropped by pressure and rendered the 20 single-stroke lowercase letter classes from one writer in artificial rows. With shuffle seed 42, five examples per letter were reserved as templates. Of the 2758 other letters, the first suggestion was correct 2209 times with one template per letter and 2506 times with five. In the latter case one of the first two suggestions was correct 2681 times. Unread rows count as errors. We used these examples to compare methods. They cannot establish accuracy for other writers, diacritics or connected script.

To repeat the experiment, download the original ZIP from the UCI link above. In a separate test environment with NumPy and SciPy installed, run `npm run build` then `npm run test:patterns -- /path/to/character+trajectories.zip`. Use the same Python environment for both commands. The script checks the ZIP digest and never sends the samples to a server. It outputs JSON for each combination of 1, 3 or 5 references per letter and four rendering settings. The results above refer to `clear`. In each record, `correct` is the number of first choices matching the original, `topTwo` includes correct alternatives, and `unaligned` counts all letters in rows with the wrong number of suggestions. All three are relative to `total`.

## Extra readings in 0.23.0

After building the package, run `npm run test:ocr -- --careful`. For the cursive test, place local copies of the five Google Fonts TTF files below in one folder and run `npm run test:ocr -- --cursive=/path/to/fonts` twice, adding `--careful` on the second run. The script does not download fonts. It renders all three phrase groups using each font at 89 px. The cursive test omits Ukrainian to avoid fallback for Cyrillic. Some individual characters can still use fallback fonts.

| Font | Local name | SHA-256 |
| --- | --- | --- |
| [Playwrite PL](https://github.com/google/fonts/tree/main/ofl/playwritepl) | `playwritepl.ttf` | `f1c9acaad13fddb86bc37be5c54f0b5b6afcede87a2237a5c8421411e20bcba3` |
| [Marck Script](https://github.com/google/fonts/tree/main/ofl/marckscript) | `marckscript.ttf` | `504de8cc6f919163bc9afb67b9bc208d258230c5e8d00cb82ec52474f9fafc3b` |
| [Dancing Script](https://github.com/google/fonts/tree/main/ofl/dancingscript) | `dancingscript.ttf` | `21808625578fe8d8cd10cb684be546dca077b27cd03a53a2f1ec11dc743c924c` |
| [Pacifico](https://github.com/google/fonts/tree/main/ofl/pacifico) | `pacifico.ttf` | `5b6c0d5334a7bf77dea52b975c5a0c408878c0f7115ed5b6fb151f634b7bf701` |
| [Allura](https://github.com/google/fonts/tree/main/ofl/allura) | `allura.ttf` | `9c142b2e515832c0dfc4ff8b8ea18f40314943bf937b72e2b23c4661bac14cc6` |

| Images | Rows | Exact rows, 0.22.0 → extra | Character edits, 0.22.0 → extra |
| --- | ---: | ---: | ---: |
| Five cursive fonts | 450 | 230 → 238 | 635 → 506 |
| Standard, six languages | 432 | 299 → 299 | 214 → 210 |

We compared the default 0.22.0 recognition with 0.23.0 using extra readings. We used the same images to compare approaches during development. For the cursive fonts, 28 lines needed fewer edits, 416 the same number and 6 more. Two previously correct rows became incorrect. The three groups contain 90 distinct Latin-script test lines, repeated for each font. These are synthetic inputs, with repeated content and no independent handwriting sample. The extra passes are optional. Check the original image, especially for spelling and accents.

## Free handwriting

After [installing the tools](../README.md), run `npm run release` and then `npm run test:ocr`. The script starts the local PYZ on an available port, waits for offline readiness, disconnects the browser context from the network and imports JPEG files. A line count mismatch fails the run. The output reports exact line matches (`exact`) and total Levenshtein distance (`edits`), including spaces, case, accents and punctuation.

The [fixture](../tests/ocr-phrases.json) includes 108 lines in six languages. Each is rendered four times in print, Caveat, slanted handwriting and rotated blurred handwriting. The fixture was used to select settings. Results can vary with font rasterization and browser versions.

| Group | Lines | Exact in 0.20.0 | Exact in 0.21.0 | Edits in 0.20.0 | Edits in 0.21.0 |
| --- | ---: | ---: | ---: | ---: | ---: |
| First two groups | 288 | 194 | 199 | 164 | 154 |
| Additional phrases | 144 | 98 | 100 | 68 | 60 |
| Total | 432 | 292 | 299 | 232 | 214 |

When readings are uncertain, 0.21.0 also tries a slanted copy. For Ukrainian the extra pass can cause errors, so the app preserves existing readings and offers alternatives. The app does not use a dictionary of test phrases.

## Digits

Download the [original UCI archive](licenses/pen-digits.txt) outside the repository and run `npm run test:digits -- /path/to/pen.zip`. You will need Playwright Chromium and gzip with .Z support. The script verifies the archive digest and reads only pendigits-orig.tes.Z. It does not save samples. The model was trained on 7,494 digits from 30 writers. Testing used 3,498 digits from the other 14 writers. Each variant reuses the same trajectories in rows of ten with a shorter final row.

| Variant | Correct | Incorrect | Digits in rows with length mismatches |
| --- | ---: | ---: | ---: |
| Standard gaps | 3371 | 87 | 40 |
| Narrow gaps | 3373 | 85 | 40 |
| Uneven gaps | 3372 | 86 | 40 |
| Thin light strokes | 3311 | 97 | 90 |
| Thick strokes | 3382 | 96 | 20 |

If lengths differ, the entire row counts toward the last column. Scores out of 100 help prioritize review. Even a high score can be wrong.

### Simulated photos

Use `npm run test:digits -- /path/to/pen.zip --photos` to test the same digits with rule removal enabled. Each image passes through JPEG at quality 0.74. The blur radius is 1.2 px. The shadow is a gradient on a blurred page. For the last case, the image rotates about 2.9° and scales to 92%. A missing row counts all digits on the page as unaligned. This test does not model any specific camera.

| Image | Correct | Incorrect | Length mismatch |
| --- | ---: | ---: | ---: |
| JPEG | 3370 | 88 | 40 |
| Blur | 3373 | 85 | 40 |
| Shadow | 3368 | 90 | 40 |
| Rotation | 3372 | 86 | 40 |

## Letter boundaries

A separate experiment used a known transcript and 2,858 samples from [Character Trajectories, Ben Williams, UCI](https://doi.org/10.24432/C58G7V). These were isolated letters by one writer arranged in simulated lines. With 22 px gaps, the number of letters with under 95% of pen points assigned to their intended crop fell from 395 to 0. With 8 px gaps, 3 letters remained below that threshold. This measures segmentation given known labels. It does not measure recognition of connected cursive. The repository excludes raw data.
