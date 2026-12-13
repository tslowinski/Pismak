# Pismak

[Polski](#polski) · [English](#english) · [Przykładowy szablon / Sample template (PDF)](Pismak-PL.pdf)

## Polski

**Pismak zamienia Twoje odręczne pismo w font TrueType (TTF).** Wydrukuj szablon A4, wpisz znaki i prześlij zdjęcia lub skan. Przed pobraniem fontu możesz wpisać własny tekst i sprawdzić, których znaków brakuje.

### Jak stworzyć font

1. **Wybierz znaki.** Połącz zestawy z 16 języków, w tym litery ze znakami diakrytycznymi. Wybierz wielkie i małe litery, cyfry lub interpunkcję. Wspólne znaki pojawią się tylko raz. Interfejs jest po polsku.
2. **Pobierz i wydrukuj PDF.** Wybierz 20, 30, 42 lub 56 pól na stronie. [Polski szablon](Pismak-PL.pdf) zawiera 80 znaków na trzech stronach po maksymalnie 30 pól.
3. **Wypełnij pola.** Pisz ciemnym pisakiem pod etykietą, opierając litery na dolnej ciągłej linii. Zostaw odstęp od ramek. Zrób zdjęcie całej kartki w równym świetle, tak aby było widać wszystkie cztery znaczniki.
4. **Prześlij PDF, JPG lub PNG.** Strony z tego samego zestawu możesz wgrać w dowolnej kolejności. Limit jednego przesłania wynosi 20 stron i 48 MB. Przeglądarka zapamiętuje ustawienia ostatnio pobranego szablonu. Na innym urządzeniu wybierz je ponownie.
5. **Nadaj fontowi nazwę i wygeneruj go.** Sprawdź podgląd i listę brakujących znaków, a następnie pobierz plik TTF.

### Jak Pismak odczytuje znaki

Serwer wykorzystuje znaczniki ArUco do identyfikacji strony i korekty perspektywy. Następnie zamienia kontury pisma na glify. Położenie pola określa kod Unicode. Jeśli wpiszesz „a” w polu „ą”, po naciśnięciu „ą” zobaczysz „a”. Puste pola są pomijane, a cienie i zabrudzenia mogą pojawić się w foncie. Aplikacja nie archiwizuje przesłanych skanów.

### Uruchomienie lokalne

W katalogu projektu użyj Pythona 3.12. Poniższe polecenia są przeznaczone dla systemów Linux i macOS.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python test_app.py
python app.py
```

Otwórz [localhost:3000](http://localhost:3000). Serwer deweloperski nasłuchuje na wszystkich interfejsach sieciowych. Używaj go w zaufanej sieci.

Przed publicznym wdrożeniem skonfiguruj produkcyjny serwer WSGI, limity przesyłania i izolację przetwarzania dokumentów. Sprawdź warunki licencji PyMuPDF (AGPL lub licencja komercyjna). Licencje dołączonych krojów znajdziesz w katalogu [static](static/).

---

## English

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
