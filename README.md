# ZdamTo · Elbląg

Interaktywna gra symulacyjna do ćwiczenia trasy na prawo jazdy kategorii B w **Elblągu** (WORD Elbląg, pojazd egzaminacyjny: **Kia Rio IV**).

## Trasa w grze (na podstawie prawdziwej mapy Elbląga)

Pętla o długości **3,3 km** domyślnie startuje **od WORD Elbląg** (`ul. Skrzydlata 1`) i prowadzi w kierunku `DW 500` (z przełącznikiem **Od WORD | Do WORD**):

1. **ul. Skrzydlata 1 · WORD Elbląg** — wyjazd ze strefy ruchu (`D-52`) i przejście (`D-6`)
2. **ul. Lotnicza 35 (przystanek Lotnicza – Fredry)** — zielona strzałka warunkowa (`S-2`)
3. **Zatorze · ul. Fredry** — zatrzymanie min. 10 m od przejścia i skrzyżowania (`D-6`)
4. **Zatorze · ul. Romualda Mielczarskiego (SP nr 14 / INPRO Forma)** — rowerzysta i linia podwójna ciągła `P-4` (`B-33`)
5. **Zatorze · ul. Malborska / Mielczarskiego** — znak `B-20 STOP` i linia `P-12`
6. **Zatorze · przejazd kolejowy** — podnoszące się rogatki przy migającym czerwonym świetle (`A-9`, `G-3`)
7. **Osiek · ul. Zagonowa** — autobus ZKM Elbląg linii 13 wyjeżdżający z przystanku (`D-15`)
8. **Osiek · ul. Czerniakowska** — skrzyżowanie równorzędne (`A-5`, reguła prawej ręki)
9. **Osiek · Activity Park** — piłka wytaczająca się spomiędzy zaparkowanych aut (`A-17`)
10. **DW 500 (al. Tysiąclecia) / ul. Jana Kilińskiego** — wjazd na główną / skręt z ustąpieniem pieszemu (`D-1`, `D-6`)

## Najważniejsze funkcje

- **Widok 3D z kabiny kierowcy** (`js/view-3d.js`) z perspektywicznymi, wyraźnymi znakami drogowymi na słupkach (`D-52`, `S-2`, `B-20`, `A-9`, `G-3`, `A-17`, `A-5`, `D-15`, `B-33`, `D-6`, `D-1`), maską i kierownicą Kia Rio IV.
- **Obowiązkowe rozglądanie się (obserwacja głowy)** przed pasami, skrzyżowaniami, przejazdem kolejowym i znakiem STOP: przyciski *Lewo / Prawo*, klawisze **`Q` / `E`** (lub strzałki) albo przeciągnięcie szyby myszką / palcem. Wynik **Obserwacja (głowa)** trafia do końcowego arkusza WORD.
- **Osobne okno egzaminu 3D** (*Otwórz egzamin 3D →* / *Okno 3D ↗*) z szerokim widokiem z kabiny, pływającą mini-mapą trasy z żywym śladem od WORD i dolnym panelem decyzji.
- **Tryby widoku drogi**: przełącznik **`3D | Satelita | 2.5D`**.
- **Prawdziwe zdjęcia satelitarne** (Esri World Imagery, bez klucza API i znaków wodnych) z polskimi etykietami ulic, plus zakładki **OSM** (OpenStreetMap) i **Schemat** (offline SVG).
- **Tryby gry**: *Cała trasa* (ciągły przejazd i zbiorczy arkusz PRD na końcu), *Tryb nauki* i *Tryb egzaminu* (zegar 15 s i błędy krytyczne).
- **Warianty trasy**: pełna pętla (10 przystanków) lub skrót (4 przystanki).
- **Dźwięki opcjonalne** (Web Audio API, domyślnie wyciszone) i zapis rekordu w `localStorage`.

## Uruchomienie lokalnie

Projekt nie wymaga bundlera ani instalacji pakietów. Wystarczy otworzyć `index.html` albo uruchomić lokalny serwer:

```bash
python3 -m http.server 8000
```

## Live Demo

Wersja online działa na GitHub Pages: **https://arturkk000-ctrl.github.io/zdam-to/**
