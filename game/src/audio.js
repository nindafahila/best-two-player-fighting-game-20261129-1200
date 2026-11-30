'use strict';
/* Ember Clash — synthesized sound effects (WebAudio, no audio files). */

const ECAudio = {
  ctx: null,
  muted: false,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch { /* audio unavailable: stay silent */ }
  },

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  _noise(dur, vol, cutoff) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff || 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
  },

  swing() { this._noise(0.09, 0.08, 2400); },
  hit(heavy) {
    this._noise(heavy ? 0.16 : 0.1, heavy ? 0.28 : 0.18, heavy ? 900 : 1400);
    this._tone(heavy ? 90 : 140, heavy ? 0.16 : 0.09, 'triangle', 0.22, 55);
  },
  block() { this._tone(620, 0.07, 'square', 0.08, 420); this._noise(0.06, 0.1, 3200); },
  jump() { this._tone(240, 0.12, 'sine', 0.1, 520); },
  special() { this._tone(180, 0.3, 'sawtooth', 0.12, 980); this._noise(0.25, 0.1, 2600); },
  ko() {
    this._tone(220, 0.5, 'sawtooth', 0.16, 40);
    this._noise(0.4, 0.22, 700);
  },
  select() { this._tone(660, 0.08, 'sine', 0.12, 880); },
  chime() {
    this._tone(880, 0.35, 'sine', 0.1);
    this._tone(1318, 0.45, 'sine', 0.07);
  },
  bounce() { this._tone(300, 0.08, 'sine', 0.08, 180); },
  round() { this._tone(523, 0.14, 'square', 0.1); this._tone(784, 0.22, 'square', 0.1); },
};
