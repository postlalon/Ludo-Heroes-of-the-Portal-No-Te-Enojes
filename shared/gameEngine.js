import { BOARD_MAP, EPIC_ABILITIES, PLAYER_COLORS, getPawnCoords } from './boardData.js';
import { getPawnCharacterName } from './modelsCatalog.js';

const INF_USES = -1; // Serializable representation of Infinity

export function createInitialState(config = {}) {
  const numPlayers = config.numPlayers || 4;
  const playerColors =
    Array.isArray(config.playerColors) && config.playerColors.length === numPlayers
      ? [...config.playerColors]
      : PLAYER_COLORS.slice(0, numPlayers);

  const numPawnsPerPlayer = config.numPawnsPerPlayer || 5;
  const modes = {
    epic: config.modes?.epic ?? true,
    codicia: config.modes?.codicia ?? false,
    dominacion: config.modes?.dominacion ?? false,
    progreso: config.modes?.progreso ?? false,
  };

  const entryPoints = {};
  const startPoints = {};
  for (const c of PLAYER_COLORS) {
    entryPoints[c] = BOARD_MAP.generalPath.findIndex((sq) => sq.isEntry === c);
    startPoints[c] = BOARD_MAP.generalPath.findIndex((sq) => sq.isStart === c);
  }

  const pawns = [];
  const playerAbilities = {};
  const playerModels = {};
  const playerIsNpc = {};
  const defaultModelByColor = {
    morado: { modelId: 'bunny', paintStyle: 'tint' },
    azul: { modelId: 'fizh', paintStyle: 'tint' },
    verde: { modelId: 'dino', paintStyle: 'tint' },
    amarillo: { modelId: 'demon-alado', paintStyle: 'tint' },
  };
  const playerNames = {};
  const playerLevels = {};
  const playerState = {};
  const playerTurnCounts = {};
  const consecutiveSixes = {};
  const dominacionScores = {};
  const captureLog = {};
  const debts = {};
  const earnings = {};
  const stats = {};

  const abilityKeys = Object.keys(EPIC_ABILITIES);

  playerColors.forEach((color, idx) => {
    playerIsNpc[color] = Boolean(config.playerIsNpc?.[color]);
    playerNames[color] = config.playerNames?.[color] || (playerIsNpc[color] ? `Bot ${color}` : color.charAt(0).toUpperCase() + color.slice(1));
    playerLevels[color] = 0;
    playerState[color] = { firstSummoned: false };
    playerTurnCounts[color] = 0;
    consecutiveSixes[color] = 0;
    dominacionScores[color] = 0;
    earnings[color] = 0;
    stats[color] = {
      stepsMoved: 0,
      captures: 0,
      deaths: 0,
      portalsUsed: 0,
      sixesRolled: 0,
      shieldsBlocked: 0,
    };

    captureLog[color] = {};
    debts[color] = {};
    for (const other of playerColors) {
      if (other !== color) {
        captureLog[color][other] = 0;
        debts[color][other] = 0;
      }
    }

    const chosenAbility = config.playerAbilities?.[color]?.name || abilityKeys[idx % abilityKeys.length];
    const template = EPIC_ABILITIES[chosenAbility] || EPIC_ABILITIES[abilityKeys[0]];
    const rawUses = config.playerAbilities?.[color]?.uses;
    const uses =
      template.uses === Infinity || rawUses === INF_USES
        ? INF_USES
        : Number.isInteger(rawUses) && rawUses >= 0
          ? rawUses
          : template.uses;

    playerAbilities[color] = {
      name: chosenAbility,
      desc: template.desc,
      icon: template.icon,
      svg: template.svg,
      uses,
    };

    const cfgModel = config.playerModels?.[color] || defaultModelByColor[color] || { modelId: 'classic', paintStyle: 'miniature' };
    const resolvedModelId = cfgModel.modelId || 'classic';
    let normalizedPerPawn = null;
    if (Array.isArray(cfgModel.perPawn)) {
      normalizedPerPawn = cfgModel.perPawn.slice(0, numPawnsPerPlayer);
      while (normalizedPerPawn.length < numPawnsPerPlayer) {
        normalizedPerPawn.push(null);
      }
      if (!normalizedPerPawn.some((x) => x && x !== resolvedModelId)) {
        normalizedPerPawn = null;
      }
    }
    playerModels[color] = {
      modelId: resolvedModelId,
      paintStyle: cfgModel.paintStyle || 'miniature',
      perPawn: normalizedPerPawn,
    };

    for (let i = 0; i < numPawnsPerPlayer; i++) {
      pawns.push({
        id: `${color}-${i}`,
        index: i,
        color,
        state: 'base', // 'base' | 'general' | 'final' | 'portal-nexus' | 'finished'
        pathIndex: i,
        finished: false,
        originPortalId: null,
      });
    }
  });

  const firstIndex = Math.floor(Math.random() * playerColors.length);

  return {
    numPlayers,
    playerColors,
    numPawnsPerPlayer,
    currentPlayerIndex: firstIndex,
    phase: 'waiting_roll', // waiting_roll | decision_strategic | selecting_pawn | decision_portal | decision_entry | finished
    pawns,
    originalRoll: 0,
    diceRoll: 0,
    grantExtraTurn: false,
    modes,
    pawnValue: Math.max(1, parseInt(config.pawnValue, 10) || 5),
    dominacionTarget: Math.max(1, parseInt(config.dominacionTarget, 10) || 11),
    playerLevels,
    playerProgressPct: Object.fromEntries(playerColors.map((c) => [c, 0])),
    shieldedPawnId: null,
    playerIsNpc,
    playerNames,
    scores: { dominacion: dominacionScores },
    captureLog,
    debts,
    earnings,
    stats,
    playerAbilities,
    playerModels,
    playerState,
    playerTurnCounts,
    entryPoints,
    startPoints,
    consecutiveSixes,
    lastMovedPawnId: null,
    lastMovedPawnByColor: Object.fromEntries(playerColors.map((c) => [c, null])),
    isSplittingMove: false,
    splitMoves: [],
    firstPawnMovedInSplit: null,
    movablePawnIds: [],
    movablePawnHints: {},
    pendingDecision: null,
    winner: null,
    lastMessage: { main: `¡Turno de ${playerNames[playerColors[firstIndex]]}!`, sub: 'Tira el dado para comenzar', type: 'turn' },
    turnNumber: 1,
  };
}

export function getCurrentPlayerColor(state) {
  return state.playerColors[state.currentPlayerIndex];
}

function hasUses(ability) {
  if (!ability) return false;
  return ability.uses === INF_USES || ability.uses > 0;
}

function consumeUse(ability) {
  if (ability && ability.uses > 0) {
    ability.uses--;
  }
}

// En Modo Progreso SOLO cuentan las fichas ACTIVAS en el tablero (no en base y no en meta).
// Así, si te comen tu ficha más adelantada O si esa ficha corona la meta, el nivel se recalcula y puede bajar.
export function getPawnProgressSteps(state, pawn) {
  if (pawn.state === 'base' || pawn.finished || pawn.state === 'finished') return 0;
  const pathLength = BOARD_MAP.generalPath.length; // 56
  const startPoint = state.startPoints[pawn.color];
  if (pawn.state === 'general') {
    return pawn.pathIndex >= startPoint
      ? pawn.pathIndex - startPoint
      : pathLength - startPoint + pawn.pathIndex;
  }
  if (pawn.state === 'final') {
    return pathLength + pawn.pathIndex + 1; // 57..61
  }
  if (pawn.state === 'portal-nexus' || pawn.state === 'portal') {
    return 28; // En el Nexo Central cuenta como ~46% del recorrido
  }
  return 0;
}

function updatePlayerProgressLevel(state, color, events) {
  if (!state.modes.progreso) return;
  if (!state.playerProgressPct) state.playerProgressPct = {};

  // Solo fichas activas en tablero (base y coronadas NO otorgan nivel)
  const activeSteps = state.pawns
    .filter((p) => p.color === color && p.state !== 'base' && !p.finished && p.state !== 'finished')
    .map((p) => getPawnProgressSteps(state, p));

  const maxSteps = activeSteps.length > 0 ? Math.max(...activeSteps) : 0;
  const pct = Math.min(100, Math.round((maxSteps / 61) * 100));
  state.playerProgressPct[color] = pct;

  // Umbrales claros por porcentaje del tablero de la ficha líder activa:
  // Nivel 1: >= 25% (sacar con 5)
  // Nivel 2: >= 50% (Escudo Arcano)
  // Nivel 3: >= 75% (Sin rebote en meta)
  let newLevel = 0;
  if (pct >= 75) newLevel = 3;
  else if (pct >= 50) newLevel = 2;
  else if (pct >= 25) newLevel = 1;

  const oldLevel = state.playerLevels[color] || 0;
  if (newLevel !== oldLevel) {
    state.playerLevels[color] = newLevel;
    if (newLevel > oldLevel) {
      const unlockLabel =
        newLevel === 1
          ? 'Sacar fichas con 5'
          : newLevel === 2
            ? 'Escudo Arcano disponible'
            : 'Sin rebote en la Meta';
      events.push({ type: 'level_up', color, level: newLevel, unlockLabel });
      state.lastMessage = {
        main: `⬆️ ¡Nivel ${newLevel} Desbloqueado!`,
        sub: `${state.playerNames[color]}: ${unlockLabel}`,
        type: 'goal',
      };
    } else {
      // Bajó de nivel (le comieron la ficha líder o esa ficha llegó a la meta)
      if (oldLevel >= 2 && newLevel < 2) {
        if (state.shieldedPawnId && state.shieldedPawnId.startsWith(color)) {
          state.shieldedPawnId = null;
        }
      }
      events.push({ type: 'level_down', color, oldLevel, newLevel });
      state.lastMessage = {
        main: `⬇️ Nivel ${newLevel} (${pct}%)`,
        sub: `${state.playerNames[color]} perdió la ventaja de Nivel ${oldLevel}`,
        type: 'penalty',
      };
    }
  }
}

function simulatePawnSteps(state, pawnToMove, numeroDado) {
  const pathSteps = [];
  const color = pawnToMove.color;
  const generalLen = BOARD_MAP.generalPath.length;
  const finalLen = BOARD_MAP.finalPaths[color].length;
  const goalIndex = finalLen - 1;
  const entryPoint = state.entryPoints[color];
  const level = state.playerLevels[color] || 0;
  const noRebound = state.modes.progreso && level >= 3;

  if (pawnToMove.state === 'base') {
    const startIdx = state.startPoints[color];
    return {
      newPawn: { ...pawnToMove, state: 'general', pathIndex: startIdx },
      pathSteps: [{ state: 'general', pathIndex: startIdx }],
    };
  }

  let curState = pawnToMove.state;
  let curIdx = pawnToMove.pathIndex;
  let dir = 1; // +1 forward, -1 rebounding backward in final path

  for (let s = 1; s <= numeroDado; s++) {
    if (curState === 'general') {
      if (dir === -1) {
        curIdx = (curIdx - 1 + generalLen) % generalLen;
        pathSteps.push({ state: 'general', pathIndex: curIdx });
      } else if (curIdx === entryPoint) {
        curState = 'final';
        curIdx = 0;
        dir = 1;
        pathSteps.push({ state: 'final', pathIndex: 0 });
      } else {
        curIdx = (curIdx + 1) % generalLen;
        pathSteps.push({ state: 'general', pathIndex: curIdx });
      }
    } else if (curState === 'final') {
      const next = curIdx + dir;
      if (next > goalIndex) {
        if (noRebound) {
          curIdx = goalIndex;
          pathSteps.push({ state: 'final', pathIndex: goalIndex });
          break;
        } else {
          dir = -1;
          curIdx = goalIndex - 1;
          pathSteps.push({ state: 'final', pathIndex: curIdx });
        }
      } else if (next < 0) {
        curState = 'general';
        curIdx = entryPoint;
        pathSteps.push({ state: 'general', pathIndex: curIdx });
      } else {
        curIdx = next;
        pathSteps.push({ state: 'final', pathIndex: curIdx });
      }
    }
  }

  const newPawn = { ...pawnToMove, state: curState, pathIndex: curIdx };
  if (curState === 'final' && curIdx === goalIndex) {
    newPawn.state = 'finished';
    newPawn.finished = true;
    newPawn.pathIndex = goalIndex;
  }

  return { newPawn, pathSteps };
}

function countPawnsAtSquare(state, sqState, pathIndex, color, excludePawnId = null) {
  if (sqState === 'general') {
    return state.pawns.filter(
      (p) => p.id !== excludePawnId && p.state === 'general' && p.pathIndex === pathIndex
    ).length;
  }
  if (sqState === 'final') {
    return state.pawns.filter(
      (p) =>
        p.id !== excludePawnId &&
        p.state === 'final' &&
        !p.finished &&
        p.color === color &&
        p.pathIndex === pathIndex
    ).length;
  }
  return 0;
}

function isStepSequenceLegal(state, pawn, pathSteps, finalNewPawn) {
  if (!pathSteps || pathSteps.length === 0) return false;
  // Casillas intermedias (no se puede saltar una barricada de 3 fichas)
  for (let i = 0; i < pathSteps.length - 1; i++) {
    const step = pathSteps[i];
    if (countPawnsAtSquare(state, step.state, step.pathIndex, pawn.color, pawn.id) >= 3) {
      return false;
    }
  }
  // Casilla destino (si corona la meta 'finished' no aplica límite de 3)
  if (!finalNewPawn.finished && finalNewPawn.state !== 'finished') {
    if (countPawnsAtSquare(state, finalNewPawn.state, finalNewPawn.pathIndex, pawn.color, pawn.id) >= 3) {
      return false;
    }
  }
  return true;
}

function simulateGeneralCircleOnly(state, pawn, numeroDado) {
  const generalLen = BOARD_MAP.generalPath.length;
  const pathSteps = [];
  let curIdx = pawn.pathIndex;
  for (let s = 1; s <= numeroDado; s++) {
    curIdx = (curIdx + 1) % generalLen;
    pathSteps.push({ state: 'general', pathIndex: curIdx });
  }
  const newPawn = { ...pawn, state: 'general', pathIndex: curIdx };
  return { newPawn, pathSteps };
}

function isNexusFull(state) {
  return state.pawns.filter((p) => p.state === 'portal' || p.state === 'portal-nexus').length >= 3;
}

export function calculateNewPawnPosition(state, pawnToMove, numeroDado) {
  if (
    pawnToMove.state === 'base' ||
    pawnToMove.state === 'general' ||
    pawnToMove.state === 'final'
  ) {
    return simulatePawnSteps(state, pawnToMove, numeroDado).newPawn;
  }
  return { ...pawnToMove };
}

export function findMovablePawns(state, numeroDado, playerColor, originalRoll, isSplit = false) {
  const movablePawns = [];
  const playerAbility = state.playerAbilities[playerColor] || {};
  const pawnsToConsider = state.pawns.filter((p) => p.color === playerColor && !p.finished && p.state !== 'finished');
  const nexusFull = isNexusFull(state);

  for (const pawn of pawnsToConsider) {
    if (isSplit && (pawn.state === 'base' || pawn.id === state.firstPawnMovedInSplit)) {
      continue;
    }

    const canSummonWithAbility =
      state.modes.epic &&
      playerAbility.name === 'Invocador Maestro' &&
      originalRoll === 3 &&
      hasUses(playerAbility) &&
      state.playerState[playerColor]?.firstSummoned;

    const level = state.playerLevels[playerColor] || 0;
    const canSummonWithProgress = state.modes.progreso && level >= 1 && originalRoll === 5;

    if (pawn.state === 'base') {
      if (originalRoll === 1 || originalRoll === 6 || canSummonWithAbility || canSummonWithProgress) {
        const startSquareIndex = state.startPoints[playerColor];
        const pawnsOnStart = state.pawns.filter((p) => p.state === 'general' && p.pathIndex === startSquareIndex);
        if (pawnsOnStart.length < 3) {
          movablePawns.push(pawn);
        }
      }
    } else if (pawn.state === 'portal-nexus') {
      // No se puede salir del Nexo usando un sub-movimiento dividido
      if (!isSplit && (originalRoll === 1 || originalRoll === 6)) {
        const endPortalId = BOARD_MAP.portalLinks[pawn.originPortalId];
        const endIdx = BOARD_MAP.generalPath.findIndex((c) => c.isPortal === endPortalId);
        const targetIdx = endIdx >= 0 ? endIdx : state.startPoints[playerColor];
        const pawnsOnExit = state.pawns.filter((p) => p.state === 'general' && p.pathIndex === targetIdx);
        if (pawnsOnExit.length < 3) {
          movablePawns.push(pawn);
        }
      }
    } else if (pawn.state !== 'portal') {
      const sim = simulatePawnSteps(state, pawn, numeroDado);
      let canMove = isStepSequenceLegal(state, pawn, sim.pathSteps, sim.newPawn);

      // Si el camino entrando a meta está bloqueado por barricada en finalPath, un humano también podría seguir girando por generalPath si esa ruta es legal
      if (!canMove && pawn.state === 'general' && !state.playerIsNpc[playerColor]) {
        const entryPoint = state.entryPoints[playerColor];
        const crossesEntry =
          pawn.pathIndex === entryPoint ||
          sim.pathSteps.some((st) => st.state === 'final');
        if (crossesEntry) {
          const circleSim = simulateGeneralCircleOnly(state, pawn, numeroDado);
          canMove = isStepSequenceLegal(state, pawn, circleSim.pathSteps, circleSim.newPawn);
        }
      }

      // Si el avance normal está bloqueado pero la ficha está en un portal con entrada válida al Nexo (no lleno y no split)
      if (!canMove && pawn.state === 'general' && !isSplit && !nexusFull) {
        const sq = BOARD_MAP.generalPath[pawn.pathIndex];
        const canPortal =
          sq?.isPortal &&
          (originalRoll === 1 ||
            originalRoll === 6 ||
            (state.modes.epic && playerAbility.name === 'El Loco de los Portales' && hasUses(playerAbility)));
        if (canPortal) {
          canMove = true;
        }
      }

      if (canMove) {
        movablePawns.push(pawn);
      }
    }
  }

  return movablePawns;
}

function buildPawnHints(state, movablePawns, numeroDado) {
  const hints = {};
  const nexusFull = isNexusFull(state);
  for (const pawn of movablePawns) {
    const characterName = getPawnCharacterName(
      state.playerModels,
      pawn.color,
      pawn.index,
      state.numPawnsPerPlayer
    );
    const label2d = `Ficha #${pawn.index + 1}`;
    const label = characterName;
    let detail = '';
    let tag = 'Avanzar';
    let actionType = 'move';
    let destCoords = null;
    let victimColor = null;

    if (pawn.state === 'base') {
      const startIdx = state.startPoints[pawn.color];
      destCoords = BOARD_MAP.generalPath[startIdx];
      detail = 'Sacar de la base al tablero';
      tag = '✨ Invocar';
      actionType = 'summon';
    } else if (pawn.state === 'portal-nexus') {
      const endPortalId = BOARD_MAP.portalLinks[pawn.originPortalId];
      const endIdx = BOARD_MAP.generalPath.findIndex((c) => c.isPortal === endPortalId);
      destCoords = BOARD_MAP.generalPath[endIdx >= 0 ? endIdx : state.startPoints[pawn.color]];
      detail = 'Salir del Nexo Central por el portal vinculado';
      tag = '🌀 Salir Nexo';
      actionType = 'portal';
    } else if (pawn.state === 'final') {
      const dest = calculateNewPawnPosition(state, pawn, numeroDado);
      destCoords = getPawnCoords(dest);
      if (dest.finished) {
        detail = '¡Llega exacto y corona la Meta!';
        tag = '👑 ¡META!';
        actionType = 'goal';
      } else if (dest.state === 'general') {
        detail = `Rebota fuera del camino final (casilla ${dest.pathIndex + 1})`;
        tag = '↩️ Rebote';
        actionType = 'move';
      } else {
        detail = `Camino final (casilla ${pawn.pathIndex + 1} → ${dest.pathIndex + 1})`;
        tag = 'Meta';
        actionType = 'move';
      }
    } else if (pawn.state === 'general') {
      const sq = BOARD_MAP.generalPath[pawn.pathIndex];
      const sim = simulatePawnSteps(state, pawn, numeroDado);
      const normalLegal = isStepSequenceLegal(state, pawn, sim.pathSteps, sim.newPawn);
      const dest = normalLegal ? sim.newPawn : simulateGeneralCircleOnly(state, pawn, numeroDado).newPawn;
      destCoords = getPawnCoords(dest);

      const ability = state.playerAbilities[pawn.color];
      const canPortal =
        !state.isSplittingMove &&
        !nexusFull &&
        sq?.isPortal &&
        (state.originalRoll === 1 ||
          state.originalRoll === 6 ||
          (state.modes.epic && ability?.name === 'El Loco de los Portales' && hasUses(ability)));

      if (canPortal) {
        destCoords = normalLegal ? destCoords : BOARD_MAP.portalGeneral;
        detail = normalLegal ? 'En Portal — puedes entrar al Nexo o avanzar' : 'En Portal — entrar al Nexo Central';
        tag = '🌀 Portal';
        actionType = 'portal';
      } else if (dest.state === 'general') {
        const enemy = state.pawns.find(
          (p) =>
            p.color !== pawn.color &&
            p.state === 'general' &&
            p.pathIndex === dest.pathIndex &&
            dest.pathIndex !== state.startPoints[p.color] &&
            dest.pathIndex !== state.entryPoints[p.color]
        );
        if (enemy) {
          detail = `¡COMER ficha de ${state.playerNames[enemy.color]}! (+1 turno extra)`;
          tag = '⚔️ ¡COMER!';
          actionType = 'capture';
          victimColor = enemy.color;
        } else {
          detail = `Avanza ${numeroDado} pasos (casilla ${pawn.pathIndex + 1} → ${dest.pathIndex + 1})`;
          tag = `➡️ +${numeroDado}`;
          actionType = 'move';
        }
      } else if (dest.state === 'final' || dest.finished) {
        detail = dest.finished ? '¡Entrar directo a la Meta!' : '¡Entra a tu camino final!';
        tag = '👑 ¡META!';
        actionType = 'goal';
      }
    }

    hints[pawn.id] = {
      pawnId: pawn.id,
      pawnNumber: pawn.index + 1,
      characterName,
      label2d,
      label,
      detail,
      tag,
      actionType,
      destCoords,
      victimColor,
    };
  }
  return hints;
}

function setMovablePhase(state, numeroDado, originalRoll, isSplit, events) {
  const color = getCurrentPlayerColor(state);
  const movable = findMovablePawns(state, numeroDado, color, originalRoll, isSplit);
  if (movable.length === 0) {
    state.movablePawnIds = [];
    state.movablePawnHints = {};
    if (isSplit) {
      state.isSplittingMove = false;
      state.firstPawnMovedInSplit = null;
      state.splitMoves = [];
    }
    events.push({ type: 'no_moves', color });
    state.lastMessage = { main: 'Sin movimientos', sub: `${state.playerNames[color]} no puede mover`, type: 'default' };
    advanceTurn(state, state.grantExtraTurn, events);
    return;
  }

  state.phase = 'selecting_pawn';
  state.diceRoll = numeroDado;
  state.movablePawnIds = movable.map((p) => p.id);
  state.movablePawnHints = buildPawnHints(state, movable, numeroDado);
}

export function advanceTurn(state, extraTurn, events) {
  if (state.winner) {
    state.phase = 'finished';
    return;
  }
  state.isSplittingMove = false;
  state.splitMoves = [];
  state.firstPawnMovedInSplit = null;
  state.pendingDecision = null;
  state.movablePawnIds = [];
  state.movablePawnHints = {};
  state.grantExtraTurn = false;

  if (!extraTurn) {
    const prevColor = getCurrentPlayerColor(state);
    state.consecutiveSixes[prevColor] = 0;
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.numPlayers;
    state.turnNumber++;
  }

  const nextColor = getCurrentPlayerColor(state);
  state.playerTurnCounts[nextColor] = (state.playerTurnCounts[nextColor] || 0) + 1;
  state.phase = 'waiting_roll';
  state.lastMessage = {
    main: extraTurn ? `¡Turno extra para ${state.playerNames[nextColor]}!` : `Turno de ${state.playerNames[nextColor]}`,
    sub: 'Lanza el dado',
    type: 'turn',
  };
  events.push({ type: 'turn_changed', color: nextColor, extraTurn });
}

export function rollDice(state, explicitRoll = null) {
  const events = [];
  if (state.phase !== 'waiting_roll' || state.winner) {
    return { state, events, error: 'No es momento de tirar el dado' };
  }

  const color = getCurrentPlayerColor(state);
  const finalRoll = explicitRoll || Math.floor(Math.random() * 6) + 1;
  const ability = state.playerAbilities[color];

  state.originalRoll = finalRoll;
  if (finalRoll === 6) {
    state.consecutiveSixes[color] = (state.consecutiveSixes[color] || 0) + 1;
    if (state.stats?.[color]) state.stats[color].sixesRolled++;
  } else {
    state.consecutiveSixes[color] = 0;
  }

  events.push({ type: 'dice_rolled', color, value: finalRoll });

  // Penalización Triple 6
  if (state.consecutiveSixes[color] === 3) {
    state.consecutiveSixes[color] = 0;
    let returnedPawnId = null;
    const candidateId =
      state.lastMovedPawnByColor?.[color] ||
      (state.lastMovedPawnId?.startsWith(`${color}-`) ? state.lastMovedPawnId : null);
    if (candidateId) {
      const pawnToReturn = state.pawns.find((p) => p.id === candidateId && p.color === color);
      if (pawnToReturn && pawnToReturn.state !== 'base' && !pawnToReturn.finished) {
        pawnToReturn.state = 'base';
        pawnToReturn.pathIndex = pawnToReturn.index;
        pawnToReturn.finished = false;
        pawnToReturn.originPortalId = null;
        if (state.shieldedPawnId === pawnToReturn.id) {
          state.shieldedPawnId = null;
        }
        returnedPawnId = pawnToReturn.id;
        updatePlayerProgressLevel(state, pawnToReturn.color, events);
      }
    }
    events.push({ type: 'triple_six', color, returnedPawnId });
    state.lastMessage = { main: '¡Triple 6!', sub: 'Tu última ficha regresa a la base. Tira de nuevo.', type: 'penalty' };
    state.phase = 'waiting_roll';
    return { state, events };
  }

  let moveAmount = finalRoll;
  if (state.modes.epic && ability?.name === 'Velocidad +1') {
    moveAmount++;
    events.push({ type: 'ability_triggered', color, ability: 'Velocidad +1', detail: `${finalRoll} + 1 = ${moveAmount}` });
  }

  state.diceRoll = moveAmount;
  state.grantExtraTurn = finalRoll === 6;

  // Maestro Estratégico (humanos reciben modal de decisión; Bots evalúan si les conviene dividir)
  const splitEligiblePawns = state.pawns.filter(
    (p) => p.color === color && (p.state === 'general' || p.state === 'final')
  );
  if (
    state.modes.epic &&
    ability?.name === 'Maestro Estratégico' &&
    splitEligiblePawns.length >= 2 &&
    finalRoll % 2 === 0
  ) {
    const move1 = Math.floor(finalRoll / 2);
    const move2 = finalRoll - move1;
    const splitMovable = findMovablePawns(state, move1, color, finalRoll, true);
    if (splitMovable.length >= 2) {
      if (state.playerIsNpc[color]) {
        if (shouldNpcSplitMove(state, color, moveAmount, move1, splitMovable)) {
          state.isSplittingMove = true;
          state.splitMoves = [move1, move2];
          events.push({ type: 'ability_triggered', color, ability: 'Maestro Estratégico', detail: `${move1} + ${move2}` });
          setMovablePhase(state, move1, finalRoll, true, events);
          return { state, events };
        }
      } else {
        state.phase = 'decision_strategic';
        state.pendingDecision = {
          type: 'strategic',
          normalMove: moveAmount,
          split1: move1,
          split2: move2,
        };
        events.push({ type: 'decision_required', color, decision: state.pendingDecision });
        return { state, events };
      }
    }
  }

  setMovablePhase(state, moveAmount, finalRoll, false, events);
  return { state, events };
}

export function chooseStrategicOption(state, choice) {
  const events = [];
  if (state.phase !== 'decision_strategic' || !state.pendingDecision) {
    return { state, events, error: 'No hay decisión estratégica pendiente' };
  }
  const { normalMove, split1, split2 } = state.pendingDecision;
  state.pendingDecision = null;

  if (choice === 'split') {
    state.isSplittingMove = true;
    state.splitMoves = [split1, split2];
    setMovablePhase(state, split1, state.originalRoll, true, events);
  } else {
    setMovablePhase(state, normalMove, state.originalRoll, false, events);
  }
  return { state, events };
}

export function activateShield(state, pawnId) {
  const events = [];
  const color = getCurrentPlayerColor(state);
  if (!state.modes.progreso || (state.playerLevels[color] || 0) < 2) {
    return { state, events, error: 'Escudo no desbloqueado (requiere Nivel 2)' };
  }
  const pawn = state.pawns.find((p) => p.id === pawnId && p.color === color && p.state !== 'base' && !p.finished);
  if (!pawn) {
    return { state, events, error: 'Ficha inválida para escudo' };
  }
  state.shieldedPawnId = pawn.id;
  events.push({ type: 'shield_activated', color, pawnId: pawn.id });
  const pawnName = getPawnCharacterName(
    state.playerModels,
    pawn.color,
    pawn.index,
    state.numPawnsPerPlayer
  );
  state.lastMessage = { main: '🛡️ Escudo Activado', sub: `${pawnName} protegido`, type: 'ability' };
  return { state, events };
}

function registerCaptureScoring(state, capturerColor, victimColor, countForDominacion = true) {
  if (state.modes.codicia) {
    state.captureLog[capturerColor][victimColor] = (state.captureLog[capturerColor][victimColor] || 0) + 1;
    state.debts[victimColor][capturerColor] = (state.debts[victimColor][capturerColor] || 0) + state.pawnValue;
    // Suma al capturador y resta a la víctima (balance neto real de Codicia)
    state.earnings[capturerColor] = (state.earnings[capturerColor] || 0) + state.pawnValue;
    state.earnings[victimColor] = (state.earnings[victimColor] || 0) - state.pawnValue;
  }
  if (state.modes.dominacion && countForDominacion) {
    state.scores.dominacion[capturerColor] = (state.scores.dominacion[capturerColor] || 0) + 1;
    const target = state.dominacionTarget || 11;
    if (state.scores.dominacion[capturerColor] >= target && !state.winner) {
      state.winner = capturerColor;
    }
  }
}

function applyReactiveAbilities(state, movedPawn, events) {
  if (movedPawn.state !== 'general') return false;
  const landingSquare = BOARD_MAP.generalPath[movedPawn.pathIndex];
  const ownerColor = landingSquare?.isStart;

  if (ownerColor && ownerColor !== movedPawn.color && state.playerColors.includes(ownerColor)) {
    const ownerAbility = state.playerAbilities[ownerColor];
    if (state.modes.epic && ownerAbility?.name === 'Lanzador de Ataques' && hasUses(ownerAbility)) {
      if (state.shieldedPawnId === movedPawn.id) {
        state.shieldedPawnId = null;
        if (state.stats?.[movedPawn.color]) state.stats[movedPawn.color].shieldsBlocked++;
        events.push({ type: 'shield_blocked', color: movedPawn.color, pawnId: movedPawn.id });
        state.lastMessage = { main: '¡Bloqueado!', sub: `${state.playerNames[movedPawn.color]} usó Escudo`, type: 'ability' };
        return true;
      }

      consumeUse(ownerAbility);
      movedPawn.state = 'base';
      movedPawn.pathIndex = movedPawn.index;
      movedPawn.finished = false;
      movedPawn.originPortalId = null;
      // NO otorgar state.grantExtraTurn = true: el turno activo es de la víctima recién eliminada
      if (state.stats?.[ownerColor]) state.stats[ownerColor].captures++;
      if (state.stats?.[movedPawn.color]) state.stats[movedPawn.color].deaths++;
      registerCaptureScoring(state, ownerColor, movedPawn.color);
      updatePlayerProgressLevel(state, movedPawn.color, events);

      events.push({
        type: 'capture',
        capturerColor: ownerColor,
        victimColor: movedPawn.color,
        victimPawnId: movedPawn.id,
        byAbility: 'Lanzador de Ataques',
      });
      state.lastMessage = { main: '⚔️ ¡Lanzador de Ataques!', sub: `${state.playerNames[ownerColor]} eliminó a ${state.playerNames[movedPawn.color]}`, type: 'capture' };
      return true;
    }
  }
  return false;
}

function executeCapture(state, capturerPawn, victimPawn, events) {
  if (state.shieldedPawnId === victimPawn.id) {
    state.shieldedPawnId = null;
    if (state.stats?.[victimPawn.color]) state.stats[victimPawn.color].shieldsBlocked++;
    events.push({ type: 'shield_blocked', color: victimPawn.color, pawnId: victimPawn.id });
    state.lastMessage = { main: '🛡️ ¡Bloqueado!', sub: `${state.playerNames[victimPawn.color]} resistió con Escudo`, type: 'ability' };
    return;
  }

  const victimAbility = state.playerAbilities[victimPawn.color];
  if (state.modes.epic && victimAbility?.name === 'Escudo de Energía' && hasUses(victimAbility)) {
    consumeUse(victimAbility);
    if (state.stats?.[victimPawn.color]) state.stats[victimPawn.color].shieldsBlocked++;
    events.push({ type: 'shield_blocked', color: victimPawn.color, pawnId: victimPawn.id, ability: 'Escudo de Energía' });
    state.lastMessage = { main: '🛡️ ¡Escudo de Energía!', sub: `${state.playerNames[victimPawn.color]} evitó la captura`, type: 'ability' };
    return;
  }

  victimPawn.state = 'base';
  victimPawn.pathIndex = victimPawn.index;
  victimPawn.finished = false;
  victimPawn.originPortalId = null;
  state.grantExtraTurn = true;

  if (state.stats?.[capturerPawn.color]) state.stats[capturerPawn.color].captures++;
  if (state.stats?.[victimPawn.color]) state.stats[victimPawn.color].deaths++;
  registerCaptureScoring(state, capturerPawn.color, victimPawn.color);
  updatePlayerProgressLevel(state, victimPawn.color, events);

  events.push({
    type: 'capture',
    capturerColor: capturerPawn.color,
    victimColor: victimPawn.color,
    victimPawnId: victimPawn.id,
  });
  state.lastMessage = { main: '💥 ¡Te comí!', sub: `${state.playerNames[capturerPawn.color]} capturó a ${state.playerNames[victimPawn.color]}`, type: 'capture' };
}

function checkCapture(state, movedPawn, events) {
  if (movedPawn.state !== 'general') return;
  const others = state.pawns.filter(
    (p) => p.id !== movedPawn.id && p.state === 'general' && p.pathIndex === movedPawn.pathIndex
  );
  if (others.length !== 1) return;
  const victim = others[0];
  if (victim.color === movedPawn.color) return;
  if (victim.pathIndex === state.startPoints[victim.color] || victim.pathIndex === state.entryPoints[victim.color]) {
    return;
  }
  executeCapture(state, movedPawn, victim, events);
}

function checkCaptureInNexus(state, movedPawn, events) {
  const others = state.pawns.filter(
    (p) => p.id !== movedPawn.id && (p.state === 'portal' || p.state === 'portal-nexus')
  );
  if (others.length >= 2 || others.some((p) => p.color === movedPawn.color)) return;
  if (others.length === 1 && others[0].color !== movedPawn.color) {
    executeCapture(state, movedPawn, others[0], events);
  }
}

function finalizeMatchVictory(state, winnerColor, events) {
  state.winner = winnerColor;

  // Banquete del Ganador (Codicia): suma al ganador (y resta a cada enemigo) todas las fichas enemigas activas en el tablero
  if (state.modes.codicia && !state.winnersFeastApplied) {
    state.winnersFeastApplied = true;
    const victims = state.pawns.filter(
      (p) => p.color !== winnerColor && p.state !== 'base' && !p.finished && p.state !== 'finished'
    );
    for (const v of victims) {
      registerCaptureScoring(state, winnerColor, v.color, false);
    }
  }

  state.isSplittingMove = false;
  state.splitMoves = [];
  state.firstPawnMovedInSplit = null;
  state.pendingDecision = null;
  state.movablePawnIds = [];
  state.movablePawnHints = {};
  state.phase = 'finished';
  state.lastMessage = { main: `👑 ¡${state.playerNames[winnerColor]} GANA!`, sub: '¡La victoria es tuya!', type: 'goal' };
  events.push({ type: 'winner', winner: winnerColor });
}

function checkWinCondition(state, events) {
  if (state.winner) {
    finalizeMatchVictory(state, state.winner, events);
    return;
  }
  const color = getCurrentPlayerColor(state);
  const finishedCount = state.pawns.filter((p) => p.color === color && p.finished).length;
  if (finishedCount === state.numPawnsPerPlayer) {
    finalizeMatchVictory(state, color, events);
  }
}

function finishMoveAndProceed(state, pawn, events) {
  updatePlayerProgressLevel(state, pawn.color, events);

  // Si ya hay ganador (p. ej. por Dominación en este sub-movimiento o por Lanzador de Ataques), cerrar partida de inmediato
  if (state.winner) {
    checkWinCondition(state, events);
    return;
  }

  if (state.isSplittingMove) {
    state.firstPawnMovedInSplit = pawn.id;
    state.splitMoves.shift();
    if (state.splitMoves.length > 0) {
      setMovablePhase(state, state.splitMoves[0], state.originalRoll, true, events);
      return;
    } else {
      state.isSplittingMove = false;
      state.firstPawnMovedInSplit = null;
    }
  }

  checkWinCondition(state, events);
  if (!state.winner) {
    advanceTurn(state, state.grantExtraTurn, events);
  }
}

function recordLastMovedPawn(state, pawn) {
  state.lastMovedPawnId = pawn.id;
  if (!state.lastMovedPawnByColor) state.lastMovedPawnByColor = {};
  state.lastMovedPawnByColor[pawn.color] = pawn.id;
}

function executeFinalPathMove(state, pawn, steps, enteringFromGeneral, events) {
  // Simulación unificada 100% consistente con simulatePawnSteps
  const startDummy = enteringFromGeneral
    ? { ...pawn, state: 'general', pathIndex: state.entryPoints[pawn.color] }
    : pawn;
  const { newPawn, pathSteps } = simulatePawnSteps(state, startDummy, steps);

  pawn.state = newPawn.state;
  pawn.pathIndex = newPawn.pathIndex;
  pawn.finished = Boolean(newPawn.finished);

  if (pawn.finished) {
    events.push({ type: 'pawn_finished', color: pawn.color, pawnId: pawn.id });
    state.lastMessage = { main: '🏆 ¡A la Meta!', sub: `${state.playerNames[pawn.color]} coronó una ficha`, type: 'goal' };
  }

  if (state.stats?.[pawn.color]) state.stats[pawn.color].stepsMoved += pathSteps.length;
  events.push({ type: 'pawn_moved', pawnId: pawn.id, color: pawn.color, steps: pathSteps });

  if (pawn.state === 'general' && !pawn.finished) {
    const attacked = applyReactiveAbilities(state, pawn, events);
    if (!attacked) checkCapture(state, pawn, events);
  }

  finishMoveAndProceed(state, pawn, events);
}

function handleGoalEntryOpportunity(state, pawn, remainingSteps, events) {
  const entryDummy = { ...pawn, state: 'general', pathIndex: state.entryPoints[pawn.color] };
  const enterSim = simulatePawnSteps(state, entryDummy, remainingSteps);
  const canEnter = isStepSequenceLegal(state, pawn, enterSim.pathSteps, enterSim.newPawn);

  const circleSim = simulateGeneralCircleOnly(state, entryDummy, remainingSteps);
  const canCircle = isStepSequenceLegal(state, pawn, circleSim.pathSteps, circleSim.newPawn);

  if (state.playerIsNpc[pawn.color]) {
    if (canEnter) {
      pawn.state = 'final';
      executeFinalPathMove(state, pawn, remainingSteps, true, events);
      return;
    }
    if (canCircle) {
      executeCircleStepsFromEntry(state, pawn, remainingSteps, events);
      return;
    }
    finishMoveAndProceed(state, pawn, events);
    return;
  }

  // Humano: si ambas opciones son legales, mostrar modal decision_entry; si solo una es legal, ejecutar esa sin arriesgar romper barricada
  if (canEnter && canCircle) {
    state.phase = 'decision_entry';
    state.movablePawnIds = [];
    state.pendingDecision = {
      type: 'entry',
      pawnId: pawn.id,
      remainingSteps,
    };
    events.push({ type: 'decision_required', color: pawn.color, decision: state.pendingDecision });
    return;
  }

  if (canEnter) {
    pawn.state = 'final';
    executeFinalPathMove(state, pawn, remainingSteps, true, events);
    return;
  }

  if (canCircle) {
    executeCircleStepsFromEntry(state, pawn, remainingSteps, events);
    return;
  }

  finishMoveAndProceed(state, pawn, events);
}

function executeCircleStepsFromEntry(state, pawn, remainingSteps, events) {
  const pathLength = BOARD_MAP.generalPath.length;
  const pathSteps = [];
  let cur = pawn.pathIndex;
  for (let i = 1; i <= remainingSteps; i++) {
    cur = (cur + 1) % pathLength;
    pathSteps.push({ state: 'general', pathIndex: cur });
    pawn.pathIndex = cur;
  }
  if (state.stats?.[pawn.color]) state.stats[pawn.color].stepsMoved += pathSteps.length;
  events.push({ type: 'pawn_moved', pawnId: pawn.id, color: pawn.color, steps: pathSteps });
  const attacked = applyReactiveAbilities(state, pawn, events);
  if (!attacked && !pawn.finished) checkCapture(state, pawn, events);
  finishMoveAndProceed(state, pawn, events);
}

function executeNormalPawnMove(state, pawn, numeroDado, events) {
  recordLastMovedPawn(state, pawn);

  if (pawn.state === 'base') {
    const ability = state.playerAbilities[pawn.color];
    const usedSummoner =
      state.modes.epic &&
      ability?.name === 'Invocador Maestro' &&
      state.originalRoll === 3 &&
      hasUses(ability) &&
      state.playerState[pawn.color]?.firstSummoned;

    if (usedSummoner) {
      consumeUse(ability);
      events.push({ type: 'ability_triggered', color: pawn.color, ability: 'Invocador Maestro' });
    }

    pawn.state = 'general';
    pawn.pathIndex = state.startPoints[pawn.color];
    pawn.originPortalId = null;
    state.playerState[pawn.color].firstSummoned = true;
    events.push({
      type: 'pawn_moved',
      pawnId: pawn.id,
      color: pawn.color,
      steps: [{ state: 'general', pathIndex: pawn.pathIndex }],
      summoned: true,
    });
    const attacked = applyReactiveAbilities(state, pawn, events);
    if (!attacked) checkCapture(state, pawn, events);
    finishMoveAndProceed(state, pawn, events);
    return;
  }

  if (pawn.state === 'final') {
    executeFinalPathMove(state, pawn, numeroDado, false, events);
    return;
  }

  if (pawn.state === 'general') {
    const pathLength = BOARD_MAP.generalPath.length;
    const entryPoint = state.entryPoints[pawn.color];
    let cur = pawn.pathIndex;
    const pathSteps = [];

    // Si la ficha YA estaba parada exactamente en su casilla de entrada a la meta (◆),
    // permitir entrar a meta (tanto en movimiento normal como en movimiento dividido Maestro Estratégico)
    if (cur === entryPoint && numeroDado > 0) {
      handleGoalEntryOpportunity(state, pawn, numeroDado, events);
      return;
    }

    for (let i = 1; i <= numeroDado; i++) {
      const next = (cur + 1) % pathLength;
      pathSteps.push({ state: 'general', pathIndex: next });
      cur = next;
      pawn.pathIndex = cur;

      if (cur === entryPoint) {
        const remainingSteps = numeroDado - i;
        if (remainingSteps === 0) break;

        if (state.stats?.[pawn.color]) state.stats[pawn.color].stepsMoved += pathSteps.length;
        events.push({ type: 'pawn_moved', pawnId: pawn.id, color: pawn.color, steps: pathSteps });
        handleGoalEntryOpportunity(state, pawn, remainingSteps, events);
        return;
      }
    }

    if (state.stats?.[pawn.color]) state.stats[pawn.color].stepsMoved += pathSteps.length;
    events.push({ type: 'pawn_moved', pawnId: pawn.id, color: pawn.color, steps: pathSteps });
    const attacked = applyReactiveAbilities(state, pawn, events);
    if (!attacked && !pawn.finished) checkCapture(state, pawn, events);
    finishMoveAndProceed(state, pawn, events);
  }
}

export function selectPawn(state, pawnId) {
  const events = [];
  if (state.phase !== 'selecting_pawn') {
    return { state, events, error: 'No es momento de elegir ficha' };
  }
  if (!state.movablePawnIds.includes(pawnId)) {
    return { state, events, error: 'Esa ficha no se puede mover' };
  }

  const pawn = state.pawns.find((p) => p.id === pawnId);
  const color = pawn.color;
  const ability = state.playerAbilities[color];

  state.movablePawnIds = [];
  state.movablePawnHints = {};

  // Salir del Nexo
  if (pawn.state === 'portal-nexus') {
    const endPortalId = BOARD_MAP.portalLinks[pawn.originPortalId];
    const endIdx = BOARD_MAP.generalPath.findIndex((c) => c.isPortal === endPortalId);
    pawn.originPortalId = null;
    pawn.state = 'general';
    pawn.pathIndex = endIdx >= 0 ? endIdx : state.startPoints[color];
    recordLastMovedPawn(state, pawn);
    events.push({ type: 'portal_exit', pawnId: pawn.id, color, pathIndex: pawn.pathIndex });
    state.lastMessage = { main: '🌀 ¡Salida del Nexo!', sub: `${state.playerNames[color]} cruzó el portal`, type: 'portal' };

    const attacked = applyReactiveAbilities(state, pawn, events);
    if (!attacked) checkCapture(state, pawn, events);
    finishMoveAndProceed(state, pawn, events);
    return { state, events };
  }

  // ¿Está en un portal? (Solo si NO es sub-movimiento dividido y el Nexo tiene espacio < 3)
  if (pawn.state === 'general' && !state.isSplittingMove && !isNexusFull(state)) {
    const sq = BOARD_MAP.generalPath[pawn.pathIndex];
    const canUsePortalAbility = state.modes.epic && ability?.name === 'El Loco de los Portales' && hasUses(ability);
    const naturalPortal = state.originalRoll === 1 || state.originalRoll === 6;

    if (sq?.isPortal && (naturalPortal || canUsePortalAbility)) {
      const sim = simulatePawnSteps(state, pawn, state.diceRoll);
      let normalLegal = isStepSequenceLegal(state, pawn, sim.pathSteps, sim.newPawn);
      if (!normalLegal && !state.playerIsNpc[color]) {
        const entryPoint = state.entryPoints[color];
        const crossesEntry =
          pawn.pathIndex === entryPoint || sim.pathSteps.some((st) => st.state === 'final');
        if (crossesEntry) {
          const circleSim = simulateGeneralCircleOnly(state, pawn, state.diceRoll);
          normalLegal = isStepSequenceLegal(state, pawn, circleSim.pathSteps, circleSim.newPawn);
        }
      }

      if (state.playerIsNpc[color]) {
        if (shouldNpcUsePortal(state, pawn, normalLegal, state.diceRoll)) {
          return enterPortal(state, pawn, !naturalPortal, events);
        }
        executeNormalPawnMove(state, pawn, state.diceRoll, events);
        return { state, events };
      }
      if (!normalLegal) {
        return enterPortal(state, pawn, !naturalPortal, events);
      }
      state.phase = 'decision_portal';
      state.pendingDecision = {
        type: 'portal',
        pawnId: pawn.id,
        useAbility: !naturalPortal && canUsePortalAbility,
        numeroDado: state.diceRoll,
      };
      events.push({ type: 'decision_required', color, decision: state.pendingDecision });
      return { state, events };
    }
  }

  executeNormalPawnMove(state, pawn, state.diceRoll, events);
  return { state, events };
}

function enterPortal(state, pawn, useAbility, events) {
  if (isNexusFull(state)) {
    events.push({ type: 'nexus_full', color: pawn.color });
    state.lastMessage = { main: '¡Nexo Lleno!', sub: 'El portal está lleno; avanzando por el tablero', type: 'penalty' };
    const sim = simulatePawnSteps(state, pawn, state.diceRoll);
    if (isStepSequenceLegal(state, pawn, sim.pathSteps, sim.newPawn)) {
      executeNormalPawnMove(state, pawn, state.diceRoll, events);
    } else {
      setMovablePhase(state, state.diceRoll, state.originalRoll, state.isSplittingMove, events);
    }
    return { state, events };
  }

  if (useAbility) {
    consumeUse(state.playerAbilities[pawn.color]);
    events.push({ type: 'ability_triggered', color: pawn.color, ability: 'El Loco de los Portales' });
  }

  const startSq = BOARD_MAP.generalPath[pawn.pathIndex];
  pawn.state = 'portal-nexus';
  pawn.pathIndex = -1;
  pawn.originPortalId = startSq.isPortal;
  recordLastMovedPawn(state, pawn);
  if (state.stats?.[pawn.color]) state.stats[pawn.color].portalsUsed++;

  events.push({ type: 'portal_enter', pawnId: pawn.id, color: pawn.color });
  state.lastMessage = { main: '🌀 ¡Al Nexo Central!', sub: `${state.playerNames[pawn.color]} entró al portal`, type: 'portal' };

  checkCaptureInNexus(state, pawn, events);
  finishMoveAndProceed(state, pawn, events);
  return { state, events };
}

export function resolvePortalDecision(state, usePortal) {
  const events = [];
  if (state.phase !== 'decision_portal' || !state.pendingDecision) {
    return { state, events, error: 'No hay decisión de portal pendiente' };
  }
  const { pawnId, useAbility, numeroDado } = state.pendingDecision;
  state.pendingDecision = null;
  const pawn = state.pawns.find((p) => p.id === pawnId);
  if (!pawn) return { state, events, error: 'Ficha no encontrada' };

  if (usePortal) {
    return enterPortal(state, pawn, useAbility, events);
  }
  executeNormalPawnMove(state, pawn, numeroDado, events);
  return { state, events };
}

export function resolveEntryDecision(state, enterMeta) {
  const events = [];
  if (state.phase !== 'decision_entry' || !state.pendingDecision) {
    return { state, events, error: 'No hay decisión de meta pendiente' };
  }
  const { pawnId, remainingSteps } = state.pendingDecision;
  state.pendingDecision = null;
  const pawn = state.pawns.find((p) => p.id === pawnId);
  if (!pawn) return { state, events, error: 'Ficha no encontrada' };

  if (enterMeta) {
    const entryDummy = { ...pawn, state: 'general', pathIndex: state.entryPoints[pawn.color] };
    const enterSim = simulatePawnSteps(state, entryDummy, remainingSteps);
    if (isStepSequenceLegal(state, pawn, enterSim.pathSteps, enterSim.newPawn)) {
      pawn.state = 'final';
      executeFinalPathMove(state, pawn, remainingSteps, true, events);
      return { state, events };
    }
  }

  const circleSim = simulateGeneralCircleOnly(state, pawn, remainingSteps);
  if (isStepSequenceLegal(state, pawn, circleSim.pathSteps, circleSim.newPawn)) {
    executeCircleStepsFromEntry(state, pawn, remainingSteps, events);
  } else {
    pawn.state = 'final';
    executeFinalPathMove(state, pawn, remainingSteps, true, events);
  }
  return { state, events };
}

export function forceEndTurn(state) {
  const events = [];
  advanceTurn(state, false, events);
  return { state, events };
}

// --- IA DEL NPC ---
function getPortalProgressDelta(state, pawn) {
  if (pawn.state !== 'general') return -Infinity;
  const sq = BOARD_MAP.generalPath[pawn.pathIndex];
  if (!sq?.isPortal) return -Infinity;
  const endPortalId = BOARD_MAP.portalLinks[sq.isPortal];
  const endIdx = BOARD_MAP.generalPath.findIndex((c) => c.isPortal === endPortalId);
  if (endIdx < 0) return -Infinity;
  const currentProgress = getPawnProgressSteps(state, pawn);
  const exitProgress = getPawnProgressSteps(state, { ...pawn, state: 'general', pathIndex: endIdx });
  return exitProgress - currentProgress;
}

function shouldNpcUsePortal(state, pawn, normalLegal, moveAmount = state.diceRoll) {
  if (!normalLegal) return true; // Solo si está bloqueada por barricada
  // Si el avance normal permite entrar al camino final o coronar la meta, priorizar meta
  const sim = simulatePawnSteps(state, pawn, moveAmount);
  if (sim.newPawn.finished || sim.newPawn.state === 'final') return false;
  // Un portal cuesta 2 turnos (entrar y salir del Nexo); solo conviene si avanza significativamente hacia la meta
  // En el tablero simétrico: portales hacia adelante dan +28 pasos; de regreso dan -28 pasos
  const delta = getPortalProgressDelta(state, pawn);
  return delta > moveAmount + 6;
}

function canPawnCaptureOrFinishWithSteps(state, pawn, steps) {
  if (pawn.state !== 'general' && pawn.state !== 'final') return { capture: false, finish: false };
  const dest = calculateNewPawnPosition(state, pawn, steps);
  if (dest.finished) return { capture: false, finish: true };
  if (dest.state === 'general') {
    const enemy = state.pawns.find(
      (p) =>
        p.color !== pawn.color &&
        p.state === 'general' &&
        p.pathIndex === dest.pathIndex &&
        dest.pathIndex !== state.startPoints[p.color] &&
        dest.pathIndex !== state.entryPoints[p.color]
    );
    if (enemy) return { capture: true, finish: false };
  }
  return { capture: false, finish: false };
}

function shouldNpcSplitMove(state, color, normalMove, splitStep, splitMovable) {
  // Si alguna ficha puede capturar o coronar meta con el sub-movimiento dividido, dividir es tácticamente superior
  for (const pawn of splitMovable) {
    const { capture, finish } = canPawnCaptureOrFinishWithSteps(state, pawn, splitStep);
    if (capture || finish) return true;
  }
  // Si el movimiento normal permite sacar de base, salir del nexo, capturar o coronar, preferir movimiento normal
  const normalMovable = findMovablePawns(state, normalMove, color, state.originalRoll, false);
  for (const pawn of normalMovable) {
    if (pawn.state === 'base' || pawn.state === 'portal-nexus') return false;
    const { capture, finish } = canPawnCaptureOrFinishWithSteps(state, pawn, normalMove);
    if (capture || finish) return false;
  }
  // Con 2+ fichas activas en tablero y sin oportunidad especial del movimiento completo, dividir para avanzar en escuadra
  return true;
}

export function chooseNpcPawnId(state) {
  if (state.phase !== 'selecting_pawn' || state.movablePawnIds.length === 0) return null;
  const color = getCurrentPlayerColor(state);
  const movable = state.movablePawnIds.map((id) => state.pawns.find((p) => p.id === id)).filter(Boolean);
  const moveAmount = state.diceRoll;
  const ability = state.playerAbilities?.[color];
  const nexusFull = isNexusFull(state);

  const meta = movable.map((pawn) => {
    const sim =
      pawn.state === 'general' || pawn.state === 'final'
        ? simulatePawnSteps(state, pawn, moveAmount)
        : null;
    const normalLegal = sim ? isStepSequenceLegal(state, pawn, sim.pathSteps, sim.newPawn) : false;
    const sq = pawn.state === 'general' ? BOARD_MAP.generalPath[pawn.pathIndex] : null;
    const canEnterPortal =
      pawn.state === 'general' &&
      !state.isSplittingMove &&
      !nexusFull &&
      Boolean(sq?.isPortal) &&
      (state.originalRoll === 1 ||
        state.originalRoll === 6 ||
        (state.modes.epic && ability?.name === 'El Loco de los Portales' && hasUses(ability)));
    const delta = canEnterPortal ? getPortalProgressDelta(state, pawn) : -Infinity;
    const forcedBackPortal = canEnterPortal && !normalLegal && delta <= 0;
    const beneficialPortal = canEnterPortal && shouldNpcUsePortal(state, pawn, normalLegal, moveAmount) && delta > moveAmount + 6;
    return { pawn, sim, normalLegal, forcedBackPortal, beneficialPortal };
  });

  // 1. Entrar a meta exacta
  for (const item of meta) {
    if (item.normalLegal && item.sim?.newPawn?.finished) return item.pawn.id;
  }
  // 2. Captura
  for (const item of meta) {
    const { pawn, sim, normalLegal } = item;
    if (pawn.state === 'general' && normalLegal && sim?.newPawn?.state === 'general') {
      const destIdx = sim.newPawn.pathIndex;
      const enemy = state.pawns.find(
        (p) =>
          p.color !== color &&
          p.state === 'general' &&
          p.pathIndex === destIdx &&
          destIdx !== state.startPoints[p.color] &&
          destIdx !== state.entryPoints[p.color]
      );
      if (enemy) return pawn.id;
    }
  }
  // 3. Entrar al camino final rumbo a la meta
  for (const item of meta) {
    if (item.pawn.state === 'general' && item.normalLegal && item.sim?.newPawn?.state === 'final') {
      return item.pawn.id;
    }
  }
  // 4. Tomar portal que acerque significativamente a la meta (nunca de regreso)
  const portalItem = meta.find((m) => m.beneficialPortal);
  if (portalItem) return portalItem.pawn.id;
  // 5. Salir del nexo
  const inNexus = meta.find((m) => m.pawn.state === 'portal-nexus');
  if (inNexus) return inNexus.pawn.id;
  // 6. Salir de base
  const inBase = meta.find((m) => m.pawn.state === 'base');
  if (inBase) return inBase.pawn.id;
  // 7. Avanzar la ficha más adelantada (evitando portales forzados hacia atrás salvo que sea la única jugada)
  const preferred = meta.filter((m) => !m.forcedBackPortal);
  const candidates = preferred.length > 0 ? preferred : meta;
  candidates.sort((a, b) => getPawnProgressSteps(state, b.pawn) - getPawnProgressSteps(state, a.pawn));
  return candidates[0].pawn.id;
}
