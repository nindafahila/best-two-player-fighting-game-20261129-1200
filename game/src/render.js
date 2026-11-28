// Everything on screen: the twilight dojo courtyard, two vector-drawn fighters whose pose
// follows their state, hit sparks and dust, the health/timer/meter HUD, and the title, pause,
// how-to and match-end screens with clickable buttons (their rectangles are exposed so the
// loop can answer mouse clicks).
import { BODY_H, BODY_W, CROUCH_H } from './world.js';
import { FIELD, FIGHTERS, FONT, PALETTE, ROUND } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_HOWTO = 'howto';

const W = FIELD.width;
const H = FIELD.height;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const buttons = [];

  function drawBackground(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, 560);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 560);
    // Low sun with a slow pulse.
    const pulse = 1 + Math.sin(t * 0.7) * 0.02;
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(640, 430, 62 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 430, 92 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Mountains, far then near.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(180, 380); ctx.lineTo(330, 500); ctx.lineTo(520, 350);
    ctx.lineTo(700, 520); ctx.lineTo(900, 390); ctx.lineTo(1080, 520);
    ctx.lineTo(1280, 400); ctx.lineTo(1280, 560); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(120, 460); ctx.lineTo(300, 560); ctx.lineTo(560, 470);
    ctx.lineTo(820, 560); ctx.lineTo(1060, 470); ctx.lineTo(1280, 560);
    ctx.lineTo(1280, 560); ctx.closePath(); ctx.fill();
    // Torii gate, left of centre, and the dojo roofline on the right.
    ctx.fillStyle = PALETTE.torii;
    ctx.fillRect(120, 330, 150, 14);
    ctx.fillRect(105, 306, 180, 12);
    ctx.fillRect(138, 344, 12, 216);
    ctx.fillRect(240, 344, 12, 216);
    ctx.fillStyle = PALETTE.dojoRoof;
    ctx.beginPath();
    ctx.moveTo(950, 470); ctx.lineTo(1280, 470); ctx.lineTo(1280, 500);
    ctx.lineTo(950, 500); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(930, 470); ctx.lineTo(1300, 470); ctx.lineTo(1270, 440);
    ctx.lineTo(960, 440); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.dojoWall;
    ctx.fillRect(980, 500, 300, 60);
    // Paper lanterns swaying gently.
    for (const [lx, ly, s] of [[330, 470, 1], [700, 450, 0.85], [1180, 480, 0.9]]) {
      const sway = Math.sin(t * 0.9 + lx) * 3;
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, ly - 46); ctx.lineTo(lx + sway, ly); ctx.stroke();
      ctx.fillStyle = PALETTE.lantern;
      ctx.beginPath();
      ctx.ellipse(lx + sway, ly + 14, 13 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 207, 110, 0.35)';
      ctx.beginPath();
      ctx.ellipse(lx + sway, ly + 14, 24 * s, 30 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wooden floor with plank lines.
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, 560, W, 160);
    ctx.fillStyle = PALETTE.floorDark;
    for (let x = 0; x < W; x += 90) ctx.fillRect(x, 560, 3, 160);
    ctx.fillStyle = PALETTE.floorLine;
    ctx.fillRect(0, 560, W, 4);
    ctx.fillRect(0, 640, W, 3);
  }

  function drawShadow(f) {
    const h = f.y - FIELD.groundY;
    const squash = Math.max(0.4, 1 - Math.abs(h) / 400);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, FIELD.groundY + 8, 46 * squash + 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Pose joints for a fighter: returns shoulder, hip, head, hands and feet in screen space. */
  function pose(f) {
    const dir = f.facing;
    const hipY = f.y - 78;
    const bob = f.state === 'idle' ? Math.sin(f.animT * 3) * 3 : 0;
    const crouch = f.state === 'crouch' || f.state === 'block' || f.state === 'blockstun';
    const hip = { x: f.x, y: hipY + bob - (crouch ? 26 : 0) };
    const head = { x: f.x + dir * 4, y: hip.y - 52 - (crouch ? -8 : 0) };
    const shoulder = { x: f.x, y: hip.y - 34 };
    let frontHand = { x: f.x + dir * 26, y: hip.y - 22 };
    let backHand = { x: f.x - dir * 18, y: hip.y - 10 };
    let frontFoot = { x: f.x + dir * 20, y: f.y };
    let backFoot = { x: f.x - dir * 20, y: f.y };
    if (f.state === 'walk') {
      const s = Math.sin(f.animT * 10);
      frontFoot = { x: f.x + dir * (14 + s * 16), y: f.y - Math.max(0, s) * 8 };
      backFoot = { x: f.x - dir * (14 + s * 16), y: f.y - Math.max(0, -s) * 8 };
      frontHand = { x: f.x + dir * (22 - s * 8), y: hip.y - 20 };
    } else if (f.state === 'jump') {
      frontFoot = { x: f.x + dir * 16, y: f.y - 26 };
      backFoot = { x: f.x - dir * 14, y: f.y - 18 };
      frontHand = { x: f.x + dir * 24, y: hip.y - 40 };
    } else if (f.state === 'block' || f.state === 'blockstun') {
      frontHand = { x: f.x + dir * 30, y: hip.y - 44 };
      backHand = { x: f.x + dir * 26, y: hip.y - 18 };
    } else if (f.state === 'attack' && f.attack) {
      const mv = f.attack;
      const total = { jab: 15, heavy: 32, special: 34 }[mv] ?? 15;
      const p = Math.min(1, f.attackFrame / total);
      const ext = mv === 'jab' ? Math.sin(Math.min(1, p * 2.4) * Math.PI) : Math.sin(Math.min(1, p * 1.8) * Math.PI);
      if (mv === 'jab') {
        frontHand = { x: f.x + dir * (26 + ext * 62), y: hip.y - 34 };
        backHand = { x: f.x - dir * 16, y: hip.y - 8 };
      } else if (mv === 'heavy') {
        frontFoot = { x: f.x + dir * (20 + ext * 92), y: f.y - 34 - ext * 26 };
        frontHand = { x: f.x + dir * 20, y: hip.y - 44 };
        backHand = { x: f.x - dir * 22, y: hip.y - 6 };
      } else {
        frontHand = { x: f.x + dir * (26 + ext * 30), y: hip.y - 36 };
      }
    } else if (f.state === 'charge') {
      frontHand = { x: f.x + dir * 34, y: hip.y - 30 };
      backHand = { x: f.x - dir * 20, y: hip.y - 12 };
      frontFoot = { x: f.x + dir * 30, y: f.y - 6 };
      backFoot = { x: f.x - dir * 26, y: f.y };
    } else if (f.state === 'hit') {
      frontHand = { x: f.x - dir * 10, y: hip.y - 46 };
      backHand = { x: f.x - dir * 26, y: hip.y - 14 };
      head.x = f.x - dir * 8;
    } else if (f.state === 'win') {
      frontHand = { x: f.x + dir * 16, y: hip.y - 78 };
      backHand = { x: f.x - dir * 20, y: hip.y - 30 };
    }
    return { hip, head, shoulder, frontHand, backHand, frontFoot, backFoot, crouch };
  }

  function drawFighter(f) {
    if (f.state === 'ko') {
      // Lying flat on the floor, eyes shut.
      ctx.save();
      ctx.translate(f.x, FIELD.groundY + 4);
      ctx.rotate(f.facing * 0.06);
      ctx.fillStyle = f.def.dark;
      rr(ctx, -70, -26, 140, 26, 12); ctx.fill();
      ctx.fillStyle = f.def.body;
      ctx.beginPath(); ctx.arc(78 * f.facing, -14, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.def.trim;
      ctx.fillRect(78 * f.facing - 16, -20, 32, 4);
      ctx.restore();
      return;
    }
    const p = pose(f);
    const dir = f.facing;
    const d = f.def;
    // Back arm, back leg, torso, head, front leg, front arm: far limbs first.
    limb(ctx, p.hip.x, p.hip.y, p.backFoot.x, p.backFoot.y, 13, d.dark);
    limb(ctx, p.shoulder.x, p.shoulder.y, p.backHand.x, p.backHand.y, 11, d.dark);
    // Torso: a gi top with a belt.
    ctx.fillStyle = d.body;
    ctx.beginPath();
    ctx.moveTo(p.hip.x - 24, p.hip.y + 6);
    ctx.lineTo(p.shoulder.x - 20, p.shoulder.y - 4);
    ctx.lineTo(p.shoulder.x + 20, p.shoulder.y - 4);
    ctx.lineTo(p.hip.x + 24, p.hip.y + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.accent;
    ctx.fillRect(p.hip.x - 24, p.hip.y - 2, 48, 8);
    // Head with hair or horns, and a face that looks toward the foe.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(p.head.x, p.head.y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1210';
    ctx.beginPath(); ctx.arc(p.head.x + dir * 7, p.head.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
    if (d.key === 'kira') {
      // Headband with flowing tails and a topknot.
      ctx.fillStyle = d.accent;
      ctx.fillRect(p.head.x - 18, p.head.y - 14, 36, 6);
      ctx.beginPath();
      ctx.moveTo(p.head.x - dir * 16, p.head.y - 11);
      ctx.lineTo(p.head.x - dir * 44, p.head.y - 2 + Math.sin(f.animT * 5) * 5);
      ctx.lineTo(p.head.x - dir * 40, p.head.y + 6);
      ctx.lineTo(p.head.x - dir * 14, p.head.y - 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath(); ctx.arc(p.head.x - 2, p.head.y - 14, 9, Math.PI, 0); ctx.fill();
      // Ember scarf trailing behind.
      ctx.fillStyle = '#ff7a2e';
      ctx.beginPath();
      ctx.moveTo(p.shoulder.x - dir * 8, p.shoulder.y + 2);
      ctx.lineTo(p.shoulder.x - dir * 52, p.shoulder.y + 10 + Math.sin(f.animT * 6) * 6);
      ctx.lineTo(p.shoulder.x - dir * 48, p.shoulder.y + 20);
      ctx.lineTo(p.shoulder.x - dir * 6, p.shoulder.y + 12);
      ctx.closePath(); ctx.fill();
    } else {
      // Horned helm and heavy pauldrons.
      ctx.fillStyle = '#5d6b7a';
      ctx.beginPath(); ctx.arc(p.head.x, p.head.y - 4, 18, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e8e2d0';
      ctx.beginPath();
      ctx.moveTo(p.head.x - 14, p.head.y - 12);
      ctx.quadraticCurveTo(p.head.x - 34, p.head.y - 30, p.head.x - 30, p.head.y - 6);
      ctx.lineTo(p.head.x - 18, p.head.y - 4);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p.head.x + 14, p.head.y - 12);
      ctx.quadraticCurveTo(p.head.x + 34, p.head.y - 30, p.head.x + 30, p.head.y - 6);
      ctx.lineTo(p.head.x + 18, p.head.y - 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = d.dark;
      ctx.beginPath(); ctx.arc(p.shoulder.x - 16, p.shoulder.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.shoulder.x + 16, p.shoulder.y, 12, 0, Math.PI * 2); ctx.fill();
      // Beard.
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath();
      ctx.moveTo(p.head.x - 10, p.head.y + 8);
      ctx.lineTo(p.head.x + 10, p.head.y + 8);
      ctx.lineTo(p.head.x + dir * 4, p.head.y + 26);
      ctx.closePath(); ctx.fill();
    }
    limb(ctx, p.hip.x, p.hip.y, p.frontFoot.x, p.frontFoot.y, 14, d.body);
    limb(ctx, p.shoulder.x, p.shoulder.y, p.frontHand.x, p.frontHand.y, 12, d.body);
    // Fist.
    ctx.fillStyle = d.trim;
    ctx.beginPath(); ctx.arc(p.frontHand.x, p.frontHand.y, 8, 0, Math.PI * 2); ctx.fill();
    // Guard flash while blocking.
    if (f.state === 'block' || f.state === 'blockstun') {
      ctx.strokeStyle = 'rgba(159, 232, 255, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x + dir * 34, f.y - 92, 30, -1.2, 1.2);
      ctx.stroke();
    }
  }

  function drawProjectiles(world) {
    for (const p of world.projectiles) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
      glow.addColorStop(0, '#fff3c4');
      glow.addColorStop(0.4, '#ff9a3c');
      glow.addColorStop(1, 'rgba(232, 73, 47, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, flip) {
    ctx.fillStyle = PALETTE.barBack;
    rr(ctx, x, y, w, h, 6); ctx.fill();
    const fw = Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac)));
    ctx.fillStyle = color;
    if (flip) rr(ctx, x + w - 2 - fw, y + 2, fw, h - 4, 4);
    else rr(ctx, x + 2, y + 2, fw, h - 4, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudFrame;
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 6); ctx.stroke();
  }

  function drawHUD(world) {
    ctx.fillStyle = PALETTE.hudBack;
    rr(ctx, 24, 18, 1232, 92, 12); ctx.fill();
    const [a, b] = world.fighters;
    // Names and health.
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(a.def.name, 44, 46);
    ctx.textAlign = 'right';
    ctx.fillText(b.def.name, 1236, 46);
    bar(44, 54, 500, 22, a.hp / ROUND.maxHp, PALETTE.p1bar, false);
    bar(736, 54, 500, 22, b.hp / ROUND.maxHp, PALETTE.p2bar, true);
    // Round pips.
    for (let i = 0; i < ROUND.winsToTakeMatch; i += 1) {
      ctx.fillStyle = i < a.roundsWon ? PALETTE.p1bar : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(60 + i * 24, 92, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < b.roundsWon ? PALETTE.p2bar : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(1220 - i * 24, 92, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Timer in the middle.
    ctx.fillStyle = '#1c1440';
    ctx.beginPath(); ctx.arc(640, 62, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.hudFrame;
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    const secs = Math.max(0, Math.ceil(world.timerFrames / 60));
    ctx.fillText(String(secs), 640, 71);
    // Meter bars under the health bars.
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('METER', 44, 108);
    bar(110, 96, 220, 10, a.meter / ROUND.maxMeter, PALETTE.meter, false);
    ctx.textAlign = 'right';
    ctx.fillText(a.def.specialName.toUpperCase(), 556, 108);
    ctx.textAlign = 'right';
    ctx.fillText('METER', 1236, 108);
    bar(950, 96, 220, 10, b.meter / ROUND.maxMeter, PALETTE.meter, true);
    ctx.textAlign = 'left';
    ctx.fillText(b.def.specialName.toUpperCase(), 724, 108);
    // Round label.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(`ROUND ${world.round}`, 640, 122);
  }

  function banner(world, t) {
    if (!world.banner) return;
    const age = world.bannerT;
    const pop = age < 0.15 ? age / 0.15 : 1;
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = `900 84px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 10, 30, 0.9)';
    ctx.strokeText(world.banner.text, 0, 0);
    ctx.fillStyle = world.banner.text === 'K.O.!' ? '#ff5a2e' : PALETTE.text;
    ctx.fillText(world.banner.text, 0, 0);
    if (world.banner.sub) {
      ctx.font = `700 24px ${FONT}`;
      ctx.lineWidth = 6;
      ctx.strokeText(world.banner.sub, 0, 44);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(world.banner.sub, 0, 44);
    }
    ctx.restore();
  }

  function button(x, y, w, h, label, id, primary) {
    buttons.push({ x, y, w, h, id });
    ctx.fillStyle = primary ? '#ff5a2e' : 'rgba(255, 246, 230, 0.14)';
    rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.hudFrame;
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 10); ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  }

  function fighterCard(x, y, w, fighter, controls) {
    ctx.fillStyle = 'rgba(12, 8, 24, 0.66)';
    rr(ctx, x, y, w, 250, 14); ctx.fill();
    ctx.strokeStyle = fighter.accent;
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, 250, 14); ctx.stroke();
    // Big silhouette swatch.
    ctx.fillStyle = fighter.body;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 78, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(x + w / 2, y + 62, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fighter.accent;
    ctx.font = `900 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(fighter.name, x + w / 2, y + 158);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(fighter.title, x + w / 2, y + 182);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText(controls, x + w / 2, y + 210);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText(fighter.blurb, x + w / 2, y + 232);
  }

  function drawTitle(world, extras) {
    drawBackground(world.fighters[0].animT);
    // The two fighters stand at ease behind the title.
    const [a, b] = world.fighters;
    drawShadow(a); drawShadow(b);
    drawFighter(a); drawFighter(b);
    ctx.fillStyle = 'rgba(12, 8, 24, 0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = `900 96px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 10, 30, 0.95)';
    ctx.strokeText('EMBER CLASH', 640, 150);
    const grad = ctx.createLinearGradient(0, 80, 0, 155);
    grad.addColorStop(0, '#ffd23e');
    grad.addColorStop(1, '#ff5a2e');
    ctx.fillStyle = grad;
    ctx.fillText('EMBER CLASH', 640, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('A two-player fighting game — two fighters, one courtyard, best of three rounds.', 640, 192);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Jabs, heavy kicks with long reach, a guard that reads, and a meter special each.', 640, 220);
    fighterCard(180, 250, 400, FIGHTERS[0], 'A / D move · W jump · S guard');
    fighterCard(700, 250, 400, FIGHTERS[1], '← / → move · ↑ jump · ↓ guard');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('P1 — F jab · G heavy · H Ember Bolt (50 meter)', 380, 522);
    ctx.fillText('P2 — , jab · . heavy · / Horn Rush (50 meter)', 900, 522);
    button(440, 560, 220, 56, '▶  START FIGHT', 'start', true);
    button(680, 560, 220, 56, 'HOW TO PLAY', 'howto', false);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText('Keyboard and mouse. Click START or press Enter. P pauses; M mutes.', 640, 650);
    if (extras.record) {
      ctx.fillText(extras.record, 640, 676);
    }
  }

  function drawHowTo() {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText('HOW TO PLAY', 640, 90);
    const rows = [
      ['Move', 'P1: A / D', 'P2: ← / →'],
      ['Jump', 'P1: W', 'P2: ↑'],
      ['Guard (hold)', 'P1: S', 'P2: ↓'],
      ['Jab — fast, short reach', 'P1: F', 'P2: ,'],
      ['Heavy — slow, long reach, big knockback', 'P1: G', 'P2: .'],
      ['Special — costs 50 meter', 'P1: H Ember Bolt', 'P2: / Horn Rush'],
      ['Pause / mute', 'P or Esc', 'M'],
    ];
    ctx.font = `400 20px ${FONT}`;
    rows.forEach((r, i) => {
      const y = 150 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(r[0], 240, y);
      ctx.fillText(r[1], 640, y);
      ctx.fillText(r[2], 900, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Guard blocks frontal attacks for 1 chip damage. Build meter by hitting and taking hits.', 640, 560);
    ctx.fillText('Win a round by emptying the other fighter’s health bar — or by leading when the clock hits zero.', 640, 590);
    ctx.fillText('First to 2 rounds takes the match.', 640, 620);
    button(530, 640, 220, 52, 'BACK', 'back', true);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', 640, 320);
    ctx.font = `400 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or click below to keep fighting.', 640, 360);
    button(530, 400, 220, 56, 'RESUME', 'resume', true);
  }

  function drawMatchEnd(world) {
    const winner = world.fighters[world.matchWinner];
    ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = `900 72px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 10, 30, 0.9)';
    ctx.strokeText(`${winner.def.name} WINS`, 640, 300);
    ctx.fillStyle = winner.def.accent;
    ctx.fillText(`${winner.def.name} WINS`, 640, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`Champion of the Ember Clash — ${world.fighters[0].roundsWon} : ${world.fighters[1].roundsWon}`, 640, 350);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Press Enter or click REMATCH to fight again.', 640, 386);
    button(440, 430, 400, 56, '↻  REMATCH', 'rematch', true);
  }

  return {
    buttons,
    draw(world, screen, extras = {}) {
      buttons.length = 0;
      const t = world.fighters[0].animT;
      ctx.save();
      if (world.shake > 0) {
        ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      }
      if (screen === SCREEN_TITLE) { drawTitle(world, extras); ctx.restore(); return; }
      if (screen === SCREEN_HOWTO) { drawHowTo(); ctx.restore(); return; }
      drawBackground(t);
      for (const f of world.fighters) drawShadow(f);
      // The fighter further back (higher y) draws first; both stand on one line, so draw P1 then P2.
      drawFighter(world.fighters[0]);
      drawFighter(world.fighters[1]);
      drawProjectiles(world);
      drawParticles(world);
      drawHUD(world);
      banner(world, t);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER || world.phase === 'matchEnd') drawMatchEnd(world);
      ctx.restore();
    },
  };
}
