// Q117 · "Find your twin in the crowd" — format: mirror-maze (SimCLR).
// A carnival funhouse mirror maze at night. You (a silhouette) see two distorted
// reflections of yourself (two augmented views). Both funnel through the same
// backbone encoder f, then a projection head g maps to normalized embeddings on a
// unit circle. The crowd of other silhouettes = in-batch negatives. Cosine
// similarities are really computed as cos(angle gap); InfoNCE is really softmax
// over those similarities with temperature tau; the positive pair's angular gap
// really shrinks during training and the loss really drops. All timings key off
// env phases and cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, label, rr, mix, withAlpha, glow, grain, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: carnival night, deep purple + gold ──────────────────────────────
const BG_DEEP = '#0D0518';
const BG_MID = '#1A0B2E';
const PURPLE_HI = '#4A2D7A';
const GOLD = '#FFD23E';
const GOLD_HI = '#FFE878';
const GOLD_DIM = '#B8912A';
const MAGENTA = '#FF4F8B';
const CYAN = '#5CD6FF';
const CREAM = '#F4F1EA';
const DIM = '#9A8AB8';
const INK_DARK = '#150A28';

// ── SimCLR math constants ────────────────────────────────────────────────────
const TAU_TEMP = 0.3;          // InfoNCE temperature
const N_BASE = 5;              // base batch size (images)
const N_GROWN = 8;             // grown batch size (batch beat)

// ── deterministic scene data ─────────────────────────────────────────────────
const R = rng(117);

// Crowd silhouette variants (body proportions)
const CROWD_VARIANTS = Array.from({ length: N_GROWN }, (_, i) => ({
  headR: 0.8 + R() * 0.4,
  bodyW: 0.7 + R() * 0.5,
  bodyH: 0.9 + R() * 0.3,
  armSpan: 0.8 + R() * 0.5,
  legSpread: 0.7 + R() * 0.4,
  hue: R(),
  bobPh: R() * TAU,
  bobSp: 0.5 + R() * 0.8,
}));

// Cluster base angles for each image on the unit circle.
function clusterAngles(n) {
  const angles = [];
  for (let i = 0; i < n; i++) {
    const base = -Math.PI / 2 + (i / n) * TAU;
    angles.push(base);
  }
  return angles;
}
const BASE_ANGLES = clusterAngles(N_GROWN);

// String lights across the top
const STRING_LIGHTS = Array.from({ length: 16 }, (_, i) => ({
  x: 40 + (i / 15) * 1000,
  y: 155 + Math.sin((i / 15) * Math.PI) * 30,
  ph: R() * TAU,
}));

// Bunting flags across the top
const BUNTING = Array.from({ length: 12 }, (_, i) => ({
  x: 60 + (i / 11) * 960,
  y: 175 + Math.sin((i / 11) * Math.PI) * 22,
  col: [GOLD, MAGENTA, CYAN, PURPLE_HI][i % 4],
  ph: R() * TAU,
}));

// Distant tent silhouettes
const TENTS = [
  { x: 130, base: 1140, w: 180, h: 120 },
  { x: 310, base: 1140, w: 140, h: 90 },
  { x: 830, base: 1140, w: 200, h: 140 },
  { x: 980, base: 1140, w: 120, h: 80 },
];

// Dust motes / sparkles
const MOTES = Array.from({ length: 30 }, () => ({
  x: 60 + R() * 960,
  y: 140 + R() * 980,
  r: 1 + R() * 2.5,
  ph: R() * TAU,
  sp: 0.3 + R() * 0.7,
}));

// ── SimCLR embedding model ───────────────────────────────────────────────────
function trainingProgress(env) {
  let p = 0;
  if (env.reached('infonce')) p = Math.max(p, easeInOut(clamp(env.phase('infonce').p)) * 0.7);
  if (env.reached('batch')) p = Math.max(p, 0.7 + easeInOut(clamp(env.phase('batch').p)) * 0.3);
  if (env.reached('discard')) p = 1;
  if (env.reached('lock')) p = 1;
  return p;
}

function batchSize(env) {
  if (env.reached('batch')) {
    const bp = easeInOut(clamp(env.phase('batch').p));
    return Math.round(lerp(N_BASE, N_GROWN, bp));
  }
  if (env.reached('discard') || env.reached('lock')) return N_GROWN;
  return N_BASE;
}

function embeddingPoints(env, cx, cy, r) {
  const n = batchSize(env);
  const tp = trainingProgress(env);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const center = BASE_ANGLES[i];
    const maxGap = i === 0 ? 0.7 : 0.45;
    const minGap = i === 0 ? 0.10 : 0.18;
    const gap = lerp(maxGap, minGap, tp);
    for (let v = 0; v < 2; v++) {
      const angle = center + (v === 0 ? -gap / 2 : gap / 2);
      pts.push({
        img: i,
        view: v,
        angle,
        gap,
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        isYou: i === 0,
      });
    }
  }
  return pts;
}

function cosSim(a1, a2) {
  return Math.cos(a1 - a2);
}

function infoNCE(pts, anchorIdx) {
  const anchor = pts[anchorIdx];
  const logits = [];
  let maxLogit = -Infinity;
  for (let j = 0; j < pts.length; j++) {
    if (j === anchorIdx) continue;
    const sim = cosSim(anchor.angle, pts[j].angle);
    const logit = sim / TAU_TEMP;
    logits.push({ j, sim, logit, isPos: pts[j].img === anchor.img });
    if (logit > maxLogit) maxLogit = logit;
  }
  let sumExp = 0;
  for (const l of logits) { l.exp = Math.exp(l.logit - maxLogit); sumExp += l.exp; }
  let posProb = 0;
  for (const l of logits) {
    l.prob = l.exp / sumExp;
    if (l.isPos) posProb = l.prob;
  }
  const loss = -Math.log(Math.max(posProb, 1e-9));
  return { logits, posProb, loss };
}

// ── drawing helpers ──────────────────────────────────────────────────────────

/** Humanoid silhouette figure. */
function silhouette(ctx, x, y, scale, variant, col, alpha = 1, bob = 0) {
  const v = CROWD_VARIANTS[variant % CROWD_VARIANTS.length];
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  ctx.fillStyle = col;
  // head
  ctx.beginPath();
  ctx.arc(0, -52 * v.bodyH, 14 * v.headR, 0, TAU);
  ctx.fill();
  // neck
  ctx.fillRect(-4, -40 * v.bodyH, 8, 8);
  // body
  ctx.beginPath();
  ctx.moveTo(-16 * v.bodyW, -32 * v.bodyH);
  ctx.quadraticCurveTo(-20 * v.bodyW, 0, -14 * v.bodyW, 30 * v.bodyH);
  ctx.lineTo(14 * v.bodyW, 30 * v.bodyH);
  ctx.quadraticCurveTo(20 * v.bodyW, 0, 16 * v.bodyW, -32 * v.bodyH);
  ctx.closePath();
  ctx.fill();
  // arms
  ctx.strokeStyle = col;
  ctx.lineWidth = 7 * v.bodyW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14 * v.bodyW, -24 * v.bodyH);
  ctx.lineTo(-14 * v.bodyW - 18 * v.armSpan, 2);
  ctx.moveTo(14 * v.bodyW, -24 * v.bodyH);
  ctx.lineTo(14 * v.bodyW + 18 * v.armSpan, 2);
  ctx.stroke();
  // legs
  ctx.lineWidth = 8 * v.bodyW;
  ctx.beginPath();
  ctx.moveTo(-7 * v.bodyW, 28 * v.bodyH);
  ctx.lineTo(-7 * v.bodyW - 8 * v.legSpread, 62);
  ctx.moveTo(7 * v.bodyW, 28 * v.bodyH);
  ctx.lineTo(7 * v.bodyW + 8 * v.legSpread, 62);
  ctx.stroke();
  ctx.restore();
}

/** Ornate gold mirror frame. */
function mirrorFrame(ctx, x, y, w, h, alpha = 1, glowCol = GOLD) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x - 10, y - 10, w + 20, h + 20, 20);
  ctx.fillStyle = GOLD_DIM;
  ctx.fill();
  rr(ctx, x - 6, y - 6, w + 12, h + 12, 16);
  ctx.fillStyle = GOLD;
  ctx.fill();
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = INK_DARK;
  ctx.fill();
  [[x - 2, y - 2], [x + w + 2, y - 2], [x - 2, y + h + 2], [x + w + 2, y + h + 2]].forEach(([cx, cy]) => {
    ctx.fillStyle = GOLD_HI;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, TAU);
    ctx.fill();
  });
  // top crest
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 30, y - 10);
  ctx.quadraticCurveTo(x + w / 2, y - 38, x + w / 2 + 30, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = glowCol;
  ctx.beginPath();
  ctx.arc(x + w / 2, y - 22, 6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Draw content inside a funhouse mirror with horizontal wave distortion. */
function funhouseGlass(ctx, x, y, w, h, waveAmt, wavePh, contentFn, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 12);
  ctx.clip();
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(30,16,56,0.9)');
  bg.addColorStop(1, 'rgba(13,5,24,0.95)');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  const STRIPS = 22;
  const sw = w / STRIPS;
  for (let i = 0; i < STRIPS; i++) {
    const sx = x + i * sw;
    const off = Math.sin(i * 0.55 + wavePh) * waveAmt;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, y, sw + 1, h);
    ctx.clip();
    ctx.translate(off, 0);
    contentFn(ctx, x - off, y, w, h);
    ctx.restore();
  }
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.3, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.7, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Funnel / tunnel shape for encoder or projection head. */
function funnel(ctx, cx, topY, botY, wTop, wBot, col, alpha = 1, labelStr = '', sublabel = '') {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.moveTo(cx - wTop / 2, topY);
  ctx.lineTo(cx + wTop / 2, topY);
  ctx.lineTo(cx + wBot / 2, botY);
  ctx.lineTo(cx - wBot / 2, botY);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - wTop / 2, topY, cx + wTop / 2, botY);
  g.addColorStop(0, withAlpha(col, 0.12));
  g.addColorStop(0.5, withAlpha(col, 0.22));
  g.addColorStop(1, withAlpha(col, 0.08));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = withAlpha(col, 0.7);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - wTop / 2, topY);
  ctx.lineTo(cx + wTop / 2, topY);
  ctx.lineTo(cx + wBot / 2, botY);
  ctx.lineTo(cx - wBot / 2, botY);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = withAlpha(col, 0.15);
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const yy = topY + ((i + 0.5) / 8) * (botY - topY);
    const ww = lerp(wTop, wBot, (yy - topY) / (botY - topY));
    ctx.beginPath();
    ctx.moveTo(cx - ww / 2, yy);
    ctx.lineTo(cx + ww / 2, yy);
    ctx.stroke();
  }
  ctx.restore();
  if (labelStr) {
    text(ctx, labelStr, cx, topY - 20, { size: 48, weight: 800, family: 'display', color: col, align: 'center', alpha });
  }
  if (sublabel) {
    text(ctx, sublabel, cx, botY + 44, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center', alpha });
  }
  ctx.restore();
}

/** Spotlight cone from a source point. */
function spotlightCone(ctx, sx, sy, angle, spread, len, col, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(angle) * len, sy + Math.sin(angle) * len);
  g.addColorStop(0, withAlpha(col, 0.14));
  g.addColorStop(0.6, withAlpha(col, 0.05));
  g.addColorStop(1, withAlpha(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(angle - spread) * len, sy + Math.sin(angle - spread) * len);
  ctx.lineTo(sx + Math.cos(angle + spread) * len, sy + Math.sin(angle + spread) * len);
  ctx.closePath();
  ctx.fill();
  glow(ctx, col, 20, () => {
    ctx.fillStyle = withAlpha(col, 0.8);
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
}

/** Unit circle for embedding space. */
function unitCircle(ctx, cx, cy, r, alpha = 1, col = GOLD) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  glow(ctx, col, 30, () => {
    ctx.strokeStyle = withAlpha(col, 0.25);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  });
  ctx.strokeStyle = withAlpha(col, 0.6);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(col, 0.3);
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
    ctx.lineTo(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8));
    ctx.stroke();
  }
  ctx.fillStyle = withAlpha(col, 0.4);
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Embedding point on the circle. */
function embedPoint(ctx, x, y, col, size, alpha = 1, isPos = false, pulse = 0) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (isPos) {
    glow(ctx, col, 24 + pulse * 10, () => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, size + 2 + pulse * 2, 0, TAU);
      ctx.fill();
    });
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x, y, size * 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Similarity line between two points, styled by similarity value. */
function simLine(ctx, x1, y1, x2, y2, sim, alpha = 1, isPos = false) {
  if (alpha <= 0) return;
  const col = isPos ? GOLD : mix(PURPLE_HI, CYAN, clamp((sim + 1) / 2));
  const w = isPos ? 6 : lerp(1.5, 3.5, clamp((sim + 1) / 2));
  ctx.save();
  ctx.globalAlpha *= alpha * (isPos ? 1 : lerp(0.2, 0.55, clamp((sim + 1) / 2)));
  if (isPos) {
    glow(ctx, GOLD, 16, () => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });
  } else {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Feature map: small grid of cells with varying brightness. */
function featureMap(ctx, x, y, size, seed, col, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const N = 4;
  const cell = size / N;
  const R2 = rng(seed);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const v = R2();
      ctx.fillStyle = withAlpha(col, 0.15 + v * 0.6);
      rr(ctx, x + c * cell + 2, y + r * cell + 2, cell - 4, cell - 4, 4);
      ctx.fill();
    }
  }
  ctx.strokeStyle = withAlpha(col, 0.5);
  ctx.lineWidth = 2;
  rr(ctx, x, y, size, size, 6);
  ctx.stroke();
  ctx.restore();
}

// ── background ───────────────────────────────────────────────────────────────
function drawBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BG_DEEP);
  g.addColorStop(0.4, BG_MID);
  g.addColorStop(0.7, '#150826');
  g.addColorStop(1, '#0A0414');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // distant tent silhouettes
  ctx.save();
  for (const tent of TENTS) {
    ctx.fillStyle = 'rgba(45,27,78,0.25)';
    ctx.beginPath();
    ctx.moveTo(tent.x - tent.w / 2, tent.base);
    ctx.lineTo(tent.x, tent.base - tent.h);
    ctx.lineTo(tent.x + tent.w / 2, tent.base);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,210,62,0.12)';
    ctx.fillRect(tent.x - 2, tent.base - tent.h - 20, 4, 20);
    ctx.beginPath();
    ctx.moveTo(tent.x + 2, tent.base - tent.h - 20);
    ctx.lineTo(tent.x + 22, tent.base - tent.h - 14);
    ctx.lineTo(tent.x + 2, tent.base - tent.h - 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // string lights wire
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,62,0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 140);
  ctx.quadraticCurveTo(W / 2, 200, W, 140);
  ctx.stroke();
  for (const sl of STRING_LIGHTS) {
    const tw = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(t * 1.3 + sl.ph));
    ctx.fillStyle = `rgba(255,210,62,${tw})`;
    ctx.beginPath();
    ctx.arc(sl.x, sl.y, 3.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // bunting flags
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,62,0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 165);
  ctx.quadraticCurveTo(W / 2, 215, W, 165);
  ctx.stroke();
  for (const b of BUNTING) {
    const sway = Math.sin(t * 0.8 + b.ph) * 3;
    ctx.fillStyle = withAlpha(b.col, 0.25);
    ctx.beginPath();
    ctx.moveTo(b.x - 14, b.y + sway);
    ctx.lineTo(b.x + 14, b.y + sway);
    ctx.lineTo(b.x, b.y + 28 + sway);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // sweeping spotlights from top corners
  spotlightCone(ctx, 80, -20, Math.PI / 2 + 0.35 * Math.sin(t * 0.22), 0.10, 1400, GOLD, 0.5);
  spotlightCone(ctx, 1000, -20, Math.PI / 2 - 0.35 * Math.sin(t * 0.19 + 1), 0.10, 1400, MAGENTA, 0.4);

  // dust motes
  for (const m of MOTES) {
    const a = 0.06 + 0.12 * (0.5 + 0.5 * Math.sin(t * m.sp + m.ph));
    ctx.fillStyle = `rgba(255,210,62,${a})`;
    ctx.fillRect(m.x, m.y + Math.sin(t * 0.3 + m.ph) * 8, m.r, m.r);
  }
}

// ── beat scenes ──────────────────────────────────────────────────────────────

// Beat 1: hook — you stand before the mirror maze, two reflections stare back.
function beatHook(ctx, t, env) {
  const ph = env.phase('hook');
  const p = ph.p;

  // central large mirror with your silhouette
  const MW = 380, MH = 480;
  const mx = 540 - MW / 2, my = 260;
  mirrorFrame(ctx, mx, my, MW, MH, easeOut(clamp(p * 2)));
  funhouseGlass(ctx, mx, my, MW, MH, 8, t * 1.5, (c, gx, gy, gw, gh) => {
    silhouette(c, gx + gw / 2, gy + gh * 0.60, 1.9, 0, GOLD_HI, 0.95, Math.sin(t * 1.2) * 3);
  }, easeOut(clamp(p * 2)));

  // left funhouse mirror (distorted reflection A)
  const lw = 240, lh = 320;
  const lx = 90, ly = 360;
  const lp = easeOutBack(clamp((p - 0.15) * 2));
  if (lp > 0) {
    ctx.save();
    ctx.translate(lx + lw / 2, ly + lh / 2);
    ctx.scale(lp, lp);
    ctx.translate(-(lx + lw / 2), -(ly + lh / 2));
    mirrorFrame(ctx, lx, ly, lw, lh, 1, MAGENTA);
    funhouseGlass(ctx, lx, ly, lw, lh, 18, t * 2.1 + 1, (c, gx, gy, gw, gh) => {
      silhouette(c, gx + gw / 2, gy + gh * 0.60, 1.4, 0, MAGENTA, 0.8, Math.sin(t * 1.5) * 4);
    });
    ctx.restore();
  }

  // right funhouse mirror (distorted reflection B)
  const rw = 240, rh = 320;
  const rx = 750, ry = 360;
  const rp = easeOutBack(clamp((p - 0.25) * 2));
  if (rp > 0) {
    ctx.save();
    ctx.translate(rx + rw / 2, ry + rh / 2);
    ctx.scale(rp, rp);
    ctx.translate(-(rx + rw / 2), -(ry + rh / 2));
    mirrorFrame(ctx, rx, ry, rw, rh, 1, CYAN);
    funhouseGlass(ctx, rx, ry, rw, rh, 14, t * 1.8 + 3, (c, gx, gy, gw, gh) => {
      silhouette(c, gx + gw / 2, gy + gh * 0.60, 1.4, 0, CYAN, 0.8, Math.sin(t * 1.3 + 2) * 4);
    });
    ctx.restore();
  }

  // title
  const tp = easeOut(clamp(env.cue('hook', 'mirrors') / 0.5));
  if (tp > 0) {
    text(ctx, 'THE MIRROR MAZE', 540, 195, { size: 60, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: tp, letterSpacing: 8 });
  }
  const sp = easeOut(clamp(env.cue('hook', 'real') / 0.5));
  if (sp > 0) {
    text(ctx, 'which reflection is real?', 540, 850, { size: 42, weight: 600, family: 'body', color: CREAM, align: 'center', alpha: sp });
  }

  // floor glow under the central mirror
  const fg = ctx.createRadialGradient(540, 780, 20, 540, 780, 320);
  fg.addColorStop(0, 'rgba(255,210,62,0.08)');
  fg.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = fg;
  ctx.fillRect(220, 740, 640, 200);
}

// Beat 2: augment — same photo through two different funhouse mirrors.
function beatAugment(ctx, t, env) {
  const cue = (w) => env.cue('augment', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));

  // original photo at top center
  const op = P('photo');
  if (op > 0) {
    const ow = 180, oh = 220;
    const ox = 540 - ow / 2, oy = 150;
    mirrorFrame(ctx, ox, oy, ow, oh, op);
    funhouseGlass(ctx, ox, oy, ow, oh, 0, 0, (c, gx, gy, gw, gh) => {
      silhouette(c, gx + gw / 2, gy + gh * 0.60, 1.2, 0, CREAM, 0.95);
    }, op);
    label(ctx, 'original', 540, 410, { size: 36, color: DIM, align: 'center', alpha: op, spacing: 4 });
  }

  // left path: crop + flip
  const lp = P('crops');
  if (lp > 0) {
    ctx.save();
    ctx.globalAlpha *= lp;
    ctx.strokeStyle = withAlpha(MAGENTA, 0.7);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(450, 420);
    ctx.quadraticCurveTo(340, 500, 280, 560);
    ctx.stroke();
    ctx.fillStyle = MAGENTA;
    ctx.beginPath();
    ctx.moveTo(280, 560);
    ctx.lineTo(266, 536);
    ctx.lineTo(294, 540);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const lw = 260, lh = 320;
    const lx = 100, ly = 580;
    mirrorFrame(ctx, lx, ly, lw, lh, lp, MAGENTA);
    funhouseGlass(ctx, lx, ly, lw, lh, 10, t * 1.8, (c, gx, gy, gw, gh) => {
      c.save();
      c.translate(gx + gw / 2, gy + gh / 2);
      c.scale(1.35, 1.35);
      c.scale(-1, 1);
      c.translate(-(gx + gw / 2), -(gy + gh / 2));
      silhouette(c, gx + gw / 2, gy + gh * 0.60, 1.3, 0, MAGENTA, 0.9, Math.sin(t * 1.4) * 3);
      c.restore();
    }, lp);
    const lt = P('flips');
    if (lt > 0) {
      text(ctx, 'crop + flip', lx + lw / 2, ly + lh + 50, { size: 40, weight: 700, family: 'body', color: MAGENTA, align: 'center', alpha: lt });
      text(ctx, 'view A', lx + lw / 2, ly + lh + 96, { size: 36, weight: 600, family: 'mono', color: DIM, align: 'center', alpha: lt });
    }
  }

  // right path: color shift + tilt
  const rp = P('shifts');
  if (rp > 0) {
    ctx.save();
    ctx.globalAlpha *= rp;
    ctx.strokeStyle = withAlpha(CYAN, 0.7);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(630, 420);
    ctx.quadraticCurveTo(740, 500, 800, 560);
    ctx.stroke();
    ctx.fillStyle = CYAN;
    ctx.beginPath();
    ctx.moveTo(800, 560);
    ctx.lineTo(786, 540);
    ctx.lineTo(814, 536);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const rw = 260, rh = 320;
    const rx = 720, ry = 580;
    mirrorFrame(ctx, rx, ry, rw, rh, rp, CYAN);
    funhouseGlass(ctx, rx, ry, rw, rh, 12, t * 2.2 + 2, (c, gx, gy, gw, gh) => {
      c.save();
      c.translate(gx + gw / 2, gy + gh / 2);
      c.rotate(0.18);
      c.translate(-(gx + gw / 2), -(gy + gh / 2));
      silhouette(c, gx + gw / 2, gy + gh * 0.60, 1.3, 0, CYAN, 0.9, Math.sin(t * 1.6 + 1) * 3);
      c.restore();
    }, rp);
    const rt = P('tilt');
    if (rt > 0) {
      text(ctx, 'color + tilt', rx + rw / 2, ry + rh + 50, { size: 40, weight: 700, family: 'body', color: CYAN, align: 'center', alpha: rt });
      text(ctx, 'view B', rx + rw / 2, ry + rh + 96, { size: 36, weight: 600, family: 'mono', color: DIM, align: 'center', alpha: rt });
    }
  }

  const bp = P('still');
  if (bp > 0) {
    text(ctx, 'both still you', 540, 1060, { size: 46, weight: 700, family: 'display', color: GOLD, align: 'center', alpha: bp });
  }
}

// Beat 3: encoder — both views through the same backbone (shared weights).
function beatEncoder(ctx, t, env) {
  const cue = (w) => env.cue('encoder', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));

  // two input views at top
  const vp = P('views');
  if (vp > 0) {
    featureMap(ctx, 200, 150, 140, 42, MAGENTA, vp);
    text(ctx, 'view A', 270, 330, { size: 36, weight: 700, family: 'mono', color: MAGENTA, align: 'center', alpha: vp });
    featureMap(ctx, 740, 150, 140, 42, CYAN, vp);
    text(ctx, 'view B', 810, 330, { size: 36, weight: 700, family: 'mono', color: CYAN, align: 'center', alpha: vp });
  }

  // arrows flowing into the funnel
  const ap = P('squeeze');
  if (ap > 0) {
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.strokeStyle = withAlpha(GOLD, 0.6);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(270, 350);
    ctx.quadraticCurveTo(380, 420, 470, 460);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(810, 350);
    ctx.quadraticCurveTo(700, 420, 610, 460);
    ctx.stroke();
    ctx.restore();
  }

  // the shared backbone funnel
  const fp = P('backbone');
  if (fp > 0) {
    funnel(ctx, 540, 480, 800, 400, 220, GOLD, fp, 'f', 'shared backbone · same weights');
    ctx.save();
    ctx.globalAlpha *= fp;
    for (let k = 0; k < 6; k++) {
      const u = ((t * 0.4 + k / 6) % 1);
      const yy = lerp(490, 790, u);
      const ww = lerp(400, 220, u);
      const xx = 540 + Math.sin(u * 8 + k * 2) * ww * 0.3;
      ctx.fillStyle = withAlpha(GOLD_HI, 0.6 * (1 - u * 0.5));
      ctx.beginPath();
      ctx.arc(xx, yy, 6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // output feature maps at bottom
  const op = P('filters');
  if (op > 0) {
    featureMap(ctx, 370, 850, 130, 77, GOLD, op);
    featureMap(ctx, 580, 850, 130, 78, GOLD, op);
    const sp = P('identical');
    if (sp > 0) {
      ctx.save();
      ctx.globalAlpha *= sp;
      ctx.strokeStyle = withAlpha(GOLD_HI, 0.8);
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(500, 915);
      ctx.lineTo(580, 915);
      ctx.stroke();
      ctx.restore();
      text(ctx, 'similar features', 540, 1020, { size: 38, weight: 700, family: 'mono', color: GOLD_HI, align: 'center', alpha: sp });
    }
  }
}

// Beat 4: project — projection head maps to unit circle, normalized embeddings.
function beatProject(ctx, t, env) {
  const cue = (w) => env.cue('project', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));

  // input features at top
  const fp = P('flattens');
  if (fp > 0) {
    featureMap(ctx, 430, 140, 100, 77, GOLD, fp * 0.7);
    featureMap(ctx, 550, 140, 100, 78, GOLD, fp * 0.7);
  }

  // projection head funnel
  const gp = P('projection');
  if (gp > 0) {
    funnel(ctx, 540, 280, 440, 220, 130, MAGENTA, gp, 'g', 'projection head');
  }

  // arrow down to circle
  const ap = P('circle');
  if (ap > 0) {
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.strokeStyle = withAlpha(GOLD, 0.6);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(540, 490);
    ctx.lineTo(540, 560);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(540, 575);
    ctx.lineTo(526, 550);
    ctx.lineTo(554, 550);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // unit circle
  const cp = P('normalized');
  const cx = 540, cy = 820, cr = 230;
  if (cp > 0) {
    unitCircle(ctx, cx, cy, cr, cp);
    label(ctx, 'unit circle · normalized embeddings', cx, cy + cr + 56, { size: 36, color: DIM, align: 'center', alpha: cp, spacing: 4 });

    const pts = embeddingPoints(env, cx, cy, cr);
    const youPts = pts.filter((p) => p.isYou);
    const pp = easeOutBack(clamp((cue('unit')) / 0.5));
    if (pp > 0 && youPts.length === 2) {
      ctx.save();
      ctx.globalAlpha *= pp * 0.5;
      ctx.strokeStyle = withAlpha(GOLD, 0.4);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      for (const pt of youPts) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      }
      ctx.restore();
      embedPoint(ctx, youPts[0].x, youPts[0].y, GOLD, 14, pp, true, 0.5 + 0.5 * Math.sin(t * 4));
      embedPoint(ctx, youPts[1].x, youPts[1].y, GOLD_HI, 14, pp, true, 0.5 + 0.5 * Math.sin(t * 4 + 1));
      simLine(ctx, youPts[0].x, youPts[0].y, youPts[1].x, youPts[1].y, 1, pp, true);
      text(ctx, 'view A', youPts[0].x - 36, youPts[0].y - 28, { size: 36, weight: 700, family: 'mono', color: GOLD, align: 'right', alpha: pp });
      text(ctx, 'view B', youPts[1].x + 36, youPts[1].y - 28, { size: 36, weight: 700, family: 'mono', color: GOLD_HI, align: 'left', alpha: pp });
    }
  }
}

// Beat 5: crowd — the maze is full of other people (in-batch negatives).
function beatCrowd(ctx, t, env) {
  const cue = (w) => env.cue('crowd', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));

  const cx = 540, cy = 580, cr = 260;
  const cp = P('crowded');
  if (cp <= 0) return;

  unitCircle(ctx, cx, cy, cr, cp);

  const pts = embeddingPoints(env, cx, cy, cr);
  const n = batchSize(env);

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const appear = easeOutBack(clamp((cp - i * 0.04) * 3));
    if (appear <= 0) continue;
    const col = pt.isYou ? (pt.view === 0 ? GOLD : GOLD_HI) : mix(PURPLE_HI, CYAN, CROWD_VARIANTS[pt.img].hue);
    embedPoint(ctx, pt.x, pt.y, col, pt.isYou ? 14 : 10, appear * cp, pt.isYou, pt.isYou ? 0.5 + 0.5 * Math.sin(t * 4 + pt.view) : 0);
  }

  // silhouette figures around the edges, connected to their points
  const sp = P('person');
  if (sp > 0) {
    for (let i = 1; i < n; i++) {
      const appear = easeOutBack(clamp((sp - i * 0.08) * 3));
      if (appear <= 0) continue;
      const pt = pts.find((p) => p.img === i && p.view === 0);
      if (!pt) continue;
      const dx = pt.x - cx, dy = pt.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const sx = cx + (dx / dist) * (cr + 110);
      const sy = cy + (dy / dist) * (cr + 110);
      const col = mix(PURPLE_HI, CYAN, CROWD_VARIANTS[i].hue);
      ctx.save();
      ctx.globalAlpha *= appear * 0.3;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.restore();
      silhouette(ctx, sx, sy, 0.85 * appear, i, col, appear * 0.75, Math.sin(t * CROWD_VARIANTS[i].bobSp + CROWD_VARIANTS[i].bobPh) * 3);
    }
  }

  // your silhouette on the left side, larger
  const yp = P('negative');
  if (yp > 0) {
    const youPt = pts.find((p) => p.isYou && p.view === 0);
    if (youPt) {
      silhouette(ctx, 160, 580, 1.0, 0, GOLD, yp * 0.95, Math.sin(t * 1.2) * 3);
      ctx.save();
      ctx.globalAlpha *= yp * 0.4;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(220, 580);
      ctx.lineTo(youPt.x, youPt.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  const lp = P('batch');
  if (lp > 0) {
    text(ctx, 'the batch', cx, 175, { size: 42, weight: 700, family: 'display', color: GOLD, align: 'center', alpha: lp });
    text(ctx, `${n} images · ${n * 2} embeddings`, cx, 230, { size: 36, weight: 600, family: 'mono', color: DIM, align: 'center', alpha: lp });
  }
}

// Beat 6: similarity — dot products on the circle, positive glows, negatives dim.
function beatSimilarity(ctx, t, env) {
  const cue = (w) => env.cue('similarity', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));

  const cx = 500, cy = 560, cr = 230;
  const cp = P('dot');
  if (cp <= 0) return;

  unitCircle(ctx, cx, cy, cr, cp);

  const pts = embeddingPoints(env, cx, cy, cr);
  const anchor = pts.find((p) => p.isYou && p.view === 0);
  if (!anchor) return;

  for (const pt of pts) {
    const col = pt.isYou ? (pt.view === 0 ? GOLD : GOLD_HI) : mix(PURPLE_HI, CYAN, CROWD_VARIANTS[pt.img].hue);
    const isAnchor = pt === anchor;
    embedPoint(ctx, pt.x, pt.y, col, isAnchor ? 16 : (pt.isYou ? 14 : 10), cp, pt.isYou, isAnchor ? 0.5 + 0.5 * Math.sin(t * 5) : 0);
  }

  const lp = P('close');
  if (lp > 0) {
    for (const pt of pts) {
      if (pt === anchor) continue;
      const sim = cosSim(anchor.angle, pt.angle);
      const isPos = pt.img === anchor.img;
      const lineP = easeOut(clamp((lp - (isPos ? 0 : 0.1)) * 2));
      if (lineP <= 0) continue;
      simLine(ctx, anchor.x, anchor.y, pt.x, pt.y, sim, lineP * cp, isPos);
    }
  }

  // similarity meter on the right side
  const mp = P('cosine');
  if (mp > 0) {
    const mx = 840, my = 280, mw = 50, mh = 420;
    ctx.save();
    ctx.globalAlpha *= mp;
    rr(ctx, mx - 8, my - 8, mw + 16, mh + 16, 14);
    ctx.fillStyle = 'rgba(13,5,24,0.85)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(GOLD, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
    const posSim = cosSim(anchor.angle, pts.find((p) => p.isYou && p.view === 1).angle);
    const negSims = pts.filter((p) => !p.isYou).map((p) => cosSim(anchor.angle, p.angle));
    const maxNeg = Math.max(...negSims);
    const posH = (posSim + 1) / 2 * mh * 0.38;
    ctx.fillStyle = GOLD;
    rr(ctx, mx, my + mh * 0.04, mw, posH, 8);
    ctx.fill();
    text(ctx, posSim.toFixed(2), mx + mw / 2, my + mh * 0.04 + posH + 36, { size: 36, weight: 700, family: 'mono', color: GOLD, align: 'center', alpha: mp });
    text(ctx, 'positive', mx + mw / 2, my - 24, { size: 36, weight: 700, family: 'body', color: GOLD, align: 'center', alpha: mp });
    const negH = (maxNeg + 1) / 2 * mh * 0.38;
    ctx.fillStyle = withAlpha(CYAN, 0.5);
    rr(ctx, mx, my + mh * 0.56, mw, negH, 8);
    ctx.fill();
    text(ctx, maxNeg.toFixed(2), mx + mw / 2, my + mh * 0.56 + negH + 36, { size: 36, weight: 700, family: 'mono', color: CYAN, align: 'center', alpha: mp });
    text(ctx, 'best neg', mx + mw / 2, my + mh * 0.56 - 24, { size: 36, weight: 700, family: 'body', color: CYAN, align: 'center', alpha: mp });
    ctx.restore();
  }

  const t1 = P('near');
  if (t1 > 0) {
    text(ctx, 'cosine near one', cx, cy - cr - 44, { size: 40, weight: 700, family: 'display', color: GOLD, align: 'center', alpha: t1 });
  }
  const t2 = P('far');
  if (t2 > 0) {
    text(ctx, 'the crowd sits far', cx, cy + cr + 56, { size: 38, weight: 600, family: 'body', color: DIM, align: 'center', alpha: t2 });
  }
}

// Beat 7: infonce — softmax cross-entropy, positive must win, loss drops.
function beatInfonce(ctx, t, env) {
  const cue = (w) => env.cue('infonce', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));
  const ph = env.phase('infonce');

  const cx = 540, cy = 380, cr = 160;
  const cp = P('Info');
  if (cp <= 0) return;

  unitCircle(ctx, cx, cy, cr, cp * 0.7);

  const pts = embeddingPoints(env, cx, cy, cr);
  const anchorIdx = pts.findIndex((p) => p.isYou && p.view === 0);
  const anchor = pts[anchorIdx];
  if (!anchor) return;

  const { logits, posProb, loss } = infoNCE(pts, anchorIdx);

  for (const pt of pts) {
    const col = pt.isYou ? (pt.view === 0 ? GOLD : GOLD_HI) : mix(PURPLE_HI, CYAN, CROWD_VARIANTS[pt.img].hue);
    embedPoint(ctx, pt.x, pt.y, col, pt.isYou ? 12 : 9, cp * 0.8, pt.isYou, 0);
  }

  const posPt = pts.find((p) => p.isYou && p.view === 1);
  if (posPt) {
    simLine(ctx, anchor.x, anchor.y, posPt.x, posPt.y, 1, cp, true);
  }

  // softmax bar chart below the circle
  const bp = P('softmax');
  if (bp > 0) {
    const bx = 120, by = 680, bw = 840, bh = 260;
    const sorted = [...logits].sort((a, b) => (b.isPos ? 1 : 0) - (a.isPos ? 1 : 0) || b.prob - a.prob);
    const nBars = Math.min(sorted.length, 10);
    const barW = bw / nBars - 10;

    ctx.save();
    ctx.globalAlpha *= bp;
    ctx.strokeStyle = withAlpha(CREAM, 0.2);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by + bh);
    ctx.lineTo(bx + bw, by + bh);
    ctx.stroke();

    for (let i = 0; i < nBars; i++) {
      const l = sorted[i];
      const h = Math.max(6, l.prob * bh * 1.8);
      const x = bx + i * (bw / nBars) + 5;
      const col = l.isPos ? GOLD : withAlpha(CYAN, 0.4);
      if (l.isPos) {
        glow(ctx, GOLD, 20, () => {
          ctx.fillStyle = col;
          rr(ctx, x, by + bh - h, barW, h, 8);
          ctx.fill();
        });
      } else {
        ctx.fillStyle = col;
        rr(ctx, x, by + bh - h, barW, h, 8);
        ctx.fill();
      }
      if (l.prob > 0.08) {
        text(ctx, l.prob.toFixed(2), x + barW / 2, by + bh - h - 16, { size: 36, weight: 700, family: 'mono', color: l.isPos ? GOLD : DIM, align: 'center', alpha: bp });
      }
    }
    text(ctx, 'p(positive)', bx + (bw / nBars) / 2 + 5, by + bh + 44, { size: 36, weight: 700, family: 'body', color: GOLD, align: 'center', alpha: bp });
    text(ctx, 'negatives', bx + bw - 80, by + bh + 44, { size: 36, weight: 700, family: 'body', color: CYAN, align: 'center', alpha: bp });
    ctx.restore();
  }

  // loss readout (right side, between circle and bars)
  const lp = P('outscore');
  if (lp > 0) {
    const lx = 880, ly = 580;
    ctx.save();
    ctx.globalAlpha *= lp;
    rr(ctx, lx - 110, ly - 56, 220, 140, 18);
    ctx.fillStyle = 'rgba(13,5,24,0.88)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(MAGENTA, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'loss', lx, ly - 16, { size: 36, weight: 700, family: 'body', color: DIM, align: 'center', alpha: lp });
    text(ctx, loss.toFixed(3), lx, ly + 48, { size: 54, weight: 800, family: 'mono', color: MAGENTA, align: 'center', alpha: lp });
    ctx.restore();
    const trendP = easeOut(clamp(ph.p * 1.5));
    if (trendP > 0) {
      ctx.save();
      ctx.globalAlpha *= lp * trendP;
      ctx.strokeStyle = withAlpha(GOLD, 0.6);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lx - 70, ly + 110);
      ctx.lineTo(lx + 70, ly + 135);
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(lx + 70, ly + 135);
      ctx.lineTo(lx + 50, ly + 125);
      ctx.lineTo(lx + 55, ly + 145);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const tp = P('cross');
  if (tp > 0) {
    text(ctx, 'InfoNCE = softmax cross-entropy', cx, 165, { size: 42, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: tp });
  }
}

// Beat 8: batch — more people, more negatives, better features.
function beatBatch(ctx, t, env) {
  const cue = (w) => env.cue('batch', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));
  const ph = env.phase('batch');

  const cx = 540, cy = 540, cr = 240;
  const cp = P('More');
  if (cp <= 0) return;

  unitCircle(ctx, cx, cy, cr, cp);

  const n = batchSize(env);
  const pts = embeddingPoints(env, cx, cy, cr);

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const isNew = pt.img >= N_BASE;
    const appear = isNew ? easeOutBack(clamp((ph.p - (pt.img - N_BASE) * 0.15) * 3)) : 1;
    if (appear <= 0) continue;
    const col = pt.isYou ? (pt.view === 0 ? GOLD : GOLD_HI) : mix(PURPLE_HI, CYAN, CROWD_VARIANTS[pt.img].hue);
    embedPoint(ctx, pt.x, pt.y, col, pt.isYou ? 12 : 9, cp * appear, pt.isYou, 0);
  }

  // new silhouettes joining the crowd
  for (let i = N_BASE; i < n; i++) {
    const appear = easeOutBack(clamp((ph.p - (i - N_BASE) * 0.15) * 3));
    if (appear <= 0) continue;
    const pt = pts.find((p) => p.img === i && p.view === 0);
    if (!pt) continue;
    const dx = pt.x - cx, dy = pt.y - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const sx = cx + (dx / dist) * (cr + 100);
    const sy = cy + (dy / dist) * (cr + 100);
    const col = mix(PURPLE_HI, CYAN, CROWD_VARIANTS[i].hue);
    silhouette(ctx, sx, sy, 0.8 * appear, i, col, appear * 0.7, Math.sin(t * CROWD_VARIANTS[i].bobSp + CROWD_VARIANTS[i].bobPh) * 3);
  }

  // existing crowd silhouettes (dimmer)
  for (let i = 1; i < N_BASE; i++) {
    const pt = pts.find((p) => p.img === i && p.view === 0);
    if (!pt) continue;
    const dx = pt.x - cx, dy = pt.y - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const sx = cx + (dx / dist) * (cr + 100);
    const sy = cy + (dy / dist) * (cr + 100);
    const col = mix(PURPLE_HI, CYAN, CROWD_VARIANTS[i].hue);
    silhouette(ctx, sx, sy, 0.8, i, col, cp * 0.45, Math.sin(t * CROWD_VARIANTS[i].bobSp + CROWD_VARIANTS[i].bobPh) * 3);
  }

  // batch size counter (bottom-left, clear of silhouettes)
  const cp2 = P('negatives');
  if (cp2 > 0) {
    const bx = 180, by = 980;
    ctx.save();
    ctx.globalAlpha *= cp2;
    rr(ctx, bx - 90, by - 48, 180, 110, 18);
    ctx.fillStyle = 'rgba(13,5,24,0.88)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(GOLD, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'batch size', bx, by - 10, { size: 36, weight: 700, family: 'body', color: DIM, align: 'center', alpha: cp2 });
    text(ctx, `${n}`, bx, by + 44, { size: 52, weight: 800, family: 'mono', color: GOLD, align: 'center', alpha: cp2 });
    ctx.restore();
  }

  // message at top
  const mp = P('huge');
  if (mp > 0) {
    text(ctx, 'more negatives means better features', cx, 175, { size: 42, weight: 700, family: 'display', color: GOLD, align: 'center', alpha: mp });
    text(ctx, 'that is why SimCLR needs huge batches', cx, 235, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center', alpha: mp });
  }
}

// Beat 9: discard — throw away the projection head, keep the backbone.
function beatDiscard(ctx, t, env) {
  const cue = (w) => env.cue('discard', w);
  const P = (w, d = 0.45) => easeOut(clamp(cue(w) / d));

  // backbone funnel (kept)
  const fp = P('training');
  if (fp > 0) {
    funnel(ctx, 320, 280, 620, 300, 170, GOLD, fp, 'f', 'backbone · KEEP');
    ctx.save();
    ctx.globalAlpha *= fp;
    for (let k = 0; k < 5; k++) {
      const u = ((t * 0.4 + k / 5) % 1);
      const yy = lerp(290, 610, u);
      const ww = lerp(300, 170, u);
      const xx = 320 + Math.sin(u * 8 + k * 2) * ww * 0.3;
      ctx.fillStyle = withAlpha(GOLD_HI, 0.6 * (1 - u * 0.5));
      ctx.beginPath();
      ctx.arc(xx, yy, 6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // projection head funnel (being discarded)
  const gp = P('throw');
  if (gp > 0) {
    const fade = 1 - easeInOut(clamp((cue('away') - 0.2) / 0.6));
    if (fade > 0) {
      funnel(ctx, 760, 280, 500, 220, 130, MAGENTA, gp * fade * 0.6, 'g', 'projection head');
      const xp = easeOutBack(clamp((cue('away')) / 0.4));
      if (xp > 0) {
        ctx.save();
        ctx.globalAlpha *= xp * fade;
        ctx.strokeStyle = MAGENTA;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        glow(ctx, MAGENTA, 20, () => {
          ctx.beginPath();
          ctx.moveTo(660, 260);
          ctx.lineTo(860, 520);
          ctx.moveTo(860, 260);
          ctx.lineTo(660, 520);
          ctx.stroke();
        });
        ctx.restore();
      }
    }
  }

  // arrow from backbone to downstream task
  const ap = P('backbone');
  if (ap > 0) {
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.strokeStyle = withAlpha(GOLD, 0.7);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(320, 670);
    ctx.lineTo(320, 800);
    ctx.lineTo(520, 800);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(545, 800);
    ctx.lineTo(520, 786);
    ctx.lineTo(520, 814);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const dp = easeOutBack(clamp((cue('matter')) / 0.5));
    if (dp > 0) {
      ctx.save();
      ctx.globalAlpha *= dp;
      ctx.translate(700, 800);
      ctx.scale(dp, dp);
      rr(ctx, -110, -56, 220, 112, 18);
      ctx.fillStyle = withAlpha(GOLD, 0.15);
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'your task', 0, -10, { size: 38, weight: 700, family: 'display', color: GOLD, align: 'center' });
      text(ctx, 'classifier', 0, 36, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center' });
      ctx.restore();
    }
  }

  const mp = P('learned');
  if (mp > 0) {
    text(ctx, 'the backbone learned the features that matter', 540, 960, { size: 40, weight: 700, family: 'display', color: CREAM, align: 'center', alpha: mp });
  }
  const mp2 = P('Keep');
  if (mp2 > 0) {
    text(ctx, 'keep f · discard g', 540, 1030, { size: 44, weight: 800, family: 'mono', color: GOLD, align: 'center', alpha: mp2, letterSpacing: 4 });
  }
}

// Beat 10: lock — the rule, worth screenshotting.
function beatLock(ctx, t, env) {
  const cue = (w) => env.cue('lock', w);
  const P = (w, d = 0.5) => easeOut(clamp(cue(w) / d));

  const cx = 540, cy = 620, cr = 200;

  const bgP = P('Pull');
  if (bgP > 0) {
    // crowd silhouettes around the circle
    const pts = embeddingPoints(env, cx, cy, cr);
    const n = batchSize(env);
    for (let i = 1; i < n; i++) {
      const pt = pts.find((p) => p.img === i && p.view === 0);
      if (!pt) continue;
      const dx = pt.x - cx, dy = pt.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const sx = cx + (dx / dist) * (cr + 90);
      const sy = cy + (dy / dist) * (cr + 90);
      const col = mix(PURPLE_HI, CYAN, CROWD_VARIANTS[i].hue);
      silhouette(ctx, sx, sy, 0.7, i, col, bgP * 0.5, Math.sin(t * CROWD_VARIANTS[i].bobSp + CROWD_VARIANTS[i].bobPh) * 3);
    }
    // your silhouette at top, larger and gold
    silhouette(ctx, cx, cy - cr - 100, 0.9, 0, GOLD, bgP * 0.85, Math.sin(t * 1.2) * 3);

    unitCircle(ctx, cx, cy, cr, bgP * 0.35);
    for (const pt of pts) {
      const col = pt.isYou ? GOLD : mix(PURPLE_HI, CYAN, CROWD_VARIANTS[pt.img].hue);
      embedPoint(ctx, pt.x, pt.y, col, pt.isYou ? 12 : 8, bgP * 0.5, pt.isYou, 0);
    }
    const a = pts.find((p) => p.isYou && p.view === 0);
    const b = pts.find((p) => p.isYou && p.view === 1);
    if (a && b) simLine(ctx, a.x, a.y, b.x, b.y, 1, bgP * 0.7, true);
  }

  spotlightCone(ctx, 200, -20, Math.PI / 2 + 0.3, 0.08, 1200, GOLD, bgP * 0.6);
  spotlightCone(ctx, 880, -20, Math.PI / 2 - 0.3, 0.08, 1200, GOLD, bgP * 0.6);

  const r1 = P('Pull');
  if (r1 > 0) {
    text(ctx, 'PULL YOUR TWIN CLOSE', 540, 260, { size: 66, weight: 800, family: 'display', color: GOLD, align: 'center', alpha: r1, letterSpacing: 4 });
  }
  const r2 = P('Push');
  if (r2 > 0) {
    text(ctx, 'PUSH THE CROWD AWAY', 540, 355, { size: 66, weight: 800, family: 'display', color: MAGENTA, align: 'center', alpha: r2, letterSpacing: 4 });
  }
  const r3 = P('contrastive');
  if (r3 > 0) {
    ctx.save();
    ctx.globalAlpha *= r3;
    ctx.strokeStyle = withAlpha(GOLD, 0.6);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(220, 410);
    ctx.lineTo(860, 410);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'that is contrastive learning', 540, 475, { size: 44, weight: 600, family: 'body', color: CREAM, align: 'center', alpha: r3 });
  }
  const r4 = P('learning');
  if (r4 > 0) {
    text(ctx, 'SimCLR · Chen et al. 2020', 540, 1100, { size: 36, weight: 600, family: 'mono', color: DIM, align: 'center', alpha: r4, letterSpacing: 4 });
  }
}

// ── main ─────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 117,
  accent: 'violet',
  backdrop: false,
  draw(ctx, t, env) {
    drawBackground(ctx, t);

    const key = env.current.key;
    switch (key) {
      case 'hook': beatHook(ctx, t, env); break;
      case 'augment': beatAugment(ctx, t, env); break;
      case 'encoder': beatEncoder(ctx, t, env); break;
      case 'project': beatProject(ctx, t, env); break;
      case 'crowd': beatCrowd(ctx, t, env); break;
      case 'similarity': beatSimilarity(ctx, t, env); break;
      case 'infonce': beatInfonce(ctx, t, env); break;
      case 'batch': beatBatch(ctx, t, env); break;
      case 'discard': beatDiscard(ctx, t, env); break;
      default: beatLock(ctx, t, env); break;
    }

    grain(ctx, t, 0.04);
    vignette(ctx, 0.5);
  },
});
