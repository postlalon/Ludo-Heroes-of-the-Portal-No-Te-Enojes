// Motor de Audio RPG — Música tranquila/misteriosa y efectos estilo Zelda / Final Fantasy
// 100% Web Audio API sintetizado (sin archivos externos pesados)

let audioCtx = null;
let sfxMuted = false;
let musicMuted = false;
let bgmTimer = null;
let bgmPlaying = false;
let bgmStep = 0;

function ensureContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', volume = 0.2, delay = 0, slideTo = null) {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

// Música de menú inspirada en Zelda: Ocarina of Time (File Select / Great Fairy's Fountain)
// Arpegios cristalinos de arpa descendentes sobre acordes cálidos y oníricos (Fmaj7 -> Em7 -> Dm9 -> Cmaj7)
const FAIRY_ARPEGGIOS = [
  // Compás 1: Fmaj7 brillante (arpegio en cascada de 16 notas)
  [880.0, 783.99, 659.25, 587.33, 659.25, 587.33, 523.25, 440.0, 523.25, 440.0, 392.0, 349.23, 440.0, 523.25, 659.25, 783.99],
  // Compás 2: Em7 etéreo
  [783.99, 739.99, 587.33, 493.88, 587.33, 493.88, 440.0, 392.0, 440.0, 392.0, 329.63, 293.66, 392.0, 493.88, 587.33, 739.99],
  // Compás 3: Dm9 nostálgico
  [739.99, 659.25, 523.25, 440.0, 523.25, 440.0, 392.0, 329.63, 392.0, 349.23, 293.66, 261.63, 349.23, 440.0, 523.25, 659.25],
  // Compás 4: Cmaj7 / G6 luminoso (resolución serena)
  [659.25, 587.33, 493.88, 392.0, 493.88, 392.0, 329.63, 293.66, 329.63, 392.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0],
];

const FAIRY_PADS = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [130.81, 196.0, 246.94, 329.63], // Cmaj7
];

function playHarpPluck(freq, volume = 0.042) {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();
  const hGain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(freq * 2, now);

  gain.gain.setValueAtTime(0.0004, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0004, now + 1.35);

  hGain.gain.setValueAtTime(0.0003, now);
  hGain.gain.linearRampToValueAtTime(volume * 0.32, now + 0.012);
  hGain.gain.exponentialRampToValueAtTime(0.0003, now + 0.65);

  osc.connect(gain);
  harmonic.connect(hGain);
  gain.connect(ctx.destination);
  hGain.connect(ctx.destination);

  osc.start(now);
  harmonic.start(now);
  osc.stop(now + 1.4);
  harmonic.stop(now + 0.7);
}

function playLongPadTone(freq, duration, volume = 0.022, type = 'sine') {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0004, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.45);
  gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.08);
}

export function startMenuMusic() {
  if (musicMuted || sfxMuted || bgmPlaying) return;
  const ctx = ensureContext();
  if (!ctx) return;
  bgmPlaying = true;

  const tick = () => {
    if (!bgmPlaying || musicMuted || sfxMuted) {
      bgmPlaying = false;
      return;
    }
    const barIdx = Math.floor(bgmStep / 16) % FAIRY_ARPEGGIOS.length;
    const noteIdx = bgmStep % 16;
    const note = FAIRY_ARPEGGIOS[barIdx][noteIdx];

    // Arpa cristalina continua estilo File Select de Ocarina of Time
    playHarpPluck(note, noteIdx % 4 === 0 ? 0.048 : 0.036);

    // Colchón suave de cuerdas / ocarina al inicio de cada compás
    if (noteIdx === 0) {
      const chord = FAIRY_PADS[barIdx];
      chord.forEach((f, idx) => {
        setTimeout(() => {
          if (bgmPlaying && !musicMuted && !sfxMuted) {
            playLongPadTone(f, 3.6, 0.018, 'sine');
          }
        }, idx * 70);
      });
    }

    bgmStep++;
    bgmTimer = setTimeout(tick, 185);
  };
  tick();
}

export function stopMenuMusic() {
  bgmPlaying = false;
  clearTimeout(bgmTimer);
  bgmTimer = null;
}

export function isMuted() {
  return sfxMuted;
}

export function isMusicMuted() {
  return musicMuted;
}

export function toggleMute() {
  sfxMuted = !sfxMuted;
  if (sfxMuted) stopMenuMusic();
  return sfxMuted;
}

export function toggleMusic() {
  musicMuted = !musicMuted;
  if (musicMuted) stopMenuMusic();
  else startMenuMusic();
  return musicMuted;
}

export function playSound(name) {
  if (sfxMuted) return;
  switch (name) {
    case 'click':
      // Cursor cristalino estilo Final Fantasy
      playTone(880, 0.055, 'triangle', 0.14, 0);
      playTone(1318.5, 0.065, 'sine', 0.1, 0.03);
      break;

    case 'dice':
      // Sonido rítmico de dado rodando
      [310, 420, 350, 490, 390, 560, 620].forEach((f, i) =>
        playTone(f, 0.06, 'triangle', 0.1, i * 0.06)
      );
      break;

    case 'move':
      // Paso ligero tipo tablero RPG
      playTone(392, 0.07, 'sine', 0.16, 0);
      playTone(523.25, 0.08, 'triangle', 0.12, 0.05);
      break;

    case 'summon':
      // Arpegio de invocación mágica (estilo Zelda Fairy)
      [392, 493.88, 587.33, 783.99].forEach((f, i) =>
        playTone(f, 0.24, 'triangle', 0.18, i * 0.065)
      );
      break;

    case 'step':
      // Toque corto de ficha saltando casilla por casilla
      playTone(460, 0.045, 'sine', 0.09, 0, 540);
      break;

    case 'portal':
      // Resonancia misteriosa y dimensional (sub-bajo profundo + acorde menor 9 etéreo + eco envolvente)
      playTone(110, 1.35, 'sine', 0.16, 0, 73.42);
      playTone(111.4, 1.35, 'triangle', 0.08, 0.02, 74.1);
      [220, 261.63, 329.63, 392.0, 493.88, 622.25, 493.88].forEach((f, i) => {
        playTone(f, 0.72, 'sine', 0.095, i * 0.09, f * 0.985);
        playTone(f * 1.006, 0.65, 'triangle', 0.045, i * 0.09 + 0.04);
      });
      break;

    case 'capture':
      // Impacto de batalla RPG + descenso
      playTone(220, 0.16, 'sawtooth', 0.22, 0, 110);
      playTone(164.81, 0.24, 'sawtooth', 0.22, 0.12, 82.41);
      playTone(523.25, 0.12, 'square', 0.1, 0.02);
      break;

    case 'shield':
      // Campana cristalina protectora
      playTone(659.25, 0.16, 'triangle', 0.2, 0);
      playTone(987.77, 0.3, 'sine', 0.18, 0.07);
      playTone(1318.5, 0.35, 'sine', 0.12, 0.14);
      break;

    case 'penalty':
      // Acorde de penalización (estilo error/trampa Zelda)
      playTone(311.13, 0.18, 'sawtooth', 0.18, 0);
      playTone(293.66, 0.18, 'sawtooth', 0.18, 0.16);
      playTone(277.18, 0.32, 'sawtooth', 0.2, 0.32);
      break;

    case 'goal':
      // Mini fanfarria tipo "tesoro / meta" de Zelda
      [440, 466.16, 493.88, 523.25, 659.25, 783.99].forEach((f, i) =>
        playTone(f, i === 5 ? 0.55 : 0.13, 'triangle', 0.22, i * 0.085)
      );
      break;

    case 'level_up':
      // Subida de nivel estilo Final Fantasy
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
        playTone(f, i === 4 ? 0.5 : 0.16, 'triangle', 0.2, i * 0.075)
      );
      break;

    case 'level_down':
      // Pérdida de nivel en Modo Progreso
      [440, 392, 349.23, 293.66].forEach((f, i) =>
        playTone(f, 0.2, 'sine', 0.17, i * 0.09)
      );
      break;

    case 'winner':
      // Fanfarria inspirada en Final Fantasy Victory!
      const notes = [
        [523.25, 0.12, 0.0],
        [523.25, 0.12, 0.13],
        [523.25, 0.12, 0.26],
        [523.25, 0.32, 0.39],
        [415.3, 0.32, 0.72],
        [466.16, 0.32, 1.05],
        [523.25, 0.18, 1.38],
        [466.16, 0.14, 1.57],
        [523.25, 0.75, 1.72],
      ];
      for (const [f, dur, d] of notes) {
        playTone(f, dur, 'triangle', 0.24, d);
        playTone(f / 2, dur, 'sine', 0.12, d);
      }
      break;

    default:
      break;
  }
}
