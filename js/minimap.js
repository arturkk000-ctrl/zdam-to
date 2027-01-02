/* ============================================================
   ZdamTo Elbląg — Generator mini-map SVG z danych OSM
   Używany na kartach wyboru trasy oraz w rogu okna gry.
   ============================================================ */

import { WORD_SCENE_CONTEXT } from '../data/routes.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

/**
 * Oblicza prostokąt ograniczający trasę z marginesem w metrach.
 */
function computeBounds(points, padRatio = 0.2) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const w = Math.max(80, maxX - minX);
  const h = Math.max(80, maxZ - minZ);
  const pad = Math.max(w, h) * padRatio;
  return {
    minX: minX - pad,
    maxX: maxX + pad,
    minZ: minZ - pad,
    maxZ: maxZ + pad
  };
}

/**
 * Rysuje mapę trasy wewnątrz elementu <svg>.
 * Opcje:
 *  - showCar: czy narysować znacznik pojazdu "L" z kierunkiem jazdy
 *  - carPos: { x, z, headingRad }
 *  - dark: ciemniejszy wariant do HUD w oknie gry
 *  - width / height: rozmiar wewnętrznego viewBox
 */
export function renderRouteSVG(svgEl, route, options = {}) {
  if (!svgEl || !route?.points?.length) return;

  const vw = options.width || 280;
  const vh = options.height || 170;
  const dark = Boolean(options.dark);
  const bounds = computeBounds(route.points, options.padRatio ?? 0.24);

  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;
  const scale = Math.min(vw / spanX, vh / spanZ);
  const offX = (vw - spanX * scale) / 2;
  const offY = (vh - spanZ * scale) / 2;

  const toX = (x) => (x - bounds.minX) * scale + offX;
  const toY = (z) => (z - bounds.minZ) * scale + offY;

  svgEl.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  svgEl.innerHTML = '';

  // Tło
  svgEl.appendChild(
    el('rect', {
      x: 0,
      y: 0,
      width: vw,
      height: vh,
      fill: dark ? '#1a2029' : '#f1efe9'
    })
  );

  // Delikatny kontekst okolicznych dróg z OSM
  if (WORD_SCENE_CONTEXT?.roads?.length) {
    const roadGroup = el('g', {
      stroke: dark ? 'rgba(255,255,255,0.14)' : '#d6d1c6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      fill: 'none'
    });
    for (const r of WORD_SCENE_CONTEXT.roads) {
      if (r.pts.length < 2) continue;
      const d = r.pts
        .map(([x, z], i) => `${i === 0 ? 'M' : 'L'}${toX(x).toFixed(1)},${toY(z).toFixed(1)}`)
        .join(' ');
      roadGroup.appendChild(el('path', { d, 'stroke-width': Math.max(1.2, r.w * scale * 0.6) }));
    }
    svgEl.appendChild(roadGroup);
  }

  // Główna linia trasy OSM
  const routeD = route.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.x).toFixed(1)},${toY(p.z).toFixed(1)}`)
    .join(' ');

  svgEl.appendChild(
    el('path', {
      d: routeD,
      fill: 'none',
      stroke: dark ? 'rgba(58, 134, 255, 0.28)' : 'rgba(24, 90, 179, 0.2)',
      'stroke-width': dark ? 8 : 7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );
  svgEl.appendChild(
    el('path', {
      d: routeD,
      fill: 'none',
      stroke: dark ? '#5aa0ff' : '#185ab3',
      'stroke-width': dark ? 3.2 : 3,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );

  // Obiekty potwierdzone w OSM (przejścia, mini-rondo, przejazd kolejowy)
  if (route.features?.length) {
    for (const f of route.features) {
      let color = '#e6a817';
      let r = 2.8;
      if (f.type === 'level_crossing') {
        color = '#d93025';
        r = 3.2;
      } else if (f.type === 'mini_roundabout') {
        color = '#2c8a4b';
        r = 3.8;
      }
      svgEl.appendChild(
        el('circle', {
          cx: toX(f.x).toFixed(1),
          cy: toY(f.z).toFixed(1),
          r,
          fill: color,
          stroke: dark ? '#11161d' : '#fff',
          'stroke-width': 1
        })
      );
    }
  }

  // Punkt końca trasy (jeśli różny od startu)
  const first = route.points[0];
  const last = route.points[route.points.length - 1];
  const endDist = Math.hypot(last.x - first.x, last.z - first.z);
  if (endDist > 25) {
    svgEl.appendChild(
      el('circle', {
        cx: toX(last.x).toFixed(1),
        cy: toY(last.z).toFixed(1),
        r: 4.5,
        fill: '#237a43',
        stroke: '#fff',
        'stroke-width': 1.5
      })
    );
  }

  // Punkt startowy WORD Elbląg
  svgEl.appendChild(
    el('circle', {
      cx: toX(first.x).toFixed(1),
      cy: toY(first.z).toFixed(1),
      r: 5,
      fill: '#c8561d',
      stroke: '#fff',
      'stroke-width': 1.6
    })
  );

  // Znacznik pojazdu egzaminacyjnego w oknie gry
  if (options.showCar) {
    const car = options.carPos || { x: first.x, z: first.z, headingRad: 0 };
    const cx = toX(car.x);
    const cy = toY(car.z);
    // Kierunek jazdy (dx = sin(h), dz = cos(h))
    const deg = (Math.atan2(Math.cos(car.headingRad), Math.sin(car.headingRad)) * 180) / Math.PI;
    const g = el('g', { transform: `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})` });

    // Stożek widzenia
    const cone = el('path', {
      d: 'M0,0 L16,-8 L16,8 Z',
      fill: 'rgba(90, 160, 255, 0.35)',
      transform: `rotate(${deg.toFixed(1)})`
    });
    g.appendChild(cone);

    g.appendChild(
      el('circle', {
        cx: 0,
        cy: 0,
        r: 5.5,
        fill: '#1868db',
        stroke: '#fff',
        'stroke-width': 2
      })
    );
    svgEl.appendChild(g);
  }
}

export function formatLength(meters) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2).replace('.', ',')} km`;
  }
  return `${Math.round(meters)} m`;
}
