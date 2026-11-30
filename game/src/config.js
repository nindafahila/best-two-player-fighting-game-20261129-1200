'use strict';
/* Ember Clash — tuning, fighters and move data.
   Original two-player fighting game: Kira (ember-fist striker) vs Bram (stone-horn bruiser).
   Written fresh in the submit session, 30 Nov 2026. */

const EC_CONFIG = {
  view: { w: 1280, h: 720, groundY: 618 },
  fps: 60,
  timerStart: 60,
  roundsToWin: 2,
  meter: { max: 100, onHit: 12, onBlock: 6, onTaken: 8, specialCost: 50 },
  phys: { gravity: 0.9, walk: 3.4, jumpV: -14.5, friction: 0.72, push: 1.4, bodyW: 64, bodyH: 132 },
  guardChip: 1,
  hitstop: { jab: 3, heavy: 6, special: 5 },
  koSlowmo: 0.22,

  fighters: {
    kira: {
      key: 'kira', name: 'Kira', title: 'Ember Fist',
      skin: '#f2a35e', cloth: '#e8542f', clothDark: '#a82e10', accent: '#ffb347',
      hair: '#2b1a12', glow: '#ff6a00', startX: 400, facing: 1,
    },
    bram: {
      key: 'bram', name: 'Bram', title: 'Stone Horn',
      skin: '#8fd8d0', cloth: '#2aa8a0', clothDark: '#0f6a64', accent: '#9fe8df',
      hair: '#3a2e1e', glow: '#37e0c8', startX: 880, facing: -1,
    },
  },

  // Move table. Times are frames at 60 fps. Reach is horizontal px from the
  // attacker's centre; damage and knockback apply on a clean hit.
  moves: {
    jab:    { startup: 4,  active: 3, recover: 8,  reach: 78,  dmg: 5,  knock: 90,  hitstop: 3, meter: 10 },
    heavy:  { startup: 12, active: 4, recover: 16, reach: 118, dmg: 11, knock: 330, hitstop: 6, meter: 16 },
    special: { startup: 10, active: 2, recover: 18, reach: 70,  dmg: 0,  knock: 0,   hitstop: 5, meter: 0 },
  },

  // Specials: Kira throws an Ember Bolt (projectile); Bram does a Horn Rush (dash attack).
  specials: {
    kira: { kind: 'fireball', speed: 520, dmg: 9, radius: 16, life: 90 },
    bram: { kind: 'rush', speed: 880, dmg: 12, distance: 340, hitstop: 6 },
  },
};
