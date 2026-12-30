// Stone physics: sliding friction, rotation curl, sweeping and collisions.
// Pure functions over plain stone objects so the AI can simulate shots with them.

import { PHYSICS, SHEET } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    angle: Math.random() * Math.PI * 2, // handle orientation, for drawing
    spin: 0, // signed rotation: + curls one way, - the other
    moving: false,
    inPlay: true,
    touchedStone: false, // for the hog-line rule
    delivered: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving);
}

/**
 * Advance every stone by dt seconds. `sweepingId` is the stone being swept
 * (less friction, straighter line) or -1. Returns collision events for sound.
 */
export function stepStones(stones, dt, sweepingId = -1) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (!s.inPlay || !s.moving) continue;
      const speed = speedOf(s);
      if (speed <= PHYSICS.stopSpeed) {
        s.vx = 0; s.vy = 0; s.moving = false;
        continue;
      }
      const swept = s.id === sweepingId;
      const friction = swept ? PHYSICS.sweptFriction : PHYSICS.friction;
      // Curl grows as the stone slows: the handle bites late in the slide.
      if (s.spin !== 0) {
        const bite = Math.min(1.7, Math.max(0.3, 190 / speed));
        const lat = PHYSICS.curl * bite * (swept ? PHYSICS.sweptCurlScale : 1);
        const px = -s.vy / speed;
        const py = s.vx / speed;
        s.vx += px * lat * Math.sign(s.spin) * h;
        s.vy += py * lat * Math.sign(s.spin) * h;
      }
      const slowed = Math.max(0, speed - friction * h);
      const scale = slowed / speed;
      s.vx *= scale;
      s.vy *= scale;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * (0.4 + speed / 320);
      if (slowed <= PHYSICS.stopSpeed) {
        s.vx = 0; s.vy = 0; s.moving = false;
      }
    }
    collide(stones, events);
  }
  return events;
}

function collide(stones, events) {
  const minDist = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal masses: exchange the normal component of velocity, with loss.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + PHYSICS.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the striker's rotation.
      b.spin += a.spin * 0.18;
      a.spin *= 0.82;
      a.moving = speedOf(a) > PHYSICS.stopSpeed;
      b.moving = speedOf(b) > PHYSICS.stopSpeed;
      a.touchedStone = true;
      b.touchedStone = true;
      events.push({ type: 'clack', strength: Math.min(1, rel / 260), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

/** Remove stones that have left the sheet: side lines and the back line. */
export function applySheetBounds(stones) {
  const removed = [];
  for (const s of stones) {
    if (!s.inPlay) continue;
    const outSide = s.y < SHEET.top + 6 || s.y > SHEET.bottom - 6;
    const outBack = s.x - SHEET.stoneR > SHEET.backX;
    if (outSide || outBack) {
      s.inPlay = false;
      s.moving = false;
      s.vx = 0; s.vy = 0;
      removed.push(s);
    }
  }
  return removed;
}

/** Distance from a stone's centre to the tee. */
export function distToTee(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centerY);
}

/** A stone counts in the house when any part of it touches the outer ring. */
export function inHouse(s) {
  return s.inPlay && distToTee(s) <= SHEET.houseR + SHEET.stoneR;
}

/** In the free guard zone: between hog line and house, not in the house. */
export function inGuardZone(s) {
  return s.inPlay && !inHouse(s) && s.x + SHEET.stoneR > SHEET.hogX && s.x < SHEET.teeX;
}

/**
 * Simulate a delivery on a clone of the board and return where every stone
 * ends up. Used for the player's predicted path and the AI's shot search.
 */
export function simulateShot(stones, team, aimDeg, speed, curlDir, sweep = false) {
  const board = cloneStones(stones);
  const rad = (aimDeg * Math.PI) / 180;
  const shot = makeStone(team, SHEET.releaseX, SHEET.centerY);
  shot.vx = Math.cos(rad) * speed;
  shot.vy = Math.sin(rad) * speed;
  shot.spin = curlDir * PHYSICS.spinRate;
  shot.moving = true;
  shot.delivered = true;
  board.push(shot);
  const path = [{ x: shot.x, y: shot.y }];
  let t = 0;
  while (anyMoving(board) && t < 14) {
    stepStones(board, 1 / 60, sweep ? shot.id : -1);
    applySheetBounds(board);
    t += 1 / 60;
    if (path.length < 220) path.push({ x: shot.x, y: shot.y });
  }
  return { board, shot, path };
}

/** Speed needed to stop near a target x on an empty sheet, unswept. */
export function speedToReach(targetX) {
  const d = Math.max(10, targetX - SHEET.releaseX);
  return Math.sqrt(2 * PHYSICS.friction * d);
}
