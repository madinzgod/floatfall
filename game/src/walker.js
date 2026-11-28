// FLOATFALL — the walker, drawn.

import { BLOCKS } from './world.js';

export const WALKER_INK='#20222B';
export const WALKER_COAT='#D1C8AD';
const COAT_SHADE='#8F8974';
const SCARF='#C25E8A';
const PAL=[WALKER_INK, WALKER_COAT, COAT_SHADE, SCARF];
const LAND_SECONDS=6 / 60;
const PLUNGE_SECONDS=6 / 60;

/** Parts that never change: pack, coat, hem, head, hat crown, brim. */
const BODY = [
  [-1, 9, 6, 15, 2],
  [3, 14, 14, 10, 1],
  [4, 20, 14, 4, 2],
  [6, 5, 9, 7, 1],
  [5, 1, 12, 4, 1],
  [1, 4, 18, 3, 0],
];

// legs: [x1, y1, h1, x2, y2, h2] · pick: [x, y, length, head dir] with the 8x3
// head at (x-2, y-2) or (x-2, y+length-2). Cel data, never a drawing.
const CEL={
  run0: [[5, 27, 9, 11, 27, 9], [15, 6, 16, -1]],
  run1: [[2, 28, 8, 12, 25, 11], [14, 7, 15, -1]],
  run2: [[6, 25, 11, 9, 28, 8], [15, 6, 16, -1]],
  run3: [[4, 27, 9, 10, 26, 10], [14, 7, 15, -1]],
  rise: [[5, 26, 7, 10, 26, 7], [14, 5, 15, -1]],
  hang: [[3, 27, 8, 12, 26, 8], [15, 6, 16, -1]],
  fall: [[6, 27, 9, 9, 27, 9], [14, 7, 15, -1]],
  plunge: [[2, 25, 10, 12, 25, 10], [13, 2, 15, -1]],
  mine0: [[4, 27, 9, 11, 27, 9], [13, -4, 15, -1]],
  mine1: [[4, 27, 9, 11, 27, 9], [14, 10, 14, 1]],
  mine2: [[4, 27, 9, 11, 27, 9], [15, 8, 16, -1]],
  place0: [[4, 27, 9, 11, 27, 9], [14, 9, 12, -1]],
  place1: [[5, 27, 9, 10, 27, 9], [14, 8, 15, -1]],
  set0: [[3, 27, 9, 12, 27, 9], [10, -10, 13, -1]],
  set1: [[4, 27, 9, 11, 27, 9], [11, -14, 12, -1]],
};

/** Death, celebration, pick, placed block, then the body's relation to ground and air. */
export function celOf(session) {
  const p=session.player;
  if (!p.alive) return session.deathAge < PLUNGE_SECONDS ? 'plunge' : 'burst';
  if (session.depositCooldown > 0.9) return session.depositCooldown > 1.1 ? 'set0' : 'set1';
  if (session.mining) {
    const f=session.mining.progress / session.mining.need;
    return f < 0.5 ? 'mine0' : f < 0.65 ? 'mine1' : 'mine2';
  }
  if (session.placeAnim > 0) return session.placeAnim > 2 / 60 ? 'place0' : 'place1';
  // Coyote time keeps the last ground cel: the run freezes for those 100 ms.
  if (p.grounded || p.coyote > 0) return `run${Math.floor(p.distance / 6) % 4}`;
  if (p.vy <= -60) return 'rise';
  if (p.vy < 60) return 'hang';
  return p.vy < 360 ? 'fall' : 'plunge';
}

/** The scarf's lean: the wind the walker is in, -1..1. Stage 7 re-points this at gustValue. */
export function windLean(session) {
  const t=session.clock;
  const gust=Math.sin(t * 1.1) * 0.5 + Math.sin(t * 2.3 + 1.7) * 0.3 + Math.sin(t * 0.37) * 0.2;
  return gust * 0.5 + (session.tide.rising ? session.tide.windDir * 0.8 : 0);
}

export function drawWalker(ctx, session, dark) {
  const p=session.player;
  const x=Math.round(p.cx) - 10;
  const y=Math.round(p.y + p.h) - 36;
  const cel=celOf(session);

  if (!p.alive) {
    if (cel === 'burst') return drawBurst(ctx, session, x + 10, y + 22);
    return drawBody(ctx, session, cel, x, y, 1, 1);
  }
  if (p.invuln > 0 && Math.floor(p.invuln * 24) % 2 === 0) return;

  if (p.grounded) {
    ctx.fillStyle='rgba(8,16,30,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 10, p.y + p.h + 1, 10, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dark > 0.4) {
    const glow=ctx.createRadialGradient(p.cx, p.cy, 2, p.cx, p.cy, 44);
    glow.addColorStop(0, 'rgba(255,226,150,0.18)');
    glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle=glow;
    ctx.fillRect(p.cx - 44, p.cy - 44, 88, 88);
  }

  // Landing squash: 1.25 wide, 0.80 tall, gated on how hard the touchdown was.
  const k=session.landSquash > 0 ? (session.landSquash / LAND_SECONDS) * session.landPower : 0;
  drawBody(ctx, session, cel, x, y, 1 + 0.25 * k, 1 - 0.2 * k);
  drawScarf(ctx, session, x + 10, y + 14, p.facing);
  if (session.carryCount > 0 && session.selectedType !== null) drawMini(ctx, session, x, y, p.facing);
}

/** Ink silhouette one pixel proud of every part, then the parts in their colours. */
function drawBody(ctx, session, cel, x, y, sx, sy) {
  const [lg, pk]=CEL[cel] ?? CEL.hang;
  const legs=[[lg[0], lg[1], 4, lg[2], 2], [lg[3], lg[4], 4, lg[5], 2]];
    const pick = [[pk[0] + 5, pk[1], 2, pk[2], 2], [pk[0] + 3, pk[3] < 0 ? pk[1] - 2 : pk[1] + pk[2] - 2, 8, 3, 0]];
  const parts=BODY.concat(legs, pick);

  ctx.save();
  ctx.translate(x + 10, y + 36);
  ctx.scale((session.player.facing > 0 ? 1 : -1) * sx, sy);
  ctx.translate(-10, -36);
  ctx.fillStyle=WALKER_INK;
  for (const [px, py, w, h] of parts) ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  for (const [px, py, w, h, k] of parts) {
    if (k === 0) continue;
    ctx.fillStyle=PAL[k];
    ctx.fillRect(px, py, w, h);
  }
  ctx.fillRect(11, 8, 2, 2); // the one eye, downwind of the brim
  ctx.restore();
}

/** Bare pack if the hands are empty, else the next block, in its own colours. */
function drawMini(ctx, session, x, y, facing) {
  const block=BLOCKS[session.selectedType];
  const mx=facing > 0 ? x - 3 : x + 13;
  ctx.fillStyle=block.body;
  ctx.fillRect(mx, y + 3, 10, 10);
  ctx.fillStyle=block.light;
  ctx.fillRect(mx, y + 3, 10, 3);
  ctx.fillStyle=block.dark;
  ctx.fillRect(mx, y + 11, 10, 2);
}

/** Three scarf segments, trailing behind the facing and leaning with the wind. */
function drawScarf(ctx, session, nx, ny, facing) {
  const lean=windLean(session);
  ctx.fillStyle=SCARF;
  for (let i=0; i < 3; i++) {
    ctx.fillRect(Math.round(nx - facing * (2 + i * 4) + lean * (2 + i * 3)), Math.round(ny - i * 2), 4, 3);
  }
}

/** The walker coming apart: eighteen ticks of its own colours, inside the freeze. */
function drawBurst(ctx, session, cx, cy) {
  const t=Math.min(1, (session.deathAge - PLUNGE_SECONDS) / (18 / 60));
  const d=4 + t * 26;
  for (let i=0; i < 12; i++) {
    const a=(i / 12) * Math.PI * 2;
    ctx.fillStyle=PAL[i % 3];
    const s=i % 3 === 0 ? 4 : 3;
    ctx.fillRect(Math.round(cx + Math.cos(a) * d - s / 2), Math.round(cy + Math.sin(a) * d - s / 2 - t * 6), s, s);
  }
}
