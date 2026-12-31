// Screenshot scenes behind ?shot=cover|aim|sweep|score. Each one builds a real
// mid-match position with the game's own rules and physics, so the frame is
// exactly what playing looks like: house, both teams' stones, a brush trail,
// and the end, hammer and score on the board.

import { SHEET } from './config.js';
import { PHASE } from './game.js';
import { makeStone, speedToReach, stepStones, applySheetBounds, anyMoving } from './physics.js';

function place(match, team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.delivered = true;
  match.stones.push(s);
  return s;
}

/** A believable end in progress: guards up, stones in the house, trail laid. */
function buildPosition(match) {
  match.end = 4;
  match.endsTotal = 8;
  match.scores = [4, 3];
  match.endScores = [[2, 0], [0, 2], [2, 1]];
  match.hammer = 0;
  match.stones = [];
  match.delivered = [5, 5];
  match.turn = 0;
  // Guards and house stones for both teams.
  place(match, 1, SHEET.hogX + 118, SHEET.centerY - 8, 1.9); // rival centre guard
  place(match, 0, SHEET.hogX + 150, SHEET.centerY + 78, 0.4); // your corner guard
  place(match, 1, SHEET.teeX - 58, SHEET.centerY - 44, 2.6); // rival in the house
  place(match, 0, SHEET.teeX + 18, SHEET.centerY + 22, 1.1); // yours, shot stone
  place(match, 1, SHEET.teeX + 58, SHEET.centerY - 52, 0.2);
  place(match, 0, SHEET.teeX - 30, SHEET.centerY + 48, 2.9); // yours, second counter
  place(match, 1, SHEET.teeX + 6, SHEET.centerY - 88, 1.5);
  place(match, 0, SHEET.teeX + 86, SHEET.centerY + 40, 0.8);
  // A swept path from the last delivery, still polished on the ice.
  match.brushTrail = [sweptPath(SHEET.hogX + 60, SHEET.centerY + 96, SHEET.teeX - 70, SHEET.centerY + 62)];
  // Worn tracks from the stones already delivered this end.
  match.stoneTracks = [
    sweptPath(SHEET.releaseX, SHEET.centerY, SHEET.hogX + 118, SHEET.centerY - 8),
    sweptPath(SHEET.releaseX, SHEET.centerY, SHEET.hogX + 150, SHEET.centerY + 78),
    sweptPath(SHEET.releaseX, SHEET.centerY, SHEET.teeX + 18, SHEET.centerY + 22),
    sweptPath(SHEET.releaseX, SHEET.centerY, SHEET.teeX - 30, SHEET.centerY + 48),
  ];
  match.particles = [];
  match.message = '';
  match.messageUntil = 0;
}

function sweptPath(x1, y1, x2, y2) {
  const points = [];
  for (let i = 0; i <= 46; i++) {
    const t = i / 46;
    const bend = Math.sin(t * Math.PI) * 26;
    points.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t - bend, a: 0.55 });
  }
  return points;
}

export function applyShotScene(match, ui, name) {
  buildPosition(match);
  if (name === 'cover') {
    // Your turn to throw, aim line bending in behind the guard.
    match.phase = PHASE.AIM;
    match.aimDeg = 3.4;
    match.curlDir = -1;
    ui.previewCharge = 0.42;
    match.say('End 4 — draw behind the guard for two', 60);
  } else if (name === 'aim') {
    match.phase = PHASE.CHARGE;
    match.aimDeg = -0.5;
    match.curlDir = 1;
    match.charge = 0.8;
    ui.previewCharge = 0.8;
  } else if (name === 'sweep') {
    // A stone mid-slide being swept hard toward the house.
    match.phase = PHASE.SLIDING;
    match.delivered = [6, 5];
    const stone = place(match, 0, SHEET.hogX + 30, SHEET.centerY + 84, 0.9);
    stone.vx = 240;
    stone.vy = -14;
    stone.spin = 0.9;
    stone.moving = true;
    match.activeStone = stone;
    match.sweeping = true;
    match.trailForStone = sweptPath(SHEET.releaseX + 320, SHEET.centerY + 18, stone.x - 8, stone.y + 2);
    match.say('Sweep it home!', 60);
  } else if (name === 'score') {
    // End finished: your two count, hammer passes to the rival.
    match.delivered = [8, 8];
    match.scoreEnd(); // counts the board above: you take two, hammer passes
    match.phase = PHASE.END_SCORE;
  }
  return match;
}

/** Sanity helper used while developing: simulate one draw and report rest. */
export function debugDraw() {
  const stones = [];
  const s = makeStone(0, SHEET.releaseX, SHEET.centerY);
  s.vx = speedToReach(SHEET.teeX);
  s.spin = 0.9;
  s.moving = true;
  stones.push(s);
  let t = 0;
  while (anyMoving(stones) && t < 14) {
    stepStones(stones, 1 / 60, -1);
    applySheetBounds(stones);
    t += 1 / 60;
  }
  return { x: s.x, y: s.y, seconds: t };
}
