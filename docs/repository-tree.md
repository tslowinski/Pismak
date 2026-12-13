# Repository tree / Drzewo repozytorium

[English README](../README.md) · [Polskie README](../README.pl.md)

## English

The tree below lists every path in the Git index. Run `python scripts/check-repository.py` from the repository root to verify it. After staging added, moved or deleted files, review the descriptions in `NOTES` in the script, run `python scripts/check-repository.py --write-tree` and stage the updated document.

## Polski

Poniższe drzewo obejmuje wszystkie ścieżki w indeksie Git. Aby sprawdzić jego zgodność, uruchom `python scripts/check-repository.py` w katalogu głównym. Po dodaniu zmian ścieżek do indeksu sprawdź opisy w słowniku `NOTES` w skrypcie, uruchom `python scripts/check-repository.py --write-tree` i dodaj zaktualizowany dokument do indeksu.

```text
Pismak/
├── .gitignore                     # Local files excluded from Git / pliki lokalne pomijane przez Git
├── Pismak-PL.pdf                  # Polish A4 sample / polski szablon A4
├── README.md                      # English guide / instrukcja angielska
├── README.pl.md                   # Polish guide / instrukcja polska
├── app.py                         # Flask server and font generator / serwer Flask i generator fontów
├── docs/                          # Documentation / dokumentacja
│   └── repository-tree.md         # Generated tree / wygenerowane drzewo
├── requirements.txt               # Python dependencies / zależności Pythona
├── scripts/                       # Maintenance scripts / skrypty pomocnicze
│   └── check-repository.py        # Tree generator and check / generowanie i kontrola drzewa
├── static/                        # Web interface, fonts and licenses / interfejs, fonty i licencje
│   ├── Caveat-OFL.txt
│   ├── Caveat.ttf
│   ├── DejaVu-license.txt
│   ├── DejaVuSans.ttf
│   ├── Manrope-OFL.txt
│   ├── Manrope.ttf
│   ├── index.html                 # Page layout / układ strony
│   ├── main.js                    # Template setup and uploads / konfiguracja szablonu i przesyłanie plików
│   └── style.css                  # Page styles / style strony
└── test_app.py                    # Scan processing tests / testy przetwarzania skanów
```
