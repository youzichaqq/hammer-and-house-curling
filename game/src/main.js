// Boot and main loop for Hammer & House: canvas scaling, fixed-step updates,
// sound cues from match events, and the ?shot= screenshot scenes.

import { DELIVERY, VIEW } from './config.js';
import { CurlingMatch, PHASE } from './game.js';
import { attachInput } from './input.js';
import { drawGame } from './render.js';
import { applyShotScene } from './shots.js';
import { playClack, playScore, playSwish, setRumble } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const match = new CurlingMatch();
const ui = { time: 0, previewCharge: 0.52, mouse: { x: 0, y: 0 }, titleButtons: [] };

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShotScene(match, ui, shotName);

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * devicePixelRatio);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
}
window.addEventListener('resize', resize);
resize();

function toLogical(event) {
  if (event.logical) return event.logical;
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

attachInput(canvas, match, ui, toLogical);

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;

  if (match.phase === PHASE.CHARGE && !shotName) {
    match.charge = Math.min(1, match.charge + dt / DELIVERY.chargeSeconds);
  }

  accumulator += dt;
  while (accumulator >= STEP) {
    if (!shotName) match.update(STEP);
    accumulator -= STEP;
  }

  // Drain sound cues the rules produced this frame.
  for (const event of match.events.splice(0)) {
    if (event.type === 'clack') playClack(event.strength);
    else if (event.type === 'swish') playSwish();
    else if (event.type === 'score') playScore(event.good);
  }
  const sliding = match.activeStone && match.activeStone.moving
    ? Math.hypot(match.activeStone.vx, match.activeStone.vy)
    : 0;
  setRumble(sliding);

  const scale = canvas.width / VIEW.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawGame(ctx, match, ui);

  status.textContent = `End ${match.end}, score you ${match.scores[0]}, rival ${match.scores[1]}.`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
