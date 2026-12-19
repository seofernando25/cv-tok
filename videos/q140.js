// Q140 · "Four tiles in, one out" — format: tile-merger.
// Warm clay-and-steel tile factory, late shift. A conveyor feeds 2x2 token tiles into a
// hydraulic merging press: the four tiles fuse (features concatenate, 4C), a linear
// doorway projects the block to 2C as it drives through, and the floor plan really
// halves. Repeated across four stages it stacks into the feature pyramid.
// All motion keys off env phases/cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, rng,
  text, rr, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const BG_TOP = '#1E140D';
const BG_BOT = '#070403';
const CLAY = '#C97B4A';
const CLAY_HI = '#E8A271';
const CLAY_LO = '#8F5330';
const CLAY_DEEP = '#5E3520';
const STEEL = '#7E8A9C';
const STEEL_HI = '#AEB9C9';
const STEEL_LO = '#39424F';
const CREAM = '#F2E3CC';
const AMBER = '#FFC23D';
const LAMP = '#FFC98A';
const INK = '#241609';

const BELT_Y = 840;
const PRESS_X = 720;
const TILE_S = 52;
const GAP0 = 8;
const TH_C = 18; // thickness per C of channels
const D_F = 0.7; // extrusion depth factor
const GATE_X = 950;

// deterministic per-cell shade variation for the floor-plan grids
const cellRng = rng(140);
const CELL_SHADE = Array.from({ length: 64 }, () => cellRng());

// ── camera: world point (fx,fy) lands on screen point (sx,sy) at zoom z ──
const CAMS = {
  hook:    { z: 1.9,  fx: 380, fy: 735, sx: 400, sy: 700 },
  feed:    { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  press:   { z: 1.06, fx: 700, fy: 730, sx: 610, sy: 670 },
  clunk:   { z: 1.06, fx: 700, fy: 730, sx: 610, sy: 670 },
  project: { z: 1.08, fx: 860, fy: 730, sx: 640, sy: 680 },
  out:     { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  halve:   { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  stages:  { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  pyramid: { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  lock:    { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.feed;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return {
    z: lerp(prev.z, cur.z, k), fx: lerp(prev.fx, cur.fx, k), fy: lerp(prev.fy, cur.fy, k),
    sx: lerp(prev.sx, cur.sx, k), sy: lerp(prev.sy, cur.sy, k),
  };
}
function cam(ctx, c, shake = 0, t = 0) {
  const ox = shake ? Math.sin(t * 47.3) * shake : 0;
  const oy = shake ? Math.cos(t * 41.7) * shake * 0.7 : 0;
  ctx.translate(c.sx + ox, c.sy + oy);
  ctx.scale(c.z, c.z);
  ctx.translate(-c.fx, -c.fy);
}

// ── props ──
function tile(ctx, x, y, s, th, o = {}) {
  const { hi = CLAY_HI, top = CLAY, lo = CLAY_LO, alpha = 1, seed = 0 } = o;
  const d = th * D_F;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = lo;
  ctx.beginPath();
  ctx.moveTo(x + s, y); ctx.lineTo(x + s + d, y + d); ctx.lineTo(x + s + d, y + s + d); ctx.lineTo(x + s, y + s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mix(lo, '#000000', 0.15);
  ctx.beginPath();
  ctx.moveTo(x, y + s); ctx.lineTo(x + s, y + s); ctx.lineTo(x + s + d, y + s + d); ctx.lineTo(x + d, y + s + d);
  ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + s, y + s);
  g.addColorStop(0, hi); g.addColorStop(1, top);
  rr(ctx, x, y, s, s, Math.max(3, s * 0.09));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = withAlpha('#FFE3C0', 0.25);
  ctx.lineWidth = 2;
  ctx.stroke();
  const r = rng(1000 + seed * 77 + Math.round(x) * 3 + Math.round(y) * 7);
  ctx.fillStyle = 'rgba(60,30,15,0.18)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + r() * s, y + r() * s, 1.5 + r() * 2.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 2x2 group of tiles, or a single fused block when fuse > 0. Bottom anchored on beltY. */
function tileGroup(ctx, cx, beltY, s, gap, th, fuse, o = {}) {
  const gs = s * 2 + gap;
  const d = th * D_F;
  const topY = beltY - gs - d;
  const x0 = cx - gs / 2;
  if (fuse < 1) {
    const pos = [[0, 0], [s + gap, 0], [0, s + gap], [s + gap, s + gap]];
    pos.forEach(([dx, dy], i) => tile(ctx, x0 + dx, topY + dy, s, th, { ...o, alpha: (o.alpha ?? 1) * (1 - fuse), seed: i }));
  }
  if (fuse > 0) {
    tile(ctx, x0, topY, gs, th, { ...o, alpha: (o.alpha ?? 1) * fuse, seed: 9, hi: mix(CLAY_HI, '#FFD9A8', 0.4) });
    ctx.save();
    ctx.globalAlpha *= fuse * (o.alpha ?? 1);
    rr(ctx, x0 - 3, topY - 3, gs + 6, gs + 6, 10);
    ctx.strokeStyle = withAlpha(CREAM, 0.5);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  return { topY, gs, d };
}

function belt(ctx, t, y, x0, x1, dim = 1) {
  ctx.save();
  ctx.globalAlpha *= dim;
  const g = ctx.createLinearGradient(0, y, 0, y + 60);
  g.addColorStop(0, STEEL_LO);
  g.addColorStop(0.25, '#2E3742');
  g.addColorStop(1, '#1A2029');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y, x1 - x0, 60);
  ctx.fillStyle = withAlpha(STEEL_HI, 0.5);
  ctx.fillRect(x0, y, x1 - x0, 4);
  const off = (t * 150) % 56;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let x = x0 - 56 + off; x < x1; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, y + 14); ctx.lineTo(x + 26, y + 14); ctx.lineTo(x + 16, y + 46); ctx.lineTo(x - 10, y + 46);
    ctx.closePath(); ctx.fill();
  }
  for (let x = x0 + 40; x < x1; x += 130) {
    ctx.fillStyle = '#4A5464';
    ctx.beginPath(); ctx.arc(x, y + 30, 15, 0, TAU); ctx.fill();
    ctx.strokeStyle = withAlpha(STEEL_HI, 0.35);
    ctx.lineWidth = 3;
    const a = t * 3 + x;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 11, y + 30 + Math.sin(a) * 11);
    ctx.lineTo(x - Math.cos(a) * 11, y + 30 - Math.sin(a) * 11);
    ctx.stroke();
  }
  ctx.restore();
}

function pressMachine(ctx, plateBottom, flashA) {
  // columns
  [560, 800].forEach((x) => {
    const g = ctx.createLinearGradient(x, 0, x + 40, 0);
    g.addColorStop(0, STEEL_LO); g.addColorStop(0.5, STEEL); g.addColorStop(1, STEEL_LO);
    ctx.fillStyle = g;
    ctx.fillRect(x, 520, 40, 380);
    ctx.fillStyle = withAlpha(STEEL_HI, 0.25);
    ctx.fillRect(x + 6, 520, 6, 380);
  });
  // crossbeam
  const bg = ctx.createLinearGradient(0, 460, 0, 520);
  bg.addColorStop(0, STEEL_HI); bg.addColorStop(1, STEEL_LO);
  ctx.fillStyle = bg;
  rr(ctx, 530, 460, 340, 60, 10);
  ctx.fill();
  text(ctx, 'MERGING PRESS', 850, 503, { size: 36, weight: 700, family: 'mono', color: INK, align: 'right' });
  // cylinder
  const cg = ctx.createLinearGradient(675, 0, 765, 0);
  cg.addColorStop(0, STEEL_LO); cg.addColorStop(0.5, STEEL_HI); cg.addColorStop(1, STEEL_LO);
  ctx.fillStyle = cg;
  rr(ctx, 675, 520, 90, 80, 12);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(690, 540, 60, 8);
  // rod
  ctx.fillStyle = STEEL_HI;
  ctx.fillRect(PRESS_X - 13, 600, 26, Math.max(0, plateBottom - 34 - 600));
  // plate
  const pg = ctx.createLinearGradient(0, plateBottom - 34, 0, plateBottom);
  pg.addColorStop(0, STEEL_HI); pg.addColorStop(1, STEEL_LO);
  ctx.fillStyle = pg;
  rr(ctx, PRESS_X - 100, plateBottom - 34, 200, 34, 8);
  ctx.fill();
  ctx.save();
  rr(ctx, PRESS_X - 100, plateBottom - 34, 200, 34, 8);
  ctx.clip();
  ctx.strokeStyle = withAlpha(AMBER, 0.85);
  ctx.lineWidth = 10;
  for (let x = -60; x < 260; x += 34) {
    ctx.beginPath();
    ctx.moveTo(PRESS_X - 100 + x, plateBottom);
    ctx.lineTo(PRESS_X - 100 + x + 34, plateBottom - 34);
    ctx.stroke();
  }
  ctx.restore();
  if (flashA > 0) {
    ctx.save();
    ctx.globalAlpha *= flashA;
    const fg = ctx.createRadialGradient(PRESS_X, plateBottom, 10, PRESS_X, plateBottom, 260);
    fg.addColorStop(0, withAlpha(LAMP, 0.9));
    fg.addColorStop(1, withAlpha(LAMP, 0));
    ctx.fillStyle = fg;
    ctx.fillRect(PRESS_X - 280, plateBottom - 280, 560, 560);
    ctx.restore();
  }
}

/** Linear-layer doorway: the block drives through and gets projected to 2C. */
function linearGate(ctx, flashA) {
  [870, 1010].forEach((x) => {
    const g = ctx.createLinearGradient(x, 0, x + 20, 0);
    g.addColorStop(0, STEEL_LO); g.addColorStop(0.5, STEEL); g.addColorStop(1, STEEL_LO);
    ctx.fillStyle = g;
    ctx.fillRect(x, 650, 20, 250);
  });
  const bg = ctx.createLinearGradient(0, 616, 0, 656);
  bg.addColorStop(0, STEEL_HI); bg.addColorStop(1, STEEL_LO);
  ctx.fillStyle = bg;
  rr(ctx, 870, 616, 160, 40, 8);
  ctx.fill();
  text(ctx, 'LINEAR', GATE_X, 647, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center' });
  ctx.fillStyle = STEEL_LO;
  ctx.fillRect(870, 880, 160, 20);
  // scan curtain
  ctx.save();
  ctx.strokeStyle = withAlpha(AMBER, 0.22 + 0.5 * flashA);
  ctx.lineWidth = 3;
  for (let x = 894; x <= 1006; x += 14) {
    ctx.beginPath(); ctx.moveTo(x, 656); ctx.lineTo(x, 880); ctx.stroke();
  }
  ctx.restore();
  if (flashA > 0) {
    ctx.save();
    ctx.globalAlpha *= flashA;
    ctx.fillStyle = withAlpha(AMBER, 0.18);
    ctx.fillRect(890, 656, 120, 224);
    ctx.restore();
  }
}

function lamp(ctx, x, y, t) {
  const flick = 0.92 + 0.08 * Math.sin(t * 0.7 + x);
  ctx.save();
  ctx.globalAlpha *= flick;
  const cone = ctx.createLinearGradient(0, y, 0, BELT_Y);
  cone.addColorStop(0, withAlpha(LAMP, 0.14));
  cone.addColorStop(1, withAlpha(LAMP, 0));
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 16); ctx.lineTo(x + 26, y + 16);
  ctx.lineTo(x + 190, BELT_Y); ctx.lineTo(x - 190, BELT_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2A2018';
  ctx.beginPath();
  ctx.moveTo(x - 34, y); ctx.lineTo(x + 34, y); ctx.lineTo(x + 22, y + 18); ctx.lineTo(x - 22, y + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = withAlpha(LAMP, 0.95);
  ctx.beginPath(); ctx.arc(x, y + 20, 9, 0, TAU); ctx.fill();
  ctx.restore();
}

// ── screen-space HUD panels ──
function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(24,16,10,0.88)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL, 0.45);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]].forEach(([rx, ry]) => {
    ctx.fillStyle = withAlpha(STEEL_HI, 0.5);
    ctx.beginPath(); ctx.arc(rx, ry, 4, 0, TAU); ctx.fill();
  });
  ctx.restore();
}

function floorPlanInset(ctx, alpha, highlightP, mergedP) {
  if (alpha <= 0) return;
  panel(ctx, 64, 140, 336, 370, alpha);
  ctx.save();
  ctx.globalAlpha *= alpha;
  text(ctx, 'FLOOR PLAN', 88, 195, { size: 36, weight: 700, family: 'mono', color: CREAM });
  const cell = 24, gap = 3, gx = 88, gy = 225;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sh = CELL_SHADE[(r * 8 + c) % 64];
      ctx.fillStyle = mix(CLAY_LO, CLAY_HI, 0.25 + sh * 0.5);
      rr(ctx, gx + c * (cell + gap), gy + r * (cell + gap), cell, cell, 4);
      ctx.fill();
    }
  }
  const bx = gx + 4 * (cell + gap), by = gy + 2 * (cell + gap);
  if (highlightP > 0 && mergedP < 1) {
    ctx.strokeStyle = withAlpha(CREAM, 0.9 * highlightP * (1 - mergedP));
    ctx.lineWidth = 4;
    rr(ctx, bx - 4, by - 4, 2 * cell + gap + 8, 2 * cell + gap + 8, 8);
    ctx.stroke();
  }
  if (mergedP > 0) {
    ctx.globalAlpha *= mergedP;
    ctx.fillStyle = mix(CLAY_HI, '#FFD9A8', 0.4);
    rr(ctx, bx - 2, by - 2, 2 * cell + gap + 4, 2 * cell + gap + 4, 8);
    ctx.fill();
    ctx.strokeStyle = withAlpha(CREAM, 0.8);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  text(ctx, '8 x 8 TOKENS', 88, 492, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.85) });
  ctx.restore();
}

function channelGauge(ctx, alpha, v, label) {
  if (alpha <= 0) return;
  panel(ctx, 656, 130, 360, 230, alpha);
  ctx.save();
  ctx.globalAlpha *= alpha;
  text(ctx, 'CHANNEL DEPTH', 680, 178, { size: 36, weight: 700, family: 'mono', color: CREAM });
  text(ctx, label, 680, 252, { size: 60, weight: 800, family: 'display', color: AMBER });
  rr(ctx, 680, 278, 300, 36, 10);
  ctx.fillStyle = '#2A1D14';
  ctx.fill();
  const fw = Math.max(0, 300 * clamp(v / 4));
  if (fw > 2) {
    const g = ctx.createLinearGradient(680, 0, 980, 0);
    g.addColorStop(0, CLAY); g.addColorStop(1, AMBER);
    rr(ctx, 680, 278, fw, 36, 10);
    ctx.fillStyle = g;
    ctx.fill();
  }
  for (let k = 1; k <= 4; k++) {
    const x = 680 + (300 * k) / 4;
    ctx.strokeStyle = withAlpha(CREAM, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 278); ctx.lineTo(x, 314); ctx.stroke();
    text(ctx, k === 1 ? 'C' : `${k}C`, x, 350, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.8), align: 'center' });
  }
  ctx.restore();
}

// ── big floor-plan overlay (halve / stages beats) ──
function gridLevel(ctx, cx, cy, n, cell, alpha, scale, seedOff) {
  if (alpha <= 0.01) return;
  const gap = 8;
  const total = n * cell + (n - 1) * gap;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const sh = CELL_SHADE[(seedOff + r * n + c) % 64];
      const x = cx - total / 2 + c * (cell + gap);
      const y = cy - total / 2 + r * (cell + gap);
      const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
      g.addColorStop(0, mix(CLAY_HI, '#FFD9A8', sh * 0.5));
      g.addColorStop(1, mix(CLAY, CLAY_LO, sh * 0.6));
      rr(ctx, x, y, cell, cell, Math.max(6, cell * 0.07));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = withAlpha(CREAM, 0.18);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function floorOverlay(ctx, env, overlayA) {
  if (overlayA <= 0) return;
  const cue = (k, w) => env.cue(k, w);
  const p1 = easeInOut(clamp(cue('halve', 'halves') / 0.9));
  const p2 = easeInOut(clamp(cue('stages', 'repeat') / 0.8));
  const p3 = easeInOut(clamp(cue('stages', 'four') / 0.8));
  ctx.save();
  ctx.globalAlpha *= overlayA;
  ctx.fillStyle = 'rgba(8,5,3,0.85)';
  ctx.fillRect(0, 110, W, 1060);
  const cx = 540, cy = 650;
  const levels = [
    { n: 8, cell: 84, a: 1 - p1, p: p1, seed: 0 },
    { n: 4, cell: 168, a: p1 * (1 - p2), p: p2, seed: 17 },
    { n: 2, cell: 336, a: p2 * (1 - p3), p: p3, seed: 31 },
    { n: 1, cell: 672, a: p3, p: 1, seed: 47 },
  ];
  levels.forEach((L) => {
    const sc = L.a > 0.01 ? 0.92 + 0.08 * easeOutBack(clamp(L.p * 1.4)) : 1;
    gridLevel(ctx, cx, cy, L.n, L.cell, L.a, sc, L.seed);
  });
  [[p1], [p2], [p3]].forEach(([p]) => {
    if (p > 0.02 && p < 0.98) {
      ctx.strokeStyle = withAlpha(AMBER, (1 - p) * 0.5);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, lerp(120, 520, p), 0, TAU);
      ctx.stroke();
    }
  });
  text(ctx, 'FLOOR PLAN · TOKENS', cx, 180, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.85), align: 'center' });
  const res = [
    { s: '8 x 8', a: 1 - p1 }, { s: '4 x 4', a: p1 * (1 - p2) },
    { s: '2 x 2', a: p2 * (1 - p3) }, { s: '1 x 1', a: p3 },
  ];
  res.forEach((r) => {
    if (r.a > 0.01) text(ctx, r.s, cx, 264, { size: 64, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: r.a });
  });
  const stage = 1 + (p1 > 0.5 ? 1 : 0) + (p2 > 0.5 ? 1 : 0) + (p3 > 0.5 ? 1 : 0);
  text(ctx, `STAGE ${stage} / 4`, 1016, 238, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'right' });
  // the halving equation
  text(ctx, 'H x W', 430, 1052, { size: 44, weight: 700, family: 'mono', color: CREAM, align: 'right' });
  ctx.strokeStyle = withAlpha(CREAM, 0.9);
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(462, 1034); ctx.lineTo(556, 1034); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(536, 1018); ctx.lineTo(560, 1034); ctx.lineTo(536, 1050); ctx.stroke();
  text(ctx, 'H/2 x W/2', 590, 1052, { size: 44, weight: 700, family: 'mono', color: CREAM });
  text(ctx, 'C', 430, 1118, { size: 44, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.8), align: 'right' });
  ctx.strokeStyle = withAlpha(AMBER, 0.9);
  ctx.beginPath(); ctx.moveTo(462, 1100); ctx.lineTo(556, 1100); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(536, 1084); ctx.lineTo(560, 1100); ctx.lineTo(536, 1116); ctx.stroke();
  text(ctx, '2C', 590, 1118, { size: 44, weight: 800, family: 'mono', color: AMBER });
  ctx.restore();
}

// ── feature pyramid (pyramid / lock beats) ──
function pyramid(ctx, env, pyrA) {
  if (pyrA <= 0) return;
  const ph = env.phase('pyramid');
  const cue = (k, w) => env.cue(k, w);
  ctx.save();
  ctx.globalAlpha *= pyrA;
  ctx.fillStyle = 'rgba(8,5,3,0.78)';
  ctx.fillRect(0, 110, W, 1060);
  const cx = 360;
  const slabs = [
    { w: 560, y: 940, label: 'Stage 1 · 8 x 8', ch: 'C channels' },
    { w: 450, y: 790, label: 'Stage 2 · 4 x 4', ch: '2C channels' },
    { w: 340, y: 640, label: 'Stage 3 · 2 x 2', ch: '4C channels' },
    { w: 230, y: 490, label: 'Stage 4 · 1 x 1', ch: '8C channels' },
  ];
  slabs.forEach((s, i) => {
    const pi = easeOutBack(clamp((ph.p - i * 0.1) / 0.45));
    if (pi <= 0) return;
    const h = 80, d = 28;
    const x = cx - s.w / 2;
    const y = s.y + (1 - pi) * 70;
    ctx.save();
    ctx.globalAlpha *= clamp(pi * 1.6);
    const fg = ctx.createLinearGradient(0, y, 0, y + h);
    fg.addColorStop(0, CLAY_LO); fg.addColorStop(1, CLAY_DEEP);
    ctx.fillStyle = fg;
    rr(ctx, x, y, s.w, h, 10);
    ctx.fill();
    ctx.fillStyle = mix(CLAY_HI, '#FFD9A8', 0.35);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + d, y - d); ctx.lineTo(x + s.w + d, y - d); ctx.lineTo(x + s.w, y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = withAlpha(CREAM, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, s.label, 690, y + 36, { size: 38, weight: 700, family: 'display', color: CREAM });
    text(ctx, s.ch, 690, y + 76, { size: 36, weight: 700, family: 'mono', color: AMBER });
    ctx.restore();
  });
  const titleA = clamp(cue('pyramid', 'pyramid') / 0.4);
  text(ctx, 'FEATURE PYRAMID', 540, 395, { size: 54, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: titleA * pyrA });
  text(ctx, 'DETECTION + SEGMENTATION BACKBONE', 540, 450, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.85), align: 'center', alpha: titleA * pyrA });
  ctx.restore();
}

function vitInset(ctx, env, a) {
  if (a <= 0) return;
  const cue = (k, w) => env.cue(k, w);
  ctx.save();
  ctx.globalAlpha *= a;
  panel(ctx, 64, 140, 340, 185, a);
  text(ctx, 'V I T · ONE MAP', 88, 190, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.9) });
  ctx.fillStyle = STEEL_LO;
  rr(ctx, 88, 212, 240, 56, 8);
  ctx.fill();
  ctx.fillStyle = withAlpha(STEEL_HI, 0.5);
  ctx.beginPath();
  ctx.moveTo(88, 212); ctx.lineTo(104, 198); ctx.lineTo(344, 198); ctx.lineTo(328, 212);
  ctx.closePath(); ctx.fill();
  text(ctx, 'single resolution', 88, 308, { size: 36, weight: 700, family: 'display', color: withAlpha(CREAM, 0.7) });
  const xA = clamp(cue('lock', 'resolution') / 0.35);
  if (xA > 0) {
    ctx.strokeStyle = withAlpha('#FF4D6A', 0.95);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lerp(88, 148, xA), lerp(212, 268, xA)); ctx.lineTo(lerp(328, 268, xA), lerp(268, 212, xA));
    ctx.moveTo(lerp(328, 268, xA), lerp(212, 268, xA)); ctx.lineTo(lerp(88, 148, xA), lerp(268, 212, xA));
    ctx.stroke();
  }
  ctx.restore();
}

// ── scene ──
export default defineVideo({
  id: 140,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    const cue = (k, w) => env.cue(k, w);
    const L = (k) => env.phase(k).local;
    const P = (k) => env.phase(k).p;
    const beatStart = (k) => (env.beat(k) ? env.beat(k).start : 1e9);

    const feedStart = beatStart('feed');
    const halveStart = beatStart('halve');
    const pyrStart = beatStart('pyramid');
    const overlayA = clamp((t - halveStart) / 0.5) * (1 - clamp((t - pyrStart) / 0.5));
    const dimP = clamp((t - pyrStart) / 0.6);

    // background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BG_TOP);
    bg.addColorStop(0.55, '#120C07');
    bg.addColorStop(1, BG_BOT);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // ── hero group state ──
    const isHook = env.is('hook');
    const fuseHook = isHook ? easeOut(clamp(cue('hook', 'out') / 0.35)) : 0;
    const concatP = easeOut(clamp(cue('press', 'glues') / 0.45));
    let hx = 380;
    if (env.reached('feed')) hx = lerp(380, PRESS_X, easeInOut(clamp(P('feed') * 1.1)));
    if (env.reached('project')) hx = lerp(PRESS_X, 1000, easeInOut(P('project')));
    if (env.reached('out')) hx = lerp(1000, 1260, P('out'));
    const projP = env.reached('project') ? easeInOut(clamp((hx - 880) / 120)) : 0;
    const gap = isHook ? GAP0 * (1 - fuseHook) : GAP0 * (1 - concatP);
    const th = isHook ? TH_C + TH_C * easeOut(clamp(cue('hook', 'twice') / 0.4)) : TH_C + 3 * TH_C * concatP - 2 * TH_C * projP;
    const fuse = isHook ? fuseHook : concatP;
    const showHero = !env.reached('halve');

    // press plate
    const gs = TILE_S * 2 + gap;
    const blockTop = BELT_Y - gs - th * D_F;
    const downP = env.reached('press') ? easeIn(clamp(L('press') / (env.phase('press').dur * 0.5))) : 0;
    const upP = env.reached('clunk') ? easeInOut(clamp(L('clunk') / (env.phase('clunk').dur * 0.7))) : 0;
    const plateBottom = lerp(760, blockTop - 8, downP * (1 - upP));
    const contactCue = cue('press', 'glues');
    const flashA = contactCue > 0 ? clamp(1 - contactCue / 0.3) : 0;
    const gateFlash = env.reached('project') ? clamp(1 - Math.abs(hx - GATE_X) / 90) : 0;
    const clunkShake = env.is('clunk') ? 7 * clamp(1 - L('clunk') / 0.35) : 0;

    // ── world under camera ──
    const c = camAt(env);
    ctx.save();
    ctx.globalAlpha *= (1 - 0.85 * dimP) * (1 - 0.55 * overlayA);
    cam(ctx, c, flashA * 7 + clunkShake, t);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    for (let y = 130; y < 560; y += 90) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    lamp(ctx, 280, 170, t);
    lamp(ctx, 800, 170, t);
    // background conveyor (parallax depth), fades in after the hook
    const bgA = clamp((t - feedStart) / 0.6);
    if (bgA > 0) {
      belt(ctx, t * 0.6, 560, -40, W + 40, 0.6 * bgA);
      [120, 560, 960].forEach((x) => {
        ctx.fillStyle = withAlpha('#232B35', 0.8 * bgA);
        ctx.fillRect(x, 620, 26, 90);
      });
    }
    // floor
    const fg = ctx.createLinearGradient(0, 900, 0, H + 400);
    fg.addColorStop(0, '#0D0805');
    fg.addColorStop(1, '#050302');
    ctx.fillStyle = fg;
    ctx.fillRect(-400, 900, W + 800, H + 800);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(PRESS_X, 905, 260, 26, 0, 0, TAU);
    ctx.fill();
    // main belt + legs
    belt(ctx, t, BELT_Y, -40, W + 40, 1);
    [200, 780].forEach((x) => {
      ctx.fillStyle = '#232B35';
      ctx.beginPath();
      ctx.moveTo(x, 900); ctx.lineTo(x + 60, 900); ctx.lineTo(x + 80, 1010); ctx.lineTo(x - 20, 1010);
      ctx.closePath(); ctx.fill();
    });
    // hero group
    if (showHero) tileGroup(ctx, hx, BELT_Y, TILE_S, gap, th, fuse, {});
    // press + linear doorway
    pressMachine(ctx, plateBottom, flashA);
    linearGate(ctx, gateFlash);
    // steam puffs at contact
    if (contactCue > 0 && contactCue < 1.6) {
      const r = rng(140);
      for (let i = 0; i < 10; i++) {
        const a = r() * TAU;
        const sp = 60 + r() * 90;
        const age = contactCue - i * 0.05;
        if (age <= 0) continue;
        const px = PRESS_X + Math.cos(a) * age * sp;
        const py = blockTop - 10 - age * 150 - i * 3;
        ctx.fillStyle = withAlpha(CREAM, clamp(1 - age / 1.3) * 0.28);
        ctx.beginPath();
        ctx.arc(px, py, 8 + age * 34, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // ── screen-space floor dressing (keeps the lower frame alive but dark) ──
    const poolG = ctx.createRadialGradient(540, 1090, 40, 540, 1090, 460);
    poolG.addColorStop(0, withAlpha(LAMP, 0.07));
    poolG.addColorStop(1, withAlpha(LAMP, 0));
    ctx.fillStyle = poolG;
    ctx.fillRect(0, 950, W, 320);
    const dimTile = { hi: '#4A2E1C', top: '#3A2416', lo: '#241509' };
    tile(ctx, 60, 1040, 84, 22, { ...dimTile, seed: 21, alpha: 0.9 });
    tile(ctx, 78, 962, 84, 22, { ...dimTile, seed: 22, alpha: 0.9 });
    tile(ctx, 936, 1040, 84, 22, { ...dimTile, seed: 23, alpha: 0.9 });
    tile(ctx, 918, 962, 84, 22, { ...dimTile, seed: 24, alpha: 0.9 });

    // ── screen-space HUD ──
    const projectStart = beatStart('project');
    const panelA = clamp((t - feedStart) / 0.5) * (1 - clamp((t - halveStart) / 0.4));
    const insetA = panelA * (1 - clamp((t - projectStart) / 0.4));
    const gaugeV = 1 + 3 * concatP - 2 * projP;
    const gaugeLabel = concatP < 0.5 ? 'C' : projP < 0.5 ? '4C' : '2C';
    floorPlanInset(ctx, insetA, env.reached('press') ? 1 : 0, concatP);
    channelGauge(ctx, panelA, gaugeV, gaugeLabel);

    // hook tags + spotlight
    if (isHook) {
      const a1 = clamp(cue('hook', 'four') / 0.3);
      const a2 = clamp(cue('hook', 'one') / 0.3);
      const sg = ctx.createRadialGradient(400, 780, 60, 400, 780, 420);
      sg.addColorStop(0, withAlpha(LAMP, 0.10));
      sg.addColorStop(1, withAlpha(LAMP, 0));
      ctx.fillStyle = sg;
      ctx.fillRect(0, 400, 840, 760);
      text(ctx, '4 TILES IN', 260, 600, { size: 40, weight: 700, family: 'mono', color: CREAM, align: 'right', alpha: a1 });
      text(ctx, '1 TILE OUT', 540, 600, { size: 40, weight: 700, family: 'mono', color: AMBER, alpha: a2 });
      ctx.strokeStyle = withAlpha(CREAM, 0.7 * a1);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(272, 614); ctx.lineTo(312, 664); ctx.stroke();
      ctx.strokeStyle = withAlpha(AMBER, 0.8 * a2);
      ctx.beginPath(); ctx.moveTo(528, 614); ctx.lineTo(488, 664); ctx.stroke();
    }

    // big floor-plan overlay
    floorOverlay(ctx, env, overlayA);

    // pyramid + lock extras
    const pyrA = clamp((t - pyrStart) / 0.5);
    pyramid(ctx, env, pyrA);
    if (env.reached('lock')) {
      vitInset(ctx, env, clamp(L('lock') / 0.4));
      const lineA = clamp(cue('lock', 'pyramid') / 0.4);
      text(ctx, 'SWIN HANDS YOU A PYRAMID', 540, 1105, { size: 44, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: lineA });
    }

    // calm dark gradient over the caption + meta bands
    const calm = ctx.createLinearGradient(0, 1150, 0, 1420);
    calm.addColorStop(0, 'rgba(5,3,2,0)');
    calm.addColorStop(1, 'rgba(5,3,2,0.92)');
    ctx.fillStyle = calm;
    ctx.fillRect(0, 1150, W, H - 1150);

    // dust motes (lofi air)
    const r = rng(140);
    for (let i = 0; i < 36; i++) {
      const x0 = r() * W;
      const y0 = r() * 1000;
      const sp = 8 + r() * 18;
      const ph = r() * TAU;
      const y = 120 + ((y0 - t * sp) % 1000 + 1000) % 1000;
      const x = x0 + Math.sin(t * 0.5 + ph) * 26;
      ctx.fillStyle = withAlpha(LAMP, 0.05 + 0.07 * (0.5 + 0.5 * Math.sin(t * 0.9 + ph)));
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + r() * 2, 0, TAU);
      ctx.fill();
    }

    vignette(ctx, 0.55);
    grain(ctx, t, 0.05);
  },
});
