// Q43 · "Two cameras, one row" — format: socratic chain (question cards flip into answers, breadcrumb trail on top)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text,
} from '../lib/kit.js';

const CX = W / 2;
const QC = NEON.sky, AC = NEON.amber, GOOD = NEON.lime;
const STEPS = ['where?', 'which line?', 'parallel?', 'what win?'];
const ORDER = ['q1', 'a1', 'q2', 'a2', 'q3', 'a3', 'q4', 'a4', 'lock'];

// ---- chrome: breadcrumb trail + flipping card ------------------------------------
function breadcrumb(ctx, env) {
  const idx = ORDER.indexOf(env.key);
  const w = 216, gap = 12, x0 = (W - (4 * w + 3 * gap)) / 2;
  STEPS.forEach((s, i) => {
    const answered = idx >= i * 2 + 2;
    const active = idx === i * 2 || idx === i * 2 + 1;
    const col = answered ? AC : active ? QC : 'rgba(255,255,255,0.18)';
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = active ? 18 : 0;
    rr(ctx, x0 + i * (w + gap), 130, w, 56, 28);
    ctx.fillStyle = answered ? 'rgba(255,194,61,0.18)' : active ? 'rgba(92,214,255,0.16)' : 'rgba(255,255,255,0.04)';
    ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
    text(ctx, `${i + 1} ${s}`, x0 + i * (w + gap) + w / 2, 168, { size: 26, weight: 700, family: 'mono', color: answered ? AC : active ? QC : DARK.faint, align: 'center' });
  });
}

/** The flipping card: big ? for a question, answer tone for an answer. */
function card(ctx, env, kind, head, sub) {
  const ph = env.phase(env.key);
  const flip = clamp(ph.local / 0.5);
  const sy = Math.abs(Math.cos((1 - easeOut(flip)) * Math.PI / 2));
  const col = kind === 'q' ? QC : AC;
  ctx.save();
  ctx.translate(CX, 220 + 130);
  ctx.scale(1, Math.max(0.02, sy));
  ctx.translate(-CX, -350);
  glass(ctx, 72, 220, 936, 260, { accent: kind === 'q' ? 'sky' : 'amber', rim: 0.7 });
  if (kind === 'q') {
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 50;
    text(ctx, '?', 200, 430, { size: 260, weight: 800, family: 'display', color: col, align: 'center' });
    ctx.restore();
  } else {
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 30;
    text(ctx, 'A', 200, 400, { size: 200, weight: 800, family: 'display', color: col, align: 'center' });
    ctx.restore();
  }
  text(ctx, head, 330, sub ? 340 : 368, { size: 62, weight: 800, family: 'display', color: DARK.ink });
  if (sub) text(ctx, sub, 330, 420, { size: 38, weight: 600, family: 'body', color: DARK.inkSoft });
  ctx.restore();
}

// ---- image planes ---------------------------------------------------------------
const L = { x: 60, y: 560, w: 440, h: 440 }, R = { x: 580, y: 560, w: 440, h: 440 };

function plane(ctx, P, name, col = 'rgba(255,255,255,0.35)') {
  rr(ctx, P.x, P.y, P.w, P.h, 18);
  ctx.fillStyle = '#0A0C14'; ctx.fill();
  // a faint scene so they read as photographs
  ctx.save(); rr(ctx, P.x, P.y, P.w, P.h, 18); ctx.clip();
  const g = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
  g.addColorStop(0, 'rgba(92,214,255,0.10)'); g.addColorStop(1, 'rgba(255,194,61,0.07)');
  ctx.fillStyle = g; ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(P.x + P.w * 0.1, P.y + P.h * 0.55, P.w * 0.22, P.h * 0.45);
  ctx.fillRect(P.x + P.w * 0.62, P.y + P.h * 0.35, P.w * 0.2, P.h * 0.65);
  ctx.restore();
  rr(ctx, P.x, P.y, P.w, P.h, 18); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
  label(ctx, name, P.x + 6, P.y - 18, { size: 28, color: DARK.dim });
}

function dot(ctx, x, y, r, colour, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.shadowColor = colour; ctx.shadowBlur = 20;
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
}

/** line through an image-local point, clipped to the plane. slope given as dy/dx. */
function clippedLine(ctx, P, p, q, colour, { width = 5, alpha = 1, p01 = 1 } = {}) {
  ctx.save(); ctx.beginPath(); rr(ctx, P.x, P.y, P.w, P.h, 18); ctx.clip();
  const dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  const a = [p[0] - ux * 3000 * p01, p[1] - uy * 3000 * p01], b = [p[0] + ux * 3000 * p01, p[1] + uy * 3000 * p01];
  ctx.globalAlpha *= alpha; ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.shadowColor = colour; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  ctx.restore();
}

// left point and its true match in the right image (same row when rectified)
const LP = [L.x + L.w * 0.62, L.y + L.h * 0.45];
const RM = [R.x + R.w * 0.46, R.y + R.h * 0.45];
const ROWS = [0.2, 0.35, 0.5, 0.65, 0.8];
const ROWCOL = [NEON.teal, NEON.violet, NEON.sky, NEON.pink, NEON.lime];

const gridDots = (P, cols = 14, rows = 10) => { const out = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([P.x + P.w * (c + 0.5) / cols, P.y + P.h * (r + 0.5) / rows, r, c]); return out; };
const GRID = gridDots(R);

// ---- shots ----------------------------------------------------------------------
function shotQ1(ctx, t, env) {
  const ph = env.phase('q1');
  card(ctx, env, 'q', 'Where is it?', 'one pixel · two cameras');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  dot(ctx, LP[0], LP[1], 15 + 3 * Math.sin(t * 6), AC);
  // the search: every candidate in the right image is a suspect
  const k = clamp((ph.local - 0.4) / 1.2);
  GRID.forEach(([x, y, r, c], i) => {
    const a = clamp(k * 2 - (i / GRID.length)) * (0.5 + 0.5 * Math.sin(t * 5 + i));
    if (a > 0) { ctx.save(); ctx.globalAlpha = a * 0.7; text(ctx, '?', x, y + 11, { size: 30, weight: 800, family: 'mono', color: QC, align: 'center' }); ctx.restore(); }
  });
  // search rays
  const sp = clamp(env.cue('q1', 'right') / 0.6);
  if (sp > 0) label(ctx, 'every pixel is a suspect', CX, 1060, { align: 'center', size: 32, color: QC, alpha: sp });
}

function shotA1(ctx, t, env) {
  const ph = env.phase('a1');
  card(ctx, env, 'a', 'On one line.', 'the epipolar line');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  dot(ctx, LP[0], LP[1], 15, AC);
  const k = easeOut(clamp(env.cue('a1', 'line') / 0.6 + 0.2));
  // suspects off the line fade
  const slope = -0.34;
  GRID.forEach(([x, y], i) => {
    const d = Math.abs((y - RM[1]) - slope * (x - RM[0])) / Math.hypot(1, slope);
    const on = d < 16;
    ctx.save(); ctx.globalAlpha = on ? 0.9 : 0.55 * (1 - k); dot(ctx, x, y, on ? 7 : 5, on ? AC : QC); ctx.restore();
  });
  clippedLine(ctx, R, RM, [RM[0] + 1, RM[1] + slope], AC, { width: 7, alpha: k, p01: k });
  dot(ctx, RM[0], RM[1], 16, GOOD, clamp(env.cue('a1', 'match') / 0.4 + 0.0));
  // ray in 3D view: a small schematic below
  const y0 = 1010;
  label(ctx, 'a ray seen by the other camera is a line', CX, 1060, { align: 'center', size: 30, color: DARK.inkSoft, alpha: k });
}

function shotQ2(ctx, t, env) {
  card(ctx, env, 'q', 'Which line?', 'what sets its tilt');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  dot(ctx, LP[0], LP[1], 15, AC);
  // candidate lines flicker through angles
  for (let k = 0; k < 7; k++) {
    const ang = -0.9 + k * 0.3 + Math.sin(t * 2 + k) * 0.08;
    const a = 0.25 + 0.2 * Math.sin(t * 4 + k * 1.4);
    clippedLine(ctx, R, RM, [RM[0] + Math.cos(ang), RM[1] + Math.sin(ang)], QC, { width: 4, alpha: a });
  }
  dot(ctx, RM[0], RM[1], 12, QC);
}

function shotA2(ctx, t, env) {
  card(ctx, env, 'a', 'The camera pose.', 'tilt one, every line swings');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  const sw = clamp(env.cue('a2', 'Tilt') / 0.5);
  const ex = R.x - 200 + 40 * Math.sin(t * 1.2) * sw, ey = R.y - 120 + 70 * Math.sin(t * 0.9 + 1) * sw;
  const pts = ROWS.map((r, i) => [R.x + R.w * (0.3 + 0.1 * i), R.y + R.h * r]);
  pts.forEach((p, i) => {
    dot(ctx, L.x + L.w * (0.3 + 0.1 * i + 0.17), L.y + L.h * ROWS[i], 11, ROWCOL[i]);
    clippedLine(ctx, R, p, [ex, ey], ROWCOL[i], { width: 5, alpha: 0.95 });
    dot(ctx, p[0], p[1], 9, ROWCOL[i]);
  });
  const ep = clamp(env.cue('a2', 'epipole') / 0.5);
  // the epipole sits off the image to the upper left; draw it as a crosshair at the clamp of the plane edge
  const mx = clamp(ex, 12, W - 12), my = clamp(ey, 380 + 0, 1100);
  ctx.save(); ctx.globalAlpha = ep; ctx.strokeStyle = AC; ctx.lineWidth = 5; ctx.shadowColor = AC; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(mx, my, 24, 0, 7); ctx.moveTo(mx - 38, my); ctx.lineTo(mx + 38, my); ctx.moveTo(mx, my - 38); ctx.lineTo(mx, my + 38); ctx.stroke(); ctx.restore();
  label(ctx, 'epipole', mx + 50, my + 6, { size: 30, color: AC, alpha: ep });
  label(ctx, 'all lines pass through it', CX, 1060, { align: 'center', size: 32, color: DARK.inkSoft, alpha: ep });
}

function rig(ctx, k, t, parallel = 1) {
  // top-down view of two cameras: triangles with an optical-axis arrow each
  const y = 860, x1 = 340, x2 = 740;
  [x1, x2].forEach((x, i) => {
    const tilt = (1 - parallel) * (i === 0 ? 0.35 : -0.35);
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.globalAlpha = k;
    glow(ctx, QC, 24, () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-70, 120); ctx.lineTo(70, 120); ctx.closePath(); ctx.fillStyle = 'rgba(92,214,255,0.16)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = QC; ctx.stroke(); });
    ctx.setLineDash([14, 12]); ctx.strokeStyle = AC; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -380); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = AC; ctx.beginPath(); ctx.moveTo(0, -410); ctx.lineTo(-18, -372); ctx.lineTo(18, -372); ctx.fill();
    ctx.restore();
  });
  ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y + 150); ctx.lineTo(x2, y + 150); ctx.stroke(); ctx.restore();
  label(ctx, 'baseline', CX, y + 200, { align: 'center', size: 30, color: DARK.dim, alpha: k });
}

function shotQ3(ctx, t, env) {
  card(ctx, env, 'q', 'Side by side?', 'axes parallel · planes level');
  const k = easeOut(clamp(env.phase('q3').local / 0.6));
  rig(ctx, k, t, easeInOut(clamp(env.cue('q3', 'parallel') / 0.8 + 0.0)) * (env.cue('q3', 'parallel') < -9 ? 0 : 1));
  label(ctx, 'optical axes', CX, 500, { align: 'center', size: 30, color: AC, alpha: clamp(env.cue('q3', 'optical') / 0.4) });
}

function shotA3(ctx, t, env) {
  const ph = env.phase('a3');
  card(ctx, env, 'a', 'Epipole at infinity.', 'lines run parallel');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  const k = easeInOut(clamp(env.cue('a3', 'flies') / 2.4 + 0.1));
  const ex = lerp(R.x - 200, R.x - 60000, k * k * k), ey = lerp(R.y - 120, R.y + R.h * 0.5, k);
  ROWS.forEach((r, i) => {
    const lp = [L.x + L.w * (0.47 + 0.1 * i), L.y + L.h * r], rp = [R.x + R.w * (0.3 + 0.1 * i), R.y + R.h * r];
    const eyi = lerp(ey, rp[1], k * k * k);
    clippedLine(ctx, R, rp, [ex, eyi], ROWCOL[i], { width: 5, alpha: 0.95 });
    dot(ctx, lp[0], lp[1], 11, ROWCOL[i]); dot(ctx, rp[0], rp[1], 9, ROWCOL[i]);
  });
  const row = clamp(env.cue('a3', 'row') / 0.4);
  if (row > 0) {
    ctx.save(); ctx.globalAlpha = row; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 3;
    const y = L.y + L.h * 0.5; ctx.beginPath(); ctx.moveTo(L.x + L.w + 8, y); ctx.lineTo(R.x - 8, y); ctx.stroke(); ctx.restore();
    label(ctx, 'same row', CX, L.y + L.h * 0.5 - 18, { align: 'center', size: 28, color: GOOD, alpha: row });
  }
  const lab = clamp(env.cue('a3', 'infinity') / 0.5);
  label(ctx, 'epipole → ∞', CX, 1060, { align: 'center', size: 34, color: AC, alpha: lab });
  // keep a tiny rig as a reminder
  ctx.save(); ctx.translate(CX, 1090); ctx.scale(0.0, 0.0); ctx.restore();
}

function shotQ4(ctx, t, env) {
  const ph = env.phase('q4');
  card(ctx, env, 'q', 'What do we win?', 'count the candidates');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  dot(ctx, LP[0], LP[1], 15, AC);
  GRID.forEach(([x, y, r], i) => dot(ctx, x, y, 5, QC, clamp(ph.local * 2 - i / GRID.length)));
  const k = clamp(ph.local / 1.4);
  text(ctx, `${Math.round(k * GRID.length)}`, CX, 1140, { size: 120, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: 0.9 });
  label(ctx, 'candidates in the right image', CX, 1180, { align: 'center', size: 30, color: DARK.dim });
}

function shotA4(ctx, t, env) {
  const ph = env.phase('a4');
  card(ctx, env, 'a', 'Two D becomes one D.', 'slide along a single row');
  plane(ctx, L, 'LEFT IMAGE'); plane(ctx, R, 'RIGHT IMAGE');
  dot(ctx, LP[0], LP[1], 15, AC);
  const k = easeOut(clamp((env.cue('a4', 'single') + 0.4) / 0.8));
  const rowY = RM[1];
  const rowIdx = 4; // the grid row nearest the match
  GRID.forEach(([x, y, r, c]) => {
    const on = Math.abs(y - rowY) < 16;
    dot(ctx, x, y, on ? 8 : 5, on ? AC : QC, on ? 1 : 0.9 * (1 - k));
  });
  // sliding window along the row
  const sl = clamp(env.cue('a4', 'slide') / 1.6);
  const sx = lerp(R.x + 30, RM[0] + 150, easeInOut(sl)) - (sl >= 1 ? 150 * 0 : 0);
  const wx = sl > 0 ? lerp(R.x + 40, RM[0], easeInOut(sl)) : null;
  if (wx !== null) {
    ctx.save(); ctx.shadowColor = GOOD; ctx.shadowBlur = 22; ctx.strokeStyle = GOOD; ctx.lineWidth = 5;
    rr(ctx, wx - 26, rowY - 26, 52, 52, 8); ctx.stroke(); ctx.restore();
  }
  // counter 140 -> 14
  const n = Math.round(lerp(GRID.length, 14, k));
  text(ctx, `${n}`, CX - 150, 1120, { size: 120, weight: 800, family: 'display', color: k > 0.9 ? GOOD : DARK.ink, align: 'center' });
  text(ctx, 'candidates', CX + 120, 1120, { size: 40, weight: 700, family: 'mono', color: DARK.dim, align: 'left' });
  label(ctx, 'illustrative 14 × 10 patch grid', CX, 1170, { align: 'center', size: 26, color: DARK.faint });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const lines = [['PARALLEL AXES.', NEON.sky, 'Parallel'], ['EPIPOLE AT ∞.', AC, 'Epipole'], ['ONE ROW.', GOOD, 'row']];
  lines.forEach(([s, col, cue], i) => {
    const c = env.cue('lock', cue);
    if (c < -0.2) return;
    bigType(ctx, s, CX, 560 + i * 190, { size: i === 2 ? 190 : 118, p: clamp(c / 0.5 + 0.3), glowColor: col, glowBlur: 26, color: i === 2 ? col : DARK.ink });
  });
  // the row itself, drawn as a single glowing scanline
  const k = clamp(ph.local / 1.2);
  neonPath(ctx, [[120, 1090], [960, 1090]], { colour: GOOD, width: 8, p: k, blur: 26 });
  const wx = lerp(140, 940, (Math.sin(t * 1.6) + 1) / 2);
  dot(ctx, wx, 1090, 16, DARK.ink, k);
}

const SHOTS = { q1: shotQ1, a1: shotA1, q2: shotQ2, a2: shotA2, q3: shotQ3, a3: shotA3, q4: shotQ4, a4: shotA4, lock: shotLock };

export default defineVideo({
  id: 43,
  accent: 'sky',
  backdrop: { style: 'dots', glow: 0.5, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 20, colour: QC, alpha: 0.15, speed: 8, size: 2.5 });
    if (env.key !== 'lock') breadcrumb(ctx, env);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: '#0b1018' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.04);
  },
});
