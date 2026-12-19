// Q124 · "Every Pixel Messages Every Pixel" — pixel-messenger.
// A dark group-chat app where the members are the pixels of a feature map.
// The non-local maths really runs: query·key affinities, softmax weights,
// a weighted sum of values, then a residual add back into the pixel.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  text, rr, glow, vignette, grain, bigType, pointAlong,
} from '../lib/kit.js';

const INK = '#F2F0FA';
const DIM = '#8A8D9C';
const CYAN = '#5CD6FF';
const AMBER = '#FFC23D';
const PINK = '#FF7AD9';
const VIOLET = '#B983FF';
const GREEN = '#3DF29A';
const BG = '#07080D';

const PALETTE = ['#FF7AD9', '#5CD6FF', '#FFC23D', '#3DF29A', '#B983FF', '#FF7A45', '#4DA8FF', '#C6FF3D'];

// ── the grid: 6 x 6 pixels ──
const COLS = 6;
const GX0 = 240, GY0 = 330, STEP = 120;
const pos = (i) => ({ x: GX0 + (i % COLS) * STEP, y: GY0 + Math.floor(i / COLS) * STEP });
const T = 14; // target pixel (row 2, col 2)
const PARTNERS = [0, 5, 30, 35, 21];

// deterministic all-pairs sample for the "everyone messages everyone" burst
const rP = rng(124);
const PAIRS = [];
while (PAIRS.length < 16) {
  const a = Math.floor(rP() * 36);
  const b = Math.floor(rP() * 36);
  if (a !== b && !PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) PAIRS.push([a, b]);
}

// ── the attention maths, computed once ──
const Q = [0.9, 0.4];
const KEYS = [[0.2, 0.9], [0.8, 0.1], [-0.3, 0.5], [0.5, 0.6], [0.1, -0.2]];
const VALS = [[1, 0], [0, 1], [0.5, 0.5], [-0.5, 1], [1, -0.5]];
const AFF = KEYS.map((k) => Q[0] * k[0] + Q[1] * k[1]);
const EXPS = AFF.map((a) => Math.exp(a));
const Z = EXPS.reduce((s, v) => s + v, 0);
const WTS = EXPS.map((e) => e / Z);
const CTX = [0, 1].map((d) => WTS.reduce((s, w, j) => s + w * VALS[j][d], 0));

// ── drawing helpers ──
function pixelDot(ctx, x, y, r, color, alpha, hot = 0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (hot > 0) glow(ctx, color, 26 * hot, () => {});
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.25, color);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r + 5, 0, 7);
  ctx.stroke();
  ctx.restore();
}

function bubble(ctx, x, y, s, color, alpha) {
  if (alpha <= 0.01 || s <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  rr(ctx, -52, -34, 104, 62, 20);
  ctx.fillStyle = color;
  ctx.fill();
  // tail
  ctx.beginPath();
  ctx.moveTo(-14, 26);
  ctx.lineTo(-2, 46);
  ctx.lineTo(10, 26);
  ctx.closePath();
  ctx.fill();
  // three "text" dots inside
  ctx.fillStyle = 'rgba(10,10,16,0.55)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-26 + i * 26, -4, 7, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

/** Bubble flying along a quadratic arc from a to b at progress p. */
function flyBubble(ctx, a, b, p, color, bend = 0.25) {
  if (p <= 0 || p >= 1) return;
  const mx = (a.x + b.x) / 2 - (b.y - a.y) * bend;
  const my = (a.y + b.y) / 2 + (b.x - a.x) * bend;
  const u = 1 - p;
  const x = u * u * a.x + 2 * u * p * mx + p * p * b.x;
  const y = u * u * a.y + 2 * u * p * my + p * p * b.y;
  const s = easeOutBack(clamp(p * 4)) * (1 - clamp((p - 0.85) / 0.15) * 0.6);
  bubble(ctx, x, y, s, color, 0.95);
}

function pill(ctx, str, cx, cy, color, alpha = 1, size = 36) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const w = str.length * size * 0.64 + 44;
  rr(ctx, cx - w / 2, cy - size * 0.85, w, size * 1.5, 14);
  ctx.fillStyle = 'rgba(8,9,14,0.88)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, str, cx, cy + size * 0.35, { size, weight: 800, family: 'mono', color, align: 'center' });
  ctx.restore();
}

function chip(ctx, x, y, letter, color, p) {
  if (p <= 0) return;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  rr(ctx, -60, -36, 120, 72, 18);
  ctx.fillStyle = 'rgba(8,9,14,0.92)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, letter, 0, 16, { size: 48, weight: 800, family: 'mono', color, align: 'center' });
  ctx.restore();
}

function linkLine(ctx, a, b, alpha, width, color, pulseT = null) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  if (pulseT != null) {
    const [px, py] = pointAlong([[a.x, a.y], [b.x, b.y]], pulseT);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

// ── app chrome ──
function drawChrome(ctx, t, env) {
  // top bar
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 168);
  ctx.lineTo(76, 188);
  ctx.lineTo(96, 208);
  ctx.stroke();
  const g = ctx.createLinearGradient(130, 150, 190, 210);
  g.addColorStop(0, VIOLET);
  g.addColorStop(1, PINK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(160, 180, 30, 0, 7);
  ctx.fill();
  text(ctx, 'PIXEL SQUAD', 210, 172, { size: 44, weight: 800, family: 'display', color: INK });
  text(ctx, '36 members · 12 online', 210, 216, { size: 36, weight: 600, family: 'body', color: DIM });
  ctx.fillStyle = DIM;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(980, 164 + i * 18, 5, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(64, 246, W - 128, 2);

  // composer (content swaps per beat; hidden while the qkv legend panel is up)
  const key = env.current.key;
  const legendOn = key === 'qkv' && env.phase('qkv').local > 1.5;
  if (!legendOn) {
    rr(ctx, 64, 1030, 952, 90, 45);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();
    let msg = 'Message the grid...';
    let msgCol = DIM;
    if (key === 'affinity') { msg = 'weight = softmax(query · key)'; msgCol = CYAN; }
    else if (key === 'aggregate') { msg = `context (${CTX[0].toFixed(2)}, ${CTX[1].toFixed(2)})`; msgCol = PINK; }
    else if (key === 'residual') { msg = 'out = X + proj(context)'; msgCol = GREEN; }
    text(ctx, msg, 104, 1086, { size: 40, weight: 700, family: 'mono', color: msgCol });
    // send button
    ctx.fillStyle = key === 'lock' ? 'rgba(255,255,255,0.15)' : VIOLET;
    ctx.beginPath();
    ctx.arc(962, 1075, 34, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#0B0B12';
    ctx.beginPath();
    ctx.moveTo(948, 1058);
    ctx.lineTo(980, 1075);
    ctx.lineTo(948, 1092);
    ctx.closePath();
    ctx.fill();
  }
}

// ── the grid of pixels ──
function drawGrid(ctx, t, env) {
  const key = env.current.key;
  const L = (k) => env.phase(k).local;

  // per-beat dot alpha / radius modifiers
  let dimAll = 1;
  if (key === 'old') dimAll = 0.22;
  else if (key === 'qkv') dimAll = 0.3;
  else if (key === 'lock') dimAll = 0.22;
  const tPos = pos(T);

  for (let i = 0; i < 36; i++) {
    const p = pos(i);
    let a = dimAll;
    let r = 30;
    let hot = 0;
    if (key === 'hook') {
      a = easeOutBack(clamp((L('hook') - 0.1 - i * 0.022) / 0.4));
    }
    if (key === 'old') {
      const row = Math.floor(i / COLS), col = i % COLS;
      const tRow = Math.floor(T / COLS), tCol = T % COLS;
      if (Math.abs(row - tRow) <= 1 && Math.abs(col - tCol) <= 1) a = 1;
      if (i === T) { r = 36; hot = 1; }
    }
    if (key === 'qkv' && (i === 0 || i === 35)) { a = 1; hot = 0.8; }
    if ((key === 'affinity' || key === 'aggregate' || key === 'residual')) {
      if (i === T) { a = 1; r = key === 'aggregate' ? lerp(30, 48, easeOut(clamp((L('aggregate') - 0.8) / 0.8))) : 38; hot = 1; }
      else if (PARTNERS.includes(i)) { a = 1; hot = 0.5; }
      else a = 0.3;
    }
    if (key === 'new') hot = 0.25 + 0.25 * Math.sin(t * 3 + i);
    pixelDot(ctx, p.x, p.y, r, PALETTE[i % PALETTE.length], clamp(a), hot);
  }

  // hook: the old way — a note passed neighbor to neighbor — then the burst
  if (key === 'hook') {
    const local = L('hook');
    const hops = [T, T + 1, T + 1 + COLS, T + COLS, T];
    const pts = hops.map((i) => { const p = pos(i); return [p.x, p.y]; });
    const q = (local * 0.32) % 1;
    const [ex, ey] = pointAlong(pts, q);
    ctx.save();
    ctx.setLineDash([6, 10]);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
    // envelope
    ctx.save();
    ctx.translate(ex, ey);
    rr(ctx, -26, -18, 52, 36, 6);
    ctx.fillStyle = '#E8E6E1';
    ctx.fill();
    ctx.strokeStyle = '#8A8D9C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -18);
    ctx.lineTo(0, 4);
    ctx.lineTo(26, -18);
    ctx.stroke();
    ctx.restore();
    const burst = clamp(env.cue('hook', 'notes') / 0.4);
    if (burst > 0) {
      PAIRS.forEach(([a, b], i) => {
        const pa = pos(a), pb = pos(b);
        linkLine(ctx, pa, pb, 0.5 * burst * (0.55 + 0.45 * Math.sin(t * 7 + i)), 2.5, VIOLET, (t * 0.8 + i * 0.13) % 1);
      });
    }
  }

  // old: 3x3 neighborhood box + notes only between neighbors
  if (key === 'old') {
    const local = L('old');
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    ctx.strokeRect(tPos.x - STEP - 42, tPos.y - STEP - 42, 2 * STEP + 84, 2 * STEP + 84);
    ctx.restore();
    pill(ctx, 'CONV: 3x3 NEIGHBORHOOD ONLY', W / 2, 292, AMBER, easeOut(clamp(local / 0.5)));
    for (let d = 0; d < 8; d++) {
      const row = Math.floor(T / COLS) + Math.floor(d / 3) - 1;
      const col = (T % COLS) + (d % 3) - 1;
      if (row === Math.floor(T / COLS) && col === T % COLS) continue;
      const np = pos(row * COLS + col);
      const q = 0.5 + 0.5 * Math.sin(local * 2.2 + d * 1.3);
      const ex = lerp(tPos.x, np.x, q);
      const ey = lerp(tPos.y, np.y, q);
      ctx.save();
      ctx.translate(ex, ey);
      rr(ctx, -16, -11, 32, 22, 4);
      ctx.fillStyle = '#E8E6E1';
      ctx.fill();
      ctx.restore();
    }
  }

  // new: every pair lights up, bubbles fly long arcs
  if (key === 'new') {
    const local = L('new');
    PAIRS.forEach(([a, b], i) => {
      const p = clamp((local - 0.15 - i * 0.07) / 0.35);
      if (p <= 0) return;
      linkLine(ctx, pos(a), pos(b), 0.4 * p, 2.5, PALETTE[i % PALETTE.length], (t * 0.7 + i * 0.11) % 1);
    });
    const flights = [[0, 35], [5, 30], [2, 33]];
    flights.forEach(([a, b], i) => {
      const p = (local * 0.45 + i * 0.33) % 1;
      flyBubble(ctx, pos(a), pos(b), p, PALETTE[(a + i) % PALETTE.length], i % 2 ? -0.22 : 0.22);
    });
    pill(ctx, 'NON-LOCAL: EVERY PAIR, ALL AT ONCE', W / 2, 292, VIOLET, easeOut(clamp(local / 0.5)));
  }

  // qkv: one message splits into query, key, value
  if (key === 'qkv') {
    const local = L('qkv');
    const A = pos(0), B = pos(35);
    const p = easeInOut(clamp(local / 1.3));
    flyBubble(ctx, A, B, p, CYAN, 0.18);
    // typing indicator above the sender
    if (local < 0.9) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * clamp(Math.sin(local * 8 - i * 0.8))})`;
        ctx.beginPath();
        ctx.arc(A.x - 30 + i * 30, A.y - 62, 8, 0, 7);
        ctx.fill();
      }
    }
    const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - 60 };
    chip(ctx, mid.x, mid.y - 90, 'Q', CYAN, clamp((local - 1.0) / 0.4));
    chip(ctx, mid.x, mid.y, 'K', AMBER, clamp((local - 1.2) / 0.4));
    chip(ctx, mid.x, mid.y + 90, 'V', PINK, clamp((local - 1.4) / 0.4));
    // legend panel over the composer zone
    const la = easeOut(clamp((local - 1.5) / 0.5));
    if (la > 0) {
      ctx.save();
      ctx.globalAlpha *= la;
      rr(ctx, 64, 1000, 952, 160, 18);
      ctx.fillStyle = 'rgba(8,9,14,0.95)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const rows = [
        ['Q', CYAN, 'query - what am I looking for'],
        ['K', AMBER, 'key - what do I contain'],
        ['V', PINK, 'value - what I actually say'],
      ];
      rows.forEach(([letter, col, str], i) => {
        text(ctx, letter, 110, 1052 + i * 50, { size: 40, weight: 800, family: 'mono', color: col });
        text(ctx, str, 160, 1052 + i * 50, { size: 36, weight: 600, family: 'mono', color: INK });
      });
      ctx.restore();
    }
  }

  // affinity: query meets key, softmax weights
  if (key === 'affinity' || key === 'aggregate' || key === 'residual') {
    const local = key === 'affinity' ? L('affinity') : 99;
    const cueSoft = key === 'affinity' ? env.cue('affinity', 'softmax') : 99;
    const wMix = key === 'affinity' ? clamp((cueSoft - 0.1) / 0.5) : 1;
    PARTNERS.forEach((pi, j) => {
      const pp = pos(pi);
      const lp = key === 'affinity' ? clamp((local - 0.2 - j * 0.12) / 0.4) : 1;
      if (lp <= 0) return;
      const w = WTS[j];
      linkLine(ctx, tPos, pp, 0.85 * lp, 2 + 12 * w * wMix, wMix > 0.5 ? AMBER : CYAN, key === 'affinity' ? (t * 0.6 + j * 0.2) % 1 : null);
      // midpoint label: affinity number crossfades into softmax weight
      const mx = (tPos.x + pp.x) / 2;
      const my = (tPos.y + pp.y) / 2 - 26;
      const affA = (1 - wMix) * lp;
      const wA = wMix * lp;
      if (affA > 0.01) text(ctx, AFF[j].toFixed(2), mx, my, { size: 40, weight: 800, family: 'mono', color: CYAN, align: 'center', alpha: affA });
      if (wA > 0.01) text(ctx, `${Math.round(w * 100)}%`, mx, my, { size: 40, weight: 800, family: 'mono', color: AMBER, align: 'center', alpha: wA });
    });
    if (key === 'affinity') {
      pill(ctx, 'AFFINITY = QUERY · KEY', W / 2, 292, CYAN, easeOut(clamp(local / 0.5)) * (1 - wMix));
      pill(ctx, 'SOFTMAX WEIGHTS', W / 2, 292, AMBER, wMix);
    }
  }

  // aggregate: values fly in, weighted sum lands on the target pixel
  if (key === 'aggregate') {
    const local = L('aggregate');
    PARTNERS.forEach((pi, j) => {
      const p = clamp((local - 0.15 - j * 0.1) / 0.85);
      flyBubble(ctx, pos(pi), tPos, p, PALETTE[pi % PALETTE.length], j % 2 ? 0.2 : -0.2);
    });
    // context arrow: the weighted sum direction
    const ca = easeOut(clamp((local - 1.3) / 0.5));
    if (ca > 0) {
      const len = Math.hypot(CTX[0], CTX[1]) || 1;
      const dx = (CTX[0] / len) * 150 * ca;
      const dy = (CTX[1] / len) * 150 * ca;
      glow(ctx, PINK, 20, () => {
        ctx.strokeStyle = PINK;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tPos.x, tPos.y);
        ctx.lineTo(tPos.x + dx, tPos.y + dy);
        ctx.stroke();
      });
      const ang = Math.atan2(dy, dx);
      ctx.fillStyle = PINK;
      ctx.beginPath();
      ctx.moveTo(tPos.x + dx, tPos.y + dy);
      ctx.lineTo(tPos.x + dx - Math.cos(ang - 0.5) * 26, tPos.y + dy - Math.sin(ang - 0.5) * 26);
      ctx.lineTo(tPos.x + dx - Math.cos(ang + 0.5) * 26, tPos.y + dy - Math.sin(ang + 0.5) * 26);
      ctx.closePath();
      ctx.fill();
    }
    pill(ctx, 'WEIGHTED SUM OF VALUES', W / 2, 292, PINK, easeOut(clamp((local - 0.6) / 0.5)));
    // read receipt next to the target
    const ra = easeOut(clamp((local - 1.8) / 0.4));
    if (ra > 0) {
      ctx.save();
      ctx.globalAlpha *= ra;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const off of [0, 16]) {
        ctx.beginPath();
        ctx.moveTo(tPos.x + 62 + off, tPos.y + 44);
        ctx.lineTo(tPos.x + 70 + off, tPos.y + 54);
        ctx.lineTo(tPos.x + 86 + off, tPos.y + 32);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // residual: input X plus the block output, added back
  if (key === 'residual') {
    const local = L('residual');
    const p = easeOut(clamp(local / 0.8));
    // X stream from the left
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.strokeStyle = '#8FA3C8';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tPos.x - 260, tPos.y);
    ctx.lineTo(tPos.x - 60, tPos.y);
    ctx.stroke();
    ctx.strokeStyle = PINK;
    ctx.beginPath();
    ctx.moveTo(tPos.x, tPos.y + 260);
    ctx.lineTo(tPos.x, tPos.y + 60);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'X', tPos.x - 290, tPos.y + 14, { size: 44, weight: 800, family: 'mono', color: '#8FA3C8', alpha: p });
    text(ctx, 'BLOCK', tPos.x + 16, tPos.y + 290, { size: 36, weight: 800, family: 'mono', color: PINK, alpha: p });
    // merge flash
    const fl = clamp((local - 0.8) / 0.3) * (1 - clamp((local - 1.3) / 0.4));
    if (fl > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.5 * fl})`;
      ctx.beginPath();
      ctx.arc(tPos.x, tPos.y, 60 + 40 * fl, 0, 7);
      ctx.fill();
    }
    pill(ctx, 'RESIDUAL: X + BLOCK(X)', W / 2, 292, GREEN, easeOut(clamp((local - 0.5) / 0.5)));
    pill(ctx, 'DROP INTO ResNet-50', W / 2, 1000, VIOLET, easeOut(clamp((local - 1.2) / 0.5)));
  }

  // lock: the closing line
  if (key === 'lock') {
    const local = L('lock');
    bigType(ctx, 'CONV ASKS THE NEIGHBORS.', W / 2, 560, {
      size: 62, weight: 800, p: clamp(local / 0.6), color: INK,
    });
    bigType(ctx, 'NON-LOCAL ASKS EVERYONE.', W / 2, 660, {
      size: 62, weight: 800, p: clamp((local - 0.5) / 0.6), color: VIOLET, glowColor: VIOLET, glowBlur: 28,
    });
  }
}

export default defineVideo({
  id: 124,
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0B0C14');
    g.addColorStop(0.6, BG);
    g.addColorStop(1, '#05060A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // faint chat-wallpaper dots
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 280; y < 1000; y += 46) {
      for (let x = 40; x < W; x += 46) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, 7);
        ctx.fill();
      }
    }

    drawGrid(ctx, t, env);
    drawChrome(ctx, t, env);

    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
