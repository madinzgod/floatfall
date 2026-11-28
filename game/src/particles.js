// FLOATFALL — small moving things.
//
// Block crumbs, landing dust, the burst of a shard, and the expanding rings that
// mark a shard settling into the Beacon. Pure data plus an update; the renderer
// draws whatever is in the lists.

export class Particles {
  constructor() {
    this.dots = [];
    this.rings = [];
  }

  /** A burst of square crumbs, in the colours of whatever just broke. */
  burst(x, y, colors, count = 12, speed = 150, gravity = 760) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.8;
      const v = speed * (0.45 + Math.random() * 0.9);
      this.dots.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 40,
        gravity,
        life: 0.35 + Math.random() * 0.45,
        max: 0.8,
        size: 2 + Math.floor(Math.random() * 3),
        color: colors[i % colors.length],
      });
    }
  }

  /** A few soft motes, for landings and tide turns. */
  puff(x, y, color, count = 5) {
    for (let i = 0; i < count; i++) {
      this.dots.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 60,
        vy: -20 - Math.random() * 40,
        gravity: 240,
        life: 0.25 + Math.random() * 0.3,
        max: 0.55,
        size: 2,
        color,
      });
    }
  }

  ring(x, y, color, radius = 10, life = 0.55) {
    this.rings.push({ x, y, r: radius, life, max: life, color });
  }

  update(dt) {
    for (const d of this.dots) {
      d.life -= dt;
      d.vy += d.gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - 1.8 * dt;
    }
    this.dots = this.dots.filter((d) => d.life > 0);

    for (const r of this.rings) {
      r.life -= dt;
      r.r += 150 * dt;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
  }

  clear() {
    this.dots.length = 0;
    this.rings.length = 0;
  }
}
