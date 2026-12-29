// paint.js — the rink at night. Deep blue ice under warm boards, red and
// yellow granite, a frosted brush trail where the brooms have been. The
// static sheet (boards, ice, house, lines, lamp pools) is painted once to
// an offscreen canvas; everything that moves is drawn per frame on top.
//
// Layout on the 1280x720 stage: score plates across the top, the sheet
// filling the middle, call buttons and the weight meter along the bottom.
// Nothing decorative competes with the sheet — at quarter size you should
// still read house, stones, trail, end, hammer and score in one glance.

import {
  BACK_X, BUTTON_R, CENTER_Y, HACK_X, HOG_X, R12, R4, R8, RED, SHEET_H,
  SHEET_W, STONE_R, TEE_X, YELLOW, mulberry32,
} from './ice.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SHEET_X = 60;          // sheet origin on stage
export const SHEET_Y = 116;
const sx = (x) => SHEET_X + x;
const sy = (y) => SHEET_Y + y;

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const TEAM_COLOR = { [RED]: '#d63a2f', [YELLOW]: '#f2b01e' };
const TEAM_DARK = { [RED]: '#8e2018', [YELLOW]: '#9a6d08' };
const CREAM = '#f4e8cf';
const AMBER = '#e8a33d';

let sheetCache = null;

function paintSheet() {
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d');
  const rng = mulberry32(20261229);

  // Room: dark warm surround.
  const room = g.createRadialGradient(640, 330, 200, 640, 380, 900);
  room.addColorStop(0, '#2a1a0f'); room.addColorStop(1, '#0d0704');
  g.fillStyle = room; g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Cedar boards framing the ice.
  const bx = SHEET_X - 28, by = SHEET_Y - 28;
  const bw = SHEET_W + 56, bh = SHEET_H + 56;
  const wood = g.createLinearGradient(0, by, 0, by + bh);
  wood.addColorStop(0, '#6b4423'); wood.addColorStop(0.5, '#4a2c17');
  wood.addColorStop(1, '#5d3a1e');
  g.fillStyle = wood;
  roundRect(g, bx, by, bw, bh, 14); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.stroke();
  // Plank seams and grain.
  g.strokeStyle = 'rgba(30,16,6,.35)'; g.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const y = by + rng() * bh;
    g.beginPath(); g.moveTo(bx + 4, y);
    g.bezierCurveTo(bx + bw * 0.3, y + rng() * 4 - 2, bx + bw * 0.7, y + rng() * 4 - 2, bx + bw - 4, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(244,232,207,.16)';
  roundRect(g, bx + 3, by + 3, bw - 6, bh - 6, 11); g.stroke();

  // Ice: deep night blue, lighter where the lamps pool.
  const ice = g.createLinearGradient(SHEET_X, SHEET_Y, SHEET_X + SHEET_W, SHEET_Y + SHEET_H);
  ice.addColorStop(0, '#0d2338'); ice.addColorStop(0.45, '#16395c');
  ice.addColorStop(0.78, '#1b4468'); ice.addColorStop(1, '#122c47');
  g.fillStyle = ice;
  g.fillRect(SHEET_X, SHEET_Y, SHEET_W, SHEET_H);

  // Pebble and skate scratches, frozen into the surface.
  for (let i = 0; i < 2600; i++) {
    const x = SHEET_X + rng() * SHEET_W, y = SHEET_Y + rng() * SHEET_H;
    g.fillStyle = rng() > 0.5 ? 'rgba(210,230,248,.05)' : 'rgba(4,12,22,.09)';
    g.fillRect(x, y, 1.6, 1.6);
  }
  g.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = SHEET_X + rng() * SHEET_W, y = SHEET_Y + rng() * SHEET_H;
    const len = 24 + rng() * 130, ang = (rng() - 0.5) * 0.5;
    g.strokeStyle = `rgba(200,224,246,${0.025 + rng() * 0.05})`;
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  }

  // Lamp pools: five warm ellipses down each side, light on ice.
  for (let i = 0; i < 5; i++) {
    const x = SHEET_X + 130 + i * 235;
    for (const yEdge of [SHEET_Y + 6, SHEET_Y + SHEET_H - 6]) {
      const pool = g.createRadialGradient(x, yEdge, 4, x, yEdge, 190);
      pool.addColorStop(0, 'rgba(255,186,92,.20)');
      pool.addColorStop(1, 'rgba(255,186,92,0)');
      g.fillStyle = pool;
      g.save(); g.translate(x, yEdge); g.scale(1, 0.42);
      g.beginPath(); g.arc(0, 0, 190, 0, Math.PI * 2); g.fill(); g.restore();
    }
    // The lamp fixtures themselves, set into the boards.
    for (const yEdge of [by + 13, by + bh - 13]) {
      g.fillStyle = '#241407';
      roundRect(g, x - 21, yEdge - 5, 42, 10, 5); g.fill();
      g.fillStyle = '#ffd9a0';
      roundRect(g, x - 15, yEdge - 2.4, 30, 4.8, 2.4); g.fill();
    }
  }

  // House rings, outside in: pale twelve, navy eight, crimson four, button.
  const hx = sx(TEE_X), hy = sy(CENTER_Y);
  const ring = (r, fill) => {
    g.beginPath(); g.arc(hx, hy, r, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill();
  };
  ring(R12, 'rgba(168,199,228,.92)');
  ring(R8, '#173a5c');
  ring(R4, 'rgba(166,58,58,.94)');
  ring(BUTTON_R, '#f2e3c2');
  g.strokeStyle = 'rgba(10,24,40,.35)'; g.lineWidth = 1.5;
  for (const r of [R12, R8, R4, BUTTON_R]) {
    g.beginPath(); g.arc(hx, hy, r, 0, Math.PI * 2); g.stroke();
  }

  // Lines: centre, tee, back, and the red hog line a stone must cross.
  g.strokeStyle = 'rgba(226,238,250,.4)'; g.lineWidth = 2;
  line(g, sx(30), hy, sx(SHEET_W - 24), hy);
  line(g, hx, sy(26), hx, sy(SHEET_H - 26));
  line(g, sx(BACK_X), sy(26), sx(BACK_X), sy(SHEET_H - 26));
  g.strokeStyle = 'rgba(214,58,47,.75)'; g.lineWidth = 4;
  line(g, sx(HOG_X), sy(8), sx(HOG_X), sy(SHEET_H - 8));
  g.fillStyle = 'rgba(244,232,207,.5)';
  g.font = `600 11px ${SANS}`; g.textAlign = 'center';
  g.save();
  g.translate(sx(HOG_X) - 10, hy); g.rotate(-Math.PI / 2);
  g.fillText('HOG LINE', 0, 0); g.restore();
  g.fillText('BACK LINE', sx(BACK_X) + 34, sy(40));

  // Hacks: the two footholds the thrower pushes from.
  for (const dy of [-26, 26]) {
    g.fillStyle = '#0a1a2c';
    roundRect(g, sx(HACK_X) - 26, hy + dy - 7, 34, 14, 3); g.fill();
    g.strokeStyle = 'rgba(226,238,250,.35)'; g.lineWidth = 1;
    roundRect(g, sx(HACK_X) - 26, hy + dy - 7, 34, 14, 3); g.stroke();
  }
  // Ice edge shadow so the sheet sits inside its boards.
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
  g.strokeRect(SHEET_X + 1, SHEET_Y + 1, SHEET_W - 2, SHEET_H - 2);
  return c;
}

function line(g, x1, y1, x2, y2) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawStone(g, s, time) {
  const x = sx(s.x), y = sy(s.y);
  g.save();
  g.globalAlpha = s.fade;
  g.fillStyle = 'rgba(2,8,16,.45)';
  g.beginPath(); g.ellipse(x + 3, y + 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2); g.fill();
  const body = g.createRadialGradient(x - 6, y - 7, 3, x, y, STONE_R + 2);
  body.addColorStop(0, '#9fb2c4'); body.addColorStop(0.55, '#5d7186');
  body.addColorStop(1, '#33465c');
  g.fillStyle = body;
  g.beginPath(); g.arc(x, y, STONE_R, 0, Math.PI * 2); g.fill();
  // Granite speckle, fixed per stone so it does not swim.
  const rng = mulberry32(s.id * 7919);
  g.fillStyle = 'rgba(230,240,250,.35)';
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2, r = STONE_R * (0.55 + rng() * 0.4);
    g.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.7, 1.7);
  }
  // Coloured top and the handle the thrower turned.
  g.fillStyle = TEAM_COLOR[s.team];
  g.beginPath(); g.arc(x, y, STONE_R * 0.68, 0, Math.PI * 2); g.fill();
  g.strokeStyle = TEAM_DARK[s.team]; g.lineWidth = 2;
  g.beginPath(); g.arc(x, y, STONE_R * 0.68, 0, Math.PI * 2); g.stroke();
  g.translate(x, y); g.rotate(s.angle);
  g.fillStyle = '#22303f';
  roundRect(g, -11, -3.4, 22, 6.8, 3.4); g.fill();
  g.fillStyle = 'rgba(244,232,207,.85)';
  roundRect(g, -11, -3.4, 22, 2.2, 1.1); g.fill();
  g.restore();
}

// A rink figure seen from the broadcast gantry: coat, hat, stride, broom.
function drawPerson(g, x, y, team, opts = {}) {
  const { phase = 0, broomTo = null, crouch = 0, facing = 1 } = opts;
  const bob = Math.abs(Math.sin(phase)) * 2.4;
  g.save();
  g.translate(x, y - bob);
  g.fillStyle = 'rgba(2,8,16,.4)';
  g.beginPath(); g.ellipse(2, 17 + bob, 15, 5.5, 0, 0, Math.PI * 2); g.fill();
  // Legs mid-stride.
  g.strokeStyle = '#1c2733'; g.lineWidth = 5; g.lineCap = 'round';
  const stride = Math.sin(phase) * 8;
  line(g, 0, 6, stride, 17); line(g, 0, 6, -stride, 17);
  // Coat in team colours, darker than the stone so figures stay figures.
  const coat = g.createLinearGradient(0, -14, 0, 12);
  coat.addColorStop(0, TEAM_COLOR[team]); coat.addColorStop(1, TEAM_DARK[team]);
  g.fillStyle = coat;
  g.beginPath();
  g.ellipse(0, -2 + crouch * 4, 11.5, 15 - crouch * 3, facing * 0.12, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.4; g.stroke();
  // Head and flat cap.
  g.fillStyle = '#e8b98d';
  g.beginPath(); g.arc(facing * 2, -17 + crouch * 5, 6.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#26313d';
  g.beginPath(); g.arc(facing * 2, -19 + crouch * 5, 6.8, Math.PI, Math.PI * 2); g.fill();
  g.fillRect(facing * 2 - 7, -19.6 + crouch * 5, 14, 2.4);
  // Arm and broom down to the ice.
  if (broomTo) {
    const hx = broomTo.x - x, hy = broomTo.y - y + bob;
    g.strokeStyle = '#7a5a34'; g.lineWidth = 3;
    line(g, facing * 6, -6, hx, hy);
    g.strokeStyle = TEAM_DARK[team]; g.lineWidth = 2.4;
    line(g, facing * 6, -6, facing * 10, 2);
    g.save(); g.translate(hx, hy); g.rotate(Math.atan2(hy + 6, hx - facing * 6) + Math.PI / 2);
    g.fillStyle = '#d9c9a3';
    roundRect(g, -13, -3, 26, 6.5, 2); g.fill();
    g.fillStyle = TEAM_COLOR[team]; g.fillRect(-13, -3, 26, 2.4);
    g.restore();
  }
  g.restore();
}

function drawTrail(g, state) {
  // Faint track of every stone, then the frosted path the brooms cut.
  for (const [pts, width, style] of [
    [state.track, 30, 'rgba(190,216,240,'],
    [state.trail, 34, 'rgba(226,242,255,'],
  ]) {
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      const alpha = Math.max(0, 1 - p.age / 7);
      if (alpha <= 0) continue;
      g.strokeStyle = style + (alpha * (pts === state.trail ? 0.34 : 0.1)) + ')';
      g.lineWidth = width * (0.55 + alpha * 0.45);
      g.lineCap = 'round';
      line(g, sx(q.x), sy(q.y), sx(p.x), sy(p.y));
    }
  }
  // Bristle ticks across the swept path.
  g.lineWidth = 1.6;
  for (let i = 2; i < state.trail.length; i += 2) {
    const p = state.trail[i], q = state.trail[i - 2];
    const alpha = Math.max(0, 1 - p.age / 7) * 0.4;
    if (alpha <= 0) continue;
    const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d, w = 15 * (p.strength >= 2 ? 1.25 : 1);
    g.strokeStyle = `rgba(240,248,255,${alpha})`;
    line(g, sx(p.x - nx * w), sy(p.y - ny * w), sx(p.x + nx * w), sy(p.y + ny * w));
  }
}

function tag(g, x, y, text, fill, ink = '#1d1206') {
  g.font = `700 10.5px ${SANS}`;
  const w = g.measureText(text).width + 14;
  g.fillStyle = fill;
  roundRect(g, x, y, w, 18, 4); g.fill();
  g.fillStyle = ink; g.textAlign = 'center';
  g.fillText(text, x + w / 2, y + 13);
  return w;
}

function scorePlate(g, state, team, side) {
  const left = side === 'left';
  const x0 = left ? 26 : VIEW_W - 26;
  const dir = left ? 1 : -1;
  const name = team === RED
    ? (state.mode === '2p' ? 'RED' : 'RED · YOU')
    : (state.mode === '2p' ? 'YELLOW' : 'YELLOW · AI');
  // Stone icon and big score numeral.
  const iconX = x0 + dir * 16;
  g.fillStyle = TEAM_COLOR[team];
  g.beginPath(); g.arc(iconX, 38, 13, 0, Math.PI * 2); g.fill();
  g.strokeStyle = TEAM_DARK[team]; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = '#22303f';
  roundRect(g, iconX - 8, 35.4, 16, 5, 2.5); g.fill();
  g.fillStyle = CREAM;
  g.font = `700 44px ${SERIF}`;
  g.textAlign = left ? 'left' : 'right';
  g.fillText(String(state.score[team]), x0 + dir * 40, 54);
  const labelX = x0 + dir * 86;
  g.font = `700 14px ${SANS}`;
  g.fillStyle = state.turn === team && state.screen === 'play' ? '#ffd9a0' : '#cdbb96';
  g.fillText(name, labelX, 34);
  // Stones still to throw this end.
  const leftToThrow = 6 - state.thrown[team];
  for (let i = 0; i < 6; i++) {
    const px = labelX + dir * (6 + i * 15) * (left ? 1 : 1);
    g.beginPath();
    g.arc(left ? px : labelX - 6 - i * 15, 50, 5, 0, Math.PI * 2);
    if (i < leftToThrow) { g.fillStyle = TEAM_COLOR[team]; g.fill(); }
    else { g.strokeStyle = 'rgba(205,187,150,.4)'; g.lineWidth = 1.2; g.stroke(); }
  }
  let tagX = labelX + (left ? 104 : -104);
  if (state.hammer === team) {
    const w = tag(g, left ? tagX : tagX - 62, 20, 'HAMMER', AMBER);
    tagX += dir * (w + 8);
  }
  if (state.secondBroom[team]) {
    tag(g, left ? tagX : tagX - 76, 20, '2× BROOM', '#9fd0e8');
  }
}

function button(g, hits, id, x, y, w, h, draw) {
  hits.push({ id, x, y, w, h });
  draw(x, y, w, h);
}

function drawBottom(g, state, hits) {
  const y = 652;
  const calls = [
    ['draw', 'DRAW', 'finish in the house', '1'],
    ['guard', 'GUARD', 'rest in front', '2'],
    ['takeout', 'TAKEOUT', 'clear a rival stone', '3'],
  ];
  calls.forEach(([id, label, sub, key], i) => {
    const x = 26 + i * 196;
    const active = state.call === id;
    const live = state.screen === 'play' && state.phase === 'call';
    button(g, hits, 'call:' + id, x, y, 184, 52, () => {
      g.fillStyle = active ? '#7a4a16' : 'rgba(46,30,16,.92)';
      roundRect(g, x, y, 184, 52, 8); g.fill();
      g.strokeStyle = active ? AMBER : 'rgba(205,187,150,.35)';
      g.lineWidth = active ? 2.2 : 1.2; g.stroke();
      g.textAlign = 'left';
      g.fillStyle = active ? '#ffe9c4' : CREAM;
      g.font = `700 17px ${SANS}`;
      g.fillText(label, x + 40, y + 24);
      g.fillStyle = 'rgba(205,187,150,.85)';
      g.font = `12px ${SANS}`;
      g.fillText(sub, x + 40, y + 42);
      g.fillStyle = 'rgba(244,232,207,.16)';
      roundRect(g, x + 10, y + 13, 22, 26, 4); g.fill();
      g.fillStyle = CREAM; g.font = `700 14px ${SANS}`; g.textAlign = 'center';
      g.fillText(key, x + 21, y + 31);
      if (live && !active) {
        g.strokeStyle = `rgba(232,163,61,${0.35 + 0.3 * Math.sin(state.time * 4)})`;
        roundRect(g, x, y, 184, 52, 8); g.stroke();
      }
    });
  });

  // Turn toggle: which way the handle turns, which way the stone bends.
  const tx = 628;
  [['spin:-1', 'CCW ↺'], ['spin:1', 'CW ↻']].forEach(([id, label], i) => {
    const x = tx + i * 74;
    const active = state.aim.spin === (i === 0 ? -1 : 1);
    button(g, hits, id, x, y, 70, 52, () => {
      g.fillStyle = active ? '#7a4a16' : 'rgba(46,30,16,.92)';
      roundRect(g, x, y, 70, 52, 8); g.fill();
      g.strokeStyle = active ? AMBER : 'rgba(205,187,150,.35)';
      g.lineWidth = 1.4; g.stroke();
      g.fillStyle = CREAM; g.font = `700 14px ${SANS}`; g.textAlign = 'center';
      g.fillText(label, x + 35, y + 32);
    });
  });

  // Weight meter with the three called weights marked where they land.
  const mx = 800, mw = 252, my = y + 24;
  g.textAlign = 'center'; g.font = `700 10.5px ${SANS}`;
  for (const [p, label] of [[0.3, 'GUARD'], [0.51, 'DRAW'], [0.84, 'TAKEOUT']]) {
    g.fillStyle = 'rgba(205,187,150,.9)';
    g.fillText(label, mx + p * mw, my + 30);
    g.strokeStyle = 'rgba(244,232,207,.55)'; g.lineWidth = 1.6;
    line(g, mx + p * mw, my - 3, mx + p * mw, my + 17);
  }
  const grad = g.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#7fb2d9'); grad.addColorStop(0.5, '#e8a33d');
  grad.addColorStop(1, '#d63a2f');
  g.fillStyle = 'rgba(20,12,6,.9)';
  roundRect(g, mx, my, mw, 14, 4); g.fill();
  g.fillStyle = grad;
  const fill = Math.max(0, Math.min(1, state.aim.power));
  if (fill > 0.005) { roundRect(g, mx, my, mw * fill, 14, 4); g.fill(); }
  g.strokeStyle = 'rgba(205,187,150,.4)'; g.lineWidth = 1.2;
  roundRect(g, mx, my, mw, 14, 4); g.stroke();
  g.fillStyle = 'rgba(205,187,150,.85)'; g.font = `11px ${SANS}`; g.textAlign = 'left';
  g.fillText('WEIGHT — hold, then let go', mx, y + 14);

  g.textAlign = 'right';
  g.fillStyle = '#e9dcc0'; g.font = `13.5px ${SANS}`;
  wrapText(g, state.hint, VIEW_W - 26, y + 8, 196, 18, 'right');
}

function wrapText(g, text, x, y, maxW, lh, align = 'left') {
  g.textAlign = align;
  const words = text.split(' ');
  let row = '', yy = y;
  for (const word of words) {
    const trial = row ? row + ' ' + word : word;
    if (g.measureText(trial).width > maxW && row) {
      g.fillText(row, x, yy); row = word; yy += lh;
    } else row = trial;
  }
  if (row) g.fillText(row, x, yy);
  return yy;
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(16,9,4,.88)';
  roundRect(g, x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(232,163,61,.45)'; g.lineWidth = 1.6; g.stroke();
}

function bigButton(g, hits, id, x, y, w, label) {
  button(g, hits, id, x, y, w, 50, () => {
    const grad = g.createLinearGradient(0, y, 0, y + 50);
    grad.addColorStop(0, '#e8a33d'); grad.addColorStop(1, '#b96f14');
    g.fillStyle = grad;
    roundRect(g, x, y, w, 50, 8); g.fill();
    g.strokeStyle = '#ffd9a0'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#241203';
    g.font = `700 18px ${SERIF}`; g.textAlign = 'center';
    g.fillText(label, x + w / 2, y + 32);
  });
}

function drawTitle(g, state, hits) {
  panel(g, 86, 142, 520, 452);
  const x = 122;
  g.textAlign = 'left';
  g.fillStyle = CREAM;
  g.font = `700 64px ${SERIF}`;
  g.fillText('CALL THE', x, 232);
  g.fillText('WEIGHT', x, 298);
  g.font = `italic 20px ${SERIF}`;
  g.fillStyle = '#ffd9a0';
  wrapText(g, 'Night curling where you name the shot before you throw it.', x, 334, 448, 26);
  g.strokeStyle = AMBER; g.lineWidth = 3;
  line(g, x, 392, x, 452);
  g.fillStyle = '#e9dcc0'; g.font = `15.5px ${SANS}`;
  wrapText(g,
    'Before every stone, call DRAW, GUARD or TAKEOUT. Make your call and ' +
    'your sweepers earn a Second Broom on the next throw. Miss, and it ' +
    'costs nothing but pride.',
    x + 18, 396, 428, 22);
  bigButton(g, hits, 'start', x, 474, 268, 'STEP ON THE ICE');
  // Opponent strength and table mode, chosen before the first stone.
  g.font = `12.5px ${SANS}`; g.fillStyle = 'rgba(205,187,150,.9)';
  g.textAlign = 'left';
  g.fillText('OPPONENT', x + 292, 486);
  ['club', 'skip', 'champion'].forEach((d, i) => {
    const bx = x + 292 + (i % 2) * 82, by = 494 + Math.floor(i / 2) * 34;
    button(g, hits, 'diff:' + d, bx, by, 76, 28, () => {
      g.fillStyle = state.difficulty === d ? '#7a4a16' : 'rgba(46,30,16,.9)';
      roundRect(g, bx, by, 76, 28, 6); g.fill();
      g.strokeStyle = state.difficulty === d ? AMBER : 'rgba(205,187,150,.35)';
      g.stroke();
      g.fillStyle = CREAM; g.font = `700 12px ${SANS}`; g.textAlign = 'center';
      g.fillText(d.toUpperCase(), bx + 38, by + 18);
      g.textAlign = 'left';
    });
  });
  button(g, hits, 'mode', x, 540, 268, 28, () => {
    g.fillStyle = 'rgba(46,30,16,.9)';
    roundRect(g, x, 540, 268, 28, 6); g.fill();
    g.strokeStyle = 'rgba(205,187,150,.35)'; g.stroke();
    g.fillStyle = CREAM; g.font = `700 12.5px ${SANS}`; g.textAlign = 'center';
    g.fillText(state.mode === '2p' ? 'TWO PLAYERS, ONE SHEET' : 'YOU vs THE SKIP (AI)', x + 134, 558);
    g.textAlign = 'left';
  });
  g.fillStyle = 'rgba(205,187,150,.8)'; g.font = `12.5px ${SANS}`;
  g.fillText('1/2/3 call · mouse aim · hold & release for weight · A/D turn · hold to sweep', x, 584);
}

function drawEndPanel(g, state, hits) {
  panel(g, 86, 196, 452, 300);
  const x = 122;
  g.textAlign = 'left';
  g.fillStyle = CREAM; g.font = `700 36px ${SERIF}`;
  g.fillText(state.endTitle, x, 262);
  g.fillStyle = '#ffd9a0'; g.font = `700 22px ${SERIF}`;
  g.fillText(state.endLine, x, 302);
  g.fillStyle = '#e9dcc0'; g.font = `15px ${SANS}`;
  wrapText(g, state.endNote, x, 336, 384, 22);
  bigButton(g, hits, 'next', x, 408, 252, state.endButton);
}

function drawMatchPanel(g, state, hits) {
  panel(g, 400, 168, 480, 392);
  const x = 448;
  g.textAlign = 'left';
  g.fillStyle = CREAM; g.font = `700 38px ${SERIF}`;
  g.fillText(state.endTitle, x, 232);
  g.fillStyle = '#ffd9a0'; g.font = `700 24px ${SERIF}`;
  g.fillText(state.endLine, x, 272);
  // End-by-end scorecard.
  const cols = state.ends.length;
  g.font = `700 12px ${SANS}`; g.fillStyle = 'rgba(205,187,150,.9)';
  g.fillText('TEAM', x, 316);
  for (let i = 0; i < cols; i++) {
    g.textAlign = 'center';
    g.fillText('E' + (i + 1), x + 150 + i * 46, 316);
  }
  g.fillText('TOTAL', x + 150 + cols * 46 + 18, 316);
  g.strokeStyle = 'rgba(205,187,150,.35)'; g.lineWidth = 1;
  line(g, x, 326, x + 384, 326);
  [RED, YELLOW].forEach((team, r) => {
    const y = 356 + r * 34;
    g.textAlign = 'left';
    g.fillStyle = TEAM_COLOR[team]; g.font = `700 15px ${SANS}`;
    g.fillText(team.toUpperCase(), x, y);
    g.fillStyle = CREAM; g.font = `16px ${SANS}`; g.textAlign = 'center';
    state.ends.forEach((e, i) => g.fillText(String(e[team]), x + 150 + i * 46, y));
    g.font = `700 18px ${SERIF}`;
    g.fillText(String(state.score[team]), x + 150 + cols * 46 + 18, y);
  });
  g.textAlign = 'left';
  g.fillStyle = '#e9dcc0'; g.font = `14.5px ${SANS}`;
  g.fillText(
    `Calls made — Red ${state.callsMade[RED]}/${state.callsTried[RED]} · ` +
    `Yellow ${state.callsMade[YELLOW]}/${state.callsTried[YELLOW]}`,
    x, 452);
  bigButton(g, hits, 'rematch', x, 476, 220, 'REMATCH');
}

export function draw(g, state) {
  if (!sheetCache) sheetCache = paintSheet();
  const hits = [];
  g.drawImage(sheetCache, 0, 0);
  drawTrail(g, state);

  // Aim preview: the dotted line the stone would take untouched, and the
  // skip's broom planted where you are aiming.
  if (state.screen === 'play' && (state.phase === 'aim' || state.phase === 'charge') && state.preview) {
    state.preview.forEach((p, i) => {
      const t = i / Math.max(1, state.preview.length - 1);
      g.fillStyle = `rgba(244,232,207,${0.35 + t * 0.55})`;
      g.beginPath(); g.arc(sx(p.x), sy(p.y), 2.2 + t * 1.8, 0, Math.PI * 2); g.fill();
    });
    const end = state.preview[state.preview.length - 1];
    g.strokeStyle = 'rgba(255,217,160,.9)'; g.lineWidth = 2;
    g.beginPath(); g.arc(sx(end.x), sy(end.y), STONE_R + 5, 0, Math.PI * 2); g.stroke();
  }
  if (state.callTarget && state.screen === 'play' &&
      (state.phase === 'slide' || state.phase === 'aim' || state.phase === 'charge')) {
    const { x, y } = state.callTarget;
    g.strokeStyle = 'rgba(255,217,160,.95)'; g.lineWidth = 2.4;
    g.beginPath(); g.arc(sx(x), sy(y), 30 + Math.sin(state.time * 5) * 3, 0, Math.PI * 2); g.stroke();
    line(g, sx(x) - 40, sy(y), sx(x) - 24, sy(y));
    line(g, sx(x) + 24, sy(y), sx(x) + 40, sy(y));
  }

  for (const s of state.stones) if (!s.dead || s.fade > 0) drawStone(g, s, state.time);

  // Counting stones wear a gold ring while the end is being read.
  if (state.countingStones.length) {
    state.countingStones.forEach((s, i) => {
      g.strokeStyle = AMBER; g.lineWidth = 3;
      g.beginPath(); g.arc(sx(s.x), sy(s.y), STONE_R + 6, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#241203';
      const label = '+' + (i + 1);
      g.font = `700 12px ${SANS}`;
      const w = g.measureText(label).width + 12;
      roundRect(g, sx(s.x) - w / 2, sy(s.y) - STONE_R - 26, w, 19, 4);
      g.fillStyle = AMBER; g.fill();
      g.fillStyle = '#241203'; g.textAlign = 'center';
      g.fillText(label, sx(s.x), sy(s.y) - STONE_R - 12);
    });
  }

  // People: thrower at the hack, sweepers with the moving stone, skip at
  // the house holding the target.
  const delivered = state.delivered;
  if (state.screen === 'play' && (state.phase === 'call' || state.phase === 'aim' || state.phase === 'charge')) {
    drawPerson(g, sx(HACK_X) - 34, sy(CENTER_Y) + 30, state.turn,
      { phase: state.time * 2, crouch: state.phase === 'charge' ? 1 : 0.4, facing: 1 });
    const ready = makeReadyStone(state);
    if (ready) drawStone(g, ready, state.time);
  }
  if (delivered && !delivered.dead && state.phase === 'slide') {
    const v = Math.hypot(delivered.vx, delivered.vy);
    if (v > 26) {
      const ux = delivered.vx / v, uy = delivered.vy / v;
      const nx = -uy, ny = ux;
      const sweeping = state.sweeping;
      for (const sideSign of [-1, 1]) {
        const px = delivered.x - ux * 4 + nx * sideSign * 44;
        const py = delivered.y - uy * 4 + ny * sideSign * 44;
        const stroke = sweeping ? Math.sin(state.time * 16 + sideSign) * 12 : 0;
        drawPerson(g, sx(px), sy(py), delivered.team, {
          phase: state.time * (sweeping ? 13 : 8) + sideSign * 2,
          facing: 1,
          broomTo: {
            x: sx(delivered.x + ux * (34 + stroke) + nx * sideSign * 16),
            y: sy(delivered.y + uy * (34 + stroke) + ny * sideSign * 16),
          },
        });
      }
    }
  }
  // The skip stands behind the house, broom planted toward the called
  // line — the shaft stays a broom's length, never a fishing rod.
  const skipTeam = state.turn;
  const skipX = sx(BACK_X) + 40, skipY = sy(CENTER_Y) + 72;
  const aimStage = state.aimPoint && state.screen === 'play'
    ? { x: sx(state.aimPoint.x), y: sy(state.aimPoint.y) }
    : { x: sx(TEE_X), y: sy(CENTER_Y) };
  const adx = aimStage.x - skipX, ady = aimStage.y - skipY;
  const ad = Math.hypot(adx, ady) || 1;
  const skipBroom = {
    x: skipX + (adx / ad) * 58,
    y: skipY + (ady / ad) * 58,
  };
  drawPerson(g, skipX, skipY, skipTeam,
    { phase: state.time * 1.6, facing: -1, broomTo: skipBroom });

  // Call banner on the ice while a stone is running.
  if (state.banner && state.screen === 'play') {
    const label = state.banner;
    g.font = `700 21px ${SERIF}`;
    const w = Math.max(300, g.measureText(label).width + 44);
    g.fillStyle = 'rgba(16,9,4,.85)';
    roundRect(g, 86, 140, w, state.bannerSub ? 62 : 44, 8); g.fill();
    g.strokeStyle = 'rgba(232,163,61,.6)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = TEAM_COLOR[state.bannerTeam] || AMBER;
    g.fillRect(86, 140, 6, state.bannerSub ? 62 : 44);
    g.fillStyle = CREAM; g.textAlign = 'left';
    g.fillText(label, 108, 169);
    if (state.bannerSub) {
      g.font = `700 12px ${SANS}`; g.fillStyle = '#9fd0e8';
      g.fillText(state.bannerSub, 108, 190);
    }
  }
  if (state.shout) {
    g.font = `700 30px ${SERIF}`; g.textAlign = 'center';
    g.fillStyle = 'rgba(16,9,4,.75)';
    const w = g.measureText(state.shout).width + 40;
    roundRect(g, 640 - w / 2, 132, w, 46, 8); g.fill();
    g.fillStyle = '#ffd9a0';
    g.fillText(state.shout, 640, 164);
  }

  // Top plates and centre status.
  scorePlate(g, state, RED, 'left');
  scorePlate(g, state, YELLOW, 'right');
  g.textAlign = 'center';
  g.fillStyle = CREAM; g.font = `700 19px ${SERIF}`;
  g.fillText(state.end > 4 ? 'EXTRA END' : `END ${state.end} OF 4`, 640, 34);
  g.font = `700 13px ${SANS}`; g.fillStyle = '#ffd9a0';
  g.fillText(state.status, 640, 58);
  [['pause', 'P'], ['mute', state.muted ? 'MUTED' : 'SFX'], ['restart', 'R']]
    .forEach(([id, label], i) => {
      const x = VIEW_W - 196 + i * 58 - (i === 1 ? 14 : 0);
      const w = i === 1 ? 66 : 44;
      button(g, hits, id, x, 62, w, 26, () => {
        g.fillStyle = 'rgba(46,30,16,.9)';
        roundRect(g, x, 62, w, 26, 5); g.fill();
        g.strokeStyle = 'rgba(205,187,150,.35)'; g.stroke();
        g.fillStyle = CREAM; g.font = `700 11.5px ${SANS}`; g.textAlign = 'center';
        g.fillText(label, x + w / 2, 79);
      });
    });

  drawBottom(g, state, hits);

  if (state.screen === 'title') drawTitle(g, state, hits);
  if (state.screen === 'end') drawEndPanel(g, state, hits);
  if (state.screen === 'over') drawMatchPanel(g, state, hits);
  if (state.paused) {
    g.fillStyle = 'rgba(8,4,2,.62)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = CREAM; g.font = `700 44px ${SERIF}`; g.textAlign = 'center';
    g.fillText('Paused', 640, 350);
    g.font = `15px ${SANS}`; g.fillStyle = '#e9dcc0';
    g.fillText('P to resume · M sound · R restart · H help', 640, 386);
  }
  if (state.help) {
    panel(g, 330, 120, 620, 470);
    g.textAlign = 'left'; g.fillStyle = CREAM;
    g.font = `700 30px ${SERIF}`;
    g.fillText('How a stone is thrown', 374, 176);
    g.font = `15.5px ${SANS}`; g.fillStyle = '#e9dcc0';
    const rows = [
      '1 · Call it — DRAW, GUARD or TAKEOUT (keys 1/2/3 or the buttons).',
      '2 · Aim — move the mouse; the dotted line is the untouched path.',
      '3 · Turn — A/D sets the handle turn; the stone bends that way,',
      '      harder as it slows. Sweeping straightens it.',
      '4 · Weight — hold mouse or Space, release at the called weight.',
      '5 · Sweep — hold while your stone runs; wiggle the mouse across',
      '      its path to work the brooms harder. Sweeping carries the',
      '      stone farther and holds its line.',
      '',
      'Make your call to earn a Second Broom next throw. Four ends, six',
      'stones each. Hammer goes to the team that did not score; a blank',
      'end keeps it. Guards are protected while the first four stones',
      'of an end are thrown. A stone short of the hog line that touches',
      'nothing is taken off.',
    ];
    rows.forEach((row, i) => g.fillText(row, 374, 216 + i * 25));
    g.fillStyle = 'rgba(205,187,150,.85)'; g.font = `13px ${SANS}`;
    g.fillText('H or Esc to close', 374, 566);
  }
  return hits;
}

function makeReadyStone(state) {
  return {
    id: 9999, team: state.turn, x: HACK_X, y: CENTER_Y,
    angle: state.aim.spin * 0.5, fade: 1, dead: false,
  };
}
