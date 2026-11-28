// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, how to play, play, paused and match over. Mouse clicks land
// on the buttons the renderer exposes; Enter/Space confirms, P pauses, M mutes.
//
// ?seed=N fixes the autopilot's pattern. ?shot=start|play|special|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, EVENT_SPECIAL, startMatch, stepWorld, timeScale } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { createRenderer, SCREEN_HOWTO, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readRecord() {
  try {
    return window.localStorage.getItem(RECORD_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(RECORD_KEY, value);
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, { record: readRecord() });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let lastScreen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startFight() {
    ensureAudio();
    startMatch(world);
    screen = SCREEN_PLAY;
    announce('Round 1. Fight!');
    sfx.round();
  }

  function clickButton(click) {
    if (!click) return false;
    for (const b of renderer.buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        if (b.id === 'start' || b.id === 'rematch') startFight();
        else if (b.id === 'howto') { lastScreen = screen; screen = SCREEN_HOWTO; }
        else if (b.id === 'back') screen = lastScreen;
        else if (b.id === 'resume') screen = SCREEN_PLAY;
        ensureAudio();
        sfx.select();
        return true;
      }
    }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) {
      // Clicking a button handles it; clicking elsewhere on the title or match-end also starts.
      const handled = clickButton(click);
      if (!handled && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startFight();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      ensureAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startFight();
      else if (screen === SCREEN_HOWTO) screen = lastScreen;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function step() {
    const events = stepWorld(world, input.p1(), input.p2());
    if (events & EVENT_HIT) sfx.jab();
    if (events & EVENT_BLOCK) sfx.block();
    if (events & EVENT_SPECIAL) {
      const charging = world.fighters.some((f) => f.state === 'charge');
      if (charging) sfx.charge(); else sfx.fireball();
    }
    if (events & EVENT_KO) { sfx.ko(); announce(world.banner ? world.banner.sub : 'Knockout!'); }
    if (events & EVENT_ROUND_END) {
      const w = world.matchWinner;
      if (w >= 0) {
        screen = SCREEN_OVER;
        const rec = `KIRA ${world.fighters[0].roundsWon} — ${world.fighters[1].roundsWon} BRAM · ${world.fighters[w].def.name} leads the record`;
        saveRecord(rec);
      }
    }
    if (events & EVENT_MATCH_END) announce(`${world.fighters[world.matchWinner].def.name} wins the match!`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * timeScale(world);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) {
        // The title's fighters idle: advance their animation clock only.
        stepWorld(world, { move: 0, jump: false, block: false, jab: false, heavy: false, special: false },
          { move: 0, jump: false, block: false, jab: false, heavy: false, special: false });
      }
    }
    renderer.draw(world, screen, { record: readRecord() });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // M mutes; it is read here, not in input.js, because it is a page-level toggle.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
  });

  announce('Ember Clash. Two players, one courtyard. Press Enter or click Start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
