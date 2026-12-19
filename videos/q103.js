// Q103 · "One Knife, Four Tools" — format: swiss-army-knife.
// Industrial product-photography studio: a red enamel Swiss army knife on a dark gunmetal
// workpiece. Four tools (1x1 blade, 3x3 saw, 5x5 file, pool scissors) fold out in parallel
// from one handle and each leaves its own colored mark on the same material; the marks are
// then bundled (channel concatenation). The 1x1 blade really changes stack depth without
// changing footprint, the bottleneck really shrinks the channel stack before the saw,
// global average pooling really collapses each final map to one value, and the auxiliary
// side blades really fold away at inference.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, rng,
  setFont, rr, text, vignette, glow, withAlpha,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const STUDIO = '#0A0A0D';
const STEEL_HI = '#E8EAF0';
const STEEL = '#9AA1AE';
const STEEL_D = '#5A6070';
const ENAMEL = '#B3272D';
const ENAMEL_D = '#7E1A1F';
const BRASS = '#D8B25A';
const SLAB = '#171A20';
const SLAB_HI = '#232833';
const CREAM = '#F4EFE6';
const SKY = '#5CD6FF';
const AMBER = '#FFC23D';
const VIOLET = '#B983FF';
const EMERALD = '#3DF29A';
const ROSE = '#FF4F8B';

// ── layout ──
const HANDLE = { x: 130, y: 540, w: 820, h: 140 };
const PIVOT_Y = 660; // inside the handle; tools emerge through the bottom edge
const PIVOTS = [380, 520, 660, 800];
const SLAB_R = { x: 90, y: 830, w: 900, h: 270 };
const MARK_Y = 900;
const TOOL_LEN = 240;

// ── small helpers ──
function metal(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, STEEL_D);
  g.addColorStop(0.35, STEEL_HI);
  g.addColorStop(0.6, STEEL);
  g.addColorStop(1, STEEL_D);
  return g;
}

function label(ctx, str, x, y, o = {}) {
  const { size = 40, col = CREAM, align = 'center', alpha = 1, weight = 700, family = 'mono', p = 1 } = o;
  if (p <= 0 || alpha <= 0) return;
  const k = easeOut(clamp(p));
  text(ctx, str, x, y + (1 - k) * 16, { size, weight, family, color: col, align, alpha: alpha * k });
}

// ── studio backdrop ──
function drawStudio(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#101014');
  g.addColorStop(0.5, STUDIO);
  g.addColorStop(1, '#050507');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // key light cone from top
  const lg = ctx.createLinearGradient(0, 0, 0, 900);
  lg.addColorStop(0, 'rgba(255,255,255,0.07)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(430, -20);
  ctx.lineTo(650, -20);
  ctx.lineTo(980, 900);
  ctx.lineTo(100, 900);
  ctx.closePath();
  ctx.fill();
  // soft red bounce under the handle
  const rg = ctx.createRadialGradient(540, 760, 40, 540, 760, 520);
  rg.addColorStop(0, 'rgba(179,39,45,0.10)');
  rg.addColorStop(1, 'rgba(179,39,45,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 400, W, 800);
  // floor: near-black with a faint handle reflection
  const fg = ctx.createLinearGradient(0, 1150, 0, H);
  fg.addColorStop(0, '#0C0C10');
  fg.addColorStop(1, '#040406');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1150, W, H - 1150);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = ENAMEL;
  rr(ctx, HANDLE.x, 1180, HANDLE.w, 90, 20);
  ctx.fill();
  ctx.restore();
  // dust motes in the light
  const r = rng(103);
  for (let i = 0; i < 40; i++) {
    const x = r() * W, y = r() * 1100;
    ctx.fillStyle = `rgba(255,255,255,${0.03 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2))})`;
    ctx.fillRect(x, y + Math.sin(t * 0.3 + i) * 12, 2, 2);
  }
}

// ── the workpiece slab (dark gunmetal, brushed) ──
function drawSlab(ctx) {
  const S = SLAB_R;
  rr(ctx, S.x, S.y, S.w, S.h, 22);
  const g = ctx.createLinearGradient(0, S.y, 0, S.y + S.h);
  g.addColorStop(0, SLAB_HI);
  g.addColorStop(0.15, SLAB);
  g.addColorStop(1, '#0E1016');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, S.x, S.y, S.w, S.h, 22);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1.5;
  for (let y = S.y + 8; y < S.y + S.h; y += 7) {
    ctx.beginPath();
    ctx.moveTo(S.x, y);
    ctx.lineTo(S.x + S.w, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  rr(ctx, S.x, S.y, S.w, S.h, 22);
  ctx.stroke();
}

// ── tools (drawn pointing +x from the pivot, then rotated) ──
function toolShape(ctx, kind) {
  const L = TOOL_LEN;
  if (kind === 'blade') {
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(L - 24, -9);
    ctx.lineTo(L, 0);
    ctx.lineTo(L - 24, 9);
    ctx.lineTo(0, 13);
    ctx.closePath();
    ctx.fillStyle = metal(ctx, 0, -13, 0, 13);
    ctx.fill();
    // single notch: the one-by-one skim
    ctx.strokeStyle = STEEL_D;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L - 60, -9);
    ctx.lineTo(L - 60, 9);
    ctx.stroke();
  } else if (kind === 'saw') {
    ctx.beginPath();
    ctx.rect(0, -12, L - 20, 24);
    ctx.fillStyle = metal(ctx, 0, -12, 0, 12);
    ctx.fill();
    ctx.fillStyle = STEEL;
    for (let x = 6; x < L - 24; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 10, 24);
      ctx.lineTo(x + 20, 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'file') {
    ctx.beginPath();
    ctx.rect(0, -12, L - 16, 24);
    ctx.fillStyle = metal(ctx, 0, -12, 0, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,44,54,0.55)';
    ctx.lineWidth = 2;
    for (let x = -12; x < L; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, -12);
      ctx.lineTo(x + 24, 12);
      ctx.moveTo(x + 24, -12);
      ctx.lineTo(x, 12);
      ctx.stroke();
    }
  } else {
    // pool scissors: two crossing blades with enamel finger loops
    for (const sgn of [-1, 1]) {
      ctx.save();
      ctx.rotate(sgn * 0.10);
      ctx.beginPath();
      ctx.rect(0, -5, L - 30, 10);
      ctx.fillStyle = metal(ctx, 0, -5, 0, 5);
      ctx.fill();
      ctx.restore();
    }
    for (const sgn of [-1, 1]) {
      ctx.strokeStyle = ENAMEL;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(L - 18, sgn * 15, 13, 0, TAU);
      ctx.stroke();
    }
  }
  // pivot rivet
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

const TOOL_KINDS = ['blade', 'saw', 'file', 'scissors'];
const TOOL_NAMES = ['1x1', '3x3', '5x5', 'pool'];
const MARK_COLS = [SKY, AMBER, VIOLET, EMERALD];

/** openP 0..1 per tool; workP drives the sawing oscillation. */
function drawTools(ctx, t, env, openPs, workP) {
  for (let i = 0; i < 4; i++) {
    const open = openPs[i];
    if (open <= 0.01) continue;
    const rot = lerp(Math.PI, Math.PI / 2, easeInOut(open)) + Math.sin(t * 9 + i * 1.7) * 0.05 * workP;
    ctx.save();
    ctx.translate(PIVOTS[i], PIVOT_Y);
    ctx.rotate(rot);
    toolShape(ctx, TOOL_KINDS[i]);
    ctx.restore();
  }
}

// ── the red enamel handle (drawn after tools so folded tools hide inside) ──
function drawHandle(ctx, t, env, labelP) {
  const Hd = HANDLE;
  // shadow
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#000';
  rr(ctx, Hd.x + 8, Hd.y + 14, Hd.w, Hd.h, 34);
  ctx.fill();
  ctx.restore();
  // enamel body
  rr(ctx, Hd.x, Hd.y, Hd.w, Hd.h, 34);
  const g = ctx.createLinearGradient(0, Hd.y, 0, Hd.y + Hd.h);
  g.addColorStop(0, '#D4434A');
  g.addColorStop(0.25, ENAMEL);
  g.addColorStop(0.85, ENAMEL_D);
  g.addColorStop(1, '#5E1216');
  ctx.fillStyle = g;
  ctx.fill();
  // gloss line
  ctx.save();
  rr(ctx, Hd.x, Hd.y, Hd.w, Hd.h, 34);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, Hd.x + 30, Hd.y + 14, Hd.w - 60, 22, 11);
  ctx.fill();
  ctx.restore();
  // silver bolsters
  for (const bx of [Hd.x, Hd.x + Hd.w - 64]) {
    rr(ctx, bx, Hd.y - 4, 64, Hd.h + 8, 18);
    ctx.fillStyle = metal(ctx, bx, 0, bx + 64, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // rivets
  for (const rx of [300, 590, 860]) {
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(rx, 603, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(rx - 3, 600, 3, 0, TAU);
    ctx.fill();
  }
  // brand + tool labels engraved on the enamel
  label(ctx, 'INCEPTION v1', 540, 578, { size: 36, col: 'rgba(244,239,230,0.85)', p: 1, family: 'mono' });
  for (let i = 0; i < 4; i++) {
    label(ctx, TOOL_NAMES[i], PIVOTS[i], 642, { size: 40, col: CREAM, p: labelP[i], weight: 800 });
  }
}

// ── aux side blades on the top edge ──
function drawAux(ctx, t, env) {
  const auxOpen = env.reached('aux-q') ? clamp((env.phase('aux-q').local) / 0.5) : 0;
  const foldP = env.reached('aux-a') ? clamp((env.cue('aux-a', 'fold') - 0.1) / 0.6) : 0;
  const open = auxOpen * (1 - easeInOut(foldP));
  const show = env.reached('aux-q') && open > 0.02;
  if (!show && !env.reached('aux-a')) return;
  for (const ax of [430, 650]) {
    if (open > 0.02) {
      ctx.save();
      ctx.translate(ax, 560);
      ctx.rotate(lerp(Math.PI, -Math.PI / 2, easeInOut(open)));
      ctx.beginPath();
      ctx.rect(0, -8, 110, 16);
      ctx.fillStyle = metal(ctx, 0, -8, 0, 8);
      ctx.fill();
      ctx.fillStyle = BRASS;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // aux output card + gradient arrows while open
    if (open > 0.5 && foldP < 0.9) {
      const cardP = clamp((open - 0.5) * 2) * (1 - foldP);
      const tipY = 560 - 110 * open;
      ctx.save();
      ctx.globalAlpha *= cardP;
      rr(ctx, ax - 44, tipY - 96, 88, 64, 10);
      ctx.fillStyle = '#1A1420';
      ctx.fill();
      ctx.strokeStyle = ROSE;
      ctx.lineWidth = 3;
      ctx.stroke();
      label(ctx, 'aux', ax, tipY - 52, { size: 36, col: ROSE, p: cardP });
      // gradient flowing back down into the handle
      ctx.strokeStyle = withAlpha(ROSE, 0.7);
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(ax, tipY - 30);
      ctx.lineTo(ax, 545);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 3; k++) {
        const q = ((t * 0.9 + k / 3) % 1);
        ctx.fillStyle = ROSE;
        ctx.beginPath();
        ctx.arc(ax, lerp(tipY - 30, 545, q), 5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  if (env.reached('aux-q') && !env.reached('aux-a')) {
    label(ctx, 'side blades', 540, 296, { size: 36, col: ROSE, p: clamp(env.phase('aux-q').local / 0.4) });
  }
}

// ── marks on the workpiece ──
function drawMark(ctx, i, x, y, p, scale = 1, alpha = 1) {
  if (p <= 0 || alpha <= 0) return;
  const col = MARK_COLS[i];
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 4;
  if (i === 0) {
    // 1x1: a stack of channel lines (depth, not footprint)
    for (let k = 0; k < 5; k++) {
      const a = clamp(p * 5 - k);
      if (a <= 0) continue;
      ctx.globalAlpha = alpha * a;
      ctx.beginPath();
      ctx.moveTo(-55, -40 + k * 20);
      ctx.lineTo(55, -40 + k * 20);
      ctx.stroke();
    }
  } else if (i === 1) {
    // 3x3 saw grid
    for (let k = 0; k < 9; k++) {
      const a = clamp(p * 9 - k);
      if (a <= 0) continue;
      ctx.globalAlpha = alpha * a;
      const gx = (k % 3) * 34 - 34, gy = Math.floor(k / 3) * 34 - 34;
      ctx.strokeRect(gx, gy, 28, 28);
    }
  } else if (i === 2) {
    // 5x5 file grid
    for (let k = 0; k < 25; k++) {
      const a = clamp(p * 25 - k);
      if (a <= 0) continue;
      ctx.globalAlpha = alpha * a * 0.9;
      const gx = (k % 5) * 22 - 44, gy = Math.floor(k / 5) * 22 - 44;
      ctx.fillRect(gx, gy, 16, 16);
    }
  } else {
    // pool: 2x2 with the max cell lit
    for (let k = 0; k < 4; k++) {
      const a = clamp(p * 4 - k);
      if (a <= 0) continue;
      const gx = (k % 2) * 44 - 44, gy = Math.floor(k / 2) * 44 - 44;
      const isMax = k === 3;
      ctx.globalAlpha = alpha * a * (isMax ? 1 : 0.35);
      if (isMax) ctx.fillRect(gx, gy, 36, 36);
      else ctx.strokeRect(gx, gy, 36, 36);
    }
  }
  ctx.restore();
}

/** The four marks, sliding into a stacked bundle at concat. */
function drawMarks(ctx, t, env) {
  const workP = env.reached('branches') ? 1 : 0;
  const markP = env.reached('branches') ? clamp((env.phase('branches').local - 0.4) / 2.2) : 0;
  const catP = env.reached('concat') ? clamp((env.cue('concat', 'concatenate') - 0.1) / 0.9) : 0;
  for (let i = 0; i < 4; i++) {
    const mx = PIVOTS[i];
    const k = easeInOut(clamp(catP * 1.4 - i * 0.12));
    const tx = 540, ty = 892 + i * 48;
    const x = lerp(mx, tx, k);
    const y = lerp(MARK_Y, ty, k);
    const sc = lerp(1, 0.001, k);
    // mark fades into a colored band as it joins the bundle
    drawMark(ctx, i, x, y, markP, Math.max(0.001, sc), 1 - k);
    if (k > 0.02) {
      ctx.save();
      ctx.globalAlpha *= k;
      rr(ctx, x - 160 * k - (1 - k) * 40, y - 20, 320 * k + (1 - k) * 80, 40, 12);
      ctx.fillStyle = withAlpha(MARK_COLS[i], 0.85);
      ctx.fill();
      ctx.restore();
    }
  }
  if (catP > 0.5) {
    label(ctx, 'concat', 540, 862, { size: 44, col: CREAM, p: clamp((catP - 0.5) * 2), weight: 800 });
  }
  return workP;
}

// ── input feature-map card + feed arrows (same-input beat) ──
function drawInput(ctx, t, env) {
  const inP = env.reached('same-input') ? clamp(env.phase('same-input').local / 0.4) : 0;
  const outP = env.reached('branches') ? clamp(env.phase('branches').local / 0.4) : 0;
  const a = inP * (1 - outP);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  const cx = 540, cy = 380, s = 150;
  rr(ctx, cx - s / 2 - 10, cy - s / 2 - 10, s + 20, s + 20, 14);
  ctx.fillStyle = CREAM;
  ctx.fill();
  const r = rng(303);
  for (let gy = 0; gy < 6; gy++) {
    for (let gx = 0; gx < 6; gx++) {
      const v = r();
      ctx.fillStyle = `rgba(46,230,200,${0.15 + v * 0.7})`;
      ctx.fillRect(cx - s / 2 + gx * 25 + 2, cy - s / 2 + gy * 25 + 2, 21, 21);
    }
  }
  label(ctx, 'same input', cx, cy - s / 2 - 26, { size: 40, col: CREAM, p: a });
  // feed arrows to every tool at once
  const feedP = clamp((env.cue('same-input', 'feeds') - 0.1) / 0.8);
  for (let i = 0; i < 4; i++) {
    const px = PIVOTS[i];
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const q = k / 24;
      const x = lerp(cx, px, q) + Math.sin(q * Math.PI) * (px - cx) * 0.25;
      const y = lerp(cy + s / 2 + 12, 536, q);
      pts.push([x, y]);
    }
    ctx.strokeStyle = withAlpha(SKY, 0.5 * feedP);
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    for (let d = 0; d < 3; d++) {
      const q = ((t * 0.8 + d / 3 + i * 0.1) % 1) * feedP;
      const idx = Math.min(24, Math.floor(q * 24));
      ctx.fillStyle = SKY;
      ctx.beginPath();
      ctx.arc(pts[idx][0], pts[idx][1], 5, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ── channel stack: 1x1 changes depth, not footprint ──
function drawStack(ctx, t, env) {
  const show = env.is('one-by-one') || env.is('bottleneck-q') || env.is('bottleneck-a');
  if (!show) return;
  const ph = env.phase(env.current.key);
  const a = clamp(ph.local / 0.35) * (env.reached('concat') ? 1 - clamp(env.phase('concat').local / 0.3) : 1);
  if (a <= 0) return;
  // depth: 8 channels; 1x1 skim reduces to 3 (one-by-one) or 2 (bottleneck)
  let target = 8;
  if (env.is('one-by-one')) target = Math.round(lerp(8, 3, clamp((env.cue('one-by-one', 'depth') - 0.1) / 0.9)));
  if (env.is('bottleneck-a')) target = Math.round(lerp(8, 2, clamp((env.cue('bottleneck-a', 'cuts') - 0.1) / 0.8)));
  const n = target;
  const cw2 = 230, ch2 = 130;
  const cx = 540, cy = 340;
  ctx.save();
  ctx.globalAlpha *= a;
  for (let i = n - 1; i >= 0; i--) {
    const ox = cx - cw2 / 2 + i * 12;
    const oy = cy - ch2 / 2 - i * 12;
    rr(ctx, ox, oy, cw2, ch2, 14);
    ctx.fillStyle = i === n - 1 ? '#1C2A33' : '#141C24';
    ctx.fill();
    ctx.strokeStyle = withAlpha(SKY, i === n - 1 ? 0.9 : 0.35);
    ctx.lineWidth = i === n - 1 ? 3 : 2;
    ctx.stroke();
    // feature pattern on the top card
    if (i === n - 1) {
      const r = rng(404);
      for (let k = 0; k < 24; k++) {
        ctx.fillStyle = `rgba(92,214,255,${0.1 + r() * 0.5})`;
        ctx.fillRect(ox + 14 + (k % 6) * 34, oy + 14 + Math.floor(k / 6) * 26, 28, 20);
      }
    }
  }
  // dimension arrows: depth along the stack offset, size along the card edge
  const dA = clamp((env.cue('one-by-one', 'depth') - 0.2) / 0.5);
  if (env.is('one-by-one') && dA > 0) {
    ctx.save();
    ctx.globalAlpha *= dA;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    // depth arrow (diagonal along offsets)
    ctx.beginPath();
    ctx.moveTo(cx + cw2 / 2 + 30, cy - ch2 / 2 + 10);
    ctx.lineTo(cx + cw2 / 2 + 30 + (n - 1) * 12, cy - ch2 / 2 + 10 - (n - 1) * 12);
    ctx.stroke();
    label(ctx, 'depth', cx + cw2 / 2 + 120, cy - ch2 / 2 - 40, { size: 36, col: AMBER, p: dA });
    // size arrow (horizontal, unchanged)
    ctx.strokeStyle = EMERALD;
    ctx.beginPath();
    ctx.moveTo(cx - cw2 / 2, cy + ch2 / 2 + 34);
    ctx.lineTo(cx + cw2 / 2, cy + ch2 / 2 + 34);
    ctx.stroke();
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sgn * cw2 / 2, cy + ch2 / 2 + 24);
      ctx.lineTo(cx + sgn * cw2 / 2, cy + ch2 / 2 + 44);
      ctx.stroke();
    }
    label(ctx, 'size stays', cx, cy + ch2 / 2 + 84, { size: 36, col: EMERALD, p: dA });
    ctx.restore();
  }
  // bottleneck: param bar shrinks after the cut
  if (env.is('bottleneck-a')) {
    const cutP = clamp((env.cue('bottleneck-a', 'fewer') - 0.1) / 0.8);
    const barH = lerp(200, 60, easeOut(cutP));
    ctx.save();
    ctx.globalAlpha *= a;
    rr(ctx, 880, 480 - barH, 60, barH, 10);
    ctx.fillStyle = withAlpha(ROSE, 0.85);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    rr(ctx, 880, 280, 60, 200, 10);
    ctx.stroke();
    label(ctx, 'params', 910, 516, { size: 36, col: ROSE, p: a });
    ctx.restore();
  }
  if (env.is('bottleneck-q')) {
    label(ctx, '?', 760, 360, { size: 72, col: AMBER, p: clamp(ph.local / 0.4), weight: 800, family: 'display' });
  }
  ctx.restore();
}

// ── stack beat: modules stacking, depth up, params controlled ──
function drawStackBeat(ctx, t, env) {
  if (!env.is('stack')) return;
  const ph = env.phase('stack');
  const a = clamp(ph.local / 0.35) * (env.reached('gap') ? 1 - clamp(env.phase('gap').local / 0.3) : 1);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  // three mini knives stacking with down arrows
  for (let i = 0; i < 3; i++) {
    const p = clamp((ph.local - 0.2 - i * 0.5) / 0.5);
    if (p <= 0) continue;
    const y = 280 + i * 100;
    ctx.save();
    ctx.globalAlpha *= easeOut(p);
    ctx.translate(240, y);
    ctx.scale(0.24, 0.24);
    rr(ctx, -410, -70, 820, 140, 34);
    ctx.fillStyle = ENAMEL;
    ctx.fill();
    for (const bx of [-410, 346]) {
      rr(ctx, bx, -74, 64, 148, 18);
      ctx.fillStyle = STEEL;
      ctx.fill();
    }
    ctx.restore();
    if (i < 2) {
      ctx.strokeStyle = withAlpha(CREAM, 0.6 * clamp((ph.local - 0.5 - i * 0.5) / 0.4));
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(240, y + 34);
      ctx.lineTo(240, y + 62);
      ctx.stroke();
    }
  }
  label(ctx, 'modules', 240, 222, { size: 36, col: CREAM, p: a });
  // depth bar rises fast, params bar barely moves
  const dp = clamp((ph.local - 0.3) / 1.8);
  const bars = [['depth', lerp(40, 200, easeOut(dp)), SKY, 700], ['params', lerp(40, 72, easeOut(dp)), ROSE, 850]];
  for (const [name, h, col, x] of bars) {
    rr(ctx, x, 480 - h, 56, h, 10);
    ctx.fillStyle = withAlpha(col, 0.85);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    rr(ctx, x, 280, 56, 200, 10);
    ctx.stroke();
    label(ctx, name, x + 28, 516, { size: 36, col, p: a });
  }
  ctx.restore();
}

// ── gap beat: each final map averages to one value; dense classifier vanishes ──
function drawGap(ctx, t, env) {
  if (!env.is('gap')) return;
  const ph = env.phase('gap');
  const a = clamp(ph.local / 0.35) * (env.reached('aux-q') ? 1 - clamp(env.phase('aux-q').local / 0.3) : 1);
  if (a <= 0) return;
  const avgP = clamp((env.cue('gap', 'average') - 0.1) / 1.0);
  const denseP = clamp((env.cue('gap', 'disappears') - 0.1) / 0.7);
  ctx.save();
  ctx.globalAlpha *= a;
  label(ctx, 'global average pooling', 420, 222, { size: 40, col: CREAM, p: a, weight: 800 });
  // 6 final feature maps collapsing into 6 value cells
  for (let i = 0; i < 6; i++) {
    const gx = 420 + (i % 3) * 126 - 126;
    const gy = 240 + Math.floor(i / 3) * 126;
    const k = easeInOut(clamp(avgP * 1.5 - i * 0.08));
    const vx = 420 + (i % 3) * 126 - 126 + 55;
    const vy = 505;
    const x = lerp(gx + 55, vx, k);
    const y = lerp(gy + 55, vy, k);
    const s = lerp(1, 0.42, k);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    rr(ctx, -55, -55, 110, 110, 12);
    ctx.fillStyle = '#141C24';
    ctx.fill();
    ctx.strokeStyle = withAlpha(SKY, 0.8);
    ctx.lineWidth = 3;
    ctx.stroke();
    const r = rng(600 + i);
    for (let c = 0; c < 16; c++) {
      ctx.fillStyle = `rgba(92,214,255,${0.12 + r() * 0.5 * (1 - k)})`;
      ctx.fillRect(-44 + (c % 4) * 23, -44 + Math.floor(c / 4) * 23, 19, 19);
    }
    if (k > 0.6) {
      // averaged value: one fill level
      ctx.fillStyle = withAlpha(EMERALD, (k - 0.6) * 2.5);
      const lvl = 0.3 + ((i * 37) % 50) / 100;
      ctx.fillRect(-40, 40 - 80 * lvl, 80, 80 * lvl);
    }
    ctx.restore();
  }
  label(ctx, 'one value per map', 660, 522, { size: 36, col: EMERALD, p: clamp(avgP * 1.5 - 0.5), align: 'left' });
  // the big dense classifier shrinking away
  if (denseP < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - denseP;
    const s = 1 - 0.6 * easeIn(denseP);
    ctx.translate(860, 380);
    ctx.scale(s, s);
    rr(ctx, -110, -90, 220, 180, 16);
    ctx.fillStyle = '#2A1418';
    ctx.fill();
    ctx.strokeStyle = ROSE;
    ctx.lineWidth = 4;
    ctx.stroke();
    label(ctx, 'dense', 0, 14, { size: 40, col: ROSE, p: 1, weight: 800 });
    ctx.restore();
  }
  ctx.restore();
}

// ── hook: kinetic type, then all four tools snap open at once ──
function drawHook(ctx, t, env) {
  if (!env.is('hook')) return;
  const outA = 1 - clamp(env.phase('hook').local / Math.max(0.4, env.phase('hook').dur - 0.3));
  const p1 = clamp(env.cue('hook', 'one') / 0.35);
  const p2 = clamp(env.cue('hook', 'four') / 0.35);
  label(ctx, 'ONE KNIFE.', 540, 330, { size: 76, col: CREAM, p: p1, weight: 800, family: 'display', alpha: outA });
  label(ctx, 'FOUR TOOLS.', 540, 424, { size: 76, col: AMBER, p: p2, weight: 800, family: 'display', alpha: outA });
}

// ── lock: end lines over the fully opened knife ──
function drawLock(ctx, t, env) {
  if (!env.is('lock')) return;
  const l1 = clamp(env.cue('lock', 'deep') / 0.4);
  const l2 = clamp(env.cue('lock', 'broke') / 0.4);
  label(ctx, 'GO DEEP.', 540, 300, { size: 84, col: CREAM, p: l1, weight: 800, family: 'display' });
  label(ctx, 'WITHOUT GOING BROKE.', 540, 396, { size: 56, col: AMBER, p: l2, weight: 800, family: 'display' });
}

// ── main ──
export default defineVideo({
  id: 103,
  accent: 'coral',
  backdrop: false,
  draw(ctx, t, env) {
    ctx.save();
    ctx.translate(Math.sin(t * 0.19) * 5, Math.cos(t * 0.15) * 4);
    drawStudio(ctx, t);

    // tool open state per beat
    const openPs = [0, 0, 0, 0];
    if (env.reached('hook')) {
      const snap = easeOutBack(clamp(env.cue('hook', 'cutting') / 0.45));
      for (let i = 0; i < 4; i++) openPs[i] = snap;
    }
    if (env.reached('branches')) for (let i = 0; i < 4; i++) openPs[i] = 1;
    const workP = env.reached('branches') && !env.reached('lock') ? 1 : env.is('lock') ? 0.4 : 0;

    drawSlab(ctx);
    drawTools(ctx, t, env, openPs, workP);
    drawMarks(ctx, t, env);
    drawAux(ctx, t, env);
    drawHandle(ctx, t, env, env.reached('branches') ? PIVOTS.map((_, i) => clamp((env.phase('branches').local - 0.3 - i * 0.35) / 0.4)) : [0, 0, 0, 0]);
    drawInput(ctx, t, env);
    drawStack(ctx, t, env);
    drawStackBeat(ctx, t, env);
    drawGap(ctx, t, env);
    drawHook(ctx, t, env);
    drawLock(ctx, t, env);

    ctx.restore();
    vignette(ctx, 0.55);
  },
});
