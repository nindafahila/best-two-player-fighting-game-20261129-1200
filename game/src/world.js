// The fight itself: two fighters, fixed-step physics, three moves each with distinct reach and
// recovery, guard, meter, projectiles, hitstop, knockback, a 60-second clock and best-of-three
// rounds. No DOM here, so the same code runs in the browser and in a headless test.
import { FIELD, FIGHTERS, MOVES, PHYSICS, ROUND, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;
export const EVENT_JUMP = 64;

export const BODY_W = 54;
export const BODY_H = 148;
export const CROUCH_H = 100;

const FRAMES = (seconds) => Math.max(1, Math.round(seconds / STEP));

function makeFighter(def, x, facing) {
  return {
    def, x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    hp: ROUND.maxHp, meter: 0, roundsWon: 0,
    state: 'idle', stateT: 0, attack: null, attackFrame: 0, hasHit: false,
    onGround: true, prev: { jab: false, heavy: false, special: false },
    animT: Math.random() * 10,
  };
}

export function createWorld(random) {
  const world = {
    random,
    fighters: [makeFighter(FIGHTERS[0], 430, 1), makeFighter(FIGHTERS[1], 850, -1)],
    projectiles: [],
    particles: [],
    phase: 'title',
    phaseT: 0,
    round: 1,
    timerFrames: FRAMES(ROUND.timeSeconds),
    hitstop: 0,
    slowT: 0,
    shake: 0,
    banner: null,
    bannerT: 0,
    roundWinner: -1,
    matchWinner: -1,
    koShown: false,
  };
  return world;
}

function resetPositions(world) {
  const [a, b] = world.fighters;
  a.x = 430; b.x = 850;
  for (const f of world.fighters) {
    f.y = FIELD.groundY; f.vx = 0; f.vy = 0; f.hp = ROUND.maxHp; f.meter = 0;
    f.state = 'idle'; f.stateT = 0; f.attack = null; f.attackFrame = 0; f.hasHit = false;
    f.onGround = true;
  }
  a.facing = 1; b.facing = -1;
  world.projectiles = [];
  world.timerFrames = FRAMES(ROUND.timeSeconds);
  world.hitstop = 0; world.slowT = 0; world.shake = 0; world.koShown = false;
  world.roundWinner = -1;
}

export function startMatch(world) {
  world.round = 1;
  for (const f of world.fighters) f.roundsWon = 0;
  world.matchWinner = -1;
  resetPositions(world);
  world.phase = 'intro';
  world.phaseT = 0;
  setBanner(world, `ROUND 1`, 'First to take 2 rounds');
}

export function startRound(world) {
  resetPositions(world);
  world.phase = 'intro';
  world.phaseT = 0;
  setBanner(world, `ROUND ${world.round}`, world.round === 1 ? 'First to take 2 rounds' : 'Fight!');
}

function setBanner(world, text, sub) {
  world.banner = { text, sub: sub ?? '' };
  world.bannerT = 0;
}

function spawnSparks(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
      life: 0.28 + world.random() * 0.18, maxLife: 0.46,
      kind: 'spark', color, size: 3 + world.random() * 4,
    });
  }
}

function spawnDust(world, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      x: x + (world.random() - 0.5) * 40, y: y - 4,
      vx: (world.random() - 0.5) * 90, vy: -30 - world.random() * 60,
      life: 0.3 + world.random() * 0.2, maxLife: 0.5,
      kind: 'dust', color: '#c9a06a', size: 4,
    });
  }
}

function bodyRect(f) {
  const h = f.state === 'crouch' || f.state === 'block' ? CROUCH_H : BODY_H;
  return { x: f.x - BODY_W / 2, y: f.y - h, w: BODY_W, h };
}

function attackRect(f, move) {
  const front = f.x + (f.facing * BODY_W) / 2;
  return {
    x: f.facing === 1 ? front : front - move.reach,
    y: f.y - 132, w: move.reach, h: 112,
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function startAttack(world, f, key) {
  const move = MOVES[key];
  f.attack = key;
  f.attackFrame = 0;
  f.hasHit = false;
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  if (key === 'special' && f.def.specialKind === 'charge') {
    f.state = 'charge';
    f.vx = f.facing * 640;
  }
  return key === 'special' ? EVENT_SPECIAL : 0;
}

function applyHit(world, attacker, victim, move, blocked) {
  const facing = attacker.facing;
  if (blocked) {
    victim.hp = Math.max(1, victim.hp - 1);
    victim.state = 'blockstun';
    victim.stateT = 0;
    victim.stunFrames = move.blockstun;
    victim.vx = facing * move.pushback * 0.35;
    victim.meter = Math.min(ROUND.maxMeter, victim.meter + 4);
    spawnSparks(world, victim.x - facing * 30, victim.y - 95, '#9fe8ff', 6, 260);
    return EVENT_BLOCK;
  }
  victim.hp = Math.max(0, victim.hp - move.damage);
  victim.state = 'hit';
  victim.stateT = 0;
  victim.stunFrames = move.hitstun;
  victim.vx = facing * move.pushback;
  victim.vy = move.damage >= 11 ? -160 : 0;
  if (victim.vy !== 0) victim.onGround = false;
  victim.meter = Math.min(ROUND.maxMeter, victim.meter + 5);
  attacker.meter = Math.min(ROUND.maxMeter, attacker.meter + move.meter);
  world.hitstop = move.damage >= 11 ? 6 : 3;
  world.shake = move.damage >= 11 ? 9 : 4;
  spawnSparks(world, victim.x - facing * 20, victim.y - 95, '#ffe066', move.damage >= 11 ? 14 : 9, 420);
  if (victim.hp <= 0) return EVENT_HIT | EVENT_KO;
  return EVENT_HIT;
}

function tryAttackHit(world, attacker, victim, move) {
  if (attacker.hasHit) return 0;
  const hit = attackRect(attacker, move);
  if (!rectsOverlap(hit, bodyRect(victim))) return 0;
  attacker.hasHit = true;
  const blocked = (victim.state === 'block' || victim.state === 'blockstun')
    && victim.facing === -attacker.facing && victim.onGround;
  return applyHit(world, attacker, victim, move, blocked);
}

function endRound(world, winnerIndex) {
  world.roundWinner = winnerIndex;
  if (winnerIndex >= 0) {
    const winner = world.fighters[winnerIndex];
    winner.roundsWon += 1;
    winner.state = 'win';
    winner.stateT = 0;
  }
  const loser = winnerIndex >= 0 ? world.fighters[1 - winnerIndex] : null;
  if (loser && loser.hp > 0) { loser.state = 'idle'; loser.stateT = 0; }
  world.phase = 'roundEnd';
  world.phaseT = 0;
  if (winnerIndex >= 0 && world.fighters[winnerIndex].roundsWon >= ROUND.winsToTakeMatch) {
    world.matchWinner = winnerIndex;
    world.phase = 'matchEnd';
    setBanner(world, `${world.fighters[winnerIndex].def.name} WINS`, 'Champion of the Ember Clash');
    return EVENT_ROUND_END | EVENT_MATCH_END;
  }
  if (winnerIndex >= 0) setBanner(world, `${world.fighters[winnerIndex].def.name} TAKES THE ROUND`, `Round ${world.round} — first to ${ROUND.winsToTakeMatch}`);
  else setBanner(world, 'DRAW', 'Nobody takes the round');
  return EVENT_ROUND_END;
}

function stepFighter(world, f, foe, input, dt) {
  f.stateT += 1;
  f.animT += dt;
  const move = f.attack ? MOVES[f.attack] : null;

  if (f.state === 'ko' || f.state === 'win') {
    f.vx *= 0.9;
    f.x += f.vx * dt;
    return 0;
  }
  if (f.state === 'hit' || f.state === 'blockstun') {
    const limit = f.stunFrames ?? 14;
    f.x += f.vx * dt;
    f.vx *= Math.pow(0.001, dt);
    if (f.stateT >= limit) { f.state = 'idle'; f.stateT = 0; f.vx = 0; }
    return 0;
  }

  // Face the foe while free to act.
  if (f.state !== 'attack' && f.state !== 'charge') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  if (f.state === 'attack' || f.state === 'charge') {
    f.attackFrame += 1;
    const total = move.startup + move.active + move.recovery;
    if (f.state === 'charge') {
      f.x += f.vx * dt;
      const hit = tryAttackHit(world, f, foe, { ...move, reach: 80 });
      if (hit) return hit;
      if (f.attackFrame >= 24) { f.state = 'idle'; f.stateT = 0; f.attack = null; f.vx = 0; }
    } else {
      const active = f.attackFrame > move.startup && f.attackFrame <= move.startup + move.active;
      if (active) {
        const hit = tryAttackHit(world, f, foe, move);
        if (hit) return hit;
      }
      if (f.attack === 'special' && f.def.specialKind === 'fireball' && f.attackFrame === move.startup + 1) {
        world.projectiles.push({
          x: f.x + f.facing * 46, y: f.y - 96, vx: f.facing * 560,
          owner: world.fighters.indexOf(f), damage: MOVES.special.damage, life: 2.2,
        });
      }
      if (f.attackFrame >= total) { f.state = 'idle'; f.stateT = 0; f.attack = null; }
    }
    f.prev = { jab: !!input.jab, heavy: !!input.heavy, special: !!input.special };
    return 0;
  }

  // Free to act: walk, jump, guard, or start an attack. Air drift while airborne.
  const onGround = f.onGround;
  if (!onGround && input.move !== 0) f.x += input.move * f.def.speed * 0.55 * dt;
  if (input.block && onGround) {
    if (f.state !== 'block') { f.state = 'block'; f.stateT = 0; }
    f.vx = 0;
  } else if (input.jump && onGround) {
    f.vy = PHYSICS.jumpVelocity;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
    spawnDust(world, f.x, f.y, 4);
    f.prev = { jab: !!input.jab, heavy: !!input.heavy, special: !!input.special };
    return EVENT_JUMP;
  } else if (input.move !== 0 && onGround) {
    f.state = 'walk';
    f.x += input.move * f.def.speed * dt;
  } else if (onGround) {
    f.state = 'idle';
  }

  if (onGround) {
    const pressed = (key) => input[key] && !f.prev[key];
    if (pressed('jab')) return startAttack(world, f, 'jab');
    if (pressed('heavy')) return startAttack(world, f, 'heavy');
    if (pressed('special') && f.meter >= ROUND.specialCost) {
      f.meter -= ROUND.specialCost;
      return startAttack(world, f, 'special');
    }
  } else if (input.jab && !f.prev.jab && f.attack === null) {
    return startAttack(world, f, 'jab');
  }
  f.prev = { jab: !!input.jab, heavy: !!input.heavy, special: !!input.special };
  return 0;
}

function stepProjectiles(world, dt) {
  let events = 0;
  for (const p of world.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    if (Math.abs(p.vx) > 0 && world.random() < 0.6) {
      world.particles.push({
        x: p.x, y: p.y + (world.random() - 0.5) * 16, vx: -p.vx * 0.08, vy: (world.random() - 0.5) * 40,
        life: 0.25, maxLife: 0.25, kind: 'spark', color: '#ff9a3c', size: 3,
      });
    }
    const foe = world.fighters[1 - p.owner];
    if (foe.hp > 0 && foe.state !== 'ko') {
      const r = bodyRect(foe);
      if (p.x > r.x - 8 && p.x < r.x + r.w + 8 && p.y > r.y && p.y < r.y + r.h) {
        const blocked = (foe.state === 'block' || foe.state === 'blockstun') && foe.facing === -Math.sign(p.vx);
        events |= applyHit(world, world.fighters[p.owner], foe, MOVES.special, blocked);
        p.life = 0;
      }
    }
    if (p.x < -40 || p.x > FIELD.width + 40) p.life = 0;
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0);
  return events;
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function clampFighters(world) {
  for (const f of world.fighters) {
    f.x = Math.min(FIELD.rightBound, Math.max(FIELD.leftBound, f.x));
    if (!f.onGround) {
      f.vy += PHYSICS.gravity * STEP;
      f.y += f.vy * STEP;
      if (f.y >= FIELD.groundY) {
        f.y = FIELD.groundY;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; spawnDust(world, f.x, f.y, 5); }
        if (f.attack && f.state === 'attack') { /* air jab keeps its recovery */ }
      }
    }
  }
  // Fighters never pass through each other.
  const [a, b] = world.fighters;
  const minGap = BODY_W - 6;
  if (Math.abs(a.x - b.x) < minGap && a.hp > 0 && b.hp > 0) {
    const mid = (a.x + b.x) / 2;
    if (a.x < b.x) { a.x = mid - minGap / 2; b.x = mid + minGap / 2; }
    else { a.x = mid + minGap / 2; b.x = mid - minGap / 2; }
  }
}

/** Advance the world one fixed step. Returns an event bitmask for sound and announcements. */
export function stepWorld(world, inputP1, inputP2) {
  let events = 0;
  world.bannerT += STEP;

  if (world.hitstop > 0) {
    world.hitstop -= 1;
    stepParticles(world, STEP);
    return 0;
  }
  if (world.slowT > 0) world.slowT -= 1;

  if (world.phase === 'title') {
    for (const f of world.fighters) { f.animT += STEP; f.state = 'idle'; }
    stepParticles(world, STEP);
    return 0;
  }

  if (world.phase === 'intro') {
    world.phaseT += STEP;
    if (world.phaseT >= 0.55 && world.banner && world.banner.text.startsWith('ROUND')) {
      setBanner(world, 'FIGHT!', '');
    }
    if (world.phaseT >= ROUND.introSeconds) {
      world.phase = 'fight';
      world.banner = null;
    }
    stepParticles(world, STEP);
    return 0;
  }

  if (world.phase === 'roundEnd' || world.phase === 'matchEnd') {
    world.phaseT += STEP;
    for (const f of world.fighters) {
      f.animT += STEP;
      if (f.state === 'ko') { f.vx *= 0.9; f.x += f.vx * STEP; }
    }
    stepParticles(world, STEP);
    const wait = world.phase === 'matchEnd' ? 99 : ROUND.roundEndSeconds;
    if (world.phase === 'roundEnd' && world.phaseT >= wait) {
      world.round += 1;
      startRound(world);
    }
    return 0;
  }

  // phase === 'fight'
  world.timerFrames -= 1;
  events |= stepFighter(world, world.fighters[0], world.fighters[1], inputP1, STEP);
  events |= stepFighter(world, world.fighters[1], world.fighters[0], inputP2, STEP);
  events |= stepProjectiles(world, STEP);
  clampFighters(world);
  stepParticles(world, STEP);

  const [a, b] = world.fighters;
  if ((a.hp <= 0 || b.hp <= 0) && !world.koShown) {
    world.koShown = true;
    const winner = a.hp > 0 ? 0 : b.hp > 0 ? 1 : -1;
    if (winner >= 0) {
      world.fighters[winner].state = 'win';
      world.fighters[winner].stateT = 0;
      world.fighters[winner].attack = null;
    }
    world.fighters[0].state = a.hp <= 0 ? 'ko' : world.fighters[0].state;
    world.fighters[1].state = b.hp <= 0 ? 'ko' : world.fighters[1].state;
    if (a.hp <= 0) { a.vy = -260; a.onGround = false; }
    if (b.hp <= 0) { b.vy = -260; b.onGround = false; }
    world.slowT = FRAMES(ROUND.koSlowSeconds);
    world.shake = 12;
    setBanner(world, 'K.O.!', winner >= 0 ? `${world.fighters[winner].def.name} takes the round` : 'Double K.O.!');
    spawnSparks(world, (a.x + b.x) / 2, FIELD.groundY - 90, '#ffe066', 22, 520);
    events |= EVENT_KO;
    // The banner stays while the slow-motion plays; the round is scored after it.
    world.phase = 'roundEnd';
    world.phaseT = -ROUND.koSlowSeconds;
    world.roundWinner = winner;
    if (winner >= 0) {
      world.fighters[winner].roundsWon += 1;
      if (world.fighters[winner].roundsWon >= ROUND.winsToTakeMatch) {
        world.matchWinner = winner;
        world.phase = 'matchEnd';
        setBanner(world, 'K.O.!', `${world.fighters[winner].def.name} WINS THE MATCH`);
        return events | EVENT_ROUND_END | EVENT_MATCH_END;
      }
    }
    return events | EVENT_ROUND_END;
  }

  if (world.timerFrames <= 0) {
    const winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    setBanner(world, 'TIME UP', winner >= 0 ? `${world.fighters[winner].def.name} takes the round` : 'Even — nobody takes it');
    return events | endRound(world, winner);
  }
  return events;
}

/** 0.35x time while the KO slow-motion runs, 1 otherwise; the loop multiplies its dt by this. */
export function timeScale(world) {
  return world.slowT > 0 ? 0.35 : 1;
}

/** Seconds left on the round clock, whole seconds. */
export function timerSeconds(world) {
  return Math.max(0, Math.ceil(world.timerFrames * STEP));
}

/**
 * A simple autopilot for the screenshot scenes (and the title demo): walk into range, strike
 * with the move that fits, guard sometimes when the foe winds up, jump now and then, and spend
 * a full meter on the special. Deterministic for a fixed seed.
 */
export function autoInput(world, index, random, aggression) {
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const dir = dx >= 0 ? 1 : -1;
  const input = { move: 0, jump: false, block: false, jab: false, heavy: false, special: false };
  if (me.state === 'ko' || me.state === 'win' || world.phase !== 'fight') return input;
  if (me.state === 'attack' || me.state === 'charge' || me.state === 'hit' || me.state === 'blockstun') return input;
  // Guard when the foe is winding up a heavy or a special close by.
  if (foe.state === 'attack' && foe.attack !== 'jab' && dist < 170 && random() < 0.45 * aggression) {
    input.block = true;
    return input;
  }
  if (dist > 150) {
    input.move = dir;
    if (random() < 0.04) input.jump = true;
    if (me.meter >= ROUND.specialCost && me.def.specialKind === 'fireball' && random() < 0.25) input.special = true;
    if (me.meter >= ROUND.specialCost && me.def.specialKind === 'charge' && dist < 420 && random() < 0.3) input.special = true;
    return input;
  }
  const roll = random();
  if (roll < 0.42 * aggression) input.jab = true;
  else if (roll < 0.62 * aggression) input.heavy = true;
  else if (roll < 0.72 && me.meter >= ROUND.specialCost) input.special = true;
  else if (roll < 0.8) input.block = true;
  else if (roll < 0.86) input.move = -dir;
  else input.move = dir;
  return input;
}
