// Q29 · Architectures & Training — ResNet projection shortcuts: when shapes refuse to add.
//
// A residual block where F(x) and the skip x must be the same shape to slide into the ⊕ node.
// Same shape → the identity skip clicks into the sum. Size or channel depth changes → the skip
// tensor bounces off until a 1×1 strided projection bridge reshapes it to match.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase, easeOut, easeInOut, easeOutBack,
  text, measureText, pill, fillRound, strokeRound, circle, arrow, questionCard, choiceCard,
  answerBanner, drawCheck, drawCross,
} from '../lib/kit.js';
import { VIOLET, AMBER, glassSlab, oplusNode, convSheet, projectionBridge, wire } from './q29.helpers.js';

const ACCENT = PALETTE.violet;
const GREEN = PALETTE.green;

// Mechanism geometry in local coordinates (origin at the mechanism centre, +y down the screen).
const G = {
  inC: [-330, 60], inSize: [150, 190],
  splitX: -235,
  convY: -150, conv1X: -70, conv2X: 80, convW: 44, convH: 130,
  fC: [265, -150], fBig: [150, 190], fSmall: [104, 132],
  oplus: [355, 60], oplusR: 42,
  skipY: 290, bridgeC: [70, 290], bridgeSize: [150, 160],
  outFrom: 397, outTo: 445,
};

const SKIP_START_Y = 300;
const SKIP_ARRIVE_BIG = G.oplus[1] + G.oplusR + 8 + G.inSize[1] / 2; // 205
const SKIP_ARRIVE_SMALL = G.oplus[1] + G.oplusR + 8 + G.fSmall[1] / 2; // 176
const SKIP_BOUNCE_Y = 262;
const F_ARRIVE_BIG = G.oplus[1] - G.oplusR - 8 - G.fBig[1] / 2; // -85
const F_ARRIVE_SMALL = G.oplus[1] - G.oplusR - 8 - G.fSmall[1] / 2; // -56

const UPPER_WIRE = [[-255, 60], [G.splitX, 60], [G.splitX, G.convY], [G.fC[0], G.convY]];
const F_WIRE = [[G.fC[0], G.fC[1]], [G.oplus[0], G.fC[1]], [G.oplus[0], G.oplus[1] - G.oplusR]];
const SKIP_WIRE = [[G.splitX, 60], [G.splitX, G.skipY], [G.oplus[0], G.skipY], [G.oplus[0], G.oplus[1] + G.oplusR]];

// Wires, conv sheets and the input slab (everything below the traveling tensors).
function mechanismBase(ctx, t, cfg = {}) {
  const { wireP = 1, inA = 1, convA = 1, convAppear = 1, fWireA = 1 } = cfg;
  wire(ctx, UPPER_WIRE, { progress: wireP, alpha: 0.5 });
  wire(ctx, F_WIRE, { progress: wireP, alpha: 0.5 * fWireA });
  wire(ctx, SKIP_WIRE, { progress: wireP, alpha: 0.5, dash: [12, 10] });
  convSheet(ctx, G.conv1X, G.convY, G.convW, G.convH, { alpha: convA, appear: convAppear });
  convSheet(ctx, G.conv2X, G.convY, G.convW, G.convH, { alpha: convA, appear: convAppear });
  glassSlab(ctx, G.inC[0], G.inC[1], G.inSize[0], G.inSize[1], {
    fill: VIOLET, alpha: inA, label: 'x', labelSize: 42,
    tagText: '56×56×64', tagSide: 'below', tagAlpha: inA,
  });
}

// Bridge, ⊕ node, red cross-out and the output arrow (everything above the traveling tensors).
function mechanismTop(ctx, t, cfg = {}) {
  const {
    bridgeA = 0, bridgeAppear = 1, bridgeGlow = 0,
    oplusA = 1, oplusGlow = 0, oplusShake = 0, oplusCross = 0, outA = 0,
  } = cfg;
  if (bridgeA > 0.001) {
    projectionBridge(ctx, G.bridgeC[0], G.bridgeC[1], G.bridgeSize[0], G.bridgeSize[1], {
      alpha: bridgeA, appear: bridgeAppear, glow: bridgeGlow,
    });
  }
  oplusNode(ctx, G.oplus[0], G.oplus[1], G.oplusR, { alpha: oplusA, glow: oplusGlow, shake: oplusShake, t });
  if (oplusCross > 0.001) {
    circle(ctx, G.oplus[0], G.oplus[1], G.oplusR + 7, { stroke: withAlpha(PALETTE.red, 0.85 * oplusCross), width: 5 });
    drawCross(ctx, G.oplus[0], G.oplus[1], 26, { color: PALETTE.red, width: 9, progress: oplusCross });
  }
  if (outA > 0.001) {
    arrow(ctx, G.outFrom, G.oplus[1], G.outTo, G.oplus[1], { color: GREEN, width: 6, head: 20, alpha: outA });
    text(ctx, 'y', (G.outFrom + G.outTo) / 2, G.oplus[1] - 40, {
      size: 30, weight: 800, family: 'display', color: PALETTE.greenInk, align: 'center', baseline: 'middle', alpha: outA,
    });
  }
}

function drawHook(ctx, t, env) {
  const ph = env.phase('hook');
  const p = ph.p;
  const local = ph.local;
  questionCard(ctx, {
    x: 72, y: 270, w: 936, text: env.entry.question, accent: ACCENT, size: 46,
    p: segEase(local, 0, 0.7, easeOut), kicker: 'THE QUESTION · Q29',
  });

  // Teaser: two tensors of different shapes aim at the same ⊕ and refuse to add.
  const oplusA = segEase(p, 0.06, 0.16, easeOut);
  const wireP = segEase(p, 0.14, 0.3, easeOut);
  const vIn = segEase(p, 0.08, 0.24, easeOut);
  const aIn = segEase(p, 0.12, 0.28, easeOut);
  const aApproach = segEase(p, 0.22, 0.4, easeOut);
  const aBounce = segEase(p, 0.4, 0.54, easeOut);
  const crossP = segEase(p, 0.38, 0.48, easeOut);

  const ox = 540;
  const oy = 940;
  const vx = lerp(170, 415, vIn);
  const vy = 850 + Math.sin(t * 1.6) * 6;
  const ax = lerp(930, 668, aApproach) + aBounce * 74 + Math.sin(local * 44) * 12 * aBounce * (1 - aBounce * 0.5);
  const ay = lerp(1105, 1030, aApproach) - aBounce * 26 + Math.sin(t * 1.9 + 1) * 6;

  // dashed aim wires
  ctx.save();
  ctx.globalAlpha *= wireP;
  arrow(ctx, vx + 52, vy + 40, ox - 46, oy - 26, { color: PALETTE.muted, width: 4, head: 14, dash: [10, 10], alpha: 0.8 });
  arrow(ctx, ax - 75, ay - 40, ox + 46, oy + 30, { color: PALETTE.muted, width: 4, head: 14, dash: [10, 10], alpha: 0.8 });
  ctx.restore();

  oplusNode(ctx, ox, oy, 50, { alpha: oplusA, shake: 30 * aBounce * (1 - aBounce), t });
  if (crossP > 0.001) {
    circle(ctx, ox, oy, 58, { stroke: withAlpha(PALETTE.red, 0.85 * crossP), width: 5 });
    drawCross(ctx, ox, oy, 30, { color: PALETTE.red, width: 10, progress: crossP });
  }

  glassSlab(ctx, vx, vy, 104, 132, {
    fill: VIOLET, alpha: vIn, label: 'F(x)', labelSize: 32,
    tagText: '28×28×128', tagSide: 'above', tagAlpha: vIn,
  });
  glassSlab(ctx, ax, ay, 150, 190, {
    fill: AMBER, alpha: aIn, label: 'x', labelSize: 42,
    tagText: '56×56×64', tagSide: 'below', tagAlpha: aIn, dashed: aBounce > 0.05,
  });

  const tagA = segEase(p, 0.42, 0.52, easeOut);
  if (tagA > 0.001) {
    pill(ctx, 'shape mismatch', 820, 800, {
      bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 26, padX: 20, padY: 11, align: 'center',
      alpha: tagA, stroke: withAlpha(PALETTE.red, 0.3),
    });
  }
  const footA = segEase(p, 0.52, 0.64, easeOut);
  if (footA > 0.001) {
    pill(ctx, 'F(x) + x needs matching shapes', 540, 1150, {
      bg: soft(VIOLET, 0.86), fg: shade(VIOLET, -0.15), size: 28, padX: 26, padY: 14, align: 'center', alpha: footA,
    });
  }
}

function drawSee(ctx, t, env) {
  const ph = env.phase('see');
  const p = ph.p;
  pill(ctx, 'THE RESIDUAL BLOCK', 540, 235, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 26, padY: 13, align: 'center', letterSpacing: 2,
    alpha: segEase(p, 0.02, 0.12, easeOut),
  });

  // all beat timing first so the base can react to the absorb / phase-B state
  const fInA = segEase(p, 0.1, 0.24, easeOut);
  const fSlide = segEase(p, 0.34, 0.48, easeInOut);
  const absorbA = segEase(p, 0.5, 0.6, easeInOut);
  const fInB = segEase(p, 0.58, 0.68, easeOut);
  const morph = segEase(p, 0.66, 0.8, easeInOut);
  const sInA = segEase(p, 0.2, 0.32, easeOut);
  const sSlideA = segEase(p, 0.28, 0.46, easeOut);
  const sInB = segEase(p, 0.62, 0.72, easeOut);
  const approach = segEase(p, 0.66, 0.82, easeOut);
  const bounce = segEase(p, 0.82, 0.94, easeOut);

  ctx.save();
  ctx.translate(510, 600 + Math.sin(t * 0.8) * 4);

  mechanismBase(ctx, t, {
    wireP: segEase(p, 0.02, 0.14, easeOut),
    inA: segEase(p, 0.04, 0.14, easeOut),
    convA: segEase(p, 0.06, 0.18, easeOut),
    convAppear: segEase(p, 0.06, 0.22, easeOutBack),
    fWireA: Math.max(1 - absorbA, fInB),
  });

  // --- F(x) slab, phase A: same shape as x, slides into ⊕ and is absorbed on the click ---
  if (fInA > 0.001 && absorbA < 0.999) {
    let fx = lerp(G.fC[0], G.oplus[0], fSlide);
    let fy = lerp(G.fC[1], F_ARRIVE_BIG, fSlide);
    fx = lerp(fx, G.oplus[0], absorbA);
    fy = lerp(fy, G.oplus[1], absorbA);
    glassSlab(ctx, fx, fy, G.fBig[0], G.fBig[1], {
      fill: VIOLET, alpha: fInA * (1 - absorbA), label: 'F(x)', labelSize: 34,
      tagText: '56×56×64', tagSide: 'above', tagAlpha: 1 - fSlide,
      scale: 1 - 0.75 * absorbA,
    });
  }

  // --- F(x) slab, phase B: the next stage runs stride 2, so F(x) comes out smaller ---
  if (fInB > 0.001) {
    glassSlab(ctx, G.fC[0], G.fC[1], lerp(G.fBig[0], G.fSmall[0], morph), lerp(G.fBig[1], G.fSmall[1], morph), {
      fill: VIOLET, alpha: fInB, label: 'F(x)', labelSize: lerp(34, 30, morph),
      tagText: '56×56×64', tagText2: '28×28×128', tagMix: morph, tagSide: 'above', tagAlpha: fInB,
    });
  }

  // --- skip slab, phase A: big x rides the dashed skip wire up into ⊕ ---
  if (sInA > 0.001 && absorbA < 0.999) {
    let sy = lerp(SKIP_START_Y, SKIP_ARRIVE_BIG, sSlideA);
    sy = lerp(sy, G.oplus[1], absorbA);
    glassSlab(ctx, G.oplus[0], sy, G.inSize[0], G.inSize[1], {
      fill: AMBER, alpha: sInA * (1 - absorbA), label: 'x', labelSize: 42,
      tagText: '56×56×64', tagSide: 'above', tagAlpha: 1 - sSlideA,
      scale: 1 - 0.75 * absorbA,
    });
  }

  // --- skip slab, phase B: big x tries again and bounces off the ⊕ ---
  if (sInB > 0.001) {
    const shake = Math.sin(ph.local * 46) * 12 * bounce * (1 - bounce * 0.4);
    const sy = lerp(lerp(SKIP_START_Y, SKIP_ARRIVE_BIG, approach), SKIP_BOUNCE_Y, bounce);
    glassSlab(ctx, G.oplus[0] + shake, sy, G.inSize[0], G.inSize[1], {
      fill: AMBER, alpha: sInB, label: 'x', labelSize: 42,
      tagText: '56×56×64', tagSide: 'above', tagAlpha: 1 - approach,
      dashed: bounce > 0.05,
    });
    // ghost of the shape the ⊕ actually needs (matching the small F(x))
    if (bounce > 0.001) {
      strokeRound(ctx, G.oplus[0] - G.fSmall[0] / 2 - 9, SKIP_ARRIVE_SMALL - G.fSmall[1] / 2 - 9,
        G.fSmall[0] + 18, G.fSmall[1] + 18, 24, PALETTE.red, 4, { dash: [10, 8], alpha: bounce });
    }
  }

  const clickA = segEase(p, 0.48, 0.56, easeOut);
  const glowA = clickA * (1 - segEase(p, 0.62, 0.72, easeOut)) * (0.75 + 0.25 * Math.sin(t * 5));
  const outA = segEase(p, 0.52, 0.64, easeOut) * (1 - segEase(p, 0.64, 0.72, easeOut));
  const crossB = segEase(p, 0.84, 0.92, easeOut);
  mechanismTop(ctx, t, {
    oplusGlow: glowA,
    oplusShake: crossB > 0.001 ? 7 * (1 - crossB) : 0,
    oplusCross: crossB,
    outA,
  });
  ctx.restore();

  // bottom status pills (one slot, sequenced)
  const pillY = 1070;
  const aA = segEase(p, 0.46, 0.56, easeOut) * (1 - segEase(p, 0.64, 0.72, easeOut));
  if (aA > 0.001) {
    pill(ctx, 'same shapes → identity skip adds', 540, pillY, {
      bg: soft(GREEN, 0.86), fg: PALETTE.greenInk, size: 28, padX: 24, padY: 13, align: 'center', alpha: aA,
    });
  }
  const aB = segEase(p, 0.7, 0.78, easeOut) * (1 - segEase(p, 0.86, 0.92, easeOut));
  if (aB > 0.001) {
    pill(ctx, 'stage change: stride 2 shrinks the map', 540, pillY, {
      bg: soft(VIOLET, 0.86), fg: shade(VIOLET, -0.15), size: 28, padX: 24, padY: 13, align: 'center', alpha: aB,
    });
  }
  const aC = segEase(p, 0.88, 0.96, easeOut);
  if (aC > 0.001) {
    pill(ctx, 'shape mismatch — the add refuses', 540, pillY, {
      bg: PALETTE.redSoft, fg: PALETTE.redInk, size: 28, padX: 24, padY: 13, align: 'center',
      alpha: aC, stroke: withAlpha(PALETTE.red, 0.3),
    });
  }
}

function drawTest(ctx, t, env) {
  const ph = env.phase('test');
  const p = ph.p;
  pill(ctx, 'RULE OUT THE TRAPS', 540, 225, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 26, padY: 13, align: 'center', letterSpacing: 2,
    alpha: segEase(p, 0.02, 0.12, easeOut),
  });

  const tags = {
    A: 'softmax sits after the backbone',
    B: 'still standing',
    C: 'BatchNorm keeps shapes equal',
    D: 'ReLU zeros are routine',
  };

  let y = 290;
  let wrongIdx = 0;
  env.entry.options.forEach((opt, i) => {
    const enter = segEase(p, 0.04 + i * 0.06, 0.2 + i * 0.06, easeOut);
    let state = 'idle';
    let tagA = 0;
    if (opt.correct) {
      state = segEase(p, 0.3, 0.42, easeOut) > 0.5 ? 'focus' : 'idle';
      tagA = segEase(p, 0.55, 0.68, easeOut);
    } else {
      const k = wrongIdx++;
      const r = segEase(p, 0.4 + k * 0.08, 0.52 + k * 0.08, easeOut);
      state = r > 0.5 ? 'wrong' : 'idle';
      tagA = r;
    }
    const card = choiceCard(ctx, {
      x: 72, y: y + (1 - enter) * 24, w: 936, letter: opt.letter, text: opt.text, state,
      accent: ACCENT, size: 31, alpha: enter, appear: enter,
    });
    const isB = !!opt.correct;
    pill(ctx, tags[opt.letter], 1008, y + card.h + 8, {
      bg: isB ? soft(VIOLET, 0.86) : PALETTE.redSoft,
      fg: isB ? shade(VIOLET, -0.15) : PALETTE.redInk,
      size: 26, padX: 18, padY: 9, align: 'right', alpha: tagA,
      stroke: isB ? withAlpha(VIOLET, 0.25) : withAlpha(PALETTE.red, 0.25),
    });
    y += card.h + 8 + 44 + 14;
  });

  // the shape equation that actually decides the shortcut
  const eqA = segEase(p, 0.62, 0.74, easeOut);
  if (eqA > 0.001) {
    const eqY = y + 30;
    const label = '56×56×64 + 28×28×128';
    const style = { size: 30, weight: 700, family: 'mono' };
    const w = measureText(ctx, label, style);
    const total = w + 26 + 48;
    const startX = 540 - total / 2;
    ctx.save();
    ctx.globalAlpha *= eqA;
    text(ctx, label, startX, eqY, { ...style, color: PALETTE.inkSoft, align: 'left', baseline: 'middle' });
    const badgeX = startX + w + 26 + 24;
    circle(ctx, badgeX, eqY, 24, { fill: PALETTE.redSoft, stroke: withAlpha(PALETTE.red, 0.5), width: 3 });
    drawCross(ctx, badgeX, eqY, 13, { color: PALETTE.red, width: 7 });
    ctx.restore();
    pill(ctx, 'hint: shapes must match for element-wise add', 540, eqY + 46, {
      bg: soft(VIOLET, 0.88), fg: shade(VIOLET, -0.15), size: 26, padX: 22, padY: 11, align: 'center', alpha: eqA,
    });
  }
}

function drawWhy(ctx, t, env) {
  const ph = env.phase('why');
  const p = ph.p;
  const optB = env.entry.options.find((o) => o.correct) || env.entry.options[1];
  answerBanner(ctx, {
    x: 72, y: 232, w: 936, letter: optB.letter, text: optB.text, accent: ACCENT,
    appear: segEase(p, 0, 0.12, easeOut), size: 34,
  });

  // all beat timing first so the base can fade the F-wire with the absorb
  const fA = segEase(p, 0.04, 0.14, easeOut);
  const fSlide = segEase(p, 0.54, 0.66, easeInOut);
  const absorb = segEase(p, 0.68, 0.78, easeInOut);
  const sA = segEase(p, 0.08, 0.18, easeOut);
  const travel = segEase(p, 0.28, 0.54, easeInOut);
  const rise = segEase(p, 0.54, 0.64, easeOut);
  const tagFade = 1 - segEase(p, 0.5, 0.56, easeOut);

  ctx.save();
  ctx.translate(510, 720 + Math.sin(t * 0.8) * 4);

  mechanismBase(ctx, t, {
    wireP: segEase(p, 0, 0.1, easeOut),
    inA: segEase(p, 0, 0.1, easeOut),
    convA: segEase(p, 0.02, 0.12, easeOut),
    convAppear: segEase(p, 0.02, 0.16, easeOutBack),
    fWireA: 1 - absorb,
  });

  // F(x) arrives small (28×28×128) and waits above the ⊕
  if (fA > 0.001 && absorb < 0.999) {
    let fx = lerp(G.fC[0], G.oplus[0], fSlide);
    let fy = lerp(G.fC[1], F_ARRIVE_SMALL, fSlide);
    fx = lerp(fx, G.oplus[0], absorb);
    fy = lerp(fy, G.oplus[1], absorb);
    glassSlab(ctx, fx, fy, G.fSmall[0], G.fSmall[1], {
      fill: VIOLET, alpha: fA * (1 - absorb), label: 'F(x)', labelSize: 30,
      tagText: '28×28×128', tagSide: 'above', tagAlpha: fA * (1 - absorb),
      scale: 1 - 0.75 * absorb,
    });
  }

  // the skip tensor: big x travels the dashed wire, passes behind the 1×1 bridge and
  // emerges resized to 28×28×128, then rises into the ⊕
  if (sA > 0.001 && absorb < 0.999) {
    const cx0 = lerp(-140, G.oplus[0], travel);
    const m = clamp((cx0 - (G.bridgeC[0] - 40)) / 80);
    const w = lerp(G.inSize[0], G.fSmall[0], m);
    const h = lerp(G.inSize[1], G.fSmall[1], m);
    let sx = cx0;
    let sy = lerp(G.skipY, SKIP_ARRIVE_SMALL, rise);
    sx = lerp(sx, G.oplus[0], absorb);
    sy = lerp(sy, G.oplus[1], absorb);
    glassSlab(ctx, sx, sy, w, h, {
      fill: AMBER, alpha: sA * (1 - absorb), label: 'x', labelSize: lerp(42, 30, m),
      tagText: '56×56×64', tagText2: '28×28×128', tagMix: m, tagSide: 'above',
      tagAlpha: sA * (1 - absorb) * tagFade,
      scale: 1 - 0.75 * absorb,
    });
  }

  const bridgeA = segEase(p, 0.14, 0.24, easeOut);
  const bridgeAppear = segEase(p, 0.14, 0.28, easeOutBack);
  const bridgeGlow = segEase(p, 0.16, 0.28, easeOut) * (0.6 + 0.4 * Math.sin(t * 4));
  const click = segEase(p, 0.68, 0.76, easeOut);
  const glow = click * (0.75 + 0.25 * Math.sin(t * 5));
  const outA = segEase(p, 0.7, 0.8, easeOut);
  mechanismTop(ctx, t, { bridgeA, bridgeAppear, bridgeGlow, oplusGlow: glow, outA });
  ctx.restore();

  const footA = segEase(p, 0.72, 0.84, easeOut);
  if (footA > 0.001) {
    pill(ctx, 'shapes match → F(x) + W(x) adds', 540, 1140, {
      bg: soft(GREEN, 0.86), fg: PALETTE.greenInk, size: 28, padX: 24, padY: 13, align: 'center', alpha: footA,
    });
  }
}

function drawRecap(ctx, t, env) {
  const ph = env.phase('recap');
  const p = ph.p;
  pill(ctx, 'REMEMBER THIS', 540, 255, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 26, padY: 13, align: 'center', letterSpacing: 2,
    alpha: segEase(p, 0.02, 0.14, easeOut),
  });

  const fA = segEase(p, 0.08, 0.24, easeOut);
  ctx.save();
  ctx.globalAlpha *= fA;
  ctx.translate(540, 470 + (1 - fA) * 26);
  text(ctx, 'F(x) + x', 0, 0, {
    size: 118, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle', letterSpacing: -2,
  });
  fillRound(ctx, -230, 64, 460 * segEase(p, 0.2, 0.36, easeOut), 12, 6, ACCENT, {});
  ctx.restore();
  text(ctx, 'needs matching shapes', 540, 592, {
    size: 44, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle',
    alpha: segEase(p, 0.16, 0.3, easeOut),
  });

  const cards = [
    { x: 76, title: 'Same shape', titleSize: 40, sub: 'identity skip', note: 'x arrives unchanged', tint: VIOLET, icon: 'same' },
    { x: 564, title: 'Size or depth changes', titleSize: 34, sub: '1×1 conv · stride 2', note: 'projection shortcut', tint: AMBER, icon: 'bridge' },
  ];
  cards.forEach((c, i) => {
    const a = segEase(p, 0.24 + i * 0.1, 0.4 + i * 0.1, easeOut);
    if (a <= 0.001) return;
    const y = 660 + (1 - a) * 36;
    const cx = c.x + 220;
    ctx.save();
    ctx.globalAlpha *= a;
    fillRound(ctx, c.x, y, 440, 400, 30, PALETTE.white, {
      stroke: withAlpha(c.tint, 0.3), strokeWidth: 3,
      shadow: { color: 'rgba(21,22,28,0.08)', blur: 26, y: 12 },
    });
    if (c.icon === 'same') {
      glassSlab(ctx, cx - 56, y + 105, 64, 84, { fill: VIOLET, depth: 10, radius: 12 });
      glassSlab(ctx, cx + 56, y + 105, 64, 84, { fill: VIOLET, depth: 10, radius: 12 });
      circle(ctx, cx, y + 105, 22, { fill: PALETTE.greenSoft, stroke: withAlpha(GREEN, 0.6), width: 3 });
      drawCheck(ctx, cx, y + 105, 12, { color: PALETTE.greenInk, width: 6 });
    } else {
      glassSlab(ctx, cx - 118, y + 105, 64, 84, { fill: AMBER, depth: 10, radius: 12 });
      arrow(ctx, cx - 80, y + 105, cx - 36, y + 105, { color: PALETTE.inkSoft, width: 4, head: 12 });
      fillRound(ctx, cx - 17, y + 72, 34, 66, 10, PALETTE.white, { stroke: withAlpha(VIOLET, 0.7), strokeWidth: 3 });
      circle(ctx, cx, y + 105, 6, { fill: VIOLET });
      arrow(ctx, cx + 36, y + 105, cx + 80, y + 105, { color: PALETTE.inkSoft, width: 4, head: 12 });
      glassSlab(ctx, cx + 118, y + 105, 44, 58, { fill: AMBER, depth: 10, radius: 10 });
    }
    text(ctx, c.title, cx, y + 228, {
      size: c.titleSize, weight: 800, family: 'display', color: shade(c.tint, -0.15), align: 'center', baseline: 'middle',
    });
    text(ctx, c.sub, cx, y + 288, {
      size: 30, weight: 700, family: 'mono', color: PALETTE.inkSoft, align: 'center', baseline: 'middle',
    });
    text(ctx, c.note, cx, y + 342, {
      size: 26, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  });

  const footA = segEase(p, 0.5, 0.64, easeOut);
  if (footA > 0.001) {
    pill(ctx, 'projection shortcut = a learned 1×1 reshape of x', 540, 1130, {
      bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', alpha: footA,
    });
  }
}

export default defineVideo({
  id: 29,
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
