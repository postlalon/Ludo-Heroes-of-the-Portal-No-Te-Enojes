import { BOARD_MAP, COLOR_THEMES } from '../shared/boardData.js';
import { playSound } from './audio.js';

const CANVAS_SIZE = 1024;

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function drawPentagramWireframe(ctx, cx, cy, r, strokeColor) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Estrella de 5 puntas (pentagrama de líneas limpias, sin relleno)
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    pts.push([cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92]);
  }
  const order = [0, 2, 4, 1, 3, 0];
  ctx.beginPath();
  order.forEach((idx, k) => {
    if (k === 0) ctx.moveTo(pts[idx][0], pts[idx][1]);
    else ctx.lineTo(pts[idx][0], pts[idx][1]);
  });
  ctx.stroke();
  ctx.restore();
}

const BB_ICONS = {
  builder: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  bg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
  tile: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  portal: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>`,
  nexus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 20 12 12 22 4 12 12 2"/><circle cx="12" cy="12" r="2.5"/></svg>`,
  base: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V7l8-4z"/></svg>`,
  upload: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  guides: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 17 17 7"/></svg>`,
  download: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
};

function renderUploadRow({ attr, key, title, sub, icon, accent = '#f7dc6f' }) {
  return `
    <div class="bb-upload-card" data-bb-card="${attr}-${key}" style="--bb-accent:${accent}">
      <div class="bb-thumb" data-bb-thumb="${attr}-${key}">${icon}</div>
      <div class="bb-upload-info">
        <strong>${title}</strong>
        <small data-bb-status="${attr}-${key}">${sub}</small>
      </div>
      <div class="bb-upload-actions">
        <label class="btn btn-sm bb-upload-btn">
          ${BB_ICONS.upload}
          <span data-bb-btn-label="${attr}-${key}">Subir</span>
          <input type="file" accept="image/*" ${attr}="${key}" hidden />
        </label>
        <button type="button" class="btn btn-sm bb-clear-btn hidden" data-bb-clear="${attr}:${key}" title="Quitar imagen" aria-label="Quitar imagen">✕</button>
      </div>
    </div>
  `;
}

export function openBoardBuilderModal(targetEl, onApplyBoard) {
  const parts = {
    background: null,
    tile: null,
    portalSub: null,
    portalCenter: null,
    bases: { morado: null, amarillo: null, azul: null, verde: null },
  };
  let showGuides = true;

  targetEl.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card liquid-glass builder-modal">
        <div class="bb-header-row">
          <h3 class="font-display bb-title">${BB_ICONS.builder}<span>Taller de Tableros</span></h3>
          <button class="btn btn-sm" id="bb-close" aria-label="Cerrar">✕</button>
        </div>

        <div class="builder-grid">
          <div class="builder-preview-col">
            <canvas id="bb-canvas" width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" class="builder-canvas"></canvas>
            <div class="bb-preview-actions">
              <button class="btn btn-sm" id="bb-toggle-guides">${BB_ICONS.guides}<span>Guías: ON</span></button>
              <button class="btn btn-sm" id="bb-download">${BB_ICONS.download}<span>Descargar PNG</span></button>
              <button class="btn btn-primary btn-sm" id="bb-apply">${BB_ICONS.check}<span>Ensamblar y Usar</span></button>
            </div>
          </div>

          <div class="builder-controls-col">
            <p class="bb-intro">
              Sube tus imágenes por partes: las casillas y portales se duplican automáticamente en todo el tablero.
            </p>

            ${renderUploadRow({ attr: 'data-bb-part', key: 'background', title: 'Fondo general', sub: 'Imagen principal del tablero', icon: BB_ICONS.bg, accent: '#f7dc6f' })}
            ${renderUploadRow({ attr: 'data-bb-part', key: 'tile', title: 'Casilla normal', sub: 'Se duplica ×56 en el recorrido', icon: BB_ICONS.tile, accent: '#93c5fd' })}
            ${renderUploadRow({ attr: 'data-bb-part', key: 'portalSub', title: 'Portal secundario', sub: 'Se duplica ×4 en los portales', icon: BB_ICONS.portal, accent: '#67e8f9' })}
            ${renderUploadRow({ attr: 'data-bb-part', key: 'portalCenter', title: 'Nexo Central', sub: 'Portal del centro del tablero', icon: BB_ICONS.nexus, accent: '#facc15' })}

            <div class="bb-section-label">Santuarios (Bases de esquina)</div>
            ${renderUploadRow({ attr: 'data-bb-base', key: 'morado', title: 'Base Morado', sub: 'Esquina superior izquierda', icon: BB_ICONS.base, accent: '#c084fc' })}
            ${renderUploadRow({ attr: 'data-bb-base', key: 'amarillo', title: 'Base Amarillo', sub: 'Esquina superior derecha', icon: BB_ICONS.base, accent: '#facc15' })}
            ${renderUploadRow({ attr: 'data-bb-base', key: 'azul', title: 'Base Azul', sub: 'Esquina inferior izquierda', icon: BB_ICONS.base, accent: '#60a5fa' })}
            ${renderUploadRow({ attr: 'data-bb-base', key: 'verde', title: 'Base Verde', sub: 'Esquina inferior derecha', icon: BB_ICONS.base, accent: '#34d399' })}
          </div>
        </div>
      </div>
    </div>
  `;

  const canvas = document.getElementById('bb-canvas');
  const ctx = canvas.getContext('2d');

  function drawBoard(withGuides) {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 1. Fondo
    if (parts.background) {
      ctx.drawImage(parts.background, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    } else {
      const grad = ctx.createRadialGradient(512, 512, 60, 512, 512, 640);
      grad.addColorStop(0, '#161b29');
      grad.addColorStop(1, '#07090f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }

    // 2. 4 Bases de esquina
    const baseRects = {
      morado: [18, 18, 315, 315],
      amarillo: [CANVAS_SIZE - 333, 18, 315, 315],
      azul: [18, CANVAS_SIZE - 333, 315, 315],
      verde: [CANVAS_SIZE - 333, CANVAS_SIZE - 333, 315, 315],
    };
    for (const [color, [x, y, w, h]] of Object.entries(baseRects)) {
      const theme = COLOR_THEMES[color];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 26);
      ctx.clip();
      if (parts.bases[color]) {
        ctx.drawImage(parts.bases[color], x, y, w, h);
      } else {
        ctx.fillStyle = 'rgba(12, 15, 24, 0.78)';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();

      ctx.strokeStyle = theme.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 26);
      ctx.stroke();
    }

    // 3. 56 Casillas del camino general (duplicadas automáticamente)
    const tileSize = 58;
    BOARD_MAP.generalPath.forEach((sq) => {
      const cx = (sq.x / 100) * CANVAS_SIZE;
      const cy = (sq.y / 100) * CANVAS_SIZE;

      if (sq.isPortal) {
        if (parts.portalSub) {
          ctx.drawImage(parts.portalSub, cx - 32, cy - 32, 64, 64);
        } else {
          drawPentagramWireframe(ctx, cx, cy, 27, '#67e8f9');
        }
      } else {
        if (parts.tile) {
          ctx.drawImage(parts.tile, cx - tileSize / 2, cy - tileSize / 2, tileSize, tileSize);
        } else {
          ctx.fillStyle = 'rgba(26, 31, 46, 0.85)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cx - tileSize / 2, cy - tileSize / 2, tileSize, tileSize, 10);
          ctx.fill();
          ctx.stroke();
        }

        // Resplandor circular para inicio o entrada a meta
        if (sq.isStart || sq.isEntry) {
          const c = COLOR_THEMES[sq.isStart || sq.isEntry];
          const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 32);
          glow.addColorStop(0, c.light);
          glow.addColorStop(0.55, c.glow);
          glow.addColorStop(1, 'transparent');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 32, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // 4. Caminos finales (4 x 5)
    Object.entries(BOARD_MAP.finalPaths).forEach(([color, squares]) => {
      const theme = COLOR_THEMES[color];
      squares.forEach((sq, idx) => {
        const cx = (sq.x / 100) * CANVAS_SIZE;
        const cy = (sq.y / 100) * CANVAS_SIZE;
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 30);
        glow.addColorStop(0, theme.light);
        glow.addColorStop(0.65, theme.glow);
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = idx === squares.length - 1 ? '#f7dc6f' : theme.light;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.stroke();
      });
    });

    // 5. Portal / Nexo Central
    const nx = (BOARD_MAP.portalGeneral.x / 100) * CANVAS_SIZE;
    const ny = (BOARD_MAP.portalGeneral.y / 100) * CANVAS_SIZE;
    if (parts.portalCenter) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(nx, ny, 70, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(parts.portalCenter, nx - 70, ny - 70, 140, 140);
      ctx.restore();
    } else {
      drawPentagramWireframe(ctx, nx, ny, 62, '#f1c40f');
    }

    // 6. Guías de referencia opcionales
    if (withGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(241, 196, 15, 0.55)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText('NEXO CENTRAL', nx, ny + 88);
      Object.entries(baseRects).forEach(([color, [x, y, w, h]]) => {
        ctx.fillText(`BASE ${color.toUpperCase()}`, x + w / 2, y + h / 2);
      });
      ctx.restore();
    }
  }

  drawBoard(showGuides);

  const defaultIcons = {
    'data-bb-part-background': BB_ICONS.bg,
    'data-bb-part-tile': BB_ICONS.tile,
    'data-bb-part-portalSub': BB_ICONS.portal,
    'data-bb-part-portalCenter': BB_ICONS.nexus,
    'data-bb-base-morado': BB_ICONS.base,
    'data-bb-base-amarillo': BB_ICONS.base,
    'data-bb-base-azul': BB_ICONS.base,
    'data-bb-base-verde': BB_ICONS.base,
  };

  function markCardLoaded(attr, key, img, fileName) {
    const id = `${attr}-${key}`;
    const card = targetEl.querySelector(`[data-bb-card="${id}"]`);
    const thumb = targetEl.querySelector(`[data-bb-thumb="${id}"]`);
    const status = targetEl.querySelector(`[data-bb-status="${id}"]`);
    const btnLbl = targetEl.querySelector(`[data-bb-btn-label="${id}"]`);
    const clrBtn = targetEl.querySelector(`[data-bb-clear="${attr}:${key}"]`);
    if (card) card.classList.add('has-image');
    if (thumb) thumb.innerHTML = `<img src="${img.src}" alt="" />`;
    if (status) status.textContent = `✓ ${fileName}`;
    if (btnLbl) btnLbl.textContent = 'Cambiar';
    if (clrBtn) clrBtn.classList.remove('hidden');
  }

  function markCardCleared(attr, key) {
    const id = `${attr}-${key}`;
    const card = targetEl.querySelector(`[data-bb-card="${id}"]`);
    const thumb = targetEl.querySelector(`[data-bb-thumb="${id}"]`);
    const status = targetEl.querySelector(`[data-bb-status="${id}"]`);
    const btnLbl = targetEl.querySelector(`[data-bb-btn-label="${id}"]`);
    const clrBtn = targetEl.querySelector(`[data-bb-clear="${attr}:${key}"]`);
    const input = targetEl.querySelector(`[${attr}="${key}"]`);
    if (card) card.classList.remove('has-image');
    if (thumb) thumb.innerHTML = defaultIcons[id] || BB_ICONS.bg;
    if (status) status.textContent = 'Sin imagen';
    if (btnLbl) btnLbl.textContent = 'Subir';
    if (clrBtn) clrBtn.classList.add('hidden');
    if (input) input.value = '';
  }

  document.querySelectorAll('[data-bb-part]').forEach((input) => {
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const img = await loadImageFromFile(file);
      parts[input.dataset.bbPart] = img;
      markCardLoaded('data-bb-part', input.dataset.bbPart, img, file.name);
      playSound('click');
      drawBoard(showGuides);
    };
  });

  document.querySelectorAll('[data-bb-base]').forEach((input) => {
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const img = await loadImageFromFile(file);
      parts.bases[input.dataset.bbBase] = img;
      markCardLoaded('data-bb-base', input.dataset.bbBase, img, file.name);
      playSound('click');
      drawBoard(showGuides);
    };
  });

  targetEl.querySelectorAll('[data-bb-clear]').forEach((btn) => {
    btn.onclick = () => {
      const [attr, key] = btn.dataset.bbClear.split(':');
      if (attr === 'data-bb-part') parts[key] = null;
      else if (attr === 'data-bb-base') parts.bases[key] = null;
      markCardCleared(attr, key);
      playSound('click');
      drawBoard(showGuides);
    };
  });

  document.getElementById('bb-toggle-guides').onclick = (e) => {
    showGuides = !showGuides;
    const span = e.currentTarget.querySelector('span');
    if (span) span.textContent = showGuides ? 'Guías: ON' : 'Guías: OFF';
    drawBoard(showGuides);
  };

  document.getElementById('bb-download').onclick = () => {
    drawBoard(false);
    const link = document.createElement('a');
    link.download = 'mi-tablero-heroes-del-portal.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    drawBoard(showGuides);
  };

  document.getElementById('bb-apply').onclick = () => {
    drawBoard(false);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    playSound('summon');
    targetEl.innerHTML = '';
    onApplyBoard?.(dataUrl);
  };

  document.getElementById('bb-close').onclick = () => {
    targetEl.innerHTML = '';
  };
  targetEl.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      targetEl.innerHTML = '';
    }
  });
}
