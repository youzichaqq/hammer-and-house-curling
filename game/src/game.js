// Match flow: ends, turns, hammer, the five-rock guard rule, hog-line rule
// and scoring. Rendering and input live elsewhere; this file owns the rules.

import { DELIVERY, DIFFICULTIES, MATCH, PHYSICS, SHEET } from './config.js';
import { chooseShot, countPoints } from './ai.js';
import {
  anyMoving, applySheetBounds, cloneStones, inGuardZone, makeStone, simulateShot, stepStones,
} from './physics.js';

export const PHASE = {
  TITLE: 'title',
  AIM: 'aim', // player choosing line and curl
  CHARGE: 'charge', // player holding to set the weight
  SLIDING: 'sliding', // a stone is on its way; sweeping may happen
  AI_THINK: 'ai-think',
  END_SCORE: 'end-score',
  MATCH_END: 'match-end',
};

export class CurlingMatch {
  constructor() {
    this.difficulty = DIFFICULTIES[1];
    this.endsTotal = MATCH.defaultEnds;
    this.resetMatch();
    this.phase = PHASE.TITLE;
    this.showHelp = false;
    this.message = '';
    this.messageUntil = 0;
    this.events = []; // sound cues drained by main each frame
  }

  resetMatch() {
    this.end = 1;
    this.scores = [0, 0];
    this.endScores = []; // per-end [you, rival] for the scoreboard strip
    this.hammer = 0; // team with last stone; you start with it
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.delivered = [0, 0];
    this.turn = 1 - this.hammer; // the team without hammer throws first
    this.activeStone = null;
    this.sweeping = false;
    this.brushTrail = []; // swept paths, drawn as polished streaks on the ice
    this.lastShotLabel = '';
    this.endResult = null;
    this.phase = this.turn === 0 ? PHASE.AIM : PHASE.AI_THINK;
    this.aiTimer = 1.1;
    this.aimDeg = 0;
    this.curlDir = 1;
    this.charge = 0;
  }

  stonesLeft(team) {
    return MATCH.stonesPerTeam - this.delivered[team];
  }

  totalDelivered() {
    return this.delivered[0] + this.delivered[1];
  }

  say(text, seconds = 2.6) {
    this.message = text;
    this.messageUntil = performance.now() / 1000 + seconds;
  }

  /** Player releases the charge: deliver with the chosen line, curl, weight. */
  deliverPlayer(charge01) {
    const speed = DELIVERY.minSpeed + charge01 * (DELIVERY.maxSpeed - DELIVERY.minSpeed);
    this.deliver(0, this.aimDeg, speed, this.curlDir, 'Your shot');
  }

  deliver(team, aimDeg, speed, curlDir, label) {
    // Snapshot for the five-rock rule before anything moves.
    this.snapshot = cloneStones(this.stones);
    this.guardsBefore = this.stones
      .filter((s) => s.inPlay && s.team !== team && inGuardZone(s))
      .map((s) => s.id);
    const rad = (aimDeg * Math.PI) / 180;
    const stone = makeStone(team, SHEET.releaseX, SHEET.centerY);
    stone.vx = Math.cos(rad) * speed;
    stone.vy = Math.sin(rad) * speed;
    stone.spin = curlDir * PHYSICS.spinRate;
    stone.moving = true;
    stone.delivered = true;
    this.stones.push(stone);
    this.activeStone = stone;
    this.delivered[team]++;
    this.lastShotLabel = label;
    this.sweeping = false;
    this.phase = PHASE.SLIDING;
    this.trailForStone = [];
  }

  /** Predicted path and stopping point for the player's current aim. */
  preview(charge01) {
    const speed = DELIVERY.minSpeed + charge01 * (DELIVERY.maxSpeed - DELIVERY.minSpeed);
    return simulateShot(this.stones, 0, this.aimDeg, speed, this.curlDir);
  }

  weightLabel(charge01) {
    const { shot } = this.preview(charge01);
    if (!shot.inPlay) return 'Through the house — takeout weight';
    if (shot.x + SHEET.stoneR <= SHEET.hogX) return 'Hogged — too light';
    if (shot.x < SHEET.teeX - SHEET.houseR) return 'Guard weight';
    if (shot.x < SHEET.teeX - 26) return 'Top of the house';
    if (shot.x <= SHEET.teeX + 30) return 'Tee weight — draw';
    return 'Back of the house';
  }

  update(dt) {
    if (this.phase === PHASE.AI_THINK) {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        const shot = chooseShot(this.stones, 1, this.difficulty, {
          stonesLeft: this.stonesLeft(1),
          hammer: this.hammer === 1,
          end: this.end,
          endsTotal: this.endsTotal,
          scoreDiff: this.scores[1] - this.scores[0],
        });
        this.deliver(1, shot.aimDeg, shot.speed, shot.curlDir, `Rival: ${shot.label}`);
        this.say(`Rival plays: ${shot.label}`, 2.2);
      }
      return;
    }
    if (this.phase !== PHASE.SLIDING) return;

    // The rival sweeps its own stone when the shot needs the extra run.
    if (this.activeStone && this.activeStone.team === 1 && this.activeStone.moving) {
      const speed = Math.hypot(this.activeStone.vx, this.activeStone.vy);
      this.sweeping = speed > 90 && speed < 300 && Math.random() < this.difficulty.sweepSkill;
    }

    const sweepingId = this.sweeping && this.activeStone ? this.activeStone.id : -1;
    const events = stepStones(this.stones, dt, sweepingId);
    this.events.push(...events);
    applySheetBounds(this.stones);

    if (this.sweeping && this.activeStone && this.activeStone.moving) {
      this.trailForStone.push({ x: this.activeStone.x, y: this.activeStone.y, a: 0.55 });
      if (this.trailForStone.length % 14 === 0) this.events.push({ type: 'swish' });
    }

    if (!anyMoving(this.stones)) this.finishShot();
  }

  finishShot() {
    const stone = this.activeStone;
    if (this.trailForStone && this.trailForStone.length > 2) {
      this.brushTrail.push(this.trailForStone);
    }
    this.trailForStone = [];
    this.sweeping = false;

    // Hog-line rule: a stone that stops short without touching another is out.
    if (stone && stone.inPlay && !stone.touchedStone && stone.x + SHEET.stoneR <= SHEET.hogX) {
      stone.inPlay = false;
      this.say('Hogged! The stone never crossed the hog line.', 2.8);
    }

    // Five-rock rule: early guards may not be removed by the opponent.
    if (this.totalDelivered() <= MATCH.guardRuleStones && this.guardsBefore.length > 0) {
      const removedGuard = this.guardsBefore.some((id) => {
        const now = this.stones.find((s) => s.id === id);
        return now && !now.inPlay;
      });
      if (removedGuard) {
        const deliveredTeam = stone.team;
        this.stones = this.snapshot;
        this.say('Five-rock rule! The guard is replaced, the shooter is removed.', 3.4);
        this.activeStone = null;
        this.nextTurn(deliveredTeam);
        return;
      }
    }

    this.activeStone = null;
    this.nextTurn(stone ? stone.team : this.turn);
  }

  nextTurn(justThrew) {
    if (this.delivered[0] >= MATCH.stonesPerTeam && this.delivered[1] >= MATCH.stonesPerTeam) {
      this.scoreEnd();
      return;
    }
    this.turn = 1 - justThrew;
    if (this.turn === 0) {
      this.phase = PHASE.AIM;
      this.aimDeg = 0;
      this.charge = 0;
    } else {
      this.phase = PHASE.AI_THINK;
      this.aiTimer = 1.15;
    }
  }

  scoreEnd() {
    const result = countPoints(this.stones);
    this.endResult = result;
    const row = [0, 0];
    if (result.team !== -1) {
      this.scores[result.team] += result.points;
      row[result.team] = result.points;
      // Scoring team gives up the hammer; a blank end keeps it where it is.
      this.hammer = 1 - result.team;
    }
    this.endScores.push(row);
    this.phase = PHASE.END_SCORE;
    this.events.push({ type: 'score', good: result.team === 0 });
  }

  /** Advance after the end-score banner: next end, extra end, or match end. */
  continueAfterEnd() {
    const tied = this.scores[0] === this.scores[1];
    if (this.end < this.endsTotal || tied) {
      this.end++;
      this.startEnd();
      this.say(tied && this.end > this.endsTotal ? 'Tied! Extra end — winner takes it.' : `End ${this.end}`, 2.4);
    } else {
      this.phase = PHASE.MATCH_END;
    }
  }

  get matchWinner() {
    if (this.scores[0] === this.scores[1]) return -1;
    return this.scores[0] > this.scores[1] ? 0 : 1;
  }
}
