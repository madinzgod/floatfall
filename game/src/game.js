// FLOATFALL — the running game.
//
// Owns the canvas, the clock, the keyboard, the mouse and the sound: one fixed
// step of the session per frame, one draw, and the optional
// ?shot=start|play|end|win&seed=N scene staging that lets a screenshot be
// rebuilt exactly. All the rules live in session.js; this file only listens.

import { VIEW_H, VIEW_W } from './world.js';
import { Session } from './session.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { drawScreen } from './screens.js';
import { Sound } from './audio.js';

const STEP = 1 / 60;

export function startGame(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') ?? '', 10);
  const session = new Session(Number.isFinite(seed) ? seed : 7);
  const sound = new Sound();

  if (shot !== null) {
    session.still = true;
    stageShot(shot, session);
    render(ctx, session);
    window.__shotReady = true;
    window.__session = session;
    return { session };
  }

  wireInput(canvas, session, sound);
  let last = 0;
  const frame = (now) => {
    const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    session.tick(dt);
    playEvents(session, sound);
    render(ctx, session);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);

  window.__session = session;
  return { session };
}

function render(ctx, session) {
  drawScene(ctx, session);
  drawHud(ctx, session);
  drawScreen(ctx, session);
}

function playEvents(session, sound) {
  for (const event of session.drainEvents()) {
    switch (event.type) {
      case 'mineTick':
        sound.mine(event.hard, event.stage);
        break;
      case 'place':
        sound.place();
        break;
      case 'pin':
        sound.pin();
        break;
      case 'jump':
        sound.jump();
        break;
      case 'land':
        sound.land();
        break;
      case 'shard':
        sound.shard();
        break;
      case 'deposit':
        sound.deposit(event.index);
        break;
      case 'tide':
        sound.swell(event.rising);
        break;
      case 'death':
        sound.death();
        break;
      case 'win':
        sound.win();
        break;
      case 'lose':
        sound.lose();
        break;
      default:
        break;
    }
  }
}

function wireInput(canvas, session, sound) {
  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  const mapPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const ox = rect.left + (rect.width - VIEW_W * scale) / 2;
    const oy = rect.top + (rect.height - VIEW_H * scale) / 2;
    const x = (event.clientX - ox) / scale;
    const y = (event.clientY - oy) / scale;
    const inside = x >= 0 && x <= VIEW_W && y >= 0 && y <= VIEW_H;
    session.setPointer(x, y, inside);
  };

  canvas.addEventListener('pointermove', mapPointer);
  canvas.addEventListener('pointerleave', () => {
    session.pointer.inside = false;
    session.input.mine = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('pointerdown', (event) => {
    mapPointer(event);
    if (session.screen !== 'play') return;
    if (event.button === 2) {
      session.placeSelected();
    } else if (event.button === 0) {
      session.input.mine = true;
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) session.input.mine = false;
  });

  const setMove = (code, down) => {
    if (code === 'ArrowLeft' || code === 'KeyA') session.input.left = down;
    if (code === 'ArrowRight' || code === 'KeyD') session.input.right = down;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      if (down && !session.input.jumpHeld) session.input.jumpPressed = true;
      session.input.jumpHeld = down;
    }
  };

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (event.repeat) {
      setMove(event.code, true);
      return;
    }

    switch (event.code) {
      case 'Space':
      case 'Enter':
        if (session.screen === 'title' || session.screen === 'howto' || session.screen === 'credits') session.start();
        else if (session.screen === 'paused') session.togglePause();
        break;
      case 'KeyP':
      case 'Escape':
        if (session.screen === 'play' || session.screen === 'paused') session.togglePause();
        else if (session.screen === 'howto' || session.screen === 'credits') session.back();
        break;
      case 'KeyR':
        if (session.screen !== 'title' && session.screen !== 'howto' && session.screen !== 'credits') {
          session.restart();
          session.screen = 'play';
        }
        break;
      case 'KeyH':
        if (session.screen === 'howto') session.back();
        else session.openHowto();
        break;
      case 'KeyC':
        if (session.screen === 'credits') session.back();
        else session.openCredits();
        break;
      case 'KeyM':
        session.muted = sound.toggleMute();
        session.emit({ type: 'mute' });
        break;
      case 'KeyN':
        if (session.playing) session.tide.skip();
        break;
      case 'KeyF':
        if (session.playing) session.placePin();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'Digit5': {
        const index = Number.parseInt(event.code.slice(5), 10) - 1;
        const type = session.typesCarried[index];
        if (type !== undefined) session.selectType(type);
        break;
      }
      default:
        break;
    }
    setMove(event.code, true);
  });

  window.addEventListener('keyup', (event) => setMove(event.code, false));
  window.addEventListener('blur', () => {
    session.input.left = false;
    session.input.right = false;
    session.input.jumpHeld = false;
    session.input.mine = false;
  });
}

/**
 * Stage a scene for a screenshot: `start` is the title card with the thesis block
 * mid-fall, `play` a few seconds of mining, `end` the first Lifttide with loose
 * blocks climbing, `win` the finished Beacon.
 */
function stageShot(shot, session) {
  const advance = (seconds) => {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i++) session.tick(STEP);
  };

  if (shot === 'start') {
    advance(0.62);
    return;
  }

  if (shot === 'win' || shot === 'lose') {
    session.start();
    session.shardsSet = shot === 'win' ? 6 : 3;
    session.lives = shot === 'win' ? 3 : 0;
    session.playTime = 96;
    if (shot === 'win') session.particles.ring(session.beaconBase.x, session.beaconBase.y - 26, '#d8fbff', 10, 0.9);
    session.loseReason = 'three lives spent on the sky';
    session.screen = shot;
    return;
  }

  if (shot === 'howto' || shot === 'credits') {
    session.screen = shot;
    return;
  }

  if (shot === 'paused') {
    session.start();
    advance(6.2);
    session.shardsSet = 2;
    session.carriedShards = 1;
    session.inventory = [1, 1, 2, 3, 3, 5];
    session.selectedType = 3;
    session.pins = 2;
    session.lives = 2;
    session.screen = 'paused';
    return;
  }

  session.start();
  advance(0.4);

  if (shot === 'play') {
    advance(2.2);
    session.setPointer(7 * 24 + 12, 96 + 6 * 24 + 12, true);
    session.input.mine = true;
    advance(0.2);
    return;
  }

  if (shot === 'golden' || shot === 'blue') {
    advance(shot === 'golden' ? 34 - 6.2 : 34 - 2.7);
    return;
  }

  if (shot === 'turn') {
    // THE LOCK FRAME: night one, the Liftmide mid-climb, two islands' strata
    // separated by different amounts so the lift reads as one stepped diagonal.
    advance(34 + 7.4);
    session.shardsSet = 3;
    const top = [34, 20, 8];
    const next = [12, 6, 0];
    session.world.islands.forEach((island, k) => {
      for (let r = island.top; r <= island.top + 1; r++) {
        const lift = r === island.top ? top[k] : next[k];
        if (lift === 0) continue;
        for (let c = island.cx - island.half; c <= island.cx + island.half; c++) {
          const i = r * 32 + c;
          if (session.world.grid[i] !== 0) session.world.offset[i] = -lift;
        }
      }
    });
    const send = session.beaconBase;
    session.player.place(send.x - 74, send.y - 18);
    session.screen = 'play';
    session.hintTime = 99;
    return;
  }

  // `end` and anything else: run into the first Lifttide.
  advance(34 + 1.9);
  session.setPointer(14 * 24 + 12, 96 + 3 * 24 + 12, true);
}
