// STARFORGE SALVAGE — player.js
// One job: the salvage skiff — movement, dash, firing, damage and power-up timers.

import { FIELD, PLAYER } from './config.js';

export function createPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    damage: 1,
    shots: 1,
    fireInterval: PLAYER.fireInterval,
    maxSpeed: PLAYER.maxSpeed,
    magnetRadius: 90,
    dashCooldown: PLAYER.dashCooldown,
    grazeBonus: 25,
    maxLives: PLAYER.maxLives,
    fireTimer: 0,
    dashTimer: 0,
    dashLeft: 0,
    invulnerable: 0,
    shield: 0,
    rapid: 0,
    magnet: 0,
    overdrive: 0,
    thrust: 0,
  };
}

export function updatePlayer(game, input, dt) {
  const p = game.player;
  p.fireTimer -= dt;
  p.dashLeft -= dt;
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.shield = Math.max(0, p.shield - dt);
  p.rapid = Math.max(0, p.rapid - dt);
  p.magnet = Math.max(0, p.magnet - dt);
  p.overdrive = Math.max(0, p.overdrive - dt);

  // Aim at the mouse (canvas coordinates).
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);

  // Dash: a short burst with invulnerability frames.
  if (input.dashPressed && p.dashLeft <= 0) {
    p.dashLeft = p.dashCooldown;
    p.dashTimer = PLAYER.dashTime;
    p.invulnerable = Math.max(p.invulnerable, PLAYER.dashTime + 0.05);
    const dx = input.moveX || Math.cos(p.angle);
    const dy = input.moveY || Math.sin(p.angle);
    const d = Math.hypot(dx, dy) || 1;
    p.vx = (dx / d) * PLAYER.dashSpeed;
    p.vy = (dy / d) * PLAYER.dashSpeed;
    game.audio.dash();
    game.particles.burst(p.x, p.y, '#39e6ff', 10, 180, 0.3);
  }
  input.dashPressed = false;

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
  } else {
    p.vx += input.moveX * PLAYER.accel * dt;
    p.vy += input.moveY * PLAYER.accel * dt;
    p.vx *= Math.pow(PLAYER.drag, dt * 60);
    p.vy *= Math.pow(PLAYER.drag, dt * 60);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > p.maxSpeed) { p.vx = (p.vx / sp) * p.maxSpeed; p.vy = (p.vy / sp) * p.maxSpeed; }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.x < p.radius) { p.x = p.radius; p.vx = Math.abs(p.vx) * 0.4; }
  if (p.x > FIELD.width - p.radius) { p.x = FIELD.width - p.radius; p.vx = -Math.abs(p.vx) * 0.4; }
  if (p.y < p.radius) { p.y = p.radius; p.vy = Math.abs(p.vy) * 0.4; }
  if (p.y > FIELD.height - p.radius) { p.y = FIELD.height - p.radius; p.vy = -Math.abs(p.vy) * 0.4; }

  // Engine trail.
  p.thrust += dt;
  if (Math.hypot(p.vx, p.vy) > 60 && p.thrust > 0.03) {
    p.thrust = 0;
    game.particles.trail(p.x - Math.cos(p.angle) * 18, p.y - Math.sin(p.angle) * 18, '#ff7a1a');
  }

  // Fire: hold mouse or Space. Spread grows with the Split Barrel upgrade.
  if (input.firing && p.fireTimer <= 0) {
    p.fireTimer = p.fireInterval * (p.rapid > 0 ? 0.55 : 1);
    const n = p.shots;
    for (let i = 0; i < n; i += 1) {
      const spread = (i - (n - 1) / 2) * 0.13;
      const a = p.angle + spread;
      game.bullets.push({
        x: p.x + Math.cos(p.angle) * 22,
        y: p.y + Math.sin(p.angle) * 22,
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
        damage: p.damage,
        life: 1.1,
      });
    }
    game.audio.shoot();
  }
}

export function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Flicker while invulnerable so the player can see the grace period.
  if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.rotate(p.angle);
  // Skiff hull: arrow body with a bright cockpit and twin prongs.
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-12, 13);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#39e6ff';
  ctx.beginPath(); ctx.arc(6, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Shield ring.
  if (p.shield > 0) {
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(time * 6) * 0.15;
    ctx.strokeStyle = '#39e6ff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
