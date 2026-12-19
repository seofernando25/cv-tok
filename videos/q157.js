// Q157 · "Squeeze Before You Chop" — inception-arithmetic. A steel kitchen line where a stream of
// ingredient tokens really flows: 192 channels enter tall, a 1x1 prep station squeezes them to 16,
// the 5x5 chop stamps them into 32, and the weight counter really sums 3,072 + 12,800 = 15,872.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, rng, commas, text, line, circle, rr, vignette, grain, withAlpha } from '../lib/kit.js';

const MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
const SANS = 'Inter, Helvetica, Arial, sans-serif';
const STEEL_HI = '#3a424e';
const STEEL_LO = '#222831';
const AMBER = '#ffb23e';
const GREEN = '#7fe0a8';
const CORAL = '#ff7a45';
const CHALK = '#e8e4d8';
const BELT_Y = 672;

// ── per-beat state ───────────────────────────────────────────────────────────
const SPEED = { hook: 100, recipe: 70, prep: 80, math1: 55, math2: 55, total: 110, module: 70, lock: 90 };
const BOARD = {
  hook: [],
  recipe: ['old: 5x5 conv', '192 -> 32 ch', '5*5*192*32=153,600'],
  prep: ['insert 1x1 prep', '192 -> 16 ch', '1x1 keeps picture'],
  math1: ['prep: 192*16', '= 3,072 weights'],
  math2: ['chop: 5*5*16*32', '= 12,800 weights'],
  total: ['3,072 + 12,800', '= 15,872 weights', '~10x fewer!'],
  module: ['inception module:', '1x1|3x3|5x5|pool', 'concat branches'],
  lock: ['squeeze first,', 'chop second'],
};

function state(env) {
  const k = env.key;
  const ph = env.phase(k);
  const local = Math.max(0, ph.local);
  const dur = Math.max(0.01, ph.dur);
  const st = { key: k, local, dur, speed: SPEED[k] || 70, badge: 0, chopActive: false };
  if (k === 'recipe') st.count = 153600 * easeOut(clamp(local / (0.7 * dur)));
  if (k === 'math1') st.count = 3072 * easeOut(clamp(local / (0.6 * dur)));
  if (k === 'math2') st.count = 12800 * easeOut(clamp(local / (0.6 * dur)));
  if (k === 'total') {
    st.count = 15872 * easeOut(clamp(local / (0.5 * dur)));
    st.badge = easeOutBack(clamp((local - 0.3) / 0.5));
    st.chopActive = true;
  }
  if (k === 'math2') st.chopActive = true;
  if (k === 'module' || k === 'lock') { st.count = 15872; st.badge = 1; }
  if (k === 'hook') st.count = 153600;
  return st;
}

// ── room ─────────────────────────────────────────────────────────────────────
function drawRoom(ctx, t) {
  ctx.fillStyle = '#0a0e12';
  ctx.fillRect(0, 0, W, H);
  // tiled wall
  const wall = ctx.createLinearGradient(0, 120, 0, 560);
  wall.addColorStop(0, '#122422');
  wall.addColorStop(1, '#0c1a1c');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 120, W, 440);
  for (let row = 0; row < 10; row++) {
    const y = 120 + row * 44;
    line(ctx, 0, y, W, y, { color: 'rgba(255,255,255,0.045)', width: 2 });
    const off = row % 2 ? 60 : 0;
    for (let x = off; x < W; x += 120) line(ctx, x, y, x, y + 44, { color: 'rgba(255,255,255,0.045)', width: 2 });
  }
  // warm lamp cones
  for (const lx of [320, 760]) {
    const g = ctx.createLinearGradient(0, 120, 0, 560);
    g.addColorStop(0, 'rgba(255,190,110,0.13)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lx - 26, 120);
    ctx.lineTo(lx + 26, 120);
    ctx.lineTo(lx + 150, 560);
    ctx.lineTo(lx - 150, 560);
    ctx.closePath();
    ctx.fill();
    circle(ctx, lx, 132, 16, { fill: 'rgba(255,214,150,0.85)' });
    circle(ctx, lx, 132, 34, { fill: 'rgba(255,190,110,0.18)' });
  }
  // counter surface (the line the belt sits on)
  const surf = ctx.createLinearGradient(0, 560, 0, 740);
  surf.addColorStop(0, '#39414c');
  surf.addColorStop(0.25, '#2b323b');
  surf.addColorStop(1, '#1c2128');
  ctx.fillStyle = surf;
  ctx.fillRect(0, 560, W, 180);
  line(ctx, 0, 560, W, 560, { color: 'rgba(220,235,255,0.28)', width: 3 });
  const r = rng(53);
  for (let i = 0; i < 26; i++) {
    const y = 566 + r() * 168;
    line(ctx, r() * W * 0.5, y, W * 0.5 + r() * W * 0.5, y, { color: `rgba(220,235,255,${0.02 + r() * 0.025})`, width: 1 + r() * 2 });
  }
  // counter front (steel cabinets)
  const front = ctx.createLinearGradient(0, 740, 0, 1150);
  front.addColorStop(0, '#2b323a');
  front.addColorStop(0.2, '#1d2228');
  front.addColorStop(1, '#0e1114');
  ctx.fillStyle = front;
  ctx.fillRect(0, 740, W, 410);
  line(ctx, 0, 740, W, 740, { color: 'rgba(200,220,255,0.22)', width: 3 });
  for (let i = 0; i < 30; i++) {
    const y = 750 + r() * 380;
    line(ctx, r() * W * 0.5, y, W * 0.5 + r() * W * 0.5, y, { color: `rgba(200,220,255,${0.012 + r() * 0.018})`, width: 1 + r() * 2 });
  }
  for (let x = 118; x < W; x += 236) {
    line(ctx, x, 900, x, 1140, { color: 'rgba(0,0,0,0.35)', width: 3 });
    rr(ctx, x + 88, 950, 60, 10, 5);
    ctx.fillStyle = '#3a424e';
    ctx.fill();
  }
  // ticket rail with order tickets
  line(ctx, 64, 792, 1016, 792, { color: '#4a5462', width: 6 });
  const tickets = [[130, -0.03], [430, 0.02], [730, -0.015]];
  tickets.forEach(([tx, rot], i) => {
    ctx.save();
    ctx.translate(tx + 50, 792);
    ctx.rotate(rot + Math.sin(t * 0.7 + i * 2) * 0.008);
    rr(ctx, -50, 0, 100, 104, 4);
    ctx.fillStyle = '#e8e0cc';
    ctx.fill();
    rr(ctx, -50, 0, 100, 24, 4);
    ctx.fillStyle = '#c0392b';
    ctx.fill();
    ctx.fillStyle = 'rgba(60,50,40,0.55)';
    for (let l = 0; l < 4; l++) ctx.fillRect(-38, 36 + l * 16, 56 + ((i + l) % 3) * 12, 5);
    ctx.restore();
  });
  // calm dark below the action
  const f = ctx.createLinearGradient(0, 1140, 0, 1400);
  f.addColorStop(0, 'rgba(6,8,10,0)');
  f.addColorStop(1, 'rgba(6,8,10,0.97)');
  ctx.fillStyle = f;
  ctx.fillRect(0, 1140, W, H - 1140);
  ctx.fillStyle = '#06080a';
  ctx.fillRect(0, 1400, W, H - 1400);
}

// ── hanging copper pots ──────────────────────────────────────────────────────
function drawPots(ctx, t) {
  line(ctx, 64, 455, 1016, 455, { color: '#4a5462', width: 8 });
  line(ctx, 64, 451, 1016, 451, { color: 'rgba(220,235,255,0.18)', width: 2 });
  const xs = [130, 300, 560, 900];
  xs.forEach((px, i) => {
    const sway = Math.sin(t * 0.8 + i * 1.7) * 0.03;
    ctx.save();
    ctx.translate(px, 455);
    ctx.rotate(sway);
    line(ctx, 0, 0, 0, 22, { color: '#6a7482', width: 6 });
    // copper body: wide ellipse + rim
    const g = ctx.createRadialGradient(-12, 52, 6, 0, 62, 44);
    g.addColorStop(0, '#e0954f');
    g.addColorStop(0.6, '#b87333');
    g.addColorStop(1, '#6e421c');
    ctx.beginPath();
    ctx.ellipse(0, 62, 38, 27, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#5a3416';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 40, 38, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8a5a28';
    ctx.fill();
    ctx.strokeStyle = '#d9a05a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 40, 28, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2410';
    ctx.fill();
    ctx.restore();
  });
}

// ── chalkboard ───────────────────────────────────────────────────────────────
function drawBoard(ctx, env, st) {
  const bx = 64, by = 150, bw = 436, bh = 280;
  rr(ctx, bx - 12, by - 12, bw + 24, bh + 24, 10);
  ctx.fillStyle = '#3a2a18';
  ctx.fill();
  rr(ctx, bx, by, bw, bh, 6);
  ctx.fillStyle = '#101c14';
  ctx.fill();
  text(ctx, 'recipe card', bx + 22, by + 44, { size: 36, weight: 700, family: MONO, color: CHALK, alpha: 0.5 });
  line(ctx, bx + 22, by + 56, bx + 210, by + 56, { color: withAlpha(CHALK, 0.3), width: 3 });
  const lines = BOARD[env.key] || [];
  lines.forEach((ln, i) => {
    const a = easeOut(clamp((st.local - 0.25 - i * 0.5) / 0.6));
    if (a <= 0) return;
    const hot = ln.includes('10x') || ln.includes('15,872');
    text(ctx, ln, bx + 22, by + 104 + i * 56, {
      size: 36, weight: 500, family: MONO,
      color: hot ? '#ffd98a' : CHALK, alpha: a * 0.92,
    });
  });
}

// ── LED weight counter ───────────────────────────────────────────────────────
function drawCounter(ctx, t, env, st) {
  const px = 540, py = 150, pw = 476, ph = 280;
  rr(ctx, px, py, pw, ph, 16);
  ctx.fillStyle = '#0a0f0d';
  ctx.fill();
  ctx.strokeStyle = '#2a3a30';
  ctx.lineWidth = 3;
  ctx.stroke();
  const sx = px + 16, sy = py + 16, sw = pw - 32, sh = ph - 32;
  rr(ctx, sx, sy, sw, sh, 10);
  ctx.fillStyle = '#06120c';
  ctx.fill();
  ctx.fillStyle = 'rgba(120,255,180,0.03)';
  for (let y = sy; y < sy + sh; y += 6) ctx.fillRect(sx, y, sw, 2);
  const cx = sx + sw / 2;
  const k = env.key;
  const tag = (str, col) => text(ctx, str, sx + 24, sy + 56, { size: 36, weight: 700, family: MONO, color: col });
  if (k === 'hook' || k === 'recipe') {
    const pulse = k === 'hook' ? 0.7 + 0.3 * Math.sin(t * 6) : 1;
    tag('OLD RECIPE', '#ff8a8a');
    text(ctx, commas(Math.round(st.count || 0)), cx, sy + 168, { size: 72, weight: 700, family: MONO, color: '#ff6a6a', align: 'center', alpha: pulse });
    text(ctx, '5x5 straight through', cx, sy + 226, { size: 36, weight: 400, family: MONO, color: '#7fa88f', align: 'center' });
  } else if (k === 'prep') {
    tag('1x1 PREP', AMBER);
    text(ctx, '192 ch', cx, sy + 140, { size: 64, weight: 700, family: MONO, color: '#ff8a8a', align: 'center' });
    line(ctx, cx, sy + 162, cx, sy + 196, { color: AMBER, width: 6 });
    line(ctx, cx - 14, sy + 184, cx, sy + 200, { color: AMBER, width: 6 });
    line(ctx, cx + 14, sy + 184, cx, sy + 200, { color: AMBER, width: 6 });
    text(ctx, '16 ch', cx, sy + 246, { size: 64, weight: 700, family: MONO, color: GREEN, align: 'center' });
  } else if (k === 'math1') {
    tag('PREP COST', AMBER);
    text(ctx, commas(Math.round(st.count || 0)), cx, sy + 176, { size: 72, weight: 700, family: MONO, color: AMBER, align: 'center' });
  } else if (k === 'math2') {
    tag('CHOP COST', AMBER);
    text(ctx, '3,072  +', cx, sy + 130, { size: 48, weight: 500, family: MONO, color: '#7fa88f', align: 'center' });
    text(ctx, commas(Math.round(st.count || 0)), cx, sy + 216, { size: 72, weight: 700, family: MONO, color: AMBER, align: 'center' });
  } else if (k === 'total' || k === 'lock') {
    tag('NEW TOTAL', GREEN);
    text(ctx, commas(Math.round(st.count || 0)), cx, sy + 172, { size: 72, weight: 700, family: MONO, color: GREEN, align: 'center' });
  } else if (k === 'module') {
    tag('INCEPTION', AMBER);
    const chips = ['1x1', '3x3', '5x5', 'pool'];
    chips.forEach((c, i) => {
      const chx = sx + 40 + i * 100;
      rr(ctx, chx, sy + 96, 84, 56, 10);
      ctx.fillStyle = 'rgba(255,178,62,0.12)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(AMBER, 0.6);
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, c, chx + 42, sy + 136, { size: 36, weight: 700, family: MONO, color: AMBER, align: 'center' });
    });
    text(ctx, 'concat channels', cx, sy + 216, { size: 36, weight: 500, family: MONO, color: GREEN, align: 'center' });
  }
  // 10x badge slams in at the total and stays
  if (st.badge > 0) {
    ctx.save();
    ctx.translate(911, 202);
    ctx.rotate(-0.14);
    const s = lerp(1.8, 1, clamp(st.badge));
    ctx.scale(s, s);
    ctx.globalAlpha *= clamp(st.badge * 1.5);
    rr(ctx, -105, -32, 210, 64, 12);
    ctx.fillStyle = CORAL;
    ctx.fill();
    ctx.strokeStyle = '#ffd0b0';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '10x LESS', 0, 15, { size: 44, weight: 800, family: SANS, color: '#fff4ec', align: 'center' });
    ctx.restore();
  }
}

// ── conveyor belt + token flow ───────────────────────────────────────────────
function tokenAt(ctx, x, y, col, alpha = 1, s = 10) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = col;
  ctx.shadowColor = col;
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.roundRect(x - s / 2, y - s / 2, s, s, 3);
  ctx.fill();
  ctx.restore();
}

function drawBelt(ctx, t, speed) {
  rr(ctx, 80, 680, 920, 40, 8);
  ctx.fillStyle = '#1a1d22';
  ctx.fill();
  ctx.strokeStyle = '#2e333c';
  ctx.lineWidth = 2;
  ctx.stroke();
  const off = (t * speed * 0.6) % 40;
  for (let x = 80 + off; x < 1000; x += 40) {
    line(ctx, x, 684, x, 716, { color: 'rgba(255,255,255,0.07)', width: 3 });
  }
  for (const rx of [80, 1000]) {
    circle(ctx, rx, 700, 22, { fill: '#2a2f36', stroke: '#4a525e', width: 3 });
    circle(ctx, rx, 700, 7, { fill: '#4a525e' });
  }
}

// tokens are drawn AFTER the station housings so the funnel shows inside its window
function drawFlow(ctx, t, speed) {
  const COL = 32;
  // infeed: 8 rows = 192 channels, flowing right
  for (let r = 0; r < 8; r++) {
    const y = BELT_Y - r * 16;
    for (let i = 0; i < 10; i++) {
      const x = 90 + ((t * speed + i * COL + r * 11) % 300);
      if (x < 386) tokenAt(ctx, x, y, AMBER, 0.85);
    }
  }
  // funnel inside the prep machine window: rows converge to one
  ctx.save();
  ctx.beginPath();
  ctx.rect(402, 548, 76, 142);
  ctx.clip();
  for (let r = 0; r < 8; r++) {
    for (let i = 0; i < 4; i++) {
      const x = 390 + ((t * speed + i * COL + r * 11) % 100);
      const u = clamp((x - 390) / 100);
      const y = lerp(BELT_Y - r * 16, BELT_Y, u * u);
      tokenAt(ctx, x, y, AMBER, 0.95);
    }
  }
  ctx.restore();
  // thin stream between the stations: 1 row = 16 channels
  for (let i = 0; i < 5; i++) {
    const x = 490 + ((t * speed + i * COL) % 140);
    tokenAt(ctx, x, BELT_Y, AMBER, 0.9);
  }
  // after the chop: 2 rows = 32 channels, greener (product)
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 3; i++) {
      const x = 770 + ((t * speed + i * COL + r * 15) % 96);
      tokenAt(ctx, x, BELT_Y - r * 16, GREEN, 0.9);
    }
  }
}

// ── stations ─────────────────────────────────────────────────────────────────
function steelBox(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, STEEL_HI);
  g.addColorStop(1, STEEL_LO);
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#5a6472';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawStations(ctx, t, env, st) {
  // prep station (1x1 bottleneck) with a dark window the funnel shows through
  steelBox(ctx, 390, 540, 100, 160);
  rr(ctx, 402, 548, 76, 142, 6);
  ctx.fillStyle = '#0a0d10';
  ctx.fill();
  ctx.strokeStyle = '#4a5462';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '1x1 prep', 440, 522, { size: 36, weight: 700, family: SANS, color: AMBER, align: 'center' });
  // chop station (5x5 conv) with blade grid
  steelBox(ctx, 630, 520, 140, 180);
  const active = st.chopActive;
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const bx = 648 + j * 24, by = 540 + i * 24;
      const flash = active ? 0.55 + 0.45 * Math.sin(t * 10 + i * 1.3 + j * 0.7) : 0.25;
      rr(ctx, bx, by, 18, 18, 4);
      ctx.fillStyle = withAlpha(active ? '#ffd98a' : '#4a5464', flash);
      ctx.fill();
      ctx.strokeStyle = '#6a7486';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  text(ctx, '5x5 chop', 700, 502, { size: 36, weight: 700, family: SANS, color: AMBER, align: 'center' });
  // output crates
  for (const [cy, label] of [[628, null], [576, '32 ch']]) {
    rr(ctx, 872, cy, 108, 48, 6);
    ctx.fillStyle = '#6a4a2a';
    ctx.fill();
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    line(ctx, 872, cy + 16, 980, cy + 16, { color: 'rgba(0,0,0,0.25)', width: 2 });
    line(ctx, 872, cy + 32, 980, cy + 32, { color: 'rgba(0,0,0,0.25)', width: 2 });
    if (label) text(ctx, label, 926, cy + 36, { size: 36, weight: 700, family: MONO, color: '#ffd98a', align: 'center' });
  }
  // channel placards on the counter front
  text(ctx, '192 channels', 240, 772, { size: 36, weight: 700, family: MONO, color: AMBER, align: 'center' });
  text(ctx, '16 channels', 560, 772, { size: 36, weight: 700, family: MONO, color: GREEN, align: 'center' });
  text(ctx, '32 channels', 830, 772, { size: 36, weight: 700, family: MONO, color: GREEN, align: 'center' });
}

// ── sparks + steam ───────────────────────────────────────────────────────────
function drawSparks(ctx, t, st) {
  if (!st.chopActive) return;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 3;
    const len = 12 + 10 * Math.abs(Math.sin(t * 17 + i * 2.1));
    const sx = 700 + Math.cos(a) * 44, sy = 662 + Math.sin(a) * 12;
    line(ctx, sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len * 0.5, { color: '#ffd98a', width: 3, alpha: 0.8 });
  }
}

const STEAM = (() => {
  const r = rng(97);
  return Array.from({ length: 16 }, () => ({ x: r(), ph: r() * 200, sp: 24 + r() * 30, rad: 10 + r() * 14, drift: r() * 2 - 1 }));
})();
function drawSteam(ctx, t) {
  for (const p of STEAM) {
    const rise = (t * p.sp + p.ph) % 200;
    const y = 660 - rise;
    const x = 700 + (p.x - 0.5) * 260 + Math.sin(t * 0.9 + p.ph) * 18 * p.drift;
    const a = 0.10 * (1 - rise / 200);
    circle(ctx, x, y, p.rad * (0.6 + rise / 300), { fill: `rgba(230,240,255,${a})` });
  }
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 157,
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env);
    drawRoom(ctx, t);
    drawPots(ctx, t);
    drawBoard(ctx, env, st);
    drawCounter(ctx, t, env, st);
    drawBelt(ctx, t, st.speed);
    drawStations(ctx, t, env, st);
    drawFlow(ctx, t, st.speed);
    drawSparks(ctx, t, st);
    drawSteam(ctx, t);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
