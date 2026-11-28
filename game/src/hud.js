// FLOATFALL — the always-on readout.
//
// A sun/moon dial and the countdown, the day and the deadline, the six sockets of
// the Beacon, the three lives, and the forty-cell bar of carried blocks with a pip
// for each kind. Nothing here changes the game; it only says what the game is.

import { BLOCKS, COLS, ROWS, SKY_BAND, VIEW_H, VIEW_W } from './world.js';
import { MAX_CARRY, SHARDS_TO_WIN } from './session.js';
import { COLORS, FONT, clock, diamond } from './theme.js';

export function drawHud(ctx, session) {
  if (!session.hudVisible) return;
  const { tide } = session;

  const plate = ctx.createLinearGradient(0, 0, 0, SKY_BAND);
  plate.addColorStop(0, 'rgba(6,10,24,0.62)');
  plate.addColorStop(1, 'rgba(6,10,24,0.12)');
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
  const cy = 46;
  const r = 30;
  const p = tide.progress;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,14,30,0.6)';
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
  ctx.font = `bold 9px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,255,0.78)';
  ctx.fillText(`DAY ${tide.cycle}`, cx, cy + r - 8);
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
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillStyle = tide.storm ? '#ffb59a' : COLORS.ink;
  ctx.fillText(tide.label, 90, 38);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(`tide turns in ${clock(tide.remaining)}`, 90, 57);
  ctx.font = `10px ${FONT}`;
  ctx.fillStyle = COLORS.soft;
  ctx.fillText(tide.rising ? 'loose blocks drift up and downwind' : 'loose blocks fall', 90, 74);
}

function drawShards(ctx, session) {
  const x0 = 300;
  ctx.textAlign = 'left';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = COLORS.faint;
  ctx.fillText('SKY SHARDS', x0, 22);
  for (let i = 0; i < SHARDS_TO_WIN; i++) {
    const filled = i < session.shardsSet;
    diamond(ctx, x0 + 7 + i * 17, 44, 6, filled ? '#dffbff' : 'rgba(10,18,34,0.8)', filled ? '#8fe6f4' : 'rgba(169,230,239,0.45)');
  }
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`${session.shardsSet} / ${SHARDS_TO_WIN} SET`, x0, 70);
  if (session.carriedShards > 0) {
    ctx.fillStyle = COLORS.gold;
    const pulse = 0.7 + 0.3 * Math.sin(session.clock * 5);
    ctx.globalAlpha = pulse;
    ctx.fillText(`carrying ${session.carriedShards} to the Beacon`, x0 + 92, 70);
    ctx.globalAlpha = 1;
  }
}

function drawLives(ctx, session) {
  const right = VIEW_W - 20;
  ctx.textAlign = 'right';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = COLORS.faint;
  ctx.fillText('LIVES', right, 22);
  for (let i = 0; i < 3; i++) {
    const alive = i < session.lives;
    const x = right - 12 - (2 - i) * 19;
    ctx.beginPath();
    ctx.arc(x, 44, 6, 0, Math.PI * 2);
    if (alive) {
      ctx.fillStyle = '#ff9d9d';
      ctx.fill();
      ctx.fillStyle = '#ffd0d0';
      ctx.fillRect(x - 3, 41, 3, 2);
    } else {
      ctx.fillStyle = 'rgba(10,18,34,0.7)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,157,157,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.font = `10px ${FONT}`;
  ctx.fillStyle = COLORS.soft;
  ctx.fillText(session.muted ? 'sound off — M' : 'sound on — M', right, 72);
}

function drawInventory(ctx, session) {
  const left = 14;
  const top = 442;
  const cell = 8;
  const gap = 1;

  ctx.textAlign = 'left';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = COLORS.faint;
  ctx.fillText(`CARRY ${session.carryCount} / ${MAX_CARRY}`, left, top - 6);
  if (session.selectedType !== null) {
    ctx.fillStyle = COLORS.ink;
    const name = BLOCKS[session.selectedType].name;
    ctx.fillText(`· ${name}`, left + 92, top - 6);
  }

  ctx.fillStyle = 'rgba(6,12,24,0.55)';
  ctx.fillRect(left - 3, top - 2, MAX_CARRY * (cell + gap) + 3, cell + 4);

  for (let i = 0; i < MAX_CARRY; i++) {
    const x = left + i * (cell + gap);
    const type = session.inventory[i];
    if (type === undefined) {
      ctx.fillStyle = 'rgba(190,225,245,0.13)';
      ctx.fillRect(x, top, cell, cell);
      continue;
    }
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
}

function drawPins(ctx, session) {
  const x = 384;
  ctx.textAlign = 'left';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = COLORS.faint;
  ctx.fillText('PINS', x, 434);
  for (let i = 0; i < 3; i++) {
    const alive = i < session.pins;
    diamond(ctx, x + 9 + i * 15, 448, 5, alive ? '#dffbff' : 'rgba(10,18,34,0.6)', alive ? '#8fe6f4' : 'rgba(169,230,239,0.35)');
  }
  ctx.fillStyle = COLORS.faint;
  ctx.font = `10px ${FONT}`;
  ctx.fillText(session.pins > 0 ? 'F sets an anchor' : 'no pins left', x + 52, 452);
}

function drawBottomHints(ctx, session) {
  ctx.textAlign = 'right';
  ctx.font = `10px ${FONT}`;
  ctx.fillStyle = 'rgba(224,242,255,0.6)';
  ctx.fillText('LMB mine · RMB place · 1-5 pick · F pin · P pause · R restart', VIEW_W - 16, VIEW_H - 12);

  const base = session.beaconBase;
  if (session.playing && session.nearBeacon() && session.carriedShards > 0) {
    ctx.textAlign = 'center';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = COLORS.mint;
    ctx.fillText('set the shard', base.x, base.y - 92);
  }

  if (session.aim.reachable && session.aim.col >= 0 && session.aim.row >= 0) {
    const { col, row } = session.aim;
    if (col < COLS && row < ROWS && row >= 0) {
      const label = BLOCKS[session.blockAt(col, row)].name;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(224,242,255,0.55)';
      ctx.fillText(label, col * 24 + 2, SKY_BAND + row * 24 - 4);
    }
  }
}
