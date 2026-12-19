// Q102 · "The Stand That Snowballed" — format: snowball-stand.
// A 1950s roadside stand at dusk: striped awning, chalkboard menu (the layer path),
// two brass cash registers (the two GPUs), a queue of image cards, a trophy.
// Each fact gets its own simulation overlay: the 11x11 stride-4 window really slides,
// ReLU really chops negatives, max pool really takes the max, LRN bars really inhibit
// their neighbors, dropout bulbs really switch off, crops really jump and cards really flip.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, rng,
  setFont, rr, text, vignette, glow, withAlpha,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const NIGHT = '#07141A';
const NIGHT2 = '#0B2028';
const CREAM = '#F6EAD2';
const RED = '#C4453C';
const RED_D = '#8E2F2A';
const TEAL = '#3FA7A0';
const BRASS = '#D8B25A';
const BRASS_D = '#8A6A2F';
const WOOD = '#5E4128';
const WOOD_D = '#3A2817';
const BOARD = '#12332A';
const CHALK = '#EFE6D0';
const ASPHALT = '#080D10';

// ── text measuring cache (per font+char, never per t) ──
const wcache = new Map();
function cw(ctx, ch, size, weight, family) {
  const key = `${family}|${weight}|${size}|${ch}`;
  let v = wcache.get(key);
  if (v === undefined) {
    ctx.save();
    setFont(ctx, { size, weight, family });
    v = ctx.measureText(ch).width;
    ctx.restore();
    wcache.set(key, v);
  }
  return v;
}
function strW(ctx, s, size, weight = 700, family = 'mono') {
  let w = 0;
  for (const ch of s) w += cw(ctx, ch, size, weight, family);
  return w;
}

/** Chalk lettering: per-char jitter, revealed left to right by p. Returns width. */
function chalk(ctx, str, x, y, o = {}) {
  const { size = 40, col = CHALK, p = 1, align = 'left', weight = 700, family = 'mono', alpha = 1 } = o;
  if (p <= 0 || alpha <= 0) return 0;
  const total = strW(ctx, str, size, weight, family);
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (p < 1) {
    ctx.beginPath();
    ctx.rect(x0 - 10, y - size * 1.35, total * clamp(p) + 14, size * 1.9);
    ctx.clip();
  }
  setFont(ctx, { size, weight, family });
  ctx.fillStyle = col;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let cx = x0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const w = cw(ctx, ch, size, weight, family);
    if (ch !== ' ') ctx.fillText(ch, cx, y + Math.sin(i * 12.9898 + str.length * 7.233) * 1.6);
    cx += w;
  }
  ctx.restore();
  return total;
}

/** Cream sign-painter text with a soft rise. */
function signText(ctx, str, x, y, o = {}) {
  const { size = 56, col = CREAM, p = 1, align = 'center', weight = 800, family = 'display', alpha = 1 } = o;
  if (p <= 0 || alpha <= 0) return;
  const k = easeOut(clamp(p));
  text(ctx, str, x, y + (1 - k) * 26, { size, weight, family, color: col, align, alpha: alpha * k });
}

// ── world layout ──
const AWN = { x: 56, y: 150, w: 968, h: 118 };
const SIGN = { x: 540, y: 352 };
const BOARD_R = { x: 596, y: 428, w: 408, h: 340 };
const COUNTER_Y = 946;
const REG1 = { x: 392, y: COUNTER_Y };
const REG2 = { x: 688, y: COUNTER_Y };

// ── backdrop: dusk sky, warm stand glow, dark asphalt below the action ──
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 1200);
  g.addColorStop(0, '#04101A');
  g.addColorStop(0.45, NIGHT);
  g.addColorStop(1, NIGHT2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 1200);
  // stars
  const r = rng(102);
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = r() * 700, s = 1 + r() * 2;
    ctx.fillStyle = `rgba(246,234,210,${0.10 + 0.25 * (0.5 + 0.5 * Math.sin(t * 1.1 + i))})`;
    ctx.fillRect(x, y, s, s);
  }
  // warm lamp glow around the stand
  const rg = ctx.createRadialGradient(540, 640, 60, 540, 640, 760);
  rg.addColorStop(0, 'rgba(255,196,110,0.16)');
  rg.addColorStop(0.5, 'rgba(255,170,90,0.05)');
  rg.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, 1250);
  // distant treeline silhouette
  ctx.fillStyle = '#050D12';
  ctx.beginPath();
  ctx.moveTo(0, 900);
  const r2 = rng(7);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 860 - r2() * 90 - Math.sin(x * 0.01) * 30);
  ctx.lineTo(W, 1200);
  ctx.lineTo(0, 1200);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, 1130, 0, H);
  g.addColorStop(0, '#0A1216');
  g.addColorStop(0.35, ASPHALT);
  g.addColorStop(1, '#04070A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1130, W, H - 1130);
  // faint warm reflection under the stand, kept very dim
  const rg = ctx.createRadialGradient(540, 1180, 40, 540, 1180, 520);
  rg.addColorStop(0, 'rgba(216,178,90,0.05)');
  rg.addColorStop(1, 'rgba(216,178,90,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 1130, W, 400);
  // road dashes receding
  ctx.fillStyle = 'rgba(246,234,210,0.05)';
  for (let i = 0; i < 5; i++) {
    const y = 1210 + i * i * 26;
    const w = 60 + i * 30;
    ctx.fillRect(540 - w / 2, y, w, 5 + i * 2);
  }
}

// ── the stand ──
function drawAwning(ctx, t) {
  const n = 12;
  const sw = AWN.w / n;
  ctx.save();
  // support bar
  ctx.fillStyle = WOOD_D;
  ctx.fillRect(AWN.x - 8, AWN.y - 14, AWN.w + 16, 16);
  for (let i = 0; i < n; i++) {
    const x = AWN.x + i * sw;
    const sway = Math.sin(t * 1.2 + i * 0.7) * 2;
    ctx.fillStyle = i % 2 ? CREAM : RED;
    ctx.beginPath();
    ctx.moveTo(x, AWN.y + sway);
    ctx.lineTo(x + sw, AWN.y + sway);
    ctx.lineTo(x + sw, AWN.y + AWN.h - 26 + sway);
    // scallop
    ctx.arc(x + sw / 2, AWN.y + AWN.h - 26 + sway, sw / 2, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    // shade under each stripe
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, AWN.y + AWN.h - 30 + sway, sw, 8);
  }
  ctx.restore();
}

function drawSign(ctx, t, env) {
  const swing = Math.sin(t * 2.1) * 0.035 + (env.reached('win') ? Math.sin(t * 6) * 0.02 : 0);
  ctx.save();
  ctx.translate(SIGN.x, AWN.y + AWN.h - 6);
  ctx.rotate(swing);
  // chains
  ctx.strokeStyle = '#9AA3A8';
  ctx.lineWidth = 4;
  for (const dx of [-150, 150]) {
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx, 44);
    ctx.stroke();
  }
  // board
  rr(ctx, -190, 44, 380, 92, 14);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = RED;
  ctx.stroke();
  text(ctx, 'SNOWBALL STAND', 0, 104, { size: 46, weight: 800, family: 'display', color: RED_D, align: 'center' });
  // little snowball dots on the board corners
  ctx.fillStyle = TEAL;
  for (const dx of [-168, 168]) {
    ctx.beginPath();
    ctx.arc(dx, 62, 7, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawPosts(ctx) {
  for (const x of [104, 948]) {
    const g = ctx.createLinearGradient(x, 0, x + 32, 0);
    g.addColorStop(0, WOOD_D);
    g.addColorStop(0.5, WOOD);
    g.addColorStop(1, WOOD_D);
    ctx.fillStyle = g;
    ctx.fillRect(x, AWN.y + AWN.h - 10, 32, COUNTER_Y - AWN.y - AWN.h + 40);
  }
}

function drawCounter(ctx) {
  // top surface
  const g = ctx.createLinearGradient(0, COUNTER_Y - 26, 0, COUNTER_Y + 8);
  g.addColorStop(0, '#8A6A44');
  g.addColorStop(1, '#6B4E30');
  ctx.fillStyle = g;
  ctx.fillRect(72, COUNTER_Y - 26, 936, 34);
  // front panel
  const fg = ctx.createLinearGradient(0, COUNTER_Y + 8, 0, 1150);
  fg.addColorStop(0, WOOD);
  fg.addColorStop(1, WOOD_D);
  ctx.fillStyle = fg;
  ctx.fillRect(72, COUNTER_Y + 8, 936, 1150 - COUNTER_Y - 8);
  // red trim + planks
  ctx.fillStyle = RED_D;
  ctx.fillRect(72, COUNTER_Y + 8, 936, 14);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 6; i++) {
    const x = 72 + i * 156;
    ctx.beginPath();
    ctx.moveTo(x, COUNTER_Y + 22);
    ctx.lineTo(x, 1150);
    ctx.stroke();
  }
  // legs shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(72, 1146, 936, 10);
}

/** Brass cash register. lit 0..1 (second register lights up at the two-GPU beat). ringP 0..1 drawer pop. */
function drawRegister(ctx, x, y, lit, ringP, labelStr, t) {
  ctx.save();
  ctx.globalAlpha *= 0.35 + 0.65 * lit;
  // body
  const g = ctx.createLinearGradient(x - 85, y - 130, x + 85, y);
  g.addColorStop(0, lit > 0.5 ? BRASS : '#6E6248');
  g.addColorStop(0.5, lit > 0.5 ? '#B98F3E' : '#574E3C');
  g.addColorStop(1, lit > 0.5 ? BRASS_D : '#3E382C');
  rr(ctx, x - 85, y - 130, 170, 126, 14);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.stroke();
  // top display
  rr(ctx, x - 75, y - 172, 150, 44, 8);
  ctx.fillStyle = '#1C2A2E';
  ctx.fill();
  const ringing = ringP > 0.05 && ringP < 0.95;
  text(ctx, ringing ? 'RING!' : '0.00', x, y - 139, {
    size: 36, weight: 700, family: 'mono', color: ringing ? '#FFD97A' : '#7FD8C8', align: 'center',
  });
  // keys
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 ? CREAM : '#E8D9B8';
      ctx.beginPath();
      ctx.arc(x - 54 + c * 36, y - 104 + r * 30, 10, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // crank
  ctx.save();
  ctx.translate(x + 85, y - 74);
  ctx.rotate(ringP * TAU * 1.5 + t * 0.4);
  ctx.strokeStyle = BRASS_D;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(30, 0, 8, 0, TAU);
  ctx.fill();
  ctx.restore();
  // drawer
  const dy = ringP * 34;
  rr(ctx, x - 72, y - 10 + dy, 144, 32, 8);
  ctx.fillStyle = lit > 0.5 ? '#A87F35' : '#4E4634';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // label plate
  rr(ctx, x - 70, y + 30, 140, 46, 8);
  ctx.fillStyle = '#14262B';
  ctx.fill();
  text(ctx, labelStr, x, y + 64, { size: 36, weight: 700, family: 'mono', color: lit > 0.5 ? '#FFD97A' : '#8A8D7C', align: 'center' });
  ctx.restore();
  // ring burst + coins
  if (ringP > 0 && ringP < 1) {
    const k = ringP;
    ctx.save();
    ctx.globalAlpha *= 1 - k;
    ctx.strokeStyle = '#FFD97A';
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r0 = 50 + k * 70, r1 = r0 + 30 * (1 - k);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r0, y - 110 + Math.sin(a) * r0);
      ctx.lineTo(x + Math.cos(a) * r1, y - 110 + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.32;
      const vx = Math.cos(a) * 170 * k;
      const vy = Math.sin(a) * 170 * k + 280 * k * k;
      ctx.fillStyle = BRASS;
      ctx.beginPath();
      ctx.arc(x + vx, y - 120 + vy, 9, 0, TAU);
      ctx.fill();
    }
  }
}

/** Small image card: cream frame with a mini landscape. */
function drawCard(ctx, x, y, s, seed, alpha = 1, flip = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  rr(ctx, -32, -42, 64, 84, 8);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.save();
  rr(ctx, -26, -36, 52, 60, 5);
  ctx.clip();
  const r = rng(seed);
  const sky = ctx.createLinearGradient(0, -36, 0, 24);
  sky.addColorStop(0, '#7EC8D8');
  sky.addColorStop(1, '#D8E8C8');
  ctx.fillStyle = sky;
  ctx.fillRect(-26, -36, 52, 60);
  ctx.fillStyle = '#4E7A4A';
  ctx.beginPath();
  ctx.moveTo(-26, 24);
  ctx.lineTo(-26 + r() * 52, -36 + r() * 40);
  ctx.lineTo(26, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.arc(-26 + r() * 52, -36 + r() * 24, 6, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = RED_D;
  ctx.fillRect(-26, 28, 52, 8);
  ctx.restore();
}

function drawQueue(ctx, t, env) {
  const n = 5;
  const speed = env.reached('augment') ? 60 : 26;
  for (let i = 0; i < n; i++) {
    const x = 150 + ((i * 86 + t * speed) % 430);
    const bob = Math.sin(t * 2 + i) * 3;
    drawCard(ctx, x, COUNTER_Y - 74 + bob, 0.9, 200 + i, 0.95);
  }
}

/** Trophy: gold cup with handles, stem, base. p 0..1 rise, s scale. */
function drawTrophy(ctx, x, y, s, p, t) {
  if (p <= 0) return;
  const k = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x, y + (1 - k) * 120);
  ctx.scale(s * k, s * k);
  glow(ctx, '#FFD97A', 30, () => {
    // cup bowl
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.moveTo(-46, -96);
    ctx.lineTo(46, -96);
    ctx.quadraticCurveTo(44, -30, 0, -22);
    ctx.quadraticCurveTo(-44, -30, -46, -96);
    ctx.closePath();
    ctx.fill();
    // handles
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 9;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sgn * 52, -74, 20, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : -Math.PI / 2, sgn < 0);
      ctx.stroke();
    }
    // stem + base
    ctx.fillStyle = BRASS_D;
    ctx.fillRect(-8, -22, 16, 26);
    rr(ctx, -34, 4, 68, 16, 5);
    ctx.fillStyle = BRASS;
    ctx.fill();
    rr(ctx, -44, 20, 88, 14, 5);
    ctx.fillStyle = BRASS_D;
    ctx.fill();
  });
  // shine
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-18, -76, 8, 18, -0.3, 0, TAU);
  ctx.fill();
  // sparkle
  const sp = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.strokeStyle = `rgba(255,240,190,${0.4 + 0.5 * sp})`;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + t;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 60, -70 + Math.sin(a) * 60);
    ctx.lineTo(Math.cos(a) * 74, -70 + Math.sin(a) * 74);
    ctx.stroke();
  }
  ctx.restore();
}

// ── chalkboard menu (the layer path) ──
function drawBoard(ctx, t, env) {
  const B = BOARD_R;
  // chains
  ctx.strokeStyle = '#9AA3A8';
  ctx.lineWidth = 4;
  for (const dx of [40, B.w - 40]) {
    ctx.beginPath();
    ctx.moveTo(B.x + dx, AWN.y + AWN.h - 4);
    ctx.lineTo(B.x + dx, B.y);
    ctx.stroke();
  }
  // frame + board
  rr(ctx, B.x - 10, B.y - 10, B.w + 20, B.h + 20, 10);
  ctx.fillStyle = WOOD;
  ctx.fill();
  rr(ctx, B.x, B.y, B.w, B.h, 6);
  ctx.fillStyle = BOARD;
  ctx.fill();
  // chalk dust smudges
  const r = rng(31);
  ctx.fillStyle = 'rgba(239,230,208,0.05)';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.ellipse(B.x + r() * B.w, B.y + r() * B.h, 20 + r() * 50, 5 + r() * 10, r() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  rr(ctx, B.x, B.y, B.w, B.h, 6);
  ctx.clip();
  const cx = B.x + 24;
  const fadeAfter = (key) => (env.reached(key) ? 1 - clamp(env.phase(key).local / 0.25) : 1);
  const menuA = env.reached('win') ? 1 - clamp(env.phase('win').local / 0.45) : env.reached('deep-menu') ? 1 : 0;
  const winA = clamp(env.cue('win', 'imagenet') / 0.4) * fadeAfter('beat-hand');
  const handA = (env.is('beat-hand') ? 1 : 0) * fadeAfter('legacy');
  const legacyA = (env.is('legacy') ? 1 : 0) * fadeAfter('lock');
  let cy = B.y + 48;
  const line = (str, p, size = 36, col = CHALK, alpha = 1) => {
    chalk(ctx, str, cx, cy, { size, p, col, alpha });
    cy += size + 12;
  };
  // the menu (layer path), written during deep-menu, erased when the trophy lands
  if (menuA > 0) {
    ctx.save();
    ctx.globalAlpha *= menuA;
    chalk(ctx, 'TODAY\'S MENU', cx, cy, { size: 36, p: clamp(env.cue('deep-menu', 'menu') / 0.4), col: '#FFD97A' });
    cy += 50;
    line('image card', clamp(env.cue('deep-menu', 'menu') / 0.5));
    line('5 conv + pool', clamp(env.cue('deep-menu', 'five') / 0.5));
    line('flatten', clamp(env.cue('deep-menu', 'flatten') / 0.5));
    line('3 dense', clamp(env.cue('deep-menu', 'three') / 0.5));
    line('softmax 1000', clamp(env.cue('deep-menu', 'softmax') / 0.5), 36, '#9FE8DC');
    ctx.restore();
  }
  // win: champion scrawl
  if (winA > 0) {
    ctx.save();
    ctx.globalAlpha *= winA;
    cy = B.y + 48;
    chalk(ctx, 'IMAGENET 2012', cx, cy, { size: 40, p: clamp(env.cue('win', 'imagenet') / 0.5), col: '#FFD97A' });
    cy += 58;
    chalk(ctx, 'CHAMPION', cx, cy, { size: 52, p: clamp(env.cue('win', 'alexnet') / 0.5), col: CREAM, weight: 800 });
    cy += 66;
    chalk(ctx, 'alexnet', cx, cy, { size: 38, p: clamp(env.cue('win', 'alexnet') / 0.6), col: '#9FE8DC' });
    ctx.restore();
  }
  // beat-hand: hand-designed crossed out, learned filters in
  if (handA > 0) {
    ctx.save();
    ctx.globalAlpha *= handA;
    cy = B.y + 48;
    const p1 = clamp(env.cue('beat-hand', 'hand') / 0.5);
    chalk(ctx, 'HAND-DESIGNED', cx, cy, { size: 36, p: p1, col: '#C9BFA8' });
    const xP = clamp((env.cue('beat-hand', 'beating') - 0.2) / 0.4);
    if (xP > 0) {
      ctx.save();
      ctx.strokeStyle = RED;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      const w = strW(ctx, 'HAND-DESIGNED', 36);
      ctx.globalAlpha *= clamp(xP * 2);
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 34);
      ctx.lineTo(cx + w * clamp(xP * 2) + 6, cy + 6);
      ctx.moveTo(cx + w * clamp(xP * 2) + 6, cy - 34);
      ctx.lineTo(cx - 6, cy + 6);
      ctx.stroke();
      ctx.restore();
    }
    cy += 58;
    chalk(ctx, 'LEARNED FILTERS', cx, cy, { size: 36, p: clamp(env.cue('beat-hand', 'feature') / 0.5), col: '#9FE8DC' });
    // little filter tiles
    const tp = clamp((env.cue('beat-hand', 'board') - 0.1) / 0.6);
    for (let i = 0; i < 6; i++) {
      const k = clamp(tp * 6 - i);
      if (k <= 0) continue;
      const tx = cx + (i % 3) * 76, ty = cy + 22 + Math.floor(i / 3) * 76;
      ctx.save();
      ctx.globalAlpha *= k;
      rr(ctx, tx, ty, 64, 64, 8);
      ctx.fillStyle = '#0C241E';
      ctx.fill();
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 2;
      ctx.stroke();
      const r = rng(500 + i);
      for (let c = 0; c < 16; c++) {
        ctx.fillStyle = `rgba(159,232,220,${0.15 + r() * 0.6})`;
        ctx.fillRect(tx + 6 + (c % 4) * 14, ty + 6 + Math.floor(c / 4) * 14, 11, 11);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // legacy: R-CNN + ZFNet lines with feature-map tiles
  if (legacyA > 0) {
    ctx.save();
    ctx.globalAlpha *= legacyA;
    cy = B.y + 48;
    chalk(ctx, 'R-CNN USES', cx, cy, { size: 36, p: clamp(env.cue('legacy', 'extractor') / 0.5) });
    cy += 50;
    chalk(ctx, 'ALEXNET FEATURES', cx, cy, { size: 36, p: clamp(env.cue('legacy', 'original') / 0.5), col: '#9FE8DC' });
    cy += 58;
    chalk(ctx, 'ZFNET VISUALIZES', cx, cy, { size: 36, p: clamp(env.cue('legacy', 'modified') / 0.5) });
    const vp = clamp((env.cue('legacy', 'visualize') - 0.1) / 0.6);
    for (let i = 0; i < 4; i++) {
      const k = clamp(vp * 4 - i);
      if (k <= 0) continue;
      const tx = cx + i * 88, ty = cy + 24;
      ctx.save();
      ctx.globalAlpha *= k;
      rr(ctx, tx, ty, 76, 76, 8);
      ctx.fillStyle = '#0C241E';
      ctx.fill();
      ctx.strokeStyle = '#FFD97A';
      ctx.lineWidth = 2;
      ctx.stroke();
      const r = rng(700 + i);
      for (let c = 0; c < 25; c++) {
        const v = r();
        ctx.fillStyle = v > 0.6 ? `rgba(255,217,122,${0.2 + v * 0.6})` : `rgba(159,232,220,${0.1 + v * 0.3})`;
        ctx.fillRect(tx + 6 + (c % 5) * 13, ty + 6 + Math.floor(c / 5) * 13, 10, 10);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

// ── overlay panel helper ──
function panel(ctx, x, y, w, h, titleStr, p) {
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(p * 1.5);
  rr(ctx, x, y, w, h, 26);
  ctx.fillStyle = 'rgba(6,16,20,0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(246,234,210,0.28)';
  ctx.stroke();
  if (titleStr) text(ctx, titleStr, x + w / 2, y + 56, { size: 44, weight: 800, family: 'display', color: CREAM, align: 'center' });
  ctx.restore();
}

function veil(ctx, a) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = '#03090C';
  ctx.fillRect(0, 0, W, 1200);
  ctx.restore();
}

// ── overlay: first conv window really sliding (11x11 stride 4, then 3x3) ──
function overlayFirstBite(ctx, t, env) {
  const ph = env.phase('first-bite');
  if (!ph.active && !env.reached('first-bite')) return;
  const inP = clamp(ph.local / 0.4);
  const outP = env.reached('relu-pool') ? clamp(env.phase('relu-pool').local / 0.35) : 0;
  const a = inP * (1 - outP);
  if (a <= 0) return;
  veil(ctx, 0.72 * a);
  const CELL = 36, N = 15; // 15x15 image, 540px
  const PX = 270, PY = 330;
  panel(ctx, 200, 250, 680, 870, '', a);
  ctx.save();
  ctx.globalAlpha *= a;
  text(ctx, 'CONV 1', 230, 312, { size: 44, weight: 800, family: 'display', color: CREAM });
  // image cells
  const r = rng(4242);
  const vals = [];
  for (let i = 0; i < N * N; i++) vals.push(r());
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      const v = vals[gy * N + gx];
      const shade = Math.round(40 + v * 180);
      ctx.fillStyle = `rgb(${shade},${Math.round(shade * 0.95)},${Math.round(shade * 0.8)})`;
      ctx.fillRect(PX + gx * CELL + 1, PY + gy * CELL + 1, CELL - 2, CELL - 2);
    }
  }
  // window state: 11x11 stride 4 first, morph to 3x3 stride 1 after "later"
  const morph = clamp((env.cue('first-bite', 'later') - 0.1) / 0.5);
  const winCells = Math.round(lerp(11, 3, morph));
  const stride = Math.round(lerp(4, 1, morph));
  const maxPos = N - winCells;
  const nx = Math.floor(maxPos / stride) + 1; // positions per axis
  const stepDur = lerp(1.1, 0.4, morph);
  const t0 = Math.max(0, env.cue('first-bite', 'eleven'));
  const raw = Math.max(0, ph.local - t0);
  const step = Math.min(nx * nx - 1, Math.floor(raw / stepDur));
  const slideK = easeOut(clamp((raw % stepDur) / 0.22));
  const cur = [ (step % nx) * stride, Math.floor(step / nx) * stride ];
  const prevStep = Math.max(0, step - 1);
  const prev = [ (prevStep % nx) * stride, Math.floor(prevStep / nx) * stride ];
  const wx = lerp(prev[0], cur[0], slideK) * CELL;
  const wy = lerp(prev[1], cur[1], slideK) * CELL;
  // window outline
  ctx.save();
  ctx.shadowColor = RED;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 7;
  ctx.strokeRect(PX + wx + 3, PY + wy + 3, winCells * CELL - 6, winCells * CELL - 6);
  ctx.restore();
  // labels (top right of panel)
  text(ctx, `${winCells} x ${winCells}  stride ${stride}`, 850, 312, { size: 40, weight: 700, family: 'mono', color: '#FF9A8A', align: 'right' });
  // output feature map: one cell per window position, lighting as visited
  const cellOut = lerp(56, 16, morph);
  const outW = nx * cellOut;
  const ox0 = 540 - outW / 2;
  const oy0 = 920;
  text(ctx, 'output', 230, oy0 + 40, { size: 36, weight: 700, family: 'mono', color: '#9FE8DC' });
  for (let j = 0; j < nx; j++) {
    for (let i = 0; i < nx; i++) {
      const visited = step >= j * nx + i;
      const v = vals[((j * stride + 5) % N) * N + ((i * stride + 5) % N)];
      ctx.fillStyle = visited ? `rgba(159,232,220,${0.35 + v * 0.6})` : 'rgba(159,232,220,0.08)';
      ctx.fillRect(ox0 + i * cellOut + 1, oy0 + j * cellOut + 1, cellOut - 2, cellOut - 2);
    }
  }
  ctx.strokeStyle = 'rgba(246,234,210,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox0, oy0, outW, outW);
  ctx.restore();
}

// ── overlay: ReLU chops negatives, max pool keeps the max ──
function overlayReluPool(ctx, t, env) {
  const ph = env.phase('relu-pool');
  if (!ph.active) return;
  const a = clamp(ph.local / 0.35) * (1 - (env.reached('lrn') ? clamp(env.phase('lrn').local / 0.35) : 0));
  if (a <= 0) return;
  veil(ctx, 0.72 * a);
  ctx.save();
  ctx.globalAlpha *= a;
  // left: ReLU
  panel(ctx, 70, 360, 450, 620, 'ReLU', a);
  const axisY = 700;
  ctx.strokeStyle = 'rgba(246,234,210,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(110, axisY);
  ctx.lineTo(480, axisY);
  ctx.stroke();
  text(ctx, '0', 96, axisY + 12, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'right' });
  const vals = [-3, 2, -1, 4, -2];
  const chop = clamp((env.cue('relu-pool', 'relu') - 0.15) / 0.9);
  vals.forEach((v, i) => {
    const x = 140 + i * 68;
    const h = Math.abs(v) * 34;
    const isNeg = v < 0;
    const k = clamp(chop * 5 - i); // staggered chop
    if (isNeg) {
      // remaining stub at zero + falling chopped piece
      ctx.fillStyle = 'rgba(196,69,60,0.85)';
      const fall = easeIn(k) * 90;
      ctx.globalAlpha = a * (1 - k * 0.85);
      ctx.fillRect(x - 22, axisY + fall, 44, h * (1 - k * 0.6));
      ctx.globalAlpha = a;
      ctx.fillStyle = TEAL;
      ctx.fillRect(x - 22, axisY - 6, 44, 6);
    } else {
      ctx.fillStyle = TEAL;
      ctx.fillRect(x - 22, axisY - h, 44, h);
    }
    text(ctx, String(v), x, axisY + (isNeg ? h + 44 : -h - 14), { size: 38, weight: 800, family: 'mono', color: isNeg ? '#FF9A8A' : '#9FE8DC', align: 'center' });
  });
  // gate line
  const gx = 140 + 2.5 * 68;
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = '#FFD97A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx, 420);
  ctx.lineTo(gx, 940);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'gate', gx, 408, { size: 36, weight: 700, family: 'mono', color: '#FFD97A', align: 'center' });
  // right: max pool
  panel(ctx, 560, 360, 450, 620, 'MAX POOL', a);
  const tiles = [1, 5, 3, 2];
  const poolP = clamp((env.cue('relu-pool', 'pooling') - 0.1) / 0.8);
  tiles.forEach((v, i) => {
    const tx = 610 + (i % 2) * 170, ty = 470 + Math.floor(i / 2) * 170;
    const isMax = v === 5;
    const lift = isMax ? easeOutBack(clamp(poolP * 1.6 - 0.6)) * 26 : 0;
    const dim = !isMax ? 1 - 0.55 * clamp(poolP * 1.4 - 0.4) : 1;
    ctx.save();
    ctx.globalAlpha *= dim;
    rr(ctx, tx, ty - lift, 150, 150, 16);
    ctx.fillStyle = isMax ? '#1E4A44' : '#12262B';
    ctx.fill();
    ctx.lineWidth = isMax ? 5 : 3;
    ctx.strokeStyle = isMax ? '#9FE8DC' : 'rgba(246,234,210,0.3)';
    ctx.stroke();
    text(ctx, String(v), tx + 75, ty + 100 - lift, { size: 64, weight: 800, family: 'display', color: isMax ? '#9FE8DC' : CREAM, align: 'center' });
    ctx.restore();
  });
  // window outline around the 2x2
  ctx.save();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(596, 456, 338, 338);
  ctx.restore();
  // output tile
  const op = clamp(poolP * 1.5 - 0.5);
  if (op > 0) {
    ctx.save();
    ctx.globalAlpha *= op;
    rr(ctx, 690, 860, 150, 100, 16);
    ctx.fillStyle = '#1E4A44';
    ctx.fill();
    ctx.strokeStyle = '#9FE8DC';
    ctx.lineWidth = 4;
    ctx.stroke();
    text(ctx, '5', 765, 936, { size: 60, weight: 800, family: 'display', color: '#9FE8DC', align: 'center' });
    // arrow down
    ctx.strokeStyle = '#FFD97A';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(765, 812);
    ctx.lineTo(765, 852);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(753, 840);
    ctx.lineTo(765, 856);
    ctx.lineTo(777, 840);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ── overlay: LRN — neighboring channels inhibit each other ──
function overlayLrn(ctx, t, env) {
  const ph = env.phase('lrn');
  if (!ph.active) return;
  const a = clamp(ph.local / 0.35) * (1 - (env.reached('dropout') ? clamp(env.phase('dropout').local / 0.35) : 0));
  if (a <= 0) return;
  veil(ctx, 0.72 * a);
  panel(ctx, 120, 360, 840, 640, 'LRN', a);
  ctx.save();
  ctx.globalAlpha *= a;
  const n = 7;
  const base = [0.45, 0.95, 0.35, 0.75, 0.3, 0.85, 0.5];
  const inh = clamp((env.cue('lrn', 'inhibit') - 0.1) / 0.9);
  const baseY = 920;
  const heights = base.map((b, i) => {
    const left = base[i - 1] ?? 0;
    const right = base[i + 1] ?? 0;
    const nb = Math.max(left, right);
    return b * (1 - 0.5 * nb * inh) * 460;
  });
  for (let i = 0; i < n; i++) {
    const x = 180 + i * 108;
    const h = heights[i];
    const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    g.addColorStop(0, '#9FE8DC');
    g.addColorStop(1, '#1E4A44');
    ctx.fillStyle = g;
    rr(ctx, x, baseY - h, 72, h, 10);
    ctx.fill();
    // inhibition arrows between bars
    if (inh > 0.05 && i < n - 1) {
      const k = clamp(inh * 1.5 - 0.2);
      ctx.save();
      ctx.globalAlpha *= k * 0.9;
      ctx.strokeStyle = '#FF9A8A';
      ctx.lineWidth = 4;
      const ax = x + 72 + 18;
      const ay = baseY - Math.min(heights[i], heights[i + 1]) - 30;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 26);
      ctx.lineTo(ax, ay + 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax - 9, ay - 2);
      ctx.lineTo(ax, ay + 14);
      ctx.lineTo(ax + 9, ay - 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  text(ctx, 'channels inhibit neighbors', 540, 990, { size: 40, weight: 700, family: 'mono', color: '#FF9A8A', align: 'center' });
  ctx.restore();
}

// ── overlay: dropout — classifier bulbs switch off during training ──
function overlayDropout(ctx, t, env) {
  const ph = env.phase('dropout');
  if (!ph.active) return;
  const a = clamp(ph.local / 0.35) * (1 - (env.reached('two-gpus') ? clamp(env.phase('two-gpus').local / 0.35) : 0));
  if (a <= 0) return;
  veil(ctx, 0.72 * a);
  panel(ctx, 160, 360, 760, 640, 'DROPOUT', a);
  ctx.save();
  ctx.globalAlpha *= a;
  text(ctx, 'classifier - training only', 540, 452, { size: 38, weight: 700, family: 'mono', color: '#FFD97A', align: 'center' });
  const step = Math.floor(Math.max(0, ph.local - 0.3) / 0.85);
  const r = rng(900 + step * 7);
  const off = [];
  for (let i = 0; i < 20; i++) off.push(r() < 0.4);
  for (let i = 0; i < 20; i++) {
    const cx = 250 + (i % 5) * 145;
    const cy = 540 + Math.floor(i / 5) * 118;
    const isOff = off[i] && ph.local > 0.3;
    if (isOff) {
      ctx.fillStyle = '#1A2226';
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(246,234,210,0.25)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#FF9A8A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 14);
      ctx.lineTo(cx + 14, cy + 14);
      ctx.moveTo(cx + 14, cy - 14);
      ctx.lineTo(cx - 14, cy + 14);
      ctx.stroke();
    } else {
      glow(ctx, '#FFD97A', 16, () => {
        ctx.fillStyle = '#FFD97A';
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, TAU);
        ctx.fill();
      });
      ctx.fillStyle = '#FFF3D0';
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 8, 10, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ── overlay: augmentation — crop window jumps, card flips ──
function overlayAugment(ctx, t, env) {
  const ph = env.phase('augment');
  if (!ph.active) return;
  const a = clamp(ph.local / 0.35) * (1 - (env.reached('win') ? clamp(env.phase('win').local / 0.35) : 0));
  if (a <= 0) return;
  veil(ctx, 0.72 * a);
  panel(ctx, 190, 330, 700, 700, 'AUGMENTATION', a);
  ctx.save();
  ctx.globalAlpha *= a;
  const CX = 540, CY = 700, S = 420; // card 420x420 centered
  // flip progress after "flips"
  const flipP = clamp((env.cue('augment', 'flips') - 0.1) / 0.7);
  const flip = Math.cos(flipP * Math.PI); // 1 -> -1
  // crop window jumps after "crops"
  const cropP = Math.max(0, env.cue('augment', 'crops'));
  const jump = Math.floor(cropP / 0.7);
  const spots = [[0, 0], [110, 70], [60, 150], [140, 20]];
  const spot = spots[jump % spots.length];
  const jumpK = easeOut(clamp((cropP % 0.7) / 0.2));
  const prevSpot = spots[(jump - 1 + spots.length) % spots.length];
  const cw2 = 260;
  const cropX = lerp(prevSpot[0], spot[0], jumpK);
  const cropY = lerp(prevSpot[1], spot[1], jumpK);
  // card with image
  ctx.save();
  ctx.translate(CX, CY);
  ctx.scale(flip, 1);
  rr(ctx, -S / 2 - 14, -S / 2 - 14, S + 28, S + 28, 18);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.save();
  rr(ctx, -S / 2, -S / 2, S, S, 10);
  ctx.clip();
  const r = rng(313);
  const sky = ctx.createLinearGradient(0, -S / 2, 0, S / 2);
  sky.addColorStop(0, '#7EC8D8');
  sky.addColorStop(1, '#E8D8A8');
  ctx.fillStyle = sky;
  ctx.fillRect(-S / 2, -S / 2, S, S);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#4E7A4A' : '#3A5E3A';
    ctx.beginPath();
    ctx.moveTo(-S / 2 + r() * S, S / 2);
    ctx.lineTo(-S / 2 + r() * S, -S / 2 + r() * S * 0.7);
    ctx.lineTo(-S / 2 + r() * S, S / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.arc(-S / 2 + r() * S, -S / 2 + r() * S * 0.5, 34, 0, TAU);
  ctx.fill();
  // crop window
  ctx.strokeStyle = RED;
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 10]);
  ctx.strokeRect(-S / 2 + cropX, -S / 2 + cropY, cw2, cw2);
  ctx.restore();
  ctx.restore();
  // flip arrow arc above the card
  if (flipP > 0 && flipP < 1) {
    ctx.save();
    ctx.strokeStyle = '#FFD97A';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(CX, CY - S / 2 - 40, 60, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  }
  text(ctx, 'random crops + flips', 540, 1000, { size: 40, weight: 700, family: 'mono', color: '#9FE8DC', align: 'center' });
  ctx.restore();
}

// ── confetti snow for the win (kept above the caption band) ──
function drawConfetti(ctx, t, env) {
  const ph = env.phase('win');
  const start = env.beat('win').start;
  const local = t - start;
  if (local < 0) return;
  const r = rng(77);
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const x0 = r() * W;
    const sp = 90 + r() * 160;
    const ph2 = r() * TAU;
    const size = 4 + r() * 7;
    const col = i % 3 === 0 ? RED : i % 3 === 1 ? CREAM : TEAL;
    const y = 180 + ((local * sp + r() * 900) % 940);
    if (y > 1140) continue;
    const x = x0 + Math.sin(local * 2 + ph2) * 30;
    ctx.globalAlpha = 0.85 * clamp((1140 - y) / 120);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ── lock: the snowball rolls and grows, end lines land ──
function drawLock(ctx, t, env) {
  const ph = env.phase('lock');
  if (!ph.active) return;
  const p = clamp(ph.local / Math.max(0.5, ph.dur * 0.9));
  // snowball
  const bx = lerp(-140, 860, easeOut(p));
  const by = 1040;
  const rad = lerp(34, 95, p);
  ctx.save();
  // trail sparkles
  const r = rng(555);
  for (let i = 0; i < 26; i++) {
    const tx = bx - rad - r() * 260;
    const ty = by + (r() - 0.5) * rad * 1.6;
    ctx.globalAlpha = 0.5 * (1 - clamp((bx - tx) / 300));
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(tx, ty, 2 + r() * 4, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // ball
  const g = ctx.createRadialGradient(bx - rad * 0.3, by - rad * 0.35, rad * 0.2, bx, by, rad);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.7, '#E8E4D8');
  g.addColorStop(1, '#B8B4A8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(bx, by, rad, 0, TAU);
  ctx.fill();
  // rolling texture arcs
  ctx.strokeStyle = 'rgba(120,130,140,0.35)';
  ctx.lineWidth = 3;
  const rot = p * 9;
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * rad * 0.45, by + Math.sin(a) * rad * 0.45, rad * 0.3, a, a + 1.6);
    ctx.stroke();
  }
  ctx.restore();
  // end lines
  const l1 = clamp(env.cue('lock', 'deep') / 0.4);
  const l2 = clamp(env.cue('lock', 'ring') / 0.4);
  const l3 = clamp(env.cue('lock', 'trophy') / 0.5);
  signText(ctx, 'GO DEEP.', 540, 470, { size: 84, p: l1, col: CREAM });
  signText(ctx, 'RING BOTH REGISTERS.', 540, 575, { size: 60, p: l2, col: '#FFD97A' });
  signText(ctx, 'ALL THE WAY TO THE TROPHY', 540, 675, { size: 50, p: l3, col: '#9FE8DC' });
}

// ── main scene ──
export default defineVideo({
  id: 102,
  accent: 'teal',
  backdrop: false,
  draw(ctx, t, env) {
    ctx.save();
    // gentle global drift so nothing is ever frozen
    ctx.translate(Math.sin(t * 0.21) * 5, Math.cos(t * 0.17) * 4);
    drawSky(ctx, t);
    drawGround(ctx);
    drawPosts(ctx);
    drawAwning(ctx, t);
    drawSign(ctx, t, env);
    const boardA = env.reached('lock') ? 1 - clamp(env.phase('lock').local / 0.4) : 1;
    if (boardA > 0) {
      ctx.save();
      ctx.globalAlpha *= boardA;
      drawBoard(ctx, t, env);
      ctx.restore();
    }
    drawCounter(ctx);
    drawQueue(ctx, t, env);

    // registers: second one lights up when training splits across two GPUs
    const lit2 = env.reached('two-gpus') ? 1 : 0.18;
    const ring1 = env.is('tiny-start') ? clamp((env.phase('tiny-start').local - 0.8) / 0.5) * (1 - clamp((env.phase('tiny-start').local - 1.6) / 0.4)) : 0;
    let ringA = 0, ringB = 0;
    if (env.is('two-gpus')) {
      const l = env.phase('two-gpus').local;
      ringA = clamp((l - 0.6) / 0.4) * (1 - clamp((l - 1.3) / 0.4));
      ringB = clamp((l - 1.0) / 0.4) * (1 - clamp((l - 1.7) / 0.4));
      // cards flying to both registers
      for (let k = 0; k < 4; k++) {
        const p = clamp((l - 0.4 - k * 0.45) / 0.6);
        if (p <= 0 || p >= 1) continue;
        const tgt = k % 2 === 0 ? REG1 : REG2;
        const x = lerp(240, tgt.x, easeInOut(p));
        const y = lerp(COUNTER_Y - 80, tgt.y - 130, p) - Math.sin(p * Math.PI) * 130;
        drawCard(ctx, x, y, 0.8, 300 + k, 1 - clamp((p - 0.8) / 0.2));
      }
    }
    if (env.is('win') || env.is('beat-hand') || env.is('legacy') || env.is('lock')) {
      const l = env.is('win') ? env.phase('win').local : 99;
      ringA = env.is('win') ? clamp((l - 0.2) / 0.4) * (1 - clamp((l - 0.9) / 0.4)) : 0;
      ringB = env.is('win') ? clamp((l - 0.5) / 0.4) * (1 - clamp((l - 1.2) / 0.4)) : 0;
    }
    drawRegister(ctx, REG1.x, REG1.y, 1, Math.max(ring1, ringA), 'GPU 1', t);
    drawRegister(ctx, REG2.x, REG2.y, lit2, ringB, 'GPU 2', t);

    // trophy: small foreshadow on the counter, rises at the win, slides right for the lock lines
    const winP = env.reached('win') ? clamp(env.cue('win', 'alexnet') / 0.7) : 0;
    const trophyS = env.reached('win') ? lerp(0.55, 1.05, easeOut(winP)) : 0.5;
    const trophyY = env.reached('win') ? lerp(COUNTER_Y - 40, COUNTER_Y - 150, easeOut(winP)) : COUNTER_Y - 40;
    const trophyX = env.reached('lock') ? lerp(540, 880, clamp(env.phase('lock').local / 0.5)) : 540;
    drawTrophy(ctx, trophyX, trophyY, trophyS, env.reached('hook') ? 1 : 0, t);
    if (env.reached('win')) {
      const labelA = clamp(winP * 1.5) * (env.reached('lock') ? 1 - clamp(env.phase('lock').local / 0.3) : 1);
      text(ctx, 'IMAGENET 2012', trophyX, trophyY - 128, { size: 36, weight: 800, family: 'mono', color: '#FFD97A', align: 'center', alpha: labelA });
    }

    drawConfetti(ctx, t, env);

    // overlays
    overlayFirstBite(ctx, t, env);
    overlayReluPool(ctx, t, env);
    overlayLrn(ctx, t, env);
    overlayDropout(ctx, t, env);
    overlayAugment(ctx, t, env);
    drawLock(ctx, t, env);

    ctx.restore();
    vignette(ctx, 0.5);
  },
});
