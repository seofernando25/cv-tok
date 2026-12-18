// Q03 · Filtering & Point Ops — formal convolution flips the kernel 180° on both axes;
// cross-correlation slides the same kernel unflipped. Indigo = convolution path, amber = cross-correlation.
// The kernel is asymmetric (1..9) so the flip is unmistakable; a dashed ghost shows the unflipped original.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, mix, clamp, lerp, segEase, easeOut, easeInOut, pop, pulse,
  text, wrapText, pill, fillRound, strokeRound, arrow, arc, flow, drawCross,
  questionCard, choiceCard, answerBanner, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.indigo; // formal convolution path
const ALT = PALETTE.amber;     // cross-correlation path

// Asymmetric 3×3 kernel: a 180° flip swaps 1↔9, 2↔8, 3↔7, 4↔6 and keeps 5 centered.
const K = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

// Feature plane: 6×6 cells lying on the world xz plane (y = 0).
const PN = 6;
const PSTEP = 0.8;

function cellCenter(i, j) {
  return [(i - (PN - 1) / 2) * PSTEP, 0, (j - (PN - 1) / 2) * PSTEP];
}

/**
 * Screen-space 3×3 kernel chip, drawn as a rigid billboard at (cx, cy) rotated by `angle`.
 * Digits counter-rotate so they stay upright while the chip physically spins.
 * ghost: true draws only the dashed outline of the unflipped original.
 */
function drawChip(ctx, cx, cy, {
  cell = 60, gap = 8, angle = 0, accent = ACCENT, alpha = 1,
  ghost = false, frameOnly = false, values = true, marker = true,
} = {}) {
  const pitch = cell + gap;
  const size = 3 * cell + 2 * gap;
  const half = size / 2;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  if (ghost) {
    strokeRound(ctx, -half - 12, -half - 12, size + 24, size + 24, 26, withAlpha(accent, 0.6), 3, { dash: [10, 9] });
    if (!frameOnly) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          strokeRound(ctx, (c - 1) * pitch - cell / 2, (r - 1) * pitch - cell / 2, cell, cell, 14, withAlpha(PALETTE.ink, 0.3), 2.5, { dash: [7, 7] });
        }
      }
    }
    ctx.save();
    ctx.translate(-half - 12 + 4, -half - 12 + 4);
    ctx.rotate(Math.PI / 4);
    strokeRound(ctx, -8, -8, 16, 16, 4, withAlpha(accent, 0.6), 2.5, { dash: [5, 5] });
    ctx.restore();
  } else {
    fillRound(ctx, -half - 12, -half - 12, size + 24, size + 24, 26, withAlpha(PALETTE.white, 0.95), {
      stroke: withAlpha(accent, 0.4), strokeWidth: 3,
      shadow: { color: withAlpha(accent, 0.16), blur: 28, y: 12 },
    });
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const val = K[r][c];
        const norm = (val - 1) / 8;
        const x = (c - 1) * pitch - cell / 2;
        const y = (r - 1) * pitch - cell / 2;
        fillRound(ctx, x, y, cell, cell, 14, mix(soft(accent, 0.88), accent, 0.12 + norm * 0.72), {
          stroke: withAlpha(PALETTE.white, 0.65), strokeWidth: 2,
        });
        if (values) {
          ctx.save();
          ctx.translate(x + cell / 2, y + cell / 2);
          ctx.rotate(-angle);
          text(ctx, String(val), 0, 1, {
            size: cell * 0.44, weight: 800, family: 'mono',
            color: norm > 0.55 ? PALETTE.white : PALETTE.ink, align: 'center', baseline: 'middle',
          });
          ctx.restore();
        }
      }
    }
    if (marker) {
      // Orientation notch on the frame corner — rides along with the rotation.
      ctx.save();
      ctx.translate(-half - 12 + 4, -half - 12 + 4);
      ctx.rotate(Math.PI / 4);
      fillRound(ctx, -8, -8, 16, 16, 4, accent, { stroke: PALETTE.white, strokeWidth: 2 });
      ctx.restore();
    }
  }
  ctx.restore();
}

/** The 6×6 input plane. hots: [{ i, j, color, alpha }] light up individual cells. */
function drawPlane(ctx, v, { alpha = 1, appear = 1, hots = [] } = {}) {
  const half = PSTEP * 0.44;
  for (let j = 0; j < PN; j++) {
    for (let i = 0; i < PN; i++) {
      const a = clamp(appear * 1.7 - (i + j) * 0.07) * alpha;
      if (a <= 0.01) continue;
      const [x, , z] = cellCenter(i, j);
      const pts = [
        [x - half, 0, z - half], [x + half, 0, z - half],
        [x + half, 0, z + half], [x - half, 0, z + half],
      ];
      const hot = hots.find((h) => h.i === i && h.j === j && h.alpha > 0.01);
      if (hot) {
        v.poly(ctx, pts, { closed: true, fill: withAlpha(hot.color, 0.88), width: 0, alpha: a * hot.alpha });
        v.poly(ctx, pts, { closed: true, color: hot.color, width: 3.5, alpha: a * hot.alpha });
      } else {
        v.poly(ctx, pts, { closed: true, fill: withAlpha(mix(PALETTE.white, ACCENT, 0.05), 0.92), width: 0, alpha: a });
        v.poly(ctx, pts, { closed: true, color: withAlpha(PALETTE.ink, 0.22), width: 2.5, alpha: a });
      }
    }
  }
  const e = (PN / 2) * PSTEP;
  v.poly(ctx, [[-e, 0, -e], [e, 0, -e], [e, 0, e], [-e, 0, e]], {
    closed: true, color: withAlpha(PALETTE.ink, 0.28), width: 3, alpha: alpha * clamp(appear * 1.4),
  });
}

/**
 * Projection arrow from the bottom edge of a floating chip down to a plane cell.
 * Drawn in screen space so it always stays visible below the chip billboard.
 */
function drawProjection(ctx, v, anchor, target, chipHalfPx, { color: col, progress = 1, alpha = 1, t = 0 } = {}) {
  if (progress <= 0.01 || alpha <= 0.01) return;
  const P = v.project(anchor);
  const C = v.project(target);
  if (!P.visible || !C.visible) return;
  const fromY = P.y + chipHalfPx;
  arrow(ctx, P.x, fromY, C.x, C.y, { color: col, width: 5, head: 18, progress, alpha: 0.9 * alpha });
  if (progress > 0.9) {
    flow(ctx, [[P.x, fromY], [C.x, C.y]], { t, count: 3, color: col, size: 7, speed: 0.7, alpha });
  }
}

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const p = beat.p;
  const appear = segEase(p, 0, 0.18, easeOut);
  questionCard(ctx, {
    x: 72, y: 250, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q03',
  });

  const teaser = segEase(p, 0.15, 0.4, easeOut);
  const cy = 890;
  ctx.save();
  ctx.globalAlpha *= teaser;
  // Curved "flip?" arc over the hero chip.
  const arcA = 0.45 + 0.4 * pulse(t, 0.6);
  arc(ctx, 540, cy, 200, Math.PI * 0.92, Math.PI * 1.94, { color: ACCENT, width: 7, head: 26, alpha: arcA });
  pill(ctx, 'flip?', 756, cy - 90, { bg: soft(ACCENT, 0.84), fg: ACCENT, size: 28, padX: 18, padY: 10, alpha: arcA });
  // Hero chip, gently rocking — orientation clearly matters, but which way?
  drawChip(ctx, 540, cy, { cell: 70, gap: 8, angle: 0.16 * Math.sin(t * 1.15), accent: ACCENT });
  // Straight "slide?" arrow beneath.
  const slideA = 0.45 + 0.4 * pulse(t, 0.6, 0, 1, 0.5);
  arrow(ctx, 360, cy + 200, 720, cy + 200, { color: ALT, width: 7, head: 26, doubleHead: true, alpha: slideA });
  pill(ctx, 'slide?', 738, cy + 176, { bg: soft(ALT, 0.84), fg: shade(ALT, -0.25), size: 28, padX: 18, padY: 10, alpha: slideA });
  ctx.restore();

  const bp = clamp(pop(p, 0.45, 0.25));
  pill(ctx, 'same kernel · two paths · one difference', 540, 1150, {
    bg: PALETTE.white, fg: PALETTE.inkSoft, size: 30, padX: 26, padY: 14, align: 'center',
    alpha: bp, stroke: withAlpha(ACCENT, 0.2), shadow: { color: 'rgba(21,22,28,0.08)', blur: 20, y: 8 },
  });
}

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const v = new View3D({ cx: 540, cy: 900, scale: 95, yaw: -0.5 + Math.sin(t * 0.3) * 0.07, pitch: 0.52, dist: 10 });

  const planeIn = segEase(p, 0, 0.28, easeOut);
  const dropIn = segEase(p, 0.06, 0.3, easeOut);
  const flip = segEase(p, 0.34, 0.6, easeInOut);
  const slide = segEase(p, 0.64, 0.84, easeInOut);
  const stamp = segEase(p, 0.84, 0.97, easeOut);

  const start = { i: 1, j: 3 };
  const end = { i: 4, j: 3 };
  const [sx, , sz] = cellCenter(start.i, start.j);
  const [ex, , ez] = cellCenter(end.i, end.j);
  const anchor = [lerp(sx, ex, slide), lerp(4.2, 2.4, dropIn), sz];
  const target = [ex, 0, ez];

  drawPlane(ctx, v, { appear: planeIn, hots: [{ i: end.i, j: end.j, color: ACCENT, alpha: stamp }] });

  const P = v.project(anchor);
  const cellPx = P.visible ? 62 * clamp(P.k, 0.8, 1.2) : 62;
  const chipHalf = (3 * cellPx + 14) / 2 + 12;
  drawProjection(ctx, v, anchor, target, chipHalf, { color: ACCENT, progress: stamp, t });
  if (stamp > 0.05) {
    v.ring(ctx, {
      cx: ex, cy: 0.04, cz: ez, r: 0.4 + 0.05 * Math.sin(t * 5), plane: 'xz',
      color: ACCENT, width: 4, alpha: stamp * (0.55 + 0.3 * Math.sin(t * 5)),
    });
  }

  // Ghost of the unflipped kernel, left behind at the original spot while the flipped chip slides away.
  const PG = v.project([sx, 2.4, sz]);
  const ghostA = segEase(p, 0.34, 0.44, easeOut) * (1 - segEase(p, 0.88, 1.0, easeOut)) * 0.75;
  if (PG.visible && ghostA > 0.02) {
    drawChip(ctx, PG.x, PG.y, { cell: 62 * clamp(PG.k, 0.8, 1.2), gap: 7, angle: 0, accent: ACCENT, alpha: ghostA, ghost: true });
  }

  // The chip itself: descends, flips 180°, slides, stamps.
  if (P.visible) {
    drawChip(ctx, P.x, P.y, { cell: cellPx, gap: 7, angle: Math.PI * flip, accent: ACCENT, alpha: clamp(dropIn * 1.5) });
    // Flip tag rides above the chip while the flip happens.
    const tagA = segEase(p, 0.36, 0.5, easeOut) * (1 - segEase(p, 0.82, 0.92, easeOut));
    if (tagA > 0.02) {
      pill(ctx, 'flip both axes · 180°', P.x, P.y - chipHalf - 70, {
        bg: soft(ACCENT, 0.86), fg: ACCENT, size: 28, padX: 20, padY: 11, align: 'center', alpha: tagA,
      });
    }
  }

  // Fixed stage labels.
  pill(ctx, 'input feature map', 72, 236, {
    bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, family: 'mono', padX: 20, padY: 11,
    alpha: clamp(planeIn * 1.5), stroke: withAlpha(PALETTE.hairline, 0.9),
  });
  if (stamp > 0.05) {
    v.label(ctx, 'output pixel', target, {
      dx: 0, dy: 48, size: 28, color: ACCENT, bg: withAlpha(PALETTE.paper, 0.88), alpha: stamp,
    });
  }
  const signA = segEase(p, 0.55, 0.7, easeOut);
  pill(ctx, 'offsets flip sign: i−u, j−v', 540, 1150, {
    bg: PALETTE.white, fg: ACCENT, size: 27, family: 'mono', padX: 24, padY: 13, align: 'center',
    alpha: signA, stroke: withAlpha(ACCENT, 0.25),
  });
}

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const p = beat.p;
  const headA = segEase(p, 0, 0.12, easeOut);
  pill(ctx, 'WHICH ONE IS THE REAL DIFFERENCE?', 72, 218, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: headA, letterSpacing: 1.2,
  });

  const reasons = {
    A: 'padding is a border choice · not the flip',
    B: 'two 1D passes = separable filters',
    D: 'patch-norm division = normalized xcorr (NCC)',
  };

  let y = 292;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(p, 0.03 + i * 0.05, 0.2 + i * 0.05, easeOut);
    const isCorrect = !!opt.correct;
    let state = 'focus';
    let reasonA = 0;
    if (!isCorrect) {
      const k = i < 2 ? i : i - 1; // elimination order among A, B, D
      const settle = segEase(p, 0.26 + k * 0.1, 0.42 + k * 0.1, easeInOut);
      state = settle > 0.5 ? 'dim' : 'idle';
      reasonA = settle;
    }
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 32, alpha: enter, appear: enter,
    });
    y += card.h + 18;
    if (!isCorrect && reasonA > 0.02) {
      ctx.save();
      ctx.globalAlpha *= clamp(reasonA);
      drawCross(ctx, 100, y + 13, 11, { color: PALETTE.red, width: 5, progress: clamp(reasonA * 1.4) });
      text(ctx, reasons[opt.letter], 126, y + 13, {
        size: 27, weight: 600, family: 'mono', color: PALETTE.redInk, baseline: 'middle',
      });
      ctx.restore();
      y += 42;
    } else {
      y += 6;
    }
  });

  const closeA = clamp(pop(p, 0.64, 0.15));
  pill(ctx, 'three ruled out · one still standing', 540, y + 12, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, family: 'mono', padX: 24, padY: 13, align: 'center', alpha: closeA,
  });

  // Quiz hint card: fills the lower stage and points at where the real difference lives.
  const hintA = segEase(p, 0.72, 0.86, easeOut);
  if (hintA > 0.02) {
    const hy = y + 84 + (1 - hintA) * 24;
    ctx.save();
    ctx.globalAlpha *= hintA;
    fillRound(ctx, 72, hy, 936, 176, 30, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
    });
    pill(ctx, 'QUIZ HINT', 112, hy + 26, {
      bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 9, letterSpacing: 1.5,
    });
    wrapText(ctx, env.entry.hint, 112, hy + 86, 856, {
      size: 30, weight: 600, family: 'body', color: PALETTE.inkSoft, lineHeight: 40,
    });
    ctx.restore();
  }
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const p = beat.p;
  const optC = env.entry.options.find((o) => o.correct);

  const cardIn = segEase(p, 0, 0.05, easeOut);
  const card = choiceCard(ctx, {
    x: 72, y: 228, w: 936, letter: optC.letter, text: optC.text, state: 'correct',
    accent: ACCENT, size: 30, alpha: cardIn, appear: cardIn,
  });
  const bannerY = 228 + card.h + 20;
  const banner = answerBanner(ctx, {
    x: 72, y: bannerY, w: 936, letter: optC.letter,
    text: 'Formal convolution flips the kernel 180° on both axes; cross-correlation slides it unflipped.',
    accent: ACCENT, appear: segEase(p, 0.02, 0.12, easeOut), size: 32,
  });
  const takeY = bannerY + banner.h + 14;
  pill(ctx, 'the flip buys commutativity: f * g = g * f', 540, takeY, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, family: 'mono', padX: 24, padY: 13, align: 'center',
    alpha: clamp(pop(p, 0.28, 0.15)),
  });

  // Mechanism shot: same plane, two chips — flipped (indigo) vs unflipped (amber).
  const sceneTop = takeY + 70;
  const v = new View3D({
    cx: 540, cy: Math.min(sceneTop + 300, 940), scale: 78,
    yaw: -0.5 + Math.sin(t * 0.3) * 0.06, pitch: 0.52, dist: 10,
  });
  const planeIn = segEase(p, 0.06, 0.22, easeOut);
  const leftStamp = segEase(p, 0.2, 0.34, easeOut);
  const rightStamp = segEase(p, 0.3, 0.44, easeOut);

  const L = { i: 0, j: 3 };
  const R = { i: 5, j: 3 };
  const [lx, , lz] = cellCenter(L.i, L.j);
  const [rx, , rz] = cellCenter(R.i, R.j);
  drawPlane(ctx, v, {
    appear: planeIn,
    hots: [
      { i: L.i, j: L.j, color: ACCENT, alpha: leftStamp },
      { i: R.i, j: R.j, color: ALT, alpha: rightStamp },
    ],
  });
  const lAnchor = [lx, 2.2, lz];
  const rAnchor = [rx, 2.2, rz];
  const PL = v.project(lAnchor);
  const PR = v.project(rAnchor);
  const lCell = PL.visible ? 54 * clamp(PL.k, 0.8, 1.2) : 54;
  const rCell = PR.visible ? 54 * clamp(PR.k, 0.8, 1.2) : 54;
  const lHalf = (3 * lCell + 14) / 2 + 12;
  const rHalf = (3 * rCell + 14) / 2 + 12;
  drawProjection(ctx, v, lAnchor, [lx, 0, lz], lHalf, { color: ACCENT, progress: leftStamp, t });
  drawProjection(ctx, v, rAnchor, [rx, 0, rz], rHalf, { color: ALT, progress: rightStamp, t });
  if (leftStamp > 0.05) {
    v.ring(ctx, { cx: lx, cy: 0.04, cz: lz, r: 0.38 + 0.05 * Math.sin(t * 5), plane: 'xz', color: ACCENT, width: 4, alpha: leftStamp * 0.8 });
  }
  if (rightStamp > 0.05) {
    v.ring(ctx, { cx: rx, cy: 0.04, cz: rz, r: 0.38 + 0.05 * Math.sin(t * 5 + 1), plane: 'xz', color: ALT, width: 4, alpha: rightStamp * 0.8 });
  }

  if (PL.visible) {
    // Dashed halo of the original orientation around the flipped chip.
    drawChip(ctx, PL.x, PL.y, { cell: lCell * 1.16, gap: 7, angle: 0, accent: ACCENT, alpha: 0.5 * planeIn, ghost: true, frameOnly: true });
    drawChip(ctx, PL.x, PL.y, { cell: lCell, gap: 7, angle: Math.PI + 0.05 * Math.sin(t * 1.3), accent: ACCENT, alpha: planeIn });
  }
  if (PR.visible) {
    drawChip(ctx, PR.x, PR.y, { cell: rCell, gap: 7, angle: 0.05 * Math.sin(t * 1.1 + 1), accent: ALT, alpha: planeIn });
  }

  // Sign tags under the stage: the hint, made visible.
  pill(ctx, 'CONV · i−u, j−v', 300, 1148, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, family: 'mono', padX: 20, padY: 12, align: 'center', alpha: leftStamp,
  });
  pill(ctx, 'XCORR · i+u, j+v', 760, 1148, {
    bg: soft(ALT, 0.86), fg: shade(ALT, -0.25), size: 26, family: 'mono', padX: 20, padY: 12, align: 'center', alpha: rightStamp,
  });
}

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const p = beat.p;
  pill(ctx, 'REMEMBER THIS', 540, 248, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center',
    alpha: segEase(p, 0, 0.15, easeOut), letterSpacing: 2,
  });

  const l1 = segEase(p, 0.05, 0.25, easeOut);
  text(ctx, 'flip the kernel', 540, 470 + (1 - l1) * 26, {
    size: 96, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -2, alpha: l1,
  });
  const l2 = segEase(p, 0.15, 0.35, easeOut);
  text(ctx, '180°', 540, 668 + (1 - l2) * 30, {
    size: 200, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -4, alpha: l2,
  });
  const ul = segEase(p, 0.3, 0.55, easeOut);
  fillRound(ctx, 540 - 210 * ul, 700, 420 * ul, 14, 7, ACCENT, { alpha: l2 });

  // The chip keeps flipping gently, forever.
  const chipA = segEase(p, 0.25, 0.45, easeOut);
  if (chipA > 0.02) {
    const angle = Math.PI * (0.5 - 0.5 * Math.cos(t * 1.1));
    drawChip(ctx, 540, 870, { cell: 56, gap: 7, angle: 0, accent: ACCENT, alpha: 0.4 * chipA, ghost: true, frameOnly: true });
    drawChip(ctx, 540, 870, { cell: 56, gap: 7, angle, accent: ACCENT, alpha: chipA });
  }

  pill(ctx, 'cross-correlation: no flip', 540, 1020, {
    bg: soft(ALT, 0.86), fg: shade(ALT, -0.25), size: 30, padX: 26, padY: 14, align: 'center',
    alpha: segEase(p, 0.4, 0.55, easeOut),
  });
  pill(ctx, 'deep-learning convs actually cross-correlate', 540, 1092, {
    bg: PALETTE.white, fg: PALETTE.inkSoft, size: 28, padX: 24, padY: 13, align: 'center',
    alpha: segEase(p, 0.5, 0.65, easeOut), stroke: withAlpha(ACCENT, 0.22),
  });
  pill(ctx, 'the flip buys commutativity + associativity', 540, 1164, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 28, padX: 24, padY: 13, align: 'center',
    alpha: segEase(p, 0.6, 0.75, easeOut),
  });
}

export default defineVideo({
  id: 3,
  accent: 'indigo',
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
