// All drawing: the rink from above, stones, brush trails, scoreboard and
// banners. Canvas 2D, logical 1280x720, scaled by main.js.

import { MATCH, PALETTE, SHEET, TEAMS, VIEW } from './config.js';
import { PHASE } from './game.js';
import { distToTee, inHouse } from './physics.js';

let icePattern = null;

function makeIcePattern() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = PALETTE.ice;
  g.fillRect(0, 0, 512, 512);
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  // Broad frozen patches: slightly deeper blue where the sheet froze slower.
  for (let i = 0; i < 26; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 40 + rand() * 110;
    const patch = g.createRadialGradient(x, y, 0, x, y, r);
    const tint = rand() > 0.5 ? 'rgba(165,205,230,0.10)' : 'rgba(255,255,255,0.10)';
    patch.addColorStop(0, tint);
    patch.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = patch;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // Pebbled ice: each droplet gets a shadow crescent and a lit top, so the
  // untouched sheet reads rough next to the polished stone tracks.
  for (let i = 0; i < 9000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.7 + rand() * 1.5;
    g.fillStyle = 'rgba(140,180,205,0.32)';
    g.beginPath();
    g.arc(x, y + r * 0.55, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rand() > 0.45 ? 'rgba(255,255,255,0.55)' : 'rgba(205,230,245,0.5)';
    g.beginPath();
    g.arc(x - r * 0.25, y - r * 0.3, r * 0.82, 0, Math.PI * 2);
    g.fill();
  }
  // Hairline scratches and skate-like scuffs frozen into the surface.
  g.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const a = rand() * Math.PI * 2;
    const len = 6 + rand() * 34;
    g.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(150,190,215,0.18)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // Sparse frost sparkles.
  for (let i = 0; i < 260; i++) {
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(rand() * 512, rand() * 512, 1.4, 1.4);
  }
  return c;
}

export function drawGame(ctx, match, ui) {
  if (!icePattern) icePattern = makeIcePattern();
  drawDeck(ctx);
  drawSheet(ctx, match);
  drawStoneTracks(ctx, match);
  drawBrushTrails(ctx, match);
  if (match.phase === PHASE.AIM || match.phase === PHASE.CHARGE) drawAimGuide(ctx, match, ui);
  for (const stone of match.stones) if (stone.inPlay) drawStone(ctx, stone, match);
  if (match.phase === PHASE.SLIDING && match.sweeping && match.activeStone) {
    drawSweepers(ctx, match.activeStone, ui.time);
  }
  drawParticles(ctx, match);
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
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#332619');
  grad.addColorStop(0.5, PALETTE.deck);
  grad.addColorStop(1, '#1d140c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Wooden decking planks around the sheet, with grain and butt joints.
  let seed = 987654;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let y = 24; y < VIEW.height; y += 34) {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    line(ctx, 0, y, VIEW.width, y);
    ctx.strokeStyle = 'rgba(255,205,140,0.06)';
    ctx.lineWidth = 1;
    line(ctx, 0, y + 2, VIEW.width, y + 2);
    for (let i = 0; i < 9; i++) {
      const gx = rand() * VIEW.width;
      const gy = y + 6 + rand() * 22;
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + 30, gy + rand() * 3 - 1.5, gx + 70, gy + rand() * 3 - 1.5, gx + 110, gy);
      ctx.stroke();
    }
    const joint = rand() * VIEW.width;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    line(ctx, joint, y, joint, y + 34);
  }
  // Warm lantern light pooling from the top of the rink.
  const pool = ctx.createRadialGradient(VIEW.width / 2, -80, 60, VIEW.width / 2, -80, 760);
  pool.addColorStop(0, 'rgba(255,196,100,0.13)');
  pool.addColorStop(1, 'rgba(255,196,100,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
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
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = ctx.createPattern(icePattern, 'repeat');
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.globalAlpha = 1;

  // Diagonal sheen bands, as if lantern light rakes across the sheet.
  for (const [sx, sw, alpha] of [[180, 210, 0.05], [620, 130, 0.04], [980, 260, 0.055]]) {
    const sheen = ctx.createLinearGradient(sx, top, sx + sw, bottom);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(sx, top, sw, bottom - top);
  }
  // Frost creeping in from the boards and a soft inner shadow.
  const frost = (x0, y0, x1, y1) => {
    const fg = ctx.createLinearGradient(x0, y0, x1, y1);
    fg.addColorStop(0, 'rgba(240,250,255,0.5)');
    fg.addColorStop(1, 'rgba(240,250,255,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(left, top, right - left, bottom - top);
  };
  frost(left, top, left, top + 34);
  frost(left, bottom, left, bottom - 34);
  frost(left, top, left + 30, top);
  frost(right, top, right - 30, top);
  ctx.strokeStyle = 'rgba(30,70,95,0.28)';
  ctx.lineWidth = 3;
  roundRect(ctx, left + 1.5, top + 1.5, right - left - 3, bottom - top - 3, 9);
  ctx.stroke();

  // The far house behind the hack, painted fainter.
  ctx.globalAlpha = 0.4;
  ring(ctx, SHEET.hackX, centerY, SHEET.houseR, PALETTE.ringOuter);
  ring(ctx, SHEET.hackX, centerY, SHEET.ring8R, PALETTE.ringMid);
  ring(ctx, SHEET.hackX, centerY, SHEET.ring4R, PALETTE.ringInner);
  ring(ctx, SHEET.hackX, centerY, SHEET.buttonR, PALETTE.ringMid);
  ctx.globalAlpha = 1;

  // House rings, painted under the ice: soft edge, light from upper left.
  ring(ctx, teeX, centerY, SHEET.houseR, PALETTE.ringOuter);
  ring(ctx, teeX, centerY, SHEET.ring8R, PALETTE.ringMid);
  ring(ctx, teeX, centerY, SHEET.ring4R, PALETTE.ringInner);
  ring(ctx, teeX, centerY, SHEET.buttonR, PALETTE.ringMid);
  const houseSheen = ctx.createRadialGradient(
    teeX - 44, centerY - 52, 10, teeX, centerY, SHEET.houseR,
  );
  houseSheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  houseSheen.addColorStop(0.55, 'rgba(255,255,255,0)');
  houseSheen.addColorStop(1, 'rgba(10,40,60,0.12)');
  ctx.fillStyle = houseSheen;
  ctx.beginPath();
  ctx.arc(teeX, centerY, SHEET.houseR, 0, Math.PI * 2);
  ctx.fill();
  // Ring size labels along the tee line, like a real sheet's painted marks.
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('12', teeX, centerY - SHEET.houseR + 16);
  ctx.fillStyle = 'rgba(29,78,107,0.65)';
  ctx.fillText('8', teeX, centerY - SHEET.ring8R + 15);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('4', teeX, centerY - SHEET.ring4R + 14);
  // Tee cross and button.
  ctx.strokeStyle = 'rgba(29,78,107,0.55)';
  ctx.lineWidth = 2;
  line(ctx, teeX - 11, centerY, teeX + 11, centerY);
  line(ctx, teeX, centerY - 11, teeX, centerY + 11);
  ctx.fillStyle = PALETTE.ringInner;
  ctx.beginPath();
  ctx.arc(teeX, centerY, 4, 0, Math.PI * 2);
  ctx.fill();

  // Painted lines under the ice, each with a faint bleed into the surface.
  const painted = (colour, width, x1, y1, x2, y2) => {
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = width + 5;
    line(ctx, x1, y1, x2, y2);
    ctx.globalAlpha = 1;
    ctx.lineWidth = width;
    line(ctx, x1, y1, x2, y2);
  };
  painted(PALETTE.line, 3, left, centerY, right, centerY); // centre line
  painted(PALETTE.line, 3, teeX, top, teeX, bottom); // tee line
  painted(PALETTE.hogLine, 7, SHEET.hogX, top, SHEET.hogX, bottom); // hog line
  painted(PALETTE.line, 3, SHEET.backX, top, SHEET.backX, bottom); // back line
  // Guard-zone tint between hog line and house.
  ctx.fillStyle = 'rgba(127,179,200,0.05)';
  ctx.fillRect(SHEET.hogX, top, teeX - SHEET.houseR - SHEET.hogX, bottom - top);

  // The hack: two rubber footholds with tread grooves and worn ice around.
  for (const hy of [centerY - 34, centerY + 8]) {
    ctx.fillStyle = 'rgba(25,55,75,0.25)';
    roundRect(ctx, SHEET.hackX - 24, hy + 3, 16, 26, 5); ctx.fill();
    const rubber = ctx.createLinearGradient(SHEET.hackX - 26, hy, SHEET.hackX - 10, hy + 26);
    rubber.addColorStop(0, '#46586a');
    rubber.addColorStop(1, '#26333f');
    ctx.fillStyle = rubber;
    roundRect(ctx, SHEET.hackX - 26, hy, 16, 26, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      line(ctx, SHEET.hackX - 23, hy + 5 + i * 6, SHEET.hackX - 13, hy + 5 + i * 6);
    }
  }
  ctx.fillStyle = 'rgba(51,66,77,0.6)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX - 18, centerY - 46);
  ctx.fillText('HOG LINE', SHEET.hogX, top + 22);
  ctx.fillText('HOUSE', teeX, top + 22);
  ctx.fillText('BACK LINE', SHEET.backX, bottom - 12);
  ctx.fillText('FREE GUARD ZONE', (SHEET.hogX + teeX - SHEET.houseR) / 2, bottom - 12);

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

/**
 * Where stones have run, the pebble is worn smooth: a polished band that
 * catches the light, edged by the two lines of the stone's running band.
 * Untouched ice stays rough and matte by contrast.
 */
function drawStoneTracks(ctx, match) {
  const tracks = [...(match.stoneTracks || [])];
  if (match.trackForStone && match.trackForStone.length > 2) tracks.push(match.trackForStone);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const track of tracks) {
    // Polished band.
    ctx.strokeStyle = 'rgba(235,248,255,0.32)';
    ctx.lineWidth = SHEET.stoneR * 1.7;
    ctx.beginPath();
    ctx.moveTo(track[0].x, track[0].y);
    for (let i = 1; i < track.length; i++) ctx.lineTo(track[i].x, track[i].y);
    ctx.stroke();
    // Glassy centre where the running band bore the weight.
    ctx.strokeStyle = 'rgba(195,230,248,0.24)';
    ctx.lineWidth = SHEET.stoneR * 0.9;
    ctx.stroke();
    // Runner edges: darker twin lines offset perpendicular to travel.
    for (const side of [-1, 1]) {
      ctx.strokeStyle = 'rgba(90,140,172,0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < track.length; i++) {
        const p = track[i];
        const q = track[Math.min(i + 1, track.length - 1)];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const ox = (-dy / len) * SHEET.stoneR * 0.62 * side;
        const oy = (dx / len) * SHEET.stoneR * 0.62 * side;
        if (i === 0) ctx.moveTo(p.x + ox, p.y + oy);
        else ctx.lineTo(p.x + ox, p.y + oy);
      }
      ctx.stroke();
    }
  }
}

function drawBrushTrails(ctx, match) {
  ctx.lineCap = 'round';
  const trails = [...match.brushTrail];
  if (match.trailForStone && match.trailForStone.length > 2) trails.push(match.trailForStone);
  for (const trail of trails) {
    for (let i = 1; i < trail.length; i++) {
      const p = trail[i];
      // Two polished streaks where the brushes worked the ice, with frost
      // dust scattered along them.
      ctx.strokeStyle = `rgba(255,255,255,${0.16 * p.a + 0.03})`;
      ctx.lineWidth = 7;
      line(ctx, trail[i - 1].x, trail[i - 1].y - 15, p.x, p.y - 15);
      line(ctx, trail[i - 1].x, trail[i - 1].y + 15, p.x, p.y + 15);
      ctx.strokeStyle = `rgba(150,200,225,${0.10 * p.a + 0.02})`;
      ctx.lineWidth = 11;
      line(ctx, trail[i - 1].x, trail[i - 1].y, p.x, p.y);
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        const jitter = ((i * 37) % 13) - 6;
        ctx.fillRect(p.x + jitter, p.y - 15 + ((i * 17) % 7) - 3, 1.8, 1.8);
        ctx.fillRect(p.x - jitter, p.y + 15 + ((i * 23) % 7) - 3, 1.8, 1.8);
      }
    }
  }
}

function drawParticles(ctx, match) {
  for (const p of match.particles || []) {
    ctx.fillStyle = `rgba(245,252,255,${Math.min(0.9, p.life * 1.6)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAimGuide(ctx, match, ui) {
  const charge = match.phase === PHASE.CHARGE ? match.charge : ui.previewCharge;
  const { path, shot } = match.preview(charge);
  // Dotted predicted line, bending with the curl; dots fade and shrink
  // with distance so the near line reads first.
  for (let i = 4; i < path.length; i += 5) {
    const p = path[i];
    const t = i / path.length;
    ctx.fillStyle = `rgba(13,84,110,${0.8 - t * 0.45})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6 - t * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - 1, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Where the stone would come to rest at this weight: pulsing ring + cross.
  const pulse = 1 + Math.sin(ui.time * 5) * 0.07;
  ctx.strokeStyle = TEAMS[0].handleDark;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(shot.x, shot.y, (SHEET.stoneR + 3) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(15,118,110,0.6)';
  ctx.lineWidth = 2;
  line(ctx, shot.x - 6, shot.y, shot.x + 6, shot.y);
  line(ctx, shot.x, shot.y - 6, shot.x, shot.y + 6);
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
  const isActive = match && match.activeStone === stone && stone.moving;
  // Contact shadow plus a soft ambient pool.
  ctx.fillStyle = 'rgba(25,55,75,0.16)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 7, r * 1.12, r * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(25,55,75,0.30)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 2.5, stone.y + 4.5, r * 0.96, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  // Granite body: domed top lit from the upper left, darker striking band.
  const body = ctx.createRadialGradient(stone.x - 5, stone.y - 6, 3, stone.x, stone.y, r);
  body.addColorStop(0, '#faf6ee');
  body.addColorStop(0.55, '#ddd5c4');
  body.addColorStop(0.82, '#b3aa94');
  body.addColorStop(1, '#8a8169');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Running band: the polished rim that actually touches the ice.
  ctx.strokeStyle = 'rgba(96,88,70,0.55)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 1.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 3.4, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,64,50,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Granite speckles fixed to the stone (seeded by id) so rotation reads;
  // each stone has its own mineral pattern.
  let seed = (stone.id || 1) * 2654435761 % 2147483648;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 26; i++) {
    const a = stone.angle + rand() * Math.PI * 2;
    const d = 3 + rand() * (r - 5);
    const dark = rand() > 0.42;
    ctx.fillStyle = dark ? 'rgba(88,80,64,0.5)' : 'rgba(255,252,244,0.65)';
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 0.7 + rand() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Team-colour inlay ring set into the top of the stone.
  ctx.strokeStyle = team.handle;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.6 - 2.4, Math.PI * 0.9, Math.PI * 1.6);
  ctx.stroke();
  // Handle: two posts and a grip, turned by the stone's angle, with a
  // highlight along the grip and a coloured end cap showing the turn.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = 'rgba(40,36,28,0.35)';
  roundRect(ctx, -r * 0.62 + 1.5, -2.2, r * 1.24, 6.8, 3.4);
  ctx.fill();
  for (const px of [-r * 0.44, r * 0.44]) {
    ctx.fillStyle = '#5c5546';
    ctx.beginPath();
    ctx.arc(px, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  const grip = ctx.createLinearGradient(0, -3.6, 0, 3.6);
  grip.addColorStop(0, team.glow);
  grip.addColorStop(0.45, team.handle);
  grip.addColorStop(1, team.handleDark);
  ctx.fillStyle = grip;
  roundRect(ctx, -r * 0.62, -3.6, r * 1.24, 7.2, 3.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  roundRect(ctx, -r * 0.55, -2.9, r * 1.0, 1.7, 0.85);
  ctx.fill();
  ctx.fillStyle = team.glow;
  ctx.beginPath();
  ctx.arc(r * 0.62, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(r * 0.62 - 1.1, -1.1, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The stone on its way gets a soft team-colour halo.
  if (isActive) {
    const halo = ctx.createRadialGradient(stone.x, stone.y, r, stone.x, stone.y, r + 13);
    halo.addColorStop(0, team.handle + '55');
    halo.addColorStop(1, team.handle + '00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSweepers(ctx, stone, time) {
  // Two brush heads working the ice just ahead of the stone, stroking
  // back and forth out of phase, bristles splayed against the surface.
  for (const side of [-1, 1]) {
    const phase = time * 26 + side * 2;
    const wobble = Math.sin(phase) * 10;
    const bx = stone.x + 32 + wobble;
    const by = stone.y + side * 23 + Math.cos(phase) * 2.5;
    // Motion streaks behind the brush head.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const sx = bx - 16 - i * 7 - Math.abs(wobble) * 0.5;
      line(ctx, sx, by - 5 + i * 5, sx + 9, by - 5 + i * 5);
    }
    // Carbon shaft with a grip end.
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = 4.5;
    line(ctx, bx + 38, by + side * 28, bx + 4, by + side * 3);
    ctx.strokeStyle = TEAMS[stone.team].handleDark;
    ctx.lineWidth = 6;
    line(ctx, bx + 38, by + side * 28, bx + 27, by + side * 20);
    // Brush head: team-colour block, darker sole, two rows of bristles.
    const headGrad = ctx.createLinearGradient(bx, by - 6, bx, by + 6);
    headGrad.addColorStop(0, TEAMS[stone.team].glow);
    headGrad.addColorStop(1, TEAMS[stone.team].handleDark);
    ctx.fillStyle = headGrad;
    roundRect(ctx, bx - 14, by - 6, 28, 11, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    roundRect(ctx, bx - 12, by - 5, 24, 2.6, 1.3);
    ctx.fill();
    for (let i = -12; i <= 12; i += 3) {
      const lean = Math.sin(phase) * 2.2;
      ctx.strokeStyle = i % 6 === 0 ? 'rgba(240,248,255,0.95)' : 'rgba(210,230,242,0.85)';
      ctx.lineWidth = 1.7;
      line(ctx, bx + i, by + 5, bx + i + lean, by + 10.5);
    }
    // Frost dust puffing from under the head.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(bx + 4, by + 11, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(16,34,46,0.75)';
  ctx.strokeText('SWEEP!', stone.x + 12, stone.y - 50);
  ctx.fillStyle = PALETTE.hogLine;
  ctx.fillText('SWEEP!', stone.x + 12, stone.y - 50);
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

function panelFill(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#16303f');
  grad.addColorStop(0.5, PALETTE.panel);
  grad.addColorStop(1, '#0b1a24');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1.5;
  line(ctx, x + 18, y + 2, x + w - 18, y + 2);
}

function drawScoreboard(ctx, match) {
  const x = 64, y = 18, w = VIEW.width - 128, h = 104;
  panelFill(ctx, x, y, w, h);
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
  panelFill(ctx, 64, y, VIEW.width - 128, 118);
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
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, mx + 2, my + 2.5, Math.max(0, mw * charge - 4), 6, 3);
    ctx.fill();
  }
  // Weight landmarks: where guard, tee and takeout weight sit on the meter.
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const [t, label, dx] of [[0.3, 'GUARD', -16], [0.35, 'TEE', 15], [0.68, 'TAKEOUT', 0]]) {
    const tx = mx + mw * t;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    line(ctx, tx, my + 3, tx, my + mh - 3);
    ctx.fillStyle = 'rgba(168,195,207,0.85)';
    ctx.fillText(label, tx + dx, my - 5);
  }
  ctx.textAlign = 'left';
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
