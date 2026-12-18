// Q21 · CNN Building Blocks — transposed conv is learned upsampling via the matrix transpose,
// not an inverse filter. "Deconvolution" is a misnomer.
// Visual arc: hook teases the fake name → see builds the stamp-and-sum mechanism →
// test rules out the tempting traps → why reveals W vs W^T → recap lands the rule.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, flow, polyline,
  choiceCard, answerBanner, questionCard, drawCheck, drawCross, callout,
} from '../lib/kit.js';

const ACCENT = PALETTE.blue;
const ALT = PALETTE.amber;
const RED = PALETTE.red;
const GREEN = PALETTE.green;

// ── Precomputed data (deterministic, outside draw) ────────────────────────────

// 2×2 input values, row-major: (0,0), (0,1), (1,0), (1,1)
const INPUT_VALS = [0.92, 0.48, 0.70, 0.85];

// 3×3 learnable kernel stencil
const KERNEL = [
  [0.35, 0.65, 0.35],
  [0.65, 1.00, 0.65],
  [0.35, 0.65, 0.35],
];

// Transposed conv, stride 2: input (i,j) stamps a 3×3 footprint at output offset (i*2, j*2).
// Output is 4×4 (cropped). Precompute which output cells each input covers + contribution.
const OFFSETS = [[0, 0], [0, 2], [2, 0], [2, 2]];
const STAMP_CELLS = OFFSETS.map(([or, oc], i) => {
  const cells = [];
  for (let kr = 0; kr < 3; kr++) {
    for (let kc = 0; kc < 3; kc++) {
      const r = or + kr;
      const c = oc + kc;
      if (r < 4 && c < 4) cells.push({ r, c, kr, kc, w: KERNEL[kr][kc] * INPUT_VALS[i] });
    }
  }
  return cells;
});

// Total accumulated value + stamp count per output cell
const OUT_TOTAL = Array.from({ length: 4 }, () => Array(4).fill(0));
const OUT_COUNT = Array.from({ length: 4 }, () => Array(4).fill(0));
for (let i = 0; i < 4; i++) {
  for (const cell of STAMP_CELLS[i]) {
    OUT_TOTAL[cell.r][cell.c] += cell.w;
    OUT_COUNT[cell.r][cell.c] += 1;
  }
}
const OUT_MAX = Math.max(...OUT_TOTAL.flat());

// ── Shared grid-drawing helpers ───────────────────────────────────────────────

/** Draw an N×N grid of rounded cells. Returns cell rect accessor. */
function drawGrid(ctx, { x, y, n, cell, gap, fillFn, strokeFn, alpha = 1, radius = 14, labelFn = null }) {
  const total = n * cell + (n - 1) * gap;
  const x0 = x - total / 2;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const cx = x0 + c * (cell + gap);
      const cy = y + r * (cell + gap);
      const fill = fillFn ? fillFn(r, c) : PALETTE.white;
      const stroke = strokeFn ? strokeFn(r, c) : withAlpha(ACCENT, 0.18);
      ctx.save();
      ctx.globalAlpha *= clamp(alpha);
      fillRound(ctx, cx, cy, cell, cell, radius, fill, { stroke, strokeWidth: 2 });
      if (labelFn) {
        const lbl = labelFn(r, c);
        if (lbl) {
          text(ctx, lbl, cx + cell / 2, cy + cell / 2 + 2, {
            size: Math.round(cell * 0.32), weight: 700, family: 'mono',
            color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
          });
        }
      }
      ctx.restore();
    }
  }
  return {
    total,
    cellRect: (r, c) => ({ x: x0 + c * (cell + gap), y: y + r * (cell + gap), w: cell, h: cell, cx: x0 + c * (cell + gap) + cell / 2, cy: y + r * (cell + gap) + cell / 2 }),
  };
}

/** Small 3×3 kernel stencil icon. */
function drawKernelStencil(ctx, cx, cy, size, { alpha = 1, rotation = 0, highlight = -1 } = {}) {
  const cell = size / 3;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const v = KERNEL[r][c];
      const idx = r * 3 + c;
      const bx = -size / 2 + c * cell;
      const by = -size / 2 + r * cell;
      const isHi = idx === highlight;
      fillRound(ctx, bx + 2, by + 2, cell - 4, cell - 4, 6,
        isHi ? ACCENT : mix(soft(ACCENT, 0.92), ACCENT, v * 0.7),
        { stroke: withAlpha(ACCENT, isHi ? 0.8 : 0.25), strokeWidth: isHi ? 3 : 1.5 });
    }
  }
  ctx.restore();
}

// ── Hook: question + the fake name struck out ─────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 272, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q21',
  });

  const teaserY = card.y + card.h + 90;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  // Left: 2×2 input mini-grid
  const leftX = 210;
  drawGrid(ctx, {
    x: leftX, y: teaserY, n: 2, cell: 72, gap: 10,
    fillFn: (r, c) => mix(soft(ACCENT, 0.85), ACCENT, INPUT_VALS[r * 2 + c] * 0.75),
    alpha: reveal,
  });
  text(ctx, 'input 2×2', leftX, teaserY + 2 * 72 + 10 + 36, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: reveal,
  });

  // Right: 4×4 output mini-grid with overlap shading
  const rightX = 870;
  drawGrid(ctx, {
    x: rightX, y: teaserY - 36, n: 4, cell: 52, gap: 6,
    fillFn: (r, c) => {
      const norm = OUT_TOTAL[r][c] / OUT_MAX;
      return mix(soft(ACCENT, 0.93), ACCENT, norm * 0.85);
    },
    alpha: reveal,
  });
  text(ctx, 'output 4×4', rightX, teaserY - 36 + 4 * 52 + 3 * 6 + 36, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: reveal,
  });

  // Center: big "?" with up-arrow and the struck-through fake name
  const midX = 540;
  const midY = teaserY + 80;
  const strikeP = segEase(beat.local, 1.2, 1.8, easeInOut);

  // Up arrow from input level to output level
  arrow(ctx, midX, teaserY + 160, midX, teaserY - 20, {
    color: withAlpha(ACCENT, 0.75), width: 6, head: 22, alpha: reveal, dash: [8, 10],
  });

  // "deconv?" label with strike-through
  const labelY = midY - 40;
  text(ctx, '“deconv”?', midX, labelY, {
    size: 56, weight: 800, family: 'display', color: PALETTE.inkSoft, align: 'center', alpha: reveal,
  });
  if (strikeP > 0) {
    const w = 280 * strikeP;
    line(ctx, midX - w / 2, labelY - 18, midX + w / 2, labelY - 18, {
      color: RED, width: 7, alpha: reveal,
    });
  }

  // "not an inverse" stamp below
  const stampP = pop(beat.local, 1.6, 0.5);
  if (stampP > 0) {
    ctx.save();
    ctx.globalAlpha *= stampP;
    pill(ctx, 'not an inverse filter', midX, midY + 30, {
      bg: withAlpha(PALETTE.redSoft, 0.95), fg: PALETTE.redInk, size: 30, padX: 26, padY: 14,
      align: 'center', stroke: withAlpha(RED, 0.3), strokeWidth: 2.5,
    });
    ctx.restore();
  }

  // ── Fourier true-deconvolution inset (crossed out) ──
  const fourierP = segEase(beat.local, 2.0, 2.6, easeOut);
  if (fourierP > 0) {
    ctx.save();
    ctx.globalAlpha *= fourierP;
    const fx = 190, fy = teaserY + 280, fw = 700, fh = 200;
    fillRound(ctx, fx, fy, fw, fh, 28, withAlpha(PALETTE.white, 0.9), {
      stroke: withAlpha(PALETTE.slate, 0.18), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
    });
    // Label
    text(ctx, 'true deconvolution (Fourier)', fx + 32, fy + 44, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted, baseline: 'middle',
    });
    // G / H formula
    text(ctx, 'F = G / H', fx + fw / 2, fy + 116, {
      size: 56, weight: 800, family: 'mono', color: PALETTE.slate, align: 'center', baseline: 'middle',
    });
    // Red cross striking through the formula
    const crossP = segEase(beat.local, 2.4, 2.9, easeInOut);
    if (crossP > 0) {
      const cw = 280 * crossP;
      line(ctx, fx + fw / 2 - cw / 2, fy + 116 - 30, fx + fw / 2 + cw / 2, fy + 116 + 30, {
        color: RED, width: 8, alpha: 0.9,
      });
      line(ctx, fx + fw / 2 + cw / 2, fy + 116 - 30, fx + fw / 2 - cw / 2, fy + 116 + 30, {
        color: RED, width: 8, alpha: 0.9,
      });
    }
    // Sub-label
    text(ctx, 'spectral division — not what CNN decoders do', fx + fw / 2, fy + fh - 28, {
      size: 24, weight: 600, family: 'body', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      alpha: crossP,
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── See: the stamp-and-sum mechanism ──────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.6, easeOut);

  pill(ctx, 'PICTURE IT · LEARNED UPSAMPLING', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2, alpha: intro,
  });

  // Layout constants
  const inCell = 100, inGap = 14;
  const inTotal = 2 * inCell + inGap;
  const inX = 540, inY = 330;
  const outCell = 92, outGap = 8;
  const outTotal = 4 * outCell + 3 * outGap;
  const outX = 540, outY = 700;

  // ── Input 2×2 grid ──
  const inAppear = segEase(beat.local, 0.1, 0.7, easeOut);
  text(ctx, 'input · 2×2', inX, inY - 22, {
    size: 28, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center', alpha: inAppear,
  });
  const inGrid = drawGrid(ctx, {
    x: inX, y: inY, n: 2, cell: inCell, gap: inGap,
    fillFn: (r, c) => mix(soft(ACCENT, 0.82), ACCENT, INPUT_VALS[r * 2 + c] * 0.8),
    strokeFn: () => withAlpha(ACCENT, 0.35),
    alpha: inAppear,
    labelFn: (r, c) => INPUT_VALS[r * 2 + c].toFixed(1),
  });

  // ── Output 4×4 grid ──
  const outAppear = segEase(beat.local, 0.3, 0.9, easeOut);
  const outGrid = drawGrid(ctx, {
    x: outX, y: outY, n: 4, cell: outCell, gap: outGap,
    fillFn: (r, c) => {
      // Base empty cell
      const base = withAlpha(PALETTE.white, 0.7);
      return base;
    },
    strokeFn: () => withAlpha(ACCENT, 0.15),
    alpha: outAppear,
  });

  // ── Stamping animation ──
  // Each input cell i stamps starting at local time 0.7 + i*0.55
  for (let i = 0; i < 4; i++) {
    const stampStart = 0.7 + i * 0.55;
    const st = beat.local - stampStart;
    if (st < 0) continue;

    const ir = Math.floor(i / 2);
    const ic = i % 2;
    const inRect = inGrid.cellRect(ir, ic);

    // Phase 1 (0→0.25s): kernel stencil pops in next to input cell
    const stencilP = segEase(st, 0, 0.25, easeOutBack);
    // Phase 2 (0.25→0.55s): stencil rotates 180° (flip) and drops toward output
    const dropP = segEase(st, 0.25, 0.55, easeInOut);
    // Phase 3 (0.55→0.8s): footprint lands, cells light up
    const landP = segEase(st, 0.55, 0.8, easeOut);

    // Draw the kernel stencil (appears beside input, then travels down)
    if (stencilP > 0 && dropP < 1) {
      const stencilSize = 84;
      const startX = inRect.cx + (ic === 0 ? -130 : 130);
      const startY = inRect.cy;
      const endX = outX + (OFFSETS[i][1] - 1.5) * (outCell + outGap);
      const endY = outY + (OFFSETS[i][0] - 0.5) * (outCell + outGap);
      const sx = lerp(startX, endX, dropP);
      const sy = lerp(startY, endY, dropP);
      const rot = dropP * Math.PI; // 180° flip during drop
      drawKernelStencil(ctx, sx, sy, stencilSize * stencilP, {
        alpha: stencilP * (1 - landP * 0.7),
        rotation: rot,
      });
    }

    // Draw the footprint on the output grid as it lands
    if (landP > 0) {
      for (const cell of STAMP_CELLS[i]) {
        const rect = outGrid.cellRect(cell.r, cell.c);
        const cellLandP = segEase(st, 0.55 + (cell.kr + cell.kc) * 0.03, 0.8 + (cell.kr + cell.kc) * 0.03, easeOut);
        if (cellLandP <= 0) continue;
        const intensity = cell.w / OUT_MAX;
        ctx.save();
        ctx.globalAlpha *= cellLandP * 0.85;
        fillRound(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, 10,
          mix(soft(ACCENT, 0.7), ACCENT, clamp(intensity * 1.4)),
          { stroke: withAlpha(ACCENT, 0.4), strokeWidth: 2 });
        ctx.restore();
      }
    }

    // Connector line from input cell to its stamp region (during drop)
    if (dropP > 0 && dropP < 1) {
      const [or, oc] = OFFSETS[i];
      const targetRect = outGrid.cellRect(Math.min(or + 1, 3), Math.min(oc + 1, 3));
      line(ctx, inRect.cx, inRect.cy + inCell / 2, targetRect.cx, targetRect.cy - outCell / 2, {
        color: withAlpha(ACCENT, 0.25 * (1 - dropP)), width: 3, dash: [6, 8],
      });
    }
  }

  // ── Overlap highlights after all stamps land ──
  const overlapP = segEase(beat.local, 2.9, 3.5, easeOut);
  if (overlapP > 0) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const count = OUT_COUNT[r][c];
        if (count < 2) continue;
        const rect = outGrid.cellRect(r, c);
        const pulse = 0.5 + 0.5 * Math.sin(t * 4 + (r + c) * 0.8);
        ctx.save();
        ctx.globalAlpha *= overlapP * (0.5 + pulse * 0.3);
        strokeRound(ctx, rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, 12,
          count >= 4 ? ALT : ACCENT, count >= 4 ? 4 : 3);
        // Overlap count badge
        if (count >= 2) {
          circle(ctx, rect.x + rect.w - 8, rect.y + 8, 18, { fill: count >= 4 ? ALT : ACCENT });
          text(ctx, `×${count}`, rect.x + rect.w - 8, rect.y + 10, {
            size: 22, weight: 800, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle',
          });
        }
        ctx.restore();
      }
    }
  }

  // ── Labels ──
  const labelP = segEase(beat.local, 0.5, 1.0, easeOut);
  text(ctx, 'output · 4×4', outX, outY + outTotal + 34, {
    size: 28, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center', alpha: labelP,
  });

  // Bottom annotation
  const noteP = segEase(beat.local, 3.2, 3.8, easeOut);
  if (noteP > 0) {
    pill(ctx, 'overlapping stamps sum · weights are learned', 540, outY + outTotal + 70, {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 28, padX: 26, padY: 14,
      align: 'center', alpha: noteP,
    });
  }

  // "flipped kernel" callout during the first stamp — positioned below-left of input grid
  const flipP = segEase(beat.local, 0.9, 1.3, easeOut) * (1 - segEase(beat.local, 2.0, 2.4, easeOut));
  if (flipP > 0) {
    const krRect = inGrid.cellRect(0, 0);
    callout(ctx, 'flipped kernel', krRect.cx - 200, krRect.cy + 170, krRect.cx - 30, krRect.cy + 60, {
      color: ALT, size: 26, alpha: flipP, align: 'right', dotColor: ALT,
    });
  }
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY “DECONVOLUTION” IS A MISNOMER', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  // Trap notes for the three wrong options
  const traps = {
    B: 'downsampling is lossy · cannot invert',
    C: 'G/H is real deconv · not what CNNs do',
    D: 'max-unpool switches · a viz trick',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    // Trap note below wrong cards
    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(RED, 0.2), strokeWidth: 2,
      });
      drawCross(ctx, 108, noteY + 21, 12, { color: RED, width: 5 });
      text(ctx, traps[opt.letter], 140, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 16;
  });

  // Hint chip at the bottom
  const hintP = pop(beat.local, 2.6, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: transpose the sparse conv matrix, don\u2019t invert it', 540, Math.min(y + 12, 1230), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 27, padX: 24, padY: 14,
      align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer + the W vs Wᵀ transpose picture ───────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optA = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optA.letter, text: optA.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 14, w: 936, letter: optA.letter,
    text: 'Transposed conv multiplies by W transpose — the backward-pass matrix — with learnable weights. No filter is inverted.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // ── Transpose visual: two full-width rows + central T badge ──
  const visTop = 232 + card.h + 14 + banner.h + 36;
  const visP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (visP <= 0) return;

  ctx.save();
  ctx.globalAlpha *= visP;

  const rowH = 216;
  const rowGap = 80; // space for the T badge between rows
  const row1Y = visTop;
  const row2Y = visTop + rowH + rowGap;

  // Grid sizing for the mini flow diagrams (fits inside rowH with margin)
  const g4c = 32, g4g = 4;   // 4×4 grid: total = 4*32+3*4 = 140
  const g2c = 44, g2g = 6;   // 2×2 grid: total = 2*44+6 = 94
  const g4total = 4 * g4c + 3 * g4g;
  const g2total = 2 * g2c + g2g;
  const flowYOff = 68;       // grid top offset within row (clears the pill)
  const descX = 620;

  // ── Row 1: forward conv · matrix W (4×4 → 2×2, downsamples) ──
  const r1p = segEase(beat.local, 0.6, 1.2, easeOut);
  ctx.save();
  ctx.globalAlpha *= r1p;

  fillRound(ctx, 72, row1Y, 936, rowH, 28, withAlpha(PALETTE.white, 0.88), {
    stroke: withAlpha(PALETTE.slate, 0.2), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.05)', blur: 18, y: 8 },
  });
  pill(ctx, 'forward conv · matrix W', 100, row1Y + 14, {
    bg: soft(PALETTE.slate, 0.88), fg: PALETTE.slate, size: 26, padX: 18, padY: 10,
  });

  // Horizontal flow: 4×4 grid → arrow → 2×2 grid (left half of row)
  const flowY = row1Y + flowYOff;
  const flowX0 = 130;
  drawGrid(ctx, {
    x: flowX0 + g4total / 2, y: flowY, n: 4, cell: g4c, gap: g4g,
    fillFn: (r, c) => mix(soft(PALETTE.slate, 0.88), PALETTE.slate, 0.12 + ((r * 4 + c) % 5) * 0.13),
    strokeFn: () => withAlpha(PALETTE.slate, 0.22),
    alpha: r1p, radius: 8,
  });
  // Arrow
  const arrX0 = flowX0 + g4total + 30;
  const arrX1 = arrX0 + 72;
  arrow(ctx, arrX0, flowY + g4total / 2, arrX1, flowY + g4total / 2, {
    color: PALETTE.slate, width: 5, head: 16, alpha: r1p,
  });
  text(ctx, 'stride 2', (arrX0 + arrX1) / 2, flowY + g4total / 2 - 24, {
    size: 24, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center', alpha: r1p,
  });
  // 2×2 output grid (vertically centered against the 4×4)
  const out2X = arrX1 + 30 + g2total / 2;
  drawGrid(ctx, {
    x: out2X, y: flowY + (g4total - g2total) / 2, n: 2, cell: g2c, gap: g2g,
    fillFn: (r, c) => mix(soft(PALETTE.slate, 0.75), PALETTE.slate, 0.3 + ((r * 2 + c) % 3) * 0.2),
    strokeFn: () => withAlpha(PALETTE.slate, 0.3),
    alpha: r1p, radius: 10,
  });

  // Right half: description text
  text(ctx, 'downsamples', descX, row1Y + 80, {
    size: 34, weight: 800, family: 'display', color: PALETTE.slate, alpha: r1p,
  });
  text(ctx, '4×4 → 2×2 · stride 2', descX, row1Y + 126, {
    size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, alpha: r1p,
  });
  text(ctx, 'W: 16 inputs → 4 outputs', descX, row1Y + 164, {
    size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, alpha: r1p,
  });
  ctx.restore();

  // ── Central T badge (transpose) ──
  const tP = pop(beat.local, 1.1, 0.55);
  if (tP > 0) {
    ctx.save();
    ctx.globalAlpha *= tP;
    const cy = row1Y + rowH + rowGap / 2;
    const midX = 540;
    line(ctx, midX, row1Y + rowH + 6, midX, cy - 40, { color: withAlpha(ACCENT, 0.3), width: 3, dash: [5, 7] });
    line(ctx, midX, cy + 40, midX, row2Y - 6, { color: withAlpha(ACCENT, 0.3), width: 3, dash: [5, 7] });
    circle(ctx, midX, cy, 44, { fill: PALETTE.white, stroke: withAlpha(ACCENT, 0.45), width: 3.5 });
    text(ctx, 'T', midX, cy + 3, {
      size: 46, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
    });
    text(ctx, 'transpose', midX + 70, cy + 2, {
      size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'left', baseline: 'middle',
    });
    ctx.restore();
  }

  // ── Row 2: transposed conv · matrix Wᵀ (2×2 → 4×4, upsamples) ──
  const r2p = segEase(beat.local, 0.9, 1.5, easeOut);
  ctx.save();
  ctx.globalAlpha *= r2p;

  fillRound(ctx, 72, row2Y, 936, rowH, 28, withAlpha(PALETTE.white, 0.88), {
    stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2.5,
    shadow: { color: withAlpha(ACCENT, 0.1), blur: 22, y: 10 },
  });
  pill(ctx, 'transposed conv · matrix Wᵀ', 100, row2Y + 14, {
    bg: soft(ACCENT, 0.86), fg: ACCENT, size: 26, padX: 18, padY: 10,
  });

  // Horizontal flow: 2×2 grid → arrow → 4×4 grid (left half of row)
  const flow2Y = row2Y + flowYOff;
  const flow2X0 = 130;
  drawGrid(ctx, {
    x: flow2X0 + g2total / 2, y: flow2Y + (g4total - g2total) / 2, n: 2, cell: g2c, gap: g2g,
    fillFn: (r, c) => mix(soft(ACCENT, 0.82), ACCENT, INPUT_VALS[r * 2 + c] * 0.8),
    strokeFn: () => withAlpha(ACCENT, 0.35),
    alpha: r2p, radius: 10,
  });
  // Arrow
  const arr2X0 = flow2X0 + g2total + 30;
  const arr2X1 = arr2X0 + 72;
  arrow(ctx, arr2X0, flow2Y + g4total / 2, arr2X1, flow2Y + g4total / 2, {
    color: ACCENT, width: 5, head: 16, alpha: r2p,
  });
  text(ctx, 'stride 2', (arr2X0 + arr2X1) / 2, flow2Y + g4total / 2 - 24, {
    size: 24, weight: 600, family: 'mono', color: ACCENT, align: 'center', alpha: r2p,
  });
  // 4×4 output grid with overlap shading
  const out4X = arr2X1 + 30 + g4total / 2;
  drawGrid(ctx, {
    x: out4X, y: flow2Y, n: 4, cell: g4c, gap: g4g,
    fillFn: (r, c) => mix(soft(ACCENT, 0.93), ACCENT, (OUT_TOTAL[r][c] / OUT_MAX) * 0.85),
    strokeFn: () => withAlpha(ACCENT, 0.25),
    alpha: r2p, radius: 8,
  });

  // Right half: description text
  text(ctx, 'upsamples · learned', descX, row2Y + 80, {
    size: 34, weight: 800, family: 'display', color: ACCENT, alpha: r2p,
  });
  text(ctx, '2×2 → 4×4 · stride 2', descX, row2Y + 126, {
    size: 28, weight: 600, family: 'body', color: PALETTE.inkSoft, alpha: r2p,
  });
  text(ctx, 'Wᵀ: 4 inputs → 16 outputs', descX, row2Y + 164, {
    size: 28, weight: 600, family: 'mono', color: PALETTE.inkSoft, alpha: r2p,
  });
  ctx.restore();

  // ── Bottom label ──
  const botP = segEase(beat.local, 1.7, 2.3, easeOut);
  if (botP > 0) {
    pill(ctx, 'same weights · transposed · not inverted', 540, row2Y + rowH + 24, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 28, padX: 28, padY: 14, align: 'center', alpha: botP,
    });
  }

  ctx.restore();
}

// ── Recap: big rule + chips ───────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule: "transpose" / "not inverse"
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'transpose,', 0, 0, {
    size: 104, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'not inverse.', 0, 126, {
    size: 104, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  // Accent underline sweep
  fillRound(ctx, -320, 166, 640 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 780;
  fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'out = Wᵀ · in', 540, fy + 62, {
    size: 48, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips
  const chips = [
    { label: 'learned upsampling', col: ACCENT },
    { label: 'backward-pass matrix transpose', col: PALETTE.violet },
    { label: 'no filter is inverted', col: RED },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 960 + i * 76, {
      bg: soft(chip.col, 0.88), fg: chip.col === RED ? PALETTE.redInk : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.4, 1.9, easeOut);
  if (mP > 0) {
    text(ctx, 'it scatters and sums — it never solves for the original', 540, 1250, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 21,
  accent: 'blue',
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
