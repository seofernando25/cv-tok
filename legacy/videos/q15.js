// Q15 · Backprop & Optimization — the vanishing product.
// Sigmoid's derivative tops out at 0.25 and flattens to ~0 in the tails; backprop multiplies
// those small slopes layer by layer, so the gradient reaching early layers collapses exponentially.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, mix, clamp, lerp, segEase, easeInOut, easeOut, easeOutBack, pop, stagger,
  text, measureText, fitText, pill, fillRound, circle, line, polyline, flow,
  choiceCard, answerBanner, questionCard, makePlot, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.coral;
const ACCENT_DEEP = shade(ACCENT, -0.3);
const AMBER = PALETTE.amber;
const AMBER_DEEP = shade(AMBER, -0.3);

const sig = (z) => 1 / (1 + Math.exp(-z));
const dsig = (z) => {
  const s = sig(z);
  return s * (1 - s);
};

// Mini sigmoid samples for the layer tiles (u across the tile, v up), precomputed once.
const TILE_PTS = Array.from({ length: 25 }, (_, k) => {
  const z = -3.2 + (6.4 * k) / 24;
  return [k / 24, sig(z)];
});

// Chain geometry: six layer tiles in a row, L1 (early layers) on the left, L6 (near the loss) on the right.
// The chain spans x 72 → 912 so the entering packet (centre + halo) stays inside the x ≤ 1016 safe edge.
const CHAIN_W = 840;
const TILE_W = 120;
const TILE_H = 150;
const TILE_GAP = (CHAIN_W - 6 * TILE_W) / 5;
const CHAIN_X = 72;
const tileCX = (i) => CHAIN_X + TILE_W / 2 + i * (TILE_W + TILE_GAP);
const ENTRY_X = 970;
const SPARK_X = 96;
const CURVE_CY = 89; // packet/beam height inside a tile (centre of its mini curve)

// ---------------------------------------------------------------- hook

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const local = beat.local;
  questionCard(ctx, {
    x: 72, y: 264, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: segEase(local, 0, 0.7, easeOut), kicker: 'THE QUESTION · Q15',
  });

  // The product puzzle: one gradient, multiplied by a quarter at every layer.
  const tokens = ['1', '×¼', '×¼', '×¼', '×¼', '×¼', '×¼'];
  const size = 62;
  const gap = 24;
  const widths = tokens.map((tk) => measureText(ctx, tk, { size, weight: 700, family: 'mono' }));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (tokens.length - 1);
  let x = 540 - total / 2;
  const baseY = 812;
  tokens.forEach((tk, i) => {
    const a = stagger(i, local, 0.5, 0.13, 0.45, easeOut);
    if (a > 0.01) {
      text(ctx, tk, x, baseY + (1 - a) * 26, {
        size, weight: 700, family: 'mono', color: i === 0 ? PALETTE.ink : ACCENT_DEEP, alpha: a,
      });
    }
    x += widths[i] + gap;
  });

  const q = pop(local, 1.45, 0.5);
  if (q > 0.01) {
    const s = 118;
    const qGap = 20;
    const w1 = measureText(ctx, '=', { size: s, weight: 800, family: 'display' });
    const w2 = measureText(ctx, '?', { size: s, weight: 800, family: 'display' });
    const pulseS = 1 + 0.045 * Math.sin(t * 3.2);
    ctx.save();
    ctx.globalAlpha *= clamp(q);
    ctx.translate(540, 968);
    ctx.scale(pulseS, pulseS);
    text(ctx, '=', -(w1 + w2 + qGap) / 2, 0, { size: s, weight: 800, family: 'display', color: PALETTE.ink });
    text(ctx, '?', -(w1 + w2 + qGap) / 2 + w1 + qGap, 0, { size: s, weight: 800, family: 'display', color: ACCENT });
    ctx.restore();
  }

  const subA = segEase(local, 1.9, 2.4, easeOut);
  if (subA > 0.01) {
    text(ctx, 'six sigmoid layers, one backward pass', 540, 1076, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: subA,
    });
  }
}

// ---------------------------------------------------------------- see

function curveCard(ctx, { x, y, w, h, title, note, ymin, ymax, yticks, fn, curveColor, progress, xLabel, annotate }) {
  fillRound(ctx, x, y, w, h, 30, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.16), strokeWidth: 2,
    shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
  });
  pill(ctx, title, x + 28, y + 22, { bg: soft(ACCENT, 0.88), fg: ACCENT_DEEP, size: 26, padX: 18, padY: 10 });
  if (note) {
    text(ctx, note, x + w - 32, y + 44, { size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'right', baseline: 'middle' });
  }
  const plot = makePlot(ctx, {
    x: x + 110, y: y + 100, w: w - 166, h: h - 196,
    xmin: -6, xmax: 6, ymin, ymax, yticks, accent: ACCENT,
  });
  plot.axes({ xLabel, alpha: 0.9 });
  plot.curve(fn, { color: curveColor, width: 8, progress });
  if (annotate) annotate(plot);
  return plot;
}

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const local = beat.local;
  const p1 = segEase(local, 0.2, 1.2, easeInOut);
  const p2 = segEase(local, 0.85, 1.85, easeInOut);
  const roamZ = 3.4 * Math.sin(t * 0.55);

  curveCard(ctx, {
    x: 72, y: 240, w: 936, h: 396,
    title: 'sigmoid  σ(z)', note: 'bounded in (0, 1)',
    ymin: 0, ymax: 1, yticks: [0, 0.5, 1],
    fn: sig, curveColor: ACCENT, progress: p1, xLabel: '',
    annotate: (plot) => {
      ctx.save();
      ctx.globalAlpha *= clamp(p1);
      plot.dot(roamZ, sig(roamZ), { r: 10, color: ACCENT });
      ctx.restore();
      const a = segEase(local, 1.15, 1.65, easeOut);
      if (a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.fillStyle = withAlpha(ACCENT, 0.08);
      ctx.fillRect(plot.X(4), plot.y, plot.X(6) - plot.X(4), plot.h);
      ctx.fillRect(plot.X(-6), plot.y, plot.X(-4) - plot.X(-6), plot.h);
      text(ctx, 'flat tail', plot.X(5), plot.Y(0.5), { size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle' });
      text(ctx, 'flat tail', plot.X(-5), plot.Y(0.5), { size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle' });
      ctx.restore();
    },
  });

  curveCard(ctx, {
    x: 72, y: 664, w: 936, h: 396,
    title: 'derivative  σ′(z)', note: 'never negative',
    ymin: 0, ymax: 0.3, yticks: [0, 0.25],
    fn: dsig, curveColor: ACCENT_DEEP, progress: p2, xLabel: 'z',
    annotate: (plot) => {
      ctx.save();
      ctx.globalAlpha *= clamp(p2);
      plot.dot(roamZ, dsig(roamZ), { r: 10, color: ACCENT_DEEP });
      ctx.restore();
      const a = segEase(local, 1.5, 2.0, easeOut);
      if (a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha *= a;
      plot.hline(0.25, { color: AMBER, width: 3, dash: [10, 8], alpha: 0.6 });
      plot.dot(0, 0.25, { r: 13, color: AMBER, label: 'max 0.25', dy: -34, labelSize: 30, labelColor: AMBER_DEEP });
      text(ctx, '≈ 0', plot.X(4.8), plot.Y(0.055), { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle' });
      text(ctx, '≈ 0', plot.X(-4.8), plot.Y(0.055), { size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', baseline: 'middle' });
      ctx.restore();
    },
  });

  // Strip: backprop multiplies the gradient by each layer's slope, right to left.
  const stripA = segEase(local, 1.0, 1.5, easeOut);
  if (stripA > 0.01) {
    text(ctx, "backprop multiplies the gradient by each layer's slope", 540, 1116, {
      size: 29, weight: 600, family: 'body', color: PALETTE.inkSoft, align: 'center', alpha: stripA,
    });
  }
  const chipW = measureText(ctx, '× 0.25', { size: 26, weight: 700, family: 'mono' }) + 40;
  for (let i = 0; i < 6; i++) {
    const a = segEase(local, 1.35 + (5 - i) * 0.13, 1.75 + (5 - i) * 0.13, easeOut);
    if (a <= 0.01) continue;
    const cx = 540 + (i - 2.5) * (chipW + 14);
    pill(ctx, '× 0.25', cx, 1142 + (1 - a) * 16, {
      bg: soft(ACCENT, 0.88), fg: ACCENT_DEEP, size: 26, padX: 20, padY: 10, align: 'center', alpha: a,
    });
  }
}

// ---------------------------------------------------------------- test

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const local = beat.local;
  const p = beat.p;
  pill(ctx, 'WHICH ONE EXPLAINS IT?', 72, 262, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(local, 0, 0.5, easeOut), letterSpacing: 1.2,
  });
  const reasons = [
    'sigmoid outputs stay bounded in (0, 1)',
    'tails approach zero — no bias cancellation',
    'σ′(z) is positive everywhere',
  ];
  let y = 344;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(local, 0.12 + i * 0.15, 0.55 + i * 0.15, easeOut);
    const rule = i < 3 ? segEase(p, 0.26 + i * 0.17, 0.38 + i * 0.17, easeInOut) : 0;
    const state = i === 3 ? 'focus' : rule > 0.45 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 31, alpha: enter, appear: enter,
    });
    const reasonA = clamp((rule - 0.3) / 0.35);
    if (i < 3 && reasonA > 0.02) {
      const gy = y + card.h + 36;
      ctx.save();
      ctx.globalAlpha *= reasonA;
      drawCross(ctx, 118, gy, 11, { color: PALETTE.red, width: 6 });
      text(ctx, reasons[i], 146, gy, { size: 26, weight: 600, family: 'body', color: PALETTE.redInk, baseline: 'middle' });
      ctx.restore();
    }
    y += card.h + 72;
  });
  const keep = pop(local, beat.dur * 0.7, 0.45);
  if (keep > 0.01) {
    pill(ctx, 'this one survives the math', 540, y - 72 + 16, {
      bg: soft(ACCENT, 0.86), fg: ACCENT_DEEP, size: 27, weight: 700, family: 'body',
      padX: 24, padY: 13, align: 'center', alpha: clamp(keep),
    });
  }
  // The math all three traps fail against: the derivative formula itself.
  const mathA = segEase(p, 0.7, 0.88, easeOut);
  if (mathA > 0.01) {
    const my = 1044;
    ctx.save();
    ctx.globalAlpha *= mathA;
    ctx.translate(0, (1 - mathA) * 20);
    fillRound(ctx, 72, my, 936, 124, 26, PALETTE.white, {
      stroke: withAlpha(ACCENT, 0.18), strokeWidth: 2,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 24, y: 10 },
    });
    text(ctx, 'σ′(z) = σ(z) · (1 − σ(z))', 540, my + 50, {
      size: 34, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
    });
    text(ctx, 'bounded output · always positive slope · max 0.25 at z = 0', 540, my + 94, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
}

// ---------------------------------------------------------------- why

function drawTile(ctx, x, y, label, flash, alpha) {
  if (alpha <= 0.01) return;
  const bg = mix(PALETTE.white, soft(ACCENT, 0.7), flash * 0.85);
  fillRound(ctx, x, y, TILE_W, TILE_H, 22, bg, {
    stroke: withAlpha(ACCENT, 0.16 + 0.55 * flash),
    strokeWidth: 2.5 + 2 * flash,
    alpha,
    shadow: flash > 0.04 ? { color: withAlpha(ACCENT, 0.22 * flash), blur: 22, y: 8 } : null,
  });
  text(ctx, label, x + TILE_W / 2, y + 28, {
    size: 26, weight: 700, family: 'mono', color: flash > 0.35 ? ACCENT_DEEP : PALETTE.muted,
    align: 'center', baseline: 'middle', alpha,
  });
  const pts = TILE_PTS.map(([u, v]) => [x + 18 + u * (TILE_W - 36), y + 46 + (1 - v) * 86]);
  polyline(ctx, pts, { color: mix(shade(ACCENT, 0.3), ACCENT, flash), width: 5 + 2 * flash, alpha });
}

function drawChain(ctx, t, env, topY) {
  const beat = env.phase('why');
  const local = beat.local;
  const p = beat.p;
  const enter = segEase(local, 0, 0.5, easeOut);
  const tileY = topY + 120;
  const beamY = tileY + CURVE_CY;

  ctx.save();
  ctx.globalAlpha *= enter;
  text(ctx, 'early layers', CHAIN_X, topY + 30, { size: 28, weight: 700, family: 'body', color: PALETTE.muted, baseline: 'middle' });
  text(ctx, 'gradient from the loss', 1008, topY + 30, { size: 28, weight: 700, family: 'body', color: ACCENT_DEEP, align: 'right', baseline: 'middle' });
  ctx.restore();

  const travel = segEase(p, 0.1, 0.82, easeInOut);
  const packetX = lerp(ENTRY_X, SPARK_X, travel);
  const tileTravel = (i) => (ENTRY_X - tileCX(i)) / (ENTRY_X - SPARK_X);
  let passed = 0;
  for (let i = 0; i < 6; i++) if (travel >= tileTravel(i)) passed++;

  for (let i = 0; i < 6; i++) {
    const cx = tileCX(i);
    const flash = travel > 0 ? clamp(1 - Math.abs(packetX - cx) / 110) : 0;
    const a = segEase(local, 0.15 + (5 - i) * 0.07, 0.55 + (5 - i) * 0.07, easeOut);
    drawTile(ctx, cx - TILE_W / 2, tileY, `L${i + 1}`, flash, a);
    const chipA = segEase(travel, tileTravel(i) - 0.01, tileTravel(i) + 0.05, easeOutBack);
    if (chipA > 0.01) {
      pill(ctx, '× 0.25', cx, topY + 52, {
        bg: soft(ACCENT, 0.86), fg: ACCENT_DEEP, size: 26, padX: 16, padY: 9, align: 'center', alpha: clamp(chipA),
      });
    }
  }

  // The gradient packet: full strength at the loss, multiplied down at every gate.
  // Radii are capped so centre + halo never crosses the x ≤ 1016 safe edge at entry.
  const s = Math.pow(0.62, passed);
  const aP = Math.pow(0.72, passed);
  if (travel > 0.002 && packetX < ENTRY_X - 4) {
    line(ctx, ENTRY_X, beamY, packetX, beamY, { color: ACCENT, width: 22 * s + 8, alpha: 0.16 * aP + 0.05 });
    line(ctx, ENTRY_X, beamY, packetX, beamY, { color: ACCENT, width: 16 * s + 4, alpha: 0.75 * aP + 0.1 });
    flow(ctx, [[ENTRY_X, beamY], [packetX, beamY]], { t, count: 6, color: ACCENT_DEEP, size: 4 + 5 * s, speed: 0.45, alpha: aP });
  }
  if (travel > 0.002) {
    const r = 6 + 20 * s;
    const bob = Math.sin(t * 5) * 2;
    circle(ctx, packetX, beamY + bob, r + 10 + 2 * Math.sin(t * 4), { fill: withAlpha(ACCENT, 0.1 + 0.1 * aP) });
    circle(ctx, packetX, beamY + bob, r, { fill: ACCENT, stroke: PALETTE.white, width: 4, alpha: 0.35 + 0.65 * aP });
  }
  pill(ctx, '1.0', 1008, topY - 58, {
    bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, padX: 16, padY: 9, align: 'right',
    alpha: enter, stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2,
  });

  const resA = segEase(p, 0.8, 0.9, easeOutBack);
  if (resA > 0.01) {
    pill(ctx, '0.25⁶ ≈ 2.4 × 10⁻⁴ at layer 1', 540, topY + 310, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 31, padX: 28, padY: 15, align: 'center',
      alpha: clamp(resA), family: 'mono',
    });
  }
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const local = beat.local;
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(local, 0, 0.5, easeOut);
  choiceCard(ctx, {
    x: 72, y: 226, w: 936, letter: optD.letter, text: optD.text, state: 'correct',
    accent: ACCENT, size: 31, alpha: enter, appear: enter,
  });
  const banner = answerBanner(ctx, {
    x: 72, y: 346, w: 936, letter: optD.letter,
    text: 'Flat tails yield near-zero derivatives. Backprop multiplies these small slopes layer by layer, so gradients shrink exponentially toward the early layers.',
    accent: ACCENT, appear: Math.max(0.002, segEase(local, 0.2, 0.8, easeOut)), size: 32,
  });
  drawChain(ctx, t, env, 346 + banner.h + 200);
}

// ---------------------------------------------------------------- recap

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const local = beat.local;
  const enter = segEase(local, 0, 0.6, easeOut);
  pill(ctx, 'REMEMBER THIS', 540, 258, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2, alpha: enter,
  });

  const formula = 'σ′ ≤ 0.25';
  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(0, (1 - enter) * 26);
  const fSize = fitText(ctx, formula, 540, 528, 880, {
    size: 150, minSize: 96, weight: 800, family: 'display', color: PALETTE.ink, align: 'center',
  });
  const fw = measureText(ctx, formula, { size: fSize, weight: 800, family: 'display' });
  fillRound(ctx, 540 - fw / 2, 570, fw * segEase(local, 0.35, 1.05, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  const subA = pop(local, 0.6, 0.5);
  if (subA > 0.01) {
    const label = '0.25⁶ ≈ 2.4 × 10⁻⁴';
    const bw = measureText(ctx, label, { size: 54, weight: 700, family: 'mono' }) + 60;
    ctx.save();
    ctx.globalAlpha *= clamp(subA);
    ctx.translate(540, 692);
    const sc = 0.9 + 0.1 * clamp(subA);
    ctx.scale(sc, sc);
    fillRound(ctx, -bw / 2, -44, bw, 88, 44, soft(ACCENT, 0.87), { stroke: withAlpha(ACCENT, 0.3), strokeWidth: 2.5 });
    text(ctx, label, 0, 2, { size: 54, weight: 700, family: 'mono', color: ACCENT_DEEP, align: 'center', baseline: 'middle' });
    ctx.restore();
  }

  const chips = [
    'flat tails → slopes near zero',
    'the chain rule multiplies them with depth',
    'ReLU and skip connections fight back',
  ];
  chips.forEach((c, i) => {
    const a = segEase(local, 0.95 + i * 0.2, 1.45 + i * 0.2, easeOut);
    if (a <= 0.01) return;
    pill(ctx, c, 540, 792 + i * 80 + (1 - a) * 22, {
      bg: PALETTE.white, fg: PALETTE.inkSoft, size: 28, weight: 600, family: 'body',
      padX: 26, padY: 14, align: 'center', alpha: a, stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2,
    });
  });

  const mA = segEase(local, 1.7, 2.2, easeOut);
  if (mA > 0.01) {
    const s = 50;
    const mGap = 18;
    const p1 = 'tiny × tiny × tiny =';
    const p2 = 'nothing';
    const w1 = measureText(ctx, p1, { size: s, weight: 800, family: 'display' });
    const w2 = measureText(ctx, p2, { size: s, weight: 800, family: 'display' });
    const x0 = 540 - (w1 + w2 + mGap) / 2;
    text(ctx, p1, x0, 1108, { size: s, weight: 800, family: 'display', color: PALETTE.ink, alpha: mA });
    text(ctx, p2, x0 + w1 + mGap, 1108, { size: s, weight: 800, family: 'display', color: ACCENT, alpha: mA });
  }
}

// ---------------------------------------------------------------- scene

export default defineVideo({
  id: 15,
  accent: 'coral',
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
