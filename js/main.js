/* ============================================================
   ZdamTo Elbląg — Kontroler Etapu 1 (strona startowa i okno gry)
   ============================================================ */

import { WORDS, ROUTES } from '../data/routes.js';
import { renderRouteSVG, formatLength } from './minimap.js';
import { CockpitScene3D } from './cockpit-3d.js';

const state = {
  selectedWordId: WORDS[0].id,
  selectedRouteId: ROUTES[0].id,
  inGame: false,
  paused: false,
  scene3D: null
};

const $ = (id) => document.getElementById(id);

function getSelectedWord() {
  return WORDS.find((w) => w.id === state.selectedWordId) || WORDS[0];
}

function getSelectedRoute() {
  return ROUTES.find((r) => r.id === state.selectedRouteId) || ROUTES[0];
}

/* ---------- Render strony startowej ---------- */
function renderWords() {
  const wrap = $('word-list');
  wrap.innerHTML = '';
  for (const w of WORDS) {
    const selected = w.id === state.selectedWordId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `word-card${selected ? ' is-selected' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(selected));
    btn.innerHTML = `
      <div>
        <span class="word-card-title">${w.name}</span>
        <span class="word-card-meta">${w.address} · ${w.vehicle}</span>
      </div>
      <span class="word-check" aria-hidden="true">✓</span>
    `;
    btn.addEventListener('click', () => {
      state.selectedWordId = w.id;
      renderStartScreen();
    });
    wrap.appendChild(btn);
  }
}

function renderRoutes() {
  const wrap = $('routes-grid');
  wrap.innerHTML = '';
  const available = ROUTES.filter((r) => r.wordId === state.selectedWordId);
  for (const r of available) {
    const selected = r.id === state.selectedRouteId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `route-card${selected ? ' is-selected' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(selected));

    const mapWrap = document.createElement('div');
    mapWrap.className = 'route-card-map';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    mapWrap.appendChild(svg);
    const badge = document.createElement('span');
    badge.className = 'route-card-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = '✓';
    mapWrap.appendChild(badge);
    renderRouteSVG(svg, r, { width: 280, height: 170, padRatio: 0.28 });

    const cnt = r.features.length;
    const featWord = cnt === 1 ? 'obiekt OSM' : (cnt % 10 >= 2 && cnt % 10 <= 4 && (cnt % 100 < 12 || cnt % 100 > 14)) ? 'obiekty OSM' : 'obiektów OSM';
    const body = document.createElement('div');
    body.className = 'route-card-body';
    body.innerHTML = `
      <h2 class="route-card-title">${r.name}</h2>
      <p class="route-card-sub">${r.subtitle}</p>
      <div class="route-card-foot">
        <span class="route-len">${formatLength(r.lengthM)}</span>
        <span class="route-feats">${cnt} ${featWord}</span>
      </div>
    `;

    btn.appendChild(mapWrap);
    btn.appendChild(body);
    btn.addEventListener('click', () => {
      state.selectedRouteId = r.id;
      renderStartScreen();
    });
    wrap.appendChild(btn);
  }
}

function renderVerifyList() {
  const route = getSelectedRoute();
  const list = $('osm-verify-list');
  list.innerHTML = '';
  for (const item of route.toVerifyStreetView || []) {
    const li = document.createElement('li');
    li.textContent = item;
    list.appendChild(li);
  }
}

function renderStartScreen() {
  renderWords();
  renderRoutes();
  renderVerifyList();
  const word = getSelectedWord();
  const route = getSelectedRoute();
  $('selection-summary').innerHTML = `Wybrano: <strong>${word.name}</strong> · <strong>${route.name}</strong> (${formatLength(route.lengthM)})`;
}

/* ---------- Okno gry 3D (pełny ekran) ---------- */
function openGame() {
  const word = getSelectedWord();
  const route = getSelectedRoute();
  state.inGame = true;
  state.paused = false;

  $('start-screen').hidden = true;
  $('game-screen').hidden = false;
  $('pause-overlay').hidden = true;

  $('hud-route-title').textContent = route.name;
  $('hud-route-meta').textContent = `${word.name} · ${word.address}`;
  $('hud-minimap-dist').textContent = formatLength(route.lengthM);
  $('hud-speed').textContent = '0';
  $('pause-route-name').textContent = route.name;

  // Mini-mapa w rogu z rzeczywistą pozycją i kierunkiem startu z OSM
  const startPt = route.points[0];
  const nextPt = route.points[1] || startPt;
  const headingRad = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);

  renderRouteSVG($('hud-minimap-svg'), route, {
    width: 280,
    height: 170,
    dark: true,
    padRatio: 0.28,
    showCar: true,
    carPos: { x: startPt.x, z: startPt.z, headingRad }
  });

  // Inicjalizacja silnika Three.js dopiero po kliknięciu "Start"
  if (!state.scene3D) {
    state.scene3D = new CockpitScene3D($('three-viewport'));
  }
  state.scene3D.setCarPose(startPt.x, startPt.z, headingRad);
  state.scene3D.look('center');
  state.scene3D.start();
}

function exitToMenu() {
  state.inGame = false;
  state.paused = false;
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  }
  if (state.scene3D) {
    state.scene3D.stop();
  }
  $('pause-overlay').hidden = true;
  $('game-screen').hidden = true;
  $('start-screen').hidden = false;
}

function setPaused(paused) {
  if (!state.inGame) return;
  state.paused = paused;
  $('pause-overlay').hidden = !paused;
  $('btn-pause').setAttribute('aria-pressed', String(paused));
  if (state.scene3D) state.scene3D.setPaused(paused);
}

function toggleFullscreen() {
  const el = $('game-screen');
  if (!document.fullscreenElement) {
    el.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

/* ---------- Zdarzenia UI ---------- */
$('btn-start').addEventListener('click', openGame);
$('btn-exit').addEventListener('click', exitToMenu);
$('btn-pause-exit').addEventListener('click', exitToMenu);
$('btn-pause').addEventListener('click', () => setPaused(!state.paused));
$('btn-resume').addEventListener('click', () => setPaused(false));
$('btn-fullscreen').addEventListener('click', toggleFullscreen);

$('btn-look-left').addEventListener('click', () => {
  if (state.inGame && !state.paused) state.scene3D?.look('left');
});
$('btn-look-center').addEventListener('click', () => {
  if (state.inGame && !state.paused) state.scene3D?.look('center');
});
$('btn-look-right').addEventListener('click', () => {
  if (state.inGame && !state.paused) state.scene3D?.look('right');
});

// Klawiatura: wyłącznie Q / E (rozglądanie się), P / Escape (pauza) — zero WSAD i strzałek!
document.addEventListener('keydown', (e) => {
  if (!state.inGame) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') {
    setPaused(!state.paused);
    return;
  }
  if (state.paused) return;
  if (k === 'q') {
    state.scene3D?.look('left');
  } else if (k === 'e') {
    state.scene3D?.look('right');
  } else if (k === 'c') {
    state.scene3D?.look('center');
  }
});

// Start
renderStartScreen();
