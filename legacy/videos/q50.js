// Q50 · Transformers & Self-Supervision — MAE masks ~75% of patches because image patches are
// spatially redundant: neighbors correlate, so low masking lets the model trivially interpolate.
// Visual arc: photo → 6×6 patch grid → 75% mask tokens / 25% visible → encoder/decoder flow,
// then a side-by-side: image patch (easy to guess from neighbors) vs text word (hard to guess).

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, segEase,
  easeInOut, easeOut, easeOutBack, pop,
  text, fitText, pill, fillRound, line, arrow, flow,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.amber;
const ACCENT_DARK = '#B45309';
const MASK_GREY = '#D6D0C8';
const MASK_DARK = '#A8A29E';
const SKY_TOP = '#BFDBFE';
const SKY_BOT = '#93C5FD';
const SUN_CORE = '#FDE68A';
const SUN_EDGE = '#F59E0B';
const HILL_TOP = '#86EFAC';
const HILL_BOT = '#166534';

const GRID = 6;
const TOTAL = GRID * GRID; // 36

// ── Precomputed data (deterministic, outside draw) ────────────────────────────

// Synthetic "photo": sky at top, warm sun upper-right, green hills below.
function photoColor(r, c) {
  const v = r / (GRID - 1); // 0 top → 1 bottom
  const u = c / (GRID - 1); // 0 left → 1 right
  // Sun glow centered around (u=0.65, v=0.28)
  const dx = u - 0.65;
  const dy = v - 0.28;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.30 && v < 0.55) return mix(SUN_CORE, SUN_EDGE, d / 0.30);
  // Sky (top ~45%)
  if (v < 0.45) return mix(SKY_TOP, SKY_BOT, v / 0.45);
  // Hills (bottom 55%)
  const t = (v - 0.45) / 0.55;
  const base = mix(HILL_TOP, HILL_BOT, t);
  // Darker hill silhouette on the left for depth
  if (u < 0.30 && v > 0.55 && v < 0.85) return mix(base, '#14532D', 0.45);
  return base;
}

// Build the 36 patches with their photo colors.
const PATCHES = [];
for (let r = 0; r < GRID; r++) {
  for (let c = 0; c < GRID; c++) {
    PATCHES.push({ r, c, idx: r * GRID + c, color: photoColor(r, c) });
  }
}

// Hand-picked visible positions (9 of 36 = 25%), scattered for visual balance.
const VISIBLE_IDX = new Set([0, 5, 7, 14, 16, 21, 28, 30, 35]);

// World-space position of a patch on the ground plane (for View3D).
const SPACING = 0.92;
const TILE = 0.74;
function patchWorld(idx) {
  const r = Math.floor(idx / GRID);
  const c = idx % GRID;
  return {
    x: (c - (GRID - 1) / 2) * SPACING,
    z: (r - (GRID - 1) / 2) * SPACING,
  };
}

// Draw a flat square tile on the ground plane via View3D projection.
function drawTile(ctx, v, wx, wz, y, size, fill, opts = {}) {
  const h = size / 2;
  const corners = [
    [wx - h, y, wz - h],
    [wx + h, y, wz - h],
    [wx + h, y, wz + h],
    [wx - h, y, wz + h],
  ];
  const pts = corners.map((p) => v.project(p));
  if (pts.some((p) => !p.visible)) return null;
  ctx.save();
  ctx.globalAlpha *= clamp(opts.alpha ?? 1);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = color(fill);
  ctx.fill();
  if (opts.stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = opts.strokeWidth ?? 2;
    ctx.strokeStyle = color(opts.stroke);
    ctx.stroke();
  }
  ctx.restore();
  return { cx: (pts[0].x + pts[2].x) / 2, cy: (pts[0].y + pts[2].y) / 2 };
}

// ── Hook: question card + bold 75% teaser ─────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 48, p: appear,
    kicker: 'THE QUESTION · Q50',
  });

  // Teaser: a mini 6×6 grid where 27 cells are grey "?" and 9 glow amber.
  const top = card.y + card.h + 60;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  const cell = 64;
  const gap = 8;
  const gridW = GRID * cell + (GRID - 1) * gap;
  const gridH = gridW;
  const gx = 540 - gridW / 2;

  ctx.save();
  ctx.globalAlpha *= reveal;

  for (let i = 0; i < TOTAL; i++) {
    const r = Math.floor(i / GRID);
    const c = i % GRID;
    const x = gx + c * (cell + gap);
    const y = top + r * (cell + gap);
    const enter = segEase(beat.local, 0.5 + i * 0.018, 0.9 + i * 0.018, easeOut);
    if (enter <= 0) continue;
    const isVis = VISIBLE_IDX.has(i);
    const s = cell * enter;
    const ox = x + (cell - s) / 2;
    const oy = y + (cell - s) / 2;
    if (isVis) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i);
      fillRound(ctx, ox, oy, s, s, 14, PATCHES[i].color, {
        stroke: withAlpha(ACCENT, 0.6 + pulse * 0.4), strokeWidth: 3,
      });
    } else {
      fillRound(ctx, ox, oy, s, s, 14, MASK_GREY, { stroke: withAlpha(MASK_DARK, 0.4), strokeWidth: 2 });
      if (enter > 0.6) {
        text(ctx, '?', ox + s / 2, oy + s / 2 + 2, {
          size: 30 * enter, weight: 800, family: 'display', color: MASK_DARK,
          align: 'center', baseline: 'middle', alpha: (enter - 0.6) / 0.4,
        });
      }
    }
  }

  // Big 75% callout centered below the grid.
  const calloutY = top + gridH + 40;
  const bigP = pop(beat.local, 1.1, 0.5);
  if (bigP > 0) {
    ctx.save();
    ctx.globalAlpha *= bigP;
    text(ctx, '75% masked', 540, calloutY + 60, {
      size: 72, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -2,
    });
    text(ctx, 'only 25% visible to the encoder', 540, calloutY + 108, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    });
    ctx.restore();
  }

  ctx.restore();
}

// ── See: 3D patch grid → masking → visible/encoder flow ───────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · MAE PRETRAINING', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.5, easeOut),
  });

  const v = new View3D({
    cx: 540, cy: 730, scale: 124,
    yaw: -0.42 + Math.sin(t * 0.25) * 0.06,
    pitch: 0.62, dist: 12,
  });

  // Soft floor grid.
  v.grid(ctx, {
    plane: 'xz', at: -0.02, a: [-3.2, 3.2], b: [-3.2, 3.2], step: SPACING,
    color: PALETTE.ink, alpha: 0.06, width: 2,
  });

  // Animation phases (normalized 0→1 within the beat).
  const maskP = segEase(p, 0.25, 0.48, easeInOut);          // 75% sink + grey out
  const riseP = segEase(p, 0.48, 0.68, easeOutBack);        // 25% rise + glow
  const beamP = segEase(p, 0.68, 0.90, easeInOut);          // beams to encoder/decoder

  // Draw order: farthest first (painter's algorithm on z-depth).
  const order = PATCHES.map((patch) => {
    const w = patchWorld(patch.idx);
    const proj = v.project([w.x, 0, w.z]);
    return { patch, w, depth: proj.z };
  }).sort((a, b) => b.depth - a.depth);

  for (const { patch, w } of order) {
    const isVis = VISIBLE_IDX.has(patch.idx);
    const staggerIdx = patch.idx;
    const enter = segEase(p, 0.02 + staggerIdx * 0.004, 0.18 + staggerIdx * 0.004, easeOut);
    if (enter <= 0) continue;

    let y = 0.06;
    let fill = patch.color;
    let stroke = withAlpha(PALETTE.white, 0.7);
    let strokeW = 2;
    let alpha = enter;
    let size = TILE * enter;

    if (isVis) {
      // Visible patches rise up and glow amber.
      y = lerp(0.06, 0.55, riseP);
      const glow = 0.5 + 0.5 * Math.sin(t * 4 + patch.idx);
      fill = mix(patch.color, ACCENT, riseP * 0.35);
      stroke = withAlpha(ACCENT, 0.5 + glow * 0.5 * riseP);
      strokeW = 2 + riseP * 2;
      size = TILE * enter * (1 + riseP * 0.08);
    } else {
      // Masked patches sink slightly and turn uniform grey.
      y = lerp(0.06, -0.08, maskP);
      fill = mix(patch.color, MASK_GREY, maskP);
      stroke = withAlpha(MASK_DARK, 0.3 + maskP * 0.3);
      alpha = enter * lerp(1, 0.85, maskP);
    }

    const center = drawTile(ctx, v, w.x, w.z, y, size, fill, { stroke, strokeWidth: strokeW, alpha });

    // "?" on masked tiles once they've greyed out.
    if (!isVis && maskP > 0.5 && center) {
      const qAlpha = (maskP - 0.5) / 0.5;
      text(ctx, '?', center.cx, center.cy + 2, {
        size: 30, weight: 800, family: 'display', color: MASK_DARK,
        align: 'center', baseline: 'middle', alpha: qAlpha * 0.8,
      });
    }
  }

  // Beams from visible patches rising toward an encoder zone above.
  if (beamP > 0) {
    const encY = 2.1;
    for (const idx of VISIBLE_IDX) {
      const w = patchWorld(idx);
      const a = v.project([w.x, 0.6, w.z]);
      const b = v.project([w.x * 0.3, encY, w.z * 0.3]);
      if (!a.visible || !b.visible) continue;
      ctx.save();
      ctx.globalAlpha *= beamP * 0.55;
      line(ctx, a.x, a.y, b.x, b.y, { color: ACCENT, width: 3, dash: [8, 10] });
      ctx.restore();
      flow(ctx, [[a.x, a.y], [b.x, b.y]], {
        t, count: 3, color: ACCENT, size: 6, speed: 0.8, alpha: beamP * 0.9,
      });
    }

    // Encoder slab label (floating above the grid).
    const encPos = v.project([0, encY + 0.3, 0]);
    if (encPos.visible) {
      ctx.save();
      ctx.globalAlpha *= beamP;
      pill(ctx, 'encoder · sees 25%', encPos.x, encPos.y - 24, {
        bg: withAlpha(PALETTE.ink, 0.92), fg: PALETTE.paper, size: 26, padX: 20, padY: 12,
        align: 'center',
      });
      ctx.restore();
    }
  }

  // Stage labels below the 3D scene.
  const lblAlpha = segEase(beat.local, 0.3, 0.8, easeOut);
  ctx.save();
  ctx.globalAlpha *= lblAlpha;

  // Legend row.
  const legY = 1080;
  fillRound(ctx, 172, legY, 36, 36, 10, MASK_GREY, { stroke: withAlpha(MASK_DARK, 0.4), strokeWidth: 2 });
  text(ctx, '75% mask tokens', 222, legY + 20, {
    size: 28, weight: 700, family: 'body', color: PALETTE.inkSoft, baseline: 'middle',
  });
  fillRound(ctx, 562, legY, 36, 36, 10, PATCHES[14].color, { stroke: ACCENT, strokeWidth: 3 });
  text(ctx, '25% visible → encoder', 612, legY + 20, {
    size: 28, weight: 700, family: 'body', color: ACCENT_DARK, baseline: 'middle',
  });

  // Decoder note.
  const decP = segEase(beat.local, 1.2, 1.8, easeOut);
  if (decP > 0) {
    ctx.save();
    ctx.globalAlpha *= decP;
    pill(ctx, 'decoder reconstructs all 36 patches', 540, 1170, {
      bg: soft(ACCENT, 0.88), fg: ACCENT_DARK, size: 26, padX: 24, padY: 14, align: 'center',
    });
    ctx.restore();
  }
  ctx.restore();
}

// ── Test: options with traps ruled out ────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY 75% AND NOT 15%?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'decoder handles all tokens — no crash',
    B: 'MAE is self-supervised — predicts pixels',
    C: 'patches are dense pixel vectors, not fewer bits',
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

    if (!isCorrect && ruledOut > 0.05) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruledOut);
      const noteY = y + card.h + 6;
      fillRound(ctx, 72, noteY, 936, 46, 23, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(PALETTE.red, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 24, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 52;
    }
    y += card.h + 16;
  });

  // Masking-rate comparison strip: text-style ~15% vs MAE 75%.
  const stripP = segEase(beat.local, 1.7, 2.3, easeOut);
  if (stripP > 0) {
    ctx.save();
    ctx.globalAlpha *= stripP;
    const cell = 26;
    const gap = 4;
    const miniW = GRID * cell + (GRID - 1) * gap;
    const gridY = 1036;
    const textMasked = new Set([4, 12, 19, 27, 34]); // ~15% of 36
    const maeMasked = new Set(PATCHES.map((p) => p.idx).filter((i) => !VISIBLE_IDX.has(i)));
    const groups = [
      { cx: 300, masked: textMasked, label: 'text masking · 15%', col: PALETTE.slate, fg: PALETTE.slate },
      { cx: 780, masked: maeMasked, label: 'MAE masking · 75%', col: ACCENT, fg: ACCENT_DARK },
    ];
    for (const g of groups) {
      pill(ctx, g.label, g.cx, 970, {
        bg: soft(g.col, 0.86), fg: g.fg, size: 26, padX: 18, padY: 10, align: 'center',
      });
      const gx = g.cx - miniW / 2;
      for (let i = 0; i < TOTAL; i++) {
        const r = Math.floor(i / GRID);
        const c = i % GRID;
        const x = gx + c * (cell + gap);
        const yy = gridY + r * (cell + gap);
        const enter = segEase(beat.local, 1.7 + i * 0.012, 2.1 + i * 0.012, easeOut);
        if (enter <= 0) continue;
        if (g.masked.has(i)) {
          fillRound(ctx, x, yy, cell, cell, 7, MASK_GREY, { stroke: withAlpha(MASK_DARK, 0.4), strokeWidth: 1.5, alpha: enter });
        } else {
          fillRound(ctx, x, yy, cell, cell, 7, PATCHES[i].color, { stroke: withAlpha(g.col, 0.55), strokeWidth: 2, alpha: enter });
        }
      }
    }
    text(ctx, 'vs', 540, gridY + miniW / 2, {
      size: 30, weight: 800, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle',
      alpha: segEase(beat.local, 2.0, 2.4, easeOut),
    });
    ctx.restore();
  }

  // Hint chip at the bottom.
  const hintP = pop(beat.local, 2.5, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: compare guessing a missing pixel patch vs a missing word', 540, 1252, {
      bg: soft(ACCENT, 0.88), fg: ACCENT_DARK, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer banner + side-by-side redundancy comparison ───────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  // Correct option card.
  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  // Answer banner.
  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 14, w: 936, letter: optD.letter,
    text: 'Neighboring pixels correlate strongly, so low masking allows trivial interpolation instead of semantic learning.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // Side-by-side comparison below.
  const top = 232 + card.h + 14 + banner.h + 36;
  const cmpP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= cmpP;

  const panelW = 444;
  const panelH = 520;
  const leftX = 72;
  const rightX = 1008 - panelW;
  const panelY = top;

  // ── Left panel: IMAGE PATCHES (easy to guess) ──
  fillRound(ctx, leftX, panelY, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, 'IMAGE PATCHES', leftX + panelW / 2, panelY + 20, {
    bg: soft(ACCENT, 0.86), fg: ACCENT_DARK, size: 26, padX: 18, padY: 10, align: 'center', letterSpacing: 1,
  });

  // 3×3 mini grid, center masked, arrows from 8 neighbors.
  const miniCell = 80;
  const miniGap = 8;
  const miniW = 3 * miniCell + 2 * miniGap;
  const miniX = leftX + (panelW - miniW) / 2;
  const miniY = panelY + 100;
  const centerIdx = 4; // center of 3×3

  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3);
    const c = i % 3;
    const x = miniX + c * (miniCell + miniGap);
    const y = miniY + r * (miniCell + miniGap);
    const a = segEase(beat.local, 0.6 + i * 0.05, 1.0 + i * 0.05, easeOut);
    if (a <= 0) continue;
    if (i === centerIdx) {
      // Masked center.
      fillRound(ctx, x, y, miniCell, miniCell, 14, MASK_GREY, {
        stroke: withAlpha(ACCENT, 0.6), strokeWidth: 3, alpha: a,
      });
      text(ctx, '?', x + miniCell / 2, y + miniCell / 2 + 2, {
        size: 40, weight: 800, family: 'display', color: ACCENT_DARK,
        align: 'center', baseline: 'middle', alpha: a,
      });
    } else {
      // Neighbor patch with photo color.
      const pr = Math.floor(i / 3);
      const pc = i % 3;
      fillRound(ctx, x, y, miniCell, miniCell, 14, photoColor(pr + 1, pc + 1), {
        stroke: withAlpha(PALETTE.white, 0.8), strokeWidth: 2, alpha: a,
      });
    }
  }

  // Arrows from 8 neighbors converging on the center (drawn after tiles).
  const arrowP = segEase(beat.local, 1.0, 1.5, easeOut);
  if (arrowP > 0) {
    const ccx = miniX + miniCell + miniGap + miniCell / 2;
    const ccy = miniY + miniCell + miniGap + miniCell / 2;
    for (let i = 0; i < 9; i++) {
      if (i === centerIdx) continue;
      const r = Math.floor(i / 3);
      const c = i % 3;
      const nx = miniX + c * (miniCell + miniGap) + miniCell / 2;
      const ny = miniY + r * (miniCell + miniGap) + miniCell / 2;
      // Shorten arrow so it doesn't overlap the tiles.
      const dx = ccx - nx;
      const dy = ccy - ny;
      const len = Math.sqrt(dx * dx + dy * dy);
      const ux = dx / len;
      const uy = dy / len;
      const startX = nx + ux * (miniCell / 2 + 2);
      const startY = ny + uy * (miniCell / 2 + 2);
      const endX = ccx - ux * (miniCell / 2 + 2);
      const endY = ccy - uy * (miniCell / 2 + 2);
      arrow(ctx, startX, startY, endX, endY, {
        color: ACCENT, width: 5, head: 16, alpha: arrowP * 0.85, progress: arrowP,
      });
    }
  }

  text(ctx, 'neighbors correlate', leftX + panelW / 2, panelY + panelH - 56, {
    size: 28, weight: 700, family: 'body', color: ACCENT_DARK, align: 'center',
    alpha: segEase(beat.local, 1.2, 1.6, easeOut),
  });
  text(ctx, '→ easy to interpolate', leftX + panelW / 2, panelY + panelH - 22, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(beat.local, 1.3, 1.7, easeOut),
  });

  // ── Right panel: TEXT TOKENS (hard to guess) ──
  fillRound(ctx, rightX, panelY, panelW, panelH, 28, PALETTE.white, {
    stroke: withAlpha(PALETTE.slate, 0.25), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, 'TEXT TOKENS', rightX + panelW / 2, panelY + 20, {
    bg: soft(PALETTE.slate, 0.86), fg: PALETTE.slate, size: 26, padX: 18, padY: 10, align: 'center', letterSpacing: 1,
  });

  // Sentence on two lines: "the cat sat" / "on the ___"
  // Each word is an isolated token box — no connecting lines (unlike image patches).
  const line1 = ['the', 'cat', 'sat'];
  const line2 = ['on', 'the', '___'];
  const wordSize = 32;
  const wordGap = 14;
  const line1Y = panelY + 170;
  const line2Y = panelY + 280;

  // Helper to draw a word as an isolated token.
  const drawToken = (word, x, y, alpha, isMask = false) => {
    const wWidth = isMask ? 90 : measureWord(ctx, word, wordSize) + 28;
    fillRound(ctx, x, y - wordSize - 10, wWidth, wordSize + 24, 12,
      isMask ? MASK_GREY : soft(PALETTE.slate, 0.92), {
        stroke: withAlpha(PALETTE.slate, isMask ? 0.5 : 0.25), strokeWidth: 2, alpha,
      });
    if (isMask) {
      text(ctx, '?', x + wWidth / 2, y - wordSize / 2 + 2, {
        size: 34, weight: 800, family: 'display', color: PALETTE.slate,
        align: 'center', baseline: 'middle', alpha,
      });
    } else {
      text(ctx, word, x + wWidth / 2, y - wordSize / 2 + 2, {
        size: wordSize, weight: 600, family: 'body', color: PALETTE.inkSoft,
        align: 'center', baseline: 'middle', alpha,
      });
    }
    return wWidth;
  };

  // Line 1.
  let wx = rightX + 36;
  line1.forEach((word, i) => {
    const a = segEase(beat.local, 0.7 + i * 0.08, 1.1 + i * 0.08, easeOut);
    if (a <= 0) return;
    wx += drawToken(word, wx, line1Y, a) + wordGap;
  });

  // Line 2 with masked word.
  wx = rightX + 36;
  line2.forEach((word, i) => {
    const a = segEase(beat.local, 0.9 + i * 0.08, 1.3 + i * 0.08, easeOut);
    if (a <= 0) return;
    wx += drawToken(word, wx, line2Y, a, word === '___') + wordGap;
  });

  // "No spatial neighbors" annotation.
  const noNeighborP = segEase(beat.local, 1.3, 1.7, easeOut);
  if (noNeighborP > 0) {
    ctx.save();
    ctx.globalAlpha *= noNeighborP;
    text(ctx, 'no spatial neighbors', rightX + panelW / 2, panelY + panelH - 56, {
      size: 28, weight: 700, family: 'body', color: PALETTE.slate, align: 'center',
    });
    text(ctx, '→ hard to guess', rightX + panelW / 2, panelY + panelH - 22, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    });
    ctx.restore();
  }

  ctx.restore();

  // Bottom mechanism pill.
  const mechP = segEase(beat.local, 1.5, 2.1, easeOut);
  if (mechP > 0) {
    pill(ctx, '75% masking blocks the neighbor shortcut', 540, panelY + panelH + 36, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 28, padX: 26, padY: 15, align: 'center', alpha: mechP,
      shadow: { color: 'rgba(21,22,28,0.18)', blur: 18, y: 8 },
    });
  }
}

function measureWord(ctx, word, size = 34) {
  ctx.save();
  ctx.font = `600 ${size}px 'Inter', system-ui, sans-serif`;
  const w = ctx.measureText(word).width;
  ctx.restore();
  return w;
}

// ── Recap: big takeaway + chips ───────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big two-line rule.
  const y0 = 480;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'redundant pixels', 0, 0, {
    size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, '→ mask 75%', 0, 120, {
    size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -260, 158, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Formula card.
  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 760;
  fillRound(ctx, 152, fy, 776, 120, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  fitText(ctx, 'correlated neighbors = trivial interpolation', 540, fy + 60, 696, {
    size: 36, minSize: 26, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips.
  const chips = [
    { label: 'spatial redundancy', col: ACCENT },
    { label: 'self-supervised · pixels not labels', col: PALETTE.teal },
    { label: 'high masking forces semantic learning', col: PALETTE.violet },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 950 + i * 76, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.15),
      size: 28, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  // Bottom mnemonic.
  const mP = segEase(beat.local, 1.4, 1.9, easeOut);
  if (mP > 0) {
    text(ctx, 'images: ask your neighbor  ·  text: good luck', 540, 1250, {
      size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: mP,
    });
  }

  ctx.restore();
}

// ── Scene definition ──────────────────────────────────────────────────────────

export default defineVideo({
  id: 50,
  accent: 'amber',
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
