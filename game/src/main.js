// Granite & Glory: a complete curling match against the Azure skip.
// Four ends, eight stones a side, hammer to the team that did not score.
// Mouse aims, hold and release sets the weight, A/D picks the turn, and
// holding the mouse (or Space) while your stone slides sweeps it farther
// and straighter. R restarts, M mutes.
import { SHEET, TEAMS, ENDS, STONES_PER_END, MIN_SPEED, MAX_SPEED, DRAW_SPEED } from './config.js';
import { makeStone, deliver, stepStones, anyMoving, simulate, scoreEnd, shotStone, speedOf } from './physics.js';
import { planShot } from './ai.js';
import { drawScene } from './render.js';
import * as sound from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let rngState = Number(params.get('seed') || 20270101) >>> 0;
const rng = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };

const game = {
  phase: 'aim', stones: [], trails: [], delivered: null,
  end: 1, hammer: 0, turnTeam: 1, thrown: [0, 0],
  score: [0, 0], endScores: [], angle: 0, turn: 1,
  power: 0, charging: false, chargeDir: 1,
  sweeping: false, sweepHeld: false, aiSweepAt: Infinity, shotClock: 0,
  preview: null, shotStone: null, banner: null, time: 0,
  message: '', drawMark: (DRAW_SPEED - MIN_SPEED) / (MAX_SPEED - MIN_SPEED),
};

function newMatch() {
  game.end = 1; game.hammer = 0; game.score = [0, 0]; game.endScores = [];
  startEnd();
}

function startEnd() {
  game.stones = []; game.trails = []; game.delivered = null;
  game.thrown = [0, 0];
  game.turnTeam = 1 - game.hammer; // hammer throws last
  game.banner = null;
  beginTurn();
}

function beginTurn() {
  game.phase = 'aim';
  game.power = 0; game.charging = false; game.sweeping = false;
  game.shotClock = 0;
  const left = STONES_PER_END - game.thrown[game.turnTeam];
  game.message = game.turnTeam === 0
    ? `Your stone (${left} left${game.hammer === 0 && left === 1 ? ', hammer' : ''}) — aim, hold for weight, release. A/D turn.`
    : `Azure skip is reading the ice… (${left} left${game.hammer === 1 && left === 1 ? ', hammer' : ''})`;
  updateShotStone();
  if (game.turnTeam === 1) game.aiPlan = planShot(game.stones, 1, left, rng);
}

function updateShotStone() {
  const a = shotStone(game.stones, 0), b = shotStone(game.stones, 1);
  if (!a) game.shotStone = b;
  else if (!b) game.shotStone = a;
  else game.shotStone =
    Math.hypot(a.x - SHEET.houseX, a.y - SHEET.houseY) <=
    Math.hypot(b.x - SHEET.houseX, b.y - SHEET.houseY) ? a : b;
}

function throwStone(angle, speed, turn) {
  const stone = makeStone(game.turnTeam, SHEET.hackX, SHEET.houseY);
  deliver(stone, angle, speed, turn);
  game.stones.push(stone);
  game.delivered = stone;
  game.thrown[game.turnTeam]++;
  game.phase = 'sliding';
  game.shotClock = 0;
  game.trails.push({ points: [], life: 1 });
  game.message = game.turnTeam === 0
    ? 'Sweep! Hold the mouse or Space to carry it farther and straighter.'
    : 'Azure delivers…';
  sound.startRumble();
}

function finishShot() {
  sound.stopRumble();
  game.sweeping = false;
  // Hog-line rule, simplified: a stone that never crossed the hog line and
  // touched nothing is removed.
  const d = game.delivered;
  if (d && !d.out && d.x < SHEET.hogX && game.stones.every((s) => s === d || s.out ||
      Math.hypot(s.x - d.x, s.y - d.y) > 90)) {
    d.out = true;
    game.message = 'Hogged — the stone never crossed the hog line and is removed.';
  }
  updateShotStone();
  const done = game.thrown[0] >= STONES_PER_END && game.thrown[1] >= STONES_PER_END;
  if (done) return finishEnd();
  game.turnTeam = 1 - game.turnTeam;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    game.score[result.team] += result.points;
    game.hammer = 1 - result.team;
  }
  game.endScores[game.end - 1] = row;
  sound.chime(result.team === 0);
  const title = result.team < 0 ? 'BLANK END'
    : `${TEAMS[result.team].name} SCORES ${result.points}`;
  if (game.end >= ENDS) {
    const [a, b] = game.score;
    game.phase = 'over';
    game.banner = {
      title: a === b ? 'A TIE ON THE ICE' : a > b ? 'CRIMSON WINS THE MATCH' : 'AZURE WINS THE MATCH',
      lines: [`Final score  CRIMSON ${a} — ${b} AZURE`,
        a === b ? 'Honours even. The hammer stays where it lies.' : 'Well played. Press R for a rematch.'],
    };
    game.message = 'Match over — press R to play again.';
    return;
  }
  game.phase = 'endbreak';
  game.banner = {
    title,
    lines: [`After end ${game.end}:  CRIMSON ${game.score[0]} — ${game.score[1]} AZURE`,
      `${TEAMS[game.hammer].name} has the hammer in end ${game.end + 1}. Click to continue.`],
  };
  game.message = 'End complete — click to start the next end.';
}

function updatePreview() {
  if (game.phase !== 'aim' || game.turnTeam !== 0) { game.preview = null; return; }
  const speed = MIN_SPEED + game.power * (MAX_SPEED - MIN_SPEED);
  const sim = simulate(game.stones, game.angle, speed, game.turn);
  game.preview = [];
  // Re-simulate cheaply for dotted path points along the slide.
  const copies = game.stones.filter((s) => !s.out).map((s) => ({ ...s, vx: 0, vy: 0, moving: false }));
  const shot = makeStone(0, SHEET.hackX, SHEET.houseY);
  deliver(shot, game.angle, speed, game.turn);
  copies.push(shot);
  let t = 0;
  while (anyMoving(copies) && t < 30) {
    stepStones(copies, shot, 1 / 30, false);
    t += 1 / 30;
    if (t * 30 % 3 < 1 && game.preview.length < 80) game.preview.push({ x: shot.x, y: shot.y });
    if (shot.out) break;
  }
  void sim;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  tick(dt);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}

function tick(dt) {
  for (const trail of game.trails) trail.life = Math.max(0.35, trail.life - dt * 0.012);
  if (game.phase === 'aim') {
    if (game.turnTeam === 1) {
      game.shotClock += dt;
      game.angle = game.aiPlan.angle;
      game.turn = game.aiPlan.turn;
      if (game.shotClock > 1.15) {
        game.aiSweepAt = game.aiPlan.sweepAt;
        throwStone(game.aiPlan.angle, game.aiPlan.speed, game.aiPlan.turn);
      }
    } else if (game.charging) {
      game.power += game.chargeDir * dt * 0.85;
      if (game.power >= 1) { game.power = 1; game.chargeDir = -1; }
      if (game.power <= 0) { game.power = 0; game.chargeDir = 1; }
    }
    updatePreview();
  } else if (game.phase === 'sliding') {
    game.shotClock += dt;
    game.sweeping = game.turnTeam === 0
      ? game.sweepHeld && game.delivered.moving
      : game.shotClock >= game.aiSweepAt && game.delivered.moving;
    if (game.sweeping && Math.random() < 0.3) sound.swish();
    const events = stepStones(game.stones, game.delivered, dt, game.sweeping);
    for (const e of events) sound.click(e.strength);
    if (game.delivered.moving) {
      sound.setRumbleLevel(speedOf(game.delivered) / MAX_SPEED);
      const trail = game.trails[game.trails.length - 1];
      if (game.sweeping && trail) trail.points.push({ x: game.delivered.x, y: game.delivered.y });
    }
    updateShotStone();
    if (!anyMoving(game.stones)) finishShot();
  }
}

// --- input ---------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  if (game.phase !== 'aim' || game.turnTeam !== 0) return;
  const p = canvasPoint(event);
  game.angle = Math.max(-0.24, Math.min(0.24,
    Math.atan2(p.y - SHEET.houseY, Math.max(60, p.x - SHEET.hackX))));
});

canvas.addEventListener('mousedown', () => {
  if (game.phase === 'endbreak') { game.end++; startEnd(); return; }
  if (game.phase === 'aim' && game.turnTeam === 0) {
    game.charging = true; game.power = 0; game.chargeDir = 1;
  } else if (game.phase === 'sliding') game.sweepHeld = true;
});

window.addEventListener('mouseup', () => {
  if (game.phase === 'aim' && game.turnTeam === 0 && game.charging) {
    game.charging = false;
    const speed = MIN_SPEED + game.power * (MAX_SPEED - MIN_SPEED);
    game.aiSweepAt = Infinity;
    throwStone(game.angle, speed, game.turn);
  }
  game.sweepHeld = false;
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'q') game.turn = -1;
  if (key === 'd' || key === 'e') game.turn = 1;
  if (key === ' ') { game.sweepHeld = true; event.preventDefault(); }
  if (key === 'm') sound.setMuted(!sound.isMuted());
  if (key === 'r') newMatch();
  if (key === 'enter' && game.phase === 'endbreak') { game.end++; startEnd(); }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') game.sweepHeld = false;
});

// --- screenshot scenes: real game states, arranged deterministically -----
function placeStone(team, x, y, spin = 0) {
  const s = makeStone(team, x, y);
  s.spin = spin;
  game.stones.push(s);
  return s;
}

function shotScene(name) {
  newMatch();
  game.end = 3; game.score = [3, 2];
  game.endScores = [[2, 0], [0, 2], null, null];
  game.hammer = 0;
  if (name === 'aim') {
    game.thrown = [5, 5]; game.turnTeam = 0;
    placeStone(1, SHEET.houseX - 12, SHEET.houseY + 26, 0.8);
    placeStone(0, SHEET.houseX + 52, SHEET.houseY - 44, 2.1);
    placeStone(1, SHEET.houseX - 210, SHEET.houseY - 18, 1.2);
    placeStone(0, SHEET.houseX - 66, SHEET.houseY + 74, 0.3);
    placeStone(1, SHEET.houseX + 96, SHEET.houseY + 58, 2.8);
    game.phase = 'aim'; game.angle = 0.055; game.turn = -1; game.power = 0.21;
    game.message = 'Your stone — aim, hold for weight, release to deliver.';
    updateShotStone(); updatePreview();
  } else if (name === 'play') {
    game.thrown = [6, 7]; game.turnTeam = 1;
    placeStone(0, SHEET.houseX - 8, SHEET.houseY + 14, 1.1);
    placeStone(1, SHEET.houseX + 44, SHEET.houseY - 38, 2.4);
    placeStone(0, SHEET.houseX - 58, SHEET.houseY - 62, 0.4);
    placeStone(1, SHEET.houseX - 104, SHEET.houseY + 30, 1.9);
    placeStone(0, SHEET.houseX - 226, SHEET.houseY - 12, 2.9);
    placeStone(1, SHEET.houseX + 88, SHEET.houseY + 72, 0.9);
    const sliding = placeStone(1, SHEET.houseX - 330, SHEET.houseY + 46, 1.6);
    sliding.vx = 210; sliding.vy = -26; sliding.moving = true; sliding.turn = -1;
    game.delivered = sliding;
    game.phase = 'sliding'; game.sweeping = true; game.aiSweepAt = 0;
    game.trails = [{ life: 1, points: Array.from({ length: 26 }, (_, i) => ({
      x: SHEET.hackX + 190 + i * 13.5,
      y: SHEET.houseY + 92 - i * 1.9 + Math.sin(i / 3.2) * 7,
    })) }];
    game.message = 'Azure delivers — brooms down, sweeping it onto the button…';
    updateShotStone();
  } else if (name === 'end') {
    game.thrown = [8, 8];
    placeStone(0, SHEET.houseX - 6, SHEET.houseY + 10, 1.4);
    placeStone(0, SHEET.houseX + 38, SHEET.houseY - 30, 2.2);
    placeStone(1, SHEET.houseX - 72, SHEET.houseY + 54, 0.6);
    placeStone(1, SHEET.houseX + 92, SHEET.houseY + 40, 2.7);
    placeStone(0, SHEET.houseX - 188, SHEET.houseY - 24, 1.0);
    game.end = 3;
    finishEnd();
  }
}

const shot = params.get('shot');
if (shot) shotScene(shot); else newMatch();
requestAnimationFrame(frame);
