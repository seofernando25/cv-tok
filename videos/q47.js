// Q47 · "Depth can't see movers" — format: kinetic-type. The words are the visual.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, camera, grain, vignette, transition, rr, text, label, rng, counter,
} from '../lib/kit.js';

const CX = W / 2;
const EM = NEON.emerald || '#2EE6A6';
const AMB = NEON.amber;
const ROSE = NEON.rose;
const INK = DARK.ink;
const BLK = '#07090C';
const MAXW = 960;

// Per-beat flat backgrounds (inverted colours on purpose).
const BG = {
  hook: BLK, unproject: EM, reproject: BLK, flow: '#F4F6F2', static: '#0B1F18',
  mover: BLK, fail: '#14090B', why: AMB, not: BLK, lock: EM,
};

/** A word slammed in: scale from big, overshoot, tiny shake on impact. `at` = seconds since trigger (negative = hidden). */
function slam(ctx, str, x, y, at, { size = 150, color = INK, rot = 0, from = 1.7, blur = 0, glowColor = null, weight = 800, align = 'center', maxWidth = MAXW } = {}) {
  if (at < 0) return;
  const k = clamp(at / 0.28);
  const s = lerp(from, 1, easeOut(k));
  const shake = at < 0.25 ? (1 - at / 0.25) * 9 : 0;
  ctx.save();
  ctx.translate(x + Math.sin(at * 90) * shake, y + Math.cos(at * 70) * shake);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.globalAlpha = clamp(at / 0.08);
  const draw = () => text(ctx, str, 0, 0, { size, weight, family: 'display', color, align, baseline: 'middle', letterSpacing: -4, maxWidth });
  if (glowColor) glow(ctx, glowColor, 40, draw); else draw();
  ctx.restore();
}

/** A small hand-drawn-ish line stroke from a to b, drawn progressively. */
function stroke(ctx, x1, y1, x2, y2, p, color, width = 14) {
  if (p <= 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(lerp(x1, x2, easeOut(p)), lerp(y1, y2, easeOut(p)));
  ctx.stroke();
  ctx.restore();
}

/** A point cloud strip: 16 points with depth; camera shift s moves near points more than far ones. */
const CLOUD = (() => {
  const r = rng(47);
  return Array.from({ length: 22 }, () => ({ x: 90 + r() * 720, y: 0.12 + r() * 0.76, z: 0.25 + r() * 0.75 }));
})();

function cloud(ctx, top, h, shift, { hollow = true, color = EM, trail = 1, ink = INK } = {}) {
  for (const p of CLOUD) {
    const y = top + p.y * h;
    const dx = shift * (1 / p.z) * 0.45; // nearer (small z) moves more
    const r = 9 + 14 * (1 - p.z);
    if (hollow && shift > 1) {
      ctx.strokeStyle = ink === INK ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.globalAlpha = 0.9 * trail;
      ctx.beginPath(); ctx.moveTo(p.x + r, y); ctx.lineTo(p.x + dx, y); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x + dx, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

// ── shots ────────────────────────────────────────────────────────────────────

function hook(ctx, t, env) {
  const ph = env.phase('hook');
  ctx.save();
  camera(ctx, { zoom: lerp(1.08, 1, easeOut(clamp(ph.local / 1.5))), t });
  slam(ctx, 'DEPTH', CX, 330, ph.local - 0.25, { size: 230 });
  slam(ctx, 'GIVES FLOW', CX, 530, env.cue('hook', 'gives'), { size: 150, color: EM, glowColor: EM });
  slam(ctx, 'FOR FREE.', CX, 700, env.cue('hook', 'free'), { size: 150 });
  const u = env.cue('hook', 'until');
  if (u > 0) {
    text(ctx, 'UNTIL', CX, 880, { size: 54, weight: 800, family: 'mono', color: DARK.dim, align: 'center', letterSpacing: 18, alpha: clamp(u / 0.2) });
    slam(ctx, 'SOMETHING', CX, 1010, env.cue('hook', 'something'), { size: 150, color: ROSE });
    const m = env.cue('hook', 'moves');
    if (m > 0) {
      const sl = easeOut(clamp(m / 0.6));
      slam(ctx, 'MOVES.', CX + Math.sin(m * 7) * 40 * sl + sl * 60, 1150, m, { size: 170, color: ROSE, glowColor: ROSE, rot: Math.sin(m * 9) * 0.05 * sl });
    }
  }
  ctx.restore();
}

function unproject(ctx, t, env) {
  const ph = env.phase('unproject');
  slam(ctx, 'ONE PHOTO.', CX, 250, env.cue('unproject', 'photo') - 0.1 + 0.1, { size: 150, color: BLK });
  // depth grid: every cell a pixel, shade = depth
  const cols = 14, rows = 6, s = 66, x0 = CX - (cols * s) / 2, y0 = 380;
  const n = cols * rows;
  const lit = Math.floor(easeOut(clamp(env.cue('unproject', 'pixel') / 1.1)) * n);
  for (let i = 0; i < n; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    if (i >= lit) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; }
    else {
      const d = clamp(0.15 + 0.7 * (c / cols) * (0.5 + 0.5 * Math.sin(r * 1.1 + c * 0.35)) + 0.2 * (r / rows));
      const v = Math.round(255 * (1 - d) * 0.85);
      ctx.fillStyle = `rgb(${Math.round(v * 0.1)},${Math.round(v * 0.35 + 8)},${Math.round(v * 0.25 + 8)})`;
    }
    rr(ctx, x0 + c * s + 3, y0 + r * s + 3, s - 6, s - 6, 8);
    ctx.fill();
  }
  const dn = env.cue('unproject', 'depth');
  slam(ctx, 'DEPTH', CX, 920, dn, { size: 190, color: BLK });
  const f = env.cue('unproject', 'focal');
  if (f > 0) {
    rr(ctx, 60, 1010, W - 120, 150, 30);
    ctx.fillStyle = BLK; ctx.fill();
    slam(ctx, '+ FOCAL LENGTH', CX, 1085, f, { size: 100, color: EM, from: 1.4 });
  }
}

function reproject(ctx, t, env) {
  const ph = env.phase('reproject');
  const lift = env.cue('reproject', 'lift');
  const mv = env.cue('reproject', 'move');
  const pr = env.cue('reproject', 'project');
  slam(ctx, 'LIFT TO 3D', 100 + 400, 230, lift, { size: 130, color: INK, align: 'center' });
  slam(ctx, 'MOVE THE CAMERA', CX, 400, mv + 0.0, { size: 100, color: AMB });
  slam(ctx, 'PROJECT BACK', CX, 540, pr, { size: 130, color: EM });
  // point cloud rises (lift), then shifts (move)
  const up = easeOut(clamp(lift / 0.8));
  const depthTilt = (1 - up);
  ctx.save();
  ctx.globalAlpha = clamp(lift / 0.4);
  const shift = mv > 0 ? easeInOut(clamp(mv / 1.6)) * 150 : 0;
  ctx.translate(0, depthTilt * 120);
  cloud(ctx, 680, 440, shift, { color: EM });
  ctx.restore();
  if (mv > 0) {
    label(ctx, 'camera →', 90, 650, { color: AMB, size: 32, alpha: clamp(mv / 0.3) });
    stroke(ctx, 260, 640, 260 + shift * 1.5, 640, 1, AMB, 8);
  }
}

function flow(ctx, t, env) {
  const ph = env.phase('flow');
  const j = env.cue('flow', 'jumped');
  slam(ctx, 'HOW FAR IT JUMPED', CX, 200, env.cue('flow', 'how'), { size: 74, color: DARK.dim === INK ? INK : '#3A4A45', weight: 800 });
  // arrows from old to new
  const k = easeOut(clamp(j / 0.9));
  for (const p of CLOUD) {
    const y = 330 + p.y * 330;
    const dx = 150 * (1 / p.z) * 0.45 * k;
    stroke(ctx, p.x, y, p.x + dx, y, 1, EM, 6);
    ctx.fillStyle = BLK; ctx.beginPath(); ctx.arc(p.x + dx, y, 8 + 6 * (1 - p.z), 0, Math.PI * 2); ctx.fill();
  }
  slam(ctx, '= OPTICAL FLOW', CX, 800, env.cue('flow', 'flow') + 0.0, { size: 128, color: BLK });
  const a = env.cue('flow', 'network');
  const b = env.cue('flow', 'labels');
  slam(ctx, 'NO FLOW NETWORK', CX, 960, a, { size: 84, color: '#2A3A35' });
  slam(ctx, 'NO LABELS', CX, 1080, b, { size: 84, color: '#2A3A35' });
  stroke(ctx, 110, 960, 970, 960, clamp(a / 0.5 - 0.4), ROSE, 14);
  stroke(ctx, 300, 1080, 780, 1080, clamp(b / 0.5 - 0.4), ROSE, 14);
}

function stat(ctx, t, env) {
  const ph = env.phase('static');
  // the whole world pans together: it holds still relative to itself
  const pan = Math.sin(ph.local * 1.1) * 90;
  ctx.save();
  ctx.translate(pan, 0);
  const rows = [['WALLS', 'walls', 330], ['ROADS', 'roads', 520], ['BUILDINGS', 'buildings', 710]];
  rows.forEach(([w, c, y], i) => slam(ctx, w, CX, y, env.cue('static', c), { size: i === 2 ? 138 : 170, color: INK, maxWidth: 900 }));
  ctx.restore();
  // fixed frame = the camera
  ctx.strokeStyle = EM; ctx.lineWidth = 6; ctx.setLineDash([22, 14]);
  ctx.strokeRect(70, 190, W - 140, 640);
  ctx.setLineDash([]);
  label(ctx, '◉ camera frame · moving', 90, 170, { color: EM, size: 28 });
  const ex = env.cue('static', 'exact');
  if (ex > 0) {
    ctx.save(); ctx.translate(CX, 1000); ctx.rotate(-0.06); const s = easeOutBack(clamp(ex / 0.35)); ctx.scale(s, s);
    rr(ctx, -300, -90, 600, 180, 24); ctx.fillStyle = EM; ctx.fill();
    text(ctx, 'EXACT', 0, 4, { size: 140, weight: 800, color: BLK, align: 'center', baseline: 'middle', letterSpacing: 6 });
    ctx.restore();
  }
}

function mover(ctx, t, env) {
  const ph = env.phase('mover');
  // static backdrop words, locked
  ['WALL', 'ROAD', 'WALL'].forEach((w, i) => text(ctx, w, 120 + i * 400, 330, { size: 90, weight: 800, color: 'rgba(255,255,255,0.14)', baseline: 'middle' }));
  const cam = env.cue('mover', 'camera');
  slam(ctx, 'CAMERA', CX, 230, cam > 0 ? cam : ph.local - 0.1, { size: 74, color: DARK.dim });
  const c0 = env.cue('mover', 'all');
  const lock = clamp((c0 + 0.5) / 0.4);
  glow(ctx, EM, 30, () => text(ctx, 'STILL', CX, 330, { size: 150, weight: 800, color: EM, align: 'center', baseline: 'middle', alpha: lock }));
  // the pedestrian is a word that walks sideways
  const w = env.cue('mover', 'walks');
  if (w > -0.2) {
    const k = clamp((w + 0.1) / 3.0);
    const x = lerp(-250, W + 250, easeInOut(k));
    const bob = Math.abs(Math.sin(w * 7)) * -26;
    ctx.save();
    ctx.translate(x, 760 + bob);
    ctx.rotate(Math.sin(w * 7) * 0.05);
    glow(ctx, ROSE, 40, () => text(ctx, 'WALKS', 0, 0, { size: 230, weight: 800, color: ROSE, align: 'center', baseline: 'middle' }));
    ctx.restore();
    // motion trail
    for (let i = 1; i < 5; i++) {
      const tx = x - i * 90;
      ctx.globalAlpha = 0.18 / i; text(ctx, 'WALKS', tx, 760, { size: 230, weight: 800, color: ROSE, align: 'center', baseline: 'middle' }); ctx.globalAlpha = 1;
    }
  }
  label(ctx, 'a pedestrian · sideways', 90, 960, { color: ROSE, size: 32, alpha: clamp(w / 0.5) });
}

function fail(ctx, t, env) {
  const ph = env.phase('fail');
  const pr = env.cue('fail', 'zero');
  const re = env.cue('fail', 'whole');
  label(ctx, 'predicted flow', 90, 250, { color: DARK.dim, size: 38, alpha: clamp(ph.local / 0.2) });
  slam(ctx, '0 px', 300, 400, pr > 0 ? pr : (ph.local > 0.5 ? 0.3 : -1), { size: 230, color: INK, align: 'center' });
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(90, 540); ctx.lineTo(990, 540); ctx.stroke();
  label(ctx, 'real flow', 90, 640, { color: ROSE, size: 38, alpha: clamp(re / 0.3 + 0.3) });
  const k = easeOut(clamp(re / 1.0));
  if (re > -0.2) {
    stroke(ctx, 90, 800, 90 + 760 * k, 800, 1, ROSE, 40);
    ctx.fillStyle = ROSE; ctx.beginPath();
    const ax = 90 + 760 * k;
    ctx.moveTo(ax, 740); ctx.lineTo(ax + 110, 800); ctx.lineTo(ax, 860); ctx.closePath(); ctx.fill();
    glow(ctx, ROSE, 36, () => text(ctx, `${counter(0, 140, k)} px`, CX, 960, { size: 200, weight: 800, color: ROSE, align: 'center', baseline: 'middle' }));
  }
  const nk = env.cue('fail', 'never');
  if (nk > 0) {
    const g = Math.sin(nk * 40) * (nk < 0.4 ? 8 : 0);
    text(ctx, 'THE MATH NEVER KNEW', CX + g, 1120, { size: 62, weight: 800, color: '#FFD9DC', align: 'center', baseline: 'middle', maxWidth: 960, alpha: clamp(nk / 0.2) });
  }
}

function why(ctx, t, env) {
  const ph = env.phase('why');
  slam(ctx, 'REPROJECTION', CX, 230, ph.local - 0.1, { size: 112, color: BLK });
  text(ctx, 'EXPLAINS', CX, 340, { size: 48, weight: 800, family: 'mono', color: 'rgba(0,0,0,0.6)', align: 'center', letterSpacing: 14, alpha: clamp(env.cue('why', 'explains') / 0.2) });
  slam(ctx, 'CAMERA', CX, 510, env.cue('why', 'camera'), { size: 200, color: BLK });
  slam(ctx, 'MOTION.', CX, 690, env.cue('why', 'motion'), { size: 200, color: BLK });
  const n = env.cue('why', 'nothing');
  slam(ctx, 'ONLY.', CX, 860, n, { size: 130, color: '#fff', glowColor: null, from: 1.4 });
  const iv = env.cue('why', 'invisible');
  const flick = iv > 0 ? 0.25 + 0.75 * (Math.sin(iv * 18) * 0.5 + 0.5) * (1 - clamp(iv / 1.4)) : 0;
  const mv = env.cue('why', 'independent');
  if (mv > 0) {
    text(ctx, 'INDEPENDENT MOVERS', CX, 1030, { size: 70, weight: 800, color: '#7A1220', align: 'center', baseline: 'middle', alpha: iv > 0 ? Math.max(flick, 0.12) : clamp(mv / 0.2), maxWidth: 960 });
    if (iv > 0) stroke(ctx, 140, 1030, 940, 1030, clamp(iv / 0.5), '#7A1220', 12);
  }
}

function not(ctx, t, env) {
  const ph = env.phase('not');
  const a = env.cue('not', 'focal');
  const b = env.cue('not', 'stereo');
  const rows = [['FOCAL LENGTH', a, 300, 'MoGe predicts it'], ['STEREO RIG', b, 640, 'one camera is enough']];
  rows.forEach(([w, at, y, note]) => {
    slam(ctx, w, CX, y, at, { size: 150, color: INK });
    const k = clamp((at - 0.5) / 0.4);
    stroke(ctx, 100, y, 980, y, k, ROSE, 18);
    label(ctx, note, CX, y + 105, { align: 'center', color: EM, size: 34, alpha: k });
  });
  const m = env.cue('not', 'monocular');
  if (m > 0) {
    glow(ctx, EM, 36, () => text(ctx, 'MONOCULAR.', CX, 960, { size: 150, weight: 800, color: EM, align: 'center', baseline: 'middle', alpha: clamp(m / 0.2), maxWidth: 960 }));
  }
  const f = env.cue('not', 'fine');
  slam(ctx, 'AND FINE.', CX, 1110, f, { size: 80, color: INK, from: 1.3 });
}

function lock(ctx, t, env) {
  const ph = env.phase('lock');
  slam(ctx, 'DEPTH EXPLAINS', CX, 300, ph.local - 0.15, { size: 118, color: BLK });
  slam(ctx, 'THE CAMERA.', CX, 470, env.cue('lock', 'camera'), { size: 170, color: BLK });
  const w = env.cue('lock', 'walker');
  slam(ctx, 'NOT', CX, 700, env.cue('lock', 'can') + 0.1 > 0 ? env.cue('lock', 'can') : -1, { size: 90, color: '#fff' });
  if (w > -0.1) {
    const k = easeOut(clamp(w / 1.4));
    ctx.save(); ctx.translate(CX + k * 40, 900); ctx.rotate(0.03 * Math.sin(w * 6));
    text(ctx, 'THE WALKER.', 0, 0, { size: 170, weight: 800, color: ROSE === '' ? INK : '#fff', align: 'center', baseline: 'middle', maxWidth: 960 });
    ctx.restore();
  }
  const out = easeOut(clamp(env.cue('lock', 'walker') / 1.5));
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 12;
  stroke(ctx, 120, 900, 960, 900, clamp(w / 0.5 - 0.5), BLK, 14);
  void out;
}

const SHOTS = { hook, unproject, reproject, flow, static: stat, mover, fail, why, not, lock };

export default defineVideo({
  id: 47,
  accent: 'emerald',
  backdrop: false,
  draw(ctx, t, env) {
    const key = env.key;
    ctx.fillStyle = BG[key] || BLK;
    ctx.fillRect(0, 0, W, H);
    // slight diagonal sheen on flood colours
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    (SHOTS[key] || lock)(ctx, t, env);
    { const f = ctx.createLinearGradient(0, 1050, 0, 1250); f.addColorStop(0, 'rgba(8,8,10,0)'); f.addColorStop(1, 'rgba(8,8,10,1)'); ctx.fillStyle = f; ctx.fillRect(0, 1050, W, H - 1050); }
    const ph = env.phase(key);
    if (env.beatIndex > 0) transition(ctx, clamp(ph.local / 0.18), { kind: 'flash', colour: '#ffffff' });
    vignette(ctx, 0.45);
    grain(ctx, t, 0.05);
  },
});
