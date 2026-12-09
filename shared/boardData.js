// Mapa del tablero 1:1 ALINEADO matemáticamente sobre la rejilla simétrica 15x15
// Coincide exactamente con el arte original (MCQb6hy.jpeg) eliminando casillas chuecas.

export const PLAYER_COLORS = ['morado', 'azul', 'verde', 'amarillo'];

export const ORIGINAL_ASSETS = {
  boardUrl: 'https://i.imgur.com/MCQb6hy.jpeg',
  pawns: {
    morado: 'https://i.imgur.com/loa9Y3n.png',
    azul: 'https://i.imgur.com/7MVJckT.png',
    verde: 'https://i.imgur.com/mwGohcG.png',
    amarillo: 'https://i.imgur.com/1DJ008Q.png',
  },
};

// Iconos vectoriales originales estilo Calabozos y Dragones (D&D)
export const DND_CRESTS = {
  // Morado: Hechicero Arcano (Ojo de Dragón / Bastón Rúnico)
  morado: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dnd-crest"><path d="M12 2 15.5 6.5 21 8l-3 5 1 6-7-2.5L5 19l1-6-3-5 5.5-1.5L12 2z"/><circle cx="12" cy="11.5" r="2.6" fill="currentColor"/><path d="M12 6.5v2M12 14.5v2"/></svg>`,
  // Azul: Caballero Dragón (Escudo Heráldico con Espada)
  azul: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dnd-crest"><path d="M12 2 4 5.5v6.2c0 5.1 3.4 9.2 8 10.8 4.6-1.6 8-5.7 8-10.8V5.5L12 2z"/><path d="M12 6v11M9 9.5h6"/><circle cx="12" cy="6" r="1.2" fill="currentColor"/></svg>`,
  // Verde: Guardabosques Élfico (Arco y Flecha Rúnica)
  verde: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dnd-crest"><path d="M5 19 19 5"/><path d="M14 5h5v5"/><path d="M6.5 6.5c5.5 0 11 5.5 11 11"/><path d="M5 19l2-5 3 3-5 2z" fill="currentColor"/></svg>`,
  // Amarillo: Paladín Solar (Corona de Dragón con Rayo)
  amarillo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dnd-crest"><path d="M3 17 5 7l4.5 4L12 4l2.5 7L19 7l2 10H3z"/><path d="M5 20h14"/><path d="M12 10l-1.5 3h3L12 16" fill="currentColor"/></svg>`,
};

export const COLOR_THEMES = {
  morado: {
    name: 'Morado',
    title: 'Hechicero Arcano',
    hex: '#9B59B6',
    light: '#BE90D4',
    dark: '#5B2C6F',
    glow: 'rgba(155, 89, 182, 0.45)',
    three: 0x9b59b6,
    threeLight: 0xd2a8f0,
    emoji: '✦',
    crest: DND_CRESTS.morado,
    pawnImg: ORIGINAL_ASSETS.pawns.morado,
  },
  azul: {
    name: 'Azul',
    title: 'Caballero Dragón',
    hex: '#5DADE2',
    light: '#AED6F1',
    dark: '#1B4F72',
    glow: 'rgba(93, 173, 226, 0.45)',
    three: 0x5dade2,
    threeLight: 0xaed6f1,
    emoji: '❖',
    crest: DND_CRESTS.azul,
    pawnImg: ORIGINAL_ASSETS.pawns.azul,
  },
  verde: {
    name: 'Verde',
    title: 'Guardabosques',
    hex: '#117A65',
    light: '#2ECC71',
    dark: '#0B5345',
    glow: 'rgba(46, 204, 113, 0.45)',
    three: 0x117a65,
    threeLight: 0x2ecc71,
    emoji: '◈',
    crest: DND_CRESTS.verde,
    pawnImg: ORIGINAL_ASSETS.pawns.verde,
  },
  amarillo: {
    name: 'Amarillo',
    title: 'Paladín Solar',
    hex: '#F1C40F',
    light: '#F7DC6F',
    dark: '#9A7D0A',
    glow: 'rgba(241, 196, 15, 0.45)',
    three: 0xf1c40f,
    threeLight: 0xf7dc6f,
    emoji: '★',
    crest: DND_CRESTS.amarillo,
    pawnImg: ORIGINAL_ASSETS.pawns.amarillo,
  },
};

export const EPIC_ABILITIES = {
  'Velocidad +1': {
    desc: 'Suma +1 al resultado de tu dado en cada turno.',
    uses: Infinity,
    icon: '✦',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M13 2 4 14h7l-1 8 10-12h-7l0-8z"/></svg>`,
  },
  'Escudo de Energía': {
    desc: 'Evita que una ficha sea comida por un enemigo.',
    uses: 3,
    icon: '❖',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M12 2 4 5.5v6.2c0 5 3.4 9.1 8 10.8 4.6-1.7 8-5.8 8-10.8V5.5L12 2z"/><circle cx="12" cy="11.5" r="2.6"/></svg>`,
  },
  'El Loco de los Portales': {
    desc: 'Usa portales sin necesidad de sacar 1 o 6.',
    uses: 3,
    icon: '◎',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><circle cx="12" cy="12" r="9"/><path d="M12 3a6 6 0 0 1 6 6c0 3.3-2.7 6-6 6a3 3 0 0 1-3-3c0-1.7 1.3-3 3-3"/></svg>`,
  },
  'Invocador Maestro': {
    desc: 'Invoca fichas de la base con un 3 (después de sacar la primera).',
    uses: 4,
    icon: '✧',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M12 2 14.8 9.2 22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2z"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>`,
  },
  'Lanzador de Ataques': {
    desc: 'Elimina automáticamente a un enemigo que caiga en tu casilla de inicio.',
    uses: 3,
    icon: '⚔',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M9.5 17.5 21 6V3h-3L6.5 14.5"/><path d="M5 16l-2 2"/></svg>`,
  },
  'Maestro Estratégico': {
    desc: 'Si sacas par y tienes 2+ fichas en juego, divide el movimiento entre dos de ellas.',
    uses: Infinity,
    icon: '◈',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="role-icon-svg"><path d="M6 20h12M7 16h10l-1.5-8h-7L7 16zM8 8V4h2.5v2h3V4H16v4"/></svg>`,
  },
};

// Rejilla perfectamente alineada 15x15 (índices 0..14) calibrada sobre el tablero original:
// pos(0) = 3.30%, pos(7) = 50.00%, pos(14) = 96.70%, paso exacto = 6.6714%
const STEP = (96.7 - 3.3) / 14;
const cell = (col, row) => ({
  x: Number((3.3 + col * STEP).toFixed(2)),
  y: Number((3.3 + row * STEP).toFixed(2)),
});

export const BOARD_MAP = {
  bases: {
    morado: {
      ...cell(2, 2),
      slots: [cell(1.15, 1.15), cell(2.85, 1.15), cell(1.15, 2.85), cell(2.85, 2.85), cell(2, 2)],
    },
    amarillo: {
      ...cell(12, 2),
      slots: [cell(11.15, 1.15), cell(12.85, 1.15), cell(11.15, 2.85), cell(12.85, 2.85), cell(12, 2)],
    },
    azul: {
      ...cell(2, 12),
      slots: [cell(1.15, 11.15), cell(2.85, 11.15), cell(1.15, 12.85), cell(2.85, 12.85), cell(2, 12)],
    },
    verde: {
      ...cell(12, 12),
      slots: [cell(11.15, 11.15), cell(12.85, 11.15), cell(11.15, 12.85), cell(12.85, 12.85), cell(12, 12)],
    },
  },
  portalGeneral: { id: 'p-gen', ...cell(7, 7), isPortal: 'general' },
  portalLinks: { sub1: 'sub3', sub3: 'sub1', sub2: 'sub4', sub4: 'sub2' },

  // Camino General (56 casillas perfectamente rectas y simétricas)
  generalPath: [
    // 0..2: Borde inferior (entrada verde -> inicio verde)
    { i: 0, ...cell(7, 14), isPortal: null, isEntry: 'verde', isStart: null },
    { i: 1, ...cell(8, 14), isPortal: null, isEntry: null, isStart: null },
    { i: 2, ...cell(9, 14), isPortal: null, isEntry: null, isStart: 'verde' },
    // 3..7: Subiendo brazo inferior derecho hasta sub2
    { i: 3, ...cell(9, 13), isPortal: null, isEntry: null, isStart: null },
    { i: 4, ...cell(9, 12), isPortal: null, isEntry: null, isStart: null },
    { i: 5, ...cell(9, 11), isPortal: null, isEntry: null, isStart: null },
    { i: 6, ...cell(9, 10), isPortal: null, isEntry: null, isStart: null },
    { i: 7, ...cell(9, 9), isPortal: 'sub2', isEntry: null, isStart: null },
    // 8..12: Derecha brazo derecho inferior
    { i: 8, ...cell(10, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 9, ...cell(11, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 10, ...cell(12, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 11, ...cell(13, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 12, ...cell(14, 9), isPortal: null, isEntry: null, isStart: null },
    // 13..16: Borde derecho (entrada amarillo -> inicio amarillo)
    { i: 13, ...cell(14, 8), isPortal: null, isEntry: null, isStart: null },
    { i: 14, ...cell(14, 7), isPortal: null, isEntry: 'amarillo', isStart: null },
    { i: 15, ...cell(14, 6), isPortal: null, isEntry: null, isStart: null },
    { i: 16, ...cell(14, 5), isPortal: null, isEntry: null, isStart: 'amarillo' },
    // 17..21: Izquierda brazo derecho superior hasta sub3
    { i: 17, ...cell(13, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 18, ...cell(12, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 19, ...cell(11, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 20, ...cell(10, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 21, ...cell(9, 5), isPortal: 'sub3', isEntry: null, isStart: null },
    // 22..26: Subiendo brazo superior derecho
    { i: 22, ...cell(9, 4), isPortal: null, isEntry: null, isStart: null },
    { i: 23, ...cell(9, 3), isPortal: null, isEntry: null, isStart: null },
    { i: 24, ...cell(9, 2), isPortal: null, isEntry: null, isStart: null },
    { i: 25, ...cell(9, 1), isPortal: null, isEntry: null, isStart: null },
    { i: 26, ...cell(9, 0), isPortal: null, isEntry: null, isStart: null },
    // 27..30: Borde superior (entrada morado -> inicio morado)
    { i: 27, ...cell(8, 0), isPortal: null, isEntry: null, isStart: null },
    { i: 28, ...cell(7, 0), isPortal: null, isEntry: 'morado', isStart: null },
    { i: 29, ...cell(6, 0), isPortal: null, isEntry: null, isStart: null },
    { i: 30, ...cell(5, 0), isPortal: null, isEntry: null, isStart: 'morado' },
    // 31..35: Bajando brazo superior izquierdo hasta sub4
    { i: 31, ...cell(5, 1), isPortal: null, isEntry: null, isStart: null },
    { i: 32, ...cell(5, 2), isPortal: null, isEntry: null, isStart: null },
    { i: 33, ...cell(5, 3), isPortal: null, isEntry: null, isStart: null },
    { i: 34, ...cell(5, 4), isPortal: null, isEntry: null, isStart: null },
    { i: 35, ...cell(5, 5), isPortal: 'sub4', isEntry: null, isStart: null },
    // 36..40: Izquierda brazo izquierdo superior
    { i: 36, ...cell(4, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 37, ...cell(3, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 38, ...cell(2, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 39, ...cell(1, 5), isPortal: null, isEntry: null, isStart: null },
    { i: 40, ...cell(0, 5), isPortal: null, isEntry: null, isStart: null },
    // 41..44: Borde izquierdo (entrada azul -> inicio azul)
    { i: 41, ...cell(0, 6), isPortal: null, isEntry: null, isStart: null },
    { i: 42, ...cell(0, 7), isPortal: null, isEntry: 'azul', isStart: null },
    { i: 43, ...cell(0, 8), isPortal: null, isEntry: null, isStart: null },
    { i: 44, ...cell(0, 9), isPortal: null, isEntry: null, isStart: 'azul' },
    // 45..49: Derecha brazo izquierdo inferior hasta sub1
    { i: 45, ...cell(1, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 46, ...cell(2, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 47, ...cell(3, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 48, ...cell(4, 9), isPortal: null, isEntry: null, isStart: null },
    { i: 49, ...cell(5, 9), isPortal: 'sub1', isEntry: null, isStart: null },
    // 50..55: Bajando brazo inferior izquierdo
    { i: 50, ...cell(5, 10), isPortal: null, isEntry: null, isStart: null },
    { i: 51, ...cell(5, 11), isPortal: null, isEntry: null, isStart: null },
    { i: 52, ...cell(5, 12), isPortal: null, isEntry: null, isStart: null },
    { i: 53, ...cell(5, 13), isPortal: null, isEntry: null, isStart: null },
    { i: 54, ...cell(5, 14), isPortal: null, isEntry: null, isStart: null },
    { i: 55, ...cell(6, 14), isPortal: null, isEntry: null, isStart: null },
  ],

  // Caminos Finales (5 pasos exactos alineados al centro)
  finalPaths: {
    morado: [cell(7, 1), cell(7, 2), cell(7, 3), cell(7, 4), cell(7, 5)],
    azul: [cell(1, 7), cell(2, 7), cell(3, 7), cell(4, 7), cell(5, 7)],
    verde: [cell(7, 13), cell(7, 12), cell(7, 11), cell(7, 10), cell(7, 9)],
    amarillo: [cell(13, 7), cell(12, 7), cell(11, 7), cell(10, 7), cell(9, 7)],
  },
};

export function getPawnCoords(pawn) {
  if (pawn.state === 'base') {
    const slots = BOARD_MAP.bases[pawn.color].slots;
    const idx = parseInt(pawn.id.split('-')[1], 10) || 0;
    return slots[idx % slots.length];
  }
  if (pawn.state === 'portal-nexus' || pawn.state === 'portal') {
    return BOARD_MAP.portalGeneral;
  }
  if (pawn.state === 'general') {
    return BOARD_MAP.generalPath[pawn.pathIndex] || BOARD_MAP.generalPath[0];
  }
  if (pawn.state === 'final' || pawn.state === 'finished') {
    const fp = BOARD_MAP.finalPaths[pawn.color];
    const safeIdx = Math.max(0, Math.min(pawn.pathIndex, fp.length - 1));
    return fp[safeIdx];
  }
  return BOARD_MAP.portalGeneral;
}
