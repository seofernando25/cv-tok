// Q34 · Detection & Segmentation — Faster R-CNN replaces the slow external Selective Search
// proposal step with a learned Region Proposal Network (RPN) that slides over shared CNN
// feature maps, scoring multi-aspect anchor boxes.
//
// Visual arc:
//   hook:  question card + a race: slow external Selective Search vs fast in-house RPN,
//          with a network-boundary diagram reinforcing "outside vs inside"
//   see:   car → shared CNN backbone → feature map; a 3×3 RPN window slides across the grid,
//          multi-aspect anchor boxes light up and score, top proposals flow to RoI pooling
//   test:  options A/B/C ruled out (Viola-Jones, CornerNet, global pooling destroys layout)
//   why:   answer banner D + one large mechanism card: shared features → RPN cell with
//          anchors → refined proposals
//   recap: "Proposals move in-house" + supporting chips

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, seg, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng, text, pill, fillRound, strokeRound,
  circle, line, arrow, flow, choiceCard, answerBanner, questionCard, View3D,
  drawCross, drawCheck,
} from '../lib/kit.js';

const ACCENT = PALETTE.rose;
const GREY = PALETTE.slate;

// ── Precomputed deterministic data (outside draw) ────────────────────────────

// Feature map grid dimensions
const FM_COLS = 5;
const FM_ROWS = 4;

// Anchor aspect ratios [widthMult, heightMult] relative to a base box
const ANCHORS = [
  { w: 0.55, h: 1.0, label: '1:2', name: 'tall' },
  { w: 1.0, h: 1.0, label: '1:1', name: 'square' },
  { w: 1.0, h: 0.55, label: '2:1', name: 'wide' },
];

// Deterministic objectness scores per cell per anchor
const rand = rng(34);
const SCORES = Array.from({ length: FM_ROWS }, () =>
  Array.from({ length: FM_COLS }, () => ANCHORS.map(() => 0.08 + rand() * 0.87)),
);

// Per-cell max score (for heat tinting)
const CELL_MAX = SCORES.map((row) => row.map((cell) => Math.max(...cell)));

// RPN sliding window positions (3×3 window top-left corner on the 5×4 grid)
const RPN_POSITIONS = [];
for (let r = 0; r <= FM_ROWS - 3; r++) {
  for (let c = 0; c <= FM_COLS - 3; c++) {
    RPN_POSITIONS.push({ col: c, row: r });
  }
}

// ── Shared helpers ───────────────────────────────────────────────────────────

/** Draw a simple car icon centred at (cx, cy). */
function drawCar(ctx, cx, cy, s, alpha = 1, col = ACCENT) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  fillRound(ctx, -32, -30, 56, 26, 10, soft(col, 0.25), { stroke: col, strokeWidth: 3 });
  fillRound(ctx, -56, -8, 112, 32, 12, col, {});
  circle(ctx, -32, 28, 13, { fill: PALETTE.ink });
  circle(ctx, 32, 28, 13, { fill: PALETTE.ink });
  circle(ctx, -32, 28, 5, { fill: PALETTE.paper });
  circle(ctx, 32, 28, 5, { fill: PALETTE.paper });
  ctx.restore();
}

/** Draw a stack of CNN backbone slabs (isometric flavour, 2D). */
function drawBackboneSlabs(ctx, cx, cy, s, alpha = 1, col = ACCENT) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const slabs = [
    { dx: -22, dy: 8, w: 72, h: 52, fill: soft(col, 0.55) },
    { dx: 0, dy: 0, w: 60, h: 44, fill: soft(col, 0.35) },
    { dx: 20, dy: -8, w: 48, h: 36, fill: col },
  ];
  for (const slab of slabs) {
    fillRound(ctx, slab.dx - slab.w / 2, slab.dy - slab.h / 2, slab.w, slab.h, 10, slab.fill, {
      stroke: withAlpha(PALETTE.white, 0.7), strokeWidth: 2,
    });
  }
  ctx.restore();
}

/** Draw a mini feature-map grid icon. */
function drawMiniFM(ctx, cx, cy, s, alpha = 1, col = ACCENT) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const n = 4;
  const cell = 14;
  const gap = 3;
  const total = n * cell + (n - 1) * gap;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const x = -total / 2 + c * (cell + gap);
      const y = -total / 2 + r * (cell + gap);
      const hot = (r * n + c) % 5 === 0;
      fillRound(ctx, x, y, cell, cell, 3, hot ? col : soft(col, 0.7), {});
    }
  }
  ctx.restore();
}

/** Draw an anchor box rectangle centred at (cx, cy) with given pixel dimensions. */
function anchorRect(ctx, cx, cy, w, h, { col = ACCENT, width = 4, alpha = 1, fill = null, dash = null, radius = 8 } = {}) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  if (fill) fillRound(ctx, x, y, w, h, radius, fill, { alpha });
  strokeRound(ctx, x, y, w, h, radius, col, width, { alpha, dash });
  return { x, y, w, h };
}

// ── HOOK: question + slow-external vs fast-in-house race ─────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q34',
  });

  const raceTop = card.y + card.h + 60;
  const reveal = segEase(beat.local, 0.5, 1.1, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  text(ctx, 'SAME IMAGE. TWO PROPOSAL ENGINES.', 540, raceTop, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', letterSpacing: 2,
  });

  const barX = 72;
  const barW = 936;
  const barH = 56;

  // ── Bar 1: Selective Search (external, slow, grey) ──
  const ssLabelY = raceTop + 44;
  const ssY = ssLabelY + 36;
  const ssP = seg(beat.local, 0.7, 99);
  const ssCrawl = clamp(ssP * 0.55);

  // Label above bar, left-aligned
  text(ctx, 'Selective Search', barX, ssLabelY, {
    size: 30, weight: 700, family: 'body', color: GREY, align: 'left', baseline: 'middle',
  });
  pill(ctx, 'external · offline', barX + 250, ssLabelY - 20, {
    bg: withAlpha(GREY, 0.12), fg: GREY, size: 26, padX: 16, padY: 8, align: 'left',
  });
  const ssMs = Math.round(200 + ssCrawl * 1800);
  text(ctx, `~${ssMs} ms`, barX + barW, ssLabelY, {
    size: 28, weight: 700, family: 'mono', color: GREY, align: 'right', baseline: 'middle',
  });

  fillRound(ctx, barX, ssY, barW, barH, barH / 2, withAlpha(PALETTE.paperDeep, 0.95), {
    stroke: withAlpha(PALETTE.hairline, 0.7), strokeWidth: 2,
  });
  const ssFillW = Math.max(barH, barW * ssCrawl);
  fillRound(ctx, barX, ssY, ssFillW, barH, barH / 2, withAlpha(GREY, 0.4), {});
  const ssDots = Math.floor(ssCrawl * 10);
  for (let i = 0; i < ssDots; i++) {
    const dx = barX + 24 + (i / 10) * (ssFillW - 48);
    circle(ctx, dx, ssY + barH / 2, 5, { fill: withAlpha(PALETTE.white, 0.65) });
  }

  // ── Bar 2: RPN (in-house, fast, rose) ──
  const rpnLabelY = ssY + barH + 44;
  const rpnY = rpnLabelY + 36;
  const rpnP = segEase(beat.local, 0.7, 1.7, easeOut);

  text(ctx, 'RPN', barX, rpnLabelY, {
    size: 30, weight: 800, family: 'body', color: ACCENT, align: 'left', baseline: 'middle',
  });
  pill(ctx, 'in-house · learned', barX + 100, rpnLabelY - 20, {
    bg: soft(ACCENT, 0.85), fg: ACCENT, size: 26, padX: 16, padY: 8, align: 'left',
  });
  text(ctx, '~10 ms', barX + barW, rpnLabelY, {
    size: 28, weight: 800, family: 'mono', color: ACCENT, align: 'right', baseline: 'middle',
    alpha: rpnP,
  });

  fillRound(ctx, barX, rpnY, barW, barH, barH / 2, withAlpha(PALETTE.paperDeep, 0.95), {
    stroke: withAlpha(PALETTE.hairline, 0.7), strokeWidth: 2,
  });
  const rpnFillW = Math.max(barH, barW * rpnP);
  if (rpnP > 0.02) {
    fillRound(ctx, barX, rpnY, rpnFillW, barH, barH / 2, ACCENT, {
      shadow: { color: withAlpha(ACCENT, 0.35), blur: 18, y: 4 },
    });
    flow(ctx, [[barX + 20, rpnY + barH / 2], [barX + rpnFillW - 20, rpnY + barH / 2]], {
      t, count: 6, color: PALETTE.white, size: 6, speed: 1.2, alpha: rpnP,
    });
  }
  const checkP = pop(beat.local, 1.8, 0.4);
  if (checkP > 0) {
    drawCheck(ctx, barX + barW - 34, rpnY + barH / 2, 16, { color: PALETTE.white, width: 6, progress: checkP });
  }

  // ── Network boundary diagram below ──
  const netTop = rpnY + barH + 50;
  const netIn = segEase(beat.local, 1.2, 1.8, easeOut);
  if (netIn > 0) {
    ctx.save();
    ctx.globalAlpha *= netIn;

    const netH = 280;
    const netW = 680; // narrower — leaves room for the external box on the right

    // Dashed boundary = "inside the network"
    ctx.save();
    ctx.setLineDash([10, 8]);
    strokeRound(ctx, barX, netTop, netW, netH, 24, withAlpha(ACCENT, 0.35), 3);
    ctx.restore();
    pill(ctx, 'INSIDE THE NETWORK', barX + netW / 2, netTop - 20, {
      bg: soft(ACCENT, 0.85), fg: ACCENT, size: 26, padX: 20, padY: 10, align: 'center', letterSpacing: 1.5,
    });

    const midNetY = netTop + netH / 2;

    // Car icon on the left (input)
    drawCar(ctx, barX + 80, midNetY - 10, 0.8, 1);
    text(ctx, 'image', barX + 80, netTop + netH - 22, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    });

    // Arrow into backbone
    arrow(ctx, barX + 150, midNetY - 10, barX + 220, midNetY - 10, {
      color: withAlpha(ACCENT, 0.5), width: 4, head: 14,
    });

    // Backbone slabs
    drawBackboneSlabs(ctx, barX + 280, midNetY - 10, 0.9, 1);
    text(ctx, 'shared CNN', barX + 280, netTop + netH - 22, {
      size: 26, weight: 700, family: 'body', color: ACCENT, align: 'center',
    });

    // Arrow to RPN
    arrow(ctx, barX + 350, midNetY - 10, barX + 420, midNetY - 10, {
      color: withAlpha(ACCENT, 0.5), width: 4, head: 14,
    });

    // RPN box (inside, rose, glowing)
    const rpnBoxX = barX + 440;
    const rpnBoxW = 200;
    fillRound(ctx, rpnBoxX, midNetY - 55, rpnBoxW, 90, 18, soft(ACCENT, 0.8), {
      stroke: ACCENT, strokeWidth: 3,
      shadow: { color: withAlpha(ACCENT, 0.25), blur: 20, y: 6 },
    });
    text(ctx, 'RPN', rpnBoxX + rpnBoxW / 2, midNetY - 18, {
      size: 34, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
    });
    text(ctx, 'proposals', rpnBoxX + rpnBoxW / 2, midNetY + 18, {
      size: 26, weight: 600, family: 'body', color: withAlpha(ACCENT, 0.8), align: 'center', baseline: 'middle',
    });

    // External Selective Search — clearly OUTSIDE the dashed boundary, to the right
    const extX = barX + netW + 30;
    const extW = barW - netW - 30;
    const extY = midNetY - 70;
    const extH = 140;
    ctx.save();
    ctx.setLineDash([6, 6]);
    strokeRound(ctx, extX, extY, extW, extH, 16, withAlpha(GREY, 0.4), 2.5);
    ctx.restore();
    text(ctx, 'Selective', extX + extW / 2, extY + 38, {
      size: 26, weight: 700, family: 'body', color: GREY, align: 'center', baseline: 'middle',
    });
    text(ctx, 'Search', extX + extW / 2, extY + 70, {
      size: 26, weight: 700, family: 'body', color: GREY, align: 'center', baseline: 'middle',
    });
    text(ctx, 'outside · slow', extX + extW / 2, extY + 106, {
      size: 26, weight: 600, family: 'mono', color: withAlpha(GREY, 0.7), align: 'center', baseline: 'middle',
    });
    // Cross it out — badge on the top-right corner, not over the text
    const crossP = pop(beat.local, 2.0, 0.4);
    if (crossP > 0) {
      circle(ctx, extX + extW - 8, extY + 8, 24, { fill: PALETTE.red, alpha: crossP });
      drawCross(ctx, extX + extW - 8, extY + 8, 13, { color: PALETTE.white, width: 5, progress: crossP });
    }

    ctx.restore();
  }

  ctx.restore();
}

// ── SEE: pipeline → feature map → RPN slides → anchors score → RoI pool ──────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · THE RPN SLIDES', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  // ── Top pipeline strip: car → backbone → feature map ──
  const pipeY = 290;
  const pipeH = 110;
  const cardW = 270;
  const gap = 55;
  const totalW = 3 * cardW + 2 * gap;
  const x0 = (1080 - totalW) / 2;

  const pipeIn = segEase(beat.local, 0.1, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= pipeIn;

  // Card 1: input image (car)
  const c1x = x0;
  fillRound(ctx, c1x, pipeY, cardW, pipeH, 22, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  drawCar(ctx, c1x + cardW / 2, pipeY + pipeH / 2 - 6, 0.75, 1);
  text(ctx, 'image', c1x + cardW / 2, pipeY + pipeH + 28, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  arrow(ctx, c1x + cardW + 8, pipeY + pipeH / 2, c1x + cardW + gap - 8, pipeY + pipeH / 2, {
    color: withAlpha(ACCENT, 0.5), width: 4, head: 14,
  });

  // Card 2: shared CNN backbone
  const c2x = x0 + cardW + gap;
  fillRound(ctx, c2x, pipeY, cardW, pipeH, 22, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  drawBackboneSlabs(ctx, c2x + cardW / 2, pipeY + pipeH / 2 - 6, 0.9, 1);
  text(ctx, 'shared CNN backbone', c2x + cardW / 2, pipeY + pipeH + 28, {
    size: 26, weight: 700, family: 'body', color: ACCENT, align: 'center',
  });

  arrow(ctx, c2x + cardW + 8, pipeY + pipeH / 2, c2x + cardW + gap - 8, pipeY + pipeH / 2, {
    color: withAlpha(ACCENT, 0.5), width: 4, head: 14,
  });

  // Card 3: feature map
  const c3x = x0 + 2 * (cardW + gap);
  fillRound(ctx, c3x, pipeY, cardW, pipeH, 22, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 20, y: 8 },
  });
  drawMiniFM(ctx, c3x + cardW / 2, pipeY + pipeH / 2 - 6, 1.2, 1);
  text(ctx, 'feature map', c3x + cardW / 2, pipeY + pipeH + 28, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  ctx.restore();

  // ── Main feature map grid ──
  const fmTop = 490;
  const cellW = 168;
  const cellH = 108;
  const cellGap = 12;
  const gridW = FM_COLS * cellW + (FM_COLS - 1) * cellGap;
  const gridH = FM_ROWS * cellH + (FM_ROWS - 1) * cellGap;
  const gx0 = (1080 - gridW) / 2;
  const gy0 = fmTop;

  const gridIn = segEase(beat.local, 0.3, 0.9, easeOut);
  if (gridIn <= 0) return;

  const cellRect = (col, row) => ({
    x: gx0 + col * (cellW + cellGap),
    y: gy0 + row * (cellH + cellGap),
    w: cellW,
    h: cellH,
    cx: gx0 + col * (cellW + cellGap) + cellW / 2,
    cy: gy0 + row * (cellH + cellGap) + cellH / 2,
  });

  // Draw all cells with heat tint + feature activation dots
  ctx.save();
  ctx.globalAlpha *= gridIn;
  for (let r = 0; r < FM_ROWS; r++) {
    for (let c = 0; c < FM_COLS; c++) {
      const rect = cellRect(c, r);
      const cellIn = segEase(beat.local, 0.3 + (r * FM_COLS + c) * 0.025, 0.65 + (r * FM_COLS + c) * 0.025, easeOut);
      ctx.save();
      ctx.globalAlpha *= cellIn;
      const heat = CELL_MAX[r][c];
      const fill = soft(ACCENT, 0.94 - heat * 0.08);
      fillRound(ctx, rect.x, rect.y, rect.w, rect.h, 14, fill, {
        stroke: withAlpha(ACCENT, 0.12 + heat * 0.1), strokeWidth: 2,
      });
      // Feature activation dots — a mini 3×3 pattern inside each cell
      const dotHeat = SCORES[r][c];
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const dx = rect.cx + (dc - 1) * 38;
          const dy = rect.cy + (dr - 1) * 26;
          const activation = dotHeat[(dr * 3 + dc) % 3];
          const dotR = 4 + activation * 5;
          circle(ctx, dx, dy, dotR, {
            fill: withAlpha(ACCENT, 0.15 + activation * 0.35),
          });
        }
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // ── RPN sliding window + anchors ──
  const slideStart = 0.28;
  const slideEnd = 0.72;
  const slideP = seg(p, slideStart, slideEnd);
  const numPos = RPN_POSITIONS.length;
  const rawPos = slideP * numPos;
  const posIdx = Math.min(numPos - 1, Math.floor(rawPos));
  const posLocal = rawPos - posIdx;

  if (slideP > 0 && gridIn > 0.5) {
    const pos = RPN_POSITIONS[posIdx];
    const centerCol = pos.col + 1;
    const centerRow = pos.row + 1;
    const centerRect = cellRect(centerCol, centerRow);

    // RPN 3×3 window overlay (subtle)
    const winRect = cellRect(pos.col, pos.row);
    const winW = 3 * cellW + 2 * cellGap;
    const winH = 3 * cellH + 2 * cellGap;
    const winPulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.save();
    ctx.globalAlpha *= gridIn;
    fillRound(ctx, winRect.x - 4, winRect.y - 4, winW + 8, winH + 8, 18, withAlpha(ACCENT, 0.04 + winPulse * 0.03), {
      stroke: withAlpha(ACCENT, 0.45), strokeWidth: 3,
    });
    // Pill BELOW the window to avoid overlapping the pipeline strip above
    pill(ctx, 'RPN 3×3 window', winRect.x + winW / 2, winRect.y + winH + 12, {
      bg: ACCENT, fg: PALETTE.white, size: 26, padX: 18, padY: 9, align: 'center',
      shadow: { color: withAlpha(ACCENT, 0.3), blur: 12, y: 4 },
    });
    ctx.restore();

    // Anchor boxes at the center cell — offset so all three shapes are visible
    const anchorIn = segEase(posLocal, 0, 0.3, easeOutBack);
    if (anchorIn > 0) {
      const baseW = 140;
      const baseH = 92;
      const scores = SCORES[centerRow][centerCol];
      const bestIdx = scores.indexOf(Math.max(...scores));

      // Offset each anchor horizontally so they don't perfectly overlap
      const offsets = [-36, 0, 36];

      ctx.save();
      ctx.globalAlpha *= gridIn * clamp(anchorIn);

      // Draw non-best anchors first (fainter), best last (on top)
      const order = [0, 1, 2].filter((i) => i !== bestIdx).concat([bestIdx]);
      order.forEach((ai) => {
        const anchor = ANCHORS[ai];
        const aw = baseW * anchor.w * anchorIn;
        const ah = baseH * anchor.h * anchorIn;
        const score = scores[ai];
        const isBest = ai === bestIdx;
        const aCol = isBest ? ACCENT : withAlpha(ACCENT, 0.35 + score * 0.3);
        const aFill = isBest ? withAlpha(ACCENT, 0.2 + score * 0.15) : withAlpha(ACCENT, 0.06);
        const aWidth = isBest ? 5 : 3;
        const aDash = isBest ? null : [8, 6];
        const ox = offsets[ai] * anchorIn;

        anchorRect(ctx, centerRect.cx + ox, centerRect.cy, aw, ah, {
          col: aCol, width: aWidth, fill: aFill, dash: aDash,
        });

        // Score label on the best anchor
        if (isBest && anchorIn > 0.6) {
          const labelY = centerRect.cy - ah / 2 - 22;
          pill(ctx, `${Math.round(score * 100)}%`, centerRect.cx + ox, labelY - 20, {
            bg: ACCENT, fg: PALETTE.white, size: 26, padX: 16, padY: 8, align: 'center',
            shadow: { color: withAlpha(ACCENT, 0.3), blur: 10, y: 3 },
          });
        }
      });

      ctx.restore();
    }
  }

  // ── Proposals flowing to RoI pool (appears earlier to fill bottom space) ──
  const roiP = segEase(p, 0.55, 0.75, easeOut);
  if (roiP > 0) {
    const roiY = gy0 + gridH + 56;
    ctx.save();
    ctx.globalAlpha *= roiP;

    text(ctx, 'top-scoring proposals flow to RoI pooling', 540, roiY, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', letterSpacing: 1,
    });

    // Three refined proposal boxes flowing down into RoI pool
    const propY = roiY + 50;
    for (let i = 0; i < 3; i++) {
      const px = 340 + i * 200;
      const pw = 130 - i * 25;
      const ph = 76 - i * 14;
      const flowP = segEase(p, 0.58 + i * 0.04, 0.72 + i * 0.04, easeOut);
      if (flowP <= 0) continue;
      const py = propY + (1 - flowP) * -30;
      ctx.save();
      ctx.globalAlpha *= flowP;
      anchorRect(ctx, px, py + ph / 2, pw * flowP, ph * flowP, {
        col: ACCENT, width: 4, fill: withAlpha(ACCENT, 0.12),
      });
      ctx.restore();
      arrow(ctx, px, py + ph + 6, px, py + ph + 38, {
        color: withAlpha(ACCENT, 0.5), width: 3, head: 10, progress: flowP,
      });
    }

    // RoI Pooling pill
    const roiPoolY = propY + 100;
    pill(ctx, 'RoI Pooling', 540, roiPoolY, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 32, padX: 36, padY: 18, align: 'center',
      shadow: { color: 'rgba(21,22,28,0.2)', blur: 20, y: 8 },
    });

    ctx.restore();
  }
}

// ── TEST: options with traps ruled out ───────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH ONE REPLACED SELECTIVE SEARCH?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'Viola-Jones detector, not Faster R-CNN',
    B: 'that is CornerNet, anchor-free',
    C: 'global pooling destroys box coordinates',
  };

  let y = 310;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.9 + i * 0.25, 1.4 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.95), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 24, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 16;
  });

  const hintP = pop(beat.local, 2.2, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: proposals should share the backbone', 540, Math.min(y + 10, 1290), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 27, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── WHY: answer banner + one large mechanism card ────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optD.letter,
    text: 'A small conv net slides over the shared feature map, scoring anchor boxes of different shapes at every position.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // ── One large mechanism card ──
  const mechTop = 232 + card.h + 16 + banner.h + 36;
  const mechIn = segEase(beat.local, 0.5, 1.1, easeOut);
  if (mechIn <= 0) return;

  const mechH = 500;
  ctx.save();
  ctx.globalAlpha *= mechIn;

  fillRound(ctx, 72, mechTop, 936, mechH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 28, y: 12 },
  });

  const midY = mechTop + mechH / 2;

  // ── Section 1: shared CNN features (left) ──
  const s1cx = 220;
  // 3D slabs via View3D
  const v = new View3D({
    cx: s1cx, cy: midY - 30, scale: 70,
    yaw: -0.5 + Math.sin(t * 0.4) * 0.06, pitch: 0.45, dist: 8,
  });
  v.box(ctx, { x: 0, y: 0, z: 1.2, w: 1.8, h: 1.8, d: 0.35, fill: soft(ACCENT, 0.55), stroke: withAlpha(PALETTE.white, 0.6), strokeWidth: 2 });
  v.box(ctx, { x: 0, y: 0, z: 0.3, w: 1.4, h: 1.4, d: 0.35, fill: soft(ACCENT, 0.35), stroke: withAlpha(PALETTE.white, 0.6), strokeWidth: 2 });
  v.box(ctx, { x: 0, y: 0, z: -0.6, w: 1.0, h: 1.0, d: 0.35, fill: ACCENT, stroke: withAlpha(PALETTE.white, 0.6), strokeWidth: 2 });
  text(ctx, 'shared CNN', s1cx, mechTop + mechH - 70, {
    size: 28, weight: 700, family: 'body', color: ACCENT, align: 'center',
  });
  text(ctx, 'features', s1cx, mechTop + mechH - 38, {
    size: 25, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  // Arrow 1→2
  arrow(ctx, 340, midY, 420, midY, {
    color: withAlpha(ACCENT, 0.5), width: 5, head: 16,
    progress: segEase(beat.local, 0.7, 1.1, easeOut),
  });

  // ── Section 2: RPN cell with anchors (center) ──
  const s2cx = 540;
  const cellSize = 220;
  const cellCy = midY - 20;

  // The feature map cell
  fillRound(ctx, s2cx - cellSize / 2, cellCy - cellSize / 2, cellSize, cellSize, 18, withAlpha(soft(ACCENT, 0.92), 0.5), {
    stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2.5,
  });

  // RPN brackets around the cell
  const bracketLen = 36;
  const bracketOff = 14;
  const bx0 = s2cx - cellSize / 2 - bracketOff;
  const by0 = cellCy - cellSize / 2 - bracketOff;
  const bx1 = s2cx + cellSize / 2 + bracketOff;
  const by1 = cellCy + cellSize / 2 + bracketOff;
  const bracketCol = withAlpha(ACCENT, 0.75);
  const bw = 6;
  const bracketP = segEase(beat.local, 0.6, 1.0, easeOut);
  ctx.save();
  ctx.globalAlpha *= bracketP;
  line(ctx, bx0, by0 + bracketLen, bx0, by0, { color: bracketCol, width: bw });
  line(ctx, bx0, by0, bx0 + bracketLen, by0, { color: bracketCol, width: bw });
  line(ctx, bx1 - bracketLen, by0, bx1, by0, { color: bracketCol, width: bw });
  line(ctx, bx1, by0, bx1, by0 + bracketLen, { color: bracketCol, width: bw });
  line(ctx, bx0, by1 - bracketLen, bx0, by1, { color: bracketCol, width: bw });
  line(ctx, bx0, by1, bx0 + bracketLen, by1, { color: bracketCol, width: bw });
  line(ctx, bx1 - bracketLen, by1, bx1, by1, { color: bracketCol, width: bw });
  line(ctx, bx1, by1, bx1, by1 - bracketLen, { color: bracketCol, width: bw });
  ctx.restore();

  // RPN label above brackets
  pill(ctx, 'RPN slides here', s2cx, by0 - 50, {
    bg: ACCENT, fg: PALETTE.white, size: 24, padX: 18, padY: 9, align: 'center',
    alpha: bracketP,
    shadow: { color: withAlpha(ACCENT, 0.3), blur: 12, y: 4 },
  });

  // Three anchor boxes with pulse
  const anchorPulse = 0.5 + 0.5 * Math.sin(t * 3);
  const anchorBase = 170;
  const anchorIn = segEase(beat.local, 0.8, 1.3, easeOutBack);
  if (anchorIn > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(anchorIn);
    ANCHORS.forEach((anchor, ai) => {
      const aw = anchorBase * anchor.w * anchorIn;
      const ah = anchorBase * anchor.h * anchorIn;
      const isBest = ai === 1;
      const aCol = isBest ? ACCENT : withAlpha(ACCENT, 0.3 + anchorPulse * 0.2);
      const aFill = isBest ? withAlpha(ACCENT, 0.14 + anchorPulse * 0.08) : withAlpha(ACCENT, 0.03);
      const aDash = isBest ? null : [10, 7];
      anchorRect(ctx, s2cx, cellCy, aw, ah, {
        col: aCol, width: isBest ? 5 : 3, fill: aFill, dash: aDash,
      });
    });
    ctx.restore();
  }

  // Aspect ratio labels below cell
  text(ctx, '1:2    1:1    2:1', s2cx, mechTop + mechH - 70, {
    size: 26, weight: 800, family: 'mono', color: ACCENT, align: 'center',
    alpha: anchorIn,
  });
  text(ctx, 'anchor shapes scored at each position', s2cx, mechTop + mechH - 38, {
    size: 24, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: anchorIn,
  });

  // Arrow 2→3
  arrow(ctx, 660, midY, 740, midY, {
    color: withAlpha(ACCENT, 0.5), width: 5, head: 16,
    progress: segEase(beat.local, 1.0, 1.4, easeOut),
  });

  // ── Section 3: refined proposals (right) ──
  const s3cx = 860;
  const propSizes = [
    { w: 180, h: 110, a: 0.95, delay: 1.1 },
    { w: 130, h: 85, a: 0.65, delay: 1.25 },
    { w: 90, h: 60, a: 0.4, delay: 1.4 },
  ];
  propSizes.forEach((ps) => {
    const appear = segEase(beat.local, ps.delay, ps.delay + 0.4, easeOutBack);
    if (appear <= 0) return;
    ctx.save();
    ctx.globalAlpha *= appear;
    anchorRect(ctx, s3cx, midY - 20, ps.w * appear, ps.h * appear, {
      col: withAlpha(ACCENT, ps.a), width: 4, fill: withAlpha(ACCENT, 0.08),
    });
    ctx.restore();
  });

  text(ctx, 'refined', s3cx, mechTop + mechH - 70, {
    size: 28, weight: 700, family: 'body', color: ACCENT, align: 'center',
  });
  text(ctx, 'proposals → RoI pool', s3cx, mechTop + mechH - 38, {
    size: 24, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  ctx.restore();
}

// ── RECAP: big takeaway + chips ──────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'Proposals move', 0, 0, {
    size: 96, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'in-house', 0, 120, {
    size: 96, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -220, 155, 440 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 760;
  fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'RPN + anchors on shared features', 540, fy + 60, {
    size: 38, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  const chips = [
    { label: 'learned, not hand-crafted', col: ACCENT },
    { label: 'shares the CNN backbone', col: PALETTE.violet },
    { label: 'end-to-end trainable', col: PALETTE.teal },
    { label: '~200× faster than Selective Search', col: PALETTE.amber },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.15, 1.3 + i * 0.15, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 950 + i * 72, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 28, padX: 26, padY: 14, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 34,
  accent: 'rose',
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
