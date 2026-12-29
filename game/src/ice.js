// ice.js — sheet geometry, the physics of a sliding stone, and the rules
// that decide what a finished delivery means. Pure functions only: the AI
// planner runs this same stepper on cloned stones to read a shot before
// throwing it, and the renderer never writes back into it.
//
// The sheet is drawn left to right in one frame: hack at the left, far hog
// line a third of the way down, the house big at the right. Logical units
// are canvas pixels on a 1160 x 500 sheet; stones are deliberately fat
// (38 px across) so a screenshot reads at quarter size.

export const SHEET_W = 1160;
export const SHEET_H = 500;
export const CENTER_Y = SHEET_H / 2;
export const HACK_X = 128;          // where the thrower releases
export const HOG_X = 480;           // far hog line
export const TEE_X = 900;           // centre of the house (the button)
export const BACK_X = 1085;         // back line, tangent to the 12-foot ring
export const R12 = 185;             // house rings, outside in
export const R8 = 124;
export const R4 = 62;
export const BUTTON_R = 21;
export const STONE_R = 19;

export const ENDS = 4;
export const STONES_PER_TEAM = 6;
export const FGZ_SHOTS = 4;         // opening deliveries that protect guards

const DT = 1 / 120;                 // fixed physics substep
const BASE_DECEL = 116;             // ice friction, px/s^2 at cruising speed
const CURL_ACCEL = 54;              // lateral curl scale; grows as stone slows
const RESTITUTION = 0.9;            // granite on granite
const STOP_SPEED = 4.2;
export const MIN_SPEED = 200;       // weight meter 0%
export const MAX_SPEED = 660;       // weight meter 100% (heavy takeout)

export const RED = 'red';
export const YELLOW = 'yellow';
export const other = (team) => (team === RED ? YELLOW : RED);

export function powerToSpeed(p) {
  return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.max(0, Math.min(1, p));
}
export function speedToPower(v) {
  return Math.max(0, Math.min(1, (v - MIN_SPEED) / (MAX_SPEED - MIN_SPEED)));
}

export const distToButton = (x, y) => Math.hypot(x - TEE_X, y - CENTER_Y);
export const inHouse = (x, y) => distToButton(x, y) <= R12 + STONE_R * 0.4;
export const inGuardZone = (x, y) =>
  x > HOG_X && x < TEE_X - R12 && Math.abs(y - CENTER_Y) < SHEET_H / 2 - STONE_R;
export const outOfPlay = (x, y) =>
  y < STONE_R * 0.55 || y > SHEET_H - STONE_R * 0.55 ||
  x - STONE_R > BACK_X || x < -STONE_R;

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin: 1, angle: Math.random() * Math.PI, dead: false, fade: 1,
  };
}
export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}
export const moving = (stones) =>
  stones.some((s) => !s.dead && Math.hypot(s.vx, s.vy) > 0);

// One physics substep. `sweep` is null or { team, strength } where strength
// 1 is one broom and 2 is the earned Second Broom; it eases friction and
// straightens curl for that team's fastest stone, the one being swept.
// hooks.onHit(speed, x, y) fires on stone contact for the clack.
export function stepPhysics(stones, sweep, hooks) {
  let swept = null;
  if (sweep) {
    let best = 0;
    for (const s of stones) {
      if (s.dead || s.team !== sweep.team) continue;
      const v = Math.hypot(s.vx, s.vy);
      if (v > best) { best = v; swept = s; }
    }
  }
  for (const s of stones) {
    if (s.dead) continue;
    const v = Math.hypot(s.vx, s.vy);
    if (v === 0) continue;
    const ux = s.vx / v, uy = s.vy / v;
    const isSwept = s === swept;
    const double = isSwept && sweep.strength >= 2;
    // Friction bites harder at low speed: the stone grabs and hooks late.
    let decel = BASE_DECEL * (0.91 + 34 / (v + 42));
    if (isSwept) decel *= double ? 0.56 : 0.76;
    // Curl: a turning stone bends toward its rotation, most as it slows.
    let curl = CURL_ACCEL * (v / (v + 18)) * (165 / (v + 92)) * s.spin;
    if (isSwept) curl *= double ? 0.18 : 0.42;
    if (isSwept && sweep.steer) curl += sweep.steer * 9;
    const nv = Math.max(0, v - decel * DT);
    s.vx = ux * nv + (-uy) * curl * DT;
    s.vy = uy * nv + ux * curl * DT;
    if (nv <= STOP_SPEED && decel * DT >= v - STOP_SPEED) { s.vx = 0; s.vy = 0; }
    s.x += s.vx * DT;
    s.y += s.vy * DT;
    s.angle += s.spin * DT * Math.min(1.6, v / 260);
  }
  // Stone on stone: equal masses, impulse along the line of centres.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.dead) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = ((1 + RESTITUTION) / 2) * rel;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the shooter's turn.
      if (Math.hypot(b.vx, b.vy) > 30) b.spin = a.spin;
      if (hooks && hooks.onHit) hooks.onHit(rel, (a.x + b.x) / 2, (a.y + b.y) / 2);
      if (hooks && hooks.onContact) hooks.onContact(a, b);
    }
  }
}

// Run a cloned position to rest. Used by the AI and the aim preview.
export function simulate(stones, sweep, maxSeconds = 9) {
  const sim = cloneStones(stones);
  const steps = Math.floor(maxSeconds / DT);
  for (let i = 0; i < steps; i++) {
    stepPhysics(sim, sweep, null);
    for (const s of sim) if (!s.dead && outOfPlay(s.x, s.y)) s.dead = true;
    if (!moving(sim)) break;
  }
  return sim;
}

// The path a delivery would take untouched, for the dotted aim preview.
export function previewPath(team, angle, power, spin, stones) {
  const ghost = makeStone(team, HACK_X, CENTER_Y);
  ghost.spin = spin;
  const v = powerToSpeed(power);
  ghost.vx = Math.cos(angle) * v;
  ghost.vy = Math.sin(angle) * v;
  const sim = [...cloneStones(stones), ghost];
  const mine = sim[sim.length - 1];
  const pts = [{ x: mine.x, y: mine.y }];
  for (let i = 0; i < 120 * 9; i++) {
    stepPhysics(sim, null, null);
    if (i % 14 === 0) pts.push({ x: mine.x, y: mine.y });
    if (outOfPlay(mine.x, mine.y) || !moving(sim)) break;
  }
  pts.push({ x: mine.x, y: mine.y });
  return pts;
}

// Who is counting right now, and for how many. Real curling scoring: the
// team owning the stone nearest the button scores one for each of its
// stones nearer than the opponent's best.
export function counting(stones) {
  const live = stones.filter((s) => !s.dead && inHouse(s.x, s.y));
  if (!live.length) return { team: null, points: 0, stones: [] };
  const sorted = [...live].sort(
    (a, b) => distToButton(a.x, a.y) - distToButton(b.x, b.y));
  const team = sorted[0].team;
  const mine = [];
  for (const s of sorted) {
    if (s.team !== team) break;
    mine.push(s);
  }
  return { team, points: mine.length, stones: mine };
}

export function bestDist(stones, team) {
  let best = Infinity;
  for (const s of stones) {
    if (s.dead || s.team !== team) continue;
    best = Math.min(best, distToButton(s.x, s.y));
  }
  return best;
}

// Did the thrower make the shot they called? Judged on the settled sheet
// against a snapshot from before the delivery.
export function callMade(call, team, delivered, before, after) {
  const foe = other(team);
  if (call === 'draw') {
    return !!delivered && !delivered.dead && inHouse(delivered.x, delivered.y);
  }
  if (call === 'guard') {
    return !!delivered && !delivered.dead && inGuardZone(delivered.x, delivered.y);
  }
  if (call === 'takeout') {
    for (const prev of before) {
      if (prev.team !== foe || prev.dead) continue;
      const now = after.find((s) => s.id === prev.id);
      const wasInHouse = inHouse(prev.x, prev.y);
      if (!now || now.dead) return true;               // knocked clean out
      if (wasInHouse && !inHouse(now.x, now.y)) return true; // cleared the house
    }
    return false;
  }
  return false;
}

// A small seeded RNG so a ?seed= match replays the same AI wobble.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
