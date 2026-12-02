// STARFORGE SALVAGE — world.js
// One job: the game's state and one fixed step of it — movement, combat, scoring,
// pickups, waves and death. Rendering and input live elsewhere.

import {
  CLOSE_KILL_RADIUS, COMBO_PER_TIER, COMBO_WINDOW, FIELD, GRAZE_RADIUS,
  MAX_MULTIPLIER, PICKUPS, mulberry32,
} from './config.js';
import { SoundBank } from './audio.js';
import { ParticleSystem } from './particles.js';
import { makeStarfield } from './render.js';
import { createPlayer, updatePlayer } from './player.js';
import { onEnemyKilled, updateEnemy } from './enemies.js';
import { rollUpgrades, startWave, updateSpawning, waveCleared } from './waves.js';

export function createGame(seed) {
  const game = {
    seed: seed || 7,
    rng: mulberry32(seed || 7),
    screen: 'title',
    time: 0,
    score: 0,
    best: 0,
    scrap: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    bestMultiplier: 1,
    lives: 3,
    wave: 0,
    waveScale: null,
    waveTotal: 0,
    waveBanner: 0,
    spawnQueue: [],
    spawnTimer: 0,
    spawnGap: 1,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    pickups: [],
    upgradeChoices: [],
    upgradeBoxes: [],
    deathReason: '',
    player: createPlayer(),
    audio: new SoundBank(),
    particles: new ParticleSystem(),
    starfield: null,
    paused: false,
  };
  game.starfield = makeStarfield(game.rng);
  return game;
}

export function resetRun(game) {
  game.score = 0;
  game.scrap = 0;
  game.kills = 0;
  game.combo = 0;
  game.comboTimer = 0;
  game.multiplier = 1;
  game.bestMultiplier = 1;
  game.lives = 3;
  game.enemies = [];
  game.bullets = [];
  game.enemyBullets = [];
  game.pickups = [];
  game.player = createPlayer();
  game.deathReason = '';
  game.screen = 'play';
  startWave(game, 1);
}

function addScore(game, base, x, y, label) {
  const over = game.player.overdrive > 0 ? 2 : 1;
  const gained = base * game.multiplier * over;
  game.score += gained;
  if (label) game.particles.floatText(x, y, `+${gained} ${label}`, '#ffe9a8', false);
  return gained;
}

function registerKill(game, enemy) {
  game.kills += 1;
  game.combo += 1;
  game.comboTimer = COMBO_WINDOW;
  game.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(game.combo / COMBO_PER_TIER));
  game.bestMultiplier = Math.max(game.bestMultiplier, game.multiplier);
  const close = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y) < CLOSE_KILL_RADIUS;
  const base = enemy.score * (close ? 2 : 1);
  addScore(game, base, enemy.x, enemy.y - 20, close ? 'CLOSE x2' : '');
  game.scrap += enemy.type === 'bulwark' ? 25 : 5;
  game.audio.explosion(enemy.type === 'bulwark' || enemy.type === 'splitter');
  game.particles.explosion(enemy.x, enemy.y, enemy.def.color, enemy.type === 'bulwark');
  onEnemyKilled(game, enemy);
  // Power-up drop: roughly one in eight kills.
  if (game.rng() < 0.12) {
    const names = Object.keys(PICKUPS);
    let total = 0;
    for (const n of names) total += PICKUPS[n].weight;
    let roll = game.rng() * total;
    let type = names[0];
    for (const n of names) {
      roll -= PICKUPS[n].weight;
      if (roll <= 0) { type = n; break; }
    }
    game.pickups.push({ type, x: enemy.x, y: enemy.y, age: 0 });
  }
}

function applyPickup(game, pk) {
  const p = game.player;
  const def = PICKUPS[pk.type];
  if (pk.type === 'shield') p.shield = def.seconds;
  else if (pk.type === 'rapid') p.rapid = def.seconds;
  else if (pk.type === 'magnet') p.magnet = def.seconds;
  else if (pk.type === 'overdrive') p.overdrive = def.seconds;
  else if (pk.type === 'repair') game.lives = Math.min(p.maxLives, game.lives + 1);
  game.particles.floatText(p.x, p.y - 30, def.label, def.color, true);
  game.audio.pickup();
}

export function damagePlayer(game, reason) {
  const p = game.player;
  if (p.invulnerable > 0 || game.screen !== 'play') return;
  if (p.shield > 0) {
    p.shield = 0;
    p.invulnerable = 1.0;
    game.particles.burst(p.x, p.y, '#39e6ff', 18, 260, 0.5);
    game.audio.hit();
    game.particles.floatText(p.x, p.y - 30, 'SHIELD DOWN', '#39e6ff', true);
    return;
  }
  game.lives -= 1;
  game.combo = 0;
  game.multiplier = 1;
  game.comboTimer = 0;
  game.deathReason = reason;
  game.particles.explosion(p.x, p.y, '#ffd23f', false);
  game.particles.addShake(0.7);
  game.audio.hit();
  if (game.lives <= 0) {
    game.screen = 'over';
    game.best = Math.max(game.best, game.score);
    game.audio.gameOver();
  } else {
    p.invulnerable = 1.6;
    // Knock the player away from the threat so the next hit is not instant.
    p.vx = -p.vx * 0.5;
    p.vy = -p.vy * 0.5;
  }
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// One fixed step of the live game. Input is field-space mouse + keys.
export function stepWorld(game, input, dt) {
  game.time += dt;
  game.audio.musicTick(dt, game.screen === 'play');
  game.particles.update(dt);
  if (game.screen !== 'play') return;
  game.waveBanner = Math.max(0, game.waveBanner - dt);
  game.comboTimer -= dt;
  if (game.comboTimer <= 0 && game.combo > 0) {
    game.combo = 0;
    game.multiplier = 1;
  }

  updatePlayer(game, input, dt);
  updateSpawning(game, dt);
  for (const e of game.enemies) updateEnemy(game, e, dt);

  // Player bullets vs enemies.
  for (let bi = game.bullets.length - 1; bi >= 0; bi -= 1) {
    const b = game.bullets[bi];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let dead = b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20;
    if (!dead) {
      for (let ei = game.enemies.length - 1; ei >= 0; ei -= 1) {
        const e = game.enemies[ei];
        const rr = e.radius + b.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          e.hp -= b.damage;
          e.flash = 0.12;
          game.particles.burst(b.x, b.y, '#fff3b0', 4, 140, 0.25);
          dead = true;
          if (e.hp <= 0) {
            game.enemies.splice(ei, 1);
            registerKill(game, e);
          }
          break;
        }
      }
    }
    if (dead) game.bullets.splice(bi, 1);
  }

  // Enemy bullets: graze pays, a hit hurts.
  const p = game.player;
  for (let i = game.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = game.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    const d2 = dist2(b.x, b.y, p.x, p.y);
    const hitR = p.radius * 0.7 + b.radius;
    if (d2 < hitR * hitR) {
      game.enemyBullets.splice(i, 1);
      damagePlayer(game, 'an enemy bolt');
      continue;
    }
    if (!b.grazed && d2 < GRAZE_RADIUS * GRAZE_RADIUS) {
      b.grazed = true;
      addScore(game, p.grazeBonus, p.x, p.y - 26, 'GRAZE');
      game.audio.graze();
    }
    if (b.life <= 0 || b.x < -30 || b.x > FIELD.width + 30 || b.y < -30 || b.y > FIELD.height + 30) {
      game.enemyBullets.splice(i, 1);
    }
  }

  // Enemies touching the skiff ram it.
  for (let i = game.enemies.length - 1; i >= 0; i -= 1) {
    const e = game.enemies[i];
    const rr = e.radius + p.radius * 0.8;
    if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
      damagePlayer(game, `rammed by a ${e.def.label}`);
      // The rammer is knocked back so one touch is not two deaths.
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x = p.x + (dx / d) * (rr + 6);
      e.y = p.y + (dy / d) * (rr + 6);
      if (game.screen !== 'play') break;
    }
  }

  // Pickups: magnet pulls them in, touch collects them.
  for (let i = game.pickups.length - 1; i >= 0; i -= 1) {
    const pk = game.pickups[i];
    pk.age += dt;
    const magnetR = p.magnet > 0 ? 320 : p.magnetRadius;
    const d = Math.hypot(p.x - pk.x, p.y - pk.y) || 1;
    if (d < magnetR) {
      pk.x += ((p.x - pk.x) / d) * 420 * dt;
      pk.y += ((p.y - pk.y) / d) * 420 * dt;
    }
    if (d < p.radius + 18) {
      applyPickup(game, pk);
      game.pickups.splice(i, 1);
      continue;
    }
    if (pk.age > 12) game.pickups.splice(i, 1);
  }

  // Wave cleared: open the forge.
  if (waveCleared(game) && game.screen === 'play') {
    game.score += 250 * game.wave;
    rollUpgrades(game);
    game.screen = 'upgrade';
    game.audio.upgrade();
  }
}

export function nextWave(game) {
  game.screen = 'play';
  startWave(game, game.wave + 1);
}
