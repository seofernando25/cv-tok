// Q44 · "Near moves more" — format: whiteboard ASMR (hand-drawn derivation on a dark board)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  label, glow, grain, vignette, rr, text, measureText,
} from '../lib/kit.js';

const CX = W / 2;
const CHALK = '#EDEAE0', DIMC = 'rgba(237,234,224,0.5)';
const NEAR = NEON.coral, FAR = NEON.teal, EQ = NEON.amber, LEFT = NEON.sky;

// ---- marker-stroke helpers --------------------------------------------------------
const wob = (x, y, i) => [x + Math.sin(i * 1.7 + x * 0.05) * 1.6, y + Math.cos(i * 2.3 + y * 0.05) * 1.6];
function dense(pts, step = 14) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) out.push(wob(lerp(ax, bx, k / n), lerp(ay, by, k / n), out.length));
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** Draw polyline trimmed to p (0..1), marker style. Returns pen-tip position. */
function ink(ctx, pts, p, col = CHALK, w = 6, { dash = null, tip = true } = {}) {
  if (p <= 0) return null;
  const d = dense(pts);
  const total = d.length - 1;
  const end = clamp(p) * total;
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = col; ctx.shadowBlur = 9;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(d[0][0], d[0][1]);
  let head = d[0];
  for (let i = 1; i <= total; i++) {
    if (i <= end) { ctx.lineTo(d[i][0], d[i][1]); head = d[i]; }
    else { const k = end - (i - 1); head = [lerp(d[i - 1][0], d[i][0], k), lerp(d[i - 1][1], d[i][1], k)]; ctx.lineTo(head[0], head[1]); break; }
  }
  ctx.stroke();
  ctx.restore();
  if (tip && p < 1) { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(head[0], head[1], 9, 0, 7); ctx.fill(); ctx.restore(); }
  return head;
}
const circ = (cx, cy, r, n = 28) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 6.2832 - 1.57) * r, cy + Math.sin((i / n) * 6.2832 - 1.57) * r]);

/** Handwritten text revealed left to right with a pen-tip glow. */
function write(ctx, str, x, y, { size = 56, col = CHALK, p = 1, align = 'left', family = 'body', weight = 700 } = {}) {
  if (p <= 0) return;
  const w = measureText(ctx, str, { size, weight, family, style: 'italic' });
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.save();
  if (p < 0.999) { ctx.beginPath(); ctx.rect(x0 - 8, y - size * 1.1, w * clamp(p) + 12, size * 1.5); ctx.clip(); }
  ctx.shadowColor = col; ctx.shadowBlur = 8;
  text(ctx, str, x0, y, { size, weight, family, color: col, style: 'italic' });
  ctx.restore();
  if (p < 1) { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(x0 + w * p, y - size * 0.3, 8, 0, 7); ctx.fill(); ctx.restore(); }
}

function board(ctx, t) {
  ctx.fillStyle = '#07090D'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(CX, 560, 40, CX, 640, 900);
  g.addColorStop(0, '#1B242B'); g.addColorStop(1, '#0C1115');
  rr(ctx, 36, 100, 1008, 1090, 28); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 14; ctx.strokeStyle = '#3B2B1E'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.08)'; rr(ctx, 50, 114, 980, 1062, 20); ctx.stroke();
  // chalk dust smudges (deterministic)
  const R = rng(5);
  ctx.save(); ctx.globalAlpha = 0.05;
  for (let i = 0; i < 26; i++) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(70 + R() * 940, 140 + R() * 1020, 40 + R() * 120, 8 + R() * 20, R() * 3, 0, 7); ctx.fill(); }
  ctx.restore();
  // marker tray
  rr(ctx, 120, 1194, 840, 18, 9); ctx.fillStyle = '#3B2B1E'; ctx.fill();
  [[NEAR, 200], [FAR, 300], [EQ, 400], [CHALK, 500]].forEach(([c, x]) => { rr(ctx, x, 1170, 70, 24, 10); ctx.fillStyle = c; ctx.fill(); });
}

// ---- the rig geometry (top-down) --------------------------------------------------
const CAM = { y: 210, lx: 330, rx: 750 }, F = 60;
const PL_Y = CAM.y + F;
const N = [520, 480], FARP = [650, 1000];
const proj = (P, cx) => (P[0] - cx) * F / (P[1] - CAM.y);

function camGlyph(ctx, x, p, name) {
  ink(ctx, [[x - 34, CAM.y - 44], [x + 34, CAM.y - 44], [x + 34, CAM.y + 6], [x - 34, CAM.y + 6], [x - 34, CAM.y - 44]], p, CHALK, 6, { tip: false });
  ink(ctx, [[x - 18, CAM.y + 6], [x, CAM.y + 28], [x + 18, CAM.y + 6]], p, CHALK, 6, { tip: false });
  if (p > 0.7) text(ctx, name, x, CAM.y - 60, { size: 34, weight: 700, family: 'mono', color: DIMC, align: 'center' });
}

// ---- shots --------------------------------------------------------------------------
function shotBlank(ctx, t, env) {
  const ph = env.phase('blank-board');
  // two eyes
  const ey = 330, lxE = CX - 130, rxE = CX + 130;
  const blinkL = env.cue('blank-board', 'left'), blinkR = env.cue('blank-board', 'right');
  const wipe = 0;
  [lxE, rxE].forEach((x, i) => {
    const p = clamp(ph.local / 0.9);
    ink(ctx, circ(x, ey, 56), p, CHALK, 6, { tip: false });
    ink(ctx, circ(x + (i === 0 ? 10 : -10), ey + 4, 18), p, CHALK, 8, { tip: false });
  });
  // finger (near) and wall (far)
  const fingerY = 640, wallY = 1000;
  const fp = clamp((ph.local - 0.7) / 0.8);
  ink(ctx, [[CX - 26, fingerY + 70], [CX - 26, fingerY - 40], [CX + 26, fingerY - 40], [CX + 26, fingerY + 70]], fp, NEAR, 7, { tip: false });
  label(ctx, 'finger', CX + 70, fingerY + 20, { size: 30, color: NEAR, alpha: fp });
  const wp = clamp((ph.local - 1.2) / 0.8);
  ink(ctx, [[120, wallY], [960, wallY]], wp, FAR, 7, { tip: false });
  ink(ctx, [[CX - 12, wallY - 22], [CX + 12, wallY + 2]], wp, FAR, 7, { tip: false }); // a mark on the wall
  label(ctx, 'wall', 880, wallY + 50, { size: 30, color: FAR, alpha: wp });
  // sight lines: which eye is open
  const lOpen = blinkL > 0 && !(blinkR > 0), rOpen = blinkR > 0;
  const ax = lOpen ? lxE : rOpen ? rxE : null;
  [[lxE, lOpen], [rxE, rOpen]].forEach(([x, open]) => {
    if (!open) { ctx.save(); ctx.globalAlpha = 0.9; ink(ctx, [[x - 56, ey - 4], [x + 56, ey - 4]], clamp(ph.local / 0.9), '#0000', 1, { tip: false }); ctx.restore(); return; }
    ink(ctx, [[x, ey + 58], [CX, fingerY - 40]], 1, NEAR, 4, { dash: [14, 12], tip: false });
    ink(ctx, [[CX, fingerY - 40], [x + (CX - x) * (wallY - ey) / (fingerY - 40 - ey) * 1, wallY]], 1, FAR, 4, { dash: [14, 12], tip: false });
  });
  // where each line lands on the wall: finger jumps a lot, the wall mark barely
  const jumpN = (lOpen ? -1 : rOpen ? 1 : 0) * 0;
  const landL = (x) => x + (CX - x) * (wallY - ey) / (fingerY - 40 - ey);
  if (lOpen || rOpen) {
    const x = lOpen ? lxE : rxE;
    ctx.save(); ctx.fillStyle = NEAR; ctx.shadowColor = NEAR; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(landL(x), wallY, 14, 0, 7); ctx.fill(); ctx.restore();
  }
  if (blinkL > 0) label(ctx, lOpen ? 'left eye' : 'right eye', CX, 190, { align: 'center', size: 34, color: EQ });
  if (ph.local < 1.2) write(ctx, 'blink test', CX, 190, { size: 60, p: clamp(ph.local / 0.9), align: 'center', col: EQ });
}

function rig(ctx, pc, pr) {
  // cameras
  camGlyph(ctx, CAM.lx, pc, 'L'); camGlyph(ctx, CAM.rx, pc, 'R');
  // image planes
  [[CAM.lx], [CAM.rx]].forEach(([x]) => ink(ctx, [[x - 150, PL_Y], [x + 150, PL_Y]], clamp(pc * 1.3 - 0.3), 'rgba(237,234,224,0.7)', 5, { tip: false }));
  if (pc > 0.9) label(ctx, 'image planes', 960, PL_Y + 44, { align: 'right', size: 28, color: DIMC });
}

function shotRig(ctx, t, env) {
  const ph = env.phase('rig');
  rig(ctx, clamp(ph.local / 1.4), 1);
  // baseline b
  const bp = clamp(env.cue('rig', 'baseline') / 0.8);
  if (bp > 0) {
    ink(ctx, [[CAM.lx, CAM.y - 100], [CAM.rx, CAM.y - 100]], bp, EQ, 5, { tip: false });
    ink(ctx, [[CAM.lx, CAM.y - 116], [CAM.lx, CAM.y - 84]], bp, EQ, 5, { tip: false });
    ink(ctx, [[CAM.rx, CAM.y - 116], [CAM.rx, CAM.y - 84]], bp, EQ, 5, { tip: false });
    write(ctx, 'b', CX, CAM.y - 118, { size: 72, p: clamp(bp * 1.5 - 0.4), align: 'center', col: EQ });
  }
  const np = clamp(env.cue('rig', 'near') / 0.5), fp = clamp(env.cue('rig', 'far') / 0.5);
  [[N, NEAR, np, 'near'], [FARP, FAR, fp, 'far']].forEach(([P, c, p, nm]) => {
    if (p <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(p * 2); ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(P[0], P[1], 20 * easeOutBack(clamp(p)), 0, 7); ctx.fill(); ctx.restore();
    write(ctx, nm, P[0] + 36, P[1] + 14, { size: 50, p: clamp(p * 1.4 - 0.3), col: c });
  });
  if (np > 0.5) ink(ctx, [[CAM.lx, N[1]], [CAM.lx, FARP[1] + 80]], 0, CHALK, 1, { tip: false });
}

function shotRays(ctx, t, env) {
  const ph = env.phase('rays');
  rig(ctx, 1, 1);
  ink(ctx, [[CAM.lx, CAM.y - 100], [CAM.rx, CAM.y - 100]], 1, EQ, 5, { tip: false });
  ink(ctx, [[CAM.lx, CAM.y - 116], [CAM.lx, CAM.y - 84]], 1, EQ, 5, { tip: false });
  ink(ctx, [[CAM.rx, CAM.y - 116], [CAM.rx, CAM.y - 84]], 1, EQ, 5, { tip: false });
  write(ctx, 'b', CX, CAM.y - 118, { size: 72, col: EQ, align: 'center' });
  const pts = [[N, NEAR, 'near'], [FARP, FAR, 'far']];
  pts.forEach(([P, c, nm], i) => {
    const start = i === 0 ? 0.1 : env.cue('rays', 'far') < -9 ? 99 : Math.max(0.1, env.cue('rays', 'far') + ph.local - 0.0 - env.cue('rays', 'far')); 
    ctx.save(); ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 24; ctx.beginPath(); ctx.arc(P[0], P[1], 20, 0, 7); ctx.fill(); ctx.restore();
    write(ctx, nm, P[0] + 36, P[1] + 14, { size: 50, col: c });
  });
  const kN = clamp((ph.local - 0.2) / 1.2);
  const kF = clamp(env.cue('rays', 'almost') / 1.0);
  const draw = (P, c, k) => [CAM.lx, CAM.rx].forEach((cx) => {
    ink(ctx, [[cx, CAM.y], [P[0], P[1]]], k, c, 4, { dash: [16, 10], tip: false });
    if (k > 0.1) { const px = cx + proj(P, cx); const a = clamp(k * 3 - 1.4); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(px, PL_Y, 11, 0, 7); ctx.fill(); ctx.restore(); }
  });
  draw(N, NEAR, kN); draw(FARP, FAR, kF);
}

// overlay strip: both images stacked, left dot vs right ring
function strip(ctx, env, k) {
  const sc = 2.6, cy = 720;
  label(ctx, 'both images laid over each other', CX, 650, { align: 'center', size: 28, color: DIMC, alpha: k });
  [[N, NEAR, 0, 'near'], [FARP, FAR, 1, 'far']].forEach(([P, c, row, nm]) => {
    const y = cy + row * 110;
    const xl = proj(P, CAM.lx) * sc, xr = proj(P, CAM.rx) * sc;
    const mid = (xl + xr) / 2;
    const a = clamp(k * 2 - row * 0.5);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(CX + xl - mid, y, 14, 0, 7); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(CX + xr - mid, y, 14, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineWidth = 4; ctx.strokeStyle = EQ;
    ctx.beginPath(); ctx.moveTo(CX + xr - mid + 20, y + 30); ctx.lineTo(CX + xl - mid - 20, y + 30); ctx.stroke();
    ctx.restore();
    text(ctx, nm, 120, y + 12, { size: 42, weight: 700, family: 'body', color: c, alpha: a });
    text(ctx, row === 0 ? 'big gap' : 'tiny gap', 960, y + 12, { size: 38, weight: 700, family: 'body', color: c, align: 'right', alpha: a });
  });
}

function shotEq(ctx, t, env) {
  const ph = env.phase('equation');
  ctx.save(); ctx.translate(CX * 0.55, 100); ctx.scale(0.45, 0.45); ctx.globalAlpha = 0.5;
  rig(ctx, 1, 1);
  [[N, NEAR], [FARP, FAR]].forEach(([P, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(P[0], P[1], 22, 0, 7); ctx.fill(); });
  ctx.restore();
  strip(ctx, env, clamp(ph.local / 0.8));
  write(ctx, 'd = xL - xR', CX, 1000, { size: 78, col: CHALK, p: clamp((ph.local - 0.5) / 1.3), align: 'center' });
  write(ctx, '= b · f / Z', CX, 1110, { size: 84, col: EQ, p: clamp(env.cue('equation', 'times') / 1.3 + 0.0), align: 'center' });
}

function plot(ctx, p) {
  const ox = 150, oy = 1090, pw = 780, ph2 = 420;
  ink(ctx, [[ox, oy - ph2 - 20], [ox, oy], [ox + pw, oy]], clamp(p * 2), CHALK, 5, { tip: false });
  write(ctx, 'd', ox - 20, oy - ph2 - 28, { size: 48, col: EQ, p: clamp(p * 2 - 0.5), align: 'center' });
  write(ctx, 'Z', ox + pw + 10, oy + 14, { size: 48, col: EQ, p: clamp(p * 2 - 0.5), align: 'left' });
  const pts = Array.from({ length: 40 }, (_, i) => { const z = 0.18 + i * 0.0225; return [ox + z * pw, oy - Math.min(ph2, 70 / z)]; });
  ink(ctx, pts, clamp(p * 2 - 0.6), EQ, 7, { tip: true });
  return { ox, oy, pw, ph2, at: (z) => [ox + z * pw, oy - Math.min(ph2, 70 / z)] };
}

function shotAha(ctx, t, env) {
  const ph = env.phase('aha');
  write(ctx, 'd = b · f / Z', CX, 300, { size: 92, col: EQ, align: 'center' });
  // underline + circle the Z
  const cp = clamp(env.cue('aha', 'Depth') / 0.7);
  ink(ctx, circ(CX + 168, 290, 62, 30), cp, NEON.pink, 6, { tip: false });
  const arrowP = clamp(env.cue('aha', 'denominator') / 0.6);
  write(ctx, 'denominator', CX + 150, 420, { size: 44, col: NEON.pink, p: clamp(env.cue('aha', 'denominator') / 0.9), align: 'center' });
  const P = plot(ctx, clamp((ph.local - 0.2) / 1.6));
  const dbl = clamp(env.cue('aha', 'Double') / 1.0);
  if (dbl > 0) {
    const z1 = 0.3, z2 = 0.6;
    const a = P.at(z1), b = P.at(z2);
    [a, b].forEach(([x, y], i) => { ctx.save(); ctx.fillStyle = i ? FAR : NEAR; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill(); ctx.restore(); });
    ink(ctx, [[a[0], P.oy], [a[0], a[1]]], dbl, NEAR, 4, { dash: [10, 10], tip: false });
    ink(ctx, [[b[0], P.oy], [b[0], b[1]]], dbl, FAR, 4, { dash: [10, 10], tip: false });
    ink(ctx, [[P.ox, a[1]], [a[0], a[1]]], dbl, NEAR, 4, { dash: [10, 10], tip: false });
    ink(ctx, [[P.ox, b[1]], [b[0], b[1]]], dbl, FAR, 4, { dash: [10, 10], tip: false });
    write(ctx, 'Z × 2  →  d ÷ 2', CX, 600, { size: 64, col: CHALK, p: clamp(dbl * 1.3), align: 'center' });
  }
}

function shotBoxed(ctx, t, env) {
  const ph = env.phase('boxed');
  const row = (y, cue, c, a, b) => {
    const p = clamp(env.cue('boxed', cue) / 0.9 + 0.2);
    write(ctx, a, 110, y, { size: 78, col: c, p });
    write(ctx, b, 960, y, { size: 78, col: c, p: clamp(p * 1.3 - 0.3), align: 'right' });
  };
  row(330, 'Near', NEAR, 'near →', 'big shift');
  row(500, 'Far', FAR, 'far →', 'almost none');
  const bp = clamp(env.cue('boxed', 'Disparity') / 1.0 + 0.1);
  ink(ctx, [[90, 640], [990, 640], [990, 960], [90, 960], [90, 640]], bp, EQ, 8, { tip: false });
  write(ctx, 'disparity ∝ 1 / depth', CX, 790, { size: 78, col: EQ, p: clamp(bp * 1.4 - 0.2), align: 'center' });
  write(ctx, 'd = b f / Z', CX, 900, { size: 56, col: CHALK, p: clamp(bp * 1.6 - 0.5), align: 'center' });
  // small thumbs up: two points with different gaps
  const k = clamp(bp * 1.4 - 0.5);
  if (k > 0) { [[380, 1060, NEAR, 120], [800, 1060, FAR, 36]].forEach(([x, y, c, g]) => { ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(x - g / 2, y, 13, 0, 7); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(x + g / 2, y, 13, 0, 7); ctx.stroke(); ctx.restore(); }); }
}

const SHOTS = { 'blank-board': shotBlank, rig: shotRig, rays: shotRays, equation: shotEq, aha: shotAha, boxed: shotBoxed };

export default defineVideo({
  id: 44,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    board(ctx, t);
    (SHOTS[env.key] || shotBoxed)(ctx, t, env);
    // a short "wipe" of the eraser between pages
    const ph = env.phase(env.key);
    if (env.beatIndex === 1 && ph.local < 0.5) { ctx.save(); ctx.fillStyle = 'rgba(21,28,34,0.95)'; const x = lerp(1040, 40, easeOut(clamp(ph.local / 0.5))); ctx.fillRect(x - 6, 100, 1040 - x + 6, 1090); ctx.restore(); }
    vignette(ctx, 0.7);
    grain(ctx, t, 0.04);
  },
});
