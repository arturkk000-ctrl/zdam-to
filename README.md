# ZdamTo · Elbląg

Interaktywna gra symulacyjna do ćwiczenia trasy na prawo jazdy kategorii B w **Elblągu**, wzorowana na modelu decyzyjnym typu *auto jedzie samo — Ty podejmujesz decyzje*.

## Trasa w grze (na podstawie przesłanej mapy Google)

Pętla o długości **3,3 km** prowadzi przez:
1. **DW 500 (al. Tysiąclecia) / ul. Jana Kilińskiego** — skręt w prawo z ustąpieniem pieszemu
2. **Osiek · Activity Park** — piłka wytaczająca się spomiędzy zaparkowanych aut
3. **Osiek · ul. Czerniakowska** — skrzyżowanie równorzędne (reguła prawej ręki)
4. **Osiek · ul. Zagonowa** — autobus ZKM Elbląg linii 13 wyjeżdżający z przystanku
5. **Zatorze · przejazd kolejowy** — podnoszące się rogatki przy migającym czerwonym świetle
6. **Zatorze · ul. Malborska / Mielczarskiego** — znak `B-20 STOP` i linia `P-12`
7. **Zatorze · ul. Romualda Mielczarskiego (SP nr 14 / INPRO Osiedle Forma)** — rowerzysta i linia podwójna ciągła `P-4`
8. **Zatorze · ul. Fredry** — legalne zatrzymanie min. 10 m od przejścia i skrzyżowania
9. **ul. Lotnicza 35 (przystanek Lotnicza – Fredry)** — zielona strzałka warunkowa `S-2`
10. **ul. Skrzydlata 1 · WORD Elbląg** — znak `D-52` „Strefa ruchu” i włączanie się z posesji

Pojazd egzaminacyjny użyty w symulacji odpowiada pojazdom WORD Elbląg (kat. B): **Kia Rio IV**.

## Funkcje

- **10 animowanych scen drogowych** na płótnie HTML5 Canvas (2.5D top-down) z polskim oznakowaniem pionowym i poziomym (`D-1`, `A-17`, `A-5`, `D-15`, `A-9`, `G-3`, `B-20`, `B-33`, `D-6`, `S-2`, `D-52`).
- **Interaktywna mapa Elbląga**:
  - tryb **Schemat** (wierne odwzorowanie układu ulic, rzeki Elbląg, torów PKP, tarcz DW 500/503/504 i punktów z przesłanego zrzutu ekranu Google Maps — działa 100% offline i bez klucza API),
  - przełącznik **Mapa OSM** (Leaflet + kafelki CartoDB Voyager z automatycznym fallbackiem offline),
  - przycisk **Otwórz w Google Maps** prowadzący bezpośrednio do nawigacji po prawdziwych punktach trasy w Elblągu.
- **Dwa tryby gry**: *Tryb nauki* (wyjaśnienia PRD bez presji czasu) oraz *Tryb egzaminu* (zegar 15 s i zasady błędów krytycznych WORD).
- **Warianty trasy**: pełna pętla (10 sytuacji) oraz szybki odcinek *Lotnicza 35 → WORD* (4 sytuacje).
- **Opcjonalne efekty dźwiękowe** (Web Audio API, domyślnie wyciszone).
- **Arkusz przebiegu trasy** na końcu przejazdu z zapisem najlepszego wyniku w `localStorage`.

## Uruchomienie lokalnie

Projekt nie wymaga bundlera ani instalacji pakietów. Wystarczy otworzyć `index.html` albo uruchomić prosty serwer HTTP:

```bash
python3 -m http.server 8000
```

i przejść pod adres wyświetlony przez serwer.

## Oficjalne Google Maps JavaScript API

Domyślnie mapa działa bez płatnego klucza API Google Maps (własna mapa wektorowa w stylu Google Maps + opcjonalny podgląd OpenStreetMap + bezpośredni link do trasy w Google Maps).
