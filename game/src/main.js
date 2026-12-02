// STARFORGE SALVAGE — main.js
// One job: boot the game — canvas, keyboard/mouse input, the frame loop, and the
// ?shot= scenes used for screenshots. All rules live in world.js.

import { FIELD } from './config.js';
import { createGame, nextWave, resetRun, stepWorld } from './world.js';
import { buyUpgrade } from './waves.js';
import {
  drawBackground, drawEntities, drawGameOver, drawHUD, drawPaused, drawTitle, drawUpgrade,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const input = {
  keys: new Set(),
  moveX: 0, moveY: 0,
  firing: false, dashPressed: false,
  mouseX: FIELD.width / 2, mouseY: FIELD.height / 2,
};

function refreshMove() {
  const k = input.keys;
  input.moveX = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
  input.moveY = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
  const m = Math.hypot(input.moveX, input.moveY);
  if (m > 0) { input.moveX /= m; input.moveY /= m; }
}

function toField(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

// Fit the 1280x720 field into the window, letterboxed, without stretching.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);

function drawFrame(game) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const shake = game.particles.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawBackground(ctx, game.starfield, game.time);
  drawEntities(ctx, game, game.time);
  if (game.screen === 'play' || game.screen === 'upgrade') drawHUD(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'upgrade') drawUpgrade(ctx, game);
  else if (game.screen === 'over') drawGameOver(ctx, game);
  else if (game.paused) drawPaused(ctx);
  ctx.restore();
}

function startRun(game) {
  game.audio.unlock();
  game.audio.click();
  resetRun(game);
}

function handleKey(game, code) {
  if (code === 'KeyM') {
    const muted = game.audio.toggleMute();
    document.title = muted ? 'STARFORGE SALVAGE (muted)' : 'STARFORGE SALVAGE';
    return;
  }
  if (game.screen === 'title') {
    if (code === 'Enter' || code === 'Space') startRun(game);
    return;
  }
  if (game.screen === 'over') {
    if (code === 'KeyR') startRun(game);
    else if (code === 'Enter') { game.screen = 'title'; }
    return;
  }
  if (game.screen === 'upgrade') {
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      const pick = game.upgradeChoices[Number(code.slice(-1)) - 1];
      if (pick && buyUpgrade(game, pick)) nextWave(game);
    } else if (code === 'Enter' || code === 'Space') nextWave(game);
    return;
  }
  // In play.
  if (code === 'KeyP') { game.paused = !game.paused; return; }
  if (code === 'KeyR') { startRun(game); return; }
  if (code === 'ShiftLeft' || code === 'ShiftRight') input.dashPressed = true;
}

function handleClick(game, clientX, clientY) {
  game.audio.unlock();
  const at = toField(clientX, clientY);
  if (game.screen === 'title') { startRun(game); return; }
  if (game.screen === 'over') { startRun(game); return; }
  if (game.screen === 'upgrade') {
    for (const box of game.upgradeBoxes) {
      if (at.x >= box.x && at.x <= box.x + box.w && at.y >= box.y && at.y <= box.y + box.h) {
        if (buyUpgrade(game, box.upgrade)) nextWave(game);
        return;
      }
    }
    return;
  }
}

// ---- screenshot mode: one frozen frame, no loop, no audio ----
if (shotName) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  fitCanvas();
  const game = stageShot(shotName, seed);
  drawFrame(game);
  window.__shotDone = true;
} else {
  // ---- live game ----
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  fitCanvas();
  const game = createGame(seed);
  game.screen = 'title';

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    refreshMove();
    if (e.code === 'Space') input.firing = true;
    handleKey(game, e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    refreshMove();
    if (e.code === 'Space') input.firing = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const at = toField(e.clientX, e.clientY);
    input.mouseX = at.x;
    input.mouseY = at.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { input.firing = true; handleClick(game, e.clientX, e.clientY); }
    if (e.button === 2) input.dashPressed = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) input.firing = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.paused) stepWorld(game, input, dt);
    drawFrame(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
