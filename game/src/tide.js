// FLOATFALL — the tide.
//
// The one bent rule. A loose block (any solid block that cannot reach bedrock or a
// keystone through a chain of face-touching blocks) does not stay put: by day the
// column falls down, and at night the Lifttide lifts it up. Every turn of the tide
// also tears one exposed stone from each island's rim and flicks it into the sky,
// which is where the next round of falling or lifting blocks comes from.

import {
  AIR,
  ANCHOR,
  BEDROCK,
  BLOCK,
  CEILING_ROW,
  COLS,
  ROWS,
  SOIL,
  STONE,
  hash2,
  isSolid,
} from './world.js';

export const DAY_SECONDS = 34;
export const NIGHT_SECONDS = 25; // the Lifttide
export const TICK_SECONDS = 0.32; // one block-length of travel per tick
const SHEDS_PER_ISLAND = 2;

const SLIDE_PX_PER_SECOND = BLOCK / TICK_SECONDS;

const cellIndex = (x, y) => y * COLS + x;

export class Tide {
  constructor(world) {
    this.world = world;
    this.phase = 'day';
    this.cycle = 1;
    this.elapsed = 4; // the sky opens a little after sunrise
    this.tickClock = 0;
    this.anchored = new Uint8Array(COLS * ROWS);
    this.refreshAnchors();
  }

  /** Which way a loose block wants to go this moment. */
  get rising() {
    return this.phase === 'night';
  }

  get label() {
    return this.rising ? 'LIFTTIDE' : 'DAYTIDE';
  }

  get duration() {
    return this.rising ? NIGHT_SECONDS : DAY_SECONDS;
  }

  get remaining() {
    return Math.max(0, this.duration - this.elapsed);
  }

  get progress() {
    return Math.min(1, this.elapsed / this.duration);
  }

  update(dt) {
    this.elapsed += dt;
    while (this.elapsed >= this.duration) {
      this.elapsed -= this.duration;
      this.turn();
    }
    this.tickClock += dt;
    while (this.tickClock >= TICK_SECONDS) {
      this.tickClock -= TICK_SECONDS;
      this.step();
    }
    this.slideOffsets(dt);
  }

  /** Skip the rest of this phase, as the player's shortcut. */
  skip() {
    this.elapsed = this.duration;
    this.turn();
    this.tickClock = 0;
  }

  turn() {
    this.elapsed = 0;
    this.phase = this.rising ? 'day' : 'night';
    if (this.rising) this.cycle += 1;
    shedRubble(this.world, this.cycle * 2 + (this.rising ? 1 : 0));
    this.refreshAnchors();
  }

  /**
   * Recompute which solid blocks are anchored. Bedrock and keystones are the roots;
   * flood fill through face-adjacent solid blocks from all of them at once. Solid
   * blocks the fill never reaches are loose and will move with the tide.
   */
  refreshAnchors() {
    const { grid } = this.world;
    const anchored = this.anchored;
    anchored.fill(0);
    const stack = [];
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === BEDROCK || grid[i] === ANCHOR) stack.push(i);
    }
    while (stack.length > 0) {
      const i = stack.pop();
      if (anchored[i] === 1) continue;
      if (!isSolid(grid[i])) continue;
      anchored[i] = 1;
      const x = i % COLS;
      const y = (i - x) / COLS;
      if (x > 0) stack.push(i - 1);
      if (x < COLS - 1) stack.push(i + 1);
      if (y > 0) stack.push(i - COLS);
      if (y < ROWS - 1) stack.push(i + COLS);
    }
  }

  /** How many blocks are adrift right now. */
  looseCount() {
    const { grid } = this.world;
    let n = 0;
    for (let i = 0; i < grid.length; i++) {
      if (isSolid(grid[i]) && this.anchored[i] === 0) n++;
    }
    return n;
  }

  /** One tick of travel: every loose block slides one cell, in the tide's direction. */
  step() {
    const { grid, offset } = this.world;
    const dir = this.rising ? -1 : 1;
    const from = dir > 0 ? ROWS - 1 : 0;
    const to = dir > 0 ? -1 : ROWS;

    for (let r = from; r !== to; r -= dir) {
      for (let c = 0; c < COLS; c++) {
        const i = cellIndex(c, r);
        const type = grid[i];
        if (!isSolid(type) || this.anchored[i] === 1) continue;

        const nr = r + dir;
        if (nr >= ROWS) {
          // Down past the bottom of the map is the long fall into the cloud sea.
          grid[i] = AIR;
          offset[i] = 0;
          continue;
        }
        if (nr < CEILING_ROW) continue; // the Lifttide holds blocks at the ceiling

        const j = cellIndex(c, nr);
        if (grid[j] !== AIR) continue;

        grid[j] = type;
        grid[i] = AIR;
        offset[j] = -dir * BLOCK;
        offset[i] = 0;
      }
    }

    this.refreshAnchors();
  }

  /** Ease each sliding block from its old cell into its new one. */
  slideOffsets(dt) {
    const offset = this.world.offset;
    const maxStep = SLIDE_PX_PER_SECOND * dt;
    for (let i = 0; i < offset.length; i++) {
      const o = offset[i];
      if (o === 0) continue;
      offset[i] = Math.abs(o) <= maxStep ? 0 : o - Math.sign(o) * maxStep;
    }
  }
}

/**
 * Whether a block set down at (x, r) is free of every neighbour and has a clear
 * three-wide shaft above it, so it can climb to the ceiling without touching an
 * island and turning anchored halfway up.
 */
function clearLiftShaft(grid, x, r) {
  if (x < 1 || x > COLS - 2 || r < CEILING_ROW) return false;
  const i = cellIndex(x, r);
  if (grid[i] !== AIR) return false;
  if (grid[i - 1] !== AIR || grid[i + 1] !== AIR) return false;
  if (r > 0 && grid[i - COLS] !== AIR) return false;
  if (r < ROWS - 1 && grid[i + COLS] !== AIR) return false;
  for (let y = CEILING_ROW; y < r; y++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (grid[cellIndex(x + dx, y)] !== AIR) return false;
    }
  }
  return true;
}

/** The sky cell beside or above an island where a torn stone can be set adrift. */
function skyCellFor(world, island, salt) {
  const { grid } = world;
  const left = Math.max(1, island.cx - island.half - 3);
  const right = Math.min(COLS - 2, island.cx + island.half + 3);
  const lowest = Math.min(ROWS - 2, island.top + 4);
  let best = null;
  for (let x = left; x <= right; x++) {
    for (let r = CEILING_ROW; r <= lowest; r++) {
      if (!clearLiftShaft(grid, x, r)) continue;
      // Prefer the sky just above the island's shoulder, with a stable tie-break.
      const score = Math.abs(r - (island.top - 2)) * 2 + Math.abs(x - island.cx) + hash2(x, r, salt) * 1.5;
      if (best === null || score < best.score) best = { x, y: r, index: cellIndex(x, r), score };
    }
  }
  return best;
}

/**
 * Every turn of the tide prises one exposed stone out of each island's rim and
 * throws it skyward. At night it is caught by the lift and climbs; by day it falls
 * straight back. This is what keeps blocks moving after the first landing.
 */
function shedRubble(world, salt) {
  const { grid, offset } = world;

  world.islands.forEach((island, index) => {
    const candidates = [];
    // One pass collects every exposed rim stone; the tide then takes a couple.
    for (let r = island.top + 1; r < island.bottom; r++) {
      for (let c = island.cx - island.half; c <= island.cx + island.half; c++) {
        if (c < 0 || c >= COLS) continue;
        const i = cellIndex(c, r);
        const type = grid[i];
        if (type !== SOIL && type !== STONE) continue;
        const openLeft = c > 0 && grid[i - 1] === AIR;
        const openRight = c < COLS - 1 && grid[i + 1] === AIR;
        if (openLeft || openRight) candidates.push({ x: c, y: r, type, index: i });
      }
    }
    if (candidates.length === 0) return;

    for (let n = 0; n < SHEDS_PER_ISLAND; n++) {
      const pick = candidates[(salt * 5 + index * 11 + n * 7) % candidates.length];
      if (grid[pick.index] === AIR) continue; // already torn out this turn
      const target = skyCellFor(world, island, salt + index * 2 + n * 3);
      if (target === null) continue;

      grid[pick.index] = AIR;
      offset[pick.index] = 0;
      grid[target.index] = pick.type;
      offset[target.index] = -BLOCK * 0.7; // it drops in from a little higher
    }
  });
}
