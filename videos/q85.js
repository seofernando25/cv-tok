// Q85 · "The Line Between Two Stars" — format: night-sky. Epipolar geometry in a drifting 3D night scene.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, grain, vignette, glow } from '../lib/kit.js';

const SERIF = "Georgia, 'Times New Roman', serif";
const MONO = "Menlo, 'SF Mono', 'Courier New', monospace";
const ICE = '#DCE8FF', STAR = '#FFF3C4', IND = '#8FA2FF', TEAL = '#6FE3D0', ROSE = '#FF8FB1';
const CX = W / 2;

// ── 3D ─────────────────────────────────────────────────────────────────────
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const YAW = 48 * Math.PI / 180;
const C1 = [-1.5, 0, 0], C2 = [1.5, 0, 0];
const X0 = [0.4, 0.7, 2.0];
const cams = [C1, C2].map((C, i) => {
  const sg = i === 0 ? 1 : -1;
  const d = [sg * Math.sin(YAW), 0, Math.cos(YAW)];
  const r = [Math.cos(YAW), 0, -sg * Math.sin(YAW)];
  const u = [0, 1, 0];
  return { C, d, r, u, col: i === 0 ? IND : TEAL };
});
const HW = 1.1, HH = 0.8;
const corners = (c) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => add(add(add(c.C, c.d), mul(c.r, a * HW)), mul(c.u, b * HH)));
function imgPt(c, X) { const v = sub(X, c.C); const l = 1 / dot(v, c.d); return add(c.C, mul(v, l)); }
function epiSeg(c, n) {
  const q = corners(c), out = [];
  for (let i = 0; i < 4; i++) {
    const A = q[i], B = q[(i + 1) % 4];
    const a = dot(n, sub(A, C1)), b = dot(n, sub(B, C1));
    if ((a < 0) !== (b < 0)) out.push(add(A, mul(sub(B, A), a / (a - b))));
  }
  return out.length >= 2 ? out : null;
}
function epipole(c, other) { const v = sub(other, c.C); return add(c.C, mul(v, 1 / dot(v, c.d))); }

function makeView(t, cy, sc) {
  const yaw = 0.30 * Math.sin(t * 0.16) + 0.1;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  return (p) => {
    const x = p[0], z = p[2] - 1.0;
    const xr = x * cs + z * sn, zr = -x * sn + z * cs + 6.2;
    const s = 1000 * sc / zr;
    return [CX + xr * s, cy - p[1] * s, s, zr];
  };
}

// ── backdrop ─────────────────────────────────────────────────────────────────
const stars = (() => { const r = rng(7); return Array.from({ length: 190 }, () => ({ x: r() * W, y: r() * 1250, s: 1 + r() * 2.6, p: r() * 6, k: 0.1 + r() * 0.5 })); })();
function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#04061a'); g.addColorStop(0.55, '#0a1030'); g.addColorStop(0.85, '#1a1a45'); g.addColorStop(1, '#05060f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // milky band
  ctx.save(); ctx.translate(CX, 500); ctx.rotate(-0.5);
  const mg = ctx.createLinearGradient(0, -260, 0, 260);
  mg.addColorStop(0, 'rgba(120,130,255,0)'); mg.addColorStop(0.5, 'rgba(150,150,255,0.11)'); mg.addColorStop(1, 'rgba(120,130,255,0)');
  ctx.fillStyle = mg; ctx.fillRect(-900, -260, 1800, 520); ctx.restore();
  stars.forEach((s) => {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(t * 0.8 + s.p));
    const x = ((s.x - t * 3 * s.k) % W + W) % W;
    ctx.fillStyle = `rgba(230,238,255,${a})`; ctx.fillRect(x, s.y, s.s, s.s);
  });
}
function hill(ctx, x, y, w, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y + 120, w, 170, 0, Math.PI, 0); ctx.lineTo(x + w, y + 400); ctx.lineTo(x - w, y + 400); ctx.fill();
}
function person(ctx, x, y, face, scale, tip) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = '#02030a';
  ctx.beginPath(); ctx.arc(0, -108, 18, 0, 7); ctx.fill();
  rr(ctx, -20, -90, 40, 90, 14); ctx.fill();
  ctx.strokeStyle = '#02030a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(tip[0] ? tip[0] : face * 30, -100 + (tip[1] || -30)); ctx.stroke();
  ctx.restore();
}

// ── the scene ────────────────────────────────────────────────────────────────
function line3(ctx, P, a, b, col, w, al = 1, blur = 0) {
  const pa = P(a), pb = P(b);
  ctx.save(); ctx.globalAlpha *= al; ctx.strokeStyle = col; ctx.lineWidth = w;
  if (blur) { ctx.shadowColor = col; ctx.shadowBlur = blur; }
  ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke(); ctx.restore();
}
function dot3(ctx, P, p, col, r, al = 1) {
  const q = P(p);
  glow(ctx, col, r * 3, () => { ctx.save(); ctx.globalAlpha *= al; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fill(); ctx.restore(); });
}
function star4(ctx, x, y, r, col, al) {
  ctx.save(); ctx.globalAlpha *= al; ctx.strokeStyle = col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); ctx.restore();
}

function scene(ctx, t, o) {
  const P = makeView(t, o.cy, o.sc || 1);
  const n = cross(sub(C2, C1), sub(X0, C1));
  const A = o.plane || 0, L = o.lines || 0, E = o.epi || 0, I = o.img === undefined ? 1 : o.img;
  // hills + astronomers
  const b1 = P([C1[0], -0.9, C1[2]]), b2 = P([C2[0], -0.9, C2[2]]);
  hill(ctx, b1[0], b1[1], 330, '#06081a'); hill(ctx, b2[0], b2[1], 330, '#05071a');
  const h1 = P([C1[0], -0.35, C1[2]]), h2 = P([C2[0], -0.35, C2[2]]);
  const tp1 = P(add(C1, mul(cams[0].d, 0.5))), tp2 = P(add(C2, mul(cams[1].d, 0.5)));
  person(ctx, h1[0], h1[1] + 60, 1, 0.85 * (o.sc || 1), [tp1[0] - h1[0], 0]);
  person(ctx, h2[0], h2[1] + 60, -1, 0.85 * (o.sc || 1), [tp2[0] - h2[0], 0]);
  // image quads
  cams.forEach((c, i) => {
    const q = corners(c).map(P);
    ctx.save(); ctx.globalAlpha *= I;
    ctx.beginPath(); q.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    ctx.fillStyle = i ? 'rgba(111,227,208,0.10)' : 'rgba(143,162,255,0.11)'; ctx.fill();
    ctx.strokeStyle = c.col; ctx.lineWidth = 3.5; ctx.shadowColor = c.col; ctx.shadowBlur = 14; ctx.stroke();
    ctx.restore();
  });
  // plane sheet
  if (A > 0) {
    const Xe1 = add(C1, mul(sub(X0, C1), 1.35)), Xe2 = add(C2, mul(sub(X0, C2), 1.35));
    const q = [C1, C2, Xe2, Xe1].map(P);
    const sh = 0.5 + 0.5 * Math.sin(t * 2.4);
    ctx.save(); ctx.globalAlpha *= A;
    const g = ctx.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]);
    g.addColorStop(0, `rgba(143,162,255,${0.10 + 0.10 * sh})`); g.addColorStop(0.5, `rgba(180,140,255,${0.22 + 0.10 * (1 - sh)})`); g.addColorStop(1, `rgba(111,227,208,${0.12 + 0.12 * sh})`);
    ctx.fillStyle = g; ctx.beginPath(); q.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(200,200,255,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    // shimmer threads
    for (let k = 1; k < 6; k++) {
      const f = k / 6, a = P(add(C1, mul(sub(Xe1, C1), f))), b = P(add(C2, mul(sub(Xe2, C2), f)));
      ctx.strokeStyle = `rgba(220,225,255,${0.10 + 0.14 * Math.abs(Math.sin(t * 1.6 + k))})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
  }
  // rays + baseline (constellation lines)
  line3(ctx, P, C1, C2, 'rgba(220,232,255,0.55)', 2.5, o.base === undefined ? 1 : o.base);
  line3(ctx, P, C1, X0, 'rgba(255,243,196,0.7)', 2.5, L); line3(ctx, P, C2, X0, 'rgba(255,243,196,0.7)', 2.5, L);
  // epipolar lines and image points
  cams.forEach((c, i) => {
    const seg = epiSeg(c, n);
    if (seg && E > 0) line3(ctx, P, seg[0], seg[1], ROSE, 5, E, 18);
    const ip = P(imgPt(c, X0));
    ctx.save(); ctx.globalAlpha *= I; glow(ctx, STAR, 22, () => { ctx.fillStyle = STAR; ctx.beginPath(); ctx.arc(ip[0], ip[1], 8, 0, 7); ctx.fill(); }); ctx.restore();
    if (o.epipoles) {
      const ep = P(epipole(c, i ? C1 : C2)); const k = o.epipoles;
      ctx.save(); ctx.globalAlpha *= k; glow(ctx, '#fff', 36, () => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ep[0], ep[1], 9 + 3 * Math.sin(t * 4), 0, 7); ctx.fill(); }); ctx.restore();
    }
  });
  // second star on the ray (caveat)
  const Xb = add(C1, mul(sub(X0, C1), 1.6));
  if (o.decoy) {
    const k = o.decoy;
    dot3(ctx, P, Xb, ROSE, 9, k);
    const pd = P(imgPt(cams[1], Xb)); ctx.save(); ctx.globalAlpha *= k; glow(ctx, ROSE, 18, () => { ctx.fillStyle = ROSE; ctx.beginPath(); ctx.arc(pd[0], pd[1], 8, 0, 7); ctx.fill(); }); ctx.restore();
    line3(ctx, P, X0, Xb, 'rgba(255,143,177,0.5)', 2, k);
  }
  // sweep marker along epipolar line in image 2
  if (o.sweep) {
    const seg = epiSeg(cams[1], n);
    if (seg) { const u = 0.5 + 0.5 * Math.sin(t * 1.7); const p = P(add(seg[0], mul(sub(seg[1], seg[0]), u))); star4(ctx, p[0], p[1], 22, '#fff', o.sweep); }
  }
  // the star itself
  dot3(ctx, P, X0, STAR, 13 + 2 * Math.sin(t * 3));
  star4(ctx, P(X0)[0], P(X0)[1], 34 + 4 * Math.sin(t * 3), STAR, 0.7);
  const l1 = P(C1), l2 = P(C2);
  text(ctx, 'C1', l1[0] - 10, l1[1] + 8, { size: 38, weight: 700, family: SERIF, color: ICE, align: 'right', alpha: (o.lab || 0) });
  text(ctx, 'C2', l2[0] + 10, l2[1] + 8, { size: 38, weight: 700, family: SERIF, color: ICE, align: 'left', alpha: (o.lab || 0) });
  return P;
}

const big = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 96, weight: 700, family: SERIF, color: ICE, align: 'center', ...o });
const mono = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 56, weight: 700, family: MONO, color: ICE, align: 'left', ...o });

// ── derivation panel ────────────────────────────────────────────────────────
const ROWS = {
  d1: [['X2 = R X1 + t', null, ICE], ['t × X2 = t × R X1', 'cross', STAR]],
  d2: [['X2 · (t × X2) = 0', 'dot', ICE], ['X2 · (t × R X1) = 0', 'swap', STAR]],
  d3: [['X2^T [t]x R X1 = 0', 'transpose', STAR]],
  d4: [['x2^T [t]x R x1 = 0', 'drops', ICE], ['E = [t]x R', 'times', TEAL]],
};
const NOTE = { d1: ['rotate, then shift', 't × t = 0'], d2: ['perpendicular to itself', 'swap the right side in'], d3: ['cross product as a matrix', ''], d4: ['depth is only a scale', ''] };
function derivation(ctx, t, env, key) {
  const rows = ROWS[key]; if (!rows) return;
  const baseY = 900;
  rows.forEach(([str, cue, col], i) => {
    const a = cue ? clamp((env.cue(key, cue) + 0.2) / 0.6) : clamp(env.phase(key).local / 0.5);
    const y = baseY + i * 120;
    const x = 120;
    ctx.save(); ctx.globalAlpha *= a;
    // constellation star + link
    glow(ctx, col, 18, () => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(60, y - 18, 9, 0, 7); ctx.fill(); });
    if (i > 0) { ctx.strokeStyle = 'rgba(220,232,255,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(60, y - 18 - 120 + 9); ctx.lineTo(60, y - 18 - 9); ctx.stroke(); }
    ctx.restore();
    const chars = Math.ceil(str.length * clamp(a * 1.1));
    glow(ctx, col, 14, () => mono(ctx, str.slice(0, chars), x, y, { color: col, size: 58 }));
  });
  const nt = NOTE[key];
  if (nt && nt[0]) text(ctx, nt[0], 120, 1150, { size: 38, weight: 400, family: SERIF, color: IND, style: 'italic', align: 'left', alpha: clamp(env.phase(key).local / 1.2) });
}

// ── shots ────────────────────────────────────────────────────────────────────
function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOut(clamp(ph.local / 1.2));
  scene(ctx, t, { cy: 480, base: 0, img: 0, lines: k });
  big(ctx, 'ONE STAR.', CX, 900, { alpha: clamp((ph.local - 0.3) / 0.7), size: 110 });
  text(ctx, 'two telescopes.', CX, 1000, { size: 72, weight: 400, family: SERIF, color: IND, align: 'center', style: 'italic', alpha: clamp((ph.local - 1.0) / 0.7) });
  text(ctx, 'one line.', CX, 1100, { size: 72, weight: 400, family: SERIF, color: ROSE, align: 'center', style: 'italic', alpha: clamp((ph.local - 2.0) / 0.7) });
}
function shotObservers(ctx, t, env) {
  const ph = env.phase('observers');
  scene(ctx, t, { cy: 480, lines: 1, img: clamp(ph.local / 0.8), lab: clamp(ph.local / 1.0) });
  const a = clamp((env.cue('observers', 'different') + 0.2) / 0.7);
  big(ctx, 'two views', CX, 940, { size: 100, alpha: a });
  text(ctx, 'one star, two places', CX, 1040, { size: 56, weight: 400, family: SERIF, color: STAR, align: 'center', style: 'italic', alpha: a });
}
function shotPlane(ctx, t, env) {
  const ph = env.phase('plane');
  const A = easeOut(clamp(ph.local / 1.4));
  const E = clamp((env.cue('plane', 'slices') + 0.2) / 0.8);
  scene(ctx, t, { cy: 480, lines: 1, plane: A, epi: E, lab: 1 });
  big(ctx, 'EPIPOLAR PLANE', CX, 930, { size: 78, color: IND, alpha: A, letterSpacing: 4 });
  text(ctx, 'C1 + C2 + X', CX, 1020, { size: 60, weight: 400, family: MONO, color: ICE, align: 'center', alpha: A });
  text(ctx, 'cuts each image in a line', CX, 1100, { size: 52, weight: 400, family: SERIF, color: ROSE, align: 'center', style: 'italic', alpha: E });
}
function shotSearch(ctx, t, env) {
  const ph = env.phase('search');
  const L = clamp((env.cue('search', 'along') + 0.1) / 0.7);
  scene(ctx, t, { cy: 480, lines: 1, plane: 0.7, epi: 1, sweep: L, lab: 1 });
  const k = 1 - L;
  text(ctx, '2D  search', CX, 920, { size: 100, weight: 700, family: SERIF, color: ICE, align: 'center', alpha: 0.2 + 0.8 * k });
  text(ctx, '1D  search', CX, 1050, { size: 120, weight: 700, family: SERIF, color: ROSE, align: 'center', alpha: easeOut(L) });
  void ph;
}
function shotEpipoles(ctx, t, env) {
  const ph = env.phase('epipoles');
  const k = clamp((env.cue('epipoles', 'glowing') + 0.2) / 0.8);
  scene(ctx, t, { cy: 480, lines: 0.6, plane: 0.5, epi: 1, epipoles: k, base: 1, lab: 1 });
  big(ctx, 'EPIPOLE', CX, 940, { size: 110, alpha: k, letterSpacing: 6 });
  text(ctx, 'every epipolar line passes through it', CX, 1040, { size: 44, weight: 400, family: SERIF, color: IND, align: 'center', style: 'italic', alpha: clamp((env.cue('epipoles', 'every') + 0.1) / 0.6) });
  void ph;
}
function derivShot(key) {
  return (ctx, t, env) => {
    scene(ctx, t, { cy: 400, sc: 0.8, lines: 1, plane: 0.45, epi: 0.8, epipoles: 0.6, lab: 1 });
    derivation(ctx, t, env, key);
  };
}
function shotF(ctx, t, env) {
  const ph = env.phase('fmat');
  scene(ctx, t, { cy: 400, sc: 0.8, lines: 1, plane: 0.3, epi: 1, sweep: 0.8, lab: 1 });
  const a = clamp(ph.local / 0.6), b = clamp((env.cue('fmat', 'plus') + 0.3) / 0.7);
  glow(ctx, TEAL, 16, () => mono(ctx, 'l2 = F x1', 120, 920, { color: TEAL, size: 78, alpha: a }));
  glow(ctx, ROSE, 16, () => mono(ctx, 'a u + b v + c = 0', 120, 1030, { color: ROSE, size: 64, alpha: b }));
}
function shotCaveat(ctx, t, env) {
  const ph = env.phase('caveat');
  const k = clamp((env.cue('caveat', 'point') + 0.2) / 0.7);
  scene(ctx, t, { cy: 440, sc: 0.9, lines: 1, plane: 0.4, epi: 1, decoy: k, lab: 1 });
  const a = clamp((env.cue('caveat', 'necessary') + 0.2) / 0.6), b = clamp((env.cue('caveat', 'sufficient') + 0.2) / 0.6);
  big(ctx, 'NECESSARY', CX, 930, { size: 100, color: TEAL, alpha: a });
  big(ctx, 'not sufficient', CX, 1040, { size: 80, color: ROSE, alpha: b, style: 'italic', weight: 400 });
  void ph;
}
function shotUses(ctx, t, env) {
  const ph = env.phase('uses');
  scene(ctx, t, { cy: 440, sc: 0.9, lines: 0.8, plane: 0.3, epi: 1, sweep: 0.9, lab: 0 });
  const a = clamp((env.cue('uses', 'stereo') + 0.2) / 0.6), b = clamp((env.cue('uses', 'colmap') + 0.4) / 0.6);
  big(ctx, 'stereo matching', CX, 930, { size: 84, color: ICE, alpha: a });
  big(ctx, 'COLMAP · SfM', CX, 1050, { size: 84, color: STAR, alpha: b });
  void ph;
}
function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  scene(ctx, t, { cy: 440, sc: 0.9, lines: 0.6, plane: 0.6, epi: 1, sweep: 0.8, epipoles: 0.6, lab: 0 });
  const a = clamp(ph.local / 0.7), b = clamp((env.cue('lock', 'across') + 0.2) / 0.6);
  big(ctx, 'LOOK ALONG', CX, 930, { size: 112, alpha: a, letterSpacing: 4 });
  big(ctx, 'THE LINE.', CX, 1050, { size: 112, color: ROSE, alpha: a, letterSpacing: 4 });
  text(ctx, 'not across the sky.', CX, 1130, { size: 52, weight: 400, family: SERIF, color: IND, align: 'center', style: 'italic', alpha: b });
}

const SHOTS = { hook: shotHook, observers: shotObservers, plane: shotPlane, search: shotSearch, epipoles: shotEpipoles, d1: derivShot('d1'), d2: derivShot('d2'), d3: derivShot('d3'), d4: derivShot('d4'), fmat: shotF, caveat: shotCaveat, uses: shotUses, lock: shotLock };

export default defineVideo({
  id: 85,
  accent: 'indigo',
  posterBeat: 'plane',
  backdrop: false,
  draw(ctx, t, env) {
    sky(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.8);
    grain(ctx, t, 0.04);
  },
});
