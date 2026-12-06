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

// Serve built frontend in production
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));

// --- ROOM MANAGEMENT ---
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room) {
  return {
    code: room.code,
    roomMode: room.roomMode, // 'online' | 'tv-individual' | 'tv-shared'
    status: room.status, // 'lobby' | 'playing'
    hostSocketId: room.hostSocketId,
    config: room.config,
    seats: room.seats, // { morado: { socketId, name, isNpc, connected }, ... }
    controllers: Array.from(room.controllers.values()),
    tvConnected: Boolean(room.tvSocketId),
    gameState: room.gameState,
  };
}

function emitRoomUpdate(room, events = []) {
  io.to(room.code).emit('room:update', {
    room: serializeRoom(room),
    events,
  });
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

function canSocketActForActiveTurn(room, socketId) {
  if (!room || !room.gameState) return false;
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
  // Si el asiento no tiene dueño conectado (jugador local en el host/TV), el host puede moverlo
  if (!seat?.socketId && socketId === room.hostSocketId) return true;
  return false;
}

io.on('connection', (socket) => {
  let currentRoomCode = null;

  socket.on('room:create', (payload = {}, cb) => {
    const code = generateRoomCode();
    const roomMode = payload.roomMode || 'online'; // 'online' | 'tv-individual' | 'tv-shared'
    const hostName = (payload.playerName || 'Anfitrión').trim().slice(0, 18);

    const abilityKeys = Object.keys(EPIC_ABILITIES);
    const defaultAbilities = {};
    PLAYER_COLORS.forEach((c, idx) => {
      defaultAbilities[c] = { name: abilityKeys[idx % abilityKeys.length] };
    });

    const seats = {};
    PLAYER_COLORS.forEach((c, idx) => {
      seats[c] = {
        color: c,
        socketId: null,
        name: c.charAt(0).toUpperCase() + c.slice(1),
        isNpc: false,
        connected: false,
      };
    });

    const room = {
      code,
      roomMode,
      status: 'lobby',
      hostSocketId: socket.id,
      tvSocketId: roomMode.startsWith('tv') ? socket.id : null,
      controllers: new Map(),
      seats,
      config: {
        numPlayers: 4,
        playerColors: [...PLAYER_COLORS],
        numPawnsPerPlayer: 4,
        modes: { epic: true, codicia: false, dominacion: false, progreso: false },
        pawnValue: 5,
        dominacionTarget: 11,
        playerAbilities: defaultAbilities,
        playerModels: {
          morado: { modelId: 'bunny', paintStyle: 'tint' },
          azul: { modelId: 'fizh', paintStyle: 'tint' },
          verde: { modelId: 'dino', paintStyle: 'tint' },
          amarillo: { modelId: 'demon-alado', paintStyle: 'tint' },
        },
      },
      gameState: null,
      npcTimer: null,
    };

    // Si es modo online normal, el creador toma el primer asiento automáticamente
    if (roomMode === 'online') {
      room.seats.morado.socketId = socket.id;
      room.seats.morado.name = hostName;
      room.seats.morado.connected = true;
    }

    rooms.set(code, room);
    currentRoomCode = code;
    socket.join(code);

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

    const role = payload.role || (room.roomMode.startsWith('tv') ? 'controller' : 'player');
    const name = (payload.playerName || 'Jugador').trim().slice(0, 18);

    currentRoomCode = code;
    socket.join(code);

    if (role === 'tv') {
      room.tvSocketId = socket.id;
    } else if (role === 'controller' && room.roomMode === 'tv-shared') {
      room.controllers.set(socket.id, { socketId: socket.id, name, shared: true });
    } else {
      // Asignar asiento al unirse (funciona tanto en lobby como en partida ya empezada):
      // 1. Color solicitado si está libre/desconectado/bot
      // 2. Asiento libre humano
      // 3. Asiento desconectado
      // 4. Reemplazar un Bot (Autómata) para que el amigo pueda entrar a jugar de inmediato
      const desiredColor = payload.color;
      let assigned = null;
      if (
        desiredColor &&
        room.seats[desiredColor] &&
        (!room.seats[desiredColor].socketId || !room.seats[desiredColor].connected || room.seats[desiredColor].isNpc)
      ) {
        assigned = desiredColor;
      } else {
        assigned =
          room.config.playerColors.find((c) => !room.seats[c].socketId && !room.seats[c].isNpc) ||
          room.config.playerColors.find((c) => !room.seats[c].connected && !room.seats[c].isNpc) ||
          room.config.playerColors.find((c) => room.seats[c].isNpc) ||
          null;
      }
      if (assigned) {
        room.seats[assigned].socketId = socket.id;
        room.seats[assigned].name = name;
        room.seats[assigned].connected = true;
        room.seats[assigned].isNpc = false;

        // Sincronizar con la partida en curso si ya empezó
        if (room.gameState) {
          room.gameState.playerIsNpc[assigned] = false;
          room.gameState.playerNames[assigned] = name;
          if (getCurrentPlayerColor(room.gameState) === assigned && room.npcTimer) {
            clearTimeout(room.npcTimer);
            room.npcTimer = null;
          }
        }
      }
      if (role === 'controller') {
        room.controllers.set(socket.id, { socketId: socket.id, name, color: assigned, shared: false });
      }
    }

    emitRoomUpdate(room);
    if (typeof cb === 'function') {
      cb({ ok: true, room: serializeRoom(room), socketId: socket.id });
    }
  });

  socket.on('room:claimSeat', ({ color, name }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'lobby') return;
    if (!room.seats[color]) return;

    // Liberar asiento previo de este socket
    for (const c of PLAYER_COLORS) {
      if (room.seats[c].socketId === socket.id) {
        room.seats[c].socketId = null;
        room.seats[c].connected = false;
        room.seats[c].name = c.charAt(0).toUpperCase() + c.slice(1);
      }
    }

    if (!room.seats[color].socketId) {
      room.seats[color].socketId = socket.id;
      room.seats[color].connected = true;
      room.seats[color].isNpc = false;
      if (name) room.seats[color].name = name.trim().slice(0, 18);
      if (room.controllers.has(socket.id)) {
        room.controllers.get(socket.id).color = color;
      }
    }
    emitRoomUpdate(room);
  });

  socket.on('room:updateConfig', (newConfig = {}) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'lobby') return;
    const isSeated = Object.values(room.seats || {}).some((s) => s?.socketId === socket.id);
    if (socket.id !== room.hostSocketId && socket.id !== room.tvSocketId && !room.controllers.has(socket.id) && !isSeated) return;

    if (newConfig.roomMode) room.roomMode = newConfig.roomMode;
    if (newConfig.numPlayers) {
      room.config.numPlayers = newConfig.numPlayers;
      room.config.playerColors = PLAYER_COLORS.slice(0, newConfig.numPlayers);
    }
    if (Array.isArray(newConfig.playerColors) && newConfig.playerColors.length >= 2) {
      room.config.playerColors = newConfig.playerColors;
      room.config.numPlayers = newConfig.playerColors.length;
    }
    if (newConfig.numPawnsPerPlayer) room.config.numPawnsPerPlayer = newConfig.numPawnsPerPlayer;
    if (newConfig.modes) room.config.modes = { ...room.config.modes, ...newConfig.modes };
    if (newConfig.pawnValue) room.config.pawnValue = newConfig.pawnValue;
    if (newConfig.dominacionTarget) room.config.dominacionTarget = Math.max(1, parseInt(newConfig.dominacionTarget, 10) || 11);
    if (newConfig.playerAbilities) {
      room.config.playerAbilities = { ...room.config.playerAbilities, ...newConfig.playerAbilities };
    }
    if (newConfig.playerModels) {
      room.config.playerModels = { ...room.config.playerModels, ...newConfig.playerModels };
    }
    if (newConfig.npcToggle) {
      const { color, isNpc } = newConfig.npcToggle;
      if (room.seats[color]) {
        room.seats[color].isNpc = Boolean(isNpc);
        if (isNpc) {
          room.seats[color].socketId = null;
          room.seats[color].connected = false;
          room.seats[color].name = `Bot ${color.charAt(0).toUpperCase() + color.slice(1)}`;
        } else {
          room.seats[color].name = color.charAt(0).toUpperCase() + color.slice(1);
        }
      }
    }
    emitRoomUpdate(room);
  });

  socket.on('room:startGame', () => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'lobby') return;

    const playerIsNpc = {};
    const playerNames = {};
    for (const c of room.config.playerColors) {
      playerIsNpc[c] = Boolean(room.seats[c]?.isNpc);
      playerNames[c] = room.seats[c]?.name || c.charAt(0).toUpperCase() + c.slice(1);
    }

    room.gameState = createInitialState({
      ...room.config,
      playerIsNpc,
      playerNames,
    });
    room.status = 'playing';

    emitRoomUpdate(room, [{ type: 'game_started' }]);
    scheduleNpcTurnIfNeeded(room);
  });

  socket.on('game:roll', () => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = rollDice(room.gameState);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:selectPawn', ({ pawnId }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = selectPawn(room.gameState, pawnId);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:strategic', ({ choice }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = chooseStrategicOption(room.gameState, choice);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:portalDecision', ({ usePortal }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = resolvePortalDecision(room.gameState, Boolean(usePortal));
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:entryDecision', ({ enterMeta }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = resolveEntryDecision(room.gameState, Boolean(enterMeta));
    if (!res.error) {
      emitRoomUpdate(room, res.events);
      scheduleNpcTurnIfNeeded(room);
    }
  });

  socket.on('game:activateShield', ({ pawnId }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = activateShield(room.gameState, pawnId);
    if (!res.error) {
      emitRoomUpdate(room, res.events);
    }
  });

  socket.on('game:forceEndTurn', () => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing') return;
    if (!canSocketActForActiveTurn(room, socket.id)) return;

    const res = forceEndTurn(room.gameState);
    emitRoomUpdate(room, res.events);
    scheduleNpcTurnIfNeeded(room);
  });

  socket.on('game:toggleNpc', ({ color }) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'playing' || !room.gameState) return;
    if (!room.gameState.playerColors.includes(color)) return;
    // Permitir al host, TV o dueño del color alternar Bot/Humano en plena partida
    const isAllowed =
      socket.id === room.hostSocketId ||
      socket.id === room.tvSocketId ||
      room.seats[color]?.socketId === socket.id;
    if (!isAllowed) return;

    const nextNpc = !room.gameState.playerIsNpc[color];
    room.gameState.playerIsNpc[color] = nextNpc;
    if (room.seats[color]) room.seats[color].isNpc = nextNpc;

    emitRoomUpdate(room);
    if (nextNpc) {
      scheduleNpcTurnIfNeeded(room);
    }
  });

  // --- PUNTERO WII REMOTE (GIROSCOPIO / TRACKPAD DEL TELÉFONO HACIA LA TV) ---
  socket.on('remote:pointer', (payload = {}) => {
    const room = rooms.get(currentRoomCode);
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
    const room = rooms.get(currentRoomCode);
    if (!room || !room.tvSocketId) return;
    io.to(room.tvSocketId).emit('tv:pointerClick', {
      socketId: socket.id,
      x: Math.max(0, Math.min(100, Number(payload.x) || 50)),
      y: Math.max(0, Math.min(100, Number(payload.y) || 50)),
    });
  });

  socket.on('room:playAgain', () => {
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    clearTimeout(room.npcTimer);
    room.status = 'lobby';
    room.gameState = null;
    emitRoomUpdate(room);
  });

  socket.on('disconnect', () => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;

    // Si este mando tenía activo el puntero (Vara Mágica / Cetro), ocultarlo en la TV al instante
    if (room.tvSocketId && socket.id !== room.tvSocketId) {
      io.to(room.tvSocketId).emit('tv:pointer', { socketId: socket.id, active: false });
    }

    room.controllers.delete(socket.id);
    for (const c of PLAYER_COLORS) {
      if (room.seats[c].socketId === socket.id) {
        room.seats[c].connected = false;
        if (room.status === 'lobby') {
          room.seats[c].socketId = null;
          room.seats[c].name = c.charAt(0).toUpperCase() + c.slice(1);
        }
      }
    }
    if (room.tvSocketId === socket.id) {
      room.tvSocketId = null;
    }

    const activeSockets = io.sockets.adapter.rooms.get(currentRoomCode);
    if (!activeSockets || activeSockets.size === 0) {
      clearTimeout(room.npcTimer);
      rooms.delete(currentRoomCode);
    } else {
      emitRoomUpdate(room);
    }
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
