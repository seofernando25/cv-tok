// Q88 · "The Beams Never Meet" — format: laser-tag. Blacklight arena in real perspective; closest-approach and DLT/SVD are computed live.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, glow, vignette, grain,
} from '../lib/kit.js';

const PUR = '#b36bff', BLU = '#5b7bff', LIME = '#c6ff3d', HOT = '#ff4de8', LAV = '#d9c2ff';
const CAM = { x: 0, y: 4.2, z: -6.5, pitch: 0.38, f: 1300, cx: 540, cy: 520 };

function proj(x, y, z) {
  const dx = x - CAM.x, dy = y - CAM.y, dz = z - CAM.z;
  const c = Math.cos(CAM.pitch), s = Math.sin(CAM.pitch);
  const yc = dy * c + dz * s, zc = -dy * s + dz * c;
  const k = CAM.f / Math.max(0.2, zc);
  return [CAM.cx + dx * k, CAM.cy - yc * k, k];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

const TARGET = [0.1, 1.3, 6];

/** Two noisy rays aimed at TARGET from players at x = -b and +b. */
function rays(b, t) {
  const P1 = [-b, 1, 0], P2 = [b, 1, 0];
  const n1 = [-0.03 + 0.004 * Math.sin(t * 2.1), 0.08 + 0.004 * Math.cos(t * 1.7), 0];
  const n2 = [0.04 + 0.004 * Math.cos(t * 1.9), -0.07 + 0.004 * Math.sin(t * 2.3), 0];
  const d1 = norm(add(sub(TARGET, P1), n1, 7));
  const d2 = norm(add(sub(TARGET, P2), n2, 7));
  const w0 = sub(P1, P2);
  const bb = dot(d1, d2), d = dot(d1, w0), e = dot(d2, w0);
  const den = 1 - bb * bb;
  let s = den < 1e-6 ? 40 : (bb * e - d) / den;
  let u = den < 1e-6 ? 40 : (e - bb * d) / den;
  s = clamp(s, 0, 40); u = clamp(u, 0, 40);
  const Q1 = add(P1, d1, s), Q2 = add(P2, d2, u);
  const M = [(Q1[0] + Q2[0]) / 2, (Q1[1] + Q2[1]) / 2, (Q1[2] + Q2[2]) / 2];
  return { P1, P2, d1, d2, Q1, Q2, M, gap: Math.hypot(...sub(Q1, Q2)), den };
}

function arena(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0318'); g.addColorStop(0.5, '#10042a'); g.addColorStop(1, '#05020c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // floor grid
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 140, W, 720); ctx.clip();
  ctx.lineWidth = 2;
  for (let z = -3; z <= 18; z += 1.5) {
    const a = proj(-7, 0, z), b2 = proj(7, 0, z);
    ctx.strokeStyle = `rgba(190,150,255,${0.08 + 0.2 * clamp(1 - z / 20)})`;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
  }
  for (let x = -7; x <= 7; x += 1.5) {
    const a = proj(x, 0, -3), b2 = proj(x, 0, 18);
    ctx.strokeStyle = 'rgba(190,150,255,0.2)';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
  }
  // glowing UV-reactive arena markings
  ctx.strokeStyle = LIME + '99'; ctx.lineWidth = 4; ctx.shadowColor = LIME; ctx.shadowBlur = 14;
  [[-4.5, 4], [4.5, 4]].forEach(([x, z]) => { const a = proj(x - 0.9, 0, z), b2 = proj(x + 0.9, 0, z + 0.9); ctx.strokeRect(Math.min(a[0], b2[0]), Math.min(a[1], b2[1]), Math.abs(b2[0] - a[0]), Math.abs(b2[1] - a[1])); });
  ctx.restore();
  // haze
  const r = rng(17);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = 200 + ((r() * 700 + t * (6 + 8 * r())) % 700), rad = 60 + r() * 130;
    const hg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    hg.addColorStop(0, 'rgba(150,90,255,0.07)'); hg.addColorStop(1, 'rgba(150,90,255,0)');
    ctx.fillStyle = hg; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.restore();
}

function player(ctx, x, colour, t, name) {
  const f = proj(x, 0, 0), h = proj(x, 1.55, 0), hd = proj(x, 1.82, 0);
  const wdt = 0.28 * f[2];
  ctx.save();
  ctx.shadowColor = colour; ctx.shadowBlur = 24;
  ctx.fillStyle = '#05020c';
  ctx.strokeStyle = colour; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(f[0] - wdt * 0.8, f[1]); ctx.lineTo(f[0] - wdt, h[1] + 16); ctx.quadraticCurveTo(f[0], h[1] - 20, f[0] + wdt, h[1] + 16); ctx.lineTo(f[0] + wdt * 0.8, f[1]); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(hd[0], hd[1] + 12, wdt * 0.5, 0, 6.3); ctx.fill(); ctx.stroke();
  ctx.restore();
  // chest vest glow
  const c = proj(x, 1.25, 0);
  glow(ctx, colour, 20, () => { ctx.beginPath(); ctx.arc(c[0], c[1], 12, 0, 6.3); ctx.fillStyle = colour; ctx.fill(); });
  label(ctx, name, f[0], f[1] + 52, { align: 'center', color: colour, size: 28, spacing: 4 });
}

function beam(ctx, P, d, len, colour, p) {
  const a = proj(...P), b2 = proj(...add(P, d, len * p));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  [[34, 0.1], [16, 0.22], [6, 0.9]].forEach(([w, al]) => { ctx.strokeStyle = colour; ctx.globalAlpha = al; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); });
  ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
  ctx.restore();
}

const step = (c, d = 0.3) => easeOut(clamp(c / d));


function loupe(ctx, R, alpha, t) {
  const Zm = 1.5, lx = 820, ly = 330, r = 140;
  const m = proj(...R.M);
  const seg = (P, d, s0) => [proj(...add(P, d, s0 - 2.2)), proj(...add(P, d, s0 + 2.2))];
  const s1 = dot(sub(R.Q1, R.P1), R.d1), s2 = dot(sub(R.Q2, R.P2), R.d2);
  const A = seg(R.P1, R.d1, s1), B = seg(R.P2, R.d2, s2);
  const q1 = proj(...R.Q1), q2 = proj(...R.Q2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(lx, ly, r, 0, 6.3); ctx.fillStyle = '#07021a'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.translate(lx, ly); ctx.scale(Zm, Zm); ctx.translate(-m[0], -m[1]);
  ctx.lineCap = 'round';
  [[A, PUR], [B, BLU]].forEach(([sg, c]) => { ctx.strokeStyle = c; ctx.lineWidth = 9 / Zm; ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(sg[0][0], sg[0][1]); ctx.lineTo(sg[1][0], sg[1][1]); ctx.stroke(); });
  ctx.shadowColor = LIME; ctx.shadowBlur = 16; ctx.strokeStyle = LIME; ctx.lineWidth = 9 / Zm;
  ctx.beginPath(); ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.stroke();
  ctx.fillStyle = '#fff'; [q1, q2].forEach((q) => { ctx.beginPath(); ctx.arc(q[0], q[1], 8 / Zm, 0, 6.3); ctx.fill(); });
  ctx.restore();
  ctx.lineWidth = 6; ctx.strokeStyle = LIME; ctx.shadowColor = LIME; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(lx, ly, r, 0, 6.3); ctx.stroke();
  ctx.restore();
  label(ctx, 'zoom x1.5', lx, ly + r + 36, { align: 'center', size: 26, color: LIME, spacing: 4, alpha });
}

// ── bottom monitor (y 885–1195) ───────────────────────────────────────────────

function monitor(ctx, title, col) {
  rr(ctx, 60, 885, W - 120, 315, 26); ctx.fillStyle = 'rgba(10,4,26,0.92)'; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
  label(ctx, title, 92, 930, { size: 26, color: col, spacing: 5 });
}

const ROWS = ['u p3 - p1', 'v p3 - p2', "u' p3' - p1'", "v' p3' - p2'"];
function matrixA(ctx, x, y, env, key, glowK) {
  const cell = 70;
  ROWS.forEach((rname, i) => {
    const k = key === 'equations' ? step(env.cue('equations', ['each', 'two', 'four', 'matrix'][i]) - 0.0, 0.3) : 1;
    ctx.save(); ctx.globalAlpha = clamp(k);
    for (let c = 0; c < 4; c++) {
      rr(ctx, x + c * (cell + 8), y + i * (cell * 0.72 + 8), cell, cell * 0.72, 10);
      ctx.fillStyle = `rgba(179,107,255,${0.18 + 0.12 * ((i + c) % 3)})`; ctx.fill();
      ctx.strokeStyle = glowK > 0 ? LIME : PUR; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    text(ctx, rname, x + 4 * (cell + 8) + 14, y + i * (cell * 0.72 + 8) + 38, { size: 30, weight: 700, family: 'mono', color: LAV, alpha: clamp(k) });
  });
  text(ctx, 'A', x - 38, y + 118, { size: 90, weight: 800, family: 'display', color: LIME });
  text(ctx, 'X = 0', x + 4 * (cell + 8) + 14, y + 4 * (cell * 0.72 + 8) + 40, { size: 42, weight: 800, family: 'mono', color: LIME, alpha: key === 'equations' ? step(env.cue('equations', 'equals'), 0.3) : 1 });
}

function svdBars(ctx, x, y, env) {
  const sig = [1, 0.62, 0.31, 0.04];
  const names = ['s1', 's2', 's3', 's4'];
  const cue = env.cue('svd', 'smallest');
  sig.forEach((v, i) => {
    const k = step(env.cue('svd', 'svd') - i * 0.12, 0.5);
    const bx = x + i * 90, bh = 190 * v * k;
    const hot = i === 3;
    const glowK = hot ? clamp(cue / 0.4) : 0;
    ctx.save();
    ctx.fillStyle = hot ? LIME : 'rgba(179,107,255,0.8)';
    if (hot) { ctx.shadowColor = LIME; ctx.shadowBlur = 26 * glowK; }
    rr(ctx, bx, y + 190 - bh, 56, Math.max(8, bh), 10); ctx.fill();
    ctx.restore();
    text(ctx, 'σ' + (i + 1), bx + 28, y + 232, { size: 34, weight: 800, family: 'mono', color: hot ? LIME : LAV, align: 'center' });
  });
  const f = clamp(env.cue('svd', 'fourth') / 0.4);
  if (f > 0) text(ctx, 'X = v4 / v4[4]', x - 10, y - 14, { size: 36, weight: 800, family: 'mono', color: LIME, alpha: f });
}

export default defineVideo({
  id: 88,
  accent: 'violet',
  posterBeat: 'bridge',
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    // half-baseline: shrinks in the parallel beat, recovers for the final line
    let b = 1.6;
    if (k === 'parallel') b = lerp(1.6, 0.14, easeInOut(clamp(env.phase('parallel').local / 3.2)));
    if (k === 'lock') b = lerp(0.14, 1.6, easeInOut(clamp(env.phase('lock').local / 1.2)));
    const R = rays(b, t);
    arena(ctx, t);
    // far target
    const tp = proj(...TARGET);
    const tA = env.key === 'hook' ? step(env.phase('hook').local, 0.8) : 1;
    ctx.save();
    ctx.globalAlpha = tA;
    glow(ctx, '#fff', 30, () => { ctx.beginPath(); ctx.arc(tp[0], tp[1], 14, 0, 6.3); ctx.fillStyle = '#fff'; ctx.fill(); });
    ctx.strokeStyle = HOT; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(tp[0], tp[1], 30 + 4 * Math.sin(t * 4), 0, 6.3); ctx.stroke();
    ctx.restore();
    const grow = k === 'hook' ? easeOut(clamp((env.phase('hook').local - 0.3) / 1.0)) : 1;
    beam(ctx, R.P1, R.d1, 12.5, PUR, grow);
    beam(ctx, R.P2, R.d2, 12.5, BLU, grow);
    player(ctx, -b, PUR, t, 'P1');
    player(ctx, b, BLU, t, 'P2');
    // closest-approach bridge and best-fit point
    const showBridge = ['bridge', 'equations', 'svd', 'parallel', 'lock'].includes(k) || (k === 'miss' && env.cue('miss', 'slip') > 0);
    if (showBridge) {
      const bp = k === 'bridge' ? step(env.cue('bridge', 'point') + 0.5, 0.5) : (k === 'miss' ? step(env.cue('miss', 'slip'), 0.4) : 1);
      const a = proj(...R.Q1), c = proj(...R.Q2), m = proj(...R.M);
      ctx.save(); ctx.globalAlpha = clamp(bp);
      glow(ctx, LIME, 26, () => { ctx.strokeStyle = LIME; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); });
      [a, c].forEach((q) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, 6.3); ctx.fill(); });
      const fit = k === 'bridge' || k === 'equations' || k === 'svd' || k === 'lock';
      if (fit) {
        const rr0 = 22 + 5 * Math.sin(t * 5);
        glow(ctx, LIME, 28, () => { ctx.beginPath(); ctx.arc(m[0], m[1], rr0, 0, 6.3); ctx.strokeStyle = LIME; ctx.lineWidth = 5; ctx.stroke(); ctx.beginPath(); ctx.arc(m[0], m[1], 7, 0, 6.3); ctx.fillStyle = LIME; ctx.fill(); });
        if (k === 'bridge') label(ctx, 'best fit', m[0] - 44, m[1] - 24, { align: 'right', size: 30, color: LIME, spacing: 3, alpha: clamp(env.cue('bridge', 'fits') / 0.4) });
      }
      ctx.restore();
      loupe(ctx, R, clamp(bp), t);
    }
    if (k === 'miss') label(ctx, 'rays are skew: they miss', W / 2, 190, { align: 'center', color: HOT, size: 32, spacing: 4, alpha: step(env.cue('miss', 'noise'), 0.4) });
    if (k === 'hook') label(ctx, 'BLACKLIGHT ARENA · 3D', W / 2, 190, { align: 'center', color: LAV, size: 30, spacing: 8, alpha: step(env.phase('hook').local, 0.4) });

    // monitor
    if (k === 'hook' || k === 'miss' || k === 'bridge') {
      monitor(ctx, 'referee monitor', LIME);
      const gp = k === 'hook' ? 0 : step(env.cue(k, k === 'miss' ? 'slip' : 'point') + (k === 'bridge' ? 0.6 : 0), 0.5);
      text(ctx, 'GAP', 110, 1110, { size: 56, weight: 800, family: 'mono', color: LAV });
      glow(ctx, LIME, 20, () => text(ctx, `${(R.gap * gp).toFixed(2)} m`, 300, 1110, { size: 110, weight: 800, family: 'mono', color: LIME }));
      label(ctx, 'shortest distance between the beams', 110, 1160, { size: 28, color: 'rgba(255,255,255,0.65)', spacing: 2 });
    }
    if (k === 'equations') { monitor(ctx, 'direct linear transform', PUR); matrixA(ctx, 150, 950, env, k, 0); }
    if (k === 'svd') { monitor(ctx, 'svd of A', LIME); matrixA(ctx, 130, 950, env, k, 1); svdBars(ctx, 690, 960, env); }
    if (k === 'parallel') {
      monitor(ctx, 'baseline', HOT);
      const bw = 800, x0 = 100, y0 = 1015;
      rr(ctx, x0, y0, bw, 40, 20); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
      const frac = b / 1.6;
      rr(ctx, x0, y0, Math.max(30, bw * frac), 40, 20); ctx.fillStyle = frac < 0.3 ? HOT : PUR; ctx.fill();
      text(ctx, `B = ${(b * 2).toFixed(2)} m`, x0, y0 + 110, { size: 64, weight: 800, family: 'mono', color: '#fff' });
      const ang = Math.acos(clamp(dot(R.d1, R.d2))) * 180 / Math.PI;
      text(ctx, `angle between beams ${ang.toFixed(1)}°`, x0, y0 + 168, { size: 36, weight: 700, family: 'mono', color: HOT });
      const sh = step(env.cue('parallel', 'shrugs'), 0.4);
      if (sh > 0) glow(ctx, HOT, 24, () => text(ctx, '¯\\_(ツ)_/¯', 930, y0 + 150, { size: 64, weight: 800, family: 'mono', color: '#fff', align: 'right', alpha: sh }));
    }
    if (k === 'lock') {
      monitor(ctx, 'rule', LIME);
      const lines = [['rays never meet', 'never', LAV], ['least squares picks the winner', 'squares', LIME], ['no baseline, no depth', 'baseline', HOT]];
      lines.forEach(([s, c, col], i) => {
        const a = step(env.cue('lock', c) + 0.25, 0.4);
        glow(ctx, col, 14, () => text(ctx, s.toUpperCase(), 110, 1020 + i * 74, { size: 50, weight: 800, family: 'display', color: col === LAV ? '#fff' : col, alpha: a }));
      });
    }
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
