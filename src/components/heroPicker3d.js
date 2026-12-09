import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { COLOR_THEMES } from '../../shared/boardData.js';
import { MINIATURE_CATALOG, PAINT_STYLES } from '../../shared/modelsCatalog.js';

const FACTION_PAINT = {
  morado: { hex: 0x6b21a8, dark: 0x4c1d95, light: 0xc084fc, css: '#a855f7' },
  azul: { hex: 0x1d4ed8, dark: 0x1e3a8a, light: 0x60a5fa, css: '#3b82f6' },
  verde: { hex: 0x047857, dark: 0x064e3b, light: 0x34d399, css: '#10b981' },
  amarillo: { hex: 0xb45309, dark: 0x92400e, light: 0xfacc15, css: '#f59e0b' },
};

const CATEGORY_MAP = {
  'on-warrior': { cat: 'heroes', icon: '🪓' },
  'space-warlord': { cat: 'heroes', icon: '🚀' },
  'space-necro': { cat: 'heroes', icon: '🚀' },
  'space-skull': { cat: 'heroes', icon: '🚀' },
  'space-rogue': { cat: 'heroes', icon: '🚀' },
  'space-dwarf': { cat: 'heroes', icon: '🚀' },
  'elfa-arquera': { cat: 'heroes', icon: '🏹' },
  'elfo-guerrero': { cat: 'heroes', icon: '⚔️' },
  wizard: { cat: 'heroes', icon: '🧙' },
  darkwizard: { cat: 'heroes', icon: '🔮' },
  caballero: { cat: 'heroes', icon: '🛡️' },
  sabio: { cat: 'heroes', icon: '📜' },
  'goblin-warrior': { cat: 'goblins', icon: '🗡️' },
  'goblin-warrior-2': { cat: 'goblins', icon: '🪓' },
  'samurai-goblin': { cat: 'goblins', icon: '⛩️' },
  machinorc: { cat: 'goblins', icon: '⚙️' },
  'orc-toon': { cat: 'goblins', icon: '👹' },
  'skeleton-wizard': { cat: 'skeletons', icon: '💀' },
  skeleton: { cat: 'skeletons', icon: '🦴' },
  'skeleton-rogue': { cat: 'skeletons', icon: '🗡️' },
  'skeleton-warrior': { cat: 'skeletons', icon: '⚔️' },
  'ghost-skull': { cat: 'skeletons', icon: '👻' },
  ghost: { cat: 'skeletons', icon: '👻' },
  imp: { cat: 'monsters', icon: '😈' },
  'blue-demon': { cat: 'monsters', icon: '👿' },
  'pet-demonio': { cat: 'monsters', icon: '🔥' },
  'demon-alado': { cat: 'monsters', icon: '🦇' },
  'ente-dragon': { cat: 'monsters', icon: '🐉' },
  dino: { cat: 'monsters', icon: '🦖' },
  'goleling-evolved': { cat: 'monsters', icon: '🪨' },
  'mushroom-king': { cat: 'monsters', icon: '🍄' },
  bunny: { cat: 'monsters', icon: '🐰' },
  cactoro: { cat: 'monsters', icon: '🌵' },
  fizh: { cat: 'monsters', icon: '🐟' },
  frog: { cat: 'monsters', icon: '🐸' },
  monkroose: { cat: 'monsters', icon: '🐒' },
  squidle: { cat: 'monsters', icon: '🦑' },
  tribal: { cat: 'monsters', icon: '🗿' },
};

const CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'heroes', label: 'Héroes' },
  { id: 'goblins', label: 'Goblins y Orcos' },
  { id: 'skeletons', label: 'Esqueletos' },
  { id: 'monsters', label: 'Monstruos' },
];

const MODEL_META_MAP = new Map(MINIATURE_CATALOG.map((m) => [m.id, m]));
const SHARED_GLTF_CACHE = new Map();
const SHARED_LOADER = new GLTFLoader();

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

export function getHeroDisplaySummary(modelCfg, numPawns = 5) {
  const baseId = modelCfg?.modelId || 'classic';
  const paintId = modelCfg?.paintStyle || 'miniature';
  const paintLabel = PAINT_STYLES.find((p) => p.id === paintId)?.label || 'Esmalte Real';

  const resolved = [];
  for (let i = 0; i < numPawns; i++) {
    resolved.push((Array.isArray(modelCfg?.perPawn) && modelCfg.perPawn[i]) || baseId);
  }
  const unique = [...new Set(resolved)];

  const nameOf = (id) => (id === 'classic' ? 'Reliquia Clásica' : MODEL_META_MAP.get(id)?.name || id);
  const iconOf = (id) => (id === 'classic' ? '🏛️' : CATEGORY_MAP[id]?.icon || '🗿');

  if (unique.length === 1) {
    return {
      icon: iconOf(unique[0]),
      title: nameOf(unique[0]),
      subtitle: unique[0] === 'classic' ? 'Ficha original' : `${paintLabel} · Todas (${numPawns})`,
      isSquad: false,
    };
  }
  return {
    icon: '⚔️',
    title: `${unique.length} personajes distintos`,
    subtitle: `${paintLabel} · ${resolved.slice(0, 3).map(nameOf).join(', ')}${numPawns > 3 ? '…' : ''}`,
    isSquad: true,
  };
}

export function openHeroArmoryModal({
  color,
  playerName,
  numPawns = 5,
  initialConfig,
  onSave,
}) {
  const existing = document.getElementById('hero-armory-modal');
  if (existing) existing.remove();

  const theme = COLOR_THEMES[color] || COLOR_THEMES.morado;
  const fPaint = FACTION_PAINT[color] || FACTION_PAINT.morado;

  const draft = {
    modelId: initialConfig?.modelId || 'classic',
    paintStyle:
      PAINT_STYLES.some((p) => p.id === initialConfig?.paintStyle)
        ? initialConfig.paintStyle
        : 'miniature',
    perPawn: Array.isArray(initialConfig?.perPawn) ? [...initialConfig.perPawn] : Array(numPawns).fill(null),
  };
  while (draft.perPawn.length < numPawns) draft.perPawn.push(null);

  // 'all' o índice numérico 0..numPawns-1
  let activeSlot = draft.perPawn.some((x) => x && x !== draft.modelId) ? 0 : 'all';
  let activeCategory = 'all';
  let searchQuery = '';

  const getSlotModelId = (slot) => {
    if (slot === 'all') return draft.modelId;
    return draft.perPawn[slot] || draft.modelId;
  };

  const modal = document.createElement('div');
  modal.id = 'hero-armory-modal';
  modal.className = 'modal-backdrop armory-backdrop';
  modal.style.setProperty('--armory-accent', fPaint.css);
  modal.style.setProperty('--armory-glow', `${fPaint.css}55`);

  modal.innerHTML = `
    <div class="armory-modal" role="dialog" aria-modal="true" aria-label="Personajes 3D">
      <div class="armory-header">
        <span class="armory-faction-dot" title="${playerName || theme.name}" style="background:${theme.hex}; box-shadow:0 0 14px ${theme.hex};"></span>

        <div class="armory-header-slots">
          <div class="armory-slots-bar" id="armory-slots-grid"></div>
          <button type="button" class="armory-random-btn" id="armory-random-squad" title="Elegir personajes al azar">
            🎲 Aleatorio
          </button>
        </div>

        <button type="button" class="btn btn-primary armory-header-confirm" id="armory-save-top">Confirmar Personajes</button>
        <button type="button" class="btn btn-sm armory-close-btn" id="armory-close" title="Cerrar" aria-label="Cerrar">✕</button>
      </div>

      <div class="armory-body">
        <!-- Columna izquierda: Escenario 3D en vivo + Acabado -->
        <div class="armory-stage-col">
          <div class="armory-stage-card">
            <div class="armory-canvas-wrap" id="armory-canvas-wrap">
              <div class="armory-loading" id="armory-loading">Cargando miniatura 3D…</div>
              <button type="button" class="armory-nav-arrow left" id="armory-prev" title="Personaje anterior (←)" aria-label="Anterior">‹</button>
              <button type="button" class="armory-nav-arrow right" id="armory-next" title="Siguiente personaje (→)" aria-label="Siguiente">›</button>
            </div>
            <div class="armory-stage-badge">
              <span id="armory-preview-name">Reliquia Clásica</span>
              <small>Arrastra para girar 360°</small>
            </div>
          </div>

          <!-- Selector de acabado -->
          <div class="armory-section-block">
            <div class="armory-section-label">Acabado de Pintura</div>
            <div class="armory-paint-pills" id="armory-paint-pills">
              ${PAINT_STYLES.map(
                (p) => `
                <button type="button" class="armory-pill ${draft.paintStyle === p.id ? 'active' : ''}" data-paint="${p.id}">
                  ${p.label}
                </button>`
              ).join('')}
            </div>
          </div>
        </div>

        <!-- Columna derecha: Catálogo buscable de 33 héroes + Clásica -->
        <div class="armory-catalog-col">
          <div class="armory-controls">
            <input type="text" id="armory-search" class="armory-search" placeholder="🔍 Buscar héroe, elfa, goblin, dragón…" />
            <div class="armory-cat-tabs" id="armory-cat-tabs">
              ${CATEGORIES.map(
                (c) => `<button type="button" class="armory-cat-btn ${c.id === 'all' ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
              ).join('')}
            </div>
          </div>
          <div class="armory-grid" id="armory-grid"></div>
        </div>
      </div>

      <div class="armory-footer armory-mobile-footer">
        <button type="button" class="btn btn-primary" id="armory-save" style="width:100%;">Confirmar Personajes</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // --- Inicializar Escenario 3D en vivo ---
  const canvasWrap = modal.querySelector('#armory-canvas-wrap');
  const loadingEl = modal.querySelector('#armory-loading');
  const previewNameEl = modal.querySelector('#armory-preview-name');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.set(0, 1.85, 3.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  canvasWrap.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 2.0;
  controls.maxDistance = 6.2;
  controls.maxPolarAngle = Math.PI / 1.95;
  controls.target.set(0, 0.85, 0);
  controls.autoRotate = false;

  // Iluminación estudio RPG
  scene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
  keyLight.position.set(3.5, 6.5, 4.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(fPaint.light, 1.35);
  rimLight.position.set(-4, 3.5, -3.5);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(fPaint.hex, 1.2, 6);
  underLight.position.set(0, 0.4, 1.4);
  scene.add(underLight);

  // Pedestal del color del jugador
  const pedestalGroup = new THREE.Group();
  const baseCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.96, 0.24, 40),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.72,
    })
  );
  baseCyl.position.y = 0.12;
  pedestalGroup.add(baseCyl);

  const rimRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.045, 16, 48),
    new THREE.MeshStandardMaterial({
      color: fPaint.light,
      emissive: fPaint.hex,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.65,
    })
  );
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.24;
  pedestalGroup.add(rimRing);
  scene.add(pedestalGroup);

  let currentPreviewObj = null;
  let currentLoadToken = 0;

  const resizeStage = () => {
    const w = Math.max(200, canvasWrap.clientWidth || 280);
    const h = Math.max(180, canvasWrap.clientHeight || 240);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
  };
  const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeStage) : null;
  resizeObs?.observe(canvasWrap);
  requestAnimationFrame(resizeStage);

  let rafId = null;
  let disposed = false;
  const tick = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    controls.update();
    renderer.render(scene, camera);
  };
  tick();

  function applyPaintToObject(root, paintStyle) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (paintStyle === 'metallic') {
        obj.material = new THREE.MeshStandardMaterial({
          color: fPaint.dark,
          emissive: fPaint.hex,
          emissiveIntensity: 0.22,
          roughness: 0.24,
          metalness: 0.8,
        });
      } else if (paintStyle === 'miniature') {
        obj.material = new THREE.MeshStandardMaterial({
          color: fPaint.hex,
          emissive: fPaint.dark,
          emissiveIntensity: 0.16,
          roughness: 0.34,
          metalness: 0.32,
        });
      } else if (paintStyle === 'tint') {
        const tintOne = (m) => {
          const c = m.clone();
          if (c.color) c.color.lerp(new THREE.Color(fPaint.hex), 0.72);
          if (c.emissive) {
            c.emissive.setHex(fPaint.dark);
            c.emissiveIntensity = 0.2;
          }
          return c;
        };
        obj.material = Array.isArray(obj.material) ? obj.material.map(tintOne) : tintOne(obj.material);
      }
    });
  }

  function buildClassicPreview() {
    const grp = new THREE.Group();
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
      color: fPaint.light,
      emissive: fPaint.hex,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.25,
    });

    // Base escalonada de obsidiana y aro dorado
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.18, 8), darkMat);
    tier1.position.y = 0.09;
    grp.add(tier1);

    const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 12, 32), goldMat);
    goldCollar.rotation.x = Math.PI / 2;
    goldCollar.position.y = 0.2;
    grp.add(goldCollar);

    // 4 garras doradas de cáliz sosteniendo el cristal
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.52, 6), goldMat);
      prong.position.set(Math.cos(a) * 0.34, 0.42, Math.sin(a) * 0.34);
      prong.rotation.z = -Math.cos(a) * 0.38;
      prong.rotation.x = Math.sin(a) * 0.38;
      grp.add(prong);
    }

    // Cristal arcano facetado central
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), gemMat);
    crystal.scale.set(0.82, 1.55, 0.82);
    crystal.position.y = 0.86;
    grp.add(crystal);

    // Doble anillo astrolabio dorado inclinado
    const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.026, 12, 40), goldMat);
    halo1.position.y = 0.86;
    halo1.rotation.set(Math.PI / 3, 0.3, 0);
    grp.add(halo1);

    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 12, 36), gemMat);
    halo2.position.y = 0.86;
    halo2.rotation.set(-Math.PI / 3.4, -0.4, 0);
    grp.add(halo2);

    return grp;
  }

  function syncAllowedPaintPills(modelId) {
    const meta = MODEL_META_MAP.get(modelId);
    const allowed = meta?.allowedPaints || PAINT_STYLES.map((p) => p.id);
    if (!allowed.includes(draft.paintStyle)) {
      draft.paintStyle = allowed[0] || 'miniature';
    }
    const pillsWrap = modal.querySelector('#armory-paint-pills');
    if (!pillsWrap) return;
    pillsWrap.querySelectorAll('.armory-pill').forEach((btn) => {
      const pid = btn.dataset.paint;
      const isOk = modelId === 'classic' ? pid === 'miniature' : allowed.includes(pid);
      btn.style.display = isOk ? '' : 'none';
      btn.classList.toggle('active', pid === draft.paintStyle);
    });
  }

  async function showPreview(modelId) {
    syncAllowedPaintPills(modelId);
    const token = ++currentLoadToken;
    const meta = MODEL_META_MAP.get(modelId);
    previewNameEl.textContent = modelId === 'classic' ? 'Reliquia Clásica' : meta?.name || modelId;

    if (currentPreviewObj) {
      scene.remove(currentPreviewObj);
      currentPreviewObj = null;
    }

    if (modelId === 'classic' || !meta) {
      loadingEl.classList.add('hidden');
      currentPreviewObj = buildClassicPreview();
      currentPreviewObj.position.y = 0.24;
      scene.add(currentPreviewObj);
      return;
    }

    loadingEl.classList.remove('hidden');
    loadingEl.textContent = `Invocando a ${meta.name}…`;

    let templateScene = SHARED_GLTF_CACHE.get(meta.file);
    if (!templateScene) {
      try {
        const gltf = await SHARED_LOADER.loadAsync(meta.file);
        templateScene = gltf.scene;
        SHARED_GLTF_CACHE.set(meta.file, templateScene);
      } catch (err) {
        console.warn('Error cargando vista previa 3D:', meta.file, err);
        if (token === currentLoadToken) {
          loadingEl.textContent = 'No se pudo cargar este modelo';
        }
        return;
      }
    }

    if (disposed || token !== currentLoadToken) return;
    loadingEl.classList.add('hidden');

    const clone = SkeletonUtils.clone(templateScene);
    if (meta.relaxArms) relaxTposeArms(clone);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetH = 1.55 * (meta.scale || 1);
    const normScale = targetH / maxDim;

    const holder = new THREE.Group();
    clone.position.set(-center.x, -box.min.y, -center.z);
    holder.add(clone);
    holder.scale.setScalar(normScale);
    if (!meta.baked && meta.rotY) {
      holder.rotation.y = (meta.rotY * Math.PI) / 180;
    }
    if (meta.offsetX || meta.offsetY || meta.offsetZ) {
      holder.position.set(meta.offsetX || 0, meta.offsetY || 0, meta.offsetZ || 0);
    }
    applyPaintToObject(holder, draft.paintStyle);

    const wrap = new THREE.Group();
    wrap.add(holder);
    wrap.position.y = 0.24;
    scene.add(wrap);
    currentPreviewObj = wrap;
  }

  // --- Renderizar Slots por Ficha ---
  const slotsGrid = modal.querySelector('#armory-slots-grid');
  const nameOf = (id) => (id === 'classic' ? 'Clásica' : MODEL_META_MAP.get(id)?.name || id);
  const iconOf = (id) => (id === 'classic' ? '🏛️' : CATEGORY_MAP[id]?.icon || '🗿');

  function renderSlots() {
    const allSame = draft.perPawn.every((p) => !p || p === draft.modelId);
    let html = `
      <button type="button" class="armory-slot-btn ${activeSlot === 'all' ? 'active' : ''}" data-slot="all">
        <span class="slot-num">Todas (x${numPawns})</span>
        <span class="slot-hero">${allSame ? nameOf(draft.modelId) : 'Personalizado'}</span>
      </button>
    `;
    for (let i = 0; i < numPawns; i++) {
      const mId = draft.perPawn[i] || draft.modelId;
      html += `
        <button type="button" class="armory-slot-btn ${activeSlot === i ? 'active' : ''}" data-slot="${i}">
          <span class="slot-num">${iconOf(mId)}</span>
          <span class="slot-hero">${nameOf(mId)}</span>
        </button>
      `;
    }
    slotsGrid.innerHTML = html;
    slotsGrid.querySelectorAll('.armory-slot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = btn.dataset.slot;
        activeSlot = s === 'all' ? 'all' : parseInt(s, 10);
        renderSlots();
        renderGrid();
        showPreview(getSlotModelId(activeSlot));
      });
    });
  }

  // --- Renderizar Catálogo de Héroes ---
  const gridEl = modal.querySelector('#armory-grid');

  function getUsedSlotsByModel(modelId) {
    const used = [];
    for (let i = 0; i < numPawns; i++) {
      if ((draft.perPawn[i] || draft.modelId) === modelId) used.push(i + 1);
    }
    return used;
  }

  function renderGrid() {
    const q = searchQuery.trim().toLowerCase();
    const currentId = getSlotModelId(activeSlot);

    const allEntries = [
      { id: 'classic', name: 'Reliquia Clásica', cat: 'heroes', icon: '🏛️', tag: 'Original' },
      ...MINIATURE_CATALOG.map((m) => ({
        id: m.id,
        name: m.name,
        cat: CATEGORY_MAP[m.id]?.cat || 'monsters',
        icon: CATEGORY_MAP[m.id]?.icon || '🗿',
        tag: m.baked ? 'Escultura' : '3D Color',
      })),
    ];

    const filtered = allEntries.filter((item) => {
      if (activeCategory !== 'all' && item.cat !== activeCategory) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      gridEl.innerHTML = `<div class="armory-empty">No se encontraron héroes con "${searchQuery}"</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((item) => {
        const isSelected = currentId === item.id;
        const usedSlots = getUsedSlotsByModel(item.id);
        const badgeText =
          usedSlots.length === numPawns
            ? 'Todas'
            : usedSlots.length > 0
              ? usedSlots.length > 1 ? `×${usedSlots.length}` : '✓'
              : '';
        return `
          <button type="button" class="armory-hero-card ${isSelected ? 'selected' : ''}" data-model="${item.id}">
            ${badgeText ? `<span class="armory-used-badge">${badgeText}</span>` : ''}
            <span class="armory-hero-name">${item.name}</span>
          </button>
        `;
      })
      .join('');

    gridEl.querySelectorAll('.armory-hero-card').forEach((card) => {
      card.addEventListener('click', () => {
        const chosenId = card.dataset.model;
        if (activeSlot === 'all') {
          draft.modelId = chosenId;
          draft.perPawn = Array(numPawns).fill(null);
        } else {
          draft.perPawn[activeSlot] = chosenId;
        }
        renderSlots();
        renderGrid();
        showPreview(chosenId);
      });
    });
  }

  // --- Eventos de Controles ---
  modal.querySelectorAll('#armory-paint-pills .armory-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.paintStyle = btn.dataset.paint;
      modal.querySelectorAll('#armory-paint-pills .armory-pill').forEach((b) =>
        b.classList.toggle('active', b.dataset.paint === draft.paintStyle)
      );
      showPreview(getSlotModelId(activeSlot));
    });
  });

  modal.querySelectorAll('#armory-cat-tabs .armory-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      modal.querySelectorAll('#armory-cat-tabs .armory-cat-btn').forEach((b) =>
        b.classList.toggle('active', b.dataset.cat === activeCategory)
      );
      renderGrid();
    });
  });

  modal.querySelector('#armory-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderGrid();
  });

  modal.querySelector('#armory-random-squad').addEventListener('click', () => {
    const pool = [...MINIATURE_CATALOG].sort(() => Math.random() - 0.5);
    draft.perPawn = [];
    for (let i = 0; i < numPawns; i++) {
      draft.perPawn.push(pool[i % pool.length].id);
    }
    draft.modelId = draft.perPawn[0];
    activeSlot = 0;
    renderSlots();
    renderGrid();
    showPreview(draft.perPawn[0]);
  });

  const orderedModelIds = ['classic', ...MINIATURE_CATALOG.map((m) => m.id)];

  function stepHero(delta) {
    const curId = getSlotModelId(activeSlot);
    const idx = orderedModelIds.indexOf(curId);
    const nextIdx = (idx === -1 ? 0 : idx + delta + orderedModelIds.length) % orderedModelIds.length;
    const chosenId = orderedModelIds[nextIdx];
    if (activeSlot === 'all') {
      draft.modelId = chosenId;
      draft.perPawn = Array(numPawns).fill(null);
    } else {
      draft.perPawn[activeSlot] = chosenId;
    }
    renderSlots();
    renderGrid();
    showPreview(chosenId);
  }

  modal.querySelector('#armory-prev').addEventListener('click', () => stepHero(-1));
  modal.querySelector('#armory-next').addEventListener('click', () => stepHero(1));

  const onKeyDown = (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepHero(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepHero(1);
    } else if (e.key === 'Escape') {
      cleanup();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const cleanup = () => {
    disposed = true;
    window.removeEventListener('keydown', onKeyDown);
    if (rafId) cancelAnimationFrame(rafId);
    resizeObs?.disconnect();
    controls.dispose();
    renderer.dispose();
    modal.remove();
  };

  modal.querySelector('#armory-close').addEventListener('click', cleanup);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) cleanup();
  });

  const handleSave = () => {
    const allSame = draft.perPawn.every((p) => !p || p === draft.modelId);
    const result = {
      modelId: draft.modelId,
      paintStyle: draft.paintStyle,
      perPawn: allSame ? null : draft.perPawn.map((p) => p || draft.modelId),
    };
    cleanup();
    onSave?.(result);
  };

  modal.querySelector('#armory-save')?.addEventListener('click', handleSave);
  modal.querySelector('#armory-save-top')?.addEventListener('click', handleSave);

  renderSlots();
  renderGrid();
  showPreview(getSlotModelId(activeSlot));
}
