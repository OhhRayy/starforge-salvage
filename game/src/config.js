// STARFORGE SALVAGE — config.js
// One job: every tunable number, colour and table the game reads. No logic lives here.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// Deterministic random: same seed, same field. Used by screenshot staging.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PALETTE = {
  void: '#070512',
  nebulaA: '#1c0b3d',
  nebulaB: '#0b2f3d',
  nebulaC: '#3d0b2a',
  hull: '#ffe9a8',
  player: '#ffd23f',
  playerTrim: '#ff7a1a',
  bullet: '#fff3b0',
  score: '#ffffff',
  accent: '#39e6ff',
  danger: '#ff3d6e',
  good: '#7dff6a',
  scrap: '#ffb347',
  dim: '#8f86b8',
};

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86,
  fireInterval: 0.16,
  bulletSpeed: 720,
  bulletRadius: 5,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerableTime: 1.6,
  maxLives: 3,
};

// Enemy roster. Five kinds, each with a readable shape, colour and behaviour.
// score: base points. hp: hits to kill. speed: px/s. radius: collision circle.
export const ENEMY_TYPES = {
  drifter: { label: 'Drifter', shape: 'tri', color: '#ff3d6e', hp: 1, speed: 118, radius: 17, score: 100, turn: 3.2 },
  weaver: { label: 'Weaver', shape: 'diamond', color: '#39e6ff', hp: 2, speed: 150, radius: 16, score: 150, turn: 2.4, weave: 190 },
  splitter: { label: 'Splitter', shape: 'hex', color: '#ff9f1c', hp: 3, speed: 82, radius: 26, score: 250, turn: 1.6 },
  lancer: { label: 'Lancer', shape: 'dart', color: '#c77dff', hp: 2, speed: 105, radius: 16, score: 200, turn: 2.0, range: 420, shotInterval: 2.1 },
  bulwark: { label: 'Bulwark', shape: 'ring', color: '#ff5d8f', hp: 26, speed: 46, radius: 44, score: 1500, turn: 1.0, burstInterval: 2.6 },
};

// What each wave unlocks and how big it is. Endless: wave 9+ keeps scaling.
export function wavePlan(wave) {
  const budget = 7 + wave * 4;
  const kinds = ['drifter'];
  if (wave >= 2) kinds.push('weaver');
  if (wave >= 3) kinds.push('splitter');
  if (wave >= 4) kinds.push('lancer');
  const boss = wave % 5 === 0;
  return { budget, kinds, boss, spawnGap: Math.max(0.45, 1.15 - wave * 0.06) };
}

export function enemyScale(wave) {
  return {
    hpBonus: Math.floor((wave - 1) / 3),
    speedBonus: Math.min(70, (wave - 1) * 6),
  };
}

// Power-ups dropped by destroyed enemies. weight: drop odds share.
export const PICKUPS = {
  shield: { label: 'AEGIS SHIELD', color: '#39e6ff', weight: 3, seconds: 8 },
  rapid: { label: 'RAPID FORGE', color: '#ffe14d', weight: 3, seconds: 9 },
  magnet: { label: 'SCRAP MAGNET', color: '#ff9f1c', weight: 2, seconds: 10 },
  repair: { label: '+1 HULL', color: '#7dff6a', weight: 2, seconds: 0 },
  overdrive: { label: 'OVERDRIVE x2', color: '#ff3d6e', weight: 1, seconds: 10 },
};

// Between-wave forge upgrades, bought with scrap earned from kills.
export const UPGRADES = [
  { id: 'damage', name: 'HEAVY ROUNDS', desc: '+1 bullet damage', cost: 30, apply: (p) => { p.damage += 1; } },
  { id: 'firerate', name: 'TWIN FORGE', desc: 'Fire 22% faster', cost: 35, apply: (p) => { p.fireInterval *= 0.78; } },
  { id: 'multishot', name: 'SPLIT BARREL', desc: '+1 bullet per shot', cost: 60, apply: (p) => { p.shots += 1; } },
  { id: 'speed', name: 'ION THRUSTERS', desc: '+15% move speed', cost: 25, apply: (p) => { p.maxSpeed *= 1.15; } },
  { id: 'hull', name: 'PLATE WELD', desc: '+1 max hull, repair 1', cost: 45, apply: (p, g) => { p.maxLives += 1; g.lives = Math.min(p.maxLives, g.lives + 1); } },
  { id: 'magnet', name: 'TRACTOR COIL', desc: 'Pickups fly to you', cost: 20, apply: (p) => { p.magnetRadius += 130; } },
  { id: 'dash', name: 'PHASE DASH', desc: 'Dash recharges 35% faster', cost: 25, apply: (p) => { p.dashCooldown *= 0.65; } },
  { id: 'graze', name: 'GRAZE PLATING', desc: 'Graze bonus doubled', cost: 30, apply: (p) => { p.grazeBonus *= 2; } },
];

export const COMBO_WINDOW = 3.0; // seconds between kills before the combo resets
export const COMBO_PER_TIER = 5; // kills per multiplier tier
export const MAX_MULTIPLIER = 8;
export const GRAZE_RADIUS = 34;
export const CLOSE_KILL_RADIUS = 150;
