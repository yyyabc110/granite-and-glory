// All drawing: the sheet from above, stones with turning handles, brush
// trails on the ice, the scoreboard with end / hammer / score, and banners.
import { VIEW, SHEET, STONE_R, TEAMS, ENDS, STONES_PER_END } from './config.js';

export function drawScene(ctx, game) {
  drawIce(ctx);
  drawLines(ctx);
  drawHouse(ctx);
  drawBrushTrails(ctx, game.trails);
  if (game.phase === 'aim' && game.preview) drawPreview(ctx, game.preview);
  for (const stone of game.stones) if (!stone.out) drawStone(ctx, stone, game);
  if (game.phase === 'aim') drawDeliveryStone(ctx, game);
  if (game.sweeping && game.delivered && game.delivered.moving) drawBrooms(ctx, game);
  drawScoreboard(ctx, game);
  drawBottomBar(ctx, game);
  if (game.banner) drawBanner(ctx, game.banner);
}

function drawIce(ctx) {
  const g = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  g.addColorStop(0, '#dceef7'); g.addColorStop(0.5, '#eef7fc'); g.addColorStop(1, '#d4e8f4');
  ctx.fillStyle = '#0b1622'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = g;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.fill();
  // Pebbled ice texture: faint deterministic speckles.
  ctx.fillStyle = 'rgba(120,170,205,0.16)';
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(SHEET.left + rand() * (SHEET.right - SHEET.left),
      SHEET.top + rand() * (SHEET.bottom - SHEET.top), 2, 2);
  }
  ctx.strokeStyle = '#7fb2d4'; ctx.lineWidth = 3;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.stroke();
}

function drawLines(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(90,140,180,0.55)'; ctx.lineWidth = 2;
  line(ctx, SHEET.left + 8, SHEET.houseY, SHEET.right - 8, SHEET.houseY); // centre line
  ctx.strokeStyle = '#c33'; ctx.lineWidth = 4;
  line(ctx, SHEET.hogX, SHEET.top + 6, SHEET.hogX, SHEET.bottom - 6);    // hog line
  ctx.strokeStyle = 'rgba(60,90,130,0.8)'; ctx.lineWidth = 3;
  line(ctx, SHEET.houseX, SHEET.top + 6, SHEET.houseX, SHEET.bottom - 6); // tee line
  line(ctx, SHEET.backX, SHEET.top + 6, SHEET.backX, SHEET.bottom - 6);   // back line
  // Hack: two footholds the delivery slides from.
  ctx.fillStyle = '#33506e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.houseY - 34, 34, 12, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.houseY + 22, 34, 12, 5); ctx.fill();
  ctx.fillStyle = 'rgba(51,80,110,0.75)';
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 24);
  ctx.fillText('BACK LINE', SHEET.backX, SHEET.top + 24);
  ctx.restore();
}

function drawHouse(ctx) {
  const fills = ['#2f7fc4', '#f4f9fc', '#d7263d', '#f4f9fc'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = fills[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,105,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(SHEET.houseX, SHEET.houseY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#33506e'; ctx.fill();
}

// Swept paths stay on the ice as pale brush trails that fade over the end.
function drawBrushTrails(ctx, trails) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const trail of trails) {
    if (trail.points.length < 2) continue;
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * trail.life})`;
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(trail.points[0].x, trail.points[0].y);
    for (const p of trail.points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(140,190,225,${0.35 * trail.life})`;
    ctx.lineWidth = 3;
    for (const off of [-11, -4, 4, 11]) {
      ctx.beginPath();
      trail.points.forEach((p, i) => {
        const q = trail.points[Math.min(i + 1, trail.points.length - 1)];
        const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
        const x = p.x - (dy / len) * off, y = p.y + (dx / len) * off;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPreview(ctx, preview) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,50,80,0.55)';
  preview.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, i === preview.length - 1 ? 6 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

export function drawStone(ctx, stone, game) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,60,90,0.28)'; ctx.fill();
  const granite = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R);
  granite.addColorStop(0, '#9fb2c0'); granite.addColorStop(0.65, '#64798a'); granite.addColorStop(1, '#42566a');
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = '#2c3f52'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(240,248,252,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Handle, turning with the stone's rotation.
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.spin || 0);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -12, -4.5, 24, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -12, -4.5, 24, 6, 3); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#e8f2f8'; ctx.fill();
  ctx.restore();
  if (game && game.shotStone === stone) {
    ctx.save();
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R + 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]); ctx.stroke();
    ctx.restore();
  }
}

function drawDeliveryStone(ctx, game) {
  const stone = { team: game.turnTeam, x: SHEET.hackX, y: SHEET.houseY, spin: game.turn * 0.5 };
  drawStone(ctx, stone, null);
  // Aim arrow from the hack toward the broom.
  const { angle } = game;
  ctx.save();
  ctx.strokeStyle = TEAMS[game.turnTeam].handle; ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  line(ctx, SHEET.hackX + 24, SHEET.houseY,
    SHEET.hackX + Math.cos(angle) * 150, SHEET.houseY + Math.sin(angle) * 150);
  ctx.restore();
}

function drawBrooms(ctx, game) {
  const s = game.delivered;
  const sp = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / sp, uy = s.vy / sp;
  const wiggle = Math.sin(game.time * 34) * 13;
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 34 - uy * side * (20 + wiggle * side);
    const by = s.y + uy * 34 + ux * side * (20 + wiggle * side);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
    line(ctx, 0, 0, 44, side * 26);
    ctx.fillStyle = '#e8b13c';
    roundRect(ctx, -6, -16, 13, 32, 4); ctx.fill();
    ctx.fillStyle = '#c78f1d';
    for (let i = -12; i <= 12; i += 6) ctx.fillRect(-6, i, 13, 2.4);
    ctx.restore();
  }
}

function drawScoreboard(ctx, game) {
  ctx.save();
  ctx.fillStyle = '#10233a';
  ctx.fillRect(0, 0, VIEW.width, 74);
  ctx.fillStyle = '#f5b301';
  ctx.font = '800 25px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('GRANITE & GLORY', 26, 34);
  ctx.fillStyle = '#bcd6ea'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(game.end, ENDS)} OF ${ENDS}`, 27, 58);

  // End-by-end table with hammer marker.
  const tx = 300, colW = 50;
  ctx.textAlign = 'center'; ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#8fb4d2';
  for (let e = 0; e < ENDS; e++) ctx.fillText(String(e + 1), tx + 216 + e * colW, 24);
  ctx.fillText('TOTAL', tx + 216 + ENDS * colW + 14, 24);
  TEAMS.forEach((team, t) => {
    const y = 44 + t * 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = team.handle;
    ctx.beginPath(); ctx.arc(tx + 8, y - 5, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef6fc'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(team.name + (team.you ? ' (YOU)' : ''), tx + 24, y);
    if (game.hammer === t) drawHammer(ctx, tx + 192, y - 6);
    ctx.textAlign = 'center'; ctx.font = '700 17px system-ui, sans-serif';
    for (let e = 0; e < ENDS; e++) {
      const v = game.endScores[e] ? game.endScores[e][t] : null;
      ctx.fillStyle = e + 1 === game.end ? '#f5b301' : '#dbeaf6';
      ctx.fillText(v === null ? '·' : String(v), tx + 216 + e * colW, y);
    }
    ctx.fillStyle = '#ffffff'; ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(String(game.score[t]), tx + 216 + ENDS * colW + 14, y);
  });

  // Stones remaining this end, as little handles.
  const sx = 1010;
  ctx.textAlign = 'left'; ctx.fillStyle = '#8fb4d2'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('STONES LEFT', sx, 22);
  TEAMS.forEach((team, t) => {
    const left = STONES_PER_END - game.thrown[t];
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.beginPath();
      ctx.arc(sx + 12 + i * 26, 40 + t * 24, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.14)';
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawHammer(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#c98d4b'; ctx.fillRect(-2.4, -2, 4.8, 17);
  ctx.fillStyle = '#d7e3ec'; roundRect(ctx, -10, -10, 20, 9, 2); ctx.fill();
  ctx.restore();
}

function drawBottomBar(ctx, game) {
  ctx.save();
  ctx.fillStyle = '#10233a';
  ctx.fillRect(0, 668, VIEW.width, 52);
  ctx.textAlign = 'left'; ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#eef6fc';
  ctx.fillText(game.message, 26, 700);
  if (game.phase === 'aim' && game.turnTeam === 0) {
    // Power meter: guard weight to peel weight, draw weight marked.
    const mx = 842, mw = 330;
    ctx.fillStyle = '#24425f'; roundRect(ctx, mx, 684, mw, 18, 9); ctx.fill();
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#3fa7d6'); grad.addColorStop(0.45, '#59c135');
    grad.addColorStop(0.75, '#f5b301'); grad.addColorStop(1, '#d7263d');
    ctx.fillStyle = grad;
    roundRect(ctx, mx, 684, mw * game.power, 18, 9); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx + mw * game.drawMark - 1.5, 680, 3, 26);
    ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('DRAW', mx + mw * game.drawMark, 678);
    ctx.textAlign = 'left'; ctx.fillText('GUARD', mx + 2, 678); ctx.textAlign = 'center';
    ctx.fillText('PEEL', mx + mw - 26, 678);
    ctx.textAlign = 'left'; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = '#f5b301';
    ctx.fillText(game.turn > 0 ? 'TURN ↷' : 'TURN ↶', 742, 700);
  }
  ctx.restore();
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,20,34,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5b301';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(banner.title, VIEW.width / 2, 320);
  ctx.fillStyle = '#eef6fc';
  ctx.font = '600 24px system-ui, sans-serif';
  banner.lines.forEach((text, i) => ctx.fillText(text, VIEW.width / 2, 372 + i * 36));
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
