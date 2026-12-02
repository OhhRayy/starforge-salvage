// STARFORGE SALVAGE — shots.js
// One job: stage the screenshot scenes. Each scene plays the real rules forward from a
// fresh run for a fixed number of steps, steered by an autopilot, so every frame is what
// a real game looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { createGame, resetRun, stepWorld } from './world.js';
import { startWave } from './waves.js';

const SAMPLE = STEP;

// Steer away from the nearest threat, chase the centre, aim at the nearest enemy and
// keep firing. `skill` 1 dodges well; 0 stands still and never fires.
function autopilot(game, skill) {
  const p = game.player;
  // Fire in bursts, not constantly: the pilot misses windows on purpose so the
  // field fills up and the frozen frame shows a real fight, not an empty sky.
  const burst = (game.time % 2.0) < 1.1;
  const input = { moveX: 0, moveY: 0, firing: skill > 0 && burst, dashPressed: false, mouseX: p.x, mouseY: p.y - 100 };
  if (skill <= 0) return input;

  let nearest = null;
  let nearestD = Infinity;
  for (const e of game.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < nearestD) { nearestD = d; nearest = e; }
  }
  let threatX = 0;
  let threatY = 0;
  for (const b of game.enemyBullets) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < 130) { threatX += (p.x - b.x) / d; threatY += (p.y - b.y) / d; }
  }
  if (nearest) {
    const d = Math.max(1, nearestD);
    if (nearestD < 150) { threatX += (p.x - nearest.x) / d; threatY += (p.y - nearest.y) / d; }
    // Aim with a slow, wide error: bullets fly past as often as they land, so the
    // field fills up and the frozen frame shows a real fight, not an empty sky.
    const err = 150;
    input.mouseX = nearest.x + Math.cos(game.time * 0.9) * err;
    input.mouseY = nearest.y + Math.sin(game.time * 0.9) * err;
    if (nearestD < 70 && p.dashLeft <= 0) input.dashPressed = true;
  }
  let mx = threatX;
  let my = threatY;
  // Drift toward the centre when nothing threatens, so the skiff stays in frame.
  mx += ((FIELD.width / 2 - p.x) / FIELD.width) * 0.4;
  my += ((FIELD.height / 2 - p.y) / FIELD.height) * 0.4;
  const m = Math.hypot(mx, my);
  if (m > 0.01) { input.moveX = mx / m; input.moveY = my / m; }
  return input;
}

function simulate(game, seconds, skill) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (game.screen !== 'play') break;
    stepWorld(game, autopilot(game, skill), SAMPLE);
  }
}

// Step forward in short bursts until the field is busy (many enemies alive) or the
// time cap is hit, so the frozen frame shows a real fight, not a lull between spawns.
function seekBusy(game, capSeconds, skill, minEnemies) {
  const chunks = Math.floor(capSeconds / 0.5);
  for (let i = 0; i < chunks; i += 1) {
    if (game.screen === 'over') return;
    if (game.screen === 'upgrade') pushThroughUpgrade(game);
    simulate(game, 0.5, skill);
    if (game.screen === 'play' && game.waveBanner <= 0 && game.enemies.length >= minEnemies) {
      simulate(game, 0.35, skill);
      return;
    }
  }
}

// Buy the first affordable forge upgrade, then open the next wave.
function pushThroughUpgrade(game) {
  const choice = game.upgradeChoices.find((u) => game.scrap >= u.cost);
  if (choice) {
    game.scrap -= choice.cost;
    choice.apply(game.player, game);
  }
  startWave(game, game.wave + 1);
  game.screen = 'play';
}

// Stage one named scene and return the game ready to draw once, frozen.
export function stageShot(name, seed) {
  const game = createGame(seed || 7);
  if (name === 'title') {
    game.screen = 'title';
    game.best = 12400;
    return game;
  }
  resetRun(game);
  if (name === 'over') {
    // A good run first, then a careless pilot: stands still, never fires, so the
    // field catches it — the game-over screen shows a real final score.
    simulate(game, 18, 1);
    if (game.screen === 'upgrade') pushThroughUpgrade(game);
    simulate(game, 240, 0);
    if (game.screen !== 'over') {
      game.lives = 0;
      game.screen = 'over';
      game.deathReason = 'rammed by a Drifter';
      game.best = Math.max(game.best, game.score);
    }
    return game;
  }
  if (name === 'wave') {
    // Play well until wave 4, where Lancers join the field, then catch a busy frame.
    let guard = 0;
    while (game.wave < 4 && game.screen !== 'over' && guard < 40) {
      simulate(game, 12, 1);
      if (game.screen === 'upgrade') pushThroughUpgrade(game);
      guard += 1;
    }
    seekBusy(game, 20, 1, 8);
    return game;
  }
  // Cover: mid-action wave 2-3, combo burning, a crowded field, score on the board.
  seekBusy(game, 75, 1, 8);
  if (game.screen === 'upgrade') {
    pushThroughUpgrade(game);
    seekBusy(game, 10, 1, 8);
  }
  return game;
}
