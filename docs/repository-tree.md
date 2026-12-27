# Repository tree / Drzewo repozytorium

[English README](../README.md) · [Polskie README](../README.pl.md)

## English

The tree below lists every path in the Git index. Run `python scripts/check-repository.py` from the repository root to verify it. After staging added, moved or deleted files, review the descriptions in `NOTES` in the script, run `python scripts/check-repository.py --write-tree` and stage the updated document.

## Polski

Poniższe drzewo obejmuje wszystkie ścieżki w indeksie Git. Aby sprawdzić jego zgodność, uruchom `python scripts/check-repository.py` w katalogu głównym. Po dodaniu zmian ścieżek do indeksu sprawdź opisy w słowniku `NOTES` w skrypcie, uruchom `python scripts/check-repository.py --write-tree` i dodaj zaktualizowany dokument do indeksu.

```text
Pismak/
├── .github/                       # Automation and issue templates / automatyzacja i szablony zgłoszeń
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug.md
│   │   ├── feature.md
│   │   └── handwriting.md
│   ├── dependabot.yml
│   └── workflows/
│       └── repository-check.yml
├── .gitignore                     # Local files excluded from Git / pliki lokalne pomijane przez Git
├── CHANGELOG.md
├── CHANGELOG.pl.md
├── CONTRIBUTING.md
├── CONTRIBUTING.pl.md
├── LICENSE
├── Pismak-PL.pdf                  # Polish A4 sample / polski szablon A4
├── README.md                      # English guide / instrukcja angielska
├── README.pl.md                   # Polish guide / instrukcja polska
├── SECURITY.md
├── SECURITY.pl.md
├── app.py                         # Local launcher / uruchamianie lokalne
├── app/                           # Server and browser modules / serwer i moduły przeglądarki
│   ├── __init__.py
│   ├── fonts/                     # OpenType export / eksport OpenType
│   │   ├── build.py
│   │   └── worker.js
│   ├── processing/                # Scan recognition / rozpoznawanie skanów
│   │   ├── connected.js
│   │   ├── digits.js
│   │   ├── ink.js
│   │   ├── input.js
│   │   ├── joins.js
│   │   ├── personal.js
│   │   ├── scan.js
│   │   ├── vector.js
│   │   ├── worker.js
│   │   └── writing.js
│   ├── server.py
│   └── templates/                 # Printable sheets / arkusze do druku
│       └── sheet.js
├── assets/                        # Fonts, licenses and icons / fonty, licencje i ikony
│   ├── fonts/
│   │   ├── Caveat-OFL.txt
│   │   ├── Caveat.ttf
│   │   ├── DejaVu-license.txt
│   │   ├── DejaVuSans.ttf
│   │   ├── Manrope-OFL.txt
│   │   └── Manrope.ttf
│   └── icons/
│       ├── icon.png
│       └── small.png
├── data/                          # Character catalogues / katalogi znaków
│   ├── character-sets/
│   │   ├── arrows.json
│   │   ├── brackets.json
│   │   ├── currencies.json
│   │   ├── digits.json
│   │   ├── fractions.json
│   │   ├── ligatures.json
│   │   ├── mathematics.json
│   │   ├── punctuation.json
│   │   ├── quotes.json
│   │   ├── symbols.json
│   │   ├── technical.json
│   │   └── typography.json
│   ├── languages/
│   │   ├── be.json
│   │   ├── bg.json
│   │   ├── bs.json
│   │   ├── ca.json
│   │   ├── cs.json
│   │   ├── cy.json
│   │   ├── da.json
│   │   ├── de.json
│   │   ├── el.json
│   │   ├── en.json
│   │   ├── eo.json
│   │   ├── es.json
│   │   ├── et.json
│   │   ├── eu.json
│   │   ├── fi.json
│   │   ├── fr.json
│   │   ├── ga.json
│   │   ├── gd.json
│   │   ├── hr.json
│   │   ├── hu.json
│   │   ├── is.json
│   │   ├── it.json
│   │   ├── lt.json
│   │   ├── lv.json
│   │   ├── mk.json
│   │   ├── mt.json
│   │   ├── nl.json
│   │   ├── no.json
│   │   ├── pl.json
│   │   ├── pt.json
│   │   ├── ro.json
│   │   ├── ru.json
│   │   ├── sk.json
│   │   ├── sl.json
│   │   ├── sq.json
│   │   ├── sr.json
│   │   ├── sv.json
│   │   ├── tr.json
│   │   ├── uk.json
│   │   └── vi.json
│   ├── models/
│   │   └── pen-digits.json
│   └── scripts/
│       ├── cyrillic.json
│       ├── greek.json
│       └── latin.json
├── docs/                          # Documentation / dokumentacja
│   ├── Poradnik-PL.pdf
│   ├── beta.md
│   ├── beta.pl.md
│   ├── licenses/
│   │   ├── mpl-2.0.txt
│   │   ├── pen-digits.txt
│   │   └── python-3.14.2.txt
│   ├── licensing.md
│   ├── licensing.pl.md
│   ├── privacy.md
│   ├── privacy.pl.md
│   ├── recognition.md
│   ├── recognition.pl.md
│   ├── repository-tree.md         # Generated tree / wygenerowane drzewo
│   ├── third-party-licenses.md
│   └── third-party-licenses.pl.md
├── examples/                      # Synthetic handwriting / sztuczne próbki pisma
│   ├── Start-A4.pdf               # Two-page A4 starter / dwustronicowy arkusz startowy A4
│   ├── Start.pismak
│   └── demo.json
├── locales/                       # Interface translations / tłumaczenia interfejsu
│   ├── en.json
│   └── pl.json
├── package-lock.json
├── package.json
├── playwright.config.js
├── requirements.txt               # Python dependencies / zależności Pythona
├── scripts/                       # Maintenance scripts / skrypty pomocnicze
│   ├── build.py                   # Offline build / budowanie aplikacji offline
│   ├── character-trajectories.py
│   ├── check-repository.py        # Tree generator and check / generowanie i kontrola drzewa
│   ├── digit-matrix.cjs
│   ├── font-matrix.cjs
│   ├── ocr-matrix.cjs
│   ├── personal-matrix.cjs
│   ├── portable.py
│   ├── release.py
│   ├── scan-matrix.cjs
│   └── train-digits.py
├── static/                        # Browser interface / interfejs przeglądarkowy
│   ├── css/
│   │   └── style.css              # Page styles / style strony
│   ├── headers.json
│   ├── index.html                 # Page layout / układ strony
│   ├── js/
│   │   ├── base.js
│   │   ├── cut-controls.js
│   │   ├── diagnostics.js
│   │   ├── download.js
│   │   ├── draw.js
│   │   ├── library.js
│   │   ├── line-history.js
│   │   ├── main.js                # Template setup and uploads / konfiguracja szablonu i przesyłanie plików
│   │   ├── notebook.js
│   │   ├── pairs.js
│   │   ├── project.js
│   │   ├── samples.js
│   │   ├── sw.js
│   │   ├── transcript.js
│   │   └── web.js
│   └── manifest.webmanifest
└── tests/                         # Browser and font tests / testy przeglądarki i fontów
    ├── browser.spec.js
    ├── legacy-30.pdf
    ├── ocr-phrases.json
    ├── personal-patterns.js
    ├── synthetic-digits.js
    ├── synthetic-font.js
    ├── synthetic-sheet.js
    ├── test_fonts.py
    └── test_release.py
```
