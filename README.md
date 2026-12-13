# Pismak

Aplikacja do tworzenia fontów TTF z pisma odręcznego. Wymaga Pythona 3.12. W katalogu projektu uruchom polecenia

    python -m venv .venv
    source .venv/bin/activate
    python -m pip install -r requirements.txt
    python test_app.py
    python app.py

Otwórz http://localhost:3000. Serwer deweloperski nasłuchuje na wszystkich interfejsach. Używaj go w zaufanej sieci. Przed publicznym wdrożeniem skonfiguruj produkcyjny serwer WSGI, limity przesyłania i izolację przetwarzania dokumentów. Sprawdź warunki licencji PyMuPDF (AGPL lub licencja komercyjna).

## Korzystanie

Pobierz PDF, wydrukuj na A4 i pisz ciemnym cienkopisem poniżej etykiet. Pozostaw wolne krawędzie pól. Użyj dolnej ciągłej linii jako linii bazowej. Zrób zdjęcie całej kartki na płasko w równomiernym świetle. Wszystkie cztery narożne znaczniki muszą być czytelne. Prześlij jedną lub więcej stron z tego samego zestawu. Kolejność jest dowolna. Ostatnie ustawienia pobierania są zapamiętywane w przeglądarce. Na innym urządzeniu wybierz je ponownie.

Serwer odczytuje znaczniki ArUco, wyrównuje perspektywę i zamienia kontury tuszu na glify. Pozycja w siatce określa kod Unicode. Nie ma rozpoznawania treści ani korekty pomylonych liter. Puste pola są pomijane. Zabrudzenia i cienie mogą wpłynąć na jakość wyniku. Aplikacja nie prowadzi archiwum skanów. Obsługuje maksymalnie 20 stron i 48 MB na żądanie.

Pliki licencji użytych krojów są w katalogu static.
