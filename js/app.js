/* ============================================================
   ZdamTo Elbląg — Main Game Controller
   Supports:
   - First-person 3D cockpit view with Polish standing signs
   - Mandatory Look-Around (rozglądanie się) checks & scoring
   - Default route starting FROM WORD Elbląg (ul. Skrzydlata 1)
   - Dedicated full-screen 3D Exam Window modal with mini-map
   - Real Esri satellite imagery stage, 2.5D top-down & vector map
   - Continuous full-route blind drive + deferred WORD debrief
   ============================================================ */

(function () {
  'use strict';

  const DATA = window.ElblagData;
  const BEST_KEY = 'zdamto_elblag_best_v1';
  const LETTERS = ['A', 'B', 'C'];
  const ROUTE_TOTAL_KM = 3.3;

  // Precompute cumulative polyline fractions so distance tracks real road geometry
  const POLY_CUM = (() => {
    const pts = DATA.ROUTE_POLYLINE;
    const cum = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cum.push(total);
    }
    return cum.map((v) => (total > 0 ? v / total : 0));
  })();

  function routeIdxToKm(routeIdx) {
    const clamped = Math.max(0, Math.min(POLY_CUM.length - 1, routeIdx || 0));
    return POLY_CUM[clamped] * ROUTE_TOTAL_KM;
  }

  function formatKm(val) {
    return val.toFixed(1).replace('.', ',');
  }

  function buildQueue(variant, direction) {
    const base = variant === 'short'
      ? DATA.SCENARIOS.filter((s) => s.shortRoute)
      : [...DATA.SCENARIOS];
    return direction === 'fromWord' ? base.reverse() : base;
  }

  const state = {
    mode: 'fullRoute',          // 'fullRoute' | 'learn' | 'exam'
    routeDirection: 'fromWord', // 'fromWord' | 'toWord'
    routeVariant: 'full',       // 'full' | 'short'
    stageView: '3d',            // '3d' | 'satellite' | '2d'
    queue: buildQueue('full', 'fromWord'),
    currentIdx: 0,
    answers: {},                // scenarioId -> { chosen, correct, timedOut }
    looks: {},                  // scenarioId -> { left: bool, right: bool }
    routeReviewUnlocked: false,
    examWindowOpen: false,
    inTransit: false,
    autoAdvanceTimer: null,
    examTimer: null,
    timeLeft: 15,
    heroIdx: 0,
    heroAnswered: {}
  };

  const $ = (id) => document.getElementById(id);

  function getOriginRouteIdx() {
    return state.queue[0]?.mapPos?.routeIdx ?? 0;
  }

  function getSpanKm() {
    if (state.queue.length < 2) return ROUTE_TOTAL_KM;
    const startKm = routeIdxToKm(state.queue[0].mapPos.routeIdx);
    const endKm = routeIdxToKm(state.queue[state.queue.length - 1].mapPos.routeIdx);
    return Math.max(0.1, Math.abs(endKm - startKm));
  }

  function getRelKm(sc) {
    if (!sc) return 0;
    const startKm = routeIdxToKm(getOriginRouteIdx());
    const curKm = routeIdxToKm(sc.mapPos.routeIdx);
    return Math.max(0, Math.abs(curKm - startKm));
  }

  function getQText(sc) {
    if (state.routeDirection === 'fromWord' && sc.fromWordQuestion) return sc.fromWordQuestion;
    return sc.question;
  }

  function getQContext(sc) {
    if (state.routeDirection === 'fromWord' && sc.fromWordContext) return sc.fromWordContext;
    return sc.context;
  }

  function getStopTitle(sc) {
    if (state.routeDirection === 'fromWord') {
      if (sc.id === 10) return 'Start · WORD Elbląg';
      if (sc.id === 1) return 'Finał · DW 500';
    }
    return sc.shortTitle;
  }

  function isBlindDrive() {
    return state.mode === 'fullRoute' && !state.routeReviewUnlocked;
  }

  function getLookState(scId) {
    if (!state.looks[scId]) state.looks[scId] = { left: false, right: false };
    return state.looks[scId];
  }

  function didLookProperly(sc) {
    const req = sc.lookRequired || [];
    if (req.length === 0) return true;
    const ls = state.looks[sc.id] || {};
    return req.every((dir) => Boolean(ls[dir]));
  }

  function cancelTransitions() {
    if (state.autoAdvanceTimer) {
      clearTimeout(state.autoAdvanceTimer);
      state.autoAdvanceTimer = null;
    }
    state.inTransit = false;
  }

  // Throttle live speedometer DOM writes
  let lastInlineSpeed = -1;
  function setInlineSpeed(kmh) {
    const v = Math.max(0, Math.round(kmh));
    if (v === lastInlineSpeed) return;
    lastInlineSpeed = v;
    const el = $('game-speed-val');
    if (el) el.textContent = String(v);
  }

  let lastExamSpeed = -1;
  function setExamSpeed(kmh) {
    const v = Math.max(0, Math.round(kmh));
    if (v === lastExamSpeed) return;
    lastExamSpeed = v;
    const el = $('exam-win-speed-val');
    if (el) el.textContent = String(v);
  }

  // Initialize Sound Toggle
  const soundToggle = $('sound-toggle');
  soundToggle.addEventListener('click', () => {
    const next = !window.soundFX.enabled;
    window.soundFX.setEnabled(next);
    soundToggle.setAttribute('aria-pressed', String(next));
    soundToggle.querySelector('.icon-sound-off').hidden = next;
    soundToggle.querySelector('.icon-sound-on').hidden = !next;
    heroEngine.soundEnabled = next;
    gameEngine.soundEnabled = next;
  });

  // Initialize 2.5D Top-Down Engines (Hero + optional inline 2.5D tab)
  const heroEngine = new window.RoadSceneEngine($('hero-canvas'));
  const gameEngine = new window.RoadSceneEngine($('game-canvas'), {
    onSpeedChange: (kmh) => {
      if (state.stageView === '2d' && !state.examWindowOpen) setInlineSpeed(kmh);
    }
  });

  // Initialize 3D First-Person Cockpit Engines
  function handleLookCheckFromEngine(dir) {
    const sc = state.queue[state.currentIdx];
    if (!sc || state.inTransit) return;
    recordLook(sc, dir, false);
  }

  const inline3D = new window.RoadView3D($('game-3d-canvas'), {
    showCanvasLookPrompts: true,
    onSpeedChange: (kmh) => {
      if (state.stageView === '3d' && !state.examWindowOpen) setInlineSpeed(kmh);
    },
    onLookCheck: handleLookCheckFromEngine
  });

  const exam3D = new window.RoadView3D($('exam-3d-canvas'), {
    showCanvasLookPrompts: false,
    onSpeedChange: (kmh) => {
      if (state.examWindowOpen) setExamSpeed(kmh);
    },
    onLookCheck: handleLookCheckFromEngine
  });
  exam3D.setActive(false);

  // Initialize Real Satellite Aerial Stage
  const satStage = new window.SatelliteDriveStage({
    container: $('sat-stage-layer'),
    mapEl: $('sat-stage-map'),
    fallbackEl: $('sat-stage-fallback'),
    onSpeedChange: (kmh) => {
      if (state.stageView === 'satellite' && !state.examWindowOpen) setInlineSpeed(kmh);
    }
  });

  // Initialize Interactive Elbląg Map (right sidebar, default: real Satellite imagery!)
  const mapRenderer = new window.ElblagMapRenderer({
    svg: $('elblag-map-svg'),
    viewport: $('map-viewport'),
    vectorLayer: $('map-vector-layer'),
    osmLayer: $('map-osm-layer'),
    osmContainer: $('osm-map-container'),
    osmFallback: $('map-osm-fallback'),
    onSelectScenario: (id) => {
      cancelTransitions();
      if (isBlindDrive()) {
        const targetIdx = state.queue.findIndex((s) => s.id === id);
        if (targetIdx < 0) return;
        const sc = state.queue[targetIdx];
        if (!state.answers[sc.id] && targetIdx > state.currentIdx) return;
        state.currentIdx = targetIdx;
      } else {
        let idx = state.queue.findIndex((s) => s.id === id);
        if (idx < 0) {
          state.routeVariant = 'full';
          state.queue = buildQueue('full', state.routeDirection);
          syncRouteButtons();
          idx = state.queue.findIndex((s) => s.id === id);
        }
        state.currentIdx = idx;
      }
      renderGameScenario();
      $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  /* ---------- Look-Around (Obserwacja) ---------- */
  function recordLook(sc, dir, triggerCamera) {
    if (!sc) return;
    if (dir === 'left' || dir === 'right') {
      const ls = getLookState(sc.id);
      if (!ls[dir]) {
        ls[dir] = true;
        window.soundFX.playTone(680, 0.045, 'sine', 0.03);
      }
      inline3D.checkedLeft = ls.left;
      inline3D.checkedRight = ls.right;
      exam3D.checkedLeft = ls.left;
      exam3D.checkedRight = ls.right;
    }
    if (triggerCamera) {
      if (state.examWindowOpen) {
        exam3D.glance(dir);
      } else {
        if (state.stageView !== '3d') setStageView('3d');
        inline3D.glance(dir);
      }
    }
    syncLookUI(sc);
  }

  function syncLookUI(sc) {
    if (!sc) return;
    const req = sc.lookRequired || [];
    const ls = state.looks[sc.id] || { left: false, right: false };
    const needLeft = req.includes('left');
    const needRight = req.includes('right');
    const allDone = didLookProperly(sc);

    // Inline look bar
    const barText = $('game-look-text');
    if (barText) {
      if (allDone) {
        barText.textContent = '✓ Rozejrzałeś się prawidłowo! Możesz podjąć decyzję.';
      } else {
        const missing = [];
        if (needLeft && !ls.left) missing.push('w lewo');
        if (needRight && !ls.right) missing.push('w prawo');
        barText.textContent = sc.lookHint || `Spójrz ${missing.join(' i ')} przed decyzją.`;
      }
    }

    const leftBtn = $('game-look-left-btn');
    const rightBtn = $('game-look-right-btn');
    if (leftBtn) {
      leftBtn.classList.toggle('is-checked', ls.left);
      leftBtn.classList.toggle('is-needed', needLeft && !ls.left);
      leftBtn.innerHTML = `${ls.left ? '✓ Lewo' : '◀ Lewo'} <kbd>Q</kbd>`;
    }
    if (rightBtn) {
      rightBtn.classList.toggle('is-checked', ls.right);
      rightBtn.classList.toggle('is-needed', needRight && !ls.right);
      rightBtn.innerHTML = `${ls.right ? '✓ Prawo' : 'Prawo'} <kbd>E</kbd> ▶`;
    }

    // Exam Window overlays + chips
    const eLeft = $('exam-look-left-btn');
    const eRight = $('exam-look-right-btn');
    if (eLeft) {
      eLeft.classList.toggle('is-checked', ls.left);
      eLeft.classList.toggle('is-needed', needLeft && !ls.left);
      eLeft.innerHTML = `${ls.left ? '✓ Lewo' : '◀ Lewo'} <kbd>Q</kbd>`;
    }
    if (eRight) {
      eRight.classList.toggle('is-checked', ls.right);
      eRight.classList.toggle('is-needed', needRight && !ls.right);
      eRight.innerHTML = `${ls.right ? '✓ Prawo' : 'Prawo'} <kbd>E</kbd> ▶`;
    }

    const chips = $('exam-win-look-chips');
    if (chips) {
      const parts = [];
      if (needLeft) {
        parts.push(`<span class="look-chip ${ls.left ? 'is-checked' : 'is-needed'}">${ls.left ? '✓' : '👀'} Lewo</span>`);
      }
      if (needRight) {
        parts.push(`<span class="look-chip ${ls.right ? 'is-checked' : 'is-needed'}">${ls.right ? '✓' : '👀'} Prawo</span>`);
      }
      chips.innerHTML = parts.join('');
    }
  }

  /* ---------- Stage View Switcher (3D | Satelita | 2.5D) ---------- */
  function setStageView(view) {
    state.stageView = view;
    const is3D = view === '3d';
    const isSat = view === 'satellite';
    const is2D = view === '2d';

    $('stage-3d-btn').classList.toggle('is-active', is3D);
    $('stage-3d-btn').setAttribute('aria-selected', String(is3D));
    $('stage-sat-btn').classList.toggle('is-active', isSat);
    $('stage-sat-btn').setAttribute('aria-selected', String(isSat));
    $('stage-2d-btn').classList.toggle('is-active', is2D);
    $('stage-2d-btn').setAttribute('aria-selected', String(is2D));

    $('game-3d-canvas').hidden = !is3D;
    $('sat-stage-layer').hidden = !isSat;
    $('game-canvas').hidden = !is2D;

    inline3D.setActive(is3D && !state.examWindowOpen);

    const sc = state.queue[state.currentIdx];
    if (is3D) {
      inline3D.resize();
      if (sc) {
        inline3D.loadScenario(sc, getLookState(sc.id));
        const ans = state.answers[sc.id];
        if (ans && !isBlindDrive()) inline3D.triggerOutcome(ans.correct);
      }
    } else if (isSat) {
      satStage.ensureReady().then(() => {
        if (sc) {
          satStage.focusScenario(sc, { originRouteIdx: getOriginRouteIdx() });
          satStage.updateStopColors(sc.id, state.answers, isBlindDrive());
          const ans = state.answers[sc.id];
          if (ans && !isBlindDrive()) satStage.triggerOutcome(sc, ans.correct);
        }
      });
    } else {
      gameEngine.resize();
      if (sc) {
        gameEngine.loadScenario(sc);
        const ans = state.answers[sc.id];
        if (ans && !isBlindDrive()) gameEngine.triggerOutcome(ans.correct);
      }
    }
  }

  /* ---------- Mini-Map SVG inside Exam Window ---------- */
  function renderExamMiniMap(activeSc) {
    const svg = $('exam-win-minimap');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k]));
      if (text !== undefined) n.textContent = text;
      return n;
    };

    svg.innerHTML = '';
    svg.appendChild(mk('rect', { x: 0, y: 0, width: 760, height: 540, fill: '#f0f3ee' }));
    // Subtle river & rail hints
    svg.appendChild(mk('path', { d: 'M72,0 L36,540 L60,540 L95,0 Z', fill: '#a9d3f4' }));
    svg.appendChild(mk('path', { d: 'M0,510 Q140,468 232,372 Q305,310 420,308 Q545,305 642,322 L760,358', fill: 'none', stroke: '#9aa2a7', 'stroke-width': 5, 'stroke-dasharray': '4 10' }));

    const pts = DATA.ROUTE_POLYLINE;
    const dAll = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
    svg.appendChild(mk('path', { d: dAll, fill: 'none', stroke: '#2b3ec9', 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.28' }));
    svg.appendChild(mk('path', { d: dAll, fill: 'none', stroke: '#2b3ec9', 'stroke-width': 7, 'stroke-dasharray': '2 16', 'stroke-linecap': 'round' }));

    if (activeSc) {
      const slice = mapRenderer.getTrailSlice(activeSc.mapPos.routeIdx || 0, getOriginRouteIdx());
      if (slice.length > 1) {
        const dTrail = slice.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
        svg.appendChild(mk('path', { d: dTrail, fill: 'none', stroke: '#c8561d', 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.9' }));
      }
    }

    // WORD Elbląg red badge
    svg.appendChild(mk('circle', { cx: 505, cy: 456, r: 22, fill: 'rgba(217,48,37,0.2)' }));
    svg.appendChild(mk('text', { x: 486, y: 502, 'text-anchor': 'middle', fill: '#b83227', 'font-size': 28, 'font-weight': 800, 'font-family': 'Plus Jakarta Sans, sans-serif' }, 'WORD'));

    const blind = isBlindDrive();
    state.queue.forEach((sc) => {
      const ans = state.answers[sc.id];
      const isAct = activeSc && sc.id === activeSc.id;
      let fill = '#fff';
      let stroke = '#2336c7';
      if (isAct) { fill = '#c8561d'; stroke = '#fff'; }
      else if (ans && blind) { fill = '#4f5b9e'; stroke = '#fff'; }
      else if (ans && ans.correct) { fill = '#2d6a3e'; stroke = '#fff'; }
      else if (ans && !ans.correct) { fill = '#b83227'; stroke = '#fff'; }

      svg.appendChild(mk('circle', { cx: sc.mapPos.x, cy: sc.mapPos.y, r: isAct ? 17 : 11, fill, stroke, 'stroke-width': 3.5 }));
    });

    if (activeSc) {
      svg.appendChild(mk('circle', { cx: activeSc.mapPos.x, cy: activeSc.mapPos.y, r: 23, fill: '#1d6ec9', stroke: '#fff', 'stroke-width': 5 }));
      svg.appendChild(mk('text', { x: activeSc.mapPos.x, y: activeSc.mapPos.y + 8, 'text-anchor': 'middle', fill: '#fff', 'font-size': 24, 'font-weight': 900, 'font-family': 'Plus Jakarta Sans, sans-serif' }, 'L'));
    }
  }

  /* ---------- Exam Window Modal Control ---------- */
  function openExamWindow(freshFromWord) {
    if (freshFromWord) {
      state.mode = 'fullRoute';
      state.routeDirection = 'fromWord';
      state.routeVariant = 'full';
      resetGame(true, true);
    }
    state.examWindowOpen = true;
    inline3D.setActive(false);
    $('exam-window-modal').hidden = false;
    document.body.style.overflow = 'hidden';
    exam3D.setActive(true);

    const sc = state.queue[state.currentIdx];
    if (sc) {
      exam3D.resize();
      exam3D.loadScenario(sc, getLookState(sc.id));
      const ans = state.answers[sc.id];
      if (ans && !isBlindDrive()) exam3D.triggerOutcome(ans.correct);
      renderExamWindowContent();
    }
  }

  function closeExamWindow() {
    if (!state.examWindowOpen) return;
    state.examWindowOpen = false;
    $('exam-window-modal').hidden = true;
    document.body.style.overflow = '';
    exam3D.setActive(false);
    inline3D.setActive(state.stageView === '3d');
    if (state.stageView === '3d') {
      const sc = state.queue[state.currentIdx];
      if (sc) {
        inline3D.resize();
        inline3D.loadScenario(sc, getLookState(sc.id));
        const ans = state.answers[sc.id];
        if (ans && !isBlindDrive()) inline3D.triggerOutcome(ans.correct);
      }
    }
  }

  function renderExamWindowContent() {
    const sc = state.queue[state.currentIdx];
    if (!sc) return;
    const blind = isBlindDrive();
    const ans = state.answers[sc.id];
    const isLast = state.currentIdx >= state.queue.length - 1;

    $('exam-win-title').textContent = state.routeDirection === 'fromWord'
      ? 'Start: WORD Elbląg (ul. Skrzydlata 1) → DW 500'
      : 'Start: DW 500 → WORD Elbląg (ul. Skrzydlata 1)';
    $('exam-win-sub').textContent = `${sc.street} · ${state.routeVariant === 'short' ? 'Skrót (4)' : 'Pełna trasa (10)'} · Przeciągnij szybę lub Q / E`;
    $('exam-win-progress').textContent = `${state.currentIdx + 1} / ${state.queue.length}`;
    $('exam-win-kicker').textContent = `PRZYSTANEK ${state.currentIdx + 1} Z ${state.queue.length} · ${sc.district.toUpperCase()}`;
    $('exam-win-cat').textContent = sc.category;
    $('exam-win-question').textContent = getQText(sc);

    let signsHTML = '';
    if (sc.sign) signsHTML += DATA.renderRoadSignSVG(sc.sign, 48);
    if (sc.secondarySign) signsHTML += DATA.renderRoadSignSVG(sc.secondarySign, 42);
    $('exam-win-signs').innerHTML = signsHTML;

    const optsWrap = $('exam-win-options');
    optsWrap.innerHTML = '';
    sc.options.forEach((optText, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      if (ans) {
        btn.disabled = true;
        if (blind) {
          if (i === ans.chosen) btn.classList.add('is-saved');
          else btn.classList.add('is-dim');
        } else {
          if (i === sc.correctIndex) btn.classList.add('is-correct');
          else if (i === ans.chosen) btn.classList.add('is-wrong');
          else btn.classList.add('is-dim');
        }
      }
      btn.innerHTML = `<span class="option-letter">${LETTERS[i]}</span><span>${optText}</span>`;
      btn.addEventListener('click', () => handleGameAnswer(sc, i, false));
      optsWrap.appendChild(btn);
    });

    const banner = $('exam-win-banner');
    const fb = $('exam-win-feedback');
    if (ans && blind) {
      banner.hidden = false;
      banner.className = 'exam-win-banner is-driving';
      banner.textContent = state.inTransit ? 'Jedziesz kolejnym odcinkiem…' : 'Zapisano decyzję';
      fb.hidden = false;
      fb.className = 'exam-win-feedback';
      fb.innerHTML = `<span>${isLast ? '✓ Koniec trasy! Otwieramy arkusz wyników WORD…' : '✓ Decyzja zapisana — za chwilę ruszamy dalej trasą.'}</span>`;
    } else if (ans && !blind) {
      banner.hidden = false;
      banner.className = `exam-win-banner ${ans.correct ? 'is-ok' : 'is-bad'}`;
      banner.textContent = ans.correct ? 'Bezpieczny manewr' : 'Błędna decyzja';
      fb.hidden = false;
      fb.className = `exam-win-feedback ${ans.correct ? 'is-correct' : 'is-wrong'}`;
      fb.innerHTML = `<span><strong>${ans.correct ? '✓ Dobrze!' : '✕ Uwaga:'}</strong> ${sc.explanation}</span><button type="button" class="btn btn-primary btn-sm" id="exam-win-next-inline">${isLast ? 'Wyniki →' : 'Jedź dalej →'}</button>`;
      fb.querySelector('#exam-win-next-inline')?.addEventListener('click', () => driveToNextStop());
    } else {
      banner.hidden = true;
      fb.hidden = true;
    }

    syncLookUI(sc);
    renderExamMiniMap(sc);
  }

  /* ---------- Hero Live Preview ---------- */
  const heroScenarios = DATA.HERO_SCENARIO_IDS.map((id) =>
    DATA.SCENARIOS.find((s) => s.id === id)
  );

  function renderHero() {
    const sc = heroScenarios[state.heroIdx];
    heroEngine.loadScenario(sc);

    $('hero-q-kicker').textContent = `SPRÓBUJ: PYTANIE ${state.heroIdx + 1} Z ${heroScenarios.length}`;
    $('hero-q-cat').textContent = sc.category;
    $('hero-q-title').textContent = sc.question;
    $('hero-card').querySelector('.loc-district').textContent = sc.district;
    $('hero-card').querySelector('.loc-street').textContent = sc.street;
    $('hero-sign-slot').innerHTML = sc.sign ? DATA.renderRoadSignSVG(sc.sign, 46) : '';

    const prevAns = state.heroAnswered[sc.id];
    const optsWrap = $('hero-options');
    optsWrap.innerHTML = '';

    sc.options.forEach((optText, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      if (prevAns) {
        btn.disabled = true;
        if (i === sc.correctIndex) btn.classList.add('is-correct');
        else if (i === prevAns.chosen) btn.classList.add('is-wrong');
        else btn.classList.add('is-dim');
      }
      btn.innerHTML = `<span class="option-letter">${LETTERS[i]}</span><span>${optText}</span>`;
      btn.addEventListener('click', () => handleHeroAnswer(sc, i));
      optsWrap.appendChild(btn);
    });

    const fb = $('hero-feedback');
    const nextBtn = $('hero-next-btn');
    if (prevAns) {
      fb.hidden = false;
      fb.className = `feedback-box ${prevAns.correct ? 'is-correct' : 'is-wrong'}`;
      fb.innerHTML = `<div class="feedback-head">${prevAns.correct ? '✓ Dobrze!' : '✕ Niebezpieczny manewr'}</div>${sc.explanation}`;
      nextBtn.hidden = false;
      nextBtn.textContent = state.heroIdx < heroScenarios.length - 1 ? 'Następne →' : 'Otwórz egzamin 3D →';
      heroEngine.triggerOutcome(prevAns.correct);
    } else {
      fb.hidden = true;
      nextBtn.hidden = true;
    }

    const dotsWrap = $('hero-dots');
    dotsWrap.innerHTML = '';
    heroScenarios.forEach((hSc, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'progress-dot';
      dot.setAttribute('aria-label', `Podgląd ${idx + 1}`);
      if (idx === state.heroIdx) dot.classList.add('is-active');
      else if (state.heroAnswered[hSc.id]) dot.classList.add('is-done');
      dot.addEventListener('click', () => {
        state.heroIdx = idx;
        renderHero();
      });
      dotsWrap.appendChild(dot);
    });
  }

  function handleHeroAnswer(sc, chosenIdx) {
    if (state.heroAnswered[sc.id]) return;
    const isCorrect = chosenIdx === sc.correctIndex;
    state.heroAnswered[sc.id] = { chosen: chosenIdx, correct: isCorrect };
    isCorrect ? window.soundFX.playCorrect() : window.soundFX.playWrong();
    renderHero();
  }

  $('hero-replay-btn').addEventListener('click', () => heroEngine.replay());
  $('hero-next-btn').addEventListener('click', () => {
    if (state.heroIdx < heroScenarios.length - 1) {
      state.heroIdx++;
      renderHero();
    } else {
      openExamWindow(true);
    }
  });

  /* ---------- Timer (Exam Mode) ---------- */
  function stopTimer() {
    if (state.examTimer) {
      clearInterval(state.examTimer);
      state.examTimer = null;
    }
  }

  function startExamTimer(sc) {
    stopTimer();
    const track = $('exam-timer-track');
    const fill = $('exam-timer-fill');
    const label = $('exam-timer-text');

    if (state.mode !== 'exam' || state.answers[sc.id]) {
      track.hidden = true;
      label.hidden = true;
      return;
    }

    state.timeLeft = 15;
    track.hidden = false;
    label.hidden = false;
    fill.style.width = '100%';
    fill.classList.remove('is-urgent');
    label.textContent = '15 s';

    state.examTimer = setInterval(() => {
      state.timeLeft -= 1;
      const pct = Math.max(0, (state.timeLeft / 15) * 100);
      fill.style.width = `${pct}%`;
      label.textContent = `${Math.max(0, state.timeLeft)} s`;
      if (state.timeLeft <= 5) fill.classList.add('is-urgent');

      if (state.timeLeft <= 0) {
        stopTimer();
        handleGameAnswer(sc, -1, true);
      }
    }, 1000);
  }

  /* ---------- Full-Route Progress Bar ---------- */
  function renderRouteDriveBar() {
    const bar = $('route-drive-bar');
    if (state.mode !== 'fullRoute') {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;

    const total = state.queue.length;
    const savedCount = state.queue.filter((s) => state.answers[s.id]).length;
    const currentSc = state.queue[state.currentIdx];
    const spanKm = getSpanKm();
    const relKm = getRelKm(currentSc);
    const pct = state.routeReviewUnlocked
      ? 100
      : Math.min(100, Math.round((Math.max(relKm, (savedCount / total) * spanKm) / spanKm) * 100));

    const dirLabel = state.routeDirection === 'fromWord'
      ? 'WORD Elbląg → DW 500'
      : 'DW 500 → WORD Elbląg';

    $('route-drive-label').textContent = state.routeReviewUnlocked
      ? `Przejazd (${dirLabel}) zakończony · Kliknij przystanek, aby obejrzeć animację, obserwację i przepis PRD`
      : state.inTransit
        ? `Przejazd kolejnym odcinkiem (${dirLabel})…`
        : `Ciągła jazda (${dirLabel}) · Wynik, obserwacja głowy i przepisy PRD pojawią się na końcu`;

    $('route-drive-km').textContent = `${formatKm(state.routeReviewUnlocked ? spanKm : relKm)} / ${formatKm(spanKm)} km`;
    $('route-drive-fill').style.width = `${pct}%`;

    const stopsWrap = $('route-drive-stops');
    stopsWrap.innerHTML = '';
    state.queue.forEach((sc, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'drive-stop-chip';
      const ans = state.answers[sc.id];
      if (state.routeReviewUnlocked && ans) {
        chip.classList.add(ans.correct ? 'is-correct' : 'is-wrong');
      } else if (idx === state.currentIdx && !state.routeReviewUnlocked) {
        chip.classList.add('is-current');
      } else if (ans) {
        chip.classList.add('is-saved');
      }
      chip.textContent = `${idx + 1}. ${sc.district}`;
      chip.addEventListener('click', () => {
        if (!state.routeReviewUnlocked && !ans && idx > state.currentIdx) return;
        cancelTransitions();
        state.currentIdx = idx;
        renderGameScenario();
        $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      stopsWrap.appendChild(chip);
    });
  }

  /* ---------- Main Scenario Render ---------- */
  function renderGameScenario(opts) {
    const o = opts || {};
    const sc = state.queue[state.currentIdx];
    if (!sc) return;

    const blind = isBlindDrive();
    const lookSt = getLookState(sc.id);

    if (!o.keepCanvas) {
      gameEngine.loadScenario(sc);
      inline3D.loadScenario(sc, lookSt);
      if (state.examWindowOpen) exam3D.loadScenario(sc, lookSt);
    }

    $('game-pause-btn').textContent = '❚❚';
    $('game-loc-district').textContent = sc.district;
    $('game-loc-street').textContent = sc.street;

    let signsHTML = '';
    if (sc.sign) signsHTML += DATA.renderRoadSignSVG(sc.sign, 48);
    if (sc.secondarySign) signsHTML += DATA.renderRoadSignSVG(sc.secondarySign, 42);
    $('game-sign-slot').innerHTML = signsHTML;

    $('game-q-kicker').textContent = state.mode === 'fullRoute' && !state.routeReviewUnlocked
      ? `PRZYSTANEK ${state.currentIdx + 1} Z ${state.queue.length}`
      : `SYTUACJA ${state.currentIdx + 1} Z ${state.queue.length}`;
    $('game-q-cat').textContent = sc.category;
    $('game-critical-chip').hidden = !(state.mode === 'exam' && sc.critical);
    $('game-q-title').textContent = getQText(sc);
    $('game-q-context').textContent = getQContext(sc);

    const ans = state.answers[sc.id];
    const optsWrap = $('game-options');
    optsWrap.innerHTML = '';

    sc.options.forEach((optText, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.id = `game-opt-${i}`;
      if (ans) {
        btn.disabled = true;
        if (blind) {
          if (i === ans.chosen) btn.classList.add('is-saved');
          else btn.classList.add('is-dim');
        } else {
          if (i === sc.correctIndex) btn.classList.add('is-correct');
          else if (i === ans.chosen) btn.classList.add('is-wrong');
          else btn.classList.add('is-dim');
        }
      }
      btn.innerHTML = `<span class="option-letter">${LETTERS[i]}</span><span>${optText}</span>`;
      btn.addEventListener('click', () => handleGameAnswer(sc, i, false));
      optsWrap.appendChild(btn);
    });

    const fb = $('game-feedback');
    const banner = $('game-phase-banner');
    const nextBtn = $('game-next-btn');
    const isLast = state.currentIdx >= state.queue.length - 1;

    if (ans && blind) {
      fb.hidden = false;
      fb.className = 'feedback-box is-saved';
      fb.innerHTML = isLast
        ? '<div class="feedback-head">✓ Decyzja zapisana — kończysz trasę!</div>Zaraz otworzy się pełny arkusz odpowiedzi, obserwacji i przepisów PRD.'
        : '<div class="feedback-head">✓ Decyzja zapisana — ruszamy dalej</div>Wynik, ocenę rozglądania się i przepisy PRD zobaczysz na końcu przejazdu.';

      banner.hidden = false;
      banner.className = 'scene-phase-banner is-driving';
      banner.textContent = state.inTransit ? 'Jedziesz dalej trasą…' : 'Zapisano decyzję';

      nextBtn.disabled = false;
      nextBtn.textContent = isLast ? 'Pokaż arkusz wyników →' : 'Jedź dalej teraz →';
    } else if (ans && !blind) {
      fb.hidden = false;
      fb.className = `feedback-box ${ans.correct ? 'is-correct' : 'is-wrong'}`;
      const headline = ans.timedOut
        ? 'Czas minął — brak reakcji w ruchu'
        : ans.correct
          ? '✓ Świetna decyzja!'
          : sc.critical && (state.mode === 'exam' || state.mode === 'fullRoute')
            ? '✕ Błąd krytyczny (przerwanie egzaminu)'
            : '✕ Błędna decyzja';
      const lookedOk = didLookProperly(sc);
      fb.innerHTML = `
        <div class="feedback-head">${headline}</div>
        <div>${sc.explanation}</div>
        <div class="bd-look-line ${lookedOk ? 'is-ok' : 'is-miss'}">
          ${lookedOk ? '👀 Obserwacja: ✓ Rozejrzałeś się prawidłowo' : `👀 Obserwacja: ✕ Pamiętaj — ${sc.lookHint || 'rozejrzyj się przed manewrem.'}`}
        </div>
        <div class="feedback-law">${sc.lawRef}</div>
      `;

      banner.hidden = false;
      banner.className = `scene-phase-banner ${ans.correct ? 'is-ok' : 'is-bad'}`;
      banner.textContent = ans.correct ? 'Bezpieczny manewr' : 'Uwaga — sytuacja kolizyjna';

      nextBtn.disabled = false;
      nextBtn.textContent = isLast ? 'Zobacz arkusz wyników →' : 'Jedź dalej →';
      if (!o.keepCanvas) {
        gameEngine.triggerOutcome(ans.correct);
        inline3D.triggerOutcome(ans.correct);
        if (state.examWindowOpen) exam3D.triggerOutcome(ans.correct);
        if (state.stageView === 'satellite') satStage.triggerOutcome(sc, ans.correct);
      }
    } else {
      fb.hidden = true;
      banner.hidden = true;
      nextBtn.disabled = true;
      nextBtn.textContent = isLast ? 'Zobacz arkusz wyników →' : 'Jedź dalej →';
    }

    $('game-prev-btn').disabled = state.currentIdx === 0 || (blind && state.inTransit);
    $('map-active-num').textContent = String(sc.id);
    $('map-active-title').textContent = sc.street;
    $('map-active-note').textContent = sc.mapNote;

    syncLookUI(sc);
    startExamTimer(sc);
    updateStats();
    renderRouteDriveBar();

    mapRenderer.updateStopsState(sc.id, state.answers, {
      hideResults: blind,
      skipCarMove: Boolean(o.skipCarMove),
      originRouteIdx: getOriginRouteIdx()
    });

    if (state.stageView === 'satellite') {
      satStage.ensureReady().then(() => {
        if (!o.skipCarMove) satStage.focusScenario(sc, { originRouteIdx: getOriginRouteIdx() });
        satStage.updateStopColors(sc.id, state.answers, blind);
        if (ans && !blind) satStage.triggerOutcome(sc, ans.correct);
      });
    }

    if (state.examWindowOpen) {
      renderExamWindowContent();
    }
    renderScenariosGrid();
  }

  /* ---------- Answering & Smooth Inter-Stop Transit ---------- */
  function driveToNextStop() {
    cancelTransitions();
    const isLast = state.currentIdx >= state.queue.length - 1;
    if (isLast) {
      if (state.mode === 'fullRoute' && !state.routeReviewUnlocked) {
        state.routeReviewUnlocked = true;
        renderRouteDriveBar();
        mapRenderer.updateStopsState(state.queue[state.currentIdx].id, state.answers, {
          hideResults: false,
          skipCarMove: true,
          originRouteIdx: getOriginRouteIdx()
        });
        if (state.stageView === 'satellite') {
          satStage.updateStopColors(state.queue[state.currentIdx].id, state.answers, false);
        }
        renderScenariosGrid();
      }
      if (state.examWindowOpen) closeExamWindow();
      showResults();
      return;
    }

    const fromSc = state.queue[state.currentIdx];
    const nextIdx = state.currentIdx + 1;
    const toSc = state.queue[nextIdx];

    if (state.mode === 'fullRoute' && !state.routeReviewUnlocked) {
      state.inTransit = true;
      const distKm = Math.max(0.15, Math.abs(routeIdxToKm(toSc.mapPos.routeIdx) - routeIdxToKm(fromSc.mapPos.routeIdx)));
      const distMeters = Math.round(distKm * 1000);
      const durSec = Math.min(2.6, Math.max(1.6, 1.25 + distKm * 2.0));

      $('game-loc-district').textContent = 'TRASA';
      $('game-loc-street').textContent = `→ ${toSc.street}`;
      $('game-sign-slot').innerHTML = '';
      $('game-next-btn').disabled = true;
      $('game-phase-banner').hidden = false;
      $('game-phase-banner').className = 'scene-phase-banner is-driving';
      $('game-phase-banner').textContent = `Jedziesz do: ${toSc.district} · ${distMeters} m`;
      if (state.examWindowOpen) {
        const banner = $('exam-win-banner');
        banner.hidden = false;
        banner.className = 'exam-win-banner is-driving';
        banner.textContent = `Jedziesz do: ${toSc.district} · ${distMeters} m`;
      }
      renderRouteDriveBar();

      const originIdx = getOriginRouteIdx();
      mapRenderer.driveCarAlongRoute(fromSc.mapPos.routeIdx, toSc.mapPos.routeIdx, durSec * 1000, null, originIdx);

      const finishTransit = () => {
        state.inTransit = false;
        state.currentIdx = nextIdx;
        renderGameScenario();
      };

      if (state.examWindowOpen) {
        exam3D.startTransit(fromSc, toSc, durSec, distMeters, finishTransit);
      } else if (state.stageView === '3d') {
        inline3D.startTransit(fromSc, toSc, durSec, distMeters, finishTransit);
      } else if (state.stageView === 'satellite' && satStage.map) {
        satStage.driveAlongRoute(fromSc.mapPos.routeIdx, toSc.mapPos.routeIdx, durSec * 1000, finishTransit, originIdx);
      } else {
        gameEngine.startTransit(fromSc, toSc, durSec, distMeters, finishTransit);
      }
    } else {
      state.currentIdx = nextIdx;
      renderGameScenario();
    }
  }

  function handleGameAnswer(sc, chosenIdx, timedOut) {
    if (state.answers[sc.id] || state.inTransit) return;
    stopTimer();
    const isCorrect = !timedOut && chosenIdx === sc.correctIndex;
    state.answers[sc.id] = { chosen: chosenIdx, correct: isCorrect, timedOut };

    if (isBlindDrive()) {
      window.soundFX.playTone(540, 0.06, 'sine', 0.035);
      renderGameScenario({ keepCanvas: true, skipCarMove: true });
      const delayMs = state.currentIdx >= state.queue.length - 1 ? 1050 : 780;
      state.autoAdvanceTimer = setTimeout(() => {
        driveToNextStop();
      }, delayMs);
    } else {
      if (isCorrect) {
        window.soundFX.playCorrect();
      } else {
        window.soundFX.playWrong();
        if (sc.critical) window.soundFX.playHornBrief();
      }
      renderGameScenario();
    }
  }

  function updateStats() {
    const total = state.queue.length;
    const answeredList = state.queue.map((s) => state.answers[s.id]).filter(Boolean);
    const savedCount = answeredList.length;
    const correctCount = answeredList.filter((a) => a.correct).length;
    const wrongCount = savedCount - correctCount;
    const critErrors = state.queue.filter(
      (s) => s.critical && state.answers[s.id] && !state.answers[s.id].correct
    ).length;

    const blind = isBlindDrive();
    const spanKm = getSpanKm();
    const relKm = getRelKm(state.queue[state.currentIdx]);

    $('stat-progress-val').textContent = `${state.currentIdx + 1} / ${total}`;
    $('stat-saved').hidden = !blind;
    $('stat-distance').hidden = !blind;
    $('stat-score').hidden = blind;
    $('stat-errors').hidden = blind;

    if (blind) {
      $('stat-saved-val').textContent = `${savedCount} / ${total}`;
      $('stat-distance-val').textContent = `${formatKm(relKm)} / ${formatKm(spanKm)} km`;
    } else {
      $('stat-score-val').textContent = String(correctCount);
      $('stat-errors-label').textContent = state.mode === 'learn' ? 'Błędy' : 'Krytyczne';
      $('stat-errors-val').textContent = String(state.mode === 'learn' ? wrongCount : critErrors);
    }
  }

  function renderScenariosGrid() {
    const grid = $('scenarios-grid');
    grid.innerHTML = '';
    const activeSc = state.queue[state.currentIdx];
    const blind = isBlindDrive();

    state.queue.forEach((sc, idx) => {
      const ans = state.answers[sc.id];
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'scenario-tile';
      if (activeSc && sc.id === activeSc.id) tile.classList.add('is-current');
      if (ans && blind) tile.classList.add('is-saved');
      else if (ans && ans.correct) tile.classList.add('is-correct');
      else if (ans && !ans.correct) tile.classList.add('is-wrong');

      const statusLabel = ans
        ? (blind ? '● Zapisano' : (ans.correct ? '✓ Zaliczone' : '✕ Do powtórki'))
        : sc.category;

      tile.innerHTML = `
        <div class="tile-top">
          <span class="tile-num">${String(idx + 1).padStart(2, '0')} · ${sc.district}</span>
          <span class="tile-status">${statusLabel}</span>
        </div>
        <div class="tile-street">${getStopTitle(sc)}</div>
        <div class="tile-meta">${sc.street}</div>
      `;
      tile.addEventListener('click', () => {
        cancelTransitions();
        if (blind && !ans && idx > state.currentIdx) {
          $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        state.currentIdx = idx;
        renderGameScenario();
        $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      grid.appendChild(tile);
    });
  }

  /* ---------- Results Modal (WORD Elbląg Debrief + Head-Check Score) ---------- */
  function showResults() {
    stopTimer();
    cancelTransitions();
    const total = state.queue.length;
    const correctCount = state.queue.filter((s) => state.answers[s.id]?.correct).length;
    const lookedCount = state.queue.filter((s) => didLookProperly(s)).length;
    const pct = Math.round((correctCount / total) * 100);
    const critErrors = state.queue.filter(
      (s) => s.critical && state.answers[s.id] && !state.answers[s.id].correct
    ).length;

    const passed = state.mode === 'learn'
      ? (pct >= 70)
      : (critErrors === 0 && pct >= 80);

    let best = Number(localStorage.getItem(BEST_KEY) || 0);
    if (pct > best) {
      best = pct;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (_) {}
    }
    updateBestScoreBanner();

    const badge = $('results-badge');
    badge.textContent = passed ? 'WYNIK POZYTYWNY · ZDANY' : 'WYNIK NEGATYWNY · DO POPRAWY';
    badge.className = `results-badge ${passed ? '' : 'is-fail'}`;

    const routeLabel = state.routeDirection === 'fromWord'
      ? 'trasy od WORD Elbląg → DW 500'
      : 'trasy DW 500 → WORD Elbląg';

    $('results-title').textContent = `Arkusz ${routeLabel}`;
    $('results-summary').textContent = passed
      ? `Gratulacje! Przejechałeś trasę poprawnie i rozejrzałeś się w ${lookedCount} z ${total} miejsc. Poniżej masz pełne podsumowanie i przepisy PRD.`
      : critErrors > 0
        ? `Ukończyłeś trasę! Niestety ${critErrors} błąd krytyczny przerwałby egzamin. Sprawdź poniżej odpowiedzi, obserwację głowy i podstawy prawne PRD.`
        : `Zabrakło niewiele — przejrzyj poniżej swoje decyzje oraz punkty obserwacji (${lookedCount}/${total}).`;

    $('res-score').textContent = `${correctCount} / ${total}`;
    $('res-percent').textContent = `${pct}%`;
    $('res-critical').textContent = String(critErrors);
    $('res-look').textContent = `${lookedCount} / ${total}`;
    $('res-best').textContent = `${best}%`;

    const catMap = {};
    state.queue.forEach((sc) => {
      if (!catMap[sc.category]) catMap[sc.category] = { ok: 0, total: 0 };
      catMap[sc.category].total++;
      if (state.answers[sc.id]?.correct) catMap[sc.category].ok++;
    });
    const catWrap = $('results-categories');
    catWrap.innerHTML = '';
    Object.keys(catMap).forEach((cat) => {
      const stat = catMap[cat];
      const pill = document.createElement('span');
      pill.className = `cat-stat-pill ${stat.ok === stat.total ? 'is-perfect' : stat.ok === 0 ? 'is-weak' : ''}`;
      pill.textContent = `${cat}: ${stat.ok}/${stat.total}`;
      catWrap.appendChild(pill);
    });

    const bd = $('results-breakdown');
    bd.innerHTML = '';
    const wrongScenarios = [];

    state.queue.forEach((sc) => {
      const ans = state.answers[sc.id];
      const ok = Boolean(ans?.correct);
      const lookedOk = didLookProperly(sc);
      if (!ok) wrongScenarios.push(sc);

      const item = document.createElement('div');
      item.className = `breakdown-item ${ok ? 'is-ok' : 'is-bad'}`;

      const chosenText = ans && ans.chosen >= 0
        ? `${LETTERS[ans.chosen]}. ${sc.options[ans.chosen]}`
        : 'Brak decyzji (czas minął)';
      const correctText = `${LETTERS[sc.correctIndex]}. ${sc.options[sc.correctIndex]}`;
      const tagLabel = ok ? '✓ OK' : (ans?.timedOut ? '⏱ Brak czasu' : (sc.critical ? '✕ Krytyczny' : '✕ Błąd'));

      const ls = state.looks[sc.id] || {};
      const missingDirs = (sc.lookRequired || [])
        .filter((d) => !ls[d])
        .map((d) => (d === 'left' ? 'lewo' : 'prawo'))
        .join(' i ');

      const lookLineHTML = lookedOk
        ? '<div class="bd-look-line is-ok">👀 Obserwacja: ✓ Rozejrzałeś się prawidłowo</div>'
        : `<div class="bd-look-line is-miss">👀 Obserwacja: ✕ Nie spojrzałeś w ${missingDirs}. ${sc.lookHint || ''}</div>`;

      item.innerHTML = `
        <button type="button" class="breakdown-item-head" aria-expanded="${!ok || !lookedOk}">
          <div><strong>${sc.id}. ${getStopTitle(sc)}</strong> · <span style="color:var(--ink-muted)">${sc.street}</span></div>
          <span class="breakdown-tag ${ok ? 'is-ok' : 'is-bad'}">${tagLabel}</span>
        </button>
        <div class="breakdown-item-body" ${ok && lookedOk ? 'hidden' : ''}>
          <div class="bd-choice-line"><strong>Twoja decyzja:</strong> ${chosenText}</div>
          ${ok ? '' : `<div class="bd-choice-line" style="color:var(--green)"><strong>Poprawna decyzja:</strong> ${correctText}</div>`}
          ${lookLineHTML}
          <div class="bd-explanation">${sc.explanation}</div>
          <div class="bd-law">${sc.lawRef}</div>
          <button type="button" class="btn btn-outline btn-sm bd-review-btn">Obejrzyj sytuację w 3D / na mapie →</button>
        </div>
      `;

      const headBtn = item.querySelector('.breakdown-item-head');
      const bodyEl = item.querySelector('.breakdown-item-body');
      headBtn.addEventListener('click', () => {
        const nextHidden = !bodyEl.hidden;
        bodyEl.hidden = nextHidden;
        headBtn.setAttribute('aria-expanded', String(!nextHidden));
      });

      item.querySelector('.bd-review-btn').addEventListener('click', () => {
        $('results-modal').hidden = true;
        state.routeReviewUnlocked = true;
        state.currentIdx = state.queue.findIndex((q) => q.id === sc.id);
        renderGameScenario();
        $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      bd.appendChild(item);
    });

    const retryBtn = $('btn-retry-wrong');
    if (wrongScenarios.length > 0) {
      retryBtn.hidden = false;
      retryBtn.onclick = () => {
        $('results-modal').hidden = true;
        state.mode = 'learn';
        state.routeReviewUnlocked = true;
        state.queue = wrongScenarios;
        state.currentIdx = 0;
        wrongScenarios.forEach((s) => {
          delete state.answers[s.id];
          delete state.looks[s.id];
        });
        syncModeButtons();
        renderGameScenario();
      };
    } else {
      retryBtn.hidden = true;
    }

    if (passed) window.soundFX.playPassFanfare();
    $('results-modal').hidden = false;
  }

  function updateBestScoreBanner() {
    const best = Number(localStorage.getItem(BEST_KEY) || 0);
    const el = $('hero-best-score');
    if (best > 0) {
      el.hidden = false;
      el.textContent = `Twój najlepszy wynik w Elblągu: ${best}%`;
    } else {
      el.hidden = true;
    }
  }

  /* ---------- Controls & Events ---------- */
  function syncModeButtons() {
    $('mode-full-route-btn').classList.toggle('is-active', state.mode === 'fullRoute');
    $('mode-full-route-btn').setAttribute('aria-selected', String(state.mode === 'fullRoute'));
    $('mode-learn-btn').classList.toggle('is-active', state.mode === 'learn');
    $('mode-learn-btn').setAttribute('aria-selected', String(state.mode === 'learn'));
    $('mode-exam-btn').classList.toggle('is-active', state.mode === 'exam');
    $('mode-exam-btn').setAttribute('aria-selected', String(state.mode === 'exam'));
  }

  function syncDirButtons() {
    const fromW = state.routeDirection === 'fromWord';
    $('dir-from-word-btn').classList.toggle('is-active', fromW);
    $('dir-from-word-btn').setAttribute('aria-selected', String(fromW));
    $('dir-to-word-btn').classList.toggle('is-active', !fromW);
    $('dir-to-word-btn').setAttribute('aria-selected', String(!fromW));
  }

  function syncRouteButtons() {
    $('route-full-btn').classList.toggle('is-active', state.routeVariant === 'full');
    $('route-full-btn').setAttribute('aria-selected', String(state.routeVariant === 'full'));
    $('route-short-btn').classList.toggle('is-active', state.routeVariant === 'short');
    $('route-short-btn').setAttribute('aria-selected', String(state.routeVariant === 'short'));
  }

  function resetGame(keepMode, skipRender) {
    stopTimer();
    cancelTransitions();
    if (!keepMode) state.mode = 'fullRoute';
    state.queue = buildQueue(state.routeVariant, state.routeDirection);
    state.currentIdx = 0;
    state.answers = {};
    state.looks = {};
    state.routeReviewUnlocked = false;
    syncModeButtons();
    syncDirButtons();
    syncRouteButtons();
    if (!skipRender) renderGameScenario();
  }

  function startFullRouteMode() {
    state.mode = 'fullRoute';
    state.routeVariant = 'full';
    resetGame(true);
    $('gra').scrollIntoView({ behavior: 'smooth' });
  }

  // Hero CTAs
  $('btn-open-exam-window').addEventListener('click', () => openExamWindow(true));
  $('btn-start-full-route').addEventListener('click', startFullRouteMode);
  $('btn-start-learn').addEventListener('click', () => {
    cancelTransitions();
    state.mode = 'learn';
    state.routeReviewUnlocked = false;
    syncModeButtons();
    renderGameScenario();
    $('gra').scrollIntoView({ behavior: 'smooth' });
  });

  // Toolbar controls
  $('btn-toolbar-exam-window').addEventListener('click', () => openExamWindow(false));
  $('exam-win-close').addEventListener('click', () => closeExamWindow());
  $('exam-window-modal').addEventListener('click', (e) => {
    if (e.target === $('exam-window-modal')) closeExamWindow();
  });

  $('mode-full-route-btn').addEventListener('click', () => {
    state.mode = 'fullRoute';
    resetGame(true);
  });
  $('mode-learn-btn').addEventListener('click', () => {
    cancelTransitions();
    state.mode = 'learn';
    state.routeReviewUnlocked = false;
    syncModeButtons();
    renderGameScenario();
  });
  $('mode-exam-btn').addEventListener('click', () => {
    cancelTransitions();
    state.mode = 'exam';
    state.answers = {};
    state.looks = {};
    state.currentIdx = 0;
    state.routeReviewUnlocked = false;
    syncModeButtons();
    renderGameScenario();
  });

  $('dir-from-word-btn').addEventListener('click', () => {
    if (state.routeDirection === 'fromWord') return;
    state.routeDirection = 'fromWord';
    resetGame(true);
  });
  $('dir-to-word-btn').addEventListener('click', () => {
    if (state.routeDirection === 'toWord') return;
    state.routeDirection = 'toWord';
    resetGame(true);
  });

  $('route-full-btn').addEventListener('click', () => {
    state.routeVariant = 'full';
    resetGame(true);
  });
  $('route-short-btn').addEventListener('click', () => {
    state.routeVariant = 'short';
    resetGame(true);
  });

  $('btn-reset-game').addEventListener('click', () => resetGame(true));

  // Inline playback controls
  $('game-replay-btn').addEventListener('click', () => {
    if (state.inTransit) return;
    if (state.stageView === '3d') inline3D.replay();
    else gameEngine.replay();
  });
  $('game-pause-btn').addEventListener('click', () => {
    const paused = state.stageView === '3d' ? inline3D.togglePause() : gameEngine.togglePause();
    $('game-pause-btn').textContent = paused ? '▶' : '❚❚';
  });

  $('game-prev-btn').addEventListener('click', () => {
    cancelTransitions();
    if (state.currentIdx > 0) {
      state.currentIdx--;
      renderGameScenario();
    }
  });
  $('game-next-btn').addEventListener('click', () => driveToNextStop());

  // Look-around buttons (inline + exam window)
  $('game-look-left-btn').addEventListener('click', () => recordLook(state.queue[state.currentIdx], 'left', true));
  $('game-look-center-btn').addEventListener('click', () => recordLook(state.queue[state.currentIdx], 'center', true));
  $('game-look-right-btn').addEventListener('click', () => recordLook(state.queue[state.currentIdx], 'right', true));
  $('exam-look-left-btn').addEventListener('click', () => recordLook(state.queue[state.currentIdx], 'left', true));
  $('exam-look-right-btn').addEventListener('click', () => recordLook(state.queue[state.currentIdx], 'right', true));

  // Stage View Controls (3D | Satelita | 2.5D)
  $('stage-3d-btn').addEventListener('click', () => setStageView('3d'));
  $('stage-sat-btn').addEventListener('click', () => setStageView('satellite'));
  $('stage-2d-btn').addEventListener('click', () => setStageView('2d'));
  $('btn-sat-to-2d').addEventListener('click', () => setStageView('3d'));

  // Map Controls (Satelita / OSM / Schemat)
  function syncMapStyleButtons(activeMode) {
    $('map-sat-btn').classList.toggle('is-active', activeMode === 'satellite');
    $('map-sat-btn').setAttribute('aria-selected', String(activeMode === 'satellite'));
    $('map-osm-btn').classList.toggle('is-active', activeMode === 'osm');
    $('map-osm-btn').setAttribute('aria-selected', String(activeMode === 'osm'));
    $('map-vector-btn').classList.toggle('is-active', activeMode === 'vector');
    $('map-vector-btn').setAttribute('aria-selected', String(activeMode === 'vector'));
  }

  $('map-sat-btn').addEventListener('click', () => {
    syncMapStyleButtons('satellite');
    mapRenderer.setMode('satellite');
  });
  $('map-osm-btn').addEventListener('click', () => {
    syncMapStyleButtons('osm');
    mapRenderer.setMode('osm');
  });
  $('map-vector-btn').addEventListener('click', () => {
    syncMapStyleButtons('vector');
    mapRenderer.setMode('vector');
  });
  $('btn-back-to-vector').addEventListener('click', () => $('map-vector-btn').click());

  $('map-zoom-in').addEventListener('click', () => mapRenderer.zoomBy(1.22));
  $('map-zoom-out').addEventListener('click', () => mapRenderer.zoomBy(0.82));
  $('map-zoom-reset').addEventListener('click', () => mapRenderer.resetView());

  // Results modal actions
  $('results-close-btn').addEventListener('click', () => {
    $('results-modal').hidden = true;
  });
  $('results-modal').addEventListener('click', (e) => {
    if (e.target === $('results-modal')) $('results-modal').hidden = true;
  });
  $('btn-play-again').addEventListener('click', () => {
    $('results-modal').hidden = true;
    resetGame(true);
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (!$('results-modal').hidden) {
      if (e.key === 'Escape') $('results-modal').hidden = true;
      return;
    }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    const key = e.key.toLowerCase();
    if (key === 'escape' && state.examWindowOpen) {
      closeExamWindow();
      return;
    }

    const sc = state.queue[state.currentIdx];
    if (!sc || state.inTransit) return;

    if (key === 'q' || key === 'arrowleft') {
      e.preventDefault();
      recordLook(sc, 'left', true);
    } else if (key === 'e' || key === 'arrowright') {
      e.preventDefault();
      recordLook(sc, 'right', true);
    } else if (key === 'w' || key === 'arrowup') {
      recordLook(sc, 'center', true);
    } else if (['1', '2', '3'].includes(key)) {
      const idx = Number(key) - 1;
      if (!state.answers[sc.id]) handleGameAnswer(sc, idx, false);
    } else if ((key === 'enter' || key === ' ') && state.answers[sc.id] && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      driveToNextStop();
    } else if (key === 'r') {
      if (state.examWindowOpen) exam3D.replay();
      else if (state.stageView === '3d') inline3D.replay();
      else gameEngine.replay();
    }
  });

  // Boot: 3D Cockpit + Od WORD Elbląg + Cała trasa + real Esri Satellite sidebar map
  updateBestScoreBanner();
  renderHero();
  syncModeButtons();
  syncDirButtons();
  syncRouteButtons();
  syncMapStyleButtons('satellite');
  mapRenderer.setMode('satellite');
  setStageView('3d');
  renderGameScenario();
})();
