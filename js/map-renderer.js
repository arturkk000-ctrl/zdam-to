/* ============================================================
   ZdamTo Elbląg — Interactive Google-Maps-Styled Route Map
   Default: faithful self-contained SVG recreation of image_2.png
   Optional toggle: real Leaflet + OpenStreetMap tiles (lazy load)
   ============================================================ */

(function (window) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    }
    if (typeof text === 'string') {
      node.textContent = text;
    }
    return node;
  }

  class ElblagMapRenderer {
    constructor(options) {
      this.svg = options.svg;
      this.viewport = options.viewport;
      this.vectorLayer = options.vectorLayer;
      this.osmLayer = options.osmLayer;
      this.osmContainer = options.osmContainer;
      this.osmFallback = options.osmFallback;
      this.onSelectScenario = options.onSelectScenario || function () {};

      this.data = window.ElblagData;
      this.zoom = 1;
      this.panX = 0;
      this.panY = 0;
      this.isDragging = false;
      this.dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

      this.mode = 'vector'; // 'vector' | 'osm'
      this.osmMap = null;
      this.osmLoading = false;
      this.osmCarMarker = null;
      this.osmStopMarkers = {};

      this.carEl = null;
      this.stopNodes = {};
      this.currentCarPos = { ...this.data.ROUTE_POLYLINE[0], angle: 82 };
      this.animFrame = null;

      this.buildVectorMap();
      this.bindInteractions();
    }

    buildVectorMap() {
      const svg = this.svg;
      svg.innerHTML = '';

      // Background canvas (clean Google Maps off-white)
      svg.appendChild(el('rect', { x: 0, y: 0, width: 760, height: 540, fill: '#f1f3f1' }));

      // Main zoomable/pannable group
      this.world = el('g', { id: 'map-world' });
      svg.appendChild(this.world);

      const g = this.world;

      // Parks / green areas (matching Google Maps screenshot)
      const parks = [
        'M205,155 L268,148 L272,215 L205,222 Z',
        'M325,138 L440,145 L455,215 L340,225 Z',
        'M210,335 L298,325 L302,380 L215,388 Z',
        'M540,210 L650,190 L690,265 L560,280 Z',
        'M520,380 L710,368 L740,510 L515,520 Z',
        'M150,415 L295,410 L300,520 L140,520 Z',
        'M36,36 L112,30 L118,165 L40,165 Z'
      ];
      parks.forEach((d, idx) => {
        g.appendChild(el('path', {
          d,
          fill: idx % 2 === 0 ? '#e3eedd' : '#e8f0e4',
          opacity: '0.85'
        }));
      });

      // Subtle city blocks / urban texture
      const blocks = [
        [152, 58, 72, 40], [238, 60, 56, 36], [310, 58, 64, 38],
        [435, 65, 92, 44], [545, 70, 82, 46], [648, 55, 84, 52],
        [135, 222, 65, 42], [135, 276, 70, 38], [326, 224, 72, 48],
        [420, 226, 86, 56], [516, 212, 74, 48], [608, 130, 84, 42],
        [338, 392, 92, 58], [442, 392, 52, 44], [344, 462, 118, 46],
        [562, 420, 72, 58], [656, 376, 74, 62], [120, 360, 84, 46]
      ];
      blocks.forEach(([x, y, w, h]) => {
        g.appendChild(el('rect', {
          x, y, width: w, height: h, rx: 4,
          fill: '#e6e8e6', opacity: '0.65'
        }));
      });

      // Rzeka Elbląg (left vertical river) + Kumiela/canals
      g.appendChild(el('path', {
        d: 'M72,0 C68,90 62,190 54,295 C47,390 42,465 36,540 L60,540 C66,465 72,390 78,295 C85,190 90,90 95,0 Z',
        fill: '#9ecdf2'
      }));
      g.appendChild(el('path', {
        d: 'M12,482 L270,455 L292,540',
        fill: 'none', stroke: '#9ecdf2', 'stroke-width': 11, 'stroke-linecap': 'round'
      }));
      g.appendChild(el('path', {
        d: 'M430,0 C455,38 505,46 565,58 C610,66 645,105 660,150',
        fill: 'none', stroke: '#9ecdf2', 'stroke-width': 4, opacity: '0.85'
      }));
      g.appendChild(el('text', {
        x: 64, y: 266, fill: '#3574a8', 'font-size': 10, 'font-weight': 600,
        transform: 'rotate(-85 64 266)', 'font-family': 'Plus Jakarta Sans, sans-serif'
      }, 'Rzeka Elbląg'));

      // Minor streets grid (clean white with soft outline)
      const minorStreets = [
        'M118,45 L220,45 L230,136',
        'M145,180 L215,155 L245,98',
        'M186,216 L286,212',
        'M215,256 L296,248',
        'M192,292 L302,286',
        'M178,342 L310,334',
        'M324,335 L520,322',
        'M312,374 L538,360 L660,350',
        'M445,280 L555,260 L645,230',
        'M500,168 L625,178 L725,192',
        'M525,212 L536,360',
        'M312,374 L320,520',
        'M320,478 L495,508',
        'M395,368 L412,520',
        'M536,360 L495,485 L476,540',
        'M220,168 L188,248 L152,322',
        'M56,238 L22,430',
        'M108,162 L138,160 L152,195',
        'M530,275 L542,355',
        'M612,300 L642,380 L672,495'
      ];
      minorStreets.forEach((d) => {
        g.appendChild(el('path', { d, fill: 'none', stroke: '#d8ddd9', 'stroke-width': 6.5, 'stroke-linecap': 'round' }));
        g.appendChild(el('path', { d, fill: 'none', stroke: '#ffffff', 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
      });

      // Railway line (matching horizontal rail curving past Elbląg station)
      const railPath = 'M0,510 Q140,468 232,372 Q305,310 420,308 Q545,305 642,322 Q705,335 760,358';
      g.appendChild(el('path', {
        d: railPath, fill: 'none', stroke: '#b8bec2', 'stroke-width': 4
      }));
      g.appendChild(el('path', {
        d: railPath, fill: 'none', stroke: '#7c858b', 'stroke-width': 4, 'stroke-dasharray': '2 9'
      }));
      // Secondary siding near station
      g.appendChild(el('path', {
        d: 'M460,315 Q560,318 665,332',
        fill: 'none', stroke: '#9aa2a7', 'stroke-width': 2.2, 'stroke-dasharray': '2 7'
      }));

      // Major Roads: DW 500, DW 503, DW 504
      const dw500 = 'M0,335 Q85,205 182,158 Q285,124 415,134 Q515,146 615,216 L760,312';
      const dw503 = 'M218,0 L216,144';
      const dw504 = 'M360,0 L358,128';
      const kilinskiego = 'M276,134 L304,300 L312,374';
      [dw503, dw504].forEach((d) => {
        g.appendChild(el('path', { d, fill: 'none', stroke: '#d2d6d3', 'stroke-width': 9 }));
        g.appendChild(el('path', { d, fill: 'none', stroke: '#e8ebed', 'stroke-width': 6.5 }));
      });
      g.appendChild(el('path', { d: kilinskiego, fill: 'none', stroke: '#d2d6d3', 'stroke-width': 8.5, 'stroke-linecap': 'round' }));
      g.appendChild(el('path', { d: kilinskiego, fill: 'none', stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round' }));

      g.appendChild(el('path', { d: dw500, fill: 'none', stroke: '#c7ccd0', 'stroke-width': 12.5, 'stroke-linecap': 'round' }));
      g.appendChild(el('path', { d: dw500, fill: 'none', stroke: '#e4e7ea', 'stroke-width': 9.5, 'stroke-linecap': 'round' }));

      // Yellow Polish road shields (500, 503, 504)
      const shields = [
        [208, 42, '503'], [348, 48, '504'],
        [152, 168, '500'], [304, 122, '500'],
        [458, 152, '500'], [662, 240, '500']
      ];
      shields.forEach(([x, y, num]) => {
        g.appendChild(el('rect', {
          x: x - 12, y: y - 7.5, width: 24, height: 15, rx: 3,
          fill: '#f7c948', stroke: '#a07910', 'stroke-width': 1
        }));
        g.appendChild(el('text', {
          x, y: y + 3.2, 'text-anchor': 'middle', fill: '#332908',
          'font-size': 8.2, 'font-weight': 800, 'font-family': 'Plus Jakarta Sans, sans-serif'
        }, num));
      });

      // District & Street Labels (matching Google Maps screenshot, spaced cleanly)
      const labels = [
        { x: 112, y: 44, text: 'STARE MIASTO', size: 10.2, weight: 700, fill: '#6c7278', spacing: 0.9 },
        { x: 244, y: 44, text: 'NOWE MIASTO', size: 8.6, weight: 700, fill: '#7a8086', spacing: 0.6 },
        { x: 230, y: 282, text: 'OSIEK', size: 10, weight: 700, fill: '#6c7278', spacing: 1.1 },
        { x: 356, y: 128, text: 'Elbląg', size: 13.5, weight: 700, fill: '#3c4043' },
        { x: 325, y: 492, text: 'WARSZAWSKIE', size: 8, weight: 700, fill: '#7a8086', spacing: 0.4 },
        { x: 325, y: 502, text: 'PRZEDMIEŚCIE', size: 8, weight: 700, fill: '#7a8086', spacing: 0.4 },

        // Street labels
        { x: 186, y: 204, text: 'Czerniakowska', size: 8.2, weight: 600, fill: '#687076' },
        { x: 214, y: 244, text: 'Zagonowa', size: 8.2, weight: 600, fill: '#687076' },
        { x: 408, y: 318, text: 'Fredry', size: 8.2, weight: 600, fill: '#687076' },
        { x: 549, y: 363, text: 'Lotnicza 35', size: 9.2, weight: 700, fill: '#202124' },
        { x: 392, y: 382, text: 'ul. Mielczarskiego', size: 7.4, weight: 600, fill: '#5f6368' },
        { x: 472, y: 478, text: 'Skrzydlata', size: 7.6, weight: 600, fill: '#687076', rot: -70 },
        { x: 304, y: 486, text: 'Malborska', size: 7.6, weight: 600, fill: '#687076', rot: -84 },
        { x: 522, y: 266, text: 'Lotnicza', size: 7.4, weight: 600, fill: '#687076', rot: 78 },
        { x: 572, y: 170, text: 'Ogrodowa', size: 7.5, weight: 600, fill: '#687076', rot: 14 },
        { x: 356, y: 488, text: 'Łódzka', size: 7.2, weight: 600, fill: '#757c82' }
      ];
      labels.forEach((l) => {
        const node = el('text', {
          x: l.x, y: l.y, fill: l.fill,
          'font-size': l.size, 'font-weight': l.weight,
          'letter-spacing': l.spacing || 0,
          'font-family': 'Plus Jakarta Sans, sans-serif'
        }, l.text);
        if (l.rot) node.setAttribute('transform', `rotate(${l.rot} ${l.x} ${l.y})`);
        g.appendChild(node);
      });

      // POI markers from image_2.png (clean spacing from route pins)
      const pois = [
        { x: 344, y: 186, color: '#9c4ed9', label: 'Activity Park', align: 'right' },
        { x: 422, y: 256, color: '#1a73e8', label: 'Merida Elbląg', align: 'right' },
        { x: 632, y: 318, color: '#5f6368', label: 'Elbląg PKP', align: 'top' },
        { x: 312, y: 410, color: '#607d8b', label: 'INPRO Forma', align: 'right' },
        { x: 642, y: 182, color: '#1a73e8', label: 'E.Leclerc', align: 'left' },
        { x: 242, y: 434, color: '#78909c', label: 'SHINY CAR', align: 'left' },
        { x: 112, y: 108, color: '#9c4ed9', label: 'Muzeum Arch.', align: 'left' },
        { x: 648, y: 66, color: '#d93025', label: 'Szpital Miejski', align: 'left' },
        { x: 696, y: 444, color: '#607d8b', label: 'AMiSN', align: 'left' }
      ];
      pois.forEach((p) => {
        g.appendChild(el('circle', { cx: p.x, cy: p.y, r: 5.5, fill: p.color, stroke: '#fff', 'stroke-width': 1.5 }));
        let tx = p.x + 9;
        let ty = p.y + 3;
        let anchor = 'start';
        if (p.align === 'left') {
          tx = p.x - 9;
          anchor = 'end';
        } else if (p.align === 'top') {
          tx = p.x;
          ty = p.y - 10;
          anchor = 'middle';
        }
        g.appendChild(el('text', {
          x: tx, y: ty, 'text-anchor': anchor,
          fill: p.color === '#d93025' ? '#a52219' : '#4a5560',
          'font-size': 7.8, 'font-weight': 700, 'font-family': 'Plus Jakarta Sans, sans-serif'
        }, p.label));
      });

      // Exact Purple/Blue Dotted Route Path (signature visual from image_2.png!)
      const polyPoints = this.data.ROUTE_POLYLINE;
      const dStr = polyPoints.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');

      // Outer faint glow / shadow
      g.appendChild(el('path', {
        d: dStr, fill: 'none', stroke: 'rgba(29,38,148,0.18)',
        'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }));
      // Dark indigo dashed circles edge (mimicking Google Maps dotted blue route)
      g.appendChild(el('path', {
        d: dStr, fill: 'none', stroke: '#19228f',
        'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        'stroke-dasharray': '0.1 13'
      }));
      // Bright blue-violet inner dots
      g.appendChild(el('path', {
        d: dStr, fill: 'none', stroke: '#3c4eff',
        'stroke-width': 5.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        'stroke-dasharray': '0.1 13'
      }));
      // Completed driven trail overlay (updates live during continuous drive)
      this.drivenTrailEl = el('path', {
        id: 'map-driven-trail',
        d: '', fill: 'none', stroke: '#c8561d',
        'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        opacity: '0.78'
      });
      g.appendChild(this.drivenTrailEl);

      // Floating Google Maps time/distance pill near final leg
      const badge = el('g', { transform: 'translate(544, 404)' });
      badge.appendChild(el('rect', {
        x: 0, y: 0, width: 76, height: 34, rx: 6,
        fill: '#2336c7', stroke: '#fff', 'stroke-width': 1.4
      }));
      badge.appendChild(el('text', {
        x: 38, y: 14, 'text-anchor': 'middle', fill: '#fff',
        'font-size': 9.2, 'font-weight': 800, 'font-family': 'Plus Jakarta Sans, sans-serif'
      }, '45 min*'));
      badge.appendChild(el('text', {
        x: 38, y: 26, 'text-anchor': 'middle', fill: '#dbe3ff',
        'font-size': 8.4, 'font-weight': 600, 'font-family': 'Plus Jakarta Sans, sans-serif'
      }, '3,3 km'));
      g.appendChild(badge);

      // 3 white junction dots from screenshot
      this.data.ROUTE_WHITE_NODES.forEach((n) => {
        g.appendChild(el('circle', {
          cx: n.x, cy: n.y, r: 6.5, fill: '#fff', stroke: '#19228f', 'stroke-width': 2
        }));
      });

      // Red Google Maps Pin for WORD Elbląg (Skrzydlata 1) — label placed cleanly to the left
      const wordPin = el('g', { transform: 'translate(505, 456)' });
      wordPin.appendChild(el('path', {
        d: 'M0,0 C-10,-14 -12,-24 -12,-29 A12,12 0 1,1 12,-29 C12,-24 10,-14 0,0 Z',
        fill: '#d93025', stroke: '#9f1e16', 'stroke-width': 1.4
      }));
      wordPin.appendChild(el('circle', { cx: 0, cy: -29, r: 4.5, fill: '#fff' }));
      wordPin.appendChild(el('rect', {
        x: -82, y: -38, width: 66, height: 18, rx: 4, fill: 'rgba(255,255,255,0.96)', stroke: '#e5b3ae'
      }));
      wordPin.appendChild(el('text', {
        x: -49, y: -26, 'text-anchor': 'middle', fill: '#b83227',
        'font-size': 7.5, 'font-weight': 800, 'font-family': 'Plus Jakarta Sans, sans-serif'
      }, 'WORD Elbląg'));
      g.appendChild(wordPin);

      // Interactive numbered Scenario markers
      this.stopsLayer = el('g', { id: 'map-stops-layer' });
      g.appendChild(this.stopsLayer);

      this.data.SCENARIOS.forEach((sc) => {
        const marker = el('g', {
          class: 'map-stop-marker',
          transform: `translate(${sc.mapPos.x}, ${sc.mapPos.y})`,
          'data-id': sc.id,
          role: 'button',
          tabindex: '0',
          'aria-label': `Przystanek ${sc.id}: ${sc.street}`
        });
        marker.appendChild(el('circle', {
          class: 'pin-pulse', cx: 0, cy: 0, r: 16, fill: '#c8561d', opacity: '0'
        }));
        marker.appendChild(el('circle', {
          class: 'pin-body', cx: 0, cy: 0, r: 10, fill: '#fff', stroke: '#2336c7', 'stroke-width': 2
        }));
        marker.appendChild(el('text', {
          class: 'pin-label', x: 0, y: 3.6, 'text-anchor': 'middle', fill: '#1e1c1a',
          'font-size': 9.2, 'font-weight': 800, 'font-family': 'Plus Jakarta Sans, sans-serif'
        }, String(sc.id)));

        marker.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onSelectScenario(sc.id);
        });
        marker.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.onSelectScenario(sc.id);
          }
        });

        this.stopsLayer.appendChild(marker);
        this.stopNodes[sc.id] = marker;
      });

      // Live Moving Kia Rio IV "L" Car Icon on Map
      this.carEl = el('g', { id: 'map-car-marker', transform: `translate(${this.currentCarPos.x}, ${this.currentCarPos.y})` });
      this.carEl.appendChild(el('circle', { r: 13, fill: 'rgba(200,86,29,0.22)' }));
      const body = el('g', { class: 'car-rot' });
      body.appendChild(el('rect', { x: -7, y: -11, width: 14, height: 22, rx: 4, fill: '#1d6ec9', stroke: '#fff', 'stroke-width': 2 }));
      body.appendChild(el('rect', { x: -4.5, y: -4, width: 9, height: 8, rx: 2, fill: '#fff' }));
      body.appendChild(el('text', {
        x: 0, y: 2.5, 'text-anchor': 'middle', fill: '#1d6ec9',
        'font-size': 6.6, 'font-weight': 900, 'font-family': 'Plus Jakarta Sans, sans-serif'
      }, 'L'));
      this.carEl.appendChild(body);
      g.appendChild(this.carEl);
    }

    getTrailSlice(routeIdx, originIdx, extraPoint) {
      const pts = this.data.ROUTE_POLYLINE;
      const last = pts.length - 1;
      const start = Math.max(0, Math.min(last, originIdx !== undefined ? originIdx : 0));
      const end = Math.max(0, Math.min(last, routeIdx));
      const slice = [];
      if (start <= end) {
        for (let i = start; i <= end; i++) slice.push(pts[i]);
      } else {
        for (let i = start; i >= end; i--) slice.push(pts[i]);
      }
      if (extraPoint) slice.push(extraPoint);
      return slice;
    }

    setDrivenTrailToRouteIdx(routeIdx, extraPoint, originIdx) {
      if (!this.drivenTrailEl) return;
      const slice = this.getTrailSlice(routeIdx, originIdx, extraPoint);
      if (slice.length < 2) {
        this.drivenTrailEl.setAttribute('d', '');
        return;
      }
      const d = slice.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      this.drivenTrailEl.setAttribute('d', d);
    }

    updateStopsState(activeId, answersMap, opts) {
      const o = opts || {};
      const hideResults = Boolean(o.hideResults);
      const skipCarMove = Boolean(o.skipCarMove);
      const originIdx = o.originRouteIdx !== undefined ? o.originRouteIdx : 0;

      this.data.SCENARIOS.forEach((sc) => {
        const node = this.stopNodes[sc.id];
        if (!node) return;
        const body = node.querySelector('.pin-body');
        const label = node.querySelector('.pin-label');
        const pulse = node.querySelector('.pin-pulse');

        const ans = answersMap[sc.id];
        const isActive = sc.id === activeId;

        if (isActive) {
          body.setAttribute('fill', '#c8561d');
          body.setAttribute('stroke', '#fff');
          body.setAttribute('r', '12');
          label.setAttribute('fill', '#fff');
          pulse.classList.add('is-pulsing');
          this.stopsLayer.appendChild(node);
        } else if (ans && hideResults) {
          // Neutral recorded marker during blind full-route drive
          body.setAttribute('fill', '#4f5b9e');
          body.setAttribute('stroke', '#fff');
          body.setAttribute('r', '10');
          label.setAttribute('fill', '#fff');
          pulse.classList.remove('is-pulsing');
        } else if (ans && ans.correct) {
          body.setAttribute('fill', '#2d6a3e');
          body.setAttribute('stroke', '#fff');
          body.setAttribute('r', '10');
          label.setAttribute('fill', '#fff');
          pulse.classList.remove('is-pulsing');
        } else if (ans && !ans.correct) {
          body.setAttribute('fill', '#b83227');
          body.setAttribute('stroke', '#fff');
          body.setAttribute('r', '10');
          label.setAttribute('fill', '#fff');
          pulse.classList.remove('is-pulsing');
        } else {
          body.setAttribute('fill', '#fff');
          body.setAttribute('stroke', '#2336c7');
          body.setAttribute('r', '9.5');
          label.setAttribute('fill', '#1e1c1a');
          pulse.classList.remove('is-pulsing');
        }
      });

      if (this.osmMap) {
        this.data.SCENARIOS.forEach((sc) => {
          const m = this.osmStopMarkers[sc.id];
          const pin = m?.getElement()?.querySelector('.sat-stop-pin');
          if (!pin) return;
          const ans = answersMap[sc.id];
          pin.className = 'sat-stop-pin sat-stop-sm';
          if (sc.id === activeId) pin.classList.add('is-active');
          else if (ans && hideResults) pin.classList.add('is-saved');
          else if (ans && ans.correct) pin.classList.add('is-correct');
          else if (ans && !ans.correct) pin.classList.add('is-wrong');
        });
      }

      const targetSc = this.data.SCENARIOS.find((s) => s.id === activeId);
      if (targetSc && !skipCarMove) {
        const tIdx = targetSc.mapPos.routeIdx || 0;
        this.setDrivenTrailToRouteIdx(tIdx, null, originIdx);
        this.animateCarTo(targetSc.mapPos);
        if (this.osmMap && this.osmCarMarker) {
          const slice = this.getTrailSlice(tIdx, originIdx).map((p) => [p.lat, p.lng]);
          this.osmDrivenLine?.setLatLngs(slice.length > 1 ? slice : []);
          this.osmCarMarker.setLatLng([targetSc.mapPos.lat, targetSc.mapPos.lng]);
          this.osmMap.panTo([targetSc.mapPos.lat, targetSc.mapPos.lng], { animate: true });
        }
      }
    }

    /**
     * Smoothly drive the Kia Rio IV marker segment-by-segment along ROUTE_POLYLINE
     */
    driveCarAlongRoute(fromIdx, toIdx, durationMs, onDone, originIdx) {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      const pts = this.data.ROUTE_POLYLINE;
      const startI = Math.max(0, Math.min(pts.length - 1, fromIdx));
      const endI = Math.max(0, Math.min(pts.length - 1, toIdx));
      const origI = originIdx !== undefined ? originIdx : (startI > endI ? pts.length - 1 : 0);

      const path = [];
      if (startI <= endI) {
        for (let i = startI; i <= endI; i++) path.push(pts[i]);
      } else {
        for (let i = startI; i >= endI; i--) path.push(pts[i]);
      }

      if (path.length < 2) {
        this.setDrivenTrailToRouteIdx(endI, null, origI);
        if (onDone) onDone();
        return;
      }

      // Compute cumulative segment lengths for constant-speed driving
      const segLens = [];
      let totalLen = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
        segLens.push(l);
        totalLen += l;
      }

      const carRot = this.carEl.querySelector('.car-rot');
      const dur = durationMs || 1800;
      const startTime = performance.now();

      const step = (now) => {
        const t = Math.min(1, (now - startTime) / dur);
        // Gentle ease-in-out like real acceleration & braking
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const targetDist = eased * totalLen;

        let accum = 0;
        let segIdx = 0;
        while (segIdx < segLens.length - 1 && accum + segLens[segIdx] < targetDist) {
          accum += segLens[segIdx];
          segIdx++;
        }

        const segL = Math.max(0.001, segLens[segIdx]);
        const localT = Math.min(1, Math.max(0, (targetDist - accum) / segL));
        const p0 = path[segIdx];
        const p1 = path[segIdx + 1];
        const cx = p0.x + (p1.x - p0.x) * localT;
        const cy = p0.y + (p1.y - p0.y) * localT;
        const clat = p0.lat + (p1.lat - p0.lat) * localT;
        const clng = p0.lng + (p1.lng - p0.lng) * localT;
        const angleDeg = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI + 90;

        this.currentCarPos.x = cx;
        this.currentCarPos.y = cy;
        this.carEl.setAttribute('transform', `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`);
        carRot.setAttribute('transform', `rotate(${angleDeg.toFixed(1)})`);

        const curRouteIdx = startI <= endI ? startI + segIdx : startI - segIdx;
        this.setDrivenTrailToRouteIdx(curRouteIdx, { x: cx, y: cy }, origI);
        if (this.osmDrivenLine) {
          const slice = this.getTrailSlice(curRouteIdx, origI).map((pt) => [pt.lat, pt.lng]);
          slice.push([clat, clng]);
          this.osmDrivenLine.setLatLngs(slice);
        }

        if (this.osmMap && this.osmCarMarker) {
          this.osmCarMarker.setLatLng([clat, clng]);
        }

        if (t < 1) {
          this.animFrame = requestAnimationFrame(step);
        } else {
          this.setDrivenTrailToRouteIdx(endI, null, origI);
          if (this.osmDrivenLine) {
            const slice = this.getTrailSlice(endI, origI).map((pt) => [pt.lat, pt.lng]);
            this.osmDrivenLine.setLatLngs(slice.length > 1 ? slice : []);
          }
          if (this.osmMap) {
            this.osmMap.panTo([pts[endI].lat, pts[endI].lng], { animate: true });
          }
          if (onDone) onDone();
        }
      };

      this.animFrame = requestAnimationFrame(step);
    }

    animateCarTo(targetPos) {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      const startX = this.currentCarPos.x;
      const startY = this.currentCarPos.y;
      const dx = targetPos.x - startX;
      const dy = targetPos.y - startY;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) {
        this.carEl.setAttribute('transform', `translate(${targetPos.x}, ${targetPos.y})`);
        return;
      }

      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      const carRot = this.carEl.querySelector('.car-rot');
      const duration = Math.min(900, Math.max(350, dist * 3.5));
      const startTime = performance.now();

      const step = (now) => {
        const p = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - p, 3);
        const cx = startX + dx * ease;
        const cy = startY + dy * ease;
        this.currentCarPos.x = cx;
        this.currentCarPos.y = cy;
        this.carEl.setAttribute('transform', `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`);
        carRot.setAttribute('transform', `rotate(${angleDeg.toFixed(1)})`);
        if (p < 1) {
          this.animFrame = requestAnimationFrame(step);
        }
      };
      this.animFrame = requestAnimationFrame(step);
    }

    applyTransform() {
      const cx = 380;
      const cy = 270;
      this.world.setAttribute(
        'transform',
        `translate(${cx + this.panX}, ${cy + this.panY}) scale(${this.zoom}) translate(${-cx}, ${-cy})`
      );
    }

    zoomBy(factor) {
      if (this.mode !== 'vector' && this.osmMap) {
        factor > 1 ? this.osmMap.zoomIn() : this.osmMap.zoomOut();
        return;
      }
      this.zoom = Math.max(0.85, Math.min(2.6, this.zoom * factor));
      this.applyTransform();
    }

    resetView() {
      if (this.mode !== 'vector' && this.osmMap) {
        const bounds = this.data.ROUTE_POLYLINE.map((p) => [p.lat, p.lng]);
        this.osmMap.fitBounds(bounds, { padding: [26, 26] });
        return;
      }
      this.zoom = 1;
      this.panX = 0;
      this.panY = 0;
      this.applyTransform();
    }

    setMode(mode) {
      this.mode = mode; // 'satellite' | 'osm' | 'vector'
      if (mode === 'vector') {
        this.vectorLayer.hidden = false;
        this.osmLayer.hidden = true;
      } else {
        this.vectorLayer.hidden = true;
        this.osmLayer.hidden = false;
        this.ensureOsmMap().then(() => {
          this.applyLeafletBasemap(mode);
        });
      }
    }

    applyLeafletBasemap(mode) {
      if (!this.osmMap || !this.baseLayers) return;
      const map = this.osmMap;
      if (mode === 'satellite') {
        if (map.hasLayer(this.baseLayers.osm)) map.removeLayer(this.baseLayers.osm);
        if (!map.hasLayer(this.baseLayers.sat)) this.baseLayers.sat.addTo(map);
      } else {
        if (map.hasLayer(this.baseLayers.sat)) map.removeLayer(this.baseLayers.sat);
        if (!map.hasLayer(this.baseLayers.osm)) this.baseLayers.osm.addTo(map);
      }
    }

    ensureOsmMap() {
      if (this.osmMap) {
        setTimeout(() => this.osmMap?.invalidateSize(), 100);
        return Promise.resolve(this.osmMap);
      }
      if (this.osmLoading) return Promise.resolve(null);
      this.osmLoading = true;
      this.osmFallback.hidden = true;

      return window.loadLeafletOnce()
        .then(() => {
          this.initLeaflet();
          return this.osmMap;
        })
        .catch(() => {
          this.osmLoading = false;
          this.osmFallback.hidden = false;
          return null;
        });
    }

    initLeaflet() {
      if (!window.L || this.osmMap) return;
      const L = window.L;
      const map = L.map(this.osmContainer, { zoomControl: false, attributionControl: true });

      const satLayer = L.tileLayer(window.ELBLAG_TILES.satellite.url, window.ELBLAG_TILES.satellite.opts);
      const osmLayer = L.tileLayer(window.ELBLAG_TILES.osm.url, window.ELBLAG_TILES.osm.opts);

      let tileErrors = 0;
      const onErr = () => {
        tileErrors++;
        if (tileErrors >= 6) {
          this.osmFallback.hidden = false;
        }
      };
      satLayer.on('tileerror', onErr);
      osmLayer.on('tileerror', onErr);

      this.baseLayers = { sat: satLayer, osm: osmLayer };
      this.osmMap = map;
      this.applyLeafletBasemap(this.mode === 'osm' ? 'osm' : 'satellite');

      const coords = this.data.ROUTE_POLYLINE.map((p) => [p.lat, p.lng]);
      L.polyline(coords, { color: '#0e145c', weight: 9, opacity: 0.72, dashArray: '1 12', lineCap: 'round' }).addTo(map);
      L.polyline(coords, { color: '#5a6bff', weight: 5, opacity: 0.96, dashArray: '1 12', lineCap: 'round' }).addTo(map);

      this.osmDrivenLine = L.polyline([], {
        color: '#f26a21', weight: 5, opacity: 0.88, lineCap: 'round', lineJoin: 'round'
      }).addTo(map);

      this.data.SCENARIOS.forEach((sc) => {
        const icon = L.divIcon({
          className: '',
          html: `<div class="sat-stop-pin sat-stop-sm" data-map-stop="${sc.id}">${sc.id}</div>`,
          iconSize: [21, 21],
          iconAnchor: [10.5, 10.5]
        });
        const m = L.marker([sc.mapPos.lat, sc.mapPos.lng], { icon }).addTo(map);
        m.bindTooltip(`${sc.id}. ${sc.shortTitle}`, { direction: 'top' });
        m.on('click', () => this.onSelectScenario(sc.id));
        this.osmStopMarkers[sc.id] = m;
      });

      const wordIcon = L.divIcon({
        className: '',
        html: `<div style="background:#d93025;color:#fff;font-size:10px;font-weight:800;padding:3px 7px;border-radius:999px;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28)">WORD Elbląg</div>`,
        iconSize: [80, 22],
        iconAnchor: [-10, 11]
      });
      L.marker([54.14716, 19.41099], { icon: wordIcon }).addTo(map);

      const carIcon = L.divIcon({
        className: '',
        html: `<div style="width:24px;height:24px;border-radius:50%;background:#1d6ec9;border:2.5px solid #fff;color:#fff;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.34)">L</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      this.osmCarMarker = L.marker([coords[0][0], coords[0][1]], { icon: carIcon, zIndexOffset: 900 }).addTo(map);

      map.fitBounds(coords, { paddingTopLeft: [34, 28], paddingBottomRight: [44, 54] });
      this.osmLoading = false;
      setTimeout(() => map.invalidateSize(), 150);
    }

    bindInteractions() {
      const vp = this.viewport;

      vp.addEventListener('pointerdown', (e) => {
        if (this.mode !== 'vector') return;
        if (e.target.closest('.map-stop-marker') || e.target.closest('button')) return;
        this.isDragging = true;
        this.dragStart = { x: e.clientX, y: e.clientY, panX: this.panX, panY: this.panY };
        vp.setPointerCapture(e.pointerId);
      });

      vp.addEventListener('pointermove', (e) => {
        if (!this.isDragging || this.mode !== 'vector') return;
        const rect = vp.getBoundingClientRect();
        const scaleX = 760 / rect.width;
        const scaleY = 540 / rect.height;
        this.panX = Math.max(-280, Math.min(280, this.dragStart.panX + (e.clientX - this.dragStart.x) * scaleX));
        this.panY = Math.max(-220, Math.min(220, this.dragStart.panY + (e.clientY - this.dragStart.y) * scaleY));
        this.applyTransform();
      });

      const endDrag = () => {
        this.isDragging = false;
      };
      vp.addEventListener('pointerup', endDrag);
      vp.addEventListener('pointercancel', endDrag);

      vp.addEventListener('wheel', (e) => {
        if (this.mode !== 'vector') return;
        e.preventDefault();
        this.zoomBy(e.deltaY < 0 ? 1.14 : 0.88);
      }, { passive: false });
    }
  }

  window.ElblagMapRenderer = ElblagMapRenderer;
})(window);
