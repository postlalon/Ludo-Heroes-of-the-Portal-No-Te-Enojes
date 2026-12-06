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
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;">
          <h3 class="font-display" style="color:var(--brand-gold-light);font-size:1.2rem;">🛠️ Taller de Tableros</h3>
          <button class="btn btn-sm" id="bb-close">✕ Cerrar</button>
        </div>

        <div class="builder-grid">
          <div class="builder-preview-col">
            <canvas id="bb-canvas" width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" class="builder-canvas"></canvas>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%;">
              <button class="btn btn-sm" id="bb-toggle-guides">📐 Guías: ON</button>
              <button class="btn btn-sm" id="bb-download">💾 Descargar PNG</button>
              <button class="btn btn-primary btn-sm" id="bb-apply">✨ Ensamblar y Usar</button>
            </div>
          </div>

          <div class="builder-controls-col">
            <p style="font-size:0.82rem;color:var(--label-secondary);text-align:left;">
              Sube tus imágenes por partes: las casillas y portales se duplican automáticamente en todo el tablero y las guías te muestran exactamente dónde cae cada pieza.
            </p>

            <div class="builder-slot">
              <label>🖼️ Fondo general</label>
              <input type="file" accept="image/*" data-bb-part="background" />
            </div>
            <div class="builder-slot">
              <label>⬜ Casilla normal (se duplica ×56)</label>
              <input type="file" accept="image/*" data-bb-part="tile" />
            </div>
            <div class="builder-slot">
              <label>🌀 Portal secundario (se duplica ×4)</label>
              <input type="file" accept="image/*" data-bb-part="portalSub" />
            </div>
            <div class="builder-slot">
              <label>✨ Portal / Nexo Central</label>
              <input type="file" accept="image/*" data-bb-part="portalCenter" />
            </div>

            <div style="font-size:0.76rem;font-weight:700;color:var(--brand-gold-light);text-transform:uppercase;margin-top:6px;text-align:left;">
              Santuarios (Bases de esquina)
            </div>
            <div class="builder-slot">
              <label style="color:var(--color-morado-light)">Base Morado (Superior Izq.)</label>
              <input type="file" accept="image/*" data-bb-base="morado" />
            </div>
            <div class="builder-slot">
              <label style="color:var(--color-amarillo-light)">Base Amarillo (Superior Der.)</label>
              <input type="file" accept="image/*" data-bb-base="amarillo" />
            </div>
            <div class="builder-slot">
              <label style="color:var(--color-azul-light)">Base Azul (Inferior Izq.)</label>
              <input type="file" accept="image/*" data-bb-base="azul" />
            </div>
            <div class="builder-slot">
              <label style="color:var(--color-verde-light)">Base Verde (Inferior Der.)</label>
              <input type="file" accept="image/*" data-bb-base="verde" />
            </div>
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

  document.querySelectorAll('[data-bb-part]').forEach((input) => {
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      parts[input.dataset.bbPart] = await loadImageFromFile(file);
      playSound('click');
      drawBoard(showGuides);
    };
  });

  document.querySelectorAll('[data-bb-base]').forEach((input) => {
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      parts.bases[input.dataset.bbBase] = await loadImageFromFile(file);
      playSound('click');
      drawBoard(showGuides);
    };
  });

  document.getElementById('bb-toggle-guides').onclick = (e) => {
    showGuides = !showGuides;
    e.target.textContent = showGuides ? '📐 Guías: ON' : '📐 Guías: OFF';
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
