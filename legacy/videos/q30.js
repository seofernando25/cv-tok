// Q30 · Architectures & Training — ConvNeXt modernized ResNet with transformer-era insights.
// Hero visual: a ResNet bottleneck block morphs, one change at a time, into a ConvNeXt block:
// proportions flip (inverted bottleneck), the 3x3 conv grows into a 7x7 depthwise slab,
// the ReLU kink smooths into GELU, BatchNorm tiles swap for LayerNorm, extra activations drop away.
// The residual skip connection stays put throughout — that part never changed.

import {
  defineVideo, PALETTE, mix, soft, shade, withAlpha, clamp, seg, segEase, easeOut, easeInOut,
  text, measureText, pill, fillRound, circle, line,
  questionCard, choiceCard, answerBanner, drawCheck,
} from '../lib/kit.js';
import {
  VIOLET, OLD, drawBlock, drawKernelGrid, drawFlipTile, drawActIcon, pillRow,
} from './q30.helpers.js';

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  questionCard(ctx, {
    x: 72, y: 262, w: 936, text: env.entry.question, accent: VIOLET, size: 46, p: appear, kicker: 'THE QUESTION · Q30',
  });

  const teaser = segEase(beat.local, 0.55, 1.35, easeOut);
  if (teaser <= 0.01) return;
  const lift = (1 - teaser) * 36;
  ctx.save();
  ctx.globalAlpha *= teaser;

  text(ctx, 'ResNet · 2015', 300, 672 + lift, { size: 38, weight: 800, family: 'display', color: shade(OLD, -0.25), align: 'center' });
  text(ctx, 'ConvNeXt · 2022', 780, 672 + lift, { size: 38, weight: 800, family: 'display', color: shade(VIOLET, -0.2), align: 'center' });

  // Two mini block silhouettes: same skeleton, flipped proportions.
  drawBlock(ctx, { x: 131, y: 740 + lift, s: 0.36, flip: 0, labels: false, dots: false, tags: false });
  drawBlock(ctx, { x: 611, y: 740 + lift, s: 0.36, flip: 1, kernel: 1, act: 1, norm: 1, labels: false, dots: false, tags: false, glow: 0.6 });

  text(ctx, 'wide · narrow · wide', 300, 862 + lift, { size: 28, weight: 600, family: 'body', color: PALETTE.muted, align: 'center' });
  text(ctx, 'narrow · wide · narrow', 780, 862 + lift, { size: 28, weight: 700, family: 'body', color: shade(VIOLET, -0.15), align: 'center' });

  // Pulsing question mark between the two eras.
  const pk = 1 + 0.07 * Math.sin(t * 3.4);
  ctx.save();
  ctx.translate(540, 772 + lift);
  ctx.scale(pk, pk);
  circle(ctx, 0, 0, 56, { stroke: withAlpha(VIOLET, 0.14), width: 12 });
  circle(ctx, 0, 0, 46, { fill: PALETTE.white, stroke: withAlpha(VIOLET, 0.7), width: 4 });
  text(ctx, '?', 0, 4, { size: 58, weight: 800, family: 'display', color: VIOLET, align: 'center', baseline: 'middle' });
  ctx.restore();

  // Deterministic sparkles arcing over the new era.
  for (let i = 0; i < 6; i++) {
    const ang = -2.5 + i * 0.38;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
    circle(ctx, 780 + Math.cos(ang) * 200, 805 + Math.sin(ang) * 105 + lift, 5 + (i % 3) * 2, { fill: withAlpha(VIOLET, 0.5 * tw) });
  }

  pill(ctx, '2015 → 2022 · seven years of transformer ideas', 540, 930 + lift, {
    align: 'center', bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, padX: 22, padY: 12,
    stroke: withAlpha(VIOLET, 0.22), strokeWidth: 2,
  });
  ctx.restore();
}

function drawSwapCard(ctx, { x, y, w, h, title, lines, state, prog, icon, enter }) {
  const active = state === 'active';
  const done = state === 'done';
  const lit = active || done;
  const lift = active ? -8 : 0;
  ctx.save();
  ctx.globalAlpha *= enter;
  fillRound(ctx, x, y + lift, w, h, 28, active ? soft(VIOLET, 0.93) : PALETTE.white, {
    stroke: active ? withAlpha(VIOLET, 0.85) : done ? withAlpha(VIOLET, 0.4) : PALETTE.hairline,
    strokeWidth: active ? 4 : 2.5,
    shadow: active
      ? { color: withAlpha(VIOLET, 0.22), blur: 30, y: 12 }
      : { color: 'rgba(21,22,28,0.06)', blur: 18, y: 8 },
  });
  text(ctx, title, x + w / 2, y + lift + 46, {
    size: 26, weight: 700, family: 'mono', color: lit ? VIOLET : PALETTE.muted, align: 'center', letterSpacing: 1.5,
  });
  ctx.save();
  if (state === 'idle') ctx.globalAlpha *= 0.45;
  icon(ctx, x + w / 2, y + lift + 152, prog);
  ctx.restore();
  lines.forEach((ln, i) => {
    text(ctx, ln, x + w / 2, y + lift + h - 78 + i * 38, {
      size: 28, weight: 700, family: 'display', color: lit ? PALETTE.ink : PALETTE.muted, align: 'center',
    });
  });
  if (done) {
    circle(ctx, x + w - 32, y + lift + 32, 17, { fill: PALETTE.green });
    drawCheck(ctx, x + w - 32, y + lift + 32, 9, { color: PALETTE.white, width: 5 });
  }
  ctx.restore();
}

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  // Choreography in normalized beat progress, so real voiceover timings just rescale it.
  const enter = segEase(p, 0.02, 0.12, easeOut);
  const flip = segEase(p, 0.15, 0.38, easeInOut);
  const kernel = segEase(p, 0.38, 0.58, easeInOut);
  const act = segEase(p, 0.58, 0.78, easeInOut);
  const norm = segEase(p, 0.78, 0.93, easeInOut);

  pill(ctx, 'WATCH THE BOTTLENECK MORPH', 540, 206, {
    align: 'center', bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 12, letterSpacing: 1.5,
    alpha: segEase(p, 0, 0.08, easeOut),
  });

  const by = 400 + (1 - enter) * 44;
  drawBlock(ctx, { x: 72, y: by, s: 1, flip, kernel, act, norm, alpha: enter, glow: 0.25 + 0.25 * Math.sin(t * 2.1) });

  // Caption pill slides from the ResNet description to the ConvNeXt one.
  const capY = 652;
  const aOld = (1 - seg(flip, 0.35, 0.5)) * enter;
  const aNew = seg(flip, 0.5, 0.65) * enter;
  if (aOld > 0.01) {
    pill(ctx, 'ResNet bottleneck · wide-narrow-wide', 540 - 70 * flip, capY, {
      align: 'center', bg: soft(OLD, 0.86), fg: shade(OLD, -0.3), size: 30, padX: 24, padY: 13, alpha: aOld,
    });
  }
  if (aNew > 0.01) {
    pill(ctx, 'ConvNeXt block · narrow-wide-narrow (inverted!)', 540 + 70 * (1 - flip), capY, {
      align: 'center', bg: soft(VIOLET, 0.84), fg: shade(VIOLET, -0.25), size: 30, padX: 24, padY: 13, alpha: aNew,
    });
  }

  // Three swap cards light up as each micro change lands.
  const cards = [
    { title: '01 · KERNEL', lines: ['3×3 grows to', '7×7 depthwise'], prog: kernel, icon: drawKernelGrid },
    { title: '02 · ACTIVATION', lines: ['ReLU kink becomes', 'a smooth GELU'], prog: act, icon: drawActIcon },
    { title: '03 · NORM', lines: ['BatchNorm swaps', 'for LayerNorm'], prog: norm, icon: (c, cx, cy, pr) => drawFlipTile(c, cx, cy, 104, pr) },
  ];
  const cw = 290;
  const ch = 300;
  cards.forEach((card, i) => {
    const state = card.prog <= 0.001 ? 'idle' : card.prog >= 0.999 ? 'done' : 'active';
    drawSwapCard(ctx, {
      x: 72 + i * (cw + 33), y: 752, w: cw, h: ch, title: card.title, lines: card.lines,
      state, prog: card.prog, icon: card.icon, enter,
    });
  });

  const chipA = segEase(p, 0.8, 0.9, easeOut);
  if (chipA > 0.01) {
    pill(ctx, 'fewer activations · three ReLUs → one GELU', 540, 1092 + (1 - chipA) * 20, {
      align: 'center', bg: soft(VIOLET, 0.86), fg: shade(VIOLET, -0.25), size: 28, padX: 24, padY: 13, alpha: chipA,
    });
  }
  const chipB = segEase(p, 0.88, 0.98, easeOut);
  if (chipB > 0.01) {
    pill(ctx, 'macro too · patchify stem 4×4 stride 4 · stages 3-3-9-3', 540, 1172 + (1 - chipB) * 20, {
      align: 'center', bg: PALETTE.white, fg: PALETTE.inkSoft, size: 26, padX: 22, padY: 12,
      stroke: PALETTE.hairline, strokeWidth: 2, alpha: chipB,
    });
  }
}

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const p = beat.p;
  pill(ctx, 'WHICH COMBO MODERNIZED RESNET?', 540, 218, {
    align: 'center', bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 12, letterSpacing: 1.5,
    alpha: segEase(p, 0, 0.08, easeOut),
  });

  const tags = {
    B: 'AlexNet · 2012 · retired',
    C: 'CornerNet · 2018 · keypoints',
    D: 'Viola-Jones · 2001 · faces',
  };
  let y = 296;
  let yA = 0;
  let hA = 0;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(p, 0.02 + i * 0.05, 0.20 + i * 0.05, easeOut);
    const elim = i === 0 ? 0 : segEase(p, 0.4 + i * 0.11, 0.6 + i * 0.11, easeInOut);
    const state = i === 0 ? 'focus' : elim > 0.5 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 30, w: 936, letter: opt.letter, text: opt.text,
      state, accent: VIOLET, size: 30, alpha: enter, appear: enter,
    });
    if (i === 0) {
      yA = y;
      hA = card.h;
    }
    if (i > 0 && elim > 0.05) {
      pill(ctx, `✕  ${tags[opt.letter]}`, 72, y + card.h + 10, {
        align: 'left', bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 26, padX: 18, padY: 9,
        stroke: withAlpha(PALETTE.red, 0.3), strokeWidth: 2, alpha: seg(elim, 0, 0.4),
      });
    }
    y += card.h + 60;
  });

  const keepA = segEase(p, 0.78, 0.92, easeOut);
  if (keepA > 0.01) {
    pill(ctx, '✓  transformer-era · 2022', 72, yA + hA + 10, {
      align: 'left', bg: soft(VIOLET, 0.86), fg: shade(VIOLET, -0.25), size: 26, padX: 18, padY: 9,
      stroke: withAlpha(VIOLET, 0.35), strokeWidth: 2, alpha: keepA,
    });
  }

  const hintA = segEase(p, 0.86, 0.98, easeOut);
  if (hintA > 0.01) {
    pill(ctx, 'hint · Swin-inspired tweaks on a pure conv backbone', 540, y + 6, {
      align: 'center', bg: PALETTE.white, fg: PALETTE.muted, size: 26, padX: 22, padY: 12,
      stroke: PALETTE.hairline, strokeWidth: 2, alpha: hintA,
    });
  }
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const p = beat.p;
  const optA = env.entry.options.find((o) => o.correct);
  answerBanner(ctx, {
    x: 72, y: 252, w: 936, letter: optA.letter,
    text: 'Inverted bottlenecks, GELU, and LayerNorm — plus 7×7 depthwise convs and fewer activations.',
    accent: VIOLET, appear: segEase(p, 0.02, 0.38, easeOut), size: 33,
  });

  const enter = segEase(p, 0.22, 0.62, easeOut);
  const by = 640 + (1 - enter) * 44;
  drawBlock(ctx, {
    x: 72, y: by, s: 1, flip: 1, kernel: 1, act: 1, norm: 1,
    alpha: enter, glow: 0.45 + 0.35 * Math.sin(t * 2.4),
  });

  const rowY = by + 262;
  const a1 = segEase(p, 0.42, 0.62, easeOut);
  if (a1 > 0.01) {
    pillRow(ctx, ['7×7 depthwise', 'LayerNorm', 'one GELU', 'inverted ×4'], 540, rowY + (1 - a1) * 24, {
      size: 27, padX: 20, padY: 12, gap: 14, bg: PALETTE.white, fg: shade(VIOLET, -0.2),
      stroke: withAlpha(VIOLET, 0.3), strokeWidth: 2, alpha: a1,
    });
  }
  const a2 = segEase(p, 0.58, 0.78, easeOut);
  if (a2 > 0.01) {
    pillRow(ctx, ['macro · patchify stem 4×4 stride 4 · stages 3-3-9-3'], 540, rowY + 74 + (1 - a2) * 24, {
      size: 26, padX: 22, padY: 12, bg: soft(VIOLET, 0.9), fg: PALETTE.inkSoft,
      stroke: withAlpha(VIOLET, 0.18), strokeWidth: 2, alpha: a2,
    });
  }
  const a3 = segEase(p, 0.68, 0.86, easeOut);
  if (a3 > 0.01) {
    text(ctx, 'ResNet skeleton · transformer-era habits · still pure conv', 540, rowY + 178 + (1 - a3) * 20, {
      size: 30, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: a3,
    });
  }
}

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const p = beat.p;
  pill(ctx, 'REMEMBER THIS', 540, 258, {
    align: 'center', bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 26, padY: 13, letterSpacing: 2,
    alpha: segEase(p, 0, 0.1, easeOut),
  });

  // Three verbs, each with its key word in violet.
  const lines = [['Flip', ' it.'], ['Widen', ' it.'], ['Smooth', ' it.']];
  lines.forEach((parts, i) => {
    const e = segEase(p, 0.06 + i * 0.1, 0.28 + i * 0.1, easeOut);
    if (e <= 0.01) return;
    const size = 128;
    const w1 = measureText(ctx, parts[0], { size, weight: 800, family: 'display' });
    const w2 = measureText(ctx, parts[1], { size, weight: 800, family: 'display' });
    const x0 = 540 - (w1 + w2) / 2;
    const yBase = 486 + i * 158 + (1 - e) * 46;
    ctx.save();
    ctx.globalAlpha *= e;
    text(ctx, parts[0], x0, yBase, { size, weight: 800, family: 'display', color: VIOLET, align: 'left' });
    text(ctx, parts[1], x0 + w1, yBase, { size, weight: 800, family: 'display', color: PALETTE.ink, align: 'left' });
    ctx.restore();
  });

  const sweep = segEase(p, 0.34, 0.66, easeOut);
  if (sweep > 0.01) fillRound(ctx, 540 - 300 * sweep, 836, 600 * sweep, 12, 6, withAlpha(VIOLET, 0.85), {});

  const subA = segEase(p, 0.42, 0.62, easeOut);
  if (subA > 0.01) {
    text(ctx, "ResNet plus the transformer's homework", 540, 906 + (1 - subA) * 20, {
      size: 34, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', alpha: subA,
    });
  }

  const chips = ['inverted bottleneck', '7×7 depthwise conv', 'GELU, just once', 'LayerNorm'];
  chips.forEach((label, i) => {
    const e = segEase(p, 0.48 + i * 0.07, 0.66 + i * 0.07, easeOut);
    if (e <= 0.01) return;
    const cx = i % 2 === 0 ? 292 : 788;
    const top = 972 + Math.floor(i / 2) * 96 + (1 - e) * 26;
    ctx.save();
    ctx.globalAlpha *= e;
    fillRound(ctx, cx - 220, top, 440, 76, 38, PALETTE.white, {
      stroke: withAlpha(VIOLET, 0.35), strokeWidth: 2.5,
      shadow: { color: 'rgba(21,22,28,0.06)', blur: 16, y: 8 },
    });
    text(ctx, label, cx, top + 40, { size: 30, weight: 700, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle' });
    ctx.restore();
  });

  const footA = segEase(p, 0.72, 0.9, easeOut);
  if (footA > 0.01) {
    text(ctx, 'still pure conv · no attention anywhere', 540, 1216 + (1 - footA) * 20, {
      size: 28, weight: 600, family: 'body', color: shade(VIOLET, -0.1), align: 'center', alpha: footA,
    });
  }
}

export default defineVideo({
  id: 30,
  accent: 'violet',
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
