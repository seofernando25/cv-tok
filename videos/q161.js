// Q161 · "Widen The Gaps" — atrous-effective-kernel.
// World: a golden-hour lawn. A 3-post fence (3x3 kernel, 9 weights) widens its gaps
// (dilation rate r) until it spans like a 5-post fence (25 weights). The maths is
// live: post spacing = r units, k_eff = k + (k-1)(r-1) counted off the bracket.
// Bright daylight palette — a deliberate break from the dark feed. All motion keys
// off env phases/cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, measureText, rr, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const INK = '#1E3A2A';       // deep green ink on sky/lawn
const WOOD = '#8B5E34';
const WOOD_HI = '#A9753F';
const WOOD_DK = '#6B4A2A';
const CREAM = '#F6ECD4';
const CHALK = '#F0E8D0';
const BOARD = '#22301F';
const GRAY = '#6B5A44';
const AMBER = '#D97706';

// fence geometry: post i center = X0 + i * r * U  (k = 3 taps)
const X0 = 300, U = 48, POST_W = 34, POST_H = 200, BASE_Y = 810;
const K = 3;
const keff = (r) => K + (K - 1) * (r - 1);

// rich text with sub/superscript runs (sizes clamped >= 36)
function rich(ctx, parts, x, y, o = {}) {
  const size = o.size || 36;
  const weight = o.weight || 700;
  const family = o.family || 'mono';
  const alpha = o.alpha ?? 1;
  const subSize = (s) => Math.max(36, Math.round(s * 0.72));
  let total = 0;
  const widths = parts.map((pt) => {
    const s = pt.size || size;
    const wMain = measureText(ctx, pt.t, { size: s, weight, family });
    const wSub = pt.sub ? measureText(ctx, pt.sub, { size: subSize(s), weight, family }) : 0;
    const w = wMain + wSub;
    total += w;
    return { wMain, w };
  });
  let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
  parts.forEach((pt, i) => {
    const s = pt.size || size;
    const col = pt.col || o.color || INK;
    text(ctx, pt.t, cx, y, { size: s, weight, family, color: col, alpha });
    if (pt.sub) text(ctx, pt.sub, cx + widths[i].wMain, y + s * 0.22, { size: subSize(s), weight, family, color: col, alpha });
    cx += widths[i].w;
  });
  return total;
}

// dilation rate over time, derived from env
function rateAt(env) {
  const k = env.key;
  if (k === 'widen') return lerp(1, 2, easeInOut(clamp((env.phase('widen').p - 0.1) / 0.5)));
  if (k === 'formula') return lerp(2, 3, easeInOut(clamp((env.phase('formula').p - 0.3) / 0.4)));
  if (k === 'hook' || k === 'base') return 1;
  return 2;
}

// ── scenery ──────────────────────────────────────────────────────────────────
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 700);
  g.addColorStop(0, '#F6ECD4');
  g.addColorStop(0.7, '#EFE7CB');
  g.addColorStop(1, '#E3E8CC');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 700);
  // sun
  const sg = ctx.createRadialGradient(880, 180, 20, 880, 180, 300);
  sg.addColorStop(0, 'rgba(255,246,221,0.9)');
  sg.addColorStop(0.4, 'rgba(255,240,200,0.35)');
  sg.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(500, 0, 580, 500);
  ctx.beginPath(); ctx.arc(880, 180, 56, 0, TAU);
  ctx.fillStyle = '#FFF6DD'; ctx.fill();
  // drifting clouds
  const r = rng(31);
  for (let i = 0; i < 3; i++) {
    const bx = r() * W, by = 90 + r() * 220, s = 0.7 + r() * 0.6;
    const x = ((bx + t * (6 + i * 3)) % (W + 400)) - 200;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.ellipse(x + j * 46 * s, by + Math.sin(j * 2) * 8, 52 * s, 20 * s, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function drawLawn(ctx, t) {
  // hedge at the horizon
  ctx.fillStyle = '#3E5A34';
  for (let x = -30; x < W + 60; x += 56) {
    ctx.beginPath();
    ctx.arc(x, 648, 36, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillRect(0, 648, W, 60);
  ctx.fillStyle = '#33502C';
  ctx.fillRect(0, 700, W, 8);
  // lawn
  const g = ctx.createLinearGradient(0, 700, 0, 1160);
  g.addColorStop(0, '#7C9A55');
  g.addColorStop(1, '#4E6B38');
  ctx.fillStyle = g;
  ctx.fillRect(0, 708, W, 460);
  // mowing stripes
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = 0; x < W; x += 240) ctx.fillRect(x, 708, 120, 460);
  // grass tufts
  const r = rng(11);
  ctx.strokeStyle = 'rgba(51,80,44,0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = 730 + r() * 400, h = 10 + r() * 14;
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.moveTo(x + b * 5, y);
      ctx.quadraticCurveTo(x + b * 9, y - h * 0.6, x + b * 13 + Math.sin(t + i) * 2, y - h);
      ctx.stroke();
    }
  }
}

function drawForeground(ctx) {
  // deep-shadow foreground keeps the caption band dark
  const g = ctx.createLinearGradient(0, 1150, 0, 1450);
  g.addColorStop(0, 'rgba(16,22,12,0)');
  g.addColorStop(0.35, 'rgba(16,22,12,0.92)');
  g.addColorStop(1, '#0A0D07');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1150, W, H - 1150);
  ctx.fillStyle = '#0A0D07';
  ctx.fillRect(0, 1450, W, H - 1450);
  // bush silhouettes
  ctx.fillStyle = '#141A0E';
  const r = rng(17);
  for (let i = 0; i < 6; i++) {
    const x = r() * W, y = 1180 + r() * 90, rad = 60 + r() * 70;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 0.55, 0, 0, TAU);
    ctx.fill();
  }
}

// ── fence ────────────────────────────────────────────────────────────────────
function post(ctx, cx, alpha, ghost) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // shadow on the lawn
  ctx.fillStyle = 'rgba(30,58,42,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, BASE_Y + 6, POST_W * 0.9, 10, 0, 0, TAU);
  ctx.fill();
  // post
  rr(ctx, cx - POST_W / 2, BASE_Y - POST_H, POST_W, POST_H, 6);
  ctx.fillStyle = ghost ? '#8A7A62' : WOOD;
  ctx.fill();
  if (ghost) {
    ctx.strokeStyle = withAlpha(GRAY, 0.8);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = WOOD_DK;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // cap
    rr(ctx, cx - POST_W / 2 - 4, BASE_Y - POST_H - 12, POST_W + 8, 16, 5);
    ctx.fillStyle = WOOD_HI;
    ctx.fill();
    // wood grain
    ctx.strokeStyle = 'rgba(74,51,32,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 6, BASE_Y - POST_H + 20);
    ctx.lineTo(cx - 6, BASE_Y - 16);
    ctx.stroke();
  }
  ctx.restore();
}

function coverageBracket(ctx, x1, x2, y, label, col, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y + 14); ctx.lineTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2, y + 14);
  ctx.stroke();
  ctx.restore();
  if (label) text(ctx, label, (x1 + x2) / 2, y - 18, { size: 40, weight: 800, family: 'mono', color: col, align: 'center', alpha });
}

function drawFence(ctx, env, r, opts = {}) {
  const { ghostAlpha = 0, fade = 1 } = opts;
  ctx.save();
  ctx.globalAlpha *= fade;
  // ghost 5-post fence (a 5x5 kernel at rate 1): same span as our r=2 fence
  if (ghostAlpha > 0) {
    for (let i = 0; i < 5; i++) post(ctx, X0 + i * U, ghostAlpha, true);
  }
  for (let i = 0; i < K; i++) post(ctx, X0 + i * r * U, 1, false);
  // coverage bracket with live k_eff (skipped when the fence is faded back)
  if (fade < 0.5) { ctx.restore(); return; }
  const x1 = X0, x2 = X0 + (K - 1) * r * U;
  const ke = keff(r);
  coverageBracket(ctx, x1, x2, 540, null, INK, 0.9);
  rich(ctx, [{ t: 'k', sub: 'eff' }, { t: ' = ' }, { t: String(Math.round(ke)), col: AMBER }], (x1 + x2) / 2, 502, { size: 40, align: 'center', color: INK, alpha: 0.95 });
  ctx.restore();
}

// ── props ────────────────────────────────────────────────────────────────────
function woodSign(ctx, x, y, w, h, str, o = {}) {
  const { fill = WOOD_DK, col = CREAM, alpha = 1, size = 40, sub = null } = o;
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = 'rgba(74,51,32,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 24, y - 40); ctx.lineTo(x + 30, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - 24, y - 40); ctx.lineTo(x + w - 30, y); ctx.stroke();
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(74,51,32,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, str, x + w / 2, y + h / 2 + (sub ? 2 : size * 0.35), { size, weight: 800, family: 'mono', color: col, align: 'center' });
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 34, { size: 36, weight: 600, family: 'mono', color: col, align: 'center', alpha: 0.8 });
  ctx.restore();
}

function drawDial(ctx, env, r, fade) {
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha *= fade;
  const tx = 716, ty = 306, tw = 300;
  text(ctx, `rate r = ${r.toFixed(1)}`, tx, ty - 30, { size: 36, weight: 700, family: 'mono', color: INK });
  rr(ctx, tx, ty, tw, 14, 7);
  ctx.fillStyle = 'rgba(30,58,42,0.25)';
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const x = tx + (i / 2) * tw;
    ctx.fillStyle = withAlpha(INK, 0.5);
    ctx.fillRect(x - 2, ty - 8, 4, 30);
    text(ctx, String(i + 1), x, ty + 56, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center', alpha: 0.7 });
  }
  const kx = tx + ((r - 1) / 2) * tw;
  rr(ctx, tx, ty, Math.max(14, kx - tx), 14, 7);
  ctx.fillStyle = withAlpha(AMBER, 0.55);
  ctx.fill();
  ctx.beginPath(); ctx.arc(kx, ty + 7, 20, 0, TAU);
  ctx.fillStyle = WOOD_DK; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

function drawChalkboard(ctx, env, fade) {
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha *= fade;
  const bx = 660, by = 690, bw = 360, bh = 260;
  // legs
  ctx.strokeStyle = WOOD_DK;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx + 40, by + bh); ctx.lineTo(bx + 10, by + bh + 90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + bw - 40, by + bh); ctx.lineTo(bx + bw - 10, by + bh + 90); ctx.stroke();
  rr(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = BOARD; ctx.fill();
  ctx.strokeStyle = WOOD_DK; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = 'rgba(240,232,208,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(bx + 16, by + bh - 18); ctx.lineTo(bx + bw - 16, by + bh - 18); ctx.stroke();
  const cx = bx + bw / 2;
  const k = env.key;
  const line = (parts, y, alpha) => rich(ctx, parts, cx, y, { size: 36, align: 'center', color: CHALK, alpha });
  if (k === 'base') {
    line([{ t: 'k = 3, r = 1' }], by + 70, 1);
    rich(ctx, [{ t: 'k', sub: 'eff' }, { t: ' = 3' }], cx, by + 130, { size: 36, align: 'center', color: CHALK });
  } else if (k === 'widen') {
    const p = env.phase('widen').p;
    line([{ t: 'k = 3, r = 2' }], by + 70, clamp(p * 3));
    line([{ t: '3 + 2*1 = ' }, { t: '5', col: '#FFD97A' }], by + 140, clamp(p * 3 - 1));
  } else if (k === 'compare') {
    line([{ t: '5x5 kernel:' }], by + 66, 0.75);
    line([{ t: '25 weights' }], by + 122, 0.75);
    line([{ t: 'ours: 9' }, { t: '  OK', col: '#9FE08A' }], by + 190, 1);
  } else if (k === 'answer') {
    line([{ t: '9 weights' }], by + 80, 1);
    line([{ t: 'held' }], by + 136, 1);
    // chalk check
    ctx.strokeStyle = '#9FE08A';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 60, by + 190);
    ctx.lineTo(cx + 80, by + 212);
    ctx.lineTo(cx + 120, by + 158);
    ctx.stroke();
  } else if (k === 'formula') {
    const a1 = clamp(env.cue('formula', 'equals') / 0.3);
    const a2 = clamp(env.cue('formula', 'plus') / 0.3);
    const a3 = clamp(env.cue('formula', 'times') / 0.3);
    rich(ctx, [{ t: 'k', sub: 'eff' }, { t: ' = k +' }], cx, by + 66, { size: 36, align: 'center', color: CHALK, alpha: a1 });
    rich(ctx, [{ t: '(k-1)(r-1)' }], cx, by + 122, { size: 36, align: 'center', color: CHALK, alpha: a2 });
    rich(ctx, [{ t: 'r=2: 3+2*1 = 5', col: '#FFD97A' }], cx, by + 196, { size: 36, align: 'center', color: CHALK, alpha: a3 });
  }
  ctx.restore();
}

function clientBubble(ctx, str, x, y, p) {
  if (p <= 0) return;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-x, -y);
  ctx.beginPath(); ctx.arc(x + 40, y + 48, 38, 0, TAU);
  ctx.fillStyle = withAlpha(WOOD_DK, 0.9); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'C', x + 40, y + 62, { size: 40, weight: 800, family: 'display', color: CREAM, align: 'center' });
  const bw = measureText(ctx, str, { size: 40, weight: 700, family: 'display' }) + 52;
  rr(ctx, x + 92, y, bw, 92, 24);
  ctx.fillStyle = CREAM; ctx.fill();
  ctx.strokeStyle = WOOD_DK; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, str, x + 92 + bw / 2, y + 60, { size: 40, weight: 700, family: 'display', color: INK, align: 'center' });
  ctx.restore();
}

function stakeSign(ctx, x, y, w, str, p) {
  if (p <= 0) return;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x + w / 2, y + 28);
  ctx.scale(s, s);
  ctx.translate(-(x + w / 2), -(y + 28));
  // stake
  ctx.fillStyle = WOOD_DK;
  ctx.fillRect(x + w / 2 - 6, y + 50, 12, 46);
  rr(ctx, x, y, w, 56, 10);
  ctx.fillStyle = CREAM; ctx.fill();
  ctx.strokeStyle = WOOD_DK; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, str, x + w / 2, y + 40, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  ctx.restore();
}

// ── ASPP diagram ─────────────────────────────────────────────────────────────
function drawAspp(ctx, env) {
  const p = env.phase('aspp').p;
  const a = easeOut(clamp((p - 0.1) / 0.3));
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  text(ctx, 'ASPP - PARALLEL RATES', 540, 616, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  const chips = ['rate r = 1', 'rate r = 2', 'rate r = 3', '1x1 conv', 'global pool'];
  const cx0 = 90, cw = 330, ch = 64;
  chips.forEach((s, i) => {
    const y = 660 + i * 84;
    const ca = easeOut(clamp((p - 0.15 - i * 0.06) / 0.25));
    ctx.save();
    ctx.globalAlpha = a * ca;
    rr(ctx, cx0, y, cw, ch, 14);
    ctx.fillStyle = 'rgba(246,236,212,0.92)'; ctx.fill();
    ctx.strokeStyle = WOOD_DK; ctx.lineWidth = 3; ctx.stroke();
    if (i < 3) {
      // tiny fence icon: 3 posts with rate-i gaps
      for (let j = 0; j < 3; j++) {
        const px = cx0 + 26 + j * (10 + i * 12);
        ctx.fillStyle = WOOD;
        ctx.fillRect(px, y + 18, 8, 28);
      }
    }
    text(ctx, s, cx0 + (i < 3 ? 110 : 24), y + 44, { size: 36, weight: 700, family: 'mono', color: INK });
    ctx.restore();
    // arrow to the concat bar
    const aa = easeOut(clamp((p - 0.35 - i * 0.05) / 0.25));
    if (aa > 0) {
      ctx.save();
      ctx.globalAlpha = a * aa * 0.8;
      ctx.strokeStyle = WOOD_DK;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      const sx = cx0 + cw + 8, sy = y + ch / 2;
      const ex = 636, ey = 830;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) / 2, sy, lerp(sx, ex, aa), lerp(sy, ey, aa));
      ctx.stroke();
      ctx.restore();
    }
  });
  // concat bar
  const ba = easeOutBack(clamp((p - 0.55) / 0.25));
  if (ba > 0) {
    ctx.save();
    ctx.translate(810, 830);
    ctx.scale(ba, ba);
    ctx.translate(-810, -830);
    rr(ctx, 640, 778, 340, 104, 18);
    ctx.fillStyle = WOOD_DK; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'ASPP', 810, 826, { size: 48, weight: 800, family: 'display', color: CREAM, align: 'center' });
    text(ctx, 'concat', 810, 866, { size: 36, weight: 700, family: 'mono', color: '#FFD97A', align: 'center' });
    ctx.restore();
    text(ctx, 'DeepLab', 810, 930, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center', alpha: clamp((p - 0.7) / 0.2) });
  }
  ctx.restore();
}

// ── main ─────────────────────────────────────────────────────────────────────

export default defineVideo({
  id: 161,
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    const r = rateAt(env);
    // gentle camera drift
    ctx.save();
    ctx.translate(Math.sin(t * 0.21) * 10, Math.sin(t * 0.17) * 6);
    drawSky(ctx, t);
    drawLawn(ctx, t);
    // fence fades back for the ASPP diagram
    const fenceFade = k === 'aspp' ? 1 - 0.85 * easeOut(clamp(env.phase('aspp').p / 0.25)) : 1;
    const ghostA = env.is('hook') ? 0.22 : env.is('compare', 'answer') ? 0.4 : 0;
    drawFence(ctx, env, r, { ghostAlpha: ghostA * fenceFade, fade: fenceFade });
    // hook mystery tag over the ghost span
    if (k === 'hook') {
      text(ctx, 'same span as 5 posts?', X0 + 2 * U, 450, { size: 36, weight: 700, family: 'mono', color: GRAY, align: 'center', alpha: 0.9 });
    }
    // weight signs
    const pulse = k === 'answer' || k === 'lock' ? 0.5 + 0.5 * Math.sin(t * 4) : 0;
    woodSign(ctx, 64, 140, 300, 76, '9 WEIGHTS', { alpha: fenceFade, fill: mix(WOOD_DK, AMBER, 0.25 * pulse) });
    if (env.is('compare', 'answer')) {
      woodSign(ctx, 716, 140, 300, 76, '25 WEIGHTS', { alpha: 0.85 * fenceFade, fill: '#4A4038', col: '#C9BBA8' });
    }
    drawDial(ctx, env, r, fenceFade * (env.is('hook', 'lock') ? 0 : 1));
    drawChalkboard(ctx, env, fenceFade * (env.is('hook', 'aspp', 'lock') ? 0 : 1));
    // beat overlays
    if (k === 'compare') clientBubble(ctx, '25 weights?', 80, 980, clamp(env.phase('compare').p * 3));
    if (k === 'answer') {
      const p = env.phase('answer').p;
      stakeSign(ctx, 80, 850, 520, 'BIGGER RECEPTIVE FIELD', clamp(p * 3));
      stakeSign(ctx, 80, 922, 520, 'NO NEW WEIGHTS', clamp(p * 3 - 0.5));
      stakeSign(ctx, 80, 994, 520, 'NO RESOLUTION LOSS', clamp(p * 3 - 1.0));
    }
    if (k === 'aspp') drawAspp(ctx, env);
    if (k === 'lock') {
      const p = env.phase('lock').p;
      const p1 = easeOutBack(clamp(p * 2.5));
      const p2 = easeOutBack(clamp(p * 2.5 - 0.5));
      ctx.save();
      ctx.translate(540, 330); ctx.scale(p1, p1); ctx.translate(-540, -330);
      text(ctx, 'WIDEN THE GAPS.', 540, 330, { size: 76, weight: 800, family: 'display', color: INK, align: 'center' });
      ctx.restore();
      ctx.save();
      ctx.translate(540, 436); ctx.scale(p2, p2); ctx.translate(-540, -436);
      text(ctx, 'NOT THE WALLET.', 540, 436, { size: 76, weight: 800, family: 'display', color: WOOD_DK, align: 'center' });
      ctx.restore();
    }
    ctx.restore();
    drawForeground(ctx);
    vignette(ctx, 0.35);
    grain(ctx, t, 0.03);
  },
});
