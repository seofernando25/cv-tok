// Q68 · "Elevator to 25,088" — format: elevator-descent (glass tower cross-section, slow descending camera).
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, glow, grain, vignette, rng } from '../lib/kit.js';

const SKY = '#7fd4ff';
const MINT = '#8ff5e1';
const ICE = '#dff4ff';
const FONT_SERIF = "Georgia, 'Times New Roman', serif";
const SHAFT = 130;
const CX = 620;

const FLOORS = [
  { w: 224, ch: 64, rows: 1, shape: '224×224×64', sub: '3 → 64 rooms' },
  { w: 112, ch: 128, rows: 2, shape: '112×112×128' },
  { w: 56, ch: 256, rows: 4, shape: '56×56×256' },
  { w: 28, ch: 512, rows: 8, shape: '28×28×512' },
  { w: 14, ch: 512, rows: 8, shape: '14×14×512' },
];
const PX_PER = 760 / 224;
const ROOM_H = 20;
const TOPS = [];
const HEIGHTS = [];
const PRESS = 110;
let acc = 250;
FLOORS.forEach((f, i) => { const h = 64 + f.rows * 26; TOPS.push(acc); HEIGHTS.push(h); acc += h + PRESS; });
const BASE_TOP = acc; // corridor top
const centers = TOPS.map((t, i) => t + HEIGHTS[i] / 2);
const BASEMENT_Y = BASE_TOP + 150;

function stops(env) {
  const g = (k) => env.beat(k)?.start ?? 0;
  const f5 = g('floor45') + Math.max(0, env.cue('floor45', 'fourteen') >= 0 ? env.t - env.cue('floor45', 'fourteen') - g('floor45') + 0 : 0);
  void f5;
  const tFive = env.cue('floor45', 'fourteen') >= 0 ? env.t - env.cue('floor45', 'fourteen') : 1e9;
  return [[g('floor1'), centers[0]], [g('lift2'), centers[1]], [g('lift3'), centers[2]], [g('floor45'), centers[3]], [tFive - 0.3, centers[4]], [g('basement'), BASEMENT_Y]];
}

function carState(env) {
  let y = BASEMENT_Y, prev = BASEMENT_Y;
  const arr = [];
  for (const [ts, ty] of stops(env)) {
    if (env.t < ts) break;
    y = lerp(prev, ty, easeInOut(clamp((env.t - ts) / 1.4)));
    prev = ty;
    arr.push(ts + 1.4);
  }
  return { y, arrivals: stops(env).map(([ts]) => ts + 1.4) };
}

function floorLabel(env) {
  const k = env.key;
  if (k === 'hook' || k === 'basement' || k === 'lock') return ['B', '7×7×512 → 25,088'];
  if (k === 'floor1') return ['1', '224×224×3 → 64'];
  if (k === 'lift2') return ['2', FLOORS[1].shape];
  if (k === 'lift3') return ['3', FLOORS[2].shape];
  const five = env.cue('floor45', 'fourteen') > -0.1;
  return five ? ['5', FLOORS[4].shape] : ['4', FLOORS[3].shape];
}

function background(ctx, t, camY) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b3b78'); g.addColorStop(0.45, '#0e2350'); g.addColorStop(1, '#040c24');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(4);
  for (let i = 0; i < 60; i++) {
    const x = r() * W, y0 = r() * 3000, sp = 6 + r() * 10, sz = 2 + r() * 3;
    const y = ((y0 - t * sp - camY * 0.2) % 2200 + 2200) % 2200 - 200;
    ctx.fillStyle = `rgba(190,230,255,${0.1 + r() * 0.25})`;
    ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill();
  }
}

function slab(ctx, t, env, i, oy, arrival) {
  const f = FLOORS[i];
  const w = f.w * PX_PER;
  const x = CX - w / 2, y = TOPS[i] + oy, h = HEIGHTS[i];
  const lit = clamp((env.t - arrival + 0.5) / 1.2);
  // body
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(120,200,255,0.20)'); g.addColorStop(1, 'rgba(60,120,200,0.10)');
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = `rgba(160,225,255,${0.35 + 0.5 * lit})`; ctx.stroke();
  // rooms
  const cols = 8;
  const rw = (w - 20) / cols;
  const rowsShown = f.rows;
  const top = y + 54;
  for (let r = 0; r < rowsShown; r++) for (let c = 0; c < cols; c++) {
    const flick = 0.75 + 0.25 * Math.sin(t * 2 + r * 1.3 + c * 0.7);
    ctx.fillStyle = `rgba(255,230,150,${(0.12 + 0.7 * lit) * flick * (0.7 + 0.3 * ((r + c) % 2))})`;
    ctx.fillRect(x + 10 + c * rw + 1, top + r * 26, Math.max(2, rw - 2), ROOM_H);
  }
  // labels
  text(ctx, String(f.w), CX, y + 38, { size: 40, weight: 700, family: 'mono', color: ICE, align: 'center' });
  const lab = `${f.ch} rooms`;
  const lx = Math.min(CX + w / 2 + 16, 700);
  text(ctx, lab, w > 300 ? CX + w / 2 - 24 : lx + 40, w > 300 ? y + 38 : y + h / 2 + 10, { size: 36, weight: 700, family: 'mono', color: MINT, align: w > 300 ? 'right' : 'left', alpha: clamp(lit + 0.2) });
}

function press(ctx, t, env, i, oy, arrival) {
  const a = FLOORS[i], b = FLOORS[i + 1];
  const wa = a.w * PX_PER, wb = b ? b.w * PX_PER : 27 * PX_PER / 1;
  const y = TOPS[i] + oy + HEIGHTS[i], h = PRESS;
  const s = easeInOut(clamp((env.t - arrival - 1.2) / 1.0));
  // funnel
  ctx.beginPath();
  ctx.moveTo(CX - wa / 2, y); ctx.lineTo(CX + wa / 2, y); ctx.lineTo(CX + wb / 2, y + h); ctx.lineTo(CX - wb / 2, y + h); ctx.closePath();
  ctx.fillStyle = `rgba(143,245,225,${0.05 + 0.18 * s})`; ctx.fill();
  ctx.strokeStyle = `rgba(143,245,225,${0.3 + 0.5 * s})`; ctx.lineWidth = 3; ctx.stroke();
  // plates
  const reach = (wa - wb) / 2 * s;
  [-1, 1].forEach((d) => {
    const px = CX + d * (wa / 2 + 40 - reach);
    ctx.fillStyle = '#9fd3ff';
    ctx.fillRect(d < 0 ? px - 26 : px, y + 18, 26, h - 36);
    ctx.fillStyle = 'rgba(159,211,255,0.4)';
    ctx.fillRect(d < 0 ? px - 150 : px + 26, y + 40, 124, 12);
  });
  text(ctx, 'max pool 2×2', CX, y + h / 2 + 12, { size: 30, weight: 700, family: 'mono', color: 'rgba(223,244,255,0.75)', align: 'center', alpha: 0.2 + 0.8 * s });
}

function corridor(ctx, t, env, oy) {
  const y = BASE_TOP + oy;
  rr(ctx, 60, y, 960, 300, 14); ctx.fillStyle = '#071a2a'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(143,245,225,0.6)'; ctx.stroke();
  const k = easeOut(clamp(env.key === 'hook' ? env.phase('hook').local / 1.2 : 1));
  const cols = 48, rows = 7;
  const r = rng(9);
  for (let rr_ = 0; rr_ < rows; rr_++) for (let c = 0; c < cols; c++) {
    const v = r();
    const on = (c + rr_ * 5) / (cols + rows * 5) < k;
    ctx.fillStyle = on ? `rgba(143,245,225,${0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3 + v * 20))})` : 'rgba(143,245,225,0.06)';
    ctx.fillRect(84 + c * 19.5, y + 24 + rr_ * 38, 15, 28);
  }
  text(ctx, '… a corridor of doors …', 540, y + 330, { size: 36, weight: 700, family: 'mono', color: 'rgba(143,245,225,0.7)', align: 'center' });
}

function car(ctx, t, carY, camShift, label) {
  const sy = carY + camShift;
  // shaft + cable
  ctx.fillStyle = 'rgba(160,220,255,0.10)'; ctx.fillRect(SHAFT - 70, -100, 140, H + 200);
  ctx.strokeStyle = 'rgba(223,244,255,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHAFT, -100); ctx.lineTo(SHAFT, sy - 90); ctx.stroke();
  glow(ctx, SKY, 30, () => { rr(ctx, SHAFT - 52, sy - 90, 104, 150, 12); ctx.fillStyle = 'rgba(200,240,255,0.22)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ICE; ctx.stroke(); });
  rr(ctx, SHAFT - 36, sy - 78, 72, 40, 6); ctx.fillStyle = '#06182c'; ctx.fill();
  text(ctx, label, SHAFT, sy - 58, { size: 34, weight: 800, family: 'mono', color: MINT, align: 'center', baseline: 'middle' });
  ctx.fillStyle = ICE; ctx.beginPath(); ctx.arc(SHAFT, sy - 8, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(SHAFT - 14, sy + 8, 28, 40);
}

function hud(ctx, t, env, label) {
  rr(ctx, 230, 120, 770, 110, 20); ctx.fillStyle = 'rgba(4,14,34,0.7)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(143,245,225,0.5)'; ctx.stroke();
  text(ctx, 'FLOOR', 260, 195, { size: 30, weight: 700, family: 'mono', color: 'rgba(223,244,255,0.6)', letterSpacing: 4 });
  text(ctx, label[0], 420, 205, { size: 96, weight: 800, family: 'mono', color: MINT });
  text(ctx, label[1], 980, 190, { size: 44, weight: 700, family: 'mono', color: ICE, align: 'right', maxWidth: 480 });
}

function lockScene(ctx, t, env) {
  const ph = env.phase('lock');
  ctx.fillStyle = 'rgba(3,10,28,0.92)'; ctx.fillRect(0, 280, W, 860);
  const halls = [['4,096', 4096], ['4,096', 4096], ['1,000 classes', 1000]];
  halls.forEach(([n, v], i) => {
    const k = easeOut(clamp((ph.local - 0.4 - i * 1.5) / 0.8));
    const w = (v / 4096) * 760 * k;
    const y = 360 + i * 170;
    rr(ctx, 120, y, Math.max(8, w), 90, 12); ctx.fillStyle = `rgba(143,245,225,${0.25 + 0.2 * i})`; ctx.fill();
    ctx.strokeStyle = MINT; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'FC ' + n, 140, y + 62, { size: 48, weight: 800, family: 'mono', color: ICE, alpha: k });
  });
  const c = easeOutBack(clamp(env.cue('lock', 'narrower') / 0.5));
  if (c > 0) {
    ctx.save(); ctx.translate(540, 940); ctx.scale(c, c);
    glow(ctx, SKY, 30, () => text(ctx, 'narrower · deeper', 0, 0, { size: 84, weight: 800, family: FONT_SERIF.includes('x') ? 'display' : 'display', color: ICE, align: 'center' }));
    ctx.restore();
  }
}

export default defineVideo({
  id: 68,
  backdrop: false,
  draw(ctx, t, env) {
    const { y: carY, arrivals } = carState(env);
    const oy = 0;
    const camShift = 600 - carY;
    background(ctx, t, carY);
    ctx.save();
    ctx.translate(0, camShift);
    for (let i = 0; i < 5; i++) { slab(ctx, t, env, i, oy, arrivals[i] ?? 1e9); press(ctx, t, env, i, oy, arrivals[i] ?? 1e9); }
    corridor(ctx, t, env, oy);
    ctx.restore();
    car(ctx, t, carY, camShift, floorLabel(env)[0]);
    hud(ctx, t, env, floorLabel(env));
    if (env.key === 'hook' || env.key === 'basement') {
      const src = env.key === 'hook' ? env.phase('hook') : env.phase('basement');
      const c = Math.round(lerp(0, 25088, easeOut(clamp((src.local - (env.key === 'hook' ? 0.2 : 1.2)) / 1.4))));
      rr(ctx, 160, 700, 760, 150, 22); ctx.fillStyle = 'rgba(3,10,28,0.78)'; ctx.fill();
      glow(ctx, MINT, 24, () => text(ctx, c.toLocaleString('en-US'), 540, 808, { size: 120, weight: 800, family: 'mono', color: MINT, align: 'center' }));
    }
    if (env.key === 'lock') lockScene(ctx, t, env);
    const fade = ctx.createLinearGradient(0, 1150, 0, 1215);
    fade.addColorStop(0, 'rgba(3,10,28,0)'); fade.addColorStop(1, 'rgba(3,10,28,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 1150, W, 770);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
