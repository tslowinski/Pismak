# Pismak 0.23.0 · testy beta

[English](beta.md) · **Polski** · [Uruchamianie](../README.pl.md) · [Prywatność](privacy.pl.md)

Wybierz jedną próbę. Zacznij w osobnym profilu przeglądarki lub zapisz bieżący projekt do pliku .pismak. Wersja beta może błędnie rozdzielać litery. Pracuj na kopii. Użytek niekomercyjny jest bezpłatny, komercyjny wymaga wcześniejszej płatnej [licencji](licensing.pl.md).

## Sprawdź pismo łączone w 0.23.0

1. **Zacznij bez wzorów.** Napisz swoim zwykłym pismem „Żółta łódka.” i „Czy już płynie?” w dwóch wierszach. Zostaw odstępy między słowami. Wczytaj ten sam obraz dwa razy w trybie **Tekst ciągły**. Wybierz język polski, najpierw bez dodatkowych odczytów, potem z nimi. Przed korektą policz osobno brakujące wiersze, błędne słowa i pominięte znaki interpunkcyjne. Dodatkowe odczyty trwają dłużej i mogą wprowadzić nowe błędy.
2. **Sprawdź granicę.** Popraw tekst i kliknij **Powiększ podział**. Wybierz dwie połączone litery, przesuń granicę o piksel, cofnij i ponów zmianę. Dopisz brakującą literę w innym miejscu i sprawdź pierwszą granicę. Porównaj kropkę w próbce z oryginałem.
3. **Użyj własnych wzorów.** Zapisz kilka sprawdzonych wariantów liter a, m i t. Wybierz **Moje pismo łączone** i wczytaj nowy obraz z napisem „mat tam”. Połącz litery wewnątrz słów. Sprawdź spację, alternatywne litery i granice przed zatwierdzeniem. Spróbuj dodać literę, której brakuje w projekcie. Trzeba będzie wpisać ją ręcznie.
4. **Opisz wynik.** Podaj tryb, stan dodatkowych odczytów, liczbę różnych znaków we wzorach i liczbę granic wymagających poprawy. Wystarczą liczby, urządzenie i przeglądarka. Zobacz [pomiary i ograniczenia](recognition.pl.md).

## Bez drukarki

1. W Pomocy otwórz test zgodności. Kliknij **Uruchom test**. Odczyt 017 powinien dać OK. Funkcje przeglądarki mogą być dostępne mimo blokady zapisu. Sprawdź zapis osobno.
2. W kroku Skany wczytaj demonstrację. Otwórz znak, popraw kreskę i cofnij zmianę. Sprawdź podgląd tekstu i pobierz TTF.
3. Pobierz projekt do pliku, a następnie otwórz go w Pismaku. Porównaj rysunek i odstępy. Po sygnale gotowości do pracy offline wyłącz sieć i ponownie otwórz aplikację pod tym samym adresem.
4. Wybierz **Tekst ciągły → Napisz na ekranie**. Napisz dwa wiersze. Cofnij i ponów kreskę, dodaj stronę i uruchom odczyt. W podglądzie sprawdź liczbę wierszy i brak linii pomocniczych.

## Z papierem

- **Arkusz A4.** Wydrukuj [arkusz startowy](../examples/Start-A4.pdf) w skali 100%. Wypełnij 16 pól ciemnym cienkopisem. Zrób zdjęcie całej pierwszej strony wraz z QR i czterema znacznikami. Wczytaj je jako arkusz. Porównaj kropki, kreski i ogonki z oryginałem. Sprawdź „Zażółć gęślą jaźń!” w podglądzie.
- **Bez kratek.** Napisz na gładkiej kartce dwa wiersze „Żółta łódka” i „Pismo na kartce”. Wybierz pismo ciągłe i polski. Zapisz liczbę błędnych wierszy przed korektą. Popraw tekst i kliknij numer strony pod próbką. Powinien zaznaczyć się właściwy znak. Przy połączonych literach skoryguj granice ręcznie.
- **Cyfry.** Napisz 017 i 9856243 w osobnych wierszach. Zostaw odstępy między cyframi. Wybierz **Tylko cyfry 0–9**. Sprawdź obie sekwencje i początkowe zero. Nie używaj prawdziwych numerów. Niewyraźny wiersz może wymagać przepisania.
- **Telefon.** Powtórz jedną próbę pionowo i poziomo. Z otwartą klawiaturą sprawdź, czy można przewinąć do wybranego wiersza, poprawić tekst i zatwierdzić wynik.

## Sprawdź zmiany w 0.22.0

- **Języki i wydruk.** Odznacz język domyślny. Wyszukaj `Cymraeg`, potem `de`. Zmień język interfejsu. Walijski powinien pozostać pierwszy. Sprawdź litery Ŵ, ŵ, Ŷ i ŷ w ćwiczeniu. Wydrukuj w skali 100% na A4.
- **Próbki własnego pisma.** Zapisz kilka różnych liter. W trybie **Moje znaki** napisz je osobno na ekranie. Otwórz zamienniki pod wierszem. Skoryguj jedną literę. Pozostałe propozycje nadal powinny wymagać sprawdzenia. Porównaj je z kartką, zanim potwierdzisz tekst.
- **Kolejność i korekta.** Dodaj dwie kartki, zmień kolejność i pobierz pierwszą jako PNG, jeśli powstała na ekranie. Po odczycie pobierz TXT. Pozostaw pustą linię dla pomijanego wiersza, wczytaj szkic i cofnij zmianę. W edytorze przesuń znak poza ramkę i użyj **Wyśrodkuj i zmieść znak**. Sprawdź też cofanie.
- **Pliki.** Zachowaj dwie nazwane kopie i pobierz bibliotekę. Wczytaj plik w innym profilu. Powtórny import nie powinien powielić kopii. Uzupełnij projekt innym plikiem `.pismak`, porównaj istniejące litery i cofnij import.
- **Eksport.** W demonstracji wpisz „Pą” i wybierz tylko znaki z podglądu. W pliku ZIP powinny być dwa pliki SVG oraz cztery formaty fontu. Po wyłączeniu tej opcji dostępny powinien być cały zestaw.

## Zgłoszenie

[Otwórz publiczny formularz na GitHubie](https://github.com/tslowinski/Pismak/issues/new?template=bug.md). Opisz jedną usterkę, kroki, oczekiwany i rzeczywisty wynik. Podaj wersję, przeglądarkę, system i tryb. Przy odczycie podaj liczbę wierszy i błędów. Opcjonalnie skopiuj sprawdzony raport z Pomocy. Nie publikuj skanów, podpisów, kodów QR, zapisów projektu ani danych osobowych. W sprawach bezpieczeństwa postępuj zgodnie z [zasadami zgłaszania](../SECURITY.pl.md).
