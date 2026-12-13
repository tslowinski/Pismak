# Pismak

[English](README.md) · **Polski** · [Drzewo repozytorium](docs/repository-tree.md) · [Przykładowy PDF](Pismak-PL.pdf)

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

## Struktura repozytorium

[app.py](app.py) uruchamia serwer Flask i generuje pliki PDF oraz fonty. Katalog [static/](static/) zawiera interfejs przeglądarkowy, fonty i licencje. [test_app.py](test_app.py) sprawdza przetwarzanie skanów. [Pełne drzewo repozytorium](docs/repository-tree.md) obejmuje wszystkie śledzone ścieżki. Aby je sprawdzić, uruchom `python scripts/check-repository.py` w katalogu głównym.
