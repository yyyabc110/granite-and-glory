// The Azure skip: grades candidate deliveries with the same physics the
// player faces, then plays the best one with a little human wobble.
import { SHEET, DRAW_SPEED } from './config.js';
import { simulate, scoreEnd, shotStone } from './physics.js';

// How good a resting position is for `team`: points on the board, shot stone,
// guards in front of the house, and stones buried where they are hard to hit.
export function evaluate(stones, team) {
  const foe = 1 - team;
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 46;
  if (result.team === foe) value -= result.points * 46;
  const mine = shotStone(stones, team);
  const theirs = shotStone(stones, foe);
  if (mine && (!theirs || dist(mine) < dist(theirs))) value += 26;
  for (const s of stones) {
    if (s.out) continue;
    const d = dist(s);
    const guard = s.x > SHEET.hogX && s.x < SHEET.houseX - SHEET.rings[0] && Math.abs(s.y - SHEET.houseY) < 90;
    if (s.team === team) value += Math.max(0, 30 - d / 6) + (guard ? 9 : 0);
    else value -= Math.max(0, 30 - d / 6) + (guard ? 9 : 0);
  }
  return value;
}

function dist(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

// Candidate shots: draws to a few spots in the house, guards, and take-outs
// aimed at the opponent's best stones. Each is simulated, best one wins.
export function planShot(stones, team, stonesLeft, rng) {
  const foe = 1 - team;
  const candidates = [];
  const targets = [
    [SHEET.houseX, SHEET.houseY], [SHEET.houseX - 46, SHEET.houseY - 34],
    [SHEET.houseX - 46, SHEET.houseY + 34], [SHEET.houseX + 40, SHEET.houseY],
    [SHEET.houseX - 88, SHEET.houseY], [SHEET.houseX - 196, SHEET.houseY],
    [SHEET.houseX - 238, SHEET.houseY - 40], [SHEET.houseX - 238, SHEET.houseY + 40],
  ];
  for (const [tx, ty] of targets) {
    for (const turn of [1, -1]) {
      const angle = Math.atan2(ty - SHEET.houseY, tx - SHEET.hackX) - turn * 0.028;
      const reach = Math.hypot(tx - SHEET.hackX, ty - SHEET.houseY);
      const speed = DRAW_SPEED * Math.sqrt(reach / (SHEET.houseX - SHEET.hackX));
      candidates.push({ angle, speed, turn, kind: tx < SHEET.houseX - 160 ? 'guard' : 'draw' });
    }
  }
  const threats = stones.filter((s) => !s.out && s.team === foe)
    .sort((a, b) => dist(a) - dist(b)).slice(0, 3);
  for (const target of threats) {
    for (const turn of [1, -1]) {
      const angle = Math.atan2(target.y - SHEET.houseY, target.x - SHEET.hackX) - turn * 0.012;
      candidates.push({ angle, speed: 452, turn, kind: 'takeout' });
      candidates.push({ angle, speed: 392, turn, kind: 'hit-and-roll' });
    }
  }
  let best = null;
  for (const c of candidates) {
    const sim = simulate(stones, c.angle, c.speed, c.turn);
    sim.shot.team = team;
    const value = evaluate(sim.stones, team) + (c.kind === 'guard' && stonesLeft > 4 ? 4 : 0);
    if (!best || value > best.value) best = { ...c, value };
  }
  // Wobble: the skip is good, not perfect. Take-outs wobble less than draws.
  const wobble = best.kind === 'takeout' ? 0.0045 : 0.0075;
  best.angle += (rng() * 2 - 1) * wobble;
  best.speed *= 1 + (rng() * 2 - 1) * 0.016;
  best.sweepAt = best.kind === 'draw' && rng() < 0.6 ? 2.6 + rng() * 2 : Infinity;
  return best;
}
