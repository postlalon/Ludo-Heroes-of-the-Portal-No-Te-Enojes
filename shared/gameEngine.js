import { BOARD_MAP, EPIC_ABILITIES, PLAYER_COLORS, getPawnCoords } from './boardData.js';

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
    playerModels[color] = {
      modelId: cfgModel.modelId || 'classic',
      paintStyle: cfgModel.paintStyle || 'miniature',
      perPawn: Array.isArray(cfgModel.perPawn) ? cfgModel.perPawn.slice(0, 5) : null,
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

export function calculateNewPawnPosition(state, pawnToMove, numeroDado) {
  const newPawn = { ...pawnToMove };
  if (newPawn.state === 'base') {
    newPawn.state = 'general';
    newPawn.pathIndex = state.startPoints[newPawn.color];
  } else if (newPawn.state === 'general') {
    const entryPoint = state.entryPoints[newPawn.color];
    const currentIdx = newPawn.pathIndex;
    const pathLength = BOARD_MAP.generalPath.length;
    const stepsToEntry = entryPoint >= currentIdx ? entryPoint - currentIdx : pathLength - currentIdx + entryPoint;
    if (numeroDado > stepsToEntry) {
      newPawn.state = 'final';
      newPawn.pathIndex = numeroDado - stepsToEntry - 1;
    } else {
      newPawn.pathIndex = (currentIdx + numeroDado) % pathLength;
    }
  } else if (newPawn.state === 'final') {
    const finalPathLength = BOARD_MAP.finalPaths[newPawn.color].length;
    const goalIndex = finalPathLength - 1;
    const newRawIndex = newPawn.pathIndex + numeroDado;

    if (newRawIndex === goalIndex) {
      newPawn.state = 'finished';
      newPawn.finished = true;
      newPawn.pathIndex = goalIndex;
    } else if (newRawIndex > goalIndex) {
      const level = state.playerLevels[newPawn.color] || 0;
      if (state.modes.progreso && level >= 3) {
        newPawn.state = 'finished';
        newPawn.finished = true;
        newPawn.pathIndex = goalIndex;
      } else {
        const overshoot = newRawIndex - goalIndex;
        newPawn.pathIndex = goalIndex - overshoot;
      }
    } else {
      newPawn.pathIndex = newRawIndex;
    }
  }
  return newPawn;
}

export function findMovablePawns(state, numeroDado, playerColor, originalRoll, isSplit = false) {
  const movablePawns = [];
  const playerAbility = state.playerAbilities[playerColor] || {};
  const pawnsToConsider = state.pawns.filter((p) => p.color === playerColor && !p.finished && p.state !== 'finished');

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
      if (originalRoll === 1 || originalRoll === 6) {
        movablePawns.push(pawn);
      }
    } else if (pawn.state !== 'portal') {
      let isPathBlocked = false;
      if (pawn.state === 'general') {
        for (let i = 1; i < numeroDado; i++) {
          const checkIndex = (pawn.pathIndex + i) % BOARD_MAP.generalPath.length;
          const pawnsOnSquare = state.pawns.filter((p) => p.state === 'general' && p.pathIndex === checkIndex);
          if (pawnsOnSquare.length >= 3) {
            isPathBlocked = true;
            break;
          }
        }
      }

      if (!isPathBlocked) {
        const newPos = calculateNewPawnPosition(state, pawn, numeroDado);
        if (newPos.state !== 'finished') {
          let pawnsOnDestination = [];
          if (newPos.state === 'general') {
            pawnsOnDestination = state.pawns.filter((p) => p.state === 'general' && p.pathIndex === newPos.pathIndex);
          } else if (newPos.state === 'final') {
            pawnsOnDestination = state.pawns.filter(
              (p) => p.state === 'final' && p.color === newPos.color && p.pathIndex === newPos.pathIndex
            );
          }
          if (pawnsOnDestination.length < 3) {
            movablePawns.push(pawn);
          }
        } else {
          movablePawns.push(pawn);
        }
      }
    }
  }

  return movablePawns;
}

function buildPawnHints(state, movablePawns, numeroDado) {
  const hints = {};
  for (const pawn of movablePawns) {
    const label = `Ficha #${pawn.index + 1}`;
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
      } else {
        detail = `Camino final (casilla ${pawn.pathIndex + 1} → ${dest.pathIndex + 1})`;
        tag = 'Meta';
        actionType = 'move';
      }
    } else if (pawn.state === 'general') {
      const sq = BOARD_MAP.generalPath[pawn.pathIndex];
      const dest = calculateNewPawnPosition(state, pawn, numeroDado);
      destCoords = getPawnCoords(dest);

      const ability = state.playerAbilities[pawn.color];
      const canPortal =
        sq?.isPortal &&
        (state.originalRoll === 1 ||
          state.originalRoll === 6 ||
          (state.modes.epic && ability?.name === 'El Loco de los Portales' && hasUses(ability)));

      if (canPortal) {
        detail = 'En Portal — puedes entrar al Nexo o avanzar';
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
    if (state.lastMovedPawnId) {
      const pawnToReturn = state.pawns.find((p) => p.id === state.lastMovedPawnId);
      if (pawnToReturn && pawnToReturn.state !== 'base' && !pawnToReturn.finished) {
        pawnToReturn.state = 'base';
        pawnToReturn.pathIndex = pawnToReturn.index;
        pawnToReturn.finished = false;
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

  // Maestro Estratégico (solo humanos; NPCs eligen normal o split)
  const activePawns = state.pawns.filter(
    (p) => p.color === color && (p.state === 'general' || p.state === 'final' || p.state === 'portal-nexus')
  ).length;
  const canUseStrategic =
    state.modes.epic &&
    ability?.name === 'Maestro Estratégico' &&
    activePawns >= 2 &&
    finalRoll % 2 === 0 &&
    !state.playerIsNpc[color];

  if (canUseStrategic) {
    const move1 = Math.floor(finalRoll / 2);
    const move2 = finalRoll - move1;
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
  state.lastMessage = { main: '🛡️ Escudo Activado', sub: `Ficha #${pawn.index + 1} protegida`, type: 'ability' };
  return { state, events };
}

function registerCaptureScoring(state, capturerColor, victimColor) {
  if (state.modes.codicia) {
    state.captureLog[capturerColor][victimColor] = (state.captureLog[capturerColor][victimColor] || 0) + 1;
    state.debts[victimColor][capturerColor] = (state.debts[victimColor][capturerColor] || 0) + state.pawnValue;
    // Suma al capturador y resta a la víctima (balance neto real de Codicia)
    state.earnings[capturerColor] = (state.earnings[capturerColor] || 0) + state.pawnValue;
    state.earnings[victimColor] = (state.earnings[victimColor] || 0) - state.pawnValue;
  }
  if (state.modes.dominacion) {
    state.scores.dominacion[capturerColor] = (state.scores.dominacion[capturerColor] || 0) + 1;
    const target = state.dominacionTarget || 11;
    if (state.scores.dominacion[capturerColor] >= target) {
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
      state.grantExtraTurn = true;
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

function checkWinCondition(state, events) {
  if (state.winner) {
    state.phase = 'finished';
    events.push({ type: 'winner', winner: state.winner });
    return;
  }
  const color = getCurrentPlayerColor(state);
  const finishedCount = state.pawns.filter((p) => p.color === color && p.finished).length;
  if (finishedCount === state.numPawnsPerPlayer) {
    state.winner = color;

    // Winner's Feast: suma al ganador (y resta a cada enemigo) todas las fichas enemigas activas dentro del juego (sin incluir las de base ni las ya terminadas)
    if (state.modes.codicia || state.modes.dominacion) {
      const victims = state.pawns.filter(
        (p) => p.color !== color && p.state !== 'base' && !p.finished && p.state !== 'finished'
      );
      for (const v of victims) {
        registerCaptureScoring(state, color, v.color);
      }
    }
    state.phase = 'finished';
    state.lastMessage = { main: `👑 ¡${state.playerNames[color]} GANA!`, sub: '¡La victoria es tuya!', type: 'goal' };
    events.push({ type: 'winner', winner: color });
  }
}

function finishMoveAndProceed(state, pawn, events) {
  updatePlayerProgressLevel(state, pawn.color, events);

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

function executeFinalPathMove(state, pawn, steps, enteringFromGeneral, events) {
  const finalPath = BOARD_MAP.finalPaths[pawn.color];
  const goalIndex = finalPath.length - 1;
  const level = state.playerLevels[pawn.color] || 0;
  const noRebound = state.modes.progreso && level >= 3;
  const pathSteps = [];

  if (enteringFromGeneral) {
    const targetIndex = steps - 1;
    if (targetIndex > goalIndex && !noRebound) {
      const overshoot = targetIndex - goalIndex;
      const finalPosIndex = goalIndex - overshoot;
      for (let i = 0; i <= goalIndex; i++) pathSteps.push({ state: 'final', pathIndex: i });
      if (finalPosIndex < 0) {
        const entryPointIndex = state.entryPoints[pawn.color];
        for (let i = goalIndex - 1; i >= 0; i--) pathSteps.push({ state: 'final', pathIndex: i });
        pathSteps.push({ state: 'general', pathIndex: entryPointIndex });
        const stepsBack = Math.abs(finalPosIndex) - 1;
        let cur = entryPointIndex;
        for (let i = 0; i <= stepsBack; i++) {
          cur = (entryPointIndex - (i + 1) + BOARD_MAP.generalPath.length) % BOARD_MAP.generalPath.length;
          pathSteps.push({ state: 'general', pathIndex: cur });
        }
        pawn.state = 'general';
        pawn.pathIndex = cur;
      } else {
        for (let i = goalIndex - 1; i >= finalPosIndex; i--) pathSteps.push({ state: 'final', pathIndex: i });
        pawn.state = 'final';
        pawn.pathIndex = finalPosIndex;
      }
    } else {
      const clamped = Math.min(targetIndex, goalIndex);
      for (let i = 0; i <= clamped; i++) pathSteps.push({ state: 'final', pathIndex: i });
      pawn.state = clamped === goalIndex ? 'finished' : 'final';
      pawn.pathIndex = clamped;
      if (clamped === goalIndex) {
        pawn.finished = true;
        events.push({ type: 'pawn_finished', color: pawn.color, pawnId: pawn.id });
        state.lastMessage = { main: '🏆 ¡A la Meta!', sub: `${state.playerNames[pawn.color]} coronó una ficha`, type: 'goal' };
      }
    }
  } else {
    let cur = pawn.pathIndex;
    let dir = 1;
    let kickedOut = false;
    let kickedIdx = 0;

    for (let i = 1; i <= steps; i++) {
      let next = cur + dir;
      if (next > goalIndex) {
        if (noRebound) {
          cur = goalIndex;
          pathSteps.push({ state: 'final', pathIndex: goalIndex });
          break;
        } else {
          dir = -1;
          next = goalIndex - 1;
          pathSteps.push({ state: 'final', pathIndex: goalIndex });
          pathSteps.push({ state: 'final', pathIndex: next });
        }
      } else if (next < 0) {
        kickedOut = true;
        const entryPointIndex = state.entryPoints[pawn.color];
        pathSteps.push({ state: 'final', pathIndex: 0 });
        pathSteps.push({ state: 'general', pathIndex: entryPointIndex });
        const remaining = steps - i;
        let gCur = entryPointIndex;
        for (let j = 0; j <= remaining; j++) {
          gCur = (entryPointIndex - (j + 1) + BOARD_MAP.generalPath.length) % BOARD_MAP.generalPath.length;
          pathSteps.push({ state: 'general', pathIndex: gCur });
        }
        kickedIdx = gCur;
        break;
      } else {
        pathSteps.push({ state: 'final', pathIndex: next });
      }
      cur = next;
    }

    if (kickedOut) {
      pawn.state = 'general';
      pawn.pathIndex = kickedIdx;
    } else {
      pawn.pathIndex = cur;
      if (cur === goalIndex) {
        pawn.state = 'finished';
        pawn.finished = true;
        events.push({ type: 'pawn_finished', color: pawn.color, pawnId: pawn.id });
        state.lastMessage = { main: '🏆 ¡A la Meta!', sub: `${state.playerNames[pawn.color]} coronó una ficha`, type: 'goal' };
      }
    }
  }

  if (state.stats?.[pawn.color]) state.stats[pawn.color].stepsMoved += pathSteps.length;
  events.push({ type: 'pawn_moved', pawnId: pawn.id, color: pawn.color, steps: pathSteps });

  if (pawn.state === 'general' && !pawn.finished) {
    const attacked = applyReactiveAbilities(state, pawn, events);
    if (!attacked) checkCapture(state, pawn, events);
  }

  finishMoveAndProceed(state, pawn, events);
}

function executeNormalPawnMove(state, pawn, numeroDado, events) {
  state.lastMovedPawnId = pawn.id;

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

    // BUGFIX: Si la ficha YA estaba parada exactamente en su casilla de entrada a la meta (◆),
    // preguntar ANTES de avanzar por el camino general para que no la obligue a dar otra vuelta.
    if (cur === entryPoint && !state.isSplittingMove && numeroDado > 0) {
      if (state.playerIsNpc[pawn.color]) {
        pawn.state = 'final';
        executeFinalPathMove(state, pawn, numeroDado, true, events);
        return;
      } else {
        state.phase = 'decision_entry';
        state.movablePawnIds = [];
        state.pendingDecision = {
          type: 'entry',
          pawnId: pawn.id,
          remainingSteps: numeroDado,
        };
        events.push({ type: 'decision_required', color: pawn.color, decision: state.pendingDecision });
        return;
      }
    }

    for (let i = 1; i <= numeroDado; i++) {
      const next = (cur + 1) % pathLength;
      pathSteps.push({ state: 'general', pathIndex: next });
      cur = next;
      pawn.pathIndex = cur;

      if (cur === entryPoint && !state.isSplittingMove) {
        const remainingSteps = numeroDado - i;
        if (remainingSteps === 0) break;

        if (state.stats?.[pawn.color]) state.stats[pawn.color].stepsMoved += pathSteps.length;
        events.push({ type: 'pawn_moved', pawnId: pawn.id, color: pawn.color, steps: pathSteps });

        if (state.playerIsNpc[pawn.color]) {
          pawn.state = 'final';
          executeFinalPathMove(state, pawn, remainingSteps, true, events);
          return;
        } else {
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
    state.lastMovedPawnId = pawn.id;
    events.push({ type: 'portal_exit', pawnId: pawn.id, color, pathIndex: pawn.pathIndex });
    state.lastMessage = { main: '🌀 ¡Salida del Nexo!', sub: `${state.playerNames[color]} cruzó el portal`, type: 'portal' };

    const attacked = applyReactiveAbilities(state, pawn, events);
    if (!attacked) checkCapture(state, pawn, events);
    finishMoveAndProceed(state, pawn, events);
    return { state, events };
  }

  // ¿Está en un portal?
  if (pawn.state === 'general') {
    const sq = BOARD_MAP.generalPath[pawn.pathIndex];
    const canUsePortalAbility = state.modes.epic && ability?.name === 'El Loco de los Portales' && hasUses(ability);
    const naturalPortal = state.originalRoll === 1 || state.originalRoll === 6;

    if (sq?.isPortal && (naturalPortal || canUsePortalAbility)) {
      if (state.playerIsNpc[color]) {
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
  const pawnsInNexus = state.pawns.filter((p) => p.state === 'portal' || p.state === 'portal-nexus');
  if (pawnsInNexus.length >= 3) {
    events.push({ type: 'nexus_full', color: pawn.color });
    state.lastMessage = { main: '¡Nexo Lleno!', sub: 'El portal te rechaza, elige otro movimiento', type: 'penalty' };
    setMovablePhase(state, state.diceRoll, state.originalRoll, state.isSplittingMove, events);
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
  state.lastMovedPawnId = pawn.id;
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
    pawn.state = 'final';
    executeFinalPathMove(state, pawn, remainingSteps, true, events);
  } else {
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
  return { state, events };
}

export function forceEndTurn(state) {
  const events = [];
  advanceTurn(state, false, events);
  return { state, events };
}

// --- IA DEL NPC ---
export function chooseNpcPawnId(state) {
  if (state.phase !== 'selecting_pawn' || state.movablePawnIds.length === 0) return null;
  const color = getCurrentPlayerColor(state);
  const movable = state.movablePawnIds.map((id) => state.pawns.find((p) => p.id === id)).filter(Boolean);
  const moveAmount = state.diceRoll;

  // 1. Captura
  for (const pawn of movable) {
    if (pawn.state === 'general') {
      const dest = calculateNewPawnPosition(state, pawn, moveAmount);
      if (dest.state === 'general') {
        const enemy = state.pawns.find(
          (p) =>
            p.color !== color &&
            p.state === 'general' &&
            p.pathIndex === dest.pathIndex &&
            dest.pathIndex !== state.startPoints[p.color] &&
            dest.pathIndex !== state.entryPoints[p.color]
        );
        if (enemy) return pawn.id;
      }
    }
  }
  // 2. Entrar a meta exacta
  for (const pawn of movable) {
    const dest = calculateNewPawnPosition(state, pawn, moveAmount);
    if (dest.finished) return pawn.id;
  }
  // 3. Salir de base
  const inBase = movable.find((p) => p.state === 'base');
  if (inBase) return inBase.id;
  // 4. Salir del nexo
  const inNexus = movable.find((p) => p.state === 'portal-nexus');
  if (inNexus) return inNexus.id;
  // 5. Avanzar la ficha más adelantada
  movable.sort((a, b) => getPawnProgressSteps(state, b) - getPawnProgressSteps(state, a));
  return movable[0].id;
}
