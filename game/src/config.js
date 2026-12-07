// Harbor League — shared tuning for the whole match.
// One place for every number the other modules read, so a balance
// change never means hunting through the game code.
export const PITCH = { width: 960, height: 560, margin: 46 };
export const GOAL = { width: 14, mouth: 150, depth: 26 };
export const MATCH_SECONDS = 120;
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Gulls',
    short: 'GUL',
    shirt: '#0f766e',
    trim: '#f8fafc',
    shorts: '#134e4a',
    number: '#ffffff',
  },
  away: {
    key: 'away',
    name: 'Dockside Rovers',
    short: 'DOC',
    shirt: '#d97706',
    trim: '#111827',
    shorts: '#1f2937',
    number: '#111827',
  },
};

export const TUNING = {
  walkSpeed: 205,
  sprintSpeed: 305,
  sprintDrain: 34,
  sprintRegen: 20,
  sprintMinToStart: 12,
  accel: 1500,
  friction: 0.86,
  ballFriction: 0.985,
  ballStop: 4,
  passSpeed: 430,
  passLead: 0.35,
  shootSpeed: 620,
  shootChargeMax: 1.6,
  shootLift: 260,
  tackleRadius: 26,
  stealChance: 0.55,
  keeperReach: 34,
  aiReaction: 0.12,
  pressRadius: 190,
};

export const FORMATIONS = {
  // x in 0..1 across the pitch (home attacks right), y in 0..1 down it.
  home: [
    { x: 0.06, y: 0.5, role: 'keeper' },
    { x: 0.28, y: 0.22, role: 'defender' },
    { x: 0.28, y: 0.78, role: 'defender' },
    { x: 0.52, y: 0.38, role: 'midfield' },
    { x: 0.52, y: 0.62, role: 'midfield' },
  ],
  away: [
    { x: 0.94, y: 0.5, role: 'keeper' },
    { x: 0.72, y: 0.22, role: 'defender' },
    { x: 0.72, y: 0.78, role: 'defender' },
    { x: 0.48, y: 0.38, role: 'midfield' },
    { x: 0.48, y: 0.62, role: 'midfield' },
  ],
};

export const CROWD = { rows: 3, gap: 16, dot: 4 };

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
