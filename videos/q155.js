// Q155 · "Corners Make Zeros" — ridge-vs-lasso. A lamp-lit cartographer's table: the contour
// ellipses, the shrinking L1 diamond / L2 circle and the solution trails are all computed live
// from the actual quadratic loss, so the corner contact is real geometry, not a drawing.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, text, polyline, polygon, circle, line, arrow, vignette, grain, withAlpha } from '../lib/kit.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
const INK = '#3a2c18';
const SEPIA = '#6b5636';
const RUST = '#8c2f1b';
const RED = '#b3261e';
const TEAL = '#1f5f6b';

// ── the maths ────────────────────────────────────────────────────────────────
// Least-squares contours around the best fit m = (2, 0.5) under metric A (positive definite).
const A = [[1.6, -0.5], [-0.5, 1.0]];
const M = [2.0, 0.5];
const lossOf = (t) => {
  const d0 = t[0] - M[0], d1 = t[1] - M[1];
  return A[0][0] * d0 * d0 + 2 * A[0][1] * d0 * d1 + A[1][1] * d1 * d1;
};

// Constrained best fit for budget s: L1 diamond |t1|+|t2| <= s, L2 circle t1^2+t2^2 <= s^2.
function l1opt(s) {
  if (Math.abs(M[0]) + Math.abs(M[1]) <= s) return [M[0], M[1]];
  let best = null;
  const N = 2048;
  for (let i = 0; i <= N; i++) {
    const q = (i / N) * 4 * s;
    let t;
    if (q < s) t = [q, s - q];
    else if (q < 2 * s) t = [s - (q - s), -(q - s)];
    else if (q < 3 * s) t = [-(q - 2 * s), -s + (q - 2 * s)];
    else t = [-s + (q - 3 * s), q - 3 * s];
    const l = lossOf(t);
    if (!best || l < best[0]) best = [l, t];
  }
  const t = best[1];
  return [t[0], Math.abs(t[1]) < 0.004 ? 0 : t[1]];
}
function l2opt(s) {
  if (Math.hypot(M[0], M[1]) <= s) return [M[0], M[1]];
  let best = null;
  const N = 2048;
  for (let i = 0; i < N; i++) {
    const phi = (i / N) * Math.PI * 2;
    const t = [s * Math.cos(phi), s * Math.sin(phi)];
    const l = lossOf(t);
    if (!best || l < best[0]) best = [l, t];
  }
  return best[1];
}

// Budget sweep, precomputed once: solution path + touching contour level per budget.
const S_TOP = 2.5, S_BOT = 1.6, N_S = 48;
const SWEEP = [];
for (let i = 0; i <= N_S; i++) {
  const s = lerp(S_TOP, S_BOT, i / N_S);
  const o1 = l1opt(s), o2 = l2opt(s);
  SWEEP.push({ s, o1, o2, k1: lossOf(o1), k2: lossOf(o2) });
}
const K1_BOT = SWEEP[N_S].k1, K2_BOT = SWEEP[N_S].k2;
const O1_BOT = SWEEP[N_S].o1, O2_BOT = SWEEP[N_S].o2;
function sampleSweep(s) {
  const f = clamp((S_TOP - s) / (S_TOP - S_BOT)) * N_S;
  const i0 = Math.min(N_S - 1, Math.floor(f));
  const u = f - i0;
  const a = SWEEP[i0], b = SWEEP[i0 + 1];
  return {
    f,
    o1: [lerp(a.o1[0], b.o1[0], u), lerp(a.o1[1], b.o1[1], u)],
    o2: [lerp(a.o2[0], b.o2[0], u), lerp(a.o2[1], b.o2[1], u)],
    k1: lerp(a.k1, b.k1, u),
    k2: lerp(a.k2, b.k2, u),
  };
}

// ── screen mapping ───────────────────────────────────────────────────────────
const SC = 256;                       // px per data unit (uniform, so circles stay circles)
const CX = 540, CY = 640;             // screen anchor of data point (1.15, 0.35)
const X = (t1) => CX + (t1 - 1.15) * SC;
const Y = (t2) => CY - (t2 - 0.35) * SC;
const MAP = { x: 64, y: 170, w: 952, h: 950 };
const FRAME = { x: 130, y: 410, w: 820, h: 460 };
const ORIGIN = [X(0), Y(0)];

// Contour ellipse (t-m)'A(t-m) = k sampled as a polyline in screen space.
function contourPts(k, n = 72) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const phi = (i / n) * Math.PI * 2;
    const c = Math.cos(phi), s = Math.sin(phi);
    const denom = A[0][0] * c * c + 2 * A[0][1] * c * s + A[1][1] * s * s;
    const rho = Math.sqrt(k / denom);
    pts.push([X(M[0] + rho * c), Y(M[1] + rho * s)]);
  }
  return pts;
}
const RINGS = [0.08, 0.2, 0.38, 0.62, 0.95, 1.35].map((k) => contourPts(k));

// ── per-beat state ───────────────────────────────────────────────────────────
function state(env) {
  const k = env.key;
  const st = {
    treasure: 0, axes: 0, rings: 0, s1: S_TOP, s2: S_TOP,
    dAlpha: 0, dProg: 0, cAlpha: 0, cProg: 0,
    waves: [], trail1: 0, trail2: 0, head1: null, head2: null,
    touch1: 0, touch2: 0, ro1: 0, ro2: 0, axisHi: 0, edgeHi: 0, note: 0, stamp: 0,
  };
  const ph = (key) => env.phase(key);
  if (k === 'hook') {
    st.treasure = 1;
  } else if (k === 'map') {
    st.treasure = 1;
    st.axes = easeOut(clamp(ph('map').local / 1.1));
    st.rings = easeOut(clamp((ph('map').local - 0.4) / 1.2));
  } else if (k === 'diamond') {
    st.treasure = 1; st.axes = 1; st.rings = 1;
    st.s1 = 2.3; st.dAlpha = 1;
    st.dProg = easeOut(clamp(ph('diamond').local / 1.3));
  } else if (k === 'corner') {
    st.treasure = 1; st.axes = 1; st.rings = 1; st.dAlpha = 1; st.dProg = 1;
    const p = easeInOut(ph('corner').p);
    st.s1 = lerp(2.3, S_BOT, p);
    const smp = sampleSweep(st.s1);
    st.waves = [{ k: smp.k1, color: RUST, alpha: 1 }];
    st.trail1 = clamp(smp.f / N_S);
    st.head1 = smp.o1;
    const c = env.cue('corner', 'zero');
    st.touch1 = c >= 0 ? easeOutBack(clamp(c / 0.45)) : (ph('corner').p > 0.85 ? 1 : 0);
    st.ro1 = easeOut(clamp((ph('corner').p - 0.5) / 0.3));
  } else if (k === 'circle') {
    st.treasure = 1; st.axes = 1; st.rings = 1;
    st.s1 = S_BOT; st.dAlpha = 0.4; st.dProg = 1; st.trail1 = 1; st.head1 = O1_BOT; st.touch1 = 1; st.ro1 = 1;
    const p = easeInOut(ph('circle').p);
    st.s2 = lerp(2.3, S_BOT, p);
    st.cAlpha = 1;
    st.cProg = easeOut(clamp(ph('circle').local / 1.1));
    const smp = sampleSweep(st.s2);
    st.waves = [{ k: smp.k2, color: TEAL, alpha: 1 }, { k: K1_BOT, color: RUST, alpha: 0.3 }];
    st.trail2 = clamp(smp.f / N_S);
    st.head2 = smp.o2;
    const c = env.cue('circle', 'edge');
    st.touch2 = c >= 0 ? easeOutBack(clamp(c / 0.45)) : (ph('circle').p > 0.8 ? 1 : 0);
    st.ro2 = easeOut(clamp((ph('circle').p - 0.5) / 0.3));
  } else {
    // why + lock: everything settled at the final budget
    st.treasure = 1; st.axes = 1; st.rings = 1;
    st.s1 = S_BOT; st.s2 = S_BOT;
    st.dAlpha = 1; st.dProg = 1; st.cAlpha = 1; st.cProg = 1;
    st.waves = [{ k: K1_BOT, color: RUST, alpha: 0.85 }, { k: K2_BOT, color: TEAL, alpha: 0.85 }];
    st.trail1 = 1; st.trail2 = 1; st.head1 = O1_BOT; st.head2 = O2_BOT;
    st.touch1 = 1; st.touch2 = 1; st.ro1 = 1; st.ro2 = 1;
    const local = ph(k).local;
    st.axisHi = easeOut(clamp(local / 0.8));
    st.edgeHi = easeOut(clamp((local - 0.5) / 0.8));
    st.note = easeOut(clamp((local - 0.9) / 0.8));
    if (k === 'lock') st.stamp = easeOutBack(clamp(local / 0.55));
  }
  return st;
}

// ── desk ─────────────────────────────────────────────────────────────────────
function drawDesk(ctx, t, lampP) {
  ctx.fillStyle = '#120d09';
  ctx.fillRect(0, 0, W, H);
  const r = rng(77);
  for (let i = 0; i < 12; i++) {
    const y = i * 160;
    ctx.fillStyle = `rgba(255,220,160,${0.012 + r() * 0.02})`;
    ctx.fillRect(0, y, W, 160);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y, W, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 4; g++) {
      const gy = y + 24 + r() * 112;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 0; x <= W; x += 90) ctx.lineTo(x, gy + Math.sin(x * 0.01 + i * 2 + g) * 6);
      ctx.stroke();
    }
  }
  const g = ctx.createRadialGradient(430, 430, 60, 430, 430, 980);
  g.addColorStop(0, `rgba(255,196,120,${0.17 * lampP})`);
  g.addColorStop(0.5, `rgba(255,170,90,${0.06 * lampP})`);
  g.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // calm dark below the action: caption + creator-meta bands stay clean
  const f = ctx.createLinearGradient(0, 1130, 0, 1400);
  f.addColorStop(0, 'rgba(7,6,10,0)');
  f.addColorStop(1, 'rgba(7,6,10,0.97)');
  ctx.fillStyle = f;
  ctx.fillRect(0, 1130, W, H - 1130);
  ctx.fillStyle = '#07060a';
  ctx.fillRect(0, 1400, W, H - 1400);
}

// ── map sheet ────────────────────────────────────────────────────────────────
function drawSheet(ctx, t) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#b3a079';
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.w, MAP.h, 18);
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, MAP.y, 0, MAP.y + MAP.h);
  g.addColorStop(0, '#c9b78d');
  g.addColorStop(0.55, '#bda87c');
  g.addColorStop(1, '#a8946c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.w, MAP.h, 18);
  ctx.fill();
  // fibre speckle + edge burn
  const r = rng(19);
  ctx.fillStyle = 'rgba(90,70,40,0.05)';
  for (let i = 0; i < 420; i++) ctx.fillRect(MAP.x + r() * MAP.w, MAP.y + r() * MAP.h, 2.5, 2.5);
  ctx.strokeStyle = 'rgba(90,66,34,0.35)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(MAP.x + 7, MAP.y + 7, MAP.w - 14, MAP.h - 14, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,66,34,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(MAP.x + 20, MAP.y + 20, MAP.w - 40, MAP.h - 40, 10);
  ctx.stroke();
  // title block
  text(ctx, 'THE COEFFICIENT ISLES', MAP.x + 46, MAP.y + 78, { size: 46, weight: 700, family: SERIF, color: INK, letterSpacing: 2 });
  text(ctx, 'chart 7 · ridge versus lasso', MAP.x + 46, MAP.y + 128, { size: 36, weight: 400, family: SERIF, color: SEPIA, style: 'italic' });
  // compass rose
  const cx = 902, cy = 268;
  circle(ctx, cx, cy, 50, { stroke: SEPIA, width: 3, alpha: 0.8 });
  circle(ctx, cx, cy, 30, { stroke: SEPIA, width: 2, alpha: 0.5 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
    const a2 = a + Math.PI / 4;
    polygon(ctx, [
      [cx + Math.cos(a) * 46, cy + Math.sin(a) * 46],
      [cx + Math.cos(a2) * 12, cy + Math.sin(a2) * 12],
      [cx + Math.cos(a - Math.PI / 4) * 12, cy + Math.sin(a - Math.PI / 4) * 12],
    ], { fill: i === 0 ? RUST : SEPIA, alpha: i === 0 ? 0.9 : 0.55 });
  }
  text(ctx, 'N', cx, cy - 62, { size: 36, weight: 700, family: SERIF, color: INK, align: 'center' });
}

// ── plot (clipped to the neat-line frame) ────────────────────────────────────
function drawPlot(ctx, t, env, st) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
  ctx.clip();
  // faint chart grid every half unit
  ctx.strokeStyle = 'rgba(107,86,54,0.13)';
  ctx.lineWidth = 1.5;
  for (let t1 = -0.5; t1 <= 3; t1 += 0.5) line(ctx, X(t1), FRAME.y, X(t1), FRAME.y + FRAME.h, { color: 'rgba(107,86,54,0.13)', width: 1.5 });
  for (let t2 = -1; t2 <= 1.5; t2 += 0.5) line(ctx, FRAME.x, Y(t2), FRAME.x + FRAME.w, Y(t2), { color: 'rgba(107,86,54,0.13)', width: 1.5 });

  // static error contours
  if (st.rings > 0) {
    for (const pts of RINGS) polyline(ctx, pts, { color: SEPIA, width: 2.5, alpha: 0.3 * st.rings, closed: true });
  }

  // axes
  if (st.axes > 0) {
    const ap = st.axes;
    arrow(ctx, X(-0.45), Y(0), lerp(X(-0.45), X(2.75), ap), Y(0), { color: INK, width: 4, head: 22, alpha: 0.9 });
    arrow(ctx, X(0), Y(-0.55), X(0), lerp(Y(-0.55), Y(1.25), ap), { color: INK, width: 4, head: 22, alpha: 0.9 });
    if (ap > 0.6) {
      const la = (ap - 0.6) / 0.4;
      text(ctx, 'theta 1', X(2.75) - 8, Y(0) + 52, { size: 40, weight: 700, family: SERIF, color: INK, align: 'right', alpha: la });
      text(ctx, 'theta 2', X(0) + 18, Y(1.25) + 14, { size: 40, weight: 700, family: SERIF, color: INK, alpha: la });
      for (const v of [0, 1, 2]) {
        line(ctx, X(v), Y(0) - 9, X(v), Y(0) + 9, { color: INK, width: 3, alpha: la });
        text(ctx, String(v), X(v), Y(0) + 46, { size: 36, weight: 400, family: SERIF, color: SEPIA, align: 'center', alpha: la });
      }
      for (const v of [0.5, 1]) {
        line(ctx, X(0) - 9, Y(v), X(0) + 9, Y(v), { color: INK, width: 3, alpha: la });
        text(ctx, v.toFixed(1), X(0) - 16, Y(v) + 12, { size: 36, weight: 400, family: SERIF, color: SEPIA, align: 'right', alpha: la });
      }
    }
  }

  // L1 diamond at budget s1
  if (st.dAlpha > 0) {
    const s = st.s1;
    const verts = [[X(s), Y(0)], [X(0), Y(s)], [X(-s), Y(0)], [X(0), Y(-s)]];
    polygon(ctx, verts, { fill: withAlpha(RUST, 0.06 * st.dAlpha) });
    polyline(ctx, verts, { color: RUST, width: 5, alpha: st.dAlpha, closed: true, progress: st.dProg });
    if (st.dProg > 0.95) {
      for (const v of verts) circle(ctx, v[0], v[1], 8, { fill: RUST, alpha: st.dAlpha });
      text(ctx, 'L1 budget', X(s) - 14, Y(0) - 26, { size: 38, weight: 700, family: SERIF, color: RUST, align: 'right', alpha: st.dAlpha });
    }
  }
  // L2 circle at budget s2
  if (st.cAlpha > 0) {
    const s = st.s2;
    const r = s * SC;
    circle(ctx, ORIGIN[0], ORIGIN[1], r, { fill: withAlpha(TEAL, 0.05 * st.cAlpha) });
    ctx.save();
    ctx.globalAlpha *= st.cAlpha;
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ORIGIN[0], ORIGIN[1], r, 0, -Math.PI * 2 * st.cProg, true);
    ctx.stroke();
    ctx.restore();
    if (st.cProg > 0.95) {
      text(ctx, 'L2 budget', ORIGIN[0] + r * 0.72, ORIGIN[1] - r * 0.72 - 18, { size: 38, weight: 700, family: SERIF, color: TEAL, align: 'center', alpha: st.cAlpha });
    }
  }

  // growing wavefront contours (level = loss at the current constrained solution)
  for (const wv of st.waves) {
    polyline(ctx, contourPts(wv.k), { color: wv.color, width: 5, alpha: 0.9 * wv.alpha, closed: true });
  }

  // solution trails (regularization paths) + riding head dots
  if (st.trail1 > 0) {
    const pts = SWEEP.map((e) => [X(e.o1[0]), Y(e.o1[1])]);
    polyline(ctx, pts, { color: RUST, width: 6, alpha: 0.85, dash: [16, 12], progress: st.trail1 });
  }
  if (st.trail2 > 0) {
    const pts = SWEEP.map((e) => [X(e.o2[0]), Y(e.o2[1])]);
    polyline(ctx, pts, { color: TEAL, width: 6, alpha: 0.85, dash: [16, 12], progress: st.trail2 });
  }
  if (st.head1) {
    const hx = X(st.head1[0]), hy = Y(st.head1[1]);
    circle(ctx, hx, hy, 13, { fill: RUST });
    circle(ctx, hx, hy, 13, { stroke: '#f3e9d2', width: 3 });
  }
  if (st.head2) {
    const hx = X(st.head2[0]), hy = Y(st.head2[1]);
    circle(ctx, hx, hy, 13, { fill: TEAL });
    circle(ctx, hx, hy, 13, { stroke: '#f3e9d2', width: 3 });
  }

  // corner contact: the red X lands exactly on the axis
  if (st.touch1 > 0) {
    const cx = X(O1_BOT[0]), cy = Y(O1_BOT[1]);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(0.01, st.touch1), Math.max(0.01, st.touch1));
    ctx.strokeStyle = RED;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -24); ctx.lineTo(24, 24);
    ctx.moveTo(24, -24); ctx.lineTo(-24, 24);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(ctx, Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * 48, Math.sin(a) * 48, { color: RED, width: 5 });
    }
    ctx.restore();
    text(ctx, 'theta2 = 0', cx, cy + 92, { size: 40, weight: 700, family: SERIF, color: RED, align: 'center', alpha: clamp(st.touch1) });
  }
  // edge contact: teal dot floats off the axis, dashed drop line shows the gap
  if (st.touch2 > 0) {
    const ex = X(O2_BOT[0]), ey = Y(O2_BOT[1]);
    const a = clamp(st.touch2);
    line(ctx, ex, ey, ex, Y(0), { color: TEAL, width: 4, dash: [10, 8], alpha: a });
    circle(ctx, ex, ey, 15 * Math.max(0.01, st.touch2), { fill: TEAL });
    circle(ctx, ex, ey, 15 * Math.max(0.01, st.touch2), { stroke: '#f3e9d2', width: 3, alpha: a });
    text(ctx, 'theta2 = 0.22', ex + 26, ey - 18, { size: 38, weight: 700, family: SERIF, color: TEAL, alpha: a });
  }

  // why-beat emphasis: the axis itself holds the zero; the circle edge stays smooth
  if (st.axisHi > 0) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 5);
    line(ctx, ORIGIN[0], Y(0), X(O1_BOT[0]), Y(0), { color: RUST, width: 14, alpha: 0.5 * st.axisHi * pulse });
    text(ctx, 'theta2 = 0 all along this axis', (ORIGIN[0] + X(O1_BOT[0])) / 2, Y(0) - 34, { size: 38, weight: 700, family: SERIF, color: RUST, align: 'center', alpha: st.axisHi });
  }
  if (st.edgeHi > 0) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 5 + 2);
    const r = S_BOT * SC;
    const ang = Math.atan2(-(Y(O2_BOT[1]) - ORIGIN[1]), X(O2_BOT[0]) - ORIGIN[0]);
    ctx.save();
    ctx.globalAlpha *= 0.55 * st.edgeHi * pulse;
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ORIGIN[0], ORIGIN[1], r, ang - 0.35, ang + 0.35);
    ctx.stroke();
    ctx.restore();
  }

  // the treasure: best fit at (2, 0.5)
  if (st.treasure > 0) {
    const tx = X(M[0]), ty = Y(M[1]);
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    circle(ctx, tx, ty, 40 * pulse, { fill: withAlpha(RED, 0.12) });
    ctx.save();
    ctx.strokeStyle = RED;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx - 26, ty - 26); ctx.lineTo(tx + 26, ty + 26);
    ctx.moveTo(tx + 26, ty - 26); ctx.lineTo(tx - 26, ty + 26);
    ctx.stroke();
    ctx.restore();
    if (st.axes > 0.6) {
      text(ctx, 'best fit (2, 0.5)', tx + 44, ty - 30, { size: 40, weight: 700, family: SERIF, color: INK, alpha: (st.axes - 0.6) / 0.4 });
    }
  }
  ctx.restore();

  // neat-line frame around the plot
  ctx.strokeStyle = 'rgba(58,44,24,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
  ctx.strokeStyle = 'rgba(58,44,24,0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(FRAME.x - 7, FRAME.y - 7, FRAME.w + 14, FRAME.h + 14);
}

// ── readout panel + margin note ──────────────────────────────────────────────
function drawReadout(ctx, st) {
  const px = 110, py = 895, pw = 860, phh = 190;
  ctx.fillStyle = 'rgba(58,44,24,0.08)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, phh, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,44,24,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (st.ro1 > 0) {
    const smp = sampleSweep(st.s1);
    text(ctx, 'L1 LASSO', px + 24, py + 78, { size: 40, weight: 700, family: SERIF, color: RUST, alpha: st.ro1, letterSpacing: 2 });
    text(ctx, `theta1 = ${smp.o1[0].toFixed(2)}   theta2 = ${smp.o1[1].toFixed(2)}`, px + pw - 24, py + 78, { size: 40, weight: 500, family: MONO, color: RUST, align: 'right', alpha: st.ro1 });
  }
  if (st.ro2 > 0) {
    const smp = sampleSweep(st.s2);
    text(ctx, 'L2 RIDGE', px + 24, py + 152, { size: 40, weight: 700, family: SERIF, color: TEAL, alpha: st.ro2, letterSpacing: 2 });
    text(ctx, `theta1 = ${smp.o2[0].toFixed(2)}   theta2 = ${smp.o2[1].toFixed(2)}`, px + pw - 24, py + 152, { size: 40, weight: 500, family: MONO, color: TEAL, align: 'right', alpha: st.ro2 });
  }
}

function drawNote(ctx, st) {
  if (st.note <= 0) return;
  text(ctx, 'margin note: the intercept is never penalized', MAP.x + MAP.w - 46, MAP.y + 190, { size: 36, weight: 400, family: SERIF, color: SEPIA, align: 'right', style: 'italic', alpha: 0.85 * st.note });
}

// ── end stamp ────────────────────────────────────────────────────────────────
function drawStamp(ctx, st) {
  if (st.stamp <= 0) return;
  const k = Math.max(0.01, st.stamp);
  ctx.save();
  ctx.translate(540, 630);
  ctx.rotate(-0.1);
  ctx.scale(lerp(1.5, 1, clamp(st.stamp)), lerp(1.5, 1, clamp(st.stamp)));
  ctx.globalAlpha *= clamp(st.stamp * 1.4);
  ctx.fillStyle = 'rgba(201,183,141,0.92)';
  ctx.beginPath();
  ctx.roundRect(-430, -92, 860, 184, 16);
  ctx.fill();
  ctx.strokeStyle = withAlpha(RUST, 0.8);
  ctx.lineWidth = 6;
  ctx.setLineDash([26, 12]);
  ctx.strokeRect(-430, -92, 860, 184);
  ctx.setLineDash([]);
  text(ctx, 'CORNERS MAKE ZEROS', 0, 22, { size: 80, weight: 700, family: SERIF, color: RUST, align: 'center', letterSpacing: 2 });
  text(ctx, 'L1 selects features, L2 shrinks them', 0, 74, { size: 38, weight: 400, family: SERIF, color: INK, align: 'center', style: 'italic' });
  ctx.restore();
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 155,
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env);
    const hookP = env.key === 'hook' ? easeOut(clamp(env.phase('hook').local / 0.9)) : 1;
    drawDesk(ctx, t, env.key === 'hook' ? clamp(env.phase('hook').local / 0.5) : 1);
    // the map unrolls during the hook
    ctx.save();
    if (hookP < 1) {
      const h = MAP.h * hookP;
      ctx.beginPath();
      ctx.rect(MAP.x - 20, MAP.y + MAP.h / 2 - h / 2, MAP.w + 40, h);
      ctx.clip();
    }
    drawSheet(ctx, t);
    drawPlot(ctx, t, env, st);
    drawReadout(ctx, st);
    drawNote(ctx, st);
    drawStamp(ctx, st);
    ctx.restore();
    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
