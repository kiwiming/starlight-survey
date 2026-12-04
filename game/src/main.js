// Boot and main loop for Starlight Survey: size the canvas, read the
// ?shot= and ?seed= query, run the world at a fixed step, and draw it.
// A ?shot= scene is staged once at load and then held still for the screenshot.

import { DEFAULT_SEED, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import {
  attachInput,
  createInput,
  endFrameInput,
  takeClick,
  wasPressed,
} from './input.js';
import { drawWorld } from './render.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { stageShot } from './shots.js';
import { createAudio, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? DEFAULT_SEED) || DEFAULT_SEED;
const shot = params.get('shot');

const world = createWorld(seed);
const input = createInput();
const audio = createAudio();
attachInput(input, canvas);

let shotStaged = false;
if (shot) {
  const staged = stageShot(shot, world);
  shotStaged = true;
  status.textContent = `Starlight Survey — ${shot} scene, ${staged.surveys} worlds surveyed.`;
}

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const STEP = 1 / 60;
let lastTime = performance.now();
let accumulated = 0;
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (!shotStaged) {
    // Start from the title; restart from the end screens.
    if (world.screen === 'title' && (wasPressed(input, 'start') || takeClick(input))) {
      unlockAudio(audio);
      world.screen = 'flying';
      status.textContent = 'Starlight Survey — flying. Scan worlds, bank 220 survey data.';
    }
    if ((world.screen === 'victory' || world.screen === 'gameover') && wasPressed(input, 'restart')) {
      resetWorld(world);
      world.screen = 'flying';
    }
    if (wasPressed(input, 'mute')) audio.muted = !audio.muted;

    accumulated += dt;
    while (accumulated >= STEP) {
      stepWorld(world, input, STEP, audio);
      accumulated -= STEP;
    }
  }

  drawWorld(ctx, world, elapsed);
  endFrameInput(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
