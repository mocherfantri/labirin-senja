// Labirin Senja — every tuning number in one place.
export const VIEW = { width: 1280, height: 720 };

// The maze board on the left, the map-and-HUD panel on the right.
export const BOARD = { x: 28, y: 84, width: 872, height: 604 };
export const PANEL = { x: 924, y: 28, width: 328, height: 664 };

// Five levels: bigger mazes, more keys, more shadow guards, tighter clocks.
export const LEVELS = [
  { name: 'Gang Warung', cols: 8, rows: 6, keys: 1, guards: 1, beans: 10, seconds: 95 },
  { name: 'Kebun Kopi', cols: 10, rows: 7, keys: 2, guards: 2, beans: 14, seconds: 120 },
  { name: 'Pasar Malam', cols: 12, rows: 8, keys: 2, guards: 3, beans: 18, seconds: 145 },
  { name: 'Benteng Tua', cols: 14, rows: 9, keys: 3, guards: 4, beans: 22, seconds: 170 },
  { name: 'Gerbang Fajar', cols: 16, rows: 10, keys: 3, guards: 5, beans: 26, seconds: 200 },
];

// Difficulty chosen on the title screen: clock, guard speed, guard count.
export const DIFFICULTIES = [
  { id: 'santai', label: 'SANTAI', timeScale: 1.35, guardSpeed: 2.5, extraGuards: -1 },
  { id: 'normal', label: 'NORMAL', timeScale: 1.0, guardSpeed: 3.1, extraGuards: 0 },
  { id: 'sulit', label: 'SULIT', timeScale: 0.8, guardSpeed: 3.7, extraGuards: 1 },
];

export const PLAYER = {
  radius: 0.30,        // in tiles
  speed: 5.4,          // tiles per second
  dashSpeed: 8.6,
  dashSeconds: 0.22,
  dashCooldown: 1.1,
  hearts: 3,
  invulnerableSeconds: 1.6,
  sightTiles: 2.6,     // how far the lantern reveals the map
};

export const SCORE = {
  bean: 100,
  key: 500,
  heart: 250,
  levelClear: 1000,
  secondLeft: 10,
  hintCost: 300,
  hurtPenalty: 200,
};

export const COLORS = {
  skyTop: '#241239',
  skyBottom: '#4a1e3f',
  panel: '#1d1433',
  panelEdge: '#6b4a8f',
  floorA: '#3a2a52',
  floorB: '#34264a',
  floorSeenA: '#57406e',
  floorSeenB: '#4e3864',
  wall: '#8a5a44',
  wallTop: '#c98a5e',
  wallSide: '#5e3a2c',
  gold: '#ffd75e',
  cream: '#fff3d6',
  muted: '#c9b8e8',
  danger: '#ff5d6c',
  leaf: '#7fd08a',
  gate: '#ffe9a3',
};
