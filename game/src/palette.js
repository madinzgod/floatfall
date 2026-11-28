// FLOATFALL — the palette, and the sky it lives under.
//
// Two kinds of colour: the seven block ramps, which every phase TRANSFORMS, and
// the meaning colours (shard gold, lift cyan, danger vermillion), which no phase
// may touch. Nothing here is a lookup table of finished pixels: a phase is a
// function of a colour, so a new phase would be a new branch, not a new sheet.

// Self-contained on purpose: world.js imports these ramps, so importing the grid
// back would be a cycle. Dimensions are the world's fixed 32 x 16 of 24 px.
const VIEW_W = 768;
const VIEW_H = 480;

function hash2(x, y, salt = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Seven block ramps, four steps each, top step lightest. */
export const RAMPS = {
  grass: ['#76C85B', '#5FBF36', '#53962F', '#192610'],
  leaves: ['#B2DA80', '#A0D64F', '#8ABA32', '#1F260E'],
  soil: ['#825831', '#724625', '#5A3420', '#261611'],
  wood: ['#A47F46', '#906837', '#714E2E', '#261A13'],
  stone: ['#748495', '#5F6D81', '#4E5767', '#1E2026'],
  bedrock: ['#38304A', '#302840', '#272033', '#1F1A26'],
  anchor: ['#D1C8AD', '#C0AE84', '#A88C5D', '#261F17'],
};

/** Meaning colours: never transformed, by any phase. */
export const MEANING = { shard: '#E69F00', lift: '#56B4E9', danger: '#D55E00' };

/** Six sky bands per phase, zenith to horizon. */
export const BANDS = {
  day: ['#2F6BC4', '#4A8AD6', '#6FA8E0', '#97C3EA', '#BEDAF2', '#DFF0F8'],
  golden: ['#3F428D', '#75519E', '#B45F95', '#D27365', '#E8A673', '#F5D189'],
  blue: ['#2E4A7A', '#3A5A8C', '#4A6C9E', '#6484B2', '#87A2C6', '#AEC2DA'],
  night: ['#05081C', '#081026', '#0C1834', '#111F42', '#172852', '#1E3263'],
};

export const PHASES = ['day', 'golden', 'blue', 'night'];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** #rrggbb to [h 0..360, s 0..1, l 0..1]. */
export function toHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

export function hslHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const seg = Math.floor(h / 60) % 6;
  const rgb = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][seg];
  return `#${rgb
    .map((v) =>
      Math.round((v + m) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Lean a hue toward a target by k of the shortest arc. */
const lean = (h, target, k) => {
  const d = ((target - h + 540) % 360) - 180;
  return h + d * k;
};

/**
 * A ramp step under a phase. `step` is 0..3 (light to dark), `shade` is the
 * per-cell byte in -8..+8, so no two cells of a type are identical.
 */
export function stepColor(ramp, step, phase, shade) {
  const [h0, s0, l0] = toHsl(RAMPS[ramp][step]);
  let h = h0;
  let s = s0;
  let l = l0 + shade / 100;

  if (phase === 'golden') {
    if (step < 2) {
      h = lean(h, 45, h <= 150 ? 0.3 : 0.12);
      s *= 1.06;
      l *= 0.97;
    } else {
      const d = clamp(((280 - h + 540) % 360) - 180, -15, 15);
      h += d;
      s *= 0.95;
      l *= 0.94;
    }
  } else if (phase === 'blue') {
    // cool the hue without crossing the magenta arc: map any hue into blue
    h = 212 + (h / 360) * 16;
    s *= 0.72;
    l *= 0.6;
    if (step === 3) {
      h = 218;
      s = 0.47;
      l = 0.2;
    }
  } else if (phase === 'night') {
    h = 224 + (h / 360) * 14;
    s *= 0.58;
    l *= 0.42;
    if (step === 3) {
      h = 232;
      s = 0.4;
      l = 0.1;
    }
  }
  return hslHex(h, s, l);
}

const cache = new Map();
export function tileColor(ramp, step, phase, shade) {
  const key = `${ramp}|${step}|${phase}|${shade}`;
  let v = cache.get(key);
  if (v === undefined) {
    v = stepColor(ramp, step, phase, shade);
    cache.set(key, v);
  }
  return v;
}

/** A hex band pair mixed at k, for transitions. */
function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * k);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}

/** The six bands at a moment between two phases. */
export function bandsAt(from, to, k) {
  const out = [];
  for (let i = 0; i < 6; i++) out.push(k <= 0 ? BANDS[from][i] : mix(BANDS[from][i], BANDS[to][i], k));
  return out;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const skyCache = new Map();

/**
 * The sky, baked once per (phase, k) with a 4x4 Bayer dither between adjacent
 * bands. Never a literal band table: the bands are mixed from the two phases.
 */
export function skyCanvas(from, to, k) {
  const key = `${from}|${to}|${Math.round(k * 24)}`;
  const hit = skyCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = VIEW_W;
  cv.height = VIEW_H;
  const c = cv.getContext('2d');
  const bands = bandsAt(from, to, k);
  const img = c.createImageData(VIEW_W, VIEW_H);
  const rgb = bands.map((hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  });
  const d = img.data;
  for (let y = 0; y < VIEW_H; y++) {
    const v = (y / (VIEW_H - 1)) * 5;
    const i = Math.min(4, Math.floor(v));
    const f = v - i;
    for (let x = 0; x < VIEW_W; x++) {
      const pick = f > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? i + 1 : i;
      const p = (y * VIEW_W + x) * 4;
      d[p] = rgb[pick][0];
      d[p + 1] = rgb[pick][1];
      d[p + 2] = rgb[pick][2];
      d[p + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  if (skyCache.size > 40) skyCache.clear();
  skyCache.set(key, cv);
  return cv;
}

/**
 * The Sky Ledger: six sockets in one notch of sky, with an exclusion zone no
 * random star may enter. The gold stars themselves light in Stage 9.
 */
export const LEDGER = {
  x: 196,
  y: 30,
  w: 128,
  h: 46,
  pts: [
    [8, 30],
    [28, 14],
    [50, 24],
    [74, 10],
    [100, 22],
    [120, 38],
  ],
};

const inLedgerZone = (x, y) =>
  x > LEDGER.x - 10 && x < LEDGER.x + LEDGER.w + 10 && y > LEDGER.y - 10 && y < LEDGER.y + LEDGER.h + 10;

/** 140–220 stars in three brightness tiers, kept out of the Ledger's zone. */
export const STARS = (() => {
  const out = [];
  for (let i = 0; i < 196; i++) {
    const x = Math.floor(hash2(i, 1, 71) * VIEW_W);
    const y = Math.floor(hash2(i, 2, 72) * (VIEW_H - 20));
    if (inLedgerZone(x, y)) continue;
    if (y > VIEW_H * 0.75 && hash2(i, 3, 73) < 0.75) continue;
    const tier = i % 5 === 0 ? 1 : i % 5 === 1 ? 2 : 3;
    out.push({ x, y, tier, phase: hash2(i, 4, 74) * Math.PI * 2 });
  }
  return out;
})();

/** One diagonal Milky Way band, with the Great Rift as a thin empty lane. */
export const MILKY = (() => {
  const out = [];
  for (let i = 0; i < 120; i++) {
    const t = hash2(i, 5, 81);
    const x = Math.floor(40 + t * (VIEW_W - 80) + (hash2(i, 6, 82) - 0.5) * 54);
    const y = Math.floor(18 + t * 250 + (hash2(i, 7, 83) - 0.5) * 34);
    const rift = Math.abs(hash2(i, 8, 84) - 0.5) < 0.05;
    if (rift) continue;
    if (inLedgerZone(x, y)) continue;
    out.push({ x, y });
  }
  return out;
})();

/** The moon: small, veiled, opposite the Beacon's weight (which sits far right). */
export const MOON = { x: 132, y: 150, r: 13 };

/**
 * A shooting star schedule from the hash, not Math.random: 2–3 per night, in the
 * middle third of the night, never in the warning window or a verdict.
 */
export function shootingStar(nightIndex, t) {
  for (let k = 0; k < 3; k++) {
    const at = 9 + hash2(nightIndex, k, 91) * 8; // s into the night
    const dt = t - at;
    if (dt >= 0 && dt < 0.35) {
      return {
        x: 460 + hash2(nightIndex, k, 92) * 240,
        y: 40 + hash2(nightIndex, k, 93) * 80,
        a: Math.PI * (0.78 + 0.12 * hash2(nightIndex, k, 94)),
        life: dt / 0.35,
      };
    }
  }
  return null;
}

