// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const TURKEY = {
  x: 320,
  width: 58,
  standHeight: 66,
  duckHeight: 38,
  jumpVelocity: 980,
  gravity: 2300,
  fastFall: 5200,
  invulnerable: 1.6,
};

export const LIVES = 3;
export const MAX_LIVES = 5;

/** Run speed in pixels a second; 50 pixels make a metre of distance. */
export const RUN = {
  baseSpeed: 390,
  speedPerLevel: 38,
  maxSpeed: 820,
  pixelsPerMetre: 50,
};

/** Reach this many metres and the turkey escapes the farm for good. */
export const ESCAPE_DISTANCE = 1000;

/** The farmer's gap runs 0 (hands on the turkey) to 100 (safely far behind). */
export const FARMER = {
  startGap: 72,
  /** Gap regained a second while running clean, less a little more each level. */
  gainPerSecond: 1.15,
  gainDecayPerLevel: 0.16,
  hitLoss: 17,
  cornGain: 3,
};

export const OBSTACLE = {
  interval: 1.55,
  intervalScale: 0.9,
  minInterval: 0.75,
  intervalJitter: 0.55,
  spawnX: 1420,
  /** Thrown knives fly faster than the world scrolls. */
  knifeExtraSpeed: 230,
  knifeExtraPerLevel: 16,
};

export const CORN = {
  size: 26,
  interval: 1.15,
  intervalJitter: 1.1,
  points: 25,
  /** Every this many cobs restores a life, up to MAX_LIVES. */
  perLife: 5,
};

/** Metres of distance per level, and the last level: speeds stop growing there. */
export const LEVEL = { metres: 150, max: 8 };

/** How many obstacles and cobs can exist at once; the pools are allocated once, at boot. */
export const OBSTACLE_POOL = 24;
export const CORN_POOL = 24;

export const PALETTE = {
  backdrop: '#1a120b',
  skyTop: '#7ec8e3',
  skyBottom: '#f7e3b0',
  sun: '#ffd94d',
  cloud: '#ffffff',
  hill: '#9ccb6b',
  hillFar: '#b7dd8f',
  barn: '#b03a2e',
  barnRoof: '#7c2d23',
  barnDoor: '#8e2f24',
  silo: '#c9ced6',
  treeTrunk: '#7a4a26',
  treeLeaf: '#4e9b47',
  treeLeafDark: '#3d7f38',
  fence: '#a9713f',
  fenceDark: '#8a5a30',
  ground: '#c98d4b',
  groundDark: '#b57a3e',
  grass: '#6db04c',
  turkeyBody: '#8a5230',
  turkeyWing: '#6f3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c0392b'],
  head: '#e8dcc8',
  beak: '#f2a93b',
  wattle: '#e5534b',
  leg: '#e8a33c',
  farmerSkin: '#f0c297',
  farmerHat: '#f2c94c',
  farmerShirt: '#c0392b',
  farmerShirtAlt: '#a93226',
  farmerOveralls: '#2e5fa3',
  farmerBoots: '#4a3220',
  ovenBody: '#3c4048',
  ovenDoor: '#24272e',
  ovenFire: '#ff7b2e',
  ovenFireHot: '#ffd94d',
  knifeBlade: '#dfe5ee',
  knifeHandle: '#7a4a26',
  hay: '#e8c85a',
  hayDark: '#cfa93e',
  forkMetal: '#9aa3b2',
  corn: '#f2c94c',
  cornDark: '#d9a92e',
  cornLeaf: '#4e9b47',
  panel: 'rgba(26, 18, 11, 0.88)',
  panelEdge: '#f2c94c',
  text: '#fff7e6',
  muted: '#d8c9a8',
  danger: '#e5534b',
  safe: '#6db04c',
  warn: '#f2a93b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
