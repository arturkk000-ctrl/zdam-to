/* ============================================================
   ZdamTo Elbląg — First-Person 3D Cockpit Driving Engine
   Crisp perspective road projection with real 3D standing
   Polish road signs on poles, interactive head-turn camera
   (look LEFT / RIGHT at crosswalks & intersections!),
   Kia Rio IV "L" dashboard & steering wheel, and 60 FPS
   continuous transit driving along the Elbląg route.
   ============================================================ */

(function (window) {
  'use strict';

  const W = 800;
  const H = 460;
  const HORIZON_Y = 192;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  /**
   * Draw an authentic Polish road sign straight onto a 3D pole at (sx, sy) with scale s
   */
  function drawSignFace(ctx, code, sx, sy, size) {
    const half = size / 2;
    ctx.save();
    ctx.translate(sx, sy);

    switch (code) {
      case 'B-20': { // STOP octagon
        ctx.beginPath();
        const k = half * 0.42;
        ctx.moveTo(-k, -half); ctx.lineTo(k, -half);
        ctx.lineTo(half, -k); ctx.lineTo(half, k);
        ctx.lineTo(k, half); ctx.lineTo(-k, half);
        ctx.lineTo(-half, k); ctx.lineTo(-half, -k);
        ctx.closePath();
        ctx.fillStyle = '#d02b24';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = Math.max(1.5, size * 0.06);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `800 ${Math.max(7, size * 0.27)}px Plus Jakarta Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STOP', 0, size * 0.02);
        break;
      }
      case 'D-1': { // Diamond priority
        ctx.rotate(Math.PI / 4);
        const s = size * 0.72;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#1e1c1a';
        ctx.lineWidth = Math.max(1, size * 0.045);
        rr(ctx, -s / 2, -s / 2, s, s, size * 0.06);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f4c41c';
        rr(ctx, -s * 0.34, -s * 0.34, s * 0.68, s * 0.68, size * 0.03);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'A-17':
      case 'A-5':
      case 'A-9': { // Yellow warning triangle with red border
        ctx.beginPath();
        ctx.moveTo(0, -half);
        ctx.lineTo(half * 1.05, half * 0.85);
        ctx.lineTo(-half * 1.05, half * 0.85);
        ctx.closePath();
        ctx.fillStyle = '#f7d61d';
        ctx.fill();
        ctx.strokeStyle = '#d02b24';
        ctx.lineWidth = Math.max(2, size * 0.12);
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.fillStyle = '#1e1c1a';
        ctx.strokeStyle = '#1e1c1a';
        if (code === 'A-5') {
          ctx.lineWidth = Math.max(1.5, size * 0.07);
          ctx.beginPath();
          ctx.moveTo(-size * 0.16, size * 0.05); ctx.lineTo(size * 0.16, size * 0.32);
          ctx.moveTo(size * 0.16, size * 0.05); ctx.lineTo(-size * 0.16, size * 0.32);
          ctx.stroke();
        } else if (code === 'A-9') {
          ctx.lineWidth = Math.max(1.2, size * 0.05);
          ctx.beginPath();
          ctx.moveTo(-size * 0.22, size * 0.18); ctx.lineTo(size * 0.22, size * 0.18);
          for (let ox = -0.16; ox <= 0.161; ox += 0.105) {
            ctx.moveTo(size * ox, size * 0.07); ctx.lineTo(size * ox, size * 0.29);
          }
          ctx.stroke();
        } else {
          // A-17 kids silhouettes
          ctx.beginPath();
          ctx.arc(-size * 0.09, size * 0.04, size * 0.06, 0, Math.PI * 2);
          ctx.arc(size * 0.1, size * 0.13, size * 0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = Math.max(1.2, size * 0.05);
          ctx.beginPath();
          ctx.moveTo(-size * 0.09, size * 0.1); ctx.lineTo(-size * 0.09, size * 0.28);
          ctx.moveTo(size * 0.1, size * 0.18); ctx.lineTo(size * 0.1, size * 0.31);
          ctx.stroke();
        }
        break;
      }
      case 'D-6': { // Blue crosswalk sign
        ctx.fillStyle = '#175fa8';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = Math.max(1.2, size * 0.05);
        rr(ctx, -half, -half, size, size, size * 0.08);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -half * 0.68);
        ctx.lineTo(half * 0.72, half * 0.64);
        ctx.lineTo(-half * 0.72, half * 0.64);
        ctx.closePath();
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.fillStyle = '#1e1c1a';
        ctx.beginPath();
        ctx.arc(0, -size * 0.08, size * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-size * 0.03, -size * 0.02, size * 0.06, size * 0.19);
        ctx.fillRect(-size * 0.22, size * 0.22, size * 0.1, size * 0.05);
        ctx.fillRect(-size * 0.05, size * 0.22, size * 0.1, size * 0.05);
        ctx.fillRect(size * 0.12, size * 0.22, size * 0.1, size * 0.05);
        break;
      }
      case 'D-15': { // Bus stop sign
        ctx.fillStyle = '#175fa8';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = Math.max(1.2, size * 0.05);
        rr(ctx, -half * 0.88, -half, size * 0.88, size, size * 0.08);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-half * 0.62, -half * 0.64, size * 0.62, size * 0.64);
        ctx.fillStyle = '#1e1c1a';
        rr(ctx, -half * 0.45, -half * 0.45, size * 0.45, size * 0.34, size * 0.05);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-half * 0.36, -half * 0.35, size * 0.36, size * 0.13);
        break;
      }
      case 'B-33-30': { // Speed limit 30
        ctx.beginPath();
        ctx.arc(0, 0, half, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = '#d02b24';
        ctx.lineWidth = Math.max(2, size * 0.14);
        ctx.stroke();
        ctx.fillStyle = '#1e1c1a';
        ctx.font = `800 ${Math.max(8, size * 0.42)}px Plus Jakarta Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('30', 0, size * 0.03);
        break;
      }
      case 'D-52': { // Strefa ruchu
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#1e1c1a';
        ctx.lineWidth = Math.max(1.4, size * 0.05);
        rr(ctx, -half * 1.25, -half * 0.82, size * 1.25, size * 0.82, size * 0.08);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e1c1a';
        ctx.font = `800 ${Math.max(6, size * 0.18)}px Plus Jakarta Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STREFA', 0, -size * 0.15);
        ctx.fillText('RUCHU', 0, size * 0.04);
        ctx.fillRect(-size * 0.32, size * 0.2, size * 0.64, Math.max(1.5, size * 0.05));
        break;
      }
      case 'G-3': { // Krzyż św. Andrzeja
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = Math.max(3, size * 0.22);
        ctx.beginPath();
        ctx.moveTo(-half * 0.9, -half * 0.55); ctx.lineTo(half * 0.9, half * 0.55);
        ctx.moveTo(half * 0.9, -half * 0.55); ctx.lineTo(-half * 0.9, half * 0.55);
        ctx.stroke();
        ctx.strokeStyle = '#d02b24';
        ctx.lineWidth = Math.max(1.5, size * 0.1);
        ctx.stroke();
        break;
      }
      case 'S-2': { // Signal head with red light + green conditional right arrow
        ctx.fillStyle = '#1e1e1d';
        rr(ctx, -half * 0.5, -half * 1.05, size * 0.5, size * 1.05, size * 0.1);
        ctx.fill();
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ff3126';
        ctx.beginPath(); ctx.arc(0, -size * 0.33, size * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5a5022';
        ctx.beginPath(); ctx.arc(0, 0, size * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f3b26';
        ctx.beginPath(); ctx.arc(0, size * 0.33, size * 0.13, 0, Math.PI * 2); ctx.fill();
        // Green right arrow side box
        ctx.fillStyle = '#1e1e1d';
        rr(ctx, size * 0.28, size * 0.12, size * 0.42, size * 0.42, size * 0.08);
        ctx.fill();
        ctx.strokeStyle = '#2ef06a';
        ctx.lineWidth = Math.max(1.8, size * 0.07);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(size * 0.37, size * 0.33);
        ctx.lineTo(size * 0.61, size * 0.33);
        ctx.moveTo(size * 0.53, size * 0.24);
        ctx.lineTo(size * 0.61, size * 0.33);
        ctx.lineTo(size * 0.53, size * 0.42);
        ctx.stroke();
        break;
      }
      default:
        break;
    }

    ctx.restore();
  }

  class RoadView3D {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onSpeedChange = (opts && opts.onSpeedChange) || function () {};
      this.onLookCheck = (opts && opts.onLookCheck) || function () {};
      this.showCanvasLookPrompts = opts && opts.showCanvasLookPrompts !== undefined ? Boolean(opts.showCanvasLookPrompts) : true;

      this.scenario = null;
      this.phase = 'approaching'; // 'approaching' | 'decision' | 'outcome' | 'transit'
      this.outcomeCorrect = null;
      this.transitData = null;
      this.onTransitComplete = null;

      this.lookTarget = 0;  // -1 (left) .. 0 (center) .. +1 (right)
      this.lookYaw = 0;
      this.dragging = false;
      this.dragStartX = 0;
      this.dragStartYaw = 0;

      this.checkedLeft = false;
      this.checkedRight = false;
      this.paused = false;
      this.time = 0;
      this.phaseTime = 0;
      this.lastTick = 0;
      this.raf = null;
      this.active = true;

      this.bindDrag();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.startLoop();
    }

    setActive(val) {
      this.active = Boolean(val);
      if (this.active) this.resize();
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      this.canvas.width = cw;
      this.canvas.height = ch;
      // Uniform scale fitted to height (or width if narrower) so circles/signs never distort
      const s = cw / ch >= W / H ? ch / H : cw / W;
      this.viewScale = s;
      this.logicalW = cw / s;
      this.logicalH = ch / s;
      this.offsetX = (this.logicalW - W) / 2;
      this.offsetY = (this.logicalH - H) / 2;
    }

    bindDrag() {
      this.canvas.addEventListener('pointerdown', (e) => {
        this.dragging = true;
        this.dragStartX = e.clientX;
        this.dragStartYaw = this.lookTarget;
        this.canvas.setPointerCapture?.(e.pointerId);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const delta = (this.dragStartX - e.clientX) / 140;
        this.setLookTarget(Math.max(-1, Math.min(1, this.dragStartYaw + delta)));
      });
      const end = () => {
        this.dragging = false;
      };
      this.canvas.addEventListener('pointerup', end);
      this.canvas.addEventListener('pointercancel', end);
    }

    setLookTarget(yaw) {
      this.lookTarget = Math.max(-1, Math.min(1, yaw));
      if (this.lookTarget <= -0.5 && !this.checkedLeft) {
        this.checkedLeft = true;
        this.onLookCheck('left');
      }
      if (this.lookTarget >= 0.5 && !this.checkedRight) {
        this.checkedRight = true;
        this.onLookCheck('right');
      }
    }

    glance(dir) {
      if (dir === 'left') this.setLookTarget(-0.92);
      else if (dir === 'right') this.setLookTarget(0.92);
      else this.setLookTarget(0);
    }

    loadScenario(sc, preservedLook) {
      this.scenario = sc;
      this.transitData = null;
      this.onTransitComplete = null;
      this.phase = 'approaching';
      this.outcomeCorrect = null;
      this.phaseTime = 0;
      this.lookTarget = 0;
      this.checkedLeft = Boolean(preservedLook?.left);
      this.checkedRight = Boolean(preservedLook?.right);
      this.paused = false;
      this.onSpeedChange(sc.approachSpeed || 28);
    }

    startTransit(fromSc, toSc, durationSec, distMeters, onComplete) {
      this.phase = 'transit';
      this.phaseTime = 0;
      this.lookTarget = 0;
      this.paused = false;
      this.transitData = {
        from: fromSc,
        to: toSc,
        duration: durationSec || 2.1,
        distanceMeters: distMeters || 320
      };
      this.onTransitComplete = onComplete || null;
      this.onSpeedChange(44);
    }

    triggerOutcome(isCorrect) {
      this.phase = 'outcome';
      this.outcomeCorrect = isCorrect;
      this.phaseTime = 0;
      this.lookTarget = 0;
    }

    replay() {
      if (this.scenario) {
        this.loadScenario(this.scenario, { left: this.checkedLeft, right: this.checkedRight });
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

        if (this.active && !this.paused) {
          this.time += dt;
          this.phaseTime += dt;
          // Smooth head-turn spring
          this.lookYaw += (this.lookTarget - this.lookYaw) * Math.min(1, dt * 8);

          if (this.phase === 'approaching' && this.phaseTime > 2.2) {
            this.phase = 'decision';
            this.phaseTime = 0;
          } else if (this.phase === 'transit' && this.transitData && this.phaseTime >= this.transitData.duration) {
            const cb = this.onTransitComplete;
            this.onTransitComplete = null;
            if (cb) cb();
          }
          this.render();
        }
        this.raf = requestAnimationFrame(frame);
      };
      this.raf = requestAnimationFrame(frame);
    }

    // ---------- 3D Projection Helper ----------
    // x: lateral world units (-1 left shoulder, 0 center, +1 right shoulder)
    // z: depth forward (0.6 near camera .. 18 horizon)
    // y: vertical height above asphalt (0 = road, 1 = human head, 2.3 = sign pole top)
    project(x, y, z) {
      const vpX = W / 2 - this.lookYaw * 245;
      const vpY = HORIZON_Y;
      const f = 320;
      const safeZ = Math.max(0.55, z);
      const sx = vpX + ((x - this.lookYaw * 0.65) * f) / safeZ;
      const sy = vpY + ((1.45 - y) * (f * 0.8)) / safeZ;
      return { sx, sy, s: f / safeZ };
    }

    drawRoadWorld(ctx, scrollOffset, hasCrosswalk, hasDoubleLine, hasStopLine) {
      const padX = Math.max(0, this.offsetX || 0) + 40;
      const padY = Math.max(0, this.offsetY || 0) + 20;
      // Sky gradient (crisp Polish morning daylight)
      const sky = ctx.createLinearGradient(0, -padY, 0, HORIZON_Y);
      sky.addColorStop(0, '#88b8e6');
      sky.addColorStop(0.68, '#cfe3f5');
      sky.addColorStop(1, '#f3ecdf');
      ctx.fillStyle = sky;
      ctx.fillRect(-padX, -padY, W + padX * 2, HORIZON_Y + padY + 6);

      // Soft clouds shifting subtly with head-turn parallax
      const cloudShift = -this.lookYaw * 90;
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      [[180, 62, 62], [470, 48, 78], [690, 76, 52], [-40, 82, 54], [910, 68, 56]].forEach(([cx, cy, r]) => {
        ctx.beginPath();
        ctx.ellipse(cx + cloudShift, cy, r, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // Horizon grass & distant Elbląg rooftops
      ctx.fillStyle = '#92b678';
      ctx.fillRect(-padX, HORIZON_Y, W + padX * 2, H - HORIZON_Y + padY);

      const cityShift = -this.lookYaw * 160;
      const bldgs = [
        [-220, 48, 36, '#c8beb2'], [-140, 64, 52, '#d8c5b4'], [-40, 56, 38, '#b8c0c2'],
        [80, 70, 42, '#d3c2b0'], [210, 44, 34, '#c4b8aa'], [520, 66, 44, '#d9cfc2'],
        [630, 82, 54, '#cbb9a6'], [760, 58, 38, '#bdc4c2'], [910, 62, 42, '#d8c5b4']
      ];
      bldgs.forEach(([bx, bw, bh, col]) => {
        const px = bx + cityShift;
        ctx.fillStyle = col;
        ctx.fillRect(px, HORIZON_Y - bh, bw, bh + 4);
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(px, HORIZON_Y - bh, bw, 5);
      });

      // Perspective sidewalks
      const drawQuad = (x1, z1, x2, z2, x3, z3, x4, z4, color) => {
        const p1 = this.project(x1, 0, z1);
        const p2 = this.project(x2, 0, z2);
        const p3 = this.project(x3, 0, z3);
        const p4 = this.project(x4, 0, z4);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.lineTo(p3.sx, p3.sy);
        ctx.lineTo(p4.sx, p4.sy);
        ctx.closePath();
        ctx.fill();
      };

      drawQuad(-2.35, 0.7, -1.55, 0.7, -1.55, 18, -2.35, 18, '#dcd4c6');
      drawQuad(1.55, 0.7, 2.35, 0.7, 2.35, 18, 1.55, 18, '#dcd4c6');

      // Asphalt carriageway
      const roadGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
      roadGrad.addColorStop(0, '#6c6966');
      roadGrad.addColorStop(1, '#444240');
      drawQuad(-1.55, 0.7, 1.55, 0.7, 1.55, 18, -1.55, 18, roadGrad);

      // Edge lines
      drawQuad(-1.46, 0.7, -1.40, 0.7, -1.40, 18, -1.46, 18, 'rgba(245,242,235,0.88)');
      drawQuad(1.40, 0.7, 1.46, 0.7, 1.46, 18, 1.40, 18, 'rgba(245,242,235,0.88)');

      // Centerline (dashed or double solid P-4)
      if (hasDoubleLine) {
        drawQuad(-0.10, 0.7, -0.04, 0.7, -0.04, 18, -0.10, 18, '#f5f2eb');
        drawQuad(0.04, 0.7, 0.10, 0.7, 0.10, 18, 0.04, 18, '#f5f2eb');
      } else {
        for (let z = 1 + (scrollOffset % 2.2); z < 17; z += 2.2) {
          drawQuad(-0.04, z, 0.04, z, 0.04, z + 1.05, -0.04, z + 1.05, '#f5f2eb');
        }
      }

      // Crosswalk zebra stripes in perspective
      if (hasCrosswalk !== null && hasCrosswalk !== undefined) {
        const cz = hasCrosswalk;
        for (let sx = -1.32; sx <= 1.15; sx += 0.38) {
          drawQuad(sx, cz, sx + 0.22, cz, sx + 0.22, cz + 1.25, sx, cz + 1.25, '#f7f5ef');
        }
      }

      // Stop line P-12 across right lane
      if (hasStopLine !== null && hasStopLine !== undefined) {
        drawQuad(0.05, hasStopLine, 1.42, hasStopLine, 1.42, hasStopLine + 0.28, 0.05, hasStopLine + 0.28, '#f7f5ef');
      }

      // Roadside trees marching down both sides
      for (let i = 0; i < 6; i++) {
        const tz = 18 - (((i * 2.9 + scrollOffset * 1.1) % 16.5));
        if (tz < 1.2) continue;
        this.draw3DTree(ctx, -2.85, tz);
        this.draw3DTree(ctx, 2.85, tz);
      }
    }

    draw3DTree(ctx, x, z) {
      const base = this.project(x, 0, z);
      const top = this.project(x, 2.3, z);
      const r = Math.max(4, (base.sy - top.sy) * 0.48);
      ctx.fillStyle = '#5c4330';
      ctx.fillRect(base.sx - r * 0.14, base.sy - r * 1.0, r * 0.28, r * 1.0);
      ctx.fillStyle = '#4e7942';
      ctx.beginPath(); ctx.arc(top.sx, top.sy + r * 0.45, r * 0.92, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#689658';
      ctx.beginPath(); ctx.arc(top.sx - r * 0.22, top.sy + r * 0.2, r * 0.65, 0, Math.PI * 2); ctx.fill();
    }

    draw3DSignPole(ctx, x, z, code, secondCode) {
      const base = this.project(x, 0, z);
      const top = this.project(x, 2.55, z);
      const signSize = Math.max(18, Math.min(88, 0.92 * base.s));

      // Pole shadow on sidewalk
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(base.sx + 6, base.sy + 2, signSize * 0.25, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Galvanized steel post
      ctx.strokeStyle = '#6c7278';
      ctx.lineWidth = Math.max(2, signSize * 0.08);
      ctx.beginPath();
      ctx.moveTo(base.sx, base.sy);
      ctx.lineTo(top.sx, top.sy + signSize * 0.2);
      ctx.stroke();

      // Sign face(s)
      drawSignFace(ctx, code, top.sx, top.sy, signSize);
      if (secondCode) {
        drawSignFace(ctx, secondCode, top.sx, top.sy + signSize * 1.02, signSize * 0.86);
      }
    }

    draw3DPedestrian(ctx, x, z, highlightColor) {
      const feet = this.project(x, 0, z);
      const head = this.project(x, 1.65, z);
      const h = Math.max(12, feet.sy - head.sy);

      if (highlightColor) {
        const pulse = 1 + 0.12 * Math.sin(this.time * 6);
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(feet.sx, feet.sy - h * 0.5, h * 0.58 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Legs
      ctx.fillStyle = '#2c3e50';
      ctx.fillRect(feet.sx - h * 0.14, feet.sy - h * 0.36, h * 0.11, h * 0.36);
      ctx.fillRect(feet.sx + h * 0.03, feet.sy - h * 0.36, h * 0.11, h * 0.36);
      // Jacket
      ctx.fillStyle = '#2864a8';
      rr(ctx, feet.sx - h * 0.2, feet.sy - h * 0.78, h * 0.4, h * 0.44, h * 0.1);
      ctx.fill();
      // Head
      ctx.fillStyle = '#ecc8a6';
      ctx.beginPath();
      ctx.arc(feet.sx, head.sy + h * 0.1, h * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b2e26';
      ctx.beginPath();
      ctx.arc(feet.sx, head.sy + h * 0.05, h * 0.14, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    draw3DCar(ctx, x, z, color, opts) {
      const o = opts || {};
      const base = this.project(x, 0, z);
      const w = Math.max(18, (o.bus ? 2.1 : 1.55) * base.s * 0.56);
      const h = w * (o.bus ? 1.15 : 0.68);
      ctx.save();
      ctx.translate(base.sx, base.sy - h * 0.5);

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(0, h * 0.5, w * 0.52, Math.max(4, h * 0.16), 0, 0, Math.PI * 2); ctx.fill();

      // Body
      ctx.fillStyle = o.bus ? '#f6f6ef' : color;
      rr(ctx, -w / 2, -h / 2, w, h, w * 0.14);
      ctx.fill();
      ctx.strokeStyle = o.bus ? '#2d6a3e' : 'rgba(0,0,0,0.3)';
      ctx.lineWidth = o.bus ? 3 : 1.5;
      ctx.stroke();

      // Cabin / windshield
      ctx.fillStyle = '#2d4050';
      rr(ctx, -w * 0.38, -h * 0.42, w * 0.76, h * 0.38, w * 0.08);
      ctx.fill();

      if (o.bus) {
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(-w * 0.42, h * 0.05, w * 0.84, h * 0.2);
        ctx.fillStyle = '#1e1c1a';
        ctx.font = `800 ${Math.max(8, w * 0.16)}px Plus Jakarta Sans, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('ZKM 13', 0, h * 0.21);
      }

      // Lights
      ctx.fillStyle = o.rear ? '#e63327' : '#fff7c2';
      ctx.fillRect(-w * 0.42, h * 0.12, w * 0.18, h * 0.16);
      ctx.fillRect(w * 0.24, h * 0.12, w * 0.18, h * 0.16);

      if (o.blinkLeft && Math.floor(this.time * 2.2) % 2 === 0) {
        ctx.fillStyle = '#ffab00';
        ctx.beginPath(); ctx.arc(-w * 0.42, h * 0.26, Math.max(4, w * 0.09), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    drawDashboard(ctx, sc) {
      const padX = Math.max(0, this.offsetX || 0) + 40;
      // Blue Kia Rio IV hood peeking into bottom windshield
      const hoodGrad = ctx.createLinearGradient(0, H - 72, 0, H);
      hoodGrad.addColorStop(0, '#277ee0');
      hoodGrad.addColorStop(1, '#185499');
      ctx.fillStyle = hoodGrad;
      ctx.beginPath();
      ctx.moveTo(110, H - 46);
      ctx.quadraticCurveTo(W / 2, H - 78, W - 110, H - 46);
      ctx.lineTo(W + padX, H + 10);
      ctx.lineTo(-padX, H + 10);
      ctx.closePath();
      ctx.fill();

      // Subtle dark interior dash lip
      ctx.fillStyle = '#202226';
      ctx.beginPath();
      ctx.moveTo(-padX, H + 10);
      ctx.lineTo(-padX, H - 42);
      ctx.quadraticCurveTo(W / 2, H - 64, W + padX, H - 42);
      ctx.lineTo(W + padX, H + 10);
      ctx.closePath();
      ctx.fill();

      // Steering wheel (rotates gently during turns!)
      const steerAng = this.lookYaw * 0.22 + (sc?.sceneType === 'turnRightPedestrian' && this.phase === 'outcome' ? 0.5 : 0);
      ctx.save();
      ctx.translate(W * 0.34, H - 10);
      ctx.rotate(steerAng);
      ctx.strokeStyle = '#33363b';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 56, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-50, 0); ctx.lineTo(50, 0);
      ctx.stroke();
      ctx.restore();

      // Subtle rear-view "L" indicator badge on dashboard
      ctx.fillStyle = '#1d6ec9';
      rr(ctx, W * 0.62, H - 42, 26, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 13px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('L', W * 0.62 + 13, H - 30.5);

      // Blinker dashboard indicator if turn scenario
      const blinkRight = sc && ['turnRightPedestrian', 'greenArrow', 'stopSign', 'parkingCrossing'].includes(sc.sceneType);
      if (blinkRight && Math.floor(this.time * 2.2) % 2 === 0) {
        ctx.fillStyle = '#34e065';
        ctx.font = '800 15px Plus Jakarta Sans, sans-serif';
        ctx.fillText('▶', W * 0.52, H - 30);
      }
    }

    drawLookPrompts(ctx, sc) {
      if (!this.showCanvasLookPrompts) return;
      if (!sc || !sc.lookRequired || this.phase === 'transit') return;
      const needLeft = sc.lookRequired.includes('left') && !this.checkedLeft;
      const needRight = sc.lookRequired.includes('right') && !this.checkedRight;
      if (!needLeft && !needRight) return;

      const pulse = 0.55 + 0.45 * Math.sin(this.time * 5.2);
      ctx.save();
      if (needLeft) {
        ctx.fillStyle = `rgba(240, 180, 41, ${0.75 + pulse * 0.25})`;
        rr(ctx, 18, H / 2 - 22, 108, 36, 18);
        ctx.fill();
        ctx.fillStyle = '#1e1c1a';
        ctx.font = '800 12px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('◀ Spójrz w lewo', 72, H / 2 - 4);
      }
      if (needRight) {
        ctx.fillStyle = `rgba(240, 180, 41, ${0.75 + pulse * 0.25})`;
        rr(ctx, W - 134, H / 2 - 22, 116, 36, 18);
        ctx.fill();
        ctx.fillStyle = '#1e1c1a';
        ctx.font = '800 12px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Spójrz w prawo ▶', W - 76, H / 2 - 4);
      }
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      ctx.save();
      const s = this.viewScale || 1;
      ctx.scale(s, s);
      ctx.translate(this.offsetX || 0, this.offsetY || 0);

      if (this.phase === 'transit' && this.transitData) {
        const td = this.transitData;
        const p = Math.min(1, this.phaseTime / Math.max(0.4, td.duration));
        const speed = 24 + Math.sin(p * Math.PI) * 24;
        this.onSpeedChange(Math.round(speed));
        this.drawRoadWorld(ctx, -this.phaseTime * 7.5, null, false, null);

        // Passing oncoming car
        const oncZ = 16 - ((this.phaseTime * 9.5) % 15);
        this.draw3DCar(ctx, -0.78, oncZ, '#cfd5dc');

        // Next stop sign approaching on the right
        if (td.to?.sign && p > 0.35) {
          const sz = Math.max(3, 14 - (p - 0.35) * 16);
          this.draw3DSignPole(ctx, 1.95, sz, td.to.sign, td.to.secondarySign);
        }

        this.drawDashboard(ctx, td.to);
        const rem = Math.max(0, Math.round(td.distanceMeters * (1 - p)));
        ctx.fillStyle = 'rgba(20, 26, 56, 0.85)';
        rr(ctx, W / 2 - 190, 68, 380, 34, 17);
        ctx.fill();
        ctx.fillStyle = '#e1e8ff';
        ctx.font = '700 12px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`JEDZIESZ DO: ${td.to.district} · ${td.to.shortTitle}  ·  ${rem} m`, W / 2, 89);

        ctx.restore();
        return;
      }

      const sc = this.scenario;
      if (!sc) {
        ctx.restore();
        return;
      }

      // Compute gentle approach offset
      const appT = this.phase === 'approaching' ? Math.min(1, this.phaseTime / 2.2) : 1;
      const zShift = (1 - appT) * 3.8;
      this.onSpeedChange(
        this.phase === 'approaching'
          ? Math.round((sc.approachSpeed || 28) * (1 - appT * 0.7))
          : (this.phase === 'outcome' && this.outcomeCorrect ? 12 : 0)
      );

      const type = sc.sceneType;
      const hasCW = ['turnRightPedestrian', 'ballHazard', 'parkingCrossing', 'greenArrow', 'wordEntrance'].includes(type)
        ? 4.4 + zShift
        : null;
      const hasStop = ['stopSign', 'greenArrow', 'railCrossing'].includes(type) ? 3.8 + zShift : null;
      const hasDouble = type === 'doubleLineCyclist';

      this.drawRoadWorld(ctx, this.phase === 'approaching' ? -this.phaseTime * 2.2 : 0, hasCW, hasDouble, hasStop);

      // Stand the REAL 3D Polish road signs on the right verge so they're unmistakable!
      const signZ = 4.6 + zShift * 0.9;
      if (sc.sign) this.draw3DSignPole(ctx, 1.92, signZ, sc.sign, sc.secondarySign);

      // Specific 3D hazards & actors per Elbląg scenario
      switch (type) {
        case 'wordEntrance':
          this.draw3DPedestrian(ctx, -1.05 + (this.phase === 'outcome' && this.outcomeCorrect ? 1.4 : 0), 4.6 + zShift, '#f2b82e');
          this.draw3DCar(ctx, -2.1, 6.2 + zShift, '#d1342c', { blinkLeft: true });
          break;
        case 'greenArrow':
          this.draw3DPedestrian(ctx, 1.15 - (this.phase === 'outcome' && this.outcomeCorrect ? 1.2 : 0), 4.7 + zShift, '#f2b82e');
          break;
        case 'parkingCrossing':
          // Red < 10m marker bar on right curb
          ctx.fillStyle = 'rgba(210, 48, 37, 0.52)';
          const rp1 = this.project(1.38, 0.02, 2.2 + zShift);
          const rp2 = this.project(1.56, 0.02, 2.2 + zShift);
          const rp3 = this.project(1.56, 0.02, 5.4 + zShift);
          const rp4 = this.project(1.38, 0.02, 5.4 + zShift);
          ctx.beginPath(); ctx.moveTo(rp1.sx, rp1.sy); ctx.lineTo(rp2.sx, rp2.sy); ctx.lineTo(rp3.sx, rp3.sy); ctx.lineTo(rp4.sx, rp4.sy); ctx.closePath(); ctx.fill();
          break;
        case 'doubleLineCyclist': {
          // Cyclist directly ahead in right lane
          const cycP = this.project(0.75, 0, 5.2 + zShift);
          ctx.fillStyle = '#d9534f';
          rr(ctx, cycP.sx - 12, cycP.sy - 44, 24, 30, 6); ctx.fill();
          ctx.fillStyle = '#f5f5f5';
          ctx.beginPath(); ctx.arc(cycP.sx, cycP.sy - 52, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cycP.sx, cycP.sy); ctx.lineTo(cycP.sx, cycP.sy - 20); ctx.stroke();
          this.draw3DCar(ctx, -0.78, 8.8 - (this.time * 1.4) % 5, '#cfd5dc');
          break;
        }
        case 'stopSign':
          this.draw3DSignPole(ctx, -1.9, 6.2 + zShift, 'D-6', null);
          break;
        case 'railCrossing': {
          // Lifting barrier + flashing red lights!
          const bLeft = this.project(-1.55, 1.05, 5.2 + zShift);
          const bRight = this.project(1.55, 1.05, 5.2 + zShift);
          const lift = this.phase === 'outcome' && this.outcomeCorrect ? 38 : 14 + Math.sin(this.time) * 6;
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(bRight.sx, bRight.sy); ctx.lineTo(bLeft.sx, bLeft.sy - lift); ctx.stroke();
          ctx.strokeStyle = '#d02b24'; ctx.setLineDash([14, 14]);
          ctx.beginPath(); ctx.moveTo(bRight.sx, bRight.sy); ctx.lineTo(bLeft.sx, bLeft.sy - lift); ctx.stroke();
          ctx.setLineDash([]);
          const flash = Math.floor(this.time * 3.5) % 2;
          const lamp = this.project(1.65, 1.65, 4.9 + zShift);
          ctx.fillStyle = '#222'; rr(ctx, lamp.sx - 20, lamp.sy - 10, 40, 20, 6); ctx.fill();
          ctx.fillStyle = flash === 0 ? '#ff2a1f' : '#551916';
          ctx.beginPath(); ctx.arc(lamp.sx - 9, lamp.sy, 6.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = flash === 1 ? '#ff2a1f' : '#551916';
          ctx.beginPath(); ctx.arc(lamp.sx + 9, lamp.sy, 6.5, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'busMerging':
          this.draw3DCar(ctx, 1.15, 5.2 + zShift, '#f6f6ef', { bus: true, rear: true, blinkLeft: true });
          break;
        case 'equalIntersection':
          // Yellow car clearly visible coming from the RIGHT when looking right!
          this.draw3DCar(ctx, 2.35, 5.6 + zShift, '#f2cf24');
          break;
        case 'ballHazard': {
          // Parked cars right side + rolling red/white ball!
          this.draw3DCar(ctx, 1.65, 5.5 + zShift, '#cf2a24', { rear: true });
          this.draw3DCar(ctx, 1.65, 7.6 + zShift, '#2b8a44', { rear: true });
          const ballRoll = this.phase === 'approaching' ? appT : 1;
          const bp = this.project(1.3 - ballRoll * 0.9, 0.22, 4.1 + zShift);
          ctx.fillStyle = '#cf2e22';
          ctx.beginPath(); ctx.arc(bp.sx, bp.sy, Math.max(8, 0.22 * bp.s), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(bp.sx - 2, bp.sy - 2, Math.max(3, 0.08 * bp.s), 0, Math.PI * 2); ctx.fill();
          this.draw3DPedestrian(ctx, 1.9, 4.5 + zShift, '#f2b82e');
          break;
        }
        case 'turnRightPedestrian':
          this.draw3DPedestrian(ctx, 0.85, 4.8 + zShift, '#f2b82e');
          this.draw3DCar(ctx, -0.78, 7.4 + zShift, '#d5dade', { blinkLeft: true });
          break;
        default:
          break;
      }

      // Outcome subtle edge glow
      if (this.phase === 'outcome' && this.outcomeCorrect !== null) {
        const ox = this.offsetX || 0;
        const oy = this.offsetY || 0;
        ctx.strokeStyle = this.outcomeCorrect ? 'rgba(45,106,62,0.85)' : 'rgba(184,50,39,0.85)';
        ctx.lineWidth = 10;
        ctx.strokeRect(-ox + 5, -oy + 5, (this.logicalW || W) - 10, (this.logicalH || H) - 10);
      }

      this.drawDashboard(ctx, sc);
      this.drawLookPrompts(ctx, sc);
      ctx.restore();
    }
  }

  window.RoadView3D = RoadView3D;
})(window);
