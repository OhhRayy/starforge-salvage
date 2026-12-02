// STARFORGE SALVAGE — waves.js
// One job: wave composition, the spawn queue, and the between-wave forge upgrades.

import { UPGRADES, enemyScale, wavePlan } from './config.js';
import { spawnEnemy, spawnPoint } from './enemies.js';

export function startWave(game, wave) {
  game.wave = wave;
  game.waveScale = enemyScale(wave);
  const plan = wavePlan(wave);
  game.spawnQueue = [];
  const rng = game.rng;
  // Weighted mix: drifters are the bulk, rarer kinds appear as the wave deepens.
  for (let i = 0; i < plan.budget; i += 1) {
    const roll = rng();
    let type = 'drifter';
    if (plan.kinds.includes('lancer') && roll > 0.86) type = 'lancer';
    else if (plan.kinds.includes('splitter') && roll > 0.68) type = 'splitter';
    else if (plan.kinds.includes('weaver') && roll > 0.42) type = 'weaver';
    game.spawnQueue.push(type);
  }
  if (plan.boss) game.spawnQueue.push('bulwark');
  // Shuffle so the wave never arrives in a predictable order.
  for (let i = game.spawnQueue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [game.spawnQueue[i], game.spawnQueue[j]] = [game.spawnQueue[j], game.spawnQueue[i]];
  }
  game.spawnTimer = 0.5;
  game.spawnGap = plan.spawnGap;
  game.waveTotal = game.spawnQueue.length;
  game.waveBanner = 2.2;
  game.audio.waveHorn();
}

export function updateSpawning(game, dt) {
  if (game.spawnQueue.length === 0) return;
  game.spawnTimer -= dt;
  if (game.spawnTimer > 0) return;
  game.spawnTimer = game.spawnGap;
  const type = game.spawnQueue.shift();
  const at = spawnPoint(game, game.rng);
  spawnEnemy(game, type, at.x, at.y);
}

export function waveCleared(game) {
  return game.spawnQueue.length === 0 && game.enemies.length === 0;
}

// Three upgrade cards for the forge screen: random distinct picks, one per wave.
export function rollUpgrades(game) {
  const pool = [...UPGRADES];
  const picks = [];
  while (picks.length < 3 && pool.length > 0) {
    const i = Math.floor(game.rng() * pool.length);
    picks.push(pool.splice(i, 1)[0]);
  }
  game.upgradeChoices = picks;
}

export function buyUpgrade(game, upgrade) {
  if (game.scrap < upgrade.cost) return false;
  game.scrap -= upgrade.cost;
  upgrade.apply(game.player, game);
  game.audio.upgrade();
  return true;
}
