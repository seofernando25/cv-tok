// Q112 · "We stamp their outline" — format: cookie-cutter.
// Warm bakery-factory side elevation: a steel conveyor carries dough blobs past a gantry whose
// carriage swaps tool heads (scanner, press roller, probe, printer, cookie cutter). Each beat
// animates the real maths: nine anchors fan out as 3 scales x 3 aspect ratios, RoI Align bilinear
// samples are really computed from the cell values on screen, the mask grid really votes per
// pixel, and the three losses really sum into the total. All reveals key off env cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, glow, vignette, grain, withAlpha, mix, camera, particles, bigType, label, counter,
  neonPath, sampleBezier, pointAlong,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
// cream / copper / sage bakery palette on warm near-black
const CREAM = '#F5E9D2';
const COPPER = '#E89B5C';
const COPPER_D = '#8A5A2B';
const HONEY = '#E8C46A';
const SAGE = '#A9C08C';
const SAGE_L = '#D6E4B8';
const DOUGH_L = '#F2D6A2';
const DOUGH = '#E3B877';
const DOUGH_D = '#B98A4E';
const CHIP = '#6B4426';
const STEEL = '#8F959E';
const STEEL_D = '#3A3F46';
const STEEL_DD = '#1C1F24';
const RED = '#FF6A5C';
const PINK = '#FF9ECF';
const BG_TOP = '#171009';
const BG_BOT = '#080604';
const INK = '#0C0805';

const BELT_Y = 880; // belt top surface
const RAIL_Y = 296; // gantry rail
const COOKIE_CY = BELT_Y - 58;

// ── deterministic dough blobs ──
const R = rng(112);
const COOKIES = Array.from({ length: 6 }, (_, i) => {
  const n = 18;
  const rad = 72 + R() * 24;
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const r2 = rad * (0.84 + R() * 0.3);
    pts.push([Math.cos(a) * r2, Math.sin(a) * r2 * 0.8]);
  }
  const chips = Array.from({ length: 5 }, () => [(R() - 0.5) * rad * 1.1, (R() - 0.5) * rad * 0.8, 5 + R() * 4]);
  return { pts, rad, chips, conf: (0.9 + R() * 0.09).toFixed(2) };
});

// belt speed per beat — machines pause for precision work
const BEAT_SPEED = {
  hook: 34, detect: 34, rpn: 18, extend: 0, backbone: 0, roialign: 0, noquant: 0,
  branch: 16, binary: 0, stamp: 0, loss: 28, agnostic: 0, lock: 24,
};

function beltOffset(env, t) {
  let off = 0;
  for (const b of env.beats) {
    const s = BEAT_SPEED[b.key] ?? 20;
    const z = Math.min(b.end, t);
    if (z > b.start) off += s * (z - b.start);
  }
  return off;
}
const cookieX = (i, env, t) => ((((i * 300 + beltOffset(env, t)) % 1800) + 1800) % 1800) - 360;

/** Index of the cookie nearest x=560 when the hook beat starts (the hook hero). */
function hookHeroIndex(env) {
  const b = env.beat('hook');
  const t0 = b ? b.start : 0;
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < COOKIES.length; i++) {
    const d = Math.abs(cookieX(i, env, t0) - 560);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** Index of the cookie nearest x=560 when the binary beat starts (the hero cookie). */
function heroIndex(env) {
  const b = env.beat('binary');
  const t0 = b ? b.start : 0;
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < COOKIES.length; i++) {
    const d = Math.abs(cookieX(i, env, t0) - 560);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// ── feature-map hologram (rpn / backbone beats) ──
const HOLO = { x: 270, y: 430, cols: 6, rows: 4, cw: 90, ch: 62, gap: 6 };
const holoW = HOLO.cols * (HOLO.cw + HOLO.gap) - HOLO.gap;
const holoH = HOLO.rows * (HOLO.ch + HOLO.gap) - HOLO.gap;
const holoCX = (c) => HOLO.x + c * (HOLO.cw + HOLO.gap) + HOLO.cw / 2;
const holoCY = (r) => HOLO.y + r * (HOLO.ch + HOLO.gap) + HOLO.ch / 2;
const RH = rng(212);
const HOLO_V = Array.from({ length: HOLO.rows }, () =>
  Array.from({ length: HOLO.cols }, () => Math.round((0.15 + RH() * 0.8) * 10) / 10));

// ── RoI Align close-up panel (roialign / noquant beats) ──
const FP = { x: 130, y: 330, cell: 104, gap: 8 }; // 4x4 feature grid
const OP = { x: 700, y: 430, cell: 104, gap: 8 }; // 2x2 fixed output grid
const fpx = (u) => FP.x + u * (FP.cell + FP.gap);
const fpy = (v) => FP.y + v * (FP.cell + FP.gap);
const RV = rng(312);
const V4 = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => Math.round((0.15 + RV() * 0.8) * 10) / 10));
const PROP = { x0: 0.7, y0: 0.8, x1: 3.3, y1: 3.4 }; // proposal rect in cell units (fractional!)

/** Sample point of output bin (bi, bj) mapped into the proposal, in cell units. */
function sampleUV(bi, bj) {
  return [
    PROP.x0 + ((bi + 0.5) / 2) * (PROP.x1 - PROP.x0),
    PROP.y0 + ((bj + 0.5) / 2) * (PROP.y1 - PROP.y0),
  ];
}
/** Real bilinear interpolation of V4 at fractional cell coords (u, v). */
function bilinear(u, v) {
  const c0 = Math.min(2, Math.max(0, Math.floor(u)));
  const r0 = Math.min(2, Math.max(0, Math.floor(v)));
  const fx = clamp(u - c0);
  const fy = clamp(v - r0);
  const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
  const cells = [[r0, c0], [r0, c0 + 1], [r0 + 1, c0], [r0 + 1, c0 + 1]];
  const val = w.reduce((s, wi, k) => s + wi * V4[cells[k][0]][cells[k][1]], 0);
  return { c0, r0, fx, fy, w, cells, val };
}

// ── camera schedule ──
// Camera ys are chosen so the belt bottom (world y 924) always lands above screen y 1215,
// keeping the caption band clear after the camera transform.
const CAMS = {
  hook: { x: 540, y: 700, z: 1.04 },
  detect: { x: 540, y: 740, z: 1.0 },
  rpn: { x: 558, y: 700, z: 1.1 },
  extend: { x: 720, y: 695, z: 1.08 },
  backbone: { x: 480, y: 690, z: 1.04 },
  roialign: { x: 525, y: 560, z: 1.15 },
  noquant: { x: 525, y: 560, z: 1.15 },
  branch: { x: 620, y: 680, z: 1.0 },
  binary: { x: 540, y: 720, z: 1.2 },
  stamp: { x: 540, y: 720, z: 1.18 },
  loss: { x: 540, y: 520, z: 1.0 },
  agnostic: { x: 540, y: 720, z: 1.12 },
  lock: { x: 540, y: 700, z: 0.94 },
};

function camAt(env, t, heroX) {
  const i = env.beatIndex;
  const key = env.current.key;
  const cur = { ...(CAMS[key] || CAMS.lock) };
  if (key === 'binary' || key === 'stamp' || key === 'agnostic') cur.x = clamp(heroX, 400, 680);
  const prevKey = i > 0 ? env.beats[i - 1].key : key;
  const prev = { ...(CAMS[prevKey] || cur) };
  if (prevKey === 'binary' || prevKey === 'stamp' || prevKey === 'agnostic') prev.x = clamp(heroX, 400, 680);
  const k = easeInOut(clamp(env.phase(key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── small helpers ──
function inPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function blobPath(ctx, pts, cx, cy) {
  ctx.beginPath();
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2 + cx, (a[1] + b[1]) / 2 + cy];
  let m = mid(pts[n - 1], pts[0]);
  ctx.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    m = mid(p, q);
    ctx.quadraticCurveTo(p[0] + cx, p[1] + cy, m[0], m[1]);
  }
  ctx.closePath();
}

function tag(ctx, str, x, y, col, { size = 36, align = 'center', alpha = 1 } = {}) {
  text(ctx, str, x, y, {
    size, weight: 700, family: 'mono', color: col, align, alpha,
    stroke: 'rgba(12,8,5,0.85)', strokeWidth: 8,
  });
}

/** Detection box + label riding a cookie. */
function detectionOverlay(ctx, x, cy, rad, conf, boxP, labelP, col = COPPER, labelDx = 0) {
  if (boxP > 0) {
    const k = easeOutBack(clamp(boxP));
    const w = rad * 2.3 * k;
    const h = rad * 1.95 * k;
    ctx.save();
    ctx.globalAlpha *= clamp(boxP * 1.5);
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    rr(ctx, x - w / 2, cy - h / 2, w, h, 14);
    ctx.stroke();
    ctx.setLineDash([]);
    // corner ticks
    ctx.lineWidth = 7;
    const cs = 26;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x + (sx * w) / 2 - sx * cs, cy + (sy * h) / 2);
      ctx.lineTo(x + (sx * w) / 2, cy + (sy * h) / 2);
      ctx.lineTo(x + (sx * w) / 2, cy + (sy * h) / 2 - sy * cs);
      ctx.stroke();
    });
    ctx.restore();
  }
  if (labelP > 0) {
    tag(ctx, `cookie ${conf}`, x + labelDx, cy - rad * 1.15, col, { alpha: clamp(labelP) });
  }
}

/** Glowing mask outline tracing a cookie blob. */
function maskOutline(ctx, cookie, x, cy, p, col = SAGE_L) {
  if (p <= 0) return;
  const pts = cookie.pts.map(([px, py]) => [px + x, py + cy]);
  pts.push(pts[0]);
  glow(ctx, col, 16, () => {
    neonPath(ctx, pts, { colour: col, width: 7, p: clamp(p), blur: 14 });
  });
}

// ── room ──
function drawRoom(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BG_TOP);
  g.addColorStop(0.55, '#0E0A06');
  g.addColorStop(1, BG_BOT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // warm window light from upper left
  const lg = ctx.createLinearGradient(0, 0, 0, 1150);
  lg.addColorStop(0, 'rgba(245,233,210,0.055)');
  lg.addColorStop(1, 'rgba(245,233,210,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(180, -20);
  ctx.lineTo(420, -20);
  ctx.lineTo(760, 1150);
  ctx.lineTo(60, 1150);
  ctx.closePath();
  ctx.fill();
  // back-wall panels
  ctx.strokeStyle = 'rgba(245,233,210,0.035)';
  ctx.lineWidth = 3;
  for (let y = 180; y < 860; y += 170) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  for (let x = 90; x < W; x += 180) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, 860);
    ctx.stroke();
  }
  // floor fades to near-black well above the caption band
  const fg = ctx.createLinearGradient(0, 930, 0, 1180);
  fg.addColorStop(0, 'rgba(8,6,4,0)');
  fg.addColorStop(1, 'rgba(8,6,4,0.96)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 930, W, 260);
  ctx.fillStyle = '#080604';
  ctx.fillRect(0, 1180, W, H - 1180);
}

// ── conveyor ──
function drawBelt(ctx, env, t) {
  const off = beltOffset(env, t);
  // legs
  ctx.fillStyle = STEEL_DD;
  [180, 880].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x - 26, BELT_Y + 44);
    ctx.lineTo(x + 26, BELT_Y + 44);
    ctx.lineTo(x + 40, 1150);
    ctx.lineTo(x - 40, 1150);
    ctx.closePath();
    ctx.fill();
  });
  // belt band
  const bg = ctx.createLinearGradient(0, BELT_Y, 0, BELT_Y + 44);
  bg.addColorStop(0, '#6E747C');
  bg.addColorStop(0.25, STEEL);
  bg.addColorStop(1, STEEL_D);
  ctx.fillStyle = bg;
  ctx.fillRect(0, BELT_Y, W, 44);
  // copper top stripe
  ctx.fillStyle = withAlpha(COPPER, 0.5);
  ctx.fillRect(0, BELT_Y - 5, W, 5);
  // moving tread marks
  ctx.fillStyle = 'rgba(20,24,28,0.5)';
  const step = 64;
  const start = -((off % step) + step) % step;
  for (let x = start; x < W + step; x += step) ctx.fillRect(x, BELT_Y + 8, 26, 28);
  // rollers
  [36, W - 36].forEach((x) => {
    ctx.save();
    ctx.translate(x, BELT_Y + 22);
    ctx.rotate(off / 30);
    ctx.fillStyle = STEEL_D;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 5;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((k / 4) * TAU) * 24, Math.sin((k / 4) * TAU) * 24);
      ctx.stroke();
    }
    ctx.fillStyle = COPPER_D;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
  // soft shadow under belt
  const sg = ctx.createLinearGradient(0, BELT_Y + 44, 0, BELT_Y + 120);
  sg.addColorStop(0, 'rgba(0,0,0,0.5)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, BELT_Y + 44, W, 76);
}

// ── dough blobs ──
function drawCookies(ctx, env, t) {
  for (let i = 0; i < COOKIES.length; i++) {
    const x = cookieX(i, env, t);
    if (x < -220 || x > W + 220) continue;
    const c = COOKIES[i];
    // contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, BELT_Y + 2, c.rad * 0.95, 12, 0, 0, TAU);
    ctx.fill();
    // blob
    const g = ctx.createRadialGradient(x - c.rad * 0.3, COOKIE_CY - c.rad * 0.4, 10, x, COOKIE_CY, c.rad * 1.2);
    g.addColorStop(0, DOUGH_L);
    g.addColorStop(0.6, DOUGH);
    g.addColorStop(1, DOUGH_D);
    blobPath(ctx, c.pts, x, COOKIE_CY);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = withAlpha(DOUGH_D, 0.8);
    ctx.lineWidth = 3;
    ctx.stroke();
    // chips
    ctx.fillStyle = CHIP;
    c.chips.forEach(([cx, cy, r]) => {
      ctx.beginPath();
      ctx.arc(x + cx, COOKIE_CY + cy, r, 0, TAU);
      ctx.fill();
    });
  }
}

// ── gantry: rail, carriage, arm, tool heads ──
function drawRail(ctx) {
  const g = ctx.createLinearGradient(0, RAIL_Y - 16, 0, RAIL_Y + 16);
  g.addColorStop(0, '#5A6068');
  g.addColorStop(0.5, STEEL);
  g.addColorStop(1, STEEL_D);
  ctx.fillStyle = g;
  rr(ctx, 90, RAIL_Y - 16, 900, 32, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,24,28,0.6)';
  for (let x = 120; x < 990; x += 60) {
    ctx.beginPath();
    ctx.arc(x, RAIL_Y, 4, 0, TAU);
    ctx.fill();
  }
  // end brackets
  ctx.fillStyle = STEEL_D;
  [90, 990].forEach((x) => {
    rr(ctx, x - 14, RAIL_Y - 30, 28, 60, 6);
    ctx.fill();
  });
}

function drawCarriage(ctx, x) {
  ctx.fillStyle = STEEL_DD;
  rr(ctx, x - 62, RAIL_Y + 16, 124, 56, 12);
  ctx.fill();
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = withAlpha(COPPER, 0.85);
  ctx.fillRect(x - 62, RAIL_Y + 40, 124, 6);
  // wheels on rail
  ctx.fillStyle = STEEL;
  [-40, 40].forEach((dx) => {
    ctx.beginPath();
    ctx.arc(x + dx, RAIL_Y + 14, 10, 0, TAU);
    ctx.fill();
  });
}

function drawArm(ctx, x, topY, botY) {
  const g = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
  g.addColorStop(0, STEEL_D);
  g.addColorStop(0.5, STEEL);
  g.addColorStop(1, STEEL_D);
  ctx.fillStyle = g;
  ctx.fillRect(x - 13, topY, 26, Math.max(0, botY - topY));
  ctx.fillStyle = STEEL_DD;
  ctx.fillRect(x - 18, topY + (botY - topY) * 0.45, 36, 14);
}

function drawHead(ctx, x, y, kind, t, opt = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'scan') {
    ctx.fillStyle = STEEL_DD;
    rr(ctx, -46, -28, 92, 56, 12);
    ctx.fill();
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 3;
    ctx.stroke();
    glow(ctx, COPPER, 18, () => {
      ctx.fillStyle = COPPER;
      ctx.beginPath();
      ctx.arc(0, 22, 13, 0, TAU);
      ctx.fill();
    });
    ctx.fillStyle = withAlpha(COPPER, 0.25);
    ctx.beginPath();
    ctx.moveTo(-13, 30);
    ctx.lineTo(13, 30);
    ctx.lineTo(30, 90);
    ctx.lineTo(-30, 90);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'press') {
    const g = ctx.createLinearGradient(0, -24, 0, 24);
    g.addColorStop(0, STEEL);
    g.addColorStop(0.5, '#C7CDD4');
    g.addColorStop(1, STEEL_D);
    ctx.fillStyle = g;
    rr(ctx, -84, -24, 168, 48, 22);
    ctx.fill();
    ctx.save();
    ctx.rotate(t * 2.2);
    ctx.strokeStyle = STEEL_DD;
    ctx.lineWidth = 5;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((k / 3) * TAU) * 18, Math.sin((k / 3) * TAU) * 18);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = COPPER_D;
    [-84, 84].forEach((dx) => {
      ctx.beginPath();
      ctx.arc(dx, 0, 12, 0, TAU);
      ctx.fill();
    });
  } else if (kind === 'probe') {
    ctx.fillStyle = STEEL_DD;
    rr(ctx, -30, -22, 60, 44, 10);
    ctx.fill();
    ctx.strokeStyle = SAGE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 34, 15, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-24, 34);
    ctx.lineTo(24, 34);
    ctx.moveTo(0, 10);
    ctx.lineTo(0, 58);
    ctx.stroke();
  } else if (kind === 'project') {
    ctx.fillStyle = STEEL_DD;
    rr(ctx, -42, -26, 84, 52, 12);
    ctx.fill();
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 3;
    ctx.stroke();
    glow(ctx, SAGE, 16, () => {
      ctx.fillStyle = SAGE_L;
      ctx.beginPath();
      ctx.arc(0, 20, 11, 0, TAU);
      ctx.fill();
    });
  } else if (kind === 'cutter') {
    const p = opt.p ?? 1;
    ctx.globalAlpha *= clamp(p);
    // handle
    ctx.fillStyle = STEEL_D;
    rr(ctx, -16, -60, 32, 40, 8);
    ctx.fill();
    // ring
    glow(ctx, SAGE, 14, () => {
      ctx.strokeStyle = SAGE;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, TAU);
      ctx.stroke();
    });
    ctx.strokeStyle = SAGE_L;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, TAU);
    ctx.stroke();
    // serrated teeth on the lower half
    ctx.fillStyle = SAGE_L;
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.12 + (k / 8) * 0.76);
      const tx = Math.cos(a) * 46;
      const ty = Math.sin(a) * 46;
      ctx.beginPath();
      ctx.moveTo(tx - 7, ty);
      ctx.lineTo(tx + 7, ty);
      ctx.lineTo(tx, ty + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = withAlpha(SAGE, 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, TAU);
    ctx.fill();
  } else if (kind === 'printer') {
    ctx.fillStyle = COPPER_D;
    rr(ctx, -38, -26, 76, 52, 10);
    ctx.fill();
    ctx.strokeStyle = COPPER;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(-24, 14, 48, 8);
    ctx.fillStyle = CREAM;
    ctx.fillRect(-18, 22, 36, 26);
    ctx.strokeStyle = withAlpha(INK, 0.4);
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-12, 30 + k * 7);
      ctx.lineTo(12, 30 + k * 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ── feature-map hologram ──
function drawHolo(ctx, t, env, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // glass panel
  rr(ctx, HOLO.x - 18, HOLO.y - 18, holoW + 36, holoH + 36, 18);
  ctx.fillStyle = 'rgba(24,16,9,0.72)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(COPPER, 0.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  // cells
  for (let r = 0; r < HOLO.rows; r++) {
    for (let c = 0; c < HOLO.cols; c++) {
      const x = HOLO.x + c * (HOLO.cw + HOLO.gap);
      const y = HOLO.y + r * (HOLO.ch + HOLO.gap);
      ctx.fillStyle = withAlpha(COPPER, 0.05 + 0.05 * HOLO_V[r][c]);
      rr(ctx, x, y, HOLO.cw, HOLO.ch, 8);
      ctx.fill();
      ctx.strokeStyle = withAlpha(COPPER, 0.3);
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, HOLO_V[r][c].toFixed(1), x + HOLO.cw / 2, y + HOLO.ch / 2 + 13, {
        size: 36, weight: 600, family: 'mono', color: withAlpha(CREAM, 0.75), align: 'center',
      });
    }
  }
  ctx.restore();
}

/** RPN beat: nine anchors fan out on one cell; a scan line sweeps the map. */
function drawRpn(ctx, t, env) {
  const P = (w, d = 0.4) => clamp(env.cue('rpn', w) / d);
  // scan line
  const scanX = HOLO.x - 60 + ((t * 170) % (holoW + 120));
  ctx.save();
  ctx.globalAlpha *= 0.8;
  const sg = ctx.createLinearGradient(scanX - 40, 0, scanX + 40, 0);
  sg.addColorStop(0, withAlpha(COPPER, 0));
  sg.addColorStop(0.5, withAlpha(COPPER, 0.35));
  sg.addColorStop(1, withAlpha(COPPER, 0));
  ctx.fillStyle = sg;
  ctx.fillRect(scanX - 40, HOLO.y - 18, 80, holoH + 36);
  ctx.restore();
  // nine anchors on cell (1, 2)
  const ax = holoCX(2);
  const ay = holoCY(1);
  const scales = [0.55, 0.8, 1.15];
  const ars = [1.7, 1.0, 0.59];
  const base = P('nine', 0.5);
  if (base > 0) {
    // highlight the anchor cell
    ctx.save();
    ctx.globalAlpha *= 0.5 * base;
    ctx.fillStyle = withAlpha(HONEY, 0.18);
    rr(ctx, HOLO.x + 2 * (HOLO.cw + HOLO.gap) - 4, HOLO.y + 1 * (HOLO.ch + HOLO.gap) - 4, HOLO.cw + 8, HOLO.ch + 8, 10);
    ctx.fill();
    ctx.restore();
    let i = 0;
    for (let s = 0; s < 3; s++) {
      for (let a = 0; a < 3; a++) {
        const p = clamp((env.cue('rpn', 'nine') - i * 0.08) / 0.35);
        i++;
        if (p <= 0) continue;
        const k = easeOutBack(p);
        const w = 84 * scales[s] * Math.sqrt(ars[a]) * k;
        const h = 84 * scales[s] / Math.sqrt(ars[a]) * k;
        ctx.save();
        ctx.globalAlpha *= clamp(p * 1.4) * (a === 1 ? 0.95 : 0.6);
        ctx.strokeStyle = a === 1 ? SAGE_L : COPPER;
        ctx.lineWidth = a === 1 ? 4.5 : 3.5;
        rr(ctx, ax - w / 2, ay - h / 2, w, h, 8);
        ctx.stroke();
        ctx.restore();
      }
    }
    // center dot
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(ax, ay, 6, 0, TAU);
    ctx.fill();
  }
  // labels live above the rail, clear of the scan head and the cookies
  tag(ctx, 'RPN: 9 anchors per cell', HOLO.x, 240, COPPER, { align: 'left', alpha: P('nine', 0.5) });
  tag(ctx, '3 scales x 3 ratios', HOLO.x, 192, SAGE_L, { align: 'left', alpha: P('ratios', 0.5) });
}

/** Backbone beat: press roller rolls left to right; features light up once; RPN scores after. */
function drawBackbone(ctx, t, env) {
  const ph = env.phase('backbone');
  const P = (w, d = 0.4) => clamp(env.cue('backbone', w) / d);
  const pressP = easeInOut(clamp(env.cue('backbone', 'extracts') / Math.max(0.8, ph.dur * 0.42)));
  const pressX = lerp(150, 930, pressP);
  // pressed trail on the belt: waffle grid behind the roller
  ctx.save();
  ctx.globalAlpha *= 0.5;
  ctx.strokeStyle = withAlpha(COPPER, 0.55);
  ctx.lineWidth = 2.5;
  for (let x = 150; x < pressX; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, BELT_Y - 66);
    ctx.lineTo(x, BELT_Y - 6);
    ctx.stroke();
  }
  for (let y = BELT_Y - 66; y < BELT_Y - 6; y += 30) {
    ctx.beginPath();
    ctx.moveTo(150, y);
    ctx.lineTo(pressX, y);
    ctx.stroke();
  }
  ctx.restore();
  // holo columns light up as the press passes (features extracted once)
  for (let c = 0; c < HOLO.cols; c++) {
    const colX = holoCX(c);
    const lit = clamp((pressX - colX) / 120);
    if (lit <= 0) continue;
    for (let r = 0; r < HOLO.rows; r++) {
      const x = HOLO.x + c * (HOLO.cw + HOLO.gap);
      const y = HOLO.y + r * (HOLO.ch + HOLO.gap);
      ctx.fillStyle = withAlpha(SAGE, 0.16 * lit);
      rr(ctx, x, y, HOLO.cw, HOLO.ch, 8);
      ctx.fill();
    }
  }
  // RPN scan over the map after the press (scoring anchors)
  const scanP = clamp(env.cue('backbone', 'slides') / Math.max(0.8, ph.dur * 0.4));
  if (scanP > 0) {
    const scanX = lerp(HOLO.x - 40, HOLO.x + holoW + 40, easeInOut(scanP));
    ctx.save();
    const sg = ctx.createLinearGradient(scanX - 36, 0, scanX + 36, 0);
    sg.addColorStop(0, withAlpha(SAGE_L, 0));
    sg.addColorStop(0.5, withAlpha(SAGE_L, 0.4));
    sg.addColorStop(1, withAlpha(SAGE_L, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(scanX - 36, HOLO.y - 18, 72, holoH + 36);
    ctx.restore();
    // anchor score dots in scanned cells (top-right corner, clear of the numbers)
    const scoreP = P('scoring', 0.5);
    if (scoreP > 0) {
      for (let r = 0; r < HOLO.rows; r++) {
        for (let c = 0; c < HOLO.cols; c++) {
          if (holoCX(c) > scanX) continue;
          ctx.fillStyle = withAlpha(SAGE_L, 0.9 * scoreP);
          ctx.beginPath();
          ctx.arc(HOLO.x + c * (HOLO.cw + HOLO.gap) + HOLO.cw - 13, HOLO.y + r * (HOLO.ch + HOLO.gap) + 13, 7, 0, TAU);
          ctx.fill();
        }
      }
    }
  }
  tag(ctx, 'backbone: one pass', 480, HOLO.y - 44, CREAM, { alpha: P('once', 0.5) });
  return pressX;
}

// ── RoI Align close-up panel ──
function drawRoiPanel(ctx, t, env, mode) {
  const key = mode; // 'roialign' | 'noquant'
  const P = (w, d = 0.4) => clamp(env.cue(key, w) / d);
  const appear = key === 'roialign' ? clamp(env.phase('roialign').local / 0.5) : 1;
  const dim = key === 'noquant' ? 0.55 : 1;
  const unit = FP.cell + FP.gap;
  ctx.save();
  ctx.globalAlpha *= appear * dim;
  // feature grid 4x4
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = FP.x + c * unit;
      const y = FP.y + r * unit;
      ctx.fillStyle = 'rgba(24,16,9,0.8)';
      rr(ctx, x, y, FP.cell, FP.cell, 10);
      ctx.fill();
      ctx.strokeStyle = withAlpha(COPPER, 0.4);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      text(ctx, V4[r][c].toFixed(1), x + FP.cell / 2, y + FP.cell / 2 + 13, {
        size: 40, weight: 700, family: 'mono', color: CREAM, align: 'center',
      });
    }
  }
  tag(ctx, 'feature map', FP.x, FP.y - 42, COPPER, { align: 'left' });
  // proposal rect (fractional on purpose)
  const propP = key === 'roialign' ? P('proposal', 0.5) : 1;
  if (propP > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(propP);
    ctx.strokeStyle = HONEY;
    ctx.lineWidth = 5;
    ctx.setLineDash([18, 12]);
    rr(ctx, fpx(PROP.x0), fpy(PROP.y0), (PROP.x1 - PROP.x0) * unit, (PROP.y1 - PROP.y0) * unit, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // fixed output grid 2x2
  const outP = key === 'roialign' ? P('fixed', 0.5) : 1;
  if (outP > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(outP);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const x = OP.x + c * unit;
        const y = OP.y + r * unit;
        ctx.fillStyle = 'rgba(24,16,9,0.8)';
        rr(ctx, x, y, OP.cell, OP.cell, 10);
        ctx.fill();
        ctx.strokeStyle = withAlpha(SAGE, 0.55);
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.restore();
    tag(ctx, 'fixed grid', OP.x + unit - FP.gap / 2, OP.y - 42, SAGE_L);
  }
  ctx.restore();

  if (key === 'roialign') drawRoiSamples(ctx, env);
  else drawNoQuant(ctx, env);
}

function drawRoiSamples(ctx, env) {
  const P = (w, d = 0.4) => clamp(env.cue('roialign', w) / d);
  const unit = FP.cell + FP.gap;
  const samplesP = env.cue('roialign', 'samples');
  const bilP = env.cue('roialign', 'bilinear');
  const interpP = env.cue('roialign', 'interpolation');
  // sample points appear staggered
  for (let bj = 0; bj < 2; bj++) {
    for (let bi = 0; bi < 2; bi++) {
      const k = bj * 2 + bi;
      const p = clamp((samplesP - k * 0.4) / 0.35);
      if (p <= 0) continue;
      const [u, v] = sampleUV(bi, bj);
      const x = fpx(u);
      const y = fpy(v);
      const kk = easeOutBack(p);
      ctx.save();
      ctx.globalAlpha *= clamp(p * 1.5);
      ctx.fillStyle = SAGE_L;
      ctx.beginPath();
      ctx.arc(x, y, 9 * kk, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha(SAGE_L, 0.6);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, 17 * kk, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
  // bilinear workings on the active point
  if (bilP > 0) {
    const active = interpP > 0 ? Math.min(3, Math.floor(interpP / 0.45)) : 0;
    for (let k = 0; k <= active; k++) {
      const bj = Math.floor(k / 2);
      const bi = k % 2;
      const [u, v] = sampleUV(bi, bj);
      const x = fpx(u);
      const y = fpy(v);
      const b = bilinear(u, v);
      const showW = k === active;
      // lines to the four neighbouring cell centres
      b.cells.forEach(([r, c], i) => {
        const cx = fpx(c + 0.5);
        const cy = fpy(r + 0.5);
        ctx.save();
        ctx.globalAlpha *= showW ? 0.9 : 0.3;
        ctx.strokeStyle = withAlpha(SAGE_L, 0.8);
        ctx.lineWidth = showW ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.restore();
        if (showW) {
          // weight label on a dark pill, 62% along the line, off the cell numbers
          const lx = lerp(x, cx, 0.62);
          const ly = lerp(y, cy, 0.62);
          const str = b.w[i].toFixed(2);
          ctx.save();
          ctx.fillStyle = 'rgba(12,8,5,0.88)';
          rr(ctx, lx - 52, ly - 40, 104, 46, 10);
          ctx.fill();
          ctx.strokeStyle = withAlpha(HONEY, 0.5);
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
          text(ctx, str, lx, ly - 8, {
            size: 36, weight: 700, family: 'mono', color: HONEY, align: 'center',
          });
        }
      });
      // value lands in the output cell
      const outP = clamp((bilP - k * 0.45) / 0.5);
      if (outP > 0) {
        const ox = OP.x + bi * unit + OP.cell / 2;
        const oy = OP.y + bj * unit + OP.cell / 2;
        text(ctx, counter(0, b.val, outP, 2), ox, oy + 14, {
          size: 44, weight: 700, family: 'mono', color: SAGE_L, align: 'center',
        });
      }
    }
    tag(ctx, 'bilinear interpolation', FP.x + 2 * unit - FP.gap / 2, FP.y - 100, HONEY, { alpha: P('bilinear', 0.5) });
  }
}

function drawNoQuant(ctx, env) {
  const P = (w, d = 0.4) => clamp(env.cue('noquant', w) / d);
  const unit = FP.cell + FP.gap;
  const [u, v] = sampleUV(0, 0);
  const x = fpx(u);
  const y = fpy(v);
  const b = bilinear(u, v);
  const snapU = Math.min(3, Math.max(0, Math.round(u)));
  const snapV = Math.min(3, Math.max(0, Math.round(v)));
  const sx = fpx(snapU);
  const sy = fpy(snapV);
  const snapP = P('snapping', 0.5);
  const exactP = P('exactly', 0.5);
  // old pooling: the point snaps to a whole cell corner
  if (snapP > 0) {
    const k = easeInOut(clamp(snapP));
    const gx = lerp(x, sx, k);
    const gy = lerp(y, sy, k);
    ctx.save();
    ctx.globalAlpha *= 0.95;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(gx, gy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(gx, gy, 10, 0, TAU);
    ctx.fill();
    if (k > 0.95) {
      // red cross strokes (drawn, not a glyph)
      ctx.strokeStyle = RED;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 20, sy - 20);
      ctx.lineTo(sx + 20, sy + 20);
      ctx.moveTo(sx + 20, sy - 20);
      ctx.lineTo(sx - 20, sy + 20);
      ctx.stroke();
    }
    ctx.restore();
    tag(ctx, 'old pooling: snapped', FP.x + 2 * unit - FP.gap / 2, FP.y - 100, RED, { alpha: clamp(snapP * 1.5) });
  }
  // RoI Align: the point stays exactly where it belongs
  if (exactP > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(env.t * 5);
    glow(ctx, SAGE_L, 20, () => {
      ctx.fillStyle = SAGE_L;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, TAU);
      ctx.fill();
    });
    ctx.strokeStyle = withAlpha(SAGE_L, 0.5 + 0.4 * pulse);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, 22 + 6 * pulse, 0, TAU);
    ctx.stroke();
    tag(ctx, 'align: exact', OP.x + unit - FP.gap / 2, OP.y - 100, SAGE_L, { alpha: clamp(exactP * 1.5) });
  }
  // the two verdicts, stacked under the output grid
  if (snapP > 0) {
    tag(ctx, `old ${V4[snapV][snapU].toFixed(1)}`, OP.x + unit - FP.gap / 2, OP.y + 2 * unit + 46, RED, { alpha: clamp(snapP * 1.5) });
  }
  if (exactP > 0) {
    tag(ctx, `align ${b.val.toFixed(2)}`, OP.x + unit - FP.gap / 2, OP.y + 2 * unit + 98, SAGE_L, { alpha: clamp(exactP * 1.5) });
  }
}

// ── branch beat: features split into two heads ──
function drawBranch(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('branch', w) / d);
  const O = [440, 690];
  const A = [700, 500]; // class + box head
  const B = [700, 660]; // mask head
  const pipeA = sampleBezier([O, [560, 690], [700, 620], A], 40);
  const pipeB = sampleBezier([O, [560, 730], [700, 740], B], 40);
  const splitP = P('split', 0.6);
  // junction box where the backbone feed splits
  ctx.fillStyle = STEEL_DD;
  rr(ctx, O[0] - 34, O[1] - 34, 68, 68, 14);
  ctx.fill();
  ctx.strokeStyle = withAlpha(COPPER, 0.7);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = withAlpha(HONEY, 0.9);
  ctx.beginPath();
  ctx.arc(O[0], O[1], 9, 0, TAU);
  ctx.fill();
  if (splitP > 0) {
    glow(ctx, COPPER, 10, () => neonPath(ctx, pipeA, { colour: COPPER, width: 9, p: splitP, blur: 10 }));
    glow(ctx, SAGE, 10, () => neonPath(ctx, pipeB, { colour: SAGE, width: 9, p: splitP, blur: 10 }));
    // packets flowing along both pipes
    for (let k = 0; k < 3; k++) {
      const f = ((t * 0.45 + k / 3) % 1) * splitP;
      const pa = pointAlong(pipeA, f);
      const pb = pointAlong(pipeB, f);
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.arc(pa[0], pa[1], 7, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pb[0], pb[1], 7, 0, TAU);
      ctx.fill();
    }
  }
  // second arm segment down to the mask head
  drawArm(ctx, B[0], 500, B[1] - 60);
  // heads on the carriage
  drawHead(ctx, A[0], A[1], 'printer', t);
  drawHead(ctx, B[0], B[1], 'cutter', t, { p: P('convonly', 0.5) });
  tag(ctx, 'CLASS + BOX', A[0], A[1] - 66, COPPER, { alpha: P('class', 0.5) });
  tag(ctx, 'MASK HEAD', B[0] + 150, B[1] + 6, SAGE_L, { align: 'left', alpha: P('convonly', 0.5) });
  tag(ctx, 'conv only', B[0] + 150, B[1] + 56, withAlpha(SAGE_L, 0.8), { size: 36, align: 'left', alpha: P('convonly', 0.5) });
}

// ── binary beat: the mask head votes per pixel ──
const MASK_N = 6;
const MASK_CELL = 34;
function maskGridGeom(heroX) {
  const size = MASK_N * MASK_CELL;
  return { x0: heroX - size / 2, y0: COOKIE_CY - size / 2, size };
}
function drawMaskGrid(ctx, env, hero, heroX, key, cueWord, alpha = 1) {
  const g = maskGridGeom(heroX);
  const cueT = env.cue(key, cueWord);
  if (cueT < 0) return 0;
  let inside = 0;
  let shown = 0;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let r = 0; r < MASK_N; r++) {
    for (let c = 0; c < MASK_N; c++) {
      const cx = g.x0 + c * MASK_CELL + MASK_CELL / 2;
      const cy = g.y0 + r * MASK_CELL + MASK_CELL / 2;
      const isIn = inPoly(hero.pts, cx - heroX, cy - COOKIE_CY);
      if (isIn) inside++;
      const p = clamp((cueT - (r + c) * 0.05) / 0.3);
      if (p <= 0) continue;
      shown += isIn ? 1 : 0;
      const x = g.x0 + c * MASK_CELL;
      const y = g.y0 + r * MASK_CELL;
      if (isIn) {
        glow(ctx, SAGE, 8, () => {
          ctx.fillStyle = withAlpha(SAGE, 0.75 * p);
          ctx.fillRect(x + 2, y + 2, MASK_CELL - 4, MASK_CELL - 4);
        });
      } else {
        ctx.fillStyle = `rgba(16,11,7,${0.35 * p})`;
        ctx.fillRect(x + 2, y + 2, MASK_CELL - 4, MASK_CELL - 4);
      }
      ctx.strokeStyle = withAlpha(isIn ? SAGE_L : COPPER, 0.35 * p);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, MASK_CELL - 4, MASK_CELL - 4);
    }
  }
  ctx.restore();
  return { inside, shown };
}

function drawBinary(ctx, t, env, hero, heroX, setTag) {
  const P = (w, d = 0.4) => clamp(env.cue('binary', w) / d);
  // projector cone
  const coneP = P('votes', 0.5);
  if (coneP > 0) {
    ctx.save();
    ctx.globalAlpha *= 0.5 * coneP;
    const cg = ctx.createLinearGradient(0, 520, 0, COOKIE_CY + 100);
    cg.addColorStop(0, withAlpha(SAGE_L, 0.5));
    cg.addColorStop(1, withAlpha(SAGE_L, 0.02));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(heroX - 30, 546);
    ctx.lineTo(heroX + 30, 546);
    ctx.lineTo(heroX + 130, COOKIE_CY + 110);
    ctx.lineTo(heroX - 130, COOKIE_CY + 110);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const res = drawMaskGrid(ctx, env, hero, heroX, 'binary', 'votes');
  if (res && res.inside > 0) {
    const countP = P('pixel', 0.5);
    if (countP > 0) setTag(`mask pixels ${res.shown} / ${MASK_N * MASK_N}`, countP);
  }
  // "or not cookie": a couple of outside cells get drawn red crosses
  const notP = P('not', 0.4);
  if (notP > 0) {
    const g = maskGridGeom(heroX);
    ctx.save();
    ctx.globalAlpha *= clamp(notP);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    [[0, 0], [5, 5], [0, 5]].forEach(([r, c]) => {
      const cx = g.x0 + c * MASK_CELL + MASK_CELL / 2;
      const cy = g.y0 + r * MASK_CELL + MASK_CELL / 2;
      if (inPoly(hero.pts, cx - heroX, cy - COOKIE_CY)) return;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 9);
      ctx.lineTo(cx + 9, cy + 9);
      ctx.moveTo(cx + 9, cy - 9);
      ctx.lineTo(cx - 9, cy + 9);
      ctx.stroke();
    });
    ctx.restore();
  }
}

// ── stamp beat: the cutter drops ──
const BURST = (() => {
  const r = rng(913);
  return Array.from({ length: 26 }, () => ({
    a: r() * TAU,
    s: 60 + r() * 220,
    size: 3 + r() * 5,
    spin: r() * TAU,
  }));
})();

function drawStamp(ctx, t, env, hero, heroX, setTag) {
  const dropCue = env.cue('stamp', 'drops');
  const pressP = easeInOut(clamp(dropCue / 0.55));
  const tau = dropCue - 0.55; // seconds since impact
  const headY = lerp(500, 792, pressP);
  // cutter head
  drawHead(ctx, heroX, headY, 'cutter', t);
  // arm handled by gantry; here the impact effects
  if (tau > 0) {
    // flour burst (kept above world y 920 so it never enters the caption band)
    ctx.save();
    BURST.forEach((b) => {
      const d = b.s * tau;
      const x = heroX + Math.cos(b.a) * d;
      const y = 800 + Math.sin(b.a) * d * 0.7 + 90 * tau * tau;
      if (y > 920) return;
      const a = clamp(1 - tau / 0.9);
      if (a <= 0) return;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.arc(x, y, b.size * (1 + tau * 0.6), 0, TAU);
      ctx.fill();
    });
    ctx.restore();
    // impact ring
    const ringP = clamp(tau / 0.5);
    if (ringP < 1) {
      ctx.save();
      ctx.globalAlpha *= (1 - ringP) * 0.8;
      ctx.strokeStyle = SAGE_L;
      ctx.lineWidth = 6 * (1 - ringP) + 1;
      ctx.beginPath();
      ctx.ellipse(heroX, 812, 60 + ringP * 190, 18 + ringP * 60, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // the stamped cookie keeps box + label + glowing outline
    const outP = clamp(tau / 0.4);
    detectionOverlay(ctx, heroX, COOKIE_CY, hero.rad, hero.conf, clamp(env.cue('stamp', 'detection') / 0.4), clamp(env.cue('stamp', 'classification') / 0.4), COPPER, hero.rad + 150);
    maskOutline(ctx, hero, heroX, COOKIE_CY, clamp(env.cue('stamp', 'shaping') / 0.6));
    if (outP > 0 && env.cue('stamp', 'together') > 0) {
      setTag('DETECT + CLASSIFY + SHAPE', clamp(env.cue('stamp', 'together') / 0.4));
    }
  }
  return { headY, tau };
}

// ── loss HUD (screen space) ──
function drawLossHUD(ctx, env) {
  const P = (w, d = 0.5) => clamp(env.cue('loss', w) / d);
  const appear = clamp(env.phase('loss').local / 0.4);
  if (appear <= 0) return;
  ctx.save();
  ctx.globalAlpha *= appear;
  ctx.fillStyle = 'rgba(10,7,4,0.55)';
  ctx.fillRect(0, 0, W, H);
  const tubes = [
    { x: 250, col: COPPER, name: 'CLASS', val: 0.62, cue: 'classification' },
    { x: 430, col: HONEY, name: 'BOX', val: 0.48, cue: 'box' },
    { x: 610, col: SAGE, name: 'MASK', val: 0.71, cue: 'mask' },
    { x: 830, col: CREAM, name: 'TOTAL', val: 1.81, cue: 'regression' },
  ];
  const top = 220;
  const h = 300;
  const w = 84;
  tubes.forEach((tb, i) => {
    const isTotal = i === 3;
    const outlineP = isTotal ? P('total', 0.5) : clamp(env.phase('loss').local / 0.5);
    if (outlineP <= 0) return;
    ctx.save();
    ctx.globalAlpha *= clamp(outlineP);
    // tube
    rr(ctx, tb.x - w / 2, top, w, h, 16);
    ctx.fillStyle = 'rgba(24,16,9,0.85)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(tb.col, 0.7);
    ctx.lineWidth = 4;
    ctx.stroke();
    // fill
    const fillP = isTotal ? P('regression', 0.8) : P(tb.cue, 0.7);
    if (fillP > 0) {
      const fh = (h - 12) * clamp(fillP) * (isTotal ? tb.val / 2 : tb.val);
      const fg = ctx.createLinearGradient(0, top + h - fh, 0, top + h);
      fg.addColorStop(0, withAlpha(tb.col, 0.95));
      fg.addColorStop(1, withAlpha(tb.col, 0.45));
      ctx.fillStyle = fg;
      rr(ctx, tb.x - w / 2 + 6, top + h - 6 - fh, w - 12, fh, 10);
      ctx.fill();
    }
    // value + name
    const numP = isTotal ? P('regression', 0.8) : P(tb.cue, 0.7);
    text(ctx, counter(0, tb.val, numP, 2), tb.x, top - 24, {
      size: 44, weight: 700, family: 'mono', color: tb.col, align: 'center',
    });
    label(ctx, tb.name, tb.x, top + h + 52, { size: 36, color: withAlpha(CREAM, 0.85), align: 'center', spacing: 3 });
    ctx.restore();
  });
  // pipes from the three loss tubes into the total
  const pipeP = P('adds', 0.6);
  if (pipeP > 0) {
    tubes.slice(0, 3).forEach((tb) => {
      const pts = sampleBezier([[tb.x, top - 60], [tb.x, top - 130], [830, top - 130], [830, top - 60]], 30);
      neonPath(ctx, pts, { colour: withAlpha(tb.col, 0.8), width: 6, p: pipeP, blur: 8 });
    });
  }
  // the equation, really summed
  const eqP = P('regression', 0.6);
  if (eqP > 0) {
    text(ctx, 'L total = L class + L box + L mask', 540, 618, {
      size: 44, weight: 700, family: 'mono', color: CREAM, align: 'center', alpha: clamp(eqP),
      stroke: 'rgba(12,8,5,0.85)', strokeWidth: 8,
    });
    text(ctx, '= 0.62 + 0.48 + 0.71 = 1.81', 540, 680, {
      size: 40, weight: 700, family: 'mono', color: HONEY, align: 'center', alpha: clamp(eqP),
      stroke: 'rgba(12,8,5,0.85)', strokeWidth: 8,
    });
  }
  ctx.restore();
}

// ── agnostic beat: same cutter, every category ──
function starPts(cx, cy, r) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU - Math.PI / 2;
    const rr2 = k % 2 === 0 ? r : r * 0.45;
    pts.push([cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2]);
  }
  return pts;
}

/** Where the sliding cutter head is during the agnostic beat. */
function agnosticHeadX(env, heroX) {
  const crackerX = heroX - 280;
  const starX = heroX + 280;
  const cutterCue = env.cue('agnostic', 'cutter');
  const everyCue = env.cue('agnostic', 'every');
  let headX = heroX;
  if (cutterCue > 0) headX = lerp(heroX, crackerX, easeInOut(clamp(cutterCue / 0.6)));
  if (everyCue > 0) headX = lerp(crackerX, starX, easeInOut(clamp(everyCue / 0.6)));
  return headX;
}

function drawAgnostic(ctx, t, env, hero, heroX) {
  const P = (w, d = 0.5) => clamp(env.cue('agnostic', w) / d);
  const appear = clamp(env.phase('agnostic').local / 0.4);
  const crackerX = heroX - 280;
  const starX = heroX + 280;
  const cy = COOKIE_CY;
  ctx.save();
  ctx.globalAlpha *= appear;
  // cracker: rounded square dough
  const cg = ctx.createRadialGradient(crackerX - 30, cy - 40, 10, crackerX, cy, 130);
  cg.addColorStop(0, DOUGH_L);
  cg.addColorStop(1, DOUGH_D);
  rr(ctx, crackerX - 78, cy - 66, 156, 132, 26);
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(DOUGH_D, 0.9);
  ctx.lineWidth = 3;
  ctx.stroke();
  // star dough
  const sp = starPts(starX, cy, 92);
  const sg2 = ctx.createRadialGradient(starX - 20, cy - 30, 10, starX, cy, 120);
  sg2.addColorStop(0, DOUGH_L);
  sg2.addColorStop(1, DOUGH_D);
  ctx.beginPath();
  sp.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = sg2;
  ctx.fill();
  ctx.strokeStyle = withAlpha(DOUGH_D, 0.9);
  ctx.stroke();
  ctx.restore();

  // the same cutter head slides between the three shapes
  const sameCue = env.cue('agnostic', 'same');
  const cutterCue = env.cue('agnostic', 'cutter');
  const everyCue = env.cue('agnostic', 'every');
  const headX = agnosticHeadX(env, heroX);
  if (sameCue > 0 || cutterCue > 0 || everyCue > 0) {
    drawHead(ctx, headX, 560, 'cutter', t);
  }
  // the same binary mask grid flashes on whichever shape is under the head
  const shapes = [
    { x: heroX, test: (dx, dy) => inPoly(hero.pts, dx, dy), col: COPPER, name: 'COOKIE' },
    { x: crackerX, test: (dx, dy) => Math.abs(dx) < 72 && Math.abs(dy) < 60, col: HONEY, name: 'CRACKER' },
    { x: starX, test: (dx, dy) => inPoly(sp.map(([x, y]) => [x - starX, y - cy]), dx, dy), col: PINK, name: 'STAR' },
  ];
  shapes.forEach((s) => {
    const near = clamp(1 - Math.abs(headX - s.x) / 130);
    if (near <= 0.05) return;
    const n = 5;
    const cell = 30;
    const size = n * cell;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cx = s.x - size / 2 + c * cell + cell / 2;
        const cyy = cy - size / 2 + r * cell + cell / 2;
        const isIn = s.test(cx - s.x, cyy - cy);
        ctx.fillStyle = isIn ? withAlpha(SAGE, 0.75 * near) : `rgba(16,11,7,${0.4 * near})`;
        ctx.fillRect(cx - cell / 2 + 2, cyy - cell / 2 + 2, cell - 4, cell - 4);
      }
    }
  });
  // class tags differ; the mask does not (kept above the shapes, clear of the caption band)
  const catP = P('category', 0.5);
  shapes.forEach((s, i) => {
    tag(ctx, s.name, s.x, 688, s.col, { alpha: clamp(catP * 1.5 - i * 0.15) });
  });
  tag(ctx, 'ONE MASK HEAD - ANY CLASS', 540, 186, SAGE_L, { size: 40, alpha: P('agnostic', 0.5) });
}

// ── hook / detect overlays ──
function drawHook(ctx, t, env, hero, heroX) {
  const P = (w, d = 0.4) => clamp(env.cue('hook', w) / d);
  detectionOverlay(ctx, heroX, COOKIE_CY, hero.rad, hero.conf, P('find', 0.45), 0);
  const traceP = clamp(env.cue('hook', 'stamp') / 1.1);
  maskOutline(ctx, hero, heroX, COOKIE_CY, traceP);
  tag(ctx, 'BOX', heroX + hero.rad + 66, COOKIE_CY - hero.rad * 0.9, COPPER, { alpha: P('find', 0.4) });
  tag(ctx, 'MASK', heroX - hero.rad - 66, COOKIE_CY + hero.rad * 0.9, SAGE_L, { alpha: P('outline', 0.4) });
}

function drawDetect(ctx, t, env) {
  const P = (w, d = 0.45) => clamp(env.cue('detect', w) / d);
  const boxP = P('detects', 0.5);
  const labelP = P('category', 0.5);
  const refineP = P('refined', 0.5);
  for (let i = 0; i < COOKIES.length; i++) {
    const x = cookieX(i, env, t);
    if (x < 120 || x > 960) continue;
    const c = COOKIES[i];
    const stagger = clamp(boxP * 1.6 - (i % 3) * 0.18);
    // refined box: starts slightly off, settles
    const off = (1 - easeOut(refineP)) * 14;
    const labelOk = x > 170 && x < 910;
    detectionOverlay(ctx, x + off, COOKIE_CY - off * 0.6, c.rad, c.conf, stagger, labelOk ? clamp(labelP * 1.4 - (i % 3) * 0.15) : 0);
  }
}

// ── extend beat: the mask head docks onto the carriage ──
function drawExtend(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('extend', w) / d);
  const carriageX = 820;
  // two heads already docked
  drawHead(ctx, carriageX - 110, 560, 'printer', t);
  drawHead(ctx, carriageX + 110, 560, 'scan', t);
  // the cutter slides in along the rail and docks
  const slideP = easeInOut(clamp(env.cue('extend', 'adds') / 0.9));
  const dockP = clamp(env.cue('extend', 'head') / 0.35);
  if (slideP > 0) {
    const hx = lerp(980, carriageX, slideP);
    const hy = lerp(RAIL_Y + 40, 560, slideP);
    drawHead(ctx, hx, hy, 'cutter', t);
    if (dockP > 0) {
      // dock flash
      const f = 1 - clamp(dockP);
      glow(ctx, COPPER, 30, () => {
        ctx.fillStyle = withAlpha(COPPER, 0.5 * f);
        ctx.beginPath();
        ctx.arc(carriageX, 560, 60 + dockP * 90, 0, TAU);
        ctx.fill();
      });
    }
  }
  tag(ctx, 'MASK HEAD', carriageX, 660, SAGE_L, { alpha: P('head', 0.4) });
  tag(ctx, 'He et al. 2017', carriageX, 712, withAlpha(CREAM, 0.85), { size: 36, alpha: P('twenty', 0.5) });
  tag(ctx, 'one more branch per proposal', 720, 186, HONEY, { size: 38, alpha: P('branch', 0.5) });
}

// ── lock beat: find, name, trace ──
function drawLockWorld(ctx, t, env) {
  const P = (w, d = 0.45) => clamp(env.cue('lock', w) / d);
  // every visible cookie gets the full treatment as the words land
  for (let i = 0; i < COOKIES.length; i++) {
    const x = cookieX(i, env, t);
    if (x < 150 || x > 930) continue;
    const c = COOKIES[i];
    detectionOverlay(ctx, x, COOKIE_CY, c.rad, c.conf, P('find', 0.5), P('name', 0.5));
    maskOutline(ctx, c, x, COOKIE_CY, P('trace', 0.7));
  }
}

/** Screen-space closing type (drawn after the camera restore). */
function drawLockType(ctx, env) {
  const P = (w, d = 0.45) => clamp(env.cue('lock', w) / d);
  const dimP = clamp(env.phase('lock').local / 0.5);
  ctx.save();
  ctx.globalAlpha *= 0.55 * dimP;
  ctx.fillStyle = '#0A0705';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  bigType(ctx, 'FIND IT', 540, 340, { size: 64, color: CREAM, p: P('find', 0.5), mode: 'rise' });
  bigType(ctx, 'NAME IT', 540, 432, { size: 64, color: CREAM, p: P('name', 0.5), mode: 'rise' });
  bigType(ctx, 'TRACE IT', 540, 524, { size: 64, color: SAGE_L, p: P('trace', 0.5), mode: 'rise', glowColor: SAGE, glowBlur: 18 });
  bigType(ctx, 'MASK R-CNN', 540, 700, { size: 112, color: COPPER, p: P('mask', 0.6), mode: 'scale', glowColor: COPPER, glowBlur: 34 });
  tag(ctx, 'He et al. 2017', 540, 776, withAlpha(CREAM, 0.8), { size: 36, alpha: clamp(env.cue('lock', 'mask') / 0.5 - 0.3) });
}

// ── gantry state per beat ──
function gantryState(env, t, heroX) {
  const key = env.current.key;
  const i = env.beatIndex;
  const prevKey = i > 0 ? env.beats[i - 1].key : key;
  const stationOf = (k) => {
    if (k === 'binary' || k === 'stamp') return clamp(heroX, 400, 680);
    if (k === 'agnostic') return clamp(agnosticHeadX(env, heroX), 160, 920);
    if (k === 'hook') return clamp(heroX, 400, 680);
    if (k === 'rpn') {
      const scanX = HOLO.x - 60 + ((t * 170) % (holoW + 120));
      return clamp(scanX, HOLO.x, HOLO.x + holoW);
    }
    return { detect: 420, extend: 820, backbone: 0, roialign: 558, noquant: 558, branch: 700, loss: 558, lock: 560 }[k] ?? 558;
  };
  let x = stationOf(key);
  let headY = 540;
  let kind = 'scan';
  if (key === 'backbone') {
    const ph = env.phase('backbone');
    const pressP = easeInOut(clamp(env.cue('backbone', 'extracts') / Math.max(0.8, ph.dur * 0.42)));
    x = lerp(150, 930, pressP);
    headY = BELT_Y - 130;
    kind = 'press';
  } else if (key === 'rpn') {
    headY = 386;
    kind = 'scan';
  } else if (key === 'roialign' || key === 'noquant') {
    headY = 336;
    kind = 'probe';
  } else if (key === 'binary') {
    headY = 500;
    kind = 'project';
  } else if (key === 'stamp') {
    const dropCue = env.cue('stamp', 'drops');
    headY = lerp(500, 792, easeInOut(clamp(dropCue / 0.55)));
    kind = 'cutter';
  } else if (key === 'agnostic') {
    headY = 560;
    kind = 'cutter';
  } else if (key === 'extend') {
    headY = 560;
    kind = 'printer';
  } else if (key === 'branch') {
    headY = 560;
    kind = 'printer';
  } else if (key === 'hook') {
    headY = lerp(540, 616, easeInOut(clamp(env.cue('hook', 'stamp') / 0.8)));
    kind = 'cutter';
  }
  // ease the carriage between stations (tracking beats follow their target directly)
  const k = easeInOut(clamp(env.phase(key).local / 0.8));
  const px = stationOf(prevKey);
  if (key !== 'backbone' && key !== 'agnostic' && key !== 'binary' && key !== 'stamp' && key !== 'hook' && key !== 'rpn') {
    x = lerp(px, x, k);
  }
  return { x, headY, kind };
}

// ── the scene ──
export default defineVideo({
  id: 112,
  accent: 'coral',
  backdrop: false,
  draw(ctx, t, env) {
    const key = env.current.key;
    const heroIdx = key === 'hook' ? hookHeroIndex(env) : heroIndex(env);
    const hero = COOKIES[heroIdx];
    const heroX = cookieX(heroIdx, env, t);
    const roiMode = key === 'roialign' || key === 'noquant';

    drawRoom(ctx, t);

    // camera (with impact shake on the stamp)
    const cam = camAt(env, t, heroX);
    let shake = 0;
    if (key === 'stamp') {
      const tau = env.cue('stamp', 'drops') - 0.55;
      if (tau > 0) shake = 11 * Math.exp(-tau * 4.5);
    }
    ctx.save();
    camera(ctx, { zoom: cam.z, x: cam.x, y: cam.y, shake, t });

    // the belt and dough dim while the RoI hologram close-up is on screen
    ctx.save();
    if (roiMode) ctx.globalAlpha *= 0.3;
    drawBelt(ctx, env, t);
    drawCookies(ctx, env, t);
    ctx.restore();

    // hologram: only during the rpn and backbone beats (fades at the boundaries)
    let holoA = 0;
    if (key === 'rpn' || key === 'backbone') holoA = clamp(env.phase(key).local / 0.4);
    else if (env.beatIndex > 0 && (env.beats[env.beatIndex - 1].key === 'rpn' || env.beats[env.beatIndex - 1].key === 'backbone')) {
      holoA = 1 - clamp(env.phase(key).local / 0.4);
    }
    drawHolo(ctx, t, env, holoA);
    if (key === 'rpn') drawRpn(ctx, t, env);
    if (key === 'backbone') drawBackbone(ctx, t, env);

    // RoI panel (hologram close-up: the gantry stays out of frame)
    if (roiMode) drawRoiPanel(ctx, t, env, key);

    // gantry (hidden during the RoI hologram close-up and the closing type card)
    if (!roiMode && key !== 'lock') {
      drawRail(ctx);
      const g = gantryState(env, t, heroX);
      drawCarriage(ctx, g.x);
      drawArm(ctx, g.x, RAIL_Y + 72, g.headY - 30);
      if (key !== 'extend' && key !== 'branch' && key !== 'agnostic' && key !== 'stamp' && key !== 'binary') {
        drawHead(ctx, g.x, g.headY, g.kind, t);
      }
      if (key === 'binary') drawHead(ctx, heroX, 500, 'project', t);
    }

    // beat overlays
    let hudTag = null;
    let hudTagA = 0;
    const setTag = (str, a) => { hudTag = str; hudTagA = a; };
    if (key === 'hook') drawHook(ctx, t, env, hero, heroX);
    if (key === 'detect') drawDetect(ctx, t, env);
    if (key === 'extend') drawExtend(ctx, t, env);
    if (key === 'branch') drawBranch(ctx, t, env);
    if (key === 'binary') drawBinary(ctx, t, env, hero, heroX, setTag);
    if (key === 'stamp') drawStamp(ctx, t, env, hero, heroX, setTag);
    if (key === 'agnostic') drawAgnostic(ctx, t, env, hero, heroX);
    if (key === 'lock') drawLockWorld(ctx, t, env);

    // the stamped hero cookie keeps its outline from the stamp beat onward
    if (env.reached('stamp') && key !== 'stamp' && key !== 'lock' && key !== 'agnostic') {
      maskOutline(ctx, hero, heroX, COOKIE_CY, 1);
    }

    ctx.restore();

    // screen-space layers
    particles(ctx, t, { n: 36, seed: 112, colour: '#E8D5B0', area: [0, 140, W, 960], speed: 14, size: 2.6, alpha: 0.22, dir: [0.25, -1] });
    if (hudTag && hudTagA > 0) {
      tag(ctx, hudTag, 540, key === 'stamp' ? 210 : 176, key === 'stamp' ? CREAM : SAGE_L, { alpha: hudTagA });
    }
    if (key === 'loss') drawLossHUD(ctx, env);
    if (key === 'lock') drawLockType(ctx, env);
    // safety scrim: guarantees the caption band and meta band stay dark under any camera
    const scrim = ctx.createLinearGradient(0, 1180, 0, 1215);
    scrim.addColorStop(0, 'rgba(8,6,4,0)');
    scrim.addColorStop(1, 'rgba(8,6,4,1)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 1180, W, H - 1180);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.05);
  },
});
