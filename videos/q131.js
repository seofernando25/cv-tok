// Q131 · "The window votes" — format: neighborhood-vote.
// A night-time cul-de-sac in front elevation: four houses in a 2x2 window, each with a
// gauge panel reporting its (Ix, Iy, It). The clubhouse board grows to fill the stage and
// the Lucas-Kanade maths really runs: each report is a constraint line in (u,v) flow space,
// the four lines converge on (2,1), the sums accumulate live, the normal-equations matrix
// forms, its determinant is drawn as a real parallelogram of area 9, and Cramer's rule
// solves u = 18/9 = 2, v = 9/9 = 1. All timing key off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, mix, withAlpha,
  rr, text, glow, vignette, grain, arrow, polyline, circle,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const RED = '#FF4D5E';
const GREEN = '#3DFFA2';
const CREAM = '#F6EEDC';
const INK_B = '#3A2E4E';
const DIM_B = '#8A7FA8';

const STARS = (() => {
  const r = rng(131);
  return Array.from({ length: 90 }, () => ({ x: 64 + r() * 952, y: 130 + r() * 480, r: 1 + r() * 1.8, ph: r() * TAU }));
})();

const HOUSES = [
  { id: 'A', cx: 250, baseY: 640, col: '#FFC23D', vals: [1, 0, -2], eq: '1*2+0*1-2' },
  { id: 'B', cx: 830, baseY: 640, col: '#5CD6FF', vals: [0, 1, -1], eq: '0*2+1*1-1' },
  { id: 'C', cx: 280, baseY: 1120, col: '#FF8FA8', vals: [1, 1, -3], eq: '1*2+1*1-3' },
  { id: 'D', cx: 790, baseY: 1120, col: '#C6FF3D', vals: [2, 1, -5], eq: '2*2+1*1-5' },
];

const BOARD_S = [430, 700, 220, 180];
const BOARD_F = [120, 240, 810, 760];

// (u,v) plot on the full board: origin, 52 px per unit, v pointing down (image coords)
const O = [200, 720];
const SC = 52;
const PU = (u) => O[0] + u * SC;
const PV = (v) => O[1] + v * SC;
const LINES = [
  { id: 'A', col: '#FFC23D', pts: [[PU(2), PV(0)], [PU(2), PV(5)]], tag: [PU(2) + 14, PV(5) - 10] },
  { id: 'B', col: '#5CD6FF', pts: [[PU(0), PV(1)], [PU(6), PV(1)]], tag: [PU(6) + 12, PV(1) + 16] },
  { id: 'C', col: '#FF8FA8', pts: [[PU(0), PV(3)], [PU(3), PV(0)]], tag: [PU(3) + 14, PV(0) - 12] },
  { id: 'D', col: '#C6FF3D', pts: [[PU(0), PV(5)], [PU(2.5), PV(0)]], tag: [PU(2.5) - 36, PV(0) - 12] },
];
const SUMS = [
  { label: 'sum(Ix^2)', val: 6 },
  { label: 'sum(Iy^2)', val: 3 },
  { label: 'sum(Ix*Iy)', val: 3 },
  { label: 'sum(Ix*It)', val: -15 },
  { label: 'sum(Iy*It)', val: -9 },
];

function beatA(env, key, fi = 0.3, fo = 0.3) {
  if (env.current.key !== key) return 0;
  const ph = env.phase(key);
  return clamp(ph.local / fi) * clamp((ph.dur - ph.local) / fo);
}
const BStart = (env, k) => (env.beat(k) ? env.beat(k).start : 0);

// ── sky, ground, street furniture ──
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 100, 0, 1000);
  g.addColorStop(0, '#0A0E24');
  g.addColorStop(1, '#1A1B3A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    const a = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.ph));
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  // moon
  const mg = ctx.createRadialGradient(860, 175, 20, 860, 175, 130);
  mg.addColorStop(0, 'rgba(232,228,255,0.16)');
  mg.addColorStop(1, 'rgba(232,228,255,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(730, 45, 260, 260);
  ctx.fillStyle = '#E8E4FF';
  ctx.beginPath();
  ctx.arc(860, 175, 44, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,175,210,0.5)';
  ctx.beginPath();
  ctx.arc(846, 161, 9, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(874, 189, 6, 0, TAU);
  ctx.fill();
}

function drawGround(ctx) {
  // hedge behind the top row
  ctx.fillStyle = '#0D1226';
  for (let x = 0; x < W; x += 56) {
    ctx.beginPath();
    ctx.ellipse(x + 28, 648, 34, 22, 0, 0, TAU);
    ctx.fill();
  }
  // back lawn
  ctx.fillStyle = '#0E1428';
  ctx.fillRect(0, 640, W, 22);
  // road
  ctx.fillStyle = '#141828';
  ctx.fillRect(0, 660, W, 140);
  ctx.fillStyle = 'rgba(240,230,210,0.22)';
  for (let x = 0; x < W; x += 90) ctx.fillRect(x, 727, 44, 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 660);
  ctx.lineTo(W, 660);
  ctx.moveTo(0, 800);
  ctx.lineTo(W, 800);
  ctx.stroke();
  // front lawn, full bleed to the bottom of the frame
  const fg = ctx.createLinearGradient(0, 800, 0, H);
  fg.addColorStop(0, '#0C1226');
  fg.addColorStop(0.4, '#080D1C');
  fg.addColorStop(1, '#05070F');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 800, W, H - 800);
  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 2;
  for (let y = 844; y < H; y += 44) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function drawStreetLamp(ctx, t) {
  ctx.strokeStyle = '#1A1430';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(90, 1130);
  ctx.lineTo(90, 665);
  ctx.quadraticCurveTo(90, 640, 122, 640);
  ctx.stroke();
  ctx.fillStyle = '#2A2138';
  rr(ctx, 106, 628, 44, 18, 6);
  ctx.fill();
  const g = ctx.createRadialGradient(128, 652, 10, 128, 652, 190);
  g.addColorStop(0, 'rgba(255,194,61,0.16)');
  g.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 470, 340, 400);
  ctx.fillStyle = 'rgba(255,217,160,0.05)';
  ctx.beginPath();
  ctx.moveTo(118, 652);
  ctx.lineTo(64, 1130);
  ctx.lineTo(230, 1130);
  ctx.closePath();
  ctx.fill();
  glow(ctx, '#FFC23D', 16, () => {
    ctx.fillStyle = '#FFE9B8';
    ctx.beginPath();
    ctx.arc(128, 652, 7, 0, TAU);
    ctx.fill();
  });
}

function drawCar(ctx, t, env) {
  const a = clamp(env.t / 0.5) * (1 - clamp(env.phase('h12').local / 0.5));
  if (a <= 0) return;
  const x = 1180 - env.t * 130;
  if (x < -220 || x > 1240) return;
  const y = 735;
  ctx.save();
  ctx.globalAlpha *= a;
  // headlight beam (car faces left)
  ctx.fillStyle = 'rgba(255,217,160,0.10)';
  ctx.beginPath();
  ctx.moveTo(x - 70, y - 10);
  ctx.lineTo(x - 290, y - 58);
  ctx.lineTo(x - 290, y + 58);
  ctx.lineTo(x - 70, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2A2F4A';
  rr(ctx, x - 75, y - 22, 150, 44, 14);
  ctx.fill();
  rr(ctx, x - 40, y - 47, 80, 30, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(92,214,255,0.35)';
  rr(ctx, x - 32, y - 41, 64, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#0C0A16';
  ctx.strokeStyle = '#3A3F5A';
  ctx.lineWidth = 3;
  for (const wx of [x - 45, x + 45]) {
    ctx.beginPath();
    ctx.arc(wx, y + 25, 15, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  glow(ctx, '#FFE9B8', 14, () => {
    ctx.fillStyle = '#FFE9B8';
    ctx.beginPath();
    ctx.arc(x - 72, y - 5, 6, 0, TAU);
    ctx.fill();
  });
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(x + 72, y - 5, 5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── houses with gauge panels ──
function drawHouse(ctx, h, t, env, st) {
  const { alpha = 1, gaugeP = 0, glowP = 0, winBoost = 0, eqP = 0 } = st;
  if (alpha <= 0) return;
  const { cx, baseY, col } = h;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // body
  const bg = ctx.createLinearGradient(0, baseY - 240, 0, baseY);
  bg.addColorStop(0, '#2A2140');
  bg.addColorStop(1, '#1C1630');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - 150, baseY - 240, 300, 240);
  // siding lines + foundation
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let sy = baseY - 200; sy < baseY - 20; sy += 34) {
    ctx.beginPath();
    ctx.moveTo(cx - 150, sy);
    ctx.lineTo(cx + 150, sy);
    ctx.stroke();
  }
  ctx.fillStyle = '#141026';
  ctx.fillRect(cx - 150, baseY - 14, 300, 14);
  // roof
  ctx.fillStyle = '#1A1430';
  ctx.beginPath();
  ctx.moveTo(cx - 162, baseY - 240);
  ctx.lineTo(cx + 162, baseY - 240);
  ctx.lineTo(cx, baseY - 312);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = withAlpha(col, 0.35);
  ctx.lineWidth = 3;
  ctx.stroke();
  // chimney
  ctx.fillStyle = '#1A1430';
  ctx.fillRect(cx + 80, baseY - 292, 26, 52);
  // door (tucked behind the panel)
  ctx.fillStyle = '#141026';
  ctx.fillRect(cx - 24, baseY - 76, 48, 76);
  ctx.strokeStyle = withAlpha(col, 0.4);
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 24, baseY - 76, 48, 76);
  // porch light
  glow(ctx, '#FFC23D', 10 + 14 * winBoost, () => {
    ctx.fillStyle = withAlpha('#FFE9B8', 0.5 + 0.5 * winBoost);
    ctx.beginPath();
    ctx.arc(cx + 44, baseY - 40, 6, 0, TAU);
    ctx.fill();
  });
  // windows
  for (const s of [-1, 1]) {
    const wx = cx + s * 132 - 18;
    const wy = baseY - 215;
    ctx.fillStyle = withAlpha('#FFD9A0', 0.22 + 0.78 * winBoost);
    ctx.fillRect(wx, wy, 36, 34);
    ctx.strokeStyle = 'rgba(20,16,38,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, wy, 36, 34);
    ctx.beginPath();
    ctx.moveTo(wx + 18, wy);
    ctx.lineTo(wx + 18, wy + 34);
    ctx.stroke();
    if (winBoost > 0.4) {
      glow(ctx, '#FFD9A0', 18 * winBoost, () => {
        ctx.fillStyle = withAlpha('#FFD9A0', 0.5 * winBoost);
        ctx.fillRect(wx, wy, 36, 34);
      });
    }
  }
  // gauge panel: three meter rows, one per reported gradient
  const PX = cx - 110;
  const PY = baseY - 215;
  const PW = 220;
  const PH = 150;
  rr(ctx, PX, PY, PW, PH, 12);
  ctx.fillStyle = '#131022';
  ctx.fill();
  ctx.strokeStyle = withAlpha(col, 0.45 + 0.55 * glowP);
  ctx.lineWidth = 3 + 2 * glowP;
  ctx.stroke();
  if (glowP > 0.05) {
    glow(ctx, col, 22 * glowP, () => {
      rr(ctx, PX, PY, PW, PH, 12);
      ctx.strokeStyle = withAlpha(col, 0.7 * glowP);
      ctx.lineWidth = 3;
      ctx.stroke();
    });
  }
  // gauges
  const gA = gaugeP * (1 - eqP);
  if (gA > 0) {
    const names = ['Ix', 'Iy', 'It'];
    for (let k = 0; k < 3; k++) {
      const v = h.vals[k];
      const rowY = PY + 10 + k * 46;
      const barCY = rowY + 20;
      const zeroX = PX + 120;
      text(ctx, names[k], PX + 12, rowY + 30, { size: 36, weight: 700, family: 'mono', color: withAlpha(col, 0.85 * gA) });
      // track
      ctx.fillStyle = withAlpha('#FFFFFF', 0.08 * gA);
      ctx.fillRect(PX + 80, barCY - 9, 80, 18);
      // bar from the zero line: positive right (house colour), negative left (tense red)
      const len = v * 7 * gA;
      if (Math.abs(len) > 1) {
        ctx.fillStyle = v >= 0 ? withAlpha(col, gA) : withAlpha(RED, gA);
        if (len > 0) rr(ctx, zeroX, barCY - 9, len, 18, 6);
        else rr(ctx, zeroX + len, barCY - 9, -len, 18, 6);
        ctx.fill();
      }
      ctx.fillStyle = withAlpha('#FFFFFF', 0.5 * gA);
      ctx.fillRect(zeroX - 1, barCY - 12, 2, 24);
      text(ctx, String(v), PX + 188, rowY + 32, { size: 40, weight: 700, family: 'mono', color: withAlpha(v < 0 ? '#FF8FA8' : '#F4F1EA', gA), align: 'right' });
    }
  }
  // equation flip (lock beat): the flow plugged into this house's report
  if (eqP > 0) {
    text(ctx, h.eq, cx, PY + 62, { size: 36, weight: 700, family: 'mono', color: withAlpha(col, eqP), align: 'center' });
    text(ctx, '= 0', cx, PY + 114, { size: 40, weight: 800, family: 'mono', color: withAlpha(GREEN, eqP), align: 'center' });
  }
  ctx.restore();
}

function drawClubhouse(ctx, t, env) {
  const pulse = env.speaker === 'COORDINATOR' ? 0.5 + 0.5 * Math.sin(t * 4) : 0.15;
  const cx = 540;
  const baseY = 1120;
  ctx.fillStyle = '#241C3A';
  ctx.fillRect(cx - 100, baseY - 160, 200, 160);
  ctx.fillStyle = '#1A1430';
  ctx.beginPath();
  ctx.moveTo(cx - 112, baseY - 160);
  ctx.lineTo(cx + 112, baseY - 160);
  ctx.lineTo(cx, baseY - 232);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = withAlpha('#FFC23D', 0.3 + 0.4 * pulse);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#141026';
  ctx.fillRect(cx - 24, baseY - 76, 48, 76);
  for (const s of [-1, 1]) {
    const wx = cx + s * 60 - 20;
    ctx.fillStyle = withAlpha('#FFD9A0', 0.3 + 0.7 * pulse);
    ctx.fillRect(wx, baseY - 130, 40, 36);
    ctx.strokeStyle = 'rgba(20,16,38,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, baseY - 130, 40, 36);
  }
}

// ── the clubhouse board (grows from easel size to full stage) ──
function boardRect(env) {
  let p = 0;
  if (env.reached('lines')) p = easeInOut(clamp(env.phase('lines').local / 0.7));
  if (env.reached('verdict')) p = 1 - easeInOut(clamp(env.phase('verdict').local / 0.5));
  const r = [0, 1, 2, 3].map((i) => lerp(BOARD_S[i], BOARD_F[i], p));
  return { r, p };
}

function drawBoard(ctx, t, env) {
  const { r, p } = boardRect(env);
  const [x, y, w, h] = r;
  // the board is taken down once the verdict lands
  const boardA = env.reached('verdict') ? 1 - clamp(env.phase('verdict').local / 0.6) : 1;
  if (boardA <= 0) return;
  ctx.save();
  ctx.globalAlpha *= boardA;
  // easel legs (only while small)
  if (p < 0.9) {
    ctx.strokeStyle = withAlpha('#3A2E4E', 1 - p);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.22, y + h);
    ctx.lineTo(x + w * 0.1, 1120);
    ctx.moveTo(x + w * 0.78, y + h);
    ctx.lineTo(x + w * 0.9, 1120);
    ctx.stroke();
  }
  // panel
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#F8F1E0');
  bg.addColorStop(1, '#E6D9BE');
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = bg;
  ctx.fill();
  const coord = env.speaker === 'COORDINATOR' ? 0.5 + 0.5 * Math.sin(t * 4) : 0.2;
  ctx.strokeStyle = '#6B5B8A';
  ctx.lineWidth = 5;
  ctx.stroke();
  glow(ctx, '#FFC23D', 18 + 14 * coord, () => {
    rr(ctx, x, y, w, h, 14);
    ctx.strokeStyle = withAlpha('#FFC23D', 0.25 + 0.35 * coord);
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  // content only once nearly full-size
  const cA = clamp((p - 0.75) / 0.25);
  if (cA > 0) drawBoardContent(ctx, t, env, cA);
  else if (p < 0.5) drawSmallBoardDoodle(ctx, x, y, w, h, 1 - p * 2);
  ctx.restore();
}

/** Miniature of the converging-lines plot, chalked on the easel board while it is small. */
function drawSmallBoardDoodle(ctx, x, y, w, h, a) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a * 0.75;
  const ox = x + w * 0.22;
  const oy = y + h * 0.78;
  const s = w * 0.11;
  ctx.strokeStyle = withAlpha(INK_B, 0.8);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + 5.4 * s, oy);
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox, oy - 4.4 * s);
  ctx.stroke();
  const mini = [
    ['#FFC23D', [[2, 0], [2, 4]]],
    ['#5CD6FF', [[0, 1], [5, 1]]],
    ['#FF8FA8', [[0, 3], [3, 0]]],
    ['#C6FF3D', [[0.5, 4], [2.5, 0]]],
  ];
  for (const [col, pts] of mini) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + pts[0][0] * s, oy - pts[0][1] * s);
    ctx.lineTo(ox + pts[1][0] * s, oy - pts[1][1] * s);
    ctx.stroke();
  }
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(ox + 2 * s, oy - 1 * s, 5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawBoardContent(ctx, t, env, cA) {
  ctx.save();
  ctx.globalAlpha *= cA;
  // header
  text(ctx, 'CLUBHOUSE BOARD', 150, 296, { size: 36, weight: 800, family: 'mono', color: INK_B, letterSpacing: 2 });
  text(ctx, 'least-squares vote', 150, 342, { size: 36, weight: 700, family: 'mono', color: DIM_B });

  // ── left: the (u,v) flow-space plot ──
  const axesP = clamp((env.t - BStart(env, 'lines') - 0.2) / 0.5);
  if (axesP > 0) {
    arrow(ctx, O[0], O[1], PU(6) + 14, O[1], { color: INK_B, width: 4, head: 16, progress: axesP });
    arrow(ctx, O[0], O[1], O[0], PV(5) + 14, { color: INK_B, width: 4, head: 16, progress: axesP });
    text(ctx, 'u', PU(6) + 26, O[1] + 10, { size: 40, weight: 800, family: 'mono', color: INK_B, alpha: axesP });
    text(ctx, 'v', O[0] - 30, PV(5) - 6, { size: 40, weight: 800, family: 'mono', color: INK_B, alpha: axesP });
    // unit ticks
    ctx.strokeStyle = withAlpha(INK_B, 0.4 * axesP);
    ctx.lineWidth = 2;
    for (let u = 1; u <= 6; u++) {
      ctx.beginPath();
      ctx.moveTo(PU(u), O[1] - 6);
      ctx.lineTo(PU(u), O[1] + 6);
      ctx.stroke();
    }
    for (let v = 1; v <= 5; v++) {
      ctx.beginPath();
      ctx.moveTo(O[0] - 6, PV(v));
      ctx.lineTo(O[0] + 6, PV(v));
      ctx.stroke();
    }
  }
  // constraint lines, one per house report
  LINES.forEach((L, i) => {
    const start = BStart(env, 'lines') + 0.6 + i * 0.35;
    const lp = clamp((env.t - start) / 0.5);
    if (lp <= 0) return;
    polyline(ctx, L.pts, { color: L.col, width: 6, progress: lp });
    if (lp > 0.9) {
      text(ctx, L.id, L.tag[0], L.tag[1], { size: 36, weight: 800, family: 'mono', color: L.col, alpha: clamp((lp - 0.9) * 10) });
    }
  });
  // the converged solution
  const solA = clamp((env.t - BStart(env, 'lines') - 2.3) / 0.4);
  if (solA > 0) {
    const sStart = BStart(env, 'solve');
    const boost = clamp((env.t - sStart) / 0.5);
    const rr2 = 12 + 5 * Math.sin(t * 4) + 6 * boost;
    ctx.strokeStyle = withAlpha(RED, solA);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(PU(2), PV(1), rr2, 0, TAU);
    ctx.stroke();
    glow(ctx, RED, 16, () => {
      ctx.fillStyle = withAlpha(RED, solA);
      ctx.beginPath();
      ctx.arc(PU(2), PV(1), 8, 0, TAU);
      ctx.fill();
    });
    text(ctx, 'flow (2, 1)', O[0], O[1] - 56, { size: 44, weight: 800, family: 'mono', color: withAlpha(RED, solA * (0.75 + 0.25 * boost)) });
  }

  // ── right: the sums ──
  const sumsA = 1 - 0.85 * clamp(env.phase('det').local / 0.4);
  SUMS.forEach((s, i) => {
    const start = BStart(env, 'sums') + 0.25 + i * 0.3;
    const ap = clamp((env.t - start) / 0.3);
    if (ap <= 0) return;
    const val = Math.round(lerp(0, s.val, easeOut(clamp((env.t - start) / 0.5))));
    text(ctx, `${s.label} = ${val}`, 560, 396 + i * 52, { size: 36, weight: 700, family: 'mono', color: withAlpha(INK_B, ap * sumsA) });
  });

  // ── right: the normal-equations matrix ──
  const mStart = BStart(env, 'matrix');
  const brP = clamp((env.t - mStart) / 0.5);
  if (brP > 0) {
    const bracket = (bx, y0, y1, prog) => {
      ctx.strokeStyle = withAlpha(INK_B, prog);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx + 10, y0);
      ctx.lineTo(bx, y0);
      ctx.lineTo(bx, y1);
      ctx.lineTo(bx + 10, y1);
      ctx.stroke();
    };
    bracket(600, 648, 800, brP);
    ctx.save();
    ctx.translate(716, 0);
    ctx.scale(-1, 1);
    bracket(0, 648, 800, brP);
    ctx.restore();
    bracket(748, 648, 800, brP);
    ctx.save();
    ctx.translate(794, 0);
    ctx.scale(-1, 1);
    bracket(0, 648, 800, brP);
    ctx.restore();
    bracket(852, 648, 800, brP);
    ctx.save();
    ctx.translate(898, 0);
    ctx.scale(-1, 1);
    bracket(0, 648, 800, brP);
    ctx.restore();
    const entries = [
      ['6', 628, 690], ['3', 688, 690],
      ['3', 628, 766], ['3', 688, 766],
    ];
    entries.forEach(([str, ex, ey], i) => {
      const ep = easeOutBack(clamp((env.t - mStart - 0.3 - i * 0.12) / 0.3));
      if (ep <= 0) return;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(ep, ep);
      text(ctx, str, 0, 0, { size: 48, weight: 800, family: 'mono', color: INK_B, align: 'center' });
      ctx.restore();
    });
    const vp = clamp((env.t - mStart - 0.8) / 0.4);
    if (vp > 0) {
      text(ctx, 'u', 771, 690, { size: 48, weight: 800, family: 'mono', color: withAlpha(RED, vp), align: 'center' });
      text(ctx, 'v', 771, 766, { size: 48, weight: 800, family: 'mono', color: withAlpha(RED, vp), align: 'center' });
      text(ctx, '=', 824, 740, { size: 48, weight: 800, family: 'mono', color: withAlpha(INK_B, vp), align: 'center' });
      text(ctx, '15', 875, 690, { size: 48, weight: 800, family: 'mono', color: withAlpha(INK_B, vp), align: 'center' });
      text(ctx, '9', 875, 766, { size: 48, weight: 800, family: 'mono', color: withAlpha(INK_B, vp), align: 'center' });
    }
    // column highlights during the solve
    const sStart = BStart(env, 'solve');
    const h1 = clamp((env.t - sStart) / 0.3) * (1 - clamp((env.t - sStart - 1.3) / 0.3));
    const h2 = clamp((env.t - sStart - 1.3) / 0.3);
    if (h1 > 0) {
      ctx.fillStyle = withAlpha(RED, 0.16 * h1);
      ctx.fillRect(602, 652, 112, 144);
    }
    if (h2 > 0) {
      ctx.fillStyle = withAlpha(RED, 0.16 * h2);
      ctx.fillRect(662, 652, 112, 144);
    }
  }

  // ── right: the determinant parallelogram (columns (6,3) and (3,3), area 9) ──
  const dStart = BStart(env, 'det');
  const vecP = clamp((env.t - dStart - 0.2) / 0.5);
  if (vecP > 0) {
    const DO = [600, 560];
    const DS = 34;
    const c1 = [DO[0] + 6 * DS, DO[1] - 3 * DS];
    const c2 = [DO[0] + 3 * DS, DO[1] - 3 * DS];
    const c12 = [DO[0] + 9 * DS, DO[1] - 6 * DS];
    // faint unit grid so the area of 9 is countable
    const gridA = clamp((env.t - dStart) / 0.4);
    ctx.strokeStyle = withAlpha(INK_B, 0.3 * gridA);
    ctx.lineWidth = 2;
    for (let gx = 0; gx <= 9; gx++) {
      ctx.beginPath();
      ctx.moveTo(DO[0] + gx * DS, DO[1]);
      ctx.lineTo(DO[0] + gx * DS, DO[1] - 6 * DS);
      ctx.stroke();
    }
    for (let gy = 0; gy <= 6; gy++) {
      ctx.beginPath();
      ctx.moveTo(DO[0], DO[1] - gy * DS);
      ctx.lineTo(DO[0] + 9 * DS, DO[1] - gy * DS);
      ctx.stroke();
    }
    const fillP = clamp((env.t - dStart - 0.7) / 0.5);
    if (fillP > 0) {
      ctx.fillStyle = withAlpha(RED, 0.16 * fillP);
      ctx.beginPath();
      ctx.moveTo(DO[0], DO[1]);
      ctx.lineTo(c1[0], c1[1]);
      ctx.lineTo(c12[0], c12[1]);
      ctx.lineTo(c2[0], c2[1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = withAlpha(RED, 0.7 * fillP);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    arrow(ctx, DO[0], DO[1], c1[0], c1[1], { color: RED, width: 5, head: 16, progress: vecP });
    arrow(ctx, DO[0], DO[1], c2[0], c2[1], { color: RED, width: 5, head: 16, progress: vecP });
    const detVal = Math.round(lerp(0, 9, easeOut(fillP)));
    text(ctx, `det = ${detVal}`, 610, 624, { size: 48, weight: 800, family: 'mono', color: withAlpha(RED, clamp(fillP * 2)) });
  }

  // ── right: Cramer's rule results ──
  const uA = clamp(env.cue('solve', 'eighteen') / 0.3);
  const vA = clamp(env.cue('solve', 'second') / 0.3);
  if (uA > 0) text(ctx, 'u = 18/9 = 2', 560, 862, { size: 44, weight: 800, family: 'mono', color: withAlpha(RED, uA) });
  if (vA > 0) text(ctx, 'v = 9/9 = 1', 560, 922, { size: 44, weight: 800, family: 'mono', color: withAlpha(RED, vA) });
  ctx.restore();
}

// ── aperture mini-plot (one house alone) and the window text ──
function drawAperture(ctx, t, env) {
  const a = beatA(env, 'aperture', 0.3, 0.3);
  if (a <= 0) return;
  const ph = env.phase('aperture');
  ctx.save();
  ctx.globalAlpha *= a;
  const AO = [430, 380];
  const AS = 32;
  text(ctx, 'house one alone', 540, 318, { size: 36, weight: 700, family: 'mono', color: DIM_B, align: 'center' });
  const axP = clamp(ph.local / 0.4);
  arrow(ctx, AO[0], AO[1], AO[0] + 6 * AS + 14, AO[1], { color: '#C9C2E8', width: 3, head: 14, progress: axP });
  arrow(ctx, AO[0], AO[1], AO[0], AO[1] + 5 * AS + 14, { color: '#C9C2E8', width: 3, head: 14, progress: axP });
  text(ctx, 'u', AO[0] + 6 * AS + 26, AO[1] + 10, { size: 36, weight: 800, family: 'mono', color: '#C9C2E8', alpha: axP });
  text(ctx, 'v', AO[0] - 4, AO[1] + 5 * AS + 44, { size: 36, weight: 800, family: 'mono', color: '#C9C2E8', align: 'center', alpha: axP });
  // house A's constraint: u = 2, a whole vertical line of candidate flows
  const l1 = clamp((ph.local - 0.3) / 0.4);
  polyline(ctx, [[AO[0] + 2 * AS, AO[1]], [AO[0] + 2 * AS, AO[1] + 5 * AS]], { color: '#FFC23D', width: 5, progress: l1 });
  for (let k = 0; k < 6; k++) {
    const fp = clamp((ph.local - 0.7 - k * 0.12) / 0.3);
    if (fp <= 0) continue;
    arrow(ctx, AO[0], AO[1], AO[0] + 2 * AS, AO[1] + k * AS, { color: withAlpha('#FFC23D', 0.85), width: 4, head: 13, progress: fp });
  }
  text(ctx, 'one report - a whole line of flows', 540, 688, { size: 36, weight: 700, family: 'mono', color: '#C9C2E8', align: 'center' });
  ctx.restore();
}

function drawWindowBeat(ctx, t, env) {
  const a = beatA(env, 'window', 0.25, 0.25);
  if (a <= 0) return;
  const ph = env.phase('window');
  ctx.save();
  ctx.globalAlpha *= a;
  const pop = easeOutBack(clamp(ph.local / 0.4));
  ctx.save();
  ctx.translate(540, 480);
  ctx.scale(pop, pop);
  text(ctx, '4 equations', 0, -18, { size: 44, weight: 800, family: 'display', color: '#F4F1EA', align: 'center' });
  text(ctx, '2 unknowns', 0, 40, { size: 44, weight: 800, family: 'display', color: RED, align: 'center' });
  ctx.restore();
  // ballots fly from each house panel into the clubhouse board slot
  HOUSES.forEach((h, i) => {
    const bp = clamp((ph.local - 0.5 - i * 0.25) / 0.8);
    if (bp <= 0 || bp >= 1) return;
    const from = [h.cx, h.baseY - 140];
    const to = [540, 700];
    const ctrl = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 130];
    const u = 1 - bp;
    const bx = u * u * from[0] + 2 * u * bp * ctrl[0] + bp * bp * to[0];
    const by = u * u * from[1] + 2 * u * bp * ctrl[1] + bp * bp * to[1];
    const ang = Math.atan2(2 * u * (ctrl[1] - from[1]) + 2 * bp * (to[1] - ctrl[1]), 2 * u * (ctrl[0] - from[0]) + 2 * bp * (to[0] - ctrl[0]));
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.globalAlpha *= Math.sin(Math.PI * clamp(bp * 1.05));
    glow(ctx, h.col, 12, () => {
      rr(ctx, -28, -19, 56, 38, 5);
      ctx.fillStyle = CREAM;
      ctx.fill();
    });
    ctx.strokeStyle = h.col;
    ctx.lineWidth = 3;
    rr(ctx, -28, -19, 56, 38, 5);
    ctx.stroke();
    // ballot lines
    ctx.strokeStyle = withAlpha(INK_B, 0.5);
    ctx.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-18, -6 + k * 12);
      ctx.lineTo(18, -6 + k * 12);
      ctx.stroke();
    }
    ctx.restore();
  });
  ctx.restore();
}

// ── verdict: the single flow vector over the street ──
function drawVerdict(ctx, t, env) {
  if (!env.reached('verdict')) return;
  const vStart = BStart(env, 'verdict');
  const arrP = clamp((env.t - vStart - 0.3) / 0.6);
  if (arrP <= 0) return;
  const pulse = env.current.key === 'lock' ? 0.5 + 0.5 * Math.sin(t * 3) : 0.3;
  // convergence lines from every house panel to the flow tip
  HOUSES.forEach((h, i) => {
    const cp = clamp((env.t - vStart - 0.5 - i * 0.15) / 0.4);
    if (cp <= 0) return;
    polyline(ctx, [[h.cx, h.baseY - 140], [560, 840]], { color: h.col, width: 3, alpha: 0.35 * cp, progress: cp });
  });
  glow(ctx, RED, 22 + 14 * pulse, () => {
    arrow(ctx, 400, 760, 560, 840, { color: RED, width: 14, head: 36, progress: arrP });
  });
  text(ctx, 'flow (2, 1)', 590, 790, { size: 56, weight: 800, family: 'display', color: withAlpha(RED, arrP) });
}

function drawNeighborRings(ctx, t, env) {
  if (env.speaker !== 'NEIGHBOR') return;
  const ph = env.phase(env.current.key);
  const cx = 830;
  const cy = 500;
  for (let k = 0; k < 3; k++) {
    const rp = ((ph.local * 0.7 + k / 3) % 1 + 1) % 1;
    ctx.strokeStyle = withAlpha('#5CD6FF', (1 - rp) * 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 60 + rp * 130, 0, TAU);
    ctx.stroke();
  }
}

// ── scene ──
export default defineVideo({
  id: 131,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    ctx.save();
    ctx.translate(Math.sin(t * 0.3) * 4, Math.sin(t * 0.23) * 3);
    drawSky(ctx, t);
    drawGround(ctx);
    drawStreetLamp(ctx, t);
    drawCar(ctx, t, env);

    // house states
    const key = env.current.key;
    const ph = env.phase(key);
    const reportsStart = BStart(env, 'reports');
    const lockStart = BStart(env, 'lock');
    const vStart = BStart(env, 'verdict');
    const { p: boardP } = boardRect(env);
    HOUSES.forEach((h, i) => {
      const gaugeP = clamp((env.t - reportsStart - 0.3 - i * 0.2) / 0.5);
      let glowP = 0;
      if (key === 'h12') glowP = h.id === 'A' ? clamp(1 - Math.abs(ph.p - 0.25) * 3) : h.id === 'B' ? clamp(1 - Math.abs(ph.p - 0.75) * 3) : 0;
      else if (key === 'h34') glowP = h.id === 'C' ? clamp(1 - Math.abs(ph.p - 0.25) * 3) : h.id === 'D' ? clamp(1 - Math.abs(ph.p - 0.75) * 3) : 0;
      else if (key === 'myth') glowP = h.id === 'B' ? 1 : 0;
      else if (key === 'aperture') glowP = h.id === 'A' ? 1 : 0;
      else if (key === 'reports') glowP = gaugeP * 0.6;
      const winBoost = Math.max(
        key === 'hook' ? 0.15 : 0.3,
        clamp((env.t - vStart - 0.4 - i * 0.15) / 0.3),
      );
      const eqP = clamp((env.t - lockStart - 0.2 - i * 0.25) / 0.4);
      const alpha = 1 - 0.5 * boardP;
      drawHouse(ctx, h, t, env, { alpha, gaugeP, glowP, winBoost, eqP });
    });
    drawClubhouse(ctx, t, env);
    drawAperture(ctx, t, env);
    drawWindowBeat(ctx, t, env);
    drawBoard(ctx, t, env);
    drawVerdict(ctx, t, env);
    drawNeighborRings(ctx, t, env);
    ctx.restore();
    vignette(ctx, 0.55);
    grain(ctx, t, 0.05);
  },
});
