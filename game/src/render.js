// FLOATFALL — the look of the thing.
//
// Sky, chunky blocks, the pale lift-lines of the Lifttide and the sun/moon dial.
// Every function here reads the world and the tide; none of them change a block.

import {
  AIR,
  ANCHOR,
  BEDROCK,
  BLOCK,
  BLOCKS,
  COLS,
  GRASS,
  LEAVES,
  ROWS,
  SKY_BAND,
  VIEW_H,
  VIEW_W,
  hash2,
  isSolid,
} from './world.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const DAY_SKY = ['#4fa9d4', '#cbebf1'];
const NIGHT_SKY = ['#0a1028', '#232c50'];

export function drawScene(ctx, scene) {
  const { world, tide, view } = scene;
  const daylight = daylightOf(tide);

  drawSky(ctx, view.time, daylight);
  drawLooseStreaks(ctx, world, tide, view.time);
  drawBlocks(ctx, world);
  drawHud(ctx, tide, view);
  drawLegend(ctx);
  if (view.paused) drawPause(ctx);
  if (view.title) drawTitle(ctx, view.time);
}

/** 1 in full day, 0 in full night, easing through sunrise and sunset. */
function daylightOf(tide) {
  const fade = 3;
  return tide.phase === 'day'
    ? Math.min(1, tide.elapsed / fade)
    : Math.max(0, 1 - tide.elapsed / fade);
}

function mixHex(a, b, t) {
  const ca = parseInt(a.slice(1), 16);
  const cb = parseInt(b.slice(1), 16);
  const ch = (shift) => {
    const va = (ca >> shift) & 255;
    const vb = (cb >> shift) & 255;
    return Math.round(va + (vb - va) * t);
  };
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function drawSky(ctx, time, daylight) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, mixHex(NIGHT_SKY[0], DAY_SKY[0], daylight));
  grad.addColorStop(1, mixHex(NIGHT_SKY[1], DAY_SKY[1], daylight));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.fillStyle = '#eaf4ff';
  for (let i = 0; i < 64; i++) {
    const alpha = (1 - daylight) * 0.8 * (0.55 + 0.45 * Math.sin(time * 1.7 + i));
    if (alpha <= 0.02) continue;
    ctx.globalAlpha = alpha;
    ctx.fillRect(Math.floor(hash2(i, 1, 4) * VIEW_W), Math.floor(hash2(i, 2, 5) * (VIEW_H - 190)), 2, 2);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const speed = 4 + hash2(i, 3, 6) * 6;
    const x = ((hash2(i, 4, 7) * (VIEW_W + 320) + time * speed) % (VIEW_W + 320)) - 160;
    const y = 118 + hash2(i, 5, 8) * 170;
    const w = 48 + hash2(i, 6, 9) * 56;
    const h = 9 + hash2(i, 7, 10) * 3;
    ctx.globalAlpha = 0.1 + 0.2 * daylight;
    ctx.fillRect(x + w * 0.16, y, w * 0.68, h);
    ctx.fillRect(x, y + h * 0.6, w, h * 0.8);
    ctx.fillRect(x + w * 0.28, y - h * 0.6, w * 0.46, h);
  }
  ctx.globalAlpha = 1;

  // The cloud sea the islands hang above.
  const sea = `rgba(226,244,255,${0.12 + 0.14 * daylight})`;
  ctx.fillStyle = sea;
  for (let i = 0; i < 7; i++) {
    const x = ((i * 137 + time * 5) % (VIEW_W + 160)) - 80;
    ctx.beginPath();
    ctx.arc(x, VIEW_H - 24, 16 + hash2(i, 8, 3) * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(0, VIEW_H - 24, VIEW_W, 24);
}

/**
 * The twist made visible: at night every loose block trails pale lift-lines from
 * its underside; by day a loose block carries a faint smudge of falling dust.
 */
function drawLooseStreaks(ctx, world, tide, time) {
  const { grid, offset } = world;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (!isSolid(grid[i]) || tide.anchored[i] === 1) continue;
      const x = c * BLOCK;
      const y = SKY_BAND + r * BLOCK + offset[i];

      if (tide.rising) {
        const drift = (time * 1.4 + hash2(c, r, 11)) % 1;
        ctx.fillStyle = '#dff4ff';
        for (let k = 0; k < 3; k++) {
          ctx.globalAlpha = 0.34 - k * 0.08;
          const len = 14 + hash2(c, r, 12 + k) * 26;
          ctx.fillRect(x + 5 + k * 7, y + BLOCK + 2 + drift * 9 + k * 3, k === 1 ? 3 : 2, len);
        }
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = '#bfe9ff';
        ctx.fillRect(x + 3, y - 3, BLOCK - 6, BLOCK + 6);
        ctx.globalAlpha = 1;
      } else {
        const drift = (time * 2.2 + hash2(c, r, 13)) % 1;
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

function drawBlocks(ctx, world) {
  const { grid, offset } = world;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const type = grid[i];
      if (type === AIR) continue;
      const x = c * BLOCK;
      const y = SKY_BAND + r * BLOCK + Math.round(offset[i]);
      drawBlock(ctx, x, y, type, c, r);
    }
  }
}

function drawBlock(ctx, x, y, type, c, r) {
  const block = BLOCKS[type];
  ctx.fillStyle = block.body;
  ctx.fillRect(x, y, BLOCK, BLOCK);

  if (type === GRASS) {
    ctx.fillStyle = block.cap;
    ctx.fillRect(x, y, BLOCK, 8);
    ctx.fillRect(x + 3, y + 8, 4, 3);
    ctx.fillRect(x + 13, y + 8, 6, 3);
  }

  if (type === LEAVES) {
    ctx.fillStyle = block.dark;
    ctx.fillRect(x + 3, y + 5, 6, 3);
    ctx.fillRect(x + 12, y + 12, 7, 3);
    ctx.fillRect(x + 6, y + 17, 5, 3);
  }

  if (type === BEDROCK) {
    ctx.fillStyle = block.dark;
    ctx.fillRect(x + 4, y + 7, 9, 3);
    ctx.fillRect(x + 12, y + 15, 8, 3);
  }

  const speckles = type === LEAVES ? 4 : 3;
  ctx.fillStyle = block.speck;
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < speckles; i++) {
    const sx = x + 3 + Math.floor(hash2(c, r, i * 2 + 1) * (BLOCK - 8));
    const sy = y + 4 + Math.floor(hash2(c, r, i * 2 + 2) * (BLOCK - 9));
    ctx.fillRect(sx, sy, 4, 3);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = block.light;
  ctx.fillRect(x, y, BLOCK, 3);
  ctx.fillRect(x, y, 3, BLOCK);
  ctx.fillStyle = block.dark;
  ctx.fillRect(x, y + BLOCK - 3, BLOCK, 3);
  ctx.fillRect(x + BLOCK - 3, y, 3, BLOCK);

  if (type === ANCHOR) drawKeystone(ctx, x, y);
}

function drawKeystone(ctx, x, y) {
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#c9f6ff';
  ctx.beginPath();
  ctx.arc(x + BLOCK / 2, y + BLOCK / 2, BLOCK * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#f6ffff';
  ctx.beginPath();
  ctx.moveTo(x + BLOCK / 2, y + 4);
  ctx.lineTo(x + BLOCK - 5, y + BLOCK / 2);
  ctx.lineTo(x + BLOCK / 2, y + BLOCK - 4);
  ctx.lineTo(x + 5, y + BLOCK / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6fc2d6';
  ctx.fillRect(x + BLOCK / 2 - 2, y + BLOCK / 2 - 2, 4, 4);
}

/** The dial: sun and moon on one arm, phase name, and the countdown to the turn. */
function drawHud(ctx, tide, view) {
  const plate = ctx.createLinearGradient(0, 0, 0, SKY_BAND);
  plate.addColorStop(0, 'rgba(6,10,24,0.55)');
  plate.addColorStop(1, 'rgba(6,10,24,0.15)');
  ctx.fillStyle = plate;
  ctx.fillRect(0, 0, VIEW_W, SKY_BAND);

  drawDial(ctx, tide);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f0f9ff';
  ctx.font = `bold 23px ${FONT}`;
  ctx.fillText(tide.label, 110, 44);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = 'rgba(214,238,255,0.78)';
  ctx.fillText(tide.rising ? 'loose blocks drift upward' : 'loose blocks fall', 110, 64);
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(255,224,168,0.92)';
  ctx.fillText(`tide turns in ${clock(tide.remaining)}`, 110, 84);

  ctx.textAlign = 'right';
  ctx.letterSpacing = '3px';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = 'rgba(236,249,255,0.92)';
  ctx.fillText('FLOATFALL', VIEW_W - 22, 42);
  ctx.letterSpacing = '0px';
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(206,230,248,0.62)';
  ctx.fillText('a sky sandbox with a tide of its own', VIEW_W - 22, 62);
  ctx.fillText(view.paused ? 'paused — P to resume' : 'P pause · N turn the tide', VIEW_W - 22, 82);
}

function drawDial(ctx, tide) {
  const cx = 58;
  const cy = 52;
  const r = 38;
  const p = tide.progress;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,14,30,0.55)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(198,230,255,0.35)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, Math.PI, Math.PI + Math.PI * p);
  ctx.lineWidth = 3;
  ctx.strokeStyle = tide.rising ? 'rgba(190,235,255,0.9)' : 'rgba(255,214,140,0.9)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r + 7, cy);
  ctx.lineTo(cx + r - 7, cy);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(198,230,255,0.5)';
  ctx.stroke();

  const travelled = tide.phase === 'day' ? p : 1 + p;
  const sunAngle = Math.PI + Math.PI * travelled;
  const moonAngle = sunAngle + Math.PI;
  const orbit = r - 13;

  drawOrb(ctx, cx + Math.cos(moonAngle) * orbit, cy + Math.sin(moonAngle) * orbit, 6, 'moon', tide.rising);
  drawOrb(ctx, cx + Math.cos(sunAngle) * orbit, cy + Math.sin(sunAngle) * orbit, 7, 'sun', !tide.rising);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 9px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.7)';
  ctx.fillText(`DAY ${tide.cycle}`, cx, cy + r - 9);
}

function drawOrb(ctx, x, y, radius, kind, active) {
  ctx.globalAlpha = active ? 1 : 0.3;
  ctx.fillStyle = kind === 'sun' ? '#ffd977' : '#dfeeff';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (kind === 'moon') {
    ctx.fillStyle = '#2a3352';
    ctx.beginPath();
    ctx.arc(x + radius * 0.5, y - radius * 0.35, radius * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLegend(ctx) {
  ctx.fillStyle = 'rgba(6,12,26,0.42)';
  ctx.fillRect(12, VIEW_H - 32, 392, 20);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(224,242,255,0.72)';
  ctx.fillText('keystone studs pin every block that touches them · pale streaks mean a lift', 20, VIEW_H - 18);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,9,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillStyle = '#eef9ff';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
}

function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(5,9,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '9px';
  ctx.font = `bold 62px ${FONT}`;
  ctx.fillStyle = '#f2fbff';
  ctx.fillText('FLOATFALL', VIEW_W / 2, 214);
  ctx.letterSpacing = '0px';
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = 'rgba(206,236,255,0.85)';
  ctx.fillText('three islands in the sky, and a tide that keeps changing its mind', VIEW_W / 2, 246);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,226,170,0.9)';
  ctx.fillText('BY DAY THE LOOSE BLOCKS FALL · AT NIGHT THE LIFTTIDE LIFTS THEM', VIEW_W / 2, 288);

  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 2.4);
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS SPACE', VIEW_W / 2, 352);
  ctx.globalAlpha = 1;

  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(200,226,246,0.62)';
  ctx.fillText('a block is anchored when it can reach bedrock or a keystone · otherwise the tide owns it', VIEW_W / 2, 386);
}

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `0:${String(s).padStart(2, '0')}`;
}
