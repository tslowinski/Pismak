# Współpraca

[English](CONTRIBUTING.md) · **Polski**

Utwórz gałąź z `main`. Używaj sztucznych przykładów. Aktualizuj równolegle [angielskie](README.md) i [polskie](README.pl.md) instrukcje. Dodając język w `data/languages/`, użyj kodu BCP 47. Początkowy plus dołącza alfabet z `data/scripts/`.

Zbuduj projekt poleceniem `npm run build`, uruchom `npm test`, dodaj zmienione ścieżki do indeksu i odśwież [drzewo](docs/repository-tree.md) poleceniem `python scripts/check-repository.py --write-tree`. Dodaj dokument do indeksu, wykonaj `npm run check` i opisz testy w zgłoszeniu zmian. Nie dodawaj skanów ani prywatnych projektów do Git.

## Wydania

Wydania oznaczamy tagami `vMAJOR.MINOR.PATCH`. Poprawki zwiększają PATCH, nowe funkcje MINOR, a zmiany niezgodne wstecz MAJOR. Użyj `npm version patch --no-git-tag-version` (lub `minor`, `major`), uzupełnij obie wersje README i historii zmian, a potem uruchom `npm run check`, kompilację i testy. Oznacz sprawdzony commit tagiem i opublikuj wydanie na GitHubie.
