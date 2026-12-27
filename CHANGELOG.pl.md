# Historia zmian

[English](CHANGELOG.md) · **Polski**

## 0.23.0 · 2026-12-27

- Dodano powtarzalny pomiar łączeń cienkich, grubych i mieszanych oraz formularz zgłoszeń dla testerów pisma łączonego.
- Wyznaczanie granic w obrębie połączonych słów na podstawie obrazu oryginalnego i wyprostowanego. Zachowano wyraźne przerwy i ręcznie ustawione cięcia.
- Dodano eksperymentalny odczyt pisma łączonego z własnych wzorów, propozycje liter, odstępów i granic, zamienniki oraz potwierdzanie tekstu.
- Ponowne wykorzystanie granic tuszu i pomijanie wzorów, które nie mogą wejść do pierwszej dwójki. Testy anulowania, wariantów i wykluczonych próbek.
- Zachowanie ręcznych granic poza poprawianym fragmentem po zmianie liczby znaków.
- Opcjonalne odczyty trudnych wierszy z korektą grubości kreski, szerokości i pochylenia oraz porównaniem słów w tym samym miejscu.
- Powiększenie i przyciski przesuwania granicy sąsiednich liter o piksel na małym ekranie.
- Podział liter łączonych obok odrębnego znaku interpunkcyjnego i pomiar granic przed kropką.
- Zachowanie błędu importu i liczby odtworzonych kopii po odświeżeniu biblioteki w tle.
- Rozszerzone testy paczki przenośnej, opis prywatności i opcjonalna próba OCR na pięciu krojach.
- Odczyt obu liter wybranej pary przez czytnik ekranu i statyczny podgląd pojedynczej litery.
- Dodanie pustego projektu do arkusza A4 i czterostronicowego poradnika do paczki beta.
- Wysyłanie zasobów paczki porcjami po 64 KiB i obsługa rozłączenia przeglądarki bez ukrywania pozostałych błędów odczytu.

## 0.22.0 · 2026-12-27

- Dodano zmianę kolejności plików, zapis kartek ekranowych do PNG i ostrzeżenia przed ich usunięciem.
- Wprowadzono zapis i odczyt transkrypcji strony w TXT z podglądem szkicu, kontrolą długości i cofaniem.
- Edytor ostrzega o obcięciu i pozwala zmieścić cały znak z akcentami po obrocie lub skalowaniu.
- Przerwany gest przywraca rysunek, widok, historię ponawiania i podział liter. Gumka rysika działa bez przełączania narzędzia.
- Dodano przenoszenie nazwanych kopii biblioteki jednym plikiem, kontrolę powtórzeń i zapis w jednej transakcji.
- Galeria dużego projektu rysuje tylko pobliskie miniatury. Zmiana projektu zwalnia poprzedni podgląd.
- Porównywanie rozdzielonych liter z wariantami w projekcie, propozycje zamienne i ostrzeżenie przed importem bez potwierdzenia.
- Eksport znaków z podglądu z kontrolą braków oraz zachowaniem wariantów, ligatur i odstępów.
- Grupowanie szybkich zmian w autozapisie z zachowaniem odzyskiwania pracy przy konflikcie kart.
- Uzupełnianie brakujących znaków z drugiego pliku z podliczeniem zmian i możliwością cofnięcia.
- Arkusze A4 i zdania do przepisania po albańsku, baskijsku, bośniacku, irlandzku, macedońsku, maltańsku, gaelicku szkockim i walijsku.
- Wyszukiwanie języków według nazw rodzimych, angielskich, polskich oraz kodów. Zachowanie kolejności przy zmianie interfejsu.
- Powtarzalny test własnych wzorów z użyciem archiwum UCI dostarczonego oddzielnie.
- Naprawianie pięciopikselowych ubytków po kompresji jasnej kreski przy różnicy do czterech poziomów od progu. Testy pionowych i poziomych przerw.
- Sprawdzanie nowych paczek przed podmianą działającego programu, testy wersji przenośnej oraz instrukcje beta i prywatności w obu językach.
- Dodatkowa próba odczytu kodu QR przy 300 × 300 px i test odwróconego arkusza poziomego.
- Odfiltrowywanie bladych resztek nadruku w pustych polach liter i przy cyfrach 0–9 z ochroną interpunkcji oraz odłączonych akcentów.

## 0.21.0 · 2026-12-26

- Przy rozdzielnych literach Pismak sprawdza przerwy w oryginalnym i wyprostowanym wierszu, zanim zacznie szacować szerokości znaków.
- Dodano lokalny odczyt cyfr z alternatywnymi propozycjami, skrypt treningowy i informacje o licencji modelu CC BY 4.0.
- Powiązano próbki z miejscami w tekście. Zachowano ręczny podział przy zmianie podpisów o tej samej długości, również dla liter z akcentami.
- Dodano lokalny test zgodności, podgląd raportu TXT oraz instrukcję publicznych testów beta.
- Dodano pisanie na ekranie z cofaniem i ponawianiem kresek. Kartki trafiają do kolejki odczytu bez linii pomocniczych.
- Przed udostępnieniem paczki testowej na gałęzi 0.21.0 sprawdzane są sumy kontrolne i funkcje wersji przenośnej.
- Dodano trzeci lokalny odczyt niepewnych wierszy, licznik unikalnych propozycji i dwustronne sprawdzanie dopasowania słów.
- Dodano cztery warianty symulacji zdjęć odręcznych cyfr.
- Dodano powtarzalne pomiary odczytu tekstu i cyfr offline z opisem niezgodnych długości wierszy i ograniczeń oceny.
- Zmiana poleceń testowych npm nie wymusza ponownego pobrania zasobów offline.

## 0.20.0 · 2026-12-26

- Biblioteka lokalnych kopii z nazwami, datą i liczbą zapisanych wariantów. Możesz otwierać, pobierać i usuwać kopie niezależnie od bieżącego projektu.
- Zmiana języka po konflikcie kart lub błędzie zapisu zachowuje pracę w bieżącym widoku.
- Korekta czułości na wycinkach A4 w pełnej rozdzielczości odczytu i odwracalne propozycje rozdzielenia zlepionych kresek lub kropek.
- Brakującą literę ze znakiem diakrytycznym można zacząć od sprawdzonej litery bazowej. Edytor dobiera wariant i pozwala cofnąć wstawienie.
- Paczka WWW z WOFF2, zapasowym WOFF, CSS i edytowalnym przykładem złożonym z eksportowanych znaków.
- Import tekstu ciągłego zachowuje kolejność i pozwala użyć poprawnych stron po odrzuceniu uszkodzonych zdjęć i nieczytelnych lub chronionych hasłem plików PDF.
- Cofanie i ponawianie korekty wierszy, przywracanie automatycznego podziału liter i oddzielne szkice transkrypcji na każdej stronie. Podział na początku wiersza uwzględnia pozycję kursora.
- Wybór domyślnego wariantu pisma w podglądzie i eksporcie fontu. Pozostałe formy stylistyczne oraz ligatury zostają w foncie. Obsługa niepełnych kompletów wariantów.
- Zamiana niepewnego słowa z OCR bez zmiany reszty wiersza. Pozostałe niepewne słowa zachowują oznaczenia do sprawdzenia.
- Uruchamianie, zmiana motywu i pobieranie kopii projektu działają przy zablokowanym dostępie do pamięci witryny.
- Arkusz próbny A4 dobiera znaki z projektu i wyświetla zestaw przed pobraniem PDF.
- Dwustronicowy [arkusz startowy A4](examples/Start-A4.pdf) z polskimi znakami, interpunkcją i ćwiczeniem pisma ciągłego.
- Poprawiony podział tekstu ciągłego w WebKit. Wąska litera między szerszymi znakami zachowuje pełną kreskę.

## 0.19.0 · 2026-12-26

- Po odczycie arkusza lub tekstu ciągłego edytor oznacza do kontroli znaki interpunkcyjne z możliwym brakiem kropki lub połączonymi kreskami.
- Edycja wariantów bezpośrednio z tekstu próbnego, z powrotem do tego samego zdania.
- Regulacja linii bazowej oraz obu odstępów każdego wariantu. Podgląd i cofanie zmian działają także na telefonie.
- Ręczny kerning do 256 par, również dla znaków diakrytycznych. Projekt zachowuje poprawki.
- Proporcjonalne dopasowanie wysokich znaków oraz naprawa drobnych ubytków po kompresji JPEG w jasnym piśmie.
- Szybszy zapis dużych tabel kerningu i archiwum ZIP dzięki ponownemu użyciu TTF. Można przerwać tworzenie fontu i ponowić próbę.
- Próbka A4 zachowuje proporcje długich słów i rezerwuje miejsce na akcenty i ogonki. Limit wynosi 20 stron.
- Powtarzalny test eksportu TTF, OTF, WOFF i WOFF2 w Chromium.
- Serwer przenośny odpowiada na próby zapisu kodem HTTP 405 i wymienia dozwolone metody GET oraz HEAD.

## 0.18.0 · 2026-12-26

- Przy niepewnym OCR porównywanie dwóch odczytów częściej wybiera wiarygodniejszą propozycję. Nadal można przywrócić drugi odczyt lub wpisać własny tekst.
- Można przerwać odczyt zdjęć lub PDF i zdecydować, czy przyjąć poprawne strony częściowo odczytanej partii arkuszy.
- Skaner ponawia odczyt małych kodów QR, lepiej zachowuje blade kreski i sygnalizuje możliwe problemy z kropkami. Projekt przechowuje przyczyny ostrzeżeń bez wycinków skanu.
- Edytor oferuje powiększenie do 300%, przesuwanie i układ poziomy telefonu. Próbka tekstu wskazuje brakujące znaki i prowadzi do ich edycji.
- Eksport zachowuje ogonki wielkich liter i poprawia odstępy łączonych liter oraz nazwy PostScript dla alfabetów innych niż łaciński.
- Dodano powtarzalny test symulowanych skanów A4 z wariantami rozdzielczości, jasności i obrotu.

## 0.17.0 · 2026-12-21

- Wyszukiwanie znaków współpracuje z filtrami. Po zapisaniu znaku można od razu przejść do następnego wyniku lub pola skanu.
- Edytor na telefonie ma większe przyciski, dostępny podczas przewijania pasek zapisu i opcjonalny podgląd skanu. Drugi punkt dotyku nie łączy kresek.
- Dodano skróty cofania i ponawiania, potwierdzenie odrzucenia zmian i ochronę rysunku przy błędnym imporcie obrazu. Poprawiono ponawianie usunięcia znaku.

## 0.16.0 · 2026-12-20

- Lokalny plik PYZ działa ze standardowym Pythonem. Paczka WWW zawiera konfigurację nagłówków dla statycznego hostingu HTTPS.
- Informacje o licencji, prywatności i przykładowy PDF są dostępne w aplikacji również offline. Po błędzie pobierania można ponowić próbę.
- Proces wydania porównuje paczki, generuje sumy SHA-256 i testuje lokalny eksport offline. Paczki z tagu są dostępne w artefaktach GitHub Actions przez 14 dni.

## 0.15.1 · 2026-12-17

- Podział pisma lepiej oddziela wąskie litery, zachowując niższy próg dla interpunkcji.
- Zatwierdzanie próbek jest dostępne po przeliczeniu ostatnich zmian w tekście. Tabela nie przesuwa przycisku w trakcie zatwierdzania.

## 0.15.0 · 2026-12-17

- Jeden PDF lub zestaw zdjęć może zawierać zarówno kratki, jak i ćwiczenie pisma ciągłego. Pismak prostuje strony i oddziela odręczne wiersze od wzoru.
- Aplikacja proponuje tekst według numeru linii. Sprawdź go przed zatwierdzeniem. Możesz poprawić granice liter, porównać próbki i zachować warianty.
- Kod QR zawiera ustawienia lub wiersze wzoru. Wersja 0.14.5 może wymagać oryginalnego projektu. Testy obejmują symulowane skany i zdjęcia.

## 0.14.5 · 2026-12-15

- Polski zestaw zawiera 5 stron z polami oraz szóstą stronę A4 z tekstem obejmującym cały alfabet, ciągami małych i wielkich liter i liniami do pisania.
- Wzory zdań są dostępne w 32 językach. Pismak uwzględnia litery ze wszystkich wybranych zestawów.
- Ćwiczenie można wyłączyć. Skaner kratek pomija je przy odczycie PDF.

## 0.14.4 · 2026-12-15

- Kratka, kropki lub krople oraz jasne wzory liter są widoczne w podglądzie, na wydruku i w PDF na każdej stronie.
- Starsze projekty zachowują dotychczasowe tło. Nowy polski przykład zawiera 80 wzorów na pięciu stronach A4.

## 0.14.3 · 2026-12-15

- Wybierz strony do druku lub pobrania i przejdź bezpośrednio do wybranej strony w podglądzie. Numery stron w kodach QR pozostają bez zmian.
- Dopasowanie do papieru wykorzystuje gotowe liczby znaków w grupach.
- Polski szablon A4 zawiera teraz 5 stron po 16 pól. Testy nadal sprawdzają odczyt starszego układu po 30 pól.

## 0.14.2 · 2026-12-15

- Wszystkie arkusze A4 obsługują od 4 do 16 pól na stronie. Domyślnie 80 znaków zajmuje 5 stron.
- Pismak rozkłada znaki między stronami, aby zachować minimum cztery pola bez powtarzania liter. Skaner pomija pola bez etykiety.
- Nowe arkusze używają kodu PS6. Nadal można wczytywać starsze skany i projekty.

## 0.14.1 · 2026-12-15

- Arkusze, w tym próbne i uzupełniające, mają zawsze format A4. Zachowano obie orientacje, profile, własne rozmiary pól i odczyt wcześniejszych formatów.

## 0.14.0 · 2026-12-15

- Sześć profili wydruku, porównanie orientacji i ostrzeżenia przy małych polach.
- Bok pola od 10 do 35 mm co 0,5 mm oraz minimalny margines od 7 do 20 mm. Skaner odtwarza wymiary z QR i odczytuje starsze arkusze.
- Wektorowe znaczniki, QR, ramki, prowadnice i odcinek kontrolny 50 mm w PDF. Arkusz próbny zachowuje wybrany układ.

## 0.13.0 · 2026-12-14

- Przy rozdzielaniu liter granica omija nachodzące kreski, gdy widać między nimi przerwę. Można ją poprawić ręcznie.
- Tabela podaje stronę, wiersz i powody ostrzeżeń. Filtr ułatwia sprawdzenie problematycznych próbek.
- Kolejny import pisma ciągłego domyślnie zachowuje wcześniejsze litery. Można porównać rysunki, zastąpić znak lub dodać wariant.
- Pasek postępu oraz lista brakujących znaków i wariantów pomagają przygotować wydruk uzupełniający.

## 0.12.0 · 2026-12-13

- Korzystanie z Pismaka do celów niekomercyjnych jest bezpłatne. Użycie komercyjne wymaga wcześniejszego uzyskania odrębnej płatnej licencji.
- Ochrona pracy przy konflikcie kart, błędzie odczytu projektu i zbyt złożonym obrysie.
- Porównanie powtórzonych skanów, zachowanie wykluczeń i czyszczenie podglądu po cofnięciu.
- ZIP z fontami bez kopii projektu, ponowny odczyt PDF w większej rozdzielczości i podział arkuszy na partie po 20 stron.
- Korekta granic liter klawiaturą w trybie tekstu ciągłego.

## 0.11.0 · 2026-12-13

- Ponowny odczyt niepewnych wierszy na wyprostowanej kopii oraz porównanie propozycji przyciskiem „Inny odczyt”.
- Lepsze wykrywanie jasnego pisma, odfiltrowywanie drobnych plamek i przypisywanie odłączonych kropek do liter poniżej.

## 0.10.0 · 2026-12-13

- Podgląd i korekta skanów, druk A5 oraz układy A4 do 192 pól.
- Tworzenie fontu ze zwykłej kartki bez kodu QR i numer wersji aplikacji w stopce.
- Import wielu stron tekstu, sześć języków OCR, filtr kratek, korekcja perspektywy, edycja wierszy i do pięciu wariantów znaku.
- Regulacja wygładzania, kerning liter z diakrytykami i FontTools 4.69.1 z kontrolą rozmiaru WOFF2.

## 0.9.0 · 2026-12-13

- Przeniesiono przetwarzanie skanów i generowanie fontów do przeglądarki. Usunięto PyMuPDF i serwerowe punkty `/template` oraz `/font`. Wymagane jest zbudowanie aplikacji z Node.js 24 i Pythonem 3.12.
- Dodano 32 zestawy językowe, polski i angielski interfejs, arkusze z QR, edytor znaków, projekty lokalne, pracę offline i wiele formatów eksportu.
- Wprowadzono licencję MIT dla własnego kodu i kontrole automatyczne. Zachowano obsługę pierwotnego polskiego PDF.
