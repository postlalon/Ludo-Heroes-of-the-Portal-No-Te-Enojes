import { BOARD_MAP, COLOR_THEMES, ORIGINAL_ASSETS, getPawnCoords } from '../../shared/boardData.js';

export class Board2DRenderer {
  constructor(container, onPawnSelect, boardSkin = ORIGINAL_ASSETS.boardUrl, showPawnNumbers = false) {
    this.container = container;
    this.onPawnSelect = onPawnSelect;
    this.boardSkin = boardSkin; // URL de imagen (por defecto tablero original) o 'vector'
    this.showPawnNumbers = Boolean(showPawnNumbers);
    this.root = null;
    this.vectorLayer = null;
    this.hintsLayer = null;
    this.pawnsLayer = null;
    this.progressLayer = null;
    this.pawnEls = new Map();
    this.pendingPaths = new Map();
    this.delayedMoves = new Map();
    this.animTimers = new Map();
    this.suckedPawnIds = new Set();
    this.pendingVictorySuctionDelay = null;
    this.suctionRaf = null;
    this.vortexEl = null;
    this.buildBoard();
  }

  queuePath(pawnId, color, steps) {
    if (!pawnId || !Array.isArray(steps) || steps.length <= 1) return;
    this.pendingPaths.set(pawnId, { color, steps: [...steps] });
  }

  delayPawnMove(pawnId, delayMs) {
    if (!pawnId || !(delayMs > 0)) return;
    this.delayedMoves.set(pawnId, delayMs);
  }

  queueVictoryPortalSuction(delayMs = 0) {
    this.pendingVictorySuctionDelay = Math.max(0, Number(delayMs) || 0);
  }

  resetVictorySuction() {
    if (this.suctionRaf) {
      cancelAnimationFrame(this.suctionRaf);
      this.suctionRaf = null;
    }
    if (this.vortexEl) {
      this.vortexEl.remove();
      this.vortexEl = null;
    }
    for (const el of this.pawnEls.values()) {
      el.classList.remove('is-portal-sucked');
      el.style.transform = '';
      el.style.opacity = '';
      el.style.visibility = '';
    }
    this.suckedPawnIds.clear();
    this.pendingVictorySuctionDelay = null;
  }

  startVictoryPortalSuction(state, delayMs = 0) {
    if (!state?.pawns || !this.root) return false;
    const targets = state.pawns.filter(
      (p) => p.color !== state.winner && p.state !== 'base' && !p.finished && p.state !== 'finished'
    );
    if (targets.length === 0) return false;

    const items = [];
    for (const pawn of targets) {
      const el = this.pawnEls.get(pawn.id);
      if (!el) continue;
      this.suckedPawnIds.add(pawn.id);

      const prevTimers = this.animTimers.get(pawn.id);
      if (prevTimers) {
        prevTimers.forEach((t) => clearTimeout(t));
        this.animTimers.delete(pawn.id);
      }

      const startX = parseFloat(el.style.left) || 50;
      const startY = parseFloat(el.style.top) || 50;
      const dx = startX - 50;
      const dy = startY - 50;
      const startR = Math.hypot(dx, dy);
      const startAngle = Math.atan2(dy, dx);
      const staggerMs = Math.min(260, (startR / 50) * 200);

      items.push({
        el,
        startR,
        startAngle,
        startAtOffset: delayMs + staggerMs,
        duration: 1200,
        started: false,
        done: false,
      });
    }

    if (items.length === 0) return false;

    if (!this.vortexEl) {
      const vortex = document.createElement('div');
      vortex.className = 'b2d-victory-vortex';
      this.root.appendChild(vortex);
      this.vortexEl = vortex;
    }

    const startTime = performance.now();
    const tick = (now) => {
      if (!this.root || this.suckedPawnIds.size === 0) {
        this.suctionRaf = null;
        return;
      }
      const totalElapsed = now - startTime;
      if (this.vortexEl && totalElapsed >= delayMs) {
        this.vortexEl.classList.add('active');
      }

      let allDone = true;
      for (const item of items) {
        if (item.done) continue;
        allDone = false;
        const elapsed = totalElapsed - item.startAtOffset;
        if (elapsed < 0) continue;

        if (!item.started) {
          item.started = true;
          item.el.classList.remove('is-hopping', 'is-movable');
          item.el.classList.add('is-portal-sucked');
        }

        const u = Math.min(1, elapsed / item.duration);
        const easeIn = Math.pow(u, 1.85);
        const r = item.startR * (1 - easeIn);
        const theta = item.startAngle + easeIn * Math.PI * 3.0;
        const xPct = 50 + Math.cos(theta) * r;
        const yPct = 50 + Math.sin(theta) * r;
        const scale = Math.max(0.04, 1 - easeIn * 0.96);
        const opacity = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4);

        item.el.style.left = `${xPct.toFixed(2)}%`;
        item.el.style.top = `${yPct.toFixed(2)}%`;
        item.el.style.transform = `translate(-50%, -50%) rotate(${Math.round(u * 720)}deg) scale(${scale.toFixed(3)})`;
        item.el.style.opacity = opacity.toFixed(3);

        if (u >= 1) {
          item.done = true;
          item.el.style.visibility = 'hidden';
        }
      }

      if (allDone) {
        this.suctionRaf = null;
        if (this.vortexEl) {
          this.vortexEl.classList.add('fade-out');
        }
      } else {
        this.suctionRaf = requestAnimationFrame(tick);
      }
    };

    if (this.suctionRaf) cancelAnimationFrame(this.suctionRaf);
    this.suctionRaf = requestAnimationFrame(tick);
    return true;
  }

  setShowPawnNumbers(show) {
    this.showPawnNumbers = Boolean(show);
    if (this.root) {
      this.root.classList.toggle('hide-pawn-numbers', !this.showPawnNumbers);
    }
  }

  setBoardSkin(skin) {
    this.boardSkin = skin || ORIGINAL_ASSETS.boardUrl;
    this.applySkin();
  }

  applySkin() {
    if (!this.root) return;
    const isVector = this.boardSkin === 'vector';
    if (isVector) {
      this.root.style.backgroundImage = '';
      this.root.classList.remove('has-image-skin');
      if (this.vectorLayer) this.vectorLayer.classList.remove('hidden');
    } else {
      this.root.style.backgroundImage = `url("${this.boardSkin}")`;
      this.root.classList.add('has-image-skin');
      if (this.vectorLayer) this.vectorLayer.classList.add('hidden');
    }
  }

  buildBoard() {
    this.container.innerHTML = '';
    const board = document.createElement('div');
    board.className = 'board-2d';
    this.root = board;

    // Capa vectorial opcional (si el usuario cambia al tema Vectorial)
    const vec = document.createElement('div');
    vec.className = 'b2d-vector-layer';
    this.vectorLayer = vec;

    const baseConfigs = [
      { color: 'morado', cls: 'base-tl' },
      { color: 'amarillo', cls: 'base-tr' },
      { color: 'azul', cls: 'base-bl' },
      { color: 'verde', cls: 'base-br' },
    ];
    for (const b of baseConfigs) {
      const theme = COLOR_THEMES[b.color];
      const baseEl = document.createElement('div');
      baseEl.className = `b2d-base ${b.cls}`;
      baseEl.style.setProperty('--c-main', theme.hex);
      baseEl.style.setProperty('--c-light', theme.light);
      baseEl.style.setProperty('--c-glow', theme.glow);
      baseEl.innerHTML = `
        <div class="b2d-base-inner">
          <span class="b2d-base-emblem">${theme.emoji}</span>
          <span class="b2d-base-label">${theme.name}</span>
        </div>
      `;
      vec.appendChild(baseEl);
    }

    const PENTAGRAM_SVG = `<svg viewBox="0 0 100 100" class="wireframe-pentagram" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="3"/><polygon points="50,8 63,38 95,38 69,57 79,88 50,70 21,88 31,57 5,38 37,38" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><polygon points="50,8 79,88 5,38 95,38 21,88" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;

    BOARD_MAP.generalPath.forEach((sq) => {
      const el = document.createElement('div');
      el.className = 'b2d-tile';
      el.style.left = `${sq.x}%`;
      el.style.top = `${sq.y}%`;
      if (sq.isStart) {
        const t = COLOR_THEMES[sq.isStart];
        el.classList.add('tile-start');
        el.style.setProperty('--tile-color', t.hex);
        el.style.setProperty('--tile-light', t.light);
        el.style.setProperty('--tile-glow', t.glow);
        el.innerHTML = `<span class="tile-glow-orb"></span><span class="tile-icon">★</span>`;
      } else if (sq.isEntry) {
        const t = COLOR_THEMES[sq.isEntry];
        el.classList.add('tile-entry');
        el.style.setProperty('--tile-color', t.hex);
        el.style.setProperty('--tile-light', t.light);
        el.style.setProperty('--tile-glow', t.glow);
        el.innerHTML = `<span class="tile-glow-orb"></span><span class="tile-icon">◆</span>`;
      } else if (sq.isPortal) {
        el.classList.add('tile-portal');
        el.innerHTML = PENTAGRAM_SVG;
      }
      vec.appendChild(el);
    });

    Object.entries(BOARD_MAP.finalPaths).forEach(([color, squares]) => {
      const theme = COLOR_THEMES[color];
      squares.forEach((sq, idx) => {
        const el = document.createElement('div');
        el.className = `b2d-tile tile-final ${idx === squares.length - 1 ? 'tile-goal' : ''}`;
        el.style.left = `${sq.x}%`;
        el.style.top = `${sq.y}%`;
        el.style.setProperty('--tile-color', theme.hex);
        el.style.setProperty('--tile-light', theme.light);
        el.style.setProperty('--tile-glow', theme.glow);
        vec.appendChild(el);
      });
    });

    const nexus = document.createElement('div');
    nexus.className = 'b2d-nexus';
    nexus.style.left = `${BOARD_MAP.portalGeneral.x}%`;
    nexus.style.top = `${BOARD_MAP.portalGeneral.y}%`;
    nexus.innerHTML = PENTAGRAM_SVG;
    vec.appendChild(nexus);
    board.appendChild(vec);

    // Capas dinámicas (siempre encima del tablero)
    this.progressLayer = document.createElement('div');
    this.progressLayer.className = 'b2d-layer';
    board.appendChild(this.progressLayer);

    this.hintsLayer = document.createElement('div');
    this.hintsLayer.className = 'b2d-layer';
    board.appendChild(this.hintsLayer);

    this.pawnsLayer = document.createElement('div');
    this.pawnsLayer.className = 'b2d-layer';
    board.appendChild(this.pawnsLayer);

    this.container.appendChild(board);
    this.root.classList.toggle('hide-pawn-numbers', !this.showPawnNumbers);
    this.applySkin();
  }

  renderState(state, canInteract = true) {
    if (!state) return;

    if (!state.winner && (this.suckedPawnIds.size > 0 || this.vortexEl || this.pendingVictorySuctionDelay !== null)) {
      this.resetVictorySuction();
    }

    // Brillo del tablero del color del jugador en turno
    const activeTurnColor = state.playerColors?.[state.currentPlayerIndex];
    const activeTurnTheme = COLOR_THEMES[activeTurnColor] || COLOR_THEMES.amarillo;
    if (this.root) {
      this.root.style.setProperty('--turn-hex', activeTurnTheme.hex);
      this.root.style.setProperty('--turn-light', activeTurnTheme.light);
      this.root.style.setProperty('--turn-glow', activeTurnTheme.glow);
      this.root.classList.add('has-turn-glow');
    }

    this.progressLayer.innerHTML = '';
    if (state.modes?.progreso) {
      state.playerColors.forEach((color) => {
        const startIdx = state.startPoints[color];
        const theme = COLOR_THEMES[color];
        [14, 28, 42].forEach((step, idx) => {
          const target = BOARD_MAP.generalPath[(startIdx + step) % BOARD_MAP.generalPath.length];
          const m = document.createElement('div');
          m.className = 'b2d-progress-marker';
          m.style.left = `${target.x}%`;
          m.style.top = `${target.y}%`;
          m.style.borderColor = theme.hex;
          m.style.color = theme.light;
          m.textContent = `${idx + 1}`;
          this.progressLayer.appendChild(m);
        });
      });
    }

    // Iluminar casillas destino / posibilidades en el tablero (siempre visibles para TV y jugadores)
    if (this.hintsLayer) {
      this.hintsLayer.innerHTML = '';
      if (state.phase === 'selecting_pawn' && state.movablePawnHints) {
        const activeColor = state.playerColors[state.currentPlayerIndex];
        const activeTheme = COLOR_THEMES[activeColor] || COLOR_THEMES.amarillo;
        Object.values(state.movablePawnHints).forEach((hint) => {
          if (!hint?.destCoords) return;
          const marker = document.createElement('div');
          marker.className = `b2d-dest-marker dest-${hint.actionType || 'move'}`;
          marker.style.left = `${hint.destCoords.x}%`;
          marker.style.top = `${hint.destCoords.y}%`;
          marker.style.setProperty('--dest-color', activeTheme.hex);
          marker.style.setProperty('--dest-light', activeTheme.light);
          const badgeText =
            hint.actionType === 'capture'
              ? `⚔️ #${hint.pawnNumber}`
              : hint.actionType === 'goal'
                ? `👑 #${hint.pawnNumber}`
                : `#${hint.pawnNumber}`;
          marker.innerHTML = `<span class="dest-tag">${badgeText}</span>`;
          this.hintsLayer.appendChild(marker);
        });
      }
    }

    const groups = new Map();
    const visiblePawns = state.pawns.filter((p) => !p.finished && p.state !== 'finished');
    for (const p of visiblePawns) {
      const key =
        p.state === 'base'
          ? `base-${p.id}`
          : `${p.state}-${p.state === 'final' ? p.color : ''}-${p.pathIndex}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }

    const activeIds = new Set();
    const movableSet = new Set(canInteract ? state.movablePawnIds || [] : []);

    for (const pawn of visiblePawns) {
      activeIds.add(pawn.id);
      if (this.suckedPawnIds.has(pawn.id)) continue;
      let el = this.pawnEls.get(pawn.id);
      if (!el) {
        const theme = COLOR_THEMES[pawn.color];
        el = document.createElement('button');
        el.type = 'button';
        el.className = `b2d-pawn pawn-${pawn.color}`;
        el.setAttribute('aria-label', `Ficha ${pawn.index + 1} ${theme.name}`);
        el.style.setProperty('--p-color', theme.hex);
        el.style.setProperty('--p-light', theme.light);
        el.style.setProperty('--p-dark', theme.dark);
        el.style.backgroundImage = `url("/assets/pawns/${pawn.color}.png"), url("${theme.pawnImg}")`;
        el.innerHTML = `<span class="pawn-num-badge">${pawn.index + 1}</span>`;
        this.pawnsLayer.appendChild(el);
        this.pawnEls.set(pawn.id, el);
      }

      const coords = getPawnCoords(pawn);
      const key =
        pawn.state === 'base'
          ? `base-${pawn.id}`
          : `${pawn.state}-${pawn.state === 'final' ? pawn.color : ''}-${pawn.pathIndex}`;
      const group = groups.get(key) || [pawn];
      const idxInGroup = group.findIndex((p) => p.id === pawn.id);

      let offsetX = 0;
      let offsetY = 0;
      if (group.length > 1) {
        const angle = (idxInGroup / group.length) * Math.PI * 2;
        const radius = group.length === 2 ? 1.65 : 2.05;
        offsetX = Math.cos(angle) * radius;
        offsetY = Math.sin(angle) * radius;
      }

      const finalLeft = `${coords.x + offsetX}%`;
      const finalTop = `${coords.y + offsetY}%`;
      const queued = this.pendingPaths.get(pawn.id);

      if (queued && queued.steps.length > 1) {
        this.pendingPaths.delete(pawn.id);
        const prevTimers = this.animTimers.get(pawn.id) || [];
        prevTimers.forEach((t) => clearTimeout(t));
        const timers = [];
        const stepMs = 135;

        queued.steps.forEach((step, sIdx) => {
          const isLast = sIdx === queued.steps.length - 1;
          const stepCoords = getPawnCoords({
            color: pawn.color,
            state: step.state,
            pathIndex: step.pathIndex,
            index: pawn.index,
          });
          const tId = setTimeout(() => {
            el.classList.remove('is-hopping');
            void el.offsetWidth;
            el.classList.add('is-hopping');
            el.style.left = isLast ? finalLeft : `${stepCoords.x}%`;
            el.style.top = isLast ? finalTop : `${stepCoords.y}%`;
            if (isLast) {
              setTimeout(() => {
                el.classList.remove('is-hopping');
                this.animTimers.delete(pawn.id);
              }, 140);
            }
          }, sIdx * stepMs);
          timers.push(tId);
        });
        this.animTimers.set(pawn.id, timers);
      } else {
        const prevTimers = this.animTimers.get(pawn.id);
        if (prevTimers) {
          prevTimers.forEach((t) => clearTimeout(t));
          this.animTimers.delete(pawn.id);
        }
        el.classList.remove('is-hopping');
        const delayMs = this.delayedMoves.get(pawn.id) || 0;
        if (delayMs > 0) {
          this.delayedMoves.delete(pawn.id);
          const tId = setTimeout(() => {
            el.style.left = finalLeft;
            el.style.top = finalTop;
            this.animTimers.delete(pawn.id);
          }, delayMs);
          this.animTimers.set(pawn.id, [tId]);
        } else {
          el.style.left = finalLeft;
          el.style.top = finalTop;
        }
      }
      el.classList.toggle('is-movable', movableSet.has(pawn.id));
      el.classList.toggle('is-shielded', state.shieldedPawnId === pawn.id);
      el.classList.toggle('is-stacked', group.length > 1);
      el.disabled = !movableSet.has(pawn.id);
      el.onclick = movableSet.has(pawn.id) ? () => this.onPawnSelect?.(pawn.id) : null;
    }

    for (const [id, el] of this.pawnEls.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.pawnEls.delete(id);
      }
    }

    if (state.winner && this.pendingVictorySuctionDelay !== null && this.suckedPawnIds.size === 0) {
      const delayMs = this.pendingVictorySuctionDelay;
      this.pendingVictorySuctionDelay = null;
      this.startVictoryPortalSuction(state, delayMs);
    }
  }

  destroy() {
    this.resetVictorySuction();
    for (const timers of this.animTimers.values()) {
      timers.forEach((t) => clearTimeout(t));
    }
    this.animTimers.clear();
    this.pendingPaths.clear();
    this.pawnEls.clear();
    this.container.innerHTML = '';
  }
}
