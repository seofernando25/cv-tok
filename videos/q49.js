// Q49 · "Collapse-proof tier list" — format: tier-list.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, camera, grain, vignette, transition, rr, text, label, particles, bigType, rng, spotlight,
} from '../lib/kit.js';

const CX = W / 2;
const AMB = NEON.amber;
const TIERS = [
  ['S', '#FF5C6C'], ['A', '#FFA24D'], ['B', '#FFD84D'], ['C', '#8CE15B'], ['F', '#4DA8FF'],
];
const RY = 250, RH = 160, RG = 8;
const rowY = (i) => RY + i * (RH + RG);

const ITEMS = [
  { key: 'neg', name: 'BIG-BATCH NEGATIVES', sub: 'SimCLR · MoCo', tier: 2, slot: 0, col: '#FFD84D', icon: 'neg' },
  { key: 'pred', name: 'BYOL PREDICTOR', sub: 'extra network', tier: 2, slot: 1, col: '#FFD84D', icon: 'pred' },
  { key: 'labels', name: 'IMAGENET LABELS', sub: 'supervised', tier: 4, slot: 0, col: '#4DA8FF', icon: 'labels' },
  { key: 'mae', name: 'MASKED PIXELS', sub: 'MAE', tier: 3, slot: 0, col: '#8CE15B', icon: 'mae' },
  { key: 'ema', name: 'EMA TEACHER', sub: 'slow average', tier: 1, slot: 0, col: '#FFA24D', icon: 'ema' },
  { key: 'center', name: 'CENTERING', sub: 'subtract running mean', tier: 0, slot: 0, col: '#FF5C6C', icon: 'center' },
  { key: 'sharpen', name: 'SHARPENING', sub: 'low temperature', tier: 0, slot: 1, col: '#FF5C6C', icon: 'sharpen' },
];
const SLOT = (it) => ({ x: 232 + it.slot * 300, y: rowY(it.tier) + 18, w: 280, h: RH - 36 });

// ── icons: drawn in a box (x,y,w,h) ─────────────────────────────────────────
function icon(ctx, kind, x, y, w, h, col, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(2, w * 0.012);
  const u = w / 400;
  if (kind === 'neg') {
    for (let i = 0; i < 6; i++) { const px = 40 + (i % 3) * 110, py = 40 + Math.floor(i / 3) * 140; rr(ctx, px * u, py * u, 70 * u, 70 * u, 10 * u); ctx.globalAlpha = 0.9; ctx.stroke(); }
    ctx.lineWidth = 8 * u; ctx.beginPath(); ctx.moveTo(150 * u, 75 * u); ctx.lineTo(260 * u, 75 * u); ctx.stroke();
    ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.moveTo(75 * u, 110 * u); ctx.lineTo(75 * u, 180 * u); ctx.stroke(); ctx.setLineDash([]);
  } else if (kind === 'pred') {
    rr(ctx, 20 * u, 90 * u, 90 * u, 90 * u, 14 * u); ctx.stroke();
    rr(ctx, 155 * u, 90 * u, 90 * u, 90 * u, 14 * u); ctx.fillStyle = col + '55'; ctx.fill(); ctx.stroke();
    rr(ctx, 290 * u, 90 * u, 90 * u, 90 * u, 14 * u); ctx.stroke();
    ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(110 * u, 135 * u); ctx.lineTo(155 * u, 135 * u); ctx.moveTo(245 * u, 135 * u); ctx.lineTo(290 * u, 135 * u); ctx.stroke();
    text(ctx, 'g', 200 * u, 150 * u, { size: 80 * u, weight: 800, color: col, align: 'center' });
  } else if (kind === 'labels') {
    rr(ctx, 90 * u, 60 * u, 220 * u, 130 * u, 18 * u); ctx.stroke();
    text(ctx, 'cat', 200 * u, 150 * u, { size: 80 * u, weight: 800, family: 'mono', color: col, align: 'center' });
    ctx.beginPath(); ctx.arc(120 * u, 90 * u, 10 * u, 0, 7); ctx.fill();
  } else if (kind === 'mae') {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const masked = ((r * 7 + c * 3) % 4) !== 0;
      rr(ctx, (40 + c * 52) * u, (30 + r * 52) * u, 46 * u, 46 * u, 6 * u);
      ctx.fillStyle = masked ? 'rgba(255,255,255,0.12)' : col; ctx.fill();
    }
  } else if (kind === 'ema') {
    ctx.beginPath(); for (let i = 0; i <= 40; i++) { const px = 30 + i * 8.5, py = 130 + Math.sin(i * 0.5) * 46 + Math.sin(i * 1.7) * 14; i ? ctx.lineTo(px * u, py * u) : ctx.moveTo(px * u, py * u); } ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.lineWidth = 8 * u; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const px = 30 + i * 8.5, py = 130 + Math.sin((i - 5) * 0.5) * 24; i ? ctx.lineTo(px * u, py * u) : ctx.moveTo(px * u, py * u); } ctx.stroke();
  } else if (kind === 'center') {
    const hs = [90, 150, 70, 120, 60, 100];
    hs.forEach((hh, i) => { ctx.fillStyle = i === 1 ? col : col + '66'; ctx.fillRect((40 + i * 55) * u, (200 - hh) * u, 40 * u, hh * u); });
    ctx.setLineDash([14, 8]); ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(20 * u, 115 * u); ctx.lineTo(380 * u, 115 * u); ctx.stroke(); ctx.setLineDash([]);
  } else if (kind === 'sharpen') {
    const hs = [40, 55, 160, 50, 38, 44];
    hs.forEach((hh, i) => { ctx.fillStyle = i === 2 ? col : col + '66'; ctx.fillRect((40 + i * 55) * u, (200 - hh) * u, 40 * u, hh * u); });
  }
  ctx.restore();
}

function chip(ctx, it, x, y, w, h, alpha = 1, t = 0) {
  ctx.save(); ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#17131F'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = it.col; ctx.stroke();
  const small = h < 160;
  icon(ctx, it.icon, x + 8, y + (small ? 8 : 18), small ? 110 : w * 0.8, h * 0.7, it.col, t);
  if (small) {
    text(ctx, it.name, x + 132, y + 58, { size: 24, weight: 800, color: DARK.ink, maxWidth: w - 140 });
    text(ctx, it.sub, x + 132, y + 92, { size: 20, weight: 600, family: 'mono', color: it.col, maxWidth: w - 140 });
  }
  ctx.restore();
}

// ── board ────────────────────────────────────────────────────────────────────

function board(ctx, t, env, { dim = 1, focusRow = -1 } = {}) {
  const idxNow = env.beatIndex;
  TIERS.forEach(([l, c], i) => {
    const y = rowY(i);
    ctx.save(); ctx.globalAlpha = dim;
    rr(ctx, 40, y, W - 80, RH, 20); ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
    if (focusRow === i) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); }
    rr(ctx, 40, y, 160, RH, 20); ctx.fillStyle = c; ctx.fill();
    text(ctx, l, 120, y + RH / 2 + 4, { size: 120, weight: 800, color: '#14101C', align: 'center', baseline: 'middle' });
    ctx.restore();
  });
  // placed items
  for (const it of ITEMS) {
    const b = env.beat(it.key);
    if (!b) continue;
    const land = env.cue(it.key, 'tier');
    const landedPast = env.beatIndex > b.index;
    const s = SLOT(it);
    if (landedPast) { ctx.save(); ctx.globalAlpha = dim; chip(ctx, it, s.x, s.y, s.w, s.h, 1, t); ctx.restore(); continue; }
    if (env.beatIndex === b.index) {
      const p = clamp((land + 0.4) / 0.6);
      if (p > 0) {
        const k = easeOutBack(p, 1.2);
        const sx = lerp(CX - 270, s.x, easeInOut(p)), sy = lerp(520, s.y, easeInOut(p));
        const sw = lerp(540, s.w, easeInOut(p)), sh = lerp(420, s.h, easeInOut(p));
        // use a big card until p grows
        chipBig(ctx, it, sx, sy, sw, sh, p, t);
      }
    }
  }
}

function chipBig(ctx, it, x, y, w, h, p, t) {
  // interpolate between big card and row chip
  ctx.save();
  rr(ctx, x, y, w, h, lerp(30, 18, p));
  ctx.fillStyle = '#17131F'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = it.col; ctx.stroke();
  const small = p > 0.55;
  if (small) {
    icon(ctx, it.icon, x + 8, y + 8, 110, h * 0.7, it.col, t);
    text(ctx, it.name, x + 132, y + 58, { size: 24, weight: 800, color: DARK.ink, maxWidth: w - 140 });
    text(ctx, it.sub, x + 132, y + 92, { size: 20, weight: 600, family: 'mono', color: it.col, maxWidth: w - 140 });
  } else {
    icon(ctx, it.icon, x + w * 0.1, y + 30, w * 0.8, h * 0.6, it.col, t);
  }
  ctx.restore();
}

/** Beats that present a candidate: a big hero card first, then the board with the chip landing. */
function candidate(key) {
  const it = ITEMS.find((i) => i.key === key);
  return (ctx, t, env) => {
    const ph = env.phase(key);
    const land = env.cue(key, 'tier');
    const landP = clamp((land + 0.4) / 0.6);
    const hero = clamp(1 - landP * 1.6);
    // board dims while the hero card is up
    ctx.save();
    camera(ctx, { zoom: lerp(1, 1 + 0.0, landP), t });
    board(ctx, t, env, { dim: lerp(0.18, 1, easeOut(landP)), focusRow: landP > 0.8 ? it.tier : -1 });
    ctx.restore();
    if (hero > 0) {
      const k = easeOutBack(clamp(ph.local / 0.45));
      ctx.save();
      ctx.globalAlpha = hero;
      ctx.translate(CX, 560); ctx.scale(k, k); ctx.translate(-CX, -560);
      label(ctx, 'next candidate', CX, 300, { align: 'center', color: AMB, size: 32 });
      chipBigStatic(ctx, it, t);
      ctx.restore();
    }
    // tier stamp when it lands
    if (land > 0.2 && land < 1.5) {
      const [l, c] = TIERS[it.tier];
      const k = easeOutBack(clamp((land - 0.2) / 0.3));
      ctx.save(); ctx.globalAlpha = 1 - clamp((land - 1.1) / 0.4);
      ctx.translate(CX, 1050); ctx.scale(k, k);
      text(ctx, `${l} TIER`, 0, 0, { size: 120, weight: 800, color: c, align: 'center', baseline: 'middle', stroke: '#000', strokeWidth: 10 });
      ctx.restore();
    }
  };
}

function chipBigStatic(ctx, it, t) {
  const x = CX - 360, y = 360, w = 720, h = 560;
  rr(ctx, x, y, w, h, 36);
  ctx.fillStyle = '#17131F'; ctx.fill();
  glow(ctx, it.col, 30, () => { ctx.lineWidth = 6; ctx.strokeStyle = it.col; ctx.stroke(); });
  icon(ctx, it.icon, x + 80, y + 50, 560, 330, it.col, t);
  text(ctx, it.name, CX, y + h - 110, { size: 58, weight: 800, color: DARK.ink, align: 'center', maxWidth: 660 });
  text(ctx, it.sub, CX, y + h - 50, { size: 34, weight: 700, family: 'mono', color: it.col, align: 'center' });
}

// ── special beats ────────────────────────────────────────────────────────────

function hook(ctx, t, env) {
  const ph = env.phase('hook');
  // empty tier board slams in row by row
  ctx.save();
  camera(ctx, { zoom: lerp(1.15, 1, easeOut(clamp(ph.local / 1.4))), t });
  TIERS.forEach(([l, c], i) => {
    const k = easeOutBack(clamp((ph.local - i * 0.12) / 0.4));
    ctx.save(); ctx.translate(0, (1 - k) * 80); ctx.globalAlpha = clamp(k);
    const y = rowY(i);
    rr(ctx, 40, y, W - 80, RH, 20); ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
    rr(ctx, 40, y, 160, RH, 20); ctx.fillStyle = c; ctx.fill();
    text(ctx, l, 120, y + RH / 2 + 4, { size: 120, weight: 800, color: '#14101C', align: 'center', baseline: 'middle' });
    ctx.restore();
  });
  ctx.restore();
  const k = easeOutBack(clamp((ph.local - 0.3) / 0.5));
  ctx.save(); ctx.translate(CX + 70, 640); ctx.scale(k, k);
  rr(ctx, -430, -150, 860, 300, 28); ctx.fillStyle = 'rgba(8,6,12,0.92)'; ctx.fill(); ctx.strokeStyle = AMB; ctx.lineWidth = 5; ctx.stroke();
  text(ctx, 'COLLAPSE-PROOF', 0, -30, { size: 92, weight: 800, color: DARK.ink, align: 'center', baseline: 'middle', maxWidth: 800 });
  text(ctx, 'TIER LIST', 0, 80, { size: 108, weight: 800, color: AMB, align: 'center', baseline: 'middle' });
  ctx.restore();
}

function rules(ctx, t, env) {
  const ph = env.phase('rules');
  // collapse: a grid of images all mapping to the same dot
  const r = rng(3);
  const n = 18;
  const col = clamp(env.cue('rules', 'same') / 0.9 + 0.0);
  const cx = CX, cy = 760;
  label(ctx, 'collapse', CX, 260, { align: 'center', color: '#FF5C6C', size: 36 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, R = 380;
    const x0 = cx + Math.cos(a) * R, y0 = cy + Math.sin(a) * R * 0.78;
    const k = easeOut(clamp(ph.local / 0.5 - i * 0.02));
    const x = lerp(x0, cx, easeInOut(col)), y = lerp(y0, cy, easeInOut(col));
    ctx.save(); ctx.globalAlpha = k;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 * (1 - col)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(cx, cy); ctx.stroke();
    rr(ctx, x - 34, y - 34, 68, 68, 12); ctx.fillStyle = `hsl(${i * 20},70%,${48 - col * 10}%)`; ctx.fill();
    ctx.restore();
  }
  glow(ctx, '#FF5C6C', 40, () => { ctx.fillStyle = '#FF5C6C'; ctx.beginPath(); ctx.arc(cx, cy, 36 + 20 * col, 0, 7); ctx.fill(); });
  const nb = env.cue('rules', 'negative');
  const np = env.cue('rules', 'predictor');
  [['NO NEGATIVE PAIRS', nb, 1090], ['NO EXTRA PREDICTOR', np, 1090]].forEach(([s, c, y], i) => {
    if (c < 0) return;
    const k = easeOutBack(clamp(c / 0.35));
    ctx.save(); ctx.translate(i ? 760 : 320, y); ctx.scale(k, k);
    rr(ctx, -250, -34, 500, 68, 16); ctx.fillStyle = '#17131F'; ctx.fill(); ctx.strokeStyle = '#FF5C6C'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, s, 0, 2, { size: 30, weight: 800, family: 'mono', color: DARK.ink, align: 'center', baseline: 'middle' });
    ctx.restore();
  });
}

function bars(ctx, x, y, w, h, vals, col, hl = -1) {
  const n = vals.length, bw = w / n;
  vals.forEach((v, i) => { ctx.fillStyle = i === hl ? col : col + '77'; ctx.fillRect(x + i * bw + 4, y + h - v * h, bw - 8, v * h); });
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
}

function take(ctx, t, env) {
  const ph = env.phase('take');
  // controversial sticker
  const k = easeOutBack(clamp(ph.local / 0.4));
  ctx.save(); ctx.translate(CX, 270); ctx.rotate(-0.06); ctx.scale(k, k);
  rr(ctx, -330, -60, 660, 120, 20); ctx.fillStyle = '#FF2D55'; ctx.fill();
  text(ctx, 'CONTROVERSIAL TAKE', 0, 4, { size: 62, weight: 800, color: '#fff', align: 'center', baseline: 'middle', maxWidth: 620 });
  ctx.restore();
  const panels = [
    { cue: 'centering', title: 'CENTERING ALONE', vals: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5], hl: -1, col: '#FF5C6C', note: 'flat · uniform', y: 400 },
    { cue: 'sharpening', title: 'SHARPENING ALONE', vals: [0.06, 0.06, 0.95, 0.05, 0.05, 0.06], hl: 2, col: '#FFA24D', note: 'one winner', y: 640 },
    { cue: 'together', title: 'TOGETHER', vals: [0.15, 0.42, 0.9, 0.35, 0.18, 0.5], hl: 2, col: '#8CE15B', note: 'informative', y: 880 },
  ];
  panels.forEach((p) => {
    const c = env.cue('take', p.cue);
    const a = easeOut(clamp(c / 0.4));
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * -80, 0);
    rr(ctx, 70, p.y, W - 140, 205, 24); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill(); ctx.strokeStyle = p.col; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, p.title, 100, p.y + 52, { size: 36, weight: 800, color: p.col });
    text(ctx, p.note, 100, p.y + 100, { size: 30, weight: 700, family: 'mono', color: DARK.dim });
    const g = easeOut(clamp(c / 0.7));
    bars(ctx, 520, p.y + 25, 440, 160, p.vals.map((v) => v * g), p.col, p.hl);
    ctx.restore();
  });
}

function lock(ctx, t, env) {
  const ph = env.phase('lock');
  particles(ctx, t, { n: 40, colour: '#FF5C6C', alpha: 0.5, speed: 30, size: 4 });
  ctx.save();
  camera(ctx, { zoom: lerp(1.08, 1, easeOut(clamp(ph.local / 1.2))), t });
  rr(ctx, 40, 230, W - 80, RH, 20); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
  rr(ctx, 40, 230, 160, RH, 20); ctx.fillStyle = '#FF5C6C'; ctx.fill();
  text(ctx, 'S', 120, 230 + RH / 2 + 4, { size: 120, weight: 800, color: '#14101C', align: 'center', baseline: 'middle' });
  [ITEMS[5], ITEMS[6]].forEach((it, i) => chip(ctx, it, 232 + i * 300, 248, 280, RH - 36, 1, t));
  const a = env.cue('lock', 'centering'), b = env.cue('lock', 'sharpening');
  const kA = clamp(a / 0.5 + 0.4), kB = clamp(b / 0.5);
  bigType(ctx, 'CENTERING', CX, 560, { size: 120, p: kA, glowColor: '#FF5C6C', mode: 'scale' });
  bigType(ctx, 'STOPS THE WINNER.', CX, 700, { size: 92, p: kA, color: DARK.ink });
  if (b > -0.5) {
    bigType(ctx, 'SHARPENING', CX, 900, { size: 120, p: kB + 0.3, glowColor: AMB, mode: 'scale', color: AMB });
    bigType(ctx, 'STOPS THE BLUR.', CX, 1040, { size: 92, p: kB + 0.1, color: DARK.ink });
  }
  ctx.restore();
}

const SHOTS = {
  hook, rules, take, lock,
  neg: candidate('neg'), pred: candidate('pred'), labels: candidate('labels'), mae: candidate('mae'),
  ema: candidate('ema'), center: candidate('center'), sharpen: candidate('sharpen'),
};

export default defineVideo({
  id: 49,
  accent: 'amber',
  backdrop: { style: 'dots', glow: 0.8, glowAt: [W * 0.5, H * 0.25] },
  draw(ctx, t, env) {
    (SHOTS[env.key] || lock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: AMB });
    vignette(ctx, 0.55);
    grain(ctx, t, 0.05);
  },
});
