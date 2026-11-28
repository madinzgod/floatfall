// FLOATFALL — the always-on readout.
//
// A sun/moon dial and the countdown, the day and the deadline, the six sockets of
// the Beacon, the three lives, and the forty-cell bar of carried blocks with a pip
// for each kind. The bottom row sits on its own plate in every phase: a readout
// you cannot read against a bright sky is not a readout.
//
// Numerals are 16 px, labels 14 px, and no informational text is under 11 px.

import { BLOCKS, COLS, ROWS, SKY_BAND, VIEW_H, VIEW_W } from './world.js';
import { MAX_CARRY, SHARDS_TO_WIN } from './session.js';
import { COLORS, FONT, clock, diamond } from './theme.js';
import { MEANING } from './palette.js';

export function drawHud(ctx, session) {
  if (!session.hudVisible) return;
  const { tide } = session;

  const plate = ctx.createLinearGradient(0, 0, 0, SKY_BAND);
  plate.addColorStop(0, 'rgba(6,10,24,0.66)');
  plate.addColorStop(1, 'rgba(6,10,24,0.16)');
  ctx.fillStyle = plate;
  ctx.fillRect(0, 0, VIEW_W, SKY_BAND);

  drawDial(ctx, tide);
  drawTideText(ctx, session);
  drawShards(ctx, session);
  drawLives(ctx, session);
  drawInventory(ctx, session);
  drawPins(ctx, session);
  drawBottomHints(ctx, session);
}

function drawDial(ctx, tide) {
  const cx = 46;
  const cy = 44;
  const r = 29;
  const p = tide.progress;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,14,30,0.72)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(198,230,255,0.35)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, Math.PI, Math.PI + Math.PI * p);
  ctx.lineWidth = 3;
  ctx.strokeStyle = tide.rising ? MEANING.lift : 'rgba(255,214,140,0.9)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r + 6, cy);
  ctx.lineTo(cx + r - 6, cy);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(198,230,255,0.4)';
  ctx.stroke();

  const travelled = tide.phase === 'day' ? p : 1 + p;
  const sunAngle = Math.PI + Math.PI * travelled;
  const moonAngle = sunAngle + Math.PI;
  const orbit = r - 10;

  drawOrb(ctx, cx + Math.cos(moonAngle) * orbit, cy + Math.sin(moonAngle) * orbit, 5, 'moon', tide.rising);
  drawOrb(ctx, cx + Math.cos(sunAngle) * orbit, cy + Math.sin(sunAngle) * orbit, 6, 'sun', !tide.rising);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.82)';
  ctx.fillText(`DAY ${tide.cycle}`, cx, cy + r - 5);
  ctx.textBaseline = 'alphabetic';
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

function drawTideText(ctx, session) {
  const { tide } = session;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillStyle = tide.storm ? MEANING.danger : COLORS.ink;
  ctx.fillText(tide.label, 88, 32);
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(`tide turns in ${clock(tide.remaining)}`, 88, 54);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(214,238,255,0.8)';
  const sky = session.look.name;
  const whisper =
    sky === 'night'
      ? 'loose blocks drift up and downwind'
      : sky === 'golden'
        ? 'the light turns — the lift is coming'
        : sky === 'blue'
          ? 'blue hour — the lift is almost here'
          : 'loose blocks fall';
  ctx.fillText(whisper, 88, 72);
}

function drawShards(ctx, session) {
  const x0 = 336;
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(198,228,248,0.72)';
  ctx.fillText('SKY SHARDS', x0, 22);
  for (let i = 0; i < SHARDS_TO_WIN; i++) {
    const filled = i < session.shardsSet;
    diamond(
      ctx,
      x0 + 7 + i * 19,
      44,
      6.4,
      filled ? MEANING.shard : 'rgba(10,18,34,0.8)',
      filled ? '#FFD166' : 'rgba(169,230,239,0.45)',
    );
  }
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`${session.shardsSet} / ${SHARDS_TO_WIN} SET`, x0, 74);
  if (session.carriedShards > 0) {
    ctx.fillStyle = MEANING.shard;
    ctx.font = `bold 12px ${FONT}`;
    const pulse = 0.7 + 0.3 * Math.sin(session.clock * 5);
    ctx.globalAlpha = pulse;
    ctx.fillText(`carrying ${session.carriedShards}`, x0 + 118, 74);
    ctx.globalAlpha = 1;
  }
}

function drawLives(ctx, session) {
  const right = VIEW_W - 20;
  ctx.textAlign = 'right';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(198,228,248,0.72)';
  ctx.fillText('LIVES', right, 22);
  for (let i = 0; i < 3; i++) {
    const alive = i < session.lives;
    const x = right - 12 - (2 - i) * 21;
    ctx.beginPath();
    ctx.arc(x, 43, 7, 0, Math.PI * 2);
    if (alive) {
      ctx.fillStyle = '#ff9d9d';
      ctx.fill();
      ctx.fillStyle = '#ffd0d0';
      ctx.fillRect(x - 3, 40, 3, 2);
    } else {
      ctx.fillStyle = 'rgba(10,18,34,0.7)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,157,157,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(214,238,255,0.7)';
  ctx.fillText(session.muted ? 'sound off — M' : 'sound on — M', right, 72);
}

function drawInventory(ctx, session) {
  const left = 14;
  const top = 452;
  const cell = 7;
  const gap = 1;

  // the bottom plate: always, in every phase
  const fade = ctx.createLinearGradient(0, VIEW_H - 66, 0, VIEW_H - 50);
  fade.addColorStop(0, 'rgba(5,9,20,0)');
  fade.addColorStop(1, 'rgba(5,9,20,0.66)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, VIEW_H - 66, VIEW_W, 16);
  ctx.fillStyle = 'rgba(5,9,20,0.66)';
  ctx.fillRect(0, VIEW_H - 50, VIEW_W, 50);

  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(214,238,255,0.8)';
  ctx.fillText('CARRY', left, 436);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`${session.carryCount} / ${MAX_CARRY}`, left + 52, 436);
  if (session.selectedType !== null) {
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(214,238,255,0.8)';
    ctx.fillText(`· ${BLOCKS[session.selectedType].name}`, left + 118, 436);
  }

  ctx.fillStyle = 'rgba(6,12,24,0.66)';
  ctx.fillRect(left - 3, top - 2, MAX_CARRY * (cell + gap) + 3, cell + 4);

  const kinds = [];
  for (let i = 0; i < MAX_CARRY; i++) {
    const x = left + i * (cell + gap);
    const type = session.inventory[i];
    if (type === undefined) {
      ctx.fillStyle = 'rgba(190,225,245,0.16)';
      ctx.fillRect(x, top, cell, cell);
      continue;
    }
    if (!kinds.includes(type)) kinds.push(type);
    ctx.fillStyle = BLOCKS[type].body;
    ctx.fillRect(x, top, cell, cell);
    ctx.fillStyle = BLOCKS[type].light;
    ctx.fillRect(x, top, cell, 2);
    if (type === session.selectedType) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 0.5, top - 0.5, cell + 1, cell + 1);
    }
  }

  // type pips: one per kind carried, so the bar reads as an inventory
  const px = left + MAX_CARRY * (cell + gap) + 8;
  kinds.slice(0, 6).forEach((type, i) => {
    ctx.fillStyle = BLOCKS[type].body;
    ctx.fillRect(px + i * 8, top, 6, 6);
    ctx.fillStyle = BLOCKS[type].light;
    ctx.fillRect(px + i * 8, top, 6, 2);
  });
}

function drawPins(ctx, session) {
  const x = 404;
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(198,228,248,0.72)';
  ctx.fillText('PINS', x, 436);
  for (let i = 0; i < 3; i++) {
    const alive = i < session.pins;
    diamond(
      ctx,
      x + 9 + i * 16,
      452,
      5.2,
      alive ? '#dffbff' : 'rgba(10,18,34,0.6)',
      alive ? '#8fe6f4' : 'rgba(169,230,239,0.35)',
    );
  }
  ctx.fillStyle = 'rgba(214,238,255,0.8)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(session.pins > 0 ? 'F sets an anchor' : 'no pins left', x + 58, 456);
}

function drawBottomHints(ctx, session) {
  ctx.textAlign = 'right';
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(224,242,255,0.78)';
  ctx.fillText('LMB mine · RMB place · 1-5 pick · F pin · P pause · R restart', VIEW_W - 14, VIEW_H - 8);

  const base = session.beaconBase;
  if (session.playing && session.nearBeacon() && session.carriedShards > 0) {
    ctx.textAlign = 'center';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = COLORS.mint;
    ctx.fillText('set the shard', base.x, base.y - 96);
  }

  if (session.aim.reachable && session.aim.col >= 0 && session.aim.row >= 0) {
    const { col, row } = session.aim;
    if (col < COLS && row < ROWS && row >= 0) {
      const label = BLOCKS[session.blockAt(col, row)].name;
      ctx.textAlign = 'left';
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = 'rgba(224,242,255,0.7)';
      ctx.fillText(label, col * 24 + 2, SKY_BAND + row * 24 - 4);
    }
  }
}
