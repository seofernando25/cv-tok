// Q122 · "The Camera That Sees Evidence" — heat-sensor.
// A thermal viewfinder at a checkpoint. The Grad-CAM maths really runs on screen:
// per-channel gradient maps average into importance weights, the weighted sum of the
// activation maps gets ReLU'd, and the resulting coarse heatmap blooms over the cat.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, rr, glow, vignette, grain, bigType, typed,
} from '../lib/kit.js';

const INK = '#E8E6E1';
const DIM = '#8A8D94';
const ORANGE = '#FF7A45';
const RED = '#FF3B30';
const AMBER = '#FFC23D';
const BLUE = '#2E6FD9';
const BG = '#0A0B0D';

// ── the Grad-CAM maths, computed once at module load (deterministic) ──
const N = 7;
const CH = [
  { name: 'EARS', base: 0.55 },
  { name: 'FACE', base: 0.62 },
  { name: 'BG', base: -0.48 },
  { name: 'BODY', base: 0.18 },
];
function buildA(c) {
  const A = [];
  for (let r = 0; r < N; r++) {
    const row = [];
    for (let k = 0; k < N; k++) {
      let v = 0.12;
      if (c === 0) {
        if (r === 1 && (k === 2 || k === 4)) v = 0.9;
        else if (r === 2 && (k === 2 || k === 4)) v = 0.5;
        else if (r === 1 && k === 3) v = 0.3;
        else if (r === 2 && k === 3) v = 0.3;
      } else if (c === 1) {
        if (r === 2 && k === 3) v = 0.95;
        else if (r === 2 && (k === 2 || k === 4)) v = 0.7;
        else if (r === 3 && k === 3) v = 0.6;
        else if (r === 1 && k === 3) v = 0.5;
      } else if (c === 2) {
        if (r === 0 || r === N - 1 || k === 0 || k === N - 1) v = 0.85;
      } else {
        if (r >= 4 && k >= 2 && k <= 4) v = 0.7;
        else if (r === 3 && k >= 2 && k <= 4) v = 0.4;
      }
      row.push(v);
    }
    A.push(row);
  }
  return A;
}
const ACT = CH.map((_, c) => buildA(c));
const rG = rng(122);
const GRAD = CH.map((ch) => {
  const G = [];
  for (let r = 0; r < N; r++) {
    const row = [];
    for (let k = 0; k < N; k++) row.push(ch.base * (0.6 + 0.8 * rG()));
    G.push(row);
  }
  return G;
});
// channel importance weight = mean of that channel's gradient map
const WT = GRAD.map((G) => {
  let s = 0;
  for (const row of G) for (const v of row) s += v;
  return s / (N * N);
});
// weighted sum of activation maps, then ReLU, then normalize
const RAW = [];
const HEAT = [];
let hmax = 1e-6;
for (let r = 0; r < N; r++) {
  RAW.push([]);
  HEAT.push([]);
  for (let k = 0; k < N; k++) {
    let s = 0;
    for (let c = 0; c < CH.length; c++) s += WT[c] * ACT[c][r][k];
    RAW[r].push(s);
    const h = Math.max(0, s);
    HEAT[r].push(h);
    if (h > hmax) hmax = h;
  }
}
for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) HEAT[r][k] /= hmax;
let PEAK = { r: 2, k: 3, v: 0 };
for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) if (HEAT[r][k] > PEAK.v) PEAK = { r, k, v: HEAT[r][k] };

// ── thermal colormap ──
const STOPS = [
  [0.0, [26, 58, 140]],
  [0.35, [46, 111, 217]],
  [0.55, [255, 178, 62]],
  [0.78, [255, 90, 31]],
  [1.0, [255, 236, 205]],
];
function thermal(v) {
  const x = clamp(v);
  for (let i = 1; i < STOPS.length; i++) {
    if (x <= STOPS[i][0]) {
      const [a, ca] = STOPS[i - 1];
      const [b, cb] = STOPS[i];
      const k = (x - a) / (b - a || 1);
      return [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)];
    }
  }
  return STOPS[STOPS.length - 1][1];
}
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// ── layout ──
const LA = { x: 96, y: 250, w: 888, h: 700 }; // photo big
const LB = { x: 96, y: 250, w: 888, h: 380 }; // photo small, bench below
const BENCH_BEATS = ['grads', 'weights', 'sum'];
const benchTarget = (key) => (BENCH_BEATS.includes(key) ? 1 : 0);
function benchAt(env) {
  const i = env.beatIndex;
  const cur = benchTarget(env.current.key);
  const prev = i > 0 ? benchTarget(env.beats[i - 1].key) : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return lerp(prev, cur, k);
}
const photoRect = (bench) => ({ x: LA.x, y: LA.y, w: LA.w, h: lerp(LA.h, LB.h, bench) });

// design space of the photo is 888 x 700 (scale 1); grid cell centers in design coords
const DW = 888;
const DH = 700;
const cellCX = (k) => (k + 0.5) * (DW / N);
const cellCY = (r) => (r + 0.5) * (DH / N);

// ── the grayscale "photo": a procedural cat ──
const NOISE = (() => {
  const r = rng(7);
  const a = [];
  for (let i = 0; i < 420; i++) a.push([r() * DW, r() * DH, r()]);
  return a;
})();
function drawCat(ctx, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, DW, DH);
  for (const [x, y, v] of NOISE) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + v * 0.05})`;
    ctx.fillRect(x, y, 2.5, 2.5);
  }
  // tail
  ctx.strokeStyle = '#7d838c';
  ctx.lineWidth = 46;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(640, 620);
  ctx.bezierCurveTo(780, 640, 800, 470, 730, 400);
  ctx.stroke();
  // body
  let g = ctx.createLinearGradient(0, 360, 0, DH);
  g.addColorStop(0, '#9aa1aa');
  g.addColorStop(1, '#5c6169');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(444, 560, 215, 205, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#aab0b8';
  ctx.beginPath();
  ctx.ellipse(444, 470, 125, 95, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#c3c9d1';
  ctx.beginPath();
  ctx.ellipse(370, 688, 62, 34, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(518, 688, 62, 34, 0, 0, 7);
  ctx.fill();
  // ears
  ctx.fillStyle = '#c3c9d1';
  ctx.beginPath(); ctx.moveTo(322, 168); ctx.lineTo(368, 52); ctx.lineTo(436, 152); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(566, 168); ctx.lineTo(520, 52); ctx.lineTo(452, 152); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b7078';
  ctx.beginPath(); ctx.moveTo(352, 150); ctx.lineTo(374, 88); ctx.lineTo(410, 146); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(536, 150); ctx.lineTo(514, 88); ctx.lineTo(478, 146); ctx.closePath(); ctx.fill();
  // head
  g = ctx.createLinearGradient(0, 110, 0, 400);
  g.addColorStop(0, '#ccd2da');
  g.addColorStop(1, '#9aa1aa');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(444, 252, 152, 0, 7);
  ctx.fill();
  // eyes
  ctx.fillStyle = '#23262b';
  ctx.beginPath(); ctx.ellipse(392, 258, 27, 36, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(496, 258, 27, 36, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(400, 246, 7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(504, 246, 7, 0, 7); ctx.fill();
  // nose + mouth
  ctx.fillStyle = '#cfd4da';
  ctx.beginPath(); ctx.moveTo(444, 296); ctx.lineTo(428, 316); ctx.lineTo(460, 316); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,44,50,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(444, 316); ctx.lineTo(444, 330); ctx.stroke();
  ctx.beginPath(); ctx.arc(428, 332, 16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(460, 332, 16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // whiskers
  ctx.strokeStyle = 'rgba(232,232,238,0.45)';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(444 + s * 40, 312 + i * 12);
      ctx.lineTo(444 + s * (150 + i * 16), 296 + i * 26);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// heatmap bloom, drawn in photo design space so it tracks the photo through layout moves
function drawHeat(ctx, photo, bloomP, alpha = 0.85) {
  if (bloomP <= 0) return;
  ctx.save();
  rr(ctx, photo.x, photo.y, photo.w, photo.h, 18);
  ctx.clip();
  ctx.translate(photo.x, photo.y);
  ctx.globalCompositeOperation = 'lighter';
  for (let r = 0; r < N; r++) {
    for (let k = 0; k < N; k++) {
      const h = HEAT[r][k];
      if (h < 0.1) continue;
      const cx = cellCX(k);
      const cy = cellCY(r);
      const rad = 130;
      const col = thermal(h);
      const a = Math.pow(clamp(h), 1.6) * bloomP * alpha;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, rgba(col, a));
      g.addColorStop(0.55, rgba(col, a * 0.4));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }
  ctx.restore();
}

// ── bench: feature maps, weights, weighted sum ──
const MAP_S = 190;
const MAP_GAP = 24;
const MAP_Y = 660;
const mapX = (c) => 124 + c * (MAP_S + MAP_GAP);

function drawMapGrid(ctx, x, y, size, values, opts = {}) {
  const { alpha = 1, tint = null, squash = 1 } = opts;
  const cell = size / N;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (squash < 1) {
    ctx.translate(x + size / 2, y + size);
    ctx.scale(1, squash);
    ctx.translate(-(x + size / 2), -(y + size));
  }
  for (let r = 0; r < N; r++) {
    for (let k = 0; k < N; k++) {
      const v = values[r][k];
      const g = Math.round(28 + v * 200);
      ctx.fillStyle = `rgb(${g},${g},${g + 4})`;
      ctx.fillRect(x + k * cell + 1, y + r * cell + 1, cell - 2, cell - 2);
      if (tint) {
        const t = tint[r][k];
        if (t > 0.02) {
          ctx.fillStyle = `rgba(255,59,48,${0.08 + 0.4 * clamp(t)})`;
          ctx.fillRect(x + k * cell + 1, y + r * cell + 1, cell - 2, cell - 2);
        } else if (t < -0.02) {
          ctx.fillStyle = `rgba(46,111,217,${0.08 + 0.4 * clamp(-t)})`;
          ctx.fillRect(x + k * cell + 1, y + r * cell + 1, cell - 2, cell - 2);
        }
      }
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);
  ctx.restore();
}

// gradient sign map normalized for tinting
const gAbsMax = Math.max(...GRAD.flat().map(Math.abs));
const GTINT = GRAD.map((G) => G.map((row) => row.map((v) => v / gAbsMax)));

function drawBench(ctx, t, env, bench) {
  if (bench <= 0.01) return;
  const key = env.current.key;
  const local = env.phase(key).local;
  const gradsP = key === 'grads' ? easeOut(clamp(local / 0.8)) : key === 'weights' || key === 'sum' ? 1 : 0;
  // weights beat: maps squash as their gradients average out
  const avgP = key === 'weights' ? easeInOut(clamp((local - 0.6) / 1.4)) : key === 'sum' ? 1 : 0;
  // sum beat: maps slide to centre and fade while the output map grows
  const slideP = key === 'sum' ? easeInOut(clamp(local / 1.1)) : 0;
  const outP = key === 'sum' ? clamp((local - 0.5) / 1.6) : key === 'bloom' || env.reached('bloom') ? 1 : 0;

  ctx.save();
  ctx.globalAlpha *= clamp(bench * 1.2);

  for (let c = 0; c < CH.length; c++) {
    const bx = mapX(c);
    const x = lerp(bx, W / 2 - MAP_S / 2, slideP);
    const a = (1 - slideP) * (key === 'grads' ? gradsP : 1);
    if (a <= 0.01) continue;
    drawMapGrid(ctx, x, MAP_Y, MAP_S, ACT[c], {
      alpha: a,
      tint: gradsP > 0 && avgP < 1 ? GTINT[c].map((row) => row.map((v) => v * gradsP * (1 - avgP))) : null,
      squash: lerp(1, 0.22, avgP),
    });
    // channel name
    text(ctx, `CH ${c + 1} ${CH[c].name}`, x + MAP_S / 2, MAP_Y + MAP_S + 44, {
      size: 36, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: a * (1 - slideP),
    });
    // importance weight
    const wP = key === 'weights' ? easeOutBack(clamp((local - 1.0 - c * 0.15) / 0.5)) : key === 'sum' ? 1 : 0;
    if (wP > 0) {
      const w = WT[c];
      const col = w >= 0 ? ORANGE : BLUE;
      text(ctx, `${w >= 0 ? '+' : ''}${w.toFixed(2)}`, x + MAP_S / 2, MAP_Y + MAP_S + 104, {
        size: 46, weight: 800, family: 'mono', color: col, align: 'center', alpha: a * clamp(wP),
      });
      // weight bar
      const bw = MAP_S * clamp(Math.abs(w) / 0.7);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, MAP_Y + MAP_S + 122, MAP_S, 14);
      ctx.fillStyle = col;
      ctx.globalAlpha *= clamp(wP);
      ctx.fillRect(w >= 0 ? x + MAP_S / 2 : x + MAP_S / 2 - bw, MAP_Y + MAP_S + 122, bw, 14);
      ctx.globalAlpha /= clamp(wP) || 1;
    }
  }

  // gradient pulses flowing backward (up) from the score readout into the maps
  if (key === 'grads' && gradsP > 0) {
    for (let c = 0; c < CH.length; c++) {
      const cx = mapX(c) + MAP_S / 2;
      for (let i = 0; i < 3; i++) {
        const q = ((local * 0.9 + i / 3 + c * 0.11) % 1);
        const y = lerp(1140, MAP_Y + MAP_S, q);
        ctx.fillStyle = `rgba(255,59,48,${0.75 * Math.sin(Math.PI * q) * gradsP})`;
        ctx.beginPath();
        ctx.arc(cx, y, 7, 0, 7);
        ctx.fill();
      }
    }
    text(ctx, 'GRADIENTS FLOW BACK', W / 2, MAP_Y - 26, {
      size: 36, weight: 700, family: 'mono', color: RED, align: 'center', alpha: gradsP * (0.6 + 0.4 * Math.sin(t * 5)),
    });
  }

  // the weighted-sum output map (centre stage during 'sum')
  if (outP > 0 && (key === 'sum' || env.reached('sum'))) {
    const S = 260;
    const ox = W / 2 - S / 2;
    const oy = 650;
    const reluP = key === 'sum' ? clamp((local - 2.1) / 0.8) : 1;
    const cell = S / N;
    ctx.save();
    ctx.globalAlpha *= clamp(outP * 1.5) * (key === 'sum' ? 1 : clamp(1 - env.phase('bloom').local / 0.6));
    for (let r = 0; r < N; r++) {
      for (let k = 0; k < N; k++) {
        const idx = r * N + k;
        const cp = clamp((outP - idx * 0.012) / 0.25);
        if (cp <= 0) continue;
        const raw = RAW[r][k];
        const x = ox + k * cell;
        const y = oy + r * cell;
        if (raw < 0 && reluP < 1) {
          // pre-ReLU: negative evidence glows blue, then gets clamped away
          const fade = 1 - reluP;
          ctx.fillStyle = `rgba(46,111,217,${(0.2 + 0.55 * clamp(-raw / hmax)) * cp * fade})`;
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        } else if (raw >= 0) {
          const col = thermal(HEAT[r][k]);
          ctx.fillStyle = rgba(col, (0.25 + 0.7 * HEAT[r][k]) * cp);
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        }
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, S, S);
    text(ctx, reluP > 0.5 ? 'ReLU: POSITIVE EVIDENCE ONLY' : 'WEIGHTED SUM OF MAPS', W / 2, oy + S + 52, {
      size: 36, weight: 700, family: 'mono', color: reluP > 0.5 ? AMBER : DIM, align: 'center',
    });
    ctx.restore();
  }
  ctx.restore();
}

// ── HUD ──
function drawHUD(ctx, t, env, photo) {
  // top bar
  text(ctx, 'THERMAL-OPTIC', 64, 205, { size: 38, weight: 800, family: 'mono', color: INK });
  text(ctx, '// EVIDENCE SCAN', 64 + 320, 205, { size: 38, weight: 700, family: 'mono', color: DIM });
  const blink = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2));
  ctx.fillStyle = `rgba(255,59,48,${blink})`;
  ctx.beginPath();
  ctx.arc(936, 191, 12, 0, 7);
  ctx.fill();
  text(ctx, 'REC', 960, 205, { size: 36, weight: 700, family: 'mono', color: RED });
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(64, 235, W - 128, 2);

  // corner brackets around the photo
  const L = 56 * (env.key === 'hook' ? easeOut(clamp(env.phase('hook').local / 0.5)) : 1);
  ctx.strokeStyle = 'rgba(232,230,225,0.55)';
  ctx.lineWidth = 5;
  const corners = [
    [photo.x, photo.y, 1, 1],
    [photo.x + photo.w, photo.y, -1, 1],
    [photo.x, photo.y + photo.h, 1, -1],
    [photo.x + photo.w, photo.y + photo.h, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * L, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * L);
    ctx.stroke();
  }

  // readout strip (always above the caption band)
  text(ctx, 'TARGET CLASS', 96, 1052, { size: 36, weight: 700, family: 'mono', color: DIM });
  text(ctx, 'CONFIDENCE', 984, 1052, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'right' });
  text(ctx, 'CAT', 96, 1122, { size: 64, weight: 800, family: 'display', color: INK });
  const scanLocal = env.phase('scan').local;
  const conf = env.reached('scan') ? 0.97 * easeOut(clamp(scanLocal / 1.6)) : 0;
  text(ctx, conf.toFixed(2), 984, 1122, { size: 48, weight: 800, family: 'mono', color: AMBER, align: 'right' });
  rr(ctx, 96, 1138, 888, 20, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  if (conf > 0.005) {
    const g = ctx.createLinearGradient(96, 0, 984, 0);
    g.addColorStop(0, AMBER);
    g.addColorStop(0.6, ORANGE);
    g.addColorStop(1, RED);
    rr(ctx, 96, 1138, Math.max(20, 888 * conf), 20, 10);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

// ── crosshair ──
function crosshairPos(env) {
  const key = env.current.key;
  const local = env.phase(key).local;
  if (key === 'hook') {
    const k = easeInOut(clamp(local / 1.6));
    return [lerp(120, 444, k), lerp(420, 252, k), 1];
  }
  if (key === 'scan') {
    return [120 + 700 * (0.5 - 0.5 * Math.cos(local * 2.0)), 300 + 130 * Math.sin(local * 1.3), 1];
  }
  if (key === 'bloom') {
    const k = easeOutBack(clamp(local / 0.9));
    return [lerp(444, cellCX(PEAK.k), k), lerp(252, cellCY(PEAK.r), k), 1];
  }
  if (key === 'caveat') {
    const a = local * 0.9;
    return [444 + Math.cos(a) * 95, 252 + Math.sin(a) * 95, 1];
  }
  if (key === 'lock') return [444, 252, clamp(1 - local / 0.8)];
  return [444, 252, 1];
}
function drawCrosshair(ctx, photo, env, t) {
  const [dx, dy, a] = crosshairPos(env);
  if (a <= 0.01) return;
  const x = photo.x + dx;
  const y = photo.y + dy;
  const locked = env.key === 'bloom' && env.phase('bloom').local > 0.9;
  const col = locked ? AMBER : 'rgba(255,255,255,0.8)';
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 54, 0, 7);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * 54, y + Math.sin(ang) * 54);
    ctx.lineTo(x + Math.cos(ang) * 86, y + Math.sin(ang) * 86);
    ctx.stroke();
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, 7);
  ctx.fill();
  if (locked) {
    // targeting brackets + peak tag
    const s = 70;
    ctx.lineWidth = 5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * s, y + sy * s - sy * 26);
      ctx.lineTo(x + sx * s, y + sy * s);
      ctx.lineTo(x + sx * s - sx * 26, y + sy * s);
      ctx.stroke();
    }
    rr(ctx, x - 168, y + 96, 336, 52, 12);
    ctx.fillStyle = 'rgba(10,11,13,0.82)';
    ctx.fill();
    text(ctx, 'PEAK EVIDENCE', x, y + 132, { size: 36, weight: 800, family: 'mono', color: AMBER, align: 'center' });
  }
  ctx.restore();
}

// ── beat-specific overlays ──
function drawOverlays(ctx, t, env, photo) {
  const key = env.current.key;
  const local = env.phase(key).local;

  // hook: boot text typing inside the viewfinder
  if (key === 'hook') {
    const p = clamp((local - 0.5) / 1.1);
    const s = typed('EVIDENCE SCAN', p);
    if (s) {
      text(ctx, s, W / 2, photo.y + photo.h - 120, {
        size: 64, weight: 800, family: 'mono', color: INK, align: 'center', alpha: 0.92,
      });
      if (p < 1 && Math.sin(t * 8) > 0) {
        ctx.fillStyle = INK;
        ctx.fillRect(W / 2 + 190, photo.y + photo.h - 172, 26, 56);
      }
    }
    // sweep line
    const sy = photo.y + ((local * 0.55) % 1) * photo.h;
    const g = ctx.createLinearGradient(0, sy - 90, 0, sy);
    g.addColorStop(0, 'rgba(255,178,62,0)');
    g.addColorStop(1, 'rgba(255,178,62,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(photo.x, sy - 90, photo.w, 90);
    ctx.fillStyle = 'rgba(255,210,140,0.5)';
    ctx.fillRect(photo.x, sy, photo.w, 3);
  }

  // scan: lock bracket around the head once confidence lands
  if (key === 'scan' && local > 1.6) {
    const k = easeOutBack(clamp((local - 1.6) / 0.5));
    const hx = photo.x + 444;
    const hy = photo.y + 252;
    ctx.save();
    ctx.globalAlpha *= clamp(k);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 5;
    const s = 190 * k;
    for (const [sx, sy2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(hx + sx * s, hy + sy2 * s - sy2 * 40);
      ctx.lineTo(hx + sx * s, hy + sy2 * s);
      ctx.lineTo(hx + sx * s - sx * 40, hy + sy2 * s);
      ctx.stroke();
    }
    text(ctx, 'CAT', hx, hy - s - 24, { size: 44, weight: 800, family: 'mono', color: AMBER, align: 'center' });
    ctx.restore();
  }

  // caveat: coarse grid + warning label over the bloomed photo
  if (key === 'caveat' || key === 'lock') {
    const a = key === 'caveat' ? easeOut(clamp(local / 0.6)) : clamp(1 - env.phase('lock').local / 0.5);
    if (a > 0.01) {
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.strokeStyle = 'rgba(255,255,255,0.30)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      for (let i = 1; i < N; i++) {
        ctx.beginPath();
        ctx.moveTo(photo.x + (i * photo.w) / N, photo.y);
        ctx.lineTo(photo.x + (i * photo.w) / N, photo.y + photo.h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(photo.x, photo.y + (i * photo.h) / N);
        ctx.lineTo(photo.x + photo.w, photo.y + (i * photo.h) / N);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      text(ctx, 'COARSE GRID - NOT PIXEL-ACCURATE', W / 2, photo.y + photo.h - 36, {
        size: 36, weight: 800, family: 'mono', color: AMBER, align: 'center',
      });
      ctx.restore();
    }
  }

  // lock: closing slate
  if (key === 'lock') {
    const p = clamp(local / 0.7);
    ctx.save();
    ctx.globalAlpha *= easeOut(p);
    ctx.fillStyle = 'rgba(10,11,13,0.66)';
    rr(ctx, photo.x, photo.y, photo.w, photo.h, 18);
    ctx.fill();
    ctx.restore();
    bigType(ctx, 'GRAD CAM', W / 2, photo.y + 300, {
      size: 118, weight: 800, p: clamp((local - 0.15) / 0.6), glowColor: ORANGE, glowBlur: 34, color: INK,
    });
    text(ctx, 'gradients say where to look', W / 2, photo.y + 400, {
      size: 52, weight: 700, family: 'display', color: INK, align: 'center', alpha: easeOut(clamp((local - 0.7) / 0.5)),
    });
    text(ctx, 'Selvaraju et al. 2017', W / 2, photo.y + 480, {
      size: 36, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: easeOut(clamp((local - 1.1) / 0.5)),
    });
  }
}

export default defineVideo({
  id: 122,
  backdrop: false,
  draw(ctx, t, env) {
    // background
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0D0E11');
    g.addColorStop(0.55, BG);
    g.addColorStop(1, '#060708');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const bench = benchAt(env);
    const photo = photoRect(bench);
    const key = env.current.key;

    // photo (cat) clipped to its rect, drawn in design space
    ctx.save();
    rr(ctx, photo.x, photo.y, photo.w, photo.h, 18);
    ctx.clip();
    ctx.translate(photo.x, photo.y);
    const catA = key === 'hook' ? easeOut(clamp((env.phase('hook').local - 0.25) / 0.8)) : 1;
    drawCat(ctx, catA);
    ctx.restore();

    // heat bloom over the photo (from the bloom beat onward)
    let bloomP = 0;
    if (env.reached('bloom')) {
      bloomP = key === 'bloom' ? easeOut(clamp(env.phase('bloom').local / 1.3)) : 1;
      if (key === 'lock') bloomP = 0.55;
    }
    drawHeat(ctx, photo, bloomP, key === 'lock' ? 0.5 : 0.85);

    drawBench(ctx, t, env, bench);
    drawHUD(ctx, t, env, photo);
    drawCrosshair(ctx, photo, env, t);
    drawOverlays(ctx, t, env, photo);

    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
