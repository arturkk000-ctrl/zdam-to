/* ============================================================
   ZdamTo Elbląg — Real Satellite Imagery Loader & Drive Stage
   Uses free, no-key Esri World Imagery aerial orthophotos
   + clean native Polish street labels (zero watermarks!).
   OSM tab uses official OpenStreetMap tiles (no API key).
   ============================================================ */

(function (window) {
  'use strict';

  const TILES = {
    satellite: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      opts: {
        attribution: 'Zdjęcia: Esri, Vantor, Earthstar Geographics, GIS User Community',
        maxNativeZoom: 19,
        maxZoom: 20
      }
    },
    osm: {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      opts: {
        attribution: '&copy; OpenStreetMap contributors',
        maxNativeZoom: 19,
        maxZoom: 20
      }
    }
  };

  // Native Polish street & landmark labels rendered cleanly over aerial photos
  const SATELLITE_LABELS = [
    { lat: 54.15575, lng: 19.40175, text: 'al. Tysiąclecia (DW 500)' },
    { lat: 54.15418, lng: 19.40210, text: 'Activity Park' },
    { lat: 54.15322, lng: 19.40145, text: 'ul. Czerniakowska' },
    { lat: 54.15242, lng: 19.40165, text: 'ul. Zagonowa' },
    { lat: 54.15080, lng: 19.40215, text: 'Tory PKP' },
    { lat: 54.14930, lng: 19.40280, text: 'ul. Malborska' },
    { lat: 54.14948, lng: 19.40790, text: 'ul. Mielczarskiego' },
    { lat: 54.15058, lng: 19.41095, text: 'ul. Fredry' },
    { lat: 54.14978, lng: 19.41265, text: 'ul. Lotnicza 35' },
    { lat: 54.14765, lng: 19.41055, text: 'ul. Skrzydlata' }
  ];

  let leafletPromise = null;

  function loadLeafletOnce() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletPromise) return leafletPromise;

    leafletPromise = new Promise((resolve, reject) => {
      if (!document.getElementById('leaflet-css-cdn')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css-cdn';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;

      const timer = setTimeout(() => {
        leafletPromise = null;
        reject(new Error('Leaflet load timeout'));
      }, 7500);

      script.onload = () => {
        clearTimeout(timer);
        if (window.L) resolve(window.L);
        else reject(new Error('Leaflet missing after load'));
      };
      script.onerror = () => {
        clearTimeout(timer);
        leafletPromise = null;
        reject(new Error('Leaflet CDN unavailable'));
      };
      document.head.appendChild(script);
    });

    return leafletPromise;
  }

  function makeCarDivIcon(angleDeg) {
    return window.L.divIcon({
      className: 'sat-car-divicon',
      html: `
        <div class="sat-car-wrap" style="transform:rotate(${angleDeg}deg)">
          <div class="sat-car-glow"></div>
          <svg viewBox="0 0 36 58" width="34" height="54" aria-hidden="true">
            <rect x="6" y="4" width="24" height="50" rx="8" fill="rgba(0,0,0,0.38)"/>
            <rect x="4" y="2" width="24" height="50" rx="8" fill="#1d6ec9" stroke="#ffffff" stroke-width="2.2"/>
            <rect x="7.5" y="11" width="17" height="11" rx="3" fill="#233748"/>
            <rect x="8.5" y="36" width="15" height="7" rx="2" fill="#233748"/>
            <rect x="7" y="2" width="5" height="2.6" rx="1" fill="#fff6be"/>
            <rect x="20" y="2" width="5" height="2.6" rx="1" fill="#fff6be"/>
            <rect x="9" y="22" width="14" height="13" rx="2.5" fill="#165ab0" stroke="#ffffff" stroke-width="1.3"/>
            <text x="16" y="31.5" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="900" font-family="Plus Jakarta Sans, sans-serif">L</text>
          </svg>
        </div>
      `,
      iconSize: [34, 54],
      iconAnchor: [17, 27]
    });
  }

  function addStreetLabels(map, L) {
    SATELLITE_LABELS.forEach((lbl) => {
      const icon = L.divIcon({
        className: 'sat-street-label-wrap',
        html: `<span class="sat-street-label">${lbl.text}</span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      L.marker([lbl.lat, lbl.lng], { icon, interactive: false, zIndexOffset: 200 }).addTo(map);
    });
  }

  class SatelliteDriveStage {
    constructor(options) {
      this.container = options.container;
      this.mapEl = options.mapEl;
      this.fallbackEl = options.fallbackEl;
      this.onSpeedChange = options.onSpeedChange || function () {};
      this.onTileFailure = options.onTileFailure || function () {};

      this.data = window.ElblagData;
      this.map = null;
      this.loading = false;
      this.carMarker = null;
      this.drivenLine = null;
      this.outcomeRing = null;
      this.stopMarkers = {};
      this.animFrame = null;
      this.currentAngle = 170;
      this.pendingScenario = null;
      this.pendingOpts = null;
    }

    ensureReady() {
      if (this.map) {
        setTimeout(() => this.map.invalidateSize(), 60);
        return Promise.resolve(this.map);
      }
      if (this.loading) return Promise.resolve(null);
      this.loading = true;
      this.fallbackEl.hidden = true;

      return loadLeafletOnce()
        .then((L) => {
          if (this.map) return this.map;
          const map = L.map(this.mapEl, {
            zoomControl: false,
            attributionControl: true,
            dragging: true,
            scrollWheelZoom: false
          });

          const satLayer = L.tileLayer(TILES.satellite.url, TILES.satellite.opts);
          let errCount = 0;
          satLayer.on('tileerror', () => {
            errCount++;
            if (errCount >= 4) {
              this.fallbackEl.hidden = false;
              this.onTileFailure();
            }
          });
          satLayer.addTo(map);

          addStreetLabels(map, L);

          const coords = this.data.ROUTE_POLYLINE.map((p) => [p.lat, p.lng]);
          L.polyline(coords, {
            color: '#0e145c', weight: 10, opacity: 0.72, dashArray: '1 13', lineCap: 'round'
          }).addTo(map);
          L.polyline(coords, {
            color: '#5a6bff', weight: 5.5, opacity: 0.96, dashArray: '1 13', lineCap: 'round'
          }).addTo(map);

          this.drivenLine = L.polyline([], {
            color: '#f26a21', weight: 6, opacity: 0.9, lineCap: 'round', lineJoin: 'round'
          }).addTo(map);

          this.data.SCENARIOS.forEach((sc) => {
            const icon = L.divIcon({
              className: '',
              html: `<div class="sat-stop-pin" data-stop="${sc.id}">${sc.id}</div>`,
              iconSize: [24, 24],
              iconAnchor: [12, 12]
            });
            const m = L.marker([sc.mapPos.lat, sc.mapPos.lng], { icon }).addTo(map);
            m.bindTooltip(`${sc.id}. ${sc.shortTitle}`, { direction: 'top' });
            this.stopMarkers[sc.id] = m;
          });

          // WORD Elbląg badge anchored cleanly on the building east of ul. Skrzydlata (never covers car on road!)
          const wordIcon = L.divIcon({
            className: '',
            html: `<div class="sat-word-badge">WORD Elbląg · Skrzydlata 1</div>`,
            iconSize: [164, 24],
            iconAnchor: [0, 12]
          });
          L.marker([54.14726, 19.41122], { icon: wordIcon, interactive: false }).addTo(map);

          this.outcomeRing = L.circle([54.15568, 19.40156], {
            radius: 26,
            color: '#2d6a3e',
            fillColor: '#2d6a3e',
            fillOpacity: 0.25,
            weight: 3,
            opacity: 0
          }).addTo(map);

          const startPt = coords[0];
          this.carMarker = L.marker(startPt, {
            icon: makeCarDivIcon(this.currentAngle),
            zIndexOffset: 1000
          }).addTo(map);

          map.setView(startPt, 18, { animate: false });
          this.map = map;
          this.loading = false;

          if (this.pendingScenario) {
            this.focusScenario(this.pendingScenario, this.pendingOpts);
          }
          setTimeout(() => map.invalidateSize(), 120);
          return map;
        })
        .catch(() => {
          this.loading = false;
          this.fallbackEl.hidden = false;
          this.onTileFailure();
          return null;
        });
    }

    getTrailSlice(routeIdx, originIdx, extraLatLng) {
      const pts = this.data.ROUTE_POLYLINE;
      const last = pts.length - 1;
      const start = Math.max(0, Math.min(last, originIdx !== undefined ? originIdx : 0));
      const end = Math.max(0, Math.min(last, routeIdx));
      const slice = [];
      if (start <= end) {
        for (let i = start; i <= end; i++) slice.push([pts[i].lat, pts[i].lng]);
      } else {
        for (let i = start; i >= end; i--) slice.push([pts[i].lat, pts[i].lng]);
      }
      if (extraLatLng) slice.push(extraLatLng);
      return slice;
    }

    focusScenario(sc, opts) {
      this.pendingScenario = sc;
      this.pendingOpts = opts || {};
      if (!this.map) {
        this.ensureReady();
        return;
      }

      if (this.animFrame) {
        cancelAnimationFrame(this.animFrame);
        this.animFrame = null;
      }

      const o = opts || {};
      const originIdx = o.originRouteIdx !== undefined ? o.originRouteIdx : 0;
      const pts = this.data.ROUTE_POLYLINE;
      const idx = Math.max(0, Math.min(pts.length - 1, sc.mapPos.routeIdx || 0));
      const p = pts[idx];
      const stepDir = originIdx > idx ? -1 : 1;
      const neighborIdx = Math.max(0, Math.min(pts.length - 1, idx + stepDir));
      const pNext = neighborIdx !== idx ? pts[neighborIdx] : pts[Math.max(0, idx - stepDir)];
      if (pNext && (pNext.lat !== p.lat || pNext.lng !== p.lng)) {
        const dx = (pNext.lng - p.lng) * Math.cos((p.lat * Math.PI) / 180);
        const dy = -(pNext.lat - p.lat);
        this.currentAngle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      }

      this.carMarker.setLatLng([p.lat, p.lng]);
      this.carMarker.setIcon(makeCarDivIcon(this.currentAngle));

      const slice = this.getTrailSlice(idx, originIdx);
      this.drivenLine.setLatLngs(slice.length > 1 ? slice : []);

      this.outcomeRing.setStyle({ opacity: 0, fillOpacity: 0 });
      this.map.flyTo([p.lat, p.lng], 18.5, { duration: 0.75 });
      this.onSpeedChange(0);
    }

    updateStopColors(activeId, answersMap, hideResults) {
      if (!this.map) return;
      this.data.SCENARIOS.forEach((sc) => {
        const m = this.stopMarkers[sc.id];
        if (!m) return;
        const el = m.getElement()?.querySelector('.sat-stop-pin');
        if (!el) return;
        const ans = answersMap[sc.id];
        el.className = 'sat-stop-pin';
        if (sc.id === activeId) el.classList.add('is-active');
        else if (ans && hideResults) el.classList.add('is-saved');
        else if (ans && ans.correct) el.classList.add('is-correct');
        else if (ans && !ans.correct) el.classList.add('is-wrong');
      });
    }

    triggerOutcome(sc, isCorrect) {
      if (!this.map || !sc) return;
      const color = isCorrect ? '#2d6a3e' : '#d93025';
      this.outcomeRing.setLatLng([sc.mapPos.lat, sc.mapPos.lng]);
      this.outcomeRing.setStyle({
        color,
        fillColor: color,
        opacity: 0.95,
        fillOpacity: 0.28
      });
    }

    driveAlongRoute(fromIdx, toIdx, durationMs, onDone, originIdx) {
      if (!this.map) {
        if (onDone) onDone();
        return;
      }
      if (this.animFrame) cancelAnimationFrame(this.animFrame);

      const pts = this.data.ROUTE_POLYLINE;
      const sI = Math.max(0, Math.min(pts.length - 1, fromIdx));
      const eI = Math.max(0, Math.min(pts.length - 1, toIdx));
      const origI = originIdx !== undefined ? originIdx : (sI > eI ? pts.length - 1 : 0);
      const path = [];
      if (sI <= eI) {
        for (let i = sI; i <= eI; i++) path.push(pts[i]);
      } else {
        for (let i = sI; i >= eI; i--) path.push(pts[i]);
      }
      if (path.length < 2) {
        if (onDone) onDone();
        return;
      }

      const segLens = [];
      let total = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const l = Math.hypot(path[i + 1].lat - path[i].lat, (path[i + 1].lng - path[i].lng) * 0.585);
        segLens.push(l);
        total += l;
      }

      this.outcomeRing.setStyle({ opacity: 0, fillOpacity: 0 });
      const startTime = performance.now();
      const dur = durationMs || 2200;

      const step = (now) => {
        const t = Math.min(1, (now - startTime) / dur);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const speedKmh = Math.round(18 + Math.sin(t * Math.PI) * 30);
        this.onSpeedChange(speedKmh);

        const target = eased * total;
        let accum = 0;
        let segIdx = 0;
        while (segIdx < segLens.length - 1 && accum + segLens[segIdx] < target) {
          accum += segLens[segIdx];
          segIdx++;
        }
        const segL = Math.max(1e-7, segLens[segIdx]);
        const localT = Math.min(1, Math.max(0, (target - accum) / segL));
        const p0 = path[segIdx];
        const p1 = path[segIdx + 1];
        const lat = p0.lat + (p1.lat - p0.lat) * localT;
        const lng = p0.lng + (p1.lng - p0.lng) * localT;

        const dx = (p1.lng - p0.lng) * Math.cos((lat * Math.PI) / 180);
        const dy = -(p1.lat - p0.lat);
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        this.currentAngle = ang;

        this.carMarker.setLatLng([lat, lng]);
        this.carMarker.setIcon(makeCarDivIcon(ang));
        this.map.setView([lat, lng], 18, { animate: false });

        const curRouteIdx = sI <= eI ? sI + segIdx : sI - segIdx;
        const trail = this.getTrailSlice(curRouteIdx, origI, [lat, lng]);
        this.drivenLine.setLatLngs(trail);

        if (t < 1) {
          this.animFrame = requestAnimationFrame(step);
        } else {
          this.drivenLine.setLatLngs(this.getTrailSlice(eI, origI));
          this.animFrame = null;
          this.onSpeedChange(0);
          if (onDone) onDone();
        }
      };
      this.animFrame = requestAnimationFrame(step);
    }

    zoomIn() {
      this.map?.zoomIn();
    }

    zoomOut() {
      this.map?.zoomOut();
    }
  }

  window.ELBLAG_TILES = TILES;
  window.ELBLAG_SAT_LABELS = SATELLITE_LABELS;
  window.loadLeafletOnce = loadLeafletOnce;
  window.SatelliteDriveStage = SatelliteDriveStage;
})(window);
