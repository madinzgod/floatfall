// FLOATFALL — the walker.
//
// A 14 x 18 px body moving through 24 px blocks, tuned with the platformer numbers
// that are known to feel fair: a 0.1 s coyote window after leaving a ledge, 0.11 s
// of jump buffering, a 3.5-block jump that hangs at the top because gravity is
// halved once the rise drops under 40% of launch speed, and up to half a block of
// corner correction so a near-miss head bump slides past instead of stopping you.
// Movement only: the session owns mining, placing, shards and lives.

import { BLOCK, SKY_BAND, VIEW_H, solidAtPixel } from './world.js';

export const PLAYER_W = 14;
export const PLAYER_H = 18;

const MAX_SPEED = 250; // px/s, about 10.4 blocks a second
const GROUND_ACCEL = 2400;
const AIR_ACCEL = 1700;
const FRICTION = 2800;

const JUMP_SPEED = 550; // px/s: ~0.37 s to apex, ~3.5 blocks up with the hang
const GRAVITY = 2070;
const HANG_FACTOR = 0.5; // gravity while rising under 40% of launch speed
const HANG_SPEED = JUMP_SPEED * 0.4;
const MAX_FALL = 660;

const COYOTE_TIME = 0.1;
const JUMP_BUFFER = 0.11;
const CORNER_CORRECTION = BLOCK / 2; // 12 px
const WIND_ACCEL = 26; // the Lifttide's side wind, felt but never forcing a fall

export class Player {
  constructor(world) {
    this.world = world;
    this.w = PLAYER_W;
    this.h = PLAYER_H;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.facing = 1;
    this.walk = 0;
    this.alive = true;
    this.deathTimer = 0;
    this.invuln = 0;
    this.landedThisFrame = false;
    this.jumpedThisFrame = false;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  place(px, py) {
    this.x = px;
    this.y = py;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.alive = true;
    this.deathTimer = 0;
  }

  /** Step the body. cmd: { left, right, jumpHeld, jumpPressed, wind }. */
  update(dt, cmd) {
    this.landedThisFrame = false;
    this.jumpedThisFrame = false;
    if (!this.alive) {
      this.deathTimer -= dt;
      return;
    }
    this.invuln = Math.max(0, this.invuln - dt);

    // Horizontal intent.
    const dir = (cmd.right ? 1 : 0) - (cmd.left ? 1 : 0);
    if (dir !== 0) {
      this.facing = dir;
      const accel = this.grounded ? GROUND_ACCEL : AIR_ACCEL;
      this.vx += dir * accel * dt;
      this.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, this.vx));
    } else {
      const drag = (this.grounded ? FRICTION : AIR_ACCEL * 0.6) * dt;
      if (Math.abs(this.vx) <= drag) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * drag;
    }
    if (!this.grounded && cmd.wind) {
      this.vx += cmd.wind * WIND_ACCEL * dt;
      this.vx = Math.max(-MAX_SPEED * 1.15, Math.min(MAX_SPEED * 1.15, this.vx));
    }

    // Jump: buffer the press, spend it inside the coyote window.
    if (cmd.jumpPressed) this.jumpBuffer = JUMP_BUFFER;
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = this.grounded ? COYOTE_TIME : Math.max(0, this.coyote - dt);

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = -JUMP_SPEED;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpedThisFrame = true;
    }
    if (!cmd.jumpHeld && this.jumpHeld && this.vy < 0) this.vy *= 0.55;
    this.jumpHeld = cmd.jumpHeld;

    // Gravity, halved through the top of the rise so the jump hangs.
    const hanging = this.vy < 0 && -this.vy < HANG_SPEED;
    this.vy += GRAVITY * (hanging ? HANG_FACTOR : 1) * dt;
    this.vy = Math.min(MAX_FALL, this.vy);

    this.moveX(this.vx * dt);
    this.moveY(this.vy * dt);

    if (this.y > VIEW_H + 40) this.alive = false;

    this.walk = this.grounded && Math.abs(this.vx) > 20 ? this.walk + Math.abs(this.vx) * dt * 0.06 : 0;
  }

  moveX(dx) {
    if (dx === 0) return;
    const steps = Math.max(1, Math.ceil(Math.abs(dx) / 4));
    const step = dx / steps;
    for (let i = 0; i < steps; i++) {
      this.x += step;
      if (this.overlaps()) {
        this.x -= step;
        this.vx = 0;
        return;
      }
    }
  }

  moveY(dy) {
    if (dy === 0) return;
    const wasFalling = this.vy > 0;
    const steps = Math.max(1, Math.ceil(Math.abs(dy) / 4));
    const step = dy / steps;
    for (let i = 0; i < steps; i++) {
      const next = this.y + step;
      if (!this.overlapsAt(this.x, next)) {
        this.y = next;
        continue;
      }
      if (dy < 0) {
        // Corner correction: a head bump within half a block slides around it.
        if (this.tryCornerNudge(next)) {
          this.y = next;
          continue;
        }
        const row = Math.floor((next - SKY_BAND) / BLOCK);
        this.y = SKY_BAND + (row + 1) * BLOCK;
      } else {
        const row = Math.floor((next + this.h - 1 - SKY_BAND) / BLOCK);
        this.y = SKY_BAND + row * BLOCK - this.h;
        if (wasFalling) this.landedThisFrame = true;
      }
      this.vy = 0;
      this.grounded = dy > 0;
      return;
    }
    this.grounded = false;
    if (dy > 0 && this.overlapsAt(this.x, this.y + 1)) {
      this.grounded = true;
      if (wasFalling) this.landedThisFrame = true;
    }
  }

  /** Nudge sideways up to half a tile to slip a head bump past a corner. */
  tryCornerNudge(nextY) {
    for (let k = 2; k <= CORNER_CORRECTION; k += 2) {
      for (const s of [1, -1]) {
        if (!this.overlapsAt(this.x + s * k, nextY)) {
          this.x += s * k;
          return true;
        }
      }
    }
    return false;
  }

  overlaps() {
    return this.overlapsAt(this.x, this.y);
  }

  overlapsAt(x, y) {
    const c0 = Math.floor(x / BLOCK);
    const c1 = Math.floor((x + this.w - 1) / BLOCK);
    const r0 = Math.floor((y - SKY_BAND) / BLOCK);
    const r1 = Math.floor((y + this.h - 1 - SKY_BAND) / BLOCK);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (solidAtPixel(this.world, c * BLOCK + 1, SKY_BAND + r * BLOCK + 1)) return true;
      }
    }
    return false;
  }

  /** Does the body's rectangle overlap this cell's rectangle? */
  blocksCell(col, row) {
    const x0 = col * BLOCK;
    const y0 = SKY_BAND + row * BLOCK;
    return this.x < x0 + BLOCK && this.x + this.w > x0 && this.y < y0 + BLOCK && this.y + this.h > y0;
  }
}
