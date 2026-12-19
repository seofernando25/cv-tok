// Q116 · "Splats, not rays" — format: confetti-cannon.
// A festival night stage. A confetti cannon fires a burst of glowing discs that converge
// into a 3D star made of ~200 oriented translucent Gaussians. The renderer is real:
// every frame each Gaussian's 3x3 covariance is rotated into view space, pushed through
// the perspective Jacobian, eigendecomposed into a screen-space ellipse, depth-sorted
// back to front and alpha-composited (EWA splatting). Camera orbit, view-dependent color,
// and the training beat (splats really ease from perturbed to true positions while the
// image loss really drops) all key off env phases and cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, commas,
  setFont, text, label, rr, mix, withAlpha, glow, grain, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const GOLD = '#FFC23D';
const PINK = '#FF4F8B';
const CYAN = '#5CD6FF';
const LIME = '#C6FF3D';
const CORAL = '#FF7A45';
const VIOLET = '#B983FF';
const DEEP = '#31418F';
const COLDP = '#8FA3C8';
const PAL = [GOLD, PINK, CYAN, LIME, CORAL, VIOLET];

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ── deterministic scene data (module init only) ──────────────────────────────
const R = rng(116);

function starPolygon(Ro, Ri, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const r = i % 2 === 0 ? Ro : Ri;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
const STAR = starPolygon(1.5, 0.62);
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function eulerMatrix(ax, ay, az) {
  const cx = Math.cos(ax), sx = Math.sin(ax);
  const cy = Math.cos(ay), sy = Math.sin(ay);
  const cz = Math.cos(az), sz = Math.sin(az);
  // R = Rz * Ry * Rx
  return [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx,
  ];
}
function covFrom(Rm, s) {
  const d = [s[0] * s[0], s[1] * s[1], s[2] * s[2]];
  const out = new Array(9).fill(0);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      let v = 0;
      for (let k = 0; k < 3; k++) v += Rm[r * 3 + k] * d[k] * Rm[c * 3 + k];
      out[r * 3 + c] = v;
    }
  }
  return out;
}

const GAUSS = [];
// star splats
let guard = 0;
while (GAUSS.length < 330 && guard++ < 90000) {
  const x = (R() * 2 - 1) * 1.5;
  const y = (R() * 2 - 1) * 1.5;
  if (!inPoly(x, y, STAR)) continue;
  const dist = Math.hypot(x, y);
  const z = (R() * 2 - 1) * 0.5 * (1 - 0.4 * (dist / 1.5));
  const s = 0.05 + R() * 0.045;
  const ang = Math.atan2(y, x);
  const sector = Math.floor(((ang + Math.PI / 2 + TAU) % TAU) / (TAU / 5)) % PAL.length;
  const col = dist < 0.42 ? '#FFE9B0' : PAL[sector];
  const colB = PAL[(sector + 2) % PAL.length];
  const Rm = eulerMatrix((R() * 2 - 1) * 0.7, (R() * 2 - 1) * 0.7, R() * TAU);
  GAUSS.push({
    p: [x, y, z],
    cov: covFrom(Rm, [s, s * (0.6 + R() * 0.25), s * (0.18 + R() * 0.12)]),
    n: [Rm[0], Rm[3], Rm[6]],
    col, colB,
    op: 0.65 + R() * 0.3,
    ph: R() * TAU,
    bv: [(R() * 2 - 1) * 300, -420 - R() * 280],
    delay: R() * 0.3,
    noise: [(R() * 2 - 1), (R() * 2 - 1), (R() * 2 - 1)],
    star: true,
  });
}
// ambient floating confetti
for (let i = 0; i < 46; i++) {
  const a = R() * TAU;
  const rad = 1.9 + R() * 0.8;
  const s = 0.03 + R() * 0.035;
  const Rm = eulerMatrix((R() * 2 - 1) * 0.9, (R() * 2 - 1) * 0.9, R() * TAU);
  const ci = Math.floor(R() * PAL.length);
  GAUSS.push({
    p: [Math.cos(a) * rad, Math.sin(a) * rad * 0.8, (R() * 2 - 1) * 1.1],
    cov: covFrom(Rm, [s, s * 0.7, s * 0.4]),
    n: [Rm[0], Rm[3], Rm[6]],
    col: PAL[ci], colB: PAL[(ci + 3) % PAL.length],
    op: 0.3 + R() * 0.35,
    ph: R() * TAU,
    bv: [(R() * 2 - 1) * 340, -380 - R() * 320],
    delay: R() * 0.3,
    noise: [(R() * 2 - 1), (R() * 2 - 1), (R() * 2 - 1)],
    star: false,
  });
}
const N = GAUSS.length;
// hero splat: a big one out on an arm
const HERO = GAUSS.reduce((best, g, i) => (g.star && g.p[0] > 0.7 && g.p[1] > 0.2 && i !== best ? i : best), 0);

// sparkles + burst particles
const SPARK = Array.from({ length: 44 }, () => ({
  x: 60 + R() * 960, y: 140 + R() * 1000, s: 2 + R() * 3.5, ph: R() * TAU, sp: 0.6 + R() * 1.6,
  gold: R() < 0.5,
}));
const BURST = Array.from({ length: 26 }, () => ({
  vx: (R() * 2 - 1) * 420, vy: -260 - R() * 420, s: 3 + R() * 5, col: PAL[Math.floor(R() * PAL.length)], ph: R() * TAU,
}));

// ── gradient cache (per ctx, per colour; never depends on t) ─────────────────
const gradCache = new WeakMap();
function splatGrad(ctx, col) {
  let m = gradCache.get(ctx);
  if (!m) { m = new Map(); gradCache.set(ctx, m); }
  let g = m.get(col);
  if (!g) {
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, withAlpha(col, 0.95));
    g.addColorStop(0.65, withAlpha(col, 0.42));
    g.addColorStop(1, withAlpha(col, 0));
    m.set(col, g);
  }
  return g;
}

// ── 3x3 helpers ──────────────────────────────────────────────────────────────
function mul33(A, B) {
  const out = new Array(9).fill(0);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
    }
  }
  return out;
}
function transpose(A) {
  return [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
}

// ── camera ───────────────────────────────────────────────────────────────────
const PITCH = 0.3;
const DIST = 5.4;
const CAMS = {
  hook: { cx: 540, cy: 640, f: 640 },
  primitive: { cx: 355, cy: 660, f: 560 },
  anatomy: { cx: 540, cy: 640, f: 520 },
  project: { cx: 540, cy: 780, f: 460 },
  depth: { cx: 540, cy: 640, f: 520 },
  orbit: { cx: 540, cy: 680, f: 780 },
  train: { cx: 540, cy: 950, f: 420 },
  rival: { cx: 540, cy: 640, f: 520 },
  counter: { cx: 540, cy: 640, f: 520 },
  lock: { cx: 540, cy: 720, f: 780 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.lock;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.6));
  return { cx: lerp(prev.cx, cur.cx, k), cy: lerp(prev.cy, cur.cy, k), f: lerp(prev.f, cur.f, k) };
}
function yawAt(t, env) {
  const orbit = easeInOut(env.span('orbit', 'orbit').p);
  const proj = easeInOut(env.span('project', 'project').p);
  return 0.45 * Math.sin(t * 0.21) + 1.7 * orbit + 0.7 * proj;
}

// Project every gaussian. Returns array sorted far -> near.
// opts: { cam, yaw, perturb (0..1), colFn(i, g) -> {col, alpha} | null }
function projectAll(t, env, cam, yaw, perturb, colFn) {
  const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw);
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  const V = [
    cy_, 0, -sy_,
    -sy_ * sp, cp, -cy_ * sp,
    -sy_ * cp, -sp, -cy_ * cp,
  ];
  const Vt = transpose(V);
  const camDir = [sy_ * cp, sp, cy_ * cp]; // unit vector toward camera
  const trainP = env.reached('train') ? easeInOut(clamp(env.phase('train').p)) : 0;
  const out = [];
  for (let i = 0; i < N; i++) {
    const g = GAUSS[i];
    const bob = g.star ? 0 : Math.sin(t * 0.5 + g.ph) * 0.06;
    const off = perturb * (1 - trainP) * 0.5;
    const px = g.p[0] + g.noise[0] * off;
    const py = g.p[1] + g.noise[1] * off + bob;
    const pz = g.p[2] + g.noise[2] * off;
    const vx = V[0] * px + V[1] * py + V[2] * pz;
    const vy = V[3] * px + V[4] * py + V[5] * pz;
    const vz = V[6] * px + V[7] * py + V[8] * pz;
    const d = vz + DIST;
    if (d < 0.6) continue;
    const sx = cam.cx + (cam.f * vx) / d;
    const sy = cam.cy - (cam.f * vy) / d;
    // covariance to view space, then through the projection Jacobian
    const Sv = mul33(mul33(V, g.cov), Vt);
    const fd = cam.f / d;
    const j00 = fd, j02 = (-cam.f * vx) / (d * d);
    const j11 = -fd, j12 = (cam.f * vy) / (d * d);
    // S2 = J * Sv * J^T  (J is 2x3)
    const a = j00 * (Sv[0] * j00 + Sv[2] * j02) + j02 * (Sv[6] * j00 + Sv[8] * j02);
    const b = j00 * (Sv[1] * j11 + Sv[2] * j12) + j02 * (Sv[7] * j11 + Sv[8] * j12);
    const c = j11 * (Sv[4] * j11 + Sv[5] * j12) + j12 * (Sv[7] * j11 + Sv[8] * j12);
    const tr = a + c;
    const disc = Math.sqrt(Math.max(0, ((a - c) * (a - c)) / 4 + b * b));
    const l1 = tr / 2 + disc;
    const l2 = tr / 2 - disc;
    const ang = 0.5 * Math.atan2(2 * b, a - c);
    let r1 = Math.sqrt(Math.max(l1, 1e-4)) * 1.45;
    let r2 = Math.sqrt(Math.max(l2, 1e-4)) * 1.45;
    r1 = clamp(r1, 1.2, 240);
    r2 = clamp(r2, 1.2, 240);
    let col = g.col;
    let alpha = g.op;
    if (colFn) {
      const cf = colFn(i, g, camDir);
      if (cf) { col = cf.col; alpha *= cf.alpha; }
    }
    out.push({ i, sx, sy, d, r1, r2, ang, col, alpha, g });
  }
  out.sort((p, q) => q.d - p.d);
  return out;
}

function drawSplat(ctx, s, scale = 1, alphaMul = 1) {
  if (s.alpha * alphaMul <= 0.01) return;
  ctx.save();
  ctx.translate(s.sx, s.sy);
  ctx.rotate(s.ang);
  ctx.scale(Math.max(0.5, s.r1 * scale), Math.max(0.5, s.r2 * scale));
  ctx.globalAlpha *= clamp(s.alpha * alphaMul);
  ctx.fillStyle = splatGrad(ctx, s.col);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── background: festival night ───────────────────────────────────────────────
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0A0D1E');
  g.addColorStop(0.45, '#0B0718');
  g.addColorStop(0.75, '#070610');
  g.addColorStop(1, '#04050A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // ferris wheel, dim, top right
  const fx = 855, fy = 340, fr = 148;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,194,61,0.13)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = t * 0.06 + (i * TAU) / 12;
    const x = fx + Math.cos(a) * fr;
    const y = fy + Math.sin(a) * fr;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,79,139,0.16)';
    rr(ctx, x - 9, y - 2, 18, 13, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,194,61,0.10)';
  ctx.beginPath();
  ctx.moveTo(fx, fy); ctx.lineTo(fx - 62, 566);
  ctx.moveTo(fx, fy); ctx.lineTo(fx + 62, 566);
  ctx.stroke();
  ctx.restore();
  // tent silhouettes + string lights, bottom left
  ctx.save();
  ctx.fillStyle = 'rgba(107,63,160,0.10)';
  [[120, 566, 130], [235, 596, 100], [340, 576, 115]].forEach(([x, base, h]) => {
    ctx.beginPath();
    ctx.moveTo(x - h * 0.9, base);
    ctx.lineTo(x, base - h);
    ctx.lineTo(x + h * 0.9, base);
    ctx.closePath();
    ctx.fill();
  });
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const x = lerp(60, 400, u);
    const y = 470 + Math.sin(u * Math.PI) * 46;
    const tw = 0.10 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 1.3));
    ctx.fillStyle = `rgba(255,194,61,${tw})`;
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // sweeping spotlights from the top corners
  [[90, -30, 0], [990, -30, 2.1]].forEach(([lx, ly, ph]) => {
    const a = Math.PI / 2 + 0.42 * Math.sin(t * 0.25 + ph);
    const spread = 0.12;
    const len = 1500;
    const grad = ctx.createLinearGradient(lx, ly, lx + Math.cos(a) * len, ly + Math.sin(a) * len);
    grad.addColorStop(0, 'rgba(255,194,61,0.055)');
    grad.addColorStop(1, 'rgba(255,194,61,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(a - spread) * len, ly + Math.sin(a - spread) * len);
    ctx.lineTo(lx + Math.cos(a + spread) * len, ly + Math.sin(a + spread) * len);
    ctx.closePath();
    ctx.fill();
  });
  // stage floor glow (stays above the caption band)
  const fg = ctx.createRadialGradient(540, 1120, 20, 540, 1120, 430);
  fg.addColorStop(0, 'rgba(255,79,139,0.10)');
  fg.addColorStop(1, 'rgba(255,79,139,0)');
  ctx.fillStyle = fg;
  ctx.fillRect(60, 1040, 960, 160);
  // sparkles
  for (const s of SPARK) {
    const a = 0.10 + 0.32 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
    ctx.fillStyle = s.gold ? `rgba(255,194,61,${a})` : `rgba(255,255,255,${a})`;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
}

// ── props ────────────────────────────────────────────────────────────────────
function drawCannon(ctx, x, y, s, recoil) {
  ctx.save();
  ctx.translate(x, y + recoil);
  ctx.scale(s, s);
  ctx.fillStyle = '#232833';
  rr(ctx, -74, -6, 148, 26, 9);
  ctx.fill();
  [-48, 48].forEach((wx) => {
    ctx.fillStyle = '#161A22';
    ctx.beginPath();
    ctx.arc(wx, 26, 21, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3A4150';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(wx, 26, 6, 0, TAU);
    ctx.fill();
  });
  ctx.save();
  ctx.rotate(-Math.PI / 2 + 0.42);
  const bg = ctx.createLinearGradient(-26, 0, 26, 0);
  bg.addColorStop(0, '#3A4150');
  bg.addColorStop(0.5, '#4A5262');
  bg.addColorStop(1, '#232833');
  ctx.fillStyle = bg;
  rr(ctx, -26, -152, 52, 152, 12);
  ctx.fill();
  ctx.save();
  rr(ctx, -26, -152, 52, 152, 12);
  ctx.clip();
  [GOLD, PINK, CYAN].forEach((c, i) => {
    ctx.fillStyle = withAlpha(c, 0.85);
    ctx.fillRect(-26, -128 + i * 34, 52, 14);
  });
  ctx.restore();
  ctx.fillStyle = GOLD;
  rr(ctx, -31, -162, 62, 16, 7);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}
const MUZZLE = { x: 677 - 137, y: 1045 - 61 };

function burstParticles(ctx, ox, oy, tau, alphaMul = 1) {
  if (tau <= 0) return;
  for (const b of BURST) {
    const x = ox + b.vx * tau;
    let y = oy + b.vy * tau + 0.5 * 900 * tau * tau;
    const fade = clamp(1 - tau / 1.6) * alphaMul;
    if (fade <= 0.02) continue;
    if (y > 1150) { y = 1150; }
    ctx.save();
    ctx.globalAlpha *= fade * clamp((1180 - y) / 120 + 0.15);
    ctx.fillStyle = b.col;
    ctx.translate(x, y);
    ctx.rotate(b.ph + tau * 3);
    ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
    ctx.restore();
  }
}

function arrowHead(ctx, x, y, ang, size, col, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = col;
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.55);
  ctx.lineTo(-size, size * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function frameRect(ctx, x, y, w, h, edge, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(8,10,20,0.82)';
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// ── beat scenes ──────────────────────────────────────────────────────────────
function beatHook(ctx, t, env, cam, yaw, list) {
  const ph = env.phase('hook');
  const tau = Math.max(0, Math.min(ph.local, 1.7));
  const recoilT = Math.max(0, env.cue('hook', 'millions'));
  const recoil = Math.sin(recoilT * 40) * Math.exp(-recoilT * 3) * 9;
  drawCannon(ctx, 677, 1045, 1, recoil);
  burstParticles(ctx, MUZZLE.x, MUZZLE.y, recoilT, 1);
  const p = ph.p;
  for (const s of list) {
    const g = s.g;
    const formP = smooth(0.22 + g.delay, 0.92, p);
    if (formP >= 1) { drawSplat(ctx, s); continue; }
    const bx = MUZZLE.x + g.bv[0] * tau;
    let by = MUZZLE.y + g.bv[1] * tau + 0.5 * 700 * tau * tau;
    by = Math.min(by, 1140);
    const x = lerp(bx, s.sx, formP);
    const y = lerp(by, s.sy, formP);
    const sc = lerp(0.3, 1, formP);
    drawSplat(ctx, { ...s, sx: x, sy: y }, sc, clamp((1180 - y) / 120 + 0.1));
  }
  const kick = easeOut(clamp(env.cue('hook', 'discs') / 0.5));
  if (kick > 0) {
    label(ctx, 'gaussian splatting', 540, 205, { size: 42, color: GOLD, align: 'center', alpha: kick, spacing: 10 });
  }
}

function beatPrimitive(ctx, t, env, cam, yaw, list) {
  for (const s of list) drawSplat(ctx, s, 1, 0.65);
  // hero ring in the cloud
  const hs = list.find((s) => s.i === HERO);
  if (hs) {
    const pulse = 26 + 7 * Math.sin(t * 6);
    ctx.save();
    ctx.strokeStyle = withAlpha(GOLD, 0.85);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(hs.sx, hs.sy, pulse, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  const appear = easeOutBack(clamp(env.cue('primitive', 'gaussian') / 0.5));
  if (appear <= 0) return;
  const px = 800, py = 570;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(px, py);
  ctx.scale(appear, appear);
  ctx.rotate(-0.35);
  ctx.scale(118, 80);
  ctx.globalAlpha *= 0.75 + 0.2 * Math.sin(t * 3);
  ctx.fillStyle = splatGrad(ctx, GOLD);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= appear;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(px, py, 118, 80, -0.35, 0, TAU);
  ctx.stroke();
  ctx.restore();
  label(ctx, 'one 3D gaussian', 90, 205, { size: 42, color: GOLD, alpha: appear, spacing: 6 });

  const callout = (needle, lx, ly, tx, ty, str, align, col) => {
    const p = easeOut(clamp(env.cue('primitive', needle) / 0.45));
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.strokeStyle = withAlpha(col, 0.7);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lerp(lx, tx, p), lerp(ly, ty, p));
    ctx.stroke();
    ctx.restore();
    text(ctx, str, lx, ly - 14, { size: 38, weight: 700, family: 'body', color: col, align, alpha: p });
  };
  callout('center', 800, 432, 800, 492, 'center (mean)', 'center', '#FFFFFF');
  callout('covariance', 1002, 498, 892, 522, 'covariance', 'right', CYAN);
  callout('opacity', 800, 762, 800, 652, 'opacity', 'center', VIOLET);
  callout('color', 566, 726, 722, 642, 'color', 'left', PINK);
  const cp = easeOut(clamp(env.cue('primitive', 'color') / 0.45));
  if (cp > 0) {
    [GOLD, PINK, CYAN, LIME].forEach((c, i) => {
      ctx.save();
      ctx.globalAlpha *= cp;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(578 + i * 32, 752, 10, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
  }
}

function beatAnatomy(ctx, t, env, cam, yaw, list) {
  for (const s of list) drawSplat(ctx, s, 1, 0.12);
  // reference covariance of the hero splat through a fixed camera (stable numbers)
  const refYaw = 0.6;
  const cy_ = Math.cos(refYaw), sy_ = Math.sin(refYaw);
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  const V = [cy_, 0, -sy_, -sy_ * sp, cp, -cy_ * sp, -sy_ * cp, -sp, -cy_ * cp];
  const g = GAUSS[HERO];
  const Sv = mul33(mul33(V, g.cov), transpose(V));
  const vx = V[0] * g.p[0] + V[1] * g.p[1] + V[2] * g.p[2];
  const vy = V[3] * g.p[0] + V[4] * g.p[1] + V[5] * g.p[2];
  const vz = V[6] * g.p[0] + V[7] * g.p[1] + V[8] * g.p[2];
  const d = vz + DIST;
  const f = 520;
  const j00 = f / d, j02 = (-f * vx) / (d * d);
  const j11 = -f / d, j12 = (f * vy) / (d * d);
  const a = j00 * (Sv[0] * j00 + Sv[2] * j02) + j02 * (Sv[6] * j00 + Sv[8] * j02);
  const b = j00 * (Sv[1] * j11 + Sv[2] * j12) + j02 * (Sv[7] * j11 + Sv[8] * j12);
  const c = j11 * (Sv[4] * j11 + Sv[5] * j12) + j12 * (Sv[7] * j11 + Sv[8] * j12);
  const tr = a + c;
  const disc = Math.sqrt(Math.max(0, ((a - c) * (a - c)) / 4 + b * b));
  const l1 = tr / 2 + disc, l2 = tr / 2 - disc;
  const ang = 0.5 * Math.atan2(2 * b, a - c);
  const r1 = Math.sqrt(Math.max(l1, 1e-4));
  const r2 = Math.sqrt(Math.max(l2, 1e-4));

  // covariance matrix panel (top left)
  const mp = easeOut(clamp(env.cue('anatomy', 'covariance') / 0.5));
  if (mp > 0) {
    label(ctx, 'covariance', 90, 196, { size: 36, color: CYAN, alpha: mp, spacing: 4 });
    const cells = [[a, b], [b, c]];
    ctx.save();
    ctx.globalAlpha *= mp;
    for (let r = 0; r < 2; r++) {
      for (let q = 0; q < 2; q++) {
        const x = 90 + q * 128, y = 216 + r * 128;
        rr(ctx, x, y, 120, 120, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(92,214,255,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, cells[r][q].toFixed(1), x + 60, y + 76, { size: 36, weight: 700, family: 'mono', color: '#FFFFFF', align: 'center' });
      }
    }
    ctx.restore();
  }
  // arrow from matrix to the ellipsoid
  const ap = easeOut(clamp(env.cue('anatomy', 'eigendecomposition') / 0.6));
  if (ap > 0) {
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.strokeStyle = withAlpha(GOLD, 0.8);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(360, 350);
    ctx.lineTo(lerp(360, 428, ap), lerp(350, 540, ap));
    ctx.stroke();
    ctx.restore();
    if (ap > 0.9) arrowHead(ctx, 428, 540, Math.atan2(190, 68), 22, GOLD, ap);
  }
  // the ellipsoid
  const ep = easeOutBack(clamp(env.cue('anatomy', 'stretches') / 0.55));
  if (ep <= 0) return;
  const cx = 540, cy = 640;
  const rx = clamp(r1 * 20, 90, 210);
  const ry = clamp(r2 * 20, 55, 150);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(ep, ep);
  // wireframe hint: offset back ellipse + tangents
  ctx.strokeStyle = withAlpha(GOLD, 0.3);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-46, -34, rx, ry, ang, 0, TAU);
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-46 + Math.cos(ang + (s * Math.PI) / 2) * rx, -34 + Math.sin(ang + (s * Math.PI) / 2) * ry);
    ctx.lineTo(Math.cos(ang + (s * Math.PI) / 2) * rx, Math.sin(ang + (s * Math.PI) / 2) * ry);
    ctx.stroke();
  }
  ctx.rotate(ang);
  ctx.scale(rx, ry);
  ctx.globalAlpha *= 0.9;
  ctx.fillStyle = 'rgba(8,10,20,0.88)';
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.globalAlpha *= 0.55;
  ctx.fillStyle = splatGrad(ctx, GOLD);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= ep;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, ang, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // eigen axes (scale) + rotation arc
  const sp2 = easeOut(clamp(env.cue('anatomy', 'splits') / 0.5));
  if (sp2 > 0) {
    const axes = [
      { a: ang, len: rx * 1.18, col: PINK, lx: Math.cos(ang) * (rx * 1.18 + 30), ly: Math.sin(ang) * (rx * 1.18 + 30) },
      { a: ang + Math.PI / 2, len: ry * 1.18, col: CYAN, lx: Math.cos(ang + Math.PI / 2) * (ry * 1.18 + 34), ly: Math.sin(ang + Math.PI / 2) * (ry * 1.18 + 34) },
    ];
    for (const ax of axes) {
      ctx.save();
      ctx.globalAlpha *= sp2;
      ctx.strokeStyle = ax.col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ax.a) * ax.len * sp2, cy - Math.sin(ax.a) * ax.len * sp2);
      ctx.lineTo(cx + Math.cos(ax.a) * ax.len * sp2, cy + Math.sin(ax.a) * ax.len * sp2);
      ctx.stroke();
      ctx.restore();
      if (sp2 > 0.85) {
        arrowHead(ctx, cx + Math.cos(ax.a) * ax.len, cy + Math.sin(ax.a) * ax.len, ax.a, 20, ax.col, sp2);
        arrowHead(ctx, cx - Math.cos(ax.a) * ax.len, cy - Math.sin(ax.a) * ax.len, ax.a + Math.PI, 20, ax.col, sp2);
      }
      text(ctx, 'scale', cx + ax.lx, cy + ax.ly, { size: 38, weight: 700, family: 'body', color: ax.col, align: 'center', alpha: sp2 });
    }
  }
  const rp = easeOut(clamp(env.cue('anatomy', 'rotation') / 0.5));
  if (rp > 0) {
    ctx.save();
    ctx.globalAlpha *= rp;
    ctx.strokeStyle = withAlpha(VIOLET, 0.9);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(rx, ry) + 46, 0, ang * rp);
    ctx.stroke();
    ctx.restore();
    if (rp > 0.85) arrowHead(ctx, cx + Math.cos(ang) * (Math.max(rx, ry) + 46), cy + Math.sin(ang) * (Math.max(rx, ry) + 46), ang + Math.PI / 2, 20, VIOLET, rp);
    text(ctx, 'rotation', cx, cy - Math.max(rx, ry) - 66, { size: 38, weight: 700, family: 'body', color: VIOLET, align: 'center', alpha: rp });
  }
  // eigen readout
  const op = easeOut(clamp(env.cue('anatomy', 'scale') / 0.5));
  if (op > 0) {
    text(ctx, `eigen: angle ${(ang * 180) / Math.PI < 0 ? '' : ''}${((ang * 180) / Math.PI).toFixed(0)} deg, lengths ${r1.toFixed(2)} and ${r2.toFixed(2)}`,
      540, 940, { size: 36, weight: 700, family: 'mono', color: '#C9C6D3', align: 'center', alpha: op });
    label(ctx, 'eigendecomposition', 540, 1000, { size: 36, color: GOLD, align: 'center', alpha: op, spacing: 6 });
  }
}

function beatProject(ctx, t, env, cam, yaw, list) {
  const p = easeInOut(env.phase('project').p);
  // screen (image plane) at the top
  const SCR = { x: 300, y: 190, w: 480, h: 340 };
  frameRect(ctx, SCR.x, SCR.y, SCR.w, SCR.h, withAlpha(GOLD, 0.8));
  label(ctx, 'the image', 540, 172, { size: 36, color: '#8A8D9C', align: 'center', spacing: 6 });
  const scrCam = { cx: 540, cy: 360, f: 340 };
  const scrList = projectAll(t, env, scrCam, yaw, 0, null);
  ctx.save();
  rr(ctx, SCR.x + 4, SCR.y + 4, SCR.w - 8, SCR.h - 8, 14);
  ctx.clip();
  for (const s of scrList) drawSplat(ctx, s, 1, 0.25 + 0.75 * p);
  ctx.restore();
  // cloud in the middle
  for (const s of list) drawSplat(ctx, s, 1, 0.95);
  // camera prop + frustum
  const camP = easeOut(clamp(env.cue('project', 'camera') / 0.5));
  if (camP > 0) {
    ctx.save();
    ctx.globalAlpha *= camP * 0.5;
    ctx.strokeStyle = withAlpha(GOLD, 0.35);
    ctx.lineWidth = 2;
    [[SCR.x, SCR.y], [SCR.x + SCR.w, SCR.y], [SCR.x, SCR.y + SCR.h], [SCR.x + SCR.w, SCR.y + SCR.h]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.moveTo(540, 1006);
      ctx.lineTo(x, y);
      ctx.stroke();
    });
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= camP;
    ctx.fillStyle = '#2A2F3A';
    rr(ctx, 478, 1012, 124, 66, 14);
    ctx.fill();
    ctx.strokeStyle = '#4A5262';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(540, 1012, 24, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#161A22';
    ctx.beginPath();
    ctx.arc(540, 1012, 13, Math.PI, TAU);
    ctx.fill();
    ctx.restore();
  }
  // projection lines from six hero splats to their footprints
  const lineP = clamp(env.cue('project', 'projects') / 0.6);
  if (lineP > 0) {
    const picks = [0.08, 0.24, 0.4, 0.56, 0.72, 0.88].map((u) => list[Math.floor(u * (list.length - 1))]);
    picks.forEach((s, i) => {
      if (!s) return;
      const lp = easeOut(clamp(lineP * 1.6 - i * 0.12));
      if (lp <= 0) return;
      const scr = scrList.find((q) => q.i === s.i);
      if (!scr) return;
      ctx.save();
      ctx.globalAlpha *= lp * 0.75;
      ctx.strokeStyle = withAlpha(GOLD, 0.65);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s.sx, s.sy);
      ctx.lineTo(lerp(s.sx, scr.sx, lp), lerp(s.sy, scr.sy, lp));
      ctx.stroke();
      ctx.restore();
      if (lp > 0.9) {
        ctx.save();
        ctx.globalAlpha *= (lp - 0.9) * 10;
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(scr.sx, scr.sy, Math.max(3, scr.r1), Math.max(3, scr.r2), scr.ang, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    });
  }
  const lp2 = easeOut(clamp(env.cue('project', 'mapping') / 0.5));
  if (lp2 > 0) {
    label(ctx, 'E W A splatting', 90, 1092, { size: 42, color: GOLD, alpha: lp2, spacing: 6 });
    text(ctx, '3D gaussian to 2D footprint', 90, 1142, { size: 36, weight: 600, family: 'body', color: '#C9C6D3', alpha: lp2 });
  }
}

function beatDepth(ctx, t, env, cam, yaw, list) {
  const ph = env.phase('depth');
  const headP = easeInOut(clamp((ph.local - 0.2) / Math.max(0.5, ph.dur - 0.2)));
  const n = list.length;
  // title
  const t1 = easeOut(clamp(env.cue('depth', 'sort') / 0.45));
  if (t1 > 0) label(ctx, 'depth sort', 90, 212, { size: 46, color: GOLD, alpha: t1, spacing: 6 });
  const t2 = easeOut(clamp(env.cue('depth', 'back') / 0.45));
  if (t2 > 0) text(ctx, 'back to front', 90, 268, { size: 40, weight: 700, family: 'display', color: '#F4F1EA', alpha: t2 });
  const t3 = easeOut(clamp(env.cue('depth', 'alpha') / 0.45));
  if (t3 > 0) text(ctx, 'then alpha composite', 90, 322, { size: 36, weight: 600, family: 'body', color: '#8A8D9C', alpha: t3 });
  // diagram: x = depth rank, y = compressed screen y
  list.forEach((s, rank) => {
    const u = rank / (n - 1);
    const x = 130 + 820 * u;
    const y = 640 + (s.sy - 640) * 0.55;
    const col = mix(DEEP, PINK, u);
    const passed = u <= headP;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s.ang);
    ctx.scale(Math.max(3, s.r1 * 0.55), Math.max(3, s.r2 * 0.55));
    ctx.globalAlpha *= passed ? 0.95 : 0.4;
    ctx.fillStyle = splatGrad(ctx, col);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (passed && headP - u < 0.06) {
      ctx.save();
      ctx.globalAlpha *= (1 - (headP - u) / 0.06) * 0.9;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 16 + (headP - u) * 200, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  });
  // compositing head
  const headX = 130 + 820 * headP;
  ctx.save();
  glow(ctx, GOLD, 18, () => {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(headX, 540);
    ctx.lineTo(headX, 770);
    ctx.stroke();
  });
  ctx.restore();
  // rail + labels
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(130, 812);
  ctx.lineTo(950, 812);
  ctx.stroke();
  ctx.restore();
  arrowHead(ctx, 950, 812, 0, 20, 'rgba(255,255,255,0.4)');
  text(ctx, 'far', 130, 862, { size: 36, weight: 700, family: 'body', color: COLDP });
  text(ctx, 'near', 950, 862, { size: 36, weight: 700, family: 'body', color: PINK, align: 'right' });
  // inset: the image building up
  const IN = { x: 740, y: 170, w: 260, h: 260 };
  frameRect(ctx, IN.x, IN.y, IN.w, IN.h, withAlpha(GOLD, 0.8));
  ctx.save();
  rr(ctx, IN.x + 4, IN.y + 4, IN.w - 8, IN.h - 8, 14);
  ctx.clip();
  list.forEach((s, rank) => {
    const u = rank / (n - 1);
    if (u > headP) return;
    const ix = IN.x + IN.w / 2 + (s.sx - 540) * 0.34;
    const iy = IN.y + IN.h / 2 + (s.sy - 640) * 0.34;
    drawSplat(ctx, { ...s, sx: ix, sy: iy }, 0.34, 1);
  });
  ctx.restore();
  label(ctx, 'the image', IN.x + IN.w / 2, IN.y + IN.h + 44, { size: 36, color: '#8A8D9C', align: 'center', spacing: 4 });
  const count = Math.floor(headP * n);
  text(ctx, `splat ${count} of ${n}`, IN.x + IN.w / 2, IN.y + IN.h + 92, { size: 36, weight: 700, family: 'mono', color: GOLD, align: 'center' });
  const op = easeOut(clamp(env.cue('depth', 'overlap') / 0.45));
  if (op > 0) text(ctx, 'overlap becomes color', 540, 1000, { size: 42, weight: 700, family: 'display', color: PINK, align: 'center', alpha: op });
}

function beatOrbit(ctx, t, env, cam, yaw, list) {
  const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw);
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  const camDir = [sy_ * cp, sp, cy_ * cp];
  for (const s of list) {
    const g = s.g;
    const shade = 0.5 + 0.5 * (g.n[0] * camDir[0] + g.n[1] * camDir[1] + g.n[2] * camDir[2]);
    const col = mix(g.col, g.colB, shade * 0.6);
    drawSplat(ctx, { ...s, col, alpha: s.alpha * (0.5 + 0.5 * shade) });
  }
  // orbit ring + camera dot
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.ellipse(540, 680, 430, 140, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  const dx = 540 + 430 * Math.sin(yaw);
  const dy = 680 + 140 * Math.cos(yaw);
  ctx.save();
  glow(ctx, GOLD, 16, () => {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(dx, dy, 13, 0, TAU);
    ctx.fill();
  });
  ctx.fillStyle = '#2A2F3A';
  rr(ctx, dx - 16, dy - 26, 32, 20, 6);
  ctx.fill();
  ctx.restore();
  const c1 = easeOut(clamp(env.cue('orbit', 'colors') / 0.5));
  if (c1 > 0) text(ctx, 'view-dependent color', 540, 215, { size: 46, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: c1 });
  const c2 = easeOut(clamp(env.cue('orbit', 'reprojects') / 0.5));
  if (c2 > 0) text(ctx, 'same splats, new projection', 540, 272, { size: 36, weight: 600, family: 'body', color: '#C9C6D3', align: 'center', alpha: c2 });
}

function beatTrain(ctx, t, env, cam, yaw, list) {
  const ph = env.phase('train');
  const trainP = easeInOut(clamp(ph.p));
  // true (unperturbed) projection for the loss
  const trueList = projectAll(t, env, cam, yaw, 0, null);
  const trueByIdx = new Map(trueList.map((s) => [s.i, s]));
  let loss = 0;
  let cnt = 0;
  for (const s of list) {
    const tr = trueByIdx.get(s.i);
    if (!tr) continue;
    loss += (s.sx - tr.sx) * (s.sx - tr.sx) + (s.sy - tr.sy) * (s.sy - tr.sy);
    cnt++;
  }
  loss = cnt ? loss / cnt : 0;
  const rmse = Math.sqrt(loss);
  const rmse0 = Math.sqrt(3000); // typical full-perturbation error, for the meter scale
  const lossFrac = clamp(rmse / rmse0);
  // target inset (crisp star)
  const TG = { x: 80, y: 200, w: 340, h: 340 };
  frameRect(ctx, TG.x, TG.y, TG.w, TG.h, withAlpha(CYAN, 0.7));
  label(ctx, 'target', TG.x + TG.w / 2, 182, { size: 36, color: '#8A8D9C', align: 'center', spacing: 6 });
  ctx.save();
  rr(ctx, TG.x + 4, TG.y + 4, TG.w - 8, TG.h - 8, 14);
  ctx.clip();
  ctx.translate(TG.x + TG.w / 2, TG.y + TG.h / 2);
  const sc = 96 / 1.5;
  ctx.scale(sc, sc);
  const grad = ctx.createLinearGradient(0, -1.5, 0, 1.5);
  grad.addColorStop(0, GOLD);
  grad.addColorStop(1, PINK);
  ctx.fillStyle = grad;
  ctx.beginPath();
  STAR.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // render inset (splats, perturbed)
  const RN = { x: 660, y: 200, w: 340, h: 340 };
  frameRect(ctx, RN.x, RN.y, RN.w, RN.h, withAlpha(PINK, 0.7));
  label(ctx, 'our render', RN.x + RN.w / 2, 182, { size: 36, color: '#8A8D9C', align: 'center', spacing: 6 });
  const rnCam = { cx: RN.x + RN.w / 2, cy: RN.y + RN.h / 2, f: 240 };
  const rnList = projectAll(t, env, rnCam, yaw, 1, null);
  ctx.save();
  rr(ctx, RN.x + 4, RN.y + 4, RN.w - 8, RN.h - 8, 14);
  ctx.clip();
  for (const s of rnList) drawSplat(ctx, s, 1, 1);
  ctx.restore();
  // loss meter
  const mP = easeOut(clamp(env.cue('train', 'error') / 0.5));
  if (mP > 0) {
    label(ctx, 'image loss', 240, 618, { size: 36, color: '#8A8D9C', alpha: mP, spacing: 4 });
    ctx.save();
    ctx.globalAlpha *= mP;
    rr(ctx, 240, 640, 600, 44, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (lossFrac > 0.01) {
      const mg = ctx.createLinearGradient(240, 0, 840, 0);
      mg.addColorStop(0, PINK);
      mg.addColorStop(1, GOLD);
      rr(ctx, 240, 640, Math.max(30, 600 * lossFrac), 44, 22);
      ctx.fillStyle = mg;
      ctx.fill();
    }
    ctx.restore();
    text(ctx, `${rmse.toFixed(1)} px`, 866, 678, { size: 40, weight: 700, family: 'mono', color: GOLD, alpha: mP });
  }
  // gradient pulses flowing back from the render into the cloud
  const flowP = clamp(env.cue('train', 'flows') / 0.4);
  if (flowP > 0) {
    for (let k = 0; k < 12; k++) {
      const u = (t * 0.45 + k / 12) % 1;
      const x = lerp(lerp(830, 700, u), lerp(700, 540, u), u);
      const y = lerp(lerp(545, 750, u), lerp(750, 900, u), u);
      ctx.save();
      ctx.globalAlpha *= flowP * (1 - u) * 0.9;
      glow(ctx, GOLD, 12, () => {
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, TAU);
        ctx.fill();
      });
      ctx.restore();
    }
    text(ctx, 'Jacobian', 620, 800, { size: 36, weight: 700, family: 'mono', color: GOLD, alpha: flowP });
  }
  // the cloud, easing from perturbed to true
  for (const s of list) drawSplat(ctx, s, 1, 1);
  const tP = easeOut(clamp(env.cue('train', 'training') / 0.5));
  if (tP > 0) text(ctx, 'training', 540, 262, { size: 44, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: tP });
  const eP = easeOut(clamp(env.cue('train', 'error') / 0.5));
  if (eP > 0) text(ctx, 'image error flows back', 540, 1122, { size: 40, weight: 700, family: 'display', color: PINK, align: 'center', alpha: eP });
}

function beatRival(ctx, t, env, cam, yaw, list) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,26,0.66)';
  ctx.fillRect(0, 0, W, 1200);
  ctx.restore();
  const ph = env.phase('rival');
  const litP = easeOut(clamp(ph.local / (ph.dur * 0.75)));
  // eye
  const ex = 250, ey = 520;
  ctx.save();
  ctx.strokeStyle = withAlpha(COLDP, 0.9);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(ex - 90, ey);
  ctx.quadraticCurveTo(ex, ey - 62, ex + 90, ey);
  ctx.quadraticCurveTo(ex, ey + 62, ex - 90, ey);
  ctx.stroke();
  ctx.fillStyle = withAlpha(COLDP, 0.85);
  ctx.beginPath();
  ctx.arc(ex, ey, 30, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0A0E1A';
  ctx.beginPath();
  ctx.arc(ex, ey, 13, 0, TAU);
  ctx.fill();
  ctx.restore();
  label(ctx, 'NeRF', ex, 418, { size: 44, color: COLDP, align: 'center', spacing: 8 });
  // rays + sample dots
  for (let r = 0; r < 7; r++) {
    const ty = 260 + r * 110;
    ctx.save();
    ctx.strokeStyle = 'rgba(140,160,200,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex + 95, ey);
    ctx.lineTo(1010, ty);
    ctx.stroke();
    ctx.restore();
    for (let k = 0; k < 9; k++) {
      const u = 0.16 + k * 0.1;
      const x = lerp(ex + 95, 1010, u);
      const y = lerp(ey, ty, u);
      const lit = (k + 1) / 9 <= litP + r * 0.015;
      ctx.save();
      if (lit) {
        glow(ctx, COLDP, 10, () => {
          ctx.fillStyle = '#C7D6F0';
          ctx.beginPath();
          ctx.arc(x, y, 7, 0, TAU);
          ctx.fill();
        });
      } else {
        ctx.globalAlpha *= 0.18;
        ctx.fillStyle = COLDP;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  // slow clock + counters, bottom left (clear of the ray fan)
  const mm = Math.floor((t * 0.15) / 60);
  const ss = (t * 0.15) % 60;
  text(ctx, `${String(mm).padStart(2, '0')}:${ss.toFixed(1).padStart(4, '0')}`, 250, 800, { size: 72, weight: 700, family: 'mono', color: COLDP, align: 'center' });
  text(ctx, 'still marching', 250, 856, { size: 36, weight: 600, family: 'body', color: '#8A8D9C', align: 'center' });
  text(ctx, '64 samples per ray', 250, 906, { size: 36, weight: 700, family: 'mono', color: COLDP, align: 'center' });
  const eP = easeOut(clamp(env.cue('rival', 'every') / 0.5));
  if (eP > 0) text(ctx, 'ask the network about every ray', 540, 1000, { size: 40, weight: 700, family: 'display', color: COLDP, align: 'center', alpha: eP });
  const sP = easeOutBack(clamp(env.cue('rival', 'slow') / 0.45));
  if (sP > 0) {
    ctx.save();
    ctx.translate(540, 1090);
    ctx.scale(sP, sP);
    text(ctx, 'SLOW', 0, 0, { size: 60, weight: 800, family: 'display', color: COLDP, align: 'center' });
    ctx.restore();
  }
}

function beatCounter(ctx, t, env, cam, yaw, list) {
  for (const s of list) drawSplat(ctx, s, 1, 0.14);
  const ph = env.phase('counter');
  const p = ph.p;
  const eP = easeOutBack(clamp(env.cue('counter', 'explicit') / 0.5));
  if (eP > 0) {
    ctx.save();
    ctx.translate(540, 225);
    ctx.scale(eP, eP);
    text(ctx, 'explicit. and fast.', 0, 0, { size: 54, weight: 800, family: 'display', color: GOLD, align: 'center' });
    ctx.restore();
  }
  // finish line
  ctx.save();
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(20,22,30,0.85)';
      ctx.fillRect(930 + c * 18, 400 + r * 26, 18, 26);
    }
  }
  ctx.restore();
  // lane 1: NeRF crawls
  const lane = (y, name, col, frac, countStr, countCol) => {
    text(ctx, name, 140, y - 45, { size: 40, weight: 800, family: 'display', color: col });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(140, y);
    ctx.lineTo(940, y);
    ctx.stroke();
    ctx.restore();
    const mx = 140 + 800 * frac;
    ctx.save();
    glow(ctx, col, 14, () => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mx, y, 17, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
    text(ctx, countStr, 140, y + 62, { size: 36, weight: 700, family: 'mono', color: countCol });
  };
  const nerfFrac = 0.05 + 0.1 * easeOut(p);
  lane(460, 'NeRF', COLDP, nerfFrac, `rays sampled ${commas(Math.floor(p * 1800))}`, COLDP);
  const splatFrac = easeOut(clamp(p * 1.5));
  lane(720, 'splats', GOLD, splatFrac, `splats drawn ${commas(Math.floor(splatFrac * 2100000))}`, GOLD);
  // finish burst + tag
  const fastT = Math.max(0, env.cue('counter', 'fast'));
  if (splatFrac > 0.98) {
    burstParticles(ctx, 930, 720, fastT, 1);
    const tagP = easeOutBack(clamp(fastT / 0.4));
    if (tagP > 0) {
      ctx.save();
      ctx.translate(930, 880);
      ctx.scale(tagP, tagP);
      text(ctx, 'real time', 0, 0, { size: 46, weight: 800, family: 'display', color: GOLD, align: 'right' });
      ctx.restore();
    }
  }
}

function beatLock(ctx, t, env, cam, yaw, list) {
  for (const s of list) drawSplat(ctx, s, 1, 1);
  drawCannon(ctx, 677, 1045, 0.9, 0);
  const trickT = Math.max(0, env.cue('lock', 'trick'));
  burstParticles(ctx, MUZZLE.x, MUZZLE.y - 20, trickT, 1);
  const rise = (needle, str, y, size, col, weight = 800, family = 'display') => {
    const p = easeOut(clamp(env.cue('lock', needle) / 0.55));
    if (p <= 0) return;
    text(ctx, str, 540, y + (1 - p) * 34, { size, weight, family, color: col, align: 'center', alpha: p });
  };
  rise('rays', 'NO RAYS MARCHED', 245, 60, '#F4F1EA');
  rise('splats', 'just splats, sorted and blended', 330, 46, GOLD, 700);
  rise('trick', '3D gaussian splatting', 400, 36, '#8A8D9C', 700, 'mono');
}

// ── main ─────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 116,
  accent: 'pink',
  backdrop: false,
  draw(ctx, t, env) {
    drawSky(ctx, t);
    const cam = camAt(env);
    const yaw = yawAt(t, env);
    const key = env.current.key;
    const perturb = env.reached('train') ? 1 : 0;
    const list = projectAll(t, env, cam, yaw, perturb, null);
    switch (key) {
      case 'hook': beatHook(ctx, t, env, cam, yaw, list); break;
      case 'primitive': beatPrimitive(ctx, t, env, cam, yaw, list); break;
      case 'anatomy': beatAnatomy(ctx, t, env, cam, yaw, list); break;
      case 'project': beatProject(ctx, t, env, cam, yaw, list); break;
      case 'depth': beatDepth(ctx, t, env, cam, yaw, list); break;
      case 'orbit': beatOrbit(ctx, t, env, cam, yaw, list); break;
      case 'train': beatTrain(ctx, t, env, cam, yaw, list); break;
      case 'rival': beatRival(ctx, t, env, cam, yaw, list); break;
      case 'counter': beatCounter(ctx, t, env, cam, yaw, list); break;
      default: beatLock(ctx, t, env, cam, yaw, list); break;
    }
    grain(ctx, t, 0.05);
    vignette(ctx, 0.55);
  },
});
