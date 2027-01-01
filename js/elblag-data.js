/* ============================================================
   ZdamTo Elbląg — Authentic Route Data & Polish PRD Scenarios
   Route faithfully modeled on the attached Google Maps screenshot:
   DW 500 (al. Tysiąclecia) -> ul. Jana Kilińskiego -> Activity Park
   -> Czerniakowska -> Zagonowa -> przejazd kolejowy -> ul. Malborska
   -> ul. Romualda Mielczarskiego -> ul. Fredry -> ul. Lotnicza 35
   -> ul. Skrzydlata 1 (WORD Elbląg)
   ============================================================ */

(function (window) {
  'use strict';

  /**
   * Dense polyline matching the blue/purple dotted path in image_2.png
   * in SVG viewBox coordinates (760 x 540).
   */
  const ROUTE_POLYLINE = [
    { x: 276, y: 134, lat: 54.15568, lng: 19.40149, label: 'DW 500 / Kilińskiego' },
    { x: 280, y: 158, lat: 54.15489, lng: 19.40175 },
    { x: 285, y: 186, lat: 54.15418, lng: 19.40195 },
    { x: 290, y: 215, lat: 54.15344, lng: 19.40214 },
    { x: 296, y: 245, lat: 54.15268, lng: 19.40238 },
    { x: 300, y: 272, lat: 54.15199, lng: 19.40254 },
    { x: 304, y: 300, lat: 54.15080, lng: 19.40273, label: 'Przejazd / Zatorze' },
    { x: 308, y: 334, lat: 54.14993, lng: 19.40289 },
    { x: 312, y: 374, lat: 54.14932, lng: 19.40332 },
    { x: 355, y: 371, lat: 54.14936, lng: 19.40544 },
    { x: 405, y: 368, lat: 54.14944, lng: 19.40740 },
    { x: 455, y: 364, lat: 54.14954, lng: 19.40937 },
    { x: 505, y: 361, lat: 54.14962, lng: 19.41133 },
    { x: 516, y: 354, lat: 54.14990, lng: 19.41138 },
    { x: 512, y: 326, lat: 54.15062, lng: 19.41123 },
    { x: 516, y: 354, lat: 54.14990, lng: 19.41138 },
    { x: 536, y: 360, lat: 54.14975, lng: 19.41237, label: 'Lotnicza 35' },
    { x: 526, y: 392, lat: 54.14879, lng: 19.41180 },
    { x: 516, y: 424, lat: 54.14797, lng: 19.41140 },
    { x: 505, y: 456, lat: 54.14716, lng: 19.41097, label: 'WORD Elbląg' }
  ];

  // Key Google-Maps-style white node pins from the screenshot
  const ROUTE_WHITE_NODES = [
    { x: 276, y: 134, label: 'DW 500' },
    { x: 304, y: 300, label: 'Tory' },
    { x: 536, y: 360, label: 'Lotnicza 35' }
  ];

  /**
   * 10 handcrafted Polish driving exam scenarios matching every segment
   * of the Elbląg route shown in the screenshot.
   */
  const SCENARIOS = [
    {
      id: 1,
      lookRequired: ["left","right"],
      lookHint: "Przed skrętem/wjazdem na DW 500 i pasami spójrz w lewo i w prawo.",
      fromWordQuestion: "Dojeżdżasz ul. Kilińskiego do głównej DW 500 (al. Tysiąclecia). Na pasach czeka pieszy, a z przeciwka skręca auto. Kogo przepuszczasz?",
      fromWordContext: "Koniec trasy od WORD Elbląg! Znak D-6 przy przejściu — upewnij się po obu stronach przed ruszeniem.",
      shortRoute: false,
      district: 'DW 500',
      street: 'al. Tysiąclecia / ul. Kilińskiego',
      shortTitle: 'Skręt z DW 500',
      category: 'Pierwszeństwo',
      critical: true,
      speedLimit: 50,
      approachSpeed: 32,
      sign: 'D-1',
      secondarySign: 'D-6',
      mapPos: { x: 276, y: 134, lat: 54.15568, lng: 19.40149, routeIdx: 0 },
      sceneType: 'turnRightPedestrian',
      question: 'Zjeżdżasz z DW 500 (al. Tysiąclecia) w prawo w ul. Kilińskiego. Na przejściu stoi pieszy, a z przeciwka skręca w lewo auto. Kogo przepuszczasz?',
      context: 'Kierunkowskaz prawy włączony. Przed przejściem za łukiem czeka pieszy zamierzający wejść na pasy.',
      options: [
        'Jadę pierwszy — pieszy stoi jeszcze przed krawężnikiem',
        'Przepuszczam pieszego i jadę przed autem skręcającym z przeciwka',
        'Czekam na pieszego i przepuszczam też auto z przeciwka'
      ],
      correctIndex: 1,
      explanation: 'Skręcając w drogę poprzeczną masz obowiązek ustąpić pieszemu przechodzącemu przez jezdnię, na którą wjeżdżasz. Wobec auta z przeciwka skręcającego w lewo masz pierwszeństwo.',
      lawRef: 'Art. 26 ust. 2 i art. 25 ust. 1 PRD · W WORD Elbląg nieustąpienie pieszemu przy skręcie kończy egzamin.',
      mapNote: 'Start pętli · wjazd w ul. Jana Kilińskiego'
    },
    {
      id: 2,
      lookRequired: ["right","left"],
      lookHint: "Przy Activity Park i zaparkowanych autach sprawdź prawy chodnik i lewy pas.",
      shortRoute: false,
      district: 'Osiek',
      street: 'ul. Kilińskiego, Activity Park',
      shortTitle: 'Piłka przy Activity Park',
      category: 'Piesi',
      critical: true,
      speedLimit: 30,
      approachSpeed: 28,
      sign: 'A-17',
      secondarySign: 'D-6',
      mapPos: { x: 286, y: 186, lat: 54.15418, lng: 19.40199, routeIdx: 2 },
      sceneType: 'ballHazard',
      question: 'Spomiędzy aut po prawej wytacza się na jezdnię piłka. Co robisz?',
      context: 'W pobliżu Activity Park parkuje wiele aut wzdłuż chodnika. Widoczność przy krawężniku jest ograniczona.',
      options: [
        'Omijam piłkę z lewej strony',
        'Hamuję i zatrzymuję się',
        'Zwalniam i jadę dalej bez zatrzymania'
      ],
      correctIndex: 1,
      explanation: 'Piłka wytaczająca się spomiędzy zaparkowanych samochodów to niemal pewny sygnał, że za chwilę na jezdnię wybiegnie dziecko. Należy natychmiast hamować i zatrzymać pojazd.',
      lawRef: 'Art. 3 ust. 1 i art. 26 ust. 1 PRD · Zasada ograniczonego zaufania oraz szczególnej ostrożności.',
      mapNote: 'Obok Activity Park · parkujące auta i piesi'
    },
    {
      id: 3,
      lookRequired: ["right","left"],
      lookHint: "Skrzyżowanie równorzędne — najpierw koniecznie spójrz w prawo, potem w lewo!",
      shortRoute: false,
      district: 'Osiek',
      street: 'ul. Czerniakowska',
      shortTitle: 'Równorzędne · Czerniakowska',
      category: 'Pierwszeństwo',
      critical: true,
      speedLimit: 30,
      approachSpeed: 25,
      sign: 'A-5',
      secondarySign: null,
      mapPos: { x: 291, y: 215, lat: 54.15344, lng: 19.40218, routeIdx: 3 },
      sceneType: 'equalIntersection',
      question: 'Dojeżdżasz do skrzyżowania z ul. Czerniakowską bez znaków pierwszeństwa. Z prawej nadjeżdża żółte auto. Kto jedzie pierwszy?',
      context: 'W rejonie osiedlowym Osieka brak znaków pionowych D-1/A-7 oraz brak sygnalizacji świetlnej.',
      options: [
        'Ustępuję pierwszeństwa żółtemu autu z prawej strony',
        'Jadę prosto — poruszam się szerszą ulicą',
        'Mrugam światłami i wjeżdżam przed żółte auto'
      ],
      correctIndex: 0,
      explanation: 'Szerokość drogi nie nadaje pierwszeństwa! Na skrzyżowaniu równorzędnym zawsze obowiązuje reguła prawej ręki — ustępujesz pojazdowi nadjeżdżającemu z prawej strony.',
      lawRef: 'Art. 25 ust. 1 PRD · Wymuszenie pierwszeństwa na skrzyżowaniu równorzędnym = przerwanie egzaminu.',
      mapNote: 'Skrzyżowanie równorzędne · reguła prawej ręki'
    },
    {
      id: 4,
      lookRequired: ["left","right"],
      lookHint: "Przed wpuszczeniem autobusu ZKM zerknij w lewo (lustro/pas) i w prawo (zatoka).",
      shortRoute: false,
      district: 'Osiek',
      street: 'ul. Zagonowa',
      shortTitle: 'Autobus ZKM · Zagonowa',
      category: 'Autobus',
      critical: false,
      speedLimit: 50,
      approachSpeed: 34,
      sign: 'D-15',
      secondarySign: null,
      mapPos: { x: 297, y: 248, lat: 54.15260, lng: 19.40242, routeIdx: 4 },
      sceneType: 'busMerging',
      question: 'Autobus ZKM Elbląg linii 13 włącza lewy kierunkowskaz przy przystanku w obszarze zabudowanym. Co robisz?',
      context: 'Autobus zakończył wymianę pasażerów i sygnalizuje zamiar włączenia się do ruchu z zatoki.',
      options: [
        'Przyspieszam, żeby zdążyć przejechać obok niego',
        'Trąbię — to pojazd włączający się do ruchu',
        'Zwalniam i w razie potrzeby zatrzymuję się, aby go wpuścić'
      ],
      correctIndex: 2,
      explanation: 'W obszarze zabudowanym kierujący musi zmniejszyć prędkość, a w razie potrzeby zatrzymać się, aby umożliwić autobusowi włączenie się do ruchu z oznaczonego przystanku.',
      lawRef: 'Art. 18 ust. 1 PRD · Wyjątek od zwykłej zasady ustępowania przy włączaniu się do ruchu.',
      mapNote: 'Przystanek ZKM Elbląg w obszarze zabudowanym'
    },
    {
      id: 5,
      lookRequired: ["left","right"],
      lookHint: "Przed przejazdem kolejowym sprawdź tory po lewej i po prawej oraz sygnalizator.",
      shortRoute: false,
      district: 'Zatorze',
      street: 'Przejazd kolejowy (rejon torów)',
      shortTitle: 'Przejazd kolejowy',
      category: 'Przejazd',
      critical: true,
      speedLimit: 30,
      approachSpeed: 22,
      sign: 'A-9',
      secondarySign: 'G-3',
      mapPos: { x: 304, y: 300, lat: 54.15080, lng: 19.40273, routeIdx: 6 },
      sceneType: 'railCrossing',
      question: 'Rogatki na przejeździe kolejowym właśnie się podnoszą, ale czerwone światła nadal migają. Czy możesz już ruszyć?',
      context: 'Pociąg minął przejazd. Półrogatki idą w górę, jednak czerwona sygnalizacja pulsuje naprzemiennie.',
      options: [
        'Nie — czekam, aż rogatki całkowicie się podniosą i światła zgasną',
        'Tak, jeśli na torach nie widać kolejnego pociągu',
        'Ruszam bardzo powoli na pierwszym biegu'
      ],
      correctIndex: 0,
      explanation: 'Wjazd na przejazd przy migających czerwonych światłach albo w trakcie podnoszenia zapór jest surowo zabroniony. Czekasz przed linią aż do pełnego uniesienia rogatek i zgaśnięcia świateł.',
      lawRef: 'Art. 28 ust. 3 pkt 1–2 PRD · Najczęstszy błąd kończący egzamin w WORD natychmiastowo.',
      mapNote: 'Granica Osieka i Zatorza · tory PKP'
    },
    {
      id: 6,
      lookRequired: ["left","right"],
      lookHint: "Na znaku B-20 STOP zatrzymaj koła i dokładnie rozejrzyj się w lewo i w prawo.",
      shortRoute: false,
      district: 'Zatorze',
      street: 'ul. Malborska / Mielczarskiego',
      shortTitle: 'STOP · ul. Malborska',
      category: 'Znak drogowy',
      critical: true,
      speedLimit: 40,
      approachSpeed: 28,
      sign: 'B-20',
      secondarySign: null,
      mapPos: { x: 312, y: 374, lat: 54.14932, lng: 19.40332, routeIdx: 8 },
      sceneType: 'stopSign',
      question: 'Wyjeżdżasz z ul. Malborskiej w stronę ul. Mielczarskiego. Na drodze poprzecznej pusto. Jak przejeżdżasz przez znak STOP?',
      context: 'Przed Tobą stoi ośmiokątny znak B-20 oraz namalowana linia bezwzględnego zatrzymania P-12.',
      options: [
        'Zwalniam do 5 km/h („na toczących się kołach”) i jadę dalej',
        'Całkowicie zatrzymuję koła przed linią P-12, upewniam się i ruszam',
        'Zatrzymuję się dopiero po wjechaniu na środek skrzyżowania'
      ],
      correctIndex: 1,
      explanation: 'Znak B-20 STOP wymaga bezwzględnego zatrzymania pojazdu (0 km/h) przed linią P-12, nawet gdy nic nie jedzie. Jeśli widoczność jest ograniczona, podjeżdżasz i zatrzymujesz się drugi raz.',
      lawRef: '§ 21 ust. 1 rozp. o znakach i sygnałach · Niezatrzymanie się przed STOP = wynik negatywny.',
      mapNote: 'Narożnik obok osiedla Forma (INPRO)'
    },
    {
      id: 7,
      lookRequired: ["left"],
      lookHint: "Sprawdź w lewo (przeciwległy pas i linia P-4) zanim ocenisz możliwość wyprzedzenia.",
      shortRoute: true,
      district: 'Zatorze',
      street: 'ul. Mielczarskiego · Osiedle Forma',
      shortTitle: 'Rowerzysta i P-4 · Mielczarskiego',
      category: 'Pas ruchu',
      critical: false,
      speedLimit: 30,
      approachSpeed: 26,
      sign: 'B-33-30',
      secondarySign: null,
      mapPos: { x: 425, y: 366, lat: 54.14949, lng: 19.40819, routeIdx: 10 },
      sceneType: 'doubleLineCyclist',
      question: 'Jedziesz ul. Mielczarskiego przy SP nr 14 i osiedlu Forma. Przed Tobą jedzie rowerzysta, a obok biegnie linia podwójna ciągła (P-4). Wyprzedzasz?',
      context: 'Ograniczenie do 30 km/h. Odległość do krawędzi linii P-4 nie pozwala zachować 1 m odstępu bez najeżdżania na nią.',
      options: [
        'Tak, lekko najeżdżając na podwójną ciągłą — rowerzysta jedzie wolno',
        'Tak, omijam go z prawej strony przy krawężniku',
        'Nie — jadę spokojnie za rowerzystą aż linia ciągła się skończy'
      ],
      correctIndex: 2,
      explanation: 'Przez podwójną linię ciągłą P-4 nie wolno przejeżdżać ani na nią najeżdżać, również podczas wyprzedzania roweru. Bezpiecznie jedziesz za rowerzystą, a przy późniejszym wyprzedzaniu zachowujesz min. 1 m.',
      lawRef: '§ 86 ust. 5 rozp. o znakach + art. 24 ust. 2 PRD · Najechanie na P-4 to częsty błąd na Zatorzu.',
      mapNote: 'Przy SP nr 14 i INPRO Osiedle Forma'
    },
    {
      id: 8,
      lookRequired: ["right","left"],
      lookHint: "Szukając miejsca do zatrzymania sprawdź przejście z prawej i ruch z lewej.",
      shortRoute: true,
      district: 'Zatorze',
      street: 'ul. Fredry (boczna odnoga)',
      shortTitle: 'Zatrzymanie · ul. Fredry',
      category: 'Parkowanie',
      critical: false,
      speedLimit: 30,
      approachSpeed: 20,
      sign: 'D-6',
      secondarySign: null,
      mapPos: { x: 512, y: 332, lat: 54.15046, lng: 19.41123, routeIdx: 14 },
      sceneType: 'parkingCrossing',
      question: 'Egzaminator prosi o zatrzymanie przy prawej krawędzi ul. Fredry (droga dwukierunkowa). W jakiej odległości od przejścia i skrzyżowania możesz stanąć?',
      context: 'Typowe polecenie egzaminacyjne na wąskiej uliczce przy torach w okolicy Lotniczej 35.',
      options: [
        'Min. 10 m od przejścia (przed i za) oraz 10 m od skrzyżowania',
        'Min. 5 m przed przejściem dla pieszych i 5 m od skrzyżowania',
        'Tuż za przejściem, bo nie zasłaniam pieszych nadchodzących od przodu'
      ],
      correctIndex: 0,
      explanation: 'Na drodze dwukierunkowej zabrania się zatrzymywania w odległości mniejszej niż 10 m przed i za przejściem dla pieszych oraz mniej niż 10 m od skrzyżowania.',
      lawRef: 'Art. 49 ust. 1 pkt 1–2 PRD · Zasada „10 m” dotyczy drogi dwukierunkowej (na jednokierunkowej tylko przed pasami).',
      mapNote: 'Odnoga trasy przy ul. Fredry obok torów'
    },
    {
      id: 9,
      lookRequired: ["left","right"],
      lookHint: "Na zielonej strzałce S-2 obowiązkowo sprawdź ruch z lewej i pieszych z prawej!",
      shortRoute: true,
      district: 'Zatorze',
      street: 'ul. Lotnicza 35 (przyst. Fredry)',
      shortTitle: 'Zielona strzałka · Lotnicza 35',
      category: 'Sygnalizacja',
      critical: true,
      speedLimit: 40,
      approachSpeed: 28,
      sign: 'S-2',
      secondarySign: null,
      mapPos: { x: 536, y: 360, lat: 54.14975, lng: 19.41237, routeIdx: 16 },
      sceneType: 'greenArrow',
      question: 'Przy ul. Lotniczej 35 masz czerwone światło i świecącą zieloną strzałkę warunkową w prawo w stronę Skrzydlatej. Co robisz?',
      context: 'Kluczowy węzeł trasy z mapy Google. Obok przejścia przy przystanku Lotnicza – Fredry może zbliżać się pieszy.',
      options: [
        'Płynnie skręcam w prawo — strzałka daje pierwszeństwo',
        'Zatrzymuję się przed sygnalizatorem, ustępuję pieszym i pojazdom, potem skręcam',
        'Zatrzymuję się dopiero wtedy, gdy ktoś faktycznie jest na pasach'
      ],
      correctIndex: 1,
      explanation: 'Zielona strzałka S-2 to warunkowy skręt. Zawsze musisz najpierw całkowicie zatrzymać pojazd przed sygnalizatorem/linią P-14, ustąpić wszystkim pieszym i pojazdom na kierunku kolizyjnym i dopiero wtedy ruszyć.',
      lawRef: '§ 96 ust. 1 i 3 rozp. o znakach · Przejazd na S-2 bez zatrzymania kończy egzamin w WORD.',
      mapNote: 'Punkt startowy z Twojej mapy Google'
    },
    {
      id: 10,
      lookRequired: ["left","right"],
      lookHint: "Wyjeżdżając spod WORD Elbląg sprawdź pieszych i wyjazd z posesji po obu stronach.",
      fromWordQuestion: "Startujesz egzamin spod WORD Elbląg (ul. Skrzydlata 1). Z posesji po lewej wyjeżdża auto, a przed przejściem czeka pieszy. Kto ma pierwszeństwo?",
      fromWordContext: "Znak D-52 „Strefa ruchu” przy wyjeździe z ośrodka WORD Elbląg. Spójrz w lewo i w prawo!",
      shortRoute: true,
      district: 'WORD',
      street: 'ul. Skrzydlata 1 · Wjazd WORD Elbląg',
      shortTitle: 'Finał · WORD Elbląg',
      category: 'Strefa ruchu',
      critical: true,
      speedLimit: 30,
      approachSpeed: 22,
      sign: 'D-52',
      secondarySign: 'D-6',
      mapPos: { x: 505, y: 456, lat: 54.14716, lng: 19.41097, routeIdx: 19 },
      sceneType: 'wordEntrance',
      question: 'Ostatnie metry do WORD Elbląg (ul. Skrzydlata 1). Z bramy posesji po lewej wyjeżdża auto, a przed przejściem czeka pieszy. Kto ma pierwszeństwo?',
      context: 'Znak D-52 „Strefa ruchu” oznacza, że na terenie obowiązują standardowe przepisy PRD.',
      options: [
        'Ustępuję pieszemu oraz autu wyjeżdżającemu z posesji po lewej',
        'Jadę pierwszy przed pieszym i przed autem z posesji',
        'Ustępuję pieszemu na przejściu, a auto wyjeżdżające z posesji ustępuje mnie'
      ],
      correctIndex: 2,
      explanation: 'Pieszy na przejściu przed bramą ma pierwszeństwo. Samochód wyjeżdżający z posesji/parkingu włącza się do ruchu, więc musi ustąpić pierwszeństwa pojazdom już poruszającym się po drodze.',
      lawRef: 'Art. 17 ust. 1–2 oraz art. 26 ust. 1 PRD · Dojeżdżasz szczęśliwie do WORD Elbląg!',
      mapNote: 'Cel trasy: WORD Elbląg, ul. Skrzydlata 1'
    }
  ];

  // Hero card quick preview uses 3 crisp iconic moments from the real route
  const HERO_SCENARIO_IDS = [2, 6, 9];

  /**
   * Authentic Polish road sign mini SVG renderer
   */
  function renderRoadSignSVG(code, size) {
    const s = size || 50;
    switch (code) {
      case 'D-1': // Droga z pierwszeństwem
        return `<svg viewBox="0 0 60 60" width="${s}" height="${s}" aria-label="Znak D-1 Droga z pierwszeństwem">
          <rect x="11" y="11" width="38" height="38" rx="4" transform="rotate(45 30 30)" fill="#fff" stroke="#222" stroke-width="2.5"/>
          <rect x="17" y="17" width="26" height="26" rx="2" transform="rotate(45 30 30)" fill="#f4c41c" stroke="#222" stroke-width="1.5"/>
        </svg>`;
      case 'A-7': // Ustąp pierwszeństwa
        return `<svg viewBox="0 0 60 56" width="${s}" height="${s * 0.93}" aria-label="Znak A-7 Ustąp pierwszeństwa">
          <path d="M7 8H53L30 50Z" fill="#f7e247" stroke="#d02b24" stroke-width="6" stroke-linejoin="round"/>
        </svg>`;
      case 'B-20': // STOP
        return `<svg viewBox="0 0 60 60" width="${s}" height="${s}" aria-label="Znak B-20 STOP">
          <polygon points="19,4 41,4 56,19 56,41 41,56 19,56 4,41 4,19" fill="#d02b24" stroke="#fff" stroke-width="3"/>
          <text x="30" y="36" text-anchor="middle" fill="#fff" font-size="14" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">STOP</text>
        </svg>`;
      case 'D-6': // Przejście dla pieszych
        return `<svg viewBox="0 0 60 60" width="${s}" height="${s}" aria-label="Znak D-6 Przejście dla pieszych">
          <rect x="4" y="4" width="52" height="52" rx="5" fill="#175fa8" stroke="#fff" stroke-width="2.5"/>
          <path d="M30 12L49 46H11Z" fill="#fff"/>
          <circle cx="30" cy="24" r="3" fill="#1e1c1a"/>
          <path d="M30 27L26 36M30 27L34 36M26 31L34 30" stroke="#1e1c1a" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M18 42H23M26 42H30M33 42H37M40 42H43" stroke="#1e1c1a" stroke-width="2.4"/>
        </svg>`;
      case 'A-17': // Dzieci
        return `<svg viewBox="0 0 60 56" width="${s}" height="${s * 0.93}" aria-label="Znak A-17 Dzieci">
          <path d="M30 6L54 48H6Z" fill="#f7d61d" stroke="#d02b24" stroke-width="5.5" stroke-linejoin="round"/>
          <circle cx="25" cy="25" r="2.6" fill="#1e1c1a"/>
          <path d="M25 28L22 39M25 28L29 38M22 32L31 32" stroke="#1e1c1a" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="34" cy="30" r="2.2" fill="#1e1c1a"/>
          <path d="M34 32L32 41M34 32L37 40" stroke="#1e1c1a" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
      case 'A-5': // Skrzyżowanie dróg (równorzędne)
        return `<svg viewBox="0 0 60 56" width="${s}" height="${s * 0.93}" aria-label="Znak A-5 Skrzyżowanie dróg">
          <path d="M30 6L54 48H6Z" fill="#f7d61d" stroke="#d02b24" stroke-width="5.5" stroke-linejoin="round"/>
          <path d="M21 26L39 42M39 26L21 42" stroke="#1e1c1a" stroke-width="4" stroke-linecap="round"/>
        </svg>`;
      case 'A-9': // Przejazd kolejowy z zaporami
        return `<svg viewBox="0 0 60 56" width="${s}" height="${s * 0.93}" aria-label="Znak A-9 Przejazd kolejowy z zaporami">
          <path d="M30 6L54 48H6Z" fill="#f7d61d" stroke="#d02b24" stroke-width="5.5" stroke-linejoin="round"/>
          <path d="M18 33H42M22 27V39M27 27V39M33 27V39M38 27V39" stroke="#1e1c1a" stroke-width="2.4"/>
        </svg>`;
      case 'G-3': // Krzyż św. Andrzeja
        return `<svg viewBox="0 0 60 44" width="${s}" height="${s * 0.74}" aria-label="Krzyż św. Andrzeja">
          <path d="M8 8L52 36M52 8L8 36" stroke="#fff" stroke-width="11" stroke-linecap="square"/>
          <path d="M8 8L52 36M52 8L8 36" stroke="#d02b24" stroke-width="5" stroke-linecap="square"/>
        </svg>`;
      case 'B-33-30': // Ograniczenie prędkości 30
        return `<svg viewBox="0 0 60 60" width="${s}" height="${s}" aria-label="Znak B-33 Ograniczenie prędkości 30">
          <circle cx="30" cy="30" r="24" fill="#fff" stroke="#d02b24" stroke-width="7"/>
          <text x="30" y="37" text-anchor="middle" fill="#1e1c1a" font-size="22" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">30</text>
        </svg>`;
      case 'D-15': // Przystanek autobusowy
        return `<svg viewBox="0 0 54 60" width="${s * 0.9}" height="${s}" aria-label="Znak D-15 Przystanek autobusowy">
          <rect x="4" y="4" width="46" height="52" rx="4" fill="#175fa8" stroke="#fff" stroke-width="2.5"/>
          <rect x="11" y="13" width="32" height="34" rx="2" fill="#fff"/>
          <rect x="15" y="19" width="24" height="17" rx="3" fill="#1e1c1a"/>
          <rect x="18" y="22" width="18" height="7" rx="1" fill="#fff"/>
          <circle cx="19" cy="33" r="1.8" fill="#fff"/>
          <circle cx="35" cy="33" r="1.8" fill="#fff"/>
          <rect x="17" y="36" width="3" height="3" fill="#1e1c1a"/>
          <rect x="34" y="36" width="3" height="3" fill="#1e1c1a"/>
        </svg>`;
      case 'S-2': // Sygnalizator z zieloną strzałką
        return `<svg viewBox="0 0 60 60" width="${s}" height="${s}" aria-label="Sygnał S-2 Zielona strzałka warunkowa">
          <rect x="10" y="4" width="24" height="52" rx="6" fill="#232220" stroke="#fff" stroke-width="2"/>
          <circle cx="22" cy="14" r="6" fill="#eb3b2e"/>
          <circle cx="22" cy="30" r="6" fill="#4f482b"/>
          <circle cx="22" cy="46" r="6" fill="#25422c"/>
          <rect x="34" y="37" width="18" height="18" rx="4" fill="#232220" stroke="#fff" stroke-width="2"/>
          <path d="M38 46H47M44 42L48 46L44 50" stroke="#2ad65b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        </svg>`;
      case 'D-52': // Strefa ruchu
        return `<svg viewBox="0 0 74 52" width="${s * 1.24}" height="${s * 0.87}" aria-label="Znak D-52 Strefa ruchu">
          <rect x="3" y="3" width="68" height="46" rx="4" fill="#fff" stroke="#1e1c1a" stroke-width="2.5"/>
          <text x="37" y="19" text-anchor="middle" fill="#1e1c1a" font-size="9.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">STREFA</text>
          <text x="37" y="30" text-anchor="middle" fill="#1e1c1a" font-size="9.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">RUCHU</text>
          <path d="M23 41H51M28 36H46L49 41H25Z" fill="#1e1c1a"/>
        </svg>`;
      default:
        return '';
    }
  }

  window.ElblagData = {
    ROUTE_POLYLINE,
    ROUTE_WHITE_NODES,
    SCENARIOS,
    HERO_SCENARIO_IDS,
    renderRoadSignSVG
  };
})(window);
