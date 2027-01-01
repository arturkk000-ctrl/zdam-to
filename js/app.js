/* ============================================================
   ZdamTo Elbląg — Main Game Controller
   Manages hero live preview, continuous full-route drive mode
   (deferred debrief at WORD Elbląg), Learn & Exam modes,
   15s timer, localStorage best score, and synchronized map.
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

  const state = {
    mode: 'fullRoute',          // 'fullRoute' | 'learn' | 'exam'
    routeVariant: 'full',       // 'full' | 'short'
    stageView: 'satellite',     // 'satellite' | '2d'
    queue: [...DATA.SCENARIOS],
    currentIdx: 0,
    answers: {},                // scenarioId -> { chosen, correct, timedOut }
    routeReviewUnlocked: false, // unlocks green/red feedback after finishing Cała trasa
    inTransit: false,
    autoAdvanceTimer: null,
    examTimer: null,
    timeLeft: 15,
    heroIdx: 0,
    heroAnswered: {}
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function isBlindDrive() {
    return state.mode === 'fullRoute' && !state.routeReviewUnlocked;
  }

  function cancelTransitions() {
    if (state.autoAdvanceTimer) {
      clearTimeout(state.autoAdvanceTimer);
      state.autoAdvanceTimer = null;
    }
    state.inTransit = false;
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

  // Initialize Engines
  const heroEngine = new window.RoadSceneEngine($('hero-canvas'));
  const gameEngine = new window.RoadSceneEngine($('game-canvas'), {
    onSpeedChange: (kmh) => {
      if (state.stageView !== '2d') return;
      const el = $('game-speed-val');
      if (el) el.textContent = String(Math.max(0, kmh));
    }
  });

  // Initialize Real Satellite Aerial Stage
  const satStage = new window.SatelliteDriveStage({
    container: $('sat-stage-layer'),
    mapEl: $('sat-stage-map'),
    fallbackEl: $('sat-stage-fallback'),
    onSpeedChange: (kmh) => {
      if (state.stageView !== 'satellite') return;
      const el = $('game-speed-val');
      if (el) el.textContent = String(Math.max(0, kmh));
    }
  });

  function setStageView(view) {
    state.stageView = view;
    const isSat = view === 'satellite';
    $('stage-sat-btn').classList.toggle('is-active', isSat);
    $('stage-sat-btn').setAttribute('aria-selected', String(isSat));
    $('stage-2d-btn').classList.toggle('is-active', !isSat);
    $('stage-2d-btn').setAttribute('aria-selected', String(!isSat));
    $('sat-stage-layer').hidden = !isSat;
    if (isSat) {
      const sc = state.queue[state.currentIdx];
      satStage.ensureReady().then(() => {
        if (sc) {
          satStage.focusScenario(sc);
          satStage.updateStopColors(sc.id, state.answers, isBlindDrive());
          const ans = state.answers[sc.id];
          if (ans && !isBlindDrive()) satStage.triggerOutcome(sc, ans.correct);
        }
      });
    } else {
      gameEngine.resize();
    }
  }

  // Initialize Interactive Elbląg Map (default: real Satellite imagery!)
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
        // Keep blind full-route integrity: allow jumping only if not skipping ahead blindly
        const targetIdx = state.queue.findIndex((s) => s.id === id);
        if (targetIdx < 0) return;
        const sc = state.queue[targetIdx];
        if (!state.answers[sc.id] && targetIdx > state.currentIdx) {
          // Smoothly drive user to that stop only if they already answered previous
          return;
        }
        state.currentIdx = targetIdx;
      } else {
        const idx = state.queue.findIndex((s) => s.id === id);
        if (idx >= 0) {
          state.currentIdx = idx;
        } else {
          state.routeVariant = 'full';
          state.queue = [...DATA.SCENARIOS];
          syncRouteButtons();
          state.currentIdx = state.queue.findIndex((s) => s.id === id);
        }
      }
      renderGameScenario();
      $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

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
      nextBtn.textContent = state.heroIdx < heroScenarios.length - 1 ? 'Następne →' : 'Jedź całą trasę →';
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
      startFullRouteMode();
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
    const startKm = routeIdxToKm(state.queue[0].mapPos.routeIdx);
    const curKm = currentSc ? routeIdxToKm(currentSc.mapPos.routeIdx) : startKm;
    const relKm = Math.max(0, curKm - startKm);
    const spanKm = Math.max(0.1, ROUTE_TOTAL_KM - startKm);
    const pct = state.routeReviewUnlocked
      ? 100
      : Math.min(100, Math.round((Math.max(relKm, (savedCount / total) * spanKm) / spanKm) * 100));

    $('route-drive-label').textContent = state.routeReviewUnlocked
      ? 'Przejazd zakończony · Kliknij dowolny przystanek, aby obejrzeć animację i przepis PRD'
      : state.inTransit
        ? 'Przejazd kolejnym odcinkiem Elbląga…'
        : 'Tryb ciągłej jazdy · Wynik i przepisy PRD pojawią się na końcu przy WORD Elbląg';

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
      chip.textContent = `${sc.id}. ${sc.district}`;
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

    if (!o.keepCanvas) {
      gameEngine.loadScenario(sc);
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
    $('game-q-title').textContent = sc.question;
    $('game-q-context').textContent = sc.context;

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

    if (ans && blind) {
      fb.hidden = false;
      fb.className = 'feedback-box is-saved';
      const isLast = state.currentIdx >= state.queue.length - 1;
      fb.innerHTML = isLast
        ? '<div class="feedback-head">✓ Decyzja zapisana — dojeżdżasz do WORD Elbląg…</div>Zaraz otworzy się pełny arkusz odpowiedzi z przepisami PRD dla całej trasy.'
        : '<div class="feedback-head">✓ Decyzja zapisana — ruszamy dalej</div>Wynik, poprawne odpowiedzi i przepisy PRD zobaczysz na końcu po dojechaniu do WORD Elbląg.';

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
      fb.innerHTML = `
        <div class="feedback-head">${headline}</div>
        <div>${sc.explanation}</div>
        <div class="feedback-law">${sc.lawRef}</div>
      `;

      banner.hidden = false;
      banner.className = `scene-phase-banner ${ans.correct ? 'is-ok' : 'is-bad'}`;
      banner.textContent = ans.correct ? 'Bezpieczny manewr' : 'Uwaga — sytuacja kolizyjna';

      nextBtn.disabled = false;
      nextBtn.textContent = state.currentIdx < state.queue.length - 1
        ? 'Jedź dalej →'
        : 'Zobacz arkusz wyników →';
      if (!o.keepCanvas) {
        gameEngine.triggerOutcome(ans.correct);
        if (state.stageView === 'satellite') satStage.triggerOutcome(sc, ans.correct);
      }
    } else {
      fb.hidden = true;
      banner.hidden = true;
      nextBtn.disabled = true;
      nextBtn.textContent = state.currentIdx < state.queue.length - 1
        ? 'Jedź dalej →'
        : 'Zobacz arkusz wyników →';
    }

    $('game-prev-btn').disabled = state.currentIdx === 0 || (blind && state.inTransit);
    $('map-active-num').textContent = String(sc.id);
    $('map-active-title').textContent = sc.street;
    $('map-active-note').textContent = sc.mapNote;

    startExamTimer(sc);
    updateStats();
    renderRouteDriveBar();
    mapRenderer.updateStopsState(sc.id, state.answers, {
      hideResults: blind,
      skipCarMove: Boolean(o.skipCarMove)
    });
    if (state.stageView === 'satellite') {
      satStage.ensureReady().then(() => {
        if (!o.skipCarMove) satStage.focusScenario(sc);
        satStage.updateStopColors(sc.id, state.answers, blind);
        if (ans && !blind) satStage.triggerOutcome(sc, ans.correct);
      });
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
          skipCarMove: true
        });
        if (state.stageView === 'satellite') {
          satStage.updateStopColors(state.queue[state.currentIdx].id, state.answers, false);
        }
        renderScenariosGrid();
      }
      showResults();
      return;
    }

    const fromSc = state.queue[state.currentIdx];
    const nextIdx = state.currentIdx + 1;
    const toSc = state.queue[nextIdx];

    if (state.mode === 'fullRoute' && !state.routeReviewUnlocked) {
      state.inTransit = true;
      const distKm = Math.max(0.15, routeIdxToKm(toSc.mapPos.routeIdx) - routeIdxToKm(fromSc.mapPos.routeIdx));
      const distMeters = Math.round(distKm * 1000);
      const durSec = Math.min(2.7, Math.max(1.75, 1.3 + distKm * 2.2));

      $('game-loc-district').textContent = 'TRASA';
      $('game-loc-street').textContent = `→ ${toSc.street}`;
      $('game-sign-slot').innerHTML = '';
      $('game-next-btn').disabled = true;
      $('game-phase-banner').hidden = false;
      $('game-phase-banner').className = 'scene-phase-banner is-driving';
      $('game-phase-banner').textContent = `Jedziesz do: ${toSc.district} · ${distMeters} m`;
      renderRouteDriveBar();

      mapRenderer.driveCarAlongRoute(fromSc.mapPos.routeIdx, toSc.mapPos.routeIdx, durSec * 1000);
      if (state.stageView === 'satellite' && satStage.map) {
        satStage.driveAlongRoute(fromSc.mapPos.routeIdx, toSc.mapPos.routeIdx, durSec * 1000, () => {
          state.inTransit = false;
          state.currentIdx = nextIdx;
          renderGameScenario();
        });
      } else {
        gameEngine.startTransit(fromSc, toSc, durSec, distMeters, () => {
          state.inTransit = false;
          state.currentIdx = nextIdx;
          renderGameScenario();
        });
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
      // Soft neutral click — no spoiler sound until WORD debrief!
      window.soundFX.playTone(540, 0.06, 'sine', 0.035);
      renderGameScenario({ keepCanvas: true, skipCarMove: true });
      const delayMs = state.currentIdx >= state.queue.length - 1 ? 1100 : 850;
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
    const startKm = routeIdxToKm(state.queue[0].mapPos.routeIdx);
    const curKm = routeIdxToKm(state.queue[state.currentIdx].mapPos.routeIdx);
    const spanKm = Math.max(0.1, ROUTE_TOTAL_KM - startKm);

    $('stat-progress-val').textContent = `${state.currentIdx + 1} / ${total}`;
    $('stat-saved').hidden = !blind;
    $('stat-distance').hidden = !blind;
    $('stat-score').hidden = blind;
    $('stat-errors').hidden = blind;

    if (blind) {
      $('stat-saved-val').textContent = `${savedCount} / ${total}`;
      $('stat-distance-val').textContent = `${formatKm(Math.max(0, curKm - startKm))} / ${formatKm(spanKm)} km`;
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

    DATA.SCENARIOS.forEach((sc) => {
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
          <span class="tile-num">${String(sc.id).padStart(2, '0')} · ${sc.district}</span>
          <span class="tile-status">${statusLabel}</span>
        </div>
        <div class="tile-street">${sc.shortTitle}</div>
        <div class="tile-meta">${sc.street}</div>
      `;
      tile.addEventListener('click', () => {
        cancelTransitions();
        if (blind) {
          // During blind full-route run, keep route order unless reviewing answered stops
          const idxInQueue = state.queue.findIndex((q) => q.id === sc.id);
          if (idxInQueue < 0 || (!state.answers[sc.id] && idxInQueue > state.currentIdx)) {
            $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          state.currentIdx = idxInQueue;
        } else {
          if (!state.queue.some((q) => q.id === sc.id)) {
            state.routeVariant = 'full';
            state.queue = [...DATA.SCENARIOS];
            syncRouteButtons();
          }
          state.currentIdx = state.queue.findIndex((q) => q.id === sc.id);
        }
        renderGameScenario();
        $('game-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      grid.appendChild(tile);
    });
  }

  /* ---------- Results Modal (Detailed Deferred Debrief!) ---------- */
  function showResults() {
    stopTimer();
    cancelTransitions();
    const total = state.queue.length;
    const correctCount = state.queue.filter((s) => state.answers[s.id]?.correct).length;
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
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch (_) {}
    }
    updateBestScoreBanner();

    const badge = $('results-badge');
    badge.textContent = passed ? 'WYNIK POZYTYWNY · ZDANY' : 'WYNIK NEGATYWNY · DO POPRAWY';
    badge.className = `results-badge ${passed ? '' : 'is-fail'}`;

    $('results-title').textContent = state.mode === 'fullRoute'
      ? 'Arkusz całej trasy — WORD Elbląg'
      : 'Arkusz przebiegu trasy — Elbląg';

    $('results-summary').textContent = passed
      ? 'Gratulacje! Przejechałeś całą trasę do WORD Elbląg (ul. Skrzydlata 1). Poniżej znajdziesz kompletne odpowiedzi i przepisy PRD.'
      : critErrors > 0
        ? `Dojechałeś do WORD Elbląg! Niestety ${critErrors} błąd krytyczny przerwałby egzamin. Rozwiń poniższe pozycje, aby zobaczyć poprawne decyzje i przepisy.`
        : 'Zabrakło niewiele — poniżej masz komplet swoich decyzji porównanych z przepisami PRD.';

    $('res-score').textContent = `${correctCount} / ${total}`;
    $('res-percent').textContent = `${pct}%`;
    $('res-critical').textContent = String(critErrors);
    $('res-best').textContent = `${best}%`;

    // Category summary pills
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

    // Detailed expandable decision breakdown
    const bd = $('results-breakdown');
    bd.innerHTML = '';
    const wrongScenarios = [];

    state.queue.forEach((sc) => {
      const ans = state.answers[sc.id];
      const ok = Boolean(ans?.correct);
      if (!ok) wrongScenarios.push(sc);

      const item = document.createElement('div');
      item.className = `breakdown-item ${ok ? 'is-ok' : 'is-bad'}`;

      const chosenText = ans && ans.chosen >= 0
        ? `${LETTERS[ans.chosen]}. ${sc.options[ans.chosen]}`
        : 'Brak decyzji (czas minął)';
      const correctText = `${LETTERS[sc.correctIndex]}. ${sc.options[sc.correctIndex]}`;
      const tagLabel = ok ? '✓ OK' : (ans?.timedOut ? '⏱ Brak czasu' : (sc.critical ? '✕ Krytyczny' : '✕ Błąd'));

      item.innerHTML = `
        <button type="button" class="breakdown-item-head" aria-expanded="${!ok}">
          <div><strong>${sc.id}. ${sc.shortTitle}</strong> · <span style="color:var(--ink-muted)">${sc.street}</span></div>
          <span class="breakdown-tag ${ok ? 'is-ok' : 'is-bad'}">${tagLabel}</span>
        </button>
        <div class="breakdown-item-body" ${ok ? 'hidden' : ''}>
          <div class="bd-choice-line"><strong>Twoja decyzja:</strong> ${chosenText}</div>
          ${ok ? '' : `<div class="bd-choice-line" style="color:var(--green)"><strong>Poprawna decyzja:</strong> ${correctText}</div>`}
          <div class="bd-explanation">${sc.explanation}</div>
          <div class="bd-law">${sc.lawRef}</div>
          <button type="button" class="btn btn-outline btn-sm bd-review-btn">Obejrzyj sytuację na mapie →</button>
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
        wrongScenarios.forEach((s) => delete state.answers[s.id]);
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

  function syncRouteButtons() {
    $('route-full-btn').classList.toggle('is-active', state.routeVariant === 'full');
    $('route-full-btn').setAttribute('aria-selected', String(state.routeVariant === 'full'));
    $('route-short-btn').classList.toggle('is-active', state.routeVariant === 'short');
    $('route-short-btn').setAttribute('aria-selected', String(state.routeVariant === 'short'));
  }

  function resetGame(keepMode) {
    stopTimer();
    cancelTransitions();
    if (!keepMode) state.mode = 'fullRoute';
    state.queue = state.routeVariant === 'short'
      ? DATA.SCENARIOS.filter((s) => s.shortRoute)
      : [...DATA.SCENARIOS];
    state.currentIdx = 0;
    state.answers = {};
    state.routeReviewUnlocked = false;
    syncModeButtons();
    syncRouteButtons();
    renderGameScenario();
  }

  function startFullRouteMode() {
    state.mode = 'fullRoute';
    state.routeVariant = 'full';
    resetGame(true);
    $('gra').scrollIntoView({ behavior: 'smooth' });
  }

  $('btn-start-full-route').addEventListener('click', startFullRouteMode);

  $('btn-start-learn').addEventListener('click', () => {
    cancelTransitions();
    state.mode = 'learn';
    state.routeReviewUnlocked = false;
    syncModeButtons();
    renderGameScenario();
    $('gra').scrollIntoView({ behavior: 'smooth' });
  });

  $('btn-start-exam').addEventListener('click', () => {
    cancelTransitions();
    state.mode = 'exam';
    state.answers = {};
    state.currentIdx = 0;
    state.routeReviewUnlocked = false;
    syncModeButtons();
    renderGameScenario();
    $('gra').scrollIntoView({ behavior: 'smooth' });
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
    state.currentIdx = 0;
    state.routeReviewUnlocked = false;
    syncModeButtons();
    renderGameScenario();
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

  $('game-replay-btn').addEventListener('click', () => {
    if (!state.inTransit) gameEngine.replay();
  });
  $('game-pause-btn').addEventListener('click', () => {
    const paused = gameEngine.togglePause();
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

  // Stage View Controls (Satelita na żywo vs Symulacja 2.5D)
  $('stage-sat-btn').addEventListener('click', () => setStageView('satellite'));
  $('stage-2d-btn').addEventListener('click', () => setStageView('2d'));
  $('btn-sat-to-2d').addEventListener('click', () => setStageView('2d'));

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

  $('btn-back-to-vector').addEventListener('click', () => {
    $('map-vector-btn').click();
  });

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

    const sc = state.queue[state.currentIdx];
    if (!sc || state.inTransit) return;

    const key = e.key.toLowerCase();
    if (['1', '2', '3'].includes(key)) {
      const idx = Number(key) - 1;
      if (!state.answers[sc.id]) handleGameAnswer(sc, idx, false);
    } else if (['a', 'b', 'c'].includes(key)) {
      const idx = LETTERS.indexOf(key.toUpperCase());
      if (!state.answers[sc.id]) handleGameAnswer(sc, idx, false);
    } else if ((key === 'enter' || key === ' ') && state.answers[sc.id] && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      driveToNextStop();
    } else if (key === 'r') {
      gameEngine.replay();
    }
  });

  // Boot into full-route continuous drive on REAL satellite imagery
  updateBestScoreBanner();
  renderHero();
  syncModeButtons();
  syncRouteButtons();
  syncMapStyleButtons('satellite');
  mapRenderer.setMode('satellite');
  setStageView('satellite');
  renderGameScenario();
})();
