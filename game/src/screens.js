// FLOATFALL — the screens between the play.
//
// Title, how-to, the five-row pause, the two verdicts and the colophon. Every
// screen is a translucent card so the sky keeps moving behind it; the title card
// sits low on purpose, leaving the opening second's falling block in view.

import { SHARDS_TO_WIN } from './session.js';
import { COLORS, FONT, clock, panel, roundRect } from './theme.js';
import { VIEW_H, VIEW_W } from './world.js';

export function drawScreen(ctx, session) {
  switch (session.screen) {
    case 'title':
      drawTitle(ctx, session);
      break;
    case 'howto':
      drawHowto(ctx, session);
      break;
    case 'paused':
      drawPause(ctx, session);
      break;
    case 'win':
      drawWin(ctx, session);
      break;
    case 'lose':
      drawLose(ctx, session);
      break;
    case 'credits':
      drawCredits(ctx, session);
      break;
    default:
      break;
  }
}

function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(5,9,20,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function title(ctx, text, y, size, color = COLORS.ink, spacing = '0px') {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = spacing;
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, y);
  ctx.letterSpacing = '0px';
}

function line(ctx, text, y, size = 13, color = COLORS.soft, align = 'center', x = VIEW_W / 2) {
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/**
 * The wordmark is block lettering on a shelf: 5x5 glyphs held as bitmask
 * integers, strata-filled, with a 2 px outline and one hard offset shadow. The
 * second L grows a small tower, as a thing built rather than typed.
 */
const GLYPHS = {
  F: 0b1111110000111101000010000,
  L: 0b1000010000100001000011111,
  O: 0b0111010001100011000101110,
  A: 0b0111010001111111000110001,
  T: 0b1111100100001000010000100,
};
const WORD = 'FLOATFALL';

function drawWordmark(ctx, session) {
  const px = 6;
  const gap = 3;
  const w = WORD.length * (px * 5 + gap) - gap;
  const x0 = Math.round((VIEW_W - w) / 2);
  const bob = Math.round(Math.sin(session.clock * 0.9) * 2);
  const y0 = 18 + bob;

  const cell = (x, y) => {
    const band = y < 2 ? 0 : y < 4 ? 1 : 2;
    const ramp = band === 0 ? ['#76C85B', '#5FBF36', '#53962F'] : band === 1 ? ['#825831', '#724625', '#5A3420'] : ['#748495', '#5F6D81', '#4E5767'];
    return ramp[Math.min(2, Math.max(0, y - band * 2))];
  };

  const blocks = [];
  for (let i = 0; i < WORD.length; i++) {
    const bits = GLYPHS[WORD[i]];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (bits & (1 << (24 - (r * 5 + c)))) blocks.push([i * (px * 5 + gap) + c * px, r * px]);
      }
    }
    if (i === 7) {
      for (let r = -3; r < 0; r++) blocks.push([i * (px * 5 + gap) + 2 * px, r * px]);
    }
  }

  // hard offset shadow, then a 2 px outline, then the strata
  for (const [dx, dy] of blocks) {
    ctx.fillStyle = 'rgba(4,8,18,0.55)';
    ctx.fillRect(x0 + dx + 4, y0 + dy + 4, px, px);
  }
  ctx.fillStyle = 'rgba(6,10,22,0.9)';
  for (const [dx, dy] of blocks) ctx.fillRect(x0 + dx - 2, y0 + dy - 2, px + 4, px + 4);
  for (const [dx, dy] of blocks) {
    ctx.fillStyle = cell(dx, dy);
    ctx.fillRect(x0 + dx, y0 + dy, px, px);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0 + dx, y0 + dy, px, 1);
  }
}

/**
 * The title tide block: one loose soil block on its own islet, looping rest 6 s →
 * fall → rest 6 s → rise as a closed function of the clock. The tide is taught
 * before any input.
 */
function drawTitleTide(ctx, session) {
  const t = session.clock % 14;
  const home = 344;
  const fall = t > 6 && t < 7 ? (t - 6) : t >= 7 && t < 13 ? 1 : t >= 13 ? 1 - (t - 13) : 0;
  const x = 34;
  const y = home + Math.round(fall * 56);

  // the islet, in the lower-left third, clear of the wordmark and the card
  ctx.fillStyle = '#5F6D81';
  ctx.fillRect(20, 412, 68, 11);
  ctx.fillStyle = '#748495';
  ctx.fillRect(20, 412, 68, 3);
  ctx.fillStyle = '#4E5767';
  ctx.fillRect(32, 423, 44, 5);

  // the loose block: soil, with its own little pedestal ring
  ctx.fillStyle = 'rgba(8,14,30,0.35)';
  ctx.fillRect(x + 2, home + 2, 20, 20);
  ctx.fillStyle = '#825831';
  ctx.fillRect(x, y, 22, 22);
  ctx.fillStyle = '#724625';
  ctx.fillRect(x, y + 14, 22, 8);
  ctx.fillStyle = '#A47F46';
  ctx.fillRect(x + 2, y + 2, 6, 4);
  ctx.fillRect(x + 12, y + 8, 7, 4);
  ctx.fillStyle = '#261611';
  ctx.fillRect(x, y + 20, 22, 2);

  // the lift-lines it will ride
  if (fall > 0 || t >= 13) {
    ctx.strokeStyle = 'rgba(86,180,233,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 4 + i * 7, y + 24);
      ctx.lineTo(x + 4 + i * 7, y + 44 + i * 4);
      ctx.stroke();
    }
  }
}

function drawTitle(ctx, session) {
  // A panorama: the whole archipelago and the Beacon, no veil over the world.
  ctx.fillStyle = 'rgba(5,9,20,0.10)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawWordmark(ctx, session);
  drawTitleTide(ctx, session);

  panel(ctx, 128, 330, VIEW_W - 256, 128, 0.72, 12);
  line(ctx, 'the tide lifts what the rock lets go', 358, 15, 'rgba(214,240,255,0.9)');
  line(ctx, 'Ride the tide. Mine, anchor, and set six Sky Shards.', 382, 12, COLORS.soft);
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(session.clock * 2.6);
  line(ctx, 'PRESS SPACE', 410, 17, '#ffffff');
  ctx.globalAlpha = 1;
  line(ctx, 'A / D walk · SPACE jump · H how to play · C credits · M sound', 438, 11, 'rgba(200,226,246,0.7)');
}

function drawHowto(ctx, session) {
  veil(ctx, 0.55);
  panel(ctx, 54, 44, VIEW_W - 108, VIEW_H - 88, 0.86, 14);

  title(ctx, 'HOW TO PLAY', 86, 22, '#f6fcff', '4px');
  line(ctx, 'Loose blocks fall by day and ride the Lifttide up at night.', 112, 13, COLORS.mint);

  const rows = [
    ['A / D  or arrows', 'walk the islands'],
    ['SPACE', 'jump — hold for height, let go early for a hop'],
    ['MOUSE + LMB', 'point at a block and hold to mine it'],
    ['MOUSE + RMB', 'place the selected block in the ghost'],
    ['1 – 5', 'pick which block to place'],
    ['F', 'set an anchor pin (3 per run) to hold loose blocks'],
    ['N', 'turn the tide early — an assist, not a cheat'],
    ['P · R · M', 'pause · restart · sound'],
  ];
  let y = 142;
  for (const [key, what] of rows) {
    ctx.textAlign = 'left';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(key, 86, y);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = COLORS.soft;
    ctx.fillText(what, 236, y);
    y += 23;
  }

  ctx.strokeStyle = 'rgba(169,230,239,0.16)';
  ctx.beginPath();
  ctx.moveTo(86, 332);
  ctx.lineTo(VIEW_W - 86, 332);
  ctx.stroke();

  line(ctx, 'THE JOB', 354, 11, COLORS.faint);
  line(ctx, 'Dig out six glowing Sky Shards from the Greenloft, the Hearth and the Undercroft,', 374, 13, COLORS.ink);
  line(ctx, 'and set them in the Beacon on the Hearth before day three burns out.', 392, 13, COLORS.ink);
  line(ctx, 'At night a buried shard glows through the block above it — the Liftmoth is your clue.', 412, 11, 'rgba(200,232,250,0.72)');
  line(ctx, 'SPACE to start · ESC to go back', 444, 11, 'rgba(255,224,168,0.85)');
  void session;
}

function drawPause(ctx, session) {
  veil(ctx, 0.5);
  panel(ctx, 48, 34, VIEW_W - 96, VIEW_H - 68, 0.88, 14);

  title(ctx, 'PAUSED', 70, 22, '#f6fcff', '6px');

  const buried = session.world.shards.filter((s) => !s.collected).length;
  const goal = `Set six Sky Shards in the Beacon — ${session.shardsSet} set, ${session.carriedShards} carried, ${buried} still buried.`;
  const now = `Day ${session.day} of 3 · ${session.tide.label} · ${clock(session.tide.remaining)} left this phase`;
  row(ctx, 96, 'GOAL', goal, now);

  row(ctx, 158, 'CONTROLS', 'A / D walk · SPACE jump · LMB mine · RMB place · F pin · 1-5 pick', 'R restart · M sound');

  row(
    ctx,
    220,
    'THE RULE',
    'A block holds only if it reaches bedrock, a pin or the Beacon. Everything else falls by day, rises at night.',
    'Wind pushes loose blocks on the Lifttide — pin your bridges.',
  );

  row(
    ctx,
    282,
    'ASSISTS',
    session.pins > 0 ? `${session.pins} anchor pin${session.pins === 1 ? '' : 's'} in hand · N turns the tide early` : 'no pins left · N turns the tide early',
    session.lives === 1 ? 'one life left' : `${session.lives} lives left`,
  );

  row(ctx, 344, 'RESUME', 'P or ESC to carry on', 'R to start the run again');

  line(ctx, 'H opens the full how-to', 430, 10, 'rgba(200,226,246,0.55)');
}

function row(ctx, y, heading, main, aside) {
  ctx.textAlign = 'left';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText(heading, 78, y);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(main, 78, y + 22);
  ctx.fillStyle = 'rgba(200,232,250,0.72)';
  ctx.fillText(aside, 78, y + 40);
}

function statsLine(session) {
  const set = `${session.shardsSet}/${SHARDS_TO_WIN} shards`;
  const day = `day ${Math.min(session.day, 3)} of 3`;
  const time = `${clock(session.playTime)} on the isles`;
  const lives = `${session.lives} ${session.lives === 1 ? 'life' : 'lives'} left`;
  return `${set}   ·   ${day}   ·   ${time}   ·   ${lives}`;
}

function drawWin(ctx, session) {
  veil(ctx, 0.45);
  panel(ctx, 62, 92, VIEW_W - 124, 296, 0.9, 14);
  title(ctx, 'THE BEACON BURNS WHOLE', 156, 28, '#f2feff', '2px');
  line(ctx, 'All six Sky Shards are set, and the beam reaches past the clouds.', 190, 14, COLORS.mint);

  ctx.save();
  for (let i = 0; i < 6; i++) {
    const x = VIEW_W / 2 + (i - 2.5) * 26;
    const y = 224 + Math.sin(session.clock * 3 + i) * 2;
    ctx.shadowColor = '#bff3ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = i < session.shardsSet ? '#dffbff' : 'rgba(10,18,34,0.7)';
    ctx.beginPath();
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 7);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  line(ctx, statsLine(session), 272, 12, COLORS.soft);
  line(ctx, 'The Unmooring never got its night.', 300, 12, 'rgba(200,232,250,0.7)');

  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(session.clock * 2.4);
  line(ctx, 'PRESS R FOR ANOTHER RUN', 344, 15, '#ffffff');
  ctx.globalAlpha = 1;
  line(ctx, 'C credits · M sound', 368, 10, 'rgba(200,226,246,0.55)');
}

function drawLose(ctx, session) {
  veil(ctx, 0.5);
  panel(ctx, 62, 96, VIEW_W - 124, 288, 0.9, 14);
  title(ctx, 'THE SKY KEEPS ITS STONES', 158, 27, '#ffe7e0', '2px');
  line(ctx, session.loseReason || 'the islands kept what you could not carry', 192, 14, 'rgba(255,200,190,0.9)');

  line(ctx, `${session.shardsSet} of 6 shards were set when the run ended.`, 230, 13, COLORS.ink);
  line(ctx, 'The tide only ever asks one thing: hold on to something that holds.', 254, 12, 'rgba(200,232,250,0.75)');
  line(ctx, statsLine(session), 282, 12, COLORS.soft);

  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(session.clock * 2.4);
  line(ctx, 'PRESS R TO TRY AGAIN', 330, 15, '#ffffff');
  ctx.globalAlpha = 1;
  line(ctx, 'H how to play · C credits', 356, 10, 'rgba(200,226,246,0.55)');
}

function drawCredits(ctx, session) {
  veil(ctx, 0.6);
  panel(ctx, 68, 54, VIEW_W - 136, VIEW_H - 108, 0.9, 14);
  title(ctx, 'FLOATFALL', 108, 26, '#f6fcff', '6px');
  line(ctx, 'a small sky sandbox about borrowed gravity', 132, 12, COLORS.soft);

  const rows = [
    ['made for', "make.fun — Make Minecraft (with a twist!)"],
    ['the isles', 'the Greenloft · the Hearth · the Undercroft'],
    ['world & tide', 'world.js · tide.js — and the Liftmoth that rides it'],
    ['the walker', 'player.js'],
    ['the Beacon, shards & run', 'session.js — the Unmooring is its night three'],
    ['light & readout', 'render.js · hud.js · screens.js'],
    ['sound', 'audio.js — every note synthesized, no files'],
  ];
  let y = 166;
  for (const [left, right] of rows) {
    ctx.textAlign = 'right';
    ctx.font = `10px ${FONT}`;
    ctx.fillStyle = COLORS.faint;
    ctx.fillText(left, 250, y);
    ctx.textAlign = 'left';
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(right, 268, y);
    y += 24;
  }

  line(ctx, 'All art, terrain and sound are generated in code. No external assets, no network.', 338, 11, COLORS.soft);
  line(ctx, 'The walking numbers follow the platformer canon: coyote time, jump buffer, corner correction.', 358, 10, 'rgba(200,232,250,0.6)');
  line(ctx, 'C or ESC to return', 392, 11, COLORS.amber);
  void session;
}

export { roundRect };
