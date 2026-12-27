# Pismak 0.23.0 · beta tests

**English** · [Polski](beta.pl.md) · [Getting started](../README.md) · [Privacy](privacy.md)

Pick one task. Use a separate browser profile or back up your project as a .pismak file first. The beta can split letters incorrectly. Work on a copy. Non-commercial use is free. Commercial use requires a paid [license](licensing.md) in advance.

## Try connected writing in 0.23.0

1. **Start without reference letters.** Write “Little letters.” and “Will it work?” on two lines in your usual style. Leave spaces between words. Use the same image twice under **Free handwriting**. Pick English first with the extra readings off, then with them on. Before editing, count missing lines, incorrect words and dropped punctuation separately. The extra passes take longer and may also introduce errors.
2. **Check a boundary.** Correct the transcription, then choose **Zoom cuts**. Move to a pair of connected letters and shift the boundary by one pixel. Undo and redo. Insert a missing letter elsewhere and check the first boundary. Compare the dot in the sample with the page.
3. **Try your own references.** Save several reviewed variants of a, m and t. Choose **My connected writing** for a fresh image of “mat tam”. Connect the strokes within each word. Check the space, the second choices and the cuts before confirming. Try a letter missing from the project. Expect to type it yourself.
4. **Report the outcome.** Include the mode, whether extra readings were enabled, the number of distinct reference letters and how many cuts needed manual adjustment. Share counts, device and browser only. See [measurements and limitations](recognition.md).

## Without a printer

1. Open Help and run the beta compatibility check. Reading 017 should show OK. A browser may expose storage features while blocking writes. Test saving separately.
2. Load the demo in Scans. Edit a stroke and undo the change. Inspect the text preview and download a TTF.
3. Save your project to a file and reopen it in Pismak. Compare the strokes and spacing. Once offline mode is ready, disconnect from the network and reload the same address.
4. Choose free handwriting and **Write on screen**. Write two lines, undo and redo a stroke, add the page and start recognition. Check that the preview has two lines without the guides.

## With paper

- **A4 sheet.** Print the [starter sheet](../examples/Start-A4.pdf) at 100%. Fill all 16 cells with a dark pen. Photograph the whole first page with the QR code and four markers. Import it in sheet mode. Compare dots, accents and tails against the paper. Preview “Zażółć gęślą jaźń!”.
- **Free handwriting.** Write two lines on plain paper, “The red boat sails” and “A letter to my friend”. Choose free handwriting and English. Count incorrect lines before making changes. Correct the text and follow a sample’s page link. It should select the corresponding letter. Adjust cuts manually for connected letters.
- **Digits.** Write 017 and 9856243 on separate lines. Leave gaps between digits. Choose **Digits only 0–9**. Check both sequences and the leading zero. Avoid real identifiers. Unclear lines may require manual transcription.
- **Phone.** Repeat a task in portrait and landscape. With the keyboard open, check that you can scroll to a line, edit and confirm it.

## Check the changes in 0.22.0

- **Languages and print.** Clear the default language. Search for `Cymraeg`, then `de`. Switch the interface language. Welsh should remain first. Look for Ŵ, ŵ, Ŷ and ŷ on the practice sheet. Print on A4 at 100%.
- **Personal samples.** Save several different glyphs. Select **My glyphs** and write them separately on screen. Open the alternatives below the row. Correct one letter. Other suggestions should still need review. Compare them to the original before confirming.
- **Order and corrections.** Add two pages, change their order and save the first page as a PNG if it was written on screen. After recognition, download the TXT file. Leave one line blank to skip it, import the draft and undo. In the editor, move a glyph outside the frame, fit it back inside and undo.
- **Files.** Save two named copies, download the library and restore it in a different profile. Importing it twice should not duplicate the copies. Add missing glyphs from another `.pismak` file, compare existing drawings and undo the import.
- **Export.** Load the demo, enter “Pą” in the preview and export only the characters in the text. Expect two SVGs and four font formats in the ZIP. Turning off this option should restore the full set.

## Feedback

[Open a public GitHub issue](https://github.com/tslowinski/Pismak/issues/new?template=bug.md). Describe one problem, the steps, expected result and actual result. Include the version, browser, OS and mode. For recognition problems include line and error counts. Optionally paste the reviewed report from Help. Keep scans, signatures, QR codes, project files and personal information private. Follow the [security policy](../SECURITY.md) for security issues.
