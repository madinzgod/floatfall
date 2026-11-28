// FLOATFALL — the world.
//
// One fixed archipelago: a 32 x 16 grid of 24 px blocks, three sky islands, their
// trees, a couple of hanging stone roots and a few loose crumbs still in the air.
// Given a seed the map is the same cell for cell every load; nothing here calls
// Math.random, so a screenshot scene can be rebuilt exactly.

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

/** One face palette per block id: body, cap (grass only), bevel light, bevel dark, speckle. */
export const BLOCKS = [
  { name: 'air' },
  { name: 'grass', body: '#7a5236', cap: '#5fae4a', light: '#8d6242', dark: '#573a26', speck: '#9a734d' },
  { name: 'soil', body: '#8a5f3d', cap: null, light: '#9c6f48', dark: '#66452c', speck: '#a67c55' },
  { name: 'stone', body: '#7d868f', cap: null, light: '#939ca5', dark: '#5c656e', speck: '#8b949d' },
  { name: 'wood', body: '#8f6742', cap: null, light: '#a97c50', dark: '#6b4a2e', speck: '#7f5a37' },
  { name: 'leaves', body: '#3f8f5c', cap: null, light: '#54ad72', dark: '#2b6642', speck: '#63bf83' },
  { name: 'bedrock', body: '#3a3f4b', cap: null, light: '#4f5563', dark: '#252932', speck: '#5b6270' },
  { name: 'keystone', body: '#a9e6ef', cap: null, light: '#e9fbff', dark: '#68b9c9', speck: '#ffffff' },
];

export const isSolid = (type) => type !== AIR;

/** The three islands, in cell coordinates: centre column, top row, half width, depth. */
const ISLAND_PLAN = [
  { cx: 8, top: 5, half: 5, depth: 9, tree: 3, hang: 0 },
  { cx: 20, top: 3, half: 4, depth: 8, tree: 2, hang: 3 },
  { cx: 27, top: 10, half: 3, depth: 5, tree: 0, hang: 0 },
];

/** Crumbs of rock already adrift when the game opens; they fall on the first day. */
const DEBRIS = [
  [10, 1, SOIL],
  [12, 1, STONE],
  [22, 1, SOIL],
  [27, 4, STONE],
  [30, 6, SOIL],
  [1, 7, STONE],
  [11, 2, GRASS],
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
    let w = Math.round(plan.half * (1 - 0.55 * t));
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

/**
 * Build the archipelago. Returns the grid of block ids, a parallel array of pixel
 * offsets (how far a block is between two cells while it slides), the island
 * descriptors and the seed.
 */
export function createWorld(seed = 7) {
  const rng = mulberry32(seed * 2654435761 + 12345);
  const grid = new Uint8Array(COLS * ROWS);
  const offset = new Float32Array(COLS * ROWS);
  const islands = [];

  for (const plan of ISLAND_PLAN) {
    const widths = islandWidths(plan, rng);
    for (let r = 0; r < plan.depth; r++) {
      const w = widths[r];
      for (let dx = -w; dx <= w; dx++) {
        // The rims are chewed: each side can lose its outer cell, so the
        // silhouette breaks up instead of stacking into a tidy pyramid.
        if (r > 0 && dx === -w && hash2(plan.cx, r, 21) > 0.5) continue;
        if (r > 0 && dx === w && hash2(plan.cx, r, 22) > 0.5) continue;
        const type = r === 0 ? GRASS : r <= 2 ? SOIL : STONE;
        put(grid, plan.cx + dx, plan.top + r, type);
      }
    }

    const bottom = plan.top + plan.depth - 1;
    // Every island is rooted on bedrock at its core, and studded with a keystone.
    put(grid, plan.cx, bottom, BEDROCK);
    put(grid, plan.cx + 1, bottom, BEDROCK);
    put(grid, plan.cx, plan.top, ANCHOR);

    // The middle island trails a stone root below its keel, pinned by its stud.
    if (plan.hang > 0) {
      put(grid, plan.cx, bottom + 1, ANCHOR);
      for (let i = 1; i <= plan.hang; i++) put(grid, plan.cx, bottom + 1 + i, STONE);
    }

    if (plan.tree > 0) plantTree(grid, plan.cx - 2, plan.top, plan.tree);

    islands.push({
      cx: plan.cx,
      top: plan.top,
      bottom,
      half: plan.half,
      depth: plan.depth,
      widths,
    });
  }

  for (const [x, y, type] of DEBRIS) putIfAir(grid, x, y, type);

  return { seed, grid, offset, islands };
}
