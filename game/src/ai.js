// The rival skip: it imagines candidate shots, simulates each one with the
// real physics, scores the board that results, and plays the best it finds.
// Difficulty widens the execution error, not the thinking.

import { SHEET } from './config.js';
import { distToTee, inGuardZone, inHouse, simulateShot, speedToReach } from './physics.js';

/** Score a finished board from `team`'s point of view. Higher is better. */
export function evaluateBoard(stones, team) {
  const mine = stones.filter((s) => s.inPlay && s.team === team);
  const theirs = stones.filter((s) => s.inPlay && s.team !== team);
  let score = 0;

  // Points if the end stopped right now dominate everything else.
  const counting = countPoints(stones);
  if (counting.team === team) score += counting.points * 46;
  else if (counting.team !== -1) score -= counting.points * 46;

  for (const s of mine) score += stoneValue(s, theirs);
  for (const s of theirs) score -= stoneValue(s, mine);
  return score;
}

function stoneValue(s, opponents) {
  const d = distToTee(s);
  if (inHouse(s)) {
    // Shot stone and buried stones are gold; edge stones are fragile.
    let v = 26 - d / 9;
    const covered = opponents.some((o) => Math.abs(o.y - s.y) < 34 && o.x < s.x && s.x - o.x < 260);
    if (covered) v += 5;
    return v;
  }
  if (inGuardZone(s)) {
    // A centre guard protects the house; a corner guard sets up a draw.
    const centre = 1 - Math.min(1, Math.abs(s.y - SHEET.centerY) / 150);
    return 4 + centre * 7;
  }
  return 0.4;
}

/** Who is counting, and for how many, on this board right now. */
export function countPoints(stones) {
  const inPlay = stones.filter((s) => inHouse(s));
  if (inPlay.length === 0) return { team: -1, points: 0, scoring: [] };
  const sorted = [...inPlay].sort((a, b) => distToTee(a) - distToTee(b));
  const team = sorted[0].team;
  const bestOther = sorted.find((s) => s.team !== team);
  const limit = bestOther ? distToTee(bestOther) : Infinity;
  const scoring = sorted.filter((s) => s.team === team && distToTee(s) < limit);
  return { team, points: scoring.length, scoring };
}

/**
 * Choose a shot for `team`. context: { stonesLeft, hammer, end, endsTotal,
 * scoreDiff } — scoreDiff from this team's point of view.
 * Returns { aimDeg, speed, curlDir, kind, label }.
 */
export function chooseShot(stones, team, difficulty, context) {
  const candidates = [];
  const add = (aimDeg, speed, curlDir, kind, label) =>
    candidates.push({ aimDeg, speed, curlDir, kind, label });

  const aimAt = (x, y) => (Math.atan2(y - SHEET.centerY, x - SHEET.releaseX) * 180) / Math.PI;
  // Curl bends the stone sideways, so aim off-line to finish on the target.
  const curlOffsetDeg = (curlDir, speed) => curlDir * (speed > 420 ? 0.55 : 1.9);

  // Draws: to the button, behind cover, and to either side of the house.
  const drawSpots = [
    [SHEET.teeX, SHEET.centerY, 'Draw to the button'],
    [SHEET.teeX + 34, SHEET.centerY - 30, 'Draw behind cover'],
    [SHEET.teeX + 30, SHEET.centerY + 36, 'Draw to the wing'],
    [SHEET.teeX - 52, SHEET.centerY, 'Draw to the top of the house'],
    [SHEET.teeX - 20, SHEET.centerY - 62, 'Corner draw'],
    [SHEET.teeX - 16, SHEET.centerY + 66, 'Corner draw'],
  ];
  for (const [x, y, label] of drawSpots) {
    for (const curlDir of [1, -1]) {
      add(aimAt(x, y) - curlOffsetDeg(curlDir, 320), speedToReach(x) * 1.01, curlDir, 'draw', label);
    }
  }

  // Guards: centre and corner, protecting a lead or setting up a steal.
  const guardSpots = [
    [SHEET.hogX + 120, SHEET.centerY, 'Centre guard'],
    [SHEET.hogX + 96, SHEET.centerY - 74, 'Corner guard'],
    [SHEET.hogX + 96, SHEET.centerY + 74, 'Corner guard'],
    [SHEET.teeX - 168, SHEET.centerY, 'Tight guard'],
  ];
  for (const [x, y, label] of guardSpots) {
    for (const curlDir of [1, -1]) {
      add(aimAt(x, y) - curlOffsetDeg(curlDir, 260), speedToReach(x), curlDir, 'guard', label);
    }
  }

  // Takeouts and peels on every opponent stone that matters, plus freezes.
  const opponents = stones.filter((s) => s.inPlay && s.team !== team && (inHouse(s) || inGuardZone(s)));
  for (const target of opponents) {
    for (const curlDir of [1, -1]) {
      const aim = aimAt(target.x, target.y) - curlOffsetDeg(curlDir, 500);
      add(aim, 505, curlDir, 'takeout', inHouse(target) ? 'Takeout' : 'Peel the guard');
      add(aim, 440, curlDir, 'hit', 'Hit and stay');
    }
    // Freeze: come to rest touching the front of their stone.
    const freezeX = target.x - SHEET.stoneR * 2 - 2;
    add(aimAt(freezeX, target.y) - curlOffsetDeg(1, 320), speedToReach(freezeX), 1, 'freeze', 'Freeze to it');
    add(aimAt(freezeX, target.y) - curlOffsetDeg(-1, 320), speedToReach(freezeX), -1, 'freeze', 'Freeze to it');
  }

  // Raise one of our own guards into the house.
  const ownGuards = stones.filter((s) => s.inPlay && s.team === team && inGuardZone(s));
  for (const guard of ownGuards) {
    add(aimAt(guard.x, guard.y), 415, 1, 'raise', 'Raise the guard');
    add(aimAt(guard.x, guard.y), 415, -1, 'raise', 'Raise the guard');
  }

  let best = null;
  for (const c of candidates) {
    const { board } = simulateShot(stones, team, c.aimDeg, c.speed, c.curlDir);
    let value = evaluateBoard(board, team);
    // Late in the match, protecting a lead beats chasing style points.
    if (context.end >= context.endsTotal - 1 && context.scoreDiff > 0 && c.kind === 'guard') value += 6;
    if (context.hammer && context.stonesLeft <= 1 && c.kind === 'draw') value += 4;
    if (!best || value > best.value) best = { ...c, value };
  }

  // Execution error by difficulty: the plan is sound, the hand may wobble.
  const aimErr = (Math.random() * 2 - 1) * difficulty.aimErrorDeg;
  const weightErr = 1 + (Math.random() * 2 - 1) * difficulty.weightError;
  return {
    aimDeg: best.aimDeg + aimErr,
    speed: best.speed * weightErr,
    curlDir: best.curlDir,
    kind: best.kind,
    label: best.label,
  };
}
