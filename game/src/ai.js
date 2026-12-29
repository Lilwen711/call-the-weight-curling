// ai.js — the opposing skip. It does not follow a script: for every stone
// it lays out candidate deliveries (draws to open ice, guards in front,
// takeouts at each rival stone), runs each one through the real physics
// stepper on a cloned sheet, and scores the position that would result.
// The call it announces is the shot it actually picked, so when it says
// TAKEOUT the stone coming down the sheet really is hunting yours.
//
// Difficulty is execution, not intelligence: a club skip reads the same
// sheet but wobbles more on release.

import {
  CENTER_Y, HACK_X, RED, STONE_R, TEE_X, bestDist, callMade, cloneStones,
  counting, inGuardZone, inHouse, makeStone, other, powerToSpeed, simulate,
} from './ice.js';

export const DIFFICULTY = {
  club:     { label: 'Club',     angleWobble: 0.011, powerWobble: 0.028 },
  skip:     { label: 'Skip',     angleWobble: 0.006, powerWobble: 0.016 },
  champion: { label: 'Champion', angleWobble: 0.003, powerWobble: 0.009 },
};

// How good a settled sheet looks for `team`. Counting stones dominate;
// shot stone and guards break ties; a made call is worth a nudge because
// the Second Broom it earns bends the next delivery.
function evaluate(after, team, call, deliveredId, before, ctx) {
  const foe = other(team);
  const count = counting(after);
  let score = 0;
  if (count.team === team) score += count.points * 3.1;
  if (count.team === foe) score -= count.points * 3.1;
  const myBest = bestDist(after, team);
  const foeBest = bestDist(after, foe);
  if (myBest < 400) score += (400 - myBest) / 260;
  if (foeBest < 400) score -= (400 - foeBest) / 300;
  for (const s of after) {
    if (s.dead) continue;
    if (inGuardZone(s.x, s.y)) score += s.team === team ? 0.34 : -0.3;
    if (inHouse(s.x, s.y) && s.team === team) score += 0.22;
  }
  const delivered = after.find((s) => s.id === deliveredId);
  if (!delivered || delivered.dead) score -= 1.1;
  if (callMade(call, team, delivered, before, after)) score += 0.85;
  // With hammer and the last stone, points are the whole end. Without
  // hammer late, a blank end (nobody counting) keeps the hammer coming.
  if (ctx.lastStone && ctx.hammer === team) score *= 1.35;
  if (ctx.lateEnd && ctx.hammer !== team && count.team === null) score += 0.7;
  if (ctx.protectingLead && call === 'guard') score += 0.35;
  if (ctx.chasing && call === 'takeout') score += 0.3;
  return score;
}

function tryShot(stones, team, call, angle, power, spin, before, ctx) {
  const stone = makeStone(team, HACK_X, CENTER_Y);
  stone.spin = spin;
  const v = powerToSpeed(power);
  stone.vx = Math.cos(angle) * v;
  stone.vy = Math.sin(angle) * v;
  const after = simulate([...cloneStones(stones), stone], null);
  return {
    call, angle, power, spin,
    value: evaluate(after, team, call, stone.id, before, ctx),
  };
}

// Pick a shot. ctx: { hammer, stonesLeft (mine, incl. this one), end,
// scoreDiff (mine - theirs), fgzActive, difficulty, rng }
export function planShot(stones, team, ctx) {
  const foe = other(team);
  const before = cloneStones(stones);
  const evalCtx = {
    hammer: ctx.hammer,
    lastStone: ctx.stonesLeft <= 1,
    lateEnd: ctx.stonesLeft <= 2,
    protectingLead: ctx.scoreDiff > 0 && ctx.end >= 3,
    chasing: ctx.scoreDiff < 0,
  };
  const candidates = [];
  const foeInHouse = stones.filter((s) => !s.dead && s.team === foe && inHouse(s.x, s.y));
  const foeGuards = stones.filter((s) => !s.dead && s.team === foe && inGuardZone(s.x, s.y));

  // Draws: a fan of lines and weights around button weight. The aim point
  // shifts to the open side when the middle is plugged.
  for (const spin of [1, -1]) {
    for (let power = 0.42; power <= 0.601; power += 0.03) {
      for (let a = -0.075; a <= 0.0751; a += 0.025) {
        candidates.push(tryShot(stones, team, 'draw', a, power, spin, before, evalCtx));
      }
    }
  }
  // Guards: lighter weight, finishing in front of the house. Worth more
  // when we already sit shot stone behind where the guard would land.
  for (const spin of [1, -1]) {
    for (let power = 0.2; power <= 0.381; power += 0.03) {
      for (let a = -0.06; a <= 0.0601; a += 0.03) {
        candidates.push(tryShot(stones, team, 'guard', a, power, spin, before, evalCtx));
      }
    }
  }
  // Takeouts: at every rival stone that matters. During the free-guard
  // window the guards are untouchable, so only house stones are targets.
  const targets = [...foeInHouse, ...(ctx.fgzActive ? [] : foeGuards)];
  for (const target of targets) {
    const base = Math.atan2(target.y - CENTER_Y, target.x - HACK_X);
    for (const spin of [1, -1]) {
      for (const power of [0.6, 0.7, 0.8, 0.9]) {
        for (let da = -0.03; da <= 0.0301; da += 0.015) {
          candidates.push(
            tryShot(stones, team, 'takeout', base + da, power, spin, before, evalCtx));
        }
      }
    }
  }

  candidates.sort((x, y) => y.value - x.value);
  // A skip does not always take the computer's favourite: pick among the
  // near-best so the same position does not always draw the same answer,
  // then add release wobble by difficulty.
  const top = candidates[0].value;
  const nearBest = candidates.filter((c) => c.value > top - 0.45);
  const pick = nearBest[Math.floor(ctx.rng() * Math.min(nearBest.length, 6))];
  const diff = DIFFICULTY[ctx.difficulty] || DIFFICULTY.skip;
  const gauss = () => (ctx.rng() + ctx.rng() + ctx.rng() - 1.5) / 1.5;
  return {
    call: pick.call,
    angle: pick.angle + gauss() * diff.angleWobble,
    power: Math.max(0.05, Math.min(1, pick.power + gauss() * diff.powerWobble)),
    spin: pick.spin,
  };
}

// Should the AI's sweepers be working right now? Sweep when the stone is
// running light for its call or drifting off the called line.
export function aiWantsSweep(state) {
  const stone = state.delivered;
  if (!stone || stone.dead) return false;
  const v = Math.hypot(stone.vx, stone.vy);
  if (v < 40 || stone.x > TEE_X - 60) return false;
  if (state.call === 'draw' || state.call === 'guard') {
    // Projected resting place without help, roughly: v^2 / 2a ahead.
    const reach = stone.x + (v * v) / (2 * 116);
    const want = state.call === 'draw' ? TEE_X - 30 : TEE_X - 330;
    if (reach < want) return true;
  }
  // Straighten a stone curling away from the middle on a takeout line.
  if (state.call === 'takeout' && Math.abs(stone.y - CENTER_Y) > STONE_R * 2.2) {
    return Math.sign(stone.y - CENTER_Y) === stone.spin;
  }
  return false;
}

export { RED };
