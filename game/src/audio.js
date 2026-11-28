// Synthesised sound effects: no audio files, every sound is an oscillator (and a little
// filtered noise) built by the Web Audio API. Audio starts only after a user gesture, so the
// context is created lazily on the first input.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* sound is decoration; never break the game */ }
}

function noise(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  } catch { /* sound is decoration */ }
}

/** Named effects the world fires: jab thud, heavy boom, guard clink, fireball, charge, KO gong. */
export const sfx = {
  jab() { noise(0.08, 0.5, 900); tone(180, 0.07, 'square', 0.18, 90); },
  heavy() { noise(0.16, 0.7, 400); tone(120, 0.16, 'sine', 0.4, 45); },
  block() { tone(1400, 0.06, 'square', 0.12, 900); noise(0.05, 0.25, 3000); },
  jump() { tone(300, 0.12, 'sine', 0.08, 520); },
  fireball() { noise(0.3, 0.4, 1200); tone(520, 0.28, 'sawtooth', 0.1, 180); },
  charge() { noise(0.25, 0.5, 300); tone(90, 0.25, 'sawtooth', 0.22, 220); },
  ko() { tone(196, 0.7, 'sine', 0.35, 98); tone(392, 0.5, 'triangle', 0.15, 392); noise(0.4, 0.3, 200); },
  round() { tone(660, 0.1, 'square', 0.15); tone(880, 0.16, 'square', 0.15); },
  select() { tone(740, 0.07, 'triangle', 0.18, 990); },
};
