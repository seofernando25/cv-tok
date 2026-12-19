// Q67 · "LeNet-5 Factory Tour" — format: factory-tour (steel factory floor, safety-yellow gantries, conveyor).
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, glow, grain, vignette, rng } from '../lib/kit.js';

const YEL = '#FFC400';
const TEAL = '#4DE1C1';
const STEEL = '#1a212c';
const CHALK = '#e8f0e4';
const GAP = 760;
const FONT = "'Bricolage Grotesque', 'Inter', sans-serif";

// 32x32 digit "7" as grayscale
const BASE = (() => {
  const g = [];
  const seg = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
    return Math.hypot(px - ax - k * dx, py - ay - k * dy);
  };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const d = Math.min(seg(x, y, 7, 7, 25, 7), seg(x, y, 25, 7, 13, 27));
    g.push(clamp(1.3 - d / 2.2));
  }
  return g;
})();
const POOLED = {};
function grid(n) {
  if (POOLED[n]) return POOLED[n];
  const out = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = Math.floor((i * 32) / n), x1 = Math.max(x0 + 1, Math.floor(((i + 1) * 32) / n));
    const y0 = Math.floor((j * 32) / n), y1 = Math.max(y0 + 1, Math.floor(((j + 1) * 32) / n));
    let s = 0, c = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += BASE[y * 32 + x]; c++; }
    out.push(s / c);
  }
  return (POOLED[n] = out);
}

const ST = [
  { name: 'INPUT', shape: '32×32×1', n: 32, ch: 1, side: 230, params: 0, f: 'grayscale digit · 0 params', col: '#d8dde6' },
  { name: 'C1 · CONV', shape: '28×28×6', n: 28, ch: 6, side: 200, params: 156, f: '6 × (5×5 + 1) = 156', col: YEL },
  { name: 'S2 · POOL', shape: '14×14×6', n: 14, ch: 6, side: 120, params: 0, f: '2×2 average · stride 2 = 0', col: TEAL },
  { name: 'C3 · CONV', shape: '10×10×16', n: 10, ch: 16, side: 100, params: 2416, f: '16 × (5×5×6 + 1) = 2,416', col: YEL },
  { name: 'S4 · POOL', shape: '5×5×16', n: 5, ch: 16, side: 70, params: 0, f: '2×2 average · stride 2 = 0', col: TEAL },
  { name: 'C5 · CONV', shape: '1×1×120', n: 1, ch: 120, side: 20, params: 48120, f: '120 × (5×5×16 + 1) = 48,120', col: YEL },
  { name: 'F6 · FC', shape: '84 → 10', n: 0, ch: 84, side: 0, params: 10164, f: '120×84 + 84 = 10,164', col: '#ff7a45' },
];
const CUM = [0, 156, 156, 2572, 2572, 50692, 60856];
const BEAT_ST = { hook: -0.6, input: 0, c1: 1, s2: 2, c3: 3, s4: 4, c5: 5, fc: 6, total: 6, lock: 6 };
const ORDER = ['hook', 'input', 'c1', 's2', 'c3', 's4', 'c5', 'fc', 'total', 'lock'];

function camPos(env) {
  const i = ORDER.indexOf(env.key);
  const cur = BEAT_ST[env.key];
  const prev = i > 0 ? BEAT_ST[ORDER[i - 1]] : cur;
  const l = Math.max(0, env.t - (env.beat(env.key)?.start ?? 0));
  return lerp(prev, cur, easeInOut(clamp(l / 1.3))) * GAP;
}

function hazard(ctx, x, y, w, h, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 4); ctx.clip();
  ctx.fillStyle = YEL; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#111';
  for (let k = -h; k < w + h; k += 44) {
    ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + 22, y + h); ctx.lineTo(x + k + 22 + h, y); ctx.lineTo(x + k + h, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function floor(ctx, t, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b0e14'); g.addColorStop(0.45, '#141a24'); g.addColorStop(0.75, '#0b0f16'); g.addColorStop(1, '#05070a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // back wall windows
  ctx.fillStyle = 'rgba(255,196,0,0.05)';
  for (let k = -2; k < 8; k++) {
    const x = ((k * 340 - cam * 0.4) % 2720 + 2720) % 2720 - 300;
    ctx.fillRect(x, 140, 160, 90);
  }
  // perspective floor lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
  for (let k = -12; k <= 12; k++) {
    const x = 540 + k * 150 - (cam % 150) * 0.0;
    ctx.beginPath(); ctx.moveTo(540 + (k * 150 - (cam % 150)) * 0.35, 870); ctx.lineTo(540 + (k * 150 - (cam % 150)) * 1.6, 1200); ctx.stroke();
    void x;
  }
  for (let y = 880; y < 1200; y += 45 + (y - 880) * 0.25) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

function belt(ctx, t, cam) {
  const y = 790;
  const g = ctx.createLinearGradient(0, y, 0, y + 70);
  g.addColorStop(0, '#3a4556'); g.addColorStop(1, '#1d2430');
  ctx.fillStyle = g; ctx.fillRect(0, y, W, 70);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3;
  for (let wx = Math.floor(cam / 44) * 44 - 600; wx < cam + 700; wx += 44) {
    const sx = 540 + wx - cam;
    ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx - 12, y + 70); ctx.stroke();
  }
  hazard(ctx, 0, y + 70, W, 14);
  ctx.fillStyle = '#10151d'; ctx.fillRect(0, y + 84, W, 40);
}

function drawMaps(ctx, st, sx, k, env, live) {
  const base = 780;
  if (st.n > 0 && st.ch <= 16) {
    const shown = Math.min(st.ch, st.name.startsWith('INPUT') ? 1 : (st.ch === 6 ? 6 : 8));
    const off = shown > 1 ? Math.min(26, 150 / shown) : 0;
    const total = st.side + off * (shown - 1);
    for (let c = shown - 1; c >= 0; c--) {
      const x = sx - total / 2 + c * off * 0.9;
      const y = base - st.side - c * off * 0.65 - 10;
      const front = c === 0;
      ctx.globalAlpha = k;
      ctx.fillStyle = '#0a0d12'; ctx.fillRect(x, y, st.side, st.side);
      if (front) {
        const gr = grid(st.n), cs = st.side / st.n;
        ctx.fillStyle = st.col;
        for (let j = 0; j < st.n; j++) for (let i = 0; i < st.n; i++) {
          const v = gr[j * st.n + i];
          if (v < 0.04) continue;
          ctx.globalAlpha = k * v;
          ctx.fillRect(x + i * cs, y + j * cs, cs + (cs > 6 ? -1 : 0.6), cs + (cs > 6 ? -1 : 0.6));
        }
      } else {
        ctx.fillStyle = st.col; ctx.globalAlpha = k * (0.12 + 0.05 * (c % 3));
        ctx.fillRect(x, y, st.side, st.side);
      }
      ctx.globalAlpha = k; ctx.lineWidth = 3; ctx.strokeStyle = st.col; ctx.strokeRect(x, y, st.side, st.side);
    }
    ctx.globalAlpha = 1;
    if (st.ch > 8) text(ctx, '×' + st.ch, sx + total / 2 + 14, base - 40, { size: 40, weight: 800, family: 'mono', color: st.col, alpha: k });
    if (st.ch === 6) text(ctx, '×6', sx + total / 2 + 14, base - 40, { size: 40, weight: 800, family: 'mono', color: st.col, alpha: k });
  } else if (st.ch === 120) {
    // pillar of 120 neurons (1×1×120)
    ctx.globalAlpha = k;
    for (let q = 0; q < 120; q++) {
      const cx = sx - 45 + (q % 6) * 17, cy = base - 330 + Math.floor(q / 6) * 15.5;
      ctx.fillStyle = st.col; ctx.globalAlpha = k * (0.4 + 0.6 * ((Math.sin(q * 1.7) + 1) / 2));
      ctx.fillRect(cx, cy, 14, 13);
    }
    ctx.globalAlpha = 1;
    text(ctx, '×120', sx + 85, base - 160, { size: 44, weight: 800, family: 'mono', color: st.col, alpha: k });
  } else {
    // F6 (84 dots) and OUT (10 bars)
    const oc = clamp(env.cue('fc', 'output') / 0.5);
    for (let q = 0; q < 84; q++) {
      const cx = sx - 250 + (q % 7) * 30, cy = base - 330 + Math.floor(q / 7) * 26;
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fillStyle = st.col; ctx.globalAlpha = k * (0.35 + 0.65 * ((Math.sin(q * 2.3) + 1) / 2)); ctx.fill();
    }
    ctx.globalAlpha = 1;
    text(ctx, '84', sx - 150, base - 350, { size: 40, weight: 800, family: 'mono', color: st.col, align: 'center', alpha: k });
    for (let q = 0; q < 10; q++) {
      const h = 60 + (q === 7 ? 230 : 25 + 30 * Math.sin(q * 3.1 + 1) ** 2);
      ctx.globalAlpha = oc * k;
      ctx.fillStyle = q === 7 ? YEL : '#e8ecf5';
      ctx.fillRect(sx + 60 + q * 22, base - 12 - h * oc, 16, h * oc);
      ctx.globalAlpha = 1;
    }
    text(ctx, 'OUT 10', sx + 170, base - 330, { size: 36, weight: 800, family: 'mono', color: '#e8ecf5', align: 'center', alpha: oc });
  }
  void live;
}

function station(ctx, t, env, i, cam) {
  const st = ST[i];
  const sx = 540 + i * GAP - cam;
  if (Math.abs(sx - 540) > 760) return;
  const beatKey = ORDER[i + 1];
  const active = env.key === beatKey;
  const arrive = env.reached(beatKey) ? easeOutBack(clamp((env.t - env.beat(beatKey).start - 0.7) / 0.5)) : 0;
  const k = i === 0 ? clamp(0.35 + env.t / 2) : arrive || (Math.abs(sx - 540) < 200 && env.key === 'hook' ? 1 : 0.0);
  const kk = Math.max(arrive, k, env.reached(beatKey) ? 1 : 0) * 0 + (env.reached(beatKey) || (i === 0 && env.t > 0.4) ? Math.max(0.05, arrive) : 0.12);
  // gantry
  [-250, 250].forEach((d) => hazard(ctx, sx + d - 18, 200, 36, 600));
  hazard(ctx, sx - 290, 190, 580, 40);
  // sign
  ctx.save(); ctx.translate(sx, 0);
  ctx.strokeStyle = '#555c66'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-170, 230); ctx.lineTo(-170, 262); ctx.moveTo(170, 230); ctx.lineTo(170, 262); ctx.stroke();
  rr(ctx, -250, 262, 500, 170, 16); ctx.fillStyle = '#0c1118'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = active ? YEL : '#5b6573'; ctx.stroke();
  text(ctx, st.name, 0, 330, { size: 54, weight: 800, color: YEL, align: 'center', letterSpacing: 3 });
  text(ctx, st.shape, 0, 400, { size: 64, weight: 800, family: 'mono', color: '#fff', align: 'center' });
  ctx.restore();
  // scan light
  if (active) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 440, 0, 790);
    g.addColorStop(0, 'rgba(255,196,0,0.18)'); g.addColorStop(1, 'rgba(255,196,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 60, 440); ctx.lineTo(sx + 60, 440); ctx.lineTo(sx + 240, 790); ctx.lineTo(sx - 240, 790); ctx.fill();
    ctx.restore();
  }
  drawMaps(ctx, st, sx, clamp(kk * 1.2), env, active);
}

function chalkboard(ctx, t, env, i, tally) {
  const st = ST[i];
  const key = ORDER[i + 1];
  const p = easeOut(clamp((env.t - env.beat(key).start - 0.6) / 0.5));
  rr(ctx, 90, 905, 900, 215, 14); ctx.fillStyle = '#16221d'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#6a4b2a'; ctx.stroke();
  text(ctx, st.f, 540, 985, { size: 46, weight: 700, family: 'mono', color: CHALK, align: 'center', alpha: p, maxWidth: 840 });
  if (i === 6) {
    const oc = clamp(env.cue('fc', 'output') / 0.4);
    text(ctx, '+ OUT: 84×10 + 10 = 850', 540, 1040, { size: 42, weight: 700, family: 'mono', color: YEL, align: 'center', alpha: oc });
  }
  const stP = i === 6 ? 10164 : st.params;
  text(ctx, 'THIS STATION', 130, 1085, { size: 28, weight: 700, family: 'mono', color: 'rgba(232,240,228,0.55)', letterSpacing: 2, alpha: p });
  text(ctx, stP.toLocaleString('en-US') + (i === 6 ? ' + 850' : ''), 130 + 300, 1088, { size: 44, weight: 800, family: 'mono', color: st.params ? YEL : TEAL, alpha: p });
  void tally;
}

function tallyPlate(ctx, env, value) {
  rr(ctx, 270, 118, 540, 78, 10); ctx.fillStyle = '#0c1118'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = YEL; ctx.stroke();
  text(ctx, 'PARAMS', 300, 170, { size: 28, weight: 800, family: 'mono', color: 'rgba(255,255,255,0.6)', letterSpacing: 3 });
  glow(ctx, YEL, 14, () => text(ctx, Math.round(value).toLocaleString('en-US'), 780, 172, { size: 56, weight: 800, family: 'mono', color: YEL, align: 'right' }));
}

function tallyValue(env) {
  const idx = ORDER.indexOf(env.key) - 1;
  if (idx < 0) return 0;
  const l = env.t - env.beat(env.key).start - 0.8;
  const prev = idx === 0 ? 0 : (idx === 6 ? CUM[6] : CUM[idx - 1 + 0]);
  const stages = [0, 156, 156, 2572, 2572, 50692, 60856];
  const prevV = idx === 0 ? 0 : stages[idx - 1];
  let cur = stages[idx];
  if (idx === 6) {
    const oc = clamp(env.cue('fc', 'output') / 1.0);
    cur = lerp(60856, 61706, easeOut(oc));
    return lerp(prevV, 60856, easeOut(clamp(l / 1.4))) * (oc > 0 ? 0 : 1) + (oc > 0 ? cur : 0);
  }
  void prev;
  return lerp(prevV, cur, easeOut(clamp(l / 1.2)));
}

function drawFactory(ctx, t, env) {
  const cam = camPos(env);
  floor(ctx, t, cam);
  belt(ctx, t, cam);
  for (let i = 0; i < ST.length; i++) station(ctx, t, env, i, cam);
  const idx = ORDER.indexOf(env.key) - 1;
  if (idx >= 0 && idx <= 6) chalkboard(ctx, t, env, idx);
  if (env.key === 'hook') {
    const p = easeOutBack(clamp(env.phase('hook').local / 0.5));
    ctx.save(); ctx.translate(540, 1030); ctx.scale(p, p);
    rr(ctx, -440, -90, 880, 180, 18); ctx.fillStyle = '#0c1118'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = YEL; ctx.stroke();
    glow(ctx, YEL, 22, () => text(ctx, '61,706', 0, 36, { size: 140, weight: 800, family: 'mono', color: YEL, align: 'center' }));
    ctx.restore();
    text(ctx, 'LENET-5 · PARAMETER FLOOR TOUR', 540, 120 + 40, { size: 38, weight: 800, family: 'mono', color: 'rgba(255,255,255,0.75)', align: 'center', letterSpacing: 4 });
  } else tallyPlate(ctx, env, tallyValue(env));
}

function drawTotal(ctx, t, env) {
  const ph = env.phase('total');
  ctx.fillStyle = 'rgba(5,7,10,0.88)'; ctx.fillRect(0, 0, W, 1210);
  hazard(ctx, 60, 120, 960, 26);
  text(ctx, 'GRAND TOTAL BOARD', 540, 230, { size: 52, weight: 800, color: '#fff', align: 'center', letterSpacing: 6 });
  const rows = [['C1', 156, YEL], ['C3', 2416, YEL], ['C5', 48120, YEL], ['F6', 10164, '#ff7a45'], ['OUT', 850, '#e8ecf5']];
  const cues = ['one', 'twenty', 'forty', 'ten', 'eight'];
  rows.forEach(([n, v, col], i) => {
    const a = easeOut(clamp(env.cue('total', cues[i]) / 0.6));
    const y = 320 + i * 112;
    text(ctx, n, 110, y + 52, { size: 56, weight: 800, family: 'mono', color: col, alpha: Math.max(a, 0.18) });
    rr(ctx, 250, y, Math.max(6, (v / 48120) * 520 * a), 70, 10); ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
    text(ctx, v.toLocaleString('en-US'), 250 + Math.max(6, (v / 48120) * 520 * a) + 20, y + 54, { size: 48, weight: 800, family: 'mono', color: '#fff', alpha: a });
  });
  const fin = easeOutBack(clamp(env.cue('total', 'sixty') / 0.6));
  ctx.fillStyle = YEL; ctx.fillRect(110, 893, 860, 6);
  if (fin > 0) {
    ctx.save(); ctx.translate(540, 1020); ctx.scale(fin, fin);
    glow(ctx, YEL, 40, () => text(ctx, '61,706', 0, 50, { size: 190, weight: 800, family: 'mono', color: YEL, align: 'center' }));
    ctx.restore();
  }
  void ph;
}

function drawLock(ctx, t, env) {
  ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, W, 1210);
  const names = ['C1', 'S2', 'C3', 'S4', 'C5', 'F6', 'OUT'];
  const vals = [156, 0, 2416, 0, 48120, 10164, 850];
  const k = easeOut(clamp(env.phase('lock').local / 1.0));
  names.forEach((n, i) => {
    const x = 90 + i * 128;
    const h = Math.max(10, (vals[i] / 48120) * 330) * k;
    const hot = i === 4;
    ctx.fillStyle = hot ? YEL : 'rgba(255,255,255,0.22)';
    if (hot) glow(ctx, YEL, 30, () => ctx.fillRect(x, 780 - h, 100, h)); else ctx.fillRect(x, 780 - h, 100, h);
    text(ctx, n, x + 50, 840, { size: 36, weight: 800, family: 'mono', color: hot ? YEL : '#aab', align: 'center' });
  });
  hazard(ctx, 70, 870, 940, 16);
  const c = easeOutBack(clamp(env.cue('lock', 'four') / 0.5));
  glow(ctx, YEL, 36, () => text(ctx, '78%', 540, 330, { size: 260, weight: 800, family: 'mono', color: YEL, align: 'center', alpha: clamp(c) }));
  text(ctx, 'of all weights sit in C5', 540, 410, { size: 52, weight: 800, color: '#fff', align: 'center', alpha: clamp(c) });
  text(ctx, 'conv → pool → conv → pool → FC', 540, 1010, { size: 42, weight: 700, family: 'mono', color: TEAL, align: 'center' });
  text(ctx, 'LeCun 1998 · tanh', 540, 1070, { size: 38, weight: 700, family: 'mono', color: 'rgba(255,255,255,0.6)', align: 'center' });
}

export default defineVideo({
  id: 67,
  backdrop: false,
  draw(ctx, t, env) {
    drawFactory(ctx, t, env);
    if (env.key === 'total') drawTotal(ctx, t, env);
    if (env.key === 'lock') drawLock(ctx, t, env);
    const fade = ctx.createLinearGradient(0, 1150, 0, 1215);
    fade.addColorStop(0, 'rgba(5,7,10,0)'); fade.addColorStop(1, 'rgba(5,7,10,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 1150, W, 770);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.06);
  },
});
