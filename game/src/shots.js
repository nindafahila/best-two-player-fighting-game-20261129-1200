// The screenshot scenes behind ?shot=start|play|special|ko. Each one plays the real rules
// forward from a fresh match, steered by the autopilot, so the frame is what a real game looks
// like and the same seed always gives the same frame. The play scene stops the moment a hit
// lands after eight seconds (a spark is on screen); the special scene stops with Kira's Ember
// Bolt mid-flight; the KO scene plays until a round really ends.
import { FIELD, ROUND, STEP } from './config.js';
import { autoInput, startMatch, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
const MAX_SECONDS = 300;

function emptyInput() {
  return { move: 0, jump: false, block: false, jab: false, heavy: false, special: false };
}

function simSeconds(world, seconds, aggression) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const p1 = autoInput(world, 0, world.random, aggression);
    const p2 = autoInput(world, 1, world.random, aggression);
    stepWorld(world, p1, p2);
    if (world.phase === 'matchEnd') break;
  }
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  startMatch(world);
  // Kira starts with a full meter in the special scene so the Bolt really flies.
  if (name === 'special') world.fighters[0].meter = ROUND.maxMeter;
  // Skip the intro: the fight starts at once.
  world.phase = 'fight';
  world.banner = null;

  if (name === 'start' || name !== 'play' && name !== 'special' && name !== 'ko') {
    world.phase = 'title';
    for (let i = 0; i < 90; i += 1) stepWorld(world, emptyInput(), emptyInput());
    return { screen: SCREEN_TITLE };
  }

  if (name === 'play') {
    // Fight until a hit lands after 8 seconds, then freeze on the spark.
    let seconds = 0;
    while (seconds < MAX_SECONDS) {
      const before = world.particles.length;
      const p1 = autoInput(world, 0, world.random, 1.2);
      const p2 = autoInput(world, 1, world.random, 1.2);
      stepWorld(world, p1, p2);
      seconds += SAMPLE;
      if (seconds > 8 && world.particles.length > before) break;
      if (world.phase !== 'fight') break;
    }
    world.shake = 0;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'special') {
    // Fight until a fireball is in the air between the fighters.
    let seconds = 0;
    while (seconds < MAX_SECONDS) {
      const p1 = autoInput(world, 0, world.random, 1.2);
      const p2 = autoInput(world, 1, world.random, 1.2);
      stepWorld(world, p1, p2);
      seconds += SAMPLE;
      const bolt = world.projectiles.find((p) => p.x > 620 && p.x < 950);
      if (bolt) break;
      if (world.phase !== 'fight') break;
    }
    world.shake = 0;
    return { screen: SCREEN_PLAY };
  }

  // ko: play until a round ends with a knockout (or the clock runs out and a round is scored).
  let seconds = 0;
  while (seconds < MAX_SECONDS) {
    const p1 = autoInput(world, 0, world.random, 1.4);
    const p2 = autoInput(world, 1, world.random, 1.4);
    const events = stepWorld(world, p1, p2);
    seconds += SAMPLE;
    if (world.phase === 'roundEnd' || world.phase === 'matchEnd') break;
    if (world.phase !== 'fight') break;
  }
  // Let the KO banner settle for a few frames of slow motion, then freeze.
  for (let i = 0; i < 12; i += 1) stepWorld(world, emptyInput(), emptyInput());
  world.shake = 0;
  return { screen: world.phase === 'matchEnd' ? SCREEN_OVER : SCREEN_PLAY };
}

export { FIELD };
