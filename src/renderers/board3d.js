import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BOARD_MAP, COLOR_THEMES, ORIGINAL_ASSETS, getPawnCoords } from '../../shared/boardData.js';
import { MINIATURE_CATALOG, getPawnCharacterName, getPawnModelId } from '../../shared/modelsCatalog.js';

const MINIATURE_MAP = new Map(MINIATURE_CATALOG.map((m) => [m.id, m]));

// Baja los brazos de modelos en T-pose (como Imp) usando dirección en espacio mundo
function relaxTposeArms(root) {
  root.updateMatrixWorld(true);
  const pairs = [
    ['upperarm_l', 'lowerarm_l'],
    ['upperarm_r', 'lowerarm_r'],
  ];
  const worldDown = new THREE.Vector3(0, -1, 0);
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const qWorld = new THREE.Quaternion();
  const qParent = new THREE.Quaternion();
  const qDelta = new THREE.Quaternion();

  for (const [upperName, lowerName] of pairs) {
    const upper = root.getObjectByName(upperName);
    const lower = root.getObjectByName(lowerName);
    if (!upper || !lower || !upper.parent) continue;
    upper.getWorldPosition(p0);
    lower.getWorldPosition(p1);
    const armDir = p1.sub(p0).normalize();
    const axis = armDir.clone().cross(worldDown);
    if (axis.lengthSq() < 1e-4) continue;
    axis.normalize();
    qDelta.setFromAxisAngle(axis, THREE.MathUtils.degToRad(58));
    upper.getWorldQuaternion(qWorld);
    upper.parent.getWorldQuaternion(qParent);
    upper.quaternion.copy(qParent.invert().multiply(qDelta).multiply(qWorld));
    upper.updateMatrixWorld(true);
  }
}
const FACTION_PAINT = {
  morado: { hex: 0x6b21a8, dark: 0x4c1d95, light: 0xc084fc },
  azul: { hex: 0x1d4ed8, dark: 0x1e3a8a, light: 0x60a5fa },
  verde: { hex: 0x047857, dark: 0x064e3b, light: 0x34d399 },
  amarillo: { hex: 0xb45309, dark: 0x92400e, light: 0xfacc15 },
};

const BOARD_SIZE = 15;

function percentToWorld(xPct, yPct) {
  return {
    x: ((xPct - 50) / 100) * BOARD_SIZE,
    z: ((yPct - 50) / 100) * BOARD_SIZE,
  };
}

function createDiceFaceTexture(value, bgHex = '#f0f0f0', borderHex = '#f1c40f') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  const pipCoords = {
    1: [[128, 128]],
    2: [[72, 72], [184, 184]],
    3: [[72, 72], [128, 128], [184, 184]],
    4: [[72, 72], [184, 72], [72, 184], [184, 184]],
    5: [[72, 72], [184, 72], [128, 128], [72, 184], [184, 184]],
    6: [[72, 68], [184, 68], [72, 128], [184, 128], [72, 188], [184, 188]],
  };

  for (const [px, py] of pipCoords[value] || []) {
    ctx.beginPath();
    ctx.arc(px, py, 23, 0, Math.PI * 2);
    ctx.fillStyle = '#09090b';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Recorta automáticamente cualquier imagen cuadrada en un círculo perfecto con zoom ligero
// para eliminar las esquinas cuadradas del PNG original sin perder nitidez.
function createCircularCroppedTexture(img, theme) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Recorte circular
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  // Fondo del color del jugador por si el PNG tiene transparencia
  const bg = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  bg.addColorStop(0, theme.light);
  bg.addColorStop(1, theme.dark);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Dibujar imagen con zoom 1.18x para ocultar las esquinas cuadradas originales
  const zoom = 1.18;
  const drawSize = size * zoom;
  const offset = (size - drawSize) / 2;
  ctx.drawImage(img, offset, offset, drawSize, drawSize);
  ctx.restore();

  // Aro interior dorado metálico fino
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
  ctx.strokeStyle = '#f1c40f';
  ctx.lineWidth = 6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createFallbackPawnTexture(color) {
  const theme = COLOR_THEMES[color];
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
  grad.addColorStop(0, theme.light);
  grad.addColorStop(0.7, theme.hex);
  grad.addColorStop(1, theme.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#f1c40f';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = 'bold 104px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(theme.emoji, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Board3DRenderer {
  constructor(container, onPawnSelect, boardSkin = ORIGINAL_ASSETS.boardUrl) {
    this.container = container;
    this.onPawnSelect = onPawnSelect;
    this.boardSkin = boardSkin;
    this.active = false;
    this.rafId = null;
    this.clock = new THREE.Clock();

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin('anonymous');
    this.gltfLoader = new GLTFLoader();
    this.modelCache = new Map();

    this.pawnTextures = new Map();
    this.pawnMeshes = new Map();
    this.labelTextureCache = new Map();
    this.portalRings = [];
    this.energyBeams = [];
    this.sparkSystems = [];
    this.startRunes = [];
    this.destMarkersGroup = new THREE.Group();
    this.destBeacons = [];
    this.vectorGroup = null;
    this.boardTopPlane = null;
    this.nexusCrystal = null;
    this.nexusRing = null;
    this.nexusOuterRing = null;
    this.diceMesh = null;
    this.diceAnim = null;
    this.movableIds = new Set();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pendingPaths = new Map();
    this.delayedMoves = new Map();
    this.victorySuction = null;
    this.pendingVictorySuctionDelay = null;
    this.turnGlowMat = null;
    this.turnRimLight = null;

    this.initScene();
    this.preloadPawnTextures();
    this.buildBoardGeometry();
    this.buildElementalGoalEffects();
    this.buildDice3D();
    this.bindEvents();
    this.setBoardSkin(this.boardSkin);
  }

  preloadPawnTextures() {
    for (const [color, theme] of Object.entries(COLOR_THEMES)) {
      const fallback = createFallbackPawnTexture(color);
      this.pawnTextures.set(color, fallback);

      // Prioridad 1: archivo local personalizado en /assets/pawns/<color>.png
      // Prioridad 2: imagen original de Imgur recortada en círculo perfecto
      const tryLoad = (url, nextFallbackUrl = null) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const croppedTex = createCircularCroppedTexture(img, theme);
          this.pawnTextures.set(color, croppedTex);
          for (const entry of this.pawnMeshes.values()) {
            if (entry.color === color && entry.topCapMat) {
              entry.topCapMat.map = croppedTex;
              entry.topCapMat.needsUpdate = true;
            }
          }
        };
        img.onerror = () => {
          if (nextFallbackUrl) tryLoad(nextFallbackUrl, null);
        };
        img.src = url;
      };

      tryLoad(`/assets/pawns/${color}.png`, theme.pawnImg);
    }
  }

  initScene() {
    const width = this.container.clientWidth || 720;
    const height = this.container.clientHeight || 720;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05060b);
    this.scene.fog = new THREE.FogExp2(0x05060b, 0.014);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(0, 15.2, 13.0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minDistance = 7.5;
    this.controls.maxDistance = 28;
    this.controls.target.set(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xfef3c7, 0.8);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    dirLight.position.set(8, 22, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    const d = 11;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x9b59b6, 0.85);
    rimLight.position.set(-12, 10, -10);
    this.scene.add(rimLight);
    this.turnRimLight = rimLight;

    this.nexusLight = new THREE.PointLight(0x5dade2, 2.2, 10);
    this.nexusLight.position.set(0, 2.3, 0);
    this.scene.add(this.nexusLight);
    this.scene.add(this.destMarkersGroup);
  }

  buildBoardGeometry() {
    // Mesa base de obsidiana
    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_SIZE + 1.2, 0.72, BOARD_SIZE + 1.2),
      new THREE.MeshStandardMaterial({ color: 0x0b0e17, roughness: 0.42, metalness: 0.45 })
    );
    baseMesh.position.y = -0.37;
    baseMesh.receiveShadow = true;
    this.scene.add(baseMesh);

    // Marco dorado estilo grimorio / Héroes del Portal (original limpio)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.24,
      metalness: 0.88,
    });
    const half = (BOARD_SIZE + 1.2) / 2;
    const borders = [
      [BOARD_SIZE + 1.4, 0.28, 0.24, 0, 0.03, -half],
      [BOARD_SIZE + 1.4, 0.28, 0.24, 0, 0.03, half],
      [0.24, 0.28, BOARD_SIZE + 1.4, -half, 0.03, 0],
      [0.24, 0.28, BOARD_SIZE + 1.4, half, 0.03, 0],
    ];
    for (const [w, h, d, x, y, z] of borders) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, z);
      this.scene.add(m);
    }

    // Superficie superior para proyectar el tablero original o personalizado
    this.boardTopPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.08 })
    );
    this.boardTopPlane.rotation.x = -Math.PI / 2;
    this.boardTopPlane.position.y = 0.01;
    this.boardTopPlane.receiveShadow = true;
    this.scene.add(this.boardTopPlane);

    // Grupo vectorial con casillas CIRCULARES iluminadas y borde dorado (visibles sobre obsidiana)
    this.vectorGroup = new THREE.Group();
    const circleTileGeo = new THREE.CylinderGeometry(0.41, 0.44, 0.08, 28);
    const tileRimGeo = new THREE.RingGeometry(0.35, 0.41, 28);
    const normalRimMat = new THREE.MeshBasicMaterial({
      color: 0xe2d09a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    BOARD_MAP.generalPath.forEach((sq) => {
      if (sq.isPortal) return; // Los portales tienen su propio sello circular wireframe
      const pos = percentToWorld(sq.x, sq.y);
      let color = 0x3b4970;
      let emissive = 0x263966;
      let emissiveInt = 0.62;
      if (sq.isStart) {
        color = COLOR_THEMES[sq.isStart].three;
        emissive = color;
        emissiveInt = 0.72;
      } else if (sq.isEntry) {
        color = COLOR_THEMES[sq.isEntry].threeLight;
        emissive = COLOR_THEMES[sq.isEntry].three;
        emissiveInt = 0.58;
      }
      const tile = new THREE.Mesh(
        circleTileGeo,
        new THREE.MeshStandardMaterial({
          color,
          emissive,
          emissiveIntensity: emissiveInt,
          roughness: 0.28,
          metalness: 0.3,
        })
      );
      tile.position.set(pos.x, 0.04, pos.z);
      tile.receiveShadow = true;
      this.vectorGroup.add(tile);

      if (!sq.isStart && !sq.isEntry) {
        const rim = new THREE.Mesh(tileRimGeo, normalRimMat);
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(pos.x, 0.083, pos.z);
        this.vectorGroup.add(rim);
      }
    });
    // Bases de los 4 colores con aro luminoso sutil en modo vectorial 3D
    const baseRingGeo = new THREE.RingGeometry(0.36, 0.44, 28);
    Object.entries(BOARD_MAP.bases).forEach(([color, baseDef]) => {
      const spots = Array.isArray(baseDef) ? baseDef : baseDef?.slots || [];
      const theme = COLOR_THEMES[color];
      if (!theme) return;
      const baseRimMat = new THREE.MeshBasicMaterial({
        color: theme.threeLight,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      });
      spots.forEach((sq) => {
        const pos = percentToWorld(sq.x, sq.y);
        const br = new THREE.Mesh(baseRingGeo, baseRimMat);
        br.rotation.x = -Math.PI / 2;
        br.position.set(pos.x, 0.045, pos.z);
        this.vectorGroup.add(br);
      });
    });
    Object.entries(BOARD_MAP.finalPaths).forEach(([color, squares]) => {
      const theme = COLOR_THEMES[color];
      squares.forEach((sq, idx) => {
        const pos = percentToWorld(sq.x, sq.y);
        const isGoal = idx === squares.length - 1;
        const tile = new THREE.Mesh(
          new THREE.CylinderGeometry(isGoal ? 0.46 : 0.4, isGoal ? 0.48 : 0.43, 0.09, 28),
          new THREE.MeshStandardMaterial({
            color: isGoal ? theme.threeLight : theme.three,
            emissive: theme.three,
            emissiveIntensity: isGoal ? 0.65 : 0.35,
            roughness: 0.3,
            metalness: 0.4,
          })
        );
        tile.position.set(pos.x, 0.045, pos.z);
        tile.receiveShadow = true;
        this.vectorGroup.add(tile);
      });
    });
    this.scene.add(this.vectorGroup);

    // Salidas y Entradas: doble resplandor circular luminoso en 3D
    BOARD_MAP.generalPath
      .filter((sq) => sq.isStart || sq.isEntry)
      .forEach((sq) => {
        const pos = percentToWorld(sq.x, sq.y);
        const theme = COLOR_THEMES[sq.isStart || sq.isEntry];
        const outerRing = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.48, 32),
          new THREE.MeshBasicMaterial({
            color: theme.threeLight,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78,
          })
        );
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.set(pos.x, 0.05, pos.z);
        this.scene.add(outerRing);
        this.startRunes.push(outerRing);

        const softGlow = new THREE.Mesh(
          new THREE.CircleGeometry(0.38, 32),
          new THREE.MeshBasicMaterial({
            color: theme.three,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
          })
        );
        softGlow.rotation.x = -Math.PI / 2;
        softGlow.position.set(pos.x, 0.045, pos.z);
        this.scene.add(softGlow);
      });

    // Portales 3D circulares con pentagrama wireframe de líneas luminosas (sin fondo sólido)
    BOARD_MAP.generalPath
      .filter((sq) => sq.isPortal)
      .forEach((sq) => {
        const pos = percentToWorld(sq.x, sq.y);
        const portalGroup = new THREE.Group();
        portalGroup.position.set(pos.x, 0.07, pos.z);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.42, 0.032, 12, 36),
          new THREE.MeshStandardMaterial({
            color: 0x67e8f9,
            emissive: 0x06b6d4,
            emissiveIntensity: 1.0,
          })
        );
        ring.rotation.x = Math.PI / 2;
        portalGroup.add(ring);

        // Pentagrama wireframe circular de 5 puntas en 3D
        const starPts = [];
        const order = [0, 2, 4, 1, 3, 0];
        for (const idx of order) {
          const a = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
          starPts.push(new THREE.Vector3(Math.cos(a) * 0.39, 0.02, Math.sin(a) * 0.39));
        }
        const starLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(starPts),
          new THREE.LineBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.92 })
        );
        portalGroup.add(starLine);

        this.scene.add(portalGroup);
        this.portalRings.push(portalGroup);
      });

    // Nexo Central 3D: Cubo + Octaedro Wireframe (solo líneas luminosas, sin fondo sólido)
    const nexusPos = percentToWorld(BOARD_MAP.portalGeneral.x, BOARD_MAP.portalGeneral.y);
    this.nexusCrystal = new THREE.Group();
    this.nexusCrystal.position.set(nexusPos.x, 1.45, nexusPos.z);

    const cubeWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.68, 0.68, 0.68)),
      new THREE.LineBasicMaterial({ color: 0xf7dc6f, transparent: true, opacity: 0.92 })
    );
    const innerWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.46, 0)),
      new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95 })
    );
    this.nexusCrystal.add(cubeWire);
    this.nexusCrystal.add(innerWire);
    this.scene.add(this.nexusCrystal);

    this.nexusRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.045, 16, 40),
      new THREE.MeshStandardMaterial({
        color: 0xf1c40f,
        emissive: 0xb7950b,
        emissiveIntensity: 0.7,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    this.nexusRing.rotation.x = Math.PI / 2;
    this.nexusRing.position.set(nexusPos.x, 0.12, nexusPos.z);
    this.scene.add(this.nexusRing);

    this.nexusOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.025, 12, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
      })
    );
    this.nexusOuterRing.rotation.x = Math.PI / 2;
    this.nexusOuterRing.position.set(nexusPos.x, 0.18, nexusPos.z);
    this.scene.add(this.nexusOuterRing);
  }

  // --- EFECTOS 3D ELEMENTALES EN LAS 4 METAS (Inspirados en los rayos de energía del tablero original) ---
  buildElementalGoalEffects() {
    Object.entries(BOARD_MAP.finalPaths).forEach(([color, squares]) => {
      const theme = COLOR_THEMES[color];
      const start = percentToWorld(squares[0].x, squares[0].y);
      const end = percentToWorld(squares[squares.length - 1].x, squares[squares.length - 1].y);

      const startVec = new THREE.Vector3(start.x, 0.12, start.z);
      const endVec = new THREE.Vector3(end.x, 0.16, end.z);
      const midVec = startVec.clone().lerp(endVec, 0.5);
      const length = startVec.distanceTo(endVec) + 0.7;

      // 1. Haz de energía translúcido sobre el camino final (Kamehameha azul, Rayo amarillo, Fuego morado, Flecha verde)
      const beamGeo = new THREE.CylinderGeometry(0.11, 0.22, length, 14, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: theme.threeLight,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.copy(midVec);
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        endVec.clone().sub(startVec).normalize()
      );
      this.scene.add(beam);
      this.energyBeams.push({ mesh: beam, baseOpacity: 0.24, phase: Math.random() * Math.PI * 2 });

      // 2. Halo en la casilla de coronación (meta final)
      const goalHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.52, 28),
        new THREE.MeshBasicMaterial({
          color: theme.threeLight,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        })
      );
      goalHalo.rotation.x = -Math.PI / 2;
      goalHalo.position.set(end.x, 0.05, end.z);
      this.scene.add(goalHalo);
      this.startRunes.push(goalHalo);

      // 3. Partículas / chispas elementales fluyendo hacia la meta
      const count = 26;
      const positions = new Float32Array(count * 3);
      const progress = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        progress[i] = Math.random();
        const p = startVec.clone().lerp(endVec, progress[i]);
        positions[i * 3] = p.x + (Math.random() - 0.5) * 0.45;
        positions[i * 3 + 1] = 0.1 + Math.random() * 0.55;
        positions[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.45;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        color: theme.threeLight,
        size: 0.16,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const points = new THREE.Points(pGeo, pMat);
      this.scene.add(points);
      this.sparkSystems.push({ points, startVec, endVec, progress });
    });
  }

  setBoardSkin(skin) {
    this.boardSkin = skin || ORIGINAL_ASSETS.boardUrl;
    const isVector = this.boardSkin === 'vector';
    if (this.vectorGroup) this.vectorGroup.visible = isVector;
    if (this.boardTopPlane) this.boardTopPlane.visible = !isVector;

    if (!isVector && this.boardTopPlane) {
      this.textureLoader.load(
        this.boardSkin,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 8;
          this.boardTopPlane.material.map = tex;
          this.boardTopPlane.material.color.setHex(0xffffff);
          this.boardTopPlane.material.needsUpdate = true;
        },
        undefined,
        () => {
          if (this.vectorGroup) this.vectorGroup.visible = true;
          if (this.boardTopPlane) this.boardTopPlane.visible = false;
        }
      );
    }
  }

  buildDice3D(colorKey = 'amarillo') {
    const theme = COLOR_THEMES[colorKey] || COLOR_THEMES.amarillo;
    const faceOrder = [2, 5, 1, 6, 3, 4];
    const materials = faceOrder.map(
      (val) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(val, theme.hex, theme.light),
          roughness: 0.25,
          metalness: 0.2,
        })
    );
    if (this.diceMesh) this.scene.remove(this.diceMesh);
    this.diceMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), materials);
    this.diceMesh.position.set(0, 3.2, 0);
    this.diceMesh.castShadow = true;
    this.diceMesh.visible = false;
    this.scene.add(this.diceMesh);
  }

  triggerDiceRoll(value, colorKey = 'amarillo') {
    this.buildDice3D(colorKey);
    const targetRotations = {
      1: [0, 0, 0],
      6: [Math.PI, 0, 0],
      2: [0, 0, Math.PI / 2],
      5: [0, 0, -Math.PI / 2],
      3: [-Math.PI / 2, 0, 0],
      4: [Math.PI / 2, 0, 0],
    };
    const [tx, ty, tz] = targetRotations[value] || [0, 0, 0];
    this.diceMesh.visible = true;
    this.diceAnim = {
      elapsed: 0,
      duration: 1.05,
      hideAfter: 2.7,
      startRot: [Math.random() * 6, Math.random() * 6, Math.random() * 6],
      endRot: [tx + Math.PI * 4, ty + Math.PI * 2, tz + Math.PI * 2],
    };
  }

  // --- FICHAS 3D RELIQUIA CON RECORTADO CIRCULAR PERFECTO EN LA CAPA SUPERIOR ---
  createPawnMesh(pawn) {
    const theme = COLOR_THEMES[pawn.color];
    const group = new THREE.Group();
    group.userData.pawnId = pawn.id;

    // Pedestal metálico oscuro biselado
    const baseBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.5, 0.26, 36),
      new THREE.MeshStandardMaterial({
        color: 0x0f121a,
        metalness: 0.82,
        roughness: 0.22,
      })
    );
    baseBody.position.y = 0.13;
    baseBody.castShadow = true;
    baseBody.receiveShadow = true;
    baseBody.userData.pawnId = pawn.id;
    group.add(baseBody);

    // Aro de energía del color del jugador
    const colorBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.042, 12, 36),
      new THREE.MeshStandardMaterial({
        color: theme.three,
        emissive: theme.three,
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.2,
      })
    );
    colorBand.rotation.x = Math.PI / 2;
    colorBand.position.y = 0.255;
    colorBand.userData.pawnId = pawn.id;
    group.add(colorBand);

    // 4 gemas doradas en el borde
    const gemGeo = new THREE.OctahedronGeometry(0.08, 0);
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xf1c40f,
      emissive: theme.three,
      emissiveIntensity: 0.4,
      metalness: 0.88,
      roughness: 0.15,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.set(Math.cos(a) * 0.47, 0.21, Math.sin(a) * 0.47);
      gem.rotation.y = a;
      gem.userData.pawnId = pawn.id;
      group.add(gem);
    }

    // Capa superior circular PERFECTA (sin bordes blancos ni esquinas cuadradas)
    const topCapMat = new THREE.MeshStandardMaterial({
      map: this.pawnTextures.get(pawn.color),
      transparent: true,
      roughness: 0.2,
      metalness: 0.1,
    });
    const topCap = new THREE.Mesh(new THREE.CircleGeometry(0.41, 36), topCapMat);
    topCap.rotation.x = -Math.PI / 2;
    topCap.position.y = 0.275;
    topCap.userData.pawnId = pawn.id;
    group.add(topCap);

    // Anillo giroscópico flotante sutil
    const gyroRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.02, 10, 36),
      new THREE.MeshStandardMaterial({
        color: theme.threeLight,
        emissive: theme.three,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
      })
    );
    gyroRing.position.y = 0.32;
    gyroRing.rotation.x = Math.PI / 2.6;
    gyroRing.name = 'gyroRing';
    group.add(gyroRing);

    // Halo dorado brillante cuando la ficha es movible
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.68, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf7dc6f,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.03;
    halo.visible = false;
    halo.name = 'movableHalo';
    group.add(halo);

    // Domo de Escudo (Modo Progreso Nivel 2)
    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0x5dade2,
        emissive: 0x2980b9,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.28,
      })
    );
    shield.position.y = 0.32;
    shield.visible = false;
    shield.name = 'shieldDome';
    group.add(shield);

    // Área de clic invisible ligeramente más grande para facilitar clics/toques desde cualquier ángulo 3D
    const hitCollider = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.75, 16),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitCollider.position.y = 0.36;
    hitCollider.userData.pawnId = pawn.id;
    group.add(hitCollider);

    // Asegurar que todo hijo del grupo conozca su pawnId
    group.traverse((child) => {
      child.userData.pawnId = pawn.id;
    });

    return { group, topCapMat };
  }

  queuePath(pawnId, color, steps) {
    if (!pawnId || !Array.isArray(steps) || steps.length <= 1) return;
    this.pendingPaths.set(pawnId, { color, steps: [...steps] });
  }

  delayPawnMove(pawnId, delaySec) {
    if (!pawnId || !(delaySec > 0)) return;
    this.delayedMoves.set(pawnId, delaySec);
  }

  queueVictoryPortalSuction(delaySec = 0) {
    this.pendingVictorySuctionDelay = Math.max(0, Number(delaySec) || 0);
  }

  startVictoryPortalSuction(state, delaySec = 0) {
    if (!state?.pawns) return false;
    const targets = state.pawns.filter(
      (p) => p.color !== state.winner && p.state !== 'base' && !p.finished && p.state !== 'finished'
    );
    if (targets.length === 0) return false;

    let anyAssigned = false;
    for (const pawn of targets) {
      const entry = this.pawnMeshes.get(pawn.id);
      if (!entry) continue;
      const sx = entry.mesh.position.x;
      const sz = entry.mesh.position.z;
      const startRadius = Math.hypot(sx, sz);
      const startAngle = Math.atan2(sz, sx);
      const stagger = Math.min(0.32, (startRadius / 9) * 0.22);

      entry.suction = {
        elapsed: -(delaySec + stagger),
        duration: 1.25,
        startRadius,
        startAngle,
        done: false,
      };
      entry.pathQueue = [];
      entry.moveDelay = 0;
      entry.moveProgress = 1;
      entry.isPortalWarp = false;

      const halo = entry.mesh.getObjectByName('movableHalo');
      if (halo) halo.visible = false;
      const nameSprite = entry.mesh.getObjectByName('charNameSprite');
      if (nameSprite) nameSprite.visible = false;
      anyAssigned = true;
    }

    if (!anyAssigned) return false;
    this.victorySuction = {
      elapsed: -delaySec,
      duration: 1.65,
      active: true,
    };
    return true;
  }

  renderState(state, canInteract = true) {
    if (!state) return;

    if (!state.winner && (this.victorySuction || this.pendingVictorySuctionDelay !== null)) {
      this.victorySuction = null;
      this.pendingVictorySuctionDelay = null;
      for (const entry of this.pawnMeshes.values()) {
        entry.suction = null;
        entry.mesh.visible = true;
        entry.mesh.scale.setScalar(1);
        entry.mesh.rotation.set(0, 0, 0);
      }
      if (this.nexusRing) this.nexusRing.scale.setScalar(1);
      if (this.nexusOuterRing) this.nexusOuterRing.scale.setScalar(1);
    }

    this.movableIds = new Set(canInteract ? state.movablePawnIds || [] : []);
    const visiblePawns = state.pawns.filter((p) => !p.finished && p.state !== 'finished');

    const groups = new Map();
    for (const p of visiblePawns) {
      const key =
        p.state === 'base'
          ? `base-${p.id}`
          : `${p.state}-${p.state === 'final' ? p.color : ''}-${p.pathIndex}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }

    const activeIds = new Set();

    for (const pawn of visiblePawns) {
      activeIds.add(pawn.id);
      let entry = this.pawnMeshes.get(pawn.id);
      const coords = getPawnCoords(pawn);
      const world = percentToWorld(coords.x, coords.y);

      const key =
        pawn.state === 'base'
          ? `base-${pawn.id}`
          : `${pawn.state}-${pawn.state === 'final' ? pawn.color : ''}-${pawn.pathIndex}`;
      const group = groups.get(key) || [pawn];
      const idxInGroup = group.findIndex((p) => p.id === pawn.id);

      let ox = 0;
      let oz = 0;
      if (group.length > 1) {
        const angle = (idxInGroup / group.length) * Math.PI * 2;
        const r = 0.34;
        ox = Math.cos(angle) * r;
        oz = Math.sin(angle) * r;
      }

      const targetPos = new THREE.Vector3(world.x + ox, 0.05, world.z + oz);

      if (!entry) {
        const { group: mesh, topCapMat } = this.createPawnMesh(pawn);
        mesh.position.copy(targetPos);
        this.scene.add(mesh);
        entry = {
          mesh,
          topCapMat,
          color: pawn.color,
          lastState: pawn.state,
          fromPos: targetPos.clone(),
          targetPos: targetPos.clone(),
          pathQueue: [],
          isPortalWarp: false,
          moveDelay: 0,
          moveProgress: 1,
          appliedModelKey: null,
          miniatureSlot: null,
        };
        this.pawnMeshes.set(pawn.id, entry);
      } else if (!entry.suction) {
        const queued = this.pendingPaths.get(pawn.id);
        const delaySec = this.delayedMoves.get(pawn.id) || 0;
        if (delaySec > 0) this.delayedMoves.delete(pawn.id);
        const wasInPortal = entry.lastState === 'portal-nexus';
        const nowInPortal = pawn.state === 'portal-nexus';
        entry.lastState = pawn.state;

        if (queued && queued.steps.length > 1) {
          this.pendingPaths.delete(pawn.id);
          const waypoints = queued.steps.map((step, sIdx) => {
            const isWarp = step.state === 'portal-nexus' || (sIdx === 0 && wasInPortal);
            if (sIdx === queued.steps.length - 1) {
              return { pos: targetPos.clone(), isPortalWarp: isWarp || nowInPortal };
            }
            const sc = getPawnCoords({
              color: pawn.color,
              state: step.state,
              pathIndex: step.pathIndex,
              index: pawn.index,
            });
            const sw = percentToWorld(sc.x, sc.y);
            return { pos: new THREE.Vector3(sw.x, 0.05, sw.z), isPortalWarp: isWarp };
          });
          const firstWp = waypoints.shift();
          entry.fromPos.copy(entry.mesh.position);
          entry.fromPos.y = 0.05;
          entry.targetPos.copy(firstWp.pos);
          entry.isPortalWarp = Boolean(firstWp.isPortalWarp);
          entry.pathQueue = waypoints;
          entry.moveDelay = 0;
          entry.moveProgress = 0;
        } else if (entry.targetPos.distanceTo(targetPos) > 0.05 && (!entry.pathQueue || entry.pathQueue.length === 0)) {
          entry.fromPos.copy(entry.mesh.position);
          entry.fromPos.y = 0.05;
          entry.targetPos.copy(targetPos);
          entry.isPortalWarp = Boolean(wasInPortal || nowInPortal);
          entry.pathQueue = [];
          entry.moveDelay = delaySec;
          entry.moveProgress = 0;
        }
      }

      const halo = entry.mesh.getObjectByName('movableHalo');
      if (halo) halo.visible = this.movableIds.has(pawn.id);

      const shield = entry.mesh.getObjectByName('shieldDome');
      if (shield) shield.visible = state.shieldedPawnId === pawn.id;

      // Cargar/aplicar miniatura 3D del jugador si eligió un personaje
      const mCfg = state.playerModels?.[pawn.color];
      if (mCfg) {
        this.ensurePawnMiniature(entry, pawn, mCfg);
      }
      const charName = getPawnCharacterName(
        state.playerModels,
        pawn.color,
        pawn.index,
        state.numPawnsPerPlayer
      );
      const modelId = getPawnModelId(state.playerModels, pawn.color, pawn.index);
      this.ensurePawnNameSprite(entry, pawn, charName, modelId === 'classic');
      const nameSprite = entry.mesh.getObjectByName('charNameSprite');
      if (nameSprite) nameSprite.visible = this.movableIds.has(pawn.id) && !entry.suction;
    }

    if (state.winner && this.pendingVictorySuctionDelay !== null && !this.victorySuction) {
      const delaySec = this.pendingVictorySuctionDelay;
      this.pendingVictorySuctionDelay = null;
      this.startVictoryPortalSuction(state, delaySec);
    }

    for (const [id, entry] of this.pawnMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.pawnMeshes.delete(id);
      }
    }

    // Iluminar casillas destino en 3D cuando se elige ficha
    this.destMarkersGroup.clear();
    this.destBeacons = [];
    if (state.phase === 'selecting_pawn' && state.movablePawnHints) {
      const activeColor = state.playerColors[state.currentPlayerIndex];
      const activeTheme = COLOR_THEMES[activeColor] || COLOR_THEMES.amarillo;

      Object.values(state.movablePawnHints).forEach((hint) => {
        if (!hint?.destCoords) return;
        const pos = percentToWorld(hint.destCoords.x, hint.destCoords.y);
        const isCapture = hint.actionType === 'capture';
        const isGoal = hint.actionType === 'goal';
        const isPortal = hint.actionType === 'portal';
        const hexColor = isCapture ? 0xef4444 : isGoal ? 0xf1c40f : isPortal ? 0x22d3ee : activeTheme.threeLight;

        const beaconGroup = new THREE.Group();
        beaconGroup.position.set(pos.x, 0.055, pos.z);

        // Anillo exterior limpio sobre la casilla destino
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.48, 32),
          new THREE.MeshBasicMaterial({
            color: hexColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.userData.pawnId = hint.pawnId;
        beaconGroup.add(ring);

        // Disco interior suave de enfoque (sin rayo cilindro tipo OVNI)
        const innerDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.32, 28),
          new THREE.MeshBasicMaterial({
            color: hexColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isCapture ? 0.28 : 0.18,
            depthWrite: false,
          })
        );
        innerDisc.rotation.x = -Math.PI / 2;
        innerDisc.position.y = -0.005;
        beaconGroup.add(innerDisc);

        // Cristal flotante RPG apuntando hacia la casilla destino
        const crystalGeo = new THREE.OctahedronGeometry(isCapture ? 0.2 : 0.16, 0);
        const crystal = new THREE.Mesh(
          crystalGeo,
          new THREE.MeshStandardMaterial({
            color: hexColor,
            emissive: hexColor,
            emissiveIntensity: 0.65,
            roughness: 0.18,
            metalness: 0.45,
          })
        );
        crystal.scale.set(0.85, 1.45, 0.85);
        crystal.position.y = 0.68;
        crystal.userData.pawnId = hint.pawnId;
        beaconGroup.add(crystal);

        this.destMarkersGroup.add(beaconGroup);
        this.destBeacons.push({ group: beaconGroup, ring, crystal, isCapture });
      });
    }
  }

  setCameraPreset(preset) {
    if (preset === 'top') {
      this.camera.position.set(0, 21.0, 0.6);
    } else if (preset === 'cinema') {
      this.camera.position.set(12.2, 10.2, 13.0);
    } else {
      this.camera.position.set(0, 15.2, 13.0);
    }
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  bindEvents() {
    this.resizeRaf = null;
    this.onResize = () => {
      if (this.resizeRaf) cancelAnimationFrame(this.resizeRaf);
      this.resizeRaf = requestAnimationFrame(() => {
        this.resizeRaf = null;
        if (!this.container || !this.renderer) return;
        const w = Math.max(120, this.container.clientWidth || 320);
        const h = Math.max(120, this.container.clientHeight || 320);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
      });
    };
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }

    this.pointerDownPos = { x: 0, y: 0 };
    this.onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    this.onPointerUp = (e) => {
      if (!this.active || this.movableIds.size === 0) return;
      // Ignorar si el usuario estuvo arrastrando la cámara orbital
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 10) return;

      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      // Solo hacer clic en las FICHAS movibles (no en las casillas destino ni en portales)
      const meshes = [];
      for (const [id, entry] of this.pawnMeshes.entries()) {
        if (this.movableIds.has(id)) meshes.push(entry.mesh);
      }
      const hits = this.raycaster.intersectObjects(meshes, true);
      for (const hit of hits) {
        let obj = hit.object;
        while (obj && !obj.userData?.pawnId) obj = obj.parent;
        const pawnId = obj?.userData?.pawnId;
        if (pawnId && this.movableIds.has(pawnId)) {
          this.onPawnSelect?.(pawnId);
          break;
        }
      }
    };
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
  }

  resume() {
    if (this.active) return;
    this.active = true;
    this.onResize();
    this.clock.start();
    const tick = () => {
      if (!this.active) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;

      // Animar portales circulares y Nexo
      this.portalRings.forEach((grp, i) => {
        grp.rotation.y = t * (1.2 + i * 0.2);
        const s = 1 + Math.sin(t * 3 + i) * 0.06;
        grp.scale.set(s, 1, s);
      });
      this.startRunes.forEach((r, i) => {
        r.material.opacity = 0.45 + Math.sin(t * 2.6 + i) * 0.25;
      });
      if (this.victorySuction?.active) {
        this.victorySuction.elapsed += dt;
        const { elapsed, duration } = this.victorySuction;
        if (elapsed >= 0 && elapsed <= duration) {
          const vp = elapsed / duration;
          const surge = Math.sin(vp * Math.PI);
          if (this.nexusCrystal) {
            this.nexusCrystal.rotation.y += dt * (3 + surge * 10);
            this.nexusCrystal.rotation.x = Math.sin(t * 2.5) * 0.3;
            this.nexusCrystal.position.y = 1.45 + surge * 0.45;
          }
          if (this.nexusRing) {
            this.nexusRing.rotation.z += dt * (4 + surge * 10);
            this.nexusRing.scale.setScalar(1 + surge * 0.55);
          }
          if (this.nexusOuterRing) {
            this.nexusOuterRing.rotation.z -= dt * (3.5 + surge * 9);
            this.nexusOuterRing.scale.setScalar(1 + surge * 0.55);
          }
        } else if (elapsed > duration) {
          this.victorySuction.active = false;
          if (this.nexusRing) this.nexusRing.scale.setScalar(1);
          if (this.nexusOuterRing) this.nexusOuterRing.scale.setScalar(1);
        }
      } else {
        if (this.nexusCrystal) {
          this.nexusCrystal.rotation.y = t * 1.1;
          this.nexusCrystal.rotation.x = Math.sin(t * 0.8) * 0.25;
          this.nexusCrystal.position.y = 1.45 + Math.sin(t * 2.2) * 0.16;
        }
        if (this.nexusRing) this.nexusRing.rotation.z = -t * 1.2;
        if (this.nexusOuterRing) this.nexusOuterRing.rotation.z = t * 0.9;
      }

      // Animar rayos de energía y partículas elementales en las 4 metas
      for (const b of this.energyBeams) {
        b.mesh.material.opacity = b.baseOpacity + Math.sin(t * 3.8 + b.phase) * 0.1;
      }
      for (const sys of this.sparkSystems) {
        const posArr = sys.points.geometry.attributes.position.array;
        for (let i = 0; i < sys.progress.length; i++) {
          sys.progress[i] = (sys.progress[i] + dt * 0.35) % 1;
          const p = sys.startVec.clone().lerp(sys.endVec, sys.progress[i]);
          posArr[i * 3] = p.x + Math.sin(t * 4 + i) * 0.22;
          posArr[i * 3 + 1] = 0.12 + Math.sin(sys.progress[i] * Math.PI) * 0.45;
          posArr[i * 3 + 2] = p.z + Math.cos(t * 4 + i) * 0.22;
        }
        sys.points.geometry.attributes.position.needsUpdate = true;
      }

      // Animar indicadores de destino 3D (anillo pulsante + cristal RPG flotante)
      this.destBeacons.forEach((b, i) => {
        const s = 1 + Math.sin(t * (b.isCapture ? 6.0 : 3.8) + i) * 0.11;
        b.ring.scale.set(s, s, 1);
        if (b.crystal) {
          b.crystal.rotation.y = t * 2.4 + i;
          b.crystal.position.y = 0.64 + Math.sin(t * 4.2 + i) * 0.14;
        }
      });

      // Animar fichas (salto casilla por casilla si tiene pathQueue, o succión al portal central en victoria)
      for (const [id, entry] of this.pawnMeshes.entries()) {
        if (entry.suction) {
          if (entry.suction.done) {
            entry.mesh.visible = false;
            continue;
          }
          entry.suction.elapsed += dt;
          if (entry.suction.elapsed < 0) continue;

          const u = Math.min(1, entry.suction.elapsed / entry.suction.duration);
          const easeIn = Math.pow(u, 1.85);
          const r = entry.suction.startRadius * (1 - easeIn);
          const theta = entry.suction.startAngle + easeIn * Math.PI * 3.2;
          const sx = Math.cos(theta) * r;
          const sz = Math.sin(theta) * r;
          let sy;
          if (u < 0.65) {
            sy = 0.05 + Math.sin((u / 0.65) * Math.PI * 0.5) * 1.15;
          } else {
            const v = (u - 0.65) / 0.35;
            sy = 1.2 * (1 - v * v) - 0.48 * v;
          }
          const sc = u < 0.55 ? 1 - u * 0.25 : Math.max(0.001, (1 - (u - 0.55) / 0.45) * 0.86);

          entry.mesh.position.set(sx, sy, sz);
          entry.mesh.scale.setScalar(sc);
          entry.mesh.rotation.y = u * Math.PI * 7.5;
          entry.mesh.rotation.x = Math.sin(u * Math.PI) * 0.65;

          if (u >= 1) {
            entry.suction.done = true;
            entry.mesh.visible = false;
          }
          continue;
        }
        const isMovable = this.movableIds.has(id);
        const gyro = entry.mesh.getObjectByName('gyroRing');
        if (gyro) {
          gyro.rotation.z = t * (isMovable ? 4.2 : 1.4);
          gyro.rotation.y = t * (isMovable ? 2.5 : 0.7);
        }
        if (entry.moveDelay > 0) {
          entry.moveDelay = Math.max(0, entry.moveDelay - dt);
        } else if (entry.moveProgress < 1) {
          const isStepHop = entry.pathQueue && entry.pathQueue.length > 0;
          const speed = entry.isPortalWarp ? 1.85 : isStepHop ? 6.4 : 4.2;
          entry.moveProgress = Math.min(1, entry.moveProgress + dt * speed);
          const p = entry.moveProgress;

          if (entry.isPortalWarp) {
            if (p < 0.5) {
              // Fase 1: Engullido por el portal origen (gira, se encoge y se hunde)
              const u = p * 2;
              const s = Math.max(0.02, 1 - u * u);
              entry.mesh.position.set(entry.fromPos.x, 0.05 - u * 0.28, entry.fromPos.z);
              entry.mesh.scale.setScalar(s);
              entry.mesh.rotation.y = u * Math.PI * 3.5;
            } else {
              // Fase 2: Emerge del portal destino (sale girando y recuperando tamaño)
              const u = (p - 0.5) * 2;
              const easeOut = 1 - Math.pow(1 - u, 2);
              const s = Math.max(0.02, easeOut);
              entry.mesh.position.set(entry.targetPos.x, -0.23 + easeOut * 0.28, entry.targetPos.z);
              entry.mesh.scale.setScalar(s);
              entry.mesh.rotation.y = (1 - easeOut) * Math.PI * 2.5;
            }
          } else {
            entry.mesh.scale.setScalar(1);
            entry.mesh.rotation.y = 0;
            entry.mesh.position.lerpVectors(entry.fromPos, entry.targetPos, p);
            entry.mesh.position.y = 0.05 + Math.sin(p * Math.PI) * (isStepHop ? 0.58 : 0.85);
            if (entry.miniatureSlot) {
              const dx = entry.targetPos.x - entry.fromPos.x;
              const dz = entry.targetPos.z - entry.fromPos.z;
              if (Math.hypot(dx, dz) > 0.05) {
                entry.miniatureSlot.rotation.y = Math.atan2(dx, dz);
              }
            }
          }

          if (entry.moveProgress >= 1) {
            entry.mesh.scale.setScalar(1);
            entry.mesh.rotation.y = 0;
            entry.isPortalWarp = false;
            if (entry.pathQueue && entry.pathQueue.length > 0) {
              const nextWp = entry.pathQueue.shift();
              entry.fromPos.copy(entry.targetPos);
              entry.targetPos.copy(nextWp.pos);
              entry.isPortalWarp = Boolean(nextWp.isPortalWarp);
              entry.moveProgress = 0;
            }
          }
        } else if (isMovable) {
          entry.mesh.scale.setScalar(1);
          entry.mesh.rotation.y = 0;
          entry.mesh.position.y = 0.14 + Math.abs(Math.sin(t * 4.5)) * 0.22;
        } else {
          entry.mesh.scale.setScalar(1);
          entry.mesh.rotation.y = 0;
          entry.mesh.position.y = 0.05;
        }
      }

      // Animar dado 3D
      if (this.diceAnim && this.diceMesh) {
        this.diceAnim.elapsed += dt;
        const p = Math.min(1, this.diceAnim.elapsed / this.diceAnim.duration);
        const ease = 1 - Math.pow(1 - p, 3);
        const [sx, sy, sz] = this.diceAnim.startRot;
        const [ex, ey, ez] = this.diceAnim.endRot;
        this.diceMesh.rotation.set(
          sx + (ex - sx) * ease,
          sy + (ey - sy) * ease,
          sz + (ez - sz) * ease
        );
        this.diceMesh.position.y = 2.6 + Math.sin(p * Math.PI) * 2.2;
        if (this.diceAnim.elapsed >= this.diceAnim.hideAfter) {
          this.diceMesh.visible = false;
          this.diceAnim = null;
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  pause() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  getCharacterLabelTexture(name, hexColor = '#f7dc6f') {
    const key = `${name}:${hexColor}`;
    if (this.labelTextureCache.has(key)) {
      return this.labelTextureCache.get(key);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 256, 64);
    const padX = 10;
    const padY = 10;
    const w = 256 - padX * 2;
    const h = 64 - padY * 2;
    const r = 18;

    ctx.beginPath();
    ctx.moveTo(padX + r, padY);
    ctx.lineTo(padX + w - r, padY);
    ctx.quadraticCurveTo(padX + w, padY, padX + w, padY + r);
    ctx.lineTo(padX + w, padY + h - r);
    ctx.quadraticCurveTo(padX + w, padY + h, padX + w - r, padY + h);
    ctx.lineTo(padX + r, padY + h);
    ctx.quadraticCurveTo(padX, padY + h, padX, padY + h - r);
    ctx.lineTo(padX, padY + r);
    ctx.quadraticCurveTo(padX, padY, padX + r, padY);
    ctx.closePath();

    ctx.fillStyle = 'rgba(15, 18, 28, 0.86)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = hexColor;
    ctx.stroke();

    const clean = name.length > 16 ? `${name.slice(0, 15)}…` : name;
    ctx.font = '700 22px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(clean, 128, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.labelTextureCache.set(key, tex);
    return tex;
  }

  ensurePawnNameSprite(entry, pawn, characterName, isClassic) {
    const key = `${characterName}:${pawn.color}:${isClassic ? 1 : 0}`;
    if (entry.labelKey === key) return;
    entry.labelKey = key;

    const old = entry.mesh.getObjectByName('charNameSprite');
    if (old) {
      entry.mesh.remove(old);
      old.material?.dispose();
    }

    const theme = COLOR_THEMES[pawn.color] || COLOR_THEMES.amarillo;
    const tex = this.getCharacterLabelTexture(characterName, theme.light || theme.hex);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
      })
    );
    sprite.name = 'charNameSprite';
    sprite.renderOrder = 20;
    sprite.position.set(0, isClassic ? 1.38 : 1.72, 0);
    sprite.scale.set(1.65, 0.42, 1);
    sprite.visible = false;
    entry.mesh.add(sprite);
  }

  ensurePawnMiniature(entry, pawn, modelCfg) {
    const modelId = (Array.isArray(modelCfg?.perPawn) && modelCfg.perPawn[pawn.index]) || modelCfg?.modelId || 'classic';
    const meta = MINIATURE_MAP.get(modelId);
    const allowedPaints = meta?.allowedPaints || ['miniature', 'metallic', 'tint'];
    const rawPaint = modelCfg?.paintStyle || meta?.defaultPaint || 'miniature';
    const paintStyle = allowedPaints.includes(rawPaint) ? rawPaint : allowedPaints[0];
    const key = `${modelId}:${paintStyle}`;
    if (entry.appliedModelKey === key) return;
    entry.appliedModelKey = key;

    if (entry.miniatureSlot) {
      entry.mesh.remove(entry.miniatureSlot);
      entry.miniatureSlot = null;
    }

    // Ocultar el aro giroscópico porque tanto las miniaturas como la nueva Reliquia Clásica tienen su propia corona 3D
    const gyro = entry.mesh.getObjectByName('gyroRing');
    if (gyro) gyro.visible = false;

    if (modelId === 'classic') {
      const col = FACTION_PAINT[pawn.color] || FACTION_PAINT.amarillo;
      const slot = new THREE.Group();
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf7dc6f,
        emissive: 0x9a7b1c,
        emissiveIntensity: 0.25,
        roughness: 0.2,
        metalness: 0.88,
      });
      const darkMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.3,
        metalness: 0.72,
      });
      const gemMat = new THREE.MeshStandardMaterial({
        color: col.light,
        emissive: col.hex,
        emissiveIntensity: 0.68,
        roughness: 0.12,
        metalness: 0.25,
      });

      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.11, 8), darkMat);
      tier1.position.y = 0.055;
      slot.add(tier1);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.026, 10, 24), goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.12;
      slot.add(collar);

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.32, 6), goldMat);
        prong.position.set(Math.cos(a) * 0.2, 0.26, Math.sin(a) * 0.2);
        prong.rotation.z = -Math.cos(a) * 0.38;
        prong.rotation.x = Math.sin(a) * 0.38;
        slot.add(prong);
      }

      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), gemMat);
      crystal.scale.set(0.82, 1.55, 0.82);
      crystal.position.y = 0.54;
      slot.add(crystal);

      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.017, 10, 32), goldMat);
      halo1.position.y = 0.54;
      halo1.rotation.set(Math.PI / 3, 0.3, 0);
      slot.add(halo1);

      slot.traverse((o) => {
        o.userData.pawnId = pawn.id;
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      slot.position.y = 0.27;
      entry.mesh.add(slot);
      entry.miniatureSlot = slot;
      return;
    }

    if (!meta) return;

    const mountClone = (templateScene) => {
      if (entry.appliedModelKey !== key) return;
      const clone = SkeletonUtils.clone(templateScene);
      if (meta.relaxArms) relaxTposeArms(clone);
      clone.updateMatrixWorld(true);
      const slot = new THREE.Group();

      // Normalizar tamaño sobre el pedestal (altura ~0.96 en tablero 15x15)
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetH = 0.96 * (meta.scale || 1);
      const normScale = targetH / maxDim;

      const inner = new THREE.Group();
      clone.position.set(-center.x, -box.min.y, -center.z);
      inner.add(clone);
      inner.scale.setScalar(normScale);
      if (!meta.baked && meta.rotY) {
        inner.rotation.y = (meta.rotY * Math.PI) / 180;
      }
      if (meta.offsetX || meta.offsetY || meta.offsetZ) {
        // Escalar los offsets del visor (base 1.55) al pedestal del tablero (base 0.96)
        const k = 0.62;
        inner.position.set((meta.offsetX || 0) * k, (meta.offsetY || 0) * k, (meta.offsetZ || 0) * k);
      }

      // Pintar con el acabado elegido (Resina, Metal Oscuro, Tinte Fuerte u Original)
      const col = FACTION_PAINT[pawn.color] || FACTION_PAINT.amarillo;
      inner.traverse((obj) => {
        obj.userData.pawnId = pawn.id;
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;

        if (paintStyle === 'original') return;
        if (paintStyle === 'metallic') {
          obj.material = new THREE.MeshStandardMaterial({
            color: col.dark,
            emissive: col.hex,
            emissiveIntensity: 0.18,
            roughness: 0.26,
            metalness: 0.78,
          });
        } else if (paintStyle === 'miniature') {
          obj.material = new THREE.MeshStandardMaterial({
            color: col.hex,
            emissive: col.dark,
            emissiveIntensity: 0.14,
            roughness: 0.36,
            metalness: 0.32,
          });
        } else if (paintStyle === 'tint') {
          const tintOne = (m) => {
            const c = m.clone();
            if (c.color) c.color.lerp(new THREE.Color(col.hex), 0.72);
            if (c.emissive) {
              c.emissive.setHex(col.dark);
              c.emissiveIntensity = 0.2;
            }
            return c;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(tintOne) : tintOne(obj.material);
        }
      });

      slot.add(inner);
      slot.position.y = 0.27;
      slot.userData.pawnId = pawn.id;
      entry.mesh.add(slot);
      entry.miniatureSlot = slot;
    };

    const cached = this.modelCache.get(meta.file);
    if (cached && cached.scene) {
      mountClone(cached.scene);
    } else if (cached && cached.promise) {
      cached.promise.then((sc) => sc && mountClone(sc));
    } else {
      const promise = this.gltfLoader
        .loadAsync(meta.file)
        .then((gltf) => {
          this.modelCache.set(meta.file, { scene: gltf.scene });
          return gltf.scene;
        })
        .catch((err) => {
          console.warn('Error cargando miniatura 3D:', meta.file, err);
          this.modelCache.delete(meta.file);
          return null;
        });
      this.modelCache.set(meta.file, { promise });
      promise.then((sc) => sc && mountClone(sc));
    }
  }

  destroy() {
    this.pause();
    this.victorySuction = null;
    this.pendingVictorySuctionDelay = null;
    if (this.resizeRaf) cancelAnimationFrame(this.resizeRaf);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    for (const tex of this.labelTextureCache.values()) {
      tex.dispose();
    }
    this.labelTextureCache.clear();
    this.controls.dispose();
    this.renderer.dispose();
    this.container.innerHTML = '';
  }
}
