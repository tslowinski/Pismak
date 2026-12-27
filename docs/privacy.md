# Privacy

**English** · [Polski](privacy.pl.md)

Pismak processes scans, drawings and font data in the browser. The server delivers application resources and may log ordinary requests, including IP addresses. The app has no analytics, accounts or scan upload endpoint. The QR on paper contains the project identifier, page settings, characters and, for large sets, the printed exercise text. Treat it as part of your document.

IndexedDB stores the current project, including outlines and author metadata. Separate copies from tab conflicts or recovery remain available to download and delete under Project even after starting a new project. The browser caches the app for offline use and stores the theme preference. Original scans are not archived by Pismak. A new project replaces the active one. To erase local data on a shared device, clear site data and remove downloaded files separately. Back up your work before clearing storage. Project files are unencrypted. Obtain consent before using someone else’s handwriting.

Free handwriting recognition runs locally. The project does not store transcripts. After confirmation, selected character crops stay in tab memory for comparison in the editor.

**Project → My projects** stores a separate copy on this device when you request it. Each entry contains the project, a label, a date and a variant count. Starting another project leaves the copies in the library. You can delete individual copies or clear all site data.

If browser storage is blocked, you can still draw and export fonts. Use **Save project .pismak** in the warning before closing the tab. Theme changes apply in the current tab.

The Help compatibility check uses digits drawn by the app. Its TXT report contains the version, browser feature availability, test outcome and offline status. You can preview and download it locally. Pismak does not transmit the report. The issue link opens GitHub, an external site where issues are public.

Downloading a PNG page or TXT transcript creates a separate unencrypted file on your device. It contains the handwriting or the page transcript respectively. Delete downloaded files separately on shared devices. Closing review clears the TXT drafts from the dialog.

A .pismak-library file contains all named copies including glyph outlines, copy names and author information. Automatic recovery records are excluded. Transfer this file securely between your devices. Keep it out of public issues.

A downloaded PNG may contain the entire handwritten page. A TXT file may reveal the original words. A `.pismak-library` file contains named copies with drawings and author information. Adding glyphs from another project copies drawings without the author data. Get permission before using them. Removing a local project does not remove downloaded copies. Keep these files out of public issues.

**My glyphs** and **My connected writing** build temporary reference patterns in memory from the open project. Additional OCR passes process image copies on this device. These modes do not upload examples or train a shared model. Exporting only characters in the preview can reveal which letters were used.
