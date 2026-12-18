// Q28 · Architectures & Training — 1×1 bottlenecks squeeze channel depth before wide kernels in Inception.
// Visual arc: fat tensor + scary 5×5 cost (hook) → Inception module fan with 1×1 necks squeezing branches (see) →
// traps ruled out (test) → naive vs bottleneck cost comparison (why) → "slim → wide" rule (recap).

import {
  defineVideo, PALETTE, color, soft, shade, withAlpha, mix, clamp, lerp, seg, segEase, easeInOut, easeOut, easeOutBack, pop,
  text, wrapText, pill, fillRound, circle, line, arrow, flow, polyline,
  choiceCard, answerBanner, questionCard, View3D, drawCheck, drawCross,
} from '../lib/kit.js';

const ACCENT = PALETTE.violet;
const ALT = PALETTE.amber;
const GREEN = PALETTE.green;
const GREEN_INK = PALETTE.greenInk;
const RED = PALETTE.red;
const RED_INK = PALETTE.redInk;

// ── Constants ────────────────────────────────────────────────────────────────
const C_IN = 256;
const C_BOT = 64;
const C_OUT = 256;

// Parameter counts (no bias, matching exam-notes convention)
const COST_NAIVE = 25 * C_IN * C_OUT;          // 5×5·256·256 = 1,638,400
const COST_1X1 = C_IN * C_BOT;                  // 1×1·256·64  = 16,384
const COST_WIDE = 25 * C_BOT * C_OUT;           // 5×5·64·256  = 409,600
const COST_BOT = COST_1X1 + COST_WIDE;          // 425,984
const RATIO = COST_NAIVE / COST_BOT;            // ≈ 3.85

// Channel count → world height for tensor boxes
const chH = (c) => (c / C_IN) * 1.4; // 256→1.4, 64→0.35

const fmtM = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));

// ── 3D helpers ───────────────────────────────────────────────────────────────

// Tensor block: 3D box whose height encodes channel count. `y` is the BASE (sits on ground).
function tensor(ctx, v, { x, y, z, channels, w = 1.0, d = 1.0, fill, alpha = 1, stroke = null, strokeWidth = 2.5 }) {
  const h = chH(channels);
  return v.box(ctx, { x, y: y + h / 2, z, w, h, d, fill, stroke, strokeWidth, alpha });
}

// Kernel stamp: N×N grid hovering at height y above (x, z), in the xz plane.
function kernelGrid(ctx, v, { x, y, z, n, size = 1.2, col, alpha = 1, width = 2.5 }) {
  const half = size / 2;
  const cell = size / n;
  for (let i = 0; i <= n; i++) {
    const off = -half + i * cell;
    v.line(ctx, [x - half, y, z + off], [x + half, y, z + off], { color: col, width, alpha });
    v.line(ctx, [x + off, y, z - half], [x + off, y, z + half], { color: col, width, alpha });
  }
}

// Neck ring: a clamp around (x, z) at height y that squeezes inward.
function neck(ctx, v, { x, y, z, r = 0.8, squeeze = 0, col, alpha = 1 }) {
  const rr = r * (1 - squeeze * 0.5);
  v.ring(ctx, { cx: x, cy: y, cz: z, r: rr, plane: 'xz', color: col, width: 5, alpha, steps: 36 });
  if (squeeze > 0.05) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    dirs.forEach(([dx, dz]) => {
      const a = [x + dx * (rr + 0.35), y, z + dz * (rr + 0.35)];
      const b = [x + dx * (rr + 0.06), y, z + dz * (rr + 0.06)];
      v.arrow(ctx, a, b, { color: col, width: 4, head: 12, alpha: alpha * clamp(squeeze * 1.5) });
    });
  }
}

// ── Hook ─────────────────────────────────────────────────────────────────────

function drawHook(ctx, t, env) {
  const beat = env.phase('hook');
  const appear = segEase(beat.local, 0, 0.8, easeOut);
  const card = questionCard(ctx, {
    x: 72, y: 272, w: 936, text: env.entry.question, accent: ACCENT, size: 46, p: appear,
    kicker: 'THE QUESTION · Q28',
  });

  const top = card.y + card.h + 40;
  const reveal = segEase(beat.local, 0.5, 1.3, easeOut);
  if (reveal <= 0) return;

  ctx.save();
  ctx.globalAlpha *= reveal;

  const v = new View3D({
    cx: 540, cy: top + 300, scale: 155,
    yaw: -0.20 + Math.sin(t * 0.3) * 0.05,
    pitch: 0.44, dist: 10,
  });

  v.grid(ctx, { plane: 'xz', at: 0, a: [-2.0, 2.0], b: [-2.0, 2.0], step: 1.0, color: PALETTE.ink, alpha: 0.07, width: 2 });

  // Fat input tensor (256 channels = tall block)
  const hIn = chH(C_IN);
  tensor(ctx, v, { x: 0, y: 0, z: 0, channels: C_IN, w: 1.5, d: 1.5, fill: soft(ACCENT, 0.32), stroke: withAlpha(ACCENT, 0.55), strokeWidth: 3 });

  // Channel count label on the tensor
  const lbl = v.project([0, hIn + 0.18, 0.85]);
  if (lbl.visible) {
    text(ctx, '256 channels', lbl.x, lbl.y, { size: 28, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle' });
  }

  // Menacing 5×5 kernel hovering above, pulsing red
  const kernelY = hIn + 0.75 + Math.sin(t * 2.0) * 0.08;
  const pulse = 0.55 + 0.45 * Math.sin(t * 3.2);
  kernelGrid(ctx, v, { x: 0, y: kernelY, z: 0, n: 5, size: 1.9, col: withAlpha(RED, 0.5 + pulse * 0.4), width: 3.5 });

  // Downward strike arrows
  const strikeA = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3.2));
  [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([dx, dz]) => {
    v.arrow(ctx, [dx, kernelY - 0.12, dz], [dx, hIn + 0.06, dz], { color: RED, width: 4, head: 14, alpha: strikeA * 0.7 });
  });

  ctx.restore();

  // Scary cost tag
  const tagP = pop(beat.local, 1.1, 0.5);
  if (tagP > 0) {
    const tp = v.project([1.2, hIn + 0.55, 0.3]);
    if (tp.visible) {
      ctx.save();
      ctx.globalAlpha *= tagP;
      const tagX = clamp(tp.x + 10, 610, 770);
      const tagY = clamp(tp.y - 30, top + 10, 1230);
      fillRound(ctx, tagX, tagY, 230, 84, 22, withAlpha(PALETTE.redSoft, 0.97), {
        stroke: withAlpha(RED, 0.45), strokeWidth: 3,
        shadow: { color: 'rgba(220,38,38,0.16)', blur: 22, y: 8 },
      });
      text(ctx, '5×5 on 256ch', tagX + 115, tagY + 30, { size: 26, weight: 700, family: 'mono', color: RED_INK, align: 'center', baseline: 'middle' });
      text(ctx, `${fmtM(COST_NAIVE)} params`, tagX + 115, tagY + 62, { size: 32, weight: 800, family: 'display', color: RED, align: 'center', baseline: 'middle' });
      ctx.restore();
    }
  }
}

// ── See: the Inception module as a fan ───────────────────────────────────────
// Input at front-bottom, 4 branches fan out horizontally and flow back (up-screen),
// merging into output at back-top. Camera looks down from the front.

const BRANCHES = [
  { x: -2.55, label: '1×1', color: PALETTE.teal, hasNeck: false, kernel: 0, opLabel: '1×1 conv' },
  { x: -0.85, label: '1×1→3×3', color: ACCENT, hasNeck: true, kernel: 3, opLabel: null },
  { x: 0.85, label: '1×1→5×5', color: ACCENT, hasNeck: true, kernel: 5, opLabel: null },
  { x: 2.55, label: 'pool→1×1', color: PALETTE.slate, hasNeck: false, kernel: 0, opLabel: 'pool' },
];

function drawSee(ctx, t, env) {
  const beat = env.phase('see');
  const p = beat.p;
  const intro = segEase(beat.local, 0, 0.5, easeOut);

  pill(ctx, 'PICTURE IT · THE INCEPTION MODULE', 72, 216, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, letterSpacing: 1.2, alpha: intro,
  });

  const v = new View3D({
    cx: 540, cy: 880, scale: 100,
    yaw: Math.sin(t * 0.22) * 0.05,
    pitch: 0.68, dist: 11,
  });

  // Phase timings (normalized 0→1 within the beat)
  const inP = segEase(p, 0.00, 0.12, easeOut);
  const splitP = segEase(p, 0.10, 0.30, easeInOut);
  const branchP = segEase(p, 0.24, 0.42, easeOut);
  const squeezeP = segEase(p, 0.42, 0.64, easeInOut);
  const kernelP = segEase(p, 0.60, 0.80, easeOut);
  const costP = segEase(p, 0.74, 0.90, easeOut);
  const mergeP = segEase(p, 0.84, 1.00, easeInOut);

  // World layout: flow along z (front=+z near camera/bottom, back=-z far/top)
  const Z_IN = 3.2;
  const Z_SPLIT = 2.0;
  const Z_NECK = 0.4;
  const Z_KERNEL = -0.8;
  const Z_MERGE = -2.0;
  const Z_OUT = -3.2;

  const hIn = chH(C_IN);
  const hBot = chH(C_BOT);

  // Floor grid
  v.grid(ctx, { plane: 'xz', at: -0.02, a: [-3.5, 3.5], b: [-3.8, 3.8], step: 1.4, color: PALETTE.ink, alpha: 0.05, width: 2 });

  // ── Input tensor (front, bottom of screen) ──
  if (inP > 0) {
    const slideZ = lerp(Z_IN + 1.5, Z_IN, inP);
    tensor(ctx, v, { x: 0, y: 0, z: slideZ, channels: C_IN, w: 1.3, d: 1.3, fill: soft(ACCENT, 0.35), stroke: withAlpha(ACCENT, 0.6), strokeWidth: 3, alpha: inP });
    const il = v.project([0, hIn + 0.35, slideZ]);
    if (il.visible && inP > 0.6) {
      const a = (inP - 0.6) * 2.5;
      text(ctx, 'input · 256ch', il.x, il.y, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle', alpha: a });
    }
  }

  // ── Split lines: input → each branch start ──
  BRANCHES.forEach((br, i) => {
    const sp = segEase(p, 0.10 + i * 0.03, 0.30 + i * 0.03, easeInOut);
    if (sp <= 0) return;
    v.line(ctx, [0, 0, Z_IN - 0.7], [br.x, 0, Z_SPLIT], {
      color: withAlpha(br.color, 0.45), width: 3, alpha: sp * 0.7, progress: sp,
    });
  });

  // ── Branch rails + tensors + ops ──
  BRANCHES.forEach((br, i) => {
    const bp = segEase(p, 0.24 + i * 0.04, 0.42 + i * 0.04, easeOut);
    if (bp <= 0) return;

    // Rail line along z
    v.line(ctx, [br.x, 0, Z_SPLIT], [br.x, 0, Z_MERGE], {
      color: withAlpha(br.color, 0.22), width: 3, alpha: bp * 0.6, dash: [8, 8],
    });

    // Branch label at the front of the rail, above the tensor blocks
    const bl = v.project([br.x, 1.55, Z_SPLIT + 0.4]);
    if (bl.visible && bp > 0.4) {
      text(ctx, br.label, bl.x, bl.y, {
        size: 26, weight: 700, family: 'mono', color: br.color, align: 'center', baseline: 'middle',
        alpha: (bp - 0.4) * 1.67,
      });
    }

    if (br.hasNeck) {
      const sq = segEase(p, 0.42 + i * 0.04, 0.64 + i * 0.04, easeInOut);
      const curCh = lerp(C_IN, C_BOT, sq);
      const neckCol = mix(ACCENT, GREEN, sq);

      // Tensor sliding from split toward neck, height animating fat→slim
      const tz = lerp(Z_SPLIT, Z_NECK, Math.min(bp * 1.4, 1));
      tensor(ctx, v, {
        x: br.x, y: 0, z: tz, channels: curCh, w: 0.95, d: 0.95,
        fill: mix(soft(ACCENT, 0.35), soft(GREEN, 0.45), sq),
        stroke: withAlpha(neckCol, 0.6), strokeWidth: 2.5, alpha: bp,
      });

      // Neck ring at the squeeze point — encircles the tensor at its mid-height
      if (sq > 0.02) {
        neck(ctx, v, { x: br.x, y: chH(curCh) / 2, z: Z_NECK, r: 0.7, squeeze: sq, col: neckCol, alpha: bp });
        const nl = v.project([br.x, 1.1, Z_NECK]);
        if (nl.visible && sq > 0.3) {
          text(ctx, '1×1', nl.x, nl.y, { size: 26, weight: 800, family: 'mono', color: GREEN_INK, align: 'center', baseline: 'middle', alpha: (sq - 0.3) * 1.5 * bp });
        }
      }

      // Wide kernel stamp after the neck
      const kp = segEase(p, 0.60 + i * 0.04, 0.80 + i * 0.04, easeOut);
      if (kp > 0) {
        const kz = lerp(Z_NECK - 0.2, Z_KERNEL, kp);
        const ky = lerp(1.3, hBot + 0.25, kp);
        kernelGrid(ctx, v, { x: br.x, y: ky, z: kz, n: br.kernel, size: 1.15, col: withAlpha(ALT, 0.9), alpha: kp * bp, width: 3 });
        if (kp > 0.5) {
          const kl = v.project([br.x, ky + 0.5, kz]);
          if (kl.visible) {
            text(ctx, `${br.kernel}×${br.kernel}`, kl.x, kl.y, { size: 26, weight: 800, family: 'mono', color: ALT, align: 'center', baseline: 'middle', alpha: (kp - 0.5) * 2 * bp });
          }
        }
        // Slim output tensor after kernel
        if (kp > 0.65) {
          tensor(ctx, v, {
            x: br.x, y: 0, z: Z_KERNEL - 0.6, channels: C_BOT, w: 0.85, d: 0.85,
            fill: soft(GREEN, 0.4), stroke: withAlpha(GREEN, 0.55), strokeWidth: 2.5,
            alpha: (kp - 0.65) * 2.86 * bp,
          });
        }
      }

      // Cost drop tag — offset to the side, clear of the branch
      const cp = segEase(p, 0.74 + i * 0.03, 0.90 + i * 0.03, easeOut);
      if (cp > 0) {
        const side = br.x < 0 ? -1 : 1;
        const cl = v.project([br.x + side * 1.35, 0.9, Z_KERNEL - 0.3]);
        if (cl.visible) {
          ctx.save();
          ctx.globalAlpha *= cp * bp;
          const cw = 140;
          const cx = clamp(cl.x - cw / 2, 76, 1004 - cw);
          const cy = clamp(cl.y - 20, 240, 1280);
          fillRound(ctx, cx, cy, cw, 50, 14, withAlpha(PALETTE.greenSoft, 0.95), {
            stroke: withAlpha(GREEN, 0.4), strokeWidth: 2.5,
          });
          text(ctx, 'cost ▼', cx + cw / 2, cy + 24, { size: 26, weight: 800, family: 'display', color: GREEN_INK, align: 'center', baseline: 'middle' });
          ctx.restore();
        }
      }
    } else {
      // Simple branch: tensor slides along, op label, output slice
      const tz = lerp(Z_SPLIT, Z_KERNEL, bp);
      tensor(ctx, v, {
        x: br.x, y: 0, z: tz, channels: C_IN, w: 0.95, d: 0.95,
        fill: soft(br.color, 0.35), stroke: withAlpha(br.color, 0.5), strokeWidth: 2.5, alpha: bp,
      });
      if (bp > 0.4 && br.opLabel) {
        const ol = v.project([br.x, hIn + 0.3, Z_NECK]);
        if (ol.visible) {
          text(ctx, br.opLabel, ol.x, ol.y, { size: 26, weight: 700, family: 'mono', color: br.color, align: 'center', baseline: 'middle', alpha: (bp - 0.4) * 1.67 });
        }
      }
      if (bp > 0.65) {
        tensor(ctx, v, {
          x: br.x, y: 0, z: Z_KERNEL - 0.6, channels: C_IN, w: 0.85, d: 0.85,
          fill: soft(br.color, 0.4), stroke: withAlpha(br.color, 0.55), strokeWidth: 2.5,
          alpha: (bp - 0.65) * 2.86,
        });
      }
    }
  });

  // ── Merge lines + output ──
  if (mergeP > 0) {
    BRANCHES.forEach((br, i) => {
      const mp = segEase(p, 0.84 + i * 0.03, 1.0 + i * 0.03, easeInOut);
      if (mp <= 0) return;
      v.line(ctx, [br.x, 0, Z_MERGE], [0, 0, Z_OUT + 0.7], {
        color: withAlpha(br.color, 0.45), width: 3, alpha: mp * 0.7, progress: mp,
      });
    });
    const op = segEase(p, 0.90, 1.0, easeOut);
    if (op > 0) {
      tensor(ctx, v, { x: 0, y: 0, z: Z_OUT, channels: C_OUT, w: 1.3, d: 1.3, fill: soft(ACCENT, 0.35), stroke: withAlpha(ACCENT, 0.6), strokeWidth: 3, alpha: op });
      const ol = v.project([0, hIn + 0.35, Z_OUT]);
      if (ol.visible && op > 0.5) {
        text(ctx, 'output · concat', ol.x, ol.y, { size: 26, weight: 700, family: 'mono', color: ACCENT, align: 'center', baseline: 'middle', alpha: (op - 0.5) * 2 });
      }
    }
  }
}

// ── Test: options with traps ruled out ───────────────────────────────────────

function drawTest(ctx, t, env) {
  const beat = env.phase('test');
  const intro = segEase(beat.local, 0, 0.5, easeOut);
  pill(ctx, 'WHY THE 1×1 BEFORE WIDE KERNELS?', 72, 216, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 22, padY: 12, alpha: intro, letterSpacing: 1.2,
  });

  const traps = {
    A: '1×1 mixes channels, not rotations',
    B: 'ReLU stays after every 1×1',
    C: '1×1 keeps H and W unchanged',
  };

  let y = 300;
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
      fillRound(ctx, 72, noteY, 936, 48, 24, withAlpha(PALETTE.redSoft, 0.92), {
        stroke: withAlpha(RED, 0.2), strokeWidth: 2,
      });
      text(ctx, `✕  ${traps[opt.letter]}`, 540, noteY + 25, {
        size: 26, weight: 700, family: 'mono', color: RED_INK, align: 'center', baseline: 'middle',
      });
      ctx.restore();
      y += 54;
    }
    y += card.h + 16;
  });

  const hintP = pop(beat.local, 2.4, 0.5);
  if (hintP > 0) {
    pill(ctx, 'hint: what costs most on a 5×5 with hundreds of channels?', 540, Math.min(y + 10, 1270), {
      bg: soft(ACCENT, 0.88), fg: ACCENT, size: 26, padX: 24, padY: 14, align: 'center', alpha: hintP,
    });
  }
}

// ── Why: answer + full-width cost comparison rows ────────────────────────────

// Draw a horizontal pipeline row: label + tensor bars + op icons + cost bar.
function costRow(ctx, { x, y, w, title, titleColor, steps, costValue, costColor, costMaxH, appear }) {
  ctx.save();
  ctx.globalAlpha *= clamp(appear);

  const rowH = 250;
  fillRound(ctx, x, y, w, rowH, 26, PALETTE.white, {
    stroke: withAlpha(costColor, 0.25), strokeWidth: 2.5,
    shadow: { color: withAlpha(costColor, 0.07), blur: 22, y: 10 },
  });

  // Title at top-left
  text(ctx, title, x + 28, y + 36, { size: 28, weight: 800, family: 'display', color: titleColor, align: 'left', baseline: 'middle' });

  // Pipeline steps (tensor bars + op labels), vertically centered in lower 2/3
  const baseY = y + rowH - 36;
  const maxBarH = 110;
  let cx = x + 30;
  steps.forEach((step, i) => {
    if (step.type === 'tensor') {
      const bh = (step.channels / C_IN) * maxBarH;
      const bw = 56;
      fillRound(ctx, cx, baseY - bh, bw, bh, 8, step.fill, { stroke: step.stroke, strokeWidth: 2 });
      const nLines = Math.max(2, Math.round(step.channels / 32));
      for (let k = 1; k < nLines; k++) {
        line(ctx, cx + 3, baseY - bh + (bh * k) / nLines, cx + bw - 3, baseY - bh + (bh * k) / nLines, { color: withAlpha(PALETTE.white, 0.3), width: 1.5 });
      }
      text(ctx, step.label, cx + bw / 2, baseY - bh - 16, { size: 26, weight: 700, family: 'mono', color: step.labelColor || PALETTE.inkSoft, align: 'center' });
      cx += bw + 8;
    } else if (step.type === 'op') {
      const ow = 64;
      const oh = 50;
      fillRound(ctx, cx, baseY - oh - 8, ow, oh, 12, withAlpha(step.color, 0.12), { stroke: withAlpha(step.color, 0.4), strokeWidth: 2 });
      text(ctx, step.label, cx + ow / 2, baseY - oh / 2 - 8, { size: 26, weight: 800, family: 'mono', color: step.color, align: 'center', baseline: 'middle' });
      cx += ow + 8;
    } else if (step.type === 'arrow') {
      arrow(ctx, cx, baseY - 28, cx + 32, baseY - 28, { color: step.color, width: 3, head: 10 });
      cx += 40;
    }
  });

  // Cost bar on the right, with value above and label below
  const costColW = 130;
  const costX = x + w - costColW;
  const barW = 48;
  const barCx = costX + costColW / 2;
  const costH = Math.max(8, (costValue / COST_NAIVE) * costMaxH);
  fillRound(ctx, barCx - barW / 2, baseY - costH, barW, costH, 8, withAlpha(costColor, 0.75), {});
  text(ctx, fmtM(costValue), barCx, baseY - costH - 18, { size: 30, weight: 800, family: 'display', color: costColor, align: 'center' });
  text(ctx, 'params', barCx, baseY + 24, { size: 26, weight: 600, family: 'mono', color: PALETTE.muted, align: 'center' });

  ctx.restore();
}

function drawWhy(ctx, t, env) {
  const beat = env.phase('why');
  const optD = env.entry.options.find((o) => o.correct);
  const enter = segEase(beat.local, 0, 0.5, easeOut);

  const card = choiceCard(ctx, {
    x: 72, y: 228, w: 936, letter: optD.letter, text: optD.text,
    state: 'correct', accent: ACCENT, size: 30, alpha: enter, appear: enter,
  });

  const banner = answerBanner(ctx, {
    x: 72, y: 228 + card.h + 14, w: 936, letter: optD.letter,
    text: 'Projecting down incoming channels before wide spatial convolutions drastically lowers compute and parameters.',
    accent: ACCENT, appear: segEase(beat.local, 0.2, 0.8, easeOut), size: 28,
  });

  const top = 228 + card.h + 14 + banner.h + 30;

  pill(ctx, 'THE COST DIFFERENCE', 72, top, {
    bg: soft(ALT, 0.88), fg: '#B45309', size: 26, padX: 20, padY: 11, letterSpacing: 1,
    alpha: segEase(beat.local, 0.4, 0.9, easeOut),
  });

  const rowY = top + 56;
  const rowW = 936;
  const rowX = 72;
  const costMaxH = 110;
  const rowGap = 24;
  const rowH = 250;

  // Row 1: Naive
  costRow(ctx, {
    x: rowX, y: rowY, w: rowW,
    title: 'NAIVE — 5×5 straight on 256 channels',
    titleColor: RED,
    steps: [
      { type: 'tensor', channels: C_IN, fill: soft(RED, 0.3), stroke: withAlpha(RED, 0.5), label: '256ch', labelColor: RED_INK },
      { type: 'op', label: '5×5', color: RED },
      { type: 'tensor', channels: C_OUT, fill: soft(RED, 0.3), stroke: withAlpha(RED, 0.5), label: '256ch', labelColor: RED_INK },
    ],
    costValue: COST_NAIVE,
    costColor: RED,
    costMaxH,
    appear: segEase(beat.local, 0.5, 1.0, easeOut),
  });

  // Row 2: Bottleneck
  costRow(ctx, {
    x: rowX, y: rowY + rowH + rowGap, w: rowW,
    title: 'BOTTLENECK — 1×1 squeezes to 64ch first',
    titleColor: GREEN_INK,
    steps: [
      { type: 'tensor', channels: C_IN, fill: soft(ACCENT, 0.3), stroke: withAlpha(ACCENT, 0.5), label: '256ch', labelColor: ACCENT },
      { type: 'op', label: '1×1', color: GREEN },
      { type: 'tensor', channels: C_BOT, fill: soft(GREEN, 0.35), stroke: withAlpha(GREEN, 0.5), label: '64ch', labelColor: GREEN_INK },
      { type: 'op', label: '5×5', color: ALT },
      { type: 'tensor', channels: C_OUT, fill: soft(GREEN, 0.35), stroke: withAlpha(GREEN, 0.5), label: '256ch', labelColor: GREEN_INK },
    ],
    costValue: COST_BOT,
    costColor: GREEN,
    costMaxH,
    appear: segEase(beat.local, 0.7, 1.2, easeOut),
  });

  // Ratio callout
  const ratioP = pop(beat.local, 1.4, 0.5);
  if (ratioP > 0) {
    ctx.save();
    ctx.globalAlpha *= ratioP;
    const ry = rowY + rowH + rowGap + rowH + 20;
    fillRound(ctx, 240, ry, 600, 72, 36, withAlpha(PALETTE.greenSoft, 0.97), {
      stroke: withAlpha(GREEN, 0.4), strokeWidth: 3,
      shadow: { color: 'rgba(22,163,74,0.12)', blur: 20, y: 8 },
    });
    text(ctx, `≈ ${RATIO.toFixed(1)}× fewer parameters`, 540, ry + 38, {
      size: 36, weight: 800, family: 'display', color: GREEN_INK, align: 'center', baseline: 'middle',
    });
    ctx.restore();
  }
}

// ── Recap: big rule + formula + chips ────────────────────────────────────────

function drawRecap(ctx, t, env) {
  const beat = env.phase('recap');
  const enter = segEase(beat.local, 0, 0.7, easeOut);
  ctx.save();
  ctx.globalAlpha *= enter;

  pill(ctx, 'REMEMBER THIS', 540, 264, {
    bg: PALETTE.ink, fg: PALETTE.paper, size: 26, padX: 24, padY: 13, align: 'center', letterSpacing: 2,
  });

  const y0 = 470;
  ctx.save();
  ctx.translate(540, y0 + (1 - enter) * 30);
  text(ctx, 'SLIM', 0, 0, { size: 130, weight: 800, family: 'display', color: ACCENT, align: 'center', letterSpacing: -3 });
  text(ctx, '→', 0, 150, { size: 90, weight: 800, family: 'display', color: PALETTE.muted, align: 'center' });
  text(ctx, 'WIDE', 0, 300, { size: 130, weight: 800, family: 'display', color: PALETTE.ink, align: 'center', letterSpacing: -3 });
  fillRound(ctx, -260, 340, 520 * segEase(beat.local, 0.3, 1.0, easeOut), 12, 6, ACCENT, {});
  ctx.restore();

  const fP = segEase(beat.local, 0.5, 1.1, easeOut);
  ctx.save();
  ctx.globalAlpha *= fP;
  const fy = 930;
  fillRound(ctx, 132, fy, 816, 110, 28, PALETTE.white, {
    stroke: withAlpha(ACCENT, 0.2), strokeWidth: 2.5,
    shadow: { color: 'rgba(21,22,28,0.07)', blur: 26, y: 12 },
  });
  text(ctx, '1×1 bottleneck  →  3×3 / 5×5', 540, fy + 55, {
    size: 40, weight: 700, family: 'mono', color: PALETTE.ink, align: 'center', baseline: 'middle',
  });
  ctx.restore();

  const chips = [
    { label: '256ch → 64ch before 5×5', col: ACCENT },
    { label: '1.64M → 0.43M params', col: GREEN },
    { label: '≈4× cheaper compute', col: ALT },
  ];
  chips.forEach((chip, i) => {
    const a = segEase(beat.local, 0.8 + i * 0.18, 1.3 + i * 0.18, easeOut);
    if (a <= 0) return;
    pill(ctx, chip.label, 540, 1090 + i * 72, {
      bg: soft(chip.col, 0.88), fg: chip.col === GREEN ? GREEN_INK : shade(chip.col, -0.15),
      size: 29, padX: 28, padY: 15, align: 'center', alpha: a,
    });
  });

  ctx.restore();
}

// ── Scene definition ─────────────────────────────────────────────────────────

export default defineVideo({
  id: 28,
  accent: 'violet',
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
