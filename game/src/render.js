'use strict';
/* Ember Clash — canvas renderer: sunset dojo stage, vector fighters, HUD, screens.
   Pure drawing: reads the world, never mutates it (except its own particles). */

const ECButtons = {
  start: { x: 490, y: 520, w: 300, h: 64 },
  howto: { x: 490, y: 600, w: 300, h: 56 },
  back: { x: 490, y: 620, w: 300, h: 56 },
  resume: { x: 490, y: 400, w: 300, h: 64 },
  quit: { x: 490, y: 480, w: 300, h: 56 },
  rematch: { x: 400, y: 560, w: 220, h: 64 },
  title: { x: 660, y: 560, w: 220, h: 64 },
};

const ECRender = {
  particles: [],
  _t: 0,

  spark(x, y, color, n, speed) {
    for (let i = 0; i < (n || 10); i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (speed || 6) * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2,
        life: 22 + Math.floor(Math.random() * 14), max: 36,
        color: color || '#ffcf5e', size: 2 + Math.random() * 3,
      });
    }
  },

  consumeEvents(w) {
    for (const e of w.events) {
      if (e.type === 'hit') this.spark(e.x, e.y, e.heavy ? '#ff7a2a' : '#ffd75e', e.heavy ? 22 : 12, e.heavy ? 9 : 6);
      else if (e.type === 'block') this.spark(e.x, e.y, '#bfe8ff', 8, 4);
      else if (e.type === 'special') this.spark(e.x, e.y, '#ff9a3c', 16, 7);
      else if (e.type === 'ko') this.spark(e.x, e.y, '#ff5a2a', 34, 11);
    }
  },

  _rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },

  drawStage(ctx, t) {
    const W = 1280, H = 720, gy = EC_CONFIG.view.groundY;
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#2b1e4f');
    sky.addColorStop(0.45, '#c94b6b');
    sky.addColorStop(0.75, '#ff8c4a');
    sky.addColorStop(1, '#ffc46b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, gy + 4);
    // Sun.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(640, 470, 74, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.25)';
    ctx.beginPath(); ctx.arc(640, 470, 104, 0, Math.PI * 2); ctx.fill();
    // Mountains.
    ctx.fillStyle = '#4a2b5e';
    ctx.beginPath();
    ctx.moveTo(0, gy); ctx.lineTo(180, 430); ctx.lineTo(340, gy); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(880, gy); ctx.lineTo(1060, 400); ctx.lineTo(1280, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2149';
    ctx.beginPath();
    ctx.moveTo(420, gy); ctx.lineTo(640, 470); ctx.lineTo(880, gy); ctx.closePath(); ctx.fill();
    // Torii gate, far back.
    ctx.fillStyle = '#8c2f26';
    ctx.fillRect(560, 330, 160, 14);
    ctx.fillRect(576, 356, 128, 10);
    ctx.fillRect(588, 344, 16, 200);
    ctx.fillRect(676, 344, 16, 200);
    ctx.fillStyle = '#5e1f18';
    ctx.fillRect(552, 322, 176, 10);
    // Lanterns swaying gently.
    for (const lx of [150, 1130]) {
      const sway = Math.sin(t * 0.02 + lx) * 4;
      ctx.strokeStyle = '#3a2e1e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 120); ctx.lineTo(lx + sway, 170); ctx.stroke();
      ctx.fillStyle = '#ff5a3c';
      this._rr(ctx, lx + sway - 22, 170, 44, 62, 12); ctx.fill();
      ctx.fillStyle = '#ffd75e';
      ctx.fillRect(lx + sway - 22, 192, 44, 8);
      ctx.fillStyle = 'rgba(255,215,94,0.35)';
      ctx.beginPath(); ctx.arc(lx + sway, 201, 34 + Math.sin(t * 0.05) * 3, 0, Math.PI * 2); ctx.fill();
    }
    // Ground: packed sand with a stone strip.
    const gnd = ctx.createLinearGradient(0, gy, 0, H);
    gnd.addColorStop(0, '#c9a06a');
    gnd.addColorStop(1, '#8a6a42');
    ctx.fillStyle = gnd;
    ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = '#a8814f';
    ctx.fillRect(0, gy, W, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 26; i++) {
      const px = (i * 97) % 1280;
      ctx.beginPath(); ctx.ellipse(px, gy + 26 + (i % 5) * 14, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Soft shadows under the fighters are drawn by drawFighter.
  },

  drawFighter(ctx, f, t) {
    const cfg = EC_CONFIG;
    const def = f.def;
    const bob = f.state === 'idle' ? Math.sin(t * 0.08 + f.x) * 2 : 0;
    const crouch = f.state === 'crouch' || f.state === 'block' ? 16 : 0;
    const lying = f.state === 'ko';
    ctx.save();
    ctx.translate(f.x, f.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 6, lying ? 70 : 46, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (lying) {
      ctx.rotate(f.facing * Math.PI / 2 * 0.94);
      ctx.translate(0, -6);
    }
    ctx.scale(f.facing, 1);
    const lean = f.state === 'hit' ? -0.22 : f.state === 'rush' ? 0.3 : f.state === 'walk' ? 0.08 : 0;
    ctx.rotate(lean);
    const y0 = -crouch + bob;
    const skin = def.skin, cloth = def.cloth, dark = def.clothDark, accent = def.accent;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    // Legs.
    const step = f.state === 'walk' ? Math.sin(t * 0.35) * 14 : 0;
    const air = f.state === 'jump' ? -14 : 0;
    ctx.strokeStyle = dark;
    ctx.beginPath(); ctx.moveTo(-6, -58 + y0 + air); ctx.lineTo(-14 + step, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -58 + y0 + air); ctx.lineTo(16 - step, 0); ctx.stroke();
    // Torso (gi top).
    ctx.fillStyle = cloth;
    this._rr(ctx, -26, -118 + y0 + air, 52, 66, 14); ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-26, -118 + y0 + air, 52, 10);
    // Belt.
    ctx.fillStyle = accent;
    ctx.fillRect(-26, -62 + y0 + air, 52, 9);
    // Back arm.
    ctx.strokeStyle = skin;
    ctx.beginPath(); ctx.moveTo(-14, -104 + y0 + air); ctx.lineTo(-34, -72 + y0 + air); ctx.stroke();
    // Head.
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(4, -138 + y0 + air, 21, 0, Math.PI * 2); ctx.fill();
    // Hair / horns.
    if (f.key === 'kira') {
      ctx.fillStyle = def.hair;
      ctx.beginPath(); ctx.arc(2, -150 + y0 + air, 20, Math.PI, 0); ctx.fill();
      ctx.fillRect(-18, -152 + y0 + air, 40, 7);
      ctx.fillStyle = accent;
      ctx.fillRect(-16, -146 + y0 + air, 42, 5); // headband
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath(); ctx.arc(26, -158 + y0 + air, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#e8e0c8';
      ctx.beginPath(); ctx.moveTo(-12, -152 + y0 + air); ctx.quadraticCurveTo(-26, -178 + y0 + air, -6, -166 + y0 + air); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(16, -154 + y0 + air); ctx.quadraticCurveTo(34, -180 + y0 + air, 22, -162 + y0 + air); ctx.closePath(); ctx.fill();
      ctx.fillStyle = def.hair;
      ctx.beginPath(); ctx.arc(4, -148 + y0 + air, 19, Math.PI, 0); ctx.fill();
    }
    // Eyes (angry when attacking, wide when hit).
    const eyeY = -140 + y0 + air;
    ctx.fillStyle = '#1d1210';
    if (f.state === 'hit' || f.state === 'ko') {
      ctx.beginPath(); ctx.arc(10, eyeY, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(20, eyeY, 3.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillRect(8, eyeY - 2, 7, 3);
      ctx.fillRect(18, eyeY - 2, 7, 3);
    }
    // Front arm: pose by state.
    const ay = -104 + y0 + air;
    ctx.strokeStyle = skin;
    if (f.state === 'attack' && f.attack) {
      const mv = cfg.moves[f.attack.id];
      const tt = f.attack.t;
      const ext = tt <= mv.startup ? 0.25 + 0.75 * (tt / mv.startup) : tt <= mv.startup + mv.active ? 1 : 1 - (tt - mv.startup - mv.active) / mv.recover;
      const reach = 34 + ext * (f.attack.id === 'heavy' ? 62 : 44);
      ctx.beginPath(); ctx.moveTo(10, ay); ctx.lineTo(10 + reach, ay + 4); ctx.stroke();
      ctx.fillStyle = f.key === 'kira' ? '#ff6a00' : accent;
      ctx.beginPath(); ctx.arc(10 + reach, ay + 4, f.attack.id === 'heavy' ? 13 : 10, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'block' || f.state === 'crouch') {
      ctx.beginPath(); ctx.moveTo(10, ay); ctx.lineTo(34, ay + 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, ay + 12); ctx.lineTo(32, ay + 18); ctx.stroke();
    } else if (f.state === 'win') {
      ctx.beginPath(); ctx.moveTo(10, ay); ctx.lineTo(26, ay - 34); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(28, ay - 38, 9, 0, Math.PI * 2); ctx.fill();
    } else {
      const swing = f.state === 'walk' ? Math.sin(t * 0.35 + 1.2) * 8 : 0;
      ctx.beginPath(); ctx.moveTo(10, ay); ctx.lineTo(28, ay + 22 + swing); ctx.stroke();
    }
    // Ember glow on Kira's fists / Bram's horns when meter is full.
    if (f.meter >= cfg.meter.specialCost) {
      ctx.fillStyle = f.key === 'kira' ? 'rgba(255,106,0,0.5)' : 'rgba(55,224,200,0.45)';
      ctx.beginPath(); ctx.arc(30, ay + 6, 12 + Math.sin(t * 0.15) * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  drawProjectiles(ctx, w) {
    for (const pr of w.projectiles) {
      const grad = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r + 10);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.4, '#ff9a3c');
      grad.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r + 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,154,60,0.5)';
      ctx.beginPath(); ctx.ellipse(pr.x - Math.sign(pr.vx) * 26, pr.y, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  },

  drawHUD(ctx, w) {
    const cfg = EC_CONFIG;
    // Health bars.
    this._healthBar(ctx, 60, 36, 470, 30, w.p1.hp, w.p1.def.cloth, false);
    this._healthBar(ctx, 750, 36, 470, 30, w.p2.hp, w.p2.def.cloth, true);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('P1 · KIRA', 60, 92);
    ctx.textAlign = 'right';
    ctx.fillText('BRAM · P2', 1220, 92);
    // Timer.
    ctx.fillStyle = '#2b1e4f';
    ctx.beginPath(); ctx.arc(640, 56, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(640, 56, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(w.timer / 60)), 640, 66);
    // Round pips.
    for (let i = 0; i < cfg.roundsToWin; i++) {
      ctx.fillStyle = i < w.p1.rounds ? '#ffd75e' : 'rgba(255,255,255,0.3)';
      ctx.beginPath(); ctx.arc(84 + i * 26, 116, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < w.p2.rounds ? '#ffd75e' : 'rgba(255,255,255,0.3)';
      ctx.beginPath(); ctx.arc(1196 - i * 26, 116, 9, 0, Math.PI * 2); ctx.fill();
    }
    // Meter bars (bottom corners).
    this._meterBar(ctx, 60, 668, 300, 16, w.p1.meter, w.p1.def.accent, false);
    this._meterBar(ctx, 920, 668, 300, 16, w.p2.meter, w.p2.def.accent, true);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText('METER — H: SPECIAL', 60, 660);
    ctx.textAlign = 'right';
    ctx.fillText('SPECIAL: /', 1220, 660);
  },

  _healthBar(ctx, x, y, w, h, hp, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    this._rr(ctx, x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
    const frac = Math.max(0, hp / 100);
    const fw = w * frac;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    if (flip) { this._rr(ctx, x + w - fw, y, fw, h, 6); ctx.fill(); }
    else { this._rr(ctx, x, y, fw, h, 6); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(flip ? x + w - fw : x, y, Math.min(fw, 60), 5);
  },

  _meterBar(ctx, x, y, w, h, meter, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    this._rr(ctx, x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
    const frac = meter / EC_CONFIG.meter.max;
    ctx.fillStyle = color;
    const fw = w * frac;
    if (flip) { this._rr(ctx, x + w - fw, y, fw, h, 6); ctx.fill(); }
    else { this._rr(ctx, x, y, fw, h, 6); ctx.fill(); }
  },

  drawBanner(ctx, w) {
    if (!w.banner) return;
    const pop = w.bannerT < 8 ? 0.7 + (w.bannerT / 8) * 0.3 : 1;
    ctx.save();
    ctx.translate(640, 330);
    ctx.scale(pop, pop);
    ctx.font = 'bold 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#2b1e4f';
    ctx.strokeText(w.banner, 0, 0);
    ctx.fillStyle = w.banner === 'K.O.!' ? '#ff4d2a' : '#ffd75e';
    ctx.fillText(w.banner, 0, 0);
    ctx.restore();
  },

  _button(ctx, r, label, hover) {
    ctx.fillStyle = hover ? '#ffd75e' : '#ff8c4a';
    this._rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = '#2b1e4f'; ctx.lineWidth = 3;
    this._rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
    ctx.fillStyle = '#2b1e4f';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 9);
  },

  _hover(r, m) {
    return m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;
  },

  drawTitle(ctx, ui, t) {
    ctx.fillStyle = 'rgba(20,12,40,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.font = 'bold 110px sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#2b1e4f';
    ctx.strokeText('EMBER CLASH', 640, 190);
    const g = ctx.createLinearGradient(0, 110, 0, 200);
    g.addColorStop(0, '#ffd75e');
    g.addColorStop(1, '#ff6a00');
    ctx.fillStyle = g;
    ctx.fillText('EMBER CLASH', 640, 190);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('KIRA  vs  BRAM  ·  best of 3  ·  60 seconds a round', 640, 235);
    // Fighter cards.
    this._card(ctx, 300, 300, EC_CONFIG.fighters.kira, t);
    this._card(ctx, 780, 300, EC_CONFIG.fighters.bram, t);
    this._button(ctx, ECButtons.start, 'START FIGHT', this._hover(ECButtons.start, ui.mouse));
    this._button(ctx, ECButtons.howto, 'HOW TO PLAY', this._hover(ECButtons.howto, ui.mouse));
    ctx.font = '16px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('Two players, one keyboard. First to win 2 rounds takes the match.', 640, 692);
  },

  _card(ctx, x, y, def, t) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    this._rr(ctx, x, y, 200, 190, 16); ctx.fill();
    ctx.strokeStyle = def.accent; ctx.lineWidth = 3;
    this._rr(ctx, x, y, 200, 190, 16); ctx.stroke();
    // Mini fighter bust.
    ctx.fillStyle = def.skin;
    ctx.beginPath(); ctx.arc(x + 100, y + 78, 34, 0, Math.PI * 2); ctx.fill();
    if (def.key === 'kira') {
      ctx.fillStyle = def.hair;
      ctx.beginPath(); ctx.arc(x + 100, y + 62, 33, Math.PI, 0); ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.fillRect(x + 66, y + 66, 68, 8);
    } else {
      ctx.fillStyle = '#e8e0c8';
      ctx.beginPath(); ctx.moveTo(x + 70, y + 58); ctx.quadraticCurveTo(x + 58, y + 22, x + 82, y + 48); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 130, y + 58); ctx.quadraticCurveTo(x + 142, y + 22, x + 118, y + 48); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#1d1210';
    ctx.fillRect(x + 88, y + 74, 10, 4);
    ctx.fillRect(x + 106, y + 74, 10, 4);
    ctx.fillStyle = def.cloth;
    this._rr(ctx, x + 62, y + 116, 76, 34, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.name.toUpperCase(), x + 100, y + 140 + 34);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = def.accent;
    ctx.fillText(def.title, x + 100, y + 140 + 58);
  },

  drawHowTo(ctx, ui) {
    ctx.fillStyle = 'rgba(20,12,40,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOW TO PLAY', 640, 110);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    const rows = [
      ['P1 — Kira', 'A / D move · W jump · S guard · F jab · G heavy · H special (Ember Bolt)'],
      ['P2 — Bram', '← / → move · ↑ jump · ↓ guard · , jab · . heavy · / special (Horn Rush)'],
      ['Rounds', 'First to 2 round wins takes the match. 60 seconds per round.'],
      ['Meter', 'Landing hits and blocking builds meter. 50 meter = one special.'],
      ['Guard', 'Hold guard and face your rival to block. Blocking takes 1 chip damage.'],
      ['Pause / mute', 'P pauses, M mutes. Click the buttons, or press Enter to start.'],
    ];
    let y = 180;
    for (const [a, b] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd75e';
      ctx.fillText(a, 240, y);
      ctx.fillStyle = '#fff';
      ctx.fillText(b, 430, y);
      y += 52;
    }
    this._button(ctx, ECButtons.back, 'BACK', this._hover(ECButtons.back, ui.mouse));
  },

  drawPause(ctx, ui) {
    ctx.fillStyle = 'rgba(20,12,40,0.6)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 330);
    this._button(ctx, ECButtons.resume, 'RESUME', this._hover(ECButtons.resume, ui.mouse));
    this._button(ctx, ECButtons.quit, 'QUIT TO TITLE', this._hover(ECButtons.quit, ui.mouse));
  },

  drawEnd(ctx, w, ui) {
    ctx.fillStyle = 'rgba(20,12,40,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    const def = w.winner === 'kira' ? EC_CONFIG.fighters.kira : EC_CONFIG.fighters.bram;
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#2b1e4f';
    ctx.strokeText(def.name.toUpperCase() + ' WINS!', 640, 260);
    ctx.fillStyle = '#ffd75e';
    ctx.fillText(def.name.toUpperCase() + ' WINS!', 640, 260);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('The ' + def.title + ' takes the match, ' + w.p1.rounds + ' – ' + w.p2.rounds + '.', 640, 310);
    this._button(ctx, ECButtons.rematch, 'REMATCH', this._hover(ECButtons.rematch, ui.mouse));
    this._button(ctx, ECButtons.title, 'TITLE', this._hover(ECButtons.title, ui.mouse));
  },

  // Update particles, draw the whole frame for the current screen.
  renderFrame(ctx, w, ui) {
    this._t += 1;
    const t = this._t;
    if (w) this.consumeEvents(w);
    // Particles update.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 1;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    ctx.clearRect(0, 0, 1280, 720);
    this.drawStage(ctx, t);
    const screen = ui.screen;
    if (screen === 'title') {
      if (w) { this.drawFighter(ctx, w.p1, t); this.drawFighter(ctx, w.p2, t); }
      this.drawTitle(ctx, ui, t);
    } else if (screen === 'howto') {
      this.drawHowTo(ctx, ui);
    } else if (w) {
      this.drawFighter(ctx, w.p1, t);
      this.drawFighter(ctx, w.p2, t);
      this.drawProjectiles(ctx, w);
      this.drawHUD(ctx, w);
      this.drawBanner(ctx, w);
      if (screen === 'pause') this.drawPause(ctx, ui);
      if (screen === 'end') this.drawEnd(ctx, w, ui);
    }
    // Particles on top.
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
};
