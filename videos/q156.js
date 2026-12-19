// Q156 · "The Stiffest Spring" — lr-stability. A night physics lab where the learning rate is a
// real dial and the errors really integrate: e <- (1 - eta*lambda) e per step, with
// H = diag(1, 6/17). The oscilloscope, the spring masses and the needle all show the same sim.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, rng, text, polyline, line, circle, rr, vignette, grain, withAlpha } from '../lib/kit.js';

const MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
const SANS = 'Inter, Helvetica, Arial, sans-serif';
const LMAX = 1, LMIN = 6 / 17;
const CHALK = '#dfe8dc';
const AMBER = '#ffb23e';
const CYAN = '#5cd6ff';
const RED = '#ff4d5e';
const GREEN = '#3dffa2';

// ── the experiment ───────────────────────────────────────────────────────────
// Learning-rate schedule per beat (local seconds, beat duration) — continuous across beats.
function etaSchedule(key) {
  switch (key) {
    case 'hook': return () => 2.3;
    case 'springs': return (l, d) => lerp(2.3, 0.15, easeInOut(clamp(l / (0.6 * d))));
    case 'bound': return (l, d) => lerp(0.15, 2.4, easeInOut(clamp(l / d)));
    case 'dial': return (l) => lerp(2.4, 0.5, easeOut(clamp(l / 0.5)));
    case 'slow': return () => 0.5;
    case 'red': return (l) => lerp(0.5, 2.3, easeOut(clamp(l / 0.4)));
    default: return (l) => lerp(2.3, 0.9, easeOut(clamp(l / 0.6))); // lock
  }
}

// Integrate the error recurrence inside the current beat: e_i <- (1 - eta*lambda_i) e_i.
function simulate(env) {
  const key = env.key;
  const ph = env.phase(key);
  const local = Math.max(0, ph.local);
  const dur = Math.max(0.01, ph.dur);
  const rate = key === 'hook' || key === 'red' ? 4 : 3;
  const kCur = Math.min(60, Math.floor(local * rate));
  const sched = etaSchedule(key);
  const h0 = [1], h1 = [1];
  let e0 = 1, e1 = 1;
  for (let j = 1; j <= kCur; j++) {
    const eta = sched(j / rate, dur);
    e0 *= 1 - eta * LMAX;
    e1 *= 1 - eta * LMIN;
    h0.push(e0);
    h1.push(e1);
  }
  return { key, local, dur, rate, kCur, h0, h1, etaNow: sched(local, dur) };
}

// ── chalkboard content per beat ──────────────────────────────────────────────
const BOARD = {
  hook: [],
  springs: ['H = diag(1, 6/17)', 'lambda_max = 1', 'lambda_min = 0.35'],
  bound: ["e' = (1 - eta*lambda) e", 'safe zone:', '0 < eta < 2/lambda_max'],
  dial: ['eta = 0.5', 'stiff: x0.50 / step', 'soft: x14/17 = 0.82'],
  slow: ['steps to shrink 100x:', 'stiff 7, soft 24', 'condition no. = 2.83'],
  red: ['eta > 2/lambda_max', 'factor below -1:', 'DIVERGES'],
  lock: ['remember:', '0 < eta < 2/lambda_max'],
};

// ── room ─────────────────────────────────────────────────────────────────────
function drawRoom(ctx, t) {
  const wall = ctx.createLinearGradient(0, 0, 0, 760);
  wall.addColorStop(0, '#0a0f1a');
  wall.addColorStop(1, '#0e1626');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, 760);
  // wall tiles
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 120) line(ctx, x, 120, x, 760, { color: 'rgba(255,255,255,0.035)', width: 1.5 });
  for (let y = 120; y <= 760; y += 120) line(ctx, 0, y, W, y, { color: 'rgba(255,255,255,0.035)', width: 1.5 });
  // bench
  const bench = ctx.createLinearGradient(0, 760, 0, 1150);
  bench.addColorStop(0, '#1d2536');
  bench.addColorStop(0.15, '#141b29');
  bench.addColorStop(1, '#0a0e16');
  ctx.fillStyle = bench;
  ctx.fillRect(0, 760, W, 390);
  line(ctx, 0, 760, W, 760, { color: 'rgba(160,180,220,0.25)', width: 3 });
  // brushed steel streaks
  const r = rng(31);
  for (let i = 0; i < 40; i++) {
    const y = 770 + r() * 360;
    line(ctx, r() * W * 0.5, y, W * 0.5 + r() * W * 0.5, y, { color: `rgba(190,210,240,${0.015 + r() * 0.02})`, width: 1 + r() * 2 });
  }
  // calm dark below the action
  const f = ctx.createLinearGradient(0, 1140, 0, 1400);
  f.addColorStop(0, 'rgba(5,7,12,0)');
  f.addColorStop(1, 'rgba(5,7,12,0.97)');
  ctx.fillStyle = f;
  ctx.fillRect(0, 1140, W, H - 1140);
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 1400, W, H - 1400);
}

// ── chalkboard ───────────────────────────────────────────────────────────────
function drawBoard(ctx, env, sim) {
  const bx = 64, by = 150, bw = 536, bh = 290;
  // wooden frame
  rr(ctx, bx - 12, by - 12, bw + 24, bh + 24, 10);
  ctx.fillStyle = '#3a2a18';
  ctx.fill();
  rr(ctx, bx, by, bw, bh, 6);
  ctx.fillStyle = '#0d1a13';
  ctx.fill();
  // chalk dust haze
  const g = ctx.createRadialGradient(bx + bw * 0.4, by + bh * 0.4, 20, bx + bw * 0.4, by + bh * 0.4, 340);
  g.addColorStop(0, 'rgba(223,232,220,0.05)');
  g.addColorStop(1, 'rgba(223,232,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(bx, by, bw, bh);
  // header
  text(ctx, 'lab log', bx + 24, by + 46, { size: 36, weight: 700, family: MONO, color: CHALK, alpha: 0.55 });
  line(ctx, bx + 24, by + 58, bx + 150, by + 58, { color: withAlpha(CHALK, 0.35), width: 3 });
  // lines for the current beat, staggered in
  const lines = BOARD[env.key] || [];
  const redBeat = env.key === 'red';
  lines.forEach((ln, i) => {
    const a = easeOut(clamp((sim.local - 0.25 - i * 0.45) / 0.6));
    if (a <= 0) return;
    const isHot = redBeat || ln === 'DIVERGES';
    text(ctx, ln, bx + 24, by + 108 + i * 56, {
      size: 36, weight: 500, family: MONO,
      color: isHot ? '#ff9a9a' : CHALK, alpha: a * 0.92,
    });
  });
  // lock beat: underline the rule
  if (env.key === 'lock') {
    const a = easeOut(clamp((sim.local - 1.2) / 0.6));
    if (a > 0) {
      ctx.strokeStyle = withAlpha(CHALK, 0.7 * a);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx + 24, by + 108 + 56 + 14);
      for (let x = 0; x <= 460; x += 20) ctx.lineTo(bx + 24 + x, by + 108 + 56 + 14 + Math.sin(x * 0.05) * 3);
      ctx.stroke();
    }
  }
}

// ── dial gauge ───────────────────────────────────────────────────────────────
function drawDial(ctx, t, eta) {
  const cx = 830, cy = 285, r = 115;
  const a0 = 0.75 * Math.PI, a1 = 2.25 * Math.PI;
  const ang = (v) => lerp(a0, a1, clamp(v / 2.5));
  // face
  circle(ctx, cx, cy, r + 26, { fill: '#10151f', stroke: '#2a3242', width: 3 });
  circle(ctx, cx, cy, r + 14, { stroke: 'rgba(255,255,255,0.06)', width: 2 });
  // zones
  const zones = [[0, 1, '#2f9e63'], [1, 2, '#c9930a'], [2, 2.5, '#c0392b']];
  for (const [v0, v1, col] of zones) {
    const active = eta >= v0 && eta < v1 + (v1 === 2.5 ? 0.01 : 0);
    ctx.save();
    ctx.globalAlpha *= active ? 1 : 0.5;
    ctx.strokeStyle = col;
    ctx.lineWidth = 16;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(cx, cy, r, ang(v0), ang(v1));
    ctx.stroke();
    ctx.restore();
  }
  // ticks + labels
  for (const v of [0, 0.5, 1, 1.5, 2, 2.5]) {
    const a = ang(v);
    const c = Math.cos(a), s = Math.sin(a);
    line(ctx, cx + c * (r - 26), cy + s * (r - 26), cx + c * (r - 10), cy + s * (r - 10), { color: '#8a94a6', width: 4 });
    text(ctx, v.toFixed(1), cx + c * (r + 48), cy + s * (r + 48) + 13, {
      size: 36, weight: 600, family: MONO, color: v >= 2 ? '#ff8a8a' : '#aab4c6', align: 'center',
    });
  }
  // warning lamp on the face
  const hot = eta > 2;
  const flash = hot ? 0.55 + 0.45 * Math.sin(t * 12) : 0.15;
  circle(ctx, cx, cy - r + 22, 13, { fill: hot ? withAlpha(RED, flash) : '#3a1a20', stroke: '#5a2a32', width: 2 });
  if (hot) circle(ctx, cx, cy - r + 22, 26 * flash, { fill: withAlpha(RED, 0.18 * flash) });
  // needle
  const a = ang(eta);
  const nx = cx + Math.cos(a) * (r - 16), ny = cy + Math.sin(a) * (r - 16);
  line(ctx, cx - Math.cos(a) * 22, cy - Math.sin(a) * 22, nx, ny, { color: hot ? RED : '#e8ecf4', width: 7 });
  circle(ctx, cx, cy, 13, { fill: '#e8ecf4', stroke: '#8a94c6', width: 2 });
  circle(ctx, cx, cy, 5, { fill: '#10151f' });
  // label
  text(ctx, 'learning rate eta', cx, cy + r + 76, { size: 36, weight: 600, family: SANS, color: '#aab4c6', align: 'center' });
}

// ── spring-mass rig ──────────────────────────────────────────────────────────
function drawRig(ctx, t, cx, lam, disp, label, labelCol, springCol, wireW) {
  const baseY = 745, topY = 500, restY = 625, maxD = 72;
  const d = clamp(disp, -1, 1);
  const massY = restY - d * maxD;
  // base plate
  rr(ctx, cx - 75, baseY - 16, 150, 32, 8);
  ctx.fillStyle = '#1c2330';
  ctx.fill();
  ctx.strokeStyle = '#3a4356';
  ctx.lineWidth = 2;
  ctx.stroke();
  // rod + top cap
  line(ctx, cx, baseY - 16, cx, topY, { color: '#5a6478', width: 7 });
  rr(ctx, cx - 30, topY - 14, 60, 24, 6);
  ctx.fillStyle = '#2a3242';
  ctx.fill();
  // travel stops
  for (const s of [-1, 1]) {
    line(ctx, cx - 14, restY + s * maxD, cx + 14, restY + s * maxD, { color: 'rgba(255,77,94,0.5)', width: 4 });
  }
  // spring coil
  const y0 = topY + 16;
  const y1 = Math.max(massY - 30, topY + 34);
  const coils = lam >= 1 ? 6 : 11;
  const amp = lam >= 1 ? 30 : 20;
  const pts = [];
  const N = coils * 2;
  for (let i = 0; i <= N; i++) {
    const y = lerp(y0, y1, i / N);
    const x = cx + (i === 0 || i === N ? 0 : i % 2 ? amp : -amp);
    pts.push([x, y]);
  }
  polyline(ctx, pts, { color: springCol, width: wireW });
  // mass block
  const mg = ctx.createLinearGradient(cx - 46, massY - 28, cx + 46, massY + 28);
  mg.addColorStop(0, '#3a4a63');
  mg.addColorStop(0.5, '#26314a');
  mg.addColorStop(1, '#1a2233');
  rr(ctx, cx - 46, massY - 28, 92, 56, 10);
  ctx.fillStyle = mg;
  ctx.fill();
  ctx.strokeStyle = '#5a6a8a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (const bx2 of [cx - 32, cx + 32]) circle(ctx, bx2, massY, 5, { fill: '#5a6a8a' });
  // impact flash when the mass slams a stop
  if (Math.abs(disp) > 0.95) {
    circle(ctx, cx, massY + (d > 0 ? -28 : 28), 30, { fill: withAlpha(RED, 0.25 + 0.2 * Math.sin(t * 20)) });
  }
  // label (colour-matched to the oscilloscope trace)
  text(ctx, label, cx, 792, { size: 36, weight: 700, family: SANS, color: labelCol, align: 'center' });
}

// ── wall set dressing ────────────────────────────────────────────────────────
function drawPipes(ctx) {
  // horizontal steam pipe behind the rigs
  line(ctx, 64, 484, 1016, 484, { color: '#2a3242', width: 12 });
  line(ctx, 64, 479, 1016, 479, { color: 'rgba(160,180,220,0.14)', width: 3 });
  for (const fx of [180, 420, 660, 900]) {
    rr(ctx, fx - 8, 472, 16, 24, 4);
    ctx.fillStyle = '#3a4356';
    ctx.fill();
  }
  // vertical pipe + valve wheel on the right wall
  line(ctx, 985, 484, 985, 760, { color: '#2a3242', width: 12 });
  line(ctx, 981, 484, 981, 760, { color: 'rgba(160,180,220,0.14)', width: 3 });
  circle(ctx, 985, 620, 26, { stroke: '#8a94a6', width: 6 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    line(ctx, 985, 620, 985 + Math.cos(a) * 24, 620 + Math.sin(a) * 24, { color: '#8a94a6', width: 5 });
  }
  circle(ctx, 985, 620, 7, { fill: '#8a94a6' });
  // emergency stop on the left wall
  rr(ctx, 95, 545, 110, 110, 12);
  ctx.fillStyle = '#b8912a';
  ctx.fill();
  ctx.strokeStyle = '#6a5216';
  ctx.lineWidth = 3;
  ctx.stroke();
  const bg = ctx.createRadialGradient(144, 594, 6, 150, 600, 36);
  bg.addColorStop(0, '#ff6a76');
  bg.addColorStop(1, '#8a1f2a');
  circle(ctx, 150, 600, 34, { fill: bg, stroke: '#5a1a22', width: 3 });
  text(ctx, 'E-STOP', 150, 692, { size: 36, weight: 700, family: SANS, color: '#c9a227', align: 'center' });
}

// ── oscilloscope ─────────────────────────────────────────────────────────────
function drawScope(ctx, t, env, sim) {
  const hot = sim.etaNow > 2;
  ctx.save();
  if (hot) ctx.translate(Math.sin(t * 47) * 5, Math.cos(t * 41) * 4);
  const bx = 64, by = 820, bw = 952, bh = 320;
  rr(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = '#161c26';
  ctx.fill();
  ctx.strokeStyle = '#2e3848';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const [sx2, sy2] of [[bx + 22, by + 22], [bx + bw - 22, by + 22], [bx + 22, by + bh - 22], [bx + bw - 22, by + bh - 22]]) {
    circle(ctx, sx2, sy2, 6, { fill: '#3a4356' });
  }
  // screen
  const sx = 84, sy = 840, sw = 912, sh = 280;
  rr(ctx, sx, sy, sw, sh, 10);
  ctx.fillStyle = '#04120c';
  ctx.fill();
  const sg = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 40, sx + sw / 2, sy + sh / 2, 560);
  sg.addColorStop(0, 'rgba(60,255,170,0.05)');
  sg.addColorStop(1, 'rgba(60,255,170,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx, sy, sw, sh);
  // header
  text(ctx, 'error vs step', sx + 26, sy + 36, { size: 36, weight: 500, family: MONO, color: '#7fa88f' });
  text(ctx, `eta = ${sim.etaNow.toFixed(2)}`, sx + sw / 2, sy + 36, {
    size: 36, weight: 700, family: MONO, align: 'center', color: hot ? RED : sim.etaNow > 1 ? '#ffc247' : GREEN,
  });
  text(ctx, `step ${String(sim.kCur).padStart(2, '0')}`, sx + sw - 26, sy + 36, { size: 36, weight: 500, family: MONO, color: '#7fa88f', align: 'right' });
  // trace area
  const tx0 = 110, tx1 = 970, tyMid = 992, tyScale = 68;
  const k0 = Math.max(0, sim.kCur - 24);
  const kSpan = 24;
  const kx = (k) => lerp(tx0, tx1, (k - k0) / kSpan);
  const vy = (v) => tyMid - clamp(v, -1.7, 1.7) * tyScale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx + 8, sy + 48, sw - 16, sh - 56);
  ctx.clip();
  // grid
  for (let k = k0; k <= k0 + kSpan; k += 4) {
    line(ctx, kx(k), sy + 48, kx(k), sy + sh - 8, { color: 'rgba(120,200,160,0.08)', width: 1.5 });
  }
  line(ctx, tx0, tyMid, tx1, tyMid, { color: 'rgba(120,200,160,0.25)', width: 2, dash: [10, 8] });
  for (const v of [1, -1]) {
    line(ctx, tx0, vy(v), tx1, vy(v), { color: 'rgba(120,200,160,0.10)', width: 1.5 });
  }
  // traces
  const pts0 = [], pts1 = [];
  for (let k = k0; k <= sim.kCur; k++) {
    pts0.push([kx(k), vy(sim.h0[k])]);
    pts1.push([kx(k), vy(sim.h1[k])]);
  }
  const softGlow = env.key === 'slow';
  if (pts1.length > 1) {
    if (softGlow) polyline(ctx, pts1, { color: withAlpha(CYAN, 0.25), width: 12 });
    polyline(ctx, pts1, { color: softGlow ? CYAN : withAlpha(CYAN, 0.75), width: softGlow ? 5 : 4 });
  }
  if (pts0.length > 1) polyline(ctx, pts0, { color: withAlpha(AMBER, softGlow ? 0.45 : 0.95), width: 4 });
  // current points
  if (sim.kCur > 0) {
    circle(ctx, kx(sim.kCur), vy(sim.h0[sim.kCur]), 8, { fill: AMBER });
    circle(ctx, kx(sim.kCur), vy(sim.h1[sim.kCur]), 8, { fill: CYAN });
  }
  // overflow markers
  for (const [h, col] of [[sim.h0, AMBER], [sim.h1, CYAN]]) {
    const v = h[sim.kCur];
    if (Math.abs(v) > 1.7) {
      const yy = v > 0 ? sy + 56 : sy + sh - 16;
      text(ctx, v > 0 ? '^' : 'v', kx(sim.kCur), yy + 12, { size: 36, weight: 700, family: MONO, color: RED, align: 'center' });
    }
  }
  ctx.restore();
  // red alert border
  if (hot) {
    ctx.strokeStyle = withAlpha(RED, 0.35 + 0.3 * Math.sin(t * 10));
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(sx - 4, sy - 4, sw + 8, sh + 8, 12);
    ctx.stroke();
  }
  ctx.restore();
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 156,
  backdrop: false,
  draw(ctx, t, env) {
    const sim = simulate(env);
    drawRoom(ctx, t);
    drawPipes(ctx);
    // cable from dial to scope
    ctx.strokeStyle = '#232c3d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(830, 430);
    ctx.bezierCurveTo(880, 560, 780, 700, 830, 818);
    ctx.stroke();
    drawBoard(ctx, env, sim);
    drawDial(ctx, t, sim.etaNow);
    drawRig(ctx, t, 290, LMAX, sim.h0[sim.kCur], 'stiff: lambda = 1', '#e8b04a', '#c9a227', 8);
    drawRig(ctx, t, 650, LMIN, sim.h1[sim.kCur], 'soft: lambda = 6/17', '#7fc8e8', '#7fa8c9', 5);
    drawScope(ctx, t, env, sim);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
