// STARFORGE SALVAGE — enemies.js
// One job: the five enemy kinds — how each moves, shoots, splits and looks.

import { ENEMY_TYPES, FIELD } from './config.js';

let nextId = 1;

export function spawnEnemy(game, type, x, y) {
  const def = ENEMY_TYPES[type];
  const scale = game.waveScale;
  const enemy = {
    id: nextId,
    type,
    def,
    x, y,
    vx: 0, vy: 0,
    angle: Math.random() * Math.PI * 2,
    hp: def.hp + (scale ? scale.hpBonus : 0),
    maxHp: def.hp + (scale ? scale.hpBonus : 0),
    speed: def.speed + (scale ? scale.speedBonus : 0),
    radius: def.radius,
    score: def.score,
    age: 0,
    weavePhase: Math.random() * Math.PI * 2,
    shotTimer: 1 + Math.random() * 1.5,
    burstTimer: 2,
    flash: 0,
    grazed: false,
  };
  nextId += 1;
  game.enemies.push(enemy);
  return enemy;
}

// Pick a spawn point just outside the field, away from the player.
export function spawnPoint(game, rng) {
  const margin = 50;
  const side = Math.floor(rng() * 4);
  let x, y;
  if (side === 0) { x = -margin; y = rng() * FIELD.height; }
  else if (side === 1) { x = FIELD.width + margin; y = rng() * FIELD.height; }
  else if (side === 2) { x = rng() * FIELD.width; y = -margin; }
  else { x = rng() * FIELD.width; y = FIELD.height + margin; }
  const dx = x - game.player.x;
  const dy = y - game.player.y;
  if (dx * dx + dy * dy < 260 * 260) { x = FIELD.width - x; y = FIELD.height - y; }
  return { x, y };
}

function steerToward(e, tx, ty, dt, strength) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.vx += (dx / d) * e.speed * strength * dt * 3;
  e.vy += (dy / d) * e.speed * strength * dt * 3;
  const sp = Math.hypot(e.vx, e.vy);
  if (sp > e.speed) { e.vx = (e.vx / sp) * e.speed; e.vy = (e.vy / sp) * e.speed; }
  e.angle = Math.atan2(e.vy, e.vx);
}

export function updateEnemy(game, e, dt) {
  const p = game.player;
  e.age += dt;
  e.flash = Math.max(0, e.flash - dt);
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;

  if (e.type === 'drifter') {
    // Chaser: steers straight at the skiff, faster the closer it gets.
    steerToward(e, p.x, p.y, dt, 1 + (1 - Math.min(1, dist / 500)) * 0.5);
  } else if (e.type === 'weaver') {
    // Sine weaver: advances on the player while sliding sideways in a wave.
    steerToward(e, p.x, p.y, dt, 0.8);
    const px = -Math.sin(e.angle);
    const py = Math.cos(e.angle);
    const w = Math.sin(e.age * 4 + e.weavePhase) * e.def.weave;
    e.vx += px * w * dt;
    e.vy += py * w * dt;
  } else if (e.type === 'splitter') {
    // Slow bruiser that drifts in and never turns fast.
    steerToward(e, p.x, p.y, dt, 0.45);
  } else if (e.type === 'lancer') {
    // Sniper: holds its firing range, strafes, and fires aimed bolts.
    const want = e.def.range;
    const toward = dist > want + 40 ? 1 : dist < want - 60 ? -1 : 0;
    e.vx += (dx / dist) * toward * e.speed * dt * 3;
    e.vy += (dy / dist) * toward * e.speed * dt * 3;
    const strafe = Math.sin(e.age * 1.7 + e.weavePhase) * e.speed * 0.5;
    e.vx += (-dy / dist) * strafe * dt;
    e.vy += (dx / dist) * strafe * dt;
    const sp = Math.hypot(e.vx, e.vy);
    if (sp > e.speed) { e.vx = (e.vx / sp) * e.speed; e.vy = (e.vy / sp) * e.speed; }
    e.angle = Math.atan2(dy, dx);
    e.shotTimer -= dt;
    if (e.shotTimer <= 0 && dist < 560) {
      e.shotTimer = e.def.shotInterval * (0.85 + Math.random() * 0.3);
      game.enemyBullets.push({
        x: e.x, y: e.y,
        vx: (dx / dist) * 300, vy: (dy / dist) * 300,
        radius: 6, life: 4, grazed: false,
      });
      game.audio.enemyShoot();
    }
  } else if (e.type === 'bulwark') {
    // Wave boss: lumbers in, then fires a ring of bolts.
    steerToward(e, p.x, p.y, dt, 0.35);
    e.burstTimer -= dt;
    if (e.burstTimer <= 0) {
      e.burstTimer = e.def.burstInterval;
      const n = 10;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2 + e.age;
        game.enemyBullets.push({
          x: e.x, y: e.y,
          vx: Math.cos(a) * 210, vy: Math.sin(a) * 210,
          radius: 6, life: 5, grazed: false,
        });
      }
      game.audio.enemyShoot();
      game.particles.addShake(0.25);
    }
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Soft walls: enemies slide along the edge instead of leaving.
  if (e.x < e.radius) e.x = e.radius;
  if (e.x > FIELD.width - e.radius) e.x = FIELD.width - e.radius;
  if (e.y < e.radius) e.y = e.radius;
  if (e.y > FIELD.height - e.radius) e.y = FIELD.height - e.radius;
}

// A splitter dies into two drifters — the wave's surprise second act.
export function onEnemyKilled(game, e) {
  if (e.type === 'splitter') {
    for (let i = 0; i < 2; i += 1) {
      const child = spawnEnemy(game, 'drifter', e.x + (i === 0 ? -22 : 22), e.y);
      child.vx = (i === 0 ? -1 : 1) * 160;
      child.vy = -80;
    }
  }
}

function poly(ctx, x, y, r, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawEnemy(ctx, e) {
  const c = e.def.color;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  ctx.globalAlpha = e.flash > 0 ? 0.65 : 1;
  ctx.fillStyle = c;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  if (e.def.shape === 'tri') {
    poly(ctx, 0, 0, e.radius + 3, 3, 0);
    ctx.fill(); ctx.stroke();
  } else if (e.def.shape === 'diamond') {
    poly(ctx, 0, 0, e.radius + 2, 4, Math.PI / 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (e.def.shape === 'hex') {
    poly(ctx, 0, 0, e.radius, 6, e.age * 0.5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3d0b2a';
    poly(ctx, 0, 0, e.radius * 0.45, 6, -e.age * 0.5);
    ctx.fill();
  } else if (e.def.shape === 'dart') {
    ctx.beginPath();
    ctx.moveTo(e.radius + 6, 0);
    ctx.lineTo(-e.radius, e.radius * 0.7);
    ctx.lineTo(-e.radius * 0.4, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    // Bulwark ring boss: outer ring, inner core, health arc.
    ctx.rotate(-e.angle);
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, e.radius - 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 10 + Math.sin(e.age * 3) * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Health bar only when hurt and not a one-hit drifter.
  if (e.maxHp > 1 && e.hp < e.maxHp) {
    const w = e.radius * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 5);
    ctx.fillStyle = '#7dff6a';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 5);
  }
}
