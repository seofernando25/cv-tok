// Q03 · "One minus sign" — format: hidden-in-plain-sight (twin panels, loupe, diff highlighter).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, camera, grain, vignette, transition, rr, text,
} from '../lib/kit.js';

const CX = W / 2;
const IN = NEON.indigo;
const HI = '#ff5fa2'; // diff highlighter
const SOFT = '#e9ecff';
const K = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const KF = [9, 8, 7, 6, 5, 4, 3, 2, 1];
const P = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];

function grid(ctx, cx, y, vals, cs, { colour = IN, ink = SOFT, hot = -1, hotColour = HI, alpha = 1, fill = 0.22, mono = true } = {}) {
  const gap = 10, total = 3 * cs + 2 * gap, x0 = cx - total / 2;
  vals.forEach((v, i) => {
    const r = Math.floor(i / 3), c = i % 3;
    const x = x0 + c * (cs + gap), yy = y + r * (cs + gap);
    ctx.save();
    ctx.globalAlpha *= alpha;
    rr(ctx, x, yy, cs, cs, cs * 0.16);
    ctx.fillStyle = i === hot ? hotColour : `rgba(130,140,255,${fill})`;
    ctx.fill();
    ctx.lineWidth = i === hot ? 6 : 2; ctx.strokeStyle = i === hot ? '#fff' : 'rgba(190,200,255,0.4)'; ctx.stroke();
    text(ctx, `${v}`, x + cs / 2, yy + cs / 2 + 2, { size: cs * 0.5, weight: 700, family: mono ? 'mono' : 'display', color: i === hot ? '#10101c' : ink, align: 'center', baseline: 'middle' });
    ctx.restore();
  });
  return { x0, y, cs, gap, pos: (i) => [x0 + (i % 3) * (cs + gap) + cs / 2, y + Math.floor(i / 3) * (cs + gap) + cs / 2] };
}

function loupe(ctx, x, y, r, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 22; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + r * 0.72, y + r * 0.72); ctx.lineTo(x + r * 1.5, y + r * 1.5); ctx.stroke();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

const LX = 270, RX = 810, PY = 300, KY = 700, CS = 112;

function panels(ctx, t, env, o = {}) {
  const { a = 1, hotL = -1, hotR = -1, kR = K, names = 0, pHot = -1 } = o;
  for (const [cx, hot, vals, nm] of [[LX, hotL, K, 'cross-correlation'], [RX, hotR, kR, 'convolution']]) {
    ctx.save(); ctx.globalAlpha = a;
    label(ctx, 'image patch', cx, PY - 24, { align: 'center', size: 24, color: DARK.dim });
    grid(ctx, cx, PY, P, CS, { colour: IN, mono: false, hot: pHot, hotColour: '#ffe27a', fill: 0.1 });
    label(ctx, 'kernel', cx, KY - 24, { align: 'center', size: 24, color: DARK.dim });
    grid(ctx, cx, KY, vals, CS, { hot });
    if (names > 0) label(ctx, nm, cx, PY - 70, { align: 'center', size: 26, color: SOFT, alpha: names, spacing: 3 });
    ctx.restore();
  }
}

function shotTwins(ctx, t, env) {
  const ph = env.phase('twins');
  const a = clamp(ph.local / 0.9);
  panels(ctx, t, env, { a });
  const q = clamp((ph.local - 0.8) / 0.5);
  glow(ctx, IN, 30, () => text(ctx, '=', CX, 800, { size: 130, weight: 700, family: 'display', color: SOFT, align: 'center', baseline: 'middle', alpha: q }));
  label(ctx, 'two filters', CX, 230, { align: 'center', color: IN, size: 28, spacing: 10, alpha: a });
}

function shotSame(ctx, t, env) {
  const ph = env.phase('same');
  const n = Math.floor(clamp((ph.local - 0.5) / 2.4) * 9.99);
  panels(ctx, t, env, { hotL: n < 9 ? n : -1, hotR: n < 9 ? n : -1, kR: K });
  glow(ctx, IN, 30, () => text(ctx, '=', CX, 800, { size: 130, weight: 700, family: 'display', color: SOFT, align: 'center', baseline: 'middle' }));
  const k = clamp(env.cue('same', 'sliding') / 0.4);
  if (k > 0) {
    // sliding window hint: a bar with a moving window
    ctx.save(); ctx.globalAlpha = k;
    rr(ctx, 150, 1120, 780, 26, 13); ctx.fillStyle = 'rgba(130,140,255,0.15)'; ctx.fill();
    const wx = 150 + ((t * 0.5) % 1) * 560;
    rr(ctx, wx, 1112, 220, 42, 12); ctx.lineWidth = 5; ctx.strokeStyle = IN; ctx.stroke();
    ctx.restore();
  }
}

function shotCloser(ctx, t, env) {
  const ph = env.phase('closer');
  const m = easeInOut(clamp(ph.local / 2.2));
  const [px, py] = [LX - CS - 10, PY];
  const lx = lerp(CX, px + 30, m), ly = lerp(820, py + 30, m);
  ctx.save();
  camera(ctx, { zoom: lerp(1, 1.07, m), t });
  panels(ctx, t, env, {});
  loupe(ctx, lx, ly, 120);
  ctx.restore();
  glow(ctx, '#ffe27a', 20, () => label(ctx, 'top-left pixel', CX, 1180, { align: 'center', size: 28, color: '#ffe27a', alpha: clamp(env.cue('closer', 'top') / 0.4), spacing: 6 }));
}

function lens(ctx, x, y, r, aStr, wStr, colour, p) {
  if (p <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(easeOutBack(clamp(p)), easeOutBack(clamp(p)));
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(14,14,32,0.95)'; ctx.fill();
  ctx.lineWidth = 9; ctx.strokeStyle = colour; ctx.stroke();
  text(ctx, aStr, -r * 0.5, 10, { size: 90, weight: 800, family: 'display', color: '#ffe27a', align: 'center', baseline: 'middle' });
  text(ctx, '×', 0, 8, { size: 56, weight: 700, family: 'display', color: DARK.dim, align: 'center', baseline: 'middle' });
  glow(ctx, colour, 24, () => text(ctx, wStr, r * 0.5, 10, { size: 120, weight: 800, family: 'mono', color: colour, align: 'center', baseline: 'middle' }));
  ctx.restore();
}

function shotZoom(ctx, t, env) {
  const ph = env.phase('zoom');
  const L = easeOut(clamp(env.cue('zoom', 'left') / 0.4 + 0.1)), R = easeOut(clamp(env.cue('zoom', 'right') / 0.4));
  panels(ctx, t, env, { hotL: 0, hotR: 8, kR: K, pHot: 0, names: 1 });
  // pairing lines from pixel a to its weight
  for (const [cx, idx, p, col] of [[LX, 0, L, NEON.teal], [RX, 8, R, HI]]) {
    if (p <= 0) continue;
    const x0 = cx - (3 * CS + 20) / 2 + CS / 2;
    const ax = x0, ay = PY + CS / 2;
    const kx = cx - (3 * CS + 20) / 2 + (idx % 3) * (CS + 10) + CS / 2, ky = KY + Math.floor(idx / 3) * (CS + 10) + CS / 2;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.setLineDash([14, 12]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(ax, ay + CS / 2); ctx.lineTo(lerp(ax, kx, p), lerp(ay + CS / 2, ky - CS / 2, p)); ctx.stroke(); ctx.restore();
  }
  lens(ctx, LX, 1120, 88, 'a', '1', NEON.teal, L);
  lens(ctx, RX, 1120, 88, 'a', '9', HI, R);
}

function flipKernel(ctx, t, env) {
  const ph = env.phase('flip');
  const cs = 170, cy = 330;
  const h = easeInOut(clamp(env.cue('flip', 'left') / 0.9));
  const v = easeInOut(clamp(env.cue('flip', 'top') / 0.9));
  // value arrangement by stage
  const vals = K.map((_, i) => {
    let r = Math.floor(i / 3), c = i % 3;
    if (h > 0.5) c = 2 - c;
    if (v > 0.5) r = 2 - r;
    return K[r * 3 + c];
  });
  const sx = h > 0 && h < 1 ? Math.abs(Math.cos(h * Math.PI)) : 1;
  const sy = v > 0 && v < 1 ? Math.abs(Math.cos(v * Math.PI)) : 1;
  ctx.save();
  ctx.translate(CX, cy + (3 * cs + 20) / 2);
  ctx.scale(Math.max(0.02, sx), Math.max(0.02, sy));
  grid(ctx, 0, -(3 * cs + 20) / 2, vals, cs, { fill: 0.28 });
  ctx.restore();
  label(ctx, h > 0.02 && v < 0.02 ? 'flip left ↔ right' : v > 0.02 ? 'flip top ↕ bottom' : 'kernel', CX, 270, { align: 'center', color: IN, size: 30, spacing: 6 });
  const half = clamp(env.cue('flip', 'half') / 0.4);
  if (half > 0) glow(ctx, HI, 26, () => text(ctx, '= rotate 180°', CX, 1010, { size: 72, weight: 800, family: 'display', color: HI, align: 'center', alpha: half }));
}

function shotSign(ctx, t, env) {
  const ph = env.phase('sign');
  const row = (y, name, sign, colour, k) => {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(0, (1 - clamp(k)) * 40);
    glass(ctx, 80, y, 920, 260, { accent: null, rim: 0.4 });
    label(ctx, name, 130, y + 62, { color: colour, size: 28, spacing: 5 });
    const f = ['I(x ', ' i, y ', ' j)'];
    ctx.font = '700 66px monospace';
    text(ctx, 'I( x', 130, y + 180, { size: 66, weight: 700, family: 'mono', color: SOFT });
    glow(ctx, colour, 24, () => text(ctx, sign, 330, y + 180, { size: 96, weight: 800, family: 'mono', color: colour }));
    text(ctx, 'i,  y', 420, y + 180, { size: 66, weight: 700, family: 'mono', color: SOFT });
    glow(ctx, colour, 24, () => text(ctx, sign, 660, y + 180, { size: 96, weight: 800, family: 'mono', color: colour }));
    text(ctx, 'j )', 750, y + 180, { size: 66, weight: 700, family: 'mono', color: SOFT });
    ctx.restore();
  };
  row(340, 'cross-correlation', '+', NEON.teal, easeOut(clamp(env.cue('sign', 'cross') / 0.5 + 0.1)));
  row(660, 'convolution', '−', HI, easeOut(clamp(env.cue('sign', 'convolution') / 0.5)));
  const m = clamp(env.cue('sign', 'minus') / 0.5);
  if (m > 0) {
    const r = 50 + (1 - easeOut(m)) * 40;
    ctx.save(); ctx.globalAlpha = easeOut(m); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(367, 820, r, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(697, 820, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  label(ctx, 'index offsets', CX, 230, { align: 'center', color: DARK.dim, size: 28, spacing: 8 });
}

function shotMatters(ctx, t, env) {
  const ph = env.phase('matters');
  const card = (y, str, sub, colour, k) => {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(0, (1 - clamp(k)) * 40);
    glass(ctx, 80, y, 920, 230, { accent: null, rim: 0.4 });
    text(ctx, str, CX, y + 120, { size: 66, weight: 800, family: 'mono', color: SOFT, align: 'center' });
    label(ctx, sub, CX, y + 190, { align: 'center', color: colour, size: 28, spacing: 6 });
    ctx.restore();
  };
  card(230, 'A ∗ B  =  B ∗ A', 'commutative', NEON.teal, easeOut(clamp(env.cue('matters', 'commutative') / 0.5 + 0.2)));
  card(500, '(A∗B)∗C = A∗(B∗C)', 'associative', NEON.amber, easeOut(clamp(env.cue('matters', 'associative') / 0.5)));
  const k = easeOut(clamp(env.cue('matters', 'symmetric') / 0.6));
  if (k > 0) {
    ctx.save(); ctx.globalAlpha = k;
    const g1 = [1, 2, 1, 2, 4, 2, 1, 2, 1];
    grid(ctx, 330, 820, g1, 96, { fill: 0.2 });
    text(ctx, '→ flip →', CX + 10, 960, { size: 46, weight: 700, family: 'display', color: DARK.dim, align: 'center', baseline: 'middle' });
    grid(ctx, 750, 820, g1, 96, { fill: 0.2 });
    label(ctx, 'symmetric kernel: same kernel back', CX, 1170, { align: 'center', color: NEON.lime, size: 26, spacing: 3 });
    ctx.restore();
  }
}

function shotLock(ctx, t, env) {
  const lines = [['SAME KERNEL.', 'kernel', SOFT], ['SAME WINDOW.', 'window', SOFT], ['ONE MINUS SIGN.', 'minus', HI]];
  lines.forEach(([str, cue, col], i) => {
    const c = env.cue('lock', cue);
    if (c < -0.4) return;
    bigType(ctx, str, CX, 480 + i * 190, { size: i === 2 ? 118 : 100, p: clamp(c / 0.5 + 0.4), mode: 'blur', glowColor: i === 2 ? HI : IN, glowBlur: 24, color: col });
  });
  const c2 = clamp(env.cue('lock', 'minus') / 0.6);
  if (c2 > 0) { ctx.save(); ctx.globalAlpha = c2; ctx.strokeStyle = HI; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(190, 1030); ctx.lineTo(190 + 700 * c2, 1030); ctx.stroke(); ctx.restore(); }
}

const SHOTS = { twins: shotTwins, same: shotSame, closer: shotCloser, zoom: shotZoom, flip: flipKernel, sign: shotSign, matters: shotMatters, lock: shotLock };

export default defineVideo({
  id: 3,
  accent: 'indigo',
  backdrop: { style: 'void', glow: 0.6, glowAt: [W * 0.5, H * 0.32] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 22, colour: '#c8ceff', alpha: 0.12, speed: 6, size: 2 });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.3) * 0.5, { kind: 'flash', colour: '#1a1c3a' });
    vignette(ctx, 0.8);
    grain(ctx, t, 0.04);
  },
});
