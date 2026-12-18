// Q31 · Architectures & Training — an undercomplete linear autoencoder with squared error = PCA.
// 3D ellipsoid cloud, principal axes, orthogonal residuals dropping onto the PCA subspace,
// and the encoder→bottleneck→decoder flow aligning with the top principal components.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, clamp, lerp, seg, segEase, easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, circle, line, arrow, flow, polyline,
  choiceCard, answerBanner, questionCard, drawCross, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.violet;
const ALT = PALETTE.amber;
const GREEN = PALETTE.green;

// Ellipsoid semi-axes: PC1 along x (longest), PC2 along z (medium), PC3 along y (thinnest).
const AX = 2.6; // PC1 — largest variance
const AY = 0.75; // PC3 — smallest variance
const AZ = 1.7; // PC2 — second variance

// Deterministic point cloud on/in the ellipsoid.
const rand = rng(31);
const CLOUD = [];
for (let i = 0; i < 64; i++) {
  const u = rand() * 2 - 1;
  const theta = rand() * Math.PI * 2;
  const r = Math.sqrt(Math.max(0, 1 - u * u));
  const rad = 0.72 + rand() * 0.38;
  CLOUD.push([r * Math.cos(theta) * AX * rad, u * AY * rad, r * Math.sin(theta) * AZ * rad]);
}

// Project a 3D point orthogonally onto the PCA subspace (the xz-plane, y=0).
const toPlane = (p) => [p[0], 0, p[2]];

// ---------------------------------------------------------------------------
// 3D scene helpers
// ---------------------------------------------------------------------------

function makeView(t, cy = 720, scale = 118) {
  return new View3D({
    cx: 540,
    cy,
    scale,
    yaw: -0.52 + Math.sin(t * 0.28) * 0.1,
    pitch: 0.48,
    dist: 11,
  });
}

/** Translucent PCA subspace plane (the xz-plane at y=0). */
function drawPCAPlane(ctx, v, alpha, grow = 1) {
  if (alpha <= 0.001) return;
  const ex = AX * 1.18 * grow;
  const ez = AZ * 1.28 * grow;
  const corners = [
    [-ex, 0, -ez],
    [ex, 0, -ez],
    [ex, 0, ez],
    [-ex, 0, ez],
  ];
  v.poly(ctx, corners, {
    fill: withAlpha(ACCENT, 0.1 * alpha),
    color: withAlpha(ACCENT, 0.55 * alpha),
    width: 3,
    closed: true,
  });
  // Inner grid lines on the plane for depth.
  ctx.save();
  ctx.globalAlpha *= alpha * 0.35;
  for (let gx = -2; gx <= 2; gx++) {
    const x = (gx / 2) * ex;
    v.line(ctx, [x, 0, -ez], [x, 0, ez], { color: ACCENT, width: 1.5, alpha: 0.5 });
  }
  for (let gz = -2; gz <= 2; gz++) {
    const z = (gz / 2) * ez;
    v.line(ctx, [-ex, 0, z], [ex, 0, z], { color: ACCENT, width: 1.5, alpha: 0.5 });
  }
  ctx.restore();
}

/** Principal component axes as 3D arrows from the origin. */
function drawPrincipalAxes(ctx, v, alpha, labels = true) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // PC1 (x) — longest
  v.arrow(ctx, [0, 0, 0], [AX * 1.22, 0, 0], {
    color: ACCENT, width: 6, head: 22, alpha: 0.95,
    label: labels ? 'PC1' : '', labelSize: 30, labelDx: 0, labelDy: -30, labelColor: ACCENT,
  });
  // PC2 (z) — medium
  v.arrow(ctx, [0, 0, 0], [0, 0, AZ * 1.35], {
    color: ALT, width: 5, head: 20, alpha: 0.9,
    label: labels ? 'PC2' : '', labelSize: 30, labelDx: 30, labelDy: 8, labelColor: ALT,
  });
  // PC3 (y) — shortest, dashed to show it's discarded by the bottleneck
  v.arrow(ctx, [0, 0, 0], [0, AY * 1.8, 0], {
    color: PALETTE.muted, width: 4, head: 16, alpha: 0.55, dash: [8, 8],
    label: labels ? 'PC3 (dropped)' : '', labelSize: 26, labelDx: 0, labelDy: -26, labelColor: PALETTE.muted,
  });
  ctx.restore();
}

/** The point cloud. `drop` (0..1) animates points falling onto the plane. */
function drawCloud(ctx, v, { alpha = 1, drop = 0, dropStagger = 0, highlight = -1, recon = 0 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < CLOUD.length; i++) {
    const p = CLOUD[i];
    const local = clamp((drop - i * dropStagger) / Math.max(0.001, 1 - CLOUD.length * dropStagger));
    const eased = easeInOut(local);
    // Current position: lerp from original to plane projection.
    const cx = lerp(p[0], p[0], eased); // x unchanged
    const cy = lerp(p[1], 0, eased); // y drops to 0
    const cz = lerp(p[2], p[2], eased); // z unchanged
    const pos = [cx, cy, cz];
    const isHi = i === highlight;
    const onPlane = eased > 0.95;
    const col = onPlane ? ACCENT : isHi ? ALT : PALETTE.inkSoft;
    const r = isHi ? 14 : onPlane ? 10 : 8;
    v.point(ctx, pos, { r, color: col, alpha: isHi ? 1 : onPlane ? 0.9 : 0.6 });
    // Reconstruction glow on the plane.
    if (recon > 0 && onPlane) {
      const pp = v.project([p[0], 0, p[2]]);
      if (pp.visible) {
        circle(ctx, pp.x, pp.y, 16 + 5 * Math.sin(i + recon * 6), {
          stroke: withAlpha(GREEN, 0.55 * recon), width: 3.5, alpha: recon,
        });
      }
    }
  }
  ctx.restore();
}

/** Perpendicular residual lines from cloud points down to the PCA plane. */
function drawResiduals(ctx, v, progress, { alpha = 1, count = 64, stagger = 0.012 } = {}) {
  if (progress <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < Math.min(count, CLOUD.length); i++) {
    const local = clamp((progress - i * stagger) / 0.35);
    if (local <= 0) continue;
    const p = CLOUD[i];
    const eased = easeOut(local);
    const from = [p[0], p[1], p[2]];
    const to = [p[0], lerp(p[1], 0, eased), p[2]];
    v.line(ctx, from, to, {
      color: withAlpha(ALT, 0.7),
      width: 3.5,
      alpha: 0.65 * eased,
      dash: [6, 7],
    });
    // Right-angle marker at the foot.
    if (eased > 0.8) {
      const foot = v.project([p[0], 0, p[2]]);
      if (foot.visible) {
        const s = 11 * foot.k;
        ctx.save();
        ctx.globalAlpha *= (eased - 0.8) / 0.2 * 0.75;
        ctx.strokeStyle = withAlpha(ALT, 0.85);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(foot.x - s, foot.y);
        ctx.lineTo(foot.x - s, foot.y - s);
        ctx.lineTo(foot.x, foot.y - s);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

/** A soft elliptical halo around the cloud to suggest the data distribution. */
function drawCloudHalo(ctx, v, alpha) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= alpha * 0.16;
  // Three orthogonal ellipses suggesting the ellipsoid surface.
  v.ring(ctx, { cx: 0, cy: 0, cz: 0, r: 1, plane: 'xz', color: ACCENT, width: 2, alpha: 0.5 });
  ctx.restore();
  // Scaled rings for the ellipsoid.
  const mkRing = (plane, rx, ry) => {
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      if (plane === 'xz') pts.push([Math.cos(a) * rx, 0, Math.sin(a) * ry]);
      else if (plane === 'xy') pts.push([Math.cos(a) * rx, Math.sin(a) * ry, 0]);
      else pts.push([0, Math.cos(a) * rx, Math.sin(a) * ry]);
    }
    v.path(ctx, pts, { color: withAlpha(ACCENT, 0.14 * alpha), width: 2, closed: true });
  };
  mkRing('xz', AX * 1.05, AZ * 1.05);
  mkRing('xy', AX * 1.05, AY * 1.3);
  mkRing('yz', AY * 1.3, AZ * 1.05);
}

// ---------------------------------------------------------------------------
// 2D encoder → bottleneck → decoder strip
// ---------------------------------------------------------------------------

function drawAEStrip(ctx, x, y, w, progress, t, { compact = false } = {}) {
  if (progress <= 0.001) return;
  const h = compact ? 150 : 170;
  const cx = x + w / 2;
  ctx.save();
  ctx.globalAlpha *= clamp(progress);

  // Container card.
  fillRound(ctx, x, y, w, h, 28, withAlpha(PALETTE.white, 0.92), {
    stroke: withAlpha(ACCENT, 0.18),
    strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });

  const items = [
    { label: 'input x', sub: '3D', col: PALETTE.inkSoft, wide: 1.0 },
    { label: 'encoder', sub: 'linear W', col: ACCENT, wide: 1.05, arrow: true },
    { label: 'z', sub: '2D', col: ALT, wide: 0.7, bottleneck: true },
    { label: 'decoder', sub: 'W transpose', col: ACCENT, wide: 1.15, arrow: true },
    { label: 'recon', sub: 'on plane', col: GREEN, wide: 1.0 },
  ];

  const totalWide = items.reduce((s, it) => s + it.wide, 0);
  const padX = 28;
  const gap = 14;
  const availW = w - padX * 2 - gap * (items.length - 1);
  let cursor = x + padX;
  const midY = y + h / 2;
  const boxH = compact ? 96 : 104;

  items.forEach((item, i) => {
    const bw = (item.wide / totalWide) * availW;
    const enter = segEase(progress, i * 0.12, 0.35 + i * 0.12, easeOut);
    if (enter <= 0) { cursor += bw + gap; return; }
    ctx.save();
    ctx.globalAlpha *= enter;
    const bx = cursor;
    const by = midY - boxH / 2 + (1 - enter) * 16;
    const isBottleneck = item.bottleneck;
    const bg = isBottleneck ? withAlpha(ALT, 0.14) : withAlpha(item.col, 0.08);
    const border = isBottleneck ? withAlpha(ALT, 0.55) : withAlpha(item.col, 0.3);
    fillRound(ctx, bx, by, bw, boxH, 18, bg, { stroke: border, strokeWidth: isBottleneck ? 3 : 2 });
    text(ctx, item.label, bx + bw / 2, by + boxH * 0.34, {
      size: compact ? 30 : 32, weight: 800, family: 'display', color: item.col, align: 'center', baseline: 'middle',
    });
    text(ctx, item.sub, bx + bw / 2, by + boxH * 0.74, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle',
    });
    // Narrow waist visual on the bottleneck.
    if (isBottleneck) {
      const nw = bw * 0.3;
      fillRound(ctx, bx + (bw - nw) / 2, by - 8, nw, boxH + 16, 8, withAlpha(ALT, 0.22), {});
    }
    ctx.restore();

    // Arrow to next item.
    if (i < items.length - 1) {
      const arrEnter = segEase(progress, 0.2 + i * 0.12, 0.5 + i * 0.12, easeOut);
      if (arrEnter > 0) {
        const ax0 = bx + bw + 2;
        const ax1 = bx + bw + gap - 2;
        arrow(ctx, ax0, midY, lerp(ax0, ax1, arrEnter), midY, {
          color: withAlpha(PALETTE.muted, 0.7), width: 3, head: 12, alpha: arrEnter,
        });
        // Flow dots on the arrow.
        if (arrEnter > 0.9) {
          flow(ctx, [[ax0, midY], [ax1, midY]], { t, count: 2, color: ACCENT, size: 5, speed: 0.8, alpha: 0.7 });
        }
      }
    }
    cursor += bw + gap;
  });

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Beat: hook
// ---------------------------------------------------------------------------

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q31',
  });

  // Teaser: mini 3D cloud + plane below the card.
  const teaserY = card.y + card.h + 30;
  const reveal = segEase(beat.local, 0.6, 1.5, easeOut);
  if (reveal <= 0) return;
  ctx.save();
  ctx.globalAlpha *= reveal;
  const v = makeView(t, teaserY + 320, 105);
  drawPCAPlane(ctx, v, reveal * 0.85, segEase(beat.local, 0.8, 1.6, easeOut));
  drawCloudHalo(ctx, v, reveal * 0.5);
  drawCloud(ctx, v, { alpha: reveal * 0.9, drop: segEase(beat.local, 1.0, 2.4, easeInOut) * 0.7 });
  drawPrincipalAxes(ctx, v, reveal * 0.75, false);
  // A few teaser residual lines.
  drawResiduals(ctx, v, segEase(beat.local, 1.2, 2.6, easeOut), { alpha: reveal * 0.75, count: 28 });
  ctx.restore();

  // Caption pill.
  const pillA = segEase(beat.local, 1.4, 2.0, easeOut);
  if (pillA > 0) {
    pill(ctx, 'squint and it looks like… something classical', 540, teaserY + 590, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 26, padY: 14, align: 'center', alpha: pillA,
    });
  }
}

// ---------------------------------------------------------------------------
// Beat: see — build the picture
// ---------------------------------------------------------------------------

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const L = beat.local;

  // Stage label.
  const labelA = segEase(L, 0, 0.5, easeOut);
  pill(ctx, 'PICTURE IT · THE GEOMETRY', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: labelA, letterSpacing: 1.2,
  });

  // 3D scene occupies the upper-middle.
  const v = makeView(t, 700, 112);

  // 1. Cloud fades in.
  const cloudA = segEase(L, 0.1, 0.9, easeOut);
  drawCloudHalo(ctx, v, cloudA);
  drawCloud(ctx, v, { alpha: cloudA });

  // 2. Principal axes draw on.
  const axesA = segEase(L, 0.7, 1.5, easeOut);
  drawPrincipalAxes(ctx, v, axesA, true);

  // 3. PCA plane grows in.
  const planeA = segEase(L, 1.3, 2.1, easeOut);
  drawPCAPlane(ctx, v, planeA, segEase(L, 1.3, 2.3, easeOut));

  // 4. Points drop onto the plane with residual lines.
  const dropP = segEase(L, 1.9, 3.8, easeInOut);
  drawResiduals(ctx, v, segEase(L, 1.9, 3.6, easeOut), { alpha: 0.9, stagger: 0.01 });
  drawCloud(ctx, v, { alpha: cloudA, drop: dropP, dropStagger: 0.008 });

  // Plane label.
  const planeLabelA = segEase(L, 2.2, 2.8, easeOut);
  if (planeLabelA > 0) {
    ctx.save();
    ctx.globalAlpha *= planeLabelA;
    v.label(ctx, 'PCA subspace (top-2 PCs)', [0, 0, AZ * 1.5], {
      dx: 0, dy: 34, size: 28, color: ACCENT, bg: withAlpha(PALETTE.paper, 0.88),
    });
    ctx.restore();
  }

  // 5. Encoder/decoder strip at the bottom.
  const stripA = segEase(L, 2.8, 3.6, easeOut);
  drawAEStrip(ctx, 72, 1130, 936, stripA, t, { compact: true });
}

// ---------------------------------------------------------------------------
// Beat: test — rule out the traps
// ---------------------------------------------------------------------------

/** Tiny mechanism sketch for a distractor option (test-beat gallery). */
function drawTrapSketch(ctx, x, y, w, h, kind) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.save();
  if (kind === 'tsne') {
    // Wavy non-linear manifold; neighbor clusters linked by curved dashed arcs.
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const px = x + (i / 24) * w;
      pts.push([px, cy + Math.sin((i / 24) * Math.PI * 2.2) * h * 0.26]);
    }
    polyline(ctx, pts, { color: withAlpha(PALETTE.red, 0.55), width: 3.5 });
    const dots = [[0.16, -0.5], [0.24, 0.35], [0.3, -0.15], [0.7, 0.45], [0.78, -0.3], [0.86, 0.2]];
    dots.forEach(([fx, fy]) => {
      circle(ctx, x + fx * w, cy + fy * h * 0.5, 7, { fill: PALETTE.redInk, alpha: 0.85 });
    });
    ctx.save();
    ctx.strokeStyle = withAlpha(PALETTE.red, 0.5);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(x + 0.16 * w, cy - 0.25 * h);
    ctx.quadraticCurveTo(cx, cy - h * 0.8, x + 0.3 * w, cy - 0.07 * h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 0.7 * w, cy + 0.22 * h);
    ctx.quadraticCurveTo(cx, cy + h * 0.85, x + 0.86 * w, cy + 0.1 * h);
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'vae') {
    // Two bells: learned posterior vs the KL-held prior.
    const bell = (mu, sigma, amp) => {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const fx = i / 32;
        const g = Math.exp(-Math.pow((fx - mu) / sigma, 2) / 2);
        pts.push([x + fx * w, y + h - g * amp * h]);
      }
      return pts;
    };
    polyline(ctx, bell(0.42, 0.16, 0.85), { color: PALETTE.redInk, width: 4, alpha: 0.9 });
    polyline(ctx, bell(0.62, 0.2, 0.6), { color: withAlpha(PALETTE.red, 0.5), width: 3, dash: [7, 7] });
    line(ctx, cx, y + 6, cx, y + h - 4, { color: withAlpha(PALETTE.muted, 0.5), width: 2, dash: [4, 6] });
  } else {
    // k-means: dot clusters around discrete centroid crosses.
    const centers = [[0.24, 0.32], [0.74, 0.3], [0.5, 0.74]];
    centers.forEach(([fx, fy], ci) => {
      const ccx = x + fx * w;
      const ccy = y + fy * h;
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + ci;
        circle(ctx, ccx + Math.cos(ang) * 26, ccy + Math.sin(ang) * 16, 6, { fill: withAlpha(PALETTE.redInk, 0.75) });
      }
      drawCross(ctx, ccx, ccy, 9, { color: PALETTE.red, width: 4.5 });
    });
  }
  ctx.restore();
}

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const L = beat.local;
  const intro = segEase(L, 0, 0.5, easeOut);

  pill(ctx, 'WHICH ONE IS EQUIVALENT?', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // Trap notes for the three wrong options.
  const traps = {
    A: 'non-linear · pairwise probs',
    B: 'probabilistic · KL prior',
    D: 'discrete clusters · not a subspace',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(L, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    // Wrong options get dimmed after a beat; correct stays focused.
    const settle = segEase(L, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut);
    let state = 'idle';
    if (isCorrect) state = settle > 0.3 ? 'focus' : 'idle';
    else state = settle > 0.5 ? 'dim' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    // Trap tag below wrong option cards (not overlapping text).
    if (!isCorrect && settle > 0.05) {
      const tagA = clamp(settle);
      ctx.save();
      ctx.globalAlpha *= tagA;
      pill(ctx, `✕  ${traps[opt.letter] || 'not equivalent'}`, 1004, y + card.h + 4, {
        bg: withAlpha(PALETTE.redSoft, 0.97), fg: PALETTE.redInk, size: 26, padX: 18, padY: 10,
        align: 'right', stroke: withAlpha(PALETTE.red, 0.3), strokeWidth: 2,
      });
      ctx.restore();
    }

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

    y += card.h + (isCorrect ? 18 : 60);
  });

  // Trap gallery: one mini sketch per wrong option, so each trap is visible, not just named.
  const galY = y + 16;
  const minis = [
    { letter: 'A', title: 't-SNE', note: 'curved neighborhoods', kind: 'tsne' },
    { letter: 'B', title: 'VAE', note: 'KL latent prior', kind: 'vae' },
    { letter: 'D', title: 'k-means', note: 'discrete centroids', kind: 'kmeans' },
  ];
  const mw = 296, mgap = 24, mh = 196;
  minis.forEach((m, i) => {
    const a = segEase(L, 1.6 + i * 0.18, 2.2 + i * 0.18, easeOut);
    if (a <= 0) return;
    const mx = 72 + i * (mw + mgap);
    const oy = (1 - a) * 24;
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, mx, galY + oy, mw, mh, 24, PALETTE.white, {
      stroke: withAlpha(PALETTE.red, 0.25), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 16, y: 6 },
    });
    text(ctx, `${m.letter} · ${m.title}`, mx + 20, galY + oy + 46, {
      size: 28, weight: 800, family: 'display', color: PALETTE.redInk,
    });
    drawCross(ctx, mx + mw - 36, galY + oy + 36, 12, { color: PALETTE.red, width: 5, alpha: 0.9 });
    drawTrapSketch(ctx, mx + 20, galY + oy + 68, mw - 40, 76, m.kind);
    text(ctx, m.note, mx + mw / 2, galY + oy + mh - 22, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    });
    ctx.restore();
  });

  // Bottom hint.
  const hintA = segEase(L, 2.6, 3.2, easeOut);
  if (hintA > 0) {
    pill(ctx, 'hint: zero-mean SVD · orthogonal projection error', 540, galY + mh + 22, {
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
    text: 'A linear bottleneck trained with squared error spans the same variance-maximizing subspace as PCA.',
    accent: ACCENT, appear: bannerA, size: 30,
  });

  // 3D mechanism below.
  const sceneTop = 218 + card.h + 16 + banner.h + 24;
  const sceneA = segEase(L, 0.5, 1.2, easeOut);
  if (sceneA <= 0) return;

  ctx.save();
  ctx.globalAlpha *= sceneA;
  const v = makeView(t, sceneTop + 300, 105);

  // Plane + cloud + residuals, all settled.
  drawPCAPlane(ctx, v, 1, 1);
  drawCloudHalo(ctx, v, 0.6);
  drawPrincipalAxes(ctx, v, 0.85, true);

  // Show the autoencoder flow: original cloud (ghost) → residuals dropping → reconstructions glowing on plane.
  const flowP = segEase(L, 0.8, 2.2, easeInOut);
  // Ghost original positions.
  ctx.save();
  ctx.globalAlpha *= 0.22;
  drawCloud(ctx, v, { alpha: 1 });
  ctx.restore();
  // Residuals dropping.
  drawResiduals(ctx, v, flowP, { alpha: 0.85, stagger: 0.008 });
  // Reconstructions on the plane with a green glow.
  drawCloud(ctx, v, { alpha: 1, drop: flowP, dropStagger: 0.006, recon: segEase(L, 1.5, 2.5, easeOut) });

  ctx.restore();

  // Clean 2D labels below the 3D scene: encoder → plane → decoder.
  const labelA = segEase(L, 1.2, 1.8, easeOut);
  if (labelA > 0) {
    ctx.save();
    ctx.globalAlpha *= labelA;
    const labelY = sceneTop + 580;
    // Three mechanism labels in a row (body font, 26 px, spaced to avoid collisions).
    pill(ctx, 'encoder: project', 220, labelY, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 18, padY: 11, align: 'center', family: 'body',
    });
    pill(ctx, 'residuals orthogonal', 540, labelY, {
      bg: soft(ALT, 0.88), fg: shade(ALT, -0.25), size: 26, padX: 18, padY: 11, align: 'center', family: 'body',
    });
    pill(ctx, 'decoder: embed', 865, labelY, {
      bg: soft(GREEN, 0.88), fg: GREEN, size: 26, padX: 18, padY: 11, align: 'center', family: 'body',
    });
    ctx.restore();
  }

  // Key equation callout.
  const eqA = segEase(L, 1.8, 2.4, easeOut);
  if (eqA > 0) {
    ctx.save();
    ctx.globalAlpha *= eqA;
    const eqY = sceneTop + 660;
    fillRound(ctx, 172, eqY, 736, 76, 22, withAlpha(PALETTE.white, 0.94), {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 16, y: 6 },
    });
    text(ctx, 'min ||x - W_dec W_enc x||^2  →  span(PC1..PCk)', 540, eqY + 42, {
      size: 30, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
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
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big equation.
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'linear AE', 0, -50, { size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2 });
  text(ctx, '=', 0, 40, { size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center' });
  text(ctx, 'PCA', 0, 130, { size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2 });
  // Underline sweep.
  fillRound(ctx, -200, 158, 400 * segEase(L, 0.3, 1.0, easeOut), 10, 5, ACCENT, {});
  ctx.restore();

  // Sub-line.
  const subA = segEase(L, 0.5, 1.1, easeOut);
  if (subA > 0) {
    text(ctx, 'same subspace · same solution', 540, y0 + 230, {
      size: 36, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: subA,
    });
  }

  // Three chips.
  const chips = [
    { label: 'squared error loss', col: ACCENT },
    { label: 'linear encoder + decoder', col: ALT },
    { label: 'bottleneck dim = # PCs', col: GREEN },
  ];
  const chipY = 860;
  chips.forEach((chip, i) => {
    const a = segEase(L, 0.7 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    const slide = (1 - a) * 30;
    pill(ctx, chip.label, 540, chipY + i * 70 + slide, {
      bg: soft(chip.col, 0.88), fg: chip.col, size: 30, padX: 30, padY: 16, align: 'center', alpha: a,
      shadow: { color: 'rgba(21,22,28,0.08)', blur: 16, y: 6 },
    });
  });

  // Mini 3D vignette at the bottom: cloud + plane, settled.
  const vigA = segEase(L, 1.2, 1.8, easeOut);
  if (vigA > 0) {
    ctx.save();
    ctx.globalAlpha *= vigA;
    const v = makeView(t, 1205, 52);
    drawPCAPlane(ctx, v, 0.7, 1);
    drawCloud(ctx, v, { alpha: 0.7, drop: 1 });
    drawPrincipalAxes(ctx, v, 0.5, false);
    ctx.restore();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Scene definition
// ---------------------------------------------------------------------------

export default defineVideo({
  id: 31,
  accent: 'violet',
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
