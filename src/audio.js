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

// Melodía relajada y cálida en tonalidad mayor (inspirada en el intro de Zelda: Ocarina of Time)
// Acordes luminosos Cmaj7 -> Fmaj7 -> G6 -> Cmaj7 + flauta/ocarina suave de notas largas
const OCARINA_MELODY = [
  523.25, 659.25, 783.99, 659.25, // C5 - E5 - G5 - E5
  587.33, 659.25, 523.25, 392.00, // D5 - E5 - C5 - G4
  440.00, 523.25, 659.25, 587.33, // A4 - C5 - E5 - D5
  523.25, 587.33, 659.25, 523.25, // C5 - D5 - E5 - C5
];

const OCARINA_CHORDS = [
  [130.81, 196.00, 246.94, 329.63], // Cmaj7 (cálido y luminoso)
  [174.61, 220.00, 261.63, 329.63], // Fmaj7 (esperanzador)
  [196.00, 246.94, 293.66, 329.63], // G6 (sereno)
  [130.81, 196.00, 261.63, 329.63], // Cmaj (reposo cálido)
];

function playLongPadTone(freq, duration, volume = 0.045, type = 'sine') {
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0005, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.28);
  gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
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
    const note = OCARINA_MELODY[bgmStep % OCARINA_MELODY.length];
    // Voz de ocarina pura y cálida (senoidal con armónico suave)
    playLongPadTone(note, 2.5, 0.048, 'sine');
    playLongPadTone(note / 2, 2.2, 0.015, 'triangle');

    // Acompañamiento suave tipo piano/arpa cada 4 tiempos
    if (bgmStep % 4 === 0) {
      const chord = OCARINA_CHORDS[Math.floor((bgmStep % 16) / 4)];
      chord.forEach((f, idx) => {
        setTimeout(() => {
          if (bgmPlaying && !musicMuted && !sfxMuted) {
            playLongPadTone(f, 4.2, 0.024, 'sine');
          }
        }, idx * 90);
      });
    }

    bgmStep++;
    bgmTimer = setTimeout(tick, 960);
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

    case 'portal':
      // Teletransporte místico ascendente (estilo Zelda Warp)
      [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) =>
        playTone(f, 0.28, 'sine', 0.16, i * 0.05)
      );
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
