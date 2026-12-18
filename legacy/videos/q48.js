// Q48 · Stereo, Geometry & Flow — STTR replaces the classical 3D/4D cost volume
// with cross-attention between left/right epipolar-line tokens.
// Visual arc: heavy wireframe cost cube + locked max-disparity slider (the old way)
// dissolves into two light epipolar token chains joined by dynamic cross-attention beams.

import {
  defineVideo, PALETTE, soft, shade, withAlpha, clamp, lerp, segEase,
  easeInOut, easeOut, easeOutBack, pop,
  text, pill, fillRound, circle, line, arrow, bezier, flow,
  choiceCard, answerBanner, questionCard, View3D, drawCross, drawCheck,
} from '../lib/kit.js';

const ACCENT = PALETTE.emerald;
const HEAVY = PALETTE.slate;
const WARN = PALETTE.amber;
const BAD = PALETTE.red;
const RIGHT = PALETTE.teal;

// ── Precomputed deterministic data ───────────────────────────────────────────

const N_TOKENS = 8;
// Which right-token each left-token attends to most strongly.
// Deliberately long-range jumps to show "no fixed window".
const MATCHES = [5, 2, 7, 0, 4, 1, 6, 3];
// A secondary (weaker) attention target per left token.
const SECONDARY = [1, 6, 3, 5, 0, 7, 2, 4];

// Hot cost cells inside the classical cube (world coords, deterministic).
const HOT_CELLS = [
  [-0.55, -0.35, 0.45], [0.35, 0.55, -0.25], [0.60, -0.60, 0.50],
  [-0.25, 0.25, 0.60], [0.10, -0.15, -0.55], [-0.60, 0.50, -0.35],
];

// ── Shared drawing helpers ───────────────────────────────────────────────────

/**
 * Classical cost volume: a translucent 3D wireframe cube with internal grid lines
 * and a few pulsing "hot" cost cells. `buildP` grows it in, `dissolve` fades it out.
 */
function drawCostCube(ctx, v, { alpha = 1, buildP = 1, hotP = 0, dissolve = 0, t = 0 }) {
  const a = alpha * buildP * (1 - dissolve);
  if (a <= 0.01) return;
  const S = 1.25;

  // Outer translucent shell.
  v.box(ctx, {
    x: 0, y: 0, z: 0, w: S * 2, h: S * 2, d: S * 2,
    fill: withAlpha(HEAVY, 0.07),
    stroke: withAlpha(PALETTE.ink, 0.38),
    strokeWidth: 2.5,
    alpha: a,
    shade: false,
  });

  // Internal grid: 4 divisions per axis on the three visible faces.
  const N = 4;
  const la = a * 0.16;
  for (let i = 1; i < N; i++) {
    const u = -S + (2 * S * i) / N;
    // Front face (z = +S)
    v.line(ctx, [u, -S, S], [u, S, S], { color: PALETTE.ink, width: 1.5, alpha: la });
    v.line(ctx, [-S, u, S], [S, u, S], { color: PALETTE.ink, width: 1.5, alpha: la });
    // Top face (y = +S)
    v.line(ctx, [u, S, -S], [u, S, S], { color: PALETTE.ink, width: 1.5, alpha: la });
    v.line(ctx, [-S, S, u], [S, S, u], { color: PALETTE.ink, width: 1.5, alpha: la });
    // Right face (x = +S)
    v.line(ctx, [S, u, -S], [S, u, S], { color: PALETTE.ink, width: 1.5, alpha: la });
    v.line(ctx, [S, -S, u], [S, S, u], { color: PALETTE.ink, width: 1.5, alpha: la });
  }

  // Hot cost cells pulsing inside the volume.
  if (hotP > 0.01) {
    HOT_CELLS.forEach(([hx, hy, hz], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + i * 1.9);
      v.point(ctx, [hx * S, hy * S, hz * S], {
        r: 0.06 + pulse * 0.04,
        color: withAlpha(WARN, 0.55 + pulse * 0.35),
        alpha: a * hotP,
      });
    });
  }
}

/** Vertical memory/VRAM bar that fills and turns amber/red as it fills. */
function drawMemoryBar(ctx, { x, y, w, h, fillP = 1, alpha = 1, label = 'VRAM' }) {
  const a = clamp(alpha);
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  fillRound(ctx, x, y, w, h, w / 2, withAlpha(PALETTE.ink, 0.07), {});
  const fp = clamp(fillP);
  const fillH = Math.max(w, h * fp);
  const col = fp > 0.85 ? BAD : fp > 0.55 ? WARN : ACCENT;
  fillRound(ctx, x, y + h - fillH, w, fillH, w / 2, col, {});
  text(ctx, label, x + w / 2, y - 14, {
    size: 26, weight: 800, family: 'mono', color: PALETTE.muted, align: 'center',
  });
  if (fp > 0.15) {
    text(ctx, `${Math.round(fp * 100)}%`, x + w / 2, y + h + 30, {
      size: 26, weight: 800, family: 'mono',
      color: fp > 0.85 ? BAD : fp > 0.55 ? WARN : ACCENT, align: 'center',
    });
  }
  ctx.restore();
}

/** Horizontal max-disparity slider with a knob that locks at the cap. */
function drawDisparitySlider(ctx, { x, y, w, knobP = 1, locked = false, alpha = 1 }) {
  const a = clamp(alpha);
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  const trackH = 14;
  const knobX = x + w * clamp(knobP);
  const col = locked ? BAD : ACCENT;

  fillRound(ctx, x, y, w, trackH, trackH / 2, withAlpha(PALETTE.ink, 0.1), {});
  fillRound(ctx, x, y, Math.max(trackH, knobX - x), trackH, trackH / 2, withAlpha(col, 0.35), {});
  circle(ctx, knobX, y + trackH / 2, 20, { fill: PALETTE.white, stroke: col, width: 5 });
  circle(ctx, knobX, y + trackH / 2, 7, { fill: col });

  if (locked) {
    fillRound(ctx, x + w - 6, y - 14, 12, trackH + 28, 6, BAD, {});
    text(ctx, 'MAX', x + w + 22, y + trackH / 2, {
      size: 26, weight: 800, family: 'mono', color: BAD, align: 'left', baseline: 'middle',
    });
    fillRound(ctx, knobX - 11, y + trackH / 2 - 26, 22, 18, 5, BAD, {});
    ctx.save();
    ctx.strokeStyle = BAD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(knobX, y + trackH / 2 - 26, 8, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  text(ctx, 'max disparity  [0, D_max]', x, y + trackH + 40, {
    size: 26, weight: 600, family: 'body', color: locked ? BAD : PALETTE.inkSoft,
  });
  ctx.restore();
}

/**
 * Two epipolar token chains (left + right image scanlines) with cross-attention beams.
 * `showWindow` draws the classical fixed-disparity bracket on the right chain.
 */
function drawTokenChains(ctx, {
  cx, cy, width, gapY,
  lineP = 1, tokenP = 1, beamP = 1,
  t = 0, alpha = 1,
  showWindow = false, windowP = 0,
  leftLabel = 'left image · epipolar line',
  rightLabel = 'right image · epipolar line',
  accent = ACCENT,
  nTokens = N_TOKENS,
  matches = MATCHES,
  secondary = SECONDARY,
  linePad = 40,
}) {
  const a = clamp(alpha);
  if (a <= 0.01) return;
  const leftY = cy - gapY / 2;
  const rightY = cy + gapY / 2;
  const x0 = cx - width / 2;
  const step = width / (nTokens - 1);
  const midY = (leftY + rightY) / 2;
  const tokR = Math.min(17, step * 0.32);

  ctx.save();
  ctx.globalAlpha *= a;

  // ── Epipolar scanlines (dashed) ──
  const lp = clamp(lineP);
  if (lp > 0.01) {
    line(ctx, x0 - linePad, leftY, x0 + width + linePad, leftY, {
      color: PALETTE.ink, width: 3, alpha: lp * 0.25, dash: [10, 10],
    });
    line(ctx, x0 - linePad, rightY, x0 + width + linePad, rightY, {
      color: PALETTE.ink, width: 3, alpha: lp * 0.25, dash: [10, 10],
    });
    if (leftLabel) {
      text(ctx, leftLabel, x0 - 40, leftY - 34, {
        size: 27, weight: 600, family: 'body', color: PALETTE.inkSoft, alpha: lp,
      });
    }
    if (rightLabel) {
      text(ctx, rightLabel, x0 - 40, rightY + 52, {
        size: 27, weight: 600, family: 'body', color: PALETTE.inkSoft, alpha: lp,
      });
    }
  }

  // ── Fixed disparity window bracket (classical constraint) ──
  const wp = clamp(windowP) * (1 - clamp(beamP) * 0.9);
  if (showWindow && wp > 0.01) {
    const half = Math.floor(nTokens / 2);
    const winEnd = x0 + step * (half - 1);
    ctx.save();
    ctx.globalAlpha *= wp;
    ctx.strokeStyle = BAD;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(x0 - step * 0.5, rightY - 46);
    ctx.lineTo(x0 - step * 0.5, rightY + 46);
    ctx.moveTo(winEnd + step * 0.5, rightY - 46);
    ctx.lineTo(winEnd + step * 0.5, rightY + 46);
    ctx.moveTo(x0 - step * 0.5, rightY - 46);
    ctx.lineTo(winEnd + step * 0.5, rightY - 46);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    text(ctx, 'fixed window [0, D_max]', (x0 + winEnd) / 2, rightY - 70, {
      size: 26, weight: 800, family: 'mono', color: BAD, align: 'center', alpha: wp,
    });
    for (let i = half; i < nTokens; i++) {
      circle(ctx, x0 + i * step, rightY, tokR, {
        fill: withAlpha(PALETTE.ink, 0.08), stroke: withAlpha(PALETTE.ink, 0.15), width: 2, alpha: wp,
      });
    }
  }

  // ── Tokens ──
  const tp = clamp(tokenP);
  for (let i = 0; i < nTokens; i++) {
    const ti = clamp(tp * nTokens - i);
    if (ti <= 0.01) continue;
    const x = x0 + i * step;
    const sc = easeOutBack(ti);
    circle(ctx, x, leftY, tokR * sc, {
      fill: accent, stroke: PALETTE.white, width: 3.5, alpha: ti,
    });
    const dimmed = showWindow && wp > 0.3 && i >= Math.floor(nTokens / 2);
    circle(ctx, x, rightY, tokR * sc, {
      fill: dimmed ? withAlpha(PALETTE.ink, 0.1) : RIGHT,
      stroke: PALETTE.white, width: 3.5, alpha: dimmed ? ti * 0.5 : ti,
    });
  }

  // ── Cross-attention beams ──
  const bp = clamp(beamP);
  if (bp > 0.01) {
    for (let i = 0; i < nTokens; i++) {
      const bi = clamp(bp * nTokens - i);
      if (bi <= 0.01) continue;
      const x1 = x0 + i * step;
      const mi = matches[i % matches.length] % nTokens;
      const si = secondary[i % secondary.length] % nTokens;
      const x2p = x0 + mi * step;
      const x2s = x0 + si * step;

      // Secondary beam (faint).
      bezier(ctx, [
        [x1, leftY + tokR],
        [x1, midY],
        [x2s, midY],
        [x2s, rightY - tokR],
      ], {
        color: accent, width: 2.5, alpha: 0.14 * bi, progress: bi, steps: 32,
      });

      // Primary beam (bright, with flowing dots).
      const beamPts = [
        [x1, leftY + tokR],
        [x1, midY],
        [x2p, midY],
        [x2p, rightY - tokR],
      ];
      bezier(ctx, beamPts, {
        color: accent, width: 4.5, alpha: 0.75 * bi, progress: bi, steps: 32, head: 14,
      });
      if (bi > 0.6 && gapY > 120) {
        const flat = [];
        for (let k = 0; k <= 24; k++) {
          const u = k / 24;
          const v = 1 - u;
          flat.push([
            v * v * v * beamPts[0][0] + 3 * v * v * u * beamPts[1][0] + 3 * v * u * u * beamPts[2][0] + u * u * u * beamPts[3][0],
            v * v * v * beamPts[0][1] + 3 * v * v * u * beamPts[1][1] + 3 * v * u * u * beamPts[2][1] + u * u * u * beamPts[3][1],
          ]);
        }
        flow(ctx, flat, {
          t, count: 3, color: PALETTE.white, size: 5.5, speed: 0.55,
          alpha: 0.9 * bi, phase: i * 0.13,
        });
      }
    }
  }

  ctx.restore();
}

// ── Beat: hook ───────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);

  const card = questionCard(ctx, {
    x: 72, y: 240, w: 936, text: env.entry.question, accent: ACCENT, size: 42, p: appear,
    kicker: 'THE QUESTION · Q48',
  });

  // Teaser: side-by-side — heavy cube (left) vs light token lines (right).
  const teaserCy = card.y + card.h + 330;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  if (reveal <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  // ── Left: the heavy classical cost cube ──
  const cubeCx = 290;
  const v = new View3D({
    cx: cubeCx, cy: teaserCy, scale: 66,
    yaw: -0.55 + Math.sin(t * 0.3) * 0.06, pitch: 0.48, dist: 9,
  });
  drawCostCube(ctx, v, { alpha: 1, buildP: 1, hotP: 0.8, t });

  // VRAM bar beside the cube, filling up as the cube "grows heavier".
  const vramP = segEase(beat.local, 0.4, 2.4, easeInOut);
  drawMemoryBar(ctx, { x: cubeCx + 150, y: teaserCy - 100, w: 30, h: 200, fillP: lerp(0.35, 0.92, vramP), alpha: 1 });

  pill(ctx, 'classical cost cube', cubeCx, teaserCy + 150, {
    bg: withAlpha(HEAVY, 0.12), fg: shade(HEAVY, -0.2), size: 26, padX: 20, padY: 12, align: 'center',
  });

  // The hard-coded search limit: a max-disparity slider locked at its cap.
  drawDisparitySlider(ctx, {
    x: 140, y: teaserCy + 245, w: 300, knobP: 1, locked: true,
    alpha: segEase(beat.local, 0.7, 1.3, easeOut),
  });

  // ── Middle: big swap arrow ──
  const arrowP = segEase(beat.local, 0.9, 1.5, easeOut);
  if (arrowP > 0.01) {
    arrow(ctx, 495, teaserCy, 615, teaserCy, {
      color: ACCENT, width: 7, head: 26, progress: arrowP,
    });
  }

  // ── Right: light token chains ──
  const chainCx = 790;
  const chainP = segEase(beat.local, 1.0, 1.7, easeOut);
  if (chainP > 0.01) {
    drawTokenChains(ctx, {
      cx: chainCx, cy: teaserCy, width: 290, gapY: 190,
      lineP: chainP,
      tokenP: segEase(beat.local, 1.1, 1.8, easeOut),
      beamP: segEase(beat.local, 1.4, 2.1, easeOut),
      t, alpha: chainP, nTokens: 5,
      leftLabel: '', rightLabel: '',
      matches: [3, 0, 4, 1, 2], secondary: [1, 4, 2, 0, 3], linePad: 10,
    });
    pill(ctx, 'STTR attention', chainCx, teaserCy + 180, {
      bg: soft(ACCENT, 0.86), fg: shade(ACCENT, -0.15), size: 26, padX: 20, padY: 12, align: 'center',
      alpha: segEase(beat.local, 1.5, 2.1, easeOut),
    });
    text(ctx, 'dynamic · no cap', chainCx, teaserCy + 240, {
      size: 26, weight: 600, family: 'body', color: shade(ACCENT, -0.1), align: 'center',
      alpha: segEase(beat.local, 1.6, 2.2, easeOut),
    });
  }

  ctx.restore();
}

// ── Beat: see ────────────────────────────────────────────────────────────────

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;

  pill(ctx, 'PICTURE IT · CROSS-ATTENTION ON EPIPOLAR LINES', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2,
    alpha: segEase(beat.local, 0, 0.4, easeOut),
  });

  // ── Ghost of the old cost cube (top-right, with VRAM bar, fading out) ──
  const ghostA = 1 - segEase(p, 0.35, 0.75, easeInOut);
  if (ghostA > 0.02) {
    const gv = new View3D({ cx: 830, cy: 370, scale: 40, yaw: -0.55, pitch: 0.48, dist: 9 });
    ctx.save();
    ctx.globalAlpha *= ghostA * 0.6;
    drawCostCube(ctx, gv, { alpha: 1, buildP: 1, hotP: 0.5, t });
    drawMemoryBar(ctx, { x: 930, y: 310, w: 22, h: 120, fillP: 0.95, alpha: 1 });
    ctx.restore();
    const xP = segEase(p, 0.4, 0.65, easeOut);
    if (xP > 0.01) {
      drawCross(ctx, 830, 370, 48, { color: BAD, width: 8, alpha: xP * ghostA, progress: xP });
    }
    text(ctx, 'cost volume', 800, 480, {
      size: 26, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center',
      alpha: ghostA * 0.8,
    });
  }

  // ── Build the STTR mechanism step by step ──
  const lineP = segEase(p, 0.02, 0.14, easeOut);
  const tokenP = segEase(p, 0.12, 0.40, easeOut);
  const windowP = segEase(p, 0.28, 0.48, easeOut);
  const beamP = segEase(p, 0.48, 0.82, easeOut);

  drawTokenChains(ctx, {
    cx: 540, cy: 800, width: 780, gapY: 420,
    lineP, tokenP, beamP, t,
    showWindow: true, windowP,
    leftLabel: 'left image · epipolar scanline',
    rightLabel: 'right image · epipolar scanline',
  });

  // ── Annotation: dynamic matching, no fixed window ──
  const noteP = segEase(p, 0.62, 0.88, easeOut);
  if (noteP > 0.01) {
    const ny = 1150;
    fillRound(ctx, 172, ny, 736, 72, 36, soft(ACCENT, 0.9), {
      stroke: withAlpha(ACCENT, 0.25), strokeWidth: 2.5, alpha: noteP,
    });
    text(ctx, 'every token attends to every token — no cap', 540, ny + 40, {
      size: 30, weight: 700, family: 'display', color: shade(ACCENT, -0.2), align: 'center',
      baseline: 'middle', alpha: noteP,
    });
  }
}

// ── Beat: test ───────────────────────────────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'WHY NOT THE OTHER OPTIONS?', 72, 220, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: 'STTR shrinks the tensor, not enlarges it',
    B: 'STTR is not a generative diffusion model',
    C: 'STTR keeps epipolar lines, drops the cube',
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
      fillRound(ctx, 72, noteY, 936, 42, 21, withAlpha(PALETTE.redSoft, 0.94), {
        stroke: withAlpha(BAD, 0.22), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 22, {
        size: 26, weight: 700, family: 'mono', color: PALETTE.redInk, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 50;
    }
    y += card.h + 18;
  });

  const dP = pop(beat.local, 2.0, 0.5);
  if (dP > 0) {
    pill(ctx, 'D keeps the epipolar lines, drops the cube', 540, Math.min(y + 8, 1200), {
      bg: soft(ACCENT, 0.88), fg: shade(ACCENT, -0.2), size: 28, padX: 26, padY: 15,
      align: 'center', alpha: dP,
    });
  }
}

// ── Beat: why ────────────────────────────────────────────────────────────────

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 232, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 232 + card.h + 16, w: 936, letter: optD.letter,
    text: 'Cross-attention matches left-right epipolar tokens dynamically, with no hard-coded maximum disparity range.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 30,
  });

  // Clean mechanism: token chains with all beams lit, no fixed window.
  const mechTop = 232 + card.h + 16 + banner.h + 30;
  const mechP = segEase(beat.local, 0.45, 1.0, easeOut);
  if (mechP > 0.01) {
    const chainCy = mechTop + 250;
    drawTokenChains(ctx, {
      cx: 540, cy: chainCy, width: 780, gapY: 340,
      lineP: mechP,
      tokenP: segEase(beat.local, 0.55, 1.1, easeOut),
      beamP: segEase(beat.local, 0.75, 1.4, easeOut),
      t, alpha: mechP,
      leftLabel: 'left epipolar tokens',
      rightLabel: 'right epipolar tokens',
    });

    const nwP = pop(beat.local, 1.2, 0.5);
    if (nwP > 0) {
      const nwY = chainCy + 250;
      fillRound(ctx, 252, nwY, 576, 64, 32, PALETTE.white, {
        stroke: withAlpha(ACCENT, 0.4), strokeWidth: 3, alpha: nwP,
        shadow: { color: withAlpha(ACCENT, 0.15), blur: 20, y: 8 },
      });
      drawCheck(ctx, 300, nwY + 32, 18, { color: ACCENT, width: 7, alpha: nwP });
      text(ctx, 'no fixed window · no cube memory', 340, nwY + 34, {
        size: 28, weight: 700, family: 'display', color: shade(ACCENT, -0.2),
        baseline: 'middle', alpha: nwP,
      });
    }
  }
}

// ── Beat: recap ──────────────────────────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.6, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 268, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  // Big rule.
  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'No cube.', 0, 0, {
    size: 120, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3,
  });
  text(ctx, 'No cap.', 0, 140, {
    size: 120, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3,
  });
  fillRound(ctx, -260, 185, 520 * segEase(beat.local, 0.25, 0.9, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  // Mechanism one-liner.
  const subP = segEase(beat.local, 0.35, 0.9, easeOut);
  ctx.save();
  ctx.globalAlpha *= subP;
  const sy = 760;
  fillRound(ctx, 152, sy, 776, 110, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.22), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, 'cross-attention on epipolar tokens', 540, sy + 42, {
    size: 36, weight: 700, family: 'display', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  text(ctx, 'dynamic matching · no max disparity', 540, sy + 82, {
    size: 27, weight: 600, family: 'body', color: PALETTE.muted, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  // Supporting chips.
  const chips = [
    { label: 'replaces 3D/4D cost volume', col: ACCENT },
    { label: 'tokens attend along scanlines', col: RIGHT },
    { label: 'memory stays light', col: WARN },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.55 + i * 0.16, 1.0 + i * 0.16, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 950 + i * 78, {
      bg: soft(chip.col, 0.88), fg: shade(chip.col, -0.18),
      size: 30, padX: 28, padY: 16, align: 'center', alpha: a,
    });
  });

  const mP = segEase(beat.local, 1.1, 1.6, easeOut);
  if (mP > 0) {
    text(ctx, 'STTR · Stereo Transformer', 540, 1270, {
      size: 28, weight: 700, family: 'mono', color: PALETTE.muted, align: 'center', alpha: mP,
      letterSpacing: 1.5,
    });
  }

  ctx.restore();
}

// ── Scene definition ─────────────────────────────────────────────────────────

export default defineVideo({
  id: 48,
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
