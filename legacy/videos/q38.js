// Q38 · Detection & Segmentation — U-Net skip connections carry high-resolution encoder
// features straight to the decoder to restore fine boundaries lost during downsampling.
// A glowing 3D U-shaped network with luminous skip bridges arcing across the gap,
// plus a blurry-vs-sharp output mask comparison.

import {
  defineVideo, PALETTE, soft, withAlpha, clamp, segEase, easeInOut, easeOut, rng,
  text, pill, fillRound, circle, flow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.rose;
const ALT = PALETTE.amber;
const GREEN = PALETTE.green;
const RED = PALETTE.red;

// ---------------------------------------------------------------------------
// U-Net architecture data (precomputed, deterministic)
// ---------------------------------------------------------------------------

// Encoder blocks: top (high-res) to bottom (low-res). x is left side.
const ENC = [
  { x: -2.75, y: 2.35, w: 1.55, h: 0.36, d: 1.55, ch: '64' },
  { x: -2.75, y: 0.95, w: 1.12, h: 0.36, d: 1.12, ch: '128' },
  { x: -2.75, y: -0.45, w: 0.80, h: 0.36, d: 0.80, ch: '256' },
  { x: -2.75, y: -1.85, w: 0.56, h: 0.36, d: 0.56, ch: '512' },
];

// Bottleneck at the bottom center.
const BOT = { x: 0, y: -3.15, w: 0.44, h: 0.62, d: 0.44, ch: '1024' };

// Decoder blocks: bottom (low-res) to top (high-res). x is right side.
const DEC = [
  { x: 2.75, y: -1.85, w: 0.56, h: 0.36, d: 0.56, ch: '512' },
  { x: 2.75, y: -0.45, w: 0.80, h: 0.36, d: 0.80, ch: '256' },
  { x: 2.75, y: 0.95, w: 1.12, h: 0.36, d: 1.12, ch: '128' },
  { x: 2.75, y: 2.35, w: 1.55, h: 0.36, d: 1.55, ch: '64' },
];

// Skip pairs: encoder level i connects to decoder level (3-i) at the same y.
const SKIPS = [
  { enc: ENC[0], dec: DEC[3], arcH: 0.35 }, // top level
  { enc: ENC[1], dec: DEC[2], arcH: 0.45 },
  { enc: ENC[2], dec: DEC[1], arcH: 0.55 },
  { enc: ENC[3], dec: DEC[0], arcH: 0.65 }, // bottom level
];

// Precompute skip arc 3D points (cubic bezier sampled).
function skipArcPoints(skip, steps = 24) {
  const { enc, dec, arcH } = skip;
  const yTop = enc.y + enc.h / 2 + 0.08;
  const p0 = [enc.x + enc.w / 2, yTop, 0];
  const p1 = [enc.x + enc.w / 2 + 0.9, enc.y + arcH, 0];
  const p2 = [dec.x - dec.w / 2 - 0.9, dec.y + arcH, 0];
  const p3 = [dec.x - dec.w / 2, dec.y + dec.h / 2 + 0.08, 0];
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      u * u * u * p0[2] + 3 * u * u * t * p1[2] + 3 * u * t * t * p2[2] + t * t * t * p3[2],
    ]);
  }
  return pts;
}

const SKIP_ARCS = SKIPS.map((s) => skipArcPoints(s));

// ---------------------------------------------------------------------------
// 3D scene helpers
// ---------------------------------------------------------------------------

function makeView(t, cy = 700, scale = 108) {
  return new View3D({
    cx: 540,
    cy,
    scale,
    yaw: -0.26 + Math.sin(t * 0.25) * 0.06,
    pitch: 0.38,
    dist: 12,
  });
}

/** Draw a single U-Net block as a shaded 3D box with optional channel label. */
function drawBlock(ctx, v, block, { alpha = 1, fill = null, glow = 0, label = null, labelAlpha = 1 } = {}) {
  if (alpha <= 0.001) return;
  const baseFill = fill || soft(ACCENT, 0.55);
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  // Glow halo behind the block.
  if (glow > 0) {
    const c = v.project([block.x, block.y, block.z || 0]);
    if (c.visible) {
      const r = Math.max(block.w, block.d) * c.scale * 0.9;
      const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 1.8);
      grad.addColorStop(0, withAlpha(ACCENT, 0.22 * glow));
      grad.addColorStop(1, withAlpha(ACCENT, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  v.box(ctx, {
    x: block.x, y: block.y, z: block.z || 0,
    w: block.w, h: block.h, d: block.d,
    fill: baseFill,
    stroke: withAlpha(ACCENT, 0.5),
    strokeWidth: 2,
    alpha: 1,
  });
  if (label && labelAlpha > 0.01) {
    v.label(ctx, label, [block.x, block.y + block.h / 2 + 0.15, block.z || 0], {
      dx: 0, dy: -8, size: 24, color: PALETTE.inkSoft, weight: 700, family: 'mono',
      alpha: labelAlpha, bg: withAlpha(PALETTE.paper, 0.85), padX: 10, padY: 5,
    });
  }
  ctx.restore();
}

/** Draw all encoder blocks with staggered entrance. */
function drawEncoder(ctx, v, progress, t, { showLabels = true } = {}) {
  ENC.forEach((block, i) => {
    const a = segEase(progress, i * 0.12, 0.4 + i * 0.12, easeOut);
    if (a <= 0) return;
    const slide = (1 - a) * 0.5;
    drawBlock(ctx, v, { ...block, x: block.x - slide }, {
      alpha: a,
      fill: soft(ACCENT, 0.62 - i * 0.08),
      label: showLabels ? `${block.ch}ch` : null,
      labelAlpha: a * 0.9,
    });
  });
}

/** Draw the bottleneck block. */
function drawBottleneck(ctx, v, progress, { showLabel = true } = {}) {
  const a = segEase(progress, 0, 0.5, easeOut);
  if (a <= 0) return;
  drawBlock(ctx, v, BOT, {
    alpha: a,
    fill: shadeRose(-0.15),
    glow: a * 0.8,
    label: showLabel ? `${BOT.ch}ch` : null,
    labelAlpha: a,
  });
}

/** Draw all decoder blocks with staggered entrance (bottom to top). */
function drawDecoder(ctx, v, progress, t, { showLabels = true } = {}) {
  DEC.forEach((block, i) => {
    const a = segEase(progress, i * 0.12, 0.4 + i * 0.12, easeOut);
    if (a <= 0) return;
    const slide = (1 - a) * 0.5;
    drawBlock(ctx, v, { ...block, x: block.x + slide }, {
      alpha: a,
      fill: soft(ACCENT, 0.62 - (3 - i) * 0.08),
      label: showLabels ? `${block.ch}ch` : null,
      labelAlpha: a * 0.9,
    });
  });
}

/** Draw skip connection arcs with flowing particles. */
function drawSkips(ctx, v, progress, t, { activeIndex = -1, flowSpeed = 0.5 } = {}) {
  SKIP_ARCS.forEach((arcPts, i) => {
    const a = segEase(progress, i * 0.15, 0.45 + i * 0.15, easeOut);
    if (a <= 0) return;
    const isActive = i === activeIndex;
    const col = isActive ? ALT : ACCENT;
    const width = isActive ? 7 : 4.5;
    const alpha = isActive ? 1 : 0.75;

    // Draw the arc as a 3D path.
    v.path(ctx, arcPts, {
      color: withAlpha(col, alpha * a),
      width,
      alpha: a,
      progress: a,
    });

    // Flowing particles along the arc.
    if (a > 0.6) {
      const flat = arcPts.map((p) => v.project(p)).filter((p) => p.visible).map((p) => [p.x, p.y]);
      if (flat.length > 2) {
        flow(ctx, flat, {
          t, count: isActive ? 5 : 3, color: isActive ? ALT : withAlpha(ACCENT, 0.9),
          size: isActive ? 8 : 6, speed: flowSpeed, alpha: a * (isActive ? 1 : 0.7),
        });
      }
    }

    // Glow pulse on active skip.
    if (isActive && a > 0.8) {
      const mid = arcPts[Math.floor(arcPts.length / 2)];
      const mp = v.project(mid);
      if (mp.visible) {
        const pulseR = 18 + 8 * Math.sin(t * 5);
        circle(ctx, mp.x, mp.y, pulseR, { stroke: withAlpha(ALT, 0.6), width: 3, alpha: a });
      }
    }
  });
}

/** Draw downward arrows between encoder blocks (downsampling). */
function drawEncoderFlow(ctx, v, progress) {
  for (let i = 0; i < ENC.length - 1; i++) {
    const a = segEase(progress, 0.3 + i * 0.1, 0.6 + i * 0.1, easeOut);
    if (a <= 0) continue;
    const from = [ENC[i].x, ENC[i].y - ENC[i].h / 2 - 0.05, 0];
    const to = [ENC[i + 1].x, ENC[i + 1].y + ENC[i + 1].h / 2 + 0.05, 0];
    v.arrow(ctx, from, to, { color: withAlpha(PALETTE.inkSoft, 0.55), width: 3, head: 12, alpha: a * 0.7, progress: a });
  }
  // Encoder to bottleneck.
  const aBot = segEase(progress, 0.6, 0.9, easeOut);
  if (aBot > 0) {
    const from = [ENC[3].x, ENC[3].y - ENC[3].h / 2 - 0.05, 0];
    const to = [BOT.x - BOT.w / 2 - 0.1, BOT.y + BOT.h / 2 + 0.05, 0];
    v.arrow(ctx, from, to, { color: withAlpha(PALETTE.inkSoft, 0.55), width: 3, head: 12, alpha: aBot * 0.7, progress: aBot, curve: 0.3 });
  }
}

/** Draw upward arrows between decoder blocks (upsampling). */
function drawDecoderFlow(ctx, v, progress) {
  // Bottleneck to first decoder.
  const aBot = segEase(progress, 0, 0.3, easeOut);
  if (aBot > 0) {
    const from = [BOT.x + BOT.w / 2 + 0.1, BOT.y + BOT.h / 2 + 0.05, 0];
    const to = [DEC[0].x, DEC[0].y - DEC[0].h / 2 - 0.05, 0];
    v.arrow(ctx, from, to, { color: withAlpha(PALETTE.inkSoft, 0.55), width: 3, head: 12, alpha: aBot * 0.7, progress: aBot, curve: -0.3 });
  }
  for (let i = 0; i < DEC.length - 1; i++) {
    const a = segEase(progress, 0.2 + i * 0.1, 0.5 + i * 0.1, easeOut);
    if (a <= 0) continue;
    const from = [DEC[i].x, DEC[i].y + DEC[i].h / 2 + 0.05, 0];
    const to = [DEC[i + 1].x, DEC[i + 1].y - DEC[i + 1].h / 2 - 0.05, 0];
    v.arrow(ctx, from, to, { color: withAlpha(PALETTE.inkSoft, 0.55), width: 3, head: 12, alpha: a * 0.7, progress: a });
  }
}

function shadeRose(amount) {
  return amount >= 0 ? soft(ACCENT, amount) : mixHex(ACCENT, PALETTE.ink, -amount);
}

function mixHex(a, b, t) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const k = clamp(t);
  const ch = (i) => Math.round(pa[i] + (pb[i] - pa[i]) * k);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}

function parseHex(hex) {
  const m = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16));
}

// ---------------------------------------------------------------------------
// 2D output mask comparison (blurry vs sharp)
// ---------------------------------------------------------------------------

// Precomputed "cell" blob positions for the mask panels.
const rand = rng(38);
const CELLS = Array.from({ length: 7 }, () => ({
  cx: 0.15 + rand() * 0.7,
  cy: 0.15 + rand() * 0.7,
  r: 0.08 + rand() * 0.1,
}));

/** Draw a small segmentation mask panel. sharp=1 → crisp edges, sharp=0 → blurry. */
function drawMaskPanel(ctx, x, y, w, h, { sharp = 1, alpha = 1, label = '', labelColor = PALETTE.ink, borderColor = null } = {}) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // Panel background.
  fillRound(ctx, x, y, w, h, 20, PALETTE.white, {
    stroke: borderColor || withAlpha(PALETTE.hairline, 0.9),
    strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 16, y: 6 },
  });

  // Clip to panel interior for the mask drawing.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 8, w - 16, h - 16);
  ctx.clip();

  const iw = w - 16;
  const ih = h - 16;
  const ox = x + 8;
  const oy = y + 8;

  if (sharp >= 0.99) {
    // Sharp: crisp filled circles with clean edges.
    CELLS.forEach((cell) => {
      const cx = ox + cell.cx * iw;
      const cy = oy + cell.cy * ih;
      const r = cell.r * Math.min(iw, ih);
      circle(ctx, cx, cy, r, { fill: withAlpha(GREEN, 0.75) });
      circle(ctx, cx, cy, r, { stroke: GREEN, width: 3 });
    });
  } else {
    // Blurry: multiple offset low-alpha copies to simulate blur.
    const blurSteps = 5;
    CELLS.forEach((cell) => {
      const cx = ox + cell.cx * iw;
      const cy = oy + cell.cy * ih;
      const r = cell.r * Math.min(iw, ih);
      for (let s = 0; s < blurSteps; s++) {
        const angle = (s / blurSteps) * Math.PI * 2;
        const dist = r * 0.35 * (1 - sharp);
        const bx = cx + Math.cos(angle) * dist;
        const by = cy + Math.sin(angle) * dist;
        circle(ctx, bx, by, r * (1 + 0.15 * (1 - sharp)), { fill: withAlpha(PALETTE.muted, 0.12) });
      }
      circle(ctx, cx, cy, r * 1.1, { fill: withAlpha(PALETTE.muted, 0.18) });
    });
  }
  ctx.restore();

  // Label below panel.
  if (label) {
    text(ctx, label, x + w / 2, y + h + 30, {
      size: 26, weight: 700, family: 'body', color: labelColor, align: 'center',
    });
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Beat: hook
// ---------------------------------------------------------------------------

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const L = beat.local;
  const appear = segEase(L, 0, 0.8, easeOut);

  const card = questionCard(ctx, {
    x: 72, y: 250, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q38',
  });

  // Teaser: mini U-shape silhouette with glowing skip arcs.
  const teaserY = card.y + card.h + 30;
  const reveal = segEase(L, 0.6, 1.5, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;
  const v = makeView(t, teaserY + 300, 78);

  // Ghost U-shape: blocks with connecting flow arrows.
  ENC.forEach((b, i) => {
    const a = segEase(L, 0.7 + i * 0.08, 1.1 + i * 0.08, easeOut);
    drawBlock(ctx, v, b, { alpha: a * 0.65, fill: soft(ACCENT, 0.55) });
  });
  drawBlock(ctx, v, BOT, { alpha: segEase(L, 1.0, 1.4, easeOut) * 0.75, fill: shadeRose(-0.1) });
  DEC.forEach((b, i) => {
    const a = segEase(L, 0.7 + i * 0.08, 1.1 + i * 0.08, easeOut);
    drawBlock(ctx, v, b, { alpha: a * 0.65, fill: soft(ACCENT, 0.55) });
  });

  // Connecting flow arrows to make the U read as one network.
  const flowA = segEase(L, 1.0, 1.6, easeOut);
  if (flowA > 0) {
    drawEncoderFlow(ctx, v, flowA);
    drawDecoderFlow(ctx, v, flowA);
  }

  // Skip arcs lighting up one by one — thicker and brighter for the hook.
  SKIP_ARCS.forEach((arcPts, i) => {
    const a = segEase(L, 1.2 + i * 0.18, 1.7 + i * 0.18, easeOut);
    if (a <= 0) return;
    v.path(ctx, arcPts, { color: withAlpha(ACCENT, 0.95), width: 6, alpha: a, progress: a });
    const flat = arcPts.map((p) => v.project(p)).filter((p) => p.visible).map((p) => [p.x, p.y]);
    if (flat.length > 2 && a > 0.7) {
      flow(ctx, flat, { t, count: 4, color: ALT, size: 7, speed: 0.6, alpha: a });
    }
  });
  ctx.restore();

  // Teaser caption.
  const capA = segEase(L, 1.8, 2.4, easeOut);
  if (capA > 0) {
    pill(ctx, 'what are those bridges doing?', 540, teaserY + 540, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 26, padY: 14, align: 'center', alpha: capA,
    });
  }
}

// ---------------------------------------------------------------------------
// Beat: see — build the U-Net step by step
// ---------------------------------------------------------------------------

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const L = beat.local;

  const labelA = segEase(L, 0, 0.5, easeOut);
  pill(ctx, 'PICTURE IT · THE U-NET', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: labelA, letterSpacing: 1.2,
  });

  const v = makeView(t, 700, 108);

  // 1. Encoder descends (0.0 → 1.5s).
  const encP = segEase(L, 0.1, 1.3, easeOut);
  drawEncoder(ctx, v, clamp(encP * 1.4), t);
  drawEncoderFlow(ctx, v, segEase(L, 0.3, 1.2, easeOut));

  // 2. Bottleneck appears (1.2 → 1.8s).
  drawBottleneck(ctx, v, segEase(L, 1.1, 1.7, easeOut));

  // 3. Decoder climbs (1.5 → 3.0s).
  const decP = segEase(L, 1.5, 2.8, easeOut);
  drawDecoder(ctx, v, clamp(decP * 1.4), t);
  drawDecoderFlow(ctx, v, segEase(L, 1.8, 2.8, easeOut));

  // 4. Skip connections arc across (2.5 → 4.5s).
  const skipP = segEase(L, 2.5, 4.2, easeOut);
  const activeSkip = Math.floor(clamp((L - 2.5) / 0.5, 0, 3.99));
  drawSkips(ctx, v, skipP, t, { activeIndex: L > 2.5 && L < 4.5 ? activeSkip : -1, flowSpeed: 0.55 });

  // Labels for encoder/decoder sides — timed to match block arrivals.
  const encLabelA = segEase(L, 0.3, 0.9, easeOut);
  if (encLabelA > 0) {
    ctx.save();
    ctx.globalAlpha *= encLabelA;
    v.label(ctx, 'ENCODER', [-2.75, 3.3, 0], { dx: 0, dy: 0, size: 28, color: ACCENT, weight: 800, family: 'display', bg: withAlpha(PALETTE.paper, 0.88) });
    ctx.restore();
  }
  const decLabelA = segEase(L, 1.6, 2.2, easeOut);
  if (decLabelA > 0) {
    ctx.save();
    ctx.globalAlpha *= decLabelA;
    v.label(ctx, 'DECODER', [2.75, 3.3, 0], { dx: 0, dy: 0, size: 28, color: ACCENT, weight: 800, family: 'display', bg: withAlpha(PALETTE.paper, 0.88) });
    ctx.restore();
  }
  const botLabelA = segEase(L, 1.2, 1.8, easeOut);
  if (botLabelA > 0) {
    ctx.save();
    ctx.globalAlpha *= botLabelA;
    v.label(ctx, 'bottleneck', [0, -3.9, 0], { dx: 0, dy: 0, size: 24, color: PALETTE.muted, weight: 700, family: 'mono', bg: withAlpha(PALETTE.paper, 0.88) });
    ctx.restore();
  }

  // Resolution annotations on the side.
  const resA = segEase(L, 1.0, 1.6, easeOut);
  if (resA > 0) {
    ctx.save();
    ctx.globalAlpha *= resA;
    v.label(ctx, 'high res', [-4.1, 2.35, 0], { dx: 0, dy: 0, size: 24, color: PALETTE.muted, family: 'mono', bg: withAlpha(PALETTE.paper, 0.85) });
    v.label(ctx, 'low res', [-4.1, -1.85, 0], { dx: 0, dy: 0, size: 24, color: PALETTE.muted, family: 'mono', bg: withAlpha(PALETTE.paper, 0.85) });
    ctx.restore();
  }

  // Skip connection callout.
  const skipLabelA = segEase(L, 3.0, 3.6, easeOut);
  if (skipLabelA > 0) {
    pill(ctx, 'skip connections: high-res features, delivered', 540, 1230, {
      bg: soft(ALT, 0.88), fg: shadeRose(-0.3), size: 28, padX: 26, padY: 14, align: 'center', alpha: skipLabelA,
      shadow: { color: withAlpha(ALT, 0.2), blur: 20, y: 8 },
    });
  }
}

// ---------------------------------------------------------------------------
// Beat: test — rule out the traps
// ---------------------------------------------------------------------------

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const L = beat.local;
  const intro = segEase(L, 0, 0.5, easeOut);

  pill(ctx, 'WHY ARE THE OTHERS WRONG?', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'wants equivariance, not invariance',
    B: 'skips complement upsampling, not replace',
    D: 'outputs full-res masks, not image labels',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(L, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const settle = segEase(L, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut);
    let state = 'idle';
    if (isCorrect) state = settle > 0.3 ? 'focus' : 'idle';
    else state = settle > 0.5 ? 'dim' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    // Warm glow on the correct one.
    if (isCorrect && settle > 0.3) {
      const glowA = (settle - 0.3) / 0.7;
      ctx.save();
      ctx.globalAlpha *= glowA * (0.5 + 0.3 * Math.sin(t * 3));
      fillRound(ctx, 72 - 4, y - 4, 936 + 8, card.h + 8, 30, null, {
        stroke: withAlpha(ACCENT, 0.5), strokeWidth: 3,
      });
      ctx.restore();
    }

    y += card.h + 6;

    // Trap annotation below wrong options — clean red line, no overlap.
    if (!isCorrect) {
      const tagA = segEase(L, 1.2 + i * 0.22, 1.7 + i * 0.22, easeOut);
      if (tagA > 0) {
        ctx.save();
        ctx.globalAlpha *= tagA;
        text(ctx, `✕ ${traps[opt.letter] || 'not the purpose'}`, 100, y + 2, {
          size: 26, weight: 600, family: 'mono', color: PALETTE.redInk, baseline: 'top',
        });
        ctx.restore();
        y += 38;
      }
    }

    y += 16;
  });

  // Bottom hint.
  const hintA = segEase(L, 2.2, 2.8, easeOut);
  if (hintA > 0) {
    pill(ctx, 'hint: early layers see edges · bottleneck sees context', 540, y + 20, {
      bg: soft(ACCENT, 0.9), fg: ACCENT, size: 26, padX: 24, padY: 13, align: 'center', alpha: hintA,
    });
  }
}

// ---------------------------------------------------------------------------
// Beat: why — reveal + cleanest mechanism shot
// ---------------------------------------------------------------------------

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const L = beat.local;
  const optC = env.entry.options.find((o) => o.correct);

  // Correct choice card.
  const cardA = segEase(L, 0, 0.5, easeOut);
  const card = choiceCard(ctx, {
    x: 72, y: 218, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: cardA, appear: cardA,
  });

  // Answer banner.
  const bannerA = segEase(L, 0.2, 0.8, easeOut);
  const banner = answerBanner(ctx, {
    x: 72, y: 218 + card.h + 16, w: 936, letter: optC.letter,
    text: 'Skip connections concatenate high-resolution encoder features with upsampled decoder features, restoring fine spatial detail lost during downsampling.',
    accent: ACCENT, appear: bannerA, size: 28,
  });

  // 3D U-Net with glowing skips below.
  const sceneTop = 218 + card.h + 16 + banner.h + 20;
  const sceneA = segEase(L, 0.5, 1.2, easeOut);
  if (sceneA <= 0) return;

  ctx.save();
  ctx.globalAlpha *= sceneA;
  const v = makeView(t, sceneTop + 290, 82);

  // Full network, settled.
  drawEncoder(ctx, v, 1, t, { showLabels: false });
  drawBottleneck(ctx, v, 1, { showLabel: false });
  drawDecoder(ctx, v, 1, t, { showLabels: false });
  drawEncoderFlow(ctx, v, 1);
  drawDecoderFlow(ctx, v, 1);

  // Skips glowing, cycling active.
  const cycleIdx = Math.floor(L / 0.6) % 4;
  drawSkips(ctx, v, 1, t, { activeIndex: cycleIdx, flowSpeed: 0.7 });

  ctx.restore();

  // Output mask comparison at the bottom.
  const maskA = segEase(L, 1.2, 1.8, easeOut);
  if (maskA > 0) {
    const panelY = sceneTop + 540;
    const pw = 420;
    const ph = 200;
    const gap = 48;
    const totalW = pw * 2 + gap;
    const startX = 540 - totalW / 2;

    ctx.save();
    ctx.globalAlpha *= maskA;

    // Without skips (blurry).
    drawMaskPanel(ctx, startX, panelY, pw, ph, {
      sharp: 0, alpha: 1, label: 'without skips', labelColor: PALETTE.redInk,
      borderColor: withAlpha(RED, 0.35),
    });
    // Red X badge.
    circle(ctx, startX + pw - 24, panelY + 24, 20, { fill: RED });
    text(ctx, '✕', startX + pw - 24, panelY + 26, { size: 24, weight: 800, color: PALETTE.white, align: 'center', baseline: 'middle' });

    // With skips (sharp).
    drawMaskPanel(ctx, startX + pw + gap, panelY, pw, ph, {
      sharp: 1, alpha: 1, label: 'with skips', labelColor: PALETTE.greenInk,
      borderColor: withAlpha(GREEN, 0.45),
    });
    // Green check badge.
    circle(ctx, startX + pw + gap + pw - 24, panelY + 24, 20, { fill: GREEN });
    text(ctx, '✓', startX + pw + gap + pw - 24, panelY + 26, { size: 24, weight: 800, color: PALETTE.white, align: 'center', baseline: 'middle' });

    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Beat: recap — memorable end card
// ---------------------------------------------------------------------------

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const L = beat.local;
  const enter = segEase(L, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big takeaway.
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'skips paste back', 0, -30, { size: 76, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2 });
  text(ctx, 'the edges', 0, 70, { size: 76, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2 });
  // Underline sweep.
  fillRound(ctx, -220, 100, 440 * segEase(L, 0.3, 1.0, easeOut), 10, 5, ACCENT, {});
  ctx.restore();

  // Sub-line.
  const subA = segEase(L, 0.5, 1.1, easeOut);
  if (subA > 0) {
    text(ctx, 'high-res detail meets deep context', 540, y0 + 200, {
      size: 34, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: subA,
    });
  }

  // Three chips.
  const chips = [
    { label: 'encoder sees fine edges early', col: ACCENT },
    { label: 'bottleneck sees context, not detail', col: ALT },
    { label: 'skips concat both at each level', col: GREEN },
  ];
  const chipY = 790;
  chips.forEach((chip, i) => {
    const a = segEase(L, 0.7 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    const slide = (1 - a) * 30;
    pill(ctx, chip.label, 540, chipY + i * 76 + slide, {
      bg: soft(chip.col, 0.88), fg: chip.col, size: 28, padX: 28, padY: 15, align: 'center', alpha: a,
      shadow: { color: 'rgba(21,22,28,0.08)', blur: 16, y: 6 },
    });
  });

  // Mini U-Net vignette at the bottom.
  const vigA = segEase(L, 1.2, 1.8, easeOut);
  if (vigA > 0) {
    ctx.save();
    ctx.globalAlpha *= vigA;
    const v = makeView(t, 1150, 48);
    ENC.forEach((b) => drawBlock(ctx, v, b, { alpha: 0.7, fill: soft(ACCENT, 0.7) }));
    drawBlock(ctx, v, BOT, { alpha: 0.8, fill: shadeRose(-0.1) });
    DEC.forEach((b) => drawBlock(ctx, v, b, { alpha: 0.7, fill: soft(ACCENT, 0.7) }));
    SKIP_ARCS.forEach((arcPts, i) => {
      v.path(ctx, arcPts, { color: withAlpha(ACCENT, 0.85), width: 3.5, alpha: 0.9 });
      const flat = arcPts.map((p) => v.project(p)).filter((p) => p.visible).map((p) => [p.x, p.y]);
      if (flat.length > 2) {
        flow(ctx, flat, { t, count: 2, color: ALT, size: 5, speed: 0.5, alpha: 0.8 });
      }
    });
    ctx.restore();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Scene definition
// ---------------------------------------------------------------------------

export default defineVideo({
  id: 38,
  accent: 'rose',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const key = env.current?.key;
    if (key === 'hook') drawHook(ctx, t, env);
    else if (key === 'see') drawSee(ctx, t, env);
    else if (key === 'test') drawTest(ctx, t, env);
    else if (key === 'why') drawWhy(ctx, t, env);
    else drawRecap(ctx, t, env);
  },
});
