import './styles.css';
import { io } from 'socket.io-client';
import {
  PLAYER_COLORS,
  COLOR_THEMES,
  EPIC_ABILITIES,
  ORIGINAL_ASSETS,
} from '../shared/boardData.js';
import { version as APP_VERSION } from '../package.json';
import { MINIATURE_CATALOG, PAINT_STYLES } from '../shared/modelsCatalog.js';
import { openHeroArmoryModal, getHeroDisplaySummary } from './components/heroPicker3d.js';
import {
  createInitialState,
  getCurrentPlayerColor,
  rollDice,
  chooseStrategicOption,
  selectPawn,
  resolvePortalDecision,
  resolveEntryDecision,
  activateShield,
  forceEndTurn,
  chooseNpcPawnId,
} from '../shared/gameEngine.js';
import {
  playSound,
  toggleMute,
  isMuted,
  startMenuMusic,
  stopMenuMusic,
  toggleMusic,
  isMusicMuted,
} from './audio.js';
import { openBoardBuilderModal } from './boardBuilder.js';
import { Portal3DBackdrop } from './portalBackdrop.js';
import {
  LANGUAGES,
  t,
  getLang,
  setLang,
  getLangMeta,
  getRulesBodyHTML,
  tColor,
  tPlayerName,
  tAbilityName,
  tGameMsg,
} from './i18n.js';
import { Board2DRenderer } from './renderers/board2d.js';
import { Board3DRenderer } from './renderers/board3d.js';
import {
  getOrCreateClientId,
  listAllSavedMatches,
  countSavedMatches,
  saveLocalMatch,
  saveOnlineMatch,
  deleteSavedMatch,
  listNotifications,
  getUnreadNotificationCount,
  upsertNotification,
  markAllNotificationsRead,
  markPaymentPaid,
  updateRematchNotificationStatus,
  deleteNotification,
  clearReadNotifications,
  loadBankProfile,
  saveBankProfile,
  clearBankProfile,
} from './storage/savedMatches.js';
import {
  escapeHtml,
  showToast,
  getCustomParamWarnings,
  renderCustomParamBannerHTML,
  renderColorSelectorHTML,
  renderPublicRoomsViewHTML,
  renderMidGameColorPickerModal,
  renderPauseModal,
  renderSavedMatchesModal,
} from './components/roomFlowModals.js';
import {
  renderCodiciaPaymentFormModal,
  renderNotificationsModal,
} from './components/notificationsModals.js';
import { UI_ICONS, uiIcon } from './components/uiIcons.js';

const appEl = document.getElementById('app');
const SERVER_URL = import.meta.env.VITE_SERVER_URL || '';

// Ocultar pantalla de carga inicial en cuanto arranca la app
document.getElementById('boot-loader')?.remove();

// Registrar Service Worker para habilitar instalación PWA (Android, Windows, Mac)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (app.screen === 'home') render();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (app.screen === 'home') render();
});

function detectDeviceInfo() {
  const ua = navigator.userAgent || '';
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isOpera = /OPR\/|Opera/i.test(ua);
  if (/iPhone|iPad|iPod/i.test(ua)) return { name: 'iPhone / iPad', kind: 'ios', isStandalone, isOpera };
  if (/Android/i.test(ua)) return { name: 'Android', kind: 'android', isStandalone, isOpera };
  if (/Windows/i.test(ua)) return { name: 'Windows', kind: 'windows', isStandalone, isOpera };
  if (/Macintosh|Mac OS/i.test(ua)) return { name: 'macOS', kind: 'mac', isStandalone, isOpera };
  return { name: 'Dispositivo Web', kind: 'other', isStandalone, isOpera };
}

async function triggerInstallApp() {
  const dev = detectDeviceInfo();
  if (dev.isStandalone) {
    alert('¡Ya tienes Héroes del Portal instalada como aplicación!');
    return;
  }
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    if (res?.outcome === 'accepted') deferredInstallPrompt = null;
    return;
  }
  if (dev.isOpera && dev.kind === 'windows') {
    alert('Opera en Windows no soporta instalar aplicaciones web (PWA). Abre https://juegonoteenojes.netlify.app en Microsoft Edge o Google Chrome para instalarla con su ícono en tu escritorio.');
  } else if (dev.kind === 'ios') {
    alert('En iPhone/iPad (Safari): toca el botón Compartir (⬆️) abajo y luego elige "Agregar a pantalla de inicio".');
  } else {
    alert(`Para instalar en ${dev.name}: abre el menú de Chrome/Edge (⋮) y elige "Instalar aplicación".`);
  }
}

const SAVED_BOARD_KEY = 'nte2_board_skin';
const SAVED_VIEW_KEY = 'nte2_default_view';
const SAVED_SHAKE_KEY = 'nte2_shake_enabled';
const SAVED_PAWN_NUMS_KEY = 'nte2_pawn_numbers';
function loadSavedPawnNumbers() {
  try {
    return localStorage.getItem(SAVED_PAWN_NUMS_KEY) === 'true';
  } catch {
    return false;
  }
}
function loadSavedBoardSkin() {
  try {
    return localStorage.getItem(SAVED_BOARD_KEY) || ORIGINAL_ASSETS.boardUrl;
  } catch {
    return ORIGINAL_ASSETS.boardUrl;
  }
}
function loadSavedViewMode() {
  try {
    return localStorage.getItem(SAVED_VIEW_KEY) || '3d';
  } catch {
    return '3d';
  }
}
function loadSavedShake() {
  try {
    const val = localStorage.getItem(SAVED_SHAKE_KEY);
    return val === null ? true : val === 'true'; // Activado por defecto
  } catch {
    return true;
  }
}

// Iconos vectoriales limpios (estilo SF Symbols)
const ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2 3 10.6V20a1 1 0 0 0 1 1h5.5v-6h5v6H20a1 1 0 0 0 1-1v-9.4L12 3.2z"/></svg>`,
  online: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18"/></svg>`,
  tv: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8M12 18v3"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>`,
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/></svg>`,
  cube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5z"/><path d="M3 7l9 5 9-5M12 22V12"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  folder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  // Icono D&D Humano: Aventurero con capucha/yelmo
  human: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M12 2.5 6.5 7v4.5c0 3 2.4 5.5 5.5 5.5s5.5-2.5 5.5-5.5V7L12 2.5z"/><path d="M8.5 10.5h7"/><path d="M4.5 21.5c1.5-3 4.3-4.5 7.5-4.5s6 1.5 7.5 4.5"/></svg>`,
  // Icono D&D Bot: Gólem / Autómata Rúnico
  bot: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><polygon points="12 2 19 6 19 15 12 21 5 15 5 6 12 2"/><circle cx="12" cy="10.5" r="2.2" fill="currentColor"/><path d="M9 15.5h6M12 2v3"/></svg>`,
  // Estrella rúnica de victoria (reemplaza trofeos genéricos)
  goalStar: `<svg viewBox="0 0 24 24" fill="currentColor" class="goal-star-svg" aria-hidden="true"><path d="M12 1.8 14.9 9.1 22.2 12l-7.3 2.9L12 22.2l-2.9-7.3L1.8 12l7.3-2.9L12 1.8z"/></svg>`,
  // Vara Mágica (giroscopio)
  wand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M4 20 15 9"/><path d="M15 4v3M20 9h-3M18.5 5.5l-2 2M11.5 5.5l1.5 1.5"/><polygon points="15 7 17 9 15 11 13 9" fill="currentColor"/></svg>`,
  // Cetro Táctil (deslizar en pantalla)
  scepter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><circle cx="12" cy="6.5" r="3.5"/><circle cx="12" cy="6.5" r="1.2" fill="currentColor"/><path d="M12 10v11M9 13h6M10 21h4"/></svg>`,
  // Tablero (cuadrícula de 4 zonas + portal central)
  boardGrid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="tb-icon-svg"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>`,
  // Vista 3D (cubo isométrico)
  view3d: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="tb-icon-svg"><path d="M12 2.5 3.5 7.2v9.6L12 21.5l8.5-4.7V7.2L12 2.5z"/><path d="M3.5 7.2 12 12l8.5-4.8"/><path d="M12 12v9.5"/></svg>`,
  // Vista 2D (plano / capas)
  view2d: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="tb-icon-svg"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M3.5 12h17M12 3.5v17"/></svg>`,
  // Pausa
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" class="tb-icon-svg"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>`,
  // Campana notificaciones
  bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
};

// --- ESTADO GLOBAL ---
const app = {
  screen: 'home', // 'home' | 'local-setup' | 'lobby' | 'game' | 'controller'
  homeTab: 'inicio', // 'inicio' | 'online' | 'tv' | 'ajustes'
  onlineSubTab: 'create', // 'create' | 'public'
  onlineCreateVisibility: 'private', // 'private' | 'public'
  onlineCreateRoomName: '',
  publicRooms: [],
  publicRoomsFilter: 'all',
  publicRoomsLoading: false,
  publicRoomsSubscribed: false,
  clientId: getOrCreateClientId(),
  transport: 'local',
  role: 'player',
  viewMode: loadSavedViewMode(),
  showPawnNumbers: loadSavedPawnNumbers(),
  boardSkin: loadSavedBoardSkin(),
  playerName: 'Aventurero',
  socket: null,
  mySocketId: null,
  room: null,
  gameState: null,
  localPaused: false,
  pendingColorPick: null,
  lastRecordedMatchId: null,
  localConfig: {
    numPlayers: 4,
    playerColors: [...PLAYER_COLORS],
    numPawnsPerPlayer: 4,
    modes: { epic: true, codicia: false, dominacion: false, progreso: false },
    pawnValue: 5,
    dominacionTarget: 11,
    playerIsNpc: { morado: false, azul: false, verde: false, amarillo: false },
    playerAbilities: {
      morado: { name: 'Velocidad +1' },
      azul: { name: 'Escudo de Energía' },
      verde: { name: 'El Loco de los Portales' },
      amarillo: { name: 'Maestro Estratégico' },
    },
    playerModels: {
      morado: { modelId: 'bunny', paintStyle: 'tint' },
      azul: { modelId: 'fizh', paintStyle: 'tint' },
      verde: { modelId: 'dino', paintStyle: 'tint' },
      amarillo: { modelId: 'demon-alado', paintStyle: 'tint' },
    },
  },
  qrDataUrl: '',
  joinUrl: '',
  shieldSelecting: false,
  showRulesModal: false,
  showBoardModal: false,
  showQuickJoinModal: false,
  showSettingsModal: false,
  showSavedMatchesModal: false,
  showNotificationsModal: false,
  showCodiciaPayModal: false,
  shakeEnabled: loadSavedShake(),
  lastShakeAt: 0,
  pointerMode: 'off', // 'off' | 'wand' (Vara Mágica giroscopio) | 'scepter' (Cetro Táctil deslizar)
  wandHasSensorData: false,
  wiiPos: { x: 50, y: 50 },
  wiiPrevPos: { x: 50, y: 50, t: 0 },
  wiiCalib: null,
  lastPointerEmit: 0,
  tvCursorTarget: { x: 50, y: 50, active: false },
  tvCursorCurrent: { x: 50, y: 50 },
  tvCursorRaf: null,
  localNpcTimer: null,
  autoMoveTimer: null,
  autoMoveKey: null,
  board2d: null,
  board3d: null,
  portalBackdrop: null,
  gameShellMounted: false,
  diceSpinCount: 0,
  victoryRevealAt: 0,
  victoryRevealTimer: null,
  victorySuctionPlayedKey: null,
};

// --- DADO 3D CSS GIRATORIO ---
const DICE_FACE_ROTATIONS = {
  1: 'rotateY(0deg)',
  2: 'rotateY(-90deg)',
  3: 'rotateX(90deg)',
  4: 'rotateX(-90deg)',
  5: 'rotateY(90deg)',
  6: 'rotateY(180deg)',
};

function renderSpinningDiceHTML(id, color, value) {
  return `
    <div id="${id}" class="dice3d-cube dice-${color || 'amarillo'}" data-value="${value || 1}">
      <div class="face front"></div>
      <div class="face back"></div>
      <div class="face right"></div>
      <div class="face left"></div>
      <div class="face top"></div>
      <div class="face bottom"></div>
    </div>
  `;
}

function animateSpinningDice(elementId, value, color) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.className = `dice3d-cube dice-${color || 'amarillo'}`;
  app.diceSpinCount++;
  const extraSpins = app.diceSpinCount * 720;
  const faceRot = DICE_FACE_ROTATIONS[value] || DICE_FACE_ROTATIONS[1];
  el.style.transform = `translateZ(-28px) ${faceRot} rotateX(${extraSpins}deg) rotateY(${extraSpins}deg)`;
}

function syncStaticDice(elementId, value, color) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.className = `dice3d-cube dice-${color || 'amarillo'}`;
  const faceRot = DICE_FACE_ROTATIONS[value] || DICE_FACE_ROTATIONS[1];
  const currentSpins = app.diceSpinCount * 720;
  el.style.transform = `translateZ(-28px) ${faceRot} rotateX(${currentSpins}deg) rotateY(${currentSpins}deg)`;
}

function setBoardSkin(skin) {
  app.boardSkin = skin || ORIGINAL_ASSETS.boardUrl;
  try {
    localStorage.setItem(SAVED_BOARD_KEY, app.boardSkin);
  } catch {}
  app.board2d?.setBoardSkin(app.boardSkin);
  app.board3d?.setBoardSkin(app.boardSkin);
}

function getBoardSkinName() {
  if (app.boardSkin === ORIGINAL_ASSETS.boardUrl) return t('skinOriginal');
  if (app.boardSkin === 'vector') return t('skinVector');
  return t('skinCustom');
}

// --- SOCKET.IO ---
function isMeHost(room = app.room) {
  if (!room || !app.mySocketId) return false;
  return app.mySocketId === room.hostSocketId || app.role === 'tv';
}

function updateHomeNotifBadge() {
  const badge = document.getElementById('home-notif-badge');
  if (!badge) return;
  const count = getUnreadNotificationCount();
  badge.textContent = count > 9 ? '9+' : String(count);
  badge.classList.toggle('hidden', count === 0);
}

function recordFinishedOnlineMatch(room) {
  if (!room || !room.gameState?.winner || !room.matchId) return;
  if (app.lastRecordedMatchId === room.matchId) return;
  app.lastRecordedMatchId = room.matchId;

  const st = room.gameState;
  const winner = st.winner;
  const myColor = getMyAssignedColor();
  const activeModes = Object.entries(st.modes || {})
    .filter(([, v]) => Boolean(v))
    .map(([k]) => k);

  upsertNotification({
    id: `summary-${room.matchId}`,
    type: 'match_summary',
    matchId: room.matchId,
    roomCode: room.code,
    createdAt: Date.now(),
    read: true,
    winnerName: st.playerNames?.[winner] || winner,
    winnerColor: winner,
    myColor,
    modesSummary: activeModes.join(', '),
    pawnValue: st.modes?.codicia ? st.pawnValue : null,
    rematchContext: room.rematchContext || null,
  });
}

function syncPublicRoomsSubscription(shouldSub) {
  if (shouldSub) {
    const socket = ensureSocket();
    if (!app.publicRoomsSubscribed) {
      app.publicRoomsSubscribed = true;
      app.publicRoomsLoading = true;
      socket.emit('rooms:subscribePublic', null, (res) => {
        app.publicRoomsLoading = false;
        if (res?.ok && Array.isArray(res.rooms)) {
          app.publicRooms = res.rooms;
          if (app.screen === 'home' && app.homeTab === 'online' && app.onlineSubTab === 'public') {
            render();
          }
        }
      });
    }
  } else if (app.publicRoomsSubscribed && app.socket) {
    app.publicRoomsSubscribed = false;
    app.socket.emit('rooms:unsubscribePublic');
  }
}

function ensureSocket() {
  if (app.socket) return app.socket;
  app.socket = io(SERVER_URL || undefined, { transports: ['websocket', 'polling'] });
  app.socket.on('connect', () => {
    app.mySocketId = app.socket.id;
    app.socket.emit('client:register', {
      clientId: app.clientId,
      playerName: app.playerName,
    });
    if (app.publicRoomsSubscribed) {
      app.socket.emit('rooms:subscribePublic');
    }
  });

  app.socket.on('rooms:publicList', (list) => {
    app.publicRooms = Array.isArray(list) ? list : [];
    app.publicRoomsLoading = false;
    if (app.screen === 'home' && app.homeTab === 'online' && app.onlineSubTab === 'public') {
      render();
    }
  });

  app.socket.on('inbox:push', (item) => {
    if (!item) return;
    upsertNotification(item);
    playSound('level_up');
    if (item.type === 'codicia_payment') {
      showToast(`Cobro de ${item.winnerName}: $${item.amountOwed} (ver Notificaciones)`, 'info', 4500);
    } else if (item.type === 'rematch_invite') {
      showToast(`${item.fromName} te invita a una revancha (Sala ${item.roomCode})`, 'success', 4800);
    }
    if (app.screen === 'home') {
      updateHomeNotifBadge();
      if (app.showNotificationsModal) {
        renderHomeModal('notifications');
      }
    }
  });

  app.socket.on('room:savedClosed', ({ by, code } = {}) => {
    showToast(`${by || 'El anfitrión'} guardó la partida ${code || ''} para después.`, 'info', 4800);
    destroyRenderers();
    app.room = null;
    app.gameState = null;
    app.pendingColorPick = null;
    app.showCodiciaPayModal = false;
    app.screen = 'home';
    app.homeTab = 'inicio';
    render();
  });

  app.socket.on('room:notice', ({ message, variant } = {}) => {
    if (message) showToast(message, variant || 'info');
  });

  app.socket.on('room:update', ({ room, events = [] }) => {
    app.room = room;
    app.gameState = room.gameState;
    handleEventsAudioAndFX(events);

    for (const ev of events) {
      if (ev.type === 'host_changed') {
        showToast(`${ev.newHostName || 'Otro jugador'} es ahora el anfitrión.`, 'info', 3600);
      } else if (ev.type === 'custom_param_alert') {
        const valTxt = ev.uses === -1 ? '∞' : ev.uses;
        showToast(
          `${ev.actorName || ev.color} modificó ${ev.abilityName} a ${valTxt} (normal: ${ev.defaultUses})`,
          'danger',
          4400
        );
      } else if (ev.type === 'game_paused') {
        showToast(`Partida pausada por ${ev.by || 'el anfitrión'}`, 'info', 2800);
      } else if (ev.type === 'game_resumed') {
        showToast('Partida reanudada', 'success', 2400);
      }
    }

    if (room.gameState?.winner) {
      recordFinishedOnlineMatch(room);
    } else {
      clearVictoryReveal();
      app.victorySuctionPlayedKey = null;
    }

    if (app.pendingColorPick) {
      app.pendingColorPick.room = room;
    }

    if (app.role === 'controller') {
      app.screen = 'controller';
      render();
      return;
    }

    if (room.status === 'playing' || room.status === 'paused') {
      if (app.screen !== 'game') {
        app.screen = 'game';
        app.gameShellMounted = false;
      }
      render();
    } else {
      if (app.screen === 'game') destroyRenderers();
      app.screen = 'lobby';
      render();
    }
  });

  // Recepción del Puntero Vara Mágica / Cetro en TV (suavizado GPU 60fps con translate3d)
  const ensureTvCursorLoop = () => {
    if (app.tvCursorRaf) return;
    const step = () => {
      const cursor = document.getElementById('wii-cursor');
      if (!cursor || !app.tvCursorTarget.active) {
        app.tvCursorRaf = null;
        return;
      }
      // Interpolación rápida y fluida (sin lag de CSS transition)
      app.tvCursorCurrent.x += (app.tvCursorTarget.x - app.tvCursorCurrent.x) * 0.42;
      app.tvCursorCurrent.y += (app.tvCursorTarget.y - app.tvCursorCurrent.y) * 0.42;
      const px = (app.tvCursorCurrent.x / 100) * window.innerWidth;
      const py = (app.tvCursorCurrent.y / 100) * window.innerHeight;
      cursor.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      app.tvCursorRaf = requestAnimationFrame(step);
    };
    app.tvCursorRaf = requestAnimationFrame(step);
  };

  app.socket.on('tv:pointer', ({ x, y, active, color, name }) => {
    let cursor = document.getElementById('wii-cursor');
    app.tvCursorTarget.active = Boolean(active);
    if (!active) {
      if (cursor) cursor.remove();
      return;
    }
    if (!cursor) {
      cursor = document.createElement('div');
      cursor.id = 'wii-cursor';
      cursor.className = 'wii-cursor';
      cursor.innerHTML = `<span class="wii-cursor-label" id="wii-cursor-label"></span>`;
      document.body.appendChild(cursor);
      app.tvCursorCurrent.x = x;
      app.tvCursorCurrent.y = y;
      const initPx = (x / 100) * window.innerWidth;
      const initPy = (y / 100) * window.innerHeight;
      cursor.style.transform = `translate3d(${initPx}px, ${initPy}px, 0)`;
    }
    const theme = COLOR_THEMES[color] || COLOR_THEMES.amarillo;
    cursor.style.setProperty('--wii-color', theme.light);
    cursor.style.setProperty('--wii-glow', theme.glow);
    app.tvCursorTarget.x = x;
    app.tvCursorTarget.y = y;
    const lbl = document.getElementById('wii-cursor-label');
    if (lbl) lbl.textContent = name || 'Vara';
    ensureTvCursorLoop();
  });

  app.socket.on('tv:pointerClick', ({ x, y }) => {
    const px = (x / 100) * window.innerWidth;
    const py = (y / 100) * window.innerHeight;
    const cursor = document.getElementById('wii-cursor');
    if (cursor) {
      cursor.classList.add('clicking');
      setTimeout(() => cursor.classList.remove('clicking'), 140);
    }
    const el = document.elementFromPoint(px, py);
    if (!el) return;
    // Disparar pointerdown/pointerup (para canvas 3D) y click (para botones/fichas 2D)
    const opts = { bubbles: true, cancelable: true, clientX: px, clientY: py, pointerId: 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    const clickTarget = el.closest?.('button, a, [role="button"], .b2d-pawn, input, select') || el;
    if (typeof clickTarget.click === 'function') clickTarget.click();
  });

  return app.socket;
}

async function generateRoomQr(code, roomMode) {
  let baseUrl = window.location.origin;
  try {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      const res = await fetch('/api/network-info');
      const info = await res.json();
      if (info.lanIp && info.lanIp !== 'localhost') {
        const currentPort = window.location.port || info.port;
        baseUrl = `${window.location.protocol}//${info.lanIp}:${currentPort}`;
      }
    }
    const roleParam = roomMode.startsWith('tv') ? 'controller' : 'player';
    app.joinUrl = `${baseUrl}/?room=${code}&role=${roleParam}`;
    const qrRes = await fetch(`${SERVER_URL}/api/qr?url=${encodeURIComponent(app.joinUrl)}`);
    const qrJson = await qrRes.json();
    app.qrDataUrl = qrJson.dataUrl || '';
  } catch {
    app.joinUrl = `${baseUrl}/?room=${code}`;
    app.qrDataUrl = '';
  }
}

function handleEventsAudioAndFX(events = []) {
  // Calcular cuánto tardará la ficha atacante en llegar casilla por casilla
  let moveDurationMs = 0;
  for (const ev of events) {
    if (ev.type === 'pawn_moved') {
      if (ev.summoned) {
        moveDurationMs = Math.max(moveDurationMs, 240);
      } else if (Array.isArray(ev.steps) && ev.steps.length > 1) {
        // 3D: (steps-1)/6.4 + 1/4.2 s ≈ steps*155ms; 2D: steps*135ms
        moveDurationMs = Math.max(moveDurationMs, ev.steps.length * 150);
      } else {
        moveDurationMs = Math.max(moveDurationMs, 220);
      }
    }
  }

  for (const ev of events) {
    if (ev.type === 'dice_rolled') {
      playSound('dice');
      requestAnimationFrame(() => {
        animateSpinningDice('sidebar-dice3d', ev.value, ev.color);
        animateSpinningDice('ctrl-dice3d', ev.value, ev.color);
      });
      if (app.board3d && app.viewMode === '3d') {
        app.board3d.triggerDiceRoll(ev.value, ev.color);
      }
      if (navigator.vibrate) navigator.vibrate(45);
    } else if (ev.type === 'pawn_moved') {
      if (ev.summoned) {
        playSound('summon');
      } else if (Array.isArray(ev.steps) && ev.steps.length > 1) {
        app.board2d?.queuePath(ev.pawnId, ev.color, ev.steps);
        app.board3d?.queuePath(ev.pawnId, ev.color, ev.steps);
        ev.steps.forEach((_, idx) => {
          setTimeout(() => playSound('step'), idx * 135);
        });
      } else {
        playSound('move');
      }
    } else if (ev.type === 'portal_enter' || ev.type === 'portal_exit') {
      playSound('portal');
    } else if (ev.type === 'capture') {
      // Esperar a que la ficha atacante aterrice sobre la víctima antes de regresarla a base
      if (ev.victimPawnId && moveDurationMs > 0) {
        app.board3d?.delayPawnMove(ev.victimPawnId, moveDurationMs / 1000);
        app.board2d?.delayPawnMove(ev.victimPawnId, moveDurationMs);
        setTimeout(() => {
          playSound('capture');
          if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
        }, moveDurationMs);
      } else {
        playSound('capture');
        if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
      }
    } else if (ev.type === 'shield_blocked' || ev.type === 'shield_activated') {
      playSound('shield');
    } else if (ev.type === 'triple_six' || ev.type === 'nexus_full') {
      playSound('penalty');
    } else if (ev.type === 'pawn_finished') {
      playSound('goal');
    } else if (ev.type === 'level_up') {
      playSound('level_up');
    } else if (ev.type === 'level_down') {
      playSound('level_down');
    } else if (ev.type === 'winner') {
      const suctionKey = `${app.room?.matchId || app.gameState?.localSaveId || 'local'}-${ev.winner}-${app.gameState?.turnNumber || 0}`;
      const hasBoardPawns = Boolean(
        app.gameState?.pawns?.some(
          (p) => p.color !== ev.winner && p.state !== 'base' && !p.finished && p.state !== 'finished'
        )
      );
      const reducedMotion =
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

      if (hasBoardPawns && !reducedMotion && app.victorySuctionPlayedKey !== suctionKey) {
        app.victorySuctionPlayedKey = suctionKey;
        const startDelayMs = Math.min(650, moveDurationMs);
        const totalMs = startDelayMs + 1650;
        app.board3d?.queueVictoryPortalSuction(startDelayMs / 1000);
        app.board2d?.queueVictoryPortalSuction(startDelayMs);
        setTimeout(() => playSound('portal'), startDelayMs);
        clearVictoryReveal();
        app.victoryRevealAt = Date.now() + totalMs;
        app.victoryRevealTimer = setTimeout(() => {
          app.victoryRevealAt = 0;
          app.victoryRevealTimer = null;
          playSound('winner');
          if (app.screen === 'game' && app.gameState?.winner) {
            renderGameModals();
          }
        }, totalMs);
      } else {
        playSound('winner');
      }
    }
  }
}

function getMyAssignedColor() {
  if (!app.room || !app.mySocketId) return null;
  for (const c of PLAYER_COLORS) {
    if (app.room.seats[c]?.socketId === app.mySocketId) return c;
  }
  return null;
}

function crestBadgeHTML(color) {
  const t = COLOR_THEMES[color] || COLOR_THEMES.amarillo;
  return `<span class="crest-badge" style="--c-hex:${t.hex};--c-light:${t.light}">${t.crest}</span>`;
}

function canControlCurrentTurn() {
  const st = app.gameState;
  if (!st || st.winner) return false;
  if (app.transport === 'local' && app.localPaused) return false;
  if (app.transport === 'online' && app.room?.status !== 'playing') return false;
  const activeColor = getCurrentPlayerColor(st);
  if (st.playerIsNpc[activeColor]) return false;
  if (app.transport === 'local') return true;
  if (!app.room) return false;

  // La pantalla TV también puede controlar dados y fichas en cualquier modo TV
  if (app.role === 'tv') return true;

  if (app.room.roomMode === 'tv-shared') {
    return app.role === 'controller' || app.mySocketId === app.room.hostSocketId;
  }
  const seat = app.room.seats[activeColor];
  if (seat?.socketId === app.mySocketId) return true;
  if (!seat?.socketId && app.mySocketId === app.room.hostSocketId) return true;
  return false;
}

function dispatchAction(type, payload = {}) {
  if (app.transport === 'online') {
    if (app.room?.status !== 'playing') return;
    app.socket?.emit(`game:${type}`, payload);
    return;
  }
  if (!app.gameState || app.localPaused) return;
  let res;
  if (type === 'roll') res = rollDice(app.gameState);
  else if (type === 'selectPawn') res = selectPawn(app.gameState, payload.pawnId);
  else if (type === 'strategic') res = chooseStrategicOption(app.gameState, payload.choice);
  else if (type === 'portalDecision') res = resolvePortalDecision(app.gameState, payload.usePortal);
  else if (type === 'entryDecision') res = resolveEntryDecision(app.gameState, payload.enterMeta);
  else if (type === 'activateShield') res = activateShield(app.gameState, payload.pawnId);
  else if (type === 'forceEndTurn') res = forceEndTurn(app.gameState);

  if (res && !res.error) {
    handleEventsAudioAndFX(res.events);
    updateGameUI();
    scheduleLocalNpc();
  }
}

function scheduleLocalNpc() {
  clearTimeout(app.localNpcTimer);
  const st = app.gameState;
  if (app.transport !== 'local' || app.localPaused || !st || st.winner) return;
  const activeColor = getCurrentPlayerColor(st);
  if (!st.playerIsNpc[activeColor]) return;

  if (st.phase === 'waiting_roll') {
    app.localNpcTimer = setTimeout(() => {
      const res = rollDice(app.gameState);
      handleEventsAudioAndFX(res.events);
      updateGameUI();
      scheduleLocalNpc();
    }, 1000);
  } else if (st.phase === 'selecting_pawn') {
    app.localNpcTimer = setTimeout(() => {
      const pawnId = chooseNpcPawnId(app.gameState);
      if (pawnId) {
        const res = selectPawn(app.gameState, pawnId);
        handleEventsAudioAndFX(res.events);
        updateGameUI();
        scheduleLocalNpc();
      }
    }, 1150);
  }
}

function clearAutoSingleMove() {
  clearTimeout(app.autoMoveTimer);
  app.autoMoveTimer = null;
  app.autoMoveKey = null;
}

function scheduleAutoSingleMove(canAct) {
  const st = app.gameState;
  if (!st || st.winner || app.localPaused || app.room?.status === 'paused' || !canAct) {
    clearAutoSingleMove();
    return;
  }
  const activeColor = getCurrentPlayerColor(st);
  if (st.playerIsNpc[activeColor] || st.phase !== 'selecting_pawn') {
    clearAutoSingleMove();
    return;
  }
  const canUseProgressShield = st.modes.progreso && (st.playerLevels[activeColor] || 0) >= 2;
  if (canUseProgressShield || app.shieldSelecting) {
    clearAutoSingleMove();
    return;
  }
  if (!Array.isArray(st.movablePawnIds) || st.movablePawnIds.length !== 1) {
    clearAutoSingleMove();
    return;
  }

  const onlyPawnId = st.movablePawnIds[0];
  const pawn = st.pawns.find((p) => p.id === onlyPawnId);
  if (!pawn || pawn.location === 'base') {
    clearAutoSingleMove();
    return;
  }

  const moveKey = `${st.turnCount || 0}|${activeColor}|${st.diceRoll}|${st.splitMoves?.length || 0}|${onlyPawnId}`;
  if (app.autoMoveKey === moveKey) return;

  clearAutoSingleMove();
  app.autoMoveKey = moveKey;
  app.autoMoveTimer = setTimeout(() => {
    app.autoMoveTimer = null;
    const cur = app.gameState;
    if (!cur || cur.winner || app.localPaused || app.room?.status === 'paused') return;
    if (cur.phase !== 'selecting_pawn') return;
    if (!Array.isArray(cur.movablePawnIds) || cur.movablePawnIds.length !== 1) return;
    if (cur.movablePawnIds[0] !== onlyPawnId) return;
    dispatchAction('selectPawn', { pawnId: onlyPawnId });
  }, 600);
}

function clearVictoryReveal() {
  clearTimeout(app.victoryRevealTimer);
  app.victoryRevealTimer = null;
  app.victoryRevealAt = 0;
}

function destroyPortalBackdrop() {
  if (app.portalBackdrop) {
    app.portalBackdrop.destroy();
    app.portalBackdrop = null;
  }
}

function destroyRenderers() {
  clearVictoryReveal();
  clearTimeout(app.localNpcTimer);
  clearAutoSingleMove();
  destroyPortalBackdrop();
  document.getElementById('wii-cursor')?.remove();
  app.tvCursorTarget.active = false;
  if (app.board2d) {
    app.board2d.destroy();
    app.board2d = null;
  }
  if (app.board3d) {
    app.board3d.destroy();
    app.board3d = null;
  }
  app.gameShellMounted = false;
}

function toggle2D3D() {
  playSound('click');
  app.viewMode = app.viewMode === '2d' ? '3d' : '2d';
  applyViewMode();
}

function applyViewMode() {
  const viewport = document.getElementById('board-viewport');
  const layer2d = document.getElementById('layer-2d');
  const layer3d = document.getElementById('layer-3d');
  const camPresets = document.getElementById('camera-presets');
  const toggleBtn = document.getElementById('btn-toggle-3d');
  if (!viewport || !layer2d || !layer3d) return;

  const is3d = app.viewMode === '3d';
  viewport.classList.toggle('is-3d', is3d);
  layer2d.classList.toggle('hidden', is3d);
  layer3d.classList.toggle('hidden', !is3d);
  if (camPresets) camPresets.classList.toggle('hidden', !is3d);
  if (toggleBtn) {
    toggleBtn.classList.toggle('is-active-3d', is3d);
    toggleBtn.innerHTML = `
      <span class="seg-opt ${!is3d ? 'is-on' : ''}">${ICONS.view2d}<span>2D</span></span>
      <span class="seg-opt ${is3d ? 'is-on' : ''}">${ICONS.view3d}<span>3D</span></span>
    `;
  }

  if (is3d) {
    if (!app.board3d) {
      app.board3d = new Board3DRenderer(
        layer3d,
        (pawnId) => handleBoardPawnClick(pawnId),
        app.boardSkin
      );
    }
    app.board3d.resume();
    app.board3d.renderState(app.gameState, canControlCurrentTurn());
  } else {
    app.board3d?.pause();
    app.board2d?.renderState(app.gameState, canControlCurrentTurn());
  }
}

function handleBoardPawnClick(pawnId) {
  if (app.shieldSelecting) {
    app.shieldSelecting = false;
    dispatchAction('activateShield', { pawnId });
    return;
  }
  dispatchAction('selectPawn', { pawnId });
}

function formatCodicia(val = 0) {
  if (val > 0) return `<span class="codicia-pos">+$${val}</span>`;
  if (val < 0) return `<span class="codicia-neg">-$${Math.abs(val)}</span>`;
  return `<span>$0</span>`;
}

function renderLanguageModal(targetEl) {
  const close = () => {
    targetEl.innerHTML = '';
  };
  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass" style="text-align:left;">
        <div class="modal-header-row">
          <h3 class="font-display" style="color:var(--brand-gold-light)">🌐 ${t('language')}</h3>
          <button class="btn btn-sm" id="lang-close">✕</button>
        </div>
        <div class="lang-grid">
          ${LANGUAGES.map(
            (l) => `
              <button class="pill-toggle ${getLang() === l.code ? 'active' : ''}" data-pick-lang="${l.code}" style="justify-content:flex-start;">
                ${l.flag} ${l.label}
              </button>
            `
          ).join('')}
        </div>
      </div>
    </div>
  `;
  attachBackdropClose(targetEl, close);
  document.getElementById('lang-close').onclick = close;
  targetEl.querySelectorAll('[data-pick-lang]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      setLang(b.dataset.pickLang);
      close();
      render();
    };
  });
}

function attachBackdropClose(targetEl, onClose) {
  targetEl.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      onClose();
    }
  });
}

// --- MODALES COMPARTIDOS (TABLERO, REGLAS, UNIRSE RÁPIDO) ---
function renderBoardPickerModal(targetEl, onDone = null) {
  const isOriginal = app.boardSkin === ORIGINAL_ASSETS.boardUrl;
  const isVector = app.boardSkin === 'vector';
  const isCustom = !isOriginal && !isVector;

  const closeModal = () => {
    app.showBoardModal = false;
    targetEl.innerHTML = '';
    onDone?.();
  };

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass" style="text-align:left;">
        <div class="modal-header-row">
          <h3 class="font-display" style="color:var(--brand-gold-light)">${t('boardPickerTitle')}</h3>
          <button class="btn btn-sm" id="btn-close-board-top" aria-label="Cerrar">✕</button>
        </div>
        <p style="font-size:0.88rem;color:var(--label-secondary);">
          ${t('boardPickerSub')}
        </p>
        <div class="pill-row">
          <button class="pill-toggle ${isOriginal ? 'active' : ''}" id="skin-original">${t('skinOriginal')}</button>
          <button class="pill-toggle ${isVector ? 'active' : ''}" id="skin-vector">${t('skinVector')}</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
          <label style="font-size:0.84rem;font-weight:600;color:var(--label-secondary);">Subir imagen desde tu dispositivo</label>
          <label class="btn bb-picker-upload-btn" style="width:100%;justify-content:center;cursor:pointer;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            <span>Seleccionar imagen del dispositivo</span>
            <input type="file" id="skin-file-input" accept="image/*" hidden />
          </label>
        </div>
        <div style="display:flex;gap:8px;">
          <input type="url" id="skin-url-input" class="input-field" placeholder="O pega URL de imagen..." value="${isCustom && app.boardSkin.startsWith('http') ? app.boardSkin : ''}" style="flex:1;" />
          <button class="btn btn-sm" id="skin-url-apply">Aplicar</button>
        </div>
        <button class="btn" id="btn-open-board-builder">${t('openBuilder')}</button>
        <button class="btn btn-primary" id="btn-close-board-modal" style="margin-top:4px;">${t('done')}</button>
      </div>
    </div>
  `;

  attachBackdropClose(targetEl, closeModal);
  document.getElementById('btn-close-board-top').onclick = closeModal;

  document.getElementById('skin-original').onclick = () => {
    playSound('click');
    setBoardSkin(ORIGINAL_ASSETS.boardUrl);
    renderBoardPickerModal(targetEl, onDone);
  };
  document.getElementById('skin-vector').onclick = () => {
    playSound('click');
    setBoardSkin('vector');
    renderBoardPickerModal(targetEl, onDone);
  };
  document.getElementById('skin-file-input').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        playSound('summon');
        setBoardSkin(reader.result);
        renderBoardPickerModal(targetEl, onDone);
      }
    };
    reader.readAsDataURL(file);
  };
  document.getElementById('skin-url-apply').onclick = () => {
    const url = document.getElementById('skin-url-input').value.trim();
    if (url) {
      playSound('summon');
      setBoardSkin(url);
      renderBoardPickerModal(targetEl, onDone);
    }
  };
  document.getElementById('btn-open-board-builder').onclick = () => {
    playSound('click');
    openBoardBuilderModal(targetEl, (dataUrl) => {
      app.showBoardModal = false;
      setBoardSkin(dataUrl);
      onDone?.();
    });
  };
  document.getElementById('btn-close-board-modal').onclick = () => {
    app.showBoardModal = false;
    targetEl.innerHTML = '';
    onDone?.();
  };
}

function renderGithubRainbowBtn() {
  return `
    <a class="gh-rainbow-btn" href="https://github.com/postlalon/Ludo-Heroes-of-the-Portal-No-Te-Enojes" target="_blank" rel="noopener noreferrer">
      <svg class="gh-logo" viewBox="0 0 438.549 438.549" aria-hidden="true">
        <path fill="#f7dc6f" d="M409.132 114.573c-19.608-33.596-46.205-60.194-79.798-79.8-33.598-19.607-70.277-29.408-110.063-29.408-39.781 0-76.472 9.804-110.063 29.408-33.596 19.605-60.192 46.204-79.8 79.8C9.803 148.168 0 184.854 0 224.63c0 47.78 13.94 90.745 41.827 128.906 27.884 38.164 63.906 64.572 108.063 79.227 5.14.954 8.945.283 11.419-1.996 2.475-2.282 3.711-5.14 3.711-8.562 0-.571-.049-5.708-.144-15.417a2549.81 2549.81 0 01-.144-25.406l-6.567 1.136c-4.187.767-9.469 1.092-15.846 1-6.374-.089-12.991-.757-19.842-1.999-6.854-1.231-13.229-4.086-19.13-8.559-5.898-4.473-10.085-10.328-12.56-17.556l-2.855-6.57c-1.903-4.374-4.899-9.233-8.992-14.559-4.093-5.331-8.232-8.945-12.419-10.848l-1.999-1.431c-1.332-.951-2.568-2.098-3.711-3.429-1.142-1.331-1.997-2.663-2.568-3.997-.572-1.335-.098-2.43 1.427-3.289 1.525-.859 4.281-1.276 8.28-1.276l5.708.853c3.807.763 8.516 3.042 14.133 6.851 5.614 3.806 10.229 8.754 13.846 14.842 4.38 7.806 9.657 13.754 15.846 17.847 6.184 4.093 12.419 6.136 18.699 6.136 6.28 0 11.704-.476 16.274-1.423 4.565-.952 8.848-2.383 12.847-4.285 1.713-12.758 6.377-22.559 13.988-29.41-10.848-1.14-20.601-2.857-29.264-5.14-8.658-2.286-17.605-5.996-26.835-11.14-9.235-5.137-16.896-11.516-22.985-19.126-6.09-7.614-11.088-17.61-14.987-29.979-3.901-12.374-5.852-26.648-5.852-42.826 0-23.035 7.52-42.637 22.557-58.817-7.044-17.318-6.379-36.732 1.997-58.24 5.52-1.715 13.706-.428 24.554 3.853 10.85 4.283 18.794 7.952 23.84 10.994 5.046 3.041 9.089 5.618 12.135 7.708 17.705-4.947 35.976-7.421 54.818-7.421s37.117 2.474 54.823 7.421l10.849-6.849c7.419-4.57 16.18-8.758 26.262-12.565 10.088-3.805 17.802-4.853 23.134-3.138 8.562 21.509 9.325 40.922 2.279 58.24 15.036 16.18 22.559 35.787 22.559 58.817 0 16.178-1.958 30.497-5.853 42.966-3.9 12.471-8.941 22.457-15.125 29.979-6.191 7.521-13.901 13.85-23.131 18.986-9.232 5.14-18.182 8.85-26.84 11.136-8.662 2.286-18.415 4.004-29.263 5.146 9.894 8.562 14.842 22.077 14.842 40.539v60.237c0 3.422 1.19 6.279 3.572 8.562 2.379 2.279 6.136 2.95 11.276 1.995 44.163-14.653 80.185-41.062 108.068-79.226 27.88-38.161 41.825-81.126 41.825-128.906-.01-39.771-9.818-76.454-29.414-110.049z"/>
      </svg>
      <span>${t('viewOnGithub')}</span>
    </a>
  `;
}

function renderRulesModal(targetEl, activeState = null) {
  const abilitiesRows = Object.entries(EPIC_ABILITIES)
    .map(
      ([name, ab]) =>
        `<li><strong>${ab.svg || ab.icon} ${tAbilityName(name)}</strong> (${ab.uses === Infinity ? '∞' : ab.uses}): ${ab.desc}</li>`
    )
    .join('');

  const closeRules = () => {
    app.showRulesModal = false;
    targetEl.innerHTML = '';
  };

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass" style="max-width:640px;text-align:left;max-height:88vh;overflow-y:auto;">
        <div class="modal-header-row" style="position:sticky;top:0;background:rgba(18,20,29,0.92);padding:4px 0 8px;z-index:2;">
          <h2 class="font-display" style="color:var(--brand-gold-light);font-size:1.35rem;">📜 ${t('rulesGrimoire')}</h2>
          <button class="btn btn-sm" id="btn-close-rules-top" aria-label="Cerrar grimorio">✕</button>
        </div>

        <div style="font-size:0.88rem;color:var(--label-secondary);line-height:1.6;display:flex;flex-direction:column;gap:12px;">
          ${getRulesBodyHTML(abilitiesRows, activeState)}
        </div>

        <button class="btn btn-primary" id="btn-close-rules" style="margin-top:6px;">${t('closeGrimoire')}</button>
      </div>
    </div>
  `;
  attachBackdropClose(targetEl, closeRules);
  document.getElementById('btn-close-rules-top').onclick = closeRules;
  document.getElementById('btn-close-rules').onclick = closeRules;
}

function joinRoomByCode(code, name, role, preferredColor = null) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const cleanName = String(name || 'Jugador').trim() || 'Jugador';
  if (cleanCode.length < 4) {
    showToast('Escribe el código de 4 letras de la sala.', 'danger');
    return;
  }
  app.playerName = cleanName;
  app.transport = 'online';
  app.role = role;
  syncPublicRoomsSubscription(false);
  const socket = ensureSocket();
  socket.emit(
    'room:join',
    {
      code: cleanCode,
      role,
      playerName: cleanName,
      color: preferredColor || undefined,
      clientId: app.clientId,
    },
    async (res) => {
      if (!res?.ok) {
        showToast(res?.error || 'No se pudo unir a la sala.', 'danger');
        return;
      }
      app.showQuickJoinModal = false;
      app.showNotificationsModal = false;
      app.showSavedMatchesModal = false;
      app.room = res.room;
      app.gameState = res.room.gameState;
      app.mySocketId = res.socketId;
      await generateRoomQr(res.room.code, res.room.roomMode || 'online');

      if (res.needsColorPick) {
        app.pendingColorPick = {
          room: res.room,
          previousColor: res.previousColor || null,
        };
      } else {
        app.pendingColorPick = null;
      }

      if (role === 'controller') {
        app.screen = 'controller';
      } else if (res.room.status === 'playing' || res.room.status === 'paused') {
        app.screen = 'game';
        app.gameShellMounted = false;
      } else {
        app.screen = 'lobby';
      }
      render();
    }
  );
}

function requestRematchFromContext(rematchContext) {
  if (!rematchContext) {
    showToast('Esta partida no tiene configuración de revancha guardada.', 'danger');
    return;
  }
  const socket = ensureSocket();
  app.transport = 'online';
  app.role = 'player';
  syncPublicRoomsSubscription(false);
  socket.emit(
    'rematch:create',
    {
      rematchContext,
      playerName: app.playerName,
      clientId: app.clientId,
    },
    async (res) => {
      if (!res?.ok) {
        showToast(res?.error || 'No se pudo crear la sala de revancha.', 'danger');
        return;
      }
      app.showNotificationsModal = false;
      app.showCodiciaPayModal = false;
      destroyRenderers();
      app.room = res.room;
      app.gameState = null;
      app.mySocketId = res.socketId;
      await generateRoomQr(res.room.code, 'online');
      app.screen = 'lobby';
      render();
      showToast(
        res.invitedCount > 0
          ? `Sala ${res.room.code} lista. Invitación enviada a ${res.invitedCount} jugador(es).`
          : `Sala de revancha ${res.room.code} creada. Comparte el código.`,
        'success',
        4200
      );
    }
  );
}

function renderQuickJoinModal(targetEl) {
  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass" style="text-align:left;">
        <h3 class="font-display" style="color:var(--brand-gold-light)">Conectar por Código</h3>
        <p style="font-size:0.86rem;color:var(--label-secondary);">Únete a una sala Online o conecta este teléfono como mando para una TV.</p>
        <input class="input-field" id="qj-name" placeholder="Tu nombre" maxlength="16" value="${app.playerName}" />
        <input class="input-field input-code" id="qj-code" placeholder="CÓDIGO" maxlength="4" style="width:100%;" />
        <button class="btn btn-primary" id="qj-controller">Conectar como Mando de Teléfono</button>
        <button class="btn" id="qj-player">Unirse con Tablero Completo</button>
        <button class="btn btn-sm" id="qj-close">Cancelar</button>
      </div>
    </div>
  `;
  document.getElementById('qj-controller').onclick = () =>
    joinRoomByCode(document.getElementById('qj-code').value, document.getElementById('qj-name').value, 'controller');
  document.getElementById('qj-player').onclick = () =>
    joinRoomByCode(document.getElementById('qj-code').value, document.getElementById('qj-name').value, 'player');
  document.getElementById('qj-close').onclick = () => {
    app.showQuickJoinModal = false;
    targetEl.innerHTML = '';
  };
}

function renderHomeModal(kind) {
  const targetEl = document.getElementById('home-modal-root');
  if (!targetEl) return;

  if (kind === 'saved') {
    app.showSavedMatchesModal = true;
    app.showNotificationsModal = false;
    const matches = listAllSavedMatches();
    renderSavedMatchesModal(targetEl, {
      matches,
      onResumeLocal: (item) => {
        playSound('summon');
        app.showSavedMatchesModal = false;
        targetEl.innerHTML = '';
        app.transport = 'local';
        app.role = 'player';
        app.localPaused = false;
        if (item.localConfig) app.localConfig = structuredClone(item.localConfig);
        app.gameState = structuredClone(item.gameState);
        app.screen = 'game';
        app.gameShellMounted = false;
        render();
        scheduleLocalNpc();
      },
      onResumeOnline: (item) => {
        playSound('click');
        const socket = ensureSocket();
        app.transport = 'online';
        app.role = 'player';
        syncPublicRoomsSubscription(false);
        socket.emit(
          'room:resumeSaved',
          {
            snapshot: item.snapshot,
            clientId: app.clientId,
            playerName: app.playerName,
          },
          async (res) => {
            if (!res?.ok) {
              showToast(res?.error || 'No se pudo reactivar la sala.', 'danger');
              return;
            }
            app.showSavedMatchesModal = false;
            targetEl.innerHTML = '';
            app.room = res.room;
            app.gameState = res.room.gameState;
            app.mySocketId = res.socketId;
            await generateRoomQr(res.room.code, res.room.roomMode || 'online');
            app.screen = 'lobby';
            render();
            showToast(`Sala ${res.room.code} reactivada. Comparte el código para continuar.`, 'success');
          }
        );
      },
      onDelete: (id, itemKind) => {
        playSound('click');
        deleteSavedMatch(id, itemKind);
        if (countSavedMatches() === 0) {
          app.showSavedMatchesModal = false;
          targetEl.innerHTML = '';
          render();
        } else {
          renderHomeModal('saved');
          const resumeBtn = document.getElementById('btn-home-resume');
          if (resumeBtn) {
            const c = countSavedMatches();
            resumeBtn.textContent = c > 1 ? `${t('resumeMatch')} (${c})` : t('resumeMatch');
          }
        }
      },
      onClose: () => {
        app.showSavedMatchesModal = false;
        targetEl.innerHTML = '';
        render();
      },
    });
    return;
  }

  if (kind === 'notifications') {
    app.showNotificationsModal = true;
    app.showSavedMatchesModal = false;
    markAllNotificationsRead();
    updateHomeNotifBadge();
    const notifications = listNotifications();
    renderNotificationsModal(targetEl, {
      notifications,
      onCopyAccount: async (id, btnEl) => {
        const item = listNotifications().find((n) => n.id === id);
        if (!item?.accountNumber) return;
        try {
          await navigator.clipboard.writeText(item.accountNumber);
          if (btnEl) btnEl.textContent = '✓ Copiado';
          showToast('Número de cuenta copiado.', 'success', 2000);
        } catch {
          showToast('No se pudo copiar automáticamente.', 'danger');
        }
      },
      onCopyAll: async (id, btnEl) => {
        const item = listNotifications().find((n) => n.id === id);
        if (!item) return;
        const txt = `Titular: ${item.fullName}\nBanco: ${item.bankName}\nCuenta: ${item.accountNumber}\nTotal a transferir: $${item.amountOwed}`;
        try {
          await navigator.clipboard.writeText(txt);
          if (btnEl) btnEl.textContent = '✓ Copiado';
          showToast('Datos completos copiados.', 'success', 2000);
        } catch {
          showToast('No se pudo copiar automáticamente.', 'danger');
        }
      },
      onTogglePaid: (id) => {
        playSound('click');
        markPaymentPaid(id);
        renderHomeModal('notifications');
      },
      onRequestRematch: (id) => {
        const item = listNotifications().find((n) => n.id === id);
        if (item?.rematchContext) {
          requestRematchFromContext(item.rematchContext);
        }
      },
      onAcceptRematch: (id) => {
        const item = listNotifications().find((n) => n.id === id);
        if (!item?.roomCode) return;
        updateRematchNotificationStatus(id, 'accepted');
        joinRoomByCode(item.roomCode, app.playerName, 'player', item.preferredColor || null);
      },
      onDeclineRematch: (id) => {
        const item = listNotifications().find((n) => n.id === id);
        updateRematchNotificationStatus(id, 'declined');
        if (item?.roomCode) {
          ensureSocket().emit('rematch:decline', {
            roomCode: item.roomCode,
            playerName: app.playerName,
          });
        }
        renderHomeModal('notifications');
      },
      onDelete: (id) => {
        deleteNotification(id);
        renderHomeModal('notifications');
      },
      onClearRead: () => {
        clearReadNotifications();
        renderHomeModal('notifications');
      },
      onClose: () => {
        app.showNotificationsModal = false;
        targetEl.innerHTML = '';
        updateHomeNotifBadge();
      },
    });
  }
}

// --- PANTALLA PRINCIPAL CON PORTAL 3D ANIMADO + FLOATING LIQUID GLASS TAB BAR ---
function renderHome() {
  destroyRenderers();
  syncPublicRoomsSubscription(app.homeTab === 'online' && app.onlineSubTab === 'public');
  let tabContent = '';

  if (app.homeTab === 'inicio') {
    const dev = detectDeviceInfo();
    if (t('appTitle') && t('appTitle') !== 'appTitle') {
      document.title = t('appTitle');
    }
    const savedCount = countSavedMatches();
    const unreadNotifs = getUnreadNotificationCount();
    tabContent = `
      <button
        type="button"
        class="topbar-glass-btn topbar-icon-only home-notif-btn"
        id="btn-home-notif"
        aria-label="${t('notificationsLabel')}"
        title="${t('notificationsLabel')}"
      >
        ${ICONS.bell}
        <span class="notif-badge ${unreadNotifs === 0 ? 'hidden' : ''}" id="home-notif-badge">${unreadNotifs > 9 ? '9+' : unreadNotifs}</span>
      </button>

      <section class="home-center-stage">
        <h1 class="home-title-hero">${t('heroTitle') !== 'heroTitle' ? t('heroTitle') : 'HÉROES DEL PORTAL'}</h1>
        <div class="home-variation-kicker">${t('heroKicker') !== 'heroKicker' ? t('heroKicker') : 'Una variación de'}</div>
        <div class="home-version-tag">${t('heroSubTag') !== 'heroSubTag' ? t('heroSubTag') : 'No Te Enojes y Parchís'}</div>
        <div class="dnd-hero-actions home-primary-actions">
          <button class="neu-start-btn" id="btn-go-local">${t('startPlaying')}</button>
          ${
            savedCount > 0
              ? `<button type="button" class="btn home-resume-btn" id="btn-home-resume">
                  ${UI_ICONS.save}
                  <span>${savedCount > 1 ? `${t('resumeMatch')} (${savedCount})` : t('resumeMatch')}</span>
                </button>`
              : ''
          }
        </div>
        <p class="home-subtitle-hero">${t('subtitle')}</p>
        <div class="home-secondary-actions">
          ${
            !dev.isStandalone
              ? `<button class="btn btn-sm" id="btn-home-install">
                  <img src="/icon.svg" alt="" style="width:18px;height:18px;border-radius:4px;" />
                  ${t('installOn')} ${dev.name}
                </button>`
              : ''
          }
          ${renderGithubRainbowBtn()}
        </div>
        <div style="margin-top:10px;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;">
          <span style="font-size:0.68rem;font-weight:700;padding:2px 10px;border-radius:999px;background:rgba(247,220,111,0.12);border:1px solid rgba(247,220,111,0.34);color:#fef08a;letter-spacing:0.06em;">
            Versión ${APP_VERSION}
          </span>
          <a
            href="https://eduardoherrero2026resumen.netlify.app"
            target="_blank"
            rel="noopener noreferrer"
            style="font-size:0.74rem;letter-spacing:0.14em;color:rgba(251,146,60,0.85);font-weight:600;text-decoration:none;"
          >
            dev by_@postlalon
          </a>
        </div>
      </section>
    `;
  } else if (app.homeTab === 'online') {
    const isPublicSub = app.onlineSubTab === 'public';
    const isPubVis = app.onlineCreateVisibility === 'public';
    tabContent = `
      <section class="dnd-hero" style="padding:22px 24px;">
        <div class="dnd-hero-eyebrow">${t('onlineEyebrow')}</div>
        <h2 class="dnd-hero-title" style="font-size:1.85rem;">${t('onlineTitle')}</h2>
        <p class="dnd-hero-sub" style="margin-bottom:14px;">${t('onlineSub')}</p>
        <div class="topbar-seg-toggle online-seg-bar ${isPublicSub ? 'is-active-3d' : ''}" role="tablist" aria-label="Opciones Online">
          <button type="button" class="seg-opt ${!isPublicSub ? 'is-on' : ''}" data-online-sub="create">${t('createOrCode')}</button>
          <button type="button" class="seg-opt ${isPublicSub ? 'is-on' : ''}" data-online-sub="public">
            ${t('publicRooms')} ${app.publicRooms.length > 0 ? `(${app.publicRooms.length})` : ''}
          </button>
        </div>
      </section>

      ${
        !isPublicSub
          ? `<div class="ios-section-label">${t('createRoomSection')}</div>
             <div class="ios-group">
               <div class="ios-row" style="cursor:default;">
                 <div class="ios-row-icon">${ICONS.online}</div>
                 <div class="ios-row-body">
                   <div class="ios-row-title">${t('yourName')}</div>
                   <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;">
                     <input class="input-field" id="online-name" value="${escapeHtml(app.playerName)}" maxlength="16" style="flex:1;min-width:160px;" />
                     <button class="neu-btn" id="btn-create-online">${t('createOnline')}</button>
                   </div>
                   <div style="margin-top:12px;">
                     <div style="font-size:0.78rem;color:var(--label-secondary);margin-bottom:6px;font-weight:600;">${t('roomVisibility')}</div>
                     <div class="pill-row">
                       <button type="button" class="pill-toggle ${!isPubVis ? 'active' : ''}" data-vis-pick="private">${UI_ICONS.lock} ${t('roomPrivate')}</button>
                       <button type="button" class="pill-toggle ${isPubVis ? 'active' : ''}" data-vis-pick="public">${UI_ICONS.globe} ${t('roomPublic')}</button>
                     </div>
                   </div>
                   ${
                     isPubVis
                       ? `<div style="margin-top:10px;">
                            <input class="input-field" id="online-room-name" maxlength="28" placeholder="${t('roomNameLabel')} (opcional)" value="${escapeHtml(app.onlineCreateRoomName)}" style="width:100%;" />
                          </div>`
                       : ''
                   }
                 </div>
               </div>
             </div>

             <div class="ios-section-label">${t('joinCodeSection')}</div>
             <div class="ios-group">
               <div class="ios-row" style="cursor:default;">
                 <div class="ios-row-icon">${ICONS.phone}</div>
                 <div class="ios-row-body">
                   <div class="ios-row-title">${t('roomCodeLabel')}</div>
                   <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;">
                     <input class="input-field input-code" id="online-code" placeholder="XXXX" maxlength="4" />
                     <button class="btn" id="btn-join-online">${t('joinBoard')}</button>
                   </div>
                 </div>
               </div>
             </div>`
          : `<div class="ios-section-label">${t('publicRooms').toUpperCase()}</div>
             ${renderPublicRoomsViewHTML(app.publicRooms, app.publicRoomsFilter, app.publicRoomsLoading)}`
      }
    `;
  } else if (app.homeTab === 'tv') {
    tabContent = `
      <section class="dnd-hero" style="padding:26px;">
        <div class="dnd-hero-eyebrow">${t('tvEyebrow')}</div>
        <h2 class="dnd-hero-title" style="font-size:2rem;">${t('tvTitle')}</h2>
        <p class="dnd-hero-sub" style="margin-bottom:0;">${t('tvSub')}</p>
      </section>

      <div class="ios-section-label">${t('openOnTvSection')}</div>
      <div class="ios-group">
        <button class="ios-row" id="btn-tv-create-ind">
          <div class="ios-row-icon">${ICONS.tv}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('tvIndTitle')}</div>
            <div class="ios-row-sub">${t('tvIndSub')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
        <button class="ios-row" id="btn-tv-create-shared">
          <div class="ios-row-icon">${ICONS.phone}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('tvSharedTitle')}</div>
            <div class="ios-row-sub">${t('tvSharedSub')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
      </div>

      <div class="ios-section-label">${t('connectPhoneSection')}</div>
      <div class="ios-group">
        <div class="ios-row" style="cursor:default;">
          <div class="ios-row-icon">${ICONS.phone}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('joinTvByCode')}</div>
            <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;">
              <input class="input-field" id="remote-name" placeholder="${t('yourName')}" maxlength="16" value="${app.playerName}" style="flex:1;min-width:130px;" />
              <input class="input-field input-code" id="remote-code" placeholder="XXXX" maxlength="4" />
              <button class="neu-btn" id="btn-join-remote">${t('connectRemote')}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (app.homeTab === 'ajustes') {
    const langMeta = getLangMeta();
    const dev = detectDeviceInfo();
    tabContent = `
      <h2 class="font-display" style="font-size:1.85rem;color:var(--brand-gold-light);padding:0 6px;">${t('settingsTitle')}</h2>

      <div class="ios-section-label">${t('secApp')} (${dev.name.toUpperCase()})</div>
      <div class="ios-group">
        <button class="ios-row" id="set-install-app">
          <img src="/icon.svg" alt="Ícono Héroes del Portal" class="install-app-icon-preview" />
          <div class="ios-row-body">
            <div class="ios-row-title">${dev.isStandalone ? t('appInstalled') : `${t('installOn')} ${dev.name}`}</div>
            <div class="ios-row-sub">
              ${dev.isStandalone ? t('installInstalledSub') : t('installSub')}
            </div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
      </div>

      <div class="ios-section-label">${t('language').toUpperCase()}</div>
      <div class="ios-group">
        <button class="ios-row" id="set-language">
          <div class="ios-row-icon">${ICONS.online}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('language')}</div>
            <div class="ios-row-sub">${langMeta.flag} ${langMeta.label} — ${t('languageSub')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
      </div>

      <div class="ios-section-label">${t('secAppearance')}</div>
      <div class="ios-group">
        <button class="ios-row" id="set-board">
          <div class="ios-row-icon">${ICONS.palette}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('activeBoard')}</div>
            <div class="ios-row-sub">${getBoardSkinName()} — ${t('activeBoardSub')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
        <button class="ios-row" id="set-board-builder">
          <div class="ios-row-icon">${ICONS.cube}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('boardBuilder')}</div>
            <div class="ios-row-sub">${t('boardBuilderSub')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
        <button class="ios-row" id="set-default-view">
          <div class="ios-row-icon">${ICONS.cube}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('defaultView')}</div>
            <div class="ios-row-sub">${t('defaultViewCurrent')} ${app.viewMode === '3d' ? t('view3dDesc') : t('view2dDesc')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
        <button class="ios-row" id="set-pawn-nums">
          <div class="ios-row-icon">${ICONS.boardGrid}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('pawnNumbers')}</div>
            <div class="ios-row-sub">${t('pawnNumbersSub')}</div>
          </div>
          <div class="ios-switch ${app.showPawnNumbers ? 'on' : ''}"></div>
        </button>
      </div>

      <div class="ios-section-label">${t('secAudio')}</div>
      <div class="ios-group">
        <button class="ios-row" id="set-music">
          <div class="ios-row-icon">${ICONS.sound}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('menuMusic')}</div>
            <div class="ios-row-sub">${t('menuMusicSub')}</div>
          </div>
          <div class="ios-switch ${!isMusicMuted() ? 'on' : ''}"></div>
        </button>
        <button class="ios-row" id="set-audio">
          <div class="ios-row-icon">${ICONS.sound}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('sfxAudio')}</div>
            <div class="ios-row-sub">${t('sfxAudioSub')}</div>
          </div>
          <div class="ios-switch ${!isMuted() ? 'on' : ''}"></div>
        </button>
        <button class="ios-row" id="set-shake">
          <div class="ios-row-icon">${ICONS.phone}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('shakeToRoll')}</div>
            <div class="ios-row-sub">${t('shakeToRollSub')}</div>
          </div>
          <div class="ios-switch ${app.shakeEnabled ? 'on' : ''}"></div>
        </button>
      </div>

      <div class="ios-section-label">${t('secRules')}</div>
      <div class="ios-group">
        <button class="ios-row" id="set-rules">
          <div class="ios-row-icon">${ICONS.book}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('rulesGrimoire')}</div>
            <div class="ios-row-sub">${t('rulesGrimoireSub')}</div>
          </div>
          <span class="ios-chevron">›</span>
        </button>
        <div class="ios-row" style="cursor:default;">
          <div class="ios-row-icon">${ICONS.folder}</div>
          <div class="ios-row-body">
            <div class="ios-row-title">${t('localPawnsTitle')}</div>
            <div class="ios-row-sub" style="word-break:break-all;">public/assets/pawns/ (morado.png, azul.png, verde.png, amarillo.png)</div>
          </div>
        </div>
      </div>

      <div class="ios-section-label">${t('githubSection')}</div>
      <div class="ios-group">
        <div class="ios-row github-settings-row" style="cursor:default;">
          <div class="ios-row-body">
            <div class="ios-row-title">${t('githubTitle')}</div>
            <div class="ios-row-sub">${t('githubSub')}</div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <span style="font-size:0.76rem;font-weight:800;padding:5px 11px;border-radius:999px;background:linear-gradient(135deg,rgba(247,220,111,0.18),rgba(212,175,55,0.08));border:1px solid rgba(247,220,111,0.42);color:#fef08a;letter-spacing:0.04em;box-shadow:inset 0 1px 0 rgba(255,255,255,0.15);">
                Versión ${APP_VERSION}
              </span>
              <a
                href="https://eduardoherrero2026resumen.netlify.app"
                target="_blank"
                rel="noopener noreferrer"
                class="creator-badge-link"
                style="margin-top:0;"
              >
                ✦ dev by_@postlalon ↗
              </a>
            </div>
          </div>
          <div class="github-settings-action">
            ${renderGithubRainbowBtn()}
          </div>
        </div>
      </div>
    `;
  }

  appEl.innerHTML = `
    <div class="portal-css-stage" aria-hidden="true">
      <div class="portal-blob"></div>
      <div class="portal-blob"></div>
      <div class="portal-blob"></div>
      <div class="portal-blob"></div>
      <div class="portal-blob"></div>
      <div id="portal-cube-canvas" class="portal-cube-canvas"></div>
      <div class="portal-css-vignette"></div>
    </div>
    <div class="app-shell ${app.homeTab === 'inicio' ? 'is-home-inicio' : ''}">
      <div class="shell-inner">
        ${tabContent}
      </div>
    </div>

    <nav class="floating-dock-wrap" aria-label="Navegación principal">
      <div class="liquid-tabbar">
        <button class="dock-tab ${app.homeTab === 'inicio' ? 'active' : ''}" data-tab="inicio">
          ${ICONS.home}<span>${t('tabHome')}</span>
        </button>
        <button class="dock-tab ${app.homeTab === 'online' ? 'active' : ''}" data-tab="online">
          ${ICONS.online}<span>${t('tabOnline')}</span>
        </button>
        <button class="dock-tab ${app.homeTab === 'tv' ? 'active' : ''}" data-tab="tv">
          ${ICONS.tv}<span>${t('tabTv')}</span>
        </button>
        <button class="dock-tab ${app.homeTab === 'ajustes' ? 'active' : ''}" data-tab="ajustes">
          ${ICONS.settings}<span>${t('tabSettings')}</span>
        </button>
      </div>
      <button class="dock-detached-btn" id="btn-dock-board" title="Tablero y Taller" aria-label="Cambiar o crear tablero">
        ${ICONS.palette}
      </button>
    </nav>

    <div id="home-modal-root"></div>
  `;

  // Montar el mismo cubo+octaedro wireframe 3D del Nexo en el centro del portal
  const cubeEl = document.getElementById('portal-cube-canvas');
  if (cubeEl) {
    app.portalBackdrop = new Portal3DBackdrop(cubeEl);
  }

  // Eventos de la barra inferior Liquid Glass
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      app.homeTab = b.dataset.tab;
      render();
    };
  });
  document.getElementById('btn-dock-board').onclick = () => {
    playSound('click');
    renderBoardPickerModal(document.getElementById('home-modal-root'), () => render());
  };

  // Eventos pestaña Inicio
  document.getElementById('btn-home-notif')?.addEventListener('click', () => {
    playSound('click');
    renderHomeModal('notifications');
  });
  document.getElementById('btn-home-resume')?.addEventListener('click', () => {
    playSound('click');
    renderHomeModal('saved');
  });
  document.getElementById('btn-home-install')?.addEventListener('click', () => {
    playSound('click');
    triggerInstallApp();
  });
  document.getElementById('btn-go-local')?.addEventListener('click', () => {
    playSound('click');
    app.transport = 'local';
    app.role = 'player';
    app.screen = 'local-setup';
    render();
  });
  document.getElementById('btn-quick-local')?.addEventListener('click', () => {
    playSound('summon');
    app.transport = 'local';
    app.role = 'player';
    app.localPaused = false;
    app.gameState = createInitialState(app.localConfig);
    app.screen = 'game';
    app.gameShellMounted = false;
    render();
    scheduleLocalNpc();
  });
  document.getElementById('qc-online')?.addEventListener('click', () => {
    playSound('click');
    app.homeTab = 'online';
    render();
  });
  document.getElementById('qc-tv')?.addEventListener('click', () => {
    playSound('click');
    app.homeTab = 'tv';
    render();
  });
  document.getElementById('qc-board')?.addEventListener('click', () => {
    playSound('click');
    renderBoardPickerModal(document.getElementById('home-modal-root'), () => render());
  });

  // Eventos pestaña Online
  document.querySelectorAll('[data-online-sub]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      app.onlineSubTab = b.dataset.onlineSub;
      render();
    };
  });
  document.querySelectorAll('[data-vis-pick]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      const nameInput = document.getElementById('online-name');
      if (nameInput) app.playerName = nameInput.value.trim() || app.playerName;
      app.onlineCreateVisibility = b.dataset.visPick;
      render();
    };
  });
  document.getElementById('online-room-name')?.addEventListener('input', (e) => {
    app.onlineCreateRoomName = e.target.value;
  });
  document.querySelectorAll('[data-pub-filter]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      app.publicRoomsFilter = b.dataset.pubFilter;
      render();
    };
  });
  document.getElementById('btn-refresh-public-rooms')?.addEventListener('click', () => {
    playSound('click');
    app.publicRoomsLoading = true;
    render();
    ensureSocket().emit('rooms:listPublic', null, (res) => {
      app.publicRoomsLoading = false;
      if (res?.ok && Array.isArray(res.rooms)) app.publicRooms = res.rooms;
      render();
    });
  });
  document.querySelectorAll('[data-join-public]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      joinRoomByCode(b.dataset.joinPublic, app.playerName, 'player');
    };
  });

  document.getElementById('btn-create-online')?.addEventListener('click', () => {
    playSound('click');
    const name = document.getElementById('online-name')?.value.trim() || 'Anfitrión';
    const roomName = document.getElementById('online-room-name')?.value.trim() || app.onlineCreateRoomName || '';
    app.playerName = name;
    app.transport = 'online';
    app.role = 'player';
    syncPublicRoomsSubscription(false);
    const socket = ensureSocket();
    socket.emit(
      'room:create',
      {
        roomMode: 'online',
        playerName: name,
        clientId: app.clientId,
        visibility: app.onlineCreateVisibility,
        roomName,
      },
      async (res) => {
        if (res?.ok) {
          app.room = res.room;
          app.mySocketId = res.socketId;
          await generateRoomQr(res.room.code, 'online');
          app.screen = 'lobby';
          render();
        }
      }
    );
  });
  document.getElementById('btn-join-online')?.addEventListener('click', () =>
    joinRoomByCode(document.getElementById('online-code').value, document.getElementById('online-name').value, 'player')
  );
  document.getElementById('btn-join-ctrl-inline')?.addEventListener('click', () =>
    joinRoomByCode(document.getElementById('online-code').value, document.getElementById('online-name').value, 'controller')
  );

  // Eventos pestaña Modo TV
  const createTvRoom = (mode) => {
    playSound('click');
    app.transport = 'online';
    app.role = 'tv';
    syncPublicRoomsSubscription(false);
    const socket = ensureSocket();
    socket.emit('room:create', { roomMode: mode, playerName: 'TV', clientId: app.clientId }, async (res) => {
      if (res?.ok) {
        app.room = res.room;
        app.mySocketId = res.socketId;
        await generateRoomQr(res.room.code, mode);
        app.screen = 'lobby';
        render();
      }
    });
  };
  document.getElementById('btn-tv-create-ind')?.addEventListener('click', () => createTvRoom('tv-individual'));
  document.getElementById('btn-tv-create-shared')?.addEventListener('click', () => createTvRoom('tv-shared'));
  document.getElementById('btn-join-remote')?.addEventListener('click', () =>
    joinRoomByCode(document.getElementById('remote-code').value, document.getElementById('remote-name').value, 'controller')
  );

  // Eventos pestaña Ajustes
  document.getElementById('set-install-app')?.addEventListener('click', () => {
    playSound('click');
    triggerInstallApp();
  });
  document.getElementById('set-language')?.addEventListener('click', () => {
    playSound('click');
    renderLanguageModal(document.getElementById('home-modal-root'));
  });
  document.getElementById('set-board')?.addEventListener('click', () => {
    playSound('click');
    renderBoardPickerModal(document.getElementById('home-modal-root'), () => render());
  });
  document.getElementById('set-board-builder')?.addEventListener('click', () => {
    playSound('click');
    openBoardBuilderModal(document.getElementById('home-modal-root'), (dataUrl) => {
      setBoardSkin(dataUrl);
      render();
    });
  });
  document.getElementById('set-default-view')?.addEventListener('click', () => {
    playSound('click');
    app.viewMode = app.viewMode === '2d' ? '3d' : '2d';
    try { localStorage.setItem(SAVED_VIEW_KEY, app.viewMode); } catch {}
    render();
  });
  document.getElementById('set-pawn-nums')?.addEventListener('click', () => {
    playSound('click');
    app.showPawnNumbers = !app.showPawnNumbers;
    try { localStorage.setItem(SAVED_PAWN_NUMS_KEY, String(app.showPawnNumbers)); } catch {}
    app.board2d?.setShowPawnNumbers(app.showPawnNumbers);
    render();
  });
  document.getElementById('set-music')?.addEventListener('click', () => {
    toggleMusic();
    render();
  });
  document.getElementById('set-audio')?.addEventListener('click', () => {
    toggleMute();
    render();
  });
  document.getElementById('set-shake')?.addEventListener('click', () => {
    app.shakeEnabled = !app.shakeEnabled;
    try { localStorage.setItem(SAVED_SHAKE_KEY, String(app.shakeEnabled)); } catch {}
    render();
  });
  document.getElementById('set-rules')?.addEventListener('click', () => {
    playSound('click');
    renderRulesModal(document.getElementById('home-modal-root'));
  });
}

// --- CONFIGURACIÓN LOCAL ---
function computeNextColorsForCount(currentColors, targetCount) {
  let next = [...(currentColors || [])].filter((c) => PLAYER_COLORS.includes(c));
  if (next.length < targetCount) {
    for (const c of PLAYER_COLORS) {
      if (!next.includes(c) && next.length < targetCount) next.push(c);
    }
  } else if (next.length > targetCount) {
    next = next.slice(0, targetCount);
  }
  return PLAYER_COLORS.filter((c) => next.includes(c));
}

function renderLocalSetup() {
  const cfg = app.localConfig;
  const abilityNames = Object.keys(EPIC_ABILITIES);
  const paramWarnings = getCustomParamWarnings(cfg);
  const warningByColor = new Map(paramWarnings.map((w) => [w.color, w]));

  appEl.innerHTML = `
    <div class="panel-page">
      <div class="topbar">
        <button class="btn btn-sm" id="btn-back-home">${t('back')}</button>
        <h2 class="font-display">Héroes del Portal</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sm" id="btn-setup-board">${t('board')}</button>
          <button class="neu-btn" id="btn-start-local">${t('beginMatch')}</button>
        </div>
      </div>

      ${renderCustomParamBannerHTML(paramWarnings, true)}

      <div class="lobby-grid">
        <div class="surface-card">
          <div class="config-group">
            <div class="section-title">${t('players')}</div>
            <div class="pill-row">
              ${[2, 3, 4]
                .map(
                  (n) =>
                    `<button class="pill-toggle ${cfg.numPlayers === n ? 'active' : ''}" data-num-players="${n}">${n} ${t('players')}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="config-group">
            <div class="section-title">${t('playerColorsLabel')}</div>
            ${renderColorSelectorHTML(cfg.playerColors, { attr: 'data-local-color', tColor })}
          </div>

          <div class="config-group">
            <div class="section-title">${t('pawnsPerPlayer')}</div>
            <div class="pill-row">
              ${[3, 4, 5]
                .map(
                  (n) =>
                    `<button class="pill-toggle ${cfg.numPawnsPerPlayer === n ? 'active' : ''}" data-num-pawns="${n}">${n} ${t('pawns')}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="config-group">
            <div class="section-title">${t('modes')}</div>
            <div class="pill-row">
              ${[
                ['epic', t('modeEpic')],
                ['codicia', t('modeCodicia')],
                ['dominacion', t('modeDominacion')],
                ['progreso', t('modeProgreso')],
              ]
                .map(
                  ([key, label]) =>
                    `<button class="pill-toggle ${cfg.modes[key] ? 'active' : ''}" data-mode="${key}">${label}</button>`
                )
                .join('')}
            </div>
          </div>

          ${
            cfg.modes.codicia
              ? `<div class="config-group">
                  <div class="section-title">${t('pawnValueLabel')}</div>
                  <div class="pill-row" style="align-items:center;">
                    ${[5, 10, 20, 50]
                      .map(
                        (v) =>
                          `<button type="button" class="pill-toggle ${cfg.pawnValue === v ? 'active' : ''}" data-local-pv="${v}">$${v}</button>`
                      )
                      .join('')}
                    <input type="number" class="input-field" id="local-pawn-value" inputmode="numeric" value="${cfg.pawnValue}" min="1" style="width:96px;text-align:center;" />
                  </div>
                </div>`
              : ''
          }

          ${
            cfg.modes.dominacion
              ? `<div class="config-group">
                  <div class="section-title">${t('domTargetLabel')}</div>
                  <div class="pill-row" style="align-items:center;">
                    ${[5, 8, 11, 15]
                      .map(
                        (v) =>
                          `<button class="pill-toggle ${cfg.dominacionTarget === v ? 'active' : ''}" data-dom-target="${v}">${v}</button>`
                      )
                      .join('')}
                    <input type="number" class="input-field" id="local-dom-target" value="${cfg.dominacionTarget}" min="1" max="50" style="width:86px;text-align:center;" />
                  </div>
                </div>`
              : ''
          }
        </div>

        <div class="surface-card">
          <div class="section-title">${t('playersBotsAbilities')}</div>
          <div class="seats-grid">
            ${cfg.playerColors
              .map((color) => {
                const theme = COLOR_THEMES[color];
                const isNpc = cfg.playerIsNpc[color];
                const ab = cfg.playerAbilities[color]?.name || abilityNames[0];
                const abTpl = EPIC_ABILITIES[ab] || {};
                const isFiniteAb = abTpl.uses !== Infinity;
                const curUses = cfg.playerAbilities[color]?.uses ?? abTpl.uses;
                const curMod = cfg.playerModels?.[color] || { modelId: 'classic', paintStyle: 'miniature' };
                const heroSum = getHeroDisplaySummary(curMod, cfg.numPawnsPerPlayer || 5);
                const warn = warningByColor.get(color);
                return `
                  <div class="seat-card ${warn ? 'has-param-warning' : ''}" style="--seat-color:${theme.hex}">
                    <div class="seat-header">
                      <span class="seat-name">${crestBadgeHTML(color)} ${tColor(color)}</span>
                      <button class="btn btn-sm" data-toggle-npc="${color}">
                        ${isNpc ? `${ICONS.bot} ${t('bot')}` : `${ICONS.human} ${t('human')}`}
                      </button>
                    </div>
                    ${
                      warn
                        ? `<div class="param-warning-chip">${uiIcon('alert', 'ui-ico-sm')} Usos modificados: ${warn.uses === -1 ? '∞' : warn.uses} (normal ${warn.defaultUses})</div>`
                        : ''
                    }
                    <div class="hero-armory-card">
                      <div class="armory-trig-top">
                        <span class="armory-trig-badge">3D</span>
                        <span class="armory-trig-text">
                          <strong>Personajes para 3D</strong>
                          <small>${heroSum.title} · ${heroSum.subtitle}</small>
                        </span>
                      </div>
                      <button type="button" class="btn btn-primary armory-trig-btn" data-open-armory="${color}">Elegir</button>
                    </div>
                    ${
                      cfg.modes.epic
                        ? `<select class="seat-select" data-ability-color="${color}">
                            ${abilityNames
                              .map((a) => `<option value="${a}" ${a === ab ? 'selected' : ''}>${EPIC_ABILITIES[a].icon} ${tAbilityName(a)}</option>`)
                              .join('')}
                          </select>
                          <div class="seat-ability-desc">${abTpl.desc || ''}</div>
                          ${
                            isFiniteAb
                              ? `<div class="ability-uses-row">
                                  <span class="ability-uses-label">${t('usesLabel')}</span>
                                  <button type="button" class="btn btn-sm ab-use-btn" data-ab-dec="${color}" aria-label="Reducir usos">−</button>
                                  <span class="ability-uses-val">${curUses === -1 ? '∞' : curUses}</span>
                                  <button type="button" class="btn btn-sm ab-use-btn" data-ab-inc="${color}" aria-label="Aumentar usos">+</button>
                                  <button type="button" class="btn btn-sm ab-use-btn ${curUses === -1 ? 'btn-primary' : ''}" data-ab-inf="${color}" title="Usos infinitos">∞</button>
                                </div>`
                              : ''
                          }`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
    <div id="setup-modal-root"></div>
  `;

  document.getElementById('btn-back-home').onclick = () => {
    app.screen = 'home';
    render();
  };
  document.getElementById('btn-setup-board').onclick = () => {
    renderBoardPickerModal(document.getElementById('setup-modal-root'));
  };
  document.getElementById('btn-restore-default-params')?.addEventListener('click', () => {
    playSound('click');
    for (const c of PLAYER_COLORS) {
      const name = cfg.playerAbilities[c]?.name;
      const tpl = name ? EPIC_ABILITIES[name] : null;
      if (tpl) cfg.playerAbilities[c] = { name, uses: tpl.uses === Infinity ? -1 : tpl.uses };
    }
    render();
  });
  document.querySelectorAll('[data-num-players]').forEach((b) => {
    b.onclick = () => {
      const n = Number(b.dataset.numPlayers);
      cfg.numPlayers = n;
      cfg.playerColors = computeNextColorsForCount(cfg.playerColors, n);
      render();
    };
  });
  document.querySelectorAll('[data-local-color]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.localColor;
      const exists = cfg.playerColors.includes(c);
      if (exists) {
        if (cfg.playerColors.length <= 2) {
          showToast('Se necesitan al menos 2 colores activos.', 'danger', 2400);
          return;
        }
        cfg.playerColors = cfg.playerColors.filter((x) => x !== c);
      } else {
        cfg.playerColors = PLAYER_COLORS.filter((x) => cfg.playerColors.includes(x) || x === c);
      }
      cfg.numPlayers = cfg.playerColors.length;
      render();
    };
  });
  document.querySelectorAll('[data-num-pawns]').forEach((b) => {
    b.onclick = () => {
      cfg.numPawnsPerPlayer = Number(b.dataset.numPawns);
      render();
    };
  });
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.mode;
      cfg.modes[k] = !cfg.modes[k];
      render();
    };
  });
  document.querySelectorAll('[data-local-pv]').forEach((b) => {
    b.onclick = () => {
      cfg.pawnValue = Number(b.dataset.localPv);
      render();
    };
  });
  const pvInput = document.getElementById('local-pawn-value');
  if (pvInput) {
    pvInput.onchange = () => {
      cfg.pawnValue = Math.max(1, parseInt(pvInput.value, 10) || 5);
      render();
    };
  }
  document.querySelectorAll('[data-dom-target]').forEach((b) => {
    b.onclick = () => {
      cfg.dominacionTarget = Number(b.dataset.domTarget);
      render();
    };
  });
  const domInput = document.getElementById('local-dom-target');
  if (domInput) {
    domInput.onchange = () => {
      cfg.dominacionTarget = Math.max(1, parseInt(domInput.value, 10) || 11);
      render();
    };
  }
  document.querySelectorAll('[data-toggle-npc]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.toggleNpc;
      cfg.playerIsNpc[c] = !cfg.playerIsNpc[c];
      render();
    };
  });
  document.querySelectorAll('[data-open-armory]').forEach((btn) => {
    btn.onclick = () => {
      playSound('click');
      const c = btn.dataset.openArmory;
      openHeroArmoryModal({
        color: c,
        playerName: tColor(c),
        numPawns: cfg.numPawnsPerPlayer || 5,
        initialConfig: cfg.playerModels?.[c] || { modelId: 'classic', paintStyle: 'miniature' },
        onSave: (newCfg) => {
          playSound('summon');
          cfg.playerModels[c] = newCfg;
          render();
        },
      });
    };
  });
  document.querySelectorAll('[data-ability-color]').forEach((sel) => {
    sel.onchange = () => {
      const tpl = EPIC_ABILITIES[sel.value];
      cfg.playerAbilities[sel.dataset.abilityColor] = {
        name: sel.value,
        uses: tpl?.uses === Infinity ? -1 : tpl?.uses ?? 3,
      };
      render();
    };
  });
  document.querySelectorAll('[data-ab-dec]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.abDec;
      const cur = cfg.playerAbilities[c] || { name: abilityNames[0], uses: 3 };
      const next = cur.uses === -1 ? 3 : Math.max(1, (cur.uses ?? 3) - 1);
      cfg.playerAbilities[c] = { ...cur, uses: next };
      render();
    };
  });
  document.querySelectorAll('[data-ab-inc]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.abInc;
      const cur = cfg.playerAbilities[c] || { name: abilityNames[0], uses: 3 };
      const next = cur.uses === -1 ? 4 : Math.min(15, (cur.uses ?? 3) + 1);
      cfg.playerAbilities[c] = { ...cur, uses: next };
      render();
    };
  });
  document.querySelectorAll('[data-ab-inf]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.abInf;
      const cur = cfg.playerAbilities[c] || { name: abilityNames[0], uses: 3 };
      const tpl = EPIC_ABILITIES[cur.name];
      cfg.playerAbilities[c] = { ...cur, uses: cur.uses === -1 ? (tpl?.uses ?? 3) : -1 };
      render();
    };
  });
  document.getElementById('btn-start-local').onclick = () => {
    playSound('summon');
    clearVictoryReveal();
    app.victorySuctionPlayedKey = null;
    app.localPaused = false;
    app.gameState = createInitialState(cfg);
    app.screen = 'game';
    app.gameShellMounted = false;
    render();
    scheduleLocalNpc();
  };
}

// --- LOBBY ONLINE / MODO TV / SALA DE REANUDACIÓN ---
function renderLobby() {
  const room = app.room;
  if (!room) return renderHome();
  const cfg = room.config;
  const isTv = room.roomMode.startsWith('tv');
  const isResuming = room.status === 'resuming';
  const host = isMeHost(room);
  const abilityNames = Object.keys(EPIC_ABILITIES);
  const paramWarnings = getCustomParamWarnings(cfg, room.seats);
  const warningByColor = new Map(paramWarnings.map((w) => [w.color, w]));

  const gs = room.gameState;
  const activeModesList = Object.entries(cfg.modes || {})
    .filter(([, v]) => Boolean(v))
    .map(([k]) => k);

  appEl.innerHTML = `
    <div class="panel-page">
      <div class="topbar">
        <button class="btn btn-sm" id="btn-leave-room">← Salir</button>
        <div style="text-align:center;">
          <h2 class="font-display">
            ${
              isResuming
                ? 'Sala de Reanudación'
                : isTv
                  ? 'Modo TV — Sala de Espera'
                  : escapeHtml(room.roomName || 'Sala Multijugador Online')
            }
          </h2>
          <div class="lobby-host-meta" style="font-size:0.78rem;color:var(--label-secondary);margin-top:2px;">
            <span class="ui-inline-label">${uiIcon('crown', 'ui-ico-sm')} ${t('hostBadge')}: <strong>${escapeHtml(room.hostName || 'Anfitrión')}</strong></span>
            ${!isTv && !isResuming ? ` · <span class="ui-inline-label">${room.visibility === 'public' ? `${uiIcon('globe', 'ui-ico-sm')} Pública` : `${uiIcon('lock', 'ui-ico-sm')} Privada`}</span>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sm" id="btn-lobby-board">🎨 Tablero</button>
          ${
            isResuming
              ? `<button class="neu-btn" id="btn-continue-resumed" ${!host ? 'disabled' : ''}>${UI_ICONS.play} Continuar Partida</button>`
              : `<button class="btn btn-primary" id="btn-start-online" ${!host ? 'disabled' : ''}>Iniciar Partida</button>`
          }
        </div>
      </div>

      ${!isResuming ? renderCustomParamBannerHTML(paramWarnings, host) : ''}

      <div class="lobby-grid">
        <div class="surface-card">
          ${
            isResuming
              ? `<div class="config-group">
                  <div class="section-title">Partida Guardada · Turno ${gs?.turnNumber || 1}</div>
                  <p style="font-size:0.86rem;color:var(--label-secondary);margin-bottom:10px;">
                    ${
                      host
                        ? 'Espera a que los jugadores entren con el código o QR y elijan su color, o cambia a Bot a quien falte antes de continuar.'
                        : 'Elige tu color abajo y espera a que el anfitrión pulse Continuar Partida.'
                    }
                  </p>
                  <div class="pill-row">
                    ${activeModesList.map((m) => `<span class="tag-badge">${escapeHtml(m.toUpperCase())}</span>`).join('')}
                    ${cfg.modes?.codicia ? `<span class="tag-badge ui-inline-label">${uiIcon('coin', 'ui-ico-sm')} $${cfg.pawnValue || 5}</span>` : ''}
                  </div>
                </div>`
              : `${
                  isTv
                    ? `<div class="config-group">
                        <div class="section-title">Control por Teléfonos</div>
                        <div class="pill-row">
                          <button class="pill-toggle ${room.roomMode === 'tv-individual' ? 'active' : ''}" id="btn-tv-ind" ${!host ? 'disabled' : ''}>
                            Cada jugador su teléfono
                          </button>
                          <button class="pill-toggle ${room.roomMode === 'tv-shared' ? 'active' : ''}" id="btn-tv-shared" ${!host ? 'disabled' : ''}>
                            1 Teléfono para todos
                          </button>
                        </div>
                      </div>`
                    : `<div class="config-group">
                        <div class="section-title">${t('roomVisibility')}</div>
                        <div class="pill-row">
                          <button type="button" class="pill-toggle ${room.visibility !== 'public' ? 'active' : ''}" data-r-vis="private" ${!host ? 'disabled' : ''}>${UI_ICONS.lock} ${t('roomPrivate')}</button>
                          <button type="button" class="pill-toggle ${room.visibility === 'public' ? 'active' : ''}" data-r-vis="public" ${!host ? 'disabled' : ''}>${UI_ICONS.globe} ${t('roomPublic')}</button>
                        </div>
                        ${
                          room.visibility === 'public'
                            ? `<div style="display:flex;gap:8px;margin-top:8px;">
                                <input class="input-field" id="lobby-room-name" maxlength="28" value="${escapeHtml(room.roomName || '')}" placeholder="${t('roomNameLabel')}" ${!host ? 'disabled' : ''} style="flex:1;" />
                                ${host ? `<button type="button" class="btn btn-sm" id="btn-save-room-name">Guardar</button>` : ''}
                              </div>`
                            : ''
                        }
                      </div>`
                }

                <div class="config-group">
                  <div class="section-title">Jugadores y Fichas</div>
                  <div class="pill-row">
                    ${[2, 3, 4]
                      .map(
                        (n) =>
                          `<button class="pill-toggle ${cfg.numPlayers === n ? 'active' : ''}" data-r-players="${n}" ${!host ? 'disabled' : ''}>${n} Jug.</button>`
                      )
                      .join('')}
                    ${[3, 4, 5]
                      .map(
                        (n) =>
                          `<button class="pill-toggle ${cfg.numPawnsPerPlayer === n ? 'active' : ''}" data-r-pawns="${n}" ${!host ? 'disabled' : ''}>${n} Fichas</button>`
                      )
                      .join('')}
                  </div>
                </div>

                <div class="config-group">
                  <div class="section-title">${t('playerColorsLabel')}</div>
                  ${renderColorSelectorHTML(cfg.playerColors, { disabled: !host, attr: 'data-r-color', tColor })}
                </div>

                <div class="config-group">
                  <div class="section-title">Pactos Arcanos</div>
                  <div class="pill-row">
                    ${[
                      ['epic', 'Épico'],
                      ['codicia', 'Codicia'],
                      ['dominacion', 'Dominación'],
                      ['progreso', 'Progreso'],
                    ]
                      .map(
                        ([k, lbl]) =>
                          `<button class="pill-toggle ${cfg.modes[k] ? 'active' : ''}" data-r-mode="${k}" ${!host ? 'disabled' : ''}>${lbl}</button>`
                      )
                      .join('')}
                  </div>
                </div>

                ${
                  cfg.modes.codicia
                    ? `<div class="config-group">
                        <div class="section-title">${t('pawnValueLabel')}</div>
                        <div class="pill-row" style="align-items:center;">
                          ${[5, 10, 20, 50]
                            .map(
                              (v) =>
                                `<button type="button" class="pill-toggle ${(cfg.pawnValue || 5) === v ? 'active' : ''}" data-r-pv="${v}" ${!host ? 'disabled' : ''}>$${v}</button>`
                            )
                            .join('')}
                          <input type="number" class="input-field" id="room-pawn-value" inputmode="numeric" value="${cfg.pawnValue || 5}" min="1" style="width:96px;text-align:center;" ${!host ? 'disabled' : ''} />
                        </div>
                      </div>`
                    : ''
                }

                ${
                  cfg.modes.dominacion
                    ? `<div class="config-group">
                        <div class="section-title">Capturas para Ganar (Dominación)</div>
                        <div class="pill-row" style="align-items:center;">
                          ${[5, 8, 11, 15]
                            .map(
                              (v) =>
                                `<button class="pill-toggle ${(cfg.dominacionTarget || 11) === v ? 'active' : ''}" data-r-dom="${v}" ${!host ? 'disabled' : ''}>${v}</button>`
                            )
                            .join('')}
                          <input type="number" class="input-field" id="room-dom-target" value="${cfg.dominacionTarget || 11}" min="1" max="50" style="width:86px;text-align:center;" ${!host ? 'disabled' : ''} />
                        </div>
                      </div>`
                    : ''
                }`
          }

          <div class="section-title">Asientos</div>
          <div class="seats-grid">
            ${cfg.playerColors
              .map((color) => {
                const theme = COLOR_THEMES[color];
                const seat = room.seats[color];
                const isMine = seat.socketId === app.mySocketId;
                const isSeatHost = seat.socketId && seat.socketId === room.hostSocketId;
                const canEditSeat = host || isMine;
                const ab = cfg.playerAbilities?.[color]?.name || abilityNames[0];
                const abTpl = EPIC_ABILITIES[ab] || {};
                const isFiniteAb = abTpl.uses !== Infinity;
                const curUses = cfg.playerAbilities?.[color]?.uses ?? abTpl.uses;
                const curMod = cfg.playerModels?.[color] || { modelId: 'classic', paintStyle: 'miniature' };
                const heroSum = getHeroDisplaySummary(curMod, cfg.numPawnsPerPlayer || 5);
                const warn = !isResuming ? warningByColor.get(color) : null;
                const finishedCount = gs ? gs.pawns.filter((p) => p.color === color && p.finished).length : 0;
                const canClaim = !isTv && !seat.connected && !seat.isNpc;
                return `
                  <div class="seat-card ${warn ? 'has-param-warning' : ''}" style="--seat-color:${theme.hex}">
                    <div class="seat-header">
                      <span class="seat-name">
                        ${crestBadgeHTML(color)} ${escapeHtml(seat.name)} ${isMine ? '(Tú)' : ''}
                        ${isSeatHost ? `<span class="host-badge" title="${t('hostBadge')}">${uiIcon('crown', 'ui-ico-sm')}</span>` : ''}
                      </span>
                      <div style="display:flex;gap:4px">
                        ${
                          canClaim
                            ? `<button class="btn btn-sm btn-primary" data-claim="${color}">Elegir</button>`
                            : ''
                        }
                        <button class="btn btn-sm" data-r-npc="${color}" ${!host ? 'disabled' : ''}>
                          ${seat.isNpc ? `${ICONS.bot} ${t('bot')}` : seat.connected ? '🟢 Online' : isResuming ? '⏳ Esperando' : 'Libre'}
                        </button>
                      </div>
                    </div>
                    ${
                      isResuming
                        ? `<div style="font-size:0.78rem;color:var(--label-secondary);">
                             Metas: <strong>${finishedCount}/${cfg.numPawnsPerPlayer || 4}</strong> · ${escapeHtml(tColor(color))}
                           </div>`
                        : `${
                            warn
                              ? `<div class="param-warning-chip">${uiIcon('alert', 'ui-ico-sm')} Usos modificados: ${warn.uses === -1 ? '∞' : warn.uses} (normal ${warn.defaultUses})</div>`
                              : ''
                          }
                           <div class="hero-armory-card">
                             <div class="armory-trig-top">
                               <span class="armory-trig-badge">3D</span>
                               <span class="armory-trig-text">
                                 <strong>Personajes para 3D</strong>
                                 <small>${heroSum.title} · ${heroSum.subtitle}</small>
                               </span>
                             </div>
                             <button type="button" class="btn btn-primary armory-trig-btn" data-r-armory="${color}" ${!canEditSeat ? 'disabled' : ''}>Elegir</button>
                           </div>
                           ${
                             cfg.modes.epic
                               ? `<select class="seat-select" data-r-ab="${color}" ${!canEditSeat ? 'disabled' : ''}>
                                   ${abilityNames
                                     .map((a) => `<option value="${a}" ${a === ab ? 'selected' : ''}>${EPIC_ABILITIES[a].icon} ${tAbilityName(a)}</option>`)
                                     .join('')}
                                 </select>
                                 <div class="seat-ability-desc">${abTpl.desc || ''}</div>
                                 ${
                                   isFiniteAb
                                     ? `<div class="ability-uses-row">
                                         <span class="ability-uses-label">Usos:</span>
                                         <button type="button" class="btn btn-sm ab-use-btn" data-r-ab-dec="${color}" ${!canEditSeat ? 'disabled' : ''}>−</button>
                                         <span class="ability-uses-val">${curUses === -1 ? '∞' : curUses}</span>
                                         <button type="button" class="btn btn-sm ab-use-btn" data-r-ab-inc="${color}" ${!canEditSeat ? 'disabled' : ''}>+</button>
                                         <button type="button" class="btn btn-sm ab-use-btn ${curUses === -1 ? 'btn-primary' : ''}" data-r-ab-inf="${color}" ${!canEditSeat ? 'disabled' : ''}>∞</button>
                                       </div>`
                                     : ''
                                 }`
                               : ''
                           }`
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="surface-card qr-panel">
          <div class="section-title">Conectar Dispositivos</div>
          <div class="room-code-big">${room.code}</div>
          ${app.qrDataUrl ? `<img class="qr-img" src="${app.qrDataUrl}" alt="Código QR de la sala" />` : ''}
          <p style="font-size:0.86rem;color:var(--label-secondary);">
            ${
              isTv
                ? 'Escanea el código QR desde tu teléfono para controlar los dados y movimientos.'
                : 'Comparte el código o QR para que otros entren desde su dispositivo.'
            }
          </p>
          <code style="font-size:0.78rem;color:var(--brand-gold-light);background:var(--surface-canvas);padding:6px 10px;border-radius:8px;word-break:break-all;">
            ${app.joinUrl || window.location.origin}
          </code>
          <button type="button" class="btn btn-sm" id="btn-share-room-link">📤 Compartir enlace de sala</button>
          <div style="font-size:0.85rem;color:var(--label-secondary);">
            ${
              room.controllers?.length
                ? `📱 ${room.controllers.length} teléfono(s) conectado(s)`
                : isResuming
                  ? 'Sala privada por código/QR lista para retomar.'
                  : 'Esperando jugadores...'
            }
          </div>
        </div>
      </div>
    </div>
    <div id="lobby-modal-root"></div>
  `;

  document.getElementById('btn-leave-room').onclick = () => {
    app.socket?.emit('room:leave');
    app.room = null;
    app.gameState = null;
    app.pendingColorPick = null;
    app.screen = 'home';
    render();
  };
  document.getElementById('btn-lobby-board').onclick = () => {
    renderBoardPickerModal(document.getElementById('lobby-modal-root'));
  };
  document.getElementById('btn-share-room-link')?.addEventListener('click', async () => {
    const url = app.joinUrl || `${window.location.origin}/?room=${room.code}&role=player`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Sala ${room.code} - Héroes del Portal`, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast('Enlace de la sala copiado.', 'success', 2200);
      }
    } catch {}
  });
  document.getElementById('btn-start-online')?.addEventListener('click', () => {
    playSound('summon');
    app.socket?.emit('room:startGame');
  });
  document.getElementById('btn-continue-resumed')?.addEventListener('click', () => {
    playSound('summon');
    app.socket?.emit('room:continueResumed');
  });
  document.getElementById('btn-restore-default-params')?.addEventListener('click', () => {
    playSound('click');
    app.socket?.emit('room:updateConfig', { restoreDefaultAbilities: true });
  });
  document.getElementById('btn-tv-ind')?.addEventListener('click', async () => {
    app.socket?.emit('room:updateConfig', { roomMode: 'tv-individual' });
    await generateRoomQr(room.code, 'tv-individual');
  });
  document.getElementById('btn-tv-shared')?.addEventListener('click', async () => {
    app.socket?.emit('room:updateConfig', { roomMode: 'tv-shared' });
    await generateRoomQr(room.code, 'tv-shared');
  });
  document.querySelectorAll('[data-r-vis]').forEach((b) => {
    b.onclick = () => app.socket?.emit('room:updateConfig', { visibility: b.dataset.rVis });
  });
  document.getElementById('btn-save-room-name')?.addEventListener('click', () => {
    const val = document.getElementById('lobby-room-name')?.value || '';
    app.socket?.emit('room:updateConfig', { roomName: val });
  });
  document.querySelectorAll('[data-r-players]').forEach((b) => {
    b.onclick = () => app.socket?.emit('room:updateConfig', { numPlayers: Number(b.dataset.rPlayers) });
  });
  document.querySelectorAll('[data-r-color]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.rColor;
      const cur = [...(cfg.playerColors || [])];
      if (cur.includes(c)) {
        if (cur.length <= 2) {
          showToast('Se necesitan al menos 2 colores activos.', 'danger', 2400);
          return;
        }
        app.socket?.emit('room:updateConfig', { playerColors: cur.filter((x) => x !== c) });
      } else {
        const next = PLAYER_COLORS.filter((x) => cur.includes(x) || x === c);
        app.socket?.emit('room:updateConfig', { playerColors: next });
      }
    };
  });
  document.querySelectorAll('[data-r-pawns]').forEach((b) => {
    b.onclick = () => app.socket?.emit('room:updateConfig', { numPawnsPerPlayer: Number(b.dataset.rPawns) });
  });
  document.querySelectorAll('[data-r-mode]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.rMode;
      app.socket?.emit('room:updateConfig', { modes: { [k]: !cfg.modes[k] } });
    };
  });
  document.querySelectorAll('[data-r-pv]').forEach((b) => {
    b.onclick = () => app.socket?.emit('room:updateConfig', { pawnValue: Number(b.dataset.rPv) });
  });
  document.getElementById('room-pawn-value')?.addEventListener('change', (e) => {
    app.socket?.emit('room:updateConfig', { pawnValue: Math.max(1, parseInt(e.target.value, 10) || 5) });
  });
  document.querySelectorAll('[data-r-dom]').forEach((b) => {
    b.onclick = () => app.socket?.emit('room:updateConfig', { dominacionTarget: Number(b.dataset.rDom) });
  });
  document.getElementById('room-dom-target')?.addEventListener('change', (e) => {
    app.socket?.emit('room:updateConfig', { dominacionTarget: Math.max(1, parseInt(e.target.value, 10) || 11) });
  });
  document.querySelectorAll('[data-r-npc]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.rNpc;
      app.socket?.emit('room:updateConfig', { npcToggle: { color: c, isNpc: !room.seats[c].isNpc } });
    };
  });
  document.querySelectorAll('[data-r-armory]').forEach((btn) => {
    btn.onclick = () => {
      playSound('click');
      const c = btn.dataset.rArmory;
      const seat = room.seats[c];
      openHeroArmoryModal({
        color: c,
        playerName: seat?.name || tColor(c),
        numPawns: cfg.numPawnsPerPlayer || 5,
        initialConfig: cfg.playerModels?.[c] || { modelId: 'classic', paintStyle: 'miniature' },
        onSave: (newCfg) => {
          playSound('summon');
          app.socket?.emit('room:updateConfig', {
            playerModels: { [c]: newCfg },
          });
        },
      });
    };
  });
  document.querySelectorAll('[data-r-ab]').forEach((sel) => {
    sel.onchange = () => {
      const tpl = EPIC_ABILITIES[sel.value];
      app.socket?.emit('room:updateConfig', {
        playerAbilities: { [sel.dataset.rAb]: { name: sel.value, uses: tpl?.uses === Infinity ? -1 : tpl?.uses ?? 3 } },
      });
    };
  });
  document.querySelectorAll('[data-r-ab-dec]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.rAbDec;
      const cur = cfg.playerAbilities?.[c] || { name: abilityNames[0], uses: 3 };
      const next = cur.uses === -1 ? 3 : Math.max(1, (cur.uses ?? 3) - 1);
      app.socket?.emit('room:updateConfig', { playerAbilities: { [c]: { ...cur, uses: next } } });
    };
  });
  document.querySelectorAll('[data-r-ab-inc]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.rAbInc;
      const cur = cfg.playerAbilities?.[c] || { name: abilityNames[0], uses: 3 };
      const next = cur.uses === -1 ? 4 : Math.min(15, (cur.uses ?? 3) + 1);
      app.socket?.emit('room:updateConfig', { playerAbilities: { [c]: { ...cur, uses: next } } });
    };
  });
  document.querySelectorAll('[data-r-ab-inf]').forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.rAbInf;
      const cur = cfg.playerAbilities?.[c] || { name: abilityNames[0], uses: 3 };
      const tpl = EPIC_ABILITIES[cur.name];
      app.socket?.emit('room:updateConfig', {
        playerAbilities: { [c]: { ...cur, uses: cur.uses === -1 ? (tpl?.uses ?? 3) : -1 } },
      });
    };
  });
  document.querySelectorAll('[data-claim]').forEach((b) => {
    b.onclick = () => app.socket?.emit('room:claimSeat', { color: b.dataset.claim, name: app.playerName, clientId: app.clientId });
  });
}

// --- PANTALLA DE JUEGO (INDICADOR DE TURNO EN LA BARRA SUPERIOR, SIN TAPAR EL TABLERO) ---
function mountGameShell() {
  const isTv = app.role === 'tv';
  appEl.innerHTML = `
    <div class="game-layout ${isTv ? 'tv-mode' : ''}">
      <main class="board-stage">
        <div class="board-viewport" id="board-viewport">
          <div class="layer-2d" id="layer-2d"></div>
          <div class="layer-3d hidden" id="layer-3d"></div>
          <div class="camera-presets liquid-glass-clear hidden" id="camera-presets">
            <button class="btn btn-sm" data-cam="iso">${t('cameraIso')}</button>
            <button class="btn btn-sm" data-cam="top">${t('cameraTop')}</button>
            <button class="btn btn-sm" data-cam="cinema">${t('cameraCinema')}</button>
          </div>
        </div>
      </main>

      <aside class="game-sidebar" id="game-sidebar">
        <div class="sidebar-top-controls">
          <button class="topbar-glass-btn topbar-board-btn" id="btn-board-skin">${ICONS.boardGrid}<span>${t('board')}</span></button>
          <button class="topbar-seg-toggle" id="btn-toggle-3d" aria-label="Cambiar entre 2D y 3D">
            <span class="seg-opt is-on">${ICONS.view2d}<span>2D</span></span>
            <span class="seg-opt">${ICONS.view3d}<span>3D</span></span>
          </button>
          <button class="topbar-glass-btn topbar-icon-only" id="btn-ingame-pause" aria-label="${t('pauseLabel')}" title="${t('pauseLabel')}">${ICONS.pause}</button>
          <button class="topbar-glass-btn topbar-icon-only" id="btn-ingame-settings" aria-label="${t('settingsTitle')}">${ICONS.settings}</button>
        </div>
        ${app.room ? `<div style="text-align:center;"><span class="tag-badge">${t('room')} ${app.room.code}</span></div>` : ''}
        <div class="turn-card" id="turn-card"></div>
        <div class="dice-box" id="dice-box">
          <div class="dice-stage" id="sidebar-dice-stage" role="button" tabindex="0" aria-label="Tirar dado">
            ${renderSpinningDiceHTML('sidebar-dice3d', 'amarillo', 1)}
          </div>
          <div id="dice-box-actions" style="width:100%;display:flex;flex-direction:column;gap:8px;align-items:center;"></div>
        </div>
        <div id="progress-mode-slot"></div>
        <div class="player-mini-list" id="player-mini-list"></div>
        <div id="tv-qr-slot"></div>
      </aside>
    </div>
    <div id="modal-root"></div>
  `;

  app.board2d = new Board2DRenderer(
    document.getElementById('layer-2d'),
    (pawnId) => handleBoardPawnClick(pawnId),
    app.boardSkin,
    app.showPawnNumbers
  );
  app.gameShellMounted = true;

  document.getElementById('btn-toggle-3d').onclick = toggle2D3D;
  document.getElementById('btn-board-skin').onclick = () => {
    playSound('click');
    app.showBoardModal = true;
    renderGameModals();
  };
  document.getElementById('btn-ingame-pause')?.addEventListener('click', () => {
    playSound('click');
    if (app.transport === 'online') {
      if (isMeHost(app.room)) app.socket?.emit('room:pause');
    } else {
      app.localPaused = true;
      clearTimeout(app.localNpcTimer);
      clearAutoSingleMove();
      renderGameModals();
    }
  });
  document.getElementById('btn-ingame-settings').onclick = () => {
    playSound('click');
    app.showSettingsModal = true;
    renderGameModals();
  };
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.onclick = () => app.board3d?.setCameraPreset(b.dataset.cam);
  });

  const diceStage = document.getElementById('sidebar-dice-stage');
  diceStage.onclick = () => {
    if (canControlCurrentTurn() && app.gameState?.phase === 'waiting_roll') {
      dispatchAction('roll');
    }
  };

  applyViewMode();
}

function updateGameUI() {
  const st = app.gameState;
  if (!st) return;

  const activeColor = getCurrentPlayerColor(st);
  const theme = COLOR_THEMES[activeColor];
  const canAct = canControlCurrentTurn();
  const isTv = app.role === 'tv';
  const pauseBtn = document.getElementById('btn-ingame-pause');
  if (pauseBtn) {
    const canPause = (app.transport === 'local' || isMeHost(app.room)) && !st.winner;
    pauseBtn.classList.toggle('hidden', !canPause);
  }

  const trMsg = st.lastMessage ? tGameMsg(st.lastMessage) : { main: '', sub: '' };

  const boardInteractive = canAct && (st.phase === 'selecting_pawn' || app.shieldSelecting);
  const vp = document.getElementById('board-viewport');
  if (vp) {
    vp.style.setProperty('--turn-hex', theme.hex);
    vp.style.setProperty('--turn-light', theme.light);
    vp.style.setProperty('--turn-glow', theme.glow);
  }
  if (app.viewMode === '3d') {
    app.board3d?.renderState(st, boardInteractive);
  } else {
    app.board2d?.renderState(st, boardInteractive);
  }

  // Tarjeta unificada de Turno + Evento + Número grande de pasos a mover
  const turnCard = document.getElementById('turn-card');
  if (turnCard) {
    const showSteps = st.phase !== 'waiting_roll' && st.diceRoll > 0;
    const isSpecialEvent = trMsg.main && !/turno de|'s turn/i.test(trMsg.main);
    const kickerText = isSpecialEvent ? trMsg.main : t('currentTurn');
    const stepWord =
      st.diceRoll === 1
        ? getLang() === 'es'
          ? 'paso'
          : 'step'
        : t('stepsWord');
    const subText =
      st.phase === 'waiting_roll'
        ? isTv
          ? t('tvRollHint')
          : t('clickDiceToRoll')
        : st.phase === 'selecting_pawn'
          ? `${t('choosePawnSteps')} (${st.diceRoll} ${stepWord})`
          : t('chooseOption');

    turnCard.style.setProperty('--turn-color', theme.hex);
    turnCard.style.setProperty('--turn-hex', theme.hex);
    turnCard.style.setProperty('--turn-light', theme.light);
    turnCard.classList.toggle('has-steps', showSteps);
    turnCard.innerHTML = `
      <div class="turn-card-main">
        <div class="turn-card-kicker ${isSpecialEvent ? 'is-event' : ''}">${kickerText}</div>
        <div class="font-display turn-card-player" style="color:${theme.light};">
          ${crestBadgeHTML(activeColor)} <span>${tPlayerName(st.playerNames[activeColor], activeColor)}</span>
        </div>
        <div class="turn-card-sub">${subText}</div>
      </div>
      ${
        showSteps
          ? `<div class="dice-move-readout">
              <span class="dice-move-num">${st.diceRoll}</span>
              <span class="dice-move-lbl">${stepWord.toUpperCase()}</span>
            </div>`
          : ''
      }
    `;
  }

  const diceStage = document.getElementById('sidebar-dice-stage');
  if (diceStage) {
    diceStage.classList.toggle('disabled', !(canAct && st.phase === 'waiting_roll'));
    syncStaticDice('sidebar-dice3d', st.originalRoll || 1, activeColor);
  }

  const diceActions = document.getElementById('dice-box-actions');
  if (diceActions) {
    const canUseProgressShield =
      st.modes.progreso && (st.playerLevels[activeColor] || 0) >= 2 && canAct && st.phase === 'selecting_pawn';

    diceActions.innerHTML = `
      ${
        st.diceRoll && st.diceRoll !== st.originalRoll
          ? `<span class="tag-badge">${tAbilityName('Velocidad +1')} → ${st.diceRoll} ${t('stepsWord')}</span>`
          : ''
      }
      <button class="neu-btn" style="width:100%" id="btn-roll-dice" ${
        !(canAct && st.phase === 'waiting_roll') ? 'disabled' : ''
      }>${t('rollDice')}</button>
      ${
        isTv
          ? `<div style="font-size:0.78rem;color:var(--label-secondary);text-align:center;">
              ${app.room?.roomMode === 'tv-shared' ? t('tvSharedActive') : t('tvIndActive')}
            </div>`
          : ''
      }
      ${
        canUseProgressShield
          ? `<button class="btn btn-sm" style="width:100%" id="btn-shield-toggle">
              ${app.shieldSelecting ? t('shieldCancel') : t('shieldActivate')}
            </button>`
          : ''
      }
    `;

    document.getElementById('btn-roll-dice')?.addEventListener('click', () => dispatchAction('roll'));
    document.getElementById('btn-shield-toggle')?.addEventListener('click', () => {
      app.shieldSelecting = !app.shieldSelecting;
      updateGameUI();
    });
  }

  scheduleAutoSingleMove(canAct);

  // Panel visual del Modo Progreso (habilidades desbloqueables visibles en tiempo real)
  const progSlot = document.getElementById('progress-mode-slot');
  if (progSlot) {
    if (st.modes.progreso) {
      const pct = st.playerProgressPct?.[activeColor] || 0;
      const lvl = st.playerLevels?.[activeColor] || 0;
      progSlot.innerHTML = `
        <div class="progress-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;">
            <strong style="color:var(--brand-gold-light);">📈 Progreso (${st.playerNames[activeColor]})</strong>
            <span style="color:var(--label-secondary);">Nv.${lvl} • ${pct}%</span>
          </div>
          <div class="progress-bar-track">
            <div class="progress-bar-fill" style="width:${pct}%"></div>
          </div>
          <div class="progress-tiers">
            <div class="progress-tier ${lvl >= 1 ? 'unlocked' : ''}">Nv.1 (25%)<br/>Sacar con 5</div>
            <div class="progress-tier ${lvl >= 2 ? 'unlocked' : ''}">Nv.2 (50%)<br/>🛡️ Escudo</div>
            <div class="progress-tier ${lvl >= 3 ? 'unlocked' : ''}">Nv.3 (75%)<br/>Sin Rebote</div>
          </div>
        </div>
      `;
    } else {
      progSlot.innerHTML = '';
    }
  }

  const miniList = document.getElementById('player-mini-list');
  if (miniList) {
    miniList.innerHTML = st.playerColors
      .map((color) => {
        const theme = COLOR_THEMES[color];
        const finished = st.pawns.filter((p) => p.color === color && p.finished).length;
        const ab = st.playerAbilities[color];
        const isAct = color === activeColor;
        const isBot = Boolean(st.playerIsNpc[color]);
        const isColorHost =
          app.transport === 'online' &&
          app.room?.seats?.[color]?.socketId &&
          app.room.seats[color].socketId === app.room.hostSocketId;
        return `
          <div class="player-mini ${isAct ? 'is-active' : ''}" style="--p-color:${theme.hex}">
            <div class="player-mini-top">
              <span class="player-mini-name">
                ${crestBadgeHTML(color)}
                <span class="player-mini-label">${tPlayerName(st.playerNames[color], color)}</span>
                ${isColorHost ? `<span class="host-badge" title="${t('hostBadge')}">${uiIcon('crown', 'ui-ico-sm')}</span>` : ''}
              </span>
              <div class="player-mini-right">
                <button class="ingame-npc-btn ${isBot ? 'is-bot' : ''}" data-ingame-npc="${color}" title="${t('human')} / ${t('bot')}">
                  ${isBot ? `${ICONS.bot} ${t('bot')}` : `${ICONS.human} ${t('human')}`}
                </button>
                <span class="player-mini-score">${ICONS.goalStar} ${finished}/${st.numPawnsPerPlayer}</span>
              </div>
            </div>
            <div class="player-mini-meta">
              ${st.modes.epic && ab ? `<span style="display:inline-flex;align-items:center;gap:4px;">${ab.svg || EPIC_ABILITIES[ab.name]?.svg || ab.icon} ${tAbilityName(ab.name)} (${ab.uses === -1 ? '∞' : ab.uses})</span>` : ''}
              ${st.modes.codicia ? `<span>💰 ${formatCodicia(st.earnings[color] || 0)}</span>` : ''}
              ${st.modes.dominacion ? `<span>⚔️ ${st.scores.dominacion[color] || 0}/${st.dominacionTarget || 11}</span>` : ''}
              ${st.modes.progreso ? `<span>📈 Nv.${st.playerLevels[color] || 0}</span>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    miniList.querySelectorAll('[data-ingame-npc]').forEach((btn) => {
      btn.onclick = () => {
        playSound('click');
        const c = btn.dataset.ingameNpc;
        if (app.transport === 'online') {
          app.socket?.emit('game:toggleNpc', { color: c });
        } else if (app.gameState) {
          app.gameState.playerIsNpc[c] = !app.gameState.playerIsNpc[c];
          updateGameUI();
          if (app.gameState.playerIsNpc[c]) scheduleLocalNpc();
        }
      };
    });
  }

  const qrSlot = document.getElementById('tv-qr-slot');
  if (qrSlot) {
    qrSlot.innerHTML =
      isTv && app.qrDataUrl
        ? `<div class="surface-card" style="padding:12px;text-align:center;">
            <div style="font-size:0.78rem;color:var(--brand-gold-light);font-weight:700;margin-bottom:6px;">SALA ${app.room.code}</div>
            <img src="${app.qrDataUrl}" alt="QR Sala" style="width:110px;height:110px;border-radius:10px;background:#fff;padding:4px;" />
          </div>`
        : '';
  }

  renderGameModals();
}

function renderGameModals() {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  const st = app.gameState;

  if (app.pendingColorPick && app.room) {
    renderMidGameColorPickerModal(modalRoot, {
      room: app.pendingColorPick.room || app.room,
      previousColor: app.pendingColorPick.previousColor,
      onPick: (color) => {
        playSound('summon');
        app.socket?.emit(
          'room:claimSeat',
          { color, name: app.playerName, clientId: app.clientId },
          (res) => {
            if (!res?.ok) {
              showToast(res?.error || 'Ese color ya fue tomado.', 'danger');
              return;
            }
            app.pendingColorPick = null;
            renderGameModals();
            updateGameUI();
          }
        );
      },
      onCancel: () => {
        app.pendingColorPick = null;
        app.socket?.emit('room:leave');
        destroyRenderers();
        app.room = null;
        app.gameState = null;
        app.screen = 'home';
        render();
      },
    });
    return;
  }

  if (app.showSettingsModal) {
    const closeSettings = () => {
      app.showSettingsModal = false;
      modalRoot.innerHTML = '';
    };
    const langMeta = getLangMeta();
    modalRoot.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card liquid-glass" style="max-width:480px;text-align:left;max-height:86vh;overflow-y:auto;">
          <div class="modal-header-row">
            <h3 class="font-display" style="color:var(--brand-gold-light)">⚙️ ${t('settingsTitle')}</h3>
            <button class="btn btn-sm" id="ig-set-close">✕</button>
          </div>
          <div class="ios-group">
            <button class="ios-row" id="ig-set-lang">
              <div class="ios-row-icon">${ICONS.online}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('language')}</div>
                <div class="ios-row-sub">${langMeta.flag} ${langMeta.label}</div>
              </div>
              <span class="ios-chevron">›</span>
            </button>
            <button class="ios-row" id="ig-set-rules">
              <div class="ios-row-icon">${ICONS.book}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('rulesGrimoire')}</div>
                <div class="ios-row-sub">${t('rulesGrimoireSub')}</div>
              </div>
              <span class="ios-chevron">›</span>
            </button>
            <button class="ios-row" id="ig-set-board">
              <div class="ios-row-icon">${ICONS.palette}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('activeBoard')}</div>
                <div class="ios-row-sub">${getBoardSkinName()}</div>
              </div>
              <span class="ios-chevron">›</span>
            </button>
            <button class="ios-row" id="ig-set-sfx">
              <div class="ios-row-icon">${ICONS.sound}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('sfxAudio')}</div>
              </div>
              <div class="ios-switch ${!isMuted() ? 'on' : ''}"></div>
            </button>
            <button class="ios-row" id="ig-set-music">
              <div class="ios-row-icon">${ICONS.sound}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('menuMusic')}</div>
              </div>
              <div class="ios-switch ${!isMusicMuted() ? 'on' : ''}"></div>
            </button>
            <button class="ios-row" id="ig-set-shake">
              <div class="ios-row-icon">${ICONS.phone}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('shakeToRoll')}</div>
              </div>
              <div class="ios-switch ${app.shakeEnabled ? 'on' : ''}"></div>
            </button>
            <button class="ios-row" id="ig-set-pawn-nums">
              <div class="ios-row-icon">${ICONS.boardGrid}</div>
              <div class="ios-row-body">
                <div class="ios-row-title">${t('pawnNumbers')}</div>
              </div>
              <div class="ios-switch ${app.showPawnNumbers ? 'on' : ''}"></div>
            </button>
          </div>
          <button class="btn btn-danger" id="ig-exit-game" style="width:100%;margin-top:8px;display:inline-flex;align-items:center;justify-content:center;gap:8px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            <span>${getLang() === 'es' ? 'Salir de partida' : 'Leave Match'}</span>
          </button>
        </div>
      </div>
    `;
    attachBackdropClose(modalRoot, closeSettings);
    document.getElementById('ig-set-close').onclick = closeSettings;
    document.getElementById('ig-exit-game').onclick = () => {
      if (confirm('¿Salir de la partida actual?')) {
        app.showSettingsModal = false;
        app.localPaused = false;
        app.pendingColorPick = null;
        app.showCodiciaPayModal = false;
        if (app.transport === 'online') app.socket?.emit('room:leave');
        destroyRenderers();
        app.room = null;
        app.gameState = null;
        app.screen = 'home';
        render();
      }
    };
    document.getElementById('ig-set-lang').onclick = () => {
      app.showSettingsModal = false;
      renderLanguageModal(modalRoot);
    };
    document.getElementById('ig-set-rules').onclick = () => {
      app.showSettingsModal = false;
      app.showRulesModal = true;
      renderGameModals();
    };
    document.getElementById('ig-set-board').onclick = () => {
      app.showSettingsModal = false;
      app.showBoardModal = true;
      renderGameModals();
    };
    document.getElementById('ig-set-sfx').onclick = () => {
      toggleMute();
      renderGameModals();
    };
    document.getElementById('ig-set-music').onclick = () => {
      toggleMusic();
      renderGameModals();
    };
    document.getElementById('ig-set-shake').onclick = () => {
      app.shakeEnabled = !app.shakeEnabled;
      try { localStorage.setItem(SAVED_SHAKE_KEY, String(app.shakeEnabled)); } catch {}
      renderGameModals();
    };
    document.getElementById('ig-set-pawn-nums').onclick = () => {
      playSound('click');
      app.showPawnNumbers = !app.showPawnNumbers;
      try { localStorage.setItem(SAVED_PAWN_NUMS_KEY, String(app.showPawnNumbers)); } catch {}
      app.board2d?.setShowPawnNumbers(app.showPawnNumbers);
      renderGameModals();
    };
    return;
  }

  if (app.showBoardModal) {
    renderBoardPickerModal(modalRoot);
    return;
  }
  if (app.showRulesModal) {
    renderRulesModal(modalRoot, st);
    return;
  }
  if (app.showCodiciaPayModal && st?.winner && app.room) {
    renderCodiciaPaymentFormModal(modalRoot, {
      gameState: st,
      room: app.room,
      initialProfile: loadBankProfile(),
      onSubmit: ({ fullName, bankName, accountNumber, remember }) => {
        if (remember) saveBankProfile({ fullName, bankName, accountNumber });
        else clearBankProfile();

        app.socket?.emit(
          'codicia:sendPaymentInfo',
          { fullName, bankName, accountNumber },
          (res) => {
            if (!res?.ok) {
              showToast(res?.error || 'No se pudo enviar el cobro.', 'danger');
              return;
            }
            app.showCodiciaPayModal = false;
            showToast(
              res.sentCount > 0
                ? `Datos de cobro enviados a ${res.sentCount} jugador(es).`
                : 'Ningún jugador tenía saldo negativo pendiente.',
              'success',
              3600
            );
            renderGameModals();
          }
        );
      },
      onClose: () => {
        app.showCodiciaPayModal = false;
        renderGameModals();
      },
    });
    return;
  }

  const isPausedNow =
    (app.transport === 'local' && app.localPaused) ||
    (app.transport === 'online' && app.room?.status === 'paused');
  if (isPausedNow && !st?.winner) {
    const isOnline = app.transport === 'online';
    const host = isOnline ? isMeHost(app.room) : true;
    renderPauseModal(modalRoot, {
      mode: isOnline ? 'online' : 'local',
      isHost: host,
      pausedBy: app.room?.pausedBy || app.room?.hostName || 'Anfitrión',
      roomCode: app.room?.code || '',
      turnNumber: st?.turnNumber || 1,
      onResume: () => {
        playSound('click');
        if (isOnline) {
          if (host) app.socket?.emit('room:resume');
        } else {
          app.localPaused = false;
          renderGameModals();
          updateGameUI();
          scheduleLocalNpc();
        }
      },
      onSaveForLater: () => {
        playSound('summon');
        if (isOnline) {
          app.socket?.emit('room:saveForLater', { clientId: app.clientId }, (res) => {
            if (!res?.ok || !res.snapshot) {
              showToast(res?.error || 'No se pudo guardar la partida.', 'danger');
              return;
            }
            saveOnlineMatch(res.snapshot);
            destroyRenderers();
            app.room = null;
            app.gameState = null;
            app.screen = 'home';
            app.homeTab = 'inicio';
            render();
            showToast(`Sala ${res.snapshot.originalCode} guardada. Reanúdala desde Inicio.`, 'success', 4200);
          });
        } else {
          saveLocalMatch(app.gameState, app.localConfig);
          app.localPaused = false;
          destroyRenderers();
          app.gameState = null;
          app.screen = 'home';
          app.homeTab = 'inicio';
          render();
          showToast('Partida guardada. Reanúdala desde Inicio.', 'success', 3800);
        }
      },
      onOpenSettings: () => {
        app.showSettingsModal = true;
        renderGameModals();
      },
      onExit: () => {
        if (confirm('¿Salir de la partida sin guardar?')) {
          app.localPaused = false;
          if (isOnline) app.socket?.emit('room:leave');
          destroyRenderers();
          app.room = null;
          app.gameState = null;
          app.screen = 'home';
          render();
        }
      },
    });
    return;
  }

  if (!st) {
    modalRoot.innerHTML = '';
    return;
  }

  if (st.winner) {
    if (app.victoryRevealAt && Date.now() < app.victoryRevealAt) {
      modalRoot.innerHTML = '';
      return;
    }
    const wt = COLOR_THEMES[st.winner];
    const wStats = st.stats?.[st.winner] || { stepsMoved: 0, captures: 0, deaths: 0, portalsUsed: 0, sixesRolled: 0 };
    const winnerName = st.playerNames[st.winner];
    const statsRows = st.playerColors
      .map((c) => {
        const th = COLOR_THEMES[c];
        const ps = st.stats?.[c] || { stepsMoved: 0, captures: 0, deaths: 0, portalsUsed: 0, sixesRolled: 0, shieldsBlocked: 0 };
        const isWin = c === st.winner;
        return `
          <tr class="${isWin ? 'victory-row-winner' : ''}">
            <td style="text-align:left;font-weight:700;color:${th.light};">
              ${isWin ? '★ ' : ''}${st.playerNames[c]}
            </td>
            <td>${ps.stepsMoved}</td>
            <td>${ps.captures}</td>
            <td>${ps.deaths}</td>
            <td>${ps.portalsUsed}</td>
            <td>${ps.sixesRolled || 0}</td>
            ${st.modes.codicia ? `<td>${formatCodicia(st.earnings[c] || 0)}</td>` : ''}
          </tr>
        `;
      })
      .join('');

    const vCrownSvg = `<svg class="victory-crown-svg" width="54" height="54" viewBox="0 0 64 64" fill="none">
      <defs>
        <linearGradient id="vGold" x1="8" y1="10" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fff3b0"/>
          <stop offset="45%" stop-color="#f7dc6f"/>
          <stop offset="100%" stop-color="#b7861c"/>
        </linearGradient>
      </defs>
      <path d="M10 46L6 20L21 31L32 12L43 31L58 20L54 46H10Z" fill="url(#vGold)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round"/>
      <rect x="10" y="48" width="44" height="6" rx="3" fill="url(#vGold)" stroke="#fef9c3" stroke-width="1.5"/>
      <circle cx="32" cy="10" r="3.5" fill="#fffbeb"/>
      <circle cx="6" cy="18" r="2.8" fill="#fef08a"/>
      <circle cx="58" cy="18" r="2.8" fill="#fef08a"/>
      <polygon points="32,26 36,34 32,40 28,34" fill="${wt.light}" stroke="#fff" stroke-width="1"/>
    </svg>`;

    const statIcons = {
      steps: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>`,
      captures: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/></svg>`,
      deaths: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="7"/><path d="M9 17v3h6v-3"/><circle cx="9.5" cy="10" r="1"/><circle cx="14.5" cy="10" r="1"/></svg>`,
      portals: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>`,
      gold: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 10c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 2-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2 2.5-.9 2.5-2"/></svg>`,
    };

    modalRoot.innerHTML = `
      <div class="modal-overlay victory-overlay" style="--win-hex:${wt.hex};--win-light:${wt.light};--win-glow:${wt.glow};">
        <canvas id="victory-confetti" class="victory-confetti-canvas"></canvas>
        <div class="modal-card liquid-glass victory-card victory-pro-card">
          <div class="victory-rays" aria-hidden="true"></div>
          <div class="victory-crown-burst">
            <div class="victory-portal-ring outer"></div>
            <div class="victory-portal-ring inner"></div>
            <div class="victory-halo"></div>
            <div class="victory-crown-emblem">${vCrownSvg}</div>
          </div>
          <div class="victory-kicker">${t('championKicker')}</div>
          <h2 class="font-display victory-title victory-title-shimmer">¡${winnerName} ${t('winsExcl')}!</h2>
          <p class="victory-subtitle">${st.turnNumber || 1} ${getLang() === 'es' ? 'turnos' : 'turns'}</p>

          <div class="victory-highlights">
            <div class="victory-stat-pill">
              <span class="vsp-num">${wStats.stepsMoved}</span>
              <span class="vsp-lbl">${t('statSteps')}</span>
            </div>
            <div class="victory-stat-pill">
              <span class="vsp-num">${wStats.captures}</span>
              <span class="vsp-lbl">${t('statCaptures')}</span>
            </div>
            <div class="victory-stat-pill">
              <span class="vsp-num">${wStats.deaths}</span>
              <span class="vsp-lbl">${t('statDeaths')}</span>
            </div>
            <div class="victory-stat-pill">
              <span class="vsp-num">${wStats.portalsUsed}</span>
              <span class="vsp-lbl">${t('statPortals')}</span>
            </div>
            <div class="victory-stat-pill">
              <span class="vsp-num">${wStats.sixesRolled}</span>
              <span class="vsp-lbl">${t('statSixes')}</span>
            </div>
          </div>

          <button type="button" class="btn btn-sm victory-stats-toggle" id="btn-toggle-victory-stats">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            <span>${getLang() === 'es' ? 'Ver estadísticas' : 'View Stats'}</span>
          </button>

          <div class="victory-table-wrap hidden" id="victory-table-wrap">
            <table class="victory-stats-table">
              <thead>
                <tr>
                  <th style="text-align:left;">${t('playerCol')}</th>
                  <th title="${t('statSteps')}">${statIcons.steps}</th>
                  <th title="${t('statCaptures')}">${statIcons.captures}</th>
                  <th title="${t('statDeaths')}">${statIcons.deaths}</th>
                  <th title="${t('statPortals')}">${statIcons.portals}</th>
                  <th title="${t('statSixes')}">6s</th>
                  ${st.modes.codicia ? `<th title="Codicia">${statIcons.gold}</th>` : ''}
                </tr>
              </thead>
              <tbody>${statsRows}</tbody>
            </table>
          </div>

          <div class="victory-actions">
            ${
              app.transport === 'online' && st.modes.codicia && getMyAssignedColor() === st.winner
                ? `<button type="button" class="neu-btn" id="btn-send-codicia-pay">
                    ${UI_ICONS.transfer}
                    <span>${app.room?.codiciaPaymentsSent ? t('resendCodiciaPay') : t('sendCodiciaPay')}</span>
                  </button>`
                : ''
            }
            ${
              app.transport === 'online' && app.room?.rematchContext
                ? `<button type="button" class="btn" id="btn-victory-rematch">${UI_ICONS.swords} <span>${t('rematchBtn')}</span></button>`
                : ''
            }
            <button class="btn" id="btn-share-victory">${t('shareVictory')}</button>
            <button class="btn btn-primary" id="btn-play-again">${t('playAgain')}</button>
          </div>
        </div>
      </div>
    `;

    // Animación pro: explosión radial de chispas arcanas + cintas doradas + fuego artificial en bucle
    const canvas = document.getElementById('victory-confetti');
    if (canvas) {
      const ctx2d = canvas.getContext('2d');
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const palette = ['#fef08a', '#f7dc6f', '#d4af37', wt.hex, wt.light, '#ffffff'];

      // 1. Explosión radial inicial desde el centro
      const sparks = [];
      const spawnBurst = (bx, by, count) => {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
          const speed = 2.6 + Math.random() * 7.4;
          sparks.push({
            x: bx,
            y: by,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.4,
            size: 2.2 + Math.random() * 3.8,
            alpha: 1,
            decay: 0.011 + Math.random() * 0.012,
            color: palette[Math.floor(Math.random() * palette.length)],
          });
        }
      };
      spawnBurst(cx, cy, 75);

      // 2. Cintas doradas flotantes + partículas arcanas ascendentes
      const ribbons = Array.from({ length: 85 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * -canvas.height * 0.8,
        w: 5 + Math.random() * 7,
        h: 10 + Math.random() * 10,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 1.6 + Math.random() * 2.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.14,
        wobble: Math.random() * Math.PI * 2,
        color: palette[Math.floor(Math.random() * palette.length)],
      }));

      let frame = 0;
      let confettiRaf = null;
      const drawConfetti = () => {
        if (!document.getElementById('victory-confetti')) {
          cancelAnimationFrame(confettiRaf);
          return;
        }
        frame++;
        ctx2d.clearRect(0, 0, canvas.width, canvas.height);

        // Estallidos periódicos a los lados
        if (frame % 95 === 0) {
          spawnBurst(
            canvas.width * (0.18 + Math.random() * 0.64),
            canvas.height * (0.16 + Math.random() * 0.34),
            36
          );
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx;
          s.y += s.vy;
          s.vx *= 0.985;
          s.vy = s.vy * 0.985 + 0.09;
          s.alpha -= s.decay;
          if (s.alpha <= 0) {
            sparks.splice(i, 1);
            continue;
          }
          ctx2d.save();
          ctx2d.globalAlpha = s.alpha;
          ctx2d.fillStyle = s.color;
          ctx2d.shadowColor = s.color;
          ctx2d.shadowBlur = 10;
          ctx2d.beginPath();
          ctx2d.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.restore();
        }

        for (const p of ribbons) {
          p.wobble += 0.06;
          p.x += p.vx + Math.sin(p.wobble) * 0.7;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > canvas.height + 24) {
            p.y = -24;
            p.x = Math.random() * canvas.width;
          }
          ctx2d.save();
          ctx2d.translate(p.x, p.y);
          ctx2d.rotate(p.rot);
          ctx2d.scale(Math.cos(p.wobble), 1);
          ctx2d.fillStyle = p.color;
          ctx2d.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx2d.restore();
        }
        confettiRaf = requestAnimationFrame(drawConfetti);
      };
      drawConfetti();
    }

    document.getElementById('btn-toggle-victory-stats')?.addEventListener('click', (e) => {
      playSound('click');
      const wrap = document.getElementById('victory-table-wrap');
      if (!wrap) return;
      const isHidden = wrap.classList.toggle('hidden');
      const span = e.currentTarget.querySelector('span');
      if (span) {
        span.textContent = isHidden
          ? getLang() === 'es' ? 'Ver estadísticas' : 'View Stats'
          : getLang() === 'es' ? 'Ocultar estadísticas' : 'Hide Stats';
      }
    });

    document.getElementById('btn-share-victory').onclick = async () => {
      const shareText = `👑 ¡${winnerName} ganó en Héroes del Portal - No Te Enojes!\n👣 ${wStats.stepsMoved} casillas • ⚔️ ${wStats.captures} capturas • 💀 ${wStats.deaths} muertes • 🌀 ${wStats.portalsUsed} portales\n🎮 Juega gratis: https://heroesdelportal.netlify.app`;
      try {
        if (navigator.share) {
          await navigator.share({ title: '¡Victoria en Héroes del Portal!', text: shareText, url: 'https://heroesdelportal.netlify.app' });
        } else {
          await navigator.clipboard.writeText(shareText);
          const btn = document.getElementById('btn-share-victory');
          if (btn) btn.textContent = '✓ ¡Copiado para presumir!';
        }
      } catch {}
    };

    document.getElementById('btn-send-codicia-pay')?.addEventListener('click', () => {
      playSound('click');
      app.showCodiciaPayModal = true;
      renderGameModals();
    });

    document.getElementById('btn-victory-rematch')?.addEventListener('click', () => {
      playSound('summon');
      if (app.room?.rematchContext) {
        requestRematchFromContext(app.room.rematchContext);
      }
    });

    document.getElementById('btn-play-again').onclick = () => {
      if (app.transport === 'online') app.socket?.emit('room:playAgain');
      else {
        destroyRenderers();
        app.screen = 'local-setup';
        render();
      }
    };
    return;
  }

  if (canControlCurrentTurn() && st.pendingDecision) {
    const d = st.pendingDecision;
    const stripEmoji = (txt) => String(txt || '').replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim();
    const DEC_ICONS = {
      portal: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><path d="M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>`,
      goal: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18L2 8l6 4 4-7 4 7 6-4-2 10H4z"/><line x1="4" y1="21" x2="20" y2="21"/></svg>`,
      strategic: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3"/><path d="m15 9 6-6"/></svg>`,
      enter: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`,
      forward: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
      crownSm: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18L2 8l6 4 4-7 4 7 6-4-2 10H4z"/></svg>`,
      splitSm: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3"/><path d="m15 9 6-6"/></svg>`,
    };

    if (d.type === 'strategic') {
      modalRoot.innerHTML = `
        <div class="modal-overlay">
          <div class="modal-card liquid-glass decision-card" style="--dec-accent:#f7dc6f;">
            <div class="decision-emblem">${DEC_ICONS.strategic}</div>
            <h3 class="font-display decision-title">${stripEmoji(t('strategicTitle'))}</h3>
            <p class="decision-sub">${t('strategicSub')}</p>
            <div class="decision-actions">
              <button class="btn btn-primary decision-btn" id="dec-normal">${DEC_ICONS.forward}<span>${d.normalMove}</span></button>
              <button class="btn decision-btn" id="dec-split">${DEC_ICONS.splitSm}<span>${d.split1} + ${d.split2}</span></button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('dec-normal').onclick = () => dispatchAction('strategic', { choice: 'normal' });
      document.getElementById('dec-split').onclick = () => dispatchAction('strategic', { choice: 'split' });
      return;
    }
    if (d.type === 'portal') {
      modalRoot.innerHTML = `
        <div class="modal-overlay">
          <div class="modal-card liquid-glass decision-card" style="--dec-accent:#22d3ee;">
            <div class="decision-emblem is-portal">${DEC_ICONS.portal}</div>
            <h3 class="font-display decision-title">${stripEmoji(t('portalTitle'))}</h3>
            <p class="decision-sub">${t('portalSub')}</p>
            <div class="decision-actions">
              <button class="btn btn-primary decision-btn" id="dec-portal-yes">${DEC_ICONS.enter}<span>${stripEmoji(t('enterPortalBtn'))}</span></button>
              <button class="btn decision-btn" id="dec-portal-no">${DEC_ICONS.forward}<span>${stripEmoji(t('skipPortalBtn'))}</span></button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('dec-portal-yes').onclick = () => dispatchAction('portalDecision', { usePortal: true });
      document.getElementById('dec-portal-no').onclick = () => dispatchAction('portalDecision', { usePortal: false });
      return;
    }
    if (d.type === 'entry') {
      modalRoot.innerHTML = `
        <div class="modal-overlay">
          <div class="modal-card liquid-glass decision-card" style="--dec-accent:#f7dc6f;">
            <div class="decision-emblem">${DEC_ICONS.goal}</div>
            <h3 class="font-display decision-title">${stripEmoji(t('entryTitle'))}</h3>
            <p class="decision-sub">${t('entrySub')} (${d.remainingSteps})</p>
            <div class="decision-actions">
              <button class="btn btn-primary decision-btn" id="dec-entry-yes">${DEC_ICONS.crownSm}<span>${stripEmoji(t('enterFinalBtn'))}</span></button>
              <button class="btn decision-btn" id="dec-entry-no">${DEC_ICONS.forward}<span>${stripEmoji(t('keepGoingBtn'))}</span></button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('dec-entry-yes').onclick = () => dispatchAction('entryDecision', { enterMeta: true });
      document.getElementById('dec-entry-no').onclick = () => dispatchAction('entryDecision', { enterMeta: false });
      return;
    }
  }

  modalRoot.innerHTML = '';
}

// --- MANDO DE TELÉFONO ---
function renderController() {
  destroyRenderers();
  const room = app.room;
  if (!room) return renderHome();

  const isShared = room.roomMode === 'tv-shared';
  const myColor = getMyAssignedColor();
  const st = room.gameState;

  if (room.status === 'lobby' || room.status === 'resuming' || !st) {
    appEl.innerHTML = `
      <div class="controller-screen">
        <div class="controller-header">
          <span class="tag-badge">SALA ${room.code}</span>
          <span style="font-size:0.85rem;color:var(--label-secondary)">${isShared ? 'Mando Compartido' : 'Tu Mando'}</span>
        </div>
        <div class="controller-main">
          <h2 class="font-display" style="color:var(--brand-gold-light);text-align:center;">
            ${isShared ? 'Mando para Todos Listo' : 'Elige tu Color'}
          </h2>
          ${
            !isShared
              ? `<div class="pawn-picker-list">
                  ${room.config.playerColors
                    .map((c) => {
                      const t = COLOR_THEMES[c];
                      const seat = room.seats[c];
                      const mine = seat.socketId === app.mySocketId;
                      const taken = Boolean(seat.socketId) && !mine;
                      return `
                        <button class="pawn-pick-btn" style="--p-color:${t.hex}" data-c-claim="${c}" ${taken ? 'disabled' : ''}>
                          <span><strong>${t.emoji} ${t.name}</strong></span>
                          <span class="tag-badge">${mine ? 'Tu color ✓' : taken ? seat.name : 'Elegir'}</span>
                        </button>
                      `;
                    })
                    .join('')}
                </div>`
              : `<p style="text-align:center;color:var(--label-secondary);">
                  Este teléfono controlará los dados y fichas de todos los jugadores en la TV, turno por turno.
                </p>`
          }
          <button class="btn btn-primary" style="width:100%" id="btn-ctrl-start">Iniciar Partida en TV</button>
        </div>
      </div>
    `;
    document.querySelectorAll('[data-c-claim]').forEach((b) => {
      b.onclick = () => app.socket?.emit('room:claimSeat', { color: b.dataset.cClaim });
    });
    document.getElementById('btn-ctrl-start').onclick = () => app.socket?.emit('room:startGame');
    return;
  }

  const activeColor = getCurrentPlayerColor(st);
  const activeTheme = COLOR_THEMES[activeColor];
  const isMyTurn = isShared ? !st.playerIsNpc[activeColor] : myColor === activeColor;
  const focusColor = isShared ? activeColor : myColor || activeColor;
  const focusTheme = COLOR_THEMES[focusColor] || activeTheme;
  const finishedCount = st.pawns.filter((p) => p.color === focusColor && p.finished).length;
  const ability = st.playerAbilities[focusColor];
  const canUseProgressShield =
    isMyTurn && st.modes.progreso && (st.playerLevels[activeColor] || 0) >= 2 && st.phase === 'selecting_pawn';

  appEl.innerHTML = `
    <div class="controller-screen" style="--ctrl-glow:${activeTheme.glow}">
      <div class="controller-header">
        <span class="tag-badge">${t('room')} ${room.code}</span>
        <button class="btn btn-sm" id="btn-shake-toggle">
          ${app.shakeEnabled ? '📳 Agitar: ON' : '📳 Agitar: OFF'}
        </button>
      </div>

      <div class="controller-main">
        <!-- ARRIBA: Indicador de turno + Dado + Botón de Tirar compacto -->
        <div class="turn-card" style="width:100%;--turn-color:${activeTheme.hex}">
          <div style="font-size:0.75rem;color:var(--label-secondary);text-transform:uppercase;letter-spacing:0.08em;">
            ${isShared ? 'Pasa el teléfono a:' : isMyTurn ? '¡Es tu turno!' : 'Turno actual en TV'}
          </div>
          <div class="font-display" style="font-size:1.38rem;color:${activeTheme.light};margin-top:4px;display:flex;align-items:center;justify-content:center;gap:10px;">
            ${crestBadgeHTML(activeColor)} ${st.playerNames[activeColor]}
          </div>
        </div>

        <div class="ctrl-stats-strip">
          <span class="ctrl-stat-chip">${ICONS.goalStar} Metas: <strong>${finishedCount}/${st.numPawnsPerPlayer}</strong></span>
          ${st.modes.epic && ability ? `<span class="ctrl-stat-chip">${ability.svg || EPIC_ABILITIES[ability.name]?.svg || ability.icon} ${ability.name} (${ability.uses === -1 ? '∞' : ability.uses})</span>` : ''}
          ${st.modes.codicia ? `<span class="ctrl-stat-chip">💰 ${formatCodicia(st.earnings[focusColor] || 0)}</span>` : ''}
          ${st.modes.dominacion ? `<span class="ctrl-stat-chip">⚔️ ${st.scores.dominacion[focusColor] || 0}/${st.dominacionTarget || 11}</span>` : ''}
          ${st.modes.progreso ? `<span class="ctrl-stat-chip">📈 Nv.${st.playerLevels[focusColor] || 0}</span>` : ''}
        </div>

        <div style="display:flex;align-items:center;justify-content:center;gap:22px;width:100%;">
          <div class="dice-stage">
            ${renderSpinningDiceHTML('ctrl-dice3d', activeColor, st.originalRoll || 1)}
          </div>
          ${
            !st.winner && isMyTurn && st.phase === 'waiting_roll'
              ? `<button class="big-roll-btn" id="btn-ctrl-roll"><span>TIRAR</span></button>`
              : ''
          }
        </div>

        ${
          room.status === 'paused'
            ? `<div class="surface-card" style="width:100%;text-align:center;">
                <div>${uiIcon('pause', 'ui-ico-lg')}</div>
                <h3 class="font-display" style="color:var(--brand-gold-light);margin-top:6px;">Partida en Pausa</h3>
                <p style="font-size:0.86rem;color:var(--label-secondary);margin-top:4px;">Pausada por ${escapeHtml(room.pausedBy || room.hostName || 'Anfitrión')}</p>
              </div>`
            : st.winner
              ? `<div class="surface-card" style="width:100%;text-align:center;">
                <div style="font-size:2.4rem;">${ICONS.goalStar}</div>
                <h2 class="font-display">¡${st.playerNames[st.winner]} Ganó!</h2>
                <button class="neu-btn" style="width:100%;margin-top:14px;" id="btn-ctrl-again">${t('playAgain')}</button>
              </div>`
            : !isMyTurn
              ? `<div style="text-align:center;color:var(--label-secondary);padding:6px 0;font-size:0.9rem;">
                  Esperando a ${st.playerNames[activeColor]}...
                </div>`
              : st.phase === 'waiting_roll'
                ? `<p style="font-size:0.8rem;color:var(--label-secondary);">Toca TIRAR ${app.shakeEnabled ? 'o agita el teléfono' : ''}</p>`
                : st.phase === 'selecting_pawn'
                  ? `<div style="width:100%">
                      <div class="section-title" style="justify-content:center;">
                        ${app.shieldSelecting ? '🛡️ Elige a qué ficha poner Escudo' : `Elige tu jugada (${st.diceRoll} pasos)`}
                      </div>
                      <div class="pawn-picker-list">
                        ${st.movablePawnIds
                          .map((pid) => {
                            const hint = st.movablePawnHints?.[pid] || { label: pid, detail: 'Mover ficha', tag: 'Mover', actionType: 'move', pawnNumber: '' };
                            const use3dNames = app.viewMode === '3d';
                            const pawnTitle = use3dNames
                              ? hint.characterName || hint.label || pid
                              : hint.label2d || `Ficha #${hint.pawnNumber || ''}`;
                            const cardCls =
                              hint.actionType === 'capture'
                                ? 'is-capture'
                                : hint.actionType === 'goal'
                                  ? 'is-goal'
                                  : hint.actionType === 'portal'
                                    ? 'is-portal'
                                    : '';
                            const badgeCls =
                              hint.actionType === 'capture'
                                ? 'badge-capture'
                                : hint.actionType === 'goal'
                                  ? 'badge-goal'
                                  : hint.actionType === 'portal'
                                    ? 'badge-portal'
                                    : '';
                            return `
                              <button class="pawn-pick-btn ${cardCls}" style="--p-color:${activeTheme.hex}" data-c-pawn="${pid}">
                                <div style="display:flex;align-items:center;gap:12px;">
                                  <div class="pawn-mini-avatar" style="background-image:url('/assets/pawns/${activeColor}.png'), url('${activeTheme.pawnImg}');--p-color:${activeTheme.hex};">
                                    ${use3dNames ? crestBadgeHTML(activeColor) : `#${hint.pawnNumber || ''}`}
                                  </div>
                                  <div>
                                    <div style="font-weight:700;font-size:0.96rem;">${escapeHtml(pawnTitle)}</div>
                                    <div style="font-size:0.82rem;color:var(--label-secondary);">${hint.detail}</div>
                                  </div>
                                </div>
                                <span class="tag-badge ${badgeCls}">${hint.tag}</span>
                              </button>
                            `;
                          })
                          .join('')}
                      </div>
                      ${
                        canUseProgressShield
                          ? `<button class="btn btn-sm" style="width:100%;margin-top:10px;" id="btn-ctrl-shield">
                              ${app.shieldSelecting ? 'Cancelar Escudo' : '🛡️ Colocar Escudo (Nv.2)'}
                            </button>`
                          : ''
                      }
                    </div>`
                  : st.phase === 'decision_strategic' && st.pendingDecision
                    ? `<div class="pawn-picker-list">
                        <div class="section-title" style="justify-content:center;">Maestro Estratégico</div>
                        <button class="neu-btn" id="c-dec-normal">Mover ${st.pendingDecision.normalMove} casillas</button>
                        <button class="btn" id="c-dec-split">Dividir (${st.pendingDecision.split1} y ${st.pendingDecision.split2})</button>
                      </div>`
                    : st.phase === 'decision_portal' && st.pendingDecision
                      ? `<div class="pawn-picker-list">
                          <div class="section-title" style="justify-content:center;">Portal Arcano</div>
                          <button class="neu-btn" id="c-portal-yes">🌀 Entrar al Portal</button>
                          <button class="btn" id="c-portal-no">➡️ Mover Normal</button>
                        </div>`
                      : st.phase === 'decision_entry' && st.pendingDecision
                        ? `<div class="pawn-picker-list">
                            <div class="section-title" style="justify-content:center;">Entrada a la Meta</div>
                            <button class="neu-btn" id="c-entry-yes">Entrar (${st.pendingDecision.remainingSteps} pasos)</button>
                            <button class="btn" id="c-entry-no">Seguir por el tablero</button>
                          </div>`
                        : ''
        }

        <!-- ABAJO: Vara Mágica (Giroscopio) o Cetro Táctil (Deslizar) — alternables -->
        <div class="wii-pad-box" style="margin-top:8px;">
          <div class="pill-row" style="justify-content:center;width:100%;">
            <button class="pill-toggle ${app.pointerMode === 'wand' ? 'active' : ''}" id="btn-mode-wand">
              ${ICONS.wand} Vara Mágica
            </button>
            <button class="pill-toggle ${app.pointerMode === 'scepter' ? 'active' : ''}" id="btn-mode-scepter">
              ${ICONS.scepter} Cetro Táctil
            </button>
          </div>

          ${
            app.pointerMode === 'wand'
              ? `<button class="btn btn-sm" id="btn-wii-recenter">${ICONS.wand} Centrar Vara</button>`
              : app.pointerMode === 'scepter'
                ? `<div class="wii-trackpad" id="wii-trackpad">
                    ${ICONS.scepter} Desliza el dedo aquí para mover el Cetro en la TV
                  </div>`
                : `<p style="font-size:0.78rem;color:var(--label-tertiary);text-align:center;">Activa la Vara Mágica (giroscopio) o el Cetro Táctil (deslizar) para apuntar a la TV.</p>`
          }

          ${
            app.pointerMode !== 'off'
              ? `<button class="neu-btn wii-click-big" id="btn-wii-click">Click</button>`
              : ''
          }
        </div>
      </div>
    </div>
  `;

  syncStaticDice('ctrl-dice3d', st.originalRoll || 1, activeColor);

  document.getElementById('btn-ctrl-roll')?.addEventListener('click', () => {
    if (navigator.vibrate) navigator.vibrate(50);
    dispatchAction('roll');
  });
  document.querySelectorAll('[data-c-pawn]').forEach((b) => {
    b.onclick = () => {
      if (app.shieldSelecting) {
        app.shieldSelecting = false;
        dispatchAction('activateShield', { pawnId: b.dataset.cPawn });
      } else {
        dispatchAction('selectPawn', { pawnId: b.dataset.cPawn });
      }
    };
  });
  document.getElementById('btn-ctrl-shield')?.addEventListener('click', () => {
    app.shieldSelecting = !app.shieldSelecting;
    render();
  });
  document.getElementById('btn-ctrl-again')?.addEventListener('click', () => app.socket?.emit('room:playAgain'));
  document.getElementById('c-dec-normal')?.addEventListener('click', () => dispatchAction('strategic', { choice: 'normal' }));
  document.getElementById('c-dec-split')?.addEventListener('click', () => dispatchAction('strategic', { choice: 'split' }));
  document.getElementById('c-portal-yes')?.addEventListener('click', () => dispatchAction('portalDecision', { usePortal: true }));
  document.getElementById('c-portal-no')?.addEventListener('click', () => dispatchAction('portalDecision', { usePortal: false }));
  document.getElementById('c-entry-yes')?.addEventListener('click', () => dispatchAction('entryDecision', { enterMeta: true }));
  document.getElementById('c-entry-no')?.addEventListener('click', () => dispatchAction('entryDecision', { enterMeta: false }));

  scheduleAutoSingleMove(isMyTurn);

  document.getElementById('btn-shake-toggle')?.addEventListener('click', async () => {
    if (!app.shakeEnabled) {
      if (!window.isSecureContext) {
        showToast(
          'Agitar requiere HTTPS (en red local HTTP el navegador bloquea el acelerómetro). Usa el botón TIRAR o entra por HTTPS.',
          'warn',
          5000
        );
        return;
      }
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try {
          const perm = await DeviceMotionEvent.requestPermission();
          if (perm !== 'granted') {
            showToast('Permiso de movimiento denegado en este navegador.', 'warn');
            return;
          }
        } catch {
          showToast('Permiso de movimiento denegado en este navegador.', 'warn');
          return;
        }
      }
    }
    app.shakeEnabled = !app.shakeEnabled;
    try { localStorage.setItem(SAVED_SHAKE_KEY, String(app.shakeEnabled)); } catch {}
    render();
  });

  // Alternar entre Vara Mágica (Giroscopio) y Cetro Táctil (Deslizar en pantalla)
  const setPointerMode = async (mode) => {
    const next = app.pointerMode === mode ? 'off' : mode;
    if (next === 'wand') {
      if (!window.isSecureContext) {
        showToast(
          'La Vara Mágica (giroscopio) requiere HTTPS. En red local HTTP usa Cetro Táctil.',
          'warn',
          5200
        );
        return;
      }
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm !== 'granted') {
            showToast('Permiso de giroscopio denegado. Usa Cetro Táctil.', 'warn');
            return;
          }
        } catch {
          showToast('Permiso de giroscopio denegado. Usa Cetro Táctil.', 'warn');
          return;
        }
      }
      app.wandHasSensorData = false;
      setTimeout(() => {
        if (app.pointerMode === 'wand' && !app.wandHasSensorData && app.screen === 'controller') {
          showToast(
            'Este dispositivo/navegador no envió datos de giroscopio. Prueba Cetro Táctil.',
            'warn',
            4500
          );
        }
      }, 1800);
    }
    app.pointerMode = next;
    app.wiiCalib = null;
    app.wiiPos = { x: 50, y: 50 };
    app.socket?.emit('remote:pointer', {
      x: 50,
      y: 50,
      active: next !== 'off',
      color: activeColor,
      name: st.playerNames[focusColor] || app.playerName,
    });
    render();
  };

  document.getElementById('btn-mode-wand')?.addEventListener('click', () => setPointerMode('wand'));
  document.getElementById('btn-mode-scepter')?.addEventListener('click', () => setPointerMode('scepter'));

  document.getElementById('btn-wii-recenter')?.addEventListener('click', () => {
    app.wiiCalib = null;
    app.wiiPos = { x: 50, y: 50 };
    app.socket?.emit('remote:pointer', {
      x: 50,
      y: 50,
      active: true,
      color: activeColor,
      name: st.playerNames[focusColor] || app.playerName,
    });
  });

  document.getElementById('btn-wii-click')?.addEventListener('click', () => {
    if (navigator.vibrate) navigator.vibrate(35);
    app.socket?.emit('remote:click', { x: app.wiiPos.x, y: app.wiiPos.y });
  });

  const pad = document.getElementById('wii-trackpad');
  if (pad) {
    let lastTouch = null;
    let downPos = null;
    let downAt = 0;
    let movedDist = 0;
    pad.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      lastTouch = { x: e.clientX, y: e.clientY };
      downPos = { x: e.clientX, y: e.clientY };
      downAt = performance.now();
      movedDist = 0;
      try { pad.setPointerCapture(e.pointerId); } catch {}
    });
    pad.addEventListener('pointermove', (e) => {
      if (!lastTouch || app.pointerMode !== 'scepter') return;
      e.preventDefault();
      const rawDx = e.clientX - lastTouch.x;
      const rawDy = e.clientY - lastTouch.y;
      movedDist += Math.hypot(rawDx, rawDy);
      lastTouch = { x: e.clientX, y: e.clientY };
      const dx = rawDx * 0.65;
      const dy = rawDy * 0.65;
      app.wiiPos.x = Math.max(0, Math.min(100, app.wiiPos.x + dx));
      app.wiiPos.y = Math.max(0, Math.min(100, app.wiiPos.y + dy));
      emitWiiPointerThrottled(activeColor, st.playerNames[focusColor] || app.playerName, app.wiiPos.x, app.wiiPos.y);
    });
    const endTouch = (allowTap = false) => {
      if (allowTap && downPos && movedDist < 8 && performance.now() - downAt < 280) {
        if (navigator.vibrate) navigator.vibrate(35);
        app.socket?.emit('remote:click', { x: app.wiiPos.x, y: app.wiiPos.y });
      }
      lastTouch = null;
      downPos = null;
    };
    pad.addEventListener('pointerup', () => endTouch(true));
    pad.addEventListener('pointercancel', () => endTouch(false));
    pad.addEventListener('lostpointercapture', () => endTouch(false));
  }
}

function emitWiiPointerThrottled(color, name, x, y) {
  const now = performance.now();
  if (now - app.lastPointerEmit < 16) return; // ~60 Hz baja latencia
  app.lastPointerEmit = now;
  app.socket?.emit('remote:pointer', {
    x: Math.max(0, Math.min(100, x)),
    y: Math.max(0, Math.min(100, y)),
    active: true,
    color,
    name,
  });
}

// Vara Mágica (Giroscopio con predicción de velocidad para eliminar el desfase)
window.addEventListener('deviceorientation', (e) => {
  if (app.pointerMode !== 'wand' || app.screen !== 'controller') return;
  if (e.alpha == null || e.beta == null) return;
  app.wandHasSensorData = true;
  if (!app.wiiCalib) {
    app.wiiCalib = { alpha: e.alpha, beta: e.beta };
  }
  let dAlpha = e.alpha - app.wiiCalib.alpha;
  if (dAlpha > 180) dAlpha -= 360;
  if (dAlpha < -180) dAlpha += 360;
  const dBeta = e.beta - app.wiiCalib.beta;

  const rawX = Math.max(0, Math.min(100, 50 - (dAlpha / 28) * 50));
  const rawY = Math.max(0, Math.min(100, 50 - (dBeta / 24) * 50));

  // Predicción de movimiento (lead ~55ms) para compensar latencia de red Wi-Fi / Render
  const now = performance.now();
  const dt = Math.max(8, now - (app.wiiPrevPos.t || now));
  const vx = (rawX - app.wiiPrevPos.x) / dt;
  const vy = (rawY - app.wiiPrevPos.y) / dt;
  const leadMs = 55;
  const predX = Math.max(0, Math.min(100, rawX + vx * leadMs));
  const predY = Math.max(0, Math.min(100, rawY + vy * leadMs));

  app.wiiPrevPos = { x: rawX, y: rawY, t: now };
  app.wiiPos = { x: rawX, y: rawY };

  const st = app.gameState;
  const activeColor = st ? getCurrentPlayerColor(st) : 'amarillo';
  emitWiiPointerThrottled(activeColor, app.playerName, predX, predY);
});

window.addEventListener('devicemotion', (e) => {
  if (!app.shakeEnabled || app.screen !== 'controller') return;
  const acc = e.accelerationIncludingGravity;
  if (!acc) return;
  const mag = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
  const now = Date.now();
  if (mag > 28 && now - app.lastShakeAt > 1200) {
    app.lastShakeAt = now;
    if (app.gameState?.phase === 'waiting_roll' && canControlCurrentTurn()) {
      if (navigator.vibrate) navigator.vibrate(70);
      dispatchAction('roll');
    }
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (
      app.showRulesModal ||
      app.showBoardModal ||
      app.showQuickJoinModal ||
      app.showSettingsModal ||
      app.showSavedMatchesModal ||
      app.showNotificationsModal ||
      app.showCodiciaPayModal
    ) {
      app.showRulesModal = false;
      app.showBoardModal = false;
      app.showQuickJoinModal = false;
      app.showSettingsModal = false;
      app.showSavedMatchesModal = false;
      app.showNotificationsModal = false;
      app.showCodiciaPayModal = false;
      const roots = ['modal-root', 'home-modal-root', 'setup-modal-root', 'lobby-modal-root'];
      roots.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '';
      });
      if (app.screen === 'game') renderGameModals();
    } else if (app.screen === 'game' && app.transport === 'local' && app.localPaused) {
      app.localPaused = false;
      renderGameModals();
      updateGameUI();
      scheduleLocalNpc();
    }
    return;
  }
  if (app.screen === 'game' && (e.key === '3' || e.key === 'v' || e.key === 'V')) {
    toggle2D3D();
  }
});

// Arrancar música misteriosa tranquila en menú al primer toque del usuario (política de autoplay)
window.addEventListener(
  'pointerdown',
  () => {
    if (app.screen === 'home' || app.screen === 'local-setup' || app.screen === 'lobby') {
      startMenuMusic();
    }
  },
  { passive: true }
);

function render() {
  if (app.screen !== 'home') {
    destroyPortalBackdrop();
  }
  if (app.screen === 'game' || app.screen === 'controller') {
    stopMenuMusic();
  }
  if (app.screen === 'home') renderHome();
  else if (app.screen === 'local-setup') renderLocalSetup();
  else if (app.screen === 'lobby') renderLobby();
  else if (app.screen === 'controller') renderController();
  else if (app.screen === 'game') {
    if (!app.gameShellMounted) mountGameShell();
    updateGameUI();
  }
}

(function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const roomCode = params.get('room');
  const role = params.get('role') || 'controller';
  if (roomCode) {
    app.transport = 'online';
    app.role = role;
    const socket = ensureSocket();
    socket.emit(
      'room:join',
      { code: roomCode.toUpperCase(), role, playerName: role === 'controller' ? 'Teléfono' : app.playerName, clientId: app.clientId },
      (res) => {
        if (res?.ok) {
          app.room = res.room;
          app.gameState = res.room.gameState;
          app.mySocketId = res.socketId;
          if (res.needsColorPick) {
            app.pendingColorPick = { room: res.room, previousColor: res.previousColor || null };
          }
          app.screen =
            role === 'controller'
              ? 'controller'
              : res.room.status === 'playing' || res.room.status === 'paused'
                ? 'game'
                : 'lobby';
          render();
        } else {
          render();
        }
      }
    );
  } else {
    ensureSocket();
    render();
  }
})();
