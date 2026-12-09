import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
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
import { PLAYER_COLORS, EPIC_ABILITIES } from '../shared/boardData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const PORT = process.env.PORT || 3001;

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  next();
});

app.get('/api/network-info', (req, res) => {
  res.json({
    lanIp: getLanIp(),
    port: Number(PORT),
  });
});

app.get('/api/qr', async (req, res) => {
  const targetUrl = String(req.query.url || '');
  if (!targetUrl) return res.status(400).json({ error: 'Missing url' });
  try {
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    res.json({ dataUrl });
  } catch (err) {
    res.status(500).json({ error: 'QR generation failed' });
  }
});

app.get('/api/public-rooms', (req, res) => {
  res.json({ rooms: getPublicRoomsList() });
});

// Serve built frontend in production
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));

// --- ROOM & CLIENT INBOX MANAGEMENT ---
const rooms = new Map();
const clientSockets = new Map(); // clientId -> Set<socketId>
const socketClientMap = new Map(); // socketId -> { clientId, name }
const pendingInbox = new Map(); // clientId -> Array<notification>

const MAX_PENDING_INBOX = 20;
const PENDING_TTL_MS = 24 * 60 * 60 * 1000;

function registerClientSocket(socketId, clientId, name) {
  if (!clientId) return;
  const prev = socketClientMap.get(socketId);
  if (prev?.clientId && prev.clientId !== clientId) {
    clientSockets.get(prev.clientId)?.delete(socketId);
  }
  socketClientMap.set(socketId, { clientId, name: name || 'Jugador' });
  if (!clientSockets.has(clientId)) clientSockets.set(clientId, new Set());
  clientSockets.get(clientId).add(socketId);
}

function unregisterSocketClient(socketId) {
  const info = socketClientMap.get(socketId);
  if (info?.clientId) {
    const set = clientSockets.get(info.clientId);
    if (set) {
      set.delete(socketId);
      if (set.size === 0) clientSockets.delete(info.clientId);
    }
  }
  socketClientMap.delete(socketId);
}

function pushInboxToClient(clientId, notification) {
  if (!clientId || !notification) return false;
  const activeSet = clientSockets.get(clientId);
  let delivered = false;
  if (activeSet && activeSet.size > 0) {
    for (const sid of activeSet) {
      if (io.sockets.sockets.has(sid)) {
        io.to(sid).emit('inbox:push', notification);
        delivered = true;
      }
    }
  }
  if (!delivered) {
    const now = Date.now();
    const queue = (pendingInbox.get(clientId) || []).filter(
      (item) => now - (item.createdAt || now) < PENDING_TTL_MS && item.id !== notification.id
    );
    queue.unshift(notification);
    pendingInbox.set(clientId, queue.slice(0, MAX_PENDING_INBOX));
  }
  return delivered;
}

function flushPendingInbox(socket, clientId) {
  if (!clientId) return;
  const queue = pendingInbox.get(clientId);
  if (!queue || queue.length === 0) return;
  const now = Date.now();
  for (const item of queue) {
    if (now - (item.createdAt || now) < PENDING_TTL_MS) {
      socket.emit('inbox:push', item);
    }
  }
  pendingInbox.delete(clientId);
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function isRoomHost(room, socketId) {
  if (!room || !socketId) return false;
  return socketId === room.hostSocketId || socketId === room.tvSocketId;
}

function getSeatColorBySocket(room, socketId) {
  if (!room || !socketId) return null;
  for (const c of PLAYER_COLORS) {
    if (room.seats[c]?.socketId === socketId) return c;
  }
  return null;
}

function captureMatchParticipants(room) {
  if (!room) return;
  if (!room.participantClientIds) room.participantClientIds = {};
  const colors = room.config?.playerColors || PLAYER_COLORS;
  for (const c of colors) {
    const seat = room.seats?.[c];
    if (seat?.clientId) {
      room.participantClientIds[c] = {
        color: c,
        clientId: seat.clientId,
        name: seat.name || c,
      };
    } else if (seat?.socketId && socketClientMap.has(seat.socketId)) {
      const info = socketClientMap.get(seat.socketId);
      if (info?.clientId) {
        seat.clientId = info.clientId;
        room.participantClientIds[c] = {
          color: c,
          clientId: info.clientId,
          name: seat.name || info.name || c,
        };
      }
    }
  }
}

function buildRematchContext(room) {
  if (!room || !room.config) return null;
  captureMatchParticipants(room);
  const opponents = [];
  for (const c of room.config.playerColors || []) {
    const seat = room.seats?.[c];
    const tracked = room.participantClientIds?.[c];
    opponents.push({
      color: c,
      clientId: seat?.clientId || tracked?.clientId || null,
      name: room.gameState?.playerNames?.[c] || seat?.name || tracked?.name || c,
      isNpc: Boolean(room.gameState?.playerIsNpc?.[c] ?? seat?.isNpc),
    });
  }
  return {
    matchId: room.matchId || `match-${room.code}`,
    roomCode: room.code,
    config: {
      numPlayers: room.config.numPlayers,
      playerColors: [...room.config.playerColors],
      numPawnsPerPlayer: room.config.numPawnsPerPlayer,
      modes: { ...room.config.modes },
      pawnValue: room.config.pawnValue,
      dominacionTarget: room.config.dominacionTarget,
      playerAbilities: structuredClone(room.config.playerAbilities),
      playerModels: structuredClone(room.config.playerModels),
    },
    opponents,
  };
}

function getPublicRoomsList() {
  const list = [];
  for (const room of rooms.values()) {
    if (room.visibility !== 'public') continue;
    if (room.roomMode !== 'online') continue;
    if (room.status !== 'lobby' && room.status !== 'playing') continue;
    if (room.gameState?.winner || room.gameState?.phase === 'finished') continue;

    const activeColors = room.config?.playerColors || [];
    const humanCount = activeColors.filter((c) => {
      const s = room.seats?.[c];
      return Boolean(s?.socketId && s?.connected && !s?.isNpc);
    }).length;
    const openSeatsCount = activeColors.filter((c) => {
      const s = room.seats?.[c];
      return !s?.socketId || !s?.connected || Boolean(s?.isNpc);
    }).length;

    if (room.status === 'playing' && openSeatsCount === 0) continue;

    list.push({
      code: room.code,
      roomName: room.roomName || `Sala de ${room.hostName || 'Anfitrión'}`,
      hostName: room.hostName || 'Anfitrión',
      status: room.status,
      numPlayers: room.config.numPlayers,
      playerColors: activeColors,
      humanCount,
      openSeatsCount,
      modes: room.config.modes,
      pawnValue: room.config.pawnValue,
      createdAt: room.createdAt || Date.now(),
    });
  }
  list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return list;
}

function broadcastPublicRooms() {
  io.to('public-rooms-watchers').emit('rooms:publicList', getPublicRoomsList());
}

function serializeRoom(room) {
  const isFinished = Boolean(room.gameState?.winner || room.gameState?.phase === 'finished');
  return {
    code: room.code,
    roomMode: room.roomMode, // 'online' | 'tv-individual' | 'tv-shared'
    visibility: room.visibility || 'private',
    roomName: room.roomName || `Sala de ${room.hostName || 'Anfitrión'}`,
    status: room.status, // 'lobby' | 'playing' | 'paused' | 'resuming'
    hostSocketId: room.hostSocketId,
    hostClientId: room.hostClientId || null,
    hostName: room.hostName || 'Anfitrión',
    pausedBy: room.pausedBy || null,
    pausedAt: room.pausedAt || null,
    matchId: room.matchId || null,
    codiciaPaymentsSent: Boolean(room.codiciaPaymentsSent),
    rematchContext: isFinished ? buildRematchContext(room) : null,
    config: room.config,
    seats: room.seats,
    controllers: Array.from(room.controllers.values()),
    tvConnected: Boolean(room.tvSocketId),
    gameState: room.gameState,
  };
}

function emitRoomUpdate(room, events = []) {
  if (room.gameState?.winner || room.gameState?.phase === 'finished') {
    captureMatchParticipants(room);
  }
  io.to(room.code).emit('room:update', {
    room: serializeRoom(room),
    events,
  });
}

function transferHost(room, excludeSocketId = null) {
  const activeSockets = io.sockets.adapter.rooms.get(room.code);
  if (!activeSockets || activeSockets.size === 0) return { changed: false };

  const candidates = [];
  for (const c of room.config?.playerColors || PLAYER_COLORS) {
    const s = room.seats?.[c];
    if (
      s?.connected &&
      s?.socketId &&
      s.socketId !== excludeSocketId &&
      activeSockets.has(s.socketId)
    ) {
      candidates.push({ socketId: s.socketId, joinedAt: s.joinedAt || Number.MAX_SAFE_INTEGER, name: s.name, clientId: s.clientId || null });
    }
  }
  candidates.sort((a, b) => a.joinedAt - b.joinedAt);

  const nextTvSocket =
    room.tvSocketId && room.tvSocketId !== excludeSocketId && activeSockets.has(room.tvSocketId)
      ? room.tvSocketId
      : null;
  const nextSeated = candidates[0] || null;
  const nextControllerSocket = Array.from(room.controllers.keys()).find(
    (id) => id !== excludeSocketId && activeSockets.has(id)
  );
  const fallbackSocket = Array.from(activeSockets).find((id) => id !== excludeSocketId) || null;

  const chosenSocketId = nextTvSocket || nextSeated?.socketId || nextControllerSocket || fallbackSocket;
  if (!chosenSocketId) return { changed: false };

  const prevHost = room.hostSocketId;
  room.hostSocketId = chosenSocketId;

  if (nextTvSocket && chosenSocketId === nextTvSocket) {
    room.hostName = 'TV';
    room.hostClientId = socketClientMap.get(chosenSocketId)?.clientId || null;
  } else if (nextSeated && chosenSocketId === nextSeated.socketId) {
    room.hostName = nextSeated.name || 'Anfitrión';
    room.hostClientId = nextSeated.clientId || socketClientMap.get(chosenSocketId)?.clientId || null;
  } else if (room.controllers.has(chosenSocketId)) {
    const ctrl = room.controllers.get(chosenSocketId);
    room.hostName = ctrl?.name || 'Anfitrión';
    room.hostClientId = socketClientMap.get(chosenSocketId)?.clientId || null;
  } else {
    const info = socketClientMap.get(chosenSocketId);
    room.hostName = info?.name || 'Anfitrión';
    room.hostClientId = info?.clientId || null;
  }

  return {
    changed: chosenSocketId !== prevHost,
    newHostSocketId: chosenSocketId,
    newHostName: room.hostName,
  };
}

function scheduleNpcTurnIfNeeded(room) {
  if (!room || room.status !== 'playing' || !room.gameState) return;
  const state = room.gameState;
  if (state.winner || state.phase === 'finished') return;
  const activeColor = getCurrentPlayerColor(state);
  if (!state.playerIsNpc[activeColor]) return;

  clearTimeout(room.npcTimer);

  if (state.phase === 'waiting_roll') {
    room.npcTimer = setTimeout(() => {
      if (!rooms.has(room.code) || room.status !== 'playing') return;
      const res = rollDice(room.gameState);
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }, 1100);
  } else if (state.phase === 'selecting_pawn') {
    room.npcTimer = setTimeout(() => {
      if (!rooms.has(room.code) || room.status !== 'playing') return;
      const pawnId = chooseNpcPawnId(room.gameState);
      if (pawnId) {
        const res = selectPawn(room.gameState, pawnId);
        emitRoomUpdate(room, res.events);
        scheduleNpcTurnIfNeeded(room);
      }
    }, 1300);
  }
}

function isAuthorizedRoomMember(room, socketId) {
  if (!room || !socketId) return false;
  if (socketId === room.hostSocketId || socketId === room.tvSocketId) return true;
  if (room.controllers.has(socketId)) return true;
  return Object.values(room.seats || {}).some((s) => s?.socketId === socketId && s?.connected);
}

function canSocketActForActiveTurn(room, socketId) {
  if (!room || room.status !== 'playing' || !room.gameState) return false;
  const activeColor = getCurrentPlayerColor(room.gameState);
  if (room.gameState.playerIsNpc[activeColor]) return false;

  // En cualquier modo TV, la pantalla TV también puede controlar dados y fichas directamente
  if (socketId === room.tvSocketId) return true;

  // En modo TV con 1 teléfono compartido, cualquier mando conectado o el host puede controlar el turno activo
  if (room.roomMode === 'tv-shared') {
    return room.controllers.has(socketId) || socketId === room.hostSocketId;
  }

  const seat = room.seats[activeColor];
  if (seat?.socketId === socketId) return true;
  // Si el asiento no tiene dueño o su dueño está desconectado, el host puede moverlo para no congelar la partida
  if ((!seat?.socketId || !seat?.connected) && socketId === room.hostSocketId) return true;
  return false;
}

function createDefaultConfig(overrides = {}) {
  const abilityKeys = Object.keys(EPIC_ABILITIES);
  const defaultAbilities = {};
  PLAYER_COLORS.forEach((c, idx) => {
    const abName = abilityKeys[idx % abilityKeys.length];
    const tpl = EPIC_ABILITIES[abName];
    defaultAbilities[c] = {
      name: abName,
      uses: tpl?.uses === Infinity ? -1 : tpl?.uses ?? 3,
    };
  });

  const validColors = Array.isArray(overrides.playerColors)
    ? PLAYER_COLORS.filter((c) => overrides.playerColors.includes(c))
    : [];
  const playerColors = validColors.length >= 2 ? validColors : [...PLAYER_COLORS];

  return {
    numPlayers: playerColors.length,
    playerColors,
    numPawnsPerPlayer: Math.max(1, Math.min(5, parseInt(overrides.numPawnsPerPlayer, 10) || 4)),
    modes: {
      epic: overrides.modes?.epic ?? true,
      codicia: overrides.modes?.codicia ?? false,
      dominacion: overrides.modes?.dominacion ?? false,
      progreso: overrides.modes?.progreso ?? false,
    },
    pawnValue: Math.max(1, parseInt(overrides.pawnValue, 10) || 5),
    dominacionTarget: Math.max(1, parseInt(overrides.dominacionTarget, 10) || 11),
    playerAbilities: overrides.playerAbilities ? structuredClone(overrides.playerAbilities) : defaultAbilities,
    playerModels: overrides.playerModels
      ? structuredClone(overrides.playerModels)
      : {
          morado: { modelId: 'bunny', paintStyle: 'tint' },
          azul: { modelId: 'fizh', paintStyle: 'tint' },
          verde: { modelId: 'dino', paintStyle: 'tint' },
          amarillo: { modelId: 'demon-alado', paintStyle: 'tint' },
        },
  };
}

function createEmptySeats() {
  const seats = {};
  PLAYER_COLORS.forEach((c) => {
    seats[c] = {
      color: c,
      socketId: null,
      clientId: null,
      joinedAt: null,
      name: c.charAt(0).toUpperCase() + c.slice(1),
      isNpc: false,
      connected: false,
    };
  });
  return seats;
}

function leaveCurrentRoom(socket, currentRoomCodeRef) {
  const code = currentRoomCodeRef.value;
  if (!code) return;
  currentRoomCodeRef.value = null;
  socket.leave(code);

  const room = rooms.get(code);
  if (!room) return;

  if (room.tvSocketId && socket.id !== room.tvSocketId) {
    io.to(room.tvSocketId).emit('tv:pointer', { socketId: socket.id, active: false });
  }

  room.controllers.delete(socket.id);
  for (const c of PLAYER_COLORS) {
    if (room.seats[c].socketId === socket.id) {
      room.seats[c].connected = false;
      if (room.status === 'lobby') {
        room.seats[c].socketId = null;
        room.seats[c].clientId = null;
        room.seats[c].joinedAt = null;
        room.seats[c].name = c.charAt(0).toUpperCase() + c.slice(1);
      } else {
        room.seats[c].socketId = null;
      }
    }
  }
  if (room.tvSocketId === socket.id) {
    room.tvSocketId = null;
  }

  const activeSockets = io.sockets.adapter.rooms.get(code);
  if (!activeSockets || activeSockets.size === 0) {
    clearTimeout(room.npcTimer);
    rooms.delete(code);
    if (room.visibility === 'public') broadcastPublicRooms();
    return;
  }

  const events = [];
  if (room.hostSocketId === socket.id || !room.hostSocketId || !activeSockets.has(room.hostSocketId)) {
    const res = transferHost(room, socket.id);
    if (res.changed) {
      events.push({
        type: 'host_changed',
        newHostSocketId: res.newHostSocketId,
        newHostName: res.newHostName,
      });
    }
  }

  emitRoomUpdate(room, events);
  if (room.visibility === 'public') broadcastPublicRooms();
}

io.on('connection', (socket) => {
  const currentRoomCodeRef = { value: null };

  socket.on('client:register', ({ clientId, playerName } = {}, cb) => {
    if (clientId) {
      registerClientSocket(socket.id, String(clientId), String(playerName || 'Jugador').trim().slice(0, 18));
      flushPendingInbox(socket, String(clientId));
    }
    if (typeof cb === 'function') cb({ ok: true });
  });

  socket.on('rooms:subscribePublic', (_, cb) => {
    socket.join('public-rooms-watchers');
    const list = getPublicRoomsList();
    socket.emit('rooms:publicList', list);
    if (typeof cb === 'function') cb({ ok: true, rooms: list });
  });

  socket.on('rooms:unsubscribePublic', () => {
    socket.leave('public-rooms-watchers');
  });

  socket.on('rooms:listPublic', (_, cb) => {
    if (typeof cb === 'function') cb({ ok: true, rooms: getPublicRoomsList() });
  });

  socket.on('room:create', (payload = {}, cb) => {
    if (currentRoomCodeRef.value) leaveCurrentRoom(socket, currentRoomCodeRef);

    const code = generateRoomCode();
    const roomMode = payload.roomMode || 'online'; // 'online' | 'tv-individual' | 'tv-shared'
    const hostName = (payload.playerName || 'Anfitrión').trim().slice(0, 18) || 'Anfitrión';
    const clientId = payload.clientId ? String(payload.clientId) : null;
    if (clientId) registerClientSocket(socket.id, clientId, hostName);

    const visibility = roomMode === 'online' && payload.visibility === 'public' ? 'public' : 'private';
    const rawRoomName = String(payload.roomName || '').trim().slice(0, 28);
    const roomName = rawRoomName || `Sala de ${hostName}`;

    const room = {
      code,
      roomMode,
      visibility,
      roomName,
      status: 'lobby',
      hostSocketId: socket.id,
      hostClientId: clientId,
      hostName,
      tvSocketId: roomMode.startsWith('tv') ? socket.id : null,
      controllers: new Map(),
      seats: createEmptySeats(),
      config: createDefaultConfig(),
      gameState: null,
      npcTimer: null,
      createdAt: Date.now(),
      pausedBy: null,
      pausedAt: null,
      matchId: null,
      participantClientIds: {},
      codiciaPaymentsSent: false,
    };

    if (roomMode === 'online') {
      room.seats.morado.socketId = socket.id;
      room.seats.morado.clientId = clientId;
      room.seats.morado.joinedAt = Date.now();
      room.seats.morado.name = hostName;
      room.seats.morado.connected = true;
    }

    rooms.set(code, room);
    currentRoomCodeRef.value = code;
    socket.join(code);

    if (visibility === 'public') broadcastPublicRooms();
    if (typeof cb === 'function') {
      cb({ ok: true, room: serializeRoom(room), socketId: socket.id });
    }
  });

  socket.on('room:join', (payload = {}, cb) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Sala no encontrada. Verifica el código.' });
      return;
    }

    if (currentRoomCodeRef.value && currentRoomCodeRef.value !== code) {
      leaveCurrentRoom(socket, currentRoomCodeRef);
    }

    const role = payload.role || (room.roomMode.startsWith('tv') ? 'controller' : 'player');
    const name = (payload.playerName || 'Jugador').trim().slice(0, 18) || 'Jugador';
    const clientId = payload.clientId ? String(payload.clientId) : null;
    if (clientId) registerClientSocket(socket.id, clientId, name);

    const activeColors = room.config.playerColors;
    const desiredColor = payload.color;
    const isStartedOrPaused = room.status === 'playing' || room.status === 'paused' || room.status === 'resuming';

    if (isStartedOrPaused && role !== 'tv' && room.roomMode !== 'tv-shared' && !desiredColor) {
      const previousColor = clientId
        ? activeColors.find((c) => room.seats[c]?.clientId === clientId && !room.seats[c]?.connected) || null
        : null;
      const hasJoinableSeat = activeColors.some(
        (c) =>
          !room.seats[c].socketId ||
          !room.seats[c].connected ||
          room.seats[c].isNpc ||
          (clientId && room.seats[c].clientId === clientId)
      );
      if (!hasJoinableSeat) {
        if (typeof cb === 'function') cb({ ok: false, error: 'Todos los colores de esta partida están ocupados.' });
        return;
      }

      currentRoomCodeRef.value = code;
      socket.join(code);
      if (typeof cb === 'function') {
        cb({
          ok: true,
          needsColorPick: true,
          previousColor,
          room: serializeRoom(room),
          socketId: socket.id,
        });
      }
      return;
    }

    currentRoomCodeRef.value = code;
    socket.join(code);

    if (role === 'tv') {
      room.tvSocketId = socket.id;
      if (!room.hostSocketId) {
        room.hostSocketId = socket.id;
        room.hostClientId = clientId;
        room.hostName = 'TV';
      }
    } else if (role === 'controller' && room.roomMode === 'tv-shared') {
      for (const [oldId, ctrl] of room.controllers.entries()) {
        if (oldId !== socket.id && !io.sockets.sockets.has(oldId) && ctrl.name?.toLowerCase() === name.toLowerCase()) {
          room.controllers.delete(oldId);
        }
      }
      room.controllers.set(socket.id, { socketId: socket.id, name, shared: true });
      if (!room.hostSocketId) {
        room.hostSocketId = socket.id;
        room.hostClientId = clientId;
        room.hostName = name;
      }
    } else {
      const normalizedName = name.toLowerCase();
      let assigned = null;

      if (
        desiredColor &&
        activeColors.includes(desiredColor) &&
        room.seats[desiredColor] &&
        (!room.seats[desiredColor].socketId || !room.seats[desiredColor].connected || room.seats[desiredColor].isNpc)
      ) {
        assigned = desiredColor;
      } else {
        assigned =
          (clientId
            ? activeColors.find((c) => room.seats[c].clientId === clientId && !room.seats[c].connected && !room.seats[c].isNpc)
            : null) ||
          activeColors.find(
            (c) =>
              room.seats[c].socketId &&
              !room.seats[c].connected &&
              !room.seats[c].isNpc &&
              room.seats[c].name?.trim().toLowerCase() === normalizedName
          ) ||
          (isStartedOrPaused
            ? activeColors.find((c) => room.seats[c].socketId && !room.seats[c].connected && !room.seats[c].isNpc)
            : null) ||
          activeColors.find((c) => !room.seats[c].socketId && !room.seats[c].isNpc) ||
          activeColors.find((c) => !room.seats[c].connected && !room.seats[c].isNpc) ||
          activeColors.find((c) => room.seats[c].isNpc) ||
          null;
      }

      if (assigned) {
        const prevSocketId = room.seats[assigned].socketId;
        if (prevSocketId && prevSocketId !== socket.id) {
          room.controllers.delete(prevSocketId);
        }
        room.seats[assigned].socketId = socket.id;
        room.seats[assigned].clientId = clientId || room.seats[assigned].clientId;
        room.seats[assigned].joinedAt = room.seats[assigned].joinedAt || Date.now();
        room.seats[assigned].name = name;
        room.seats[assigned].connected = true;
        room.seats[assigned].isNpc = false;

        if (room.gameState) {
          room.gameState.playerIsNpc[assigned] = false;
          room.gameState.playerNames[assigned] = name;
          captureMatchParticipants(room);
          if (getCurrentPlayerColor(room.gameState) === assigned && room.npcTimer) {
            clearTimeout(room.npcTimer);
            room.npcTimer = null;
          }
        }
      }
      if (!room.hostSocketId) {
        room.hostSocketId = socket.id;
        room.hostClientId = clientId;
        room.hostName = name;
      }
      if (role === 'controller') {
        room.controllers.set(socket.id, { socketId: socket.id, name, color: assigned, shared: false });
      }
    }

    emitRoomUpdate(room);
    if (room.visibility === 'public') broadcastPublicRooms();
    if (typeof cb === 'function') {
      cb({ ok: true, room: serializeRoom(room), socketId: socket.id });
    }
  });

  socket.on('room:leave', (cb) => {
    leaveCurrentRoom(socket, currentRoomCodeRef);
    if (typeof cb === 'function') cb({ ok: true });
  });

  socket.on('room:claimSeat', ({ color, name, clientId } = {}, cb) => {
    const room = rooms.get(currentRoomCodeRef.value);
    const allowedStatus =
      room && (room.status === 'lobby' || room.status === 'playing' || room.status === 'paused' || room.status === 'resuming');
    if (!allowedStatus) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Sala no disponible.' });
      return;
    }
    if (!room.seats[color] || !room.config.playerColors.includes(color)) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Color no activo en esta partida.' });
      return;
    }

    // Nunca permitir desplazar a otro humano conectado
    if (room.seats[color].socketId && room.seats[color].connected && room.seats[color].socketId !== socket.id) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Ese color ya está ocupado por otro jugador.' });
      return;
    }

    const info = socketClientMap.get(socket.id);
    const resolvedClientId = clientId ? String(clientId) : info?.clientId || null;
    if (resolvedClientId && name) registerClientSocket(socket.id, resolvedClientId, name);

    let prevName = null;
    for (const c of PLAYER_COLORS) {
      if (room.seats[c].socketId === socket.id) {
        prevName = room.seats[c].name;
        room.seats[c].socketId = null;
        room.seats[c].connected = false;
        if (room.status === 'lobby') {
          room.seats[c].clientId = null;
          room.seats[c].joinedAt = null;
          room.seats[c].name = c.charAt(0).toUpperCase() + c.slice(1);
        }
      }
    }

    room.seats[color].socketId = socket.id;
    room.seats[color].connected = true;
    room.seats[color].isNpc = false;
    room.seats[color].clientId = resolvedClientId || room.seats[color].clientId;
    room.seats[color].joinedAt = room.seats[color].joinedAt || Date.now();
    const finalName = (name || prevName || info?.name || '').trim().slice(0, 18);
    if (finalName) room.seats[color].name = finalName;

    if (room.controllers.has(socket.id)) {
      room.controllers.get(socket.id).color = color;
    }
    if (room.hostSocketId === socket.id && finalName) {
      room.hostName = finalName;
    }

    if (room.gameState) {
      room.gameState.playerIsNpc[color] = false;
      if (finalName) room.gameState.playerNames[color] = finalName;
      captureMatchParticipants(room);
      if (room.status === 'playing' && getCurrentPlayerColor(room.gameState) === color && room.npcTimer) {
        clearTimeout(room.npcTimer);
        room.npcTimer = null;
      }
    }

    emitRoomUpdate(room);
    if (room.visibility === 'public') broadcastPublicRooms();
    if (typeof cb === 'function') cb({ ok: true, room: serializeRoom(room), color });
  });

  socket.on('room:updateConfig', (newConfig = {}) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || (room.status !== 'lobby' && room.status !== 'resuming')) return;
    if (!isAuthorizedRoomMember(room, socket.id)) return;

    const host = isRoomHost(room, socket.id);
    const mySeatColor = getSeatColorBySocket(room, socket.id);
    const events = [];

    if (room.status === 'resuming') {
      if (host && newConfig.npcToggle) {
        const { color, isNpc } = newConfig.npcToggle;
        if (room.seats[color]) {
          room.seats[color].isNpc = Boolean(isNpc);
          if (isNpc) {
            room.seats[color].socketId = null;
            room.seats[color].connected = false;
            room.seats[color].name = `Bot ${color.charAt(0).toUpperCase() + color.slice(1)}`;
          } else if (!room.seats[color].connected) {
            room.seats[color].name = room.gameState?.playerNames?.[color] || color.charAt(0).toUpperCase() + color.slice(1);
          }
          if (room.gameState) {
            room.gameState.playerIsNpc[color] = Boolean(isNpc);
            room.gameState.playerNames[color] = room.seats[color].name;
          }
        }
        emitRoomUpdate(room);
      }
      return;
    }

    if (host && newConfig.roomMode) room.roomMode = newConfig.roomMode;
    if (host && newConfig.visibility && room.roomMode === 'online') {
      room.visibility = newConfig.visibility === 'public' ? 'public' : 'private';
    }
    if (host && newConfig.roomName !== undefined) {
      const cleaned = String(newConfig.roomName || '').trim().slice(0, 28);
      room.roomName = cleaned || `Sala de ${room.hostName || 'Anfitrión'}`;
    }

    let colorsUpdated = false;
    if (host && Array.isArray(newConfig.playerColors) && newConfig.playerColors.length >= 2) {
      const validColors = PLAYER_COLORS.filter((c) => newConfig.playerColors.includes(c));
      if (validColors.length >= 2) {
        room.config.playerColors = validColors;
        room.config.numPlayers = validColors.length;
        colorsUpdated = true;
      }
    } else if (host && newConfig.numPlayers) {
      const clampedPlayers = Math.max(2, Math.min(PLAYER_COLORS.length, parseInt(newConfig.numPlayers, 10) || 4));
      let nextColors = [...(room.config.playerColors || [])].filter((c) => PLAYER_COLORS.includes(c));
      if (nextColors.length < clampedPlayers) {
        for (const c of PLAYER_COLORS) {
          if (!nextColors.includes(c) && nextColors.length < clampedPlayers) nextColors.push(c);
        }
      } else if (nextColors.length > clampedPlayers) {
        const removable = [...nextColors].reverse().sort((a, b) => {
          const aConn = room.seats[a]?.connected ? 1 : 0;
          const bConn = room.seats[b]?.connected ? 1 : 0;
          return aConn - bConn;
        });
        const toDrop = new Set(removable.slice(0, nextColors.length - clampedPlayers));
        nextColors = nextColors.filter((c) => !toDrop.has(c));
      }
      room.config.playerColors = PLAYER_COLORS.filter((c) => nextColors.includes(c));
      room.config.numPlayers = room.config.playerColors.length;
      colorsUpdated = true;
    }

    if (colorsUpdated) {
      const activeSet = new Set(room.config.playerColors);
      for (const c of PLAYER_COLORS) {
        if (!activeSet.has(c)) {
          const displacedSocketId = room.seats[c].socketId;
          const displacedClientId = room.seats[c].clientId;
          const displacedJoinedAt = room.seats[c].joinedAt;
          const displacedName = room.seats[c].name;
          const wasConnected = room.seats[c].connected;

          room.seats[c].socketId = null;
          room.seats[c].clientId = null;
          room.seats[c].joinedAt = null;
          room.seats[c].connected = false;
          room.seats[c].isNpc = false;
          room.seats[c].name = c.charAt(0).toUpperCase() + c.slice(1);

          if (displacedSocketId && wasConnected) {
            const freeColor = room.config.playerColors.find(
              (ac) => !room.seats[ac].socketId && !room.seats[ac].isNpc
            );
            if (freeColor) {
              room.seats[freeColor].socketId = displacedSocketId;
              room.seats[freeColor].clientId = displacedClientId;
              room.seats[freeColor].joinedAt = displacedJoinedAt;
              room.seats[freeColor].connected = true;
              room.seats[freeColor].isNpc = false;
              room.seats[freeColor].name = displacedName;
              if (room.controllers.has(displacedSocketId)) {
                room.controllers.get(displacedSocketId).color = freeColor;
              }
            } else if (room.controllers.has(displacedSocketId)) {
              room.controllers.get(displacedSocketId).color = null;
            }
          }
        }
      }
    }

    if (host && newConfig.numPawnsPerPlayer) {
      const clampedPawns = Math.max(1, Math.min(5, parseInt(newConfig.numPawnsPerPlayer, 10) || 4));
      room.config.numPawnsPerPlayer = clampedPawns;
      for (const c of PLAYER_COLORS) {
        const mod = room.config.playerModels?.[c];
        if (mod && Array.isArray(mod.perPawn)) {
          const nextArr = mod.perPawn.slice(0, clampedPawns);
          while (nextArr.length < clampedPawns) nextArr.push(null);
          mod.perPawn = nextArr;
        }
      }
    }
    if (host && newConfig.modes) room.config.modes = { ...room.config.modes, ...newConfig.modes };
    if (host && newConfig.pawnValue !== undefined) {
      room.config.pawnValue = Math.max(1, parseInt(newConfig.pawnValue, 10) || 5);
    }
    if (host && newConfig.dominacionTarget !== undefined) {
      room.config.dominacionTarget = Math.max(1, parseInt(newConfig.dominacionTarget, 10) || 11);
    }

    if (host && newConfig.restoreDefaultAbilities) {
      for (const c of PLAYER_COLORS) {
        const curName = room.config.playerAbilities?.[c]?.name;
        const tpl = curName ? EPIC_ABILITIES[curName] : null;
        if (tpl) {
          room.config.playerAbilities[c] = {
            name: curName,
            uses: tpl.uses === Infinity ? -1 : tpl.uses,
          };
        }
      }
    }

    if (newConfig.playerAbilities && typeof newConfig.playerAbilities === 'object') {
      for (const [c, abCfg] of Object.entries(newConfig.playerAbilities)) {
        if (!PLAYER_COLORS.includes(c) || !abCfg?.name) continue;
        if (!host && mySeatColor !== c) continue;
        const tpl = EPIC_ABILITIES[abCfg.name];
        if (!tpl) continue;

        let normalizedUses;
        if (tpl.uses === Infinity) {
          normalizedUses = -1;
        } else if (abCfg.uses === -1) {
          normalizedUses = -1;
        } else if (abCfg.uses === undefined || abCfg.uses === null) {
          normalizedUses = tpl.uses;
        } else {
          normalizedUses = Math.max(1, Math.min(99, parseInt(abCfg.uses, 10) || tpl.uses));
        }

        room.config.playerAbilities[c] = {
          name: abCfg.name,
          uses: normalizedUses,
        };

        if (tpl.uses !== Infinity && normalizedUses !== tpl.uses) {
          const kind = normalizedUses === -1 ? 'infinite' : normalizedUses < tpl.uses ? 'lower' : 'higher';
          events.push({
            type: 'custom_param_alert',
            actorSocketId: socket.id,
            actorName: room.seats[c]?.name || c,
            color: c,
            abilityName: abCfg.name,
            uses: normalizedUses,
            defaultUses: tpl.uses,
            kind,
          });
        }
      }
    }

    if (newConfig.playerModels && typeof newConfig.playerModels === 'object') {
      for (const [c, modCfg] of Object.entries(newConfig.playerModels)) {
        if (!PLAYER_COLORS.includes(c) || !modCfg) continue;
        if (!host && mySeatColor !== c) continue;
        room.config.playerModels[c] = modCfg;
      }
    }

    if (host && newConfig.npcToggle) {
      const { color, isNpc } = newConfig.npcToggle;
      if (room.seats[color]) {
        room.seats[color].isNpc = Boolean(isNpc);
        if (isNpc) {
          room.seats[color].socketId = null;
          room.seats[color].clientId = null;
          room.seats[color].joinedAt = null;
          room.seats[color].connected = false;
          room.seats[color].name = `Bot ${color.charAt(0).toUpperCase() + color.slice(1)}`;
        } else {
          room.seats[color].name = color.charAt(0).toUpperCase() + color.slice(1);
        }
      }
    }

    emitRoomUpdate(room, events);
    if (room.visibility === 'public' || newConfig.visibility !== undefined) broadcastPublicRooms();
  });

  socket.on('room:startGame', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'lobby') return;
    if (!isRoomHost(room, socket.id)) return;

    const playerIsNpc = {};
    const playerNames = {};
    for (const c of room.config.playerColors) {
      playerIsNpc[c] = Boolean(room.seats[c]?.isNpc);
      playerNames[c] = room.seats[c]?.name || c.charAt(0).toUpperCase() + c.slice(1);
    }

    room.matchId = `m-${Date.now().toString(36)}-${room.code}`;
    room.codiciaPaymentsSent = false;
    room.participantClientIds = {};
    captureMatchParticipants(room);

    room.gameState = createInitialState({
      ...room.config,
      playerIsNpc,
      playerNames,
    });
    room.status = 'playing';

    emitRoomUpdate(room, [{ type: 'game_started' }]);
    if (room.visibility === 'public') broadcastPublicRooms();
    scheduleNpcTurnIfNeeded(room);
  });

  socket.on('room:pause', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!isRoomHost(room, socket.id)) return;

    clearTimeout(room.npcTimer);
    room.status = 'paused';
    room.pausedBy = room.hostName || 'Anfitrión';
    room.pausedAt = Date.now();
    emitRoomUpdate(room, [{ type: 'game_paused', by: room.pausedBy }]);
    if (room.visibility === 'public') broadcastPublicRooms();
  });

  socket.on('room:resume', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'paused') return;
    if (!isRoomHost(room, socket.id)) return;

    const by = room.hostName || 'Anfitrión';
    room.status = 'playing';
    room.pausedBy = null;
    room.pausedAt = null;
    emitRoomUpdate(room, [{ type: 'game_resumed', by }]);
    if (room.visibility === 'public') broadcastPublicRooms();
    scheduleNpcTurnIfNeeded(room);
  });

  socket.on('room:saveForLater', (payload = {}, cb) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || (room.status !== 'playing' && room.status !== 'paused') || !room.gameState || room.gameState.winner) {
      if (typeof cb === 'function') cb({ ok: false, error: 'No hay partida activa para guardar.' });
      return;
    }
    if (!isRoomHost(room, socket.id)) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Solo el anfitrión actual puede guardar la partida.' });
      return;
    }

    clearTimeout(room.npcTimer);
    captureMatchParticipants(room);

    const savedSeats = {};
    for (const c of PLAYER_COLORS) {
      const s = room.seats[c];
      savedSeats[c] = {
        color: c,
        socketId: null,
        clientId: s?.clientId || null,
        joinedAt: null,
        name: s?.name || c.charAt(0).toUpperCase() + c.slice(1),
        isNpc: Boolean(s?.isNpc),
        connected: false,
      };
    }

    const saveId = `save-${Date.now().toString(36)}-${room.code}`;
    const savedByClientId = payload?.clientId || room.hostClientId || socketClientMap.get(socket.id)?.clientId || null;
    const savedByName = room.hostName || 'Anfitrión';

    const snapshot = {
      schemaVersion: 1,
      saveId,
      originalCode: room.code,
      roomName: room.roomName || `Sala ${room.code}`,
      roomMode: room.roomMode || 'online',
      savedAt: Date.now(),
      savedByClientId,
      savedByName,
      config: structuredClone(room.config),
      seats: savedSeats,
      gameState: structuredClone(room.gameState),
    };

    const code = room.code;
    socket.to(code).emit('room:savedClosed', {
      code,
      saveId,
      by: savedByName,
    });

    if (typeof cb === 'function') {
      cb({ ok: true, snapshot });
    }

    const roomSockets = io.sockets.adapter.rooms.get(code);
    if (roomSockets) {
      for (const sid of Array.from(roomSockets)) {
        const sObj = io.sockets.sockets.get(sid);
        if (sObj) sObj.leave(code);
      }
    }
    currentRoomCodeRef.value = null;
    rooms.delete(code);
    if (room.visibility === 'public') broadcastPublicRooms();
  });

  socket.on('room:resumeSaved', (payload = {}, cb) => {
    const snapshot = payload?.snapshot;
    if (!snapshot || !snapshot.gameState || !snapshot.config || !Array.isArray(snapshot.config.playerColors)) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Partida guardada inválida o dañada.' });
      return;
    }

    if (currentRoomCodeRef.value) leaveCurrentRoom(socket, currentRoomCodeRef);

    const orig = String(snapshot.originalCode || '').trim().toUpperCase();
    const code = /^[A-Z0-9]{4}$/.test(orig) && !rooms.has(orig) ? orig : generateRoomCode();
    const hostName = (payload.playerName || snapshot.savedByName || 'Anfitrión').trim().slice(0, 18) || 'Anfitrión';
    const clientId = payload.clientId ? String(payload.clientId) : snapshot.savedByClientId || null;
    if (clientId) registerClientSocket(socket.id, clientId, hostName);

    const roomMode = snapshot.roomMode || 'online';
    const seats = createEmptySeats();
    for (const c of PLAYER_COLORS) {
      const src = snapshot.seats?.[c];
      if (src) {
        seats[c] = {
          color: c,
          socketId: null,
          clientId: src.clientId || null,
          joinedAt: null,
          name: src.name || c.charAt(0).toUpperCase() + c.slice(1),
          isNpc: Boolean(src.isNpc),
          connected: false,
        };
      }
    }

    const room = {
      code,
      roomMode,
      visibility: 'private', // Siempre por código/QR al reactivar pausa larga
      roomName: snapshot.roomName || `Sala ${code}`,
      status: 'resuming',
      hostSocketId: socket.id,
      hostClientId: clientId,
      hostName,
      tvSocketId: roomMode.startsWith('tv') ? socket.id : null,
      controllers: new Map(),
      seats,
      config: structuredClone(snapshot.config),
      gameState: structuredClone(snapshot.gameState),
      npcTimer: null,
      createdAt: Date.now(),
      pausedBy: hostName,
      pausedAt: snapshot.savedAt || Date.now(),
      matchId: `m-${Date.now().toString(36)}-${code}`,
      participantClientIds: {},
      codiciaPaymentsSent: false,
    };

    if (roomMode === 'online' && clientId) {
      const prevHostColor = room.config.playerColors.find(
        (c) => room.seats[c]?.clientId === clientId && !room.seats[c]?.isNpc
      );
      if (prevHostColor) {
        room.seats[prevHostColor].socketId = socket.id;
        room.seats[prevHostColor].connected = true;
        room.seats[prevHostColor].joinedAt = Date.now();
        room.seats[prevHostColor].name = hostName;
      }
    }

    rooms.set(code, room);
    currentRoomCodeRef.value = code;
    socket.join(code);

    if (typeof cb === 'function') {
      cb({ ok: true, room: serializeRoom(room), socketId: socket.id });
    }
  });

  socket.on('room:continueResumed', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'resuming' || !room.gameState) return;
    if (!isRoomHost(room, socket.id)) return;

    for (const c of room.config.playerColors) {
      room.gameState.playerIsNpc[c] = Boolean(room.seats[c]?.isNpc);
      if (room.seats[c]?.name) room.gameState.playerNames[c] = room.seats[c].name;
    }
    captureMatchParticipants(room);

    const by = room.hostName || 'Anfitrión';
    room.status = 'playing';
    room.pausedBy = null;
    room.pausedAt = null;
    emitRoomUpdate(room, [{ type: 'game_resumed', by }]);
    scheduleNpcTurnIfNeeded(room);
  });

  socket.on('game:roll', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = rollDice(room.gameState);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      if (room.gameState.winner && room.visibility === 'public') broadcastPublicRooms();
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:selectPawn', ({ pawnId }) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = selectPawn(room.gameState, pawnId);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      if (room.gameState.winner && room.visibility === 'public') broadcastPublicRooms();
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:strategic', ({ choice }) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = chooseStrategicOption(room.gameState, choice);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:portalDecision', ({ usePortal }) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = resolvePortalDecision(room.gameState, Boolean(usePortal));
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:entryDecision', ({ enterMeta }) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = resolveEntryDecision(room.gameState, Boolean(enterMeta));
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      if (room.gameState.winner && room.visibility === 'public') broadcastPublicRooms();
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:activateShield', ({ pawnId }) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = activateShield(room.gameState, pawnId);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
    }
  });

  socket.on('game:forceEndTurn', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = forceEndTurn(room.gameState);
    emitRoomUpdate(room, res.events);
    scheduleNpcTurnIfNeeded(room);
  });

  socket.on('game:toggleNpc', ({ color }) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || (room.status !== 'playing' && room.status !== 'paused' && room.status !== 'resuming') || !room.gameState) return;
    if (!room.gameState.playerColors.includes(color)) return;
    const isAllowed = isRoomHost(room, socket.id) || room.seats[color]?.socketId === socket.id;
    if (!isAllowed) return;

    const nextNpc = !room.gameState.playerIsNpc[color];
    room.gameState.playerIsNpc[color] = nextNpc;
    if (room.seats[color]) room.seats[color].isNpc = nextNpc;

    emitRoomUpdate(room);
    if (room.visibility === 'public') broadcastPublicRooms();
    if (nextNpc && room.status === 'playing') {
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('codicia:sendPaymentInfo', (payload = {}, cb) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || !room.gameState?.winner || !room.gameState.modes?.codicia) {
      if (typeof cb === 'function') cb({ ok: false, error: 'La partida de Codicia aún no termina.' });
      return;
    }

    const winnerColor = room.gameState.winner;
    const winnerSeat = room.seats?.[winnerColor];
    if (winnerSeat?.socketId !== socket.id && !isRoomHost(room, socket.id)) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Solo el ganador puede enviar datos de cobro.' });
      return;
    }

    const fullName = String(payload.fullName || '').trim().slice(0, 60);
    const bankName = String(payload.bankName || '').trim().slice(0, 40);
    const accountNumber = String(payload.accountNumber || '').trim().slice(0, 34);
    if (!fullName || !bankName || !accountNumber) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Completa nombre completo, banco y número de cuenta.' });
      return;
    }

    const rematchContext = buildRematchContext(room);
    const winnerName = room.gameState.playerNames?.[winnerColor] || fullName;
    let sentCount = 0;

    for (const c of room.gameState.playerColors || []) {
      if (c === winnerColor) continue;
      const amountOwed = Math.max(0, -(room.gameState.earnings?.[c] || 0));
      if (amountOwed <= 0) continue;

      const seat = room.seats?.[c];
      const tracked = room.participantClientIds?.[c];
      const targetClientId = seat?.clientId || tracked?.clientId || null;

      const notification = {
        id: `pay-${room.matchId || room.code}-${c}`,
        type: 'codicia_payment',
        matchId: room.matchId || room.code,
        roomCode: room.code,
        createdAt: Date.now(),
        read: false,
        paid: false,
        winnerName,
        winnerColor,
        fullName,
        bankName,
        accountNumber,
        amountOwed,
        rematchContext,
      };

      if (targetClientId) {
        pushInboxToClient(targetClientId, notification);
        sentCount++;
      } else if (seat?.socketId && io.sockets.sockets.has(seat.socketId)) {
        io.to(seat.socketId).emit('inbox:push', notification);
        sentCount++;
      }
    }

    room.codiciaPaymentsSent = true;
    emitRoomUpdate(room, [{ type: 'codicia_payment_sent', winnerName, sentCount }]);
    if (typeof cb === 'function') cb({ ok: true, sentCount });
  });

  socket.on('rematch:create', (payload = {}, cb) => {
    const ctx = payload?.rematchContext;
    if (!ctx || !ctx.config || !Array.isArray(ctx.config.playerColors)) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Datos de revancha no disponibles.' });
      return;
    }

    if (currentRoomCodeRef.value) leaveCurrentRoom(socket, currentRoomCodeRef);

    const code = generateRoomCode();
    const hostName = (payload.playerName || 'Retador').trim().slice(0, 18) || 'Retador';
    const clientId = payload.clientId ? String(payload.clientId) : socketClientMap.get(socket.id)?.clientId || null;
    if (clientId) registerClientSocket(socket.id, clientId, hostName);

    const sanitizedConfig = createDefaultConfig(ctx.config);
    const seats = createEmptySeats();

    const myPrev = Array.isArray(ctx.opponents)
      ? ctx.opponents.find((op) => op.clientId && op.clientId === clientId)
      : null;
    const preferredColor =
      (myPrev?.color && sanitizedConfig.playerColors.includes(myPrev.color) ? myPrev.color : null) ||
      sanitizedConfig.playerColors[0];

    const room = {
      code,
      roomMode: 'online',
      visibility: 'private',
      roomName: `Revancha de ${hostName}`,
      status: 'lobby',
      hostSocketId: socket.id,
      hostClientId: clientId,
      hostName,
      tvSocketId: null,
      controllers: new Map(),
      seats,
      config: sanitizedConfig,
      gameState: null,
      npcTimer: null,
      createdAt: Date.now(),
      pausedBy: null,
      pausedAt: null,
      matchId: null,
      participantClientIds: {},
      codiciaPaymentsSent: false,
    };

    room.seats[preferredColor].socketId = socket.id;
    room.seats[preferredColor].clientId = clientId;
    room.seats[preferredColor].joinedAt = Date.now();
    room.seats[preferredColor].name = hostName;
    room.seats[preferredColor].connected = true;

    rooms.set(code, room);
    currentRoomCodeRef.value = code;
    socket.join(code);

    const activeModes = Object.entries(sanitizedConfig.modes || {})
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k);

    let invitedCount = 0;
    for (const op of ctx.opponents || []) {
      if (!op?.clientId || op.clientId === clientId || op.isNpc) continue;
      pushInboxToClient(op.clientId, {
        id: `rematch-${code}-${op.clientId}`,
        type: 'rematch_invite',
        matchId: ctx.matchId || code,
        roomCode: code,
        createdAt: Date.now(),
        read: false,
        status: 'pending',
        fromName: hostName,
        fromColor: preferredColor,
        preferredColor: op.color || null,
        modesSummary: activeModes.join(', '),
        pawnValue: sanitizedConfig.modes?.codicia ? sanitizedConfig.pawnValue : null,
      });
      invitedCount++;
    }

    if (typeof cb === 'function') {
      cb({ ok: true, room: serializeRoom(room), socketId: socket.id, invitedCount });
    }
  });

  socket.on('rematch:decline', (payload = {}) => {
    const code = String(payload.roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return;
    const playerName = String(payload.playerName || 'Un jugador').trim().slice(0, 18);
    if (room.hostSocketId && io.sockets.sockets.has(room.hostSocketId)) {
      io.to(room.hostSocketId).emit('room:notice', {
        message: `${playerName} rechazó la revancha.`,
        variant: 'info',
      });
    }
  });

  // --- PUNTERO WII REMOTE (GIROSCOPIO / TRACKPAD DEL TELÉFONO HACIA LA TV) ---
  socket.on('remote:pointer', (payload = {}) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || !room.tvSocketId) return;
    io.to(room.tvSocketId).emit('tv:pointer', {
      socketId: socket.id,
      x: Math.max(0, Math.min(100, Number(payload.x) || 50)),
      y: Math.max(0, Math.min(100, Number(payload.y) || 50)),
      active: Boolean(payload.active),
      color: payload.color || 'amarillo',
      name: payload.name || 'Remote',
    });
  });

  socket.on('remote:click', (payload = {}) => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room || !room.tvSocketId) return;
    io.to(room.tvSocketId).emit('tv:pointerClick', {
      socketId: socket.id,
      x: Math.max(0, Math.min(100, Number(payload.x) || 50)),
      y: Math.max(0, Math.min(100, Number(payload.y) || 50)),
    });
  });

  socket.on('room:playAgain', () => {
    const room = rooms.get(currentRoomCodeRef.value);
    if (!room) return;
    if (!isAuthorizedRoomMember(room, socket.id)) return;
    const matchFinished = Boolean(room.gameState?.winner || room.gameState?.phase === 'finished');
    if ((room.status === 'playing' || room.status === 'paused' || room.status === 'resuming') && !matchFinished) {
      if (!isRoomHost(room, socket.id)) return;
    }
    clearTimeout(room.npcTimer);
    room.status = 'lobby';
    room.gameState = null;
    room.pausedBy = null;
    room.pausedAt = null;
    room.codiciaPaymentsSent = false;
    for (const c of PLAYER_COLORS) {
      if (room.seats[c].socketId && !room.seats[c].connected) {
        room.seats[c].socketId = null;
        room.seats[c].clientId = null;
        room.seats[c].joinedAt = null;
        room.seats[c].name = c.charAt(0).toUpperCase() + c.slice(1);
      }
    }
    emitRoomUpdate(room);
    if (room.visibility === 'public') broadcastPublicRooms();
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket, currentRoomCodeRef);
    unregisterSocketClient(socket.id);
  });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = getLanIp();
  console.log(`\n🎲 No Te Enojes 2.0 — Servidor Multijugador activo`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Red LAN: http://${lan}:${PORT}  (usa esta IP en tu TV y teléfonos)\n`);
});
