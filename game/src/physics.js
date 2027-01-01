// Stone physics: sliding friction, rotation curl, sweeping, and collisions.
// Pure functions over plain stone objects so the same code can be stepped by
// the game loop, the aim preview, and the AI's shot planner.
import { SHEET, STONE_R, FRICTION, SWEPT_FRICTION, CURL, SWEPT_CURL, RESTITUTION } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, turn: 1, spin: 0, moving: false, out: false, swept: 0 };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function deliver(stone, angle, speed, turn) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.turn = turn;
  stone.moving = true;
  stone.out = false;
}

// Advance every stone by dt seconds. `sweeping` is true while the brooms are
// down on the delivered stone. Returns collision events for sound and sparks.
export function stepStones(stones, delivered, dt, sweeping) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (!s.moving) continue;
      const sp = speedOf(s);
      if (sp <= 0) { s.moving = false; continue; }
      const ux = s.vx / sp, uy = s.vy / sp;
      const swept = sweeping && s === delivered;
      // Curl grows as the stone slows: rotation bites hardest late in the slide.
      const curl = s.turn * CURL * Math.max(0, 1 - sp / 640) * (swept ? SWEPT_CURL : 1);
      const friction = FRICTION * (swept ? SWEPT_FRICTION : 1);
      s.vx += (-ux * friction - uy * curl) * h;
      s.vy += (-uy * friction + ux * curl) * h;
      if (speedOf(s) < 4 && sp < 26) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.spin += s.turn * h * 1.6;
      if (swept) s.swept += h;
      if (s.x > SHEET.backX + STONE_R || s.y < SHEET.top - 6 || s.y > SHEET.bottom + 6 || s.x < SHEET.left - 30) {
        s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
      }
    }
    for (let a = 0; a < stones.length; a++) {
      for (let b = a + 1; b < stones.length; b++) {
        const hit = collide(stones[a], stones[b]);
        if (hit) events.push(hit);
      }
    }
  }
  return events;
}

function collide(a, b) {
  if (a.out || b.out) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE_R * 2;
  if (dist === 0 || dist >= min) return null;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const closing = rvx * nx + rvy * ny;
  if (closing >= 0) return null;
  const impulse = (-(1 + RESTITUTION) * closing) / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = speedOf(a) > 3;
  b.moving = speedOf(b) > 3;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, -closing / 320) };
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving);
}

// Simulate a delivery on copies of the current stones; used for the dotted
// aim preview and by the AI to grade candidate shots. Returns the resting
// position of the delivered stone and where every stone ends up.
export function simulate(stones, angle, speed, turn, sweepFrom = Infinity) {
  const copies = stones.filter((s) => !s.out).map((s) => ({ ...s, vx: 0, vy: 0, moving: false }));
  const shot = makeStone(-1, SHEET.hackX, SHEET.houseY);
  deliver(shot, angle, speed, turn);
  copies.push(shot);
  let t = 0;
  while (anyMoving(copies) && t < 30) {
    stepStones(copies, shot, 1 / 60, t >= sweepFrom);
    t += 1 / 60;
  }
  return { shot, stones: copies, seconds: t };
}

// Curling scoring: the team with the stone nearest the button scores one for
// each of its stones closer than the opponent's best, inside the house.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out)
    .map((s) => ({ team: s.team, d: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
    .filter((s) => s.d <= SHEET.rings[0] + STONE_R)
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

export function shotStone(stones, team) {
  const live = stones.filter((s) => !s.out && s.team === team);
  if (!live.length) return null;
  return live.reduce((best, s) =>
    Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) <
    Math.hypot(best.x - SHEET.houseX, best.y - SHEET.houseY) ? s : best);
}
