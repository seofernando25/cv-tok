// Q17 · "The Curvature Cup" — format: sports-commentary. Four optimizers race down a tilted quadratic valley.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, camera, counter,
} from '../lib/kit.js';

const CX = W / 2;
const COL = { sgd: NEON.sky, mom: NEON.amber, adam: NEON.violet, newton: NEON.rose };
const NAMES = { sgd: 'SGD', mom: 'MOMENTUM', adam: 'ADAM', newton: 'NEWTON' };
const ORDER = ['sgd', 'mom', 'adam', 'newton'];

// ── the valley: f(p) = ½ pᵀ H p, H = R diag(1, 36) Rᵀ, tilted 35° ──
const TH = (35 * Math.PI) / 180, C = Math.cos(TH), S = Math.sin(TH), L1 = 1, L2 = 36;
const HM = [[L1 * C * C + L2 * S * S, (L1 - L2) * C * S], [(L1 - L2) * C * S, L1 * S * S + L2 * C * C]];
const f = (p) => 0.5 * (p[0] * (HM[0][0] * p[0] + HM[0][1] * p[1]) + p[1] * (HM[1][0] * p[0] + HM[1][1] * p[1]));
const grad = (p) => [HM[0][0] * p[0] + HM[0][1] * p[1], HM[1][0] * p[0] + HM[1][1] * p[1]];
const U0 = [-3.2, 0.45];
const X0 = [C * U0[0] - S * U0[1], S * U0[0] + C * U0[1]];
const F0 = f(X0);
const STEPS = 70;

function simGD() { let p = X0.slice(); const o = [p.slice()]; for (let i = 0; i < STEPS; i++) { const q = grad(p); p = [p[0] - 0.05 * q[0], p[1] - 0.05 * q[1]]; o.push(p.slice()); } return o; }
function simMom() { let p = X0.slice(), v = [0, 0]; const o = [p.slice()]; for (let i = 0; i < STEPS; i++) { const q = grad(p); v = [0.9 * v[0] - 0.012 * q[0], 0.9 * v[1] - 0.012 * q[1]]; p = [p[0] + v[0], p[1] + v[1]]; o.push(p.slice()); } return o; }
function simAdam() { let p = X0.slice(); const m = [0, 0], v = [0, 0]; const o = [p.slice()]; for (let i = 1; i <= STEPS; i++) { const q = grad(p); for (let k = 0; k < 2; k++) { m[k] = 0.9 * m[k] + 0.1 * q[k]; v[k] = 0.999 * v[k] + 0.001 * q[k] * q[k]; p[k] -= (0.25 * (m[k] / (1 - 0.9 ** i))) / (Math.sqrt(v[k] / (1 - 0.999 ** i)) + 1e-8); } o.push(p.slice()); } return o; }
const PATHS = { sgd: simGD(), mom: simMom(), adam: simAdam(), newton: [X0.slice(), [0, 0]] };
const stepsTo = (path, thr) => { const i = path.findIndex((p) => f(p) < thr); return i < 0 ? STEPS : i; };
const TO = { sgd: stepsTo(PATHS.sgd, 0.01), mom: stepsTo(PATHS.mom, 0.01), adam: stepsTo(PATHS.adam, 0.01), newton: 1 };

const OX = CX;
const VIEW = { sc: 150, oy: 690 };
const scr = (p) => [OX + p[0] * VIEW.sc, VIEW.oy - p[1] * VIEW.sc];
function at(key, step) {
  const P = PATHS[key]; const i = Math.min(Math.floor(step), P.length - 2); const k = Math.min(step - i, 1);
  return [lerp(P[i][0], P[i + 1][0], k), lerp(P[i][1], P[i + 1][1], k)];
}

function contours(ctx, p = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const levels = [F0, F0 * 0.6, F0 * 0.36, F0 * 0.2, F0 * 0.1, F0 * 0.04, F0 * 0.01];
  levels.forEach((c, li) => {
    const k = clamp(p * levels.length - li);
    if (k <= 0) return;
    const a = Math.sqrt((2 * c) / L1), b = Math.sqrt((2 * c) / L2);
    ctx.beginPath();
    for (let i = 0; i <= 90 * k; i++) {
      const ph = (i / 90) * Math.PI * 2;
      const u = [a * Math.cos(ph), b * Math.sin(ph)];
      const [x, y] = scr([C * u[0] - S * u[1], S * u[0] + C * u[1]]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = `rgba(255,150,100,${0.2 + li * 0.05})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  ctx.restore();
  // minimum
  glow(ctx, NEON.lime, 24, () => { ctx.beginPath(); ctx.arc(OX, VIEW.oy, 12, 0, 7); ctx.fillStyle = NEON.lime; ctx.fill(); });
}

function racer(ctx, key, step, { alpha = 1, w = 8, trail = true } = {}) {
  const P = PATHS[key];
  const pts = [];
  const n = Math.floor(step);
  for (let i = 0; i <= n && i < P.length; i++) pts.push(scr(P[i]));
  const head = scr(at(key, step));
  pts.push(head);
  ctx.save(); ctx.globalAlpha *= alpha;
  if (trail && pts.length > 1) neonPath(ctx, pts, { colour: COL[key], width: w, blur: 14 });
  glow(ctx, COL[key], 28, () => { ctx.beginPath(); ctx.arc(head[0], head[1], 20, 0, 7); ctx.fillStyle = COL[key]; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); });
  ctx.restore();
}

function scorebug(ctx, t, tag = 'LIVE') {
  glass(ctx, 50, 130, 640, 70, { r: 18, accent: 'coral', rim: 0.5 });
  ctx.fillStyle = NEON.rose; rr(ctx, 50, 130, 220, 70, 18); ctx.fill();
  label(ctx, tag, 160, 175, { align: 'center', color: '#fff', size: 28, spacing: 3 });
  label(ctx, 'CURVATURE CUP', 295, 175, { color: DARK.ink, size: 28, spacing: 3 });
}

function board(ctx, steps) {
  const rows = ORDER.map((k) => ({ k, loss: k === 'newton' && steps.newton === 0 ? F0 : f(at(k, steps[k])) })).sort((a, b) => a.loss - b.loss);
  glass(ctx, 50, 215, 420, 270, { r: 18, accent: 'coral', rim: 0.2 });
  rows.forEach((r, i) => {
    const y = 270 + i * 60;
    ctx.fillStyle = COL[r.k]; rr(ctx, 70, y - 26, 10, 44, 4); ctx.fill();
    label(ctx, `${i + 1}`, 105, y + 8, { size: 30, color: DARK.dim });
    label(ctx, NAMES[r.k], 140, y + 8, { size: 28, color: DARK.ink, spacing: 2 });
    text(ctx, r.loss < 0.001 ? '0.000' : r.loss.toFixed(2), 450, y + 10, { size: 32, weight: 700, family: 'mono', color: COL[r.k], align: 'right' });
  });
  label(ctx, 'loss', 450, 240, { size: 22, align: 'right', color: DARK.faint });
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  ctx.save();
  camera(ctx, { zoom: lerp(1.3, 1, easeOut(clamp(ph.local / 1.2))), t });
  ORDER.forEach((k, i) => {
    const kk = easeOutBack(clamp((ph.local - 0.15 - i * 0.18) / 0.5));
    ctx.save(); ctx.translate(CX + (1 - clamp(kk)) * (i % 2 ? 500 : -500), 330 + i * 150); ctx.globalAlpha = clamp(kk);
    glass(ctx, -420, -56, 840, 112, { r: 24, accent: 'coral', rim: 0.2 });
    ctx.fillStyle = COL[k]; rr(ctx, -420, -56, 24, 112, 12); ctx.fill();
    label(ctx, `LANE ${i + 1}`, -370, 12, { size: 30, color: DARK.dim });
    text(ctx, NAMES[k], 400, 20, { size: 62, weight: 800, color: COL[k], align: 'right' });
    ctx.restore();
  });
  bigType(ctx, 'FIRST TO THE', CX, 1000, { size: 96, p: clamp((ph.local - 0.8) / 1), glowColor: 'coral' });
  bigType(ctx, 'BOTTOM WINS', CX, 1110, { size: 112, p: clamp((ph.local - 1.1) / 1), glowColor: NEON.rose, color: NEON.rose });
  ctx.restore();
  scorebug(ctx, t);
}

function shotLineup(ctx, t, env) {
  const ph = env.phase('lineup');
  scorebug(ctx, t, 'LINE-UP');
  const info = [['sgd', 'follows the slope', 'one step size, one rule'], ['mom', 'keeps its speed', 'velocity carries over'], ['adam', 'scales each axis', 'diagonal, per parameter'], ['newton', 'reads the curvature', 'full Hessian matrix']];
  const cues = ['sgd', 'momentum', 'Adam', 'Newton'];
  ORDER.forEach((k, i) => {
    const c = env.cue('lineup', i === 0 ? 'S' : cues[i]);
    const kk = easeOutBack(clamp((c + 0.1) / 0.5));
    if (kk <= 0) return;
    const y = 300 + i * 200;
    ctx.save(); ctx.globalAlpha = clamp(kk); ctx.translate((1 - clamp(kk)) * -300, 0);
    glass(ctx, 70, y, 880, 170, { r: 28, accent: k === 'newton' ? 'rose' : null, rim: 0.4 });
    ctx.fillStyle = COL[k]; rr(ctx, 70, y, 26, 170, 13); ctx.fill();
    text(ctx, NAMES[k], 130, y + 80, { size: 66, weight: 800, color: COL[k] });
    label(ctx, info[i][1], 130, y + 128, { size: 30, color: DARK.inkSoft, spacing: 1 });
    // mini glyph: path style
    ctx.save(); ctx.translate(790, y + 85);
    const pts = [];
    for (let j = 0; j <= 20; j++) { const x = j * 7 - 70; const m = [Math.sin(j * 1.6) * 40 * (1 - j / 20), Math.sin(j * 0.9) * 55 * (1 - j / 20), Math.sin(j * 2.2) * 25 * (1 - j / 20), 0][i]; pts.push([x, i === 3 ? (j === 0 ? -40 : 40) * 0 + (j === 0 ? -40 : 0) : m]); }
    neonPath(ctx, i === 3 ? [[-70, -40], [70, 30]] : pts, { colour: COL[k], width: 6, blur: 8 });
    ctx.restore();
    ctx.restore();
  });
}

function shotValley(ctx, t, env) {
  VIEW.sc = 150; VIEW.oy = 690;
  const ph = env.phase('valley');
  scorebug(ctx, t, 'THE TRACK');
  contours(ctx, easeOut(clamp(ph.local / 2.2)));
  const k = clamp(env.cue('valley', 'steep') / 0.5);
  // principal axes
  const ax = (ang, len, col, name, p) => {
    if (p <= 0) return;
    const a = [OX, VIEW.oy], b = [OX + Math.cos(ang) * len * p, VIEW.oy - Math.sin(ang) * len * p];
    neonPath(ctx, [[OX - (b[0] - OX), VIEW.oy - (b[1] - VIEW.oy)], b], { colour: col, width: 5, blur: 10, dash: [18, 14] });
    void a;
  };
  ax(TH, 520, NEON.teal, 'shallow', clamp(env.cue('valley', 'shallow') / 0.8));
  ax(TH + Math.PI / 2, 200, NEON.amber, 'steep', k);
  if (k > 0) label(ctx, 'steep', OX - 180, VIEW.oy - 190, { color: NEON.amber, size: 34, alpha: k });
  const s = clamp(env.cue('valley', 'shallow') / 0.5);
  if (s > 0) label(ctx, 'shallow', OX + 330, VIEW.oy - 400, { color: NEON.teal, size: 34, alpha: s });
  const tl = clamp(env.cue('valley', 'tilted') / 0.5);
  if (tl > 0) {
    ctx.save(); ctx.globalAlpha = tl; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(OX - 450, VIEW.oy); ctx.lineTo(OX + 450, VIEW.oy); ctx.stroke();
    ctx.beginPath(); ctx.arc(OX, VIEW.oy, 330, 0, -TH, true); ctx.stroke();
    ctx.restore();
    label(ctx, '35° tilt', OX + 250, VIEW.oy - 40, { color: '#fff', size: 32, alpha: tl });
  }
  // start marker
  const [sx, sy] = scr(X0);
  glow(ctx, '#fff', 20, () => { ctx.beginPath(); ctx.arc(sx, sy, 14, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); });
  label(ctx, 'START', sx, sy + 60, { align: 'center', color: '#fff', size: 28 });
}

const RACE = { go: [0, 14], swing: [14, 28], adam: [28, 40], newton: [40, 40] };
function steps(env) {
  const k = env.key;
  let s = 0;
  if (k === 'go' || k === 'swing' || k === 'adam' || k === 'newton') { const [a, b] = RACE[k]; s = lerp(a, b, easeInOut(clamp(env.phase(k).p))); }
  const nw = k === 'newton' ? easeOut(clamp(env.cue('newton', 'already') / 0.35 + 0.0)) : 0;
  return { sgd: s, mom: s, adam: s, newton: nw };
}

function shotRace(ctx, t, env) {
  VIEW.sc = 150; VIEW.oy = 690;
  const k = env.key;
  scorebug(ctx, t, k === 'newton' ? 'FINISH' : 'LIVE');
  contours(ctx, 1);
  const st = steps(env);
  ORDER.forEach((r) => {
    const focus = (k === 'go' && r === 'sgd') || (k === 'swing' && r === 'mom') || (k === 'adam' && r === 'adam') || (k === 'newton' && r === 'newton');
    if (r === 'newton' && st.newton === 0) {
      const [x, y] = scr(X0);
      const pul = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.save(); ctx.globalAlpha = 0.5 + pul * 0.4; ctx.beginPath(); ctx.arc(x + 30, y - 30, 20, 0, 7); ctx.fillStyle = COL.newton; ctx.fill(); ctx.restore();
      label(ctx, 'reading the Hessian...', x + 60, y - 70, { size: 26, color: COL.newton, alpha: pul * 0.6 + 0.4 });
      return;
    }
    racer(ctx, r, st[r], { alpha: focus ? 1 : 0.35, w: focus ? 10 : 5 });
  });
  board(ctx, st);
  if (k === 'newton' && st.newton >= 1) {
    const p = clamp(env.cue('newton', 'One') / 0.4);
    ctx.save(); ctx.translate(CX + 120, 870); ctx.scale(easeOutBack(p), easeOutBack(p));
    glow(ctx, NEON.rose, 40, () => text(ctx, '1 STEP', 0, 0, { size: 150, weight: 800, color: NEON.rose, align: 'center', baseline: 'middle', letterSpacing: 4 }));
    ctx.restore();
  }
}

function shotReplay(ctx, t, env) {
  VIEW.sc = 150; VIEW.oy = 690;
  const ph = env.phase('replay');
  scorebug(ctx, t, 'REPLAY');
  contours(ctx, 1, 0.55);
  const p = easeInOut(clamp((ph.local - 0.7) / 2.2));
  const a = scr(X0), b = scr([0, 0]);
  const head = [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
  neonPath(ctx, [a, head], { colour: NEON.rose, width: 12 });
  glow(ctx, NEON.rose, 30, () => { ctx.beginPath(); ctx.arc(head[0], head[1], 22, 0, 7); ctx.fillStyle = NEON.rose; ctx.fill(); });
  // telestrator circles
  const c1 = clamp((ph.local - 0.2) / 0.5), c2 = clamp((ph.local - 3.0) / 0.5);
  ctx.save(); ctx.strokeStyle = NEON.lime; ctx.lineWidth = 7; ctx.setLineDash([22, 14]);
  [[a, c1], [b, c2]].forEach(([c, k]) => { if (k > 0) { ctx.beginPath(); ctx.arc(c[0], c[1], 58, 0, Math.PI * 2 * k); ctx.stroke(); } });
  ctx.restore();
  label(ctx, 'straight line, any tilt', CX + 20, 1060, { align: 'center', color: NEON.lime, size: 32, alpha: clamp(ph.local - 3.3) });
  // slow-mo badge
  ctx.save(); ctx.translate(840, 175); label(ctx, '0.1× SLOW-MO', 0, 0, { align: 'center', color: DARK.inkSoft, size: 26, alpha: 0.6 + 0.4 * Math.sin(t * 5) }); ctx.restore();
}

function shotWhy(ctx, t, env) {
  VIEW.sc = 120; VIEW.oy = 880;
  const ph = env.phase('why');
  scorebug(ctx, t, 'ANALYSIS');
  contours(ctx, 1, 0.6);
  glass(ctx, 250, 225, 580, 250, { accent: 'sky', rim: 0.35 });
  label(ctx, 'THE HESSIAN OF THIS VALLEY', CX, 270, { align: 'center', color: NEON.sky, size: 24 });
  const off = clamp(env.cue('why', 'off-diagonals') / 0.6);
  [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(([r, c]) => {
    const isOff = r !== c;
    text(ctx, HM[r][c].toFixed(1), 410 + c * 250, 380 + r * 80, { size: 62, weight: 800, family: 'mono', color: isOff && off > 0 ? NEON.amber : DARK.ink, align: 'center', alpha: clamp(ph.local * 2 - r * 0.3 - c * 0.15) });
  });
  if (off > 0) glow(ctx, NEON.amber, 16, () => { ctx.strokeStyle = NEON.amber; ctx.globalAlpha = off; ctx.lineWidth = 4; rr(ctx, 500, 305, 220, 76, 18); ctx.stroke(); rr(ctx, 280, 385, 220, 76, 18); ctx.stroke(); });
  const A = scr(X0), O = scr([0, 0]);
  const g = grad(X0), gl = Math.hypot(g[0], g[1]);
  const k1 = easeOut(clamp(env.cue('why', 'tilt') / 0.8)), k2 = easeOut(clamp(env.cue('why', 'straight') / 0.8));
  const gEnd = [A[0] - (g[0] / gl) * 260, A[1] + (g[1] / gl) * 260];
  if (k1 > 0) neonPath(ctx, [A, [lerp(A[0], gEnd[0], k1), lerp(A[1], gEnd[1], k1)]], { colour: NEON.sky, width: 10 });
  if (k2 > 0) neonPath(ctx, [A, [lerp(A[0], O[0], k2), lerp(A[1], O[1], k2)]], { colour: NEON.rose, width: 12 });
  glow(ctx, '#fff', 14, () => { ctx.beginPath(); ctx.arc(A[0], A[1], 14, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); });
  if (k1 > 0.4) label(ctx, 'gradient: steepest', gEnd[0] - 30, gEnd[1] + 50, { size: 26, color: NEON.sky, alpha: k1 });
  if (k2 > 0.4) label(ctx, 'H⁻¹ · gradient', (A[0] + O[0]) / 2 + 40, (A[1] + O[1]) / 2 + 80, { size: 28, color: NEON.rose, alpha: k2 });
}

function shotTable(ctx, t, env) {
  const ph = env.phase('table');
  scorebug(ctx, t, 'FINAL');
  label(ctx, 'steps to reach loss < 0.01', CX, 290, { align: 'center', color: DARK.inkSoft, size: 32 });
  const mx = Math.max(...ORDER.map((k) => TO[k]));
  ORDER.forEach((k, i) => {
    const y = 360 + i * 170;
    const g = easeOut(clamp((ph.local - 0.3 - i * 0.35) / 1.0));
    label(ctx, NAMES[k], 90, y, { color: COL[k], size: 34 });
    const bw = 780 * (TO[k] / mx) * g;
    glow(ctx, COL[k], 24, () => { rr(ctx, 90, y + 24, Math.max(18, bw), 72, 18); ctx.fillStyle = COL[k]; ctx.fill(); });
    text(ctx, `${Math.round(TO[k] * g)}`, 90 + Math.max(18, bw) + 20, y + 80, { size: 60, weight: 800, family: 'mono', color: DARK.ink, alpha: g });
  });
  const s = clamp(env.cue('table', 'slope') / 0.5), sh = clamp(env.cue('table', 'shape') / 0.5);
  if (s > 0) label(ctx, 'others see: slope', 90, 1060, { size: 32, color: NEON.sky, alpha: s });
  if (sh > 0) label(ctx, 'Newton sees: shape', 90, 1110, { size: 32, color: NEON.rose, alpha: sh });
}

function shotFinal(ctx, t, env) {
  VIEW.sc = 150; VIEW.oy = 690;
  const ph = env.phase('final');
  contours(ctx, 1, 0.25);
  const L = [['SLOPE = WHICH WAY', 'down', NEON.sky], ['CURVATURE = HOW FAR', 'far', NEON.rose]];
  L.forEach(([s, c, col], i) => {
    const p = clamp(env.cue('final', c) / 0.7 + 0.35);
    if (env.cue('final', c) < -0.6) return;
    bigType(ctx, s.split(' = ')[0], CX, 430 + i * 330, { size: 130, p, glowColor: col, color: col });
    bigType(ctx, '= ' + s.split(' = ')[1], CX, 560 + i * 330, { size: 84, p: clamp(p * 1.1), color: DARK.ink });
  });
}

const SHOTS = { hook: shotHook, lineup: shotLineup, valley: shotValley, go: shotRace, swing: shotRace, adam: shotRace, newton: shotRace, replay: shotReplay, why: shotWhy, table: shotTable, final: shotFinal };

export default defineVideo({
  id: 17,
  accent: 'coral',
  backdrop: { style: 'grid', glow: 0.8, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: NEON.coral, alpha: 0.2, speed: 16, size: 2.5 });
    (SHOTS[env.key] || shotFinal)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.key === 'replay') transition(ctx, 0.5 + clamp(ph.local / 0.5) * 0.5, { kind: 'wipe', colour: NEON.rose });
    else if (env.beatIndex > 0 && !['swing', 'adam'].includes(env.key)) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: 'flash', colour: NEON.coral });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
