'use strict';
/* Ember Clash — deterministic autopilot scenes for screenshots (?shot=...&seed=1).
   Each shot sets the world up, plays a fixed input script, and freezes at a target
   frame so a screenshot captures the exact moment. Frames count world frames. */

const ECShots = {
  list: ['start', 'play', 'special', 'ko'],

  target(name) {
    if (name === 'start') return 0;
    if (name === 'play') return 196;
    if (name === 'special') return 336;
    if (name === 'ko') return 145;
    return 0;
  },

  setup(w, name) {
    if (name === 'ko') {
      // Final blow of a deciding round: Kira already holds one round pip,
      // Bram is one heavy hit from a knockout.
      w.p1.rounds = 1;
      w.p1.x = 740;
      w.p2.x = 830;
      w.p2.hp = 8;
    }
  },

  // Inputs for this world frame. Returned pads use the same shape as ECInput.pad.
  inputs(w, name) {
    const f = w.frame;
    const none = {};
    const right = { right: true };
    const left = { left: true };
    if (name === 'play') {
      if (f < 90) return { p1: none, p2: none };
      if (f < 150) return { p1: right, p2: left };
      if (f === 160) return { p1: { jab: true }, p2: none };
      if (f === 175) return { p1: none, p2: { heavy: true } };
      return { p1: none, p2: none };
    }
    if (name === 'special') {
      if (f < 90) return { p1: none, p2: none };
      if (f < 210) return { p1: right, p2: none }; // close the distance
      if (f === 215 || f === 240 || f === 265 || f === 290 || f === 315) {
        return { p1: { jab: true }, p2: none }; // five jabs build exactly 50 meter
      }
      if (f === 330) return { p1: { special: true }, p2: none };
      return { p1: none, p2: none };
    }
    if (name === 'ko') {
      if (f === 100) return { p1: { heavy: true }, p2: none };
      return { p1: none, p2: none };
    }
    return { p1: none, p2: none };
  },
};
