# Prywatność

[English](privacy.md) · **Polski**

Pismak przetwarza skany, rysunki i dane fontów w przeglądarce. Serwer dostarcza zasoby aplikacji i może rejestrować zwykłe żądania, w tym adresy IP. Aplikacja nie ma analityki, kont ani punktu odbierającego skany. Kod QR na papierze zawiera identyfikator projektu, ustawienia strony i znaki, a w przypadku dużych zestawów także drukowany tekst ćwiczenia. Traktuj go jako część dokumentu.

IndexedDB przechowuje bieżący projekt z konturami i metadanymi autora. Osobne kopie po konflikcie kart lub odzyskiwaniu pozostają dostępne do pobrania i usunięcia w menu Projekt także po utworzeniu nowego projektu. Przeglądarka zachowuje zasoby do pracy offline i preferencję motywu. Pismak nie archiwizuje oryginalnych skanów. Nowy projekt zastępuje aktywny. Na współdzielonym urządzeniu wyczyść dane witryny i osobno usuń pobrane pliki. Wcześniej wykonaj kopię swojej pracy. Pliki projektu nie są szyfrowane. Uzyskaj zgodę przed użyciem cudzego pisma.

Rozpoznawanie tekstu ciągłego działa lokalnie. Pismak nie zapisuje transkrypcji w projekcie. Po zatwierdzeniu w pamięci karty pozostają wycinki wybranych znaków do porównania w edytorze.

Opcja **Projekt → Moje projekty** zapisuje na tym urządzeniu osobne kopie na wyraźne żądanie. Każda zawiera projekt, nazwę kopii, datę i liczbę wariantów. Utworzenie nowego projektu pozostawia te kopie w bibliotece. Możesz je usunąć pojedynczo lub wyczyścić dane całej witryny.

Jeśli przeglądarka blokuje zapis, nadal możesz rysować i eksportować font. Przed zamknięciem karty pobierz plik przyciskiem **Zapisz projekt .pismak** w komunikacie ostrzegawczym. Zmiana motywu działa w otwartej karcie.

Test zgodności w Pomocy używa cyfr rysowanych przez aplikację. Raport TXT zawiera wersję, dostępność funkcji przeglądarki, wynik próby i stan trybu offline. Możesz go obejrzeć i pobrać lokalnie. Pismak nie wysyła raportu. Link do zgłoszenia otwiera zewnętrzny serwis GitHub, gdzie zgłoszenia są publiczne.

Pobranie kartki PNG lub tekstu TXT tworzy osobny, niezaszyfrowany plik na Twoim urządzeniu. Zawiera odpowiednio pismo albo transkrypcję strony. Usuń plik osobno, jeśli korzystasz ze współdzielonego urządzenia. Zamknięcie korekty usuwa szkice TXT z okna aplikacji.

Plik .pismak-library zawiera wszystkie nazwane kopie wraz z konturami liter, nazwami i danymi autora. Nie obejmuje automatycznych kopii odzyskiwania. Przenieś go bezpiecznie między swoimi urządzeniami. Nie dołączaj go do publicznych zgłoszeń.

Pobrane pliki PNG mogą zawierać całą odręczną stronę. TXT może ujawnić treść wierszy. Plik `.pismak-library` zawiera nazwane kopie projektów, rysunki i dane autorów. Import wzorów z drugiego pliku przenosi rysunki, bez danych jego autora. Upewnij się, że masz zgodę na ich wykorzystanie. Usunięcie projektu w aplikacji nie usuwa pobranych kopii. Nie dołączaj tych plików do publicznych zgłoszeń.

Tryby **Moje znaki** i **Moje pismo łączone** tworzą w pamięci tymczasowe wzory z otwartego projektu. Dodatkowe odczyty OCR przetwarzają kopie obrazu na tym urządzeniu. Żaden z tych trybów nie wysyła próbek ani nie uczy wspólnego modelu. Eksport znaków z podglądu ogranicza zakres fontu. Na podstawie takiego pliku można ustalić, których liter użyto.
