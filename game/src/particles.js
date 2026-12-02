// STARFORGE SALVAGE — particles.js
// One job: sparks, shards, floating score text and screen shake. Pure visual feedback.

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.trauma = 0;
  }

  addShake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  shakeOffset() {
    const s = this.trauma * this.trauma * 14;
    return { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
  }

  burst(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.5 + Math.random() * 0.5), maxLife: life,
        size: 2 + Math.random() * 4, color,
      });
    }
  }

  explosion(x, y, color, big) {
    this.burst(x, y, color, big ? 42 : 22, big ? 340 : 260, big ? 0.9 : 0.6);
    this.burst(x, y, '#ffffff', big ? 10 : 6, 160, 0.35);
    this.addShake(big ? 0.55 : 0.3);
  }

  trail(x, y, color) {
    this.particles.push({
      x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
      life: 0.35, maxLife: 0.35, size: 2 + Math.random() * 3, color,
    });
  }

  floatText(x, y, text, color, big) {
    this.texts.push({ x, y, text, color, life: 1.0, big: !!big });
  }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i -= 1) {
      const t = this.texts[i];
      t.life -= dt * 0.9;
      t.y -= 42 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.4));
      ctx.font = `bold ${t.big ? 26 : 17}px "Trebuchet MS", sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
