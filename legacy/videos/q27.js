// Q27 · Architectures & Training — VGG-16's parameter budget lives in its dense head.
// A 3D corridor of small conv blocks vs colossal FC towers, the option traps, and the 138M split bar.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, seg, segEase, easeInOut, easeOut, easeOutBack,
  text, pill, fillRound, flow, group,
  choiceCard, answerBanner, questionCard, View3D,
} from '../lib/kit.js';

const ACCENT = PALETTE.violet;
const CONV = PALETTE.amber;
const CONV_SHARE = 14.7 / 138.4; // conv share of VGG-16's ~138.4M params

// VGG-16 conv blocks (output channels) and the three dense layers (units · params).
const CONV_BLOCKS = [
  { x: -4.0, h: 0.55, ch: '64' },
  { x: -3.1, h: 0.8, ch: '128' },
  { x: -2.2, h: 1.05, ch: '256' },
  { x: -1.3, h: 1.3, ch: '512' },
  { x: -0.4, h: 1.3, ch: '512' },
];
const FC_TOWERS = [
  { x: 1.3, h: 3.4, tag: '4096 · 102.8M' },
  { x: 2.4, h: 3.4, tag: '4096 · 16.8M' },
  { x: 3.5, h: 1.7, tag: '1000 · 4.1M' },
];
const TEST_REASONS = [
  'VGG-16 has no norm layers',
  'pooling has zero params',
  'tiny 3×3 kernels, few channels',
];

function drawHook(ctx, t, env) {
  const p = env.phase('hook').p;
  const appear = segEase(p, 0, 0.18, easeOut);
  questionCard(ctx, {
    x: 72, y: 245, w: 936, text: env.entry.question, accent: ACCENT, size: 50, p: appear,
    kicker: 'THE QUESTION · Q27',
  });

  const baseY = 1015;
  // Small conv bars on the left.
  const convH = [46, 64, 82, 100, 118, 136];
  convH.forEach((h, i) => {
    const g = segEase(p, 0.1 + i * 0.045, 0.28 + i * 0.045, easeOut);
    if (g <= 0.01) return;
    const x = 128 + i * 72;
    fillRound(ctx, x, baseY - h * g, 50, h * g, 12, soft(CONV, 0.35), { stroke: withAlpha(CONV, 0.55), strokeWidth: 2.5 });
  });
  text(ctx, 'conv blocks', 333, baseY + 46, {
    size: 27, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(p, 0.34, 0.48, easeOut),
  });

  // The giant dense bar on the right.
  const gg = clamp(segEase(p, 0.28, 0.6, easeOutBack), 0, 1.08);
  const gh = 400 * gg;
  if (gh > 2) {
    fillRound(ctx, 640, baseY - gh, 170, gh, 22, soft(ACCENT, 0.05), {
      stroke: withAlpha(shade(ACCENT, -0.25), 0.5), strokeWidth: 3,
      shadow: { color: withAlpha(ACCENT, 0.28), blur: 34, y: 14 },
    });
    const q = segEase(p, 0.52, 0.68, easeOutBack);
    if (q > 0.01) {
      const bob = Math.sin(t * 2.2) * 6;
      text(ctx, '?', 725, baseY - gh + 122 + bob, {
        size: 110, weight: 800, family: 'display', color: PALETTE.white, align: 'center', alpha: clamp(q),
        shadow: { color: withAlpha(shade(ACCENT, -0.45), 0.4), blur: 12, y: 5 },
      });
    }
  }
  text(ctx, 'dense head?', 725, baseY + 46, {
    size: 27, weight: 700, family: 'body', color: shade(ACCENT, -0.2), align: 'center',
    alpha: segEase(p, 0.48, 0.62, easeOut),
  });

  pill(ctx, '138,000,000 trainable parameters', 540, 1102, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 30, padX: 26, padY: 15, align: 'center',
    alpha: segEase(p, 0.58, 0.74, easeOut),
  });
}

function drawSee(ctx, t, env) {
  const p = env.phase('see').p;
  const head = segEase(p, 0, 0.12, easeOut);
  pill(ctx, 'VGG-16 · CONV BLOCKS → DENSE HEAD', 72, 222, {
    bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.18), size: 26, padX: 20, padY: 12, alpha: head, letterSpacing: 1.2,
  });

  // Camera pulls back as the towers rise.
  const pull = easeInOut(seg(p, 0.05, 0.6));
  const v = new View3D({
    cx: lerp(548, 508, pull), cy: 905, scale: lerp(114, 99, pull),
    yaw: -0.42 + Math.sin(t * 0.25) * 0.05, pitch: 0.37, dist: 14,
  });

  v.grid(ctx, { plane: 'xz', at: 0, a: [-4.8, 4.4], b: [-1.1, 1.1], step: 0.8, color: PALETTE.ink, alpha: 0.07, width: 2 });

  // Data flowing down the corridor.
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const pr = v.project([-4.6 + i * 0.92, 0.12, 0]);
    if (pr.visible) pts.push([pr.x, pr.y]);
  }
  if (pts.length > 1) flow(ctx, pts, { t, count: 7, color: ACCENT, size: 6, speed: 0.16, alpha: 0.45 * head });

  CONV_BLOCKS.forEach((b, i) => {
    const g = clamp(segEase(p, 0.06 + i * 0.05, 0.24 + i * 0.05, easeOutBack), 0, 1.1);
    if (g <= 0.02) return;
    v.box(ctx, { x: b.x, y: (b.h * g) / 2, z: 0, w: 0.62, h: b.h * g, d: 0.62, fill: soft(CONV, 0.3), stroke: withAlpha(CONV, 0.6), strokeWidth: 2 });
    const la = segEase(p, 0.18 + i * 0.05, 0.3 + i * 0.05, easeOut);
    if (la > 0.02) {
      v.label(ctx, b.ch, [b.x, b.h * g + 0.16, 0], {
        dy: -16, size: 26, weight: 700, color: shade(CONV, -0.3), bg: withAlpha(PALETTE.paper, 0.85), alpha: la,
      });
    }
  });

  // The flatten bridge between convs and the dense head.
  const fl = segEase(p, 0.3, 0.44, easeOut);
  if (fl > 0.02) {
    v.arrow(ctx, [-0.05, 0.35, 0], [0.85, 0.35, 0], { color: ACCENT, width: 4, head: 16, alpha: fl });
  }

  FC_TOWERS.forEach((tw, i) => {
    const g = clamp(segEase(p, 0.34 + i * 0.1, 0.56 + i * 0.1, easeOutBack), 0, 1.08);
    if (g <= 0.02) return;
    v.box(ctx, { x: tw.x, y: (tw.h * g) / 2, z: 0, w: 0.85, h: tw.h * g, d: 0.85, fill: soft(ACCENT, 0.2), stroke: withAlpha(ACCENT, 0.55), strokeWidth: 2.5 });
    const la = segEase(p, 0.52 + i * 0.09, 0.64 + i * 0.09, easeOut);
    if (la > 0.02) {
      v.label(ctx, tw.tag, [tw.x, tw.h * g + 0.18, 0], {
        dy: i === 0 ? -92 : -38, size: 27, weight: 800, family: 'mono', color: shade(ACCENT, -0.22), bg: withAlpha(PALETTE.paper, 0.88), alpha: la,
      });
    }
  });

  v.label(ctx, 'convs · 14.7M params', [-2.2, 0, 1.0], {
    dy: 54, size: 27, weight: 700, color: shade(CONV, -0.3), bg: withAlpha(PALETTE.paper, 0.88),
    alpha: segEase(p, 0.28, 0.42, easeOut),
  });
  v.label(ctx, 'flatten → dense head · 123.6M params', [2.4, 0, 1.0], {
    dy: 54, size: 27, weight: 800, color: shade(ACCENT, -0.22), bg: withAlpha(PALETTE.paper, 0.88),
    alpha: segEase(p, 0.6, 0.74, easeOut),
  });
}

function drawTest(ctx, t, env) {
  const p = env.phase('test').p;
  pill(ctx, 'WHERE DO THE 138M WEIGHTS LIVE?', 72, 222, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12,
    alpha: segEase(p, 0, 0.12, easeOut), letterSpacing: 1.2,
  });
  let y = 288;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(p, 0.04 + i * 0.06, 0.2 + i * 0.06, easeOut);
    const out = i < 3 ? segEase(p, 0.36 + i * 0.13, 0.5 + i * 0.13, easeInOut) : 0;
    const state = i === 3 ? (p > 0.25 ? 'focus' : 'idle') : out > 0.5 ? 'wrong' : 'idle';
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 26, w: 936, letter: opt.letter, text: opt.text,
      state, accent: ACCENT, size: 28, alpha: enter, appear: enter,
    });
    if (i < 3 && out > 0.02) {
      pill(ctx, `✕ ${TEST_REASONS[i]}`, 1008, y + card.h + 7, {
        bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 26, padX: 16, padY: 8, align: 'right',
        alpha: out, stroke: withAlpha(PALETTE.red, 0.3), strokeWidth: 2,
      });
    }
    if (i === 3) {
      const tag = segEase(p, 0.7, 0.85, easeOut);
      if (tag > 0.02) {
        pill(ctx, '← the prime suspect', 1008, y + card.h + 7, {
          bg: soft(ACCENT, 0.84), fg: shade(ACCENT, -0.2), size: 26, padX: 16, padY: 8, align: 'right', alpha: tag,
        });
      }
    }
    y += card.h + 56;
  });
}

function drawWhy(ctx, t, env) {
  const p = env.phase('why').p;
  const optD = env.entry.options.find((o) => o.correct) || env.entry.options[3];
  const enter = segEase(p, 0, 0.12, easeOut);
  choiceCard(ctx, {
    x: 72, y: 222, w: 936, letter: optD.letter, text: optD.text, state: 'correct',
    accent: ACCENT, size: 28, alpha: enter, appear: enter,
  });
  answerBanner(ctx, {
    x: 72, y: 356, w: 936, letter: optD.letter, size: 30,
    text: 'The dense head: flattening 7×7×512 into 4096 units packs 102.8M weights into one layer.',
    accent: ACCENT, appear: segEase(p, 0.08, 0.24, easeOut),
  });

  // The multiplication that makes the giant.
  const rowY = 596;
  const rowH = 118;
  const eq = [
    { x: 72, w: 264, big: '7×7×512', sub: '= 25,088 values', at: 0.26 },
    { x: 380, w: 264, big: '4096', sub: 'dense units', at: 0.38 },
    { x: 688, w: 320, big: '102.8M', sub: 'fc6 · ≈74% of weights', at: 0.5, hot: true },
  ];
  eq.forEach((c) => {
    const a = segEase(p, c.at, c.at + 0.14, easeOut);
    if (a <= 0.01) return;
    const pop = c.hot ? clamp(segEase(p, c.at, c.at + 0.18, easeOutBack), 0, 1.1) : 1;
    group(ctx, { x: c.x + c.w / 2, y: rowY + rowH / 2, scale: lerp(0.9, 1, pop), alpha: a }, () => {
      fillRound(ctx, -c.w / 2, -rowH / 2, c.w, rowH, 24, PALETTE.white, {
        stroke: c.hot ? withAlpha(ACCENT, 0.6) : PALETTE.hairline, strokeWidth: c.hot ? 3 : 2.5,
        shadow: { color: c.hot ? withAlpha(ACCENT, 0.18) : 'rgba(21,22,28,0.07)', blur: 24, y: 10 },
      });
      text(ctx, c.big, 0, -10, {
        size: c.hot ? 44 : 36, weight: 800, family: c.hot ? 'display' : 'mono',
        color: c.hot ? ACCENT : PALETTE.ink, align: 'center', baseline: 'middle',
      });
      text(ctx, c.sub, 0, 34, { size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle' });
    });
  });
  text(ctx, '×', 358, rowY + rowH / 2, {
    size: 46, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
    alpha: segEase(p, 0.34, 0.46, easeOut),
  });
  text(ctx, '=', 666, rowY + rowH / 2, {
    size: 46, weight: 800, family: 'display', color: ACCENT, align: 'center', baseline: 'middle',
    alpha: segEase(p, 0.46, 0.58, easeOut),
  });

  // The 138M split bar: amber sliver first, then the violet flood.
  const barX = 72;
  const barY = 772;
  const barW = 936;
  const barH = 58;
  const convW = barW * CONV_SHARE;
  const labA = segEase(p, 0.52, 0.64, easeOut);
  text(ctx, 'convs · 14.7M', barX, barY - 22, { size: 26, weight: 700, family: 'body', color: shade(CONV, -0.3), alpha: labA });
  text(ctx, 'dense head · 123.6M', barX + barW, barY - 22, {
    size: 26, weight: 800, family: 'body', color: shade(ACCENT, -0.22), align: 'right', alpha: labA,
  });
  fillRound(ctx, barX, barY, barW, barH, 18, withAlpha(PALETTE.ink, 0.06), { alpha: segEase(p, 0.5, 0.6, easeOut) });
  const g1 = segEase(p, 0.54, 0.66, easeOut);
  const g2 = segEase(p, 0.66, 0.92, easeInOut);
  if (g2 > 0.01) fillRound(ctx, barX + convW - 20, barY, (barW - convW + 20) * g2, barH, 18, ACCENT, {});
  if (g1 > 0.01) fillRound(ctx, barX, barY, Math.max(barH, convW * g1), barH, 18, soft(CONV, 0.1), {});
  if (g2 > 0.85) {
    text(ctx, '89% of all weights', barX + convW + (barW - convW) / 2, barY + barH / 2 + 2, {
      size: 27, weight: 700, family: 'mono', color: PALETTE.white, align: 'center', baseline: 'middle',
      alpha: segEase(p, 0.82, 0.92, easeOut),
    });
  }
  text(ctx, '138.4M parameters in total', 540, barY + barH + 36, {
    size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center',
    alpha: segEase(p, 0.8, 0.9, easeOut),
  });
}

function drawRecap(ctx, t, env) {
  const p = env.phase('recap').p;
  pill(ctx, 'REMEMBER THIS', 540, 252, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
    alpha: segEase(p, 0, 0.14, easeOut),
  });

  const l1 = segEase(p, 0.06, 0.26, easeOut);
  text(ctx, 'dense heads', 540, 452 + (1 - l1) * 34, {
    size: 92, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', alpha: l1, letterSpacing: -2,
  });
  const l2 = segEase(p, 0.14, 0.34, easeOut);
  text(ctx, 'hoard parameters', 540, 562 + (1 - l2) * 34, {
    size: 92, weight: 800, family: 'display', color: ACCENT, align: 'center', alpha: l2, letterSpacing: -2,
  });
  const ul = segEase(p, 0.3, 0.52, easeOut);
  if (ul > 0.01) fillRound(ctx, 540 - 380 * ul, 592, 760 * ul, 12, 6, ACCENT, {});

  // Mini split bar.
  const barX = 72;
  const barY = 672;
  const barW = 936;
  const barH = 54;
  const convW = barW * CONV_SHARE;
  const g = segEase(p, 0.34, 0.62, easeInOut);
  fillRound(ctx, barX, barY, barW, barH, 18, withAlpha(PALETTE.ink, 0.06), { alpha: segEase(p, 0.3, 0.4, easeOut) });
  if (g > 0.01) {
    fillRound(ctx, barX + convW - 20, barY, (barW - convW + 20) * g, barH, 18, ACCENT, {});
    fillRound(ctx, barX, barY, Math.max(barH, convW * segEase(p, 0.3, 0.44, easeOut)), barH, 18, soft(CONV, 0.1), {});
  }
  pill(ctx, '11% convs', barX, barY + barH + 16, {
    bg: soft(CONV, 0.8), fg: shade(CONV, -0.3), size: 26, padX: 18, padY: 10,
    alpha: segEase(p, 0.5, 0.62, easeOut),
  });
  pill(ctx, '89% dense head', barX + barW, barY + barH + 16, {
    bg: soft(ACCENT, 0.84), fg: shade(ACCENT, -0.2), size: 26, padX: 18, padY: 10, align: 'right',
    alpha: segEase(p, 0.55, 0.67, easeOut),
  });

  const chips = [
    { label: 'VGG-16 · 138M params in total', bg: PALETTE.white, fg: PALETTE.inkSoft, stroke: withAlpha(ACCENT, 0.25), at: 0.44 },
    { label: 'fc6 alone · 102.8M weights', bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.2), stroke: null, at: 0.54 },
    { label: 'GoogLeNet fix · global average pooling', bg: PALETTE.ink, fg: PALETTE.paper, stroke: null, at: 0.64 },
  ];
  chips.forEach((c, i) => {
    const a = segEase(p, c.at, c.at + 0.14, easeOut);
    if (a <= 0.01) return;
    pill(ctx, c.label, 540, 830 + i * 76 + (1 - a) * 20, {
      bg: c.bg, fg: c.fg, size: 28, padX: 24, padY: 14, align: 'center', alpha: a, stroke: c.stroke, strokeWidth: 2,
    });
  });
}

export default defineVideo({
  id: 27,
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
