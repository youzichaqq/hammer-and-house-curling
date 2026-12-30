// Mouse and keyboard: aim, curl choice, charge-and-release delivery, sweeping.

import { DELIVERY, DIFFICULTIES, SHEET } from './config.js';
import { PHASE } from './game.js';
import { initAudio, playClick, setMuted, isMuted } from './audio.js';

export function attachInput(canvas, match, ui, toLogical) {
  const held = { charge: false };

  function pointerAim(event) {
    const p = toLogical(event);
    ui.mouse = p;
    if (match.phase === PHASE.AIM || match.phase === PHASE.CHARGE) {
      const deg = (Math.atan2(p.y - SHEET.centerY, Math.max(120, p.x - SHEET.releaseX)) * 180) / Math.PI;
      match.aimDeg = clamp(deg, -DELIVERY.maxAimDeg, DELIVERY.maxAimDeg);
    }
  }

  function press(event) {
    initAudio();
    const p = toLogical(event);
    if (match.showHelp) { match.showHelp = false; return; }
    if (match.phase === PHASE.TITLE) {
      const hit = (ui.titleButtons || []).find(
        (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
      );
      if (hit) {
        playClick();
        if (hit.action === 'difficulty') match.difficulty = DIFFICULTIES[hit.index];
        if (hit.action === 'ends') match.endsTotal = hit.index;
        return;
      }
      startMatch(match);
      return;
    }
    if (match.phase === PHASE.END_SCORE) { match.continueAfterEnd(); return; }
    if (match.phase === PHASE.MATCH_END) { match.resetMatch(); match.phase = PHASE.TITLE; return; }
    if (match.phase === PHASE.AIM) {
      match.phase = PHASE.CHARGE;
      match.charge = 0;
      held.charge = true;
    } else if (match.phase === PHASE.SLIDING) {
      match.sweeping = true;
    }
  }

  function release() {
    if (match.phase === PHASE.CHARGE && held.charge) {
      held.charge = false;
      match.deliverPlayer(match.charge);
    }
    if (match.phase === PHASE.SLIDING && match.activeStone && match.activeStone.team === 0) {
      match.sweeping = false;
    }
  }

  canvas.addEventListener('pointermove', pointerAim);
  canvas.addEventListener('pointerdown', press);
  window.addEventListener('pointerup', release);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    initAudio();
    const key = event.key.toLowerCase();
    if (key === 'h') { match.showHelp = !match.showHelp; return; }
    if (key === 'm') { setMuted(!isMuted()); match.say(isMuted() ? 'Sound off' : 'Sound on', 1.4); return; }
    if (key === 'r') { match.resetMatch(); match.phase = PHASE.TITLE; return; }
    if (key === 'a' || key === 'q') match.curlDir = -1;
    if (key === 'd' || key === 'e') match.curlDir = 1;
    if (key === 'arrowup') match.aimDeg = clamp(match.aimDeg - 0.22, -DELIVERY.maxAimDeg, DELIVERY.maxAimDeg);
    if (key === 'arrowdown') match.aimDeg = clamp(match.aimDeg + 0.22, -DELIVERY.maxAimDeg, DELIVERY.maxAimDeg);
    if (key === ' ') {
      event.preventDefault();
      press({ clientX: 0, clientY: 0, logical: { x: -10, y: -10 } });
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === ' ') release();
  });

  return held;
}

export function startMatch(match) {
  match.resetMatch();
  match.say(`End 1 — you hold the hammer. ${match.difficulty.label} rival to beat.`, 3);
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
