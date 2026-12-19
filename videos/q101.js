// Q101 · "The leak saves the neuron" — format: whiteboard-derby.
// An off-white board in a dark studio. The blue marker races the forward pass left to right,
// the red marker races the backward pass right to left, a stopwatch calls the splits,
// and one wrong turn (plain ReLU) gets the eraser. All timings key off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  setFont, rr, camera, vignette, glow,
} from '../lib/kit.js';

const INK = '#23272F';
const BLUE = '#1D4ED8';
const RED = '#C0262C';
const GREEN = '#15803D';
const GRAY = '#6B7280';
const BOARD = { x: 54, y: 140, w: 972, h: 1010 };
const INNER = { x: 66, y: 152, w: 948, h: 986 };
const TAU = Math.PI * 2;

// ── handwriting helpers (deterministic; glyph widths cached per font, never per t) ──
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
function strW(ctx, s, size, weight = 600, family = 'body') {
  let w = 0;
  for (const ch of s) w += cw(ctx, ch, size, weight, family);
  return w;
}

/** Marker handwriting: per-char jitter, revealed left to right by p. Returns width. */
function hand(ctx, str, x, y, o = {}) {
  const { size = 40, col = INK, p = 1, align = 'left', weight = 600, family = 'body', alpha = 1, rot = 0 } = o;
  if (p <= 0 || alpha <= 0) return 0;
  const total = strW(ctx, str, size, weight, family);
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x0, y);
  if (rot) ctx.rotate(rot);
  if (p < 1) {
    ctx.beginPath();
    ctx.rect(-8, -size * 1.3, total * clamp(p) + 12, size * 1.8);
    ctx.clip();
  }
  setFont(ctx, { size, weight, family });
  ctx.fillStyle = col;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let cx = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const w = cw(ctx, ch, size, weight, family);
    if (ch !== ' ') ctx.fillText(ch, cx, Math.sin(i * 12.9898 + str.length * 7.233) * 1.7);
    cx += w;
  }
  ctx.restore();
  if (p < 1) {
    ctx.save();
    ctx.globalAlpha *= 0.5 * alpha;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x0 + total * clamp(p), y - size * 0.22, size * 0.09, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  return total;
}

/** Chunks laid out left to right, each with its own reveal p. Returns total width. */
function handChunks(ctx, chunks, x, y, o = {}) {
  const { size = 30, weight = 600, family = 'body', align = 'left' } = o;
  const widths = chunks.map((c) => strW(ctx, c.str, size, weight, family));
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  chunks.forEach((c, i) => {
    hand(ctx, c.str, cx, y, { ...o, size, weight, family, p: c.p, col: c.col || o.col, align: 'left' });
    cx += widths[i];
  });
  return total;
}

/** Wobbly marker polyline revealed to fraction p. */
function marker(ctx, pts, p, col, w = 7, alpha = 0.95) {
  if (p <= 0 || alpha <= 0) return;
  const dense = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i > 0) {
      const [px, py] = pts[i - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 20));
      for (let k = 0; k < n; k++) {
        const j = dense.length + 1;
        dense.push([lerp(px, x, k / n) + Math.sin(j * 2.7) * 1.4, lerp(py, y, k / n) + Math.cos(j * 3.1) * 1.4]);
      }
    }
    dense.push([x, y]);
  }
  const total = dense.length - 1;
  const end = clamp(p) * total;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(dense[0][0], dense[0][1]);
  let head = dense[0];
  for (let i = 1; i <= total; i++) {
    if (i <= end) {
      ctx.lineTo(dense[i][0], dense[i][1]);
      head = dense[i];
    } else {
      const k = end - (i - 1);
      head = [lerp(dense[i - 1][0], dense[i][0], k), lerp(dense[i - 1][1], dense[i][1], k)];
      ctx.lineTo(head[0], head[1]);
      break;
    }
  }
  ctx.stroke();
  ctx.restore();
  if (p < 1) {
    ctx.save();
    ctx.globalAlpha *= 0.5 * alpha;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(head[0], head[1], w * 0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** Polyline arrow: marker stroke plus a two-stroke head at the last point. */
function arrow(ctx, pts, p, col, w = 7, head = 24, alpha = 0.95) {
  marker(ctx, pts, p, col, w, alpha);
  if (p > 0.9 && alpha > 0) {
    const n = pts.length;
    const a = pts[n - 2];
    const b = pts[n - 1];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const k = clamp((p - 0.9) / 0.1);
    for (const s of [-1, 1]) {
      marker(ctx, [[b[0] - Math.cos(ang + s * 0.45) * head * k, b[1] - Math.sin(ang + s * 0.45) * head * k], b], 1, col, w, alpha);
    }
  }
}

function circlePts(cx, cy, r, n = 44, wob = 2) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    const rad = r + Math.sin(i * 2.3) * wob;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  return pts;
}
function ellipsePts(cx, cy, rx, ry, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    pts.push([cx + Math.cos(a) * (rx + Math.sin(i * 2.1) * 2), cy + Math.sin(a) * (ry + Math.cos(i * 1.7) * 2)]);
  }
  return pts;
}
function boxPts(cx, cy, w, h, r = 18) {
  const pts = [];
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  const line = (ax, ay, bx, by) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 24));
    for (let i = 1; i <= n; i++) pts.push([lerp(ax, bx, i / n), lerp(ay, by, i / n)]);
  };
  const corner = (ccx, ccy, a0) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([ccx + Math.cos(a) * r, ccy + Math.sin(a) * r]);
    }
  };
  pts.push([x0 + r, y0]);
  line(x0 + r, y0, x1 - r, y0);
  corner(x1 - r, y0 + r, -Math.PI / 2);
  line(x1, y0 + r, x1, y1 - r);
  corner(x1 - r, y1 - r, 0);
  line(x1 - r, y1, x0 + r, y1);
  corner(x0 + r, y1 - r, Math.PI / 2);
  line(x0, y1 - r, x0, y0 + r);
  corner(x0 + r, y0 + r, Math.PI);
  pts.push([x0 + r, y0]);
  return pts;
}

function fillPts(ctx, pts, col, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = col;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function nodeBox(ctx, cx, cy, w, h, p, col, fillP = 0, alpha = 1) {
  const pts = boxPts(cx, cy, w, h);
  fillPts(ctx, pts, col, 0.12 * fillP * alpha);
  marker(ctx, pts, p, col, 6, alpha);
}
function nodeCircle(ctx, cx, cy, r, p, col, fillP = 0, alpha = 1) {
  const pts = circlePts(cx, cy, r);
  fillPts(ctx, pts, col, 0.12 * fillP * alpha);
  marker(ctx, pts, p, col, 6, alpha);
}

/** Value badge riding a backward lane wire. */
function badge(ctx, x, y, str, p, col, size = 26) {
  if (p <= 0) return;
  const w = strW(ctx, str, size, 700, 'mono') + 26;
  const h = size + 18;
  const k = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
  hand(ctx, str, x, y + size * 0.36, { size, col: '#FFFFFF', p: clamp(p * 1.4), align: 'center', weight: 700, family: 'mono' });
}

// ── eraser ──
function eraserProp(ctx, x, y, ang, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(30,30,40,0.16)';
  rr(ctx, -100, -36, 212, 88, 16);
  ctx.fill();
  rr(ctx, -110, -48, 220, 88, 14);
  ctx.fillStyle = '#7A8290';
  ctx.fill();
  rr(ctx, -110, -48, 220, 30, 14);
  ctx.fillStyle = '#9AA1AE';
  ctx.fill();
  rr(ctx, -110, 26, 220, 14, 6);
  ctx.fillStyle = '#F3F4F6';
  ctx.fill();
  ctx.restore();
}
/** Eraser swipe from a to b; paints a smear band over the swept region. */
function swipe(ctx, a, b, p, { w = 150, ang = 0, s = 1 } = {}) {
  if (p <= 0) return;
  const k = easeInOut(clamp(p));
  const x = lerp(a[0], b[0], k);
  const y = lerp(a[1], b[1], k);
  const x0 = Math.min(a[0], x);
  const x1 = Math.max(a[0], x);
  const done = p >= 1;
  ctx.save();
  ctx.globalAlpha *= done ? 0.3 : 0.62;
  ctx.fillStyle = '#F1EDE3';
  rr(ctx, x0 - 10, y - w / 2, x1 - x0 + 20, w, 24);
  ctx.fill();
  ctx.globalAlpha *= 0.5;
  ctx.fillStyle = 'rgba(130,130,140,0.10)';
  for (let i = 0; i < 3; i++) ctx.fillRect(x0, y - w / 2 + 18 + i * (w / 3.4), x1 - x0, 7);
  ctx.restore();
  if (!done) eraserProp(ctx, x, y, ang, s);
}

// ── room, board, desk (screen space; bright pixels never leave the board rect) ──
function drawRoom(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0A0C12');
  g.addColorStop(0.6, '#07080D');
  g.addColorStop(1, '#04050A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sg = ctx.createLinearGradient(0, 0, 0, 1200);
  sg.addColorStop(0, 'rgba(255,255,255,0.05)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(430, -20);
  ctx.lineTo(650, -20);
  ctx.lineTo(1000, 1200);
  ctx.lineTo(80, 1200);
  ctx.closePath();
  ctx.fill();
  const rg = ctx.createRadialGradient(540, 620, 100, 540, 620, 900);
  rg.addColorStop(0, 'rgba(120,140,255,0.05)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, 1400);
}

function drawBoard(ctx) {
  const fg = ctx.createLinearGradient(0, BOARD.y, 0, BOARD.y + BOARD.h);
  fg.addColorStop(0, '#D9DDE4');
  fg.addColorStop(0.5, '#AEB4C0');
  fg.addColorStop(1, '#8B92A0');
  rr(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 24);
  ctx.fillStyle = fg;
  ctx.fill();
  rr(ctx, INNER.x - 3, INNER.y - 3, INNER.w + 6, INNER.h + 6, 16);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  const sg = ctx.createLinearGradient(0, INNER.y, 0, INNER.y + INNER.h);
  sg.addColorStop(0, '#FBF9F4');
  sg.addColorStop(0.55, '#F6F3EB');
  sg.addColorStop(1, '#EDE9DE');
  rr(ctx, INNER.x, INNER.y, INNER.w, INNER.h, 12);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.save();
  rr(ctx, INNER.x, INNER.y, INNER.w, INNER.h, 12);
  ctx.clip();
  const R = rng(7);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(120,120,130,${0.015 + R() * 0.03})`;
    ctx.beginPath();
    ctx.ellipse(INNER.x + R() * INNER.w, INNER.y + R() * INNER.h, 30 + R() * 90, 6 + R() * 16, R() * 3, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(INNER.x + R() * INNER.w * 0.7, INNER.y + R() * INNER.h, 120 + R() * 200, 26 + R() * 30);
  }
  ctx.strokeStyle = 'rgba(140,100,60,0.10)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(125, 178, 32, 0, TAU);
  ctx.stroke();
  ctx.restore();
  [[80, 166], [1000, 166], [80, 1124], [1000, 1124]].forEach(([x, y]) => {
    ctx.fillStyle = '#7A8190';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, TAU);
    ctx.fill();
  });
}

function drawDesk(ctx) {
  rr(ctx, 150, 1152, 780, 26, 10);
  ctx.fillStyle = '#2A2E37';
  ctx.fill();
  [[BLUE, 260], [RED, 420], [INK, 580]].forEach(([c, x]) => {
    rr(ctx, x, 1156, 110, 18, 9);
    ctx.fillStyle = c;
    ctx.fill();
    rr(ctx, x + 110, 1160, 26, 10, 4);
    ctx.fillStyle = '#D9DDE4';
    ctx.fill();
  });
  rr(ctx, 760, 1154, 120, 22, 6);
  ctx.fillStyle = '#4B5563';
  ctx.fill();
  rr(ctx, 760, 1168, 120, 8, 3);
  ctx.fillStyle = '#E5E7EB';
  ctx.fill();
  const dg = ctx.createLinearGradient(0, 1178, 0, H);
  dg.addColorStop(0, '#0C0E14');
  dg.addColorStop(0.25, '#080A0F');
  dg.addColorStop(1, '#04050A');
  ctx.fillStyle = dg;
  ctx.fillRect(0, 1178, W, H - 1178);
  const rg = ctx.createLinearGradient(0, 1178, 0, 1360);
  rg.addColorStop(0, 'rgba(246,243,235,0.05)');
  rg.addColorStop(1, 'rgba(246,243,235,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 1178, W, 182);
}

// ── stopwatch HUD (screen space, pinned top-right like a broadcast overlay) ──
function fmtClock(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
function tag(ctx, x, y, str, col) {
  setFont(ctx, { size: 20, weight: 700, family: 'mono' });
  const w = ctx.measureText(str).width + 20;
  rr(ctx, x, y, w, 30, 8);
  ctx.fillStyle = 'rgba(16,21,28,0.85)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x + 10, y + 16);
}
function stopwatch(ctx, t, env) {
  const cx = 890, cy = 195, r = 46;
  ctx.save();
  ctx.fillStyle = 'rgba(30,30,40,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 10, r + 12, r + 8, 0, 0, TAU);
  ctx.fill();
  const bg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bg.addColorStop(0, '#E8EBF0');
  bg.addColorStop(0.5, '#B9C0CC');
  bg.addColorStop(1, '#8B93A1');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 9, 0, TAU);
  ctx.fill();
  rr(ctx, cx - 12, cy - r - 18, 24, 14, 5);
  ctx.fillStyle = '#9AA1AE';
  ctx.fill();
  ctx.fillStyle = '#FDFDFB';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3A3F4A';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r0 = i % 3 === 0 ? r - 16 : r - 9;
    ctx.lineWidth = i % 3 === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  const finished = env.reached('lock');
  const ht = finished ? env.beat('lock').start : t;
  const a = ((ht % 8) / 8) * TAU - Math.PI / 2;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, TAU);
  ctx.fill();
  rr(ctx, cx - 60, 255, 120, 36, 8);
  ctx.fillStyle = '#10151C';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  setFont(ctx, { size: 22, weight: 700, family: 'mono' });
  ctx.fillStyle = '#7CFFB2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(finished ? 'FINISH' : fmtClock(t), cx, 273);
  const fwd = env.span('fwd-z', 'fwd-loss');
  const bwd = env.span('back-start', 'grads-bx');
  const fl = env.phase('fwd-loss');
  if (env.reached('fwd-loss') && fl.local > fl.dur * 0.5) tag(ctx, cx - 60, 297, `FWD ${fwd.dur.toFixed(1)}s`, BLUE);
  if (env.reached('step')) tag(ctx, cx - 60, 331, `BWD ${bwd.dur.toFixed(1)}s`, RED);
  ctx.restore();
}

// ── camera schedule (content coords; eased between beats) ──
const CAMS = {
  hook: { x: 540, y: 560, z: 1.25 },
  graph: { x: 540, y: 960, z: 1.0 },
  numbers: { x: 520, y: 450, z: 1.08 },
  'fwd-z': { x: 560, y: 600, z: 1.1 },
  'fwd-a': { x: 420, y: 910, z: 1.25 },
  'fwd-loss': { x: 790, y: 700, z: 1.2 },
  'back-start': { x: 500, y: 760, z: 1.15 },
  leak: { x: 480, y: 910, z: 1.25 },
  dz: { x: 480, y: 760, z: 1.15 },
  'wrong-turn': { x: 760, y: 1000, z: 1.25 },
  'grads-w': { x: 540, y: 960, z: 1.02 },
  'grads-bx': { x: 540, y: 960, z: 1.02 },
  step: { x: 540, y: 960, z: 1.0 },
  lock: { x: 540, y: 960, z: 1.0 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.lock;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── the board content (drawn under camera, clipped to the board surface) ──
function drawContent(ctx, t, env) {
  const cue = (k, w) => env.cue(k, w);
  const P = (k, w, d = 0.4) => clamp(cue(k, w) / d);
  const Q = (k, w, off, d) => clamp((cue(k, w) - off) / d);
  const L = (k) => env.phase(k).local;

  // title
  const titleP = clamp((L('graph') - 0.9) / 0.7);
  if (titleP > 0) {
    const tw = hand(ctx, 'leaky ReLU derby', 140, 242, { size: 50, col: INK, p: titleP, weight: 700 });
    marker(ctx, [[140, 264], [140 + tw * titleP, 258]], titleP, BLUE, 6);
  }

  // hook doodle: the dead neuron (erased when the graph beat starts)
  const doodleA = 1 - easeInOut(clamp(L('graph') / 0.7));
  if (doodleA > 0) {
    nodeCircle(ctx, 540, 490, 52, clamp(L('hook') / 0.45), INK, 0, doodleA);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      marker(ctx, [[540 + Math.cos(a) * 56, 490 + Math.sin(a) * 56], [540 + Math.cos(a) * 86, 490 + Math.sin(a) * 86]], P('hook', 'killed', 0.5), INK, 6, doodleA);
    }
    hand(ctx, '0', 540, 512, { size: 54, col: INK, p: P('hook', 'killed', 0.4), align: 'center', weight: 700, alpha: doodleA });
    hand(ctx, 'grad = 0', 540, 602, { size: 34, col: INK, p: P('hook', 'killed', 0.6), align: 'center', weight: 700, alpha: doodleA });
    marker(ctx, ellipsePts(540, 490, 108, 84), P('hook', 'bringing', 0.5), BLUE, 7, doodleA);
    hand(ctx, 'back!', 540, 650, { size: 38, col: BLUE, p: Q('hook', 'bringing', 0.25, 0.4), align: 'center', weight: 700, alpha: doodleA });
  }
  // eraser passes that clear the doodle
  swipe(ctx, [830, 468], [330, 468], clamp(L('graph') / 0.55), { w: 150, ang: -0.05, s: 0.7 });
  swipe(ctx, [830, 602], [330, 602], clamp((L('graph') - 0.3) / 0.55), { w: 150, ang: 0.04, s: 0.7 });

  // ── the graph, drawn by the blue pen ──
  // row 1 (y 500): x → w·x → z
  nodeBox(ctx, 170, 500, 96, 96, P('graph', 'blue', 0.45), INK);
  hand(ctx, 'x', 170, 492, { size: 34, col: INK, p: P('graph', 'blue', 0.45), align: 'center', weight: 700 });
  hand(ctx, '2', 170, 538, { size: 30, col: BLUE, p: P('numbers', 'x', 0.35), align: 'center', weight: 700 });
  arrow(ctx, [[222, 500], [311, 500]], Q('graph', 'blue', 0.3, 0.35), INK, 6, 18);
  hand(ctx, '× w', 266, 470, { size: 28, col: INK, p: Q('graph', 'blue', 0.45, 0.3), align: 'center', weight: 700 });
  const bFill = P('fwd-z', 'times', 0.35);
  nodeBox(ctx, 370, 500, 110, 96, Q('graph', 'blue', 0.5, 0.45), INK, bFill);
  hand(ctx, 'w·x', 370, 492, { size: 30, col: INK, p: Q('graph', 'blue', 0.5, 0.45), align: 'center', weight: 700 });
  hand(ctx, '-2', 370, 538, { size: 30, col: BLUE, p: bFill, align: 'center', weight: 700 });
  arrow(ctx, [[429, 500], [515, 500]], Q('graph', 'blue', 0.8, 0.35), INK, 6, 18);
  hand(ctx, '+ b', 472, 470, { size: 28, col: INK, p: Q('graph', 'blue', 0.95, 0.3), align: 'center', weight: 700 });
  const cFill = P('fwd-z', 'three', 0.35);
  nodeCircle(ctx, 575, 500, 56, P('graph', 'z', 0.45), INK, cFill);
  hand(ctx, 'z', 575, 492, { size: 36, col: INK, p: P('graph', 'z', 0.45), align: 'center', weight: 700 });
  hand(ctx, '-3', 575, 540, { size: 32, col: BLUE, p: cFill, align: 'center', weight: 700 });
  // elbow down to row 2
  arrow(ctx, [[575, 556], [575, 640], [170, 640], [170, 700], [291, 700]], Q('graph', 'z', 0.35, 0.9), BLUE, 6, 20);
  // row 2 (y 700): leaky ReLU → a → L
  nodeBox(ctx, 370, 700, 150, 96, P('graph', 'leaky', 0.45), INK);
  hand(ctx, 'leaky', 370, 688, { size: 30, col: INK, p: P('graph', 'leaky', 0.45), align: 'center', weight: 700 });
  hand(ctx, 'ReLU α=0.1', 370, 726, { size: 24, col: GREEN, p: P('graph', 'leaky', 0.45), align: 'center', weight: 700 });
  arrow(ctx, [[449, 700], [535, 700]], Q('graph', 'leaky', 0.35, 0.35), INK, 6, 18);
  const fFill = P('fwd-a', 'three', 0.35);
  nodeCircle(ctx, 595, 700, 56, P('graph', 'squared', 0.45), INK, fFill);
  hand(ctx, 'a', 595, 692, { size: 36, col: INK, p: P('graph', 'squared', 0.45), align: 'center', weight: 700 });
  hand(ctx, '-0.3', 595, 734, { size: 28, col: BLUE, p: fFill, align: 'center', weight: 700 });
  arrow(ctx, [[655, 700], [740, 700]], Q('graph', 'squared', 0.3, 0.35), INK, 6, 18);
  const gFill = P('fwd-loss', 'six', 0.35);
  nodeCircle(ctx, 800, 700, 56, Q('graph', 'squared', 0.5, 0.45), INK, gFill);
  hand(ctx, 'L', 800, 692, { size: 36, col: INK, p: Q('graph', 'squared', 0.5, 0.45), align: 'center', weight: 700 });
  hand(ctx, '1.69', 800, 734, { size: 26, col: BLUE, p: gFill, align: 'center', weight: 700 });
  // red on-ramp: the backward pen drops in at the end of the graph beat
  arrow(ctx, [[800, 758], [800, 786]], P('graph', 'error', 0.4), RED, 6, 18);

  // forward workings (right of row 1)
  hand(ctx, 'z = (-1)·2 + (-1)', 620, 578, { size: 28, col: INK, p: P('fwd-z', 'equals', 0.5), weight: 700 });
  hand(ctx, '= -3', 860, 582, { size: 36, col: BLUE, p: P('fwd-z', 'three', 0.35), weight: 700 });
  // loss label above G
  handChunks(ctx, [
    { str: 'L = (a - y)²', p: P('fwd-loss', 'loss', 0.4), col: INK },
    { str: ' = (-1.3)²', p: P('fwd-loss', 'three', 0.35), col: INK },
    { str: ' = 1.69', p: P('fwd-loss', 'six', 0.35), col: BLUE },
  ], 800, 618, { size: 26, align: 'center', weight: 700 });

  // ── given numbers strip ──
  const stripA = 1 - clamp(L('lock') / 0.5);
  if (stripA > 0) {
    hand(ctx, 'x = 2', 140, 312, { size: 34, col: INK, p: P('numbers', 'x', 0.35), alpha: stripA, weight: 700 });
    const wA = stripA * (1 - clamp((cue('step', 'four') - 0.1) / 0.3));
    hand(ctx, 'w = -1', 275, 312, { size: 34, col: INK, p: P('numbers', 'minus', 0.35), alpha: wA, weight: 700 });
    hand(ctx, 'b = -1', 430, 312, { size: 34, col: INK, p: P('numbers', 'b', 0.35), alpha: stripA, weight: 700 });
    hand(ctx, 'y = 1', 560, 312, { size: 34, col: INK, p: P('numbers', 'y', 0.35), alpha: stripA, weight: 700 });
    hand(ctx, 'α = 0.1', 655, 312, { size: 34, col: GREEN, p: P('numbers', 'alpha', 0.35), alpha: stripA, weight: 700 });
    marker(ctx, ellipsePts(722, 294, 72, 30), Q('numbers', 'alpha', 0.3, 0.4), GREEN, 5, stripA);
  }
  // w updated after the gradient step (small dab of eraser, then the new value)
  swipe(ctx, [400, 312], [255, 312], clamp((cue('step', 'four') - 0.15) / 0.35), { w: 64, s: 0.35 });
  hand(ctx, 'w = -0.48', 275, 312, { size: 34, col: BLUE, p: Q('step', 'four', 0.5, 0.4), weight: 700, alpha: stripA });

  // ── the leaky ReLU plot (bottom left) ──
  const plotP = clamp(L('fwd-a') / 0.5);
  if (plotP > 0) {
    arrow(ctx, [[110, 990], [552, 990]], plotP, INK, 5, 18);
    arrow(ctx, [[330, 1032], [330, 862]], clamp((L('fwd-a') - 0.15) / 0.5), INK, 5, 18);
    hand(ctx, 'z', 564, 1002, { size: 30, col: INK, p: plotP, weight: 700 });
    hand(ctx, 'a', 344, 872, { size: 30, col: INK, p: plotP, weight: 700 });
    const cR = Q('fwd-a', 'shallow', 0.1, 0.5);
    const cL = Q('fwd-a', 'shallow', 0.35, 0.5);
    marker(ctx, [[330, 990], [486, 882]], cR, BLUE, 8);
    marker(ctx, [[330, 990], [122, 1004]], cL, BLUE, 8);
    if (cR > 0.95 && cL > 0.95) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(330, 990, 6, 0, TAU);
      ctx.fill();
    }
    hand(ctx, 'slope 1', 398, 928, { size: 28, col: BLUE, p: Q('fwd-a', 'shallow', 0.55, 0.4), weight: 700 });
    const leakP = P('fwd-a', 'alpha', 0.4);
    if (leakP > 0) {
      marker(ctx, [[330, 990], [122, 1004]], leakP, GREEN, 11, 0.7 + 0.3 * Math.sin(t * 4));
      hand(ctx, 'slope α = 0.1', 128, 962, { size: 30, col: GREEN, p: Q('fwd-a', 'alpha', 0.2, 0.4), weight: 700 });
    }
    const dotP = P('fwd-a', 'three', 0.35);
    if (dotP > 0) {
      ctx.save();
      ctx.globalAlpha *= dotP;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(174, 1001);
      ctx.lineTo(174, 990);
      ctx.moveTo(174, 1001);
      ctx.lineTo(330, 1001);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha *= dotP;
      ctx.fillStyle = BLUE;
      ctx.beginPath();
      ctx.arc(174, 1001, 9, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      hand(ctx, 'z = -3', 174, 1032, { size: 26, col: INK, p: Q('fwd-a', 'three', 0.15, 0.35), align: 'center', weight: 700 });
      hand(ctx, 'a = -0.3', 344, 1026, { size: 26, col: INK, p: Q('fwd-a', 'three', 0.25, 0.35), weight: 700 });
    }
  }
  // leak beat: big alpha at the kink
  hand(ctx, 'α', 352, 952, { size: 46, col: GREEN, p: P('leak', 'leak', 0.4), weight: 800 });

  // ── backward pass: the red pen races back (row 2 lane, y 810) ──
  arrow(ctx, [[800, 810], [595, 810]], Q('back-start', 'races', 0.1, 0.5), RED, 7, 22);
  arrow(ctx, [[595, 810], [370, 810]], Q('back-start', 'races', 0.55, 0.5), RED, 7, 22);
  arrow(ctx, [[370, 810], [170, 810]], P('dz', 'so', 0.5), RED, 7, 22);
  arrow(ctx, [[192, 810], [192, 622], [597, 622], [597, 562]], Q('dz', 'survives', 0.25, 0.6), RED, 7, 22);
  badge(ctx, 800, 810, '1', P('back-start', 'red', 0.3), RED);
  badge(ctx, 595, 810, '-2.6', P('back-start', 'six', 0.3), RED);
  badge(ctx, 370, 810, '×0.1', P('leak', 'alpha', 0.3), GREEN);
  badge(ctx, 170, 810, '-0.26', P('dz', 'survives', 0.3), RED);
  hand(ctx, 'dL/da', 697, 764, { size: 26, col: RED, p: P('back-start', 'equals', 0.4), align: 'center', weight: 700 });
  hand(ctx, '= 2(a - y)', 697, 794, { size: 24, col: RED, p: Q('back-start', 'equals', 0.2, 0.4), align: 'center', weight: 700 });
  hand(ctx, '× α', 492, 764, { size: 26, col: GREEN, p: Q('leak', 'alpha', 0.15, 0.4), align: 'center', weight: 700 });
  hand(ctx, 'dL/dz', 255, 764, { size: 26, col: RED, p: P('dz', 'times', 0.4), align: 'center', weight: 700 });

  // the gradient pulse: enters the leaky node big, leaves at a tenth
  const dzPh = env.phase('dz');
  if (dzPh.local > 0.2 && dzPh.local < dzPh.dur) {
    const path = [[800, 810], [595, 810], [370, 810], [192, 810], [192, 622], [597, 622], [597, 562]];
    const segs = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      segs.push(d);
      total += d;
    }
    const q = clamp((dzPh.local - 0.2) / (dzPh.dur * 0.55));
    const distTotal = q * total;
    let dist = distTotal;
    let idx = 0;
    while (idx < segs.length - 1 && dist > segs[idx]) {
      dist -= segs[idx];
      idx++;
    }
    const f = dist / Math.max(1e-6, segs[idx]);
    const px = lerp(path[idx][0], path[idx + 1][0], f);
    const py = lerp(path[idx][1], path[idx + 1][1], f);
    const dE = segs[0] + segs[1];
    const r = lerp(15, 4, clamp((distTotal - dE) / 40));
    glow(ctx, RED, 16, () => {
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    });
  }

  // ── row 1 backward lane (y 420) ──
  arrow(ctx, [[575, 420], [370, 420]], P('grads-w', 'equals', 0.5), RED, 7, 22);
  arrow(ctx, [[370, 420], [170, 420]], P('grads-bx', 'flips', 0.5), RED, 7, 22);
  badge(ctx, 575, 420, '-0.26', Q('dz', 'survives', 0.4, 0.3), RED);
  badge(ctx, 472, 420, '-0.26', P('grads-bx', 'is', 0.3), RED);
  badge(ctx, 370, 420, '-0.52', P('grads-w', 'five', 0.3), RED);
  badge(ctx, 170, 420, '+0.26', P('grads-bx', 'plus', 0.3), RED);

  // ── derby log (bottom right): wrong turn, then the gradient workings, then the step ──
  const wtA = 1 - clamp((cue('wrong-turn', 'dead') - 0.45) / 0.5);
  if (wtA > 0) {
    arrow(ctx, [[640, 960], [902, 960]], P('wrong-turn', 'plain', 0.4), GRAY, 5, 16, wtA);
    arrow(ctx, [[640, 960], [640, 888]], P('wrong-turn', 'plain', 0.4), GRAY, 5, 16, wtA);
    marker(ctx, [[640, 960], [890, 960]], Q('wrong-turn', 'plain', 0.2, 0.4), GRAY, 9, wtA);
    hand(ctx, 'plain ReLU · slope 0', 770, 998, { size: 26, col: GRAY, p: Q('wrong-turn', 'zero', 0.1, 0.4), align: 'center', weight: 700, alpha: wtA });
    hand(ctx, 'grad = 0', 770, 1042, { size: 34, col: GRAY, p: P('wrong-turn', 'zero', 0.4), align: 'center', weight: 700, alpha: wtA });
    const dnP = Q('wrong-turn', 'dead', 0.05, 0.3);
    if (dnP > 0) {
      marker(ctx, circlePts(882, 912, 26, 30, 1.5), dnP, GRAY, 5, wtA);
      marker(ctx, [[870, 902], [880, 912]], dnP, GRAY, 4, wtA);
      marker(ctx, [[880, 902], [870, 912]], dnP, GRAY, 4, wtA);
      marker(ctx, [[890, 902], [900, 912]], dnP, GRAY, 4, wtA);
      marker(ctx, [[900, 902], [890, 912]], dnP, GRAY, 4, wtA);
      marker(ctx, [[872, 926], [892, 926]], dnP, GRAY, 4, wtA);
    }
  }
  swipe(ctx, [950, 950], [610, 950], clamp((cue('wrong-turn', 'dead') - 0.45) / 0.7), { w: 190, ang: 0.03, s: 0.7 });
  const xP = Q('wrong-turn', 'dead', 1.15, 0.3);
  if (xP > 0) {
    marker(ctx, [[868, 918], [912, 962]], xP, RED, 8);
    marker(ctx, [[912, 918], [868, 962]], xP, RED, 8);
  }
  // gradient workings
  hand(ctx, 'dL/dw = dL/dz × x', 600, 890, { size: 26, col: RED, p: P('grads-w', 'equals', 0.4), weight: 700 });
  hand(ctx, '= -0.26 × 2 = -0.52', 600, 924, { size: 26, col: RED, p: P('grads-w', 'five', 0.4), weight: 700 });
  hand(ctx, 'dL/db = -0.26', 600, 962, { size: 26, col: RED, p: P('grads-bx', 'is', 0.4), weight: 700 });
  hand(ctx, 'dL/dx = dL/dz × w', 600, 996, { size: 26, col: RED, p: P('grads-bx', 'flips', 0.4), weight: 700 });
  hand(ctx, '= -0.26 × (-1) = +0.26', 600, 1030, { size: 26, col: RED, p: P('grads-bx', 'plus', 0.4), weight: 700 });
  // the step
  hand(ctx, 'w: -1 → -0.48', 600, 1078, { size: 34, col: BLUE, p: P('step', 'four', 0.4), weight: 700 });
  hand(ctx, 'loss 1.69 → 1.43', 600, 1122, { size: 28, col: GREEN, p: P('step', 'loss', 0.4), weight: 700 });

  // ── lock: erase the strip, write the closing line ──
  swipe(ctx, [1000, 312], [80, 312], clamp(L('lock') / 0.6), { w: 90, ang: -0.02, s: 0.7 });
  handChunks(ctx, [
    { str: 'slope 1 right', p: Q('lock', 'leak', 0.15, 0.4), col: INK },
    { str: ' · slope ', p: Q('lock', 'leak', 0.45, 0.3), col: INK },
    { str: '0.1', p: P('lock', 'tenth', 0.3), col: GREEN },
    { str: ' left', p: Q('lock', 'tenth', 0.15, 0.3), col: INK },
  ], 140, 300, { size: 46, weight: 700 });
  const l2 = hand(ctx, 'no dead neurons', 140, 372, { size: 54, col: INK, p: P('lock', 'dead', 0.45), weight: 700 });
  hand(ctx, ' on this board', 140 + l2 + 14, 372, { size: 40, col: INK, p: Q('lock', 'dead', 0.35, 0.4), weight: 700 });
  marker(ctx, [[140, 394], [835, 388]], Q('lock', 'board', 0.1, 0.5), BLUE, 8);
}

// ── finish flag doodle next to the stopwatch (screen space) ──
function finishFlag(ctx, env) {
  const p = env.cue('lock', 'board') / 0.4;
  if (p <= 0) return;
  marker(ctx, [[960, 300], [960, 215]], clamp(p), INK, 5);
  const k = clamp(p);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      if ((r + c) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha *= k;
        ctx.fillStyle = INK;
        ctx.fillRect(962 + c * 16, 217 + r * 16, 15, 15);
        ctx.restore();
      }
    }
  }
}

export default defineVideo({
  id: 101,
  accent: 'coral',
  backdrop: false,
  draw(ctx, t, env) {
    drawRoom(ctx);
    drawBoard(ctx);
    ctx.save();
    rr(ctx, INNER.x, INNER.y, INNER.w, INNER.h, 12);
    ctx.clip();
    const c = camAt(env);
    ctx.save();
    camera(ctx, { zoom: c.z, x: c.x, y: c.y, t });
    drawContent(ctx, t, env);
    ctx.restore();
    ctx.restore();
    drawDesk(ctx);
    stopwatch(ctx, t, env);
    finishFlag(ctx, env);
    vignette(ctx, 0.5);
  },
});
