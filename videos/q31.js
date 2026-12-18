// Q31 · linear autoencoder = PCA subspace — format: shadow-play.
import { defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, bigType, label, glass, glow, rr, text, spotlight, vignette, grain } from '../lib/kit.js';

const CX = W / 2, VI = NEON.violet, AM = NEON.amber;
// elongated blob cloud, deterministic
const R = rng(31); const PTS = [];
for (let i = 0; i < 90; i++) {
  const g = () => (R() + R() + R() - 1.5) * 2;
  PTS.push([g() * 150, g() * 70, g() * 28]);
}
function rotY(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
// cloud pose: long axis along x, slightly rotated so it hovers
function cloud(a) { return PTS.map((p) => rotY(p, a)); }
const lightX = 160, wallX = 880;

function wall(ctx, a) {
  const g = ctx.createLinearGradient(wallX - 120, 0, wallX + 160, 0);
  g.addColorStop(0, 'rgba(120,100,180,0.05)'); g.addColorStop(1, 'rgba(230,220,255,0.18)');
  ctx.fillStyle = g; ctx.fillRect(660, 330, 290, 580);
}
/** scene: cloud at centre-left, light as an orb at left casting along +x; shadow on wall screen at right.
 *  Screen coords: world (x,y,z) -> view x = 440 + z*0.5 + x*0.6..., simple oblique projection */
function draw3d(ctx, a, { shadow = 1, vis = 1, lamp = 1, errLines = false } = {}) {
  const pts = cloud(a);
  const cy = 620;
  // wall
  ctx.save(); ctx.globalAlpha = vis; wall(ctx, a);
  // shadow: project onto wall plane using (y, z) of the rotated cloud (light along x)
  pts.forEach(([x, y, z], i) => {
    const sx = 810 + z * 0.85, sy = cy + y * 1.4;
    ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.fillStyle = `rgba(10,8,24,${0.85 * shadow})`; ctx.fill();
  });
  ctx.restore();
  // light beams
  if (lamp > 0) {
    ctx.save(); ctx.globalAlpha = 0.07 * lamp * vis;
    ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(110, cy); ctx.lineTo(660, cy - 220); ctx.lineTo(660, cy + 220); ctx.closePath(); ctx.fill(); ctx.restore();
    glow(ctx, '#FFD36A', 60 * lamp, () => { ctx.beginPath(); ctx.arc(110, cy, 34, 0, 7); ctx.fillStyle = '#FFF1C2'; ctx.fill(); });
  }
  // cloud
  pts.map((p, i) => [p, i]).sort((u, v) => u[0][2] - v[0][2]).forEach(([[x, y, z], i]) => {
    const sx = 440 + x * 0.9 + z * 0.25, sy = cy + y * 1.1 - z * 0.15;
    ctx.beginPath(); ctx.arc(sx, sy, 11 + z * 0.06, 0, 7);
    ctx.fillStyle = `hsl(${255 + z * 0.8},80%,${62 + z * 0.3}%)`; ctx.globalAlpha = vis; ctx.fill(); ctx.globalAlpha = 1;
  });
  // shadow spread read-out: variance of the projection
  const vy = pts.reduce((s, p) => s + p[1] * p[1], 0) / pts.length, vz = pts.reduce((s, p) => s + p[2] * p[2], 0) / pts.length;
  return { vy, vz, pts };
}
function shadowSpread(a) { // width of shadow along z of rotated cloud
  const pts = cloud(a); return Math.sqrt(pts.reduce((s, p) => s + p[2] * p[2], 0) / pts.length);
}
function meter(ctx, a, y) {
  const v = shadowSpread(a), best = shadowSpread(Math.PI / 2);
  const f = clamp(v / best);
  label(ctx, 'SHADOW SPREAD', 140, y - 20, { color: DARK.dim, size: 28 });
  rr(ctx, 140, y, 800, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  glow(ctx, f > 0.95 ? AM : VI, 18, () => { rr(ctx, 140, y, Math.max(30, 800 * f), 30, 15); ctx.fillStyle = f > 0.95 ? AM : VI; ctx.fill(); });
}

const A0 = 0.0;   // light sees cloud end-on? a=0: shadow width from z: thin
const SHOTS = {
  object(ctx, t, env) {
    const ph = env.phase('object'); const k = easeOut(clamp(ph.local / 1.4));
    draw3d(ctx, 0.5 + t * 0.15, { shadow: 0, vis: k, lamp: 0 });
    label(ctx, 'N points · 3 dimensions', CX, 1000, { align: 'center', color: DARK.inkSoft, size: 32, alpha: k });
  },
  light(ctx, t, env) {
    const ph = env.phase('light'); const lk = easeOut(clamp(ph.local / 0.8));
    const s = easeOut(clamp((env.cue('light', 'flat') + 0.2) / 0.8));
    draw3d(ctx, 0.15, { shadow: s, lamp: lk });
    if (s > 0) label(ctx, '3D → 2D', CX, 1000, { align: 'center', color: AM, size: 40, alpha: s });
  },
  shadow(ctx, t, env) {
    draw3d(ctx, 0.0, {});
    const k = easeOut(clamp((env.cue('shadow', 'thin') + 0.2) / 0.6));
    label(ctx, 'thin smear · variance lost', CX, 960, { align: 'center', color: NEON.rose, size: 34, alpha: k });
    meter(ctx, 0.0, 1060);
  },
  rotate(ctx, t, env) {
    const ph = env.phase('rotate');
    const a = Math.PI / 2 * (0.5 - 0.5 * Math.cos(ph.local * 1.2));
    draw3d(ctx, a, {});
    meter(ctx, a, 1060);
    label(ctx, 'rotate the light', CX, 960, { align: 'center', color: DARK.inkSoft, size: 34 });
  },
  best(ctx, t, env) {
    const ph = env.phase('best'); const a = Math.PI / 2;
    draw3d(ctx, a, {});
    meter(ctx, a, 1060);
    const k = easeOutBack(clamp((env.cue('best', 'widest') + 0.2) / 0.5));
    glow(ctx, AM, 40, () => text(ctx, 'WIDEST SHADOW', CX, 330, { size: 84, weight: 800, family: 'display', color: AM, align: 'center', alpha: clamp(k) }));
    const p = clamp((env.cue('best', 'principal') + 0.1) / 0.5);
    label(ctx, '= span of top principal components', CX, 400, { align: 'center', color: DARK.ink, size: 34, alpha: p });
  },
  encoder(ctx, t, env) {
    const ph = env.phase('encoder');
    const layers = [[3, 150], [2, 420], [3, 690]];
    const ys = (n, c) => Array.from({ length: n }, (_, i) => c + (i - (n - 1) / 2) * 110);
    const nodes = layers.map(([n, x]) => ys(n, 640).map((y) => [x + 80, y]));
    nodes.forEach((L, li) => li < 2 && L.forEach((a) => nodes[li + 1].forEach((b) => { ctx.strokeStyle = 'rgba(160,140,255,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); })));
    nodes.forEach((L, li) => L.forEach(([x, y]) => glow(ctx, li === 1 ? AM : VI, 20, () => { ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fillStyle = li === 1 ? AM : VI; ctx.fill(); })));
    const k = clamp(ph.local / 0.6);
    label(ctx, 'encoder', 380 + 0, 420, { align: 'center', color: DARK.inkSoft, size: 30, alpha: k });
    label(ctx, 'decoder', 640, 420, { align: 'center', color: DARK.inkSoft, size: 30, alpha: k });
    text(ctx, 'bottleneck · 2 < 3', 500, 910, { size: 40, weight: 800, family: 'mono', color: AM, align: 'center', alpha: clamp((env.cue('encoder', 'narrow') + 0.2) / 0.5) });
    // turning light: tiny cloud plane angle
    const a = easeInOut(clamp((env.cue('encoder', 'training') + 0.3) / 3)) * Math.PI / 2;
    ctx.save(); ctx.translate(790, 640); ctx.rotate(-0.0);
    ctx.restore();
    meter(ctx, a, 1060);
    label(ctx, 'loss = squared reconstruction error', CX, 990, { align: 'center', color: DARK.inkSoft, size: 34 });
  },
  moral(ctx, t, env) {
    const ph = env.phase('moral');
    draw3d(ctx, Math.PI / 2, { lamp: 0.6 });
    const k = clamp((env.cue('moral', 'same') + 0.2) / 0.8);
    glow(ctx, AM, 40, () => bigType(ctx, 'SAME PLANE.', CX, 330, { size: 100, p: k, mode: 'rise', color: AM }));
    bigType(ctx, 'SAME SHADOW.', CX, 450, { size: 100, p: clamp((env.cue('moral', 'shadow') + 0.1) / 0.8), mode: 'rise', color: DARK.ink });
    label(ctx, 'not the same weights', CX, 1010, { align: 'center', color: DARK.inkSoft, size: 32, alpha: clamp((env.cue('moral', 'weights') + 0.1) / 0.5) });
  },
};

export default defineVideo({
  id: 31, accent: 'violet',
  backdrop: { style: 'aurora', glow: 0.5, glowAt: [W * 0.2, H * 0.35] },
  draw(ctx, t, env) {
    (SHOTS[env.key] || SHOTS.moral)(ctx, t, env);
    vignette(ctx, 0.75); grain(ctx, t, 0.05);
  },
});
