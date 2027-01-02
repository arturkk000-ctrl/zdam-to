/* ============================================================
   ZdamTo Elbląg — Silnik 3D Three.js (Etap 1: Kabina i świat OSM)
   Realistyczne proporcje w metrach, widok z fotela kierowcy Kia Rio IV,
   prawdziwa geometria ulic i budynków z OpenStreetMap wokół WORD Elbląg.
   Tekstury generowane proceduralnie (własny kod, bez płatnych assetów).
   ============================================================ */

import * as THREE from '../vendor/three/three.module.min.js';
import { WORD_SCENE_CONTEXT } from '../data/routes.js';

function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a3e44';
  ctx.fillRect(0, 0, 256, 256);

  // Drobne ziarno asfaltu
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 42 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c7849';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 102 + Math.floor(Math.random() * 34);
    const r = Math.floor(g * 0.72);
    const b = Math.floor(g * 0.52);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFacadeTexture(baseHex, trimHex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  // Delikatny tynk
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 3, 3);
  }
  // Okna (siatka kondygnacji)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 8 + col * 30;
      const wy = 10 + row * 30;
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 1, wy - 1, 18, 20);
      ctx.fillStyle = '#33485c';
      ctx.fillRect(wx, wy, 16, 18);
      ctx.fillStyle = 'rgba(210,232,250,0.28)';
      ctx.fillRect(wx + 1, wy + 1, 6, 15);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // ExtrudeGeometry ścian bocznych ma UV w metrach (1 powtórzenie / ~12.4 m = 4 kondygnacje × 3.1 m)
  tex.repeat.set(0.08, 0.08);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDashTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#24272c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2400; i++) {
    const v = 30 + Math.floor(Math.random() * 16);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.4, 1.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CockpitScene3D {
  constructor(container, opts = {}) {
    this.container = container;
    this.onHeadTurn = opts.onHeadTurn || (() => {});
    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;

    // Stan obrotu głowy kierowcy (w radianach: + lewo, - prawo)
    this.headYaw = 0;
    this.targetHeadYaw = 0;
    this.dragging = false;
    this.dragStartX = 0;
    this.dragStartYaw = 0;

    this.carPos = new THREE.Vector3(0, 0, 0);
    this.carHeading = 0;

    this.initRenderer();
    this.initScene();
    this.buildSky();
    this.buildGroundAndOsmWorld();
    this.buildCarAndCockpit();
    this.bindEvents();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#b8d6f0');
    this.scene.fog = new THREE.FogExp2('#c8dcef', 0.0042);

    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.08, 650);

    // Światło dzienne — ciepłe słońce + chłodne niebo
    const hemi = new THREE.HemisphereLight('#d6ecff', '#5e6b54', 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff4dc', 2.0);
    sun.position.set(65, 95, 45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 260;
    const d = 95;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.sunLight = sun;

    // Delikatne światło wypełniające do kabiny, aby deska rozdzielcza była czytelna
    const cabinFill = new THREE.PointLight('#dceaff', 0.9, 5);
    cabinFill.position.set(0, 1.45, -0.3);
    this.cabinFillLight = cabinFill;
  }

  buildSky() {
    const geo = new THREE.SphereGeometry(520, 32, 18);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#4f8ed1') },
        midColor: { value: new THREE.Color('#9fc7ec') },
        horizonColor: { value: new THREE.Color('#e6eef5') }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.25, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(geo, mat));

    // Lekka tarcza słońca
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#fff7de' })
    );
    sunDisc.position.set(220, 260, 140);
    this.scene.add(sunDisc);
  }

  buildGroundAndOsmWorld() {
    const grassTex = createGrassTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1200, 1200),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const asphaltTex = createAsphaltTexture();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.86,
      metalness: 0.05
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#c8c4ba', roughness: 0.92 });
    const laneLineMat = new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: 0.72 });

    // Wszystkie rzeczywiste drogi wokół WORD Elbląg z OpenStreetMap
    const roads = WORD_SCENE_CONTEXT?.roads || [];
    for (const r of roads) {
      const pts = r.pts;
      if (pts.length < 2) continue;
      const roadW = r.w || 6.0;
      const elev = r.hw === 'service' ? 0.015 : 0.03;

      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.4) continue;

        const yaw = Math.atan2(dx, dz);
        const mx = (x0 + x1) / 2;
        const mz = (z0 + z1) / 2;

        // Asfalt (doliczamy lekkie zakładki przy węzłach, aby zakręty były gładkie)
        const geo = new THREE.BoxGeometry(roadW, 0.04, segLen + roadW * 0.48);
        const mesh = new THREE.Mesh(geo, roadMat);
        mesh.position.set(mx, elev, mz);
        mesh.rotation.y = yaw;
        mesh.receiveShadow = true;
        this.scene.add(mesh);

        // Chodniki i krawężniki wzdłuż głównych ulic (bez serwisowych)
        if (r.hw === 'unclassified' || r.hw === 'tertiary' || r.hw === 'residential') {
          const swGeo = new THREE.BoxGeometry(1.7, 0.14, segLen + 0.6);
          const leftSw = new THREE.Mesh(swGeo, curbMat);
          leftSw.position.set(
            mx + Math.cos(yaw) * (roadW / 2 + 0.85),
            0.07,
            mz - Math.sin(yaw) * (roadW / 2 + 0.85)
          );
          leftSw.rotation.y = yaw;
          leftSw.receiveShadow = true;
          this.scene.add(leftSw);

          const rightSw = new THREE.Mesh(swGeo, curbMat);
          rightSw.position.set(
            mx - Math.cos(yaw) * (roadW / 2 + 0.85),
            0.07,
            mz + Math.sin(yaw) * (roadW / 2 + 0.85)
          );
          rightSw.rotation.y = yaw;
          rightSw.receiveShadow = true;
          this.scene.add(rightSw);
        }

        // Przerywana oś jezdni na dwupasmowych ulicach
        if (roadW >= 5.8 && r.hw !== 'service') {
          const dashCount = Math.floor(segLen / 5.5);
          for (let d = 0; d < dashCount; d++) {
            const t = (d + 0.5) / Math.max(1, dashCount);
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 2.2), laneLineMat);
            dash.rotation.x = -Math.PI / 2;
            dash.rotation.z = yaw;
            dash.position.set(x0 + dx * t, elev + 0.024, z0 + dz * t);
            this.scene.add(dash);
          }
        }
      }
    }

    // Budynki OSM wokół wyjazdu z WORD Elbląg w prawdziwej skali
    const facadeMats = [
      new THREE.MeshStandardMaterial({ map: createFacadeTexture('#e6dfd2', '#cbbda8'), roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ map: createFacadeTexture('#dad2c6', '#bdb2a4'), roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ map: createFacadeTexture('#cfd5da', '#b0b8bf'), roughness: 0.9 })
    ];
    const roofMat = new THREE.MeshStandardMaterial({ color: '#786b62', roughness: 0.94 });
    const garageMat = new THREE.MeshStandardMaterial({ color: '#ccc6bc', roughness: 0.94 });

    const buildings = WORD_SCENE_CONTEXT?.buildings || [];
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.poly || b.poly.length < 3) continue;

      const shape = new THREE.Shape();
      // ExtrudeGeometry obraca się później o -PI/2 względem osi X, więc Y kształtu odpowiada -Z
      shape.moveTo(b.poly[0][0], -b.poly[0][1]);
      for (let j = 1; j < b.poly.length; j++) {
        shape.lineTo(b.poly[j][0], -b.poly[j][1]);
      }
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: b.h,
        bevelEnabled: false
      });
      const isSmall = b.kind === 'garage' || b.kind === 'shed' || b.kind === 'outbuilding' || b.kind === 'roof';
      const wallMat = isSmall ? garageMat : facadeMats[i % facadeMats.length];
      const mesh = new THREE.Mesh(extrudeGeo, [roofMat, wallMat]);
      mesh.rotation.x = -Math.PI / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // Proste, lekkie drzewa wzdłuż trawników (bez zasłaniania drogi)
    this.buildTrees(roads);
  }

  buildTrees(roads) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.0, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4636', roughness: 0.95 });
    const crownGeo = new THREE.IcosahedronGeometry(2.25, 1);
    const crownMats = [
      new THREE.MeshStandardMaterial({ color: '#4d733d', roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ color: '#61884b', roughness: 0.92 })
    ];

    const candidates = [
      [-11, -18], [9.5, -24], [-10.5, -42], [11.5, -52], [-14, -74],
      [14, -78], [19, -36], [26, -64], [24, -104], [32, -130],
      [-12, -108], [16, -112], [-22, -138], [12, -142],
      [-28, -162], [28, -168], [-8, 18], [15, 22], [-18, 42]
    ];

    for (let i = 0; i < candidates.length; i++) {
      const [tx, tz] = candidates[i];
      // Odrzuć, jeśli wypada za blisko środka jakiejkolwiek drogi OSM
      let tooClose = false;
      for (const r of roads) {
        for (let k = 0; k < r.pts.length - 1; k++) {
          const [ax, az] = r.pts[k];
          const [bx, bz] = r.pts[k + 1];
          const vx = bx - ax;
          const vz = bz - az;
          const len2 = vx * vx + vz * vz;
          const t = len2 > 0 ? Math.max(0, Math.min(1, ((tx - ax) * vx + (tz - az) * vz) / len2)) : 0;
          const dist = Math.hypot(tx - (ax + vx * t), tz - (az + vz * t));
          if (dist < (r.w || 6) * 0.5 + 3.0) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) break;
      }
      if (tooClose) continue;

      const tree = new THREE.Group();
      const s = 0.85 + (i % 4) * 0.14;
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.5 * s;
      trunk.scale.set(s, s, s);
      trunk.castShadow = true;
      tree.add(trunk);

      const crown = new THREE.Mesh(crownGeo, crownMats[i % 2]);
      crown.position.y = 3.8 * s;
      crown.scale.set(s, s * 1.1, s);
      crown.castShadow = true;
      tree.add(crown);

      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
    }
  }

  buildCarAndCockpit() {
    this.carRig = new THREE.Group();
    this.scene.add(this.carRig);

    const dashMat = new THREE.MeshStandardMaterial({
      map: createDashTexture(),
      roughness: 0.78,
      metalness: 0.08
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#1b1e23',
      roughness: 0.62,
      metalness: 0.15
    });
    const metalTrim = new THREE.MeshStandardMaterial({
      color: '#aeb4bc',
      roughness: 0.35,
      metalness: 0.72
    });
    const bluePaint = new THREE.MeshStandardMaterial({
      color: '#1b64c2',
      roughness: 0.24,
      metalness: 0.65
    });
    const glassTint = new THREE.MeshPhysicalMaterial({
      color: '#d9ecfa',
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      metalness: 0.0,
      depthWrite: false
    });

    // Kierowca siedzi na lewym fotelu (ruch prawostronny w Polsce): X = -0.36
    // Maska auta (Kia Rio IV niebieska) widoczna za szybą
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.18), bluePaint);
    hood.position.set(0, 0.78, 1.56);
    hood.rotation.x = 0.085;
    hood.receiveShadow = true;
    this.carRig.add(hood);

    // Wybrzuszenie maski po bokach dla realizmu
    const ridgeGeo = new THREE.BoxGeometry(0.06, 0.03, 1.08);
    const ridgeL = new THREE.Mesh(ridgeGeo, bluePaint);
    ridgeL.position.set(-0.54, 0.85, 1.55);
    ridgeL.rotation.x = 0.085;
    const ridgeR = ridgeL.clone();
    ridgeR.position.x = 0.54;
    this.carRig.add(ridgeL, ridgeR);

    // Wycieraczki przy podszybiu
    const wiperGeo = new THREE.BoxGeometry(0.56, 0.022, 0.028);
    const wiperMat = new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.65 });
    const wiperL = new THREE.Mesh(wiperGeo, wiperMat);
    wiperL.position.set(0.24, 0.89, 1.0);
    wiperL.rotation.z = 0.06;
    const wiperR = new THREE.Mesh(wiperGeo, wiperMat);
    wiperR.position.set(-0.30, 0.89, 1.02);
    wiperR.rotation.z = 0.09;
    this.carRig.add(wiperL, wiperR);

    // Deska rozdzielcza (niżej osadzona dla szerokiej widoczności drogi)
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.3, 0.62), dashMat);
    dash.position.set(0, 0.72, 0.72);
    dash.receiveShadow = true;
    this.carRig.add(dash);

    // Zaokrąglony, smukły daszek zegarów (styl Kia Rio IV)
    const clusterHood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.26, 18, 1, false, 0, Math.PI), trimMat);
    clusterHood.rotation.z = Math.PI / 2;
    clusterHood.rotation.y = Math.PI / 2;
    clusterHood.position.set(0.36, 0.86, 0.62);
    clusterHood.scale.set(1, 0.36, 1.0);
    this.carRig.add(clusterHood);

    // Ekran LCD prędkościomierza w desce
    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 256;
    lcdCanvas.height = 96;
    const lctx = lcdCanvas.getContext('2d');
    lctx.fillStyle = '#0d1420';
    lctx.fillRect(0, 0, 256, 96);
    lctx.strokeStyle = '#385c8c';
    lctx.lineWidth = 3;
    lctx.strokeRect(4, 4, 248, 88);
    lctx.fillStyle = '#9ec7f5';
    lctx.font = 'bold 28px sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText('P  ·  GOTOWY', 128, 56);
    const lcdTex = new THREE.CanvasTexture(lcdCanvas);
    lcdTex.colorSpace = THREE.SRGBColorSpace;
    const lcdPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.088),
      new THREE.MeshBasicMaterial({ map: lcdTex })
    );
    lcdPlane.position.set(0.36, 0.875, 0.52);
    lcdPlane.rotation.y = Math.PI;
    lcdPlane.rotation.x = 0.12;
    this.carRig.add(lcdPlane);

    // Ciemna ramka ekranu multimedialnego na środku
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.036), trimMat);
    screenFrame.position.set(-0.06, 0.90, 0.66);
    screenFrame.rotation.x = -0.15;
    this.carRig.add(screenFrame);
    const screenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.23, 0.105),
      new THREE.MeshBasicMaterial({ color: '#142030' })
    );
    screenFace.position.set(-0.06, 0.90, 0.64);
    screenFace.rotation.y = Math.PI;
    screenFace.rotation.x = 0.15;
    this.carRig.add(screenFace);

    // Kierownica 3-ramienna (po lewej stronie kabiny — ruch prawostronny w Polsce)
    this.steeringWheel = new THREE.Group();
    this.steeringWheel.position.set(0.36, 0.835, 0.38);
    this.steeringWheel.rotation.x = 0.34;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.021, 14, 42), trimMat);
    this.steeringWheel.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.052, 22), trimMat);
    hub.rotation.x = Math.PI / 2;
    this.steeringWheel.add(hub);

    const spokeGeo = new THREE.BoxGeometry(0.135, 0.034, 0.026);
    const spokeL = new THREE.Mesh(spokeGeo, metalTrim);
    spokeL.position.set(-0.098, -0.01, 0);
    const spokeR = spokeL.clone();
    spokeR.position.x = 0.098;
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.125, 0.026), metalTrim);
    spokeB.position.set(0, -0.098, 0);
    this.steeringWheel.add(spokeL, spokeR, spokeB);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.24, 14), trimMat);
    col.rotation.x = Math.PI / 2;
    col.position.z = 0.14;
    this.steeringWheel.add(col);

    this.carRig.add(this.steeringWheel);

    // Słupki A — prawidłowo pochylone DO TYŁU (-0.64), połączone bez szczeliny z podsufitką!
    const pillarGeo = new THREE.BoxGeometry(0.072, 0.92, 0.082);
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#cbc7bf', roughness: 0.92 });
    const pillarL = new THREE.Mesh(pillarGeo, pillarMat);
    pillarL.position.set(0.84, 1.21, 0.58);
    pillarL.rotation.x = -0.64;
    pillarL.rotation.z = 0.11;
    const pillarR = new THREE.Mesh(pillarGeo, pillarMat);
    pillarR.position.set(-0.84, 1.21, 0.58);
    pillarR.rotation.x = -0.64;
    pillarR.rotation.z = -0.11;
    this.carRig.add(pillarL, pillarR);

    const roofEdge = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 0.42), pillarMat);
    roofEdge.position.set(0, 1.56, 0.24);
    this.carRig.add(roofEdge);

    // Lusterko wsteczne wewnętrzne (smuklejsze i wyżej przy szybie)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 8), trimMat);
    stem.position.set(0, 1.50, 0.45);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.056, 0.026), trimMat);
    mirror.position.set(0, 1.445, 0.44);
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.198, 0.042),
      new THREE.MeshStandardMaterial({ color: '#7090b2', roughness: 0.14, metalness: 0.8 })
    );
    mirrorGlass.position.set(0, 1.445, 0.425);
    mirrorGlass.rotation.y = Math.PI;
    this.carRig.add(stem, mirror, mirrorGlass);

    // Lusterka boczne (obudowy widoczne za słupkami)
    const sideHousingGeo = new THREE.BoxGeometry(0.18, 0.105, 0.095);
    const mirrorL = new THREE.Mesh(sideHousingGeo, bluePaint);
    mirrorL.position.set(1.02, 0.99, 0.72);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = -1.02;
    this.carRig.add(mirrorL, mirrorR);

    // Lekka poświata szyby czołowej dopasowana do pochylenia słupków A
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.88), glassTint);
    windshield.position.set(0, 1.21, 0.62);
    windshield.rotation.y = Math.PI;
    windshield.rotation.x = 0.64;
    this.carRig.add(windshield);

    // Kamera fotela kierowcy zamontowana w kabinie (lewa strona = +0.36, naturalny dystans od kierownicy)
    this.driverHead = new THREE.Group();
    this.driverHead.position.set(0.36, 1.24, -0.08);
    this.driverHead.add(this.camera);
    this.camera.position.set(0, 0, 0);
    // W układzie lokalnym auta przód = +Z (patrzymy na +Z)
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(-0.07, Math.PI, 0);
    this.carRig.add(this.driverHead);
    this.carRig.add(this.cabinFillLight);
  }

  /**
   * Ustawia pojazd na starcie trasy (w prawdziwej pozycji i kierunku OSM, na prawym pasie).
   */
  setCarPose(x, z, headingRad) {
    // Przesunięcie na prawy pas (~1.45 m w prawo od osi drogi)
    const rightX = -Math.cos(headingRad) * 1.45;
    const rightZ = Math.sin(headingRad) * 1.45;
    this.carPos.set(x + rightX, 0, z + rightZ);
    this.carHeading = headingRad;
    this.carRig.position.copy(this.carPos);
    this.carRig.rotation.y = headingRad;
  }

  look(dir) {
    if (dir === 'left') this.targetHeadYaw = 1.02;
    else if (dir === 'right') this.targetHeadYaw = -1.02;
    else this.targetHeadYaw = 0;
    this.onHeadTurn(dir);
  }

  setPaused(val) {
    this.paused = Boolean(val);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.resize();
    this.lastTime = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (!this.paused) {
        this.elapsed += dt;
        // Płynny obrót głowy kierowcy
        this.headYaw += (this.targetHeadYaw - this.headYaw) * Math.min(1, dt * 8.5);
        this.camera.rotation.y = Math.PI + this.headYaw;
        // Bardzo subtelny oddech kabiny (praca silnika na biegu jałowym)
        const idle = Math.sin(this.elapsed * 18) * 0.0005;
        this.driverHead.position.y = 1.24 + idle;
        this.driverHead.position.x = 0.36 + Math.sin(this.headYaw) * 0.05;
        this.renderer.render(this.scene, this.camera);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  }

  bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (this.paused) return;
      this.dragging = true;
      this.dragStartX = e.clientX;
      this.dragStartYaw = this.targetHeadYaw;
      dom.setPointerCapture?.(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging || this.paused) return;
      const dx = (e.clientX - this.dragStartX) / 180;
      this.targetHeadYaw = Math.max(-1.1, Math.min(1.1, this.dragStartYaw + dx));
      if (this.targetHeadYaw > 0.5) this.onHeadTurn('left');
      else if (this.targetHeadYaw < -0.5) this.onHeadTurn('right');
    });
    const endDrag = () => {
      this.dragging = false;
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
