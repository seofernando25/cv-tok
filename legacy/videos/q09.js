// Q09 · Learning & Metrics — IoU vs pixel accuracy under class imbalance.
// Visual arc: a sea of background with one tiny object → IoU = intersection/union on a grid →
// options ruled out → accuracy bar flat at 99% while IoU climbs from zero → recap.

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, wrapText, pill, fillRound, strokeRound, circle, line, arrow, polygon,
  choiceCard, answerBanner, questionCard, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.teal;
const ALT = PALETTE.coral;
const GOOD = PALETTE.green;
const BAD = PALETTE.red;

// ── Precomputed grid data (deterministic, outside draw) ──────────────────────

const GRID_N = 8; // 8×8 image grid
const CELL = 62;
const GAP = 8;
const GRID_W = GRID_N * CELL + (GRID_N - 1) * GAP; // 568
const GRID_X = 540 - GRID_W / 2; // 256

// Ground truth: 3×3 block at rows 2-4, cols 2-4.
// Prediction:   3×3 block at rows 3-5, cols 3-5 (shifted +1,+1).
// Intersection: rows 3-4, cols 3-4 (2×2 = 4 cells).
// Union: 9 + 9 - 4 = 14 cells. IoU = 4/14 ≈ 0.286.
const GT_CELLS = new Set();
for (let r = 2; r <= 4; r++) for (let c = 2; c <= 4; c++) GT_CELLS.add(`${r},${c}`);
const PR_CELLS = new Set();
for (let r = 3; r <= 5; r++) for (let c = 3; c <= 5; c++) PR_CELLS.add(`${r},${c}`);
const INTER_CELLS = new Set();
for (const key of GT_CELLS) if (PR_CELLS.has(key)) INTER_CELLS.add(key);
const UNION_CELLS = new Set([...GT_CELLS, ...PR_CELLS]);
const IOU_SEE = INTER_CELLS.size / UNION_CELLS.size; // ≈ 0.286

function cellRect(r, c, gridX = GRID_X, gridY = 0, cell = CELL, gap = GAP) {
  return {
    x: gridX + c * (cell + gap),
    y: gridY + r * (cell + gap),
    w: cell,
    h: cell,
    cx: gridX + c * (cell + gap) + cell / 2,
    cy: gridY + r * (cell + gap) + cell / 2,
  };
}

// ── Hook: question + a sea of background with one tiny object ────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 260, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q09',
  });

  // Teaser: a 12×2 grid of cells — almost all background, one teal object.
  const stripY = card.y + card.h + 60;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  ctx.save();
  ctx.globalAlpha *= reveal;

  const cols = 12;
  const rows = 2;
  const cw = 64;
  const cg = 8;
  const totalW = cols * cw + (cols - 1) * cg;
  const sx = 540 - totalW / 2;
  const objR = 0;
  const objC = 8; // the one foreground pixel

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const enter = segEase(beat.local, 0.6 + idx * 0.02, 1.0 + idx * 0.02, easeOut);
      if (enter <= 0) continue;
      const x = sx + c * (cw + cg);
      const y = stripY + r * (cw + cg);
      const isObj = r === objR && c === objC;
      fillRound(ctx, x, y, cw, cw * enter, 12,
        isObj ? ACCENT : withAlpha(PALETTE.ink, 0.07), {
          stroke: isObj ? PALETTE.white : withAlpha(PALETTE.ink, 0.06),
          strokeWidth: isObj ? 3 : 1.5,
        });
      if (isObj && enter > 0.7) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 4);
        circle(ctx, x + cw / 2, y + cw / 2, cw * 0.75 + pulse * 8, {
          stroke: ACCENT, width: 4, alpha: 0.35 + pulse * 0.3,
        });
      }
    }
  }

  const gridBottom = stripY + rows * cw + (rows - 1) * cg;
  text(ctx, 'one tiny object in a sea of background', 540, gridBottom + 44, {
    size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  // Two score pills stacked vertically: accuracy looks great, IoU exposes the truth.
  const pillY = gridBottom + 90;
  const pA = pop(beat.local, 1.3, 0.5);
  const pB = pop(beat.local, 1.7, 0.5);
  if (pA > 0) {
    pill(ctx, 'pixel accuracy  99%', 540, pillY, {
      bg: soft(GOOD, 0.88), fg: PALETTE.greenInk, size: 32, padX: 28, padY: 16,
      align: 'center', alpha: pA,
    });
  }
  if (pB > 0) {
    pill(ctx, 'foreground IoU  0.00', 540, pillY + 76, {
      bg: soft(BAD, 0.9), fg: PALETTE.redInk, size: 32, padX: 28, padY: 16,
      align: 'center', alpha: pB,
    });
  }
  ctx.restore();
}

// ── See: IoU = intersection / union built on the grid ────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'PICTURE IT · IoU = INTERSECTION / UNION', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: intro, letterSpacing: 1.2,
  });

  const gridY = 330;
  const buildGT = segEase(beat.local, 0.2, 0.8, easeOut);
  const buildPR = segEase(beat.local, 0.7, 1.3, easeOut);
  const glowInter = segEase(beat.local, 1.3, 1.9, easeOut);
  const outlineUnion = segEase(beat.local, 1.8, 2.4, easeOut);

  // Draw all 64 cells.
  for (let r = 0; r < GRID_N; r++) {
    for (let c = 0; c < GRID_N; c++) {
      const key = `${r},${c}`;
      const rect = cellRect(r, c, GRID_X, gridY);
      const inGT = GT_CELLS.has(key);
      const inPR = PR_CELLS.has(key);
      const inInter = INTER_CELLS.has(key);

      const enter = segEase(beat.local, 0.1 + (r + c) * 0.015, 0.5 + (r + c) * 0.015, easeOut);
      if (enter <= 0) continue;

      let fill = withAlpha(PALETTE.ink, 0.04);
      let stroke = withAlpha(PALETTE.ink, 0.08);
      let sw = 1.5;

      if (inInter && glowInter > 0) {
        fill = mix(withAlpha(PALETTE.ink, 0.04), ACCENT, glowInter);
        stroke = PALETTE.white;
        sw = 3;
      } else if (inGT && inPR) {
        fill = soft(ACCENT, 0.3);
        stroke = withAlpha(ACCENT, 0.5);
        sw = 2.5;
      } else if (inGT && buildGT > 0) {
        fill = mix(withAlpha(PALETTE.ink, 0.04), soft(ACCENT, 0.55), buildGT);
        stroke = withAlpha(ACCENT, 0.35 * buildGT);
        sw = 2;
      } else if (inPR && buildPR > 0) {
        fill = mix(withAlpha(PALETTE.ink, 0.04), soft(ALT, 0.55), buildPR);
        stroke = withAlpha(ALT, 0.4 * buildPR);
        sw = 2;
      }

      ctx.save();
      ctx.globalAlpha *= enter;
      fillRound(ctx, rect.x, rect.y, rect.w, rect.h, 12, fill, { stroke, strokeWidth: sw });
      ctx.restore();

      // Pulsing glow on intersection cells.
      if (inInter && glowInter > 0.5) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + (r + c) * 0.5);
        circle(ctx, rect.cx, rect.cy, CELL * 0.42 + pulse * 5, {
          stroke: ACCENT, width: 3, alpha: 0.3 + pulse * 0.25 * glowInter,
        });
      }
    }
  }

  // Legend pills above the grid.
  const legY = gridY - 56;
  const legA = segEase(beat.local, 0.5, 1.0, easeOut);
  ctx.save();
  ctx.globalAlpha *= legA;
  fillRound(ctx, 180, legY, 30, 30, 8, soft(ACCENT, 0.55), { stroke: withAlpha(ACCENT, 0.4), strokeWidth: 2 });
  text(ctx, 'ground truth', 222, legY + 16, { size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
  fillRound(ctx, 440, legY, 30, 30, 8, soft(ALT, 0.55), { stroke: withAlpha(ALT, 0.4), strokeWidth: 2 });
  text(ctx, 'prediction', 482, legY + 16, { size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
  fillRound(ctx, 660, legY, 30, 30, 8, ACCENT, { stroke: PALETTE.white, strokeWidth: 2.5 });
  text(ctx, 'overlap', 702, legY + 16, { size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
  ctx.restore();

  // IoU fraction below the grid.
  const fracY = gridY + GRID_W + 60;
  const fracA = segEase(beat.local, 2.0, 2.6, easeOut);
  if (fracA > 0) {
    ctx.save();
    ctx.globalAlpha *= fracA;

    // Card background.
    fillRound(ctx, 152, fracY, 776, 240, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });

    // Numerator: intersection mini-grid (2×2 glowing cells), centered at x 275.
    const nx = 236;
    const ny = fracY + 52;
    const nc = 36;
    const ng = 5;
    text(ctx, 'intersection', 275, fracY + 34, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center' });
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        fillRound(ctx, nx + c * (nc + ng), ny + r * (nc + ng), nc, nc, 8, ACCENT, { stroke: PALETTE.white, strokeWidth: 2 });
      }
    }
    text(ctx, '4 cells', 275, ny + 2 * nc + ng + 28, { size: 26, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center' });

    // Division sign between numerator and denominator.
    text(ctx, '÷', 400, fracY + 120, { size: 44, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle' });

    // Denominator: union mini-grid (the actual union shape), centered at x 530.
    const dx = 464;
    const dy = fracY + 52;
    text(ctx, 'union', 530, fracY + 34, { size: 26, weight: 700, family: 'mono', color: ALT, align: 'center' });
    const uc = 30;
    const ug = 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        // Union shape: GT 3×3 at top-left plus PR 3×3 shifted by (1,1).
        const inU = (r <= 2 && c <= 2) || (r >= 1 && c >= 1);
        if (!inU) continue;
        const isInter = r >= 1 && r <= 2 && c >= 1 && c <= 2;
        fillRound(ctx, dx + c * (uc + ug), dy + r * (uc + ug), uc, uc, 6,
          isInter ? soft(ACCENT, 0.35) : withAlpha(ALT, 0.16), {
            stroke: isInter ? withAlpha(ACCENT, 0.55) : withAlpha(ALT, 0.45),
            strokeWidth: 1.5,
          });
      }
    }
    text(ctx, '14 cells', 530, dy + 4 * uc + 3 * ug + 28, { size: 26, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center' });

    // Equals + result.
    text(ctx, '=', 665, fracY + 120, { size: 40, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle' });
    text(ctx, IOU_SEE.toFixed(2), 805, fracY + 120, { size: 56, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle' });

    ctx.restore();
  }
}

// ── Test: options with traps ruled out ───────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY IoU OVER PIXEL ACCURACY?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'FP is in the denominator: TP/(TP+FP+FN)',
    C: 'tiny regions barely move accuracy at all',
    D: 'accuracy counts TP and TN in its numerator',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 32, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 8;
      fillRound(ctx, 72, noteY, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 25, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 56;
    }
    y += card.h + 30;
  });

  // Hint chip.
  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: predict all background on a tiny-object image', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer B + accuracy flat vs IoU climbing ────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text,
    state: 'correct', accent: ACCENT, size: 32, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optB.letter,
    text: 'Predicting background everywhere yields high accuracy while foreground IoU collapses toward zero.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  // Side-by-side bars: accuracy stays flat, IoU climbs.
  const barsTop = 232 + card.h + 16 + banner.h + 50;
  const barsA = segEase(beat.local, 0.6, 1.2, easeOut);
  if (barsA <= 0) return;

  ctx.save();
  ctx.globalAlpha *= barsA;

  const barX = 200;
  const barW = 680;
  const barH = 64;

  // Bar 1: Pixel accuracy — fills to 99% and stays flat.
  const accY = barsTop;
  text(ctx, 'pixel accuracy', barX, accY - 14, { size: 28, weight: 700, family: 'body', color: PALETTE.inkSoft });
  fillRound(ctx, barX, accY, barW, barH, barH / 2, withAlpha(PALETTE.ink, 0.06), {});
  const accFill = segEase(beat.local, 0.8, 1.5, easeOut);
  const accW = barW * 0.99 * accFill;
  fillRound(ctx, barX, accY, Math.max(barH, accW), barH, barH / 2, soft(GOOD, 0.3), {
    stroke: withAlpha(GOOD, 0.4), strokeWidth: 2,
  });
  const accVal = 0.99;
  text(ctx, `${(accVal * 100).toFixed(0)}%`, barX + barW + 20, accY + barH / 2, {
    size: 36, weight: 800, family: 'display', color: PALETTE.greenInk, baseline: 'middle',
    alpha: accFill,
  });
  text(ctx, 'true negatives dominate', barX + barW / 2, accY + barH + 34, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: accFill,
  });

  // Bar 2: Foreground IoU — starts at 0, climbs as prediction improves.
  const iouY = accY + barH + 160;
  text(ctx, 'foreground IoU', barX, iouY - 14, { size: 28, weight: 700, family: 'body', color: PALETTE.inkSoft });
  fillRound(ctx, barX, iouY, barW, barH, barH / 2, withAlpha(PALETTE.ink, 0.06), {});
  const iouProgress = segEase(beat.local, 1.2, 3.2, easeInOut);
  const iouVal = 0.75 * iouProgress;
  const iouW = barW * iouVal;
  const iouColor = iouVal < 0.3 ? BAD : iouVal < 0.6 ? ALT : ACCENT;
  if (iouW > 2) {
    fillRound(ctx, barX, iouY, Math.max(barH * 0.3, iouW), barH, barH / 2, soft(iouColor, 0.3), {
      stroke: withAlpha(iouColor, 0.5), strokeWidth: 2,
    });
  }
  text(ctx, iouVal.toFixed(2), barX + barW + 20, iouY + barH / 2, {
    size: 36, weight: 800, family: 'display', color: iouColor, baseline: 'middle',
  });
  text(ctx, iouVal < 0.3 ? 'prediction misses the object' : iouVal < 0.6 ? 'overlap improving' : 'real overlap measured', barX + barW / 2, iouY + barH + 34, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  // Summary insight below both bars.
  const divY = iouY + barH + 110;
  const divA = segEase(beat.local, 1.8, 2.3, easeOut);
  if (divA > 0) {
    ctx.save();
    ctx.globalAlpha *= divA;
    pill(ctx, 'accuracy barely moves  ·  IoU tells the truth', 540, divY, {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 14, align: 'center',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Recap: big takeaway + formula + chips ────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big two-line takeaway.
  const y0 = 460;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Background lies.', 0, 0, {
    size: 96, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'IoU tells the truth.', 0, 120, {
    size: 96, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -320, 160, 640 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card.
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 760;
  fillRound(ctx, 152, fy, 776, 130, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'IoU = TP / (TP + FP + FN)', 540, fy + 65, {
    size: 44, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips.
  const chips = [
    { label: 'accuracy counts true negatives', col: PALETTE.slate },
    { label: 'IoU ignores true negatives', col: ACCENT },
    { label: 'imbalance exposes accuracy', col: ALT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 960 + i * 76, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 28, padX: 28, padY: 15, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.3, 1.8, easeOut);
  if (mP > 0) {
    text(ctx, 'all-background prediction: 99% accuracy, 0% IoU', 540, 1260, {
      size: 27, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 9,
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
