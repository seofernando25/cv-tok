// Q25 · CNN Building Blocks — Deconvnet max-pooling switches record argmax positions
// so unpooling can restore activations to their exact winning cells, sharply.
//
// Visual arc:
//   hook  — one 2×2 window: the max survives, its location evaporates into a "?" cloud
//   see   — 4×4 grid → four 2×2 windows → winners light up → amber switch tokens (1–4)
//           snap onto each winner → pooled 2×2 forms below
//   test  — options A/B/D ruled out (BatchNorm? dropout? channel padding?), C stays warm
//   why   — answer banner for C + unpooling beams: pooled value → switch token → exact cell.
//           Sharp green hits vs a red blur-cloud showing what random switches would do.
//   recap — "Save the switch." + pooled+switch→cell equation + chips

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp,
  segEase, easeInOut, easeOut, easeOutBack, pop,
  text, wrapText, pill, fillRound, circle, line, arrow,
  choiceCard, answerBanner, questionCard, drawCheck, drawCross,
} from '../lib/kit.js';

import {
  ACCENT, SWITCH_COL, SHARP_COL, BLUR_COL,
  GRID, SWITCHES, POOLED, MAX_VAL,
  CELL, GAP, cellRect, gridSize, switchOffset, winnerCell,
  drawCell, drawSwitchToken, drawWindowOutline, drawBeam, drawBlurCloud, drawPoolArrow,
} from './q25.helpers.js';

// ── Hook: one window, value kept / position lost ─────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q25',
  });

  const top = card.y + card.h + 80;
  const reveal = segEase(beat.local, 0.6, 1.4, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  // Enlarged 2×2 window (the top-left window of the grid: values 3,7,5,1)
  const big = 150;
  const bgap = 18;
  const wx = 540 - (2 * big + bgap) / 2;
  const wy = top;
  const windowVals = [[3, 7], [5, 1]];
  const winMax = 7;
  const winMaxPos = { col: 1, row: 0 }; // TR

  // Window label
  pill(ctx, 'ONE 2×2 POOLING WINDOW', 540, wy - 56, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 20, padY: 11,
    align: 'center', letterSpacing: 1.2,
  });

  // Draw the four cells
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const rect = {
        x: wx + c * (big + bgap), y: wy + r * (big + bgap),
        w: big, h: big,
        cx: wx + c * (big + bgap) + big / 2,
        cy: wy + r * (big + bgap) + big / 2,
      };
      const val = windowVals[r][c];
      const isMax = val === winMax;
      const cellAppear = segEase(beat.local, 0.7 + (r * 2 + c) * 0.1, 1.1 + (r * 2 + c) * 0.1, easeOut);
      const isWin = isMax ? segEase(beat.local, 1.3, 1.7, easeOut) : 0;

      drawCell(ctx, rect, {
        fill: isMax ? mix(PALETTE.white, soft(ACCENT, 0.3), isWin) : PALETTE.white,
        stroke: isMax ? withAlpha(ACCENT, 0.3 + 0.5 * isWin) : withAlpha(PALETTE.hairline, 0.8),
        strokeWidth: isMax ? 3 + 2 * isWin : 2.5,
        alpha: cellAppear,
        value: val,
        valueColor: isMax && isWin > 0.5 ? ACCENT : PALETTE.ink,
        valueSize: 52,
        glow: isMax ? isWin : 0,
        scale: 0.8 + 0.2 * cellAppear,
      });

      // Crown the max — ring + side tag (kept clear of the window label above)
      if (isMax && isWin > 0.3) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 4);
        circle(ctx, rect.cx, rect.cy, big * 0.62 + pulse * 6, {
          stroke: withAlpha(ACCENT, 0.4 * isWin), width: 3,
        });
        pill(ctx, 'MAX', rect.x + rect.w + 14, rect.cy - 22, {
          bg: ACCENT, fg: PALETTE.white, size: 26, padX: 16, padY: 10,
          align: 'left', alpha: isWin,
        });
      }
    }
  }

  // Arrow down to pooled result
  const arrowP = segEase(beat.local, 1.6, 2.1, easeOut);
  const poolY = wy + 2 * big + bgap + 90;
  const poolX = 540;
  if (arrowP > 0) {
    arrow(ctx, poolX, wy + 2 * big + bgap + 10, poolX, poolY - 50, {
      color: PALETTE.muted, width: 5, head: 20, progress: arrowP, dash: [8, 8],
    });
    text(ctx, 'max-pool', poolX + 24, (wy + 2 * big + bgap + poolY - 50) / 2, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted,
      align: 'left', baseline: 'middle', alpha: arrowP,
    });
  }

  // Pooled result cell
  const poolAppear = segEase(beat.local, 1.9, 2.3, easeOut);
  if (poolAppear > 0) {
    const pr = { x: poolX - 75, y: poolY - 20, w: 150, h: 150, cx: poolX, cy: poolY + 55 };
    drawCell(ctx, pr, {
      fill: soft(ACCENT, 0.25), stroke: ACCENT, strokeWidth: 4,
      alpha: poolAppear, value: winMax, valueColor: ACCENT, valueSize: 56,
      scale: 0.7 + 0.3 * poolAppear,
    });
    pill(ctx, 'value kept', poolX, poolY + 150, {
      bg: soft(SHARP_COL, 0.88), fg: SHARP_COL, size: 26, padX: 20, padY: 12,
      align: 'center', alpha: poolAppear,
    });
    drawCheck(ctx, poolX + 110, poolY + 166, 16, { color: SHARP_COL, width: 6, alpha: poolAppear });
  }

  // The lost position — a "?" cloud off to the right
  const lostP = segEase(beat.local, 2.2, 2.7, easeOut);
  if (lostP > 0) {
    const lx = 820;
    const ly = poolY + 55;
    drawBlurCloud(ctx, lx, ly, 70, { alpha: lostP * 0.8, color: BLUR_COL, count: 10, seed: 3 });
    text(ctx, '?', lx, ly + 4, {
      size: 72, weight: 800, family: 'display', color: BLUR_COL,
      align: 'center', baseline: 'middle', alpha: lostP,
    });
    pill(ctx, 'position lost', lx, ly + 90, {
      bg: soft(BLUR_COL, 0.9), fg: PALETTE.redInk, size: 26, padX: 20, padY: 12,
      align: 'center', alpha: lostP,
    });
    drawCross(ctx, lx + 118, ly + 106, 14, { color: BLUR_COL, width: 6, alpha: lostP });
    // Dashed line from window to the "?" showing the lost info
    ctx.save();
    ctx.globalAlpha *= lostP * 0.5;
    ctx.setLineDash([6, 10]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = BLUR_COL;
    ctx.beginPath();
    ctx.moveTo(wx + 2 * big + bgap + 10, wy + big / 2);
    ctx.bezierCurveTo(wx + 2 * big + 80, wy + big / 2, lx - 100, ly - 80, lx - 50, ly - 30);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// ── See: build the full forward pass ─────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'FORWARD PASS · SAVE THE SWITCHES', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    letterSpacing: 1.2, alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const gs = gridSize(4);
  const gx = 540 - gs / 2;
  const gy = 310;

  // Phase timings (normalized 0→1 within the beat)
  const cellsIn = segEase(p, 0.02, 0.18, easeOut);
  const windowsIn = segEase(p, 0.18, 0.32, easeInOut);
  const winnersIn = segEase(p, 0.32, 0.58, easeOut);
  const switchesIn = segEase(p, 0.55, 0.75, easeOutBack);
  const pooledIn = segEase(p, 0.75, 0.95, easeOut);

  // ── 4×4 activation grid ──
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const rect = cellRect(gx, gy, c, r);
      const idx = r * 4 + c;
      const cellA = segEase(p, 0.02 + idx * 0.008, 0.14 + idx * 0.008, easeOut);
      const val = GRID[r][c];

      // Check if this cell is a winner in its window
      const wr = Math.floor(r / 2);
      const wc = Math.floor(c / 2);
      const win = winnerCell(wr, wc);
      const isWinner = win.col === c && win.row === r;
      const winA = isWinner ? segEase(p, 0.32 + (wr * 2 + wc) * 0.06, 0.44 + (wr * 2 + wc) * 0.06, easeOut) : 0;

      drawCell(ctx, rect, {
        fill: isWinner ? mix(PALETTE.white, soft(ACCENT, 0.35), winA) : PALETTE.white,
        stroke: isWinner ? withAlpha(ACCENT, 0.25 + 0.55 * winA) : withAlpha(PALETTE.hairline, 0.7),
        strokeWidth: isWinner ? 2.5 + 2.5 * winA : 2,
        alpha: cellA,
        value: val,
        valueColor: isWinner && winA > 0.4 ? ACCENT : PALETTE.inkSoft,
        valueSize: 40,
        glow: isWinner ? winA * 0.8 : 0,
      });
    }
  }

  // ── Window outlines ──
  for (let wr = 0; wr < 2; wr++) {
    for (let wc = 0; wc < 2; wc++) {
      const wIdx = wr * 2 + wc;
      const wA = segEase(p, 0.18 + wIdx * 0.03, 0.30 + wIdx * 0.03, easeInOut);
      drawWindowOutline(ctx, gx, gy, wr, wc, {
        alpha: wA * 0.7, color: withAlpha(ACCENT, 0.5), width: 3,
        dash: [10, 8], progress: wA,
      });
    }
  }

  // ── Switch tokens on winners ──
  for (let wr = 0; wr < 2; wr++) {
    for (let wc = 0; wc < 2; wc++) {
      const wIdx = wr * 2 + wc;
      const win = winnerCell(wr, wc);
      const rect = cellRect(gx, gy, win.col, win.row);
      const swA = segEase(p, 0.55 + wIdx * 0.05, 0.70 + wIdx * 0.05, easeOutBack);
      if (swA <= 0) continue;

      // Position token at the top-right corner of the winning cell
      const tx = rect.x + rect.w - 6;
      const ty = rect.y + 6;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + wIdx);
      drawSwitchToken(ctx, tx, ty, win.sw, {
        alpha: clamp(swA), scale: 0.6 + 0.4 * clamp(swA), pulse: swA >= 1 ? pulse * 0.5 : 0,
      });
    }
  }

  // ── Pooled 2×2 grid below ──
  const ps = gridSize(2);
  const px = 540 - ps / 2;
  const py = gy + gs + 90;

  // Pooling arrows from grid to pooled
  for (let wc = 0; wc < 2; wc++) {
    const arrA = segEase(p, 0.72 + wc * 0.04, 0.85 + wc * 0.04, easeOut);
    const srcX = gx + wc * 2 * (CELL + GAP) + CELL + GAP / 2;
    const dstX = px + wc * (CELL + GAP) + CELL / 2;
    drawPoolArrow(ctx, (srcX + dstX) / 2, gy + gs + 10, py - 16, {
      alpha: arrA, color: withAlpha(ACCENT, 0.6), progress: arrA,
    });
  }

  // Pooled cells
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const rect = cellRect(px, py, c, r);
      const pIdx = r * 2 + c;
      const pA = segEase(p, 0.78 + pIdx * 0.04, 0.92 + pIdx * 0.04, easeOut);
      drawCell(ctx, rect, {
        fill: soft(ACCENT, 0.3), stroke: ACCENT, strokeWidth: 3.5,
        alpha: pA, value: POOLED[r][c], valueColor: ACCENT, valueSize: 48,
        scale: 0.7 + 0.3 * pA,
      });
      // Small switch number badge on each pooled cell
      if (pA > 0.5) {
        const swNum = SWITCHES[r][c] + 1;
        drawSwitchToken(ctx, rect.x + rect.w - 4, rect.y + 4, swNum, {
          alpha: (pA - 0.5) * 2, scale: 0.7,
        });
      }
    }
  }

  // Labels
  const lblA = segEase(p, 0.3, 0.5, easeOut);
  ctx.save();
  ctx.globalAlpha *= lblA;
  text(ctx, '4×4 activations', gx - 16, gy + gs / 2, {
    size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft,
    align: 'right', baseline: 'middle',
  });
  ctx.restore();

  const poolLblA = segEase(p, 0.85, 1.0, easeOut);
  ctx.save();
  ctx.globalAlpha *= poolLblA;
  text(ctx, 'pooled 2×2', px - 16, py + ps / 2, {
    size: 26, weight: 700, family: 'body', color: ACCENT,
    align: 'right', baseline: 'middle',
  });
  ctx.restore();

  // Bottom caption strip
  const capA = segEase(p, 0.6, 0.8, easeOut);
  if (capA > 0) {
    pill(ctx, 'switch = which cell won (1=TL, 2=TR, 3=BL, 4=BR)', 540, py + ps + 30, {
      bg: soft(SWITCH_COL, 0.88), fg: shade(SWITCH_COL, -0.25), size: 26, padX: 22, padY: 12,
      align: 'center', alpha: capA,
    });
  }
}

// ── Test: rule out the traps ─────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHAT DO SWITCHES ACTUALLY DO?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'BatchNorm came after Deconvnet',
    B: 'dropout is a training regularizer',
    D: 'switches are spatial, not channel',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.22, 1.5 + i * 0.22, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.94), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 25, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk,
        align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 54;
    }
    y += card.h + 16;
  });

  // Hint chip at the bottom
  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: pooling forgets WHERE the max came from', 540, Math.min(y + 10, 1280), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14,
      align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer + sharp unpooling beams ──────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const p = beat.p;
  const optC = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optC.letter, text: optC.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optC.letter,
    text: 'Switches route pooled values to exact winning cells. Random switches blur.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 26,
  });

  // ── Unpooling visual (fixed positions to avoid overlap) ──
  const visA = segEase(beat.local, 0.25, 0.7, easeOut);
  if (visA <= 0) return;

  ctx.save();
  ctx.globalAlpha *= visA;

  // Fixed layout: pill at 520, grid at 580, pooled below
  const c2 = 100;
  const g2 = 12;
  const gs = gridSize(4, c2, g2);       // 4*100 + 3*12 = 436
  const gx = 540 - gs / 2;
  const gy = 580;
  const ps = gridSize(2, c2, g2);       // 2*100 + 12 = 212
  const px = 540 - ps / 2;
  const py = gy + gs + 44;              // 580 + 436 + 44 = 1060; bottom = 1272

  // Section label — clear of the grid top
  pill(ctx, 'BACKWARD PASS · UNPOOL WITH SWITCHES', 540, 516, {
    bg: soft(SHARP_COL, 0.9), fg: SHARP_COL, size: 26, padX: 20, padY: 11,
    align: 'center', letterSpacing: 1,
  });

  // Draw 4×4 grid (winners glow green as beams hit)
  const beamStart = 0.22;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const rect = cellRect(gx, gy, c, r, c2, g2);
      const val = GRID[r][c];
      const wr = Math.floor(r / 2);
      const wc = Math.floor(c / 2);
      const win = winnerCell(wr, wc);
      const isWinner = win.col === c && win.row === r;

      const wIdx = wr * 2 + wc;
      const beamP = segEase(p, beamStart + wIdx * 0.11, beamStart + 0.16 + wIdx * 0.11, easeInOut);
      const hitA = isWinner ? beamP : 0;

      drawCell(ctx, rect, {
        fill: isWinner ? mix(PALETTE.white, soft(SHARP_COL, 0.3), hitA) : withAlpha(PALETTE.white, 0.7),
        stroke: isWinner ? withAlpha(SHARP_COL, 0.3 + 0.6 * hitA) : withAlpha(PALETTE.hairline, 0.5),
        strokeWidth: isWinner ? 2.5 + 2 * hitA : 2,
        alpha: 1,
        value: val,
        valueColor: isWinner && hitA > 0.3 ? SHARP_COL : PALETTE.muted,
        valueSize: 34,
        glow: isWinner ? hitA : 0,
      });

      if (isWinner) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 4 + wIdx * 1.3);
        drawSwitchToken(ctx, rect.x + rect.w - 4, rect.y + 4, win.sw, {
          alpha: 1, scale: 0.72, pulse: beamP > 0.5 ? pulse * 0.6 : 0,
        });
      }
    }
  }

  // Draw pooled 2×2
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const rect = cellRect(px, py, c, r, c2, g2);
      drawCell(ctx, rect, {
        fill: soft(ACCENT, 0.3), stroke: ACCENT, strokeWidth: 3,
        alpha: 1, value: POOLED[r][c], valueColor: ACCENT, valueSize: 40,
      });
      drawSwitchToken(ctx, rect.x + rect.w - 4, rect.y + 4, SWITCHES[r][c] + 1, {
        alpha: 1, scale: 0.62,
      });
    }
  }

  // ── Beams: pooled cell → winning cell ──
  for (let wr = 0; wr < 2; wr++) {
    for (let wc = 0; wc < 2; wc++) {
      const wIdx = wr * 2 + wc;
      const beamP = segEase(p, beamStart + wIdx * 0.11, beamStart + 0.16 + wIdx * 0.11, easeInOut);
      if (beamP <= 0) continue;

      const win = winnerCell(wr, wc);
      const winRect = cellRect(gx, gy, win.col, win.row, c2, g2);
      const poolRect = cellRect(px, py, wc, wr, c2, g2);

      const sx = poolRect.cx;
      const sy = poolRect.y;
      const tx = winRect.cx;
      const ty = winRect.y + winRect.h;

      drawBeam(ctx, sx, sy, tx, ty, {
        t, color: SHARP_COL, width: 5, alpha: 0.9,
        progress: beamP, dash: [10, 8], flowDots: true, dotCount: 3, dotSize: 6,
      });

      if (beamP > 0.85) {
        const impact = (beamP - 0.85) / 0.15;
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        circle(ctx, winRect.cx, winRect.cy, c2 * 0.55 + pulse * 8, {
          stroke: withAlpha(SHARP_COL, 0.6 * impact), width: 4,
        });
      }
    }
  }

  // ── Side annotations: sharp (left) vs blur (right) ──
  // Appear early enough to be visible within the beat
  const annoA = segEase(p, 0.55, 0.75, easeOut);
  if (annoA > 0) {
    const midY = gy + gs / 2;

    // Left: saved switches = sharp
    ctx.save();
    ctx.globalAlpha *= annoA;
    const lx = 130;
    drawCheck(ctx, lx, midY - 40, 22, { color: SHARP_COL, width: 7 });
    text(ctx, 'saved', lx, midY + 2, {
      size: 26, weight: 700, family: 'mono', color: SHARP_COL,
      align: 'center', baseline: 'middle',
    });
    text(ctx, 'switches', lx, midY + 34, {
      size: 26, weight: 700, family: 'mono', color: SHARP_COL,
      align: 'center', baseline: 'middle',
    });
    text(ctx, '= sharp', lx, midY + 66, {
      size: 26, weight: 700, family: 'mono', color: SHARP_COL,
      align: 'center', baseline: 'middle',
    });
    ctx.restore();

    // Right: random switches = blur
    ctx.save();
    ctx.globalAlpha *= annoA;
    const rx = 924;
    const ry = midY - 36;
    drawBlurCloud(ctx, rx, ry, 46, { alpha: 0.7, color: BLUR_COL, count: 8, seed: 7 });
    drawCross(ctx, rx, ry, 20, { color: BLUR_COL, width: 7 });
    text(ctx, 'random', rx, ry + 62, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.redInk,
      align: 'center', baseline: 'middle',
    });
    text(ctx, 'switches', rx, ry + 94, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.redInk,
      align: 'center', baseline: 'middle',
    });
    text(ctx, '= blur', rx, ry + 126, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.redInk,
      align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── Recap: the one rule to remember ──────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13,
    align: 'center', letterSpacing: 2,
  });

  // Big rule
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Save the', 0, 0, {
    size: 120, weight: 800, family: 'display', color: PALETTE.ink,
    align: 'center', letterSpacing: -3,
  });
  text(ctx, 'switch.', 0, 140, {
    size: 120, weight: 800, family: 'display', color: ACCENT,
    align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -240, 180, 480 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Visual equation: [pooled] + [switch] → [exact cell]
  const eqA = segEase(beat.local, 0.5, 1.1, easeOut);
  if (eqA > 0) {
    ctx.save();
    ctx.globalAlpha *= eqA;
    const eqY = 780;
    const eqH = 180;
    fillRound(ctx, 152, eqY, 776, eqH, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });

    // Pooled value cell
    const pvX = 260;
    drawCell(ctx, { x: pvX - 50, y: eqY + 30, w: 100, h: 100, cx: pvX, cy: eqY + 80 }, {
      fill: soft(ACCENT, 0.3), stroke: ACCENT, strokeWidth: 3,
      value: 7, valueColor: ACCENT, valueSize: 36,
    });
    text(ctx, 'pooled', pvX, eqY + 150, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted,
      align: 'center', baseline: 'middle',
    });

    // Plus sign
    text(ctx, '+', 400, eqY + 80, {
      size: 48, weight: 800, family: 'display', color: PALETTE.muted,
      align: 'center', baseline: 'middle',
    });

    // Switch token
    const swX = 520;
    drawSwitchToken(ctx, swX, eqY + 80, 2, { alpha: 1, scale: 1.3 });
    text(ctx, 'switch', swX, eqY + 150, {
      size: 26, weight: 700, family: 'mono', color: shade(SWITCH_COL, -0.2),
      align: 'center', baseline: 'middle',
    });

    // Arrow
    arrow(ctx, 580, eqY + 80, 680, eqY + 80, {
      color: PALETTE.inkSoft, width: 5, head: 20,
    });

    // Result: exact cell (green)
    const rsX = 780;
    drawCell(ctx, { x: rsX - 50, y: eqY + 30, w: 100, h: 100, cx: rsX, cy: eqY + 80 }, {
      fill: soft(SHARP_COL, 0.25), stroke: SHARP_COL, strokeWidth: 4,
      value: 7, valueColor: SHARP_COL, valueSize: 36, glow: 0.6,
    });
    text(ctx, 'exact cell', rsX, eqY + 150, {
      size: 26, weight: 700, family: 'mono', color: SHARP_COL,
      align: 'center', baseline: 'middle',
    });

    ctx.restore();
  }

  // Supporting chips
  const chips = [
    { label: 'argmax positions', col: ACCENT },
    { label: 'sharp unpooling', col: SHARP_COL },
    { label: 'Zeiler & Fergus 2014', col: SWITCH_COL },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.9 + i * 0.18, 1.4 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1020 + i * 76, {
      bg: soft(chip.col, 0.88),
      fg: chip.col === PALETTE.red ? PALETTE.redInk : shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic
  const mP = segEase(beat.local, 1.4, 1.9, easeOut);
  if (mP > 0) {
    text(ctx, 'pooling keeps the what · switches keep the where', 540, 1290, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted,
      align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 25,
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
