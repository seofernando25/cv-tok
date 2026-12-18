// Q45 · Stereo, Geometry & Flow — textureless and reflective regions break stereo patch
// matching, so commercial depth maps have holes and can't be blindly trusted as ground truth.
//
// Visual arc:
//   hook  — question card + a depth-profile strip with missing bars (the holes)
//   see   — left/right scanline strips, a sliding query patch, a similarity curve that
//           peaks sharply (textured) then stays flat (uniform), and a depth map that
//           fills with confident cells, black holes and sparkle noise
//   test  — four option cards; A, C, D ruled out with trap notes; B kept warm
//   why   — answer banner + a 3D depth map of emerald columns and black pits
//   recap — "no texture, no match, no depth" + supporting chips

import {
  defineVideo, PALETTE, soft, shade, withAlpha, mix, clamp, lerp, segEase, easeInOut, easeOut,
  easeOutBack, pop, rng, text, pill, fillRound, strokeRound, circle, line,
  choiceCard, answerBanner, questionCard, makePlot, View3D, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.emerald;
const ALT = PALETTE.amber;
const HOLE_INK = '#101218';
const DANGER = PALETTE.red;

// ── Precomputed data (deterministic, outside draw) ───────────────────────────

const NCOL = 14;
const COL_TYPE = ['tex', 'tex', 'tex', 'tex', 'tex', 'tex', 'tex', 'tex', 'flat', 'flat', 'flat', 'flat', 'gloss', 'gloss'];

const rngTex = rng(45);
const TEX_MARKS = COL_TYPE.map((type) => {
  if (type !== 'tex') return null;
  return Array.from({ length: 7 }, () => ({
    x: 0.12 + rngTex() * 0.76,
    y: 0.12 + rngTex() * 0.76,
    r: 0.05 + rngTex() * 0.09,
    dark: rngTex() > 0.45,
  }));
});

const RIGHT_SHIFT = 3;
const TEX_SRC_COL = 3;
const MATCH_COL = TEX_SRC_COL + RIGHT_SHIFT; // 6 — where left col 3 best matches on the right
const FLAT_SRC_COL = 9;

const rngCurve = rng(4501);
const CURVE_TEX = Array.from({ length: NCOL }, (_, d) => {
  const peak = Math.exp(-((d - MATCH_COL) ** 2) / 0.8);
  return clamp(0.07 + peak * 0.88 + (rngCurve() - 0.5) * 0.05, 0, 1);
});
const CURVE_FLAT = Array.from({ length: NCOL }, (_, d) =>
  clamp(0.47 + Math.sin(d * 1.9 + 0.6) * 0.05 + (rngCurve() - 0.5) * 0.07, 0, 1)
);
const FLAT_MAX = Math.max(...CURVE_FLAT);
const FLAT_TIES = CURVE_FLAT.map((v, d) => (FLAT_MAX - v < 0.045 ? d : -1)).filter((d) => d >= 0);

// Depth map for the see beat: NCOL x 2 cells
const SEE_ROWS = 2;
const rngSee = rng(4502);
const SEE_CELLS = [];
for (let r = 0; r < SEE_ROWS; r++) {
  for (let c = 0; c < NCOL; c++) {
    const type = COL_TYPE[c];
    const roll = rngSee();
    let state;
    if (c === TEX_SRC_COL) state = 'ok';
    else if (c === FLAT_SRC_COL) state = 'hole';
    else if (type === 'tex') state = roll < 0.12 ? 'noise' : 'ok';
    else state = roll < 0.22 ? 'noise' : 'hole';
    SEE_CELLS.push({ r, c, state, val: 0.3 + rngSee() * 0.65 });
  }
}

// Hook teaser: depth-profile bars with holes
const HOOK_N = 16;
const rngHook = rng(4500);
const HOOK_BARS = Array.from({ length: HOOK_N }, (_, i) => ({
  h: 0.25 + rngHook() * 0.75,
  hole: i === 5 || i === 6 || i === 11 || rngHook() < 0.06,
}));

// 3D depth map for the why beat
const W_COLS = 9, W_ROWS = 5;
const rngWhy = rng(4503);
const WHY_CELLS = [];
for (let r = 0; r < W_ROWS; r++) {
  for (let c = 0; c < W_COLS; c++) {
    const inBand = c >= 5 && c <= 6;                     // uniform wall strip
    const inBlob = (c - 2) ** 2 + (r - 1) ** 2 <= 2;     // glossy sphere blob
    const blind = inBand || inBlob || rngWhy() < 0.05;
    WHY_CELLS.push({
      c, r, blind,
      x: (c - (W_COLS - 1) / 2) * 0.95,
      z: (r - (W_ROWS - 1) / 2) * 0.95,
      h: 0.35 + rngWhy() * 0.8,
      noise: !blind && rngWhy() < 0.16,
    });
  }
}
const LABEL_COL = WHY_CELLS.filter((c) => !c.blind).sort((a, b) => b.h - a.h)[0];
const LABEL_HOLE = WHY_CELLS.filter((c) => c.blind && c.c <= 4 && c.r >= 2)[0] || WHY_CELLS.find((c) => c.blind);

// ── Strip geometry (shared by strips, plot and depth grid for vertical alignment) ──
const TILE_W = 52, TILE_H = 96, TILE_GAP = 6;
const STRIP_W = NCOL * TILE_W + (NCOL - 1) * TILE_GAP; // 806
const STRIP_X0 = (1080 - STRIP_W) / 2;                  // 137
const tileCX = (c) => STRIP_X0 + c * (TILE_W + TILE_GAP) + TILE_W / 2; // 163 + 58c

// ── Helpers ──────────────────────────────────────────────────────────────────

function tileSpec(view, c) {
  const type = COL_TYPE[c];
  if (type !== 'tex') return { type, srcCol: c };
  const srcCol = view === 'right' ? Math.max(0, c - RIGHT_SHIFT) : c;
  return { type, srcCol };
}

function drawTile(ctx, x, y, w, h, type, srcCol, { alpha = 1, hl = 0, hlColor = ACCENT } = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const base = type === 'tex'
    ? mix(soft(ACCENT, 0.72), soft(PALETTE.teal, 0.55), (srcCol % 3) / 2)
    : type === 'flat' ? '#E9E4DA' : '#FDFDFB';
  fillRound(ctx, x, y, w, h, 10, base, {
    stroke: hl > 0 ? withAlpha(hlColor, 0.95) : withAlpha(PALETTE.ink, 0.12),
    strokeWidth: hl > 0 ? 4 : 2,
  });
  if (type === 'tex' && TEX_MARKS[srcCol]) {
    for (const m of TEX_MARKS[srcCol]) {
      circle(ctx, x + m.x * w, y + m.y * h, m.r * Math.min(w, h), {
        fill: m.dark ? withAlpha(PALETTE.ink, 0.32) : withAlpha(PALETTE.white, 0.75),
      });
    }
  } else if (type === 'gloss') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h);
    ctx.lineTo(x + w * 0.52, y);
    ctx.lineTo(x + w * 0.78, y);
    ctx.lineTo(x + w * 0.38, y + h);
    ctx.closePath();
    ctx.fillStyle = withAlpha(PALETTE.white, 0.9);
    ctx.fill();
    ctx.restore();
    circle(ctx, x + w * 0.72, y + h * 0.22, 3.5, { fill: withAlpha(ALT, 0.85) });
  }
  ctx.restore();
}

function drawStrip(ctx, view, y, { alpha = 1, hlCol = -1, hlColor = ACCENT, ghostCol = -1, ghostAlpha = 0, ghostSrcCol = -1 } = {}) {
  for (let c = 0; c < NCOL; c++) {
    const x = STRIP_X0 + c * (TILE_W + TILE_GAP);
    const spec = tileSpec(view, c);
    drawTile(ctx, x, y, TILE_W, TILE_H, spec.type, spec.srcCol, {
      alpha,
      hl: c === hlCol ? 1 : 0,
      hlColor,
    });
  }
  const midY = y + TILE_H / 2;
  line(ctx, STRIP_X0 - 16, midY, STRIP_X0 + STRIP_W + 16, midY, {
    color: withAlpha(ACCENT, 0.5 * alpha), width: 3, dash: [10, 8],
  });
  if (ghostCol >= 0 && ghostAlpha > 0.01 && ghostSrcCol >= 0) {
    const gx = STRIP_X0 + ghostCol * (TILE_W + TILE_GAP);
    const gType = COL_TYPE[ghostSrcCol];
    ctx.save();
    ctx.globalAlpha *= clamp(ghostAlpha) * 0.78;
    drawTile(ctx, gx, y - 5, TILE_W, TILE_H + 10, gType, ghostSrcCol, { alpha: 1 });
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= clamp(ghostAlpha);
    strokeRound(ctx, gx - 4, y - 9, TILE_W + 8, TILE_H + 18, 14, ALT, 5);
    ctx.restore();
  }
}

/** Curve points from x=0 up to ghostCol (with interpolation at the tip). */
function curveUpTo(data, ghostCol) {
  const upTo = Math.min(Math.max(0, Math.floor(ghostCol)), data.length - 1);
  const frac = clamp(ghostCol - upTo);
  const pts = data.slice(0, upTo + 1).map((v, d) => [d, v]);
  if (frac > 0.01 && upTo + 1 < data.length) {
    pts.push([ghostCol, lerp(data[upTo], data[upTo + 1], frac)]);
  }
  return pts;
}

function curveValueAt(data, x) {
  const i = Math.min(Math.max(0, Math.floor(x)), data.length - 1);
  const frac = clamp(x - i);
  return i + 1 < data.length ? lerp(data[i], data[i + 1], frac) : data[i];
}

function drawDepthCell(ctx, x, y, w, h, state, val, reveal, t, seed) {
  if (reveal <= 0.01) {
    strokeRound(ctx, x, y, w, h, 10, withAlpha(PALETTE.ink, 0.12), 2, { dash: [5, 6] });
    return;
  }
  ctx.save();
  ctx.globalAlpha *= clamp(reveal);
  const dy = (1 - reveal) * 16;
  if (state === 'ok') {
    const fill = mix(soft(ACCENT, 0.85), ACCENT, val * 0.65);
    fillRound(ctx, x, y + dy, w, h, 10, fill, { stroke: withAlpha(ACCENT, 0.45), strokeWidth: 2 });
    const barH = (h - 18) * val * reveal;
    fillRound(ctx, x + 8, y + h - 9 - barH + dy, w - 16, Math.max(2, barH), 5, withAlpha(PALETTE.white, 0.5), {});
  } else if (state === 'hole') {
    const drop = (1 - reveal) * -24;
    fillRound(ctx, x, y + drop, w, h, 10, withAlpha(HOLE_INK, 0.94), {
      stroke: withAlpha(DANGER, 0.65), strokeWidth: 2.5,
    });
    circle(ctx, x + w / 2, y + h / 2 + drop, 5, { fill: withAlpha(PALETTE.white, 0.22) });
  } else {
    fillRound(ctx, x, y + dy, w, h, 10, soft(ACCENT, 0.68), { stroke: withAlpha(ALT, 0.55), strokeWidth: 2 });
    const sp = 0.5 + 0.5 * Math.sin(t * 7 + seed * 13.7);
    circle(ctx, x + w * 0.3, y + h * 0.35 + dy, 3 + sp * 2.5, { fill: withAlpha(ALT, 0.95) });
    circle(ctx, x + w * 0.68, y + h * 0.66 + dy, 2 + sp * 2, { fill: withAlpha(PALETTE.white, 0.9) });
  }
  ctx.restore();
}

// ── Hook ─────────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 270, w: 936, text: env.entry.question, accent: ACCENT, size: 44, p: appear,
    kicker: 'THE QUESTION · Q45',
  });

  const top = card.y + card.h + 100;
  const reveal = segEase(beat.local, 0.55, 1.3, easeOut);
  if (reveal <= 0) return;
  ctx.save();
  ctx.globalAlpha *= reveal;

  const n = HOOK_N;
  const bw = 44, gap = 12;
  const totalW = n * bw + (n - 1) * gap;
  const x0 = 540 - totalW / 2;
  const baseY = top + 380;
  const maxH = 350;

  line(ctx, x0 - 20, baseY + 4, x0 + totalW + 20, baseY + 4, { color: PALETTE.hairline, width: 3 });

  HOOK_BARS.forEach((bar, i) => {
    const a = segEase(beat.local, 0.55 + i * 0.05, 1.05 + i * 0.05, easeOut);
    if (a <= 0) return;
    const x = x0 + i * (bw + gap);
    const fullH = bar.h * maxH;
    if (bar.hole) {
      const pulseAmt = 0.55 + 0.45 * Math.sin(t * 3 + i * 1.3);
      ctx.save();
      ctx.globalAlpha *= a * pulseAmt;
      strokeRound(ctx, x, baseY - fullH, bw, fullH, 10, withAlpha(DANGER, 0.6), 3, { dash: [8, 8] });
      ctx.restore();
      circle(ctx, x + bw / 2, baseY - 12, 6, { fill: withAlpha(HOLE_INK, 0.85 * a) });
    } else {
      const h = fullH * a;
      fillRound(ctx, x, baseY - h, bw, h, 10, soft(ACCENT, 0.3 + bar.h * 0.35), {
        stroke: withAlpha(ACCENT, 0.35), strokeWidth: 2,
      });
    }
  });

  text(ctx, 'a commercial stereo depth profile — notice the gaps', 540, baseY + 58, {
    size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(beat.local, 1.1, 1.7, easeOut),
  });

  ctx.restore();
}

// ── See ──────────────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const local = beat.local;

  pill(ctx, 'PICTURE IT · PATCH MATCHING ON ONE SCANLINE', 72, 225, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(local, 0, 0.5, easeOut),
  });

  // Phase progress
  const stripsIn = segEase(p, 0, 0.08, easeOut);
  const texPhase = clamp((p - 0.08) / 0.36);           // 0.08 → 0.44
  const flatPhase = clamp((p - 0.50) / 0.28);          // 0.50 → 0.78
  const inTex = p >= 0.08 && p < 0.50;
  const inFlat = p >= 0.50 && p < 0.80;

  // Curve draw positions persist after their phase ends so the plot never goes blank
  const texCurveX = p >= 0.08 ? texPhase * (NCOL - 1) : -1;
  const flatCurveX = p >= 0.50 ? flatPhase * (NCOL - 1) : -1;

  const hlCol = p < 0.50 ? TEX_SRC_COL : FLAT_SRC_COL;
  const hlColor = p < 0.50 ? ACCENT : ALT;
  const hlA = segEase(p, 0.06, 0.12, easeOut);

  let ghostCol = -1, ghostAlpha = 0, ghostSrc = -1;
  if (inTex) {
    ghostCol = texPhase * (NCOL - 1);
    ghostAlpha = segEase(p, 0.08, 0.14, easeOut) * (1 - segEase(p, 0.42, 0.46, easeOut));
    ghostSrc = TEX_SRC_COL;
  } else if (inFlat) {
    ghostCol = flatPhase * (NCOL - 1);
    ghostAlpha = segEase(p, 0.50, 0.56, easeOut) * (1 - segEase(p, 0.76, 0.80, easeOut));
    ghostSrc = FLAT_SRC_COL;
  }

  // Left strip
  pill(ctx, 'LEFT VIEW', STRIP_X0, 285, {
    bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.2), size: 26, padX: 16, padY: 8,
    alpha: stripsIn, letterSpacing: 1,
  });
  drawStrip(ctx, 'left', 340, { alpha: stripsIn, hlCol: hlA > 0.5 ? hlCol : -1, hlColor });

  // Right strip
  pill(ctx, 'RIGHT VIEW', STRIP_X0, 455, {
    bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.2), size: 26, padX: 16, padY: 8,
    alpha: stripsIn, letterSpacing: 1,
  });
  drawStrip(ctx, 'right', 510, { alpha: stripsIn, ghostCol, ghostAlpha, ghostSrcCol: ghostSrc });

  // Phase label — fixed pill, crossfading text
  const labelA = segEase(p, 0.06, 0.12, easeOut);
  if (labelA > 0.01) {
    const lw = 700, lh = 46, lx = 540 - lw / 2, ly = 636;
    fillRound(ctx, lx, ly, lw, lh, 23, withAlpha(PALETTE.ink, 0.92 * labelA), {});
    const labels = [
      { s: 'textured patch · one sharp peak', a: segEase(p, 0.06, 0.12, easeOut) * (1 - segEase(p, 0.46, 0.50, easeOut)) },
      { s: 'uniform patch · flat curve, many ties', a: segEase(p, 0.48, 0.52, easeOut) * (1 - segEase(p, 0.78, 0.82, easeOut)) },
      { s: 'depth map · confident cells, holes, noise', a: segEase(p, 0.80, 0.84, easeOut) },
    ];
    let topLabel = null;
    for (const lb of labels) {
      if (lb.a > 0.01 && (!topLabel || lb.a > topLabel.a)) topLabel = lb;
    }
    if (topLabel) {
      text(ctx, topLabel.s, 540, ly + lh / 2, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.paper,
        align: 'center', baseline: 'middle', alpha: topLabel.a * labelA,
      });
    }
  }

  // Similarity curve plot — horizontally aligned with the strips above
  const plotA = segEase(p, 0.08, 0.16, easeOut);
  if (plotA > 0.01) {
    const plot = makePlot(ctx, {
      x: tileCX(0), y: 706, w: tileCX(NCOL - 1) - tileCX(0), h: 160,
      xmin: 0, xmax: NCOL - 1, ymin: 0, ymax: 1,
      xticks: [0, 6, 13], yticks: [0, 0.5, 1], accent: ACCENT,
    });
    ctx.save();
    ctx.globalAlpha *= plotA;
    plot.axes({ grid: true, ticks: true, labels: true, xLabel: 'candidate position along the scanline', yLabel: '', alpha: 0.9 });

    // Textured curve — persists at reduced alpha after its phase for comparison
    const texCurveA = segEase(p, 0.06, 0.12, easeOut) * (1 - 0.65 * segEase(p, 0.46, 0.54, easeOut));
    if (texCurveA > 0.01 && texCurveX >= 0) {
      ctx.save();
      ctx.globalAlpha *= texCurveA;
      plot.curve(curveUpTo(CURVE_TEX, texCurveX), { color: ACCENT, width: 6, progress: 1 });
      if (ghostAlpha > 0.01 && inTex) {
        plot.dot(texCurveX, curveValueAt(CURVE_TEX, texCurveX), { r: 9, color: ALT, stroke: PALETTE.white, strokeWidth: 3 });
      }
      const peakA = segEase(texCurveX, MATCH_COL - 0.6, MATCH_COL + 0.4, easeOut) * (1 - segEase(p, 0.46, 0.54, easeOut));
      if (peakA > 0.01) {
        plot.vline(MATCH_COL, { y1: CURVE_TEX[MATCH_COL], color: ACCENT, alpha: 0.5 * peakA, dash: [6, 8], width: 3 });
        plot.dot(MATCH_COL, CURVE_TEX[MATCH_COL], { r: 12, color: ACCENT, alpha: peakA });
        const px = plot.X(MATCH_COL), py = plot.Y(CURVE_TEX[MATCH_COL]);
        drawCheck(ctx, px + 42, py + 6, 16, { color: PALETTE.greenInk, width: 7, alpha: peakA, progress: peakA });
        text(ctx, 'best match', px + 66, py + 6, {
          size: 26, weight: 800, family: 'body', color: shade(ACCENT, -0.2),
          align: 'left', baseline: 'middle', alpha: peakA,
        });
      }
      ctx.restore();
    }

    // Flat curve — stays visible through the depth-map phase at reduced alpha
    const flatCurveA = segEase(p, 0.48, 0.54, easeOut) * (1 - 0.55 * segEase(p, 0.82, 0.92, easeOut));
    if (flatCurveA > 0.01 && flatCurveX >= 0) {
      ctx.save();
      ctx.globalAlpha *= flatCurveA;
      plot.curve(curveUpTo(CURVE_FLAT, flatCurveX), { color: ALT, width: 6, progress: 1 });
      if (ghostAlpha > 0.01 && inFlat) {
        plot.dot(flatCurveX, curveValueAt(CURVE_FLAT, flatCurveX), { r: 9, color: DANGER, stroke: PALETTE.white, strokeWidth: 3 });
      }
      const tieA = segEase(flatPhase, 0.25, 0.55, easeOut);
      if (tieA > 0.01) {
        for (const d of FLAT_TIES) {
          if (d > flatCurveX + 0.5) continue;
          plot.dot(d, CURVE_FLAT[d], { r: 7, color: withAlpha(ALT, 0.9), stroke: PALETTE.white, strokeWidth: 2, alpha: tieA });
        }
        const tx = plot.X(NCOL * 0.42), ty = plot.Y(FLAT_MAX) - 36;
        drawCross(ctx, tx - 130, ty, 13, { color: DANGER, width: 6, alpha: tieA, progress: tieA });
        text(ctx, 'no unique best', tx - 106, ty, {
          size: 26, weight: 800, family: 'body', color: PALETTE.redInk,
          align: 'left', baseline: 'middle', alpha: tieA,
        });
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Depth map grid
  const dmLabelA = segEase(p, 0.12, 0.18, easeOut);
  pill(ctx, 'DEPTH MAP', STRIP_X0, 992, {
    bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.2), size: 26, padX: 16, padY: 8,
    alpha: dmLabelA, letterSpacing: 1,
  });

  const CELL_W = TILE_W, CELL_H = 66, CELL_GAP = TILE_GAP;
  const gridY = 1046;
  for (const cell of SEE_CELLS) {
    const x = STRIP_X0 + cell.c * (CELL_W + CELL_GAP);
    const y = gridY + cell.r * (CELL_H + CELL_GAP);
    let reveal;
    if (cell.c === TEX_SRC_COL) {
      reveal = segEase(p, 0.26, 0.34, easeOutBack);
    } else if (cell.c === FLAT_SRC_COL) {
      reveal = segEase(p, 0.64, 0.72, easeOut);
    } else {
      // progressive left-to-right fill across the whole beat
      const order = cell.c / NCOL;
      reveal = segEase(p, 0.36 + order * 0.42, 0.46 + order * 0.42, easeOut);
    }
    drawDepthCell(ctx, x, y, CELL_W, CELL_H, cell.state, cell.val, reveal * dmLabelA, t, cell.c * 7 + cell.r * 13);
  }

  // Bottom status line — pick the most visible message (avoids else-if gaps)
  const statusMsgs = [
    { s: 'unique match → depth value found', a: segEase(p, 0.26, 0.32, easeOut) * (1 - segEase(p, 0.42, 0.48, easeOut)), c: shade(ACCENT, -0.2) },
    { s: 'no unique match → depth cell drops out', a: segEase(p, 0.62, 0.68, easeOut) * (1 - segEase(p, 0.78, 0.84, easeOut)), c: PALETTE.redInk },
    { s: 'holes + noise = unreliable ground truth', a: segEase(p, 0.80, 0.86, easeOut), c: PALETTE.redInk },
  ];
  let bestStatus = null;
  for (const m of statusMsgs) {
    if (m.a > 0.01 && (!bestStatus || m.a > bestStatus.a)) bestStatus = m;
  }
  if (bestStatus) {
    text(ctx, bestStatus.s, 540, 1262, {
      size: 30, weight: 700, family: 'body', color: bestStatus.c, align: 'center', alpha: bestStatus.a,
    });
  }
}

// ── Test ─────────────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHICH ISSUE CORRUPTS THE SUPERVISION?', 72, 225, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'rectified views are still perspective pinhole cameras',
    C: 'stereo labels are noisy and hole-ridden, not too exact',
    D: 'glossy mirrors yield missing labels, not dense ones',
  };

  let y = 315;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.6 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 1.0 + i * 0.25, 1.5 + i * 0.25, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 34, alpha: enter, appear: enter,
    });
    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.95), {
        stroke: withAlpha(PALETTE.red, 0.22), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 20;
  });

  const hintP = pop(beat.local, 2.6, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: where does patch matching find no unique match?', 540, Math.min(y + 8, 1285), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.15), size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why ──────────────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optB.letter,
    text: 'Uniform or shiny surfaces give no unique match, so depth pixels go missing and corrupt the supervision.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // 3D depth map: emerald columns where matching succeeded, black pits where it failed
  const top = 232 + card.h + 16 + banner.h + 30;
  const sceneA = segEase(beat.local, 0.45, 1.1, easeOut);
  if (sceneA <= 0.01) return;

  pill(ctx, 'THE DEPTH MAP, IN 3D', 540, top, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 24, padX: 22, padY: 12, align: 'center',
    letterSpacing: 1.5, alpha: sceneA,
  });

  const v = new View3D({
    cx: 540, cy: top + 370, scale: 92,
    yaw: -0.5 + Math.sin(t * 0.2) * 0.05,
    pitch: 0.55, dist: 11,
  });

  ctx.save();
  ctx.globalAlpha *= sceneA;
  v.grid(ctx, { plane: 'xz', at: 0, a: [-4.1, 4.1], b: [-2.3, 2.3], step: 0.95, color: PALETTE.ink, alpha: 0.08, width: 2 });

  // Painter's order: farthest cells first
  const sorted = [...WHY_CELLS].sort((a, b) => {
    const da = v.project([a.x, 0, a.z]).z;
    const db = v.project([b.x, 0, b.z]).z;
    return db - da;
  });

  const riseP = segEase(beat.local, 0.55, 1.3, easeOut);
  for (const cell of sorted) {
    // staggered rise by distance from centre
    const dist = Math.hypot(cell.c - (W_COLS - 1) / 2, cell.r - (W_ROWS - 1) / 2);
    const cellA = segEase(riseP, dist * 0.06, 0.5 + dist * 0.06, easeOut);
    if (cellA <= 0.01) continue;
    if (cell.blind) {
      v.ring(ctx, {
        cx: cell.x, cy: 0.01, cz: cell.z, r: 0.36, plane: 'xz',
        fill: withAlpha(HOLE_INK, 0.95), width: 0, alpha: cellA, steps: 20,
      });
      v.ring(ctx, {
        cx: cell.x, cy: 0.01, cz: cell.z, r: 0.48, plane: 'xz',
        color: withAlpha(DANGER, 0.75), width: 3, dash: [6, 6], alpha: cellA, steps: 20,
      });
    } else {
      const hh = cell.h * cellA;
      v.box(ctx, {
        x: cell.x, y: hh / 2, z: cell.z, w: 0.7, h: hh, d: 0.7,
        fill: cell.noise ? mix(ACCENT, ALT, 0.35) : soft(ACCENT, 0.22),
        stroke: withAlpha(PALETTE.white, 0.55), strokeWidth: 2, alpha: cellA,
      });
      if (cell.noise && cellA > 0.7) {
        const P = v.project([cell.x, cell.h + 0.18, cell.z]);
        if (P.visible) {
          const sp = 0.5 + 0.5 * Math.sin(t * 6 + cell.c * 2.1 + cell.r * 1.7);
          circle(ctx, P.x, P.y, 5 + sp * 3, { fill: withAlpha(ALT, 0.9 * cellA) });
        }
      }
    }
  }

  // Labels on a representative column and hole
  const labelA = segEase(beat.local, 1.2, 1.7, easeOut);
  if (labelA > 0.01 && LABEL_COL) {
    v.label(ctx, 'confident depth', [LABEL_COL.x, LABEL_COL.h + 0.25, LABEL_COL.z], {
      dx: 0, dy: -34, size: 26, color: shade(ACCENT, -0.25),
      bg: withAlpha(PALETTE.paper, 0.92), alpha: labelA,
    });
  }
  if (labelA > 0.01 && LABEL_HOLE) {
    v.label(ctx, 'hole — no valid match', [LABEL_HOLE.x, 0.05, LABEL_HOLE.z], {
      dx: 0, dy: 46, size: 26, color: PALETTE.redInk,
      bg: withAlpha(PALETTE.paper, 0.92), alpha: labelA,
    });
  }
  ctx.restore();

  // Legend below the scene
  const legA = segEase(beat.local, 1.4, 1.9, easeOut);
  if (legA > 0.01) {
    const legY = 1250;
    ctx.save();
    ctx.globalAlpha *= legA;
    fillRound(ctx, 200, legY, 26, 26, 7, soft(ACCENT, 0.22), { stroke: withAlpha(ACCENT, 0.4), strokeWidth: 2 });
    text(ctx, 'confident depth', 238, legY + 13, { size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
    circle(ctx, 500, legY + 13, 11, { fill: withAlpha(HOLE_INK, 0.95), stroke: withAlpha(DANGER, 0.7), width: 2.5 });
    text(ctx, 'hole (no match)', 522, legY + 13, { size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
    circle(ctx, 780, legY + 13, 7, { fill: withAlpha(ALT, 0.9) });
    text(ctx, 'noise', 796, legY + 13, { size: 26, weight: 600, family: 'body', color: PALETTE.inkSoft, baseline: 'middle' });
    ctx.restore();
  }
}

// ── Recap ────────────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 25, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  const lines = [
    { text: 'no texture,', color: PALETTE.ink },
    { text: 'no match,', color: PALETTE.ink },
    { text: 'no depth.', color: ACCENT },
  ];
  const startY = 470;
  lines.forEach((ln, i) => {
    const a = segEase(beat.local, 0.15 + i * 0.18, 0.65 + i * 0.18, easeOut);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    text(ctx, ln.text, 540, startY + i * 128 + (1 - a) * 30, {
      size: 102, weight: 800, family: 'display', color: ln.color, align: 'center', letterSpacing: -3,
    });
    ctx.restore();
  });

  // Underline sweep under "no depth."
  const ulP = segEase(beat.local, 0.75, 1.25, easeOut);
  if (ulP > 0) {
    fillRound(ctx, 300, startY + 2 * 128 + 26, 480 * ulP, 12, 6, ACCENT, {});
  }

  // Chips 2x2
  const chips = [
    { label: 'textureless surfaces', col: ACCENT },
    { label: 'reflective & glossy', col: ALT },
    { label: 'occlusion borders', col: PALETTE.teal },
    { label: 'sensor noise', col: PALETTE.slate },
  ];
  const chipW = 440, chipH = 64, chipGapX = 24, chipGapY = 18;
  const gridX = 540 - (chipW * 2 + chipGapX) / 2;
  const gridY = 920;
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.9 + i * 0.12, 1.4 + i * 0.12, easeOut);
    if (a <= 0) return;
    const cx = gridX + (i % 2) * (chipW + chipGapX);
    const cy = gridY + Math.floor(i / 2) * (chipH + chipGapY);
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, cx, cy + (1 - a) * 20, chipW, chipH, 32, soft(chip.col, 0.88), {
      stroke: withAlpha(chip.col, 0.25), strokeWidth: 2,
    });
    text(ctx, chip.label, cx + chipW / 2, cy + chipH / 2 + (1 - a) * 20, {
      size: 28, weight: 700, family: 'body', color: shade(chip.col, -0.25), align: 'center', baseline: 'middle',
    });
    ctx.restore();
  });

  const mP = segEase(beat.local, 1.4, 1.9, easeOut);
  if (mP > 0) {
    pill(ctx, 'mask the holes before stereo supervises your model', 540, 1180, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 28, padX: 28, padY: 16, align: 'center', alpha: mP,
      stroke: withAlpha(ACCENT, 0.2),
    });
  }

  ctx.restore();
}

// ── Scene definition ─────────────────────────────────────────────────────────

export default defineVideo({
  id: 45,
  accent: 'emerald',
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
