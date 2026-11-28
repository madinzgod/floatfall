// FLOATFALL — the look of the sky.
//
// Sky, chunky blocks, the walker, the Beacon and its growing beam, the pale
// lift-lines of the Lifttide, the night glow of a buried shard, cracks under the
// pick and the ghost of the block about to be set. Every function here reads the
// session; none of them change a block.

import {
  AIR,
  ANCHOR,
  BEACON,
  BLOCK,
  BLOCKS,
  COLS,
  GRASS,
  LEAVES,
  ROWS,
  SHARD,
  SKY_BAND,
  VIEW_H,
  VIEW_W,
  cellCenter,
  hash2,
  isSolid,
} from './world.js';
import { COLORS, FONT, diamond } from './theme.js';

const DAY_SKY = ['#4fa9d4', '#cbebf1'];
const NIGHT_SKY = ['#0a1028', '#232c50'];
const STORM_SKY = ['#100a22', '#3a2440'];
const TEACHING_AIM = { col: 11, row: 2 };

export function drawScene(ctx, session) {
  const { tide, world, player } = session;
  const daylight = daylightOf(tide);
  const storm = tide.storm ? Math.min(1, tide.elapsed / 4) : 0;

  ctx.save();
  if (session.shake > 0.2) {
    const sx = (hash2(Math.floor(session.clock * 60), 1, 2) - 0.5) * session.shake;
    const sy = (hash2(Math.floor(session.clock * 60), 2, 3) - 0.5) * session.shake;
    ctx.translate(sx, sy);
  }

  drawSky(ctx, session.clock, daylight, storm);
  drawWind(ctx, session, storm);
  if (session.playing) drawEyeline(ctx, session);
  drawLooseStreaks(ctx, session, daylight);
  drawBeaconBeam(ctx, session);
  drawBlocks(ctx, session);
  drawShardGlow(ctx, session);
  drawBeacon(ctx, session);
  drawLiftmoth(ctx, session, daylight);
  if (session.screen !== 'title' && session.screen !== 'howto' && session.screen !== 'credits') {
    drawPlayer(ctx, session, daylight);
  }
  drawPops(ctx, session);
  drawParticles(ctx, session.particles);
  drawAim(ctx, session);

  ctx.restore();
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

function drawSky(ctx, time, daylight, storm) {
  const top = mixHex(NIGHT_SKY[0], DAY_SKY[0], daylight);
  const bottom = mixHex(NIGHT_SKY[1], DAY_SKY[1], daylight);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (storm > 0) {
    ctx.fillStyle = `rgba(20,8,36,${0.4 * storm})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = `rgba(255,196,150,${0.05 * storm})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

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

/** The side wind, made visible: pale lines sliding the way the loose blocks blow. */
function drawWind(ctx, session, storm) {
  const { tide } = session;
  if (!tide.rising) return;
  const dir = tide.windDir;
  const strength = storm > 0 ? 1 : 0.55;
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

/**
 * The opening eyeline: spawn, the loose block that teaches the rule, the Beacon.
 * It fades once the player has had ten seconds to read it.
 */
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

/**
 * The twist made visible: at night every loose block trails pale lift-lines from
 * its underside; by day a loose block carries a faint smudge of falling dust.
 */
function drawLooseStreaks(ctx, session, daylight) {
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
      } else if (daylight > 0.3) {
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

function drawBlocks(ctx, session) {
  const { world } = session;
  const { grid, offset, offsetX } = world;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const type = grid[i];
      if (type === AIR) continue;
      const x = c * BLOCK + Math.round(offsetX[i]);
      const y = SKY_BAND + r * BLOCK + Math.round(offset[i]);
      drawBlock(ctx, x, y, type, c, r, session.clock);
    }
  }

  const m = session.mining;
  if (m) {
    const x = m.col * BLOCK;
    const y = SKY_BAND + m.row * BLOCK;
    drawCracks(ctx, x, y, m.stage, m.col, m.row);
  }
}

function drawBlock(ctx, x, y, type, c, r, time) {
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

  if (type === SHARD) {
    ctx.fillStyle = '#4f5b6b';
    ctx.fillRect(x + 4, y + 4, 16, 16);
    ctx.fillStyle = '#7f8c9c';
    ctx.fillRect(x + 6, y + 6, 12, 4);
    const pulse = 0.75 + 0.25 * Math.sin(time * 4 + (c + r) * 0.7);
    const cx = x + BLOCK / 2;
    const cy = y + BLOCK / 2;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 15);
    glow.addColorStop(0, `rgba(223,251,255,${0.9 * pulse})`);
    glow.addColorStop(1, 'rgba(120,220,240,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 4, y - 4, BLOCK + 8, BLOCK + 8);
    diamond(ctx, cx, cy, 7 * pulse, '#dffbff', '#6fc2d6');
    diamond(ctx, cx, cy, 3.2, '#ffffff');
    return;
  }

  if (type === BEACON) {
    ctx.fillStyle = '#b3ab92';
    ctx.fillRect(x + 2, y + 12, BLOCK - 4, BLOCK - 12);
    ctx.fillStyle = '#6f6853';
    ctx.fillRect(x + 6, y + 17, BLOCK - 12, 4);
    ctx.fillStyle = '#d8cfae';
    ctx.fillRect(x + 2, y + 12, BLOCK - 4, 2);
    return;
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

/** At night a buried shard bleeds a faint ring through the one block over it. */
function drawShardGlow(ctx, session) {
  const { tide } = session;
  const night = tide.phase === 'night' ? Math.min(1, tide.elapsed / 2.5) : Math.max(0, 1 - tide.elapsed / 2);
  if (night <= 0.02) return;
  for (const shard of session.world.shards) {
    if (shard.collected) continue;
    const c = cellCenter(shard.col, shard.row);
    const pulse = 0.65 + 0.35 * Math.sin(session.clock * 2.6 + shard.col);
    const r = 46 + 6 * pulse;
    const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, r);
    glow.addColorStop(0, `rgba(200,248,255,${0.34 * night})`);
    glow.addColorStop(0.45, `rgba(150,232,246,${0.12 * night})`);
    glow.addColorStop(1, 'rgba(120,220,240,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
    ctx.globalAlpha = 0.5 * night;
    ctx.fillStyle = '#e9feff';
    ctx.fillRect(c.x - 2, c.y - 2, 4, 4);
    ctx.globalAlpha = 1;
  }
}

/** The Beacon: a stone needle with six empty sockets and a beam that grows. */
function drawBeacon(ctx, session) {
  const base = session.beaconBase;
  const top = base.y - 78;
  const halfW = 19;

  // the plinth
  ctx.fillStyle = '#6f6853';
  ctx.fillRect(base.x - halfW - 3, base.y - 5, halfW * 2 + 6, 5);
  ctx.fillStyle = '#d8cfae';
  ctx.fillRect(base.x - halfW - 3, base.y - 5, halfW * 2 + 6, 1);

  // the needle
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

  const { shardsSet } = session;
  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = base.x + (col - 1) * 11;
    const y = base.y - 52 + row * 17;
    const filled = i < shardsSet;
    // a dark socket ring, so an empty socket reads as a hole, not a dot
    ctx.fillStyle = 'rgba(8,12,20,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    if (filled) {
      const pulse = 0.8 + 0.2 * Math.sin(session.clock * 3 + i);
      ctx.save();
      ctx.shadowColor = '#bff3ff';
      ctx.shadowBlur = 14;
      diamond(ctx, x, y, 5.4 * pulse, '#eaffff', '#7fd3e4');
      ctx.restore();
    } else {
      diamond(ctx, x, y, 4.4, 'rgba(6,12,24,0.85)', 'rgba(169,230,239,0.6)');
    }
  }

  ctx.font = `bold 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,246,255,0.6)';
  ctx.fillText('THE BEACON', base.x, top - 9);
}

function drawBeaconBeam(ctx, session) {
  const set = session.shardsSet;
  if (set <= 0) return;
  const base = session.beaconBase;
  const top = base.y - 78;
  const width = 8 + set * 3;
  const alpha = 0.05 + set * 0.035;
  const grad = ctx.createLinearGradient(0, top, 0, 0);
  grad.addColorStop(0, `rgba(214,251,255,${alpha * 2.2})`);
  grad.addColorStop(0.4, `rgba(190,242,255,${alpha})`);
  grad.addColorStop(1, 'rgba(190,242,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(base.x - width / 2, 0, width, top);
  ctx.fillStyle = `rgba(240,254,255,${0.14 + set * 0.03})`;
  ctx.fillRect(base.x - 1, 0, 2, top);

  if (set >= 6) {
    const halo = ctx.createRadialGradient(base.x, top, 3, base.x, top, 46);
    halo.addColorStop(0, 'rgba(230,253,255,0.6)');
    halo.addColorStop(1, 'rgba(180,240,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(base.x - 46, top - 46, 92, 92);
  }
}

function drawPlayer(ctx, session, daylight) {
  const p = session.player;
  if (!p.alive) return;
  if (p.invuln > 0 && Math.floor(p.invuln * 24) % 2 === 0) return;

  const bob = p.grounded ? Math.sin(p.walk * Math.PI) * 0.8 : -1;
  const x = Math.round(p.x);
  const y = Math.round(p.y + bob);

  if (p.grounded) {
    ctx.fillStyle = 'rgba(8,16,30,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + p.w / 2, p.y + p.h + 1, 9, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (daylight < 0.4) {
    const glow = ctx.createRadialGradient(p.cx, p.cy, 2, p.cx, p.cy, 42);
    glow.addColorStop(0, 'rgba(255,226,150,0.16)');
    glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.cx - 42, p.cy - 42, 84, 84);
  }

  ctx.fillStyle = '#1f4b57';
  ctx.fillRect(x + 1, y + 8, 12, 9); // cloak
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

/**
 * THE POP: the block just mined arcs into the hand, shrinking as it goes. The
 * carry cell does not fill until it arrives (the session holds the block until
 * then), so the bar and the flight are the same event.
 */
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

/** The Liftmoth: a pale moth that rides the night lift, low over the islands. */
function drawLiftmoth(ctx, session, daylight) {
  const night = 1 - daylight;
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
    ctx.fillStyle = can ? block.body : COLORS.rose;
    ctx.fillRect(x, y, BLOCK, BLOCK);
    ctx.globalAlpha = can ? 0.9 : 0.5;
    ctx.strokeStyle = can ? '#f2fbff' : COLORS.rose;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, BLOCK - 1, BLOCK - 1);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = session.reachable(col, row) ? 'rgba(242,251,255,0.55)' : 'rgba(255,157,157,0.45)';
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
