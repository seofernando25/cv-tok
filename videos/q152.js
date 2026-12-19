// Q152 · "Average, Don't Flatten" — global-avg-pool.
// A bright minimalist factory floor (white + steel, one coral accent) that fades to dark
// below the action zone. The maths really runs: a 7x7 feature map is really summed cell by
// cell and divided by 49; the dense web really has 25,088 x 4,096 = 102,760,448 wires;
// the parameter counter really rolls 102,760,448 -> 0; the softmax bar really computes
// softmax over the per-map averages.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, commas,
  rr, text, dot, polyline, bigType, grain, vignette, withAlpha,
} from '../lib/kit.js';

const MONO = 'Menlo, Consolas, "Courier New", monospace';
const UI = 'Helvetica, Arial, sans-serif';
const INK = '#16181C';
const INK_SOFT = '#3A4048';
const PAPER = '#F4F1EA';
const CORAL = '#FF7A45';
const CORAL_HI = '#FFB59A';
const STEEL = '#8A929B';
const STEEL_D = '#4A5158';

// ── real data ──
function makeMap(seed) {
  const r = rng(seed);
  const v = [];
  for (let i = 0; i < 49; i++) v.push(Math.floor(r() * 10));
  return v;
}
const MAP = makeMap(152);
const PS = [0];
for (let i = 0; i < 49; i++) PS.push(PS[i] + MAP[i]);
const MAP_SUM = PS[49];
const MAP_MEAN = MAP_SUM / 49;
const CHIP_MAPS = [201, 202, 203, 204, 205].map((s) => {
  const m = makeMap(s);
  const sum = m.reduce((a, b) => a + b, 0);
  return { v: m, mean: sum / 49 };
});
const CHIP_EXPS = CHIP_MAPS.map((c) => Math.exp(c.mean));
const CHIP_SUMEXP = CHIP_EXPS.reduce((a, b) => a + b, 0);
const SOFTMAX = CHIP_EXPS.map((e) => e / CHIP_SUMEXP);
const CLASS_SCORES = [301, 302, 303].map((s) => {
  const m = makeMap(s);
  return m.reduce((a, b) => a + b, 0) / 49;
});
const FLAT_FEATURES = 7 * 7 * 512; // 25,088
const DENSE_UNITS = 4096;
const TOTAL_PARAMS = FLAT_FEATURES * DENSE_UNITS; // 102,760,448

// ── geometry ──
const MX = 120, MY = 480, CELL = 56; // main map
const BELT = { x: 80, y: 880, w: 920, h: 60 };
const SX = 580, SW = 60; // flattened strip
const UX = 870; // units column
const PANEL = { x: 580, y: 480, w: 420, h: 380 };

// visibility of a beat-range group with soft crossfades
function groupAlpha(env, keys) {
  const idx = env.beatIndex;
  const idxs = keys.map((k) => env.beats.findIndex((b) => b.key === k));
  const first = Math.min(...idxs), last = Math.max(...idxs);
  if (idx >= first && idx <= last) {
    if (idx === first) return easeOut(clamp(env.phase(env.current.key).local / 0.35));
    return 1;
  }
  if (idx === last + 1) return 1 - easeOut(clamp(env.phase(env.current.key).local / 0.3));
  return 0;
}

function drawMap(ctx, x, y, cell, values, { alpha = 1, consumed = -1, current = -1, t = 0, dissolve = null, ink = INK } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 0; i < 49; i++) {
    const r = Math.floor(i / 7), c = i % 7;
    const cx = x + c * cell, cy = y + r * cell;
    let a = 1;
    if (dissolve != null) a = 1 - clamp((dissolve - i) / 6);
    if (a <= 0.02) continue;
    const isCur = i === current;
    const isDone = i < consumed;
    ctx.globalAlpha = alpha * a;
    rr(ctx, cx + 2, cy + 2, cell - 4, cell - 4, 8);
    ctx.fillStyle = isCur ? withAlpha(CORAL, 0.9) : isDone ? 'rgba(22,24,28,0.10)' : 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.strokeStyle = isCur ? CORAL : withAlpha(STEEL_D, 0.35);
    ctx.lineWidth = isCur ? 4 : 2;
    ctx.stroke();
    if (cell >= 40) {
      text(ctx, String(values[i]), cx + cell / 2, cy + cell / 2 + cell * 0.17, {
        size: Math.max(36, Math.round(cell * 0.52)), family: MONO, weight: 700,
        color: isCur ? '#FFFFFF' : isDone ? withAlpha(ink, 0.35) : ink, align: 'center',
      });
    } else {
      // mini map: shade by value
      ctx.fillStyle = withAlpha(CORAL, 0.12 + 0.5 * (values[i] / 9));
      rr(ctx, cx + 3, cy + 3, cell - 6, cell - 6, 3);
      ctx.fill();
    }
  }
  ctx.restore();
}

function belt(ctx, t, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // rollers
  for (let x = BELT.x + 40; x < BELT.x + BELT.w; x += 110) {
    ctx.beginPath();
    ctx.arc(x, BELT.y + BELT.h + 18, 15, 0, Math.PI * 2);
    ctx.fillStyle = STEEL_D;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, BELT.y + BELT.h + 18, 6, 0, Math.PI * 2);
    ctx.fillStyle = STEEL;
    ctx.fill();
  }
  // belt body
  rr(ctx, BELT.x, BELT.y, BELT.w, BELT.h, 12);
  const g = ctx.createLinearGradient(0, BELT.y, 0, BELT.y + BELT.h);
  g.addColorStop(0, '#9AA3AD');
  g.addColorStop(1, '#6E767E');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_D, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // moving chevrons
  ctx.save();
  rr(ctx, BELT.x, BELT.y, BELT.w, BELT.h, 12);
  ctx.clip();
  ctx.strokeStyle = 'rgba(22,24,28,0.28)';
  ctx.lineWidth = 7;
  const off = (t * 90) % 80;
  for (let x = BELT.x - 80 + off; x < BELT.x + BELT.w + 80; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, BELT.y + 12);
    ctx.lineTo(x + 26, BELT.y + BELT.h / 2);
    ctx.lineTo(x, BELT.y + BELT.h - 12);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function counter(ctx, env) {
  const k = env.key;
  let value = TOTAL_PARAMS, alpha = 1, label = 'PARAMETERS IN ONE DENSE LAYER', sub = 'VGG-16 first fully connected layer';
  let y = 300, scale = 1;
  if (k === 'hook') {
    scale = 0.6 + 0.4 * easeOutBack(clamp(env.phase('hook').local / 0.5));
  } else if (k === 'flatten') {
    alpha = 0.3; sub = '25,088 features after flatten';
  } else if (k === 'dense') {
    alpha = 0.3; sub = 'every feature wired to 4,096 units';
  } else if (k === 'count') {
    const p = easeOut(clamp(env.phase('count').local / (env.phase('count').dur * 0.7)));
    value = Math.round(TOTAL_PARAMS * p);
    label = 'PARAMETERS';
    sub = '25,088 x 4,096';
  } else if (k === 'gap') {
    alpha = 0.3; sub = 'average each map instead';
  } else if (k === 'countdown') {
    const ph = env.phase('countdown');
    const p = easeInOut(clamp(ph.local / (ph.dur * 0.85)));
    value = Math.round(TOTAL_PARAMS * (1 - p));
    label = 'PARAMETERS AFTER GAP';
    sub = 'rolling back...';
    y = lerp(300, 640, easeOut(clamp(ph.local / 0.4)));
    scale = lerp(1, 1.3, easeOut(clamp(ph.local / 0.4)));
  } else if (k === 'zero') {
    value = 0; label = 'TRAINABLE PARAMETERS'; sub = 'one number per channel, then softmax';
    const back = easeOut(clamp(env.phase('zero').local / 0.35));
    y = lerp(640, 300, back);
    scale = lerp(1.3, 1, back);
  } else if (k === 'tradeoff') {
    value = 0; alpha = 0.55; label = 'TRAINABLE PARAMETERS'; sub = 'spatial info lost';
  } else if (k === 'end') {
    value = 0; alpha = 0.85; label = 'TRAINABLE PARAMETERS'; sub = 'GoogLeNet + modern backbones';
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(540, y);
  ctx.scale(scale, scale);
  text(ctx, label, 0, -95, { size: 36, weight: 800, family: UI, color: withAlpha(INK, 0.75), align: 'center', letterSpacing: 4 });
  const col = value === 0 && (k === 'zero' || k === 'countdown') ? CORAL : INK;
  text(ctx, commas(value), 0, 12, { size: 100, family: MONO, weight: 800, color: col, align: 'center' });
  text(ctx, sub, 0, 66, { size: 36, weight: 600, family: UI, color: withAlpha(INK_SOFT, 0.9), align: 'center' });
  ctx.restore();
  // zero flash ring at the end of countdown
  if (k === 'countdown' && value === 0) {
    const ph = env.phase('countdown');
    const rp = clamp((ph.local - ph.dur * 0.85) / 0.5);
    if (rp > 0 && rp < 1) {
      ctx.save();
      ctx.globalAlpha *= (1 - rp) * 0.8;
      ctx.beginPath();
      ctx.arc(540, y, 120 + rp * 260, 0, Math.PI * 2);
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 10 * (1 - rp);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function webPipeline(ctx, t, env) {
  const aMap = groupAlpha(env, ['flatten', 'dense', 'count', 'gap']);
  const aRest = groupAlpha(env, ['flatten', 'dense', 'count']);
  const k = env.key;

  // belt
  belt(ctx, t, groupAlpha(env, ['flatten', 'dense', 'count', 'gap']));

  // ── map (persists into gap) ──
  if (aMap > 0.01) {
    const slide = k === 'flatten' ? easeOut(clamp(env.phase('flatten').local / 0.6)) : 1;
    ctx.save();
    ctx.globalAlpha *= aMap;
    ctx.translate((1 - slide) * -360, 0);
    // shadow
    ctx.beginPath();
    ctx.ellipse(MX + 196, MY + 392 + 26, 210, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(22,24,28,0.12)';
    ctx.fill();
    let consumed = -1, current = -1;
    if (k === 'gap') {
      const ph = env.phase('gap');
      const q = clamp(ph.local / (ph.dur * 0.5)) * 49;
      consumed = Math.floor(q);
      current = consumed < 49 ? consumed : -1;
    }
    drawMap(ctx, MX, MY, CELL, MAP, { consumed, current, t });
    // frame
    rr(ctx, MX - 10, MY - 10, 7 * CELL + 20, 7 * CELL + 20, 16);
    ctx.strokeStyle = withAlpha(STEEL_D, 0.7);
    ctx.lineWidth = 4;
    ctx.stroke();
    text(ctx, '7 x 7 MAP', MX + 196, MY - 28, { size: 36, weight: 800, family: UI, color: INK, align: 'center' });
    ctx.restore();
  }

  // ── strip + web + units (flatten..count) ──
  if (aRest > 0.01) {
    ctx.save();
    ctx.globalAlpha *= aRest;
    // strip cells appear staggered during flatten
    const stripP = k === 'flatten' ? clamp(env.phase('flatten').local / (env.phase('flatten').dur * 0.7)) : 1;
    const shown = Math.floor(stripP * 49);
    for (let i = 0; i < shown; i++) {
      const cy = MY + i * 8;
      ctx.fillStyle = withAlpha(CORAL, 0.25 + 0.5 * (MAP[i] / 9));
      ctx.fillRect(SX, cy, SW, 6);
    }
    rr(ctx, SX - 6, MY - 6, SW + 12, 49 * 8 + 12, 8);
    ctx.strokeStyle = withAlpha(STEEL_D, 0.7);
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'FLATTENED', SX + SW / 2, MY - 28, { size: 36, weight: 800, family: UI, color: INK, align: 'center' });
    text(ctx, '25,088 total', SX + SW / 2, 1012, { size: 36, weight: 700, family: UI, color: withAlpha(PAPER, 0.8), align: 'center' });

    // arrow map -> strip
    const arrP = k === 'flatten' ? easeOut(clamp((env.phase('flatten').local - 0.5) / 0.5)) : 1;
    if (arrP > 0) {
      polyline(ctx, [[MX + 7 * CELL + 14, MY + 196], [SX - 14, MY + 196]], { color: withAlpha(INK, 0.55), width: 6, progress: arrP });
      if (arrP > 0.9) {
        ctx.beginPath();
        ctx.moveTo(SX - 14, MY + 196);
        ctx.lineTo(SX - 34, MY + 184);
        ctx.lineTo(SX - 34, MY + 208);
        ctx.closePath();
        ctx.fillStyle = withAlpha(INK, 0.55);
        ctx.fill();
      }
    }

    // units column + web (dense..count)
    const webP = k === 'dense' ? clamp(env.phase('dense').local / (env.phase('dense').dur * 0.65)) : (k === 'count' ? 1 : 0);
    if (webP > 0) {
      const pulse = k === 'count' ? 0.75 + 0.25 * Math.sin(t * 6) : 1;
      const N_UNITS = 24;
      const unitY = (i) => MY + 8 + i * ((7 * CELL - 16) / (N_UNITS - 1));
      // one batched path for all wires
      const total = 49 * N_UNITS;
      const nDraw = Math.floor(webP * total);
      ctx.beginPath();
      let n = 0;
      for (let i = 0; i < 49 && n < nDraw; i++) {
        for (let j = 0; j < N_UNITS && n < nDraw; j++) {
          ctx.moveTo(SX + SW, MY + i * 8 + 3);
          ctx.lineTo(UX - 16, unitY(j));
          n++;
        }
      }
      ctx.strokeStyle = withAlpha(CORAL, 0.16 * pulse);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // units
      for (let j = 0; j < N_UNITS; j++) {
        const up = clamp((webP * total - j * 49) / 49);
        if (up <= 0) continue;
        ctx.beginPath();
        ctx.arc(UX, unitY(j), 9 * easeOutBack(up), 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(INK, 0.8);
        ctx.fill();
      }
      text(ctx, '4,096 UNITS', UX, MY - 28, { size: 36, weight: 800, family: UI, color: INK, align: 'center' });
    }
    ctx.restore();
  }
}

function avgPanel(ctx, t, env) {
  const a = groupAlpha(env, ['gap']);
  if (a <= 0.01) return;
  const ph = env.phase('gap');
  const q = clamp(ph.local / (ph.dur * 0.5)) * 49;
  const k = Math.min(49, Math.floor(q));
  const sum = PS[k];
  const done = q >= 49;
  const meanP = done ? easeOutBack(clamp((ph.local - ph.dur * 0.5) / 0.45)) : 0;
  ctx.save();
  ctx.globalAlpha *= a;
  // panel
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 20);
  ctx.fillStyle = 'rgba(22,24,28,0.92)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'LIVE AVERAGE', PANEL.x + 28, PANEL.y + 52, { size: 36, weight: 800, family: UI, color: withAlpha(PAPER, 0.7), letterSpacing: 3 });
  text(ctx, 'SUM', PANEL.x + 28, PANEL.y + 128, { size: 36, weight: 700, family: UI, color: withAlpha(PAPER, 0.55) });
  text(ctx, commas(sum), PANEL.x + PANEL.w - 28, PANEL.y + 132, { size: 72, family: MONO, weight: 800, color: PAPER, align: 'right' });
  text(ctx, 'CELLS', PANEL.x + 28, PANEL.y + 196, { size: 36, weight: 700, family: UI, color: withAlpha(PAPER, 0.55) });
  text(ctx, `${k} / 49`, PANEL.x + PANEL.w - 28, PANEL.y + 200, { size: 48, family: MONO, weight: 700, color: withAlpha(PAPER, 0.85), align: 'right' });
  // divider
  ctx.beginPath();
  ctx.moveTo(PANEL.x + 28, PANEL.y + 232);
  ctx.lineTo(PANEL.x + PANEL.w - 28, PANEL.y + 232);
  ctx.strokeStyle = withAlpha(PAPER, 0.18);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'MEAN = SUM / 49', PANEL.x + 28, PANEL.y + 284, { size: 36, weight: 700, family: UI, color: withAlpha(PAPER, 0.55) });
  if (meanP > 0) {
    ctx.save();
    ctx.translate(PANEL.x + PANEL.w - 28, PANEL.y + 356);
    ctx.scale(Math.max(0.01, meanP), Math.max(0.01, meanP));
    ctx.shadowColor = CORAL;
    ctx.shadowBlur = 30;
    text(ctx, MAP_MEAN.toFixed(2), 0, 0, { size: 84, family: MONO, weight: 800, color: CORAL_HI, align: 'right' });
    ctx.restore();
  }
  ctx.restore();
}

function zeroShot(ctx, t, env) {
  const a = groupAlpha(env, ['zero']);
  if (a <= 0.01) return;
  const local = env.phase('zero').local;
  const pop = (delay) => easeOutBack(clamp((local - delay) / 0.45));
  ctx.save();
  ctx.globalAlpha *= a;

  // mini map
  const p0 = pop(0.1);
  if (p0 > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(p0 * 1.4);
    ctx.translate((1 - p0) * -120, 0);
    drawMap(ctx, 140, 500, 22, CHIP_MAPS[0].v, {});
    rr(ctx, 132, 492, 7 * 22 + 16, 7 * 22 + 16, 12);
    ctx.strokeStyle = withAlpha(STEEL_D, 0.7);
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'ONE MAP', 217, 700, { size: 36, weight: 800, family: UI, color: INK, align: 'center' });
    ctx.restore();
  }
  // arrow 1
  const p1 = pop(0.35);
  if (p1 > 0) polyline(ctx, [[318, 577], [318 + 70 * p1, 577]], { color: withAlpha(INK, 0.55), width: 6 });
  // chip
  const p2 = pop(0.5);
  if (p2 > 0) {
    ctx.save();
    ctx.translate(465, 577);
    ctx.scale(Math.max(0.01, p2), Math.max(0.01, p2));
    ctx.shadowColor = CORAL;
    ctx.shadowBlur = 34;
    rr(ctx, -65, -65, 130, 130, 22);
    ctx.fillStyle = CORAL;
    ctx.fill();
    ctx.shadowBlur = 0;
    text(ctx, CHIP_MAPS[0].mean.toFixed(2), 0, 20, { size: 52, family: MONO, weight: 800, color: '#FFFFFF', align: 'center' });
    ctx.restore();
    text(ctx, 'ONE NUMBER', 465, 700, { size: 36, weight: 800, family: UI, color: INK, align: 'center', alpha: clamp(p2 * 1.4) });
  }
  // arrow 2
  const p3 = pop(0.7);
  if (p3 > 0) polyline(ctx, [[540, 577], [540 + 60 * p3, 577]], { color: withAlpha(INK, 0.55), width: 6 });
  // chips row
  const p4 = pop(0.85);
  if (p4 > 0) {
    for (let i = 0; i < 5; i++) {
      const pi = easeOutBack(clamp((local - 0.85 - i * 0.12) / 0.4));
      if (pi <= 0) continue;
      const cx = 640 + i * 76;
      ctx.save();
      ctx.translate(cx, 577);
      ctx.scale(Math.max(0.01, pi), Math.max(0.01, pi));
      rr(ctx, -28, -28, 56, 56, 12);
      ctx.fillStyle = withAlpha(CORAL, 0.25 + 0.6 * (CHIP_MAPS[i].mean / 9));
      ctx.fill();
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    text(ctx, 'C NUMBERS', 792, 700, { size: 36, weight: 800, family: UI, color: INK, align: 'center', alpha: clamp(p4 * 1.4) });
  }
  // softmax bar (really computed)
  const p5 = pop(1.5);
  if (p5 > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(p5 * 1.4);
    polyline(ctx, [[792, 620], [792, 620 + 130 * clamp(p5)]], { color: withAlpha(INK, 0.55), width: 6 });
    text(ctx, 'SOFTMAX', 615, 792, { size: 36, weight: 800, family: UI, color: INK });
    const bx = 615, by = 806, bw = 360, bh = 64;
    rr(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(STEEL_D, 0.6);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    rr(ctx, bx, by, bw, bh, 12);
    ctx.clip();
    let acc = 0;
    for (let i = 0; i < 5; i++) {
      const w = bw * SOFTMAX[i] * clamp(p5);
      ctx.fillStyle = withAlpha(CORAL, 0.35 + 0.13 * i);
      ctx.fillRect(bx + acc, by, w, bh);
      acc += w;
    }
    ctx.restore();
    ctx.restore();
  }
  // stamp
  const cueP = env.cue('zero', 'zero');
  const sp = easeOutBack(clamp((cueP >= 0 ? cueP : local - 1.2) / 0.45));
  if (sp > 0) {
    ctx.save();
    ctx.translate(540, 990);
    ctx.rotate(-0.03);
    ctx.scale(Math.max(0.01, sp), Math.max(0.01, sp));
    rr(ctx, -300, -46, 600, 92, 14);
    ctx.fillStyle = 'rgba(22,24,28,0.92)';
    ctx.fill();
    ctx.strokeStyle = CORAL;
    ctx.lineWidth = 6;
    ctx.stroke();
    text(ctx, '0 TRAINABLE PARAMETERS', 0, 16, { size: 44, weight: 800, family: UI, color: CORAL_HI, align: 'center', letterSpacing: 2 });
    ctx.restore();
  }
  ctx.restore();
}

function tradeoffShot(ctx, t, env) {
  const a = groupAlpha(env, ['tradeoff']);
  if (a <= 0.01) return;
  const local = env.phase('tradeoff').local;
  ctx.save();
  ctx.globalAlpha *= a;
  text(ctx, 'THE CATCH', 540, 448, { size: 44, weight: 800, family: UI, color: INK, align: 'center', letterSpacing: 6 });

  // dissolving map
  const dissolve = clamp(local / (env.phase('tradeoff').dur * 0.7)) * 60;
  drawMap(ctx, 160, 500, 48, MAP, { dissolve });
  rr(ctx, 150, 490, 7 * 48 + 20, 7 * 48 + 20, 14);
  ctx.strokeStyle = withAlpha(STEEL_D, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  // cross out spatial grid late in the beat
  const xp = easeOut(clamp((local - env.phase('tradeoff').dur * 0.55) / 0.4));
  if (xp > 0) {
    ctx.save();
    ctx.globalAlpha *= xp * 0.75;
    ctx.strokeStyle = STEEL_D;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(160, 500); ctx.lineTo(160 + 336 * xp, 500 + 336 * xp);
    ctx.moveTo(160 + 336, 500); ctx.lineTo(160 + 336 - 336 * xp, 500 + 336 * xp);
    ctx.stroke();
    ctx.restore();
  }
  text(ctx, 'SPATIAL INFO LOST', 328, 892, { size: 40, weight: 800, family: UI, color: INK, align: 'center' });

  // arrow + lone number
  const ap = easeOut(clamp((local - 0.4) / 0.5));
  if (ap > 0) polyline(ctx, [[510, 668], [510 + 90 * ap, 668]], { color: withAlpha(INK, 0.55), width: 6 });
  const np = easeOutBack(clamp((local - 0.7) / 0.45));
  if (np > 0) {
    ctx.save();
    ctx.translate(680, 668);
    ctx.scale(Math.max(0.01, np), Math.max(0.01, np));
    ctx.shadowColor = CORAL;
    ctx.shadowBlur = 30;
    rr(ctx, -75, -75, 150, 150, 24);
    ctx.fillStyle = CORAL;
    ctx.fill();
    ctx.shadowBlur = 0;
    text(ctx, MAP_MEAN.toFixed(2), 0, 22, { size: 60, family: MONO, weight: 800, color: '#FFFFFF', align: 'center' });
    ctx.restore();
    text(ctx, 'ONE NUMBER LEFT', 680, 792, { size: 36, weight: 800, family: UI, color: INK, align: 'center', alpha: clamp(np * 1.4) });
  }

  // one map per class
  const cp = easeOut(clamp((local - 1.1) / 0.5));
  if (cp > 0) {
    ctx.save();
    ctx.globalAlpha *= cp;
    text(ctx, 'ONE MAP PER CLASS', 540, 952, { size: 36, weight: 800, family: UI, color: withAlpha(PAPER, 0.85), align: 'center', letterSpacing: 3 });
    const names = ['cat', 'dog', 'car'];
    for (let i = 0; i < 3; i++) {
      const x = 140 + i * 265;
      rr(ctx, x, 985, 235, 70, 14);
      ctx.fillStyle = 'rgba(22,24,28,0.85)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(CORAL, 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, names[i], x + 20, 1032, { size: 36, weight: 700, family: UI, color: PAPER });
      text(ctx, CLASS_SCORES[i].toFixed(2), x + 215, 1032, { size: 36, family: MONO, weight: 700, color: CORAL_HI, align: 'right' });
    }
    ctx.restore();
  }
  ctx.restore();
}

function endShot(ctx, t, env) {
  const a = groupAlpha(env, ['end']);
  if (a <= 0.01) return;
  const local = env.phase('end').local;
  ctx.save();
  ctx.globalAlpha *= a;

  // bar 1: flatten + dense
  const b1 = easeOut(clamp(local / 0.5));
  text(ctx, 'FLATTEN + DENSE', 140, 512, { size: 36, weight: 800, family: UI, color: INK, alpha: b1 });
  rr(ctx, 140, 532, 800, 80, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_D, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  rr(ctx, 140, 532, 800, 80, 14);
  ctx.clip();
  const g1 = ctx.createLinearGradient(140, 0, 940, 0);
  g1.addColorStop(0, withAlpha(CORAL, 0.75));
  g1.addColorStop(1, CORAL);
  ctx.fillStyle = g1;
  ctx.fillRect(140, 532, 800 * b1, 80);
  ctx.restore();
  text(ctx, commas(TOTAL_PARAMS), 920, 586, { size: 44, family: MONO, weight: 800, color: '#FFFFFF', align: 'right', alpha: b1 });

  // bar 2: GAP
  const b2 = easeOut(clamp((local - 0.35) / 0.5));
  text(ctx, 'GLOBAL AVERAGE POOL', 140, 692, { size: 36, weight: 800, family: UI, color: INK, alpha: b2 });
  rr(ctx, 140, 712, 800, 80, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_D, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '0', 176, 778, { size: 72, family: MONO, weight: 800, color: CORAL, alpha: b2 });
  text(ctx, 'zero trainable parameters', 250, 766, { size: 36, weight: 700, family: UI, color: INK_SOFT, alpha: b2 });

  // screenshot lines
  const l1 = easeOut(clamp((local - 0.8) / 0.5));
  if (l1 > 0) bigType(ctx, 'ONE AVERAGE PER MAP.', 540, 930, { size: 64, p: l1, mode: 'rise', color: PAPER });
  const cueM = env.cue('end', 'machinery');
  const l2 = easeOut(clamp(((cueM >= 0 ? cueM : local - 1.6) + 0.1) / 0.5));
  if (l2 > 0) bigType(ctx, 'ZERO MACHINERY.', 540, 1015, { size: 64, p: l2, mode: 'rise', color: CORAL_HI, glowColor: CORAL, glowBlur: 30 });
  text(ctx, 'used in GoogLeNet and modern backbones', 540, 1092, { size: 36, weight: 600, family: UI, color: withAlpha(PAPER, 0.6), align: 'center', alpha: l2 });
  ctx.restore();
}

export default defineVideo({
  id: 152,
  backdrop: false,
  draw(ctx, t, env) {
    // bright factory gradient, dark below the action zone (caption band stays dark)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F2F4F6');
    bg.addColorStop(0.3, '#E8EBEE');
    bg.addColorStop(0.42, '#C9CED4');
    bg.addColorStop(0.5, '#6E767E');
    bg.addColorStop(0.56, '#23272C');
    bg.addColorStop(0.62, '#0B0D0F');
    bg.addColorStop(1, '#08090B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // faint blueprint grid on the bright zone
    ctx.strokeStyle = 'rgba(22,24,28,0.05)';
    ctx.lineWidth = 2;
    for (let x = 40; x < W; x += 92) {
      ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 900); ctx.stroke();
    }
    for (let y = 160; y < 900; y += 92) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    webPipeline(ctx, t, env);
    // hook: faint machinery hint behind the counter
    if (env.key === 'hook') {
      const hp = easeOut(clamp(env.phase('hook').local / 0.8));
      ctx.save();
      ctx.globalAlpha *= 0.12 * hp;
      ctx.beginPath();
      for (let i = 0; i < 26; i++) {
        ctx.moveTo(120 + i * 8, 1150);
        ctx.lineTo(940 - i * 6, 420 + (i % 5) * 30);
      }
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    avgPanel(ctx, t, env);
    zeroShot(ctx, t, env);
    tradeoffShot(ctx, t, env);
    endShot(ctx, t, env);
    counter(ctx, env);

    vignette(ctx, 0.35);
    grain(ctx, t, 0.025);
  },
});
