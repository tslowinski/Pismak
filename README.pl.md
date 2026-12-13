# Pismak

[English](README.md) · **Polski**

**Zamień odręczne pismo w font na własnym urządzeniu.** Wydrukuj i sfotografuj arkusz albo rysuj bezpośrednio w edytorze. Pismak działa w przeglądarce bez zakładania konta. Interfejs jest dostępny po polsku i angielsku.

[Drzewo repozytorium](docs/repository-tree.md) · [Prywatność](docs/privacy.pl.md) · [Licencja](docs/licensing.pl.md) · [Historia zmian](CHANGELOG.pl.md)

## Tworzenie fontu

1. Połącz zestawy z 32 języków, zaznacz pojedyncze znaki, wpisz własny tekst Unicode lub dodaj symbole i ligatury. Wspólne litery pojawią się raz. Możesz przygotować do pięciu wariantów każdego znaku.
2. Wybierz A3, A4, A5 lub US Letter. Drukuj w skali 100% w pionie lub poziomie z 6, 12, 20, 30, 42, 56, 72 lub 90 polami na stronie. Zacznij od arkusza próbnego. W **Ustawieniach wydruku** zmienisz stronę etykiet, kontrast i grubość linii.
3. Pisz ciemnym pisakiem pod etykietami. Opieraj litery na dolnej linii, zostawiając pod nią miejsce na wydłużenia. Omijaj ramki. Fotografuj pojedyncze, płasko ułożone kartki w równym świetle. Uwzględnij cztery znaczniki narożne i kod QR. Możesz wydrukować ponownie wybraną stronę.
4. Dodaj pliki JPEG, PNG lub PDF w dowolnej kolejności. Jedna partia może obejmować 20 stron i 48 MB, a pojedynczy obraz do 32 megapikseli. QR identyfikuje stronę i pola. Przy długich zestawach niestandardowych zachowaj projekt, aby odtworzyć pełny wybór na innym urządzeniu. Działa również [pierwotny polski szablon](Pismak-PL.pdf).
5. Sprawdź oznaczone i puste pola. Możesz wydrukować tylko brakujące znaki. Edytuj znak myszą, rysikiem lub strzałkami z Shift. Spacja stawia punkt. Aby wykorzystać pismo z rodzinnych dokumentów, wczytaj w edytorze przycięte zdjęcie jednego znaku za zgodą autora.
6. Ustaw odstępy, wyrównanie do linii bazowej, pochylenie, grubość i metadane. Sprawdź podgląd przed pobraniem TTF, OTF, WOFF lub WOFF2. Możesz też wyeksportować próbkę PDF, kontury SVG albo ZIP ze wszystkimi formatami fontu, konturami i projektem do dalszej edycji.
7. Przed zmianą urządzenia zapisz kopię **.pismak**. W menu **Projekt** znajdziesz profile pisma dziecka, rodzinnego, kaligrafii i symboli. Wybierz **Skany → Wypróbuj demo**, aby przetestować sztuczny przykład.

## Uruchomienie lokalne

Wersja 0.9.0 jest rozwojowa. Domyślna gałąź to `main`. Użyj Pythona 3.12 i Node.js 24. W katalogu głównym projektu na Linuksie lub macOS wykonaj polecenia

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python app.py
```

Otwórz [wersję polską](http://localhost:3000/) albo [angielską](http://localhost:3000/en.html). Serwer deweloperski nasłuchuje na wszystkich interfejsach. Używaj zaufanej sieci. Przy wdrożeniu serwuj zawartość `dist/` pod adresem głównym domeny przez HTTPS. Przenieś nagłówki zabezpieczeń z [app/server.py](app/server.py). Przed rozłączeniem poczekaj na komunikat **Gotowe do pracy offline**. Po aktualizacji zamknij wszystkie karty Pismaka i otwórz go ponownie.

## Weryfikacja

```bash
npx playwright install chromium
npm test
npm run check
```

[Interfejs](static/js/) korzysta z [katalogów danych](data/) i [tłumaczeń](locales/). [Generowanie arkuszy](app/templates/), [przetwarzanie skanów](app/processing/) i [FontTools](app/fonts/) działają lokalnie. Po zmianie źródeł ponownie zbuduj aplikację. Zobacz [zasady współpracy](CONTRIBUTING.pl.md) i [bezpieczeństwo](SECURITY.pl.md).

## Ograniczenia

Położenie pola określa znak. Pismak nie poprawi litery wpisanej w złym miejscu. Puste pola są pomijane. W podglądzie brakujące znaki może zastąpić krój systemowy. Normalizacja NFC obejmuje rozłożone znaki mające złożone odpowiedniki. Złożone systemy pisma i dowolne sekwencje znaków łączących wymagają dodatkowej obsługi. Kerning obejmuje wybrane pary. Automatyczne łączenie małych liter jest eksperymentalne. Warianty i ligatury zależą od obsługi OpenType w programie docelowym. Przed wykorzystaniem gotowego fontu sprawdź rzeczywisty wydruk i skan.
