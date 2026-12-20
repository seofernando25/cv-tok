// Q22 · "Build a Separable Conv" — format: satisfying-build (isometric snaps, click rings, ticking counters)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, withAlpha, counter,
} from '../lib/kit.js';

const CX = W / 2;
const AC = NEON.teal;
const HOT = NEON.amber;
const SLAB = [NEON.teal, NEON.sky, NEON.violet, NEON.pink];
const OUT = [NEON.amber, NEON.coral, NEON.rose, NEON.pink, NEON.lime, NEON.emerald];

/** isometric projection */
const iso = (u, ox, oy) => (x, y, z) => [ox + (x - y) * 0.866 * u, oy + (x + y) * 0.5 * u - z * u];

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

/** a slab (feature map): size s, thickness d at height z. cells drawn as a faint grid. */
function slab(ctx, P, z, colour, { s = 3, d = 0.28, alpha = 1, cells = 4, fill = 0.22 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  const a = P(0, 0, z + d), b = P(s, 0, z + d), c = P(s, s, z + d), e = P(0, s, z + d);
  const a0 = P(0, s, z), b0 = P(s, s, z), c0 = P(s, 0, z);
  poly(ctx, [e, c, b0, a0], withAlpha(colour, 0.45)); // left face
  poly(ctx, [c, b, c0, b0], withAlpha(colour, 0.3)); // right face
  poly(ctx, [a, b, c, e], withAlpha(colour, fill + 0.12), withAlpha(colour, 0.9)); // top
  ctx.strokeStyle = withAlpha('#fff', 0.15); ctx.lineWidth = 1.5;
  for (let i = 1; i < cells; i++) {
    const k = (i / cells) * s;
    let p = P(k, 0, z + d), q = P(k, s, z + d); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
    p = P(0, k, z + d); q = P(s, k, z + d); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
  }
  ctx.restore();
}

/** a kxk patch lying on a slab top at cell (i,j) */
function patch(ctx, P, z, x, y, w, colour, lift = 0, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  const q = [P(x, y, z + lift), P(x + w, y, z + lift), P(x + w, y + w, z + lift), P(x, y + w, z + lift)];
  glow(ctx, colour, 22, () => poly(ctx, q, withAlpha(colour, 0.85), '#ffffff'));
  ctx.restore();
}

/** click ring at screen pos */
function ring(ctx, x, y, k, colour = '#fff') {
  if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.strokeStyle = withAlpha(colour, (1 - k) * 0.9); ctx.lineWidth = 5 * (1 - k) + 1;
  ctx.beginPath(); ctx.ellipse(x, y, 40 + k * 120, (40 + k * 120) * 0.5, 0, 0, 7); ctx.stroke(); ctx.restore();
}

const snapK = (s, dur = 0.45) => clamp(s / dur);
function hud(ctx, env, pieces, total = 3) {
  const x = 90, y = 150;
  label(ctx, 'BUILD', x, y, { color: DARK.dim, size: 26 });
  for (let i = 0; i < total; i++) {
    rr(ctx, x + i * 70, y + 20, 56, 14, 7);
    ctx.fillStyle = i < pieces ? AC : 'rgba(255,255,255,0.12)'; ctx.fill();
  }
  label(ctx, `${pieces}/${total} pieces`, W - 90, y, { align: 'right', color: pieces >= total ? AC : DARK.dim, size: 26 });
}

function floor(ctx, P, s, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.setLineDash([16, 14]);
  poly(ctx, [P(-0.3, -0.3, 0), P(s + 0.3, -0.3, 0), P(s + 0.3, s + 0.3, 0), P(-0.3, s + 0.3, 0)], null, withAlpha(AC, 0.5));
  ctx.setLineDash([]); ctx.restore();
}

function shotEmpty(ctx, t, env) {
  const ph = env.phase('empty');
  const P = iso(125, CX, 640);
  floor(ctx, P, 3.4, clamp(ph.local / 0.8));
  hud(ctx, env, 0);
  // ghost wireframe pulses
  const g = 0.5 + 0.5 * Math.sin(t * 2.2);
  ctx.save(); ctx.globalAlpha = 0.12 + 0.1 * g;
  for (let i = 0; i < 4; i++) slab(ctx, P, i * 0.9 + 0.2, '#ffffff', { s: 3, fill: 0 });
  ctx.restore();
  bigType(ctx, '0 weights', CX, 1020, { size: 110, p: clamp((ph.local - 0.3) / 1.2), mode: 'type', glowColor: AC, glowBlur: 20 });
  label(ctx, 'an empty bench', CX, 1090, { align: 'center', size: 30, color: DARK.dim });
}

function stackIn(ctx, P, env, key, drop = true) {
  const ph = env.phase(key);
  for (let i = 0; i < 4; i++) {
    const k = easeOutBack(snapK(ph.local - 0.3 - i * 0.45, 0.5));
    if (k <= 0) continue;
    slab(ctx, P, i * 0.95 + (1 - k) * 3, SLAB[i], { alpha: clamp(k * 1.5) });
    const done = (ph.local - 0.3 - i * 0.45 - 0.5);
    if (drop) { const p = P(1.5, 1.5, i * 0.95); ring(ctx, p[0], p[1] + 20, clamp(done / 0.5), SLAB[i]); }
  }
}

function shotInput(ctx, t, env) {
  const P = iso(125, CX, 640);
  floor(ctx, P, 3.4, 0.5);
  stackIn(ctx, P, env, 'input');
  hud(ctx, env, 0);
  const l = clamp((env.phase('input').local - 2.4) / 0.6);
  label(ctx, 'input · 4 channels', CX, 1090, { align: 'center', size: 34, color: AC, alpha: l });
}

function shotDepthwise(ctx, t, env) {
  const ph = env.phase('depthwise');
  const P = iso(125, CX, 640);
  floor(ctx, P, 3.4, 0.5);
  const c0 = env.cue('depthwise', 'click');
  for (let i = 0; i < 4; i++) {
    slab(ctx, P, i * 0.95, SLAB[i], { alpha: 1 });
    const s = c0 - i * 0.45;
    // patch on each slab, snaps down from above
    const k = easeOutBack(snapK(s + 0.5, 0.45));
    if (k > 0) {
      patch(ctx, P, i * 0.95 + 0.28, 1 + (i % 2) * 0.6 - 0.2, 0.8 + ((i + 1) % 3) * 0.5, 1, '#ffffff', (1 - k) * 2.2, clamp(k * 2));
      const p = P(1.5, 1.5, i * 0.95 + 0.3); ring(ctx, p[0], p[1], clamp((s + 0.5 - 0.45) / 0.55), SLAB[i]);
    }
  }
  hud(ctx, env, Math.max(0, Math.min(1, ph.local / 1)) ? 1 : 0);
  const l = clamp(env.cue('depthwise', 'mixing') / 0.5);
  label(ctx, 'depthwise · 3×3 per channel', CX, 1090, { align: 'center', size: 34, color: HOT });
  if (l > 0) bigType(ctx, 'no mixing yet', CX, 1010, { size: 58, p: l, mode: 'rise', color: DARK.dim });
}

function shotPointwise(ctx, t, env) {
  const ph = env.phase('pointwise');
  const P = iso(125, CX, 640);
  floor(ctx, P, 3.4, 0.5);
  const drill = easeInOut(clamp(env.cue('pointwise', 'drilled') / 1.4 + 0.05));
  for (let i = 0; i < 4; i++) {
    slab(ctx, P, i * 0.95, SLAB[i], { alpha: 1 });
    patch(ctx, P, i * 0.95 + 0.28, 1.2, 1.4, 1, '#ffffff', 0, 0.5);
  }
  // the 1x1 column: a tall thin prism over cell (1.5,1.5)
  const top = lerp(7.5, 0, drill);
  const x = 1.1, y = 1.1, w = 0.78;
  const zBot = lerp(4.2, 0, drill), zTop = zBot + 4.4;
  const col = [P(x, y, zBot), P(x + w, y, zBot), P(x + w, y + w, zBot), P(x, y + w, zBot)];
  const colT = [P(x, y, zTop), P(x + w, y, zTop), P(x + w, y + w, zTop), P(x, y + w, zTop)];
  glow(ctx, HOT, 26, () => {
    poly(ctx, [colT[3], colT[2], col[2], col[3]], withAlpha(HOT, 0.8));
    poly(ctx, [colT[2], colT[1], col[1], col[2]], withAlpha(HOT, 0.6));
    poly(ctx, colT, withAlpha(HOT, 0.95), '#fff');
  });
  const p = P(1.5, 1.5, 0); ring(ctx, p[0], p[1] + 30, clamp((env.cue('pointwise', 'drilled') - 1.2) / 0.6), HOT);
  hud(ctx, env, 2);
  label(ctx, 'pointwise · 1×1 across all channels', CX, 1090, { align: 'center', size: 32, color: HOT });
  const m = clamp(env.cue('pointwise', 'mix') / 0.5);
  if (m > 0) bigType(ctx, 'channels mix', CX, 1010, { size: 58, p: m, mode: 'rise', glowColor: HOT, glowBlur: 20 });
}

function pipeline(ctx, env, k3, kOut, glowK = 0, y0 = 600) {
  // three small stacks: input · depthwise · output
  const xs = [210, 540, 870], u = 66;
  for (let s = 0; s < 3; s++) {
    const P = iso(u, xs[s] - 1.5 * u * 0.866 * 0, y0 + 90);
    const n = s === 2 ? 6 : 4;
    const a = s === 2 ? kOut : 1;
    for (let i = 0; i < n; i++) {
      const col = s === 2 ? OUT[i] : SLAB[i];
      const z = i * (s === 2 ? 0.62 : 0.95) * (s === 2 ? 1 : 1);
      slab(ctx, P, z + (1 - (s === 2 ? clamp(kOut * 3 - i * 0.4) : 1)) * 3, col, { s: 3, d: 0.26, alpha: s === 2 ? clamp(kOut * 3 - i * 0.4) : 1, cells: 3 });
      if (s === 1) patch(ctx, P, z + 0.26, 1, 1, 1, '#ffffff', 0, 0.9);
    }
  }
  // arrows
  [[330, 440]].concat([[650, 760]]).forEach(([a, b], i) => {
    ctx.strokeStyle = withAlpha('#fff', 0.5 + 0.4 * glowK); ctx.lineWidth = 6; ctx.setLineDash([12, 12]);
    ctx.beginPath(); ctx.moveTo(a, y0 + 40); ctx.lineTo(b, y0 + 40); ctx.stroke(); ctx.setLineDash([]);
  });
  label(ctx, 'input', xs[0], y0 + 330, { align: 'center', size: 28, color: DARK.dim });
  label(ctx, 'depthwise', xs[1], y0 + 330, { align: 'center', size: 28, color: HOT });
  label(ctx, 'pointwise → out', xs[2], y0 + 330, { align: 'center', size: 28, color: HOT });
}

function shotOutput(ctx, t, env) {
  const ph = env.phase('output');
  const k = clamp(ph.local / 3.5);
  pipeline(ctx, env, k, k);
  hud(ctx, env, 2);
}

function shotComplete(ctx, t, env) {
  const ph = env.phase('complete');
  const glowK = 0.5 + 0.5 * Math.sin(t * 3);
  pipeline(ctx, env, 1, 1, glowK);
  hud(ctx, env, 3);
  // sweep highlight
  const sw = clamp(ph.local / 1.6);
  ctx.save(); ctx.globalAlpha = 0.18 * (1 - Math.abs(sw * 2 - 1));
  ctx.fillStyle = '#fff'; ctx.fillRect(lerp(-200, W, sw) - 60, 300, 120, 800); ctx.restore();
  const a = clamp(env.cue('complete', 'space') / 0.4), b = clamp(env.cue('complete', 'depth') / 0.4);
  bigType(ctx, 'SPACE', 300, 1090, { size: 84, p: a, mode: 'scale', color: AC, glowColor: AC });
  bigType(ctx, '+', CX, 1090, { size: 84, p: a, mode: 'scale', color: DARK.dim });
  bigType(ctx, 'DEPTH', 780, 1090, { size: 84, p: b, mode: 'scale', color: HOT, glowColor: HOT });
}

function shotCount(ctx, t, env) {
  const ph = env.phase('count');
  const std = clamp(env.cue('count', 'seventy') / 1.4);
  const sep = clamp(env.cue('count', 'nine') / 1.2);
  const bw = 800, x0 = 140;
  label(ctx, 'standard 3×3 · 64 → 128', x0, 330, { color: DARK.dim, size: 30 });
  rr(ctx, x0, 360, Math.max(10, bw * easeOut(std)), 90, 16); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
  text(ctx, Math.round(73728 * easeOut(std)).toLocaleString('en-US'), x0, 520, { size: 92, weight: 800, family: 'mono', color: DARK.ink });
  label(ctx, 'depthwise separable', x0, 640, { color: AC, size: 30 });
  const w2 = bw * 8768 / 73728;
  glow(ctx, AC, 24, () => { rr(ctx, x0, 670, Math.max(10, w2 * easeOut(sep)), 90, 16); ctx.fillStyle = AC; ctx.fill(); });
  text(ctx, Math.round(8768 * easeOut(sep)).toLocaleString('en-US'), x0, 830, { size: 92, weight: 800, family: 'mono', color: AC });
  const q = clamp(env.cue('count', 'eight') / 0.5);
  if (q > 0) {
    ctx.save(); ctx.translate(CX, 990); ctx.scale(easeOutBack(q), easeOutBack(q));
    glass(ctx, -300, -70, 600, 140, { accent: 'amber' });
    text(ctx, '≈ 8.4× fewer', 0, 20, { size: 74, weight: 800, family: 'display', color: HOT, align: 'center' });
    ctx.restore();
  }
  label(ctx, '9·64 + 64·128  vs  9·64·128', CX, 1100, { align: 'center', size: 28, color: DARK.dim, alpha: sep });
}

function shotRule(ctx, t, env) {
  const L = [['FILTER SPACE.', 'space', AC], ['MIX DEPTH.', 'depth', HOT], ['NEVER BOTH IN ONE STEP.', 'never', NEON.rose]];
  L.forEach(([s, w, c], i) => {
    const p = clamp(env.cue('rule', w) / 0.6 + 0.35);
    bigType(ctx, s, CX, 470 + i * 190, { size: i === 2 ? 66 : 112, p: env.cue('rule', w) < -0.3 ? 0 : p, mode: 'rise', glowColor: c, glowBlur: 24, color: i === 2 ? DARK.ink : c });
  });
  const k = clamp(env.cue('rule', 'MobileNet') / 0.5);
  if (k > 0) {
    glass(ctx, CX - 340, 940, 680, 110, { accent: 'teal', alpha: k });
    text(ctx, 'MobileNet · Xception', CX, 1010, { size: 48, weight: 700, family: 'mono', color: AC, align: 'center', alpha: k });
  }
}

const SHOTS = { empty: shotEmpty, input: shotInput, depthwise: shotDepthwise, pointwise: shotPointwise, output: shotOutput, complete: shotComplete, count: shotCount, rule: shotRule };

export default defineVideo({
  id: 22,
  accent: 'teal',
  backdrop: { style: 'dots', glow: 0.5, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: AC, alpha: 0.18, speed: 8, size: 2.5 });
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.6 + clamp(ph.local / 0.3) * 0.4, { kind: 'flash', colour: AC });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.04);
  },
});
