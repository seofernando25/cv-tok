// Q07 · Learning & Metrics — discriminative fits P(y|x); generative fits P(x,y).
// One 3D stage, two phases. Two scatter clouds (teal class A, coral class B) sit on a
// ground grid. Discriminative phase: a glowing boundary trace on the floor rises into a
// translucent sheet between the clouds while arrows lift sample points to class labels.
// Generative phase: the boundary fades out, joint-density hills rise over both clouds
// (stacked translucent discs + ground contour rings) and sample dots drop from the peaks.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, pop, rng,
  text, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.teal;
const CLASS_A = PALETTE.teal;
const CLASS_B = PALETTE.coral;

// ── Deterministic data, precomputed once ───────────────────────────────────────

const rand = rng(7007);
// Approximate standard normal via a sum of uniforms (deterministic, no Math.random).
const gauss = () => (rand() + rand() + rand() + rand() - 2) * 0.62;

function makeCloud(cx, cz, n, spread) {
  return Array.from({ length: n }, () => ({ x: cx + gauss() * spread, z: cz + gauss() * spread }));
}

const CLOUD_A = makeCloud(-1.5, 0, 16, 0.55);
const CLOUD_B = makeCloud(1.5, 0, 16, 0.55);

// Ground targets for generative sample drops, relative to each hill centre.
const SAMPLES_A = Array.from({ length: 4 }, () => ({ dx: gauss() * 0.7, dz: gauss() * 0.7, delay: rand() * 0.04 }));
const SAMPLES_B = Array.from({ length: 4 }, () => ({ dx: gauss() * 0.7, dz: gauss() * 0.7, delay: rand() * 0.04 }));

// Cloud points that receive label arrows in the discriminative phase.
const ARROWS_A = [1, 6, 11];
const ARROWS_B = [2, 8, 13];

const HILL_H = 1.5; // world height of a density-hill peak
const HILL_R = 0.95; // world base radius
const HILL_LAYERS = 7;
const CHIP_A = [-1.5, 1.75, 0];
const CHIP_B = [1.5, 1.75, 0];

// ── Shared 3D scene pieces ────────────────────────────────────────────────────

function makeView(t, cy = 880) {
  return new View3D({
    cx: 540,
    cy,
    scale: 175,
    yaw: -0.28 + Math.sin(t * 0.25) * 0.05,
    pitch: 0.5,
    dist: 10,
  });
}

function drawCloudPoints(ctx, v, cloud, col, appear, t) {
  cloud.forEach((pt, i) => {
    const a = clamp(appear * 1.5 - i * 0.035);
    if (a <= 0.01) return;
    const bob = Math.sin(t * 1.5 + i * 0.9) * 0.035;
    v.point(ctx, [pt.x, 0.07 + bob, pt.z], { r: 10, color: col, stroke: PALETTE.white, strokeWidth: 2.5, alpha: a });
  });
}

// Decision boundary: a bright trace on the floor plus a translucent sheet rising from it.
function drawBoundary(ctx, v, { lineP, sheetP, alpha }) {
  if (alpha <= 0.01) return;
  const z0 = -1.7, z1 = 1.7;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  if (lineP > 0.01) {
    v.line(ctx, [0, 0.03, z0], [0, 0.03, z1], { color: withAlpha(ACCENT, 0.22), width: 18, progress: lineP });
    v.line(ctx, [0, 0.03, z0], [0, 0.03, z1], { color: ACCENT, width: 7, alpha: 0.95, progress: lineP });
  }
  if (sheetP > 0.01) {
    const h = 1.25 * easeOut(sheetP);
    v.poly(ctx, [[0, 0, z0], [0, 0, z1], [0, h, z1], [0, h, z0]], {
      fill: withAlpha(ACCENT, 0.07), color: withAlpha(ACCENT, 0.5), width: 3,
    });
    v.line(ctx, [0, h, z0], [0, h, z1], { color: ACCENT, width: 4, alpha: 0.85 });
    for (let i = 1; i < 6; i++) {
      const z = lerp(z0, z1, i / 6);
      v.line(ctx, [0, 0, z], [0, h, z], { color: withAlpha(ACCENT, 0.15), width: 1.5 });
    }
  }
  ctx.restore();
}

// Arrows from selected cloud points up to one floating class-label chip per cloud.
function drawLabelArrows(ctx, v, cloud, idxs, chipPos, label, col, progress, alpha) {
  if (progress <= 0.01 || alpha <= 0.01) return;
  const chip = v.project(chipPos);
  if (!chip.visible) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  idxs.forEach((idx, k) => {
    const pt = cloud[idx];
    if (!pt) return;
    const local = clamp(progress * 1.6 - k * 0.2);
    if (local <= 0.01) return;
    const a = v.project([pt.x, 0.12, pt.z]);
    const b = v.project([chipPos[0], chipPos[1] - 0.2, chipPos[2]]);
    if (!a.visible || !b.visible) return;
    arrow(ctx, a.x, a.y, b.x, b.y, { color: col, width: 3, head: 11, alpha: 0.75 * local, progress: local });
  });
  const chipP = clamp(progress * 1.6 - 0.5);
  if (chipP > 0.01) {
    pill(ctx, label, chip.x, chip.y - 23, {
      bg: col, fg: PALETTE.white, size: 26, padX: 18, padY: 10, align: 'center',
      alpha: chipP, stroke: PALETTE.white, strokeWidth: 2.5,
    });
  }
  ctx.restore();
}

// Joint-density hill: ground contour rings + stacked translucent discs + wireframe + peak.
function drawDensityHill(ctx, v, cx, cz, col, rise) {
  if (rise <= 0.01) return;
  const grow = easeOut(rise);
  ctx.save();
  // Topo-style contour rings flat on the floor.
  [[1.0, 0.30], [0.75, 0.42], [0.5, 0.55], [0.28, 0.70]].forEach(([r, a], i) => {
    const rp = clamp(rise * 1.5 - i * 0.15);
    if (rp <= 0.01) return;
    v.ring(ctx, { cx, cy: 0.03, cz, r: r * easeOut(rp), plane: 'xz', color: col, width: 2.5, alpha: a * rp });
  });
  // Stacked discs, base (far) first so the peak (near) paints last.
  for (let i = 0; i < HILL_LAYERS; i++) {
    const f = (i / (HILL_LAYERS - 1)) * 0.92;
    const lp = clamp(rise * 1.5 - f * 0.5);
    if (lp <= 0.01) continue;
    const h = HILL_H * f * easeOut(lp);
    const r = HILL_R * Math.pow(1 - f, 0.6) * (0.25 + 0.75 * easeOut(lp));
    v.ring(ctx, { cx, cy: h, cz, r, plane: 'xz', fill: withAlpha(col, 0.075), color: col, width: 0 });
    if (i % 2 === 0) {
      v.ring(ctx, { cx, cy: h, cz, r, plane: 'xz', color: col, width: 2.5, alpha: 0.35 });
    }
  }
  // Faint radial wireframe from peak to base ring.
  const peakY = HILL_H * grow;
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2 + 0.3;
    v.line(ctx, [cx, peakY, cz], [cx + Math.cos(ang) * HILL_R, 0.03, cz + Math.sin(ang) * HILL_R], {
      color: col, width: 1.5, alpha: 0.1 * rise,
    });
  }
  v.point(ctx, [cx, peakY, cz], { r: 11, color: col, stroke: PALETTE.white, strokeWidth: 3, alpha: rise });
  ctx.restore();
}

// Sample dots falling from a hill peak to new ground positions (generative sampling).
function drawSampleDrops(ctx, v, cx, cz, samples, col, p, alpha) {
  if (alpha <= 0.01) return;
  samples.forEach((s, i) => {
    const start = 0.78 + s.delay + i * 0.015;
    const fall = clamp((p - start) / 0.12);
    if (fall <= 0) return;
    const e = fall * fall; // accelerate downward
    const x = lerp(cx, cx + s.dx, e);
    const z = lerp(cz, cz + s.dz, e);
    const y = lerp(HILL_H, 0.07, e);
    const pos = v.project([x, y, z]);
    if (!pos.visible) return;
    ctx.save();
    ctx.globalAlpha *= clamp(alpha);
    if (fall < 1) {
      const pe = Math.max(0, e - 0.18);
      const trail = v.project([lerp(cx, cx + s.dx, pe), lerp(HILL_H, 0.07, pe), lerp(cz, cz + s.dz, pe)]);
      if (trail.visible) line(ctx, trail.x, trail.y, pos.x, pos.y, { color: col, width: 3, alpha: 0.4, dash: [5, 7] });
      circle(ctx, pos.x, pos.y, 9, { fill: col, stroke: PALETTE.white, width: 2.5 });
    } else {
      circle(ctx, pos.x, pos.y, 16, { stroke: withAlpha(col, 0.4), width: 2.5 });
      circle(ctx, pos.x, pos.y, 10, { fill: col, stroke: PALETTE.white, width: 3 });
    }
    ctx.restore();
  });
}

// ── Beat: hook ────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q07',
  });

  const cy = card.y + card.h + 64;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  if (reveal <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const panelW = 440, panelH = 360, gap = 56;
  const x0 = 540 - panelW - gap / 2;
  const x1 = 540 + gap / 2;

  // Left panel: discriminative — two mini clouds split by a boundary line.
  fillRound(ctx, x0, cy, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(CLASS_A, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
  });
  pill(ctx, 'DISCRIMINATIVE', x0 + panelW / 2, cy + 18, {
    bg: soft(CLASS_A, 0.86), fg: shade(CLASS_A, -0.2), size: 26, padX: 16, padY: 9, align: 'center', letterSpacing: 1,
  });
  const r2 = rng(42);
  const miniA = Array.from({ length: 9 }, () => ({ x: x0 + 46 + r2() * 124, y: cy + 96 + r2() * 140 }));
  const miniB = Array.from({ length: 9 }, () => ({ x: x0 + 270 + r2() * 124, y: cy + 96 + r2() * 140 }));
  miniA.forEach((p) => circle(ctx, p.x, p.y, 7.5, { fill: CLASS_A, alpha: 0.9 }));
  miniB.forEach((p) => circle(ctx, p.x, p.y, 7.5, { fill: CLASS_B, alpha: 0.9 }));
  const lineP = segEase(beat.local, 0.8, 1.5, easeOut);
  if (lineP > 0) {
    line(ctx, x0 + panelW / 2, cy + 88, x0 + panelW / 2, cy + 88 + 164 * lineP, { color: ACCENT, width: 5, dash: [10, 8] });
  }
  text(ctx, 'P(y|x)', x0 + panelW / 2, cy + 322, {
    size: 36, weight: 800, family: 'mono', color: shade(CLASS_A, -0.1), align: 'center',
  });

  // Right panel: generative — the same clouds under rising contour hills.
  fillRound(ctx, x1, cy, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(CLASS_B, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
  });
  pill(ctx, 'GENERATIVE', x1 + panelW / 2, cy + 18, {
    bg: soft(CLASS_B, 0.86), fg: shade(CLASS_B, -0.2), size: 26, padX: 16, padY: 9, align: 'center', letterSpacing: 1,
  });
  const r3 = rng(99);
  const miniC = Array.from({ length: 7 }, () => ({ x: x1 + 56 + r3() * 110, y: cy + 100 + r3() * 130 }));
  const miniD = Array.from({ length: 7 }, () => ({ x: x1 + 274 + r3() * 110, y: cy + 100 + r3() * 130 }));
  miniC.forEach((p) => circle(ctx, p.x, p.y, 7.5, { fill: CLASS_A, alpha: 0.9 }));
  miniD.forEach((p) => circle(ctx, p.x, p.y, 7.5, { fill: CLASS_B, alpha: 0.9 }));
  const hillP = segEase(beat.local, 0.9, 1.7, easeOut);
  if (hillP > 0) {
    [[x1 + 111, cy + 210, CLASS_A], [x1 + 329, cy + 210, CLASS_B]].forEach(([hx, hy, col], hi) => {
      const hp = clamp(hillP * 1.5 - hi * 0.25);
      if (hp <= 0) return;
      [42, 30, 18].forEach((r, ri) => {
        circle(ctx, hx, hy - ri * 20 * hp, r * easeOut(hp), { stroke: col, width: 3, alpha: (0.6 - ri * 0.13) * hp });
      });
      circle(ctx, hx, hy - 60 * hp, 7, { fill: col, alpha: hp });
    });
  }
  text(ctx, 'P(x,y)', x1 + panelW / 2, cy + 322, {
    size: 36, weight: 800, family: 'mono', color: shade(CLASS_B, -0.1), align: 'center',
  });

  // VS badge between the panels.
  const vsP = segEase(beat.local, 1.0, 1.5, easeOut);
  if (vsP > 0.01) {
    circle(ctx, 540, cy + 180, 26 * easeOut(vsP), {
      fill: PALETTE.white, stroke: withAlpha(PALETTE.ink, 0.15), width: 2.5, alpha: vsP,
    });
    text(ctx, 'vs', 540, cy + 181, {
      size: 26, weight: 800, family: 'display', color: PALETTE.muted, align: 'center', baseline: 'middle', alpha: vsP,
    });
  }

  pill(ctx, 'same two clouds · two very different models', 540, cy + panelH + 44, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 28, padX: 26, padY: 14, align: 'center',
    alpha: segEase(beat.local, 1.3, 1.9, easeOut),
  });

  ctx.restore();
}

// ── Beat: see ─────────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const v = makeView(t, 880);

  v.grid(ctx, {
    plane: 'xz', at: -0.02, a: [-2.05, 2.05], b: [-1.7, 1.7], step: 0.68,
    color: PALETTE.ink, alpha: 0.07, width: 2,
  });

  const cloudsIn = segEase(p, 0.0, 0.16, easeOut);
  const lineP = segEase(p, 0.1, 0.26, easeOut);
  const sheetP = segEase(p, 0.18, 0.4, easeOut);
  const arrowsP = segEase(p, 0.28, 0.48, easeOut);
  const discOut = segEase(p, 0.5, 0.64, easeInOut);
  const hillsIn = segEase(p, 0.56, 0.8, easeOut);
  const discAlpha = 1 - discOut;

  drawCloudPoints(ctx, v, CLOUD_A, CLASS_A, cloudsIn, t);
  drawCloudPoints(ctx, v, CLOUD_B, CLASS_B, cloudsIn, t);

  // Discriminative phase: boundary trace + sheet + label arrows (fades out completely).
  if (discAlpha > 0.01) {
    drawBoundary(ctx, v, { lineP, sheetP, alpha: discAlpha });
    drawLabelArrows(ctx, v, CLOUD_A, ARROWS_A, CHIP_A, 'class A', CLASS_A, arrowsP, discAlpha);
    drawLabelArrows(ctx, v, CLOUD_B, ARROWS_B, CHIP_B, 'class B', CLASS_B, arrowsP, discAlpha);
  }

  // Generative phase: density hills + sample drops.
  if (hillsIn > 0.01) {
    drawDensityHill(ctx, v, -1.5, 0, CLASS_A, hillsIn);
    drawDensityHill(ctx, v, 1.5, 0, CLASS_B, hillsIn);
    const dropAlpha = segEase(p, 0.74, 0.82, easeOut);
    drawSampleDrops(ctx, v, -1.5, 0, SAMPLES_A, CLASS_A, p, dropAlpha);
    drawSampleDrops(ctx, v, 1.5, 0, SAMPLES_B, CLASS_B, p, dropAlpha);
  }

  // Top pill swaps between the two phases.
  const labelY = 228;
  const discPill = segEase(p, 0.2, 0.32, easeOut) * (1 - segEase(p, 0.48, 0.58, easeInOut));
  const genPill = segEase(p, 0.58, 0.7, easeOut);
  if (discPill > 0.01) {
    ctx.save();
    ctx.globalAlpha *= discPill;
    pill(ctx, 'DISCRIMINATIVE · fits P(y|x) — just the boundary', 540, labelY, {
      bg: soft(CLASS_A, 0.88), fg: shade(CLASS_A, -0.2), size: 27, padX: 24, padY: 13, align: 'center',
      stroke: withAlpha(CLASS_A, 0.3), strokeWidth: 2,
    });
    ctx.restore();
  }
  if (genPill > 0.01) {
    ctx.save();
    ctx.globalAlpha *= genPill;
    pill(ctx, 'GENERATIVE · fits P(x,y) — the full joint density', 540, labelY, {
      bg: soft(CLASS_B, 0.88), fg: shade(CLASS_B, -0.2), size: 27, padX: 24, padY: 13, align: 'center',
      stroke: withAlpha(CLASS_B, 0.3), strokeWidth: 2,
    });
    ctx.restore();
  }

  // Bottom annotations, one per phase.
  const discNote = segEase(p, 0.3, 0.42, easeOut) * discAlpha;
  if (discNote > 0.01) {
    text(ctx, 'boundary only — the data itself is never modeled', 540, 1230, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: discNote,
    });
  }
  const noteA = segEase(p, 0.84, 0.94, easeOut);
  if (noteA > 0.01) {
    text(ctx, 'hills = joint density  ·  falling dots = new samples', 540, 1230, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: noteA,
    });
  }
}

// ── Beat: test ────────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH DISTRIBUTIONS DO THEY LEARN?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    B: 'that is PCA, not classification',
    C: 'generative models sample continuous data',
    D: 'class-conditional models use labels for P(x|y)',
  };

  let y = 340;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.9 + i * 0.22, 1.4 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : ruledOut > 0.05 ? 'dim' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });
    y += card.h + 26;

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      fillRound(ctx, 72, y, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.95), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, y + 25, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 48 + 14;
    }
  });

  const warm = pop(beat.local, 2.0, 0.5);
  if (warm > 0) {
    pill(ctx, 'three traps down · one real distinction left', 540, 1120, {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.2), size: 28, padX: 26, padY: 15, align: 'center',
      alpha: warm, stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2,
    });
  }
}

// ── Beat: why ─────────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optA = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 228, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 228 + card.h + 16, w: 936, letter: optA.letter,
    text: 'Discriminative learns the posterior P(y|x) — the boundary. Generative learns the joint P(x,y) — the full data distribution.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  const top = 228 + card.h + 16 + banner.h + 40;
  const compareIn = segEase(beat.local, 0.5, 1.1, easeOut);
  if (compareIn <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= compareIn;

  const panelW = 440, panelH = 520, gap = 56;
  const x0 = 540 - panelW - gap / 2;
  const x1 = 540 + gap / 2;

  // Left panel: discriminative — clouds, boundary line, region tags.
  fillRound(ctx, x0, top, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(CLASS_A, 0.3), strokeWidth: 2.5,
    shadow: { color: withAlpha(CLASS_A, 0.1), blur: 28, y: 12 },
  });
  pill(ctx, 'DISCRIMINATIVE', x0 + panelW / 2, top + 18, {
    bg: soft(CLASS_A, 0.86), fg: shade(CLASS_A, -0.2), size: 26, padX: 16, padY: 9, align: 'center', letterSpacing: 1,
  });
  text(ctx, 'P(y|x)', x0 + panelW / 2, top + 116, {
    size: 34, weight: 800, family: 'mono', color: shade(CLASS_A, -0.1), align: 'center',
  });
  const rA = rng(11), rB = rng(22);
  const dA = Array.from({ length: 9 }, () => ({ x: x0 + 44 + rA() * 130, y: top + 160 + rA() * 200 }));
  const dB = Array.from({ length: 9 }, () => ({ x: x0 + 266 + rB() * 130, y: top + 160 + rB() * 200 }));
  dA.forEach((pt) => circle(ctx, pt.x, pt.y, 8, { fill: CLASS_A, stroke: PALETTE.white, width: 2 }));
  dB.forEach((pt) => circle(ctx, pt.x, pt.y, 8, { fill: CLASS_B, stroke: PALETTE.white, width: 2 }));
  const blP = segEase(beat.local, 0.7, 1.3, easeOut);
  if (blP > 0) {
    const lx = x0 + panelW / 2;
    line(ctx, lx, top + 148, lx, top + 148 + 244 * blP, { color: withAlpha(ACCENT, 0.22), width: 14 });
    line(ctx, lx, top + 148, lx, top + 148 + 244 * blP, { color: ACCENT, width: 5 });
  }
  const tagP = segEase(beat.local, 1.0, 1.5, easeOut);
  if (tagP > 0.01) {
    pill(ctx, 'y = A', x0 + 109, top + 404, {
      bg: soft(CLASS_A, 0.86), fg: shade(CLASS_A, -0.2), size: 26, padX: 16, padY: 9, align: 'center', alpha: tagP,
    });
    pill(ctx, 'y = B', x0 + 331, top + 404, {
      bg: soft(CLASS_B, 0.86), fg: shade(CLASS_B, -0.2), size: 26, padX: 16, padY: 9, align: 'center', alpha: tagP,
    });
  }
  text(ctx, 'only the decision boundary', x0 + panelW / 2, top + panelH - 18, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: tagP,
  });

  // Right panel: generative — clouds under contour hills, sample dots dropping.
  fillRound(ctx, x1, top, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(CLASS_B, 0.3), strokeWidth: 2.5,
    shadow: { color: withAlpha(CLASS_B, 0.1), blur: 28, y: 12 },
  });
  pill(ctx, 'GENERATIVE', x1 + panelW / 2, top + 18, {
    bg: soft(CLASS_B, 0.86), fg: shade(CLASS_B, -0.2), size: 26, padX: 16, padY: 9, align: 'center', letterSpacing: 1,
  });
  text(ctx, 'P(x,y)', x1 + panelW / 2, top + 116, {
    size: 34, weight: 800, family: 'mono', color: shade(CLASS_B, -0.1), align: 'center',
  });
  const rC = rng(33), rD = rng(44);
  const gA = Array.from({ length: 8 }, () => ({ x: x1 + 50 + rC() * 120, y: top + 170 + rC() * 190 }));
  const gB = Array.from({ length: 8 }, () => ({ x: x1 + 270 + rD() * 120, y: top + 170 + rD() * 190 }));
  gA.forEach((pt) => circle(ctx, pt.x, pt.y, 8, { fill: CLASS_A, stroke: PALETTE.white, width: 2 }));
  gB.forEach((pt) => circle(ctx, pt.x, pt.y, 8, { fill: CLASS_B, stroke: PALETTE.white, width: 2 }));

  const hillCenters = [[x1 + 110, top + 300, CLASS_A], [x1 + 330, top + 300, CLASS_B]];
  const ghP = segEase(beat.local, 0.7, 1.4, easeOut);
  if (ghP > 0) {
    hillCenters.forEach(([hx, hy, col], hi) => {
      const hp = clamp(ghP * 1.5 - hi * 0.25);
      if (hp <= 0) return;
      // Flat ground ring under the hill.
      ctx.save();
      ctx.globalAlpha *= hp * 0.5;
      ctx.beginPath();
      ctx.ellipse(hx, hy + 6, 58 * easeOut(hp), 18 * easeOut(hp), 0, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      [50, 34, 19].forEach((r, ri) => {
        circle(ctx, hx, hy - ri * 24 * hp, r * easeOut(hp), { stroke: col, width: 3.5, alpha: (0.65 - ri * 0.14) * hp });
      });
      circle(ctx, hx, hy - 72 * hp, 7.5, { fill: col, alpha: hp });
    });
  }
  // Sample dots dropping from the peaks.
  const sdP = segEase(beat.local, 1.1, 1.8, easeOut);
  if (sdP > 0) {
    const rS = rng(55);
    hillCenters.forEach(([hx, hy, col], hi) => {
      for (let k = 0; k < 3; k++) {
        const sp = clamp(sdP * 1.6 - k * 0.25 - hi * 0.1);
        if (sp <= 0) continue;
        const sx = hx + (rS() - 0.5) * 90;
        const syTop = hy - 72;
        const sy = lerp(syTop, hy + 40 + rS() * 30, sp * sp);
        if (sp < 1) line(ctx, sx, lerp(syTop, sy, 0.6), sx, sy, { color: col, width: 2.5, alpha: 0.35, dash: [4, 6] });
        circle(ctx, sx, sy, 6.5, { fill: PALETTE.ink, alpha: 0.55 });
      }
    });
  }
  pill(ctx, 'can sample new x', x1 + panelW / 2, top + 404, {
    bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.2), size: 26, padX: 16, padY: 9, align: 'center',
    alpha: segEase(beat.local, 1.3, 1.8, easeOut),
  });
  text(ctx, 'the full joint density', x1 + panelW / 2, top + panelH - 18, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  ctx.restore();

  // Bottom summary chip.
  const chipP = segEase(beat.local, 1.5, 2.0, easeOut);
  if (chipP > 0.01) {
    pill(ctx, 'P(y|x) predicts labels · P(x,y) generates data', 540, top + panelH + 36, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 28, padX: 26, padY: 14, align: 'center', alpha: chipP,
    });
  }
}

// ── Beat: recap ───────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big formula: P(y|x) vs P(x,y).
  const y0 = 540;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'P(y|x)', -220, 0, {
    size: 120, weight: 800, family: 'display', color: CLASS_A, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'discriminative', -220, 56, {
    size: 30, weight: 700, family: 'body', color: shade(CLASS_A, -0.2), align: 'center',
  });
  text(ctx, 'vs', 0, 0, {
    size: 72, weight: 800, family: 'display', color: PALETTE.muted, align: 'center',
  });
  text(ctx, 'P(x,y)', 220, 0, {
    size: 120, weight: 800, family: 'display', color: CLASS_B, align: 'center', letterSpacing: -2,
  });
  text(ctx, 'generative', 220, 56, {
    size: 30, weight: 700, family: 'body', color: shade(CLASS_B, -0.2), align: 'center',
  });
  const sweep = segEase(beat.local, 0.3, 1.0, easeOut);
  fillRound(ctx, -380, 100, 760 * sweep, 10, 5, ACCENT, {});
  ctx.restore();

  // Supporting chips.
  const chips = [
    { label: 'discriminative → boundary only', col: CLASS_A },
    { label: 'generative → full joint density', col: CLASS_B },
    { label: 'generative → can sample new data', col: ACCENT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.6 + i * 0.18, 1.1 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 800 + i * 80, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.2),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
      stroke: withAlpha(chip.col, 0.25), strokeWidth: 2,
    });
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.2, 1.7, easeOut);
  if (mP > 0) {
    text(ctx, 'boundary or full story — that is the whole difference', 540, 1150, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 7,
  accent: 'teal',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const current = env.current?.key;
    if (current === 'hook') drawHook(ctx, t, env);
    else if (current === 'see') drawSee(ctx, t, env);
    else if (current === 'test') drawTest(ctx, t, env);
    else if (current === 'why') drawWhy(ctx, t, env);
    else drawRecap(ctx, t, env);
  },
});
