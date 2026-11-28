// FLOATFALL — the world.
//
// One fixed archipelago: a 32 x 16 grid of 24 px blocks, three named sky islands,
// their trees, a couple of hanging stone roots and a few loose crumbs still in the
// air. The Hearth carries the Beacon; six Sky Shards are buried across all three.
// Given a seed the map is the same cell for cell every load; nothing here calls
// Math.random, so a screenshot scene can be rebuilt exactly.

import { RAMPS } from './palette.js';

export const BLOCK = 24;
export const COLS = 32;
export const ROWS = 16;
export const VIEW_W = COLS * BLOCK; // 768
export const VIEW_H = 480;
export const SKY_BAND = VIEW_H - ROWS * BLOCK; // 96 px of dial and sky above the world
export const CEILING_ROW = 1; // the highest row the Lifttide may lift a block to

export const AIR = 0;
export const GRASS = 1;
export const SOIL = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const BEDROCK = 6;
export const ANCHOR = 7;
export const SHARD = 8;
export const BEACON = 9;

/**
 * Each block type names a ramp; the four face colours are ramp steps, so every
 * phase transform reaches the whole tileset through one path.
 */
export const RAMP_OF = {
  [2]: 'soil',
  [1]: 'grass',
  [3]: 'stone',
  [4]: 'wood',
  [5]: 'leaves',
  [6]: 'bedrock',
  [7]: 'anchor',
};

/** One face palette per block id: body, cap, bevel light, bevel dark, speckle. */
export const BLOCKS = (() => {
  const grass = RAMPS.grass;
  const soil = RAMPS.soil;
  const table = [
    { name: 'air' },
    { name: 'grass', ramp: 'grass', body: soil[1], cap: grass[0], light: soil[2], dark: soil[3], speck: grass[1] },
    { name: 'soil', ramp: 'soil' },
    { name: 'stone', ramp: 'stone' },
    { name: 'wood', ramp: 'wood' },
    { name: 'leaves', ramp: 'leaves' },
    { name: 'bedrock', ramp: 'bedrock' },
    { name: 'keystone', ramp: 'anchor' },
    { name: 'shard', body: '#6d7684', cap: '#E69F00', light: '#8a7a55', dark: '#4d5561', speck: '#E69F00' },
    { name: 'beacon', body: '#8d8672', cap: null, light: '#b3ab92', dark: '#5e5847', speck: '#d8cfae' },
  ];
  for (const entry of table) {
    if (!entry.ramp) continue;
    const ramp = RAMPS[entry.ramp];
    entry.body = ramp[1];
    entry.cap = entry.ramp === 'grass' ? grass[0] : null;
    entry.light = ramp[2];
    entry.dark = ramp[3];
    entry.speck = ramp[1];
  }
  return table;
})();

export const isSolid = (type) => type !== AIR;

/** Blocks the player may never take out of the world. */
export const isUnbreakable = (type) => type === BEDROCK || type === BEACON;

/** The islands by name. These strings are law: every screen and file uses them. */
export const ISLAND_NAMES = {
  greenloft: 'THE GREENLOFT',
  hearth: 'THE HEARTH',
  undercroft: 'THE UNDERCROFT',
};

/** The pale moth that rides the Lifttide, and gives the lift its name. */
export const LIFTMOTH = 'the Liftmoth';

/** The three islands, in cell coordinates, each with the name it is known by. */
const ISLAND_PLAN = [
  { name: ISLAND_NAMES.greenloft, short: 'Greenloft', cx: 8, top: 5, half: 5, depth: 9, tree: 3, treeCol: 4, hang: 0, stoneTop: false },
  { name: ISLAND_NAMES.hearth, short: 'Hearth', cx: 20, top: 3, half: 4, depth: 7, tree: 0, treeCol: 0, hang: 3, stoneTop: false, beacon: 2 },
  { name: ISLAND_NAMES.undercroft, short: 'Undercroft', cx: 27, top: 5, half: 3, depth: 8, tree: 0, treeCol: 0, hang: 0, stoneTop: true },
];

/** Crumbs of rock already adrift when the game opens; they fall on the first day. */
const DEBRIS = [
  [10, 1, SOIL],
  [12, 1, STONE],
  [22, 1, SOIL],
  [27, 3, STONE],
  [30, 6, SOIL],
  [1, 7, STONE],
  [11, 2, GRASS],
];

/**
 * Where each Sky Shard is meant to sit: island index, column and row. The bury
 * pass walks out from each point until it finds a solid cell, so the list is a
 * wish, not a promise; the world always ends up with six.
 */
const SHARD_SPOTS = [
  { island: 0, col: 9, row: 7, depth: 'shallow' },
  { island: 0, col: 13, row: 6, depth: 'edge' },
  { island: 1, col: 18, row: 5, depth: 'shallow' },
  { island: 1, col: 20, row: 9, depth: 'deep' },
  { island: 2, col: 26, row: 8, depth: 'shallow' },
  { island: 2, col: 28, row: 12, depth: 'deep' },
];

/** A stable 0..1 hash of two cell coordinates and a salt, for texture and placement. */
export function hash2(x, y, salt = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A mulberry32 generator: the one source of "random" numbers in the build. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inBounds = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
const cellIndex = (x, y) => y * COLS + x;

function put(grid, x, y, type) {
  if (inBounds(x, y)) grid[cellIndex(x, y)] = type;
}

function putIfAir(grid, x, y, type) {
  if (inBounds(x, y) && grid[cellIndex(x, y)] === AIR) grid[cellIndex(x, y)] = type;
}

/** The half width of an island at each depth row: widest at the grass, tapering to a keel. */
function islandWidths(plan, rng) {
  const widths = [];
  for (let r = 0; r < plan.depth; r++) {
    const t = plan.depth === 1 ? 0 : r / (plan.depth - 1);
    let w = Math.round(plan.half * (1 - 0.72 * t));
    if (r > 0 && r < plan.depth - 1 && rng() > 0.55) w += 1;
    widths.push(Math.max(1, Math.min(plan.half, w)));
  }
  return widths;
}

/** A trunk with a small blocky crown, standing on the island's top row. */
function plantTree(grid, x, baseRow, height) {
  for (let i = 1; i <= height; i++) put(grid, x, baseRow - i, WOOD);
  const crown = baseRow - height;
  const layers = [
    { dy: -1, w: 1 },
    { dy: 0, w: 2 },
    { dy: 1, w: 1 },
  ];
  for (const layer of layers) {
    for (let dx = -layer.w; dx <= layer.w; dx++) putIfAir(grid, x + dx, crown + layer.dy, LEAVES);
  }
}

const solidInGrid = (grid, x, y) => inBounds(x, y) && isSolid(grid[cellIndex(x, y)]);

/**
 * Walk outward from a wish spot until a solid, breakable cell is found and set a
 * Sky Shard there. Scanning in rings keeps it exact for a given seed.
 */
function buryShard(grid, spot) {
  for (let radius = 0; radius <= 4; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const x = spot.col + dx;
        const y = spot.row + dy;
        if (!inBounds(x, y)) continue;
        const i = cellIndex(x, y);
        const type = grid[i];
        if (type === BEDROCK || type === ANCHOR || type === BEACON || type === SHARD) continue;
        if (!isSolid(type)) continue;
        grid[i] = SHARD;
        return { col: x, row: y, island: spot.island, depth: spot.depth, collected: false };
      }
    }
  }
  return null;
}

/** The row of the topmost walkable block in a column, ignoring canopy, or -1. */
function topSolidRow(grid, col) {
  for (let r = 0; r < ROWS; r++) {
    const type = grid[cellIndex(col, r)];
    if (type !== AIR && type !== LEAVES && type !== WOOD) return r;
  }
  return -1;
}

/**
 * Build the archipelago. Returns the grid of block ids, parallel arrays of pixel
 * offsets (how far a block is between two cells while it slides vertically or
 * sideways), the island descriptors, the beacon, the buried shards and the spawn.
 */
export function createWorld(seed = 7) {
  const rng = mulberry32(seed * 2654435761 + 12345);
  const grid = new Uint8Array(COLS * ROWS);
  const offset = new Float32Array(COLS * ROWS);
  const offsetX = new Float32Array(COLS * ROWS);
  // One shade byte per cell, fixed at gen or placement and kept for the block's life.
  const shade = new Int8Array(COLS * ROWS);
  const islands = [];
  let beacon = null;

  for (const plan of ISLAND_PLAN) {
    const widths = islandWidths(plan, rng);
    for (let r = 0; r < plan.depth; r++) {
      const w = widths[r];
      for (let dx = -w; dx <= w; dx++) {
        // The rims are chewed: each side can lose its outer cell, so the
        // silhouette breaks up instead of stacking into a tidy pyramid.
        if (r > 0 && dx === -w && hash2(plan.cx, r, 21) > 0.5) continue;
        if (r > 0 && dx === w && hash2(plan.cx, r, 22) > 0.5) continue;
        const type = r === 0 ? (plan.stoneTop ? STONE : GRASS) : r <= 2 ? SOIL : STONE;
        put(grid, plan.cx + dx, plan.top + r, type);
      }
    }

    const bottom = plan.top + plan.depth - 1;
    // Every island is rooted on bedrock at its core, and studded with a keystone.
    put(grid, plan.cx, bottom, BEDROCK);
    put(grid, plan.cx + 1, bottom, BEDROCK);
    put(grid, plan.cx, plan.top, ANCHOR);

    // The Hearth trails a stone root below its keel, pinned by its stud.
    if (plan.hang > 0) {
      put(grid, plan.cx, bottom + 1, ANCHOR);
      for (let i = 1; i <= plan.hang; i++) put(grid, plan.cx, bottom + 1 + i, STONE);
    }

    if (plan.tree > 0) plantTree(grid, plan.treeCol, plan.top, plan.tree);

    if (plan.beacon !== undefined) {
      // The Beacon is a monument, not a wall: its plinth is drawn over the grass
      // but the cell stays walkable, so nobody is ever trapped behind the beam.
      const bx = plan.cx + plan.beacon;
      beacon = { col: bx, row: plan.top };
    }

    islands.push({
      name: plan.name,
      short: plan.short,
      cx: plan.cx,
      top: plan.top,
      bottom,
      half: plan.half,
      depth: plan.depth,
      widths,
    });
  }

  for (const [x, y, type] of DEBRIS) putIfAir(grid, x, y, type);

  const shards = [];
  for (const spot of SHARD_SPOTS) {
    const placed = buryShard(grid, spot);
    if (placed !== null) shards.push(placed);
  }

  for (let i = 0; i < grid.length; i++) {
    if (!isSolid(grid[i])) continue;
    shade[i] = Math.round(hash2(i % COLS, (i / COLS) | 0, 91) * 16) - 8;
  }

  const spawnCol = 7;
  const spawnRow = Math.max(0, topSolidRow(grid, spawnCol));
  const spawn = { x: spawnCol * BLOCK + 5, y: SKY_BAND + spawnRow * BLOCK };

  const hearth = ISLAND_PLAN[1];
  const props = {
    // a landing-edge sign that leans toward the void
    sign: { col: hearth.cx - hearth.half - 2, row: hearth.top, lean: -0.17 },
    // a bench on the Greenloft shelf, read by silhouette against the sky
    bench: { col: 11, row: 5 },
    // rope fence along the Hearth's far rim only
    fence: { col: 23, row: 3, span: 2 },
    // wind chimes on the Beacon: three bars, swinging with the same gust value
    chimes: { col: beacon ? beacon.col + 2 : 22, row: beacon ? beacon.row : 3 },
  };

  return {
    seed,
    props,
    grid,
    shade,
    offset,
    offsetX,
    islands,
    shards,
    beacon,
    spawn,
    spawnCol,
  };
}

/** Is the block under this pixel solid? Sky above the grid and the drop below it are open. */
export function solidAtPixel(world, px, py) {
  const c = Math.floor(px / BLOCK);
  const r = Math.floor((py - SKY_BAND) / BLOCK);
  if (c < 0 || c >= COLS) return true; // the edges of the sky are walls
  if (r < 0 || r >= ROWS) return false;
  return isSolid(world.grid[r * COLS + c]);
}

/** Cell coordinates from a pixel, unclamped. */
export function cellAt(px, py) {
  return { col: Math.floor(px / BLOCK), row: Math.floor((py - SKY_BAND) / BLOCK) };
}

/** Centre of a cell in pixels. */
export function cellCenter(col, row) {
  return { x: col * BLOCK + BLOCK / 2, y: SKY_BAND + row * BLOCK + BLOCK / 2 };
}

/** Whether cell coordinates are inside the playable grid. */
export function inGrid(col, row) {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}
