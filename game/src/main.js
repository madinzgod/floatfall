// FLOATFALL — boot. One canvas, one game.

import { startGame } from './game.js';

const canvas = document.getElementById('game');
if (canvas instanceof HTMLCanvasElement) startGame(canvas);
