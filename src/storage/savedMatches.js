const KEYS = {
  clientId: 'nte2_client_id',
  localMatches: 'nte2_saved_local_matches',
  onlineMatches: 'nte2_saved_online_matches',
  notifications: 'nte2_notifications',
  bankProfile: 'nte2_bank_profile',
};

const MAX_SAVED_MATCHES = 10;
const MAX_NOTIFICATIONS = 30;

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function stripHeavySkinFields(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const clone = structuredClone(obj);
  if (typeof clone.boardSkin === 'string' && clone.boardSkin.startsWith('data:')) {
    delete clone.boardSkin;
  }
  if (clone.config && typeof clone.config.boardSkin === 'string' && clone.config.boardSkin.startsWith('data:')) {
    delete clone.config.boardSkin;
  }
  return clone;
}

function computeFinishedCounts(gameState) {
  const counts = {};
  const colors = Array.isArray(gameState?.playerColors) ? gameState.playerColors : [];
  for (const c of colors) {
    counts[c] = (gameState?.pawns || []).filter((p) => p.color === c && p.finished).length;
  }
  return counts;
}

export function getOrCreateClientId() {
  try {
    const existing = localStorage.getItem(KEYS.clientId);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `cli-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEYS.clientId, generated);
    return generated;
  } catch {
    return `cli-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function saveLocalMatch(gameState, localConfig) {
  if (!gameState || gameState.winner) return null;
  const list = safeReadJson(KEYS.localMatches, []);
  const cleanList = Array.isArray(list) ? list : [];

  const savedAt = Date.now();
  const id = gameState.localSaveId || `loc-${savedAt}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanState = stripHeavySkinFields(gameState);
  cleanState.localSaveId = id;
  const cleanConfig = stripHeavySkinFields(localConfig);

  const playerColors = [...(cleanState.playerColors || [])];
  const entry = {
    id,
    kind: 'local',
    title: `Partida Local (${playerColors.length} jug.)`,
    savedAt,
    turnNumber: cleanState.turnNumber || 1,
    playerColors,
    playerNames: { ...(cleanState.playerNames || {}) },
    modes: { ...(cleanState.modes || {}) },
    numPawnsPerPlayer: cleanState.numPawnsPerPlayer || 4,
    finishedCounts: computeFinishedCounts(cleanState),
    localConfig: cleanConfig,
    gameState: cleanState,
  };

  const next = [entry, ...cleanList.filter((item) => item?.id !== id)].slice(0, MAX_SAVED_MATCHES);
  if (!safeWriteJson(KEYS.localMatches, next)) {
    safeWriteJson(KEYS.localMatches, next.slice(0, 3));
  }
  return entry;
}

export function saveOnlineMatch(snapshot) {
  if (!snapshot || !snapshot.gameState || snapshot.gameState.winner) return null;
  const list = safeReadJson(KEYS.onlineMatches, []);
  const cleanList = Array.isArray(list) ? list : [];
  const cleanSnapshot = stripHeavySkinFields(snapshot);

  const saveId = cleanSnapshot.saveId || `onl-${Date.now()}`;
  const gs = cleanSnapshot.gameState;
  const playerColors = [...(gs.playerColors || cleanSnapshot.config?.playerColors || [])];

  const entry = {
    id: saveId,
    kind: 'online',
    saveId,
    originalCode: cleanSnapshot.originalCode || '----',
    roomName: cleanSnapshot.roomName || `Sala ${cleanSnapshot.originalCode || ''}`,
    roomMode: cleanSnapshot.roomMode || 'online',
    savedAt: cleanSnapshot.savedAt || Date.now(),
    savedByClientId: cleanSnapshot.savedByClientId || null,
    savedByName: cleanSnapshot.savedByName || 'Anfitrión',
    turnNumber: gs.turnNumber || 1,
    playerColors,
    playerNames: { ...(gs.playerNames || {}) },
    modes: { ...(gs.modes || cleanSnapshot.config?.modes || {}) },
    numPawnsPerPlayer: gs.numPawnsPerPlayer || cleanSnapshot.config?.numPawnsPerPlayer || 4,
    finishedCounts: computeFinishedCounts(gs),
    snapshot: cleanSnapshot,
  };

  const next = [entry, ...cleanList.filter((item) => item?.id !== saveId)].slice(0, MAX_SAVED_MATCHES);
  if (!safeWriteJson(KEYS.onlineMatches, next)) {
    safeWriteJson(KEYS.onlineMatches, next.slice(0, 3));
  }
  return entry;
}

export function listAllSavedMatches() {
  const locals = safeReadJson(KEYS.localMatches, []);
  const onlines = safeReadJson(KEYS.onlineMatches, []);
  const all = [
    ...(Array.isArray(locals) ? locals : []),
    ...(Array.isArray(onlines) ? onlines : []),
  ].filter((item) => item && item.id && (item.gameState || item.snapshot));

  all.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  return all;
}

export function countSavedMatches() {
  return listAllSavedMatches().length;
}

export function deleteSavedMatch(id, kind) {
  if (!id) return;
  if (!kind || kind === 'local') {
    const locals = safeReadJson(KEYS.localMatches, []);
    if (Array.isArray(locals)) {
      safeWriteJson(KEYS.localMatches, locals.filter((m) => m?.id !== id));
    }
  }
  if (!kind || kind === 'online') {
    const onlines = safeReadJson(KEYS.onlineMatches, []);
    if (Array.isArray(onlines)) {
      safeWriteJson(KEYS.onlineMatches, onlines.filter((m) => m?.id !== id && m?.saveId !== id));
    }
  }
}

export function listNotifications() {
  const list = safeReadJson(KEYS.notifications, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((n) => n && n.id && n.type)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function getUnreadNotificationCount() {
  return listNotifications().filter((n) => !n.read && (n.type !== 'rematch_invite' || n.status === 'pending')).length;
}

export function upsertNotification(item) {
  if (!item || !item.id || !item.type) return listNotifications();
  const list = listNotifications();
  const idx = list.findIndex((n) => n.id === item.id);
  let next;
  if (idx >= 0) {
    const prev = list[idx];
    const merged = {
      ...prev,
      ...item,
      paid: item.paid ?? prev.paid ?? false,
      read: item.read ?? false,
    };
    next = [merged, ...list.filter((_, i) => i !== idx)];
  } else {
    next = [{ read: false, paid: false, createdAt: Date.now(), ...item }, ...list];
  }
  next = next.slice(0, MAX_NOTIFICATIONS);
  safeWriteJson(KEYS.notifications, next);
  return next;
}

export function markAllNotificationsRead() {
  const list = listNotifications();
  let changed = false;
  const next = list.map((n) => {
    if (!n.read) {
      changed = true;
      return { ...n, read: true };
    }
    return n;
  });
  if (changed) safeWriteJson(KEYS.notifications, next);
  return next;
}

export function markPaymentPaid(id, paidVal = null) {
  const list = listNotifications();
  const next = list.map((n) => {
    if (n.id !== id) return n;
    const nextPaid = paidVal === null ? !n.paid : Boolean(paidVal);
    return { ...n, paid: nextPaid, read: true };
  });
  safeWriteJson(KEYS.notifications, next);
  return next;
}

export function updateRematchNotificationStatus(id, status) {
  const list = listNotifications();
  const next = list.map((n) => (n.id === id ? { ...n, status, read: true } : n));
  safeWriteJson(KEYS.notifications, next);
  return next;
}

export function deleteNotification(id) {
  const list = listNotifications();
  const next = list.filter((n) => n.id !== id);
  safeWriteJson(KEYS.notifications, next);
  return next;
}

export function clearReadNotifications() {
  const list = listNotifications();
  const next = list.filter((n) => !n.read || (n.type === 'codicia_payment' && !n.paid));
  safeWriteJson(KEYS.notifications, next);
  return next;
}

export function loadBankProfile() {
  const prof = safeReadJson(KEYS.bankProfile, null);
  if (!prof || typeof prof !== 'object') return null;
  return {
    fullName: String(prof.fullName || ''),
    bankName: String(prof.bankName || ''),
    accountNumber: String(prof.accountNumber || ''),
    remember: prof.remember !== false,
  };
}

export function saveBankProfile(profile) {
  if (!profile) return;
  safeWriteJson(KEYS.bankProfile, {
    fullName: String(profile.fullName || '').trim().slice(0, 60),
    bankName: String(profile.bankName || '').trim().slice(0, 40),
    accountNumber: String(profile.accountNumber || '').trim().slice(0, 34),
    remember: true,
  });
}

export function clearBankProfile() {
  try {
    localStorage.removeItem(KEYS.bankProfile);
  } catch {}
}
