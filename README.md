# ZdamTo · Elbląg (Symulator 3D — Three.js + OpenStreetMap)

Przebudowa projektu na symulator tras egzaminacyjnych kat. B w **Elblągu** (`WORD Elbląg, ul. Skrzydlata 1`, pojazd: **Kia Rio IV**). Cel: nauka podejmowania decyzji na drodze z fotela kierowcy (bez ręcznego sterowania autem).

## Etap 1 (gotowy)
- **Prosta strona startowa** (`index.html`, `css/styles.css`, `js/main.js`): wybór WORD, 3 karty tras z nazwą, długością i małą mapką SVG z prawdziwych współrzędnych OpenStreetMap oraz przycisk **`Start →`**. Usunięte zbędne podglądy, liczniki i przełączniki.
- **Pełnoekranowe okno gry Three.js** (`js/cockpit-3d.js`, lokalny `vendor/three/three.module.min.js` v0.170.0 na licencji **MIT**):
  - widok z fotela kierowcy (ruch prawostronny w Polsce — kierownica po lewej, maska Kia Rio IV, słupki A, lusterko wsteczne i boczne, ekran LCD w desce),
  - rzeczywiste drogi (`55` odcinków) i budynki (`217` brył z `building:levels`) wokół wyjazdu z `WORD Elbląg` na `ul. Skrzydlatą` pobrane z OpenStreetMap,
  - HUD: mała mapa trasy w rogu (`js/minimap.js`), prędkościomierz (`0 km/h`), kierunkowskazy, przycisk **Pełny ekran**, **Pauza** (`P` / `Esc`) oraz **Menu**,
  - płynne rozglądanie się **`Q` / `E`** (przyciski dotykowe na telefonie lub przeciągnięcie myszką) — zero WSAD/strzałek/gazu.

## Dane OpenStreetMap i lista braków do sprawdzenia w Street View
Wszystkie trasy zapisane są w łatwym do ręcznej edycji pliku **[`data/routes.js`](data/routes.js)** (źródło: **OpenStreetMap API 0.6, ODbL**, snapshot z dnia `2027-01-02`):

1. **Wyjazd z WORD → Rondo Leer → Fredry** (`508 m`) — `Skrzydlata`, `Rondo Leer`, `Lotnicza` (`4 obiekty OSM`).
2. **Pętla Zatorze · powrót do WORD** (`1,96 km`) — `Skrzydlata`, `Rondo Leer`, `Lotnicza`, `Aleksandra Fredry`, `Malborska`, `Jana Kilińskiego`, `Romualda Mielczarskiego`, `Skrzydlata` (`7 obiektów OSM`).
3. **Malborska (tory PKP) → al. Tysiąclecia** (`1,69 km`) — `Skrzydlata`, `Rondo Leer`, `Lotnicza`, `Aleksandra Fredry`, `Malborska` (`13 obiektów OSM`, w tym **3 tory kolejowe** potwierdzone w OSM).

> **Ważne (brak wymyślonych danych):** w OpenStreetMap dla tego obszaru brakuje większości tagów `maxspeed` oraz prawie wszystkich znaków pionowych (`highway=stop` / `give_way`). Pełna lista miejsc do ręcznej weryfikacji w Street View znajduje się w tablicy `toVerifyStreetView` w `data/routes.js` oraz pod zwijanym linkiem na stronie startowej.

## Plan kolejnych etapów
- **Etap 2:** automatyczny wyjazd z placu WORD, jedno przejście dla pieszych i jeden STOP z pełną procedurą decyzji (zablokowane odpowiedzi do czasu spojrzenia w lewo i prawo).
- **Etap 3:** cała pierwsza trasa z losowanymi sytuacjami, hamowaniem awaryjnym po błędzie i arkuszem wyników.
- **Etap 4:** rozbudowa oprawy 3D i kolejne trasy.

## Uruchomienie lokalnie
Ze względu na moduły ES (`type="module"`), uruchom prosty serwer HTTP:

```bash
python3 -m http.server 8000
```

i otwórz wyświetlony adres w przeglądarce.

## Wersja online
https://arturkk000-ctrl.github.io/zdam-to/
