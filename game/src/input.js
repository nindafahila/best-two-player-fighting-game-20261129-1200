// Keyboard for both fighters plus the mouse. Held keys steer and guard; one-shot presses
// (confirm, pause, special) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse clicks the on-screen
// buttons: the loop registers each button's rectangle and asks whether a click landed in it.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JAB = new Set(['KeyF']);
const P1_HEAVY = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JAB = new Set(['Comma']);
const P2_HEAVY = new Set(['Period']);
const P2_SPECIAL = new Set(['Slash']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function heldSet(codes) {
  const held = new Set();
  return {
    down(code) { if (codes.has(code)) held.add(code); },
    up(code) { held.delete(code); },
    any() { return held.size > 0; },
    clear() { held.clear(); },
  };
}

export function createInput(target) {
  const keys = {};
  for (const set of [P1_LEFT, P1_RIGHT, P1_JUMP, P1_BLOCK, P1_JAB, P1_HEAVY, P1_SPECIAL,
    P2_LEFT, P2_RIGHT, P2_JUMP, P2_BLOCK, P2_JAB, P2_HEAVY, P2_SPECIAL]) {
    for (const code of set) keys[code] = heldSet(set);
  }
  let actions = 0;
  let click = null;

  function press(code, event) {
    if (P1_JAB.has(code) || P1_HEAVY.has(code) || P1_SPECIAL.has(code)
      || P2_JAB.has(code) || P2_HEAVY.has(code) || P2_SPECIAL.has(code)) {
      if (!event.repeat) keys[code].down(code);
      return;
    }
    if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; return; }
    if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; return; }
    keys[code]?.down(code);
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    press(event.code, event);
  });
  window.addEventListener('keyup', (event) => { keys[event.code]?.up(event.code); });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => { for (const k of Object.values(keys)) k.clear(); });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
    actions |= ACTION_CONFIRM;
  });

  function playerState(left, right, jump, block, jab, heavy, special) {
    return {
      move: (right.any() ? 1 : 0) - (left.any() ? 1 : 0),
      jump: jump.any(),
      block: block.any(),
      jab: jab.any(),
      heavy: heavy.any(),
      special: special.any(),
    };
  }

  return {
    p1() { return playerState(keys.KeyA, keys.KeyD, keys.KeyW, keys.KeyS, keys.KeyF, keys.KeyG, keys.KeyH); },
    p2() { return playerState(keys.ArrowLeft, keys.ArrowRight, keys.ArrowUp, keys.ArrowDown, keys.Comma, keys.Period, keys.Slash); },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() { const taken = actions; actions = 0; return taken; },
    /** The last pointer click in logical 1280x720 coordinates, or null. */
    takeClick() { const taken = click; click = null; return taken; },
  };
}
