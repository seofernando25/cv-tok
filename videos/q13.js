// Q13 · "A Hundred Layers, One" — format: infinite-zoom (one continuous camera dive, levels cross-fade as scale grows).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeInOut, easeOutBack,
  label, glass, glow, particles, grain, vignette, rr, text, withAlpha, neonPath, drift,
} from '../lib/kit.js';

const CX = W / 2;
const CY = 760;
const V = NEON.violet, S = NEON.sky, P = NEON.pink, A = NEON.amber, T = NEON.teal;
const LN = Math.log(8);

/** zoom "level units" u across the video: 0 = wide, 1 = layers, 2 = substitution, 3 = core. */
function uAt(env) {
  const plan = {
    wide: [0, 0.35, 1],
    layers: [0.35, 1, 0.5],
    substitute: [1, 2, 0.5],
    core: [2, 3, 0.5],
    out: [3, 0, 0.85],
    why: [0, 0, 1],
    close: [0, 0, 1],
  };
  const [a, b, fr] = plan[env.key] || [0, 0, 1];
  const p = env.phase(env.key).p;
  return lerp(a, b, easeInOut(clamp(p / fr)));
}
const levelAlpha = (u) => (u < 0 ? clamp((u + 1) * 2.2, 0, 1) : clamp(1 - u * 1.9, 0, 1));

function eq(ctx, str, x, y, size, col, alpha = 1, align = 'center') {
  text(ctx, str, x, y, { size, weight: 700, family: 'mono', color: col, align, alpha });
}

/** level 0: the whole deep net (collapses to one slab at the end) */
function level0(ctx, t, env, collapse) {
  const cols = [4, 5, 5, 5, 5, 5, 4];
  const gx = 130;
  const x0 = -(cols.length - 1) * gx / 2;
  const pos = cols.map((n, c) => Array.from({ length: n }, (_, i) => [x0 + c * gx, (i - (n - 1) / 2) * 84]));
  // edges
  ctx.lineWidth = 2;
  for (let c = 0; c < cols.length - 1; c++) {
    const mid = c > 0 && c < cols.length - 2;
    const a = mid ? 1 - collapse : 1;
    if (a <= 0.01) continue;
    ctx.strokeStyle = withAlpha(V, 0.22 * a);
    ctx.beginPath();
    for (const p of pos[c]) for (const q of pos[c + 1]) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
    ctx.stroke();
  }
  pos.forEach((col, c) => {
    const mid = c > 0 && c < cols.length - 1;
    const a = mid ? 1 - collapse : 1;
    if (a <= 0.01) return;
    col.forEach((p, i) => {
      glow(ctx, c === 3 ? A : V, c === 3 ? 18 : 8, () => {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 20, 0, 7);
        ctx.fillStyle = withAlpha(c === 3 ? A : c % 2 ? V : P, 0.9 * a);
        ctx.fill();
      });
    });
  });
  if (collapse > 0) {
    const w = (cols.length - 1) * gx - 120;
    ctx.save();
    ctx.globalAlpha = collapse;
    glow(ctx, T, 40, () => {
      rr(ctx, -w / 2 + 20, -150, w - 40, 300, 40);
      ctx.fillStyle = withAlpha(T, 0.28);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = T;
      ctx.stroke();
    });
    eq(ctx, 'W_eff x + b_eff', 0, 16, 46, '#eafffb');
    ctx.restore();
  }
}

function level1(ctx, t, env) {
  // X → [W1,b1] → Z → [W2,b2] → T
  const items = [['X', -380, S], ['W1 b1', -190, V], ['Z', 0, A], ['W2 b2', 190, V], ['T', 380, P]];
  neonPath(ctx, [[-340, 0], [340, 0]], { colour: withAlpha(S, 0.5), width: 5, blur: 10 });
  items.forEach(([s, x, col], i) => {
    const box = i === 1 || i === 3;
    if (box) {
      glass(ctx, x - 78, -90, 156, 180, { r: 24, accent: 'violet', rim: 0.6 });
      eq(ctx, s.split(' ')[0], x, -6, 46, V);
      eq(ctx, '+ ' + s.split(' ')[1], x, 50, 34, DARK.inkSoft);
    } else {
      glow(ctx, col, 24, () => { ctx.beginPath(); ctx.arc(x, 0, 44, 0, 7); ctx.fillStyle = withAlpha(col, 0.25); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke(); });
      eq(ctx, s, x, 16, 52, col);
    }
  });
  label(ctx, 'layer 1', -190, -125, { align: 'center', color: V, size: 26 });
  label(ctx, 'layer 2', 190, -125, { align: 'center', color: V, size: 26 });
}

function level2(ctx, t, env) {
  eq(ctx, 'Z = W1 X + b1', 0, -140, 56, S);
  eq(ctx, 'T = W2 Z + b2', 0, -50, 56, P);
  const sub = clamp(env.cue('substitute', 'substitute') / 0.6);
  ctx.save();
  ctx.globalAlpha = sub;
  eq(ctx, 'T = W2 (W1 X + b1) + b2', 0, 90, 46, DARK.ink);
  ctx.restore();
  const fa = clamp(env.cue('substitute', 'factor') / 0.6);
  ctx.save();
  ctx.globalAlpha = fa;
  eq(ctx, 'T = (W2 W1) X + (W2 b1 + b2)', 0, 190, 42, A);
  ctx.restore();
}

function level3(ctx, t, env) {
  const m = clamp(env.cue('core', 'matrix') / 0.5);
  const b = clamp(env.cue('core', 'bias') / 0.5);
  eq(ctx, 'T = W_eff X + b_eff', 0, -170, 60, DARK.ink);
  glass(ctx, -400, -90, 360, 180, { accent: 'amber', rim: 0.7 });
  eq(ctx, 'W_eff', -220, 12, 58, A, 1);
  label(ctx, '= W2 W1', -220, 62, { align: 'center', color: A, size: 28 });
  glass(ctx, 40, -90, 360, 180, { accent: 'teal', rim: 0.7 });
  eq(ctx, 'b_eff', 220, 12, 58, T, 1);
  label(ctx, '= W2 b1 + b2', 220, 62, { align: 'center', color: T, size: 28 });
  ctx.save();
  ctx.globalAlpha = clamp(env.cue('core', 'merge') / 0.5);
  label(ctx, 'biases merge · they do not cancel', 0, 190, { align: 'center', color: DARK.inkSoft, size: 28 });
  ctx.restore();
}

const LEVELS = [level0, level1, level2, level3];

export default defineVideo({
  id: 13,
  accent: 'violet',
  backdrop: { style: 'stars', glow: 0.8, glowAt: [W * 0.5, H * 0.38] },
  draw(ctx, t, env) {
    const u = uAt(env);
    const collapse = env.reached('out') ? easeInOut(clamp(env.phase('out').p / 0.9)) : 0;
    particles(ctx, t, { n: 50, colour: V, alpha: 0.3, speed: 8 + u * 22, size: 2.5, dir: [0, 0] });
    // radial streaks proportional to zoom speed
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, 1190); ctx.clip();
    LEVELS.forEach((fn, i) => {
      const lu = u - i;
      const a = levelAlpha(lu);
      if (a <= 0.01) return;
      const s = Math.exp(lu * LN);
      ctx.save();
      ctx.translate(CX, CY);
      ctx.scale(s, s);
      ctx.globalAlpha = a;
      fn(ctx, t, env, collapse);
      ctx.restore();
    });
    ctx.restore();
    // reticle at the dive point
    ctx.save();
    ctx.strokeStyle = withAlpha(A, 0.55);
    ctx.lineWidth = 3;
    const r = 40 + Math.sin(t * 3) * 4;
    ctx.beginPath(); ctx.arc(CX, CY, r, 0, 7); ctx.stroke();
    ctx.restore();
    // depth label + scale bar
    const mag = Math.pow(10, u);
    label(ctx, 'magnification', 100, 170, { color: DARK.dim, size: 24 });
    glow(ctx, V, 22, () => text(ctx, `×${mag < 10 ? mag.toFixed(1) : Math.round(mag)}`, 100, 240, { size: 80, weight: 800, family: 'mono', color: DARK.ink }));
    const sbw = 340 / Math.max(1, mag * 0.5 + 0.5);
    ctx.fillStyle = withAlpha(V, 0.8);
    ctx.fillRect(W - 100 - sbw, 214, sbw, 6);
    label(ctx, 'scale', W - 100, 170, { align: 'right', color: DARK.dim, size: 24 });
    // final rule
    if (env.key === 'close' || env.key === 'why') {
      const c = env.key === 'close' ? easeOut(clamp(env.phase('close').local / 0.6)) : 0;
      if (c > 0) {
        glass(ctx, 100, 960, W - 200, 150, { accent: 'violet', alpha: c });
        text(ctx, 'depth only counts when something bends', CX, 1050, { size: 46, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: c });
      }
    }
    if (env.key === 'why') {
      const rl = clamp(env.cue('why', 'relu') / 0.5);
      if (rl > 0) {
        // little kink curve
        neonPath(ctx, [[200, 1080], [440, 1080], [680, 960], [880, 880]], { colour: A, width: 10, p: rl });
        label(ctx, 'relu bends it', 540, 1130, { align: 'center', color: A, alpha: rl, size: 28 });
      }
    }
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
