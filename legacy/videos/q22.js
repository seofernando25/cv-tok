// Q22 · CNN Building Blocks — a depthwise-separable convolution splits one standard conv into
// two stages: a per-channel 5×5 spatial filter (depthwise) then a 1×1 channel mix (pointwise).
// For 5×5 kernels, 64→64 channels: 102,464 params → 1,664 + 4,160 = 5,824 (≈17.6× fewer).
//
// Visual language: a 3D "layer cake" tensor (8 slabs standing in for 64 channels) flows
// left→right. Blue = the spatial stage (parallel per-channel arrows, sliding 5×5 stencils).
// Amber = the channel-mixing stage (a thin 1×1 hub plane with an all-to-all fan of wires).

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, seg, segEase, easeOut, easeInOut, easeOutBack,
  text, wrapText, fitText, pill, fillRound, strokeRound, circle, arrow, flow,
  choiceCard, answerBanner, questionCard, View3D, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;
const ALT = PALETTE.amber;
const INK = PALETTE.ink;

// ── Precomputed geometry (deterministic, outside draw) ────────────────────────
const CH = 8; // visible channel slabs, standing in for 64 channels
const SLAB_Y = Array.from({ length: CH }, (_, i) => (i - (CH - 1) / 2) * 0.5);
const SLAB_W = 1.9;
const SLAB_H = 0.13;
const SLAB_D = 1.9;
const EDGE = SLAB_W / 2;

const X_IN = -3.4; // input tensor stack
const X_DW = -0.3; // depthwise output stack
const X_HUB = 1.5; // pointwise 1×1 hub plane
const X_OUT = 3.4; // final output stack

// Depthwise arrows: input slab i → depthwise slab i. Parallel, never crossing.
const DW_ARROWS = SLAB_Y.map((y) => ({ a: [X_IN + EDGE, y, 0], b: [X_DW - EDGE, y, 0] }));

// Pointwise fan: every depthwise slab → every output slab (all-to-all channel mixing).
const FAN = [];
for (let i = 0; i < CH; i++) {
  for (let j = 0; j < CH; j++) {
    FAN.push({
      a: [X_DW + EDGE, SLAB_Y[i], (i - (CH - 1) / 2) * 0.14],
      b: [X_OUT - EDGE, SLAB_Y[j], (j - (CH - 1) / 2) * 0.14],
      i,
    });
  }
}

// 5×5 kernel stencil offsets in the spatial (x/z) plane.
const KOFF = [];
for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) KOFF.push([(c - 2) * 0.16, (r - 2) * 0.16]);

// Hook teaser: dense all-to-all fan from one ghost output plate to every input slab.
const HOOK_FAN = [];
for (let i = 0; i < CH; i++) {
  for (const z of [-0.7, 0, 0.7]) HOOK_FAN.push({ a: [1.7, 0, z * 0.4], b: [EDGE, SLAB_Y[i], z], i });
}

const STD_PARAMS = 102464; // 5·5·64·64 + 64
const DW_PARAMS = 1664; // 5·5·64 + 64
const PW_PARAMS = 4160; // 1·1·64·64 + 64
const SEP_PARAMS = DW_PARAMS + PW_PARAMS; // 5,824
const RATIO_TXT = (STD_PARAMS / SEP_PARAMS).toFixed(1); // "17.6"

// Parameter bars stop at x 940 so labels stay clear of the feed's right rail (x > 960, y > 880).
const BAR_X = 72;
const BAR_W = 868;
const DW_BAR_W = (BAR_W * DW_PARAMS) / STD_PARAMS;
const PW_BAR_W = (BAR_W * PW_PARAMS) / STD_PARAMS;

const popP = (p, a, b) => easeOutBack(seg(p, a, b));

function makeView(cy, scale, t, drift = 1) {
  return new View3D({
    cx: 540,
    cy,
    scale,
    yaw: -0.42 + Math.sin(t * 0.25) * 0.06 * drift,
    pitch: 0.52 + Math.sin(t * 0.19) * 0.03 * drift,
    dist: 14,
  });
}

// A stack of CH channel slabs at world x, staggered rise-in by `reveal` (0..1).
function drawStack(ctx, v, x, reveal, fill, alpha = 1, stroke = null) {
  for (let i = 0; i < CH; i++) {
    const r = segEase(reveal, i * 0.05, 0.55 + i * 0.05, easeOut);
    if (r <= 0.001) continue;
    v.box(ctx, {
      x, y: SLAB_Y[i], z: 0,
      w: SLAB_W, h: SLAB_H * (0.25 + 0.75 * r), d: SLAB_D,
      fill, stroke: stroke || withAlpha(PALETTE.white, 0.85), strokeWidth: 2,
      alpha: alpha * r,
    });
  }
}

// Sliding 5×5 kernel stencils hovering over each input slab (spatial scan).
function drawKernels(ctx, v, t, reveal, alpha = 1) {
  for (let i = 0; i < CH; i++) {
    const r = segEase(reveal, i * 0.06, 0.5 + i * 0.06, easeOut);
    if (r <= 0.001) continue;
    const y = SLAB_Y[i] + 0.45;
    const kx = X_IN + Math.sin(t * 1.1 + i * 0.9) * 0.5;
    const kz = Math.cos(t * 0.8 + i * 1.3) * 0.5;
    v.poly(ctx, [
      [kx - 0.42, y, kz - 0.42], [kx + 0.42, y, kz - 0.42],
      [kx + 0.42, y, kz + 0.42], [kx - 0.42, y, kz + 0.42],
    ], { color: ACCENT, width: 2.5, alpha: 0.5 * r * alpha, closed: true });
    for (const [dx, dz] of KOFF) {
      v.point(ctx, [kx + dx, y, kz + dz], { r: 4.2, color: ACCENT, alpha: 0.9 * r * alpha });
    }
  }
}

// The full two-stage mechanism. Stage reveals are 0..1; `labels` adds stack tags.
function drawMechanism(ctx, t, v, o) {
  const A = o.alpha ?? 1;
  drawStack(ctx, v, X_IN, o.input, soft(ACCENT, 0.66), A);
  drawKernels(ctx, v, t, o.kernels, A);
  DW_ARROWS.forEach((w, i) => {
    const pr = segEase(o.dwArrows, i * 0.04, 0.6 + i * 0.04, easeOut);
    if (pr <= 0.001) return;
    v.arrow(ctx, w.a, w.b, { color: ACCENT, width: 5, head: 18, alpha: 0.9 * A, progress: pr });
  });
  drawStack(ctx, v, X_DW, o.dwStack, soft(ACCENT, 0.28), A, withAlpha(ACCENT, 0.75));
  FAN.forEach((w) => {
    const pr = segEase(o.fan, w.i * 0.012, 0.7 + w.i * 0.012, easeInOut);
    if (pr <= 0.001) return;
    v.line(ctx, w.a, w.b, { color: ALT, width: 2.2, alpha: 0.2 * A, progress: pr });
  });
  if (o.fan > 0.6) {
    const fa = seg(o.fan, 0.6, 0.9) * A;
    for (let k = 0; k < 6; k++) {
      const w = FAN[k * 9 + k];
      const pa = v.project(w.a);
      const pb = v.project(w.b);
      if (pa.visible && pb.visible) {
        flow(ctx, [[pa.x, pa.y], [pb.x, pb.y]], { t, count: 3, color: ALT, size: 5, speed: 0.4, alpha: 0.85 * fa });
      }
    }
  }
  if (o.hub > 0.001) {
    v.box(ctx, {
      x: X_HUB, y: 0, z: 0, w: 0.07, h: 4.3, d: SLAB_D + 0.1,
      fill: withAlpha(ALT, 0.1), stroke: withAlpha(ALT, 0.6), strokeWidth: 2.5, shade: false, alpha: o.hub * A,
    });
    v.label(ctx, '1×1', [X_HUB, 0, 1.15], {
      dy: 0, size: 26, weight: 700, family: 'mono', color: shade(ALT, -0.3),
      bg: withAlpha(PALETTE.white, 0.92), alpha: o.hub * A,
    });
  }
  drawStack(ctx, v, X_OUT, o.outStack, soft(ALT, 0.55), A, withAlpha(ALT, 0.85));
  if (o.labels) {
    v.label(ctx, 'input · 64 ch', [X_IN, 2.5, 0], {
      dy: -20, size: 26, weight: 700, color: PALETTE.inkSoft,
      bg: withAlpha(PALETTE.white, 0.88), alpha: segEase(o.input, 0.6, 1) * A,
    });
    v.label(ctx, 'output · 64 ch', [X_OUT, 2.5, 0], {
      dy: -20, size: 26, weight: 700, color: PALETTE.inkSoft,
      bg: withAlpha(PALETTE.white, 0.88), alpha: segEase(o.outStack, 0.6, 1) * A,
    });
  }
}

// ── Hook: the question + the expensive "one step" conv teaser ─────────────────
function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const p = beat.p;
  questionCard(ctx, {
    x: 72, y: 250, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: segEase(p, 0.02, 0.2, easeOut), kicker: 'THE QUESTION · Q22',
  });

  const v = makeView(860, 118, t);
  const splitP = segEase(p, 0.5, 0.75, easeInOut);
  drawStack(ctx, v, 0, segEase(p, 0.06, 0.24), soft(ACCENT, 0.6));

  // Dense all-to-all wires: every output wired to all input channels.
  const fanP = segEase(p, 0.18, 0.42);
  HOOK_FAN.forEach((w, idx) => {
    const pr = segEase(fanP, (idx % CH) * 0.03, 0.6 + (idx % CH) * 0.03, easeOut);
    if (pr <= 0.001) return;
    v.line(ctx, w.a, w.b, { color: INK, width: 3, alpha: 0.3 * (1 - 0.75 * splitP), progress: pr });
  });

  // Ghost output plate the wires converge on.
  const ghostP = segEase(p, 0.14, 0.32);
  if (ghostP > 0.001) {
    v.poly(ctx, [[1.7, 0, -1.1], [3.9, 0, -1.1], [3.9, 0, 1.1], [1.7, 0, 1.1]], {
      color: ACCENT, width: 3, dash: [10, 8], alpha: 0.8 * ghostP, closed: true,
      fill: withAlpha(ACCENT, 0.06 * ghostP),
    });
    v.label(ctx, 'one output channel', [2.8, 0.55, 0], {
      dy: -12, size: 26, weight: 600, color: shade(ACCENT, -0.1),
      bg: withAlpha(PALETTE.white, 0.9), alpha: ghostP,
    });
  }
  v.label(ctx, 'standard conv · one step', [0, 2.7, 0], {
    dy: -18, size: 26, weight: 700, color: PALETTE.inkSoft,
    bg: withAlpha(PALETTE.white, 0.88), alpha: segEase(p, 0.05, 0.2),
  });

  const costP = popP(p, 0.28, 0.44);
  if (costP > 0.001) {
    v.label(ctx, '102,464 params', [-3.8, -2.8, 0], {
      dy: 40, size: 28, weight: 700, family: 'mono', color: PALETTE.paper, bg: INK, alpha: clamp(costP),
    });
  }

  // Late tease: the wires fade and the split is named.
  if (splitP > 0.001) {
    const sp = popP(p, 0.55, 0.72);
    if (sp > 0.001) {
      const a = clamp(sp);
      pill(ctx, 'space first', 400, 1130 + (1 - a) * 16, {
        bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 28, align: 'center',
        alpha: a, padX: 22, padY: 13, shadow: { color: withAlpha(ACCENT, 0.22), blur: 22, y: 9 },
      });
      arrow(ctx, 530, 1157, 580, 1157, { color: PALETTE.muted, width: 5, head: 16, alpha: a, progress: seg(p, 0.6, 0.75) });
      pill(ctx, 'then depth', 690, 1130 + (1 - a) * 16, {
        bg: soft(ALT, 0.88), fg: shade(ALT, -0.28), size: 28, align: 'center',
        alpha: a, padX: 22, padY: 13, shadow: { color: withAlpha(ALT, 0.22), blur: 22, y: 9 },
      });
    }
  }
}

// ── See: the two-stage mechanism built step by step ───────────────────────────
function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const v = makeView(680, 108, t);
  drawMechanism(ctx, t, v, {
    input: segEase(p, 0.01, 0.12),
    kernels: segEase(p, 0.06, 0.2),
    dwArrows: segEase(p, 0.1, 0.24),
    dwStack: segEase(p, 0.14, 0.28),
    hub: segEase(p, 0.26, 0.38),
    fan: segEase(p, 0.3, 0.5),
    outStack: segEase(p, 0.36, 0.54),
    alpha: 1,
    labels: true,
  });

  const p1 = segEase(p, 0.04, 0.16);
  if (p1 > 0.001) {
    pill(ctx, 'STEP 1 · DEPTHWISE 5×5 PER CHANNEL', 72, 238 + (1 - p1) * 14, {
      bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, padX: 20, padY: 12, alpha: p1, letterSpacing: 0.5,
    });
  }
  const p2 = segEase(p, 0.24, 0.38);
  if (p2 > 0.001) {
    pill(ctx, 'STEP 2 · POINTWISE 1×1 CHANNEL MIX', 72, 300 + (1 - p2) * 14, {
      bg: soft(ALT, 0.86), fg: shade(ALT, -0.28), size: 26, padX: 20, padY: 12, alpha: p2, letterSpacing: 0.5,
    });
  }

  const c1 = popP(p, 0.18, 0.32);
  if (c1 > 0.001) {
    pill(ctx, 'depthwise · 1,664 params', 285, 1075 + (1 - clamp(c1)) * 18, {
      bg: PALETTE.white, fg: shade(ACCENT, -0.1), size: 26, padX: 20, padY: 12, align: 'center',
      alpha: clamp(c1), stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.08)', blur: 20, y: 8 },
    });
  }
  const c2 = popP(p, 0.38, 0.52);
  if (c2 > 0.001) {
    pill(ctx, 'pointwise · 4,160 params', 725, 1075 + (1 - clamp(c2)) * 18, {
      bg: PALETTE.white, fg: shade(ALT, -0.28), size: 26, padX: 20, padY: 12, align: 'center',
      alpha: clamp(c2), stroke: withAlpha(ALT, 0.4), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.08)', blur: 20, y: 8 },
    });
  }
  const c3 = popP(p, 0.52, 0.68);
  if (c3 > 0.001) {
    pill(ctx, 'total 5,824 params · standard conv needs 102,464', 540, 1145 + (1 - clamp(c3)) * 18, {
      bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, align: 'center', alpha: clamp(c3),
      shadow: { color: 'rgba(21,22,28,0.2)', blur: 24, y: 10 },
    });
  }
}

// ── Test: options on screen, traps visibly ruled out ──────────────────────────
function drawTrapIcon(ctx, kind, cx, cy) {
  if (kind === 'haar') {
    strokeRound(ctx, cx - 42, cy - 42, 84, 84, 16, withAlpha(INK, 0.25), 2.5);
    const s = 34;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const dark = (r + c) % 2 === 0;
        fillRound(ctx, cx - s + c * s, cy - s + r * s, s - 4, s - 4, 6,
          dark ? withAlpha(INK, 0.75) : PALETTE.white, { stroke: withAlpha(INK, 0.3), strokeWidth: 2 });
      }
    }
  } else if (kind === 'onekernel') {
    for (let i = 0; i < 4; i++) {
      fillRound(ctx, cx - 66, cy - 37 + i * 20, 84, 12, 6, soft(ACCENT, 0.55), {});
    }
    fillRound(ctx, cx + 34, cy - 44, 22, 88, 8, withAlpha(PALETTE.red, 0.75), {});
    text(ctx, '1', cx + 45, cy + 2, { size: 26, weight: 800, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle' });
  } else {
    fillRound(ctx, cx - 26, cy - 40, 52, 52, 12, soft(ACCENT, 0.5), { stroke: withAlpha(ACCENT, 0.6), strokeWidth: 2.5 });
    arrow(ctx, cx, cy + 16, cx, cy + 34, { color: PALETTE.muted, width: 5, head: 13 });
    fillRound(ctx, cx - 12, cy + 38, 24, 24, 7, soft(ACCENT, 0.3), { stroke: withAlpha(ACCENT, 0.6), strokeWidth: 2.5 });
  }
}

function drawTrapCard(ctx, tr, y, p) {
  const a = popP(p, tr.at, tr.at + 0.14);
  if (a <= 0.001) return;
  const al = clamp(a);
  const w = 280;
  const h = 280;
  const x = tr.x;
  const dy = (1 - al) * 26;
  ctx.save();
  ctx.globalAlpha *= al;
  fillRound(ctx, x, y + dy, w, h, 26, PALETTE.white, {
    stroke: withAlpha(PALETTE.red, 0.35), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 22, y: 10 },
  });
  drawTrapIcon(ctx, tr.icon, x + w / 2, y + dy + 64);
  text(ctx, tr.title, x + w / 2, y + dy + 168, { size: 27, weight: 700, family: 'display', color: INK, align: 'center' });
  wrapText(ctx, tr.reason, x + w / 2, y + dy + 190, w - 40, {
    size: 26, weight: 500, family: 'body', color: PALETTE.muted, align: 'center', lineHeight: 32,
  });
  circle(ctx, x + w - 34, y + dy + 34, 21, { fill: PALETTE.redSoft, stroke: withAlpha(PALETTE.red, 0.5), width: 2.5 });
  drawCross(ctx, x + w - 34, y + dy + 34, 11, { color: PALETTE.red, width: 6, progress: seg(p, tr.at + 0.06, tr.at + 0.2) });
  ctx.restore();
}

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const p = beat.p;
  const opts = env.entry.options;
  const correctIdx = opts.findIndex((o) => o.correct);
  const dimAt = { A: 0.25, C: 0.42, D: 0.58 };

  pill(ctx, 'WHICH ONE CUTS PARAMS & COMPUTE?', 72, 232, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(p, 0.01, 0.1), letterSpacing: 1,
  });

  let y = 296;
  opts.forEach((opt, i) => {
    const enter = segEase(p, 0.02 + i * 0.03, 0.12 + i * 0.03, easeOut);
    let state = 'idle';
    if (i === correctIdx) state = p > 0.7 ? 'focus' : 'idle';
    else if (p > (dimAt[opt.letter] ?? 1)) state = 'dim';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    y += card.h + 16;
  });
  const cardsEnd = y - 16;

  const trapsY = Math.max(896, cardsEnd + 56);
  text(ctx, 'the traps, ruled out:', 72, trapsY - 18, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, alpha: segEase(p, 0.18, 0.3),
  });
  const traps = [
    { x: 72, at: 0.22, title: 'fixed Haar masks', reason: 'kernels stay trainable', icon: 'haar' },
    { x: 376, at: 0.4, title: 'one shared kernel', reason: 'outputs still get distinct mixes', icon: 'onekernel' },
    { x: 680, at: 0.56, title: 'max pooling first', reason: 'cuts resolution, not parameters', icon: 'pool' },
  ];
  traps.forEach((tr) => drawTrapCard(ctx, tr, trapsY, p));
}

// ── Why: answer banner + compact mechanism + true-scale parameter bars ────────
function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const p = beat.p;
  const optB = env.entry.options.find((o) => o.correct);

  answerBanner(ctx, {
    x: 72, y: 240, w: 936, letter: optB.letter,
    text: 'Spatial filtering per channel first, then 1×1 mixing across channels.',
    accent: ACCENT, appear: segEase(p, 0.02, 0.22, easeOut), size: 34,
  });

  const mechA = segEase(p, 0.1, 0.3);
  if (mechA > 0.001) {
    const v = makeView(670, 60, t, 0.6);
    drawMechanism(ctx, t, v, {
      input: 1, kernels: 1, dwArrows: 1, dwStack: 1, hub: 1, fan: 1, outStack: 1,
      alpha: mechA, labels: false,
    });
  }

  const sp = segEase(p, 0.25, 0.45);
  if (sp > 0.001) {
    pill(ctx, 'depthwise 5×5 · 1,664', 330, 878, {
      bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, align: 'center', alpha: sp, padX: 18, padY: 11,
    });
    pill(ctx, 'pointwise 1×1 · 4,160', 750, 878, {
      bg: soft(ALT, 0.86), fg: shade(ALT, -0.28), size: 26, align: 'center', alpha: sp, padX: 18, padY: 11,
    });
  }

  // Standard conv bar (full width) vs the separable stubs (true scale).
  const barP = segEase(p, 0.3, 0.55, easeOut);
  const stubP = segEase(p, 0.5, 0.72, easeOut);
  const badgeP = popP(p, 0.7, 0.88);

  text(ctx, 'standard conv · 64 → 64 channels', 72, 968, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, alpha: segEase(p, 0.25, 0.4),
  });
  if (barP > 0.001) {
    fillRound(ctx, BAR_X, 983, BAR_W * barP, 42, 12, withAlpha(INK, 0.85), {});
    if (barP > 0.85) {
      text(ctx, '102,464 params', BAR_X + BAR_W - 22, 1004, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.paper, align: 'right',
        baseline: 'middle', alpha: seg(barP, 0.85, 1),
      });
    }
  }
  text(ctx, '5×5×64×64 + 64 = 102,464', 72, 1061, {
    size: 26, weight: 500, family: 'mono', color: PALETTE.muted, alpha: segEase(p, 0.35, 0.5),
  });

  text(ctx, 'depthwise-separable · MobileNet / Xception', 72, 1102, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, alpha: segEase(p, 0.45, 0.6),
  });
  if (stubP > 0.001) {
    fillRound(ctx, BAR_X, 1117, BAR_W, 48, 12, withAlpha(INK, 0.06), {});
    const dwW = Math.max(4, DW_BAR_W) * stubP;
    const pwW = Math.max(4, PW_BAR_W) * stubP;
    fillRound(ctx, BAR_X, 1117, dwW, 20, 6, ACCENT, {});
    fillRound(ctx, BAR_X, 1145, pwW, 20, 6, ALT, {});
    text(ctx, '1,664', BAR_X + DW_BAR_W + 14, 1127, {
      size: 26, weight: 700, family: 'mono', color: shade(ACCENT, -0.1), baseline: 'middle', alpha: stubP,
    });
    text(ctx, '4,160', BAR_X + PW_BAR_W + 14, 1155, {
      size: 26, weight: 700, family: 'mono', color: shade(ALT, -0.28), baseline: 'middle', alpha: stubP,
    });
  }
  if (badgeP > 0.001) {
    pill(ctx, `total 5,824 · ${RATIO_TXT}× fewer`, 260, 1115 + (1 - clamp(badgeP)) * 14, {
      bg: INK, fg: PALETTE.paper, size: 26, padX: 20, padY: 12, alpha: clamp(badgeP),
      shadow: { color: 'rgba(21,22,28,0.2)', blur: 22, y: 9 },
    });
  }
  text(ctx, '(5×5×64 + 64) + (1×1×64×64 + 64) = 5,824', 72, 1202, {
    size: 26, weight: 500, family: 'mono', color: PALETTE.muted, alpha: segEase(p, 0.55, 0.7),
  });
}

// ── Recap: the rule, the flow, the number ─────────────────────────────────────
function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const p = beat.p;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: INK, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center',
    alpha: segEase(p, 0.02, 0.2, easeOut), letterSpacing: 2,
  });

  const l1 = segEase(p, 0.08, 0.28, easeOut);
  if (l1 > 0.001) {
    ctx.save();
    ctx.globalAlpha *= l1;
    fitText(ctx, 'filter each channel', 540, 470 + (1 - l1) * 26, 920, {
      size: 88, minSize: 56, weight: 800, family: 'display', color: INK, align: 'center',
    });
    ctx.restore();
  }
  const l2 = segEase(p, 0.18, 0.38, easeOut);
  if (l2 > 0.001) {
    ctx.save();
    ctx.globalAlpha *= l2;
    fitText(ctx, 'then mix them', 540, 596 + (1 - l2) * 26, 920, {
      size: 88, minSize: 56, weight: 800, family: 'display', color: ACCENT, align: 'center',
    });
    const uw = 460 * segEase(p, 0.3, 0.55, easeOut);
    if (uw > 1) fillRound(ctx, 540 - uw / 2, 622, uw, 12, 6, ACCENT, {});
    ctx.restore();
  }

  const fp = segEase(p, 0.35, 0.55, easeOut);
  if (fp > 0.001) {
    pill(ctx, '5×5 per channel', 360, 716, {
      bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, align: 'center', alpha: fp, padX: 20, padY: 12,
    });
    arrow(ctx, 520, 742, 620, 742, { color: PALETTE.muted, width: 5, head: 18, alpha: fp, progress: segEase(p, 0.42, 0.6) });
    pill(ctx, '1×1 mix', 720, 716, {
      bg: soft(ALT, 0.86), fg: shade(ALT, -0.28), size: 26, align: 'center', alpha: fp, padX: 20, padY: 12,
    });
  }

  const sp = popP(p, 0.5, 0.68);
  if (sp > 0.001) {
    const a = clamp(sp);
    ctx.save();
    ctx.globalAlpha *= a;
    text(ctx, `${RATIO_TXT}×`, 540, 980 + (1 - a) * 30, {
      size: 150, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
    });
    text(ctx, 'fewer parameters than a standard conv', 540, 1046, {
      size: 30, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center',
    });
    ctx.restore();
  }

  const cp = segEase(p, 0.62, 0.8, easeOut);
  if (cp > 0.001) {
    pill(ctx, 'MobileNet', 300, 1112, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, align: 'center', alpha: cp,
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5, padX: 20, padY: 11,
    });
    pill(ctx, 'Xception', 540, 1112, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, align: 'center', alpha: cp,
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5, padX: 20, padY: 11,
    });
    pill(ctx, 'still trainable', 800, 1112, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, align: 'center', alpha: cp,
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5, padX: 20, padY: 11,
    });
  }
}

export default defineVideo({
  id: 22,
  accent: 'blue',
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
