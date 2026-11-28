// FLOATFALL — the running game.
//
// Owns the canvas, the clock and the keyboard: one fixed-step simulation, one
// draw per frame, and the optional ?shot=start|play|end&seed=N scene staging that
// lets a screenshot be rebuilt exactly.

import { VIEW_H, VIEW_W, createWorld } from './world.js';
import { DAY_SECONDS, Tide } from './tide.js';
import { drawScene } from './render.js';

const STEP = 1 / 60;

export function startGame(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') ?? '', 10);
  const world = createWorld(Number.isFinite(seed) ? seed : 7);
  const tide = new Tide(world);
  const view = { started: false, paused: false, title: true, time: 0 };

  if (shot !== null) {
    stageShot(shot, tide, view);
    drawScene(ctx, { world, tide, view });
    window.__shotReady = true;
    return { world, tide, view };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      if (view.title) {
        view.title = false;
        view.started = true;
        view.time = 0;
      }
    } else if (event.code === 'KeyP' && view.started) {
      view.paused = !view.paused;
    } else if (event.code === 'KeyN' && view.started) {
      tide.skip();
    }
  });

  let last = 0;
  let carry = 0;
  const frame = (now) => {
    const dt = last === 0 ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;

    if (view.started && !view.paused) {
      carry += dt;
      while (carry >= STEP) {
        tide.update(STEP);
        view.time += STEP;
        carry -= STEP;
      }
    } else {
      view.time += dt * 0.25; // the title screen keeps the sky breathing
    }

    drawScene(ctx, { world, tide, view });
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);

  return { world, tide, view };
}

/**
 * Stage a scene for a screenshot: `start` is the title card, `play` a few seconds
 * into the first day with the crumbs still coming down, `end` a few seconds into
 * the Lifttide with loose blocks climbing.
 */
function stageShot(shot, tide, view) {
  view.started = true;
  if (shot === 'start') {
    view.title = true;
    return;
  }
  view.title = false;
  const seconds = shot === 'end' ? DAY_SECONDS + 1.3 : 0.9;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    tide.update(STEP);
    view.time += STEP;
  }
}
