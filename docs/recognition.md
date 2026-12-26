# Handwriting recognition in 0.21.0

**English** · [Polski](recognition.pl.md) · [Beta tasks](beta.md)

These measurements use controlled images in Chromium on Linux. They cannot establish accuracy on phone photos or cursive notebooks. Review the transcript and cuts before importing. Keep a project backup when changing versions.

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
