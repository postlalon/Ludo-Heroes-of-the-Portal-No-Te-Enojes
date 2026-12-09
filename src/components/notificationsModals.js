import { COLOR_THEMES } from '../../shared/boardData.js';
import { escapeHtml } from './roomFlowModals.js';
import { UI_ICONS, uiIcon } from './uiIcons.js';

function formatNotifTime(ts) {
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

export function renderCodiciaPaymentFormModal(targetEl, { gameState, room, initialProfile, onSubmit, onClose }) {
  if (!targetEl || !gameState) return;
  const winnerColor = gameState.winner;
  let remember = initialProfile?.remember !== false;

  const debtors = (gameState.playerColors || [])
    .filter((c) => c !== winnerColor)
    .map((c) => ({
      color: c,
      name: gameState.playerNames?.[c] || COLOR_THEMES[c]?.name || c,
      owed: Math.max(0, -(gameState.earnings?.[c] || 0)),
    }));

  const totalToCollect = debtors.reduce((acc, d) => acc + d.owed, 0);

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass codicia-pay-modal" style="text-align:left;">
        <div class="modal-header-row">
          <div>
            <h3 class="font-display" style="color:var(--brand-gold-light)">${UI_ICONS.transfer} Enviar Datos de Cobro</h3>
            <p style="font-size:0.8rem;color:var(--label-secondary);margin-top:2px;">
              Sala ${escapeHtml(room?.code || '')} · Se enviará solo a los jugadores que deben en Codicia.
            </p>
          </div>
          <button type="button" class="btn btn-sm" id="cpay-close-top" aria-label="Cancelar">✕</button>
        </div>

        <div class="codicia-form-grid">
          <div class="codicia-form-col">
            <label class="codicia-field-label" for="cpay-fullname">Nombre completo del titular</label>
            <input class="input-field" id="cpay-fullname" maxlength="60" placeholder="Ej. Juan Pérez López" value="${escapeHtml(initialProfile?.fullName || '')}" />

            <label class="codicia-field-label" for="cpay-bank">Banco o Institución</label>
            <input class="input-field" id="cpay-bank" maxlength="40" placeholder="Ej. BBVA / Nu / Mercado Pago" value="${escapeHtml(initialProfile?.bankName || '')}" />

            <label class="codicia-field-label" for="cpay-account">Número de cuenta / CLABE / Tarjeta</label>
            <input class="input-field" id="cpay-account" inputmode="numeric" maxlength="34" placeholder="Ej. 012180001234567890" value="${escapeHtml(initialProfile?.accountNumber || '')}" />

            <button type="button" class="ios-row codicia-remember-row" id="cpay-remember-toggle">
              <div class="ios-row-body">
                <div class="ios-row-title" style="font-size:0.86rem;">Recordar en este dispositivo</div>
                <div class="ios-row-sub" style="font-size:0.74rem;">Solo se guarda localmente en tu navegador</div>
              </div>
              <div class="ios-switch ${remember ? 'on' : ''}" id="cpay-remember-sw"></div>
            </button>
            <div id="cpay-error" class="codicia-form-error hidden" role="alert"></div>
          </div>

          <div class="codicia-summary-col">
            <div class="section-title" style="margin-bottom:8px;">Resumen de cobros ($${totalToCollect})</div>
            <div class="codicia-debtors-list">
              ${debtors
                .map((d) => {
                  const th = COLOR_THEMES[d.color];
                  return `
                    <div class="codicia-debtor-row" style="border-left:3px solid ${th?.hex || '#f1c40f'}">
                      <span>${escapeHtml(d.name)}</span>
                      <strong class="${d.owed > 0 ? 'codicia-pos' : ''}">$${d.owed}</strong>
                    </div>
                  `;
                })
                .join('')}
            </div>
            ${
              totalToCollect === 0
                ? `<p style="font-size:0.78rem;color:var(--label-secondary);margin-top:8px;">Ningún jugador cerró con saldo negativo en esta partida.</p>`
                : ''
            }
          </div>
        </div>

        <div class="codicia-modal-actions">
          <button type="button" class="btn" id="cpay-cancel">Cancelar</button>
          <button type="button" class="neu-btn" id="cpay-submit" ${totalToCollect === 0 ? 'disabled' : ''}>Enviar datos a jugadores</button>
        </div>
      </div>
    </div>
  `;

  targetEl.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) onClose?.();
  });
  document.getElementById('cpay-close-top').onclick = () => onClose?.();
  document.getElementById('cpay-cancel').onclick = () => onClose?.();

  document.getElementById('cpay-remember-toggle').onclick = () => {
    remember = !remember;
    document.getElementById('cpay-remember-sw')?.classList.toggle('on', remember);
  };

  document.getElementById('cpay-submit').onclick = () => {
    const fullName = document.getElementById('cpay-fullname').value.trim();
    const bankName = document.getElementById('cpay-bank').value.trim();
    const accountNumber = document.getElementById('cpay-account').value.trim();
    const errEl = document.getElementById('cpay-error');

    if (!fullName || !bankName || !accountNumber) {
      if (errEl) {
        errEl.textContent = 'Completa tu nombre completo, banco y número de cuenta.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    onSubmit?.({ fullName, bankName, accountNumber, remember });
  };
}

export function renderNotificationsModal(
  targetEl,
  {
    notifications = [],
    onCopyAccount,
    onCopyAll,
    onTogglePaid,
    onRequestRematch,
    onAcceptRematch,
    onDeclineRematch,
    onDelete,
    onClearRead,
    onClose,
  }
) {
  if (!targetEl) return;

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass notif-modal-card" style="text-align:left;">
        <div class="modal-header-row">
          <div>
            <h3 class="font-display" style="color:var(--brand-gold-light)">${UI_ICONS.bell} Notificaciones y Cobros</h3>
            <p style="font-size:0.8rem;color:var(--label-secondary);margin-top:2px;">
              Transferencias de Codicia pendientes e invitaciones de revancha.
            </p>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${notifications.length ? `<button type="button" class="btn btn-sm" id="notif-clear-read">Limpiar</button>` : ''}
            <button type="button" class="btn btn-sm" id="notif-close-top" aria-label="Cerrar">✕</button>
          </div>
        </div>

        ${
          notifications.length === 0
            ? `<div style="padding:26px 10px;text-align:center;color:var(--label-secondary);">
                <div style="margin-bottom:8px;">${uiIcon('bell', 'ui-ico-lg')}</div>
                No tienes cobros ni invitaciones de revancha pendientes.
              </div>`
            : `<div class="notif-list-grid">
                ${notifications
                  .map((n) => {
                    if (n.type === 'codicia_payment') {
                      const th = COLOR_THEMES[n.winnerColor] || COLOR_THEMES.amarillo;
                      return `
                        <article class="surface-card notif-card ${n.paid ? 'is-settled' : ''}" style="border-left:4px solid ${th.hex}">
                          <div class="notif-card-top">
                            <div>
                              <div class="notif-card-kicker">${uiIcon('transfer', 'ui-ico-sm')} Cobro Codicia · Sala ${escapeHtml(n.roomCode || '----')}</div>
                              <div class="notif-card-title">Debes a ${escapeHtml(n.winnerName)}</div>
                            </div>
                            <span class="notif-amount-badge ${n.paid ? 'is-paid' : ''}">
                              ${n.paid ? `${uiIcon('check', 'ui-ico-sm')} Pagado` : `$${n.amountOwed}`}
                            </span>
                          </div>
                          <div class="notif-bank-box">
                            <div><span>Titular:</span> <strong>${escapeHtml(n.fullName)}</strong></div>
                            <div><span>Banco:</span> <strong>${escapeHtml(n.bankName)}</strong></div>
                            <div><span>Cuenta:</span> <code class="notif-account-code">${escapeHtml(n.accountNumber)}</code></div>
                            <div><span>Total:</span> <strong>$${n.amountOwed}</strong> · <small>${escapeHtml(formatNotifTime(n.createdAt))}</small></div>
                          </div>
                          <div class="notif-actions">
                            <button type="button" class="neu-btn neu-sm" data-copy-account="${escapeHtml(n.id)}">${uiIcon('copy', 'ui-ico-sm')} Copiar cuenta</button>
                            <button type="button" class="btn btn-sm" data-copy-all="${escapeHtml(n.id)}">Copiar todo</button>
                            <button type="button" class="btn btn-sm" data-toggle-paid="${escapeHtml(n.id)}">${n.paid ? 'Desmarcar' : 'Marcar pagado'}</button>
                            ${
                              n.rematchContext
                                ? `<button type="button" class="btn btn-sm btn-primary" data-req-rematch="${escapeHtml(n.id)}">${uiIcon('swords', 'ui-ico-sm')} Revancha</button>`
                                : ''
                            }
                            <button type="button" class="btn btn-sm btn-danger" data-del-notif="${escapeHtml(n.id)}" aria-label="Eliminar">✕</button>
                          </div>
                        </article>
                      `;
                    }

                    if (n.type === 'rematch_invite') {
                      const isPending = !n.status || n.status === 'pending';
                      return `
                        <article class="surface-card notif-card" style="border-left:4px solid var(--brand-gold)">
                          <div class="notif-card-top">
                            <div>
                              <div class="notif-card-kicker">${uiIcon('swords', 'ui-ico-sm')} Invitación de Revancha · Sala ${escapeHtml(n.roomCode)}</div>
                              <div class="notif-card-title">${escapeHtml(n.fromName)} te reta de nuevo</div>
                            </div>
                            <span class="tag-badge ${isPending ? 'badge-goal' : ''}">
                              ${n.status === 'accepted' ? 'Aceptada' : n.status === 'declined' ? 'Rechazada' : 'Nueva'}
                            </span>
                          </div>
                          <div class="notif-bank-box">
                            <div><span>Modos:</span> <strong>${escapeHtml(n.modesSummary || 'Clásico')}</strong>${n.pawnValue ? ` · <span class="ui-inline-label">${uiIcon('coin', 'ui-ico-sm')} $${n.pawnValue}</span>` : ''}</div>
                            <div><small>${escapeHtml(formatNotifTime(n.createdAt))}</small></div>
                          </div>
                          <div class="notif-actions">
                            ${
                              isPending
                                ? `<button type="button" class="neu-btn neu-sm" data-accept-rematch="${escapeHtml(n.id)}">Aceptar Revancha</button>
                                   <button type="button" class="btn btn-sm" data-decline-rematch="${escapeHtml(n.id)}">Rechazar</button>`
                                : `<button type="button" class="btn btn-sm" data-accept-rematch="${escapeHtml(n.id)}">Entrar a sala ${escapeHtml(n.roomCode)}</button>`
                            }
                            <button type="button" class="btn btn-sm btn-danger" data-del-notif="${escapeHtml(n.id)}" aria-label="Eliminar">✕</button>
                          </div>
                        </article>
                      `;
                    }

                    // match_summary
                    const th = COLOR_THEMES[n.winnerColor] || COLOR_THEMES.amarillo;
                    return `
                      <article class="surface-card notif-card" style="border-left:4px solid ${th.hex}">
                        <div class="notif-card-top">
                          <div>
                            <div class="notif-card-kicker">${uiIcon('crown', 'ui-ico-sm')} Partida Terminada · Sala ${escapeHtml(n.roomCode || '----')}</div>
                            <div class="notif-card-title">Ganó ${escapeHtml(n.winnerName)}</div>
                          </div>
                          <span class="tag-badge">${escapeHtml(formatNotifTime(n.createdAt))}</span>
                        </div>
                        <div class="notif-actions">
                          ${
                            n.rematchContext
                              ? `<button type="button" class="neu-btn neu-sm" data-req-rematch="${escapeHtml(n.id)}">${uiIcon('swords', 'ui-ico-sm')} Pedir Revancha</button>`
                              : ''
                          }
                          <button type="button" class="btn btn-sm btn-danger" data-del-notif="${escapeHtml(n.id)}" aria-label="Eliminar">✕</button>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }

        <button type="button" class="btn btn-sm" id="notif-close-bottom" style="align-self:flex-end;">Cerrar</button>
      </div>
    </div>
  `;

  targetEl.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) onClose?.();
  });
  document.getElementById('notif-close-top').onclick = () => onClose?.();
  document.getElementById('notif-close-bottom').onclick = () => onClose?.();
  document.getElementById('notif-clear-read')?.addEventListener('click', () => onClearRead?.());

  targetEl.querySelectorAll('[data-copy-account]').forEach((b) => {
    b.onclick = () => onCopyAccount?.(b.dataset.copyAccount, b);
  });
  targetEl.querySelectorAll('[data-copy-all]').forEach((b) => {
    b.onclick = () => onCopyAll?.(b.dataset.copyAll, b);
  });
  targetEl.querySelectorAll('[data-toggle-paid]').forEach((b) => {
    b.onclick = () => onTogglePaid?.(b.dataset.togglePaid);
  });
  targetEl.querySelectorAll('[data-req-rematch]').forEach((b) => {
    b.onclick = () => onRequestRematch?.(b.dataset.reqRematch);
  });
  targetEl.querySelectorAll('[data-accept-rematch]').forEach((b) => {
    b.onclick = () => onAcceptRematch?.(b.dataset.acceptRematch);
  });
  targetEl.querySelectorAll('[data-decline-rematch]').forEach((b) => {
    b.onclick = () => onDeclineRematch?.(b.dataset.declineRematch);
  });
  targetEl.querySelectorAll('[data-del-notif]').forEach((b) => {
    b.onclick = () => onDelete?.(b.dataset.delNotif);
  });
}
