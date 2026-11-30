'use strict';
/* Ember Clash — pure combat simulation (no DOM, deterministic).
   Fixed 60 Hz steps. One world = one match, best of 3 rounds, 60 s timer.
   Fighters: idle / walk / jump / crouch / attack / hit / block / rush / ko / win. */

function ecMakeFighter(def, x, facing) {
  return {
    key: def.key, def,
    x, y: EC_CONFIG.view.groundY, vx: 0, vy: 0, facing,
    hp: 100, meter: 0, rounds: 0,
    state: 'idle', stateT: 0,
    attack: null,      // {id, t, landed}
    rushDist: 0,
    guard: false,
    onGround: true,
  };
}

function createWorld(seed) {
  const cfg = EC_CONFIG;
  const w = {
    seed: seed || 1,
    rng: ecRng(seed || 1),
    frame: 0,
    phase: 'intro',    // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    round: 1,
    timer: cfg.timerStart * cfg.fps,
    hitstop: 0,
    banner: 'ROUND 1',
    bannerT: 0,
    winner: null,      // match winner key
    roundWinner: null, // last round winner key ('draw' on timeout tie)
    p1: ecMakeFighter(cfg.fighters.kira, cfg.fighters.kira.startX, 1),
    p2: ecMakeFighter(cfg.fighters.bram, cfg.fighters.bram.startX, -1),
    projectiles: [],
    events: [],
    _shotId: 0,
  };
  return w;
}

function ecResetPositions(w) {
  const cfg = EC_CONFIG;
  for (const f of [w.p1, w.p2]) {
    f.x = f.def.startX;
    f.y = cfg.view.groundY;
    f.vx = 0; f.vy = 0;
    f.hp = 100;
    f.state = 'idle'; f.stateT = 0;
    f.attack = null; f.rushDist = 0;
    f.onGround = true;
  }
  w.p1.facing = 1;
  w.p2.facing = -1;
  w.projectiles.length = 0;
  w.timer = cfg.timerStart * cfg.fps;
}

function ecStartRound(w) {
  ecResetPositions(w);
  w.phase = 'intro';
  w.phaseT = 0;
  w.banner = 'ROUND ' + w.round;
  w.bannerT = 0;
  w.roundWinner = null;
  w.events.push({ type: 'round', round: w.round });
}

function ecEndRound(w, winnerKey) {
  w.roundWinner = winnerKey;
  w.phase = 'roundEnd';
  w.phaseT = 0;
  if (winnerKey && winnerKey !== 'draw') {
    const f = winnerKey === 'kira' ? w.p1 : w.p2;
    f.rounds += 1;
    f.state = 'win'; f.stateT = 0;
    if (f.rounds >= EC_CONFIG.roundsToWin) {
      w.winner = winnerKey;
    }
  }
}

function ecTryAttack(w, f, id) {
  const cfg = EC_CONFIG;
  if (f.state !== 'idle' && f.state !== 'walk' && f.state !== 'crouch') return false;
  if (id === 'special') {
    if (f.meter < cfg.meter.specialCost) return false;
    f.meter -= cfg.meter.specialCost;
    if (f.key === 'kira') {
      const sp = cfg.specials.kira;
      w.projectiles.push({
        id: ++w._shotId, owner: 'kira',
        x: f.x + f.facing * 60, y: f.y - 84,
        vx: f.facing * sp.speed / cfg.fps, dmg: sp.dmg, r: sp.radius || sp.r, life: sp.life,
      });
      w.events.push({ type: 'special', x: f.x, y: f.y - 84, who: 'kira' });
    } else {
      f.state = 'rush'; f.stateT = 0; f.rushDist = 0;
      w.events.push({ type: 'special', x: f.x, y: f.y - 84, who: 'bram' });
    }
    f.state = f.key === 'kira' ? 'attack' : f.state;
    if (f.key === 'kira') {
      f.attack = { id: 'special', t: 0, landed: true }; // no melee hit; the bolt does the work
    }
    return true;
  }
  f.attack = { id, t: 0, landed: false };
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  return true;
}

function ecResolveStrike(w, atk, def, move, dmg, knock, hitstop, isProjectile) {
  const cfg = EC_CONFIG;
  const dx = def.x - atk.x;
  const dir = dx >= 0 ? 1 : -1;
  const facingAttacker = atk.facing === dir;
  const guarding = def.guard && def.state !== 'hit' && def.state !== 'ko' &&
    (def.state === 'idle' || def.state === 'walk' || def.state === 'crouch' || def.state === 'block') &&
    def.facing === -dir;
  if (!facingAttacker) return false;
  if (guarding) {
    def.hp = Math.max(1, def.hp - cfg.guardChip);
    def.state = 'block'; def.stateT = 10;
    def.vx = dir * 2.5;
    def.meter = Math.min(cfg.meter.max, def.meter + 4);
    atk.meter = Math.min(cfg.meter.max, atk.meter + cfg.meter.onBlock);
    w.events.push({ type: 'block', x: def.x - dir * 40, y: def.y - 90, who: def.key });
    return true;
  }
  def.hp = Math.max(0, def.hp - dmg);
  def.state = 'hit'; def.stateT = 0;
  def.stunT = isProjectile ? 16 : (dmg >= 11 ? 20 : 12);
  def.vx = dir * Math.min(17, knock * 0.05);
  def.attack = null;
  atk.meter = Math.min(cfg.meter.max, atk.meter + (move ? move.meter : 12));
  def.meter = Math.min(cfg.meter.max, def.meter + cfg.meter.onTaken);
  w.hitstop = hitstop;
  w.events.push({ type: 'hit', x: def.x - dir * 40, y: def.y - 90, who: def.key, heavy: dmg >= 11 });
  if (def.hp <= 0) {
    def.state = 'ko'; def.stateT = 0;
    def.vx = dir * 6;
    w.banner = 'K.O.!';
    w.bannerT = 0;
    w.events.push({ type: 'ko', x: def.x, y: def.y - 80, who: def.key });
    ecEndRound(w, atk.key);
  }
  return true;
}

function ecStepFighter(w, f, foe, input) {
  const cfg = EC_CONFIG;
  const bodyW = cfg.phys.bodyW;
  f.stateT += 1;

  // Face the opponent whenever free to act.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  f.guard = !!input.guard && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block');

  switch (f.state) {
    case 'idle':
    case 'walk': {
      if (input.jump && f.onGround) {
        f.vy = cfg.phys.jumpV;
        f.onGround = false;
        f.state = 'jump'; f.stateT = 0;
        w.events.push({ type: 'jump', x: f.x, y: f.y, who: f.key });
        break;
      }
      if (input.guard) { f.state = 'crouch'; f.stateT = 0; f.vx = 0; break; }
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      f.vx = dir * cfg.phys.walk;
      f.state = dir !== 0 ? 'walk' : 'idle';
      if (input.jab) ecTryAttack(w, f, 'jab');
      else if (input.heavy) ecTryAttack(w, f, 'heavy');
      else if (input.special) ecTryAttack(w, f, 'special');
      break;
    }
    case 'crouch': {
      f.vx = 0;
      if (!input.guard) { f.state = 'idle'; f.stateT = 0; break; }
      if (input.jump && f.onGround) {
        f.vy = cfg.phys.jumpV; f.onGround = false;
        f.state = 'jump'; f.stateT = 0;
        break;
      }
      if (input.jab) ecTryAttack(w, f, 'jab');
      else if (input.heavy) ecTryAttack(w, f, 'heavy');
      else if (input.special) ecTryAttack(w, f, 'special');
      break;
    }
    case 'jump': {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      f.vx = dir * cfg.phys.walk * 0.9;
      break;
    }
    case 'attack': {
      const mv = cfg.moves[f.attack.id];
      f.attack.t += 1;
      const t = f.attack.t;
      if (t === mv.startup + 1) w.events.push({ type: 'swing', x: f.x + f.facing * 60, y: f.y - 90, who: f.key });
      if (!f.attack.landed && t > mv.startup && t <= mv.startup + mv.active) {
        const dx = Math.abs(foe.x - f.x);
        const inFront = Math.sign(foe.x - f.x) === f.facing || dx < 30;
        const inRange = dx < mv.reach + bodyW / 2;
        const inHeight = Math.abs(foe.y - f.y) < 110;
        if (inFront && inRange && inHeight && foe.state !== 'ko') {
          f.attack.landed = true;
          ecResolveStrike(w, f, foe, mv, mv.dmg, mv.knock, mv.hitstop, false);
        }
      }
      if (t >= mv.startup + mv.active + mv.recover) {
        f.attack = null;
        f.state = 'idle'; f.stateT = 0;
      }
      break;
    }
    case 'rush': {
      const sp = cfg.specials.bram;
      f.vx = f.facing * sp.speed / cfg.fps;
      f.rushDist += Math.abs(f.vx);
      const dx = Math.abs(foe.x - f.x);
      if (foe.state !== 'ko' && dx < 72 && Math.abs(foe.y - f.y) < 110) {
        ecResolveStrike(w, f, foe, null, sp.dmg, 380, sp.hitstop, false);
        f.state = 'attack'; f.stateT = 0;
        f.attack = { id: 'special', t: 14, landed: true };
        f.vx = 0;
        break;
      }
      if (f.rushDist >= sp.distance || f.x <= 70 || f.x >= EC_CONFIG.view.w - 70) {
        f.state = 'attack'; f.stateT = 0;
        f.attack = { id: 'special', t: 14, landed: true };
        f.vx = 0;
      }
      break;
    }
    case 'hit':
    case 'block': {
      const dur = f.state === 'hit' ? (f.stunT || 16) : 10;
      if (f.stateT >= dur) { f.state = 'idle'; f.stateT = 0; }
      break;
    }
    case 'ko':
    case 'win':
      f.vx = 0;
      break;
    default:
      break;
  }

  // Physics: gravity, ground, walls, friction.
  f.vy += cfg.phys.gravity;
  f.x += f.vx;
  f.y += f.vy;
  if (f.y >= cfg.view.groundY) {
    if (!f.onGround && f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
    f.y = cfg.view.groundY;
    f.vy = 0;
    f.onGround = true;
  }
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block') {
    f.vx *= cfg.phys.friction;
    if (Math.abs(f.vx) < 0.05) f.vx = 0;
  }
  if (f.x < 60) f.x = 60;
  if (f.x > EC_CONFIG.view.w - 60) f.x = EC_CONFIG.view.w - 60;
}

function ecStepProjectiles(w) {
  const cfg = EC_CONFIG;
  for (let i = w.projectiles.length - 1; i >= 0; i--) {
    const pr = w.projectiles[i];
    pr.x += pr.vx;
    pr.life -= 1;
    const foe = pr.owner === 'kira' ? w.p2 : w.p1;
    const atk = pr.owner === 'kira' ? w.p1 : w.p2;
    if (foe.state !== 'ko' && Math.abs(pr.x - foe.x) < pr.r + 34 && Math.abs(pr.y - (foe.y - 80)) < 95) {
      ecResolveStrike(w, atk, foe, null, pr.dmg, 130, cfg.hitstop.special, true);
      w.projectiles.splice(i, 1);
      continue;
    }
    if (pr.life <= 0 || pr.x < 20 || pr.x > cfg.view.w - 20) w.projectiles.splice(i, 1);
  }
}

function ecPushApart(w) {
  const a = w.p1, b = w.p2;
  const min = 56;
  const dx = b.x - a.x;
  if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 100) {
    const push = (min - Math.abs(dx)) / 2 || 1;
    const dir = dx >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
}

function ecStepWorld(w, p1input, p2input) {
  w.frame += 1;
  w.events.length = 0;

  if (w.hitstop > 0) {
    w.hitstop -= 1;
    return w;
  }

  switch (w.phase) {
    case 'intro': {
      w.phaseT += 1;
      if (w.phaseT === 55) { w.banner = 'FIGHT!'; w.bannerT = 0; w.events.push({ type: 'round' }); }
      if (w.phaseT >= 85) {
        w.phase = 'fight'; w.phaseT = 0;
        w.banner = null;
      }
      break;
    }
    case 'fight': {
      if (w.frame % 60 === 0) w.timer -= 60;
      if (w.timer <= 0) {
        w.timer = 0;
        w.banner = 'TIME!';
        w.bannerT = 0;
        const win = w.p1.hp === w.p2.hp ? 'draw' : (w.p1.hp > w.p2.hp ? 'kira' : 'bram');
        ecEndRound(w, win);
        break;
      }
      ecStepFighter(w, w.p1, w.p2, p1input);
      ecStepFighter(w, w.p2, w.p1, p2input);
      ecStepProjectiles(w);
      ecPushApart(w);
      break;
    }
    case 'roundEnd': {
      w.phaseT += 1;
      if (w.phaseT >= 110) {
        if (w.winner) {
          w.phase = 'matchEnd';
          w.phaseT = 0;
          w.banner = null;
          w.events.push({ type: 'matchEnd', winner: w.winner });
        } else {
          if (w.roundWinner && w.roundWinner !== 'draw') w.round += 1;
          ecStartRound(w);
        }
      }
      break;
    }
    case 'matchEnd':
    default:
      w.phaseT += 1;
      break;
  }
  return w;
}

// Debug helper: run a scripted match headlessly and return the trace.
function ecSimulate(seed, script) {
  const w = createWorld(seed);
  const trace = [];
  const total = script.length;
  for (let i = 0; i < total; i++) {
    const s = script[i] || {};
    ecStepWorld(w, s.p1 || {}, s.p2 || {});
    if (w.events.length) trace.push({ frame: w.frame, events: w.events.slice() });
    if (w.phase === 'matchEnd') break;
  }
  return { world: w, trace };
}
