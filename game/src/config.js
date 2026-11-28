// Every tuning number, colour and fighter definition in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. EMBER CLASH is an original two-player fighting game: two fighters, Kira the
// ember-fist striker and Bram the stone-horn bruiser, meet in a twilight dojo courtyard.
export const FIELD = { width: 1280, height: 720, groundY: 600, leftBound: 70, rightBound: 1210 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const ROUND = {
  timeSeconds: 60,
  winsToTakeMatch: 2,
  introSeconds: 1.6,
  koSlowSeconds: 1.1,
  roundEndSeconds: 2.2,
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
};

export const PHYSICS = {
  walkSpeed: 300,
  jumpVelocity: -950,
  gravity: 2600,
  /** Seconds a fighter keeps sliding after a heavy hit. */
  knockbackFriction: 1400,
};

/**
 * One move: startup / active / recovery in frames at 60fps, reach in pixels from the fighter's
 * front edge, damage, hitstun and blockstun in frames, pushback in px/s, and the meter it builds.
 * Jab is fast with short reach; heavy is slow with long reach and big knockback; special is a
 * projectile (Kira) or a charging dash (Bram) that spends meter.
 */
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 8, reach: 78, damage: 5, hitstun: 13, blockstun: 8, pushback: 90, meter: 7 },
  heavy: { startup: 11, active: 4, recovery: 17, reach: 118, damage: 11, hitstun: 21, blockstun: 13, pushback: 260, meter: 11 },
  special: { startup: 13, active: 2, recovery: 19, reach: 60, damage: 9, hitstun: 18, blockstun: 11, pushback: 180, meter: 0 },
};

export const FIGHTERS = [
  {
    key: 'kira',
    name: 'KIRA',
    title: 'Ember-Fist Striker',
    body: '#e8492f',
    dark: '#8f1f12',
    accent: '#ffb02e',
    trim: '#fff3d6',
    speed: 330,
    specialKind: 'fireball',
    specialName: 'Ember Bolt',
    blurb: 'Fast fists, long flame.',
  },
  {
    key: 'bram',
    name: 'BRAM',
    title: 'Stone-Horn Bruiser',
    body: '#2e7f8a',
    dark: '#123f4d',
    accent: '#9fe8d4',
    trim: '#e8f6f0',
    speed: 265,
    specialKind: 'charge',
    specialName: 'Horn Rush',
    blurb: 'Slow feet, heavy hands.',
  },
];

export const PALETTE = {
  skyTop: '#1c1440',
  skyMid: '#57294f',
  skyLow: '#c65a3c',
  sun: '#ffb347',
  mountainFar: '#3a2350',
  mountainNear: '#2a1838',
  torii: '#a33327',
  dojoRoof: '#23203a',
  dojoWall: '#4a3560',
  floor: '#6b4a2f',
  floorDark: '#54371f',
  floorLine: '#3f2a16',
  lantern: '#ffcf6e',
  text: '#fff6e6',
  muted: '#d8c3a5',
  hudBack: 'rgba(12, 8, 24, 0.72)',
  hudFrame: '#fff6e6',
  p1bar: '#ff5a2e',
  p2bar: '#2ec4b6',
  barBack: '#2a2138',
  chip: '#ffffff',
  meter: '#ffd23e',
  spark: '#ffe066',
  blockSpark: '#9fe8ff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
