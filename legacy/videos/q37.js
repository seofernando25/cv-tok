// Q37 · Detection & Segmentation — DETR removes hand-crafted anchors and NMS post-processing.
// Arc: crossed-out old pipeline (anchor grid + duplicate boxes) → DETR pipeline
// (image → CNN → transformer → learned queries) → one-to-one bipartite matching →
// direct set prediction with no NMS stage.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, segEase,
  easeInOut, easeOut, easeOutBack, pop, rng,
  text, pill, fillRound, strokeRound, circle, line, arrow, bezier, polyline,
  choiceCard, answerBanner, questionCard, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.rose;

// ── Precomputed deterministic data ─────────────────────────────────────────────

const rand = rng(37);

// Dense anchor grid: 6×4 small boxes with varied aspect ratios and offsets.
const ANCHOR_CELLS = Array.from({ length: 24 }, () => ({
  w: 0.55 + rand() * 0.55,
  h: 0.45 + rand() * 0.5,
  ox: (rand() - 0.5) * 0.35,
  oy: (rand() - 0.5) * 0.35,
}));

// Duplicate detection boxes clustered around one object (the NMS problem).
const DUP_BOXES = [
  { dx: -34, dy: -26, w: 190, h: 150 },
  { dx: 28, dy: -18, w: 175, h: 165 },
  { dx: -16, dy: 30, w: 200, h: 140 },
  { dx: 38, dy: 24, w: 170, h: 170 },
  { dx: 2, dy: 2, w: 185, h: 155 },
  { dx: -44, dy: 10, w: 175, h: 160 },
];

// Query token colors — deliberately disjoint from GT_COLORS so a token's color
// never implies a pairing the matching lines don't show.
const QUERY_COLORS = [PALETTE.violet, PALETTE.blue, PALETTE.emerald, PALETTE.indigo, PALETTE.coral, PALETTE.sky];

// Ground-truth object colors (3 objects in the scene).
const GT_COLORS = [PALETTE.rose, PALETTE.teal, PALETTE.amber];

// Bipartite matching: GT index → query index. Unmatched queries: 0, 2, 5.
const MATCHING = [1, 3, 4];
const NO_OBJECT_QUERY = 5;

// ── Shared drawing helpers ────────────────────────────────────────────────────

function drawQueryToken(ctx, cx, cy, size, col, { alpha = 1, scale = 1, dim = false, ring = 0 } = {}) {
  const s = size * scale;
  if (s <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const fill = dim ? withAlpha(PALETTE.paperDeep, 0.85) : soft(col, 0.5);
  const stroke = dim ? withAlpha(PALETTE.muted, 0.35) : col;
  fillRound(ctx, cx - s / 2, cy - s / 2, s, s, s * 0.28, fill, {
    stroke, strokeWidth: dim ? 2 : 3.5,
    shadow: dim ? null : { color: withAlpha(col, 0.22), blur: 14, y: 5 },
  });
  // Inner box glyph — an "object" pictogram.
  const is = s * 0.4;
  strokeRound(ctx, cx - is / 2, cy - is / 2, is, is, is * 0.22,
    dim ? withAlpha(PALETTE.muted, 0.45) : withAlpha(PALETTE.white, 0.95), 2.5);
  if (ring > 0.01) {
    circle(ctx, cx, cy, s * 0.72 + ring * 8, { stroke: col, width: 4, alpha: ring * 0.85 });
  }
  ctx.restore();
}

function drawGTBox(ctx, cx, cy, size, col, { alpha = 1, scale = 1 } = {}) {
  const s = size * scale;
  if (s <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  strokeRound(ctx, cx - s / 2, cy - s / 2, s, s, s * 0.18, col, 3.5, { dash: [10, 7] });
  circle(ctx, cx, cy, s * 0.16, { fill: col });
  text(ctx, 'GT', cx, cy - s / 2 - 14, {
    size: 26, weight: 800, family: 'mono', color: col, align: 'center', alpha,
  });
  ctx.restore();
}

function drawMatchLine(ctx, x1, y1, x2, y2, col, { progress = 1, alpha = 1, width = 5 } = {}) {
  if (progress <= 0.01) return;
  const midX = (x1 + x2) / 2;
  bezier(ctx, [[x1, y1], [midX, y1], [midX, y2], [x2, y2]], {
    color: col, width, alpha, progress, steps: 32,
  });
}

function drawPipeBlock(ctx, x, y, w, h, label, { alpha = 1, icon = null } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const drop = (1 - easeOut(clamp(alpha))) * 20;
  fillRound(ctx, x, y + drop, w, h, 20, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 18, y: 8 },
  });

  const cx = x + w / 2;
  const iconCy = y + drop + h * 0.36;
  const iconSize = Math.min(w * 0.28, h * 0.38);

  if (icon === 'image') {
    strokeRound(ctx, cx - iconSize / 2, iconCy - iconSize / 2, iconSize, iconSize, 8, withAlpha(ACCENT, 0.55), 2.5);
    circle(ctx, cx - iconSize * 0.18, iconCy - iconSize * 0.18, iconSize * 0.1, { fill: withAlpha(ACCENT, 0.55) });
    polyline(ctx, [
      [cx - iconSize * 0.34, iconCy + iconSize * 0.3],
      [cx, iconCy - iconSize * 0.04],
      [cx + iconSize * 0.34, iconCy + iconSize * 0.3],
    ], { color: withAlpha(ACCENT, 0.55), width: 2.5 });
  } else if (icon === 'cnn') {
    for (let i = 0; i < 3; i++) {
      const ly = iconCy - iconSize * 0.28 + i * iconSize * 0.28;
      line(ctx, cx - iconSize / 2, ly, cx + iconSize / 2, ly, { color: withAlpha(ACCENT, 0.55), width: 3 });
    }
  } else if (icon === 'transformer') {
    const r = iconSize * 0.38;
    const pts = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(a) * r, iconCy + Math.sin(a) * r]);
    }
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        line(ctx, pts[i][0], pts[i][1], pts[j][0], pts[j][1], { color: withAlpha(ACCENT, 0.22), width: 1.5 });
      }
    }
    pts.forEach((p) => circle(ctx, p[0], p[1], 4.5, { fill: withAlpha(ACCENT, 0.7) }));
  }

  text(ctx, label, cx, y + drop + h * 0.8, {
    size: 26, weight: 700, family: 'body', color: PALETTE.inkSoft,
    align: 'center', baseline: 'middle', alpha,
  });
  ctx.restore();
}

// ── HOOK: question + two crossed-out crutches ─────────────────────────────────

function drawAnchorPanel(ctx, x, y, w, h, { alpha, cross, local }) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const drop = (1 - easeOut(clamp(alpha))) * 30;
  fillRound(ctx, x, y + drop, w, h, 28, PALETTE.white, {
    stroke: withAlpha(PALETTE.hairline, 0.9), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, 'ANCHORS', x + w / 2, y + drop + 22, {
    bg: soft(PALETTE.slate, 0.88), fg: PALETTE.slate, size: 26, padX: 20, padY: 10,
    align: 'center', letterSpacing: 1.5,
  });

  const gridTop = y + drop + 86;
  const gridH = h - 165;
  const cols = 6, rows = 4;
  const cw = (w - 48) / cols;
  const ch = gridH / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const a = ANCHOR_CELLS[idx];
      const enter = segEase(local, 0.6 + idx * 0.02, 1.0 + idx * 0.02, easeOut);
      if (enter <= 0.01) continue;
      const cx = x + 24 + c * cw + cw / 2 + a.ox * cw * 0.4;
      const cy = gridTop + r * ch + ch / 2 + a.oy * ch * 0.4;
      const bw = cw * 0.72 * a.w * enter;
      const bh = ch * 0.62 * a.h * enter;
      strokeRound(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 5, withAlpha(PALETTE.slate, 0.45), 2, { alpha: 0.85 });
    }
  }

  text(ctx, 'dense grid · hand-set scales', x + w / 2, y + drop + h - 30, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  if (cross > 0.01) {
    drawCross(ctx, x + w / 2, y + drop + h / 2 + 16, 120 * cross, {
      color: PALETTE.red, width: 15, alpha: 0.92,
    });
  }
  ctx.restore();
}

function drawNMSPanel(ctx, x, y, w, h, { alpha, cross, local }) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const drop = (1 - easeOut(clamp(alpha))) * 30;
  fillRound(ctx, x, y + drop, w, h, 28, PALETTE.white, {
    stroke: withAlpha(PALETTE.hairline, 0.9), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, 'DUPLICATES → NMS', x + w / 2, y + drop + 22, {
    bg: soft(PALETTE.slate, 0.88), fg: PALETTE.slate, size: 26, padX: 20, padY: 10,
    align: 'center', letterSpacing: 1.5,
  });

  const cx = x + w / 2;
  const cy = y + drop + h / 2 + 30;

  circle(ctx, cx, cy, 34, { fill: soft(ACCENT, 0.45), stroke: ACCENT, width: 3 });

  DUP_BOXES.forEach((b, i) => {
    const enter = segEase(local, 0.7 + i * 0.08, 1.1 + i * 0.08, easeOut);
    if (enter <= 0.01) return;
    strokeRound(ctx, cx + b.dx - (b.w * enter) / 2, cy + b.dy - (b.h * enter) / 2,
      b.w * enter, b.h * enter, 10, withAlpha(PALETTE.slate, 0.4), 2.5, { alpha: 0.75, dash: [9, 7] });
  });

  text(ctx, 'one object · many candidate boxes', cx, y + drop + h - 30, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
  });

  if (cross > 0.01) {
    drawCross(ctx, cx, cy, 120 * cross, { color: PALETTE.red, width: 15, alpha: 0.92 });
  }
  ctx.restore();
}

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 250, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q37',
  });

  const top = card.y + card.h + 50;
  const panelH = 430;
  const panelW = 440;
  const leftX = 72;
  const rightX = 1008 - panelW;

  const revealL = segEase(beat.local, 0.5, 1.1, easeOut);
  const revealR = segEase(beat.local, 0.65, 1.25, easeOut);
  const crossL = segEase(beat.local, 1.4, 1.9, easeInOut);
  const crossR = segEase(beat.local, 1.6, 2.1, easeInOut);

  drawAnchorPanel(ctx, leftX, top, panelW, panelH, { alpha: revealL, cross: crossL, local: beat.local });
  drawNMSPanel(ctx, rightX, top, panelW, panelH, { alpha: revealR, cross: crossR, local: beat.local });

  const capP = segEase(beat.local, 2.0, 2.5, easeOut);
  if (capP > 0.01) {
    text(ctx, 'two hand-designed crutches', 540, top + panelH + 56, {
      size: 32, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: capP,
    });
  }

  // Teaser: the DETR pipeline that replaces both crutches.
  const teaserP = segEase(beat.local, 2.1, 2.7, easeOut);
  if (teaserP > 0.01) {
    const stripY = top + panelH + 154;
    pill(ctx, 'DETR · end-to-end', 540, stripY - 65, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
      align: 'center', letterSpacing: 1.2, alpha: teaserP,
    });
    const blocks = [
      { label: 'image', w: 150 },
      { label: 'CNN', w: 130 },
      { label: 'transformer', w: 210 },
      { label: 'detections', w: 190, hero: true },
    ];
    const gap = 36;
    const totalW = blocks.reduce((sum, b) => sum + b.w, 0) + gap * (blocks.length - 1);
    let bx = (1080 - totalW) / 2;
    ctx.save();
    ctx.globalAlpha *= teaserP;
    blocks.forEach((b, i) => {
      const by = stripY + (1 - teaserP) * 24;
      fillRound(ctx, bx, by, b.w, 92, 22, b.hero ? ACCENT : PALETTE.white, {
        stroke: withAlpha(ACCENT, b.hero ? 0.55 : 0.22), strokeWidth: 2.5,
        shadow: { color: 'rgba(21,22,28,0.06)', blur: 16, y: 8 },
      });
      text(ctx, b.label, bx + b.w / 2, by + 46, {
        size: 26, weight: 700, family: 'mono', align: 'center', baseline: 'middle',
        color: b.hero ? PALETTE.white : PALETTE.inkSoft,
      });
      if (i < blocks.length - 1) {
        arrow(ctx, bx + b.w + 6, by + 46, bx + b.w + gap - 6, by + 46, {
          color: PALETTE.muted, width: 4, head: 14,
          progress: segEase(beat.local, 2.25 + i * 0.12, 2.65 + i * 0.12, easeOut),
        });
      }
      bx += b.w + gap;
    });
    ctx.restore();
  }
}

// ── SEE: DETR pipeline + bipartite matching built step by step ────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const local = beat.local;

  const pipeIn = segEase(p, 0, 0.18, easeOut);
  const outP = segEase(p, 0.72, 0.88, easeOut);

  pill(ctx, 'PICTURE IT · DETR, END TO END', 540, 210, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    align: 'center', letterSpacing: 1.2, alpha: segEase(local, 0, 0.4, easeOut),
  });

  // ── Pipeline strip: image → CNN → transformer ──
  const pipeY = 300;
  const pipeH = 120;

  drawPipeBlock(ctx, 140, pipeY, 160, pipeH, 'image', { alpha: pipeIn, icon: 'image' });
  arrow(ctx, 312, pipeY + pipeH / 2, 368, pipeY + pipeH / 2, {
    color: PALETTE.muted, width: 4, head: 16, alpha: pipeIn,
    progress: segEase(p, 0.05, 0.15, easeOut),
  });
  drawPipeBlock(ctx, 380, pipeY, 160, pipeH, 'CNN', { alpha: pipeIn, icon: 'cnn' });
  arrow(ctx, 552, pipeY + pipeH / 2, 608, pipeY + pipeH / 2, {
    color: PALETTE.muted, width: 4, head: 16, alpha: pipeIn,
    progress: segEase(p, 0.1, 0.2, easeOut),
  });
  text(ctx, '+ pos enc', 580, pipeY + pipeH + 28, {
    size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: pipeIn,
  });
  drawPipeBlock(ctx, 620, pipeY, 320, pipeH, 'transformer', { alpha: pipeIn, icon: 'transformer' });

  // ── Query token column (right side) ──
  const qX = 880;
  const qY0 = 540;
  const qGap = 92;
  const qSize = 72;

  // Curved arrow from transformer down to the query column.
  const arrP = segEase(p, 0.15, 0.3, easeOut);
  if (arrP > 0.01) {
    bezier(ctx, [
      [780, pipeY + pipeH],
      [830, pipeY + pipeH + 40],
      [870, qY0 - 70],
      [qX, qY0 - qSize / 2 - 14],
    ], { color: ACCENT, width: 4, alpha: 0.65, progress: arrP, head: 14, steps: 24 });
  }

  // Query tokens.
  for (let i = 0; i < 6; i++) {
    const enter = segEase(p, 0.2 + i * 0.03, 0.35 + i * 0.03, easeOutBack);
    const qy = qY0 + i * qGap;
    const matchIdx = MATCHING.indexOf(i);
    const isMatched = matchIdx >= 0;
    const isNoObj = i === NO_OBJECT_QUERY;
    const fadeP = isNoObj ? segEase(p, 0.78, 0.92, easeInOut) : 0;
    const dim = !isMatched && !isNoObj ? segEase(p, 0.55, 0.7, easeOut) * 0.7 : 0;
    const ring = isMatched ? segEase(p, 0.55 + matchIdx * 0.06, 0.7 + matchIdx * 0.06, easeOut) : 0;
    drawQueryToken(ctx, qX, qy, qSize, QUERY_COLORS[i], {
      alpha: enter * (1 - fadeP * 0.85) * (1 - dim * 0.5),
      scale: enter * (1 - fadeP * 0.25),
      dim: dim > 0.3 || fadeP > 0.3,
      ring,
    });
    if (isNoObj && fadeP > 0.05 && fadeP < 0.95) {
      text(ctx, 'no object', qX, qy + qSize / 2 + 26, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
        alpha: Math.sin(fadeP * Math.PI),
      });
    }
  }

  // ── GT objects column (left side) ──
  const gtX = 200;
  const gtY0 = 632;
  const gtGap = 156;
  const gtSize = 80;

  for (let i = 0; i < 3; i++) {
    const enter = segEase(p, 0.4 + i * 0.04, 0.52 + i * 0.04, easeOutBack);
    drawGTBox(ctx, gtX, gtY0 + i * gtGap, gtSize, GT_COLORS[i], { alpha: enter, scale: enter });
  }

  // ── Matching lines (one-to-one) ──
  for (let i = 0; i < 3; i++) {
    const qIdx = MATCHING[i];
    const lineP = segEase(p, 0.52 + i * 0.07, 0.72 + i * 0.07, easeInOut);
    if (lineP <= 0.01) continue;
    const gy = gtY0 + i * gtGap;
    const qy = qY0 + qIdx * qGap;
    drawMatchLine(ctx, gtX + gtSize / 2 + 8, gy, qX - qSize / 2 - 8, qy, GT_COLORS[i], {
      progress: lineP, alpha: 0.85, width: 5,
    });
  }

  // ── Output summary ──
  if (outP > 0.01) {
    pill(ctx, 'one box per object · no NMS stage', 540, 1120, {
      bg: soft(PALETTE.green, 0.88), fg: PALETTE.greenInk, size: 28, padX: 26, padY: 14,
      align: 'center', alpha: outP,
      shadow: { color: withAlpha(PALETTE.green, 0.2), blur: 20, y: 8 },
    });
  }
}

// ── TEST: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'THE TRAP · WHICH TWO GET CUT?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'DETR still trains L1 + GIoU box losses',
    C: 'DETR still uses a CNN backbone (ResNet)',
    D: 'DETR relies on positional encodings + attention',
  };

  let y = 300;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(beat.local, 0.1 + i * 0.14, 0.55 + i * 0.14, easeOut);
    const isCorrect = opt.correct;
    const ruledOut = !isCorrect ? segEase(beat.local, 0.9 + i * 0.2, 1.4 + i * 0.2, easeInOut) : 0;
    const state = isCorrect ? 'focus' : ruledOut > 0.5 ? 'wrong' : 'idle';

    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 30, alpha: enter, appear: enter,
    });

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 25, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 54;
    }
    y += card.h + 18;
  });

  const hintP = pop(beat.local, 2.2, 0.5);
  if (hintP > 0.01) {
    pill(ctx, 'hint: what does one-to-one matching make unnecessary?', 540, Math.min(y + 8, 1160), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 13,
      align: 'center', alpha: clamp(hintP),
    });
  }
}

// ── WHY: answer reveal + cleanest matching view ───────────────────────────────

function drawWhyMatching(ctx, t, env, top) {
  const beat = env.phase('why');

  pill(ctx, 'ONE-TO-ONE BIPARTITE MATCHING', 540, top, {
    bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 22, padY: 12,
    align: 'center', letterSpacing: 1.2, alpha: segEase(beat.local, 0.4, 0.9, easeOut),
  });

  const arenaTop = top + 66;
  const qX = 880;
  const qY0 = arenaTop + 16;
  const qGap = 72;
  const qSize = 56;
  const gtX = 200;
  const gtY0 = arenaTop + 84;
  const gtGap = 116;
  const gtSize = 64;

  // GT objects.
  for (let i = 0; i < 3; i++) {
    const enter = segEase(beat.local, 0.5 + i * 0.08, 0.9 + i * 0.08, easeOutBack);
    drawGTBox(ctx, gtX, gtY0 + i * gtGap, gtSize, GT_COLORS[i], { alpha: enter, scale: enter });
  }

  // Query tokens.
  for (let i = 0; i < 6; i++) {
    const enter = segEase(beat.local, 0.55 + i * 0.05, 0.95 + i * 0.05, easeOutBack);
    const matchIdx = MATCHING.indexOf(i);
    const isMatched = matchIdx >= 0;
    const isNoObj = i === NO_OBJECT_QUERY;
    const fadeP = isNoObj ? segEase(beat.local, 1.5, 2.0, easeInOut) : 0;
    const ring = isMatched ? segEase(beat.local, 1.0 + matchIdx * 0.1, 1.3 + matchIdx * 0.1, easeOut) : 0;
    drawQueryToken(ctx, qX, qY0 + i * qGap, qSize, QUERY_COLORS[i], {
      alpha: enter * (1 - fadeP * 0.85),
      scale: enter * (1 - fadeP * 0.25),
      dim: !isMatched && !isNoObj,
      ring,
    });
    if (isNoObj && fadeP > 0.05 && fadeP < 0.95) {
      text(ctx, 'no object', qX, qY0 + i * qGap + qSize / 2 + 24, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
        alpha: Math.sin(fadeP * Math.PI),
      });
    }
  }

  // Matching lines.
  for (let i = 0; i < 3; i++) {
    const qIdx = MATCHING[i];
    const lineP = segEase(beat.local, 0.9 + i * 0.12, 1.3 + i * 0.12, easeInOut);
    if (lineP <= 0.01) continue;
    const gy = gtY0 + i * gtGap;
    const qy = qY0 + qIdx * qGap;
    drawMatchLine(ctx, gtX + gtSize / 2 + 8, gy, qX - qSize / 2 - 8, qy, GT_COLORS[i], {
      progress: lineP, alpha: 0.9, width: 5,
    });
  }

  // Bottom summary.
  const sumP = segEase(beat.local, 1.7, 2.2, easeOut);
  if (sumP > 0.01) {
    const sumY = qY0 + 5 * qGap + qSize / 2 + 56;
    pill(ctx, 'one box per object · zero duplicates · no NMS', 540, sumY, {
      bg: soft(PALETTE.green, 0.88), fg: PALETTE.greenInk, size: 26, padX: 24, padY: 13,
      align: 'center', alpha: sumP,
      shadow: { color: withAlpha(PALETTE.green, 0.18), blur: 18, y: 8 },
    });
  }
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optB = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 14, w: 936, letter: optB.letter,
    text: 'Learned object queries and set-based bipartite matching assign one prediction per ground-truth object directly.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  const top = 232 + card.h + 14 + banner.h + 26;
  drawWhyMatching(ctx, t, env, top);
}

// ── RECAP: big rule + mechanism strip + chips ─────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13,
    align: 'center', letterSpacing: 2,
  });

  // Big rule.
  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'NO ANCHORS', 0, 0, {
    size: 106, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'NO NMS', 0, 126, {
    size: 106, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -200, 166, 400 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Mechanism strip.
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  if (fP > 0.01) {
    ctx.save();
    ctx.globalAlpha *= fP;
    const fy = 750;
    fillRound(ctx, 132, fy, 816, 120, 28, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
    });
    text(ctx, 'learned queries + 1:1 matching', 540, fy + 44, {
      size: 34, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
    text(ctx, '→ direct set prediction', 540, fy + 88, {
      size: 30, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }

  // Chips.
  const chips = [
    { label: 'object queries', col: ACCENT },
    { label: 'bipartite matching', col: PALETTE.violet },
    { label: 'end-to-end set loss', col: PALETTE.teal },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0.01) return;
    pill(ctx, chip.label, 540, 940 + i * 76, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 37,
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
