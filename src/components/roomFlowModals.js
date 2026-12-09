import { COLOR_THEMES, EPIC_ABILITIES, PLAYER_COLORS } from '../../shared/boardData.js';
import { UI_ICONS, uiIcon } from './uiIcons.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

let toastTimer = null;
export function showToast(message, variant = 'info', durationMs = 3600) {
  if (!message || typeof document === 'undefined') return;
  let el = document.getElementById('app-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'app-toast';
    document.body.appendChild(el);
  }
  el.className = `app-toast liquid-glass is-${variant}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  requestAnimationFrame(() => el.classList.add('is-visible'));

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, durationMs);
}

export function getCustomParamWarnings(config, seats = null) {
  if (!config?.modes?.epic) return [];
  const warnings = [];
  const activeColors = Array.isArray(config.playerColors) ? config.playerColors : PLAYER_COLORS;

  for (const color of activeColors) {
    const abCfg = config.playerAbilities?.[color];
    if (!abCfg?.name) continue;
    const tpl = EPIC_ABILITIES[abCfg.name];
    if (!tpl || tpl.uses === Infinity) continue;

    const uses = abCfg.uses === undefined ? tpl.uses : abCfg.uses;
    if (uses === tpl.uses) continue;

    const kind = uses === -1 ? 'infinite' : uses < tpl.uses ? 'lower' : 'higher';
    const seatName = seats?.[color]?.name || COLOR_THEMES[color]?.name || color;
    warnings.push({
      color,
      seatName,
      abilityName: abCfg.name,
      uses,
      defaultUses: tpl.uses,
      kind,
    });
  }
  return warnings;
}

export function renderCustomParamBannerHTML(warnings, isHost) {
  if (!Array.isArray(warnings) || warnings.length === 0) return '';
  const items = warnings
    .map((w) => {
      const valTxt = w.uses === -1 ? '∞ (Infinito)' : `${w.uses} usos`;
      const kindTxt =
        w.kind === 'infinite'
          ? 'en infinito'
          : w.kind === 'lower'
            ? 'menor al normal'
            : 'mayor al normal';
      return `<li><strong>${escapeHtml(w.seatName)}</strong> (${escapeHtml(COLOR_THEMES[w.color]?.name || w.color)}): ${escapeHtml(w.abilityName)} está ${kindTxt} → <strong>${valTxt}</strong> (normal: ${w.defaultUses})</li>`;
    })
    .join('');

  return `
    <div class="param-warning-banner" role="alert">
      <div class="param-warning-head">
        <span>${UI_ICONS.alert} Parámetros modificados fuera de lo establecido</span>
        ${
          isHost
            ? `<button type="button" class="btn btn-sm btn-danger" id="btn-restore-default-params">Restaurar normales</button>`
            : ''
        }
      </div>
      <ul class="param-warning-list">${items}</ul>
    </div>
  `;
}

export function renderColorSelectorHTML(activeColors = [], { disabled = false, attr = 'data-color-toggle', tColor = null } = {}) {
  const activeSet = new Set(activeColors);
  return `
    <div class="color-picker-row">
      ${PLAYER_COLORS.map((c) => {
        const theme = COLOR_THEMES[c];
        const isActive = activeSet.has(c);
        const label = tColor ? tColor(c) : theme.name;
        return `
          <button
            type="button"
            class="pill-toggle color-toggle-pill ${isActive ? 'active' : ''}"
            style="--seat-color:${theme.hex};--seat-light:${theme.light};"
            ${attr}="${c}"
            ${disabled ? 'disabled' : ''}
            aria-pressed="${isActive ? 'true' : 'false'}"
          >
            <span class="color-dot" style="background:${theme.hex};border-color:${theme.light};"></span>
            <span class="color-crest-mini">${theme.crest}</span>
            <span>${escapeHtml(label)}</span>
            ${isActive ? `<span class="color-check" aria-hidden="true">${uiIcon('check', 'ui-ico-sm')}</span>` : ''}
          </button>
        `;
      }).join('')}
    </div>
  `;
}

export function renderPublicRoomsViewHTML(rooms = [], filter = 'all', isLoading = false) {
  const filtered = rooms.filter((r) => {
    if (filter === 'lobby') return r.status === 'lobby';
    if (filter === 'playing') return r.status === 'playing';
    return true;
  });

  const modeLabel = (m) => {
    const out = [];
    if (m?.epic) out.push('Épico');
    if (m?.codicia) out.push('Codicia');
    if (m?.dominacion) out.push('Dominación');
    if (m?.progreso) out.push('Progreso');
    return out;
  };

  return `
    <div class="public-rooms-toolbar">
      <div class="pill-row">
        <button type="button" class="pill-toggle ${filter === 'all' ? 'active' : ''}" data-pub-filter="all">Todas (${rooms.length})</button>
        <button type="button" class="pill-toggle ${filter === 'lobby' ? 'active' : ''}" data-pub-filter="lobby">En espera</button>
        <button type="button" class="pill-toggle ${filter === 'playing' ? 'active' : ''}" data-pub-filter="playing">En curso</button>
      </div>
      <button type="button" class="btn btn-sm" id="btn-refresh-public-rooms">${isLoading ? 'Actualizando…' : `${UI_ICONS.refresh} Actualizar`}</button>
    </div>

    ${
      filtered.length === 0
        ? `<div class="surface-card public-rooms-empty">
            <div>${uiIcon('globe', 'ui-ico-lg')}</div>
            <strong>No hay salas públicas disponibles ahora</strong>
            <p style="font-size:0.86rem;color:var(--label-secondary);max-width:420px;">
              Crea una sala pública en el apartado anterior o únete a una sala privada con su código de 4 letras.
            </p>
          </div>`
        : `<div class="public-rooms-grid">
            ${filtered
              .map((r) => {
                const isPlaying = r.status === 'playing';
                const modes = modeLabel(r.modes);
                const crests = (r.playerColors || [])
                  .map((c) => {
                    const th = COLOR_THEMES[c];
                    return `<span class="mini-color-pip" title="${escapeHtml(th?.name || c)}" style="background:${th?.hex || '#fff'};"></span>`;
                  })
                  .join('');
                return `
                  <article class="surface-card public-room-card">
                    <div class="public-room-top">
                      <div style="min-width:0;">
                        <div class="public-room-title">${escapeHtml(r.roomName)}</div>
                        <div class="public-room-sub">${uiIcon('crown', 'ui-ico-sm')} ${escapeHtml(r.hostName)} · Código <strong>${escapeHtml(r.code)}</strong></div>
                      </div>
                      <span class="tag-badge ${isPlaying ? 'badge-portal' : 'badge-goal'}">
                        ${isPlaying ? 'En curso' : 'En espera'}
                      </span>
                    </div>
                    <div class="public-room-meta">
                      <span class="public-room-pips">${crests}</span>
                      <span>${r.humanCount}/${r.numPlayers} jug.</span>
                      <span>${r.openSeatsCount} libre${r.openSeatsCount === 1 ? '' : 's'}</span>
                      ${r.modes?.codicia ? `<span class="ui-inline-label">${uiIcon('coin', 'ui-ico-sm')} $${r.pawnValue || 5}</span>` : ''}
                    </div>
                    ${
                      modes.length
                        ? `<div class="public-room-modes">
                            ${modes.map((lbl) => `<span class="tag-badge">${escapeHtml(lbl)}</span>`).join('')}
                          </div>`
                        : ''
                    }
                    <button type="button" class="neu-btn neu-sm" style="width:100%;" data-join-public="${escapeHtml(r.code)}">
                      ${isPlaying ? 'Elegir color y entrar' : 'Unirse a la sala'}
                    </button>
                  </article>
                `;
              })
              .join('')}
          </div>`
    }
  `;
}

export function renderMidGameColorPickerModal(targetEl, { room, previousColor, onPick, onCancel }) {
  if (!targetEl || !room) return;
  const activeColors = room.config?.playerColors || PLAYER_COLORS;
  const gs = room.gameState;
  const numPawns = room.config?.numPawnsPerPlayer || gs?.numPawnsPerPlayer || 4;

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass color-picker-modal" style="text-align:left;">
        <div class="modal-header-row">
          <div>
            <h3 class="font-display" style="color:var(--brand-gold-light)">Elige tu color para entrar</h3>
            <p style="font-size:0.82rem;color:var(--label-secondary);margin-top:2px;">
              Sala ${escapeHtml(room.code)} · ${room.status === 'resuming' ? 'Reanudación' : 'Partida en curso'}
            </p>
          </div>
          <button type="button" class="btn btn-sm" id="cp-close-top" aria-label="Cancelar">✕</button>
        </div>

        <div class="color-picker-grid">
          ${activeColors
            .map((c) => {
              const th = COLOR_THEMES[c];
              const seat = room.seats?.[c] || {};
              const isOccupied = Boolean(seat.socketId && seat.connected && !seat.isNpc);
              const isPrev = previousColor === c;
              const finished = (gs?.pawns || []).filter((p) => p.color === c && p.finished).length;
              const statusLabel = isOccupied
                ? `Ocupado (${escapeHtml(seat.name)})`
                : isPrev
                  ? 'Tu asiento anterior'
                  : seat.isNpc
                    ? 'Bot (Tomar control)'
                    : seat.socketId && !seat.connected
                      ? `Desconectado (${escapeHtml(seat.name)})`
                      : 'Disponible';

              return `
                <button
                  type="button"
                  class="pawn-pick-btn color-pick-card ${isPrev ? 'is-goal' : ''}"
                  style="--p-color:${th.hex}"
                  data-pick-mid-color="${c}"
                  ${isOccupied ? 'disabled' : ''}
                >
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <span class="crest-badge" style="--c-hex:${th.hex};--c-light:${th.light}">${th.crest}</span>
                    <div style="min-width:0;">
                      <div style="font-weight:800;font-size:0.95rem;color:${th.light};">${escapeHtml(th.name)}</div>
                      <div style="font-size:0.78rem;color:var(--label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        ${statusLabel}
                      </div>
                    </div>
                  </div>
                  <span class="tag-badge">${finished}/${numPawns}</span>
                </button>
              `;
            })
            .join('')}
        </div>

        <button type="button" class="btn btn-sm" id="cp-cancel" style="align-self:flex-end;">Cancelar</button>
      </div>
    </div>
  `;

  const handleCancel = () => {
    targetEl.innerHTML = '';
    onCancel?.();
  };

  document.getElementById('cp-close-top').onclick = handleCancel;
  document.getElementById('cp-cancel').onclick = handleCancel;
  targetEl.querySelectorAll('[data-pick-mid-color]').forEach((btn) => {
    btn.onclick = () => onPick?.(btn.dataset.pickMidColor);
  });
}

export function renderPauseModal(
  targetEl,
  { mode = 'local', isHost = true, pausedBy = 'Anfitrión', roomCode = '', turnNumber = 1, onResume, onSaveForLater, onOpenSettings, onExit }
) {
  if (!targetEl) return;
  const isOnline = mode === 'online';

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass pause-modal-card" style="text-align:left;">
        <div class="modal-header-row">
          <h3 class="font-display" style="color:var(--brand-gold-light)">${UI_ICONS.pause} Partida en Pausa</h3>
          ${isHost ? `<button type="button" class="btn btn-sm" id="pm-close-top" aria-label="Reanudar">✕</button>` : ''}
        </div>

        <div class="pause-modal-grid">
          <div class="pause-info-col">
            <div class="pause-status-box">
              <div class="pause-status-kicker">${isOnline ? `SALA ${escapeHtml(roomCode)}` : 'PARTIDA LOCAL'} · TURNO ${turnNumber}</div>
              <p style="font-size:0.9rem;color:var(--label-primary);margin-top:4px;">
                ${
                  isOnline
                    ? isHost
                      ? 'La partida está pausada para todos los jugadores.'
                      : `Pausada por el anfitrión (${escapeHtml(pausedBy)}). Espera a que la reanude o la guarde.`
                    : 'El juego está pausado. Puedes continuar ahora o guardar el progreso para después.'
                }
              </p>
              ${
                isHost
                  ? `<p style="font-size:0.78rem;color:var(--label-secondary);margin-top:6px;">
                      Si eliges <strong>Guardar para después</strong>, aparecerá en tu pantalla de <strong>Inicio → Reanudar partida</strong>.
                    </p>`
                  : ''
              }
            </div>
          </div>

          <div class="pause-actions-col">
            ${
              isHost
                ? `<button type="button" class="neu-btn" id="pm-resume" style="width:100%;">${UI_ICONS.play} Reanudar ahora</button>
                   <button type="button" class="btn" id="pm-save-later" style="width:100%;">${UI_ICONS.save} Guardar para después</button>`
                : ''
            }
            <button type="button" class="btn" id="pm-settings" style="width:100%;">${UI_ICONS.settings} Ajustes</button>
            <button type="button" class="btn btn-danger" id="pm-exit" style="width:100%;">${UI_ICONS.exit} Salir de la partida</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('pm-close-top')?.addEventListener('click', () => onResume?.());
  document.getElementById('pm-resume')?.addEventListener('click', () => onResume?.());
  document.getElementById('pm-save-later')?.addEventListener('click', () => onSaveForLater?.());
  document.getElementById('pm-settings')?.addEventListener('click', () => onOpenSettings?.());
  document.getElementById('pm-exit')?.addEventListener('click', () => onExit?.());
}

export function renderSavedMatchesModal(targetEl, { matches = [], onResumeLocal, onResumeOnline, onDelete, onClose }) {
  if (!targetEl) return;
  let pendingDeleteKey = null;

  const paint = () => {
    targetEl.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card liquid-glass saved-matches-modal" style="text-align:left;">
          <div class="modal-header-row">
            <h3 class="font-display" style="color:var(--brand-gold-light)">${UI_ICONS.save} Reanudar Partida</h3>
            <button type="button" class="btn btn-sm" id="sm-close-top" aria-label="Cerrar">✕</button>
          </div>

          ${
            matches.length === 0
              ? `<div style="padding:18px 8px;text-align:center;color:var(--label-secondary);">
                  No tienes partidas guardadas en este dispositivo.
                </div>`
              : `<div class="saved-matches-grid">
                  ${matches
                    .map((m) => {
                      const isOnline = m.kind === 'online';
                      const delKey = `${m.kind}:${m.id}`;
                      const confirming = pendingDeleteKey === delKey;
                      const crests = (m.playerColors || [])
                        .map((c) => {
                          const th = COLOR_THEMES[c];
                          const done = m.finishedCounts?.[c] ?? 0;
                          return `<span class="saved-player-chip" style="--c-hex:${th?.hex || '#f1c40f'}">
                            ${escapeHtml(m.playerNames?.[c] || th?.name || c)} <strong>${done}/${m.numPawnsPerPlayer || 4}</strong>
                          </span>`;
                        })
                        .join('');

                      return `
                        <article class="surface-card saved-match-card">
                          <div class="saved-match-top">
                            <div style="min-width:0;">
                              <div class="saved-match-title">
                                ${isOnline ? escapeHtml(m.roomName || `Sala ${m.originalCode}`) : escapeHtml(m.title || 'Partida Local')}
                              </div>
                              <div class="saved-match-sub">
                                ${isOnline ? `Código ${escapeHtml(m.originalCode)} · ` : ''}Turno ${m.turnNumber || 1} · ${escapeHtml(formatDateTime(m.savedAt))}
                              </div>
                            </div>
                            <span class="tag-badge ${isOnline ? 'badge-portal' : 'badge-goal'}">${isOnline ? 'Online' : 'Local'}</span>
                          </div>
                          <div class="saved-match-players">${crests}</div>
                          <div class="saved-match-actions">
                            <button type="button" class="neu-btn neu-sm" style="flex:1;" data-resume-match="${escapeHtml(m.id)}" data-resume-kind="${m.kind}">
                              ${UI_ICONS.play} ${isOnline ? 'Reactivar Sala' : 'Reanudar'}
                            </button>
                            <button
                              type="button"
                              class="btn btn-sm btn-danger"
                              data-delete-match="${escapeHtml(m.id)}"
                              data-delete-kind="${m.kind}"
                            >
                              ${confirming ? '¿Confirmar?' : 'Eliminar'}
                            </button>
                          </div>
                        </article>
                      `;
                    })
                    .join('')}
                </div>`
          }

          <button type="button" class="btn btn-sm" id="sm-close-bottom" style="align-self:flex-end;">Cerrar</button>
        </div>
      </div>
    `;

    targetEl.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay')) onClose?.();
    });
    document.getElementById('sm-close-top').onclick = () => onClose?.();
    document.getElementById('sm-close-bottom').onclick = () => onClose?.();

    targetEl.querySelectorAll('[data-resume-match]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.resumeMatch;
        const kind = btn.dataset.resumeKind;
        const item = matches.find((m) => m.id === id && m.kind === kind);
        if (!item) return;
        if (kind === 'online') onResumeOnline?.(item);
        else onResumeLocal?.(item);
      };
    });

    targetEl.querySelectorAll('[data-delete-match]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.deleteMatch;
        const kind = btn.dataset.deleteKind;
        const key = `${kind}:${id}`;
        if (pendingDeleteKey !== key) {
          pendingDeleteKey = key;
          paint();
          return;
        }
        pendingDeleteKey = null;
        onDelete?.(id, kind);
      };
    });
  };

  paint();
}
