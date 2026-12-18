// Q15 · "The Vanisher" — format: villain-origin (comic panels, halftone, impact frames, hero/villain colour split).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, withAlpha, rng,
} from '../lib/kit.js';

const CX = W / 2;
const VIL = NEON.rose;      // villain colour
const HERO = NEON.sky;      // hero colour
const GOLD = NEON.amber;
const PX = 60, PY = 130, PW = 960, PH = 1020;   // main comic panel
const sig = (x) => 1 / (1 + Math.exp(-x));

/** halftone dots fading away from (fx, fy). */
const HT = new Map();
function halftone(ctx, x, y, w, h, col, a = 0.35, fx = 0.5, fy = 0.5, step = 44) {
  const key = [x, y, w, h, fx, fy, step].join();
  let path = HT.get(key);
  if (!path) {
    path = [];
    const maxD = Math.hypot(w, h) * 0.6;
    for (let j = 0; j * step < h + step; j++) {
      for (let i = 0; i * step < w + step; i++) {
        const px = x + i * step + (j % 2) * step / 2, py = y + j * step;
        const d = Math.hypot(px - (x + w * fx), py - (y + h * fy)) / maxD;
        const r = Math.max(0, (1 - d) * step * 0.4);
        if (r > 1) path.push(px, py, r);
      }
    }
    HT.set(key, path);
  }
  ctx.fillStyle = withAlpha(col, a);
  ctx.beginPath();
  for (let k = 0; k < path.length; k += 3) { ctx.moveTo(path[k] + path[k + 2], path[k + 1]); ctx.arc(path[k], path[k + 1], path[k + 2], 0, 6.2832); }
  ctx.fill();
}

/** radial speed lines for impact frames. */
function speedLines(ctx, cx, cy, col, p, n = 46) {
  const r = rng(7);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.06;
    const w = 0.02 + r() * 0.025;
    const r0 = 150 + r() * 200 + (1 - clamp(p)) * 300, r1 = 1300;
    ctx.moveTo(cx + Math.cos(a - w) * r0, cy + Math.sin(a - w) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a + w) * r0, cy + Math.sin(a + w) * r0);
  }
  ctx.fillStyle = withAlpha(col, 0.55 * clamp(p));
  ctx.fill();
}

/** comic panel: white border, dark inside, clipped content drawn in panel-local coords (0..PW, 0..PH). */
function panel(ctx, t, { bg = '#0b0710', tint = VIL, rot = -0.004, x = PX, y = PY, w = PW, h = PH, halftoneA = 0.25, fx = 0.5, fy = 0.4 }, content) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  ctx.translate(-w / 2, -h / 2);
  rr(ctx, 0, 0, w, h, 14);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, w, h, 14);
  ctx.clip();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (halftoneA) halftone(ctx, 0, 0, w, h, tint, halftoneA, fx, fy);
  content(ctx);
  ctx.restore();
  rr(ctx, 0, 0, w, h, 14);
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#f6f1e3';
  ctx.stroke();
  ctx.restore();
}

function tag(ctx, str, x, y, col = GOLD, ink = '#120a00') {
  ctx.save();
  ctx.font = '800 30px "SF Mono", ui-monospace, monospace';
  const w = str.length * 21 + 50;
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, 58);
  ctx.restore();
  text(ctx, str.toUpperCase(), x + 20, y + 42, { size: 30, weight: 800, family: 'mono', color: ink, letterSpacing: 3 });
}

/** speech bubble with a tail pointing at (tx, ty). */
function bubble(ctx, x, y, w, h, str, tx, ty, { col = '#f6f1e3', ink = '#150a14', p = 1, size = 46, dark = false } = {}) {
  if (p <= 0) return;
  const k = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(k, k);
  ctx.translate(-(x + w / 2), -(y + h / 2));
  rr(ctx, x, y, w, h, 40);
  ctx.fillStyle = dark ? '#190a16' : col;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = dark ? VIL : '#150a14';
  ctx.stroke();
  const bx = clamp(tx, x + 70, x + w - 70);
  ctx.beginPath();
  ctx.moveTo(bx - 28, y + h - 4);
  ctx.lineTo(tx, ty);
  ctx.lineTo(bx + 28, y + h - 4);
  ctx.closePath();
  ctx.fillStyle = dark ? '#190a16' : col;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx - 24, y + h - 2); ctx.lineTo(bx + 24, y + h - 2); ctx.strokeStyle = dark ? '#190a16' : col; ctx.lineWidth = 9; ctx.stroke();
  text(ctx, str, x + w / 2, y + h / 2 + size * 0.34, { size, weight: 800, family: 'display', color: dark ? '#ffd5e4' : ink, align: 'center' });
  ctx.restore();
}

/** map plot coords. */
function mapper(x0, y0, w, h, xmin, xmax, ymin, ymax) {
  return { X: (v) => x0 + ((v - xmin) / (xmax - xmin)) * w, Y: (v) => y0 + h - ((v - ymin) / (ymax - ymin)) * h };
}
function curve(ctx, m, f, xmin, xmax, col, wd = 10, n = 80, blur = 20) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const x = lerp(xmin, xmax, i / n); pts.push([m.X(x), m.Y(f(x))]); }
  neonPath(ctx, pts, { colour: col, width: wd, blur });
}
function axes(ctx, m, x0, y0, w, h, ox, oy) {
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, m.Y(oy)); ctx.lineTo(x0 + w, m.Y(oy));
  ctx.moveTo(m.X(ox), y0); ctx.lineTo(m.X(ox), y0 + h);
  ctx.stroke();
}

// ── shots ────────────────────────────────────────────────────────────────────
function shotSilhouette(ctx, t, env) {
  const ph = env.phase('silhouette');
  panel(ctx, t, { tint: VIL, halftoneA: 0.35, fx: 0.5, fy: 0.45 }, (c) => {
    speedLines(c, 480, 480, VIL, 0.35 * clamp(ph.local), 38);
    const m = mapper(130, 220, 700, 600, -6, 6, 0, 1);
    // the silhouette: dark S with red rim
    const pts = [];
    for (let i = 0; i <= 80; i++) { const x = lerp(-6, 6, i / 80); pts.push([m.X(x), m.Y(sig(x))]); }
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = VIL; c.lineWidth = 92; c.shadowColor = VIL; c.shadowBlur = 50;
    c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = '#050207'; c.lineWidth = 78; c.stroke();
    c.restore();
    // eyes
    const bl = clamp(Math.sin(t * 1.3) * 8 + 7, 0.1, 1);
    const ex = m.X(0), ey = m.Y(0.5);
    [-26, 26].forEach((dx) => glow(c, '#ffe9f1', 22, () => { c.fillStyle = '#ffe9f1'; c.beginPath(); c.ellipse(ex + dx, ey, 12, 5 + 9 * bl, -dx * 0.012, 0, 7); c.fill(); }));
    tag(c, 'Issue #15 · origin story', 28, 28);
    const k = clamp(env.cue('silhouette', 'erased') / 0.5);
    if (k > 0) {
      c.save(); c.globalAlpha = k;
      for (let i = 0; i < 6; i++) neonPath(c, [[110 + i * 140, 930], [140 + i * 140, 930 - (1 - k * 0.2) * 70 * ((i % 3) + 1)]], { colour: HERO, width: 5, p: 1 - k * 0.8, blur: 8 });
      c.restore();
    }
    label(c, 'a gradient has been erased', 480, 975, { align: 'center', color: DARK.dim, size: 24, alpha: k });
  });
}

function shotName(ctx, t, env) {
  const ph = env.phase('name');
  panel(ctx, t, { tint: VIL, halftoneA: 0.3 }, (c) => {
    speedLines(c, 480, 430, VIL, 0.6, 52);
    const k1 = easeOutBack(clamp(ph.local / 0.4));
    c.save(); c.translate(480, 330); c.rotate(-0.06); c.scale(k1, k1);
    glow(c, VIL, 50, () => text(c, 'THE', 0, 0, { size: 130, weight: 800, family: 'display', color: '#fff', align: 'center' }));
    c.restore();
    const k2 = easeOutBack(clamp((ph.local - 0.3) / 0.45));
    c.save(); c.translate(480, 500); c.rotate(-0.06); c.scale(k2, k2);
    glow(c, VIL, 60, () => text(c, 'VANISHER', 0, 0, { size: 190, weight: 800, family: 'display', color: VIL, align: 'center', letterSpacing: -6 }));
    c.restore();
    const f = clamp(env.cue('name', 'sigmoid') / 0.4);
    if (f > 0) {
      c.save(); c.globalAlpha = f;
      rr(c, 90, 680, 780, 170, 24); c.fillStyle = 'rgba(0,0,0,0.7)'; c.fill(); c.lineWidth = 4; c.strokeStyle = VIL; c.stroke();
      label(c, 'real name', 480, 735, { align: 'center', color: VIL, size: 26 });
      text(c, 'σ(x) = 1 / (1 + e⁻ˣ)', 480, 815, { size: 62, weight: 800, family: 'mono', color: '#fff', align: 'center' });
      c.restore();
    }
  });
}

function shotOrigin(ctx, t, env) {
  const ph = env.phase('origin');
  panel(ctx, t, { tint: GOLD, bg: '#120d05', halftoneA: 0.18 }, (c) => {
    tag(c, 'flashback', 28, 28);
    const m = mapper(110, 250, 740, 520, -6, 6, -0.05, 1.05);
    axes(c, m, 110, 250, 740, 520, 0, 0);
    const k = easeInOut(clamp(env.cue('origin', 'smoothed') / 1.4));
    const steep = lerp(60, 1, k);
    curve(c, m, (x) => sig(steep * x), -6, 6, k > 0.2 ? VIL : GOLD, 12, 200);
    label(c, k < 0.5 ? 'hard step: zero, then one' : 'smoothed into an s-curve', 480, 850, { align: 'center', color: k < 0.5 ? GOLD : VIL, size: 30 });
    if (k < 0.5) text(c, 'slope = 0 almost everywhere', 480, 910, { size: 40, weight: 800, family: 'mono', color: '#ffe9b0', align: 'center', alpha: 1 - k * 2 });
  });
}

function shotSmooth(ctx, t, env) {
  panel(ctx, t, { tint: VIL, halftoneA: 0.2 }, (c) => {
    const m = mapper(110, 250, 740, 520, -6, 6, -0.05, 1.05);
    axes(c, m, 110, 250, 740, 520, 0, 0);
    [0, 1].forEach((v) => { c.setLineDash([14, 12]); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(110, m.Y(v)); c.lineTo(850, m.Y(v)); c.stroke(); c.setLineDash([]); });
    curve(c, m, sig, -6, 6, VIL, 12, 120);
    label(c, '1', 880, m.Y(1) + 8, { color: DARK.dim, size: 30 });
    label(c, '0', 880, m.Y(0) + 8, { color: DARK.dim, size: 30 });
    const a = easeOutBack(clamp(env.cue('smooth', 'differentiable') / 0.4));
    const b = easeOutBack(clamp(env.cue('smooth', 'bounded') / 0.4));
    const p = easeOutBack(clamp(env.cue('smooth', 'perfect') / 0.5));
    [['differentiable', a, 860], ['bounded in (0, 1)', b, 925]].forEach(([s, k, y]) => {
      if (k <= 0) return;
      c.save(); c.translate(480, y); c.scale(k, k);
      text(c, '✓ ' + s, 0, 0, { size: 46, weight: 800, family: 'mono', color: '#b8ffd6', align: 'center' });
      c.restore();
    });
    if (p > 0) { c.save(); c.translate(480, 140); c.rotate(-0.05); c.scale(p, p); glow(c, GOLD, 30, () => text(c, 'PERFECT?', 0, 0, { size: 110, weight: 800, family: 'display', color: GOLD, align: 'center' })); c.restore(); }
  });
}

function shotFlaw(ctx, t, env) {
  const ph = env.phase('flaw');
  panel(ctx, t, { tint: VIL, halftoneA: 0.2 }, (c) => {
    const m = mapper(110, 360, 740, 400, -8, 8, 0, 0.3);
    axes(c, m, 110, 360, 740, 400, 0, 0);
    const d = (x) => sig(x) * (1 - sig(x));
    // tails shade
    [[-8, -5], [5, 8]].forEach(([a, b]) => { c.fillStyle = 'rgba(255,79,139,0.16)'; c.fillRect(m.X(a), 360, m.X(b) - m.X(a), 400); });
    c.setLineDash([12, 10]); c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.moveTo(110, m.Y(0.25)); c.lineTo(850, m.Y(0.25)); c.stroke(); c.setLineDash([]);
    curve(c, m, d, -8, 8, VIL, 12, 120);
    const q = clamp(env.cue('flaw', 'quarter') / 0.5);
    label(c, "sigmoid's slope", 480, 270, { align: 'center', color: VIL, size: 30 });
    glow(c, GOLD, 30, () => text(c, 'max 0.25', 480, 345, { size: 66, weight: 800, family: 'mono', color: GOLD, align: 'center', alpha: 0.3 + 0.7 * q }));
    const px = m.X(0), py = m.Y(0.25);
    glow(c, GOLD, 26, () => { c.fillStyle = GOLD; c.beginPath(); c.arc(px, py, 16 + 3 * Math.sin(t * 6), 0, 7); c.fill(); });
    const tl = clamp(env.cue('flaw', 'tails') / 0.5);
    if (tl > 0) {
      c.save(); c.globalAlpha = tl;
      text(c, '≈ 0', m.X(-6.5), m.Y(0.02) - 60, { size: 60, weight: 800, family: 'mono', color: '#ffd5e4', align: 'center' });
      text(c, '≈ 0', m.X(6.5), m.Y(0.02) - 60, { size: 60, weight: 800, family: 'mono', color: '#ffd5e4', align: 'center' });
      label(c, 'slope at x = 5:  0.0066', 480, 860, { align: 'center', color: '#ffd5e4', size: 30 });
      c.restore();
    }
    bubble(c, 190, 880, 580, 100, 'Never more than a quarter.', 480, 1010, { dark: true, p: clamp(ph.local / 0.4), size: 36 });
  });
}

function shotChain(ctx, t, env) {
  const ph = env.phase('chain');
  panel(ctx, t, { tint: HERO, bg: '#050912', halftoneA: 0.18 }, (c) => {
    tag(c, 'how backprop works', 28, 28, HERO, '#021018');
    const xs = [150, 400, 650, 880];
    xs.forEach((x, i) => {
      const k = easeOutBack(clamp((ph.local - i * 0.25) / 0.4));
      if (k <= 0) return;
      c.save(); c.translate(x, 400); c.scale(k, k);
      rr(c, -80, -70, 160, 140, 24); c.fillStyle = withAlpha(HERO, 0.18); c.fill(); c.lineWidth = 5; c.strokeStyle = HERO; c.stroke();
      text(c, `L${4 - i}`, 0, 20, { size: 64, weight: 800, family: 'mono', color: '#e6f8ff', align: 'center' });
      c.restore();
    });
    // right-to-left gradient arrows
    for (let i = 3; i > 0; i--) {
      const p = clamp((ph.local - 0.6 - (3 - i) * 0.3) / 0.4);
      neonPath(c, [[xs[i] - 90, 400], [xs[i - 1] + 90, 400]], { colour: GOLD, width: 8, p, blur: 10 });
      if (p > 0.6) text(c, '× slope', (xs[i] + xs[i - 1]) / 2, 330, { size: 32, weight: 800, family: 'mono', color: GOLD, align: 'center', alpha: p });
    }
    label(c, 'gradient flows  ←  backward', 480, 560, { align: 'center', color: GOLD, size: 28 });
    const f = clamp(env.cue('chain', 'times') / 0.5);
    c.save(); c.globalAlpha = f;
    rr(c, 60, 680, 840, 200, 30); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(); c.lineWidth = 4; c.strokeStyle = HERO; c.stroke();
    text(c, 'gradient here =', 480, 760, { size: 42, weight: 700, family: 'mono', color: DARK.inkSoft, align: 'center' });
    text(c, 'gradient above × local slope', 480, 830, { size: 46, weight: 800, family: 'mono', color: '#fff', align: 'center' });
    c.restore();
  });
}

const LAYERS = ['0.25', '0.063', '0.016', '0.0039', '0.00098', '2.4e-4', '6.1e-5', '1.5e-5', '3.8e-6', '9.5e-7'];
function shotRampage(ctx, t, env) {
  const ph = env.phase('rampage');
  panel(ctx, t, { tint: VIL, halftoneA: 0.15, fy: 0.8 }, (c) => {
    tag(c, 'the rampage', 28, 24);
    label(c, 'gradient reaching each layer (slope 0.25 per layer)', 480, 130, { align: 'center', color: DARK.dim, size: 22 });
    const reveal = clamp(ph.local / (ph.dur * 0.78)) * 10;
    for (let i = 0; i < 10; i++) {
      const y = 170 + i * 80;
      const k = easeOut(clamp(reveal - i));
      if (k <= 0) continue;
      const v = Math.pow(0.25, i + 1);
      const frac = clamp((Math.log10(v) + 6.5) / 6.5);
      text(c, `L${10 - i}`, 70, y + 48, { size: 34, weight: 800, family: 'mono', color: DARK.dim });
      rr(c, 150, y + 10, 560, 50, 14); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill();
      rr(c, 150, y + 10, Math.max(12, 560 * frac * k), 50, 14);
      c.fillStyle = i < 3 ? HERO : mix2(i);
      glow(c, c.fillStyle, 14, () => c.fill());
      text(c, LAYERS[i], 880, y + 48, { size: 38, weight: 800, family: 'mono', color: i > 6 ? '#ffd5e4' : '#fff', align: 'right' });
    }
    const f = clamp(env.cue('rampage', 'million') / 0.5);
    if (f > 0) {
      c.save(); c.translate(480, 960); c.rotate(-0.04); c.scale(easeOutBack(f), easeOutBack(f));
      glow(c, VIL, 40, () => text(c, '≈ 1 in a million', 0, 0, { size: 84, weight: 800, family: 'display', color: VIL, align: 'center' }));
      c.restore();
    }
  });
}
function mix2(i) { return i < 6 ? NEON.violet : VIL; }

function shotQuiet(ctx, t, env) {
  const ph = env.phase('quiet');
  panel(ctx, t, { tint: VIL, bg: '#030106', halftoneA: 0.12 }, (c) => {
    speedLines(c, 480, 380, VIL, 0.25, 30);
    bubble(c, 100, 150, 760, 190, 'I do enjoy the quiet.', 560, 470, { dark: true, p: clamp(ph.local / 0.5), size: 58 });
    // flatline
    const y = 760;
    const pts = [];
    for (let i = 0; i <= 60; i++) pts.push([40 + i * 14, y + (i < 6 ? -Math.sin(i * 1.2) * (60 - i * 10) : Math.sin(i * 0.6 + t * 3) * 1.5)]);
    neonPath(c, pts, { colour: HERO, width: 7, p: easeOut(clamp(ph.local / 1.5)), blur: 14 });
    label(c, 'gradient at layer 1', 480, 850, { align: 'center', color: HERO, size: 26 });
    const f = clamp(env.cue('quiet', 'nothing') / 0.5);
    if (f > 0) glow(c, '#fff', 30, () => text(c, 'NOTHING.', 480, 960, { size: 90, weight: 800, family: 'display', color: '#fff', align: 'center', alpha: f }));
  });
}

function shotVictims(ctx, t, env) {
  const ph = env.phase('victims');
  panel(ctx, t, { tint: VIL, halftoneA: 0.15 }, (c) => {
    tag(c, 'the victims', 28, 24);
    for (let i = 0; i < 6; i++) {
      const frozen = i < 3;
      const x = 80 + i * 140;
      const h = 360 - i * 20;
      const k = easeOutBack(clamp((ph.local - i * 0.12) / 0.4));
      c.save(); c.translate(x + 50, 520); c.scale(1, k);
      rr(c, -50, -h / 2, 100, h, 20);
      c.fillStyle = frozen ? 'rgba(160,170,190,0.18)' : withAlpha(HERO, 0.3); c.fill();
      c.lineWidth = 5; c.strokeStyle = frozen ? '#8a93a8' : HERO; c.stroke();
      c.restore();
      // update arrows: tiny for frozen, big for late
      const len = frozen ? 8 + 4 * Math.sin(t * 3 + i) : 80;
      neonPath(c, [[x + 50, 780], [x + 50, 780 - len]], { colour: frozen ? '#8a93a8' : HERO, width: frozen ? 5 : 12, blur: frozen ? 0 : 16 });
    }
    label(c, 'early layers', 230, 330, { align: 'center', color: '#a8b0c4', size: 24 });
    label(c, 'late layers', 700, 330, { align: 'center', color: HERO, size: 24 });
    label(c, 'weight update size', 480, 840, { align: 'center', color: DARK.dim, size: 24 });
    const f = clamp(env.cue('victims', 'frozen') / 0.5);
    if (f > 0) glow(c, VIL, 30, () => text(c, 'barely move', 250, 900, { size: 56, weight: 800, family: 'display', color: '#ffd5e4', align: 'center', alpha: f }));
  });
}

function shotHeroes(ctx, t, env) {
  const ph = env.phase('heroes');
  panel(ctx, t, { tint: HERO, bg: '#040a14', halftoneA: 0.3, fy: 0.3 }, (c) => {
    speedLines(c, 480, 460, HERO, 0.4, 40);
    tag(c, 'enter: the heroes', 28, 24, HERO, '#021018');
    [['ReLU', 140], ['INIT', 480], ['BATCH\nNORM', 820]].forEach(([n, x], i) => {
      const k = easeOutBack(clamp((ph.local - 0.25 - i * 0.3) / 0.45));
      if (k <= 0) return;
      c.save(); c.translate(x, 560); c.scale(k, k);
      rr(c, -140, -200, 280, 400, 28); c.fillStyle = withAlpha(HERO, 0.14); c.fill(); c.lineWidth = 6; c.strokeStyle = HERO; c.stroke();
      glow(c, HERO, 20, () => { c.fillStyle = HERO; c.beginPath(); c.arc(0, -90, 54, 0, 7); c.fill(); });
      n.split('\n').forEach((ln, li) => text(c, ln, 0, 70 + li * 54, { size: n.length > 5 ? 46 : 56, weight: 800, family: 'display', color: '#fff', align: 'center' }));
      label(c, 'partial fix', 0, 160, { align: 'center', color: HERO, size: 20 });
      c.restore();
    });
  });
}

function shotRelu(ctx, t, env) {
  const ph = env.phase('relu');
  panel(ctx, t, { tint: HERO, bg: '#040a14', halftoneA: 0.18 }, (c) => {
    tag(c, 'hero 1 · relu', 28, 24, HERO, '#021018');
    const m = mapper(110, 220, 740, 560, -4, 4, -0.5, 4);
    axes(c, m, 110, 220, 740, 560, 0, 0);
    curve(c, m, (x) => Math.max(0, x), -4, 4, HERO, 14, 80);
    const k = clamp(env.cue('relu', 'slope') / 0.5);
    if (k > 0) {
      c.save(); c.globalAlpha = k;
      neonPath(c, [[m.X(1.2), m.Y(1.2)], [m.X(3.2), m.Y(3.2)]], { colour: GOLD, width: 6, dash: [14, 10], blur: 8 });
      glass(c, 300, 140, 360, 80, { r: 20 });
      text(c, 'slope = 1', 480, 196, { size: 52, weight: 800, family: 'mono', color: GOLD, align: 'center' });
      c.restore();
    }
    const n = clamp(env.cue('relu', 'shrink') / 0.5);
    label(c, 'nothing to shrink', 480, 880, { align: 'center', color: '#b8ffd6', size: 32, alpha: n });
    text(c, '1 × 1 × 1 × 1 = 1', 480, 950, { size: 54, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: n });
  });
}

function shotInit(ctx, t, env) {
  const ph = env.phase('init');
  panel(ctx, t, { tint: HERO, bg: '#040a14', halftoneA: 0.18 }, (c) => {
    tag(c, 'hero 2 · initialization', 28, 24, HERO, '#021018');
    const m = mapper(110, 250, 740, 380, -8, 8, 0, 1);
    axes(c, m, 110, 250, 740, 380, 0, 0);
    curve(c, m, sig, -8, 8, VIL, 9, 100);
    c.fillStyle = 'rgba(61,255,154,0.12)'; c.fillRect(m.X(-2), 250, m.X(2) - m.X(-2), 380);
    const r = rng(5);
    const k = clamp(ph.local / 1.0);
    const bad = clamp(env.cue('init', 'init') / 0.01) ;
    for (let i = 0; i < 40; i++) {
      const g = (r() + r() + r() - 1.5) * 2;           // roughly normal
      const wide = g * 5.2, good = g * 1.4;
      const x = lerp(wide, good, easeInOut(clamp((env.cue('init', 'start') - 0.1) / 1.0)));
      const inTail = Math.abs(x) > 4.5;
      c.fillStyle = inTail ? VIL : '#3dff9a';
      c.beginPath(); c.arc(m.X(clamp(x, -7.8, 7.8)), m.Y(sig(clamp(x, -7.8, 7.8))), 10, 0, 7); c.fill();
    }
    label(c, 'flat tails', 215, 700, { align: 'center', color: '#ffd5e4', size: 26 });
    label(c, 'flat tails', 745, 700, { align: 'center', color: '#ffd5e4', size: 26 });
    label(c, 'healthy slope', 480, 700, { align: 'center', color: '#b8ffd6', size: 26 });
    text(c, 'start values near the middle', 480, 860, { size: 44, weight: 800, family: 'display', color: '#fff', align: 'center', alpha: clamp(env.cue('init', 'healthy') / 0.5) });
  });
}

function shotNorm(ctx, t, env) {
  const ph = env.phase('norm');
  panel(ctx, t, { tint: HERO, bg: '#040a14', halftoneA: 0.18 }, (c) => {
    tag(c, 'hero 3 · batch norm', 28, 24, HERO, '#021018');
    const m = mapper(110, 250, 740, 380, -8, 8, 0, 1);
    axes(c, m, 110, 250, 740, 380, 0, 0);
    curve(c, m, sig, -8, 8, VIL, 9, 100);
    const k = easeInOut(clamp(env.cue('norm', 'centered') / 1.0));
    const shift = lerp(4.5, 0, k);
    const sd = lerp(2.4, 1.0, k);
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const x = lerp(-8, 8, i / 60);
      pts.push([m.X(x), 820 - 150 * Math.exp(-((x - shift) ** 2) / (2 * sd * sd))]);
    }
    neonPath(c, pts, { colour: '#3dff9a', width: 10 });
    label(c, "layer's inputs", 480, 890, { align: 'center', color: '#b8ffd6', size: 28 });
    const s = clamp(env.cue('norm', 'steepest') / 0.5);
    if (s > 0) {
      c.save(); c.globalAlpha = s;
      glow(c, GOLD, 24, () => { c.strokeStyle = GOLD; c.lineWidth = 6; c.beginPath(); c.arc(m.X(0), m.Y(0.5), 60, 0, 7); c.stroke(); });
      text(c, 'steepest here', 480, 190, { size: 50, weight: 800, family: 'display', color: GOLD, align: 'center' });
      c.restore();
    }
  });
}

function shotBlow(ctx, t, env) {
  const ph = env.phase('blow');
  panel(ctx, t, { tint: GOLD, bg: '#0f0a02', halftoneA: 0.35, fy: 0.35 }, (c) => {
    speedLines(c, 480, 420, GOLD, clamp(ph.local * 2), 54);
    tag(c, 'the final blow', 28, 24);
    // residual block
    const f = easeOut(clamp(ph.local / 0.6));
    c.globalAlpha = 0.3 + 0.7 * f;
    glow(c, HERO, 24, () => { rr(c, 330, 330, 300, 160, 28); c.fillStyle = withAlpha(HERO, 0.25); c.fill(); c.lineWidth = 6; c.strokeStyle = HERO; c.stroke(); });
    text(c, 'F(x)', 480, 430, { size: 72, weight: 800, family: 'mono', color: '#fff', align: 'center' });
    neonPath(c, [[110, 410], [330, 410]], { colour: HERO, width: 8, blur: 10 });
    neonPath(c, [[630, 410], [850, 410]], { colour: HERO, width: 8, blur: 10 });
    text(c, 'x', 80, 430, { size: 60, weight: 800, family: 'mono', color: '#fff', align: 'center' });
    text(c, 'y', 890, 430, { size: 60, weight: 800, family: 'mono', color: '#fff', align: 'center' });
    // bypass
    const sp = clamp(env.cue('blow', 'shortcut') / 0.8);
    neonPath(c, [[170, 410], [170, 250], [790, 250], [790, 410]], { colour: GOLD, width: 14, p: easeOut(sp), blur: 28 });
    // gradient dot riding the bypass
    if (sp > 0.99) { const u = (t * 0.7) % 1; const pts = [[790, 410], [790, 250], [170, 250], [170, 410]]; const L = [160, 620, 160]; const d = u * 940; let x = 790, y = 410; if (d < 160) y = 410 - d; else if (d < 780) { y = 250; x = 790 - (d - 160); } else { x = 170; y = 250 + (d - 780); } glow(c, '#fff', 20, () => { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); }); }
    c.globalAlpha = 1;
    const id = clamp(env.cue('blow', 'identity') / 0.5);
    label(c, 'identity path', 480, 215, { align: 'center', color: GOLD, size: 28, alpha: id });
    const m1 = easeOutBack(clamp(env.cue('blow', 'one') / 0.4));
    if (m1 > 0) { c.save(); c.translate(480, 640); c.scale(m1, m1); glow(c, GOLD, 40, () => text(c, '× 1', 0, 0, { size: 170, weight: 800, family: 'display', color: GOLD, align: 'center' })); c.restore(); }
    const fm = clamp(env.cue('blow', 'quarter') / 0.5);
    text(c, 'dy/dx = 1 + F′(x)', 480, 860, { size: 56, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: clamp(ph.local / 0.8) });
    label(c, 'not × 0.25', 480, 930, { align: 'center', color: VIL, size: 30, alpha: fm });
  });
}

function shotDefeat(ctx, t, env) {
  const ph = env.phase('defeat');
  panel(ctx, t, { tint: VIL, bg: '#080309', halftoneA: 0.2 }, (c) => {
    speedLines(c, 480, 450, '#fff', 0.15 * (1 - clamp(ph.local / 1)), 40);
    const m = mapper(130, 260, 700, 460, -6, 6, 0, 1);
    const crack = easeOut(clamp(ph.local / 1.2));
    const r = rng(12);
    for (let i = 0; i < 14; i++) {
      const x1 = lerp(-6, 6, i / 14), x2 = lerp(-6, 6, (i + 1) / 14);
      const dx = (r() - 0.5) * 140 * crack, dy = (60 + r() * 380) * crack * crack, rot = (r() - 0.5) * 1.2 * crack;
      c.save(); c.translate(m.X(x1) + dx, m.Y(sig(x1)) + dy); c.rotate(rot); c.globalAlpha = 1 - crack * 0.5;
      neonPath(c, [[0, 0], [m.X(x2) - m.X(x1), m.Y(sig(x2)) - m.Y(sig(x1))]], { colour: VIL, width: 16, blur: 14 });
      c.restore();
    }
    bubble(c, 220, 130, 520, 110, 'Impossible.', 480, 330, { dark: true, p: clamp(env.cue('defeat', 'impossible') / 0.4 + 0.01), size: 62 });
    const f = clamp(env.cue('defeat', 'smooth') / 0.5);
    if (f > 0) text(c, 'I was so smooth…', 480, 930, { size: 54, weight: 800, family: 'display', color: '#ffd5e4', align: 'center', alpha: f });
  });
}

function shotRule(ctx, t, env) {
  const ph = env.phase('rule');
  panel(ctx, t, { tint: GOLD, bg: '#0b0803', halftoneA: 0.3 }, (c) => {
    speedLines(c, 480, 480, GOLD, 0.2, 40);
    bigType(c, 'SMALL', 480, 330, { size: 180, p: clamp(ph.local / 0.5), glowColor: GOLD });
    bigType(c, 'SLOPES,', 480, 520, { size: 180, p: clamp((ph.local - 0.4) / 0.5), glowColor: GOLD });
    bigType(c, 'MULTIPLIED,', 480, 690, { size: 120, p: clamp((ph.local - 1.0) / 0.6), color: HERO, glowColor: HERO });
    bigType(c, 'BECOME SILENCE.', 480, 860, { size: 96, p: clamp((ph.local - 1.7) / 0.7), color: VIL, glowColor: VIL });
  });
}

function shotPost(ctx, t, env) {
  const ph = env.phase('post');
  panel(ctx, t, { tint: HERO, bg: '#02040a', halftoneA: 0.1 }, (c) => {
    tag(c, 'post-credits scene', 28, 24, '#fff', '#000');
    const m = mapper(110, 260, 740, 460, -4, 4, -0.5, 4);
    axes(c, m, 110, 260, 740, 460, 0, 0);
    curve(c, m, (x) => Math.max(0, x), -4, 4, HERO, 12, 80);
    const d = clamp(env.cue('post', 'zero') / 0.5);
    neonPath(c, [[m.X(-4), m.Y(0)], [m.X(0), m.Y(0)]], { colour: VIL, width: 16, p: clamp(env.cue('post', 'below') / 0.6), blur: 24 });
    if (d > 0) { c.save(); c.globalAlpha = d; label(c, 'slope = 0', m.X(-2), m.Y(0) - 50, { align: 'center', color: VIL, size: 32 }); c.restore(); }
    const n = easeOutBack(clamp(env.cue('post', 'die') / 0.5));
    if (n > 0) { c.save(); c.translate(480, 880); c.scale(n, n); glow(c, VIL, 36, () => text(c, 'DEAD NEURON', 0, 0, { size: 84, weight: 800, family: 'display', color: VIL, align: 'center' })); c.restore(); }
    const w = clamp(env.cue('post', 'watch') / 0.5);
    text(c, 'watch the slopes', 480, 960, { size: 44, weight: 700, family: 'mono', color: '#fff', align: 'center', alpha: w });
  });
}

const SHOTS = { silhouette: shotSilhouette, name: shotName, origin: shotOrigin, smooth: shotSmooth, flaw: shotFlaw, chain: shotChain, rampage: shotRampage, quiet: shotQuiet, victims: shotVictims, heroes: shotHeroes, relu: shotRelu, init: shotInit, norm: shotNorm, blow: shotBlow, defeat: shotDefeat, rule: shotRule, post: shotPost };

export default defineVideo({
  id: 15,
  accent: 'rose',
  backdrop: { style: 'void', glow: 0.5, glowAt: [W * 0.5, H * 0.4] },
  draw(ctx, t, env) {
    const hero = ['heroes', 'relu', 'init', 'norm', 'chain', 'post'].includes(env.key);
    const split = ctx.createLinearGradient(0, 0, W, H);
    split.addColorStop(0, withAlpha(hero ? HERO : VIL, 0.14));
    split.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = split;
    ctx.fillRect(0, 0, W, H);
    particles(ctx, t, { n: 24, colour: hero ? HERO : VIL, alpha: 0.2, speed: 12, size: 2.5 });
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.18) * 0.5, { kind: 'flash', colour: '#fff' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
