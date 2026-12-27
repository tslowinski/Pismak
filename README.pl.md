# Pismak

[English](README.md) · **Polski**

**Zamień odręczne pismo w font na własnym urządzeniu.** Wydrukuj i sfotografuj arkusz albo rysuj bezpośrednio w edytorze. Pismak działa w przeglądarce bez zakładania konta. Interfejs jest dostępny po polsku i angielsku.

[Drzewo repozytorium](docs/repository-tree.md) · [Prywatność](docs/privacy.pl.md) · [Licencja](docs/licensing.pl.md) · [Historia zmian](CHANGELOG.pl.md)

**Korzystanie z Pismaka do celów niekomercyjnych jest bezpłatne. Użycie komercyjne wymaga wcześniejszego uzyskania odrębnej płatnej licencji.**

[Instrukcja testów beta](docs/beta.pl.md) · W **Pomocy** sprawdź odczyt sztucznie narysowanych cyfr. Przed zgłoszeniem błędu możesz obejrzeć i pobrać wyniki.

**Pobieranie bety.** Zaloguj się do GitHuba i otwórz zakończony powodzeniem [test gałęzi 0.23.0 po wysłaniu zmian](https://github.com/tslowinski/Pismak/actions/workflows/repository-check.yml?query=branch%3Acodex%2Fpismak-0.23.0+event%3Apush). W sekcji Artifacts pobierz `Pismak-0.23.0-beta` w ciągu 14 dni od kompilacji. Rozpakuj paczkę i przeczytaj `START.txt`. Pełna dokumentacja jest w archiwum kodu źródłowego.

## Wypróbuj wersję beta

Jeśli masz Pythona 3.12, pobierz z paczki wydania plik `Pismak-0.23.0.pyz` i w jego katalogu uruchom `python3 Pismak-0.23.0.pyz` (Windows: `py Pismak-0.23.0.pyz`). Wystarczy standardowy Python. Przeglądarka otworzy [lokalnego Pismaka](http://127.0.0.1:8765/). Zatrzymaj serwer klawiszami Ctrl+C. Opcja `--en` otwiera angielski interfejs, a `--no-browser` wyłącza automatyczne otwieranie.

Wypróbuj projekt demonstracyjny w kroku **Skany** lub pobierz [polski szablon A4](Pismak-PL.pdf). Zapisz kopię projektu przed zmianą urządzenia, przeglądarki, domeny lub portu. Każdy adres ma oddzielny magazyn danych. Na współdzielonym komputerze po zakończeniu usuń dane witryny i pobrane kopie.

**Pierwszy wydruk.** Pobierz [krótki arkusz startowy A4](examples/Start-A4.pdf). Na pierwszej stronie wpisz 16 znaków. Druga strona to ćwiczenie pisma ciągłego. Możesz zacząć od samej pierwszej strony. Drukuj w skali 100%, zachowaj cztery narożne znaczniki i kod QR. Dodaj skan w trybie arkuszy. Po sprawdzeniu liter wpisz w podglądzie „Zażółć gęślą jaźń!” i pobierz font.

[Sprawdź pismo łączone](docs/beta.pl.md) na tej samej kartce w obu trybach. [Instrukcja pomiarów](docs/recognition.pl.md) obejmuje sztuczne połączenia, interpunkcję i opcjonalne porównanie pięciu krojów offline.

[Poradnik ze zrzutami ekranu](docs/Poradnik-PL.pdf) · [Pusty projekt](examples/Start.pismak) · [Arkusz A4 do projektu](examples/Start-A4.pdf). Przed otwarciem pustego projektu zapisz kopię swojej pracy.

## Tworzenie fontu

1. Połącz zestawy z 40 języków, zaznacz pojedyncze znaki, wpisz własny tekst Unicode lub dodaj symbole i ligatury. Wspólne litery pojawią się raz. Możesz przygotować do pięciu wariantów każdego znaku.
2. Wybierz od 4 do 16 pól na stronie A4 (210 × 297 mm), w pionie lub poziomie. Z ćwiczeniem pisma ciągłego domyślne 80 znaków zajmuje 6 stron przy 16 polach, 11 przy 8 polach i 21 przy 4 polach. Użyj przycisku **Drukuj** (do 20 stron) albo pobierz PDF. Dłuższe zestawy otrzymasz w archiwum ZIP z plikami PDF po maksymalnie 20 stron. W drukarce ustaw A4 i skalę 100%.
3. Pisz ciemnym pisakiem pod etykietami. Opieraj litery na dolnej linii, zostawiając pod nią miejsce na wydłużenia. Omijaj ramki. Fotografuj pojedyncze, płasko ułożone kartki w równym świetle. Uwzględnij cztery znaczniki narożne i kod QR. Możesz wydrukować ponownie wybraną stronę.
4. Dodaj pliki JPEG, PNG lub PDF w dowolnej kolejności. Jedna partia może obejmować 20 stron i 48 MB, a pojedynczy obraz do 32 megapikseli. QR identyfikuje stronę i pola. Przy długich zestawach niestandardowych zachowaj projekt, aby odtworzyć pełny wybór na innym urządzeniu. Działa również [polski szablon A4 z 80 znakami na sześciu stronach](Pismak-PL.pdf).
5. W podglądzie ostatniej partii skanów wybierz stronę i kliknij pole. Porównaj skan z wynikiem, ustaw czułość przed retuszem, popraw kreski i zapisz znak. Ponowna zmiana czułości odtwarza znak ze skanu. Wycinki pozostają w pamięci karty, a projekt przechowuje zapisane kontury. Sprawdź oznaczone i puste pola. Możesz wydrukować tylko brakujące znaki. Edytuj znak myszą, rysikiem lub strzałkami z Shift. Spacja stawia punkt. Aby wykorzystać pismo z rodzinnych dokumentów, wczytaj w edytorze przycięte zdjęcie jednego znaku za zgodą autora. W galerii wyszukaj np. **ą** lub **Ą**. Wyszukiwarka rozróżnia wielkość liter. Przycisk **Zapisz i dalej** prowadzi przez wyniki filtra albo pola wybranej strony skanu. Na telefonie **Pokaż skan** włącza porównanie. **Linie** zmieniają tylko widok edytora. Użyj Ctrl+Z, aby cofnąć zmianę, i Ctrl+Shift+Z, aby ją ponowić. Na Macu użyj klawisza Command zamiast Ctrl.
6. Ustaw odstępy, wyrównanie do linii bazowej, pochylenie, grubość i metadane. Sprawdź podgląd przed pobraniem TTF, OTF, WOFF lub WOFF2. Możesz też wyeksportować próbkę PDF, kontury SVG albo ZIP ze wszystkimi formatami fontu i konturami SVG. ZIP pomija plik roboczy i wykluczone znaki.
7. Przy ponownym skanowaniu arkusza Pismak domyślnie uzupełnia braki. Porównaj próbki, aby zastąpić konkretny znak lub dodać wariant. Puste pola nie usuwają zapisanych liter.
8. W razie konfliktu kart pobierz dodatkowy zapis w menu **Projekt**. Aby do niego wrócić, otwórz pobraną kopię w świeżo wczytanej karcie. Przy nieobsługiwanej wersji zapisu pobierz oryginał. Po potwierdzeniu możesz go zachować w menu **Projekt** i wznowić zapis.
9. Przed zmianą urządzenia zapisz kopię **.pismak**. W menu **Projekt** znajdziesz profile pisma dziecka, rodzinnego, kaligrafii i symboli. Wybierz **Skany → Wypróbuj demo**, aby przetestować sztuczny przykład.

**Przenoszenie biblioteki.** Najpierw zapisz bieżący projekt jako nazwaną kopię. W bibliotece pobierz plik `.pismak-library` i wczytaj go na drugim urządzeniu. Pismak sprawdza wszystkie wpisy przed zapisem i pomija identyfikatory już obecne w bibliotece. Otwarty projekt i kopie odzyskiwania pozostają bez zmian. Nieszyfrowany plik może mieć do 64 MB.

## Kilka projektów na jednym urządzeniu

Wybierz **Projekt → Moje projekty**, wpisz nazwę i kliknij **Zachowaj kopię w przeglądarce**. Każdy zapis tworzy oddzielną wersję. Możesz otworzyć kopię w edytorze, pobrać plik lub usunąć samą kopię. Otwarcie wymaga potwierdzenia, ponieważ zastępuje bieżącą pracę. Jeśli chcesz zachować obie wersje, przed przełączeniem zapisz także bieżącą. Identyfikator projektu pozostaje ten sam, dzięki czemu nadal pasują wydrukowane arkusze.

Kopie są lokalne dla adresu strony, portu i profilu przeglądarki. Przed wyczyszczeniem danych witryny pobierz ważne projekty w formacie `.pismak`. W przypadku konfliktu kart zapisz wersję z nieaktywnej karty w bibliotece i otwórz ją po odświeżeniu.

Jeśli przeglądarka blokuje zapis, nadal możesz rysować i eksportować font. Przed zamknięciem karty pobierz plik przyciskiem **Zapisz projekt .pismak** w komunikacie ostrzegawczym. Zmiana motywu działa w otwartej karcie.

Podczas zapisu lokalnego czeka tylko najnowszy stan projektu. Zmiana języka interfejsu czeka na zapis. Jeśli przeglądarka blokuje pamięć lub inna karta ma nowszą wersję projektu, pobierz plik projektu przed zamknięciem.

W menu **Projekt → Uzupełnij znaki z drugiego projektu** wybierz drugi plik `.pismak` i sprawdź liczbę dodawanych wzorów. Pismak kopiuje tylko aktywne rysunki. Znak i numer wariantu wskazują to samo pole w obu plikach. Zajęte pola i wykluczone znaki są pomijane. Projekt zachowuje ustawienia, nazwę i odstępy par. Import można cofnąć przed następną zmianą znaków.

Po imporcie biblioteki sprawdź komunikat z błędem lub liczbą dodanych kopii. Ponowne otwarcie okna projektu czyści ten komunikat.

## Dopasowanie arkusza

Wybierz gotowy profil lub dowolną liczbę całkowitą od 4 do 16 (domyślnie 16). Jeśli na ostatniej stronie zostałyby mniej niż cztery znaki, Pismak przeniesie wcześniejsze znaki, gdy to możliwe. Pola bez etykiety pozostaw puste. Skaner je pomija. **Własny bok pola** pozwala ustawić 10–35 mm co 0,5 mm niezależnie od liczby pól. Starsze skany zachowują układ przy odczycie. Po imporcie Pismak przelicza układ do wydruku na A4.

Na końcu zestawu znajdziesz tekst w pierwszym wybranym języku, ciągi wszystkich wybranych liter i miejsce na własne pismo. Większe alfabety mogą wymagać kolejnych stron. Aby wydrukować tylko pola, wyłącz **Dodaj na końcu tekst do przepisania ciągiem**.

Przepisuj po jednym wierszu wzoru na każdej linii. W trybie arkuszy dodaj jeden PDF z kratkami i ćwiczeniem lub zdjęcia całych stron. Zostaw w kadrze kod QR i wszystkie cztery narożne znaczniki. Kod QR przechowuje wybór znaków lub, przy dużych zestawach, wiersze wzoru. Do starszych arkuszy z wersji 0.14.5 może być potrzebny oryginalny projekt.

Pismak dopasowuje wzór do położenia pisma na liniach. Porównaj propozycję ze skanem, wybierz **Potwierdź tekst** przy zgodnym wierszu lub wpisz poprawki. Sprawdź granice liter. Bardzo krótki fragment może wymagać wpisania treści. Pusta treść pomija wiersz. **Wczytaj tylko kratki** pomija całe ćwiczenie. Jeśli znak występuje także w kratce, możesz porównać obie próbki, zastąpić znak lub dodać wariant. Dodatkowe znaki z tekstu spoza znanego zestawu są domyślnie odznaczone. Możesz włączyć je w tabeli próbek. Zamknięcie okna przed zatwierdzeniem pozostawia projekt bez zmian.

Nowe projekty mają włączoną kratkę, kropki i cienie liter. W **Ustawieniach wydruku** możesz osobno wyłączyć kratkę lub cienie i zmienić **Punkty pomocnicze** na krople albo wyłączyć punkty. Jasne znaki na wszystkich stronach służą do pisania po śladzie. Użyj ciemnego pisaka. Przed wypełnieniem całego zestawu zeskanuj arkusz próbny, aby sprawdzić, czy drukarka nie przyciemnia tła.

W polu **Strony do wydruku lub pobrania** wpisz np. `1, 3–5`, aby wybrać strony 1, 3, 4 i 5. Puste pole oznacza cały zestaw. Pismak pomija powtórzenia i zachowuje oryginalną kolejność oraz numery w kodach QR. Pod podglądem możesz przejść do dowolnej strony i pobrać tylko ją. Przy zmianie liczby stron sprawdź ponownie zakres.

**Dopasuj do papieru** porównuje pion i poziom. Przy własnym wymiarze zachowuje bok pola. Dla gotowych układów może zmienić liczbę pól. Margines 7–20 mm określa minimalny odstęp od krawędzi. Na niektórych bokach będzie większy, aby zachować proporcje znaczników.

W **Ustawieniach wydruku** przycisk **Arkusz próbny** pokazuje do sześciu znaków z bieżącego zestawu. Pismak uwzględnia wykluczenia, wielkie i małe litery oraz akcenty. Przy mniejszym wyborze dobierze gotowe do druku warianty. Układ i rozmiar pól są takie same jak w docelowym PDF. Drukuj w skali 100%. Odcinek kontrolny powinien mierzyć 50 mm. Przy innym wyniku wyłącz skalowanie w opcjach drukarki. Do odczytu nowych arkuszy z kodem PS6 użyj wersji 0.14.2 lub nowszej.

Do wyboru jest 40 języków arkusza. Tekst do przepisania pochodzi z pierwszego języka w zestawie. Aby przećwiczyć konkretny tekst, wybierz jeden język. Lista języków odczytu OCR jest osobna.

W wyszukiwarce języków wpisz np. `Cymraeg`, `walijski` albo `cy`. Możesz pomijać akcenty. Pełny dwuliterowy kod ma pierwszeństwo. Kolejność wyboru pozostaje taka sama po zmianie języka interfejsu.

## Font ze zwykłej kartki

W **Skany → Tekst ciągły** dodaj zdjęcia JPG, PNG lub wielostronicowy PDF bez kodu QR. Jedna partia obejmuje do 20 stron i 48 MB, do 32 megapikseli na zdjęcie. Przy bardzo gęstych dokumentach podziel materiał na mniejsze partie. Pisz od lewej do prawej. Do korekcji perspektywy sfotografuj jasną kartkę na ciemnym tle z widocznymi czterema narożnikami. Filtr kratek i linii można wyłączyć, jeśli usuwa część pisma.

Gdy odczyt jest niepewny, Pismak ponownie analizuje wyprostowaną kopię wiersza. Jeśli wyniki się różnią, przycisk **Inny odczyt** pozwala je porównać i wrócić do własnej korekty. Drugi odczyt wydłuża przetwarzanie. Oryginalne pochylenie liter zostaje zachowane w próbkach.

1. Wybierz lokalny odczyt po polsku, angielsku, niemiecku, francusku, hiszpańsku lub ukraińsku albo wpisz tekst ręcznie. Wynik przy wierszu dotyczy najmniej pewnego słowa według OCR. Przy kursywie sprawdź każde przypisanie. Puste strony są pomijane.
2. Wybierz stronę. Połącz rozdzielone fragmenty lub ustaw kursor w miejscu podziału i wskaż wysokość cięcia w procentach od góry. Wklej transkrypcję bieżącej strony z zachowaniem podziału na wiersze (do 180 znaków na wiersz). Wyczyszczenie wiersza pomija go. Przeciągnij niebieskie linie na końcu, bo zmiana tekstu ponownie wyznacza granice.
3. Tabela zbiera próbki ze wszystkich stron. Wybierz do pięciu wariantów litery, kliknij dużą próbkę, aby zmienić główną wersję, i wyłącz zbędne miniatury. Nadpisanie istniejących wariantów wymaga potwierdzenia. Popraw w edytorze zwłaszcza ogonki, kropki i połączenia.
4. Uzupełnij brakujące znaki rysunkiem lub wydrukiem brakujących pól. W ustawieniach fontu dobierz wygładzanie konturów i odśwież podgląd. Wartość zero zachowuje oryginalne kontury. Warianty przełączają się w programach obsługujących funkcję OpenType `calt`.

Przy nachodzących kreskach Pismak szuka granicy biegnącej między literami. Przesunięcie granicy ręcznie wymusza proste cięcie. Widok **Pokaż tylko próbki do sprawdzenia** wyróżnia m.in. niepewny odczyt, kreski na granicy i możliwy brak kropki. Wskazówki są orientacyjne. Sprawdź również pozostałe wycinki, zwłaszcza w piśmie łączonym. Filtr zmienia widok. Wszystkie zaznaczone próbki trafią do porównania z projektem.

W edytorze rozwiń **Brakujące**, żeby zobaczyć listę niekompletnych znaków. Dla trzech wariantów litery dwa brakujące warianty liczą się jako jeden znak i dwa pola. **PDF brakujących** zawiera tylko pola do uzupełnienia.

Przy sprawdzaniu tekstu ciągłego przyciski **Cofnij korektę** i **Ponów korektę** obejmują zmianę tekstu, wklejenie strony, zmianę granic liter, podział i łączenie wierszy. Historia działa między stronami i przechowuje do 25 operacji w pamięci otwartego okna. Przycisk **Przywróć podział liter** ponownie wyznacza granice dla jednego wiersza. Pole transkrypcji pamięta oddzielny szkic dla każdej strony do zamknięcia okna.

Rozwiń **Zmień pojedyncze słowo**, gdy odczyty OCR różnią się, a położenie słów pozwala na ich jednoznaczne dopasowanie. Wybierz propozycję i porównaj ją z oryginałem. Pozostałe słowa i odstępy zostaną zachowane. Gdy liczba słów się zmieni, popraw wiersz ręcznie.

Przy pochylonym piśmie porównaj zwłaszcza wąskie litery z oryginałem. Automatyczny podział uwzględnia ilość tuszu w wierszu. Granice możesz poprawić ręcznie.

Jeśli znasz treść strony, wpisz ją lub wklej z zachowaniem podziału na wiersze. Dla liter i cyfr Pismak sprawdza, czy odstępy na skanie pasują do liczby znaków. Jeśli tak, prowadzi granice wzdłuż przerw nawet przy nierównym piśmie. Sprawdź połączone kreski i przesuń ręcznie błędne granice.

**Tylko cyfry (beta).** Na gładkiej kartce zostaw wyraźne odstępy między cyframi. W trybie pisma ciągłego wybierz odczyt cyfr. Sprawdź również wysoko ocenione cyfry i dopisz brakujące. Punktacja pomaga porównać propozycje, nie określa prawdopodobieństwa. Łączenia, przecinki i litery mogą powodować błędy. [Model cyfr](docs/licenses/pen-digits.txt) działa lokalnie. Aby go odtworzyć, przygotuj NumPy i gzip, pobierz oryginalny ZIP z UCI i uruchom `OPENBLAS_NUM_THREADS=1 python scripts/train-digits.py pen.zip model.json`.

Kliknij numer strony i wiersza pod próbką, by zaznaczyć znak w tekście. Zamiana litery przy tej samej liczbie znaków zachowuje ręczne granice. Dodanie lub usunięcie litery wyznacza podział od nowa.

**Napisz na ekranie.** W trybie pisma ciągłego napisz palcem, rysikiem lub myszą do trzech wierszy. Dodaj stronę do listy, wybierz język, cyfry lub ręczne przepisanie i sprawdź wynik przed zatwierdzeniem. Tymczasowy obraz PNG pozostaje w karcie do usunięcia z listy lub odświeżenia.

Gdy odczyt jest niepewny, Pismak sprawdza lekko pochyloną kopię obrazu. Kreski źródłowe pozostają bez zmian. W ukraińskim dodatkowy odczyt jest tylko propozycją, jeśli wiersz ma już transkrypcję. Przejdź przez numerowane propozycje, aby wrócić do własnej korekty. Sprawdź znaki diakrytyczne, interpunkcję i odstępy.

Zmień pozycję pliku na liście przed odczytem. Strony wewnątrz PDF zachowają kolejność. Zapisz kartki ekranowe do PNG przed zatwierdzeniem importu, zmianą języka lub wyjściem. Przeglądarka może pominąć ostrzeżenie przy zamykaniu karty.

**Tekst strony.** W korekcie skanu rozwiń sekcję tekstu. Pobierz bieżące wiersze lub wczytaj plik TXT w UTF-8 do 256 KB. Dla każdej pomijanej próbki zostaw pusty wiersz. Sprawdź liczbę wierszy i zastosuj szkic. Jedno cofnięcie przywraca całą stronę. Pobrany TXT zawiera jawny tekst. Przechowuj go prywatnie.

**Zachowaj kreski.** Gdy po zmianie geometrii pojawi się ostrzeżenie o przycięciu, przed dalszym rysowaniem wybierz **Wyśrodkuj i zmieść znak**. Edytor korzysta z nieprzyciętej kopii, zachowuje obrót i proporcje oraz zostawia co najmniej sześć pikseli marginesu. Cofnięcie przywraca ustawienia suwaków.

Jeśli przeglądarka przerwie rysowanie lub przeciąganie granicy liter, edytor anuluje ten gest. Jeżeli urządzenie rozpoznaje gumkę rysika, działa ona tylko podczas danego ruchu.

Duże projekty zachowują kolejność wszystkich znaków przy nawigacji klawiaturą. Miniatury pojawiają się przy przewijaniu. Filtrowanie znaku pozostawia dostęp do jego wariantów.

**Moje znaki** to eksperymentalna opcja dla kolejnej kartki tej samej osoby. Najpierw zapisz wyraźne i sprawdzone litery lub cyfry. W trybie tekstu ciągłego wybierz tę opcję. Zostaw prześwit między znakami. Aplikacja proponuje wyłącznie znaki z projektu. Dodaj spacje, popraw przypisania i potwierdź tekst każdego wiersza przed importem. [Metoda i ograniczenia](docs/recognition.pl.md).

Przy słowie pisanym łącznie najpierw sprawdź tekst i spacje. Pismak wyszukuje przewężenia w całym słowie. Zachowuje wyraźne odstępy między osobnymi literami. Przed dodaniem próbek sprawdź niebieskie granice, zwłaszcza przy pętlach, kropkach i parach takich jak `rn`.

**Moje pismo łączone** porównuje różne podziały słowa z zapisanymi literami i cyframi. Zacznij od kilku wariantów znaków tej samej osoby. Między słowami zostaw szerszy odstęp. Sprawdź spacje, litery i niebieskie granice. Znak, którego brakuje we wzorach, może zostać pomylony z innym. Popraw propozycję lub wpisz cały wiersz i potwierdź tekst. Porównanie odbywa się na urządzeniu.

W porównywaniu kształtów uczestniczą tylko wzory bez ostrzeżeń. Zamienniki zawsze dotyczą różnych znaków. Dłuższy odczyt można zatrzymać bez zastępowania bieżącego projektu.

Po zmianie transkrypcji edytor zachowuje ręczne granice poza poprawianym fragmentem, jeśli wystarcza miejsca. Sprawdź podział przy dopisanych lub usuniętych znakach. Cofnięcie przywraca jednocześnie tekst i granice.

Po wybraniu języka OCR możesz przed skanowaniem włączyć dwa dodatkowe odczyty. Dla niepewnych wierszy program sprawdzi cieńszą kreskę i szerszą kopię ze skorygowanym pochyleniem. Potrwa to dłużej. Kształty liter w próbkach pozostają bez zmian. Przy ukraińskim dodatkowe wersje już odczytanych wierszy są tylko propozycjami. Porównaj odczyty i sprawdź akcenty.

Kliknij **Powiększ podział** pod wierszem, żeby zobaczyć wybraną parę liter. Przyciskami „Poprzednia” i „Następna” wybierz granicę. Przesuń ją w lewo lub w prawo o jeden piksel próbki. Po cofnięciu lub ponowieniu zmiany nadal widzisz wybraną parę.

Przy pisaniu zdania zostaw małą przerwę między ostatnią literą i kropką. W słowach ujętych w cudzysłów sprawdź oba znaki.

Na klawiaturze wybierz granicę strzałkami w górę i w dół. Przesuń ją strzałkami w lewo i w prawo. Przytrzymaj Shift, żeby przesuwać o pięć pikseli. Czytnik ekranu poda wybraną parę i położenie granicy.

## Korekta i kontrola tekstu

**Odczyt partii.** Jeśli jedno zdjęcie lub strona PDF ma nieczytelne znaczniki, przejrzyj listę pominiętych stron. Wybierz **Wróć do plików**, aby poprawić zestaw, albo **Użyj odczytanych stron**, aby kontynuować. Pominięte strony nadal liczą się do limitu 20. Dotyczy to także trybu tekstu ciągłego. Uszkodzone zdjęcie lub plik PDF, którego nie można otworzyć albo który wymaga hasła, zajmuje jedną pozycję. Puste strony tekstu są pomijane z zachowaniem numeracji. Przekroczone limity, błąd renderowania strony PDF lub przerwanie odczytu zatrzymują partię. Przycisk **Przerwij odczyt** pozostawia listę plików i zapisany projekt bez zmian.

**Retusz liter.** Wybierz **Do sprawdzenia**, żeby znaleźć np. bladą kreskę lub możliwy brak kropki. Wskazówki pozostają w projekcie po zamknięciu karty. Zapisanie sprawdzonej litery bez edycji usuwa ostrzeżenie i zachowuje kontur. Wybierz powiększenie od 100% do 300%. Powyżej 100% użyj **Przesuń** i przeciągnij widok lub użyj strzałek. Wróć do pióra albo gumki, żeby poprawić znak. Powiększenie dotyczy tylko podglądu.

**Tekst próbny.** W podglądzie fontu wpisz zdanie. Jeśli brakuje liter, **Rysuj brakujące po kolei** otwiera pierwsze puste pole każdego brakującego znaku z zestawu. **Dodaj znaki spoza zestawu** dopisuje nowe znaki i przywraca wskazane na liście znaki wykluczone. Dopiero ten przycisk zmienia wybór. Sam tekst próbny nie jest zapisywany w projekcie. Kontrola dotyczy znaków po normalizacji NFC, pomija białe znaki i nie ocenia jakości kształtów.

Po skanie tabeli przycisk **Spróbuj rozdzielić kreski** pojawia się, gdy zmiana czułości daje oczekiwaną liczbę części znaku i zachowuje co najmniej 75% tuszu. Porównaj wynik przed zapisem. Możesz cofnąć zmianę lub przywrócić pierwotny odczyt.

Po narysowaniu **a** otwórz puste **ą** i wybierz **Użyj jako bazy**. Dorysuj ogonek i zapisz literę. Kopiowany jest tylko rysunek. Oryginał pozostaje bez zmian. Gdy brakuje tego samego wariantu, edytor proponuje inny sprawdzony wariant spośród wybranych znaków.

## Dopasowanie liter i par

1. W kroku **Font** wpisz zdanie, np. „Żółw łowi ryby”. Rozwiń **Popraw litery z tekstu**. Szkice pojawiają się w kolejności pierwszego wystąpienia znaku. Przy literach z kilkoma wariantami wybierz numer szkicu. Po zapisaniu zmian i zamknięciu edytora Pismak odświeży ten sam tekst.
2. Jeśli litera jest za nisko, w edytorze rozwiń **Linia bazowa i odstępy** i zwiększ wartość **W pionie**. Dopasuj odstęp z lewej i prawej strony. Korekty dotyczą jednego wariantu. Można je cofnąć i wyzerować. Filtr **Dopasowane odstępy** pokazuje zmienione warianty. Podgląd z trzema literami jest orientacyjny. Sprawdź efekt po zapisaniu.
3. Jeśli odstęp wymaga poprawy tylko w konkretnym słowie, otwórz **Odstępy między parami liter**. Wybierz dwa zapisane znaki, np. „Ł” i „ą”. Wartość −40 zbliży je o 0,04 em. Kliknij **Zapisz parę i odśwież**. Wartość ręczna zastępuje automatyczną dla wszystkich wariantów tej pary, a zero wyłącza jej kerning. **Usuń** przywraca ustawienie globalne. Program docelowy musi obsługiwać kerning OpenType.

Projekt `.pismak` przechowuje do 256 par oraz korekty wariantów. Zachowaj kopię przed otwarciem w starszej wersji, która może pominąć nowe ustawienia. Pliki SVG zawierają obrysy z pola rysowania. Ustawienia odstępów i linii bazowej trafiają do fontu.

Przycisk **Przerwij tworzenie fontu** lub Esc zatrzymuje pracę generatora. Możesz ponowić próbę, zachowując poprawki. Próbka PDF ma do 20 stron A4. Długie wyrazy przechodzą do kolejnego wiersza bez zwężania liter.

## Warianty pisma i eksport na stronę

W ustawieniach typografii wybierz **Domyślny wariant litery**. Opcja **Stosuj naprzemiennie** wykorzystuje funkcję OpenType `calt`. Numer wskazuje wariant z arkusza. Jeśli go brakuje, font użyje pierwszej gotowej formy danego znaku. Pozostałe rysunki nadal są dostępne przez `salt` w programach obsługujących tę funkcję. Odśwież podgląd, aby zobaczyć zmianę.

Na własną stronę wybierz **ZIP · na stronę WWW**. Umieść oba pliki fontu obok `font.css` i dołącz ten arkusz do strony. Klasą `.pismak-hand` oznaczysz własny tekst. Otwórz `index.html` przez HTTP, aby wypróbować font. Przykład korzysta z eksportowanych znaków. Fonty zawierają wpisane metadane, więc sprawdź je przed publikacją.

Zaznacz **Tylko znaki z tekstu podglądu**, aby pobrać mniejszy font lub ZIP. Jeśli brakuje liter, uzupełnij je przed pobraniem. Nazwa pliku zawiera `-subset`. Pełny projekt i podgląd pozostają bez zmian. PDF zawsze drukuje tekst podglądu. Odbiorca fontu może odtworzyć listę użytych znaków.

## Uruchomienie lokalne

Wersja 0.23.0 jest wersją beta. Domyślna gałąź to `main`. Użyj Pythona 3.12 i Node.js 24. W katalogu głównym projektu na Linuksie lub macOS wykonaj polecenia

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
python app.py
```

Otwórz [wersję polską](http://localhost:3000/) albo [angielską](http://localhost:3000/en.html). Serwer deweloperski nasłuchuje na wszystkich interfejsach. Używaj zaufanej sieci. Przed rozłączeniem poczekaj na komunikat **Gotowe do pracy offline**. Po aktualizacji zamknij wszystkie karty Pismaka i otwórz go ponownie.

Wersja przenośna wysyła pliki porcjami po 64 KiB. Możesz zamknąć kartę w trakcie pobierania. Lokalny serwer nadal działa, dopóki nie zatrzymasz go skrótem Ctrl+C.

## Przygotowanie wydania

Po instalacji zależności uruchom `npm run release`. Skrypt buduje od podstaw w katalogu tymczasowym i porównuje pliki obu paczek. Katalog `release/` zawiera program lokalny PYZ, archiwum WWW i plik z sumami SHA-256. W katalogu wydania uruchom `sha256sum -c Pismak-0.23.0-SHA256SUMS.txt` na Linuksie. Porównuj z sumami otrzymanymi z zaufanego źródła. Numer wersji aplikacji trafia do raportu zgodności podczas kompilacji. Zmiana samych poleceń npm nie wpływa na pamięć offline.

Rozpakuj `Pismak-0.23.0-web.zip` do katalogu głównego osobnej domeny HTTPS. Serwer musi obsłużyć `_headers` lub mieć równoważną [konfigurację](static/headers.json). Pliki `.mjs` serwuj jako JavaScript, `.wasm` jako `application/wasm`, a `.traineddata.gz` jako pliki gzip bez automatycznego rozpakowania. Zachowaj oryginalne ścieżki, plik licencji i informacje o komponentach. Nie przekierowuj brakujących zasobów do index.html.

Przed otwarciem dostępu sprawdź na docelowej domenie obie wersje językowe, ponowne otwarcie bez sieci, import PDF i eksport TTF. Zweryfikuj prawdziwe skany za zgodą autorów, kanał prywatnych zgłoszeń bezpieczeństwa oraz publiczny kontakt do licencji komercyjnych. Osobno sprawdź historię Git i prawa do materiałów, zanim udostępnisz repozytorium.

[Wyniki i sposób pomiaru rozpoznawania](docs/recognition.pl.md) · Po `npm run release` uruchom `npm run test:ocr`. Z oryginalnym ZIP z UCI użyj `npm run test:digits -- /ścieżka/pen.zip`. Dodaj `--photos` po ścieżce do ZIP, aby sprawdzić cyfry po kompresji JPEG, rozmyciu, zacienieniu i obrocie. Oba testy zwracają zbiorcze wyniki.

Obie paczki powstają w katalogu tymczasowym. Po wspólnej weryfikacji generator podmienia każdy plik osobno, a sumy kontrolne zapisuje na końcu. Uruchom program ponownie, aby użyć nowej wersji. Jeśli system blokuje otwarte pliki, zamknij program przed budowaniem.

## Weryfikacja

```bash
npx playwright install chromium
npm test
npm run check
```

Polecenie `npm run test:fonts` po zbudowaniu aplikacji sprawdza 20 fontów w Chromium. Pełny przebieg `npm run test:fonts -- --full` obejmuje 40 języków osobno i jeden zestaw łączny, pięć profili i cztery formaty, razem 820 plików. Test zapisuje po jednym wierszu JSON na profil i zestaw. Sprawdza wczytanie fontów, widoczność znaków i szerokości w przeglądarce przy rozmiarze 96 px. Dla OTF dopuszcza do 2 px różnicy względem TTF. Używa syntetycznych obrysów z lokalnego kroju DejaVu Sans.

Po zbudowaniu aplikacji uruchom opcjonalnie `npm run test:scans`. Test tworzy sztuczne arkusze z kreską i oddzielną kropką oraz pustymi kratkami. Polecenie `npm run test:scans -- --full` sprawdza cztery warianty obrazu dla każdego języka, obu orientacji i każdej liczby pól od 4 do 16. Dodaj `--stress`, by zamiast nich sprawdzić siedem trudniejszych warunków. Opcje `--shard=1/2` i `--shard=2/2` pozwalają rozdzielić długi test. Użyj `--json`, aby zapisać osobne wyniki stron ze standardowego wyjścia. Test zgłasza błąd przy nieczytelnej stronie, złym przypisaniu, pustym znaku, brakującym drugim konturze lub śladzie w pustym polu. Dodatkowe kontury są raportowane osobno. Wyniki dotyczą sztucznych kresek, bez oceny skuteczności OCR pisma odręcznego.

[Interfejs](static/js/) korzysta z [katalogów danych](data/) i [tłumaczeń](locales/). [Generowanie arkuszy](app/templates/), [przetwarzanie skanów](app/processing/) i [FontTools](app/fonts/) działają lokalnie. Po zmianie źródeł ponownie zbuduj aplikację. Zobacz [zasady współpracy](CONTRIBUTING.pl.md) i [bezpieczeństwo](SECURITY.pl.md).

Własne wzory można przetestować lokalnie poleceniem `npm run test:patterns -- /ścieżka/do/character+trajectories.zip`. [Opis próby](docs/recognition.pl.md) zawiera źródło danych i znaczenie wyników. Tylko ten dodatkowy test wymaga pakietów NumPy i SciPy.

Sprawdź jasne kreski po kompresji JPEG poleceniem `npm run test:scans -- --full --stress --mode=light --json`. Próba obejmuje zachowanie oryginalnych pikseli i białych odstępów. Pole `extra` zlicza kratki z ponad dwoma konturami, w tym z dziurą lub przerwaną linią.

Jeżeli standardowy odczyt zawiedzie, aplikacja ponawia próbę przy 300 × 300 pikseli dla wycinka przypominającego kod QR. Pozostaw w kadrze wszystkie cztery znaczniki oraz kod.

W małych kratkach sprawdź jasne kreski na podglądzie skanu. Przy pierwszym odczycie Pismak pomija drobne blade ślady na liniach nadruku w pustych polach liter oraz przy cyfrach 0–9. Czułość w edytorze można zmienić, korzystając z oryginalnego wycinka.

Podział połączonych liter można sprawdzić po kompilacji poleceniem `npm run test:patterns -- /ścieżka/do/character+trajectories.zip --joined`. [Opis próby](docs/recognition.pl.md) wyjaśnia, co mierzymy na sztucznych połączeniach.

## Ograniczenia

Położenie pola określa znak. Pismak nie poprawi litery wpisanej w złym miejscu. Puste pola są pomijane. W podglądzie brakujące znaki może zastąpić krój systemowy. Normalizacja NFC obejmuje rozłożone znaki mające złożone odpowiedniki. Złożone systemy pisma i dowolne sekwencje znaków łączących wymagają dodatkowej obsługi. Automatyczny kerning obejmuje wybrane pary. Dla innych kombinacji można dodać własne korekty. Automatyczne łączenie małych liter jest eksperymentalne. Warianty i ligatury zależą od obsługi OpenType w programie docelowym. Przed wykorzystaniem gotowego fontu sprawdź rzeczywisty wydruk i skan.
