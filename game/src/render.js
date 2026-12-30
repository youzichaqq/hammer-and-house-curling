// All drawing: the rink from above, stones, brush trails, scoreboard and
// banners. Canvas 2D, logical 1280x720, scaled by main.js.

import { MATCH, PALETTE, SHEET, TEAMS, VIEW } from './config.js';
import { PHASE } from './game.js';
import { distToTee, inHouse } from './physics.js';

let icePattern = null;

function makeIcePattern() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = PALETTE.ice;
  g.fillRect(0, 0, 256, 256);
  // Pebbled ice: thousands of tiny frozen droplets catching the light.
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(160,195,215,0.35)';
    g.beginPath();
    g.arc(x, y, 0.7 + rand() * 1.1, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export function drawGame(ctx, match, ui) {
  if (!icePattern) icePattern = makeIcePattern();
  drawDeck(ctx);
  drawSheet(ctx, match);
  drawBrushTrails(ctx, match);
  if (match.phase === PHASE.AIM || match.phase === PHASE.CHARGE) drawAimGuide(ctx, match, ui);
  for (const stone of match.stones) if (stone.inPlay) drawStone(ctx, stone, match);
  if (match.phase === PHASE.SLIDING && match.sweeping && match.activeStone) {
    drawSweepers(ctx, match.activeStone, ui.time);
  }
  if (match.phase === PHASE.END_SCORE && match.endResult) drawScoringMarks(ctx, match);
  drawScoreboard(ctx, match);
  drawControlBar(ctx, match, ui);
  if (match.message && performance.now() / 1000 < match.messageUntil) {
    drawBanner(ctx, match.message, 152);
  }
  if (match.phase === PHASE.END_SCORE) drawEndBanner(ctx, match);
  if (match.phase === PHASE.MATCH_END) drawMatchBanner(ctx, match);
  if (match.phase === PHASE.TITLE) drawTitle(ctx, match, ui);
  if (match.showHelp) drawHelp(ctx);
}

function drawDeck(ctx) {
  ctx.fillStyle = PALETTE.deck;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Wooden decking planks around the sheet.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let y = 24; y < VIEW.height; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,190,90,0.05)';
  ctx.fillRect(0, 0, VIEW.width, 120);
}

function drawSheet(ctx, match) {
  const { left, right, top, bottom, centerY, teeX } = SHEET;
  // Boards framing the ice.
  ctx.fillStyle = PALETTE.board;
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 18);
  ctx.fill();
  ctx.fillStyle = '#5d4326';
  roundRect(ctx, left - 8, top - 8, right - left + 16, bottom - top + 16, 14);
  ctx.fill();

  // Ice with a soft sheen running down the sheet.
  const grad = ctx.createLinearGradient(left, top, right, bottom);
  grad.addColorStop(0, PALETTE.iceShade);
  grad.addColorStop(0.45, PALETTE.ice);
  grad.addColorStop(1, '#f4fafc');
  ctx.fillStyle = grad;
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fill();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(icePattern, 'repeat');
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.globalAlpha = 1;

  // The far house behind the hack, painted fainter.
  ctx.globalAlpha = 0.4;
  ring(ctx, SHEET.hackX, centerY, SHEET.houseR, PALETTE.ringOuter);
  ring(ctx, SHEET.hackX, centerY, SHEET.ring8R, PALETTE.ringMid);
  ring(ctx, SHEET.hackX, centerY, SHEET.ring4R, PALETTE.ringInner);
  ring(ctx, SHEET.hackX, centerY, SHEET.buttonR, PALETTE.ringMid);
  ctx.globalAlpha = 1;

  // House rings.
  ring(ctx, teeX, centerY, SHEET.houseR, PALETTE.ringOuter);
  ring(ctx, teeX, centerY, SHEET.ring8R, PALETTE.ringMid);
  ring(ctx, teeX, centerY, SHEET.ring4R, PALETTE.ringInner);
  ring(ctx, teeX, centerY, SHEET.buttonR, PALETTE.ringMid);
  ctx.fillStyle = PALETTE.ringInner;
  ctx.beginPath();
  ctx.arc(teeX, centerY, 4, 0, Math.PI * 2);
  ctx.fill();

  // Painted lines.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  line(ctx, left, centerY, right, centerY); // centre line
  line(ctx, teeX, top, teeX, bottom); // tee line
  ctx.strokeStyle = PALETTE.hogLine;
  ctx.lineWidth = 7;
  line(ctx, SHEET.hogX, top, SHEET.hogX, bottom); // hog line
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  line(ctx, SHEET.backX, top, SHEET.backX, bottom); // back line

  // The hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33424d';
  roundRect(ctx, SHEET.hackX - 26, centerY - 34, 16, 26, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, centerY + 8, 16, 26, 5); ctx.fill();
  ctx.fillStyle = 'rgba(51,66,77,0.55)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX - 18, centerY - 46);
  ctx.fillText('HOG LINE', SHEET.hogX, top + 22);
  ctx.fillText('HOUSE', teeX, top + 22);

  // Lantern dots along the boards give the rink its character.
  for (let x = left + 30; x < right; x += 92) {
    lantern(ctx, x, top - 11);
    lantern(ctx, x, bottom + 11);
  }
  ctx.restore();
  void match;
}

function lantern(ctx, x, y) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 16);
  glow.addColorStop(0, 'rgba(255,205,110,0.85)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function ring(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,50,70,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawBrushTrails(ctx, match) {
  ctx.lineCap = 'round';
  const trails = [...match.brushTrail];
  if (match.trailForStone && match.trailForStone.length > 2) trails.push(match.trailForStone);
  for (const trail of trails) {
    for (let i = 1; i < trail.length; i++) {
      const p = trail[i];
      // Two polished streaks where the brushes worked the ice.
      ctx.strokeStyle = `rgba(255,255,255,${0.22 * p.a + 0.05})`;
      ctx.lineWidth = 9;
      line(ctx, trail[i - 1].x, trail[i - 1].y - 15, p.x, p.y - 15);
      line(ctx, trail[i - 1].x, trail[i - 1].y + 15, p.x, p.y + 15);
      ctx.strokeStyle = `rgba(140,190,215,${0.16 * p.a + 0.03})`;
      ctx.lineWidth = 15;
      line(ctx, trail[i - 1].x, trail[i - 1].y, p.x, p.y);
    }
  }
}

function drawAimGuide(ctx, match, ui) {
  const charge = match.phase === PHASE.CHARGE ? match.charge : ui.previewCharge;
  const { path, shot } = match.preview(charge);
  // Dotted predicted line, bending with the curl.
  ctx.fillStyle = 'rgba(13,84,110,0.75)';
  for (let i = 4; i < path.length; i += 5) {
    const p = path[i];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Where the stone would come to rest at this weight.
  ctx.strokeStyle = TEAMS[0].handleDark;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(shot.x, shot.y, SHEET.stoneR + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // The stone in the hack, handle turned to show the chosen curl.
  const ready = {
    team: 0, x: SHEET.releaseX, y: SHEET.centerY,
    angle: match.curlDir > 0 ? -0.7 : 0.7, spin: match.curlDir,
  };
  drawStone(ctx, ready, match);
  // Curl arrow curving away from the stone.
  ctx.strokeStyle = TEAMS[0].handleDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  const dir = match.curlDir;
  ctx.arc(SHEET.releaseX + 52, SHEET.centerY + dir * 44, 44, dir > 0 ? -2.2 : 2.2, dir > 0 ? -0.7 : 0.7, dir < 0);
  ctx.stroke();
}

function drawStone(ctx, stone, match) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneR;
  // Shadow.
  ctx.fillStyle = 'rgba(25,55,75,0.28)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  // Granite body with a polished rim.
  const body = ctx.createRadialGradient(stone.x - 5, stone.y - 6, 3, stone.x, stone.y, r);
  body.addColorStop(0, '#f7f3ea');
  body.addColorStop(0.72, '#cfc8b8');
  body.addColorStop(1, '#9a927e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,64,50,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Speckles fixed to the stone so its rotation reads.
  ctx.fillStyle = 'rgba(90,84,70,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = stone.angle + i * 2.4;
    const d = 6 + (i % 3) * 3.4;
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coloured handle: a ring and a grip turned by the stone's angle.
  ctx.strokeStyle = team.handle;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -r * 0.62, -3.4, r * 1.24, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = team.glow;
  ctx.beginPath();
  ctx.arc(r * 0.62, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void match;
}

function drawSweepers(ctx, stone, time) {
  // Two brush heads working the ice just ahead of the stone.
  for (const side of [-1, 1]) {
    const wobble = Math.sin(time * 26 + side * 2) * 9;
    const bx = stone.x + 30 + wobble;
    const by = stone.y + side * 24;
    ctx.strokeStyle = '#7c5a33';
    ctx.lineWidth = 4;
    line(ctx, bx + 34, by + side * 26, bx, by);
    ctx.fillStyle = TEAMS[stone.team].handle;
    roundRect(ctx, bx - 13, by - 5, 26, 10, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = -10; i <= 10; i += 5) ctx.fillRect(bx + i, by + 5, 2.4, 5);
  }
  ctx.fillStyle = PALETTE.hogLine;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEP!', stone.x + 10, stone.y - 52);
}

function drawScoringMarks(ctx, match) {
  const { scoring } = match.endResult;
  for (const s of scoring) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, SHEET.stoneR + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,197,66,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    line(ctx, s.x, s.y, SHEET.teeX, SHEET.centerY);
    ctx.setLineDash([]);
  }
  void distToTee;
  void inHouse;
}

function drawScoreboard(ctx, match) {
  const x = 64, y = 18, w = VIEW.width - 128, h = 104;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('HAMMER & HOUSE CURLING', x + 26, y + 32);

  // End and hammer, big enough to read at a glance.
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 40px system-ui, sans-serif';
  const endLabel = match.end > match.endsTotal ? `EXTRA END` : `END ${match.end} / ${match.endsTotal}`;
  ctx.fillText(endLabel, x + 26, y + 82);
  drawHammer(ctx, x + 330, y + 58, TEAMS[match.hammer].handle);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[match.hammer].glow;
  ctx.fillText(`HAMMER: ${TEAMS[match.hammer].name}`, x + 362, y + 68);

  // Scores.
  ctx.textAlign = 'center';
  scoreBlock(ctx, 758, y, TEAMS[0], match.scores[0], match.turn === 0);
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('—', 852, y + 76);
  scoreBlock(ctx, 946, y, TEAMS[1], match.scores[1], match.turn === 1);

  // Stones remaining as little handles.
  stonesRemaining(ctx, 758, y + 97, match, 0);
  stonesRemaining(ctx, 946, y + 97, match, 1);

  // Per-end strip.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '600 14px system-ui, sans-serif';
  const strip = match.endScores.map((row, i) => `${i + 1}:${row[0]}-${row[1]}`).join('  ');
  if (strip) ctx.fillText(strip, x + w - 24, y + 30);
}

function scoreBlock(ctx, cx, y, team, score, active) {
  ctx.fillStyle = team.glow;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(team.name + (active ? ' ●' : ''), cx, y + 34);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(String(score), cx, y + 86);
}

function stonesRemaining(ctx, cx, y, match, team) {
  const left = MATCH.stonesPerTeam - match.delivered[team];
  for (let i = 0; i < MATCH.stonesPerTeam; i++) {
    const x = cx - 63 + i * 18;
    ctx.fillStyle = i < left ? TEAMS[team].handle : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHammer(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#a97c50';
  roundRect(ctx, -4, -6, 8, 34, 3);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, -17, -20, 34, 15, 4);
  ctx.fill();
  ctx.restore();
}

function drawControlBar(ctx, match, ui) {
  const y = 574;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 64, y, VIEW.width - 128, 118, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(45,212,191,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, 64, y, VIEW.width - 128, 118, 16);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 23px system-ui, sans-serif';
  let prompt = '';
  if (match.phase === PHASE.AIM) prompt = 'Aim with the mouse · A/D curl · hold to charge, release to throw';
  else if (match.phase === PHASE.CHARGE) prompt = 'Release to deliver!';
  else if (match.phase === PHASE.SLIDING) prompt = match.activeStone && match.activeStone.team === 0
    ? 'Hold SPACE or mouse to SWEEP — farther and straighter!' : 'Rival stone sliding…';
  else if (match.phase === PHASE.AI_THINK) prompt = 'The rival skip is reading the ice…';
  else if (match.phase === PHASE.END_SCORE) prompt = 'Click or press SPACE for the next end';
  else if (match.phase === PHASE.MATCH_END) prompt = 'Click or press SPACE to play again';
  ctx.fillText(prompt, 92, y + 40);

  // Weight meter with the shot it would play written beside it.
  const charge = match.phase === PHASE.CHARGE ? match.charge : ui.previewCharge;
  const mx = 92, my = y + 58, mw = 560, mh = 24;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#2dd4bf');
  grad.addColorStop(0.62, '#f5c542');
  grad.addColorStop(1, '#e05252');
  ctx.fillStyle = grad;
  if (charge > 0.005) {
    roundRect(ctx, mx, my, mw * charge, mh, 8);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WEIGHT', mx, my + mh + 22);
  if (match.phase === PHASE.AIM || match.phase === PHASE.CHARGE) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.fillText(match.weightLabel(charge), mx + 300, my + mh + 24);
    ctx.fillStyle = TEAMS[0].glow;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(match.curlDir > 0 ? 'Curl ↷ bends down' : 'Curl ↶ bends up', 1010, y + 40);
  }
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('H help · M sound · R restart', 880, y + 96);
}

function drawBanner(ctx, text, y) {
  ctx.font = '800 25px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 48;
  ctx.fillStyle = 'rgba(16,34,46,0.92)';
  roundRect(ctx, (VIEW.width - w) / 2, y - 33, w, 46, 13);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, (VIEW.width - w) / 2, y - 33, w, 46, 13);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 1);
}

function drawEndBanner(ctx, match) {
  const r = match.endResult;
  const text = r.team === -1
    ? `End ${match.end}: blank — hammer stays with ${TEAMS[match.hammer].name}`
    : `${TEAMS[r.team].name} score${r.team === 0 ? '' : 's'} ${r.points}!`;
  drawBanner(ctx, text, 152);
}

function drawMatchBanner(ctx, match) {
  const winner = match.matchWinner;
  const text = winner === 0
    ? `You win ${match.scores[0]}–${match.scores[1]}! The house is yours.`
    : `Rival wins ${match.scores[1]}–${match.scores[0]}. Shake hands, run it back.`;
  drawBanner(ctx, text, 152);
}

function drawTitle(ctx, match, ui) {
  ctx.fillStyle = 'rgba(10,22,30,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760, h = 470, x = (VIEW.width - w) / 2, y = 118;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 58px Georgia, serif';
  ctx.fillText('Hammer & House', VIEW.width / 2, y + 84);
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('Draws, guards, takeouts and the hammer, under the lanterns.', VIEW.width / 2, y + 124);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('Choose your rival', VIEW.width / 2, y + 190);
  ui.titleButtons = [];
  const labels = ['Club Night', 'Bonspiel Pro', 'Champion'];
  labels.forEach((label, i) => {
    const bx = VIEW.width / 2 - 330 + i * 228;
    const by = y + 214;
    const selected = match.difficulty.id === ['club', 'pro', 'champ'][i];
    ctx.fillStyle = selected ? TEAMS[0].handleDark : 'rgba(255,255,255,0.1)';
    roundRect(ctx, bx, by, 204, 56, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(label, bx + 102, by + 37);
    ui.titleButtons.push({ x: bx, y: by, w: 204, h: 56, action: 'difficulty', index: i });
  });

  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('Match length', VIEW.width / 2, y + 330);
  [4, 8, 10].forEach((ends, i) => {
    const bx = VIEW.width / 2 - 330 + i * 228;
    const by = y + 354;
    const selected = match.endsTotal === ends;
    ctx.fillStyle = selected ? TEAMS[0].handleDark : 'rgba(255,255,255,0.1)';
    roundRect(ctx, bx, by, 204, 56, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`${ends} ends`, bx + 102, by + 37);
    ui.titleButtons.push({ x: bx, y: by, w: 204, h: 56, action: 'ends', index: ends });
  });

  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText('Click elsewhere or press SPACE to begin', VIEW.width / 2, y + h - 24);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,22,30,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 860, h = 520, x = (VIEW.width - w) / 2, y = 96;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('How to curl', x + 44, y + 58);
  ctx.font = '500 21px system-ui, sans-serif';
  const lines = [
    'Aim with the mouse. The dotted line is the true path, curl included;',
    'the dashed ring is where the stone stops at the shown weight.',
    '',
    'A / D choose the turn. The stone bends toward the curl late in its slide,',
    'so aim off-line and let it swing in behind guards.',
    '',
    'Hold SPACE or the mouse to charge the weight, release to deliver.',
    'While your stone slides, hold again to sweep: farther and straighter.',
    '',
    'Closest stone to the button scores, one point per stone closer than',
    'the rival best. The scoring team gives up the hammer (last stone).',
    'A blank end keeps the hammer where it is — sometimes that is the play.',
    '',
    'Five-rock rule: guards cannot be removed early in the end.',
    'A stone stopping short of the hog line untouched is hogged and removed.',
    '',
    'H close help · M sound · R restart match',
  ];
  lines.forEach((text, i) => ctx.fillText(text, x + 44, y + 104 + i * 27));
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
