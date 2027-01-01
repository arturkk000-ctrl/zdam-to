/* ============================================================
   ZdamTo Elbląg — 2.5D Top-Down HTML5 Canvas Road Simulator
   Draws crisp Retina street scenes inspired by WreszcieZdam
   with authentic Polish markings, Kia Rio IV "L" car, ZKM bus,
   PKP rail crossing, pedestrians, cyclist, and ball hazard.
   ============================================================ */

(function (window) {
  'use strict';

  const BASE_W = 640;
  const BASE_H = 400;

  // Color palette matching warm daylight editorial style
  const PAL = {
    grass: '#c4d8b3',
    grassAlt: '#b7ceaa',
    sidewalk: '#ebe4d8',
    sidewalkEdge: '#d4cab9',
    asphalt: '#5c5956',
    asphaltLight: '#686460',
    line: '#f2efe9',
    yellowDot: '#e8b948',
    shadow: 'rgba(28, 24, 20, 0.22)'
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  class RoadSceneEngine {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onSpeedChange = (opts && opts.onSpeedChange) || function () {};
      this.scenario = null;
      this.phase = 'approaching'; // 'approaching' | 'decision' | 'outcome' | 'transit'
      this.outcomeCorrect = null;
      this.transitData = null;
      this.onTransitComplete = null;
      this.paused = false;
      this.time = 0;
      this.phaseTime = 0;
      this.lastTick = 0;
      this.raf = null;
      this.blinkerTickAccum = 0;
      this.soundEnabled = false;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.startLoop();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, rect.width || BASE_W);
      const h = Math.max(180, rect.height || BASE_H);
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.scaleX = (w * dpr) / BASE_W;
      this.scaleY = (h * dpr) / BASE_H;
    }

    loadScenario(scenario) {
      this.scenario = scenario;
      this.transitData = null;
      this.onTransitComplete = null;
      this.phase = 'approaching';
      this.outcomeCorrect = null;
      this.phaseTime = 0;
      this.time = 0;
      this.paused = false;
      this.onSpeedChange(scenario.approachSpeed);
    }

    startTransit(fromScenario, toScenario, durationSec, distanceMeters, onComplete) {
      this.phase = 'transit';
      this.phaseTime = 0;
      this.paused = false;
      this.transitData = {
        from: fromScenario,
        to: toScenario,
        duration: durationSec || 2.2,
        distanceMeters: distanceMeters || 330
      };
      this.onTransitComplete = onComplete || null;
      this.onSpeedChange(44);
    }

    triggerOutcome(isCorrect) {
      this.phase = 'outcome';
      this.outcomeCorrect = isCorrect;
      this.phaseTime = 0;
    }

    replay() {
      if (this.scenario) {
        this.loadScenario(this.scenario);
      }
    }

    togglePause() {
      this.paused = !this.paused;
      return this.paused;
    }

    startLoop() {
      this.lastTick = performance.now();
      const frame = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
        this.lastTick = now;

        if (!this.paused) {
          this.time += dt;
          this.phaseTime += dt;
          if (this.phase === 'approaching' && this.phaseTime > 2.4) {
            this.phase = 'decision';
            this.phaseTime = 0;
          } else if (this.phase === 'transit' && this.transitData && this.phaseTime >= this.transitData.duration) {
            const cb = this.onTransitComplete;
            this.onTransitComplete = null;
            if (cb) cb();
          }
          if (this.scenario && this.soundEnabled) {
            const usesBlinker = ['turnRightPedestrian', 'greenArrow', 'parkingCrossing'].includes(this.scenario.sceneType);
            if (usesBlinker && this.phase !== 'outcome' && this.phase !== 'transit') {
              this.blinkerTickAccum += dt;
              if (this.blinkerTickAccum > 0.55) {
                this.blinkerTickAccum = 0;
                window.soundFX?.playBlinkerTick();
              }
            }
          }
        }

        this.render();
        this.raf = requestAnimationFrame(frame);
      };
      this.raf = requestAnimationFrame(frame);
    }

    destroy() {
      if (this.raf) cancelAnimationFrame(this.raf);
    }

    // ---------- Shared 2.5D Primitives ----------

    drawSidewalk(ctx, x, y, w, h, vertical) {
      ctx.fillStyle = PAL.sidewalk;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = PAL.sidewalkEdge;
      ctx.lineWidth = 1;
      const step = 28;
      ctx.beginPath();
      if (vertical) {
        for (let py = y; py <= y + h; py += step) {
          ctx.moveTo(x, py);
          ctx.lineTo(x + w, py);
        }
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w / 2, y + h);
      } else {
        for (let px = x; px <= x + w; px += step) {
          ctx.moveTo(px, y);
          ctx.lineTo(px, y + h);
        }
        ctx.moveTo(x, y + h / 2);
        ctx.lineTo(x + w, y + h / 2);
      }
      ctx.stroke();
    }

    drawTree(ctx, x, y, r) {
      const s = r || 22;
      // Soft ground shadow
      ctx.fillStyle = 'rgba(28, 34, 22, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 10, s * 0.96, s * 0.78, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Main foliage cluster
      ctx.fillStyle = '#4e7741';
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#629052';
      ctx.beginPath();
      ctx.arc(x - s * 0.2, y - s * 0.18, s * 0.76, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#79a868';
      ctx.beginPath();
      ctx.arc(x - s * 0.34, y - s * 0.32, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    drawStreetLight(ctx, x, y, dir) {
      const dx = dir === 'left' ? -36 : 36;
      // Shadow pole
      ctx.strokeStyle = 'rgba(25,25,22,0.18)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18, y - 24);
      ctx.stroke();

      // Actual pole
      ctx.strokeStyle = '#3b3c3f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y - 8);
      ctx.stroke();

      ctx.fillStyle = '#2d2e30';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#dce6ef';
      rr(ctx, x + dx - 5, y - 12, 10, 8, 3);
      ctx.fill();
      ctx.strokeStyle = '#5a5f66';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    drawManhole(ctx, x, y) {
      ctx.fillStyle = '#4e4b48';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#74706c';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    drawCrosswalk(ctx, x, y, width, height, horizontal) {
      ctx.fillStyle = PAL.line;
      if (horizontal) {
        const count = Math.floor(width / 22);
        for (let i = 0; i < count; i++) {
          ctx.fillRect(x + i * 22 + 3, y, 12, height);
        }
      } else {
        const count = Math.floor(height / 20);
        for (let i = 0; i < count; i++) {
          ctx.fillRect(x, y + i * 20 + 3, width, 11);
        }
      }
    }

    drawTriangleStrip(ctx, x, y, width) {
      ctx.fillStyle = PAL.line;
      for (let px = x + 6; px < x + width - 14; px += 20) {
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.lineTo(px + 14, y);
        ctx.lineTo(px + 7, y + 10);
        ctx.closePath();
        ctx.fill();
      }
    }

    drawYellowDots(ctx, pts) {
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 4.5);
      ctx.fillStyle = `rgba(236, 185, 62, ${0.55 + pulse * 0.4})`;
      for (let i = 0; i < pts.length; i++) {
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /**
     * Draw crisp rounded 2.5D top-down car
     * angle = 0 faces UP (-Y)
     */
    drawCar(ctx, x, y, angle, color, opts) {
      const o = opts || {};
      const w = o.w || 36;
      const h = o.h || 66;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Soft shadow
      ctx.fillStyle = 'rgba(20, 18, 16, 0.25)';
      rr(ctx, -w / 2 + 4, -h / 2 + 5, w, h, 10);
      ctx.fill();

      // Side mirrors
      ctx.fillStyle = color;
      rr(ctx, -w / 2 - 4, -h * 0.19, 5, 8, 2);
      ctx.fill();
      rr(ctx, w / 2 - 1, -h * 0.19, 5, 8, 2);
      ctx.fill();

      // Body
      ctx.fillStyle = color;
      rr(ctx, -w / 2, -h / 2, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Windshield
      ctx.fillStyle = '#2d3f4e';
      rr(ctx, -w / 2 + 4.5, -h * 0.28, w - 9, h * 0.22, 4);
      ctx.fill();
      // Glass shine
      ctx.fillStyle = 'rgba(210,235,255,0.34)';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 7, -h * 0.25);
      ctx.lineTo(-w / 2 + 15, -h * 0.25);
      ctx.lineTo(-w / 2 + 9, -h * 0.08);
      ctx.closePath();
      ctx.fill();

      // Rear window
      ctx.fillStyle = '#2d3f4e';
      rr(ctx, -w / 2 + 5.5, h * 0.21, w - 11, h * 0.14, 3);
      ctx.fill();

      // Roof panel
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      rr(ctx, -w / 2 + 5.5, -h * 0.04, w - 11, h * 0.24, 5);
      ctx.fill();

      // Headlights
      ctx.fillStyle = '#fff9d6';
      rr(ctx, -w / 2 + 4, -h / 2 + 1.5, 7, 3.5, 1.5);
      ctx.fill();
      rr(ctx, w / 2 - 11, -h / 2 + 1.5, 7, 3.5, 1.5);
      ctx.fill();

      // Brake lights
      ctx.fillStyle = o.braking ? '#ff2a1f' : '#9c1e18';
      rr(ctx, -w / 2 + 4, h / 2 - 4, 8, 3.2, 1.5);
      ctx.fill();
      rr(ctx, w / 2 - 12, h / 2 - 4, 8, 3.2, 1.5);
      ctx.fill();
      if (o.braking) {
        ctx.fillStyle = 'rgba(255, 50, 35, 0.32)';
        ctx.beginPath();
        ctx.arc(-w / 2 + 8, h / 2 + 2, 10, 0, Math.PI * 2);
        ctx.arc(w / 2 - 8, h / 2 + 2, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Turn signal blinkers
      const blinkOn = Math.floor(this.time * 2.2) % 2 === 0;
      if (o.blinkLeft && blinkOn) {
        ctx.fillStyle = '#ffab00';
        ctx.beginPath();
        ctx.arc(-w / 2 + 2, -h / 2 + 3, 5.5, 0, Math.PI * 2);
        ctx.arc(-w / 2 + 2, h / 2 - 3, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (o.blinkRight && blinkOn) {
        ctx.fillStyle = '#ffab00';
        ctx.beginPath();
        ctx.arc(w / 2 - 2, -h / 2 + 3, 5.5, 0, Math.PI * 2);
        ctx.arc(w / 2 - 2, h / 2 - 3, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // WORD Elbląg Kia Rio IV "L" Roof Sign
      if (o.isExamL) {
        ctx.fillStyle = '#2072d6';
        rr(ctx, -9, -1, 18, 16, 3.5);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('L', 0, 7.5);
      }

      ctx.restore();
    }

    drawBusZKM(ctx, x, y, angle, blinkLeft) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.fillStyle = 'rgba(20,18,16,0.24)';
      rr(ctx, -20, -68, 46, 138, 9);
      ctx.fill();

      // ZKM Elbląg cream-white/green/yellow livery
      ctx.fillStyle = '#f6f6f0';
      rr(ctx, -23, -72, 46, 140, 8);
      ctx.fill();
      ctx.strokeStyle = '#2d6a3e';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Green roof AC units
      ctx.fillStyle = '#2d6a3e';
      rr(ctx, -15, -36, 30, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#f2c94c';
      rr(ctx, -15, 2, 30, 26, 4);
      ctx.fill();
      ctx.fillStyle = '#2d3f4e';
      rr(ctx, -19, -70, 38, 10, 3);
      ctx.fill();

      ctx.fillStyle = '#1e1c1a';
      ctx.font = '800 9.5px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ZKM 13', 0, 18);

      const blinkOn = Math.floor(this.time * 2.2) % 2 === 0;
      if (blinkLeft && blinkOn) {
        ctx.fillStyle = '#ffab00';
        ctx.beginPath();
        ctx.arc(-23, -60, 7, 0, Math.PI * 2);
        ctx.arc(-23, 56, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawPedestrian(ctx, x, y, highlightColor, walking) {
      if (highlightColor) {
        const pulse = 1 + 0.14 * Math.sin(this.time * 5);
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = 2.6;
        ctx.fillStyle = highlightColor === '#f2b82e' ? 'rgba(242,184,46,0.22)' : 'rgba(184,50,39,0.2)';
        ctx.beginPath();
        ctx.arc(x, y, 22 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const bob = walking ? Math.sin(this.time * 9) * 2.2 : 0;
      ctx.fillStyle = PAL.shadow;
      ctx.beginPath();
      ctx.ellipse(x + 4, y + 6, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shoulders/jacket
      ctx.fillStyle = '#2f65a7';
      rr(ctx, x - 9, y - 4 + bob * 0.3, 18, 13, 6);
      ctx.fill();
      // Head
      ctx.fillStyle = '#ecc8a6';
      ctx.beginPath();
      ctx.arc(x, y - 2 + bob * 0.3, 6.5, 0, Math.PI * 2);
      ctx.fill();
      // Hair
      ctx.fillStyle = '#403229';
      ctx.beginPath();
      ctx.arc(x, y - 4 + bob * 0.3, 6.2, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    drawCyclist(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = '#24292e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      // Handlebars
      ctx.beginPath();
      ctx.moveTo(10, -10);
      ctx.lineTo(10, 10);
      ctx.stroke();
      // Rider
      ctx.fillStyle = '#d9534f';
      rr(ctx, -10, -8, 16, 16, 6);
      ctx.fill();
      // Helmet
      ctx.fillStyle = '#f5f5f5';
      ctx.beginPath();
      ctx.arc(2, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    drawHazardRing(ctx, x, y, r, color) {
      const p = 1 + 0.14 * Math.sin(this.time * 6);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(x, y, r * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // ---------- Main Render Dispatcher ----------

    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.scaleX, this.scaleY);

      if (this.phase === 'transit' && this.transitData) {
        this.renderTransit(ctx);
        ctx.restore();
        return;
      }

      if (!this.scenario) {
        ctx.fillStyle = PAL.grass;
        ctx.fillRect(0, 0, BASE_W, BASE_H);
        ctx.restore();
        return;
      }

      const type = this.scenario.sceneType;
      switch (type) {
        case 'ballHazard':
          this.renderBallHazard(ctx);
          break;
        case 'turnRightPedestrian':
          this.renderTurnRightPedestrian(ctx);
          break;
        case 'equalIntersection':
          this.renderEqualIntersection(ctx);
          break;
        case 'busMerging':
          this.renderBusMerging(ctx);
          break;
        case 'railCrossing':
          this.renderRailCrossing(ctx);
          break;
        case 'stopSign':
          this.renderStopSign(ctx);
          break;
        case 'doubleLineCyclist':
          this.renderDoubleLineCyclist(ctx);
          break;
        case 'parkingCrossing':
          this.renderParkingCrossing(ctx);
          break;
        case 'greenArrow':
          this.renderGreenArrow(ctx);
          break;
        case 'wordEntrance':
          this.renderWordEntrance(ctx);
          break;
        default:
          this.renderBallHazard(ctx);
      }

      ctx.restore();
    }

    // 0. Smooth continuous street driving animation between Elbląg route stops
    renderTransit(ctx) {
      const td = this.transitData;
      const progress = Math.min(1, this.phaseTime / Math.max(0.4, td.duration));
      const speedCurve = Math.sin(progress * Math.PI); // gentle accel -> cruise -> decel
      const kmh = Math.round(22 + speedCurve * 26);
      this.onSpeedChange(kmh);

      const scrollSpeed = 240 + speedCurve * 220;
      const scroll = (this.phaseTime * scrollSpeed) % 480;
      const dashScroll = (this.phaseTime * scrollSpeed) % 64;

      // Grass verges
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // Scrolling residential blocks / lawns silhouette
      for (let i = -1; i < 4; i++) {
        const by = (i * 210 + scroll * 0.9) % 720 - 160;
        ctx.fillStyle = PAL.grassAlt;
        ctx.fillRect(0, by, 130, 88);
        ctx.fillRect(510, by + 54, 130, 88);
        ctx.fillStyle = '#e5dacd';
        rr(ctx, 18, by + 16, 78, 54, 8); ctx.fill();
        ctx.fillStyle = '#d6c8b6';
        rr(ctx, 542, by + 70, 82, 56, 8); ctx.fill();
      }

      // Scrolling sidewalks
      ctx.fillStyle = PAL.sidewalk;
      ctx.fillRect(128, 0, 42, BASE_H);
      ctx.fillRect(470, 0, 42, BASE_H);
      ctx.strokeStyle = PAL.sidewalkEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let py = (scroll % 32) - 32; py < BASE_H + 32; py += 32) {
        ctx.moveTo(128, py); ctx.lineTo(170, py);
        ctx.moveTo(470, py); ctx.lineTo(512, py);
      }
      ctx.stroke();

      // Asphalt carriageway
      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(170, 0, 300, BASE_H);

      // Solid edge lines
      ctx.fillStyle = 'rgba(242,239,233,0.75)';
      ctx.fillRect(176, 0, 3.5, BASE_H);
      ctx.fillRect(460.5, 0, 3.5, BASE_H);

      // Scrolling center dashed line
      ctx.fillStyle = PAL.line;
      for (let ly = dashScroll - 64; ly < BASE_H + 64; ly += 64) {
        ctx.fillRect(318, ly, 4.5, 32);
      }

      // Subtle scrolling trees & streetlights
      for (let i = -1; i < 4; i++) {
        const ty = (i * 180 + scroll) % 620 - 110;
        this.drawTree(ctx, 84, ty, 24);
        this.drawTree(ctx, 558, (ty + 90) % 620 - 110, 25);
        this.drawStreetLight(ctx, 144, (ty + 45) % 620 - 110, 'right');
      }

      // Passing oncoming traffic in left lane
      const oncY = ((this.phaseTime * (scrollSpeed + 140)) % 560) - 90;
      this.drawCar(ctx, 244, oncY, Math.PI, '#cfd4da');

      // Subtle yellow guiding dots ahead of the L-car
      this.drawYellowDots(ctx, [
        [390, 232], [390, 200], [390, 168], [390, 136], [390, 104]
      ]);

      // Headlight beam cones
      ctx.fillStyle = 'rgba(255, 249, 214, 0.14)';
      ctx.beginPath();
      ctx.moveTo(374, 260);
      ctx.lineTo(352, 170);
      ctx.lineTo(428, 170);
      ctx.lineTo(406, 260);
      ctx.closePath();
      ctx.fill();

      // Player's Kia Rio IV "L" cruising smoothly with subtle sway
      const sway = Math.sin(this.phaseTime * 3.1) * 2.2;
      const blinkRight = progress > 0.72 && td.to && ['turnRightPedestrian', 'greenArrow', 'stopSign', 'parkingCrossing'].includes(td.to.sceneType);
      this.drawCar(ctx, 390 + sway, 294, Math.cos(this.phaseTime * 3.1) * 0.015, '#1f78d1', {
        isExamL: true,
        blinkRight,
        braking: progress > 0.85
      });

      // Clean floating navigation strip near bottom of scene
      const remainingM = Math.max(0, Math.round(td.distanceMeters * (1 - progress)));
      const nextLabel = td.to ? `${td.to.district} · ${td.to.shortTitle}` : 'WORD Elbląg';
      ctx.fillStyle = 'rgba(24, 28, 56, 0.86)';
      rr(ctx, 140, 344, 360, 40, 20);
      ctx.fill();
      ctx.fillStyle = '#dbe3ff';
      ctx.font = '700 10.5px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`JEDZIESZ DO: ${nextLabel}  ·  ${remainingM} m`, 320, 368);
    }

    // 1. Signature WreszcieZdam-style scene: Activity Park rolling ball!
    renderBallHazard(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // Sidewalks left & right
      this.drawSidewalk(ctx, 118, 0, 42, BASE_H, true);
      this.drawSidewalk(ctx, 476, 0, 44, BASE_H, true);

      // Main asphalt + right parking bay
      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(160, 0, 210, BASE_H);
      ctx.fillStyle = PAL.asphaltLight;
      ctx.fillRect(370, 0, 106, BASE_H);

      // Road edge lines + parking stalls
      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(370, 0);
      ctx.lineTo(370, BASE_H);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let y = 38; y < BASE_H; y += 54) {
        ctx.strokeStyle = PAL.line;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(374, y);
        ctx.lineTo(472, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Speed hump / zigzag crossing marker
      this.drawTriangleStrip(ctx, 212, 178, 152);
      this.drawTriangleStrip(ctx, 212, 198, 152);
      this.drawManhole(ctx, 260, 56);

      // Yellow recommended dots
      this.drawYellowDots(ctx, [
        [324, 300], [324, 272], [324, 244], [324, 216], [324, 188], [324, 152], [324, 118], [324, 84], [324, 52]
      ]);

      // Parked cars on the right (matching reference image palette)
      this.drawCar(ctx, 424, 62, -Math.PI / 2, '#cf2a24', { h: 64, w: 34 });
      this.drawCar(ctx, 424, 116, -Math.PI / 2 + 0.08, '#d9dfe6', { h: 64, w: 34 });
      this.drawCar(ctx, 424, 168, -Math.PI / 2 - 0.04, '#f0d424', { h: 64, w: 34 });
      this.drawCar(ctx, 424, 268, -Math.PI / 2 + 0.05, '#2b8a44', { h: 64, w: 34 });
      this.drawCar(ctx, 424, 322, -Math.PI / 2, '#c82822', { h: 64, w: 34 });
      this.drawCar(ctx, 424, 376, -Math.PI / 2 + 0.1, '#d7dde3', { h: 64, w: 34 });

      // Oncoming car in left lane
      const oncY = (this.time * 42) % 440 - 30;
      this.drawCar(ctx, 206, oncY > 170 && this.phase !== 'outcome' ? 170 : oncY, Math.PI, '#cfd4da');
      this.drawCar(ctx, 206, 368, Math.PI, '#ebc921');

      // Ball rolling out between yellow and green cars!
      const ballProg = this.phase === 'approaching'
        ? Math.min(1, Math.max(0, (this.phaseTime - 0.3) / 1.5))
        : 1;
      const ballX = 398 - ballProg * 165;
      const ballY = 224 + Math.sin(ballProg * 6) * 2;
      ctx.fillStyle = PAL.shadow;
      ctx.beginPath();
      ctx.ellipse(ballX + 3, ballY + 5, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cf2e22';
      ctx.beginPath();
      ctx.arc(ballX, ballY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ballX - 2, ballY - 2, 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (this.phase === 'decision' || (this.phase === 'outcome' && !this.outcomeCorrect)) {
        this.drawHazardRing(ctx, ballX, ballY, 16, this.outcomeCorrect === false ? '#b83227' : '#f0b429');
      }

      // Pedestrian on right sidewalk with glowing ring (from reference!)
      this.drawPedestrian(ctx, 496, 232, '#f2b82e', false);

      // Child running toward road in outcome!
      if (this.phase === 'outcome') {
        const kidT = Math.min(1, this.phaseTime / 1.6);
        const kidX = 468 - kidT * 110;
        this.drawPedestrian(ctx, kidX, 224, this.outcomeCorrect ? '#2d6a3e' : '#b83227', true);
      }

      // Player's Kia Rio IV "L" Car
      let carY = 310;
      let carX = 324;
      let braking = false;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        carY = 385 - p * 85;
        this.onSpeedChange(Math.round(30 - p * 14));
      } else if (this.phase === 'decision') {
        carY = 300;
        braking = true;
        this.onSpeedChange(12);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 1.8);
        if (this.outcomeCorrect) {
          carY = 300 - p * 26;
          braking = true;
          this.onSpeedChange(0);
        } else {
          carX = 324 - Math.sin(p * Math.PI) * 32;
          carY = 300 - p * 90;
          braking = true;
          this.onSpeedChange(22);
        }
      }
      this.drawCar(ctx, carX, carY, 0, '#1f78d1', { isExamL: true, braking });

      // Environment framing
      this.drawTree(ctx, 64, 72, 26);
      this.drawTree(ctx, 56, 252, 24);
      this.drawTree(ctx, 578, 86, 26);
      this.drawTree(ctx, 572, 290, 24);
      this.drawStreetLight(ctx, 138, 304, 'right');
      this.drawStreetLight(ctx, 496, 178, 'left');
    }

    // 2. DW 500 -> Kilińskiego right turn with pedestrian crossing
    renderTurnRightPedestrian(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // Horizontal DW 500 + Vertical Kilińskiego
      this.drawSidewalk(ctx, 0, 88, BASE_W, 24, false);
      this.drawSidewalk(ctx, 0, 272, BASE_W, 24, false);
      this.drawSidewalk(ctx, 224, 272, 24, 130, true);
      this.drawSidewalk(ctx, 404, 272, 24, 130, true);

      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(0, 112, BASE_W, 160);
      ctx.fillRect(248, 250, 156, 160);

      // Center markings DW 500
      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.moveTo(0, 192);
      ctx.lineTo(240, 192);
      ctx.moveTo(412, 192);
      ctx.lineTo(BASE_W, 192);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crosswalk on Kilińskiego
      this.drawCrosswalk(ctx, 256, 286, 140, 32, true);

      // Yellow path turning right onto Kilińskiego
      this.drawYellowDots(ctx, [
        [150, 232], [190, 232], [232, 232], [268, 242], [286, 266], [286, 305], [286, 344]
      ]);

      // Pedestrian waiting & crossing
      const pedProgress = this.phase === 'outcome' && this.outcomeCorrect
        ? Math.min(1, this.phaseTime / 1.8)
        : (Math.sin(this.time * 2) * 0.05 + 0.06);
      const pedX = 258 + pedProgress * 116;
      this.drawPedestrian(ctx, pedX, 300, this.outcomeCorrect ? '#2d6a3e' : '#f2b82e', this.phase === 'outcome' && this.outcomeCorrect);

      // Oncoming car wanting to turn left into Kilińskiego
      const oncProg = this.phase === 'approaching' ? Math.min(1, this.phaseTime / 2.2) : 1;
      this.drawCar(ctx, 510 - oncProg * 140, 152, -Math.PI / 2, '#d5dade', { blinkLeft: true, braking: true });

      // Player's L-car turning right
      let x = 92, y = 232, ang = Math.PI / 2, braking = false;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        x = 80 + p * 165;
        this.onSpeedChange(Math.round(32 - p * 18));
      } else if (this.phase === 'decision') {
        x = 245; y = 232; ang = Math.PI / 2 + 0.35; braking = true;
        this.onSpeedChange(8);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          x = 245 + Math.min(1, p * 1.4) * 40;
          y = 232 + Math.min(1, p * 1.2) * 32;
          ang = Math.PI / 2 + Math.min(1, p * 1.5) * 1.22;
          braking = p < 0.7;
          this.onSpeedChange(braking ? 0 : 14);
        } else {
          x = 245 + p * 42;
          y = 232 + p * 75;
          ang = Math.PI;
          braking = true;
          this.drawHazardRing(ctx, pedX, 300, 26, '#b83227');
          this.onSpeedChange(24);
        }
      }
      this.drawCar(ctx, x, y, ang, '#1f78d1', { isExamL: true, blinkRight: true, braking });

      this.drawTree(ctx, 64, 48, 24);
      this.drawTree(ctx, 566, 46, 26);
      this.drawTree(ctx, 130, 344, 28);
      this.drawTree(ctx, 520, 348, 28);
    }

    // 3. Equal unmarked intersection (ul. Czerniakowska)
    renderEqualIntersection(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // Cross sidewalks
      this.drawSidewalk(ctx, 218, 0, 204, BASE_H, true);
      this.drawSidewalk(ctx, 0, 126, BASE_W, 152, false);

      // Roads
      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(242, 0, 156, BASE_H);
      ctx.fillRect(0, 150, BASE_W, 104);

      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(320, 0); ctx.lineTo(320, 138);
      ctx.moveTo(320, 264); ctx.lineTo(320, BASE_H);
      ctx.moveTo(0, 202); ctx.lineTo(228, 202);
      ctx.moveTo(412, 202); ctx.lineTo(BASE_W, 202);
      ctx.stroke();
      ctx.setLineDash([]);

      this.drawYellowDots(ctx, [[358, 330], [358, 286], [358, 232], [358, 178], [358, 120]]);

      // Yellow car coming from the RIGHT!
      let yx = 560, yy = 176;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        yx = 580 - p * 145;
      } else if (this.phase === 'decision') {
        yx = 435;
        this.drawHazardRing(ctx, yx, yy, 42, '#f0b429');
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          yx = 435 - p * 310;
        } else {
          yx = 435 - p * 100;
          this.drawHazardRing(ctx, 358, 202, 46, '#b83227');
        }
      }
      this.drawCar(ctx, yx, yy, -Math.PI / 2, '#f2cf24');

      // Player's L-car
      let py = 340, braking = false;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        py = 370 - p * 75;
        this.onSpeedChange(Math.round(25 - p * 12));
      } else if (this.phase === 'decision') {
        py = 295; braking = true; this.onSpeedChange(0);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          py = p > 0.55 ? 295 - (p - 0.55) * 280 : 295;
          braking = p <= 0.55;
          this.onSpeedChange(braking ? 0 : 20);
        } else {
          py = 295 - p * 105;
          braking = false;
          this.onSpeedChange(28);
        }
      }
      this.drawCar(ctx, 358, py, 0, '#1f78d1', { isExamL: true, braking });

      this.drawTree(ctx, 90, 62, 28);
      this.drawTree(ctx, 540, 62, 26);
      this.drawTree(ctx, 108, 344, 28);
      this.drawTree(ctx, 536, 338, 28);
    }

    // 4. ZKM Elbląg bus departing stop (ul. Zagonowa)
    renderBusMerging(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      this.drawSidewalk(ctx, 130, 0, 38, BASE_H, true);
      this.drawSidewalk(ctx, 466, 0, 48, BASE_H, true);

      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(168, 0, 298, BASE_H);

      // Bus bay pocket
      ctx.fillStyle = '#6c6864';
      ctx.fillRect(408, 70, 58, 210);
      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(286, 0); ctx.lineTo(286, BASE_H);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bus Stop shelter on right sidewalk
      ctx.fillStyle = '#175fa8';
      rr(ctx, 476, 118, 26, 74, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(480, 126, 18, 58);

      // ZKM Bus
      let bx = 428, by = 188, bang = 0;
      if (this.phase === 'outcome' && this.outcomeCorrect) {
        const p = Math.min(1, this.phaseTime / 2.2);
        bx = 428 - Math.min(1, p * 1.4) * 62;
        by = 188 - p * 130;
        bang = p < 0.65 ? -0.22 * Math.sin(p * 3.8) : 0;
      }
      this.drawBusZKM(ctx, bx, by, bang, this.phase !== 'outcome' || this.outcomeCorrect);

      this.drawYellowDots(ctx, [[358, 340], [358, 296], [358, 250], [358, 190], [358, 130]]);

      // Player L-car
      let py = 330, braking = false;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        py = 385 - p * 65;
        this.onSpeedChange(Math.round(34 - p * 18));
      } else if (this.phase === 'decision') {
        py = 320; braking = true; this.onSpeedChange(10);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          py = 320 - p * 44; braking = true; this.onSpeedChange(4);
        } else {
          py = 320 - p * 195; braking = false;
          this.drawHazardRing(ctx, bx - 22, by, 48, '#b83227');
          this.onSpeedChange(42);
        }
      }
      this.drawCar(ctx, 358, py, 0, '#1f78d1', { isExamL: true, braking });

      this.drawTree(ctx, 64, 92, 26);
      this.drawTree(ctx, 62, 300, 24);
      this.drawTree(ctx, 578, 86, 26);
      this.drawTree(ctx, 580, 312, 24);
    }

    // 5. Railway crossing with flashing red lights & lifting gates
    renderRailCrossing(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // Gravel ballast + railway tracks
      ctx.fillStyle = '#aba69e';
      ctx.fillRect(0, 128, BASE_W, 88);
      for (let x = 0; x < BASE_W; x += 18) {
        ctx.fillStyle = '#5c4a3a';
        ctx.fillRect(x, 144, 8, 56);
      }
      ctx.fillStyle = '#cfd4d8';
      ctx.fillRect(0, 152, BASE_W, 5);
      ctx.fillRect(0, 187, BASE_W, 5);

      // Road north-south
      this.drawSidewalk(ctx, 212, 0, 216, BASE_H, true);
      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(236, 0, 168, BASE_H);

      // Asphalt planks across track
      ctx.fillStyle = '#4e4c49';
      ctx.fillRect(236, 142, 168, 60);

      // Stop line P-12
      ctx.fillStyle = PAL.line;
      ctx.fillRect(322, 264, 78, 7);

      // Barriers (lifting partially during approach/decision)
      const gateAngle = this.phase === 'outcome' && this.outcomeCorrect
        ? Math.min(1.4, 0.35 + this.phaseTime * 0.45)
        : 0.25 + 0.12 * Math.sin(this.time * 1.1);

      ctx.save();
      ctx.translate(408, 224);
      ctx.rotate(gateAngle * 0.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-154, -4, 154, 8);
      for (let gx = -150; gx < 0; gx += 24) {
        ctx.fillStyle = '#d02b24';
        ctx.fillRect(gx, -4, 12, 8);
      }
      ctx.restore();

      // Flashing red lights (always flashing in decision & wrong outcome!)
      const flash = Math.floor(this.time * 3.5) % 2;
      const lightsOn = !(this.phase === 'outcome' && this.outcomeCorrect && this.phaseTime > 1.8);
      ctx.fillStyle = '#262422';
      rr(ctx, 412, 232, 26, 40, 6);
      ctx.fill();
      ctx.fillStyle = lightsOn && flash === 0 ? '#ff2a1f' : '#551916';
      ctx.beginPath(); ctx.arc(425, 244, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lightsOn && flash === 1 ? '#ff2a1f' : '#551916';
      ctx.beginPath(); ctx.arc(425, 260, 6.5, 0, Math.PI * 2); ctx.fill();

      // Departing train moving off right side
      const trainX = 480 + (this.time * 40) % 220;
      ctx.fillStyle = '#1d4d8f';
      rr(ctx, trainX, 146, 170, 52, 8);
      ctx.fill();
      ctx.fillStyle = '#e8edf2';
      ctx.fillRect(trainX + 18, 154, 34, 14);
      ctx.fillRect(trainX + 66, 154, 34, 14);

      // Player's L-car
      let py = 326, braking = true;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.0);
        py = 378 - p * 54;
        this.onSpeedChange(Math.round(22 * (1 - p)));
      } else if (this.phase === 'decision') {
        py = 324; this.onSpeedChange(0);
      } else if (this.phase === 'outcome') {
        if (this.outcomeCorrect) {
          py = 324; this.onSpeedChange(0);
        } else {
          const p = Math.min(1, this.phaseTime / 1.5);
          py = 324 - p * 126; braking = false;
          this.drawHazardRing(ctx, 425, 252, 34, '#b83227');
          this.onSpeedChange(18);
        }
      }
      this.drawCar(ctx, 360, py, 0, '#1f78d1', { isExamL: true, braking });

      this.drawTree(ctx, 84, 62, 26);
      this.drawTree(ctx, 558, 56, 26);
      this.drawTree(ctx, 98, 326, 26);
      this.drawTree(ctx, 540, 326, 26);
    }

    // 6. STOP sign B-20 (ul. Malborska / Mielczarskiego)
    renderStopSign(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      this.drawSidewalk(ctx, 0, 72, BASE_W, 134, false);
      this.drawSidewalk(ctx, 214, 180, 212, 220, true);

      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(0, 96, BASE_W, 86);
      ctx.fillRect(238, 178, 164, 222);

      // P-12 thick solid stop line
      ctx.fillStyle = PAL.line;
      ctx.fillRect(322, 212, 76, 8);
      ctx.fillStyle = 'rgba(242,239,233,0.7)';
      ctx.font = '800 18px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STOP', 360, 246);

      // Stop sign pole marker on right verge
      ctx.fillStyle = '#d02b24';
      ctx.beginPath(); ctx.arc(418, 216, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '800 7.5px Plus Jakarta Sans, sans-serif';
      ctx.fillText('STOP', 418, 219);

      this.drawYellowDots(ctx, [[360, 344], [360, 304], [360, 266], [360, 198], [392, 162], [442, 152], [492, 152]]);

      // Player's L-car
      let py = 304, px = 360, ang = 0, braking = true;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        py = 374 - p * 116;
        this.onSpeedChange(Math.round(28 * (1 - p * 0.9)));
      } else if (this.phase === 'decision') {
        py = 258; this.onSpeedChange(0);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          if (p < 0.45) {
            py = 258; braking = true; this.onSpeedChange(0);
          } else {
            const q = (p - 0.45) / 0.55;
            py = 258 - q * 100;
            px = 360 + Math.pow(q, 2) * 76;
            ang = q * 1.45;
            braking = false;
            this.onSpeedChange(Math.round(q * 22));
          }
        } else {
          py = 258 - p * 116;
          px = 360 + p * 60;
          ang = p * 1.2;
          braking = false;
          this.drawHazardRing(ctx, 360, 216, 40, '#b83227');
          this.onSpeedChange(14);
        }
      }
      this.drawCar(ctx, px, py, ang, '#1f78d1', { isExamL: true, blinkRight: true, braking });

      this.drawTree(ctx, 90, 290, 28);
      this.drawTree(ctx, 540, 286, 28);
      this.drawTree(ctx, 130, 38, 22);
      this.drawTree(ctx, 520, 38, 22);
    }

    // 7. Double solid line P-4 + cyclist (ul. Mielczarskiego / Osiedle Forma)
    renderDoubleLineCyclist(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // Horizontal residential street (Mielczarskiego)
      this.drawSidewalk(ctx, 0, 82, BASE_W, 38, false);
      this.drawSidewalk(ctx, 0, 282, BASE_W, 40, false);

      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(0, 120, BASE_W, 162);

      // Double solid line P-4
      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 196); ctx.lineTo(BASE_W, 196);
      ctx.moveTo(0, 205); ctx.lineTo(BASE_W, 205);
      ctx.stroke();

      // School / INPRO Forma modern buildings placed cleanly below top HUD pills
      ctx.fillStyle = '#e5dacd';
      rr(ctx, 64, 34, 180, 42, 8); ctx.fill();
      ctx.fillStyle = '#d3c5b4';
      rr(ctx, 326, 34, 240, 42, 8); ctx.fill();
      ctx.fillStyle = '#5a5046';
      ctx.font = '700 10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SP nr 14', 154, 62);
      ctx.fillText('INPRO Osiedle Forma', 446, 62);

      // Cyclist moving right
      const cycX = 330 + (this.time * 28) % 210;
      this.drawCyclist(ctx, cycX, 248);

      // Oncoming car in top lane
      const oncX = 590 - (this.time * 54) % 620;
      this.drawCar(ctx, oncX, 158, -Math.PI / 2, '#d5dade');

      // Player's L-car behind cyclist
      let lx = 190, ly = 246;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        lx = 110 + p * 115;
        this.onSpeedChange(Math.round(26 - p * 10));
      } else if (this.phase === 'decision') {
        lx = 225;
        this.onSpeedChange(14);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          lx = 225 + p * 60;
          this.onSpeedChange(14);
        } else {
          lx = 225 + p * 110;
          ly = 246 - Math.sin(p * Math.PI) * 52;
          this.drawHazardRing(ctx, lx, 200, 38, '#b83227');
          this.onSpeedChange(28);
        }
      }
      this.drawCar(ctx, lx, ly, Math.PI / 2, '#1f78d1', { isExamL: true });

      this.drawTree(ctx, 84, 356, 26);
      this.drawTree(ctx, 310, 358, 24);
      this.drawTree(ctx, 540, 354, 26);
    }

    // 8. Legal parking 10m from crosswalk (ul. Fredry)
    renderParkingCrossing(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      this.drawSidewalk(ctx, 0, 82, BASE_W, 38, false);
      this.drawSidewalk(ctx, 0, 272, BASE_W, 42, false);
      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(0, 120, BASE_W, 152);

      // Dashed centerline
      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(0, 196); ctx.lineTo(BASE_W, 196);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crosswalk on right side
      this.drawCrosswalk(ctx, 434, 124, 42, 144, false);

      // Red "zakaz 10m" zone shading before/after crosswalk
      ctx.fillStyle = 'rgba(184, 50, 39, 0.24)';
      ctx.fillRect(284, 232, 150, 40);
      ctx.fillRect(476, 232, 124, 40);
      ctx.fillStyle = '#8b241c';
      ctx.font = '800 10.5px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ZAKAZ < 10 m', 359, 256);

      // Green legal zone (> 10m)
      ctx.fillStyle = 'rgba(45, 106, 62, 0.22)';
      ctx.fillRect(54, 232, 224, 40);
      ctx.fillStyle = '#1f532d';
      ctx.fillText('OK ≥ 10 m', 166, 256);

      // Player's L-car
      let lx = 120;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        lx = 64 + p * 116;
        this.onSpeedChange(Math.round(20 - p * 12));
      } else if (this.phase === 'decision') {
        lx = 180; this.onSpeedChange(8);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 1.8);
        lx = this.outcomeCorrect ? 180 + p * 14 : 180 + p * 180;
        this.onSpeedChange(0);
        if (!this.outcomeCorrect) {
          this.drawHazardRing(ctx, lx, 246, 38, '#b83227');
        }
      }
      this.drawCar(ctx, lx, 246, Math.PI / 2, '#1f78d1', { isExamL: true, blinkRight: true, braking: true });

      this.drawTree(ctx, 100, 42, 24);
      this.drawTree(ctx, 566, 46, 24);
      this.drawTree(ctx, 210, 356, 26);
      this.drawTree(ctx, 510, 354, 24);
    }

    // 9. Conditional Green Arrow S-2 (ul. Lotnicza 35)
    renderGreenArrow(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      this.drawSidewalk(ctx, 0, 72, BASE_W, 134, false);
      this.drawSidewalk(ctx, 214, 180, 212, 220, true);

      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(0, 96, BASE_W, 86);
      ctx.fillRect(238, 178, 164, 222);

      // Stop line P-14
      ctx.fillStyle = PAL.line;
      ctx.fillRect(322, 224, 78, 7);

      // Pedestrian crossing on right arm
      this.drawCrosswalk(ctx, 434, 100, 32, 78, false);

      // Signal head right next to intersection
      ctx.fillStyle = '#20201f';
      rr(ctx, 412, 210, 26, 62, 6); ctx.fill();
      ctx.fillStyle = '#ff2a1f'; ctx.beginPath(); ctx.arc(425, 224, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a4326'; ctx.beginPath(); ctx.arc(425, 241, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f3b26'; ctx.beginPath(); ctx.arc(425, 258, 6.5, 0, Math.PI * 2); ctx.fill();
      // Conditional green right arrow box
      ctx.fillStyle = '#20201f';
      rr(ctx, 440, 245, 24, 24, 4); ctx.fill();
      ctx.strokeStyle = '#33e668'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(445, 257); ctx.lineTo(459, 257);
      ctx.moveTo(454, 252); ctx.lineTo(459, 257); ctx.lineTo(454, 262);
      ctx.stroke();

      // Pedestrian waiting on right arm
      const pedY = this.phase === 'outcome' && this.outcomeCorrect
        ? 104 + Math.min(1, this.phaseTime / 1.4) * 66
        : 108;
      this.drawPedestrian(ctx, 450, pedY, '#f2b82e', this.phase === 'outcome' && this.outcomeCorrect);

      this.drawYellowDots(ctx, [[360, 344], [360, 304], [360, 266], [360, 212], [386, 174], [430, 152], [492, 152]]);

      // Player's L-car
      let px = 360, py = 310, ang = 0, braking = true;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        py = 374 - p * 108;
        this.onSpeedChange(Math.round(28 * (1 - p * 0.9)));
      } else if (this.phase === 'decision') {
        py = 266; this.onSpeedChange(0);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.2);
        if (this.outcomeCorrect) {
          py = p < 0.48 ? 266 : 266 - ((p - 0.48) / 0.52) * 90;
          px = p < 0.48 ? 360 : 360 + Math.pow((p - 0.48) / 0.52, 2) * 64;
          ang = p < 0.48 ? 0 : ((p - 0.48) / 0.52) * 1.42;
          braking = p < 0.48;
          this.onSpeedChange(braking ? 0 : 12);
        } else {
          py = 266 - p * 116;
          px = 360 + p * 86;
          ang = p * 1.4;
          braking = false;
          this.drawHazardRing(ctx, 450, 134, 34, '#b83227');
          this.onSpeedChange(22);
        }
      }
      this.drawCar(ctx, px, py, ang, '#1f78d1', { isExamL: true, blinkRight: true, braking });

      this.drawTree(ctx, 100, 290, 28);
      this.drawTree(ctx, 540, 292, 28);
      this.drawTree(ctx, 140, 38, 22);
      this.drawTree(ctx, 548, 38, 22);
    }

    // 10. Finale: WORD Elbląg Entrance (ul. Skrzydlata 1)
    renderWordEntrance(ctx) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, BASE_W, BASE_H);

      // WORD building & exam lot on top (clears top HUD pills)
      ctx.fillStyle = '#ebe4d8';
      rr(ctx, 200, 44, 240, 54, 10); ctx.fill();
      ctx.strokeStyle = '#c9bfaf'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#c8561d';
      ctx.fillRect(200, 44, 240, 12);
      ctx.fillStyle = '#1e1c1a';
      ctx.font = '800 12.5px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WORD ELBLĄG · Skrzydlata 1', 320, 78);

      // Driveway entering from left + main street
      this.drawSidewalk(ctx, 200, 98, 240, 302, true);
      ctx.fillStyle = PAL.asphalt;
      ctx.fillRect(228, 98, 184, 302);
      ctx.fillRect(40, 168, 188, 66);

      // Gate crosswalk
      this.drawCrosswalk(ctx, 234, 118, 172, 28, true);

      // Other car exiting driveway on the left
      let ox = 152;
      if (this.phase === 'approaching') {
        ox = 110 + Math.min(1, this.phaseTime / 2.2) * 58;
      } else {
        ox = 168;
      }
      this.drawCar(ctx, ox, 200, Math.PI / 2, '#cf2a24', { blinkLeft: true, braking: true });

      // Pedestrian on gate crossing
      const pedX = this.phase === 'outcome' && this.outcomeCorrect
        ? 250 + Math.min(1, this.phaseTime / 1.8) * 140
        : 256;
      this.drawPedestrian(ctx, pedX, 128, this.outcomeCorrect ? '#2d6a3e' : '#f2b82e', this.phase === 'outcome' && this.outcomeCorrect);

      // Player's L-car arriving home!
      let py = 310, braking = true;
      if (this.phase === 'approaching') {
        const p = Math.min(1, this.phaseTime / 2.2);
        py = 372 - p * 90;
        this.onSpeedChange(Math.round(22 - p * 12));
      } else if (this.phase === 'decision') {
        py = 282; this.onSpeedChange(8);
      } else if (this.phase === 'outcome') {
        const p = Math.min(1, this.phaseTime / 2.0);
        if (this.outcomeCorrect) {
          py = p > 0.45 ? 282 - (p - 0.45) * 180 : 282;
          braking = p <= 0.45;
          this.onSpeedChange(braking ? 0 : 12);
        } else {
          py = 282 - p * 150;
          braking = false;
          this.drawHazardRing(ctx, pedX, 128, 30, '#b83227');
          this.onSpeedChange(22);
        }
      }
      this.drawCar(ctx, 356, py, 0, '#1f78d1', { isExamL: true, braking });

      this.drawTree(ctx, 108, 92, 26);
      this.drawTree(ctx, 540, 104, 28);
      this.drawTree(ctx, 106, 326, 28);
      this.drawTree(ctx, 542, 314, 26);
    }
  }

  window.RoadSceneEngine = RoadSceneEngine;
})(window);
