// app.js — CALL THE WEIGHT: night curling where you name the shot before
// you throw it. This file owns the match: ends, hammer, calls, the Second
// Broom a made call earns, input, and the turn cycle between you and the
// opposing skip. Physics lives in ice.js, the skip's brain in ai.js, the
// rink's looks in paint.js, its noises in sound.js.
//
// A delivery in four beats: call it (1/2/3), aim with the mouse, hold and
// release for weight, then sweep your stone home. Four ends, six stones a
// side, real scoring, hog line and free-guard zone enforced.

import {
  CENTER_Y, ENDS, FGZ_SHOTS, HACK_X, HOG_X, RED, STONE_R, STONES_PER_TEAM,
  TEE_X, YELLOW, callMade, cloneStones, counting, inGuardZone, inHouse,
  makeStone, moving, mulberry32, other, outOfPlay, powerToSpeed, previewPath,
  stepPhysics,
} from './ice.js';
import { aiWantsSweep, planShot } from './ai.js';
import { RinkSound } from './sound.js';
import { SHEET_X, SHEET_Y, VIEW_H, VIEW_W, draw } from './paint.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const sfx = new RinkSound();
const params = new URLSearchParams(location.search);
const rng = mulberry32(Number(params.get('seed')) || 1228);

const CALL_TICK = { guard: 0.3, draw: 0.51, takeout: 0.84 };
const CALL_NAME = { guard: 'GUARD', draw: 'DRAW', takeout: 'TAKEOUT' };

const state = {
  screen: 'title', phase: 'call', time: 0,
  end: 1, score: { [RED]: 0, [YELLOW]: 0 }, ends: [],
  hammer: YELLOW, turn: RED, thrown: { [RED]: 0, [YELLOW]: 0 },
  stones: [], delivered: null, call: null,
  secondBroom: { [RED]: false, [YELLOW]: false }, activeDouble: false,
  callsMade: { [RED]: 0, [YELLOW]: 0 }, callsTried: { [RED]: 0, [YELLOW]: 0 },
  aim: { angle: 0, power: 0.51, spin: 1 }, aimPoint: null, preview: null,
  callTarget: null, sweeping: false, trail: [], track: [],
  status: 'NIGHT CURLING', hint: '', banner: null, bannerSub: null,
  bannerTeam: RED, shout: null, countingStones: [],
  endTitle: '', endLine: '', endNote: '', endButton: '',
  mode: 'ai', difficulty: 'skip', paused: false, help: false, muted: false,
  frozen: false,
};
let hits = [];
let pending = null;            // { t, fn } one-shot timer
let beforeShot = null;         // snapshot for call/FGZ judgement
let deliveriesBefore = 0;
let contactMade = false;
let aiPlan = null;
let mouse = { x: 900, y: 360, down: false, speed: 0, lastX: 900, lastY: 360 };
let spaceDown = false;
let chargeT = 0;
let trailT = 0;
let shoutT = 0;

const humanTurn = () => state.mode === '2p' || state.turn === RED;
const teamName = (t) => (t === RED ? 'Red' : 'Yellow');
const after = (t, fn) => { pending = { t, fn }; };

function refreshText() {
  const mine = humanTurn();
  if (state.screen !== 'play') {
    state.status = 'NIGHT CURLING';
    state.hint = 'Call the shot. Make the call. Earn the Second Broom.';
    return;
  }
  const who = state.mode === '2p' ? teamName(state.turn).toUpperCase()
    : mine ? 'YOU' : 'YELLOW';
  if (state.phase === 'call') {
    state.status = `${who} TO THROW`;
    state.hint = mine
      ? 'Call it first: 1 Draw, 2 Guard, 3 Takeout. Make the call, earn a Second Broom.'
      : 'The skip is reading the house…';
  } else if (state.phase === 'aim' || state.phase === 'charge') {
    state.status = `${who} CALLED: ${CALL_NAME[state.call]}`;
    state.hint = mine
      ? 'Mouse aims, A/D turns the handle. Hold and release for weight.'
      : `Yellow called ${CALL_NAME[state.call].toLowerCase()}. Watch the line.`;
  } else if (state.phase === 'slide') {
    state.status = `${who} CALLED: ${CALL_NAME[state.call]}`;
    state.hint = mine
      ? (state.activeDouble
        ? 'SECOND BROOM down — hold and wiggle to carry it and hold the line.'
        : 'Hold mouse or Space to sweep. Wiggle across the path to work harder.')
      : 'Yellow is sweeping. Their call stands or falls on this stone.';
  } else if (state.phase === 'settle') {
    state.hint = state.settleNote || '';
  }
}

function newMatch() {
  state.score = { [RED]: 0, [YELLOW]: 0 };
  state.ends = [];
  state.callsMade = { [RED]: 0, [YELLOW]: 0 };
  state.callsTried = { [RED]: 0, [YELLOW]: 0 };
  state.secondBroom = { [RED]: false, [YELLOW]: false };
  state.hammer = YELLOW;                 // you throw first, Yellow holds hammer
  state.screen = 'play';
  state.frozen = false;
  startEnd(1);
}

function startEnd(n) {
  state.end = n;
  state.stones = [];
  state.delivered = null;
  state.thrown = { [RED]: 0, [YELLOW]: 0 };
  state.countingStones = [];
  state.trail = []; state.track = [];
  state.turn = other(state.hammer);
  beginTurn();
}

function beginTurn() {
  state.call = null;
  state.banner = null; state.bannerSub = null;
  state.callTarget = null; state.preview = null;
  state.aim = { angle: 0, power: 0.51, spin: state.aim.spin || 1 };
  if (humanTurn()) {
    state.phase = 'call';
  } else {
    state.phase = 'aiThink';
    after(1.0, aiDecide);
  }
  refreshText();
}

function chooseCall(call) {
  if (state.phase !== 'call' || !humanTurn()) return;
  setCall(call);
  sfx.wake(); sfx.call();
}

function setCall(call) {
  state.call = call;
  state.phase = 'aim';
  state.aim.power = CALL_TICK[call];
  state.callTarget = callTargetFor(call, state.turn);
  updatePreview();
  refreshText();
}

function callTargetFor(call, team) {
  if (call === 'draw') return { x: TEE_X, y: CENTER_Y };
  if (call === 'guard') return { x: TEE_X - 305, y: CENTER_Y };
  const foes = state.stones.filter((s) => !s.dead && s.team === other(team));
  const inHouseFoes = foes.filter((s) => inHouse(s.x, s.y))
    .sort((a, b) => Math.hypot(a.x - TEE_X, a.y - CENTER_Y) -
                    Math.hypot(b.x - TEE_X, b.y - CENTER_Y));
  const target = inHouseFoes[0] || foes[0];
  return target ? { x: target.x, y: target.y } : { x: TEE_X, y: CENTER_Y };
}

function aiDecide() {
  aiPlan = planShot(state.stones, state.turn, {
    hammer: state.hammer,
    stonesLeft: STONES_PER_TEAM - state.thrown[state.turn],
    end: state.end,
    scoreDiff: state.score[state.turn] - state.score[other(state.turn)],
    fgzActive: state.thrown[RED] + state.thrown[YELLOW] < FGZ_SHOTS,
    difficulty: state.difficulty,
    rng,
  });
  state.aim.spin = aiPlan.spin;
  state.aim.angle = aiPlan.angle;
  state.aim.power = aiPlan.power;
  setCall(aiPlan.call);
  state.aim.power = aiPlan.power;        // setCall resets to the tick; keep plan
  state.aimPoint = {
    x: HACK_X + Math.cos(aiPlan.angle) * 700,
    y: CENTER_Y + Math.sin(aiPlan.angle) * 700,
  };
  updatePreview();
  after(0.85, () => deliver(aiPlan.angle, aiPlan.power, aiPlan.spin));
}

function deliver(angle, power, spin) {
  const stone = makeStone(state.turn, HACK_X, CENTER_Y);
  stone.spin = spin;
  const v = powerToSpeed(power);
  stone.vx = Math.cos(angle) * v;
  stone.vy = Math.sin(angle) * v;
  beforeShot = cloneStones(state.stones);
  deliveriesBefore = state.thrown[RED] + state.thrown[YELLOW];
  contactMade = false;
  state.stones.push(stone);
  state.delivered = stone;
  state.thrown[state.turn]++;
  state.callsTried[state.turn]++;
  state.activeDouble = state.secondBroom[state.turn];
  state.secondBroom[state.turn] = false;
  state.phase = 'slide';
  state.preview = null;
  state.banner = `CALLED: ${CALL_NAME[state.call]}`;
  state.bannerTeam = state.turn;
  state.bannerSub = state.activeDouble ? 'SECOND BROOM ACTIVE' : null;
  sfx.wake(); sfx.release();
  refreshText();
}

function settle() {
  const team = state.turn;
  const stone = state.delivered;
  let note = '';
  // Free-guard zone: a protected guard knocked out restores the sheet and
  // the offending stone comes off.
  let violation = false;
  if (deliveriesBefore < FGZ_SHOTS) {
    for (const prev of beforeShot) {
      if (prev.team === team || !inGuardZone(prev.x, prev.y)) continue;
      const now = state.stones.find((s) => s.id === prev.id);
      if (!now || now.dead) violation = true;
    }
  }
  if (violation) {
    state.stones = cloneStones(beforeShot);
    state.delivered = null;
    note = 'Free-guard zone: that guard was protected. Stone off, sheet restored.';
    shout('PROTECTED GUARD');
  } else {
    // Hog line: short of it and touching nothing, the stone comes off.
    if (stone && !stone.dead && stone.x + STONE_R < HOG_X && !contactMade) {
      stone.dead = true;
      note = 'Short of the hog line and touching nothing — stone removed.';
      shout('HOGGED');
    }
    const made = !violation &&
      callMade(state.call, team, stone, beforeShot, state.stones);
    if (made) {
      state.callsMade[team]++;
      state.secondBroom[team] = true;
      shout('CALL MADE — SECOND BROOM');
      sfx.made();
      note = `${teamName(team)} made the ${state.call}. ` +
        'A Second Broom waits on their next stone.';
    } else if (!note) {
      sfx.missed();
      note = `${teamName(team)} called ${state.call} and missed it. No broom earned.`;
    }
  }
  state.stones = state.stones.filter((s) => !s.dead);
  state.delivered = null;
  state.settleNote = note;
  state.phase = 'settle';
  state.status = note.split('.')[0].toUpperCase();
  refreshText();
  after(1.5, () => {
    state.banner = null; state.bannerSub = null; state.shout = null;
    if (state.thrown[RED] >= STONES_PER_TEAM &&
        state.thrown[YELLOW] >= STONES_PER_TEAM) {
      endEnd();
    } else {
      state.turn = other(state.turn);
      beginTurn();
    }
  });
}

function endEnd() {
  const count = counting(state.stones);
  const record = { [RED]: 0, [YELLOW]: 0 };
  if (count.team) {
    record[count.team] = count.points;
    state.score[count.team] += count.points;
    state.hammer = other(count.team);
  }
  state.ends.push(record);
  state.countingStones = count.stones;
  sfx.score(count.points);
  const tied = state.score[RED] === state.score[YELLOW];
  const matchDone = state.end >= ENDS && !tied;
  if (matchDone) {
    state.screen = 'over';
    const winner = state.score[RED] > state.score[YELLOW] ? RED : YELLOW;
    state.endTitle = `${teamName(winner)} Wins the Sheet`;
    state.endLine = `RED ${state.score[RED]} — YELLOW ${state.score[YELLOW]}`;
  } else {
    state.screen = 'end';
    state.endTitle = state.end > ENDS ? 'Extra End Complete' : `End ${state.end} Complete`;
    state.endLine = count.team
      ? `${teamName(count.team).toUpperCase()} SCORES ${count.points}`
      : 'BLANK END — NO SCORE';
    state.endNote = count.team
      ? `${count.points} counting stone${count.points > 1 ? 's' : ''} closer to the ` +
        `button. ${teamName(state.hammer)} takes the hammer next end.`
      : `Nobody counts. ${teamName(state.hammer)} keeps the hammer.`;
    state.endButton = state.end >= ENDS ? 'PLAY THE EXTRA END' : `START END ${state.end + 1}`;
  }
  state.phase = 'call';
  refreshText();
}

function shout(text) {
  state.shout = text;
  shoutT = 1.6;
}

function updatePreview() {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  state.preview = previewPath(
    state.turn, state.aim.angle, state.aim.power, state.aim.spin, state.stones);
}

// ---- simulation ----------------------------------------------------------

function update(dt) {
  state.time += dt;
  if (shoutT > 0) { shoutT -= dt; if (shoutT <= 0) state.shout = null; }
  for (const pts of [state.trail, state.track]) {
    for (const p of pts) p.age += dt;
    while (pts.length && pts[0].age > 7.5) pts.shift();
  }
  if (state.frozen || state.paused || state.help) return;
  if (pending) {
    pending.t -= dt;
    if (pending.t <= 0) { const fn = pending.fn; pending = null; fn(); }
  }
  if (state.phase === 'charge') {
    chargeT += dt;
    state.aim.power = Math.min(1, chargeT / 1.6);
    updatePreview();
  }
  if (state.phase !== 'slide') { sfx.bed(0, false, false, state.time); return; }

  const stone = state.delivered;
  const wantSweep = humanTurn()
    ? (mouse.down || spaceDown)
    : aiWantsSweep(state);
  state.sweeping = !!wantSweep && stone && !stone.dead &&
    Math.hypot(stone.vx, stone.vy) > 30;
  let sweep = null;
  if (state.sweeping) {
    const mouseSheetY = mouse.y - SHEET_Y;
    const steer = humanTurn()
      ? Math.max(-1, Math.min(1, (mouseSheetY - stone.y) / 170))
      : 0;
    sweep = {
      team: state.turn,
      strength: state.activeDouble ? 2 : 1,
      steer,
    };
    if (humanTurn() && mouse.speed > 900 && Math.random() < dt * 0.7) {
      shout(state.activeDouble ? 'HARD! HARD!' : 'HARD!');
    }
  }

  const substeps = Math.max(1, Math.round(dt * 120));
  for (let i = 0; i < substeps; i++) {
    stepPhysics(state.stones, sweep, {
      onHit: (speed) => sfx.clack(speed),
      onContact: (a, b) => {
        if (stone && (a.id === stone.id || b.id === stone.id)) contactMade = true;
      },
    });
    for (const s of state.stones) {
      if (!s.dead && outOfPlay(s.x, s.y)) s.dead = true;
    }
  }
  for (const s of state.stones) if (s.dead) s.fade = Math.max(0, s.fade - dt * 2.2);

  trailT -= dt;
  if (stone && !stone.dead && trailT <= 0) {
    trailT = 0.035;
    state.track.push({ x: stone.x, y: stone.y, age: 0, strength: 1 });
    if (state.sweeping) {
      state.trail.push({
        x: stone.x, y: stone.y, age: 0,
        strength: state.activeDouble ? 2 : 1,
      });
    }
  }
  const fastest = Math.max(0, ...state.stones
    .filter((s) => !s.dead).map((s) => Math.hypot(s.vx, s.vy)));
  sfx.bed(fastest, state.sweeping, state.activeDouble, state.time);
  if (!moving(state.stones)) settle();
}

// ---- input ---------------------------------------------------------------

function toStage(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (VIEW_W / rect.width),
    y: (ev.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

canvas.addEventListener('mousemove', (ev) => {
  const p = toStage(ev);
  mouse.speed = mouse.speed * 0.7 +
    Math.hypot(p.x - mouse.lastX, p.y - mouse.lastY) * 18;
  mouse.lastX = p.x; mouse.lastY = p.y;
  mouse.x = p.x; mouse.y = p.y;
  if (state.screen === 'play' && humanTurn() &&
      (state.phase === 'aim' || state.phase === 'charge')) {
    const sheetX = p.x - SHEET_X, sheetY = p.y - SHEET_Y;
    state.aimPoint = { x: sheetX, y: sheetY };
    const angle = Math.atan2(sheetY - CENTER_Y, Math.max(60, sheetX - HACK_X));
    state.aim.angle = Math.max(-0.17, Math.min(0.17, angle));
    updatePreview();
  }
});

canvas.addEventListener('mousedown', (ev) => {
  sfx.wake();
  const p = toStage(ev);
  mouse.x = p.x; mouse.y = p.y;
  const hit = hits.find((h) => p.x >= h.x && p.x <= h.x + h.w &&
                               p.y >= h.y && p.y <= h.y + h.h);
  if (hit) { press(hit.id); return; }
  mouse.down = true;
  if (state.screen === 'play' && humanTurn() && state.phase === 'aim') {
    state.phase = 'charge';
    chargeT = 0;
    state.aim.power = 0;
    refreshText();
  }
});
window.addEventListener('mouseup', () => {
  const wasDown = mouse.down;
  mouse.down = false;
  if (wasDown && state.phase === 'charge' && humanTurn()) {
    deliver(state.aim.angle, state.aim.power, state.aim.spin);
  }
});

function press(id) {
  if (id.startsWith('call:')) chooseCall(id.slice(5));
  else if (id.startsWith('spin:')) {
    state.aim.spin = Number(id.slice(5));
    updatePreview();
  } else if (id.startsWith('diff:')) state.difficulty = id.slice(5);
  else if (id === 'mode') state.mode = state.mode === '2p' ? 'ai' : '2p';
  else if (id === 'start' || id === 'rematch') newMatch();
  else if (id === 'next') { state.screen = 'play'; startEnd(state.end + 1); }
  else if (id === 'pause') state.paused = !state.paused;
  else if (id === 'mute') { state.muted = !state.muted; sfx.muted = state.muted; }
  else if (id === 'restart') { state.screen = 'title'; state.phase = 'call'; refreshText(); }
}

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === ' ') {
    ev.preventDefault();
    if (!spaceDown && state.screen === 'play' && humanTurn() && state.phase === 'aim') {
      sfx.wake();
      state.phase = 'charge'; chargeT = 0; state.aim.power = 0; refreshText();
    }
    spaceDown = true;
  } else if (k === '1') chooseCall('draw');
  else if (k === '2') chooseCall('guard');
  else if (k === '3') chooseCall('takeout');
  else if (k === 'a' || k === 'arrowleft') { state.aim.spin = -1; updatePreview(); }
  else if (k === 'd' || k === 'arrowright') { state.aim.spin = 1; updatePreview(); }
  else if (k === 'arrowup') { state.aim.angle -= 0.006; updatePreview(); }
  else if (k === 'arrowdown') { state.aim.angle += 0.006; updatePreview(); }
  else if (k === 'p') state.paused = !state.paused;
  else if (k === 'm') { state.muted = !state.muted; sfx.muted = state.muted; }
  else if (k === 'h') state.help = !state.help;
  else if (k === 'escape') state.help = false;
  else if (k === 'r') press('restart');
  else if (k === 'enter') {
    if (state.screen === 'title' || state.screen === 'over') newMatch();
    else if (state.screen === 'end') press('next');
  }
});
window.addEventListener('keyup', (ev) => {
  if (ev.key === ' ') {
    spaceDown = false;
    if (state.phase === 'charge' && humanTurn()) {
      deliver(state.aim.angle, state.aim.power, state.aim.spin);
    }
  }
});

function fit() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

// ---- screenshot staging ----------------------------------------------------
// ?shot=cover|play|draw|score freezes a composed mid-end sheet: both
// teams in and around the house, a brush trail on the ice, end, hammer
// and score on screen. Real renders of the game's own code, held still.

function stageShot(name) {
  state.frozen = true;
  state.end = 2;
  state.score = { [RED]: 2, [YELLOW]: 1 };
  state.hammer = RED;
  state.turn = RED;
  state.thrown = { [RED]: 3, [YELLOW]: 2 };
  state.secondBroom = { [RED]: true, [YELLOW]: false };
  const put = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle; return s;
  };
  state.stones = [
    put(YELLOW, TEE_X - 8, CENTER_Y - 6, 0.4),
    put(RED, TEE_X + 46, CENTER_Y + 48, 1.1),
    put(YELLOW, TEE_X - 72, CENTER_Y - 88, -0.5),
    put(RED, TEE_X - 288, CENTER_Y + 46, 0.2),
    put(YELLOW, TEE_X - 252, CENTER_Y - 64, 0.9),
  ];
  // A swept path curving in toward the house, fresher near the stone.
  state.trail = [];
  for (let i = 0; i <= 46; i++) {
    const t = i / 46;
    state.trail.push({
      x: 430 + t * 330,
      y: CENTER_Y + 58 - Math.sin(t * Math.PI * 0.72) * 66 + t * 6,
      age: (1 - t) * 3.4, strength: 2,
    });
  }
  state.track = state.trail.map((p) => ({ ...p, strength: 1 }));

  if (name === 'cover') {
    state.screen = 'title'; state.phase = 'call';
    state.stones.push(put(RED, TEE_X - 18, CENTER_Y - 12, 0.7));
    state.status = 'YOU CALLED: DRAW';
  } else if (name === 'play') {
    state.screen = 'play'; state.phase = 'slide';
    state.call = 'takeout'; state.activeDouble = true; state.sweeping = true;
    const stone = put(RED, 768, CENTER_Y - 14, 0.3);
    stone.vx = 430; stone.vy = 12; stone.spin = 1;
    state.stones.push(stone);
    state.delivered = stone;
    state.banner = 'CALLED: TAKEOUT';
    state.bannerSub = 'SECOND BROOM ACTIVE';
    state.bannerTeam = RED;
    state.callTarget = { x: TEE_X - 8, y: CENTER_Y - 6 };
    state.aimPoint = { x: TEE_X - 8, y: CENTER_Y - 6 };
    state.aim.power = 0.84;
    state.status = 'YOU CALLED: TAKEOUT';
    state.hint = 'SECOND BROOM down — hold and wiggle to carry it and hold the line.';
  } else if (name === 'draw') {
    state.screen = 'play'; state.phase = 'aim';
    state.call = 'draw';
    state.aim = { angle: -0.045, power: 0.51, spin: 1 };
    state.aimPoint = { x: TEE_X - 40, y: CENTER_Y - 34 };
    state.callTarget = { x: TEE_X, y: CENTER_Y };
    state.banner = 'CALLED: DRAW';
    state.bannerSub = 'SECOND BROOM READY';
    state.bannerTeam = RED;
    updatePreview();
    state.status = 'YOU CALLED: DRAW';
    state.hint = 'Mouse aims, A/D turns the handle. Hold and release for weight.';
  } else if (name === 'score') {
    state.screen = 'end'; state.phase = 'call';
    state.score = { [RED]: 4, [YELLOW]: 1 };
    state.hammer = YELLOW;
    state.thrown = { [RED]: 6, [YELLOW]: 6 };
    state.stones = [
      put(RED, TEE_X - 12, CENTER_Y - 8, 0.5),
      put(RED, TEE_X + 40, CENTER_Y - 30, 1.2),
      put(YELLOW, TEE_X + 64, CENTER_Y + 70, -0.4),
      put(YELLOW, TEE_X - 96, CENTER_Y - 92, 0.8),
      put(RED, TEE_X - 282, CENTER_Y + 14, 0.1),
    ];
    state.countingStones = [state.stones[0], state.stones[1]];
    state.endTitle = 'End 2 Complete';
    state.endLine = 'RED SCORES 2';
    state.endNote = '2 counting stones closer to the button. Yellow takes the hammer next end.';
    state.endButton = 'START END 3';
    state.status = 'RED SCORES 2';
    state.hint = 'Call the shot. Make the call. Earn the Second Broom.';
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else {
  // Title over a live sheet, so the first frame already shows the game.
  stageShot('cover');
  state.frozen = false;
  state.screen = 'title';
  refreshText();
}

window.__curling = {
  summary() {
    return {
      screen: state.screen, phase: state.phase,
      score: { ...state.score }, end: state.end, hammer: state.hammer,
      turn: state.turn, call: state.call,
      secondBroom: { ...state.secondBroom },
      thrown: { ...state.thrown },
      stones: state.stones.filter((s) => !s.dead).map((s) => ({
        team: s.team, x: Math.round(s.x), y: Math.round(s.y),
        inHouse: inHouse(s.x, s.y),
      })),
      callsMade: { ...state.callsMade }, callsTried: { ...state.callsTried },
    };
  },
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  hits = draw(g, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
