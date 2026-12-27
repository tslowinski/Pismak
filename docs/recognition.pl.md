# Odczyt pisma w 0.23.0

[English](recognition.md) · **Polski** · [Próby dla testerów](beta.pl.md)

Wyniki poniżej pochodzą z kontrolowanych obrazów w Chromium na Linuksie. Nie określają skuteczności na zdjęciach z telefonu ani na zeszytach z połączonym pismem. Przed importem sprawdź tekst i podział liter. Zapisz kopię projektu przed zmianą wersji.

## Pismo łączone

Użyj archiwum UCI opisanego poniżej. Uruchom `npm run test:patterns -- /ścieżka/do/character+trajectories.zip --joined`. W 276 wierszach umieszczono 2758 liter jednej osoby pisanych jednym pociągnięciem. Końce sąsiadujących kształtów połączono sztucznie krzywymi Béziera. Trzy warianty powtarzają te same próbki. Cienkie łączenie ma 3 px, grube 6 px, a w wariancie mieszanym co trzecia litera kończy się odstępem. Pięć niezależnych próbek każdego znaku służy za wzory. Pomiar dotyczy sztucznego połączenia prawdziwych ruchów rysika. Nie określa skuteczności na naturalnym piśmie łączonym.

**Rozpoznawanie** korzysta wyłącznie z obrazu i wzorów. Pole `edits` sumuje odległości Levenshteina wierszy. Pole `exact` zlicza zgodne wiersze. Pola `correct` i `topTwo` liczą trafienia pozycyjne w wierszach o zgodnej długości, a `unaligned` liczbę liter w pozostałych wierszach.

**Podział** dostaje prawidłowy tekst bez współrzędnych słów z OCR. Pole `near` podaje, ile spośród 2482 granic (`boundaries`) w połowie wysokości wiersza wypada do 8 px od środka łącznika. Mierzymy położenie, bez oceny wyglądu litery w foncie. W 0.22.0 dla łączeń cienkich, mieszanych i grubych wynik wyniósł odpowiednio 1050, 996 i 796 granic. Odczyt osobnych znaków wymagał odpowiednio 2736, 2383 i 2733 zmian.

Wyniki 0.23.0 dla trybu **Moje pismo łączone** przy pięciu wzorach na literę. Próbki służyły do porównywania metod w trakcie prac.

| Łączenie | Zmiany | Zgodne wiersze z 276 | Bliskie granice z 2482 |
|---|---:|---:|---:|
| Cienkie | 439 | 59 | 1512 |
| Mieszane | 415 | 62 | 1722 |
| Grube | 713 | 13 | 1045 |

Nawet przy takich kontrolowanych łączeniach większość wierszy wymaga korekty. Przy grubej kresce warto zacząć od gotowej transkrypcji, jeśli ją masz. Przed importem sprawdź zachodzące na siebie litery i drobne znaki.

Zamień `--joined` na `--punctuation`, by dodać syntetyczną kropkę do tych samych wierszy. Przy znanej transkrypcji pole `dots` zlicza końcowe granice w przerwie między ostatnią kreską a kropką. Test nie mierzy rozpoznawania interpunkcji.

Dla połączeń cienkich, mieszanych i grubych wersja 0.23.0 trafiła w końcową przerwę odpowiednio 257, 258 i 252 razy na 276 prób. Przed osobną obsługą interpunkcji (commit `4fa3a33`) wyniki wynosiły 141, 116 i 145. Sztuczna kropka to prostokąt 9 × 10 px za ostatnią literą.

## Moje znaki w 0.22.0

Ten tryb porównuje osobne znaki z literami i cyframi w projekcie bez ostrzeżeń. Uwzględnia wypełnienie, kierunki krawędzi i proporcje. Podobieństwo w skali do 100 nie oznacza prawdopodobieństwa. Brakująca litera może zostać pomylona z inną, a litery stykające się mogą dać jedną propozycję. Puste wiersze uzupełnij ręcznie. Przed potwierdzeniem sprawdź zamienniki i dopisz spacje.

Próba rozpoznawania na danych [Ben Williams, Character Trajectories, UCI](https://doi.org/10.24432/C58G7V) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Z prędkości i nacisku rysika odtworzyliśmy ruch ręki jednej osoby. Próbki 20 małych liter pisanych jednym pociągnięciem ułożyliśmy w sztuczne wiersze. Po przetasowaniu z ziarnem 42 odłożyliśmy po pięć wzorów każdej litery. Spośród 2758 pozostałych liter pierwsza propozycja była poprawna 2209 razy przy jednym wzorze i 2506 razy przy pięciu. Przy pięciu wzorach jedna z dwóch propozycji była poprawna 2681 razy. Brak odczytu liczyliśmy jako błąd. Na tych próbkach porównywaliśmy metody. Próba nie określa skuteczności dla innych osób, znaków diakrytycznych ani pisma łączonego.

Aby powtórzyć próbę, pobierz oryginalny ZIP z podanej wyżej strony UCI. W osobnym środowisku testowym z pakietami NumPy i SciPy uruchom `npm run build`, a potem `npm run test:patterns -- /ścieżka/do/character+trajectories.zip`. Użyj tego samego środowiska Pythona dla obu poleceń. Skrypt sprawdza sumę kontrolną archiwum i nie wysyła próbek na serwer. Wyniki JSON obejmują po 1, 3 lub 5 wzorów i cztery sposoby rysowania. Liczby powyżej dotyczą wariantu `clear`. Pole `correct` zlicza trafienia pierwszej propozycji, `topTwo` uwzględnia też trafne zamienniki, a `unaligned` podaje liczbę liter w wierszach o błędnej liczbie propozycji. Każdą wartość odnoś do liczby wszystkich liter `total`.

## Dodatkowe odczyty w 0.23.0

Po zbudowaniu paczki uruchom `npm run test:ocr -- --careful`. Do próby pisma łączonego przygotuj w jednym folderze lokalne pliki TTF pięciu krojów z Google Fonts. Uruchom dwukrotnie `npm run test:ocr -- --cursive=/ścieżka/do/fontów`, za drugim razem dodając `--careful`. Skrypt nie pobiera fontów. Każdym krojem w rozmiarze 89 px renderuje trzy grupy zdań. W tej próbie pomija ukraiński, żeby nie korzystać z kroju zastępczego dla cyrylicy. Pojedyncze znaki mogą nadal pochodzić z innego kroju.

| Krój | Nazwa lokalna | SHA-256 |
| --- | --- | --- |
| [Playwrite PL](https://github.com/google/fonts/tree/main/ofl/playwritepl) | `playwritepl.ttf` | `f1c9acaad13fddb86bc37be5c54f0b5b6afcede87a2237a5c8421411e20bcba3` |
| [Marck Script](https://github.com/google/fonts/tree/main/ofl/marckscript) | `marckscript.ttf` | `504de8cc6f919163bc9afb67b9bc208d258230c5e8d00cb82ec52474f9fafc3b` |
| [Dancing Script](https://github.com/google/fonts/tree/main/ofl/dancingscript) | `dancingscript.ttf` | `21808625578fe8d8cd10cb684be546dca077b27cd03a53a2f1ec11dc743c924c` |
| [Pacifico](https://github.com/google/fonts/tree/main/ofl/pacifico) | `pacifico.ttf` | `5b6c0d5334a7bf77dea52b975c5a0c408878c0f7115ed5b6fb151f634b7bf701` |
| [Allura](https://github.com/google/fonts/tree/main/ofl/allura) | `allura.ttf` | `9c142b2e515832c0dfc4ff8b8ea18f40314943bf937b72e2b23c4661bac14cc6` |

| Obrazy | Wiersze | Zgodne wiersze, 0.22.0 → dodatkowe | Błędy znakowe, 0.22.0 → dodatkowe |
| --- | ---: | ---: | ---: |
| Pięć krojów pisma łączonego | 450 | 230 → 238 | 635 → 506 |
| Zestaw standardowy, sześć języków | 432 | 299 → 299 | 214 → 210 |

Porównaliśmy domyślny odczyt 0.22.0 z dodatkowymi odczytami 0.23.0. Te same obrazy służyły do porównywania metod w trakcie prac. W próbie pisma łączonego 28 wierszy wymagało mniej poprawek, 416 tyle samo, a 6 więcej. Dwa wcześniej poprawne wiersze odczytano błędnie. Trzy grupy zawierają łącznie 90 wierszy alfabetem łacińskim powtarzanych dla każdego kroju. To obrazy syntetyczne o powtarzalnej treści. Brakuje niezależnej próby pisma odręcznego. Dodatkowe odczyty są opcjonalne. Sprawdź słowa i akcenty na oryginale.

## Tekst bez kratek

Po [instalacji narzędzi](../README.pl.md) uruchom kolejno `npm run release` i `npm run test:ocr`. Skrypt uruchamia lokalny plik PYZ na wolnym porcie, czeka na gotowość do pracy offline, odłącza sieć w kontekście przeglądarki i wczytuje obrazy JPEG. Kończy pracę błędem, jeśli nie zgadza się liczba wierszy. Pola `exact` i `edits` w wynikach oznaczają liczbę całkowicie zgodnych wierszy i sumę odległości Levenshteina. Liczymy także spacje, wielkość liter, akcenty i interpunkcję.

[Zestaw zdań](../tests/ocr-phrases.json) obejmuje 108 wierszy w sześciu językach. Każdy pojawia się cztery razy jako druk, krój Caveat, tekst pochylony oraz obrócony i rozmyty. Zestaw służył do wyboru ustawień. Wyniki mogą zależeć od rasteryzacji fontów i wersji przeglądarki.

| Próba | Wiersze | Zgodne w 0.20.0 | Zgodne w 0.21.0 | Błędy znakowe w 0.20.0 | Błędy znakowe w 0.21.0 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pierwsze dwie serie | 288 | 194 | 199 | 164 | 154 |
| Dodatkowe zdania | 144 | 98 | 100 | 68 | 60 |
| Razem | 432 | 292 | 299 | 232 | 214 |

W 0.21.0 przy niepewnym wyniku aplikacja próbuje także odczytać pochyloną kopię. W języku ukraińskim dodatkowy przebieg może wprowadzać pomyłki, więc pozostawia istniejący tekst i proponuje alternatywę. W aplikacji nie ma słownika z testowymi zdaniami.

## Cyfry

Pobierz [oryginalne archiwum UCI](licenses/pen-digits.txt) poza katalog projektu i uruchom `npm run test:digits -- /ścieżka/pen.zip`. Potrzebujesz Chromium z Playwright i programu gzip z obsługą plików .Z. Skrypt weryfikuje sumę archiwum i używa wyłącznie pendigits-orig.tes.Z. Nie zapisuje próbek. Model powstał z 7494 cyfr 30 osób. W teście 3498 cyfr pochodzi od pozostałych 14 osób. W każdym wariancie powtarzamy te same trajektorie, układając je w wiersze po 10 znaków, z krótszym ostatnim wierszem.

| Wariant | Poprawne | Błędne | Cyfry w wierszach niezgodnej długości |
| --- | ---: | ---: | ---: |
| Zwykłe odstępy | 3371 | 87 | 40 |
| Małe odstępy | 3373 | 85 | 40 |
| Nierówne odstępy | 3372 | 86 | 40 |
| Cienka jasna kreska | 3311 | 97 | 90 |
| Gruba kreska | 3382 | 96 | 20 |

Jeśli odczyt ma inną długość, cały wiersz trafia do ostatniej kolumny. Ocena do 100 punktów w interfejsie służy do ustalania kolejności sprawdzania. Nawet wysoka ocena nie gwarantuje prawidłowej cyfry.

### Symulacja zdjęć

Polecenie `npm run test:digits -- /ścieżka/pen.zip --photos` wykorzystuje te same cyfry i włącza usuwanie linii. Każdy obraz przechodzi przez JPEG o jakości 0,74. Rozmycie ma promień 1,2 px. Zacienienie to gradient na rozmytej kartce. W ostatniej próbie obraz jest obrócony o około 2,9° i pomniejszony do 92%. Jeśli brakuje wiersza, wszystkie cyfry na stronie są zaliczane do niezgodnych długości. Test nie odtwarza optyki konkretnego aparatu.

| Obraz | Poprawne | Błędne | Niezgodna długość |
| --- | ---: | ---: | ---: |
| JPEG | 3370 | 88 | 40 |
| Rozmycie | 3373 | 85 | 40 |
| Zacienienie | 3368 | 90 | 40 |
| Obrót | 3372 | 86 | 40 |

## Granice liter

Osobno oceniono podział przy znanej transkrypcji na 2858 próbkach z [Character Trajectories, Ben Williams, UCI](https://doi.org/10.24432/C58G7V). To pojedyncze litery jednej osoby złożone w sztuczne wiersze. Przy równych odstępach 22 px liczba liter, dla których do właściwego wycinka trafiło mniej niż 95% punktów ruchu pióra, spadła z 395 do 0. Przy odstępach 8 px zostały 3 takie litery. Próba dotyczy podziału, nie odgadywania treści pisma łączonego. Surowe dane nie są częścią projektu.
