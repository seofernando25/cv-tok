// Q133 · "The flow factory" — format: correlation-engine.
// A retro-futuristic sepia brass factory: two conveyor belts feed feature patches into a
// room-sized correlation drum that really compares patch against patch inside a search
// range, stamps scores into a cost volume, and punches cards out the bottom. FlowNetS and
// FlowNetC are two physical input manifolds above the drum. All motion is continuous in t;
// all reveals key off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, setFont, rr, bigType, vignette, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const BRASS = '#C9A227';
const BRASS_D = '#7A5E1E';
const BRASS_L = '#E8CE7A';
const CREAM = '#F2E6C8';
const COPPER = '#B87333';
const AMBER = '#FFB347';
const INK = '#241A10';
const PANEL = '#140E08';
const NIGHT = '#0D0906';

// fixed patch values (deterministic)
const rA = rng(42);
const rB = rng(77);
const A_VALS = Array.from({ length: 9 }, () => 1 + Math.floor(rA() * 9));
const B_VALS = Array.from({ length: 9 }, () => 1 + Math.floor(rB() * 9));

// ── small helpers ──
function tag(ctx, str, x, y, o = {}) {
  const { size = 36, col = CREAM, bg = 'rgba(18,12,7,0.88)', align = 'center', padX = 18, padY = 10, weight = 700, family = 'mono', edge = 'rgba(201,162,39,0.55)' } = o;
  setFont(ctx, { size, weight, family });
  const w = ctx.measureText(str).width + padX * 2;
  const h = size + padY * 2;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(ctx, bx, y - h / 2, w, h, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, str, bx + padX, y + size * 0.36, { size, weight, family, color: col });
}

function arrowHead(ctx, x, y, ang, s, col) {
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(3, s * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - Math.cos(ang - 0.5) * s, y - Math.sin(ang - 0.5) * s);
  ctx.moveTo(x, y);
  ctx.lineTo(x - Math.cos(ang + 0.5) * s, y - Math.sin(ang + 0.5) * s);
  ctx.stroke();
}

function flowArrow(ctx, x, y, fx, fy, len, col, w = 5) {
  const ex = x + fx * len;
  const ey = y + fy * len;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  arrowHead(ctx, ex, ey, Math.atan2(fy, fx), len * 0.42, col);
}

// ── factory set (always on) ──
function drawPipes(ctx, t) {
  const y = 130, h = 30;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#6B5326');
  g.addColorStop(0.4, BRASS);
  g.addColorStop(1, '#4A3A1C');
  ctx.fillStyle = g;
  ctx.fillRect(-20, y, W + 40, h);
  ctx.fillStyle = 'rgba(255,235,180,0.35)';
  ctx.fillRect(-20, y + 4, W + 40, 4);
  for (let x = 60; x < W + 60; x += 190) {
    ctx.fillStyle = BRASS_D;
    rr(ctx, x, y - 12, 26, h + 24, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,235,180,0.25)';
    ctx.fillRect(x + 4, y - 8, 5, h + 16);
  }
  // steam puffs rising off the pipe
  for (let i = 0; i < 9; i++) {
    const life = (t * 35 + i * 47) % 150;
    const x = 90 + i * 112 + Math.sin(t * 0.7 + i * 1.3) * 22;
    const yy = y - 6 - life;
    const r = 12 + life * 0.14;
    ctx.fillStyle = `rgba(230,220,200,${0.10 * (1 - life / 150)})`;
    ctx.beginPath();
    ctx.arc(x, yy, r, 0, TAU);
    ctx.fill();
  }
}

function drawGauge(ctx, x, y, t, i) {
  ctx.fillStyle = BRASS_D;
  ctx.fillRect(x - 6, y - 44 - 26, 12, 30);
  const bg = ctx.createRadialGradient(x - 14, y - 14, 6, x, y, 50);
  bg.addColorStop(0, BRASS_L);
  bg.addColorStop(0.6, BRASS);
  bg.addColorStop(1, '#6B5326');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, TAU);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(x, y, 35, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  for (let k = 0; k <= 8; k++) {
    const a = lerp(-2.3, 2.3, k / 8);
    ctx.lineWidth = k % 4 === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * 26, y - Math.cos(a) * 26);
    ctx.lineTo(x + Math.sin(a) * 32, y - Math.cos(a) * 32);
    ctx.stroke();
  }
  const na = -0.7 + 0.55 * Math.sin(t * 1.1 + i * 2.3) + 0.2 * Math.sin(t * 2.7 + i);
  ctx.strokeStyle = '#8E2F1F';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(na) * 27, y - Math.cos(na) * 27);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, TAU);
  ctx.fill();
}

function patchCard(ctx, x, y, s, tint, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  rr(ctx, -s / 2, -s / 2, s, s, 8);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.strokeStyle = 'rgba(36,26,16,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(36,26,16,0.5)';
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.arc(-s / 6 + i * (s / 3), -s / 6 + j * (s / 3), s * 0.05, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function belt(ctx, t, x0, x1, dir) {
  const y = 555, h = 40;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#3A2C1C');
  g.addColorStop(1, '#241A10');
  ctx.fillStyle = g;
  rr(ctx, x0, y, x1 - x0, h, 8);
  ctx.fill();
  ctx.fillStyle = BRASS_D;
  ctx.fillRect(x0, y - 5, x1 - x0, 6);
  ctx.fillRect(x0, y + h - 1, x1 - x0, 6);
  ctx.strokeStyle = 'rgba(201,162,39,0.30)';
  ctx.lineWidth = 3;
  const off = ((t * 80 * dir) % 44 + 44) % 44;
  for (let x = x0 - 44 + off; x < x1 + 44; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x, y + h - 5);
    ctx.stroke();
  }
}

function drawBelts(ctx, t, env) {
  belt(ctx, t, 40, 360, 1);
  belt(ctx, t, 720, 1040, -1);
  if (env.reached('data') && !env.reached('lock')) return; // chairs replace cards
  for (let i = 0; i < 3; i++) {
    const xl = 70 + ((t * 80 + i * 110) % 260);
    patchCard(ctx, xl, 528, 46, CREAM, Math.sin(t * 2 + i) * 0.06);
    const xr = 1010 - ((t * 80 + i * 110) % 260);
    patchCard(ctx, xr, 528, 46, '#E8C9A0', Math.sin(t * 2 + i * 1.7) * 0.06);
  }
}

function punchCard(ctx, x, y, rot, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  rr(ctx, -48, -30, 96, 60, 6);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = 'rgba(36,26,16,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8E2F1F';
  ctx.fillRect(-48, -30, 10, 60);
  ctx.fillStyle = 'rgba(36,26,16,0.7)';
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.beginPath();
      ctx.arc(-22 + i * 22, -12 + j * 24, 5, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDrum(ctx, t, env) {
  const cx = 540, cy = 660, r = 210;
  // support struts
  ctx.fillStyle = '#2A1F14';
  ctx.fillRect(cx - 150, cy + r - 30, 30, 1010 - (cy + r - 30));
  ctx.fillRect(cx + 120, cy + r - 30, 30, 1010 - (cy + r - 30));
  ctx.fillStyle = BRASS_D;
  ctx.fillRect(cx - 150, cy + r - 30, 30, 8);
  ctx.fillRect(cx + 120, cy + r - 30, 30, 8);
  // body
  const bg = ctx.createRadialGradient(cx - 70, cy - 80, 40, cx, cy, r + 20);
  bg.addColorStop(0, '#8A6D2A');
  bg.addColorStop(0.55, '#5E4A1E');
  bg.addColorStop(1, '#33270F');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  // rim with glow
  const pulse = 0.55 + 0.45 * Math.sin(t * 2.2);
  ctx.save();
  ctx.shadowColor = AMBER;
  ctx.shadowBlur = 18 + 14 * pulse;
  ctx.strokeStyle = BRASS_L;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // rivets
  ctx.fillStyle = BRASS_L;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22), 5, 0, TAU);
    ctx.fill();
  }
  // rotating comparison heads
  for (let i = 0; i < 3; i++) {
    const a = t * 0.9 + (i * TAU) / 3;
    const hx = cx + Math.cos(a) * (r - 52);
    const hy = cy + Math.sin(a) * (r - 52);
    ctx.strokeStyle = '#8A6D2A';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(a);
    rr(ctx, -24, -16, 48, 32, 8);
    ctx.fillStyle = COPPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  // hub
  ctx.fillStyle = '#33270F';
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = BRASS_L;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, TAU);
  ctx.fill();
  // indicator lights
  for (let i = 0; i < 3; i++) {
    const on = 0.5 + 0.5 * Math.sin(t * 3 + i * 2.1);
    const cols = ['#FF5A3C', AMBER, '#7CFF9B'];
    ctx.save();
    ctx.shadowColor = cols[i];
    ctx.shadowBlur = 14 * on;
    ctx.fillStyle = cols[i];
    ctx.globalAlpha = 0.35 + 0.65 * on;
    ctx.beginPath();
    ctx.arc(cx + 152, cy - 70 + i * 62, 10, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // display window
  rr(ctx, 335, 550, 410, 220, 16);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 5;
  ctx.stroke();
  // punch cards ejecting
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.45 + i * 0.2) % 1;
    const x = 540 + Math.sin(i * 2.3) * 170 * ph;
    const y = 872 + ph * 168;
    const rot = Math.sin(i * 1.7) * 0.5 * ph;
    const a = ph < 0.85 ? 1 : (1 - ph) / 0.15;
    punchCard(ctx, x, y, rot, a);
  }
}

function drawRack(ctx) {
  // strut feet + tray
  ctx.fillStyle = '#2A1F14';
  rr(ctx, 180, 1052, 720, 30, 8);
  ctx.fill();
  ctx.fillStyle = BRASS_D;
  ctx.fillRect(180, 1052, 720, 6);
  for (let i = 0; i < 6; i++) {
    punchCard(ctx, 268 + i * 92, 1032, (i - 2.5) * 0.05, 1);
  }
}

function drawTitlePlate(ctx, env) {
  const p = clamp(env.cue('hook', 'dense') / 0.4);
  if (p <= 0) return;
  const fade = env.reached('lock') ? 1 - clamp(env.phase('lock').p * 3) : 1;
  if (fade <= 0) return;
  const s = easeOutBack(p);
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(540, 215);
  ctx.scale(s, s);
  ctx.translate(-540, -215);
  rr(ctx, 340, 178, 400, 74, 12);
  const g = ctx.createLinearGradient(0, 178, 0, 252);
  g.addColorStop(0, BRASS_L);
  g.addColorStop(0.5, BRASS);
  g.addColorStop(1, '#8A6D2A');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = INK;
  for (const [rx, ry] of [[356, 194], [724, 194], [356, 236], [724, 236]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, TAU);
    ctx.fill();
  }
  text(ctx, 'FLOWNET · 2015', 540, 232, { size: 44, weight: 800, family: 'display', color: INK, align: 'center' });
  ctx.restore();
}

// ── era: the hand-cranked machine gets wheeled away ──
function drawEraMachine(ctx, t, env) {
  if (env.reached('flows')) return;
  const ph = env.phase('era');
  const slide = env.reached('era') ? easeInOut(clamp((ph.p - 0.45) / 0.5)) : 0;
  const x = 230 - slide * 640;
  if (x < -280) return;
  ctx.save();
  ctx.translate(x, 0);
  rr(ctx, -90, 880, 180, 90, 10);
  ctx.fillStyle = '#2A1F14';
  ctx.fill();
  ctx.strokeStyle = BRASS_D;
  ctx.lineWidth = 3;
  ctx.stroke();
  const g = ctx.createLinearGradient(-80, 730, 80, 880);
  g.addColorStop(0, '#8A6D2A');
  g.addColorStop(1, '#4A3A1C');
  rr(ctx, -80, 730, 160, 150, 12);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  // crank wheel
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 805, 42, 0, TAU);
  ctx.stroke();
  const a = t * 2.5;
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const aa = a + (i * TAU) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 805);
    ctx.lineTo(Math.cos(aa) * 40, 805 + Math.sin(aa) * 40);
    ctx.stroke();
  }
  ctx.fillStyle = COPPER;
  ctx.beginPath();
  ctx.arc(Math.cos(a) * 40, 805 + Math.sin(a) * 40, 9, 0, TAU);
  ctx.fill();
  text(ctx, 'HAND-TUNED', 0, 712, { size: 36, weight: 800, family: 'mono', color: CREAM, align: 'center', rotation: -0.05 });
  ctx.restore();
}

// ── input manifolds: FlowNetS (one stack) vs FlowNetC (siamese + correlation) ──
function chute(ctx, x0, x1, y0, y1, w0, w1) {
  ctx.beginPath();
  ctx.moveTo(x0 - w0 / 2, y0);
  ctx.lineTo(x0 + w0 / 2, y0);
  ctx.lineTo(x1 + w1 / 2, y1);
  ctx.lineTo(x1 - w1 / 2, y1);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#3A2C1C');
  g.addColorStop(1, '#241A10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = BRASS_D;
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawManifoldS(ctx, t, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  chute(ctx, 540, 540, 340, 452, 300, 150);
  for (let i = 0; i < 4; i++) {
    const y = 352 + ((t * 60 + i * 34) % 96);
    patchCard(ctx, 540, y, 40, i % 2 ? '#E8C9A0' : CREAM, 0);
  }
  ctx.restore();
}

function drawManifoldC(ctx, t, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  chute(ctx, 390, 430, 340, 452, 170, 110);
  chute(ctx, 690, 650, 340, 452, 170, 110);
  // encoder towers
  for (const tx of [390, 690]) {
    for (let i = 0; i < 3; i++) {
      rr(ctx, tx - 52 + i * 6, 372 + i * 22, 104 - i * 12, 18, 5);
      ctx.fillStyle = i % 2 ? COPPER : BRASS_D;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // encoded tokens dropping into the drum
    for (let i = 0; i < 3; i++) {
      const y = 440 + ((t * 70 + i * 30) % 60);
      ctx.fillStyle = AMBER;
      ctx.globalAlpha = alpha * (0.9 - (y - 440) / 90);
      rr(ctx, tx - 8 + (i - 1) * 14, y, 12, 12, 3);
      ctx.fill();
      ctx.globalAlpha = alpha;
    }
  }
  // convergence pipes into the drum top
  ctx.strokeStyle = BRASS_D;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(430, 452);
  ctx.quadraticCurveTo(480, 480, 520, 452);
  ctx.moveTo(650, 452);
  ctx.quadraticCurveTo(600, 480, 560, 452);
  ctx.stroke();
  ctx.restore();
}

function drawManifold(ctx, t, env) {
  if (!env.reached('flows') || env.reached('cost')) return;
  const k = env.reached('flowc') ? easeInOut(clamp(env.phase('flowc').p * 2.2)) : 0;
  if (k < 1) drawManifoldS(ctx, t, 1 - k);
  if (k > 0) drawManifoldC(ctx, t, k);
  const isC = k > 0.5;
  tag(ctx, isC ? 'FLOWNET C · SIAMESE ENCODERS' : 'FLOWNET S · ONE STACKED INPUT', 540, 312, { size: 36 });
}

// ── correlation window: patch vs patch inside the search range ──
function numberPatch(ctx, cx, cy, vals, tint) {
  const s = 120;
  rr(ctx, cx - s / 2, cy - s / 2, s, s, 10);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const x = cx - s / 2 + 20 + i * 40;
      const y = cy - s / 2 + 20 + j * 40;
      ctx.strokeStyle = 'rgba(36,26,16,0.25)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 20, y - 20, 40, 40);
      text(ctx, String(vals[j * 3 + i]), x, y + 13, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center' });
    }
  }
}

function drawCorrWindow(ctx, t, env) {
  const inCorr = env.reached('corr') && !env.reached('cost');
  if (!inCorr) {
    const g = ctx.createRadialGradient(540, 660, 20, 540, 660, 200);
    g.addColorStop(0, 'rgba(255,179,71,0.16)');
    g.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = g;
    ctx.fillRect(335, 550, 410, 220);
    text(ctx, 'CORRELATION DRUM', 540, 672, { size: 36, weight: 700, family: 'mono', color: 'rgba(242,230,200,0.45)', align: 'center' });
    return;
  }
  const ph = env.phase('corr');
  const idx = Math.min(8, Math.floor(clamp(ph.p) * 9));
  const dx = (idx % 3) - 1;
  const dy = Math.floor(idx / 3) - 1;
  // search range bracket
  ctx.save();
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(556, 578, 178, 164);
  ctx.restore();
  numberPatch(ctx, 425, 660, A_VALS, CREAM);
  numberPatch(ctx, 645 + dx * 22, 660 + dy * 22, B_VALS, '#E8C9A0');
  // comparison head clamped between the patches
  ctx.fillStyle = COPPER;
  rr(ctx, 516, 596, 16, 128, 6);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = BRASS_L;
  ctx.fillRect(510, 640, 28, 12);
  ctx.fillRect(510, 668, 28, 12);
  const score = (0.95 - 0.12 * (dx - 1) * (dx - 1) - 0.12 * dy * dy).toFixed(2);
  tag(ctx, `MATCH ${score}`, 420, 812, { size: 36, col: AMBER });
  tag(ctx, 'SEARCH RANGE', 690, 812, { size: 36 });
}

// ── cost volume score board ──
function drawCostBoard(ctx, t, env) {
  if (!env.reached('cost') || env.reached('decoder')) return;
  const ph = env.phase('cost');
  const appear = easeOutBack(clamp(ph.p * 4));
  ctx.save();
  ctx.translate(540, 640);
  ctx.scale(0.9 + 0.1 * appear, 0.9 + 0.1 * appear);
  ctx.translate(-540, -640);
  rr(ctx, 200, 350, 680, 560, 20);
  ctx.fillStyle = '#2A1F14';
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 6;
  ctx.stroke();
  rr(ctx, 222, 372, 636, 516, 12);
  ctx.fillStyle = PANEL;
  ctx.fill();
  tag(ctx, 'COST VOLUME', 540, 330, { size: 40, col: AMBER });
  const cell = 64, ox = 316, oy = 400;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const ap = clamp((ph.p - ((r + c) / 14) * 0.7) / 0.15);
      if (ap <= 0) continue;
      const dx = c - 3, dy = r - 3;
      const score = Math.exp(-((dx - 2) * (dx - 2) + (dy - 1) * (dy - 1)) / 6);
      const noise = 0.85 + 0.15 * rng(c * 31 + r * 7 + 5)();
      const v = clamp(score * noise) * ap;
      rr(ctx, ox + c * cell + 3, oy + r * cell + 3, cell - 6, cell - 6, 8);
      ctx.fillStyle = mix('#2A1F14', AMBER, v);
      ctx.fill();
    }
  }
  // peak marker at candidate motion (2, 1)
  if (ph.p > 0.7) {
    const px = ox + 5 * cell + cell / 2;
    const py = oy + 4 * cell + cell / 2;
    const k = easeOutBack(clamp((ph.p - 0.7) / 0.2));
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(k, k);
    ctx.strokeStyle = '#FF5A3C';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, TAU);
    ctx.stroke();
    ctx.restore();
    tag(ctx, 'BEST MATCH', px, py + 62, { size: 36, col: '#FF5A3C' });
  }
  text(ctx, 'DY', 268, 396, { size: 36, weight: 700, family: 'mono', color: CREAM });
  text(ctx, 'DX', 540, 896, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
  ctx.restore();
}

// ── encoder-decoder with skip connections ──
function drawDecoder(ctx, t, env) {
  if (!env.reached('decoder') || env.reached('refine')) return;
  const ph = env.phase('decoder');
  tag(ctx, 'ENCODER-DECODER · SKIP CONNECTIONS', 540, 312, { size: 36 });
  const stages = [
    { n: 4, x: 390, y: 370, w: 300, h: 140, label: 'COARSE' },
    { n: 6, x: 340, y: 560, w: 400, h: 160, label: 'MID' },
    { n: 8, x: 290, y: 770, w: 500, h: 180, label: 'FINE' },
  ];
  // skip pipes first (behind plates)
  for (let si = 0; si < 2; si++) {
    const a = stages[si];
    const b = stages[si + 1];
    const ap = clamp((ph.p - 0.15 - si * 0.15) / 0.25);
    if (ap <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 8;
    ctx.setLineDash([18, 14]);
    ctx.lineDashOffset = -t * 50;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y + a.h / 2);
    ctx.bezierCurveTo(a.x - 130, a.y + a.h / 2, b.x - 130, b.y + b.h / 2, b.x, b.y + b.h / 2);
    ctx.stroke();
    ctx.restore();
  }
  stages.forEach((s, si) => {
    const ap = easeOutBack(clamp((ph.p - si * 0.18) / 0.25));
    if (ap <= 0) return;
    ctx.save();
    ctx.globalAlpha *= clamp(ap);
    rr(ctx, s.x, s.y, s.w, s.h, 14);
    ctx.fillStyle = '#2A1F14';
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 4;
    ctx.stroke();
    const cw = s.w / s.n, ch = s.h / s.n;
    const refine = clamp((ph.p - si * 0.18) / 0.35);
    for (let i = 0; i < s.n; i++) {
      for (let j = 0; j < s.n; j++) {
        const x = s.x + (i + 0.5) * cw;
        const y = s.y + (j + 0.5) * ch + 14;
        const ang = lerp(0.9 - si * 0.25, 0.32, refine) + Math.sin(i * 1.7 + j * 2.3) * 0.12 * (1 - refine);
        const len = Math.min(cw, ch) * 0.30;
        flowArrow(ctx, x, y, Math.cos(ang), Math.sin(ang), len, si === 2 ? AMBER : CREAM, 4);
      }
    }
    text(ctx, s.label, s.x + 16, s.y + 38, { size: 36, weight: 700, family: 'mono', color: BRASS_L });
    ctx.restore();
  });
  // upsample chevrons between stages
  for (const cy of [535, 745]) {
    const ap = clamp((ph.p - 0.3) / 0.2);
    if (ap <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= ap;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    const off = (t * 60) % 24;
    for (let k = 0; k < 2; k++) {
      const y = cy - 12 + k * 24 + off * 0.4;
      ctx.beginPath();
      ctx.moveTo(540 - 26, y - 10);
      ctx.lineTo(540, y + 8);
      ctx.lineTo(540 + 26, y - 10);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── variational refinement: a buffing wheel sharpens the boundary ──
function drawRefine(ctx, t, env) {
  if (!env.reached('refine') || env.reached('data')) return;
  const ph = env.phase('refine');
  tag(ctx, 'VARIATIONAL REFINEMENT', 540, 312, { size: 36 });
  rr(ctx, 140, 400, 800, 440, 18);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.stroke();
  // the motion boundary
  ctx.save();
  ctx.strokeStyle = 'rgba(242,230,200,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(540, 420);
  ctx.lineTo(540, 820);
  ctx.stroke();
  ctx.restore();
  const wx = 140 + easeInOut(clamp(ph.p * 1.1)) * 800;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 4; j++) {
      const x = 185 + i * 100;
      const y = 470 + j * 92;
      const sharp = x < wx;
      let fx, fy;
      if (sharp) {
        fx = x < 540 ? 1 : -1;
        fy = x < 540 ? 0.15 : -0.15;
      } else {
        const k = clamp(1 - Math.abs(x - 540) / 90) * 0.85;
        fx = lerp(x < 540 ? 1 : -1, 0, k);
        fy = lerp(x < 540 ? 0.15 : -0.15, 0, k);
      }
      flowArrow(ctx, x, y, fx, fy, 34, sharp ? AMBER : 'rgba(242,230,200,0.4)', 5);
    }
  }
  // buffing wheel riding the wipe line
  if (ph.p > 0.02 && ph.p < 0.98) {
    ctx.save();
    ctx.translate(wx, 620);
    ctx.rotate(t * 8);
    ctx.fillStyle = COPPER;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
    // sparks
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + t * 3;
      const d = 52 + ((t * 90 + i * 37) % 40);
      ctx.strokeStyle = `rgba(255,179,71,${0.7 - (d - 52) / 60})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(a) * 46, 620 + Math.sin(a) * 46);
      ctx.lineTo(wx + Math.cos(a) * d, 620 + Math.sin(a) * d);
      ctx.stroke();
    }
  }
  tag(ctx, 'BOUNDARIES SHARPEN', 540, 885, { size: 36, col: AMBER });
}

// ── Flying Chairs training data ──
function drawChair(ctx, x, y, s, rot, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  rr(ctx, -24, -8, 48, 14, 4);
  ctx.fill();
  ctx.stroke();
  rr(ctx, -24, -40, 11, 34, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-19, 6, 7, 20);
  ctx.fillRect(12, 6, 7, 20);
  ctx.restore();
}

function drawChairs(ctx, t, env) {
  if (!env.reached('data') || env.reached('lock')) return;
  tag(ctx, 'FLYING CHAIRS · DENSE GROUND TRUTH', 540, 312, { size: 36 });
  for (let i = 0; i < 3; i++) {
    const xl = 70 + ((t * 90 + i * 110) % 260);
    drawChair(ctx, xl, 516, 0.9, Math.sin(t * 2 + i) * 0.25, CREAM);
    flowArrow(ctx, xl - 46, 516, -1, 0, 26, 'rgba(255,179,71,0.7)', 4);
    const xr = 1010 - ((t * 90 + i * 110) % 260);
    drawChair(ctx, xr, 516, 0.9, Math.sin(t * 2 + i * 1.7) * 0.25, '#E8C9A0');
    flowArrow(ctx, xr + 46, 516, 1, 0, 26, 'rgba(255,179,71,0.7)', 4);
  }
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.22 + i * 0.33) % 1;
    const x = lerp(-90, 1170, p);
    const y = 420 + Math.sin(p * TAU + i * 2) * 55;
    for (let k = 3; k >= 1; k--) {
      const pk = Math.max(0, p - k * 0.035);
      drawChair(ctx, lerp(-90, 1170, pk), 420 + Math.sin(pk * TAU + i * 2) * 55, 1, pk * 6 + i, `rgba(232,201,160,${0.10 * (4 - k)})`);
    }
    drawChair(ctx, x, y, 1.05, p * 6 + i, '#E8C9A0');
    flowArrow(ctx, x - 60, y + 34, -1, 0.1, 34, 'rgba(255,179,71,0.8)', 5);
  }
}

// ── closing banner ──
function drawLock(ctx, env) {
  if (!env.reached('lock')) return;
  const p = clamp(env.cue('lock', 'first') / 0.45);
  if (p <= 0) return;
  const s = easeOutBack(p);
  ctx.save();
  ctx.translate(540, 400);
  ctx.scale(s, s);
  ctx.translate(-540, -400);
  rr(ctx, 140, 285, 800, 230, 18);
  const g = ctx.createLinearGradient(0, 285, 0, 515);
  g.addColorStop(0, '#3A2C18');
  g.addColorStop(1, '#241A10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = BRASS_L;
  for (const [rx, ry] of [[162, 307], [918, 307], [162, 493], [918, 493]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 6, 0, TAU);
    ctx.fill();
  }
  bigType(ctx, 'flow, learned', 540, 368, { size: 64, weight: 800, family: 'display', color: CREAM, p: clamp(env.cue('lock', 'first') / 0.5), mode: 'rise' });
  bigType(ctx, 'end to end', 540, 448, { size: 64, weight: 800, family: 'display', color: AMBER, p: clamp(env.cue('lock', 'end') / 0.5), mode: 'rise' });
  const p3 = clamp(env.cue('lock', 'pwc') / 0.5);
  if (p3 > 0) {
    text(ctx, 'PWC-NET · RAFT · FLOWFORMER', 540, 500, { size: 36, weight: 700, family: 'mono', color: BRASS_L, align: 'center', alpha: p3 });
  }
  ctx.restore();
}

export default defineVideo({
  id: 133,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#241A10');
    g.addColorStop(0.55, '#1A120B');
    g.addColorStop(1, NIGHT);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(540, 640, 80, 540, 640, 760);
    rg.addColorStop(0, 'rgba(255,179,71,0.10)');
    rg.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, 1200);
    drawPipes(ctx, t);
    drawGauge(ctx, 150, 215, t, 0);
    drawGauge(ctx, 930, 215, t, 1);
    drawTitlePlate(ctx, env);
    drawEraMachine(ctx, t, env);
    drawBelts(ctx, t, env);
    drawManifold(ctx, t, env);
    drawDrum(ctx, t, env);
    drawCorrWindow(ctx, t, env);
    drawCostBoard(ctx, t, env);
    drawDecoder(ctx, t, env);
    drawRefine(ctx, t, env);
    drawChairs(ctx, t, env);
    drawRack(ctx);
    drawLock(ctx, env);
    // night falls below the rack: caption + meta bands stay dark
    const ng = ctx.createLinearGradient(0, 1120, 0, 1260);
    ng.addColorStop(0, 'rgba(13,9,6,0)');
    ng.addColorStop(1, 'rgba(13,9,6,1)');
    ctx.fillStyle = ng;
    ctx.fillRect(0, 1120, W, 140);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 1260, W, H - 1260);
    vignette(ctx, 0.4);
  },
});
