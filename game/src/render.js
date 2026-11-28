// FLOATFALL — the look of the sky.
//
// Everything visible is built from two things: the seven block ramps, which the
// phase transform recolours, and the meaning colours, which it may never touch.
// The sky itself is six bands baked through a 4x4 Bayer dither; the stars, the
// Milky Way and the Sky Ledger sit on top of it. Islands hang from root passes,
// clouds belong to two parallax planes, and the Beacon's beam is four additive
// layers that breathe on a four-second loop.

import {
  AIR,
  ANCHOR,
  BLOCK,
  BLOCKS,
  BEDROCK,
  COLS,
  GRASS,
  RAMP_OF,
  ROWS,
  SHARD,
  STONE,
  WOOD,
  SKY_BAND,
  VIEW_H,
  VIEW_W,
  cellCenter,
  hash2,
  isSolid,
} from './world.js';
import {
  MOON,
  LEDGER,
  MILKY,
  MEANING,
  STARS,
  bandsAt,
  shootingStar,
  skyCanvas,
  tileColor,
} from './palette.js';
import { COLORS, FONT, diamond } from './theme.js';

const TEACHING_AIM = { col: 11, row: 2 };

/** Each ramp step is a digit here: 0 = lightest. One draw path, marks as data. */
const PATTERN = {
  grass: ['000000', '000000', '111111', '112211', '122111', '111111'],
  soil: ['111111', '122111', '122111', '111111', '111221', '111221'],
  stone: ['111111', '111111', '121122', '121122', '111111', '111111'],
  wood: ['112112', '112112', '111111', '112112', '112112', '111111'],
  leaves: ['011101', '111110', '111111', '101111', '111011', '110111'],
  bedrock: ['111111', '112211', '111111', '121111', '111111', '112211'],
  anchor: ['001100', '011110', '111111', '111111', '011110', '001100'],
};

/** The edge step is the ramp's darkest, but only on the rim, never in the face. */
const RIM = { grass: 2, soil: 2, stone: 2, wood: 2, leaves: 2, bedrock: 2, anchor: 2 };

const spriteCache = new Map();

/** One 24 px tile, drawn once per (type, phase mix, shade bucket). */
function tileSprite(type, from, to, k, shade) {
  const ramp = RAMP_OF[type];
  const marks = PATTERN[ramp];
  const q = Math.round(k * 6) / 6;
  const key = `${type}|${from}|${to}|${q}|${shade}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = BLOCK;
  cv.height = BLOCK;
  const c = cv.getContext('2d');
  const mix = (step) => {
    const a = tileColor(ramp, step, from, shade);
    if (q <= 0 || from === to) return a;
    const b = tileColor(ramp, step, to, shade);
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - q) + ((pb >> sh) & 255) * q);
    return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
  };
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 6; col++) {
      const step = marks[r][col] | 0;
      c.fillStyle = mix(step);
      c.fillRect(col * 4, r * 4, 4, 4);
    }
  }
  const rimColor = mix(RIM[ramp]);
  c.fillStyle = rimColor;
  c.fillRect(0, 0, BLOCK, 1);
  c.fillRect(0, BLOCK - 1, BLOCK, 1);
  c.fillRect(0, 0, 1, BLOCK);
  c.fillRect(BLOCK - 1, 0, 1, BLOCK);

  if (ramp === 'grass') {
    // the fringe sits on the soil body: rows 0-1 take the grass ramp instead
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 6; col++) {
        const step = r === 0 && (col === 1 || col === 4) ? 1 : Math.min(1, marks[r][col] | 0);
        c.fillStyle = tileColor('grass', step, from === to ? from : q > 0.5 ? to : from, shade);
        c.fillRect(col * 4, r * 4, 4, 4);
      }
    }
  }
  if (spriteCache.size > 900) spriteCache.clear();
  spriteCache.set(key, cv);
  return cv;
}

export function drawScene(ctx, session) {
  const { tide, world } = session;
  const look = session.look;
  const still = session.still === true;

  ctx.save();
  if (session.shake > 0.2) {
    const sx = (hash2(Math.floor(session.clock * 60), 1, 2) - 0.5) * session.shake;
    const sy = (hash2(Math.floor(session.clock * 60), 2, 3) - 0.5) * session.shake;
    ctx.translate(sx, sy);
  }

  drawSky(ctx, session, look);
  drawCelestial(ctx, session, look, still);
  drawGhosts(ctx, session, look);
  drawClouds(ctx, session, look);
  drawWind(ctx, session);
  if (session.playing) drawEyeline(ctx, session);
  drawLooseStreaks(ctx, session, look);
  drawBeam(ctx, session, still);
  drawRoots(ctx, session, look);
  drawBlocks(ctx, session, look);
  drawGoldenTrio(ctx, session, look);
  drawProps(ctx, session, look);
  drawShardGlow(ctx, session, look);
  drawBeacon(ctx, session);
  drawLiftmoth(ctx, session, look);
  if (session.screen !== 'title' && session.screen !== 'howto' && session.screen !== 'credits') {
    drawPlayer(ctx, session, look);
  }
  drawPops(ctx, session);
  drawParticles(ctx, session.particles);
  drawAim(ctx, session);

  ctx.restore();
}

/** 1 in full day, 0 in full night, through the phase staircase. */
export function darknessOf(look) {
  const k = look.k;
  const from = look.from === 'night' ? 1 : look.from === 'blue' ? 0.55 : look.from === 'golden' ? 0.08 : 0;
  const to = look.to === 'night' ? 1 : look.to === 'blue' ? 0.55 : look.to === 'golden' ? 0.08 : 0;
  return from + (to - from) * k;
}

function drawSky(ctx, session, look) {
  const cv = skyCanvas(look.from, look.to, look.k);
  if (cv) {
    ctx.drawImage(cv, 0, 0);
  } else {
    const bands = bandsAt(look.from, look.to, look.k);
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bands.forEach((c, i) => grad.addColorStop(i / 5, c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (session.tide.storm) {
    const s = Math.min(1, session.tide.elapsed / 3) * 0.28;
    ctx.fillStyle = `rgba(44,16,50,${s})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** Stars, the Milky Way, the moon, the Sky Ledger's sockets, a shooting star. */
function drawCelestial(ctx, session, look, still) {
  const dark = darknessOf(look);
  if (dark < 0.05) {
    drawLedger(ctx, session, 0.12);
    return;
  }
  const t = still ? 2.2 : session.clock;

  // the band, then its stars
  ctx.save();
  ctx.globalAlpha = 0.05 * dark;
  ctx.fillStyle = '#cfd8ff';
  ctx.beginPath();
  ctx.moveTo(20, 6);
  ctx.lineTo(300, 6);
  ctx.lineTo(80, 300);
  ctx.lineTo(-40, 300);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  for (const s of STARS) {
    const shake = still ? 0 : Math.sin(t * 1.8 + s.phase) * 0.18;
    const a = (s.tier === 1 ? 0.95 : s.tier === 2 ? 0.7 : 0.36) * dark;
    ctx.globalAlpha = Math.max(0, a + (s.tier === 1 ? shake : 0));
    ctx.fillStyle = '#eaf1ff';
    const w = s.tier === 3 ? 1 : 2;
    ctx.fillRect(s.x, s.y, w, w);
    if (s.tier === 1) {
      ctx.globalAlpha = Math.max(0, a * 0.5);
      ctx.fillRect(s.x - 2, s.y, 6, 1);
      ctx.fillRect(s.x, s.y - 2, 1, 6);
    }
  }
  ctx.globalAlpha = 0.55 * dark;
  ctx.fillStyle = '#dfe6ff';
  for (const m of MILKY) ctx.fillRect(m.x, m.y, 1, 1);
  ctx.globalAlpha = 1;

  // the moon: small, veiled, far from the Beacon's weight
  ctx.save();
  ctx.globalAlpha = 0.5 * dark;
  ctx.fillStyle = '#f2f6ff';
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.35 * dark;
  ctx.fillStyle = '#c9d4ee';
  ctx.beginPath();
  ctx.arc(MOON.x + 4, MOON.y - 3, MOON.r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawLedger(ctx, session, dark);

  if (!still && session.tide.rising) {
    const ss = shootingStar(session.tide.cycle, session.tide.elapsed);
    if (ss && ss.life < 1) {
      ctx.strokeStyle = '#f4fbff';
      ctx.globalAlpha = 0.85 * (1 - ss.life);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(ss.x - Math.cos(ss.a) * 46, ss.y - Math.sin(ss.a) * 46);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

/** Six faint sockets, with a starfield exclusion zone around them. */
function drawLedger(ctx, session, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0.1, alpha);
  LEDGER.pts.forEach(([dx, dy], i) => {
    diamond(ctx, LEDGER.x + dx, LEDGER.y + dy, 3.2, null, 'rgba(214,236,255,0.55)');
    if (i < session.shardsSet) {
      // the lighting itself is Stage 9; the socket just takes a gold speck
      ctx.fillStyle = MEANING.shard;
      ctx.fillRect(LEDGER.x + dx - 1, LEDGER.y + dy - 1, 2, 2);
    }
  });
  ctx.restore();
}

/** Ghost islands at 0.25 parallax, one value step off the sky. */
function drawGhosts(ctx, session, look) {
  const bands = bandsAt(look.from, look.to, look.k);
  const near = bands[3];
  const drift = Math.sin(session.clock * 0.06) * 0.25 * 60;
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = near;
  for (let i = 0; i < 3; i++) {
    const w = 96 + i * 26;
    const x = ((i * 280 - drift + 700) % 900) - 120;
    const y = 300 + i * 44;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.62, y + 26);
    ctx.lineTo(x + w * 0.3, y + 40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Two cloud planes. Cirrus keeps the pink after the heaps darken and is gone by
 * night; the Towers grow at the west rim through day three; the Anvil is one, at
 * night three only; the Still One hangs over the Greenloft and never drifts.
 */
function drawClouds(ctx, session, look) {
  const { tide } = session;
  const bands = bandsAt(look.from, look.to, look.k);
  const dark = darknessOf(look);
  const day = tide.cycle;
  const t = session.clock;
  const lift = (hex, step) => (step > 0 ? mixHex(hex, '#ffffff', 0.18) : mixHex(hex, '#000000', 0.12));
  const far = bands[1];
  const near = bands[2];

  const heap = (x, y, w, h, color, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y + h * 0.45, w, h * 0.55);
    ctx.fillRect(x + w * 0.18, y + h * 0.2, w * 0.62, h * 0.5);
    ctx.fillRect(x + w * 0.34, y, w * 0.34, h * 0.4);
  };

  // far plane: Mares' Tails
  const pink = look.from === 'golden' || look.to === 'golden';
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const x = ((i * 300 + t * 0.25 * 26) % 900) - 90;
    ctx.globalAlpha = (pink ? 0.3 : 0.22) * (1 - dark * 0.9);
    ctx.fillStyle = pink ? '#e7b3a6' : lift(far, 1);
    const w = 90 + i * 30;
    ctx.fillRect(x, 132 + i * 16, w, 3);
    ctx.fillRect(x + w * 0.2, 128 + i * 16, w * 0.4, 3);
    ctx.fillRect(x + w * 0.55, 136 + i * 16, w * 0.3, 2);
  }
  ctx.restore();

  // near plane: Fair-Weather Heaps, the only species with a shadow
  for (let i = 0; i < 4; i++) {
    const x = ((i * 240 + t * 0.5 * 18) % 980) - 120;
    const y = 168 + ((i * 37) % 90);
    const w = 96 + ((i * 29) % 60);
    const h = 22 + ((i * 13) % 12);
    heap(x, y, w, h, near, 0.42 * (1 - dark * 0.75));
    ctx.globalAlpha = 0.22 * (1 - dark * 0.75);
    ctx.fillStyle = '#1a2136';
    ctx.fillRect(x + 6, y + h, w - 12, 3);
  }

  // the Towers, west rim, growing with the day
  const towerTop = 150 - Math.min(3, day) * 12;
  heap(30, towerTop, 58, 46 + day * 6, lift(near, 1), 0.34 * (1 - dark * 0.5));
  if (day >= 2) heap(112, towerTop + 34, 34, 40, lift(near, 1), 0.24 * (1 - dark * 0.5));

  // the Anvil: once, west, at night three only
  if (tide.storm) {
    const a = Math.min(1, tide.elapsed / 4);
    ctx.globalAlpha = 0.5 * a;
    ctx.fillStyle = '#241a34';
    ctx.fillRect(-10, 120, 170, 12);
    ctx.fillRect(20, 108, 110, 16);
    ctx.fillRect(40, 96, 56, 14);
  }

  // the Still One: a lens over the Greenloft that does not drift
  const lensAlpha = dark > 0.55 ? 0 : look.from === 'golden' || look.to === 'golden' ? 0.5 : 0.28;
  if (lensAlpha > 0) {
    ctx.globalAlpha = lensAlpha;
    ctx.fillStyle = look.from === 'golden' || look.to === 'golden' ? '#ffe0b0' : lift(near, 1);
    ctx.beginPath();
    ctx.ellipse(196, 152, 54, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(196, 146, 34, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function mixHex(a, b, t) {
  const ca = parseInt(a.slice(1), 16);
  const cb = parseInt(b.slice(1), 16);
  const ch = (shift) => {
    const va = (ca >> shift) & 255;
    const vb = (cb >> shift) & 255;
    return Math.round(va + (vb - va) * t);
  };
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}

/** The side wind, made visible. */
function drawWind(ctx, session) {
  const { tide } = session;
  if (!tide.rising) return;
  const dir = tide.windDir;
  const strength = tide.storm ? 1 : 0.55;
  ctx.strokeStyle = '#dff4ff';
  ctx.lineWidth = 1;
  for (let i = 0; i < 22; i++) {
    const speed = 40 + hash2(i, 10, 11) * 70;
    const span = VIEW_W + 200;
    const x = (((hash2(i, 11, 12) * span + dir * session.clock * speed) % span) + span) % span - 100;
    const y = 100 + hash2(i, 12, 13) * (VIEW_H - 150);
    const len = 14 + hash2(i, 13, 14) * 34;
    ctx.globalAlpha = 0.05 + 0.1 * strength + 0.04 * Math.sin(session.clock * 2 + i);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - dir * len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The opening eyeline: spawn, the teaching block, the Beacon. */
function drawEyeline(ctx, session) {
  const alpha = Math.max(0, 1 - session.hintTime / 12) * 0.5;
  if (alpha <= 0.01) return;
  const spawn = { x: session.world.spawn.x + 6, y: session.world.spawn.y - 10 };
  const teach = cellCenter(TEACHING_AIM.col, TEACHING_AIM.row);
  const beacon = session.beaconBase;
  const points = [];
  for (const [a, b] of [[spawn, teach], [teach, beacon]]) {
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 6 });
    }
  }
  ctx.fillStyle = '#eaf9ff';
  for (let i = 0; i < points.length; i += 2) {
    ctx.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(i * 0.5 + session.clock * 2));
    ctx.fillRect(points[i].x, points[i].y, 2, 2);
  }
  ctx.globalAlpha = alpha * 0.9;
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f7ff';
  ctx.fillText('the rule, falling', teach.x + 4, teach.y - 20);
  ctx.globalAlpha = 1;
}

/** Loose blocks: lift-lines at night, a dust smudge by day. */
function drawLooseStreaks(ctx, session, look) {
  const { world, tide } = session;
  const { grid, offset, offsetX } = world;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (!isSolid(grid[i]) || tide.anchored[i] === 1) continue;
      const x = c * BLOCK + offsetX[i];
      const y = SKY_BAND + r * BLOCK + offset[i];
      if (tide.rising) {
        const drift = (session.clock * 1.4 + hash2(c, r, 11)) % 1;
        ctx.fillStyle = MEANING.lift;
        for (let k = 0; k < 3; k++) {
          ctx.globalAlpha = 0.3 - k * 0.07;
          const len = 14 + hash2(c, r, 12 + k) * 26;
          ctx.fillRect(x + 5 + k * 7, y + BLOCK + 2 + drift * 9 + k * 3, k === 1 ? 3 : 2, len);
        }
        ctx.globalAlpha = 0.12;
        ctx.fillRect(x + 3, y - 3, BLOCK - 6, BLOCK + 6);
        ctx.globalAlpha = 1;
      } else if (look.name !== 'night') {
        const drift = (session.clock * 2.2 + hash2(c, r, 13)) % 1;
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = '#fff0cf';
        ctx.fillRect(x + 4, y - 12 - drift * 7, BLOCK - 8, 7);
        ctx.globalAlpha = 0.12;
        ctx.fillRect(x + 8, y - 22 - drift * 7, BLOCK - 16, 6);
        ctx.globalAlpha = 1;
      }
    }
  }
}

function drawBlocks(ctx, session, look) {
  const { world } = session;
  const { grid, offset, offsetX, shade } = world;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const type = grid[i];
      if (type === AIR) continue;
      const x = c * BLOCK + Math.round(offsetX[i]);
      const y = SKY_BAND + r * BLOCK + Math.round(offset[i]);
      if (type === SHARD) {
        drawShardCell(ctx, x, y, session.clock, look);
        continue;
      }
      if (!PATTERN[RAMP_OF[type]]) {
        drawFlatBlock(ctx, x, y, type, look);
        continue;
      }
      const sprite = tileSprite(type, look.from, look.to, look.k, shade[i] | 0);
      if (sprite) ctx.drawImage(sprite, x, y);
      else {
        ctx.fillStyle = BLOCKS[type].body;
        ctx.fillRect(x, y, BLOCK, BLOCK);
      }
      if (type === ANCHOR) drawKeystone(ctx, x, y, look);
    }
  }
  const m = session.mining;
  if (m) drawCracks(ctx, m.col * BLOCK, SKY_BAND + m.row * BLOCK, m.stage, m.col, m.row);
}

/** Shard, Beacon and any type with no ramp: flat faces, meaning colours. */
function drawFlatBlock(ctx, x, y, type, look) {
  const block = BLOCKS[type];
  ctx.fillStyle = type === SHARD ? block.body : block.body;
  ctx.fillRect(x, y, BLOCK, BLOCK);
  if (type === SHARD) {
    ctx.fillStyle = MEANING.shard;
    ctx.fillRect(x + 4, y + 4, 16, 16);
    diamond(ctx, x + 12, y + 12, 7, '#ffd166', '#b37200');
  }
  ctx.fillStyle = block.light;
  ctx.fillRect(x, y, BLOCK, 3);
  ctx.fillStyle = block.dark;
  ctx.fillRect(x, y + BLOCK - 3, BLOCK, 3);
}

function drawShardCell(ctx, x, y, time, look) {
  drawFlatBlock(ctx, x, y, SHARD, look);
  const pulse = 0.75 + 0.25 * Math.sin(time * 4 + x);
  const cx = x + BLOCK / 2;
  const cy = y + BLOCK / 2;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18);
  glow.addColorStop(0, `rgba(255,196,74,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(230,159,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 8, y - 8, BLOCK + 16, BLOCK + 16);
  diamond(ctx, cx, cy, 7 * pulse, '#FFD166', '#B37200');
  diamond(ctx, cx, cy, 3, '#fff6dc');
}

/**
 * UNDERSIDE LAW: a drop-piece pass under every exposed bottom edge — rock teeth
 * at strata breaks, root strands under grass and wood, one hero root per island,
 * vines off the lip, the Beacon's chain, and drift debris below the keel.
 */
function drawRoots(ctx, session, look) {
  const { world } = session;
  const { grid } = world;
  const { islands } = world;
  const tooth = (x, y, w, h, step) => {
    ctx.fillStyle = tileColor('stone', step, look.from, 0);
    ctx.fillRect(x, y, w, h);
  };

  for (let k = 0; k < islands.length; k++) {
    const island = islands[k];
    const left = island.cx - island.half;
    const right = island.cx + island.half;
    // teeth: only where the block above is exposed rock
    for (let c = left; c <= right; c++) {
      if (hash2(c, k, 31) > 0.42) continue;
      const bottom = island.bottom;
      if (grid[bottom * COLS + c] !== STONE && grid[bottom * COLS + c] !== BEDROCK) continue;
      const depth = 1 + Math.floor(hash2(c, k, 32) * 3);
      for (let d = 1; d <= depth; d++) {
        const w = d === depth ? 12 : BLOCK;
        tooth(c * BLOCK + (BLOCK - w) / 2, SKY_BAND + (bottom + d) * BLOCK, w, BLOCK, d > 1 ? 3 : 2);
      }
    }
    // strands under grass and wood edges
    for (const c of [left + 1, right - 1]) {
      const topType = grid[island.top * COLS + c];
      if (topType !== GRASS && topType !== WOOD) continue;
      const depth = 2 + Math.floor(hash2(c, k, 33) * 4);
      const lean2 = (hash2(c, k, 39) - 0.5) * 6;
      for (let d = 1; d <= depth; d++)
        tooth(c * BLOCK + 10 + lean2 - d, SKY_BAND + (island.bottom + d) * BLOCK, Math.max(2, 4 - d), BLOCK, 2);
    }
    // the hero root, off-centre, deeper than anything else
    const heroCol = left + Math.round((right - left) * (k % 2 === 0 ? 0.4 : 0.6));
    const heroDepth = Math.round(island.depth * 0.6);
    for (let d = 1; d <= heroDepth; d++) {
      const w = Math.max(3, 12 - d * 2);
      tooth(heroCol * BLOCK + (BLOCK - w) / 2 + (d % 2 === 0 ? 2 : -2), SKY_BAND + (island.bottom + d) * BLOCK, w, BLOCK, 3);
    }
    // vines off the lip
    for (let v = 0; v < 2; v++) {
      const c = v === 0 ? left + 1 : right - 1;
      const len = 3 + Math.floor(hash2(c, k, 34 + v) * 4);
      ctx.fillStyle = tileColor('leaves', 2, look.from, -2);
      for (let d = 0; d < len; d++) {
        ctx.fillRect(c * BLOCK + 11, SKY_BAND + (island.bottom - 1 + d) * BLOCK + 20, 2, BLOCK - 8);
      }
    }
    // drift debris, 1–3 tiles below the keel
    for (let d = 0; d < 3; d++) {
      if (hash2(k, d, 35) > 0.7) continue;
      const x = (left + 2 + d * 3) * BLOCK + hash2(k, d, 36) * 10;
      const y = SKY_BAND + (island.bottom + 1 + d) * BLOCK + 8;
      const w = 12 - d * 3;
      ctx.fillStyle = tileColor('stone', 1, look.from, 2);
      ctx.fillRect(x, y, w, w);
    }
  }

  // the anchor chain hangs on the Beacon isle only
  const base = session.beaconBase;
  ctx.strokeStyle = tileColor('anchor', 2, look.from, 0);
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(base.x + 26, base.y + 16 + i * 9, 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/**
 * GOLDEN TRIO: a 1 px sunward rim on whatever faces the setting sun (west at
 * dusk), each island's silhouette re-drawn anti-sunward on the cloud sea below,
 * and the ramps' darkest steps already leaning violet inside the transform.
 */
function drawGoldenTrio(ctx, session, look) {
  const warmth =
    look.name === 'golden' ? (look.k > 0 ? 1 : 0.85) : look.name === 'blue' ? 0.2 : look.to === 'golden' ? 0.5 : 0;
  if (warmth <= 0.05) return;
  const { world } = session;
  const { grid } = world;

  // the rim: west faces only, 1 px, amber
  ctx.fillStyle = `rgba(255,196,110,${0.55 * warmth})`;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 1; c < COLS; c++) {
      const i = r * COLS + c;
      if (!isSolid(grid[i])) continue;
      if (isSolid(grid[i - 1])) continue;
      ctx.fillRect(c * BLOCK, SKY_BAND + r * BLOCK, 1, BLOCK);
    }
  }
  // the player gets the same rim, on the west side of the cloak
  const p = session.player;
  if (p.alive) ctx.fillRect(Math.round(p.x), Math.round(p.y) + 8, 1, 10);

  // the reflection: compressed silhouettes on the cloud sea, shifted anti-sunward
  ctx.save();
  for (const island of world.islands) {
    const w = (island.half * 2 + 1) * BLOCK * 1.6;
    const cx = island.cx * BLOCK + BLOCK / 2 + 22;
    const y = SKY_BAND + (island.bottom + 2) * BLOCK;
    ctx.globalAlpha = 0.18 * warmth;
    ctx.fillStyle = '#E8A673';
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y);
    ctx.lineTo(cx + w / 2, y);
    ctx.lineTo(cx + w * 0.3, y + 22);
    ctx.lineTo(cx - w * 0.34, y + 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawCracks(ctx, x, y, stage, c, r) {
  if (stage <= 0) return;
  ctx.strokeStyle = 'rgba(18,20,28,0.72)';
  ctx.lineWidth = 1.5;
  const lines = Math.min(7, stage * 2 + 1);
  for (let i = 0; i < lines; i++) {
    const sx = x + 3 + hash2(c, r, 40 + i) * (BLOCK - 6);
    const sy = y + 3 + hash2(c, r, 50 + i) * (BLOCK - 6);
    const a = hash2(c, r, 60 + i) * Math.PI * 2;
    const len = 4 + stage * 2 + hash2(c, r, 70 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
    ctx.stroke();
  }
}

function drawKeystone(ctx, x, y, look) {
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = MEANING.lift;
  ctx.beginPath();
  ctx.arc(x + BLOCK / 2, y + BLOCK / 2, BLOCK * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = tileColor('anchor', 0, look.from, 4);
  ctx.beginPath();
  ctx.moveTo(x + BLOCK / 2, y + 4);
  ctx.lineTo(x + BLOCK - 5, y + BLOCK / 2);
  ctx.lineTo(x + BLOCK / 2, y + BLOCK - 4);
  ctx.lineTo(x + 5, y + BLOCK / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = MEANING.lift;
  ctx.fillRect(x + BLOCK / 2 - 2, y + BLOCK / 2 - 2, 4, 4);
}

/** At night a buried shard bleeds a gold ring through the block over it. */
function drawShardGlow(ctx, session, look) {
  const dark = darknessOf(look);
  if (dark <= 0.05) return;
  for (const shard of session.world.shards) {
    if (shard.collected) continue;
    const c = cellCenter(shard.col, shard.row);
    const pulse = 0.65 + 0.35 * Math.sin(session.clock * 2.6 + shard.col);
    const r = 46 + 6 * pulse;
    const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, r);
    glow.addColorStop(0, `rgba(255,206,110,${0.3 * dark})`);
    glow.addColorStop(0.45, `rgba(230,159,0,${0.11 * dark})`);
    glow.addColorStop(1, 'rgba(230,159,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
  }
}

function drawBeacon(ctx, session) {
  const base = session.beaconBase;
  const top = base.y - 78;
  const halfW = 19;

  ctx.fillStyle = '#6f6853';
  ctx.fillRect(base.x - halfW - 3, base.y - 5, halfW * 2 + 6, 5);
  ctx.fillStyle = '#d8cfae';
  ctx.fillRect(base.x - halfW - 3, base.y - 5, halfW * 2 + 6, 1);

  ctx.fillStyle = '#5e5847';
  ctx.beginPath();
  ctx.moveTo(base.x - halfW + 2, base.y - 5);
  ctx.lineTo(base.x - 7, top);
  ctx.lineTo(base.x + 7, top);
  ctx.lineTo(base.x + halfW - 2, base.y - 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#a59d84';
  ctx.beginPath();
  ctx.moveTo(base.x - halfW + 3, base.y - 5);
  ctx.lineTo(base.x - 6, top + 2);
  ctx.lineTo(base.x + 1, top + 2);
  ctx.lineTo(base.x + 2, base.y - 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#d8cfae';
  ctx.fillRect(base.x - 8, top, 16, 3);

  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = base.x + (col - 1) * 11;
    const y = base.y - 52 + row * 17;
    const filled = i < session.shardsSet;
    ctx.fillStyle = 'rgba(8,12,20,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    if (filled) {
      const pulse = 0.8 + 0.2 * Math.sin(session.clock * 3 + i);
      ctx.save();
      ctx.shadowColor = MEANING.shard;
      ctx.shadowBlur = 14;
      diamond(ctx, x, y, 5.4 * pulse, '#FFD166', '#B37200');
      ctx.restore();
    } else {
      diamond(ctx, x, y, 4.4, 'rgba(6,12,24,0.85)', 'rgba(169,230,239,0.6)');
    }
  }

  ctx.font = `bold 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,246,255,0.6)';
  ctx.fillText('THE BEACON', base.x, top - 9);

  drawChimes(ctx, session);
}

/** Wind chimes: three bars whose swing is the same smoothed gust the audio uses. */
export function gustOf(session) {
  const t = session.clock;
  return Math.sin(t * 1.1) * 0.5 + Math.sin(t * 2.3 + 1.7) * 0.3 + Math.sin(t * 0.37) * 0.2;
}

function drawChimes(ctx, session) {
  const base = session.beaconBase;
  const x = base.x - 26;
  const y = base.y - 60;
  const swing = gustOf(session) * (session.tide.rising ? 0.5 : 0.22);

  ctx.strokeStyle = '#b3ab92';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const bx = x - 6 + i * 6;
    const len = 12 + i * 4;
    ctx.save();
    ctx.translate(bx, y);
    ctx.rotate(swing * (0.7 + i * 0.2));
    ctx.strokeStyle = 'rgba(226,246,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.fillStyle = i === 0 ? MEANING.shard : '#cfd8e4';
    ctx.fillRect(-1, 5, 3, len);
    ctx.restore();
  }
}

/** The beam: four additive layers, six strength levels, a four-second breath. */
function drawBeam(ctx, session, still) {
  const set = session.shardsSet;
  if (set <= 0) return;
  const base = session.beaconBase;
  const top = base.y - 78;
  const t = still ? 1.4 : session.clock;
  const breath = 1 + Math.sin((t / 4) * Math.PI * 2) * 0.06;
  const width = (10 + set * 5) * breath;
  const alpha = (0.15 + set * 0.018) * (1 + Math.sin((t / 4) * Math.PI * 2) * 0.2);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. the wide gold body
  const body = ctx.createLinearGradient(0, top, 0, 0);
  body.addColorStop(0, `rgba(255,205,108,${alpha})`);
  body.addColorStop(0.35, `rgba(255,196,96,${alpha * 0.4})`);
  body.addColorStop(1, 'rgba(255,206,110,0)');
  ctx.fillStyle = body;
  ctx.fillRect(base.x - width / 2, 0, width, top);

  // 2. the white-gold core
  const core = ctx.createLinearGradient(0, top, 0, 0);
  core.addColorStop(0, `rgba(255,250,226,${0.25 * (0.4 + set / 10)})`);
  core.addColorStop(0.3, 'rgba(255,250,226,0.12)');
  core.addColorStop(1, 'rgba(255,250,226,0)');
  ctx.fillStyle = core;
  ctx.fillRect(base.x - width / 6, 0, width / 3, top);

  // 3. five to nine tapered rays, out of phase
  const rays = 5 + set - 1;
  for (let i = 0; i < rays; i++) {
    const phase = (i / rays) * Math.PI * 2;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.3 + phase);
    const spread = (i / (rays - 1) - 0.5) * width * 0.9;
    ctx.globalAlpha = (0.1 + 0.1 * pulse) * (0.4 + set / 12);
    ctx.fillStyle = '#ffe6a8';
    ctx.beginPath();
    ctx.moveTo(base.x, top);
    ctx.lineTo(base.x + spread - 1.5, 0);
    ctx.lineTo(base.x + spread + 1.5, 0);
    ctx.closePath();
    ctx.fill();
  }

  // 4. motes, inside the beam only
  ctx.globalAlpha = 1;
  for (let i = 0; i < 18; i++) {
    const climb = ((still ? i * 0.31 : t * 0.22) + i * 0.137) % 1;
    const y = top - climb * top;
    const spread = Math.sin(i * 12.9898 + t * 0.7) * width * 0.32;
    ctx.globalAlpha = 0.5 * (1 - climb) * (0.5 + set / 12);
    ctx.fillStyle = '#fff4d2';
    ctx.fillRect(base.x + spread, y, 2, 2);
  }

  // the ground pool, two tiles wide, slaved to the strength
  const pool = ctx.createRadialGradient(base.x, base.y, 2, base.x, base.y, 48);
  pool.addColorStop(0, `rgba(255,216,140,${0.05 + set * 0.02})`);
  pool.addColorStop(1, 'rgba(255,216,140,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(base.x - 48, base.y - 48, 96, 96);

  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Props, each answering "the tide did this" or "this resists it". */
function drawProps(ctx, session, look) {
  const { props } = session.world;
  if (!props) return;

  // the leaning landing-edge sign
  const sx = props.sign.col * BLOCK;
  const sy = SKY_BAND + props.sign.row * BLOCK;
  ctx.save();
  ctx.translate(sx + 12, sy);
  ctx.rotate(props.sign.lean);
  ctx.fillStyle = tileColor('wood', 2, look.from, -2);
  ctx.fillRect(-2, -6, 4, 6);
  ctx.fillRect(-11, -22, 22, 15);
  ctx.fillStyle = tileColor('wood', 3, look.from, 0);
  ctx.fillRect(-9, -20, 18, 2);
  ctx.fillRect(-9, -16, 12, 2);
  ctx.restore();

  // the bench on the Greenloft shelf
  const bx = props.bench.col * BLOCK;
  const by = SKY_BAND + props.bench.row * BLOCK;
  ctx.fillStyle = tileColor('wood', 2, look.from, 0);
  ctx.fillRect(bx + 2, by - 14, 20, 3);
  ctx.fillRect(bx + 2, by - 8, 2, 8);
  ctx.fillRect(bx + 20, by - 8, 2, 8);
  ctx.fillStyle = tileColor('wood', 1, look.from, 2);
  ctx.fillRect(bx + 20, by - 26, 2, 13);

  // the rope fence on the Hearth's far rim
  const fx = props.fence.col * BLOCK;
  const fy = SKY_BAND + props.fence.row * BLOCK;
  ctx.fillStyle = tileColor('wood', 3, look.from, 0);
  ctx.fillRect(fx, fy - 14, 3, 14);
  ctx.fillRect(fx + 24, fy - 14, 3, 14);
  ctx.strokeStyle = 'rgba(214,196,150,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx + 3, fy - 12);
  ctx.quadraticCurveTo(fx + 13, fy - 7, fx + 24, fy - 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx + 3, fy - 6);
  ctx.quadraticCurveTo(fx + 13, fy - 2, fx + 24, fy - 6);
  ctx.stroke();
}

function drawPlayer(ctx, session, look) {
  const p = session.player;
  if (!p.alive) return;
  if (p.invuln > 0 && Math.floor(p.invuln * 24) % 2 === 0) return;
  const dark = darknessOf(look);

  const bob = p.grounded ? Math.sin(p.walk * Math.PI) * 0.8 : -1;
  const x = Math.round(p.x);
  const y = Math.round(p.y + bob);

  if (p.grounded) {
    ctx.fillStyle = 'rgba(8,16,30,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + p.w / 2, p.y + p.h + 1, 9, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dark > 0.4) {
    const glow = ctx.createRadialGradient(p.cx, p.cy, 2, p.cx, p.cy, 44);
    glow.addColorStop(0, 'rgba(255,226,150,0.18)');
    glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.cx - 44, p.cy - 44, 88, 88);
  }

  ctx.fillStyle = '#1f4b57';
  ctx.fillRect(x + 1, y + 8, 12, 9);
  ctx.fillStyle = '#2e6f7d';
  ctx.fillRect(x + 2, y + 8, 9, 7);
  ctx.fillStyle = '#173a44';
  ctx.fillRect(x + 3, y + 16, 3, 2);
  ctx.fillRect(x + 8, y + 16, 3, 2);
  ctx.fillStyle = '#f6e7c8';
  ctx.beginPath();
  ctx.arc(x + 7, y + 5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f4b57';
  ctx.beginPath();
  ctx.arc(x + 7, y + 4, 5.5, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 1, y + 3, 2, 7);
  ctx.fillRect(x + 11, y + 3, 2, 7);
  ctx.fillStyle = '#ffd977';
  ctx.fillRect(x + 2, y + 9, 10, 2);
  ctx.fillStyle = '#24323c';
  const eyeX = p.facing > 0 ? 8.4 : 5.6;
  ctx.fillRect(x + eyeX, y + 5, 1.6, 1.8);
  ctx.fillRect(x + (p.facing > 0 ? 5.6 : 8.4), y + 5, 1.6, 1.8);
}

function drawPops(ctx, session) {
  const p = session.player;
  for (const pop of session.pops) {
    const t = Math.min(1, pop.t / pop.dur);
    const ease = t * t * (3 - 2 * t);
    const tx = p.cx;
    const ty = p.y + 9;
    const x = pop.x + (tx - pop.x) * ease;
    const y = pop.y + (ty - pop.y) * ease - Math.sin(t * Math.PI) * 26;
    const block = BLOCKS[pop.type];
    const size = BLOCK * (1 - 0.58 * t);
    ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
    ctx.fillStyle = block.body;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = block.light;
    ctx.fillRect(x - size / 2, y - size / 2, size, Math.max(2, size * 0.18));
    ctx.fillStyle = block.dark;
    ctx.fillRect(x - size / 2, y + size / 2 - Math.max(2, size * 0.18), size, Math.max(2, size * 0.18));
    ctx.globalAlpha = 1;
  }
}

function drawLiftmoth(ctx, session, look) {
  const night = darknessOf(look);
  if (night < 0.25) return;
  const t = session.clock;
  const x = 250 + Math.sin(t * 0.31) * 190;
  const y = 210 + Math.sin(t * 0.63 + 1.2) * 52;
  const flap = Math.sin(t * 9) * 0.7;
  ctx.save();
  ctx.globalAlpha = 0.22 * night;
  ctx.fillStyle = '#dff4ff';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.6 * night;
  ctx.fillStyle = '#eaf9ff';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 6, y - 5 - flap * 3);
  ctx.lineTo(x - 2, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 6, y - 5 + flap * 3);
  ctx.lineTo(x + 2, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.fillRect(x - 1, y - 1, 2, 3);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const d of particles.dots) {
    ctx.globalAlpha = Math.max(0, Math.min(1, d.life / d.max));
    ctx.fillStyle = d.color;
    ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
  }
  ctx.globalAlpha = 1;
  for (const r of particles.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.max) * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The ghost of the block about to be set, and the bracket around the target. */
function drawAim(ctx, session) {
  if (!session.playing || !session.pointer.inside) return;
  const { col, row } = session.aim;
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;

  const x = col * BLOCK;
  const y = SKY_BAND + row * BLOCK;
  const type = session.selectedType;

  if (type !== null) {
    const can = session.canPlace(col, row);
    const block = BLOCKS[type];
    ctx.globalAlpha = can ? 0.4 : 0.14;
    ctx.fillStyle = can ? block.body : MEANING.danger;
    ctx.fillRect(x, y, BLOCK, BLOCK);
    ctx.globalAlpha = can ? 0.9 : 0.5;
    ctx.strokeStyle = can ? '#f2fbff' : MEANING.danger;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, BLOCK - 1, BLOCK - 1);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = session.reachable(col, row) ? 'rgba(242,251,255,0.55)' : 'rgba(213,94,0,0.7)';
  ctx.lineWidth = 1;
  const k = 5;
  ctx.beginPath();
  ctx.moveTo(x + 0.5, y + k);
  ctx.lineTo(x + 0.5, y + 0.5);
  ctx.lineTo(x + k, y + 0.5);
  ctx.moveTo(x + BLOCK - k, y + 0.5);
  ctx.lineTo(x + BLOCK - 0.5, y + 0.5);
  ctx.lineTo(x + BLOCK - 0.5, y + k);
  ctx.moveTo(x + 0.5, y + BLOCK - k);
  ctx.lineTo(x + 0.5, y + BLOCK - 0.5);
  ctx.lineTo(x + k, y + BLOCK - 0.5);
  ctx.moveTo(x + BLOCK - k, y + BLOCK - 0.5);
  ctx.lineTo(x + BLOCK - 0.5, y + BLOCK - 0.5);
  ctx.lineTo(x + BLOCK - 0.5, y + BLOCK - k);
  ctx.stroke();
}
