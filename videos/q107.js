// Q107 · "Same flavor, fraction of the fryers" — format: food-truck.
// A chrome-and-teal gourmet truck at sunset. Inside the service window, ingredient lanes
// (input channels) flow left to right: a standard conv draws every filter against every lane
// (spaghetti), depthwise gives each lane its own traveling filter, and pointwise combines
// everything through a 1x1 gate at the pass. A cost board under the window strikes through
// the old price. All motion keys off env phases.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, measureText,
  vignette, grain, withAlpha, commas,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const TEAL = '#14B8A6';
const TEAL_D = '#0B6E68';
const TEAL_L = '#2EE6C8';
const CREAM = '#FFF3D6';
const ORANGE = '#FF7A29';
const ORANGE_D = '#FF5A36';
const CHROME_HI = '#E8ECF1';
const CHROME_LO = '#8A93A3';
const DIM = '#8A8D9C';

const WIN = { x: 300, y: 580, w: 520, h: 320 };
const GATE = { x: 640, w: 45 };
const LANES = 6;
const LANE_COL = ['#FF7A45', '#2EE6C8', '#FFC23D', '#B983FF', '#FF4F8B', '#5CD6FF'];
const laneY = (i) => 640 + i * 42;

// ── beat-driven state ──
function state(env, t) {
  const L = (k) => env.phase(k).local;
  let spagA = 0;
  if (env.is('standard')) spagA = clamp(L('standard') / 0.6);
  else if (env.reached('depthwise')) spagA = 1 - clamp(L('depthwise') / 0.8);
  else if (env.reached('standard')) spagA = 1;
  const filterA = env.reached('depthwise') ? clamp(L('depthwise') / 0.8) : 0;
  const gateA = env.reached('pointwise') ? clamp(L('pointwise') / 0.6) : 0;
  let custA = env.reached('customer') ? clamp(L('customer') / 0.7) : 0;
  if (env.reached('dials')) custA *= 1 - clamp(L('dials') / 0.5);
  let dialA = 0;
  if (env.is('dials')) dialA = clamp(L('dials') / 0.5);
  else if (env.reached('hardware')) dialA = 1 - clamp(L('hardware') / 0.5);
  else if (env.reached('dials')) dialA = 1;
  const gaugeA = env.reached('hardware') ? clamp(L('hardware') / 0.5) : 0;
  const humA = 0.15 + 0.85 * (env.reached('hardware') ? clamp(L('hardware') / 0.6) : 0);
  return { spagA, filterA, gateA, custA, dialA, seesawA: dialA, gaugeA, humA };
}

// formula board modes per beat
const MODES = {
  hook: { label: 'STANDARD CONV', formula: 'M × K² × N', col: ORANGE_D, race: true },
  standard: { label: 'STANDARD CONV', formula: 'M × K² × N', col: ORANGE_D, race: true },
  depthwise: { label: 'DEPTHWISE', formula: 'N × K²', col: TEAL_L, race: false },
  pointwise: { label: 'M × K² × N', formula: 'N × K² + M × N', col: TEAL_L, race: false, strike: true },
  customer: { label: 'M × K² × N', formula: 'N × K² + M × N', col: TEAL_L, race: false, strike: true },
  owner2: { label: 'M × K² × N', formula: 'N × K² + M × N', col: TEAL_L, race: false, strike: true },
  dials: { label: 'M × K² × N', formula: 'N × K² + M × N', col: TEAL_L, race: false, strike: true },
  hardware: { label: 'M × K² × N', formula: 'N × K² + M × N', col: TEAL_L, race: false, strike: true },
  lock: { label: 'MOBILENET V1', formula: 'N × K² + M × N', col: TEAL_L, race: false, strike: true },
};

// ── sky, sun, skyline, ground ──
function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 1250);
  g.addColorStop(0, '#1B0F2E');
  g.addColorStop(0.35, '#5E2547');
  g.addColorStop(0.62, '#C4492E');
  g.addColorStop(0.82, '#FF7A29');
  g.addColorStop(1, '#FFC24A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 1250);
  const sy = 1030;
  const sg = ctx.createRadialGradient(540, sy, 20, 540, sy, 390);
  sg.addColorStop(0, 'rgba(255,236,180,0.95)');
  sg.addColorStop(0.25, 'rgba(255,194,74,0.5)');
  sg.addColorStop(1, 'rgba(255,122,41,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(540, sy, 390, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFE9B0';
  ctx.beginPath();
  ctx.arc(540, sy, 150, 0, TAU);
  ctx.fill();
  // skyline silhouette on the horizon
  ctx.fillStyle = '#2A1430';
  const R = rng(107);
  let x = -20;
  while (x < W) {
    const bw = 40 + R() * 90;
    const bh = 30 + R() * 90;
    ctx.fillRect(x, 1150 - bh, bw, bh + 12);
    x += bw + 6 + R() * 20;
  }
}

function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, 1150, 0, H);
  g.addColorStop(0, '#241528');
  g.addColorStop(0.3, '#150D1A');
  g.addColorStop(1, '#08050C');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1150, W, H - 1150);
  const rg = ctx.createLinearGradient(0, 1150, 0, 1500);
  rg.addColorStop(0, 'rgba(255,122,41,0.10)');
  rg.addColorStop(1, 'rgba(255,122,41,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(110, 1150, 840, 350);
}

function drawLights(ctx, t, env) {
  const on = clamp(env.phase('hook').local / 1.2);
  for (let s = 0; s < 2; s++) {
    const y0 = 70 + s * 36;
    const amp = 18 + s * 6;
    const yAt = (x) => y0 + Math.sin((x / W) * Math.PI) * amp + Math.sin(t * 0.8 + x * 0.01 + s) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) {
      if (x === 0) ctx.moveTo(x, yAt(x));
      else ctx.lineTo(x, yAt(x));
    }
    ctx.stroke();
    for (let i = 0; i <= 11; i++) {
      const x = (i * W) / 11;
      const lit = clamp(on * 12 - i);
      ctx.save();
      ctx.shadowColor = '#FFD9A0';
      ctx.shadowBlur = 4 + 14 * lit;
      ctx.fillStyle = withAlpha('#FFD9A0', 0.25 + 0.75 * lit);
      ctx.beginPath();
      ctx.arc(x, yAt(x) + 8, 7, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}

// ── truck parts ──
function drawGenerator(ctx, t, st) {
  const x = 800;
  const y = 336;
  const w = 150;
  const h = 94;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#2A2E33';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 20 + i * 16);
    ctx.lineTo(x + w - 16, y + 20 + i * 16);
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.save();
  ctx.shadowColor = ORANGE;
  ctx.shadowBlur = 10 + 12 * blink * st.humA;
  ctx.fillStyle = withAlpha(ORANGE, 0.5 + 0.5 * blink);
  ctx.beginPath();
  ctx.arc(x + w - 18, y + 16, 6, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (st.humA > 0.2) {
    ctx.save();
    ctx.strokeStyle = withAlpha(ORANGE, 0.55);
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const rad = 20 + ((t * 40 + i * 24) % 72);
      ctx.globalAlpha = st.humA * (1 - rad / 92);
      ctx.beginPath();
      ctx.arc(x + w / 2, y - 6, rad, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFilterIcon(ctx, x, y, col, a) {
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, x - 16, y - 16, 32, 32, 7);
  ctx.fillStyle = 'rgba(10,8,6,0.85)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = col;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) ctx.fillRect(x - 11 + c * 8, y - 11 + r * 8, 5, 5);
  }
  ctx.restore();
}

function drawPlate(ctx, x, y, a) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  for (let i = 0; i < 6; i++) {
    rr(ctx, x - 24, y - 34 + i * 11, 48, 10, 5);
    ctx.fillStyle = LANE_COL[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = '#E8A85C';
  ctx.beginPath();
  ctx.arc(x, y - 40, 24, Math.PI, 0);
  ctx.fill();
  ctx.restore();
}

function drawWindow(ctx, t, env, st) {
  // frame
  rr(ctx, WIN.x - 10, WIN.y - 10, WIN.w + 20, WIN.h + 20, 18);
  ctx.fillStyle = '#0A2E2B';
  ctx.fill();
  ctx.strokeStyle = CHROME_LO;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  rr(ctx, WIN.x, WIN.y, WIN.w, WIN.h, 10);
  ctx.clip();
  const ig = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + WIN.h);
  ig.addColorStop(0, '#3A1C0A');
  ig.addColorStop(1, '#1E0F06');
  ctx.fillStyle = ig;
  ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  // hanging bulb
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(560, WIN.y);
  ctx.lineTo(560, WIN.y + 16);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = '#FFD9A0';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#FFE9B0';
  ctx.beginPath();
  ctx.arc(560, WIN.y + 26, 10, 0, TAU);
  ctx.fill();
  ctx.restore();
  // standard-conv spaghetti: every lane against every filter
  if (st.spagA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= st.spagA;
    for (let k = 0; k < 4; k++) {
      const bx = 618;
      const by = 660 + k * 64;
      for (let i = 0; i < LANES; i++) {
        ctx.strokeStyle = withAlpha(ORANGE_D, 0.55);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(WIN.x + 14, laneY(i));
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      rr(ctx, bx - 18, by - 18, 36, 36, 8);
      ctx.fillStyle = withAlpha(ORANGE_D, 0.85);
      ctx.fill();
      ctx.strokeStyle = '#FFD9A0';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
  // lanes: ingredient dots + per-lane depthwise filter
  for (let i = 0; i < LANES; i++) {
    const y = laneY(i);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(WIN.x + 8, y + 21);
    ctx.lineTo(GATE.x - 6, y + 21);
    ctx.stroke();
    for (let j = 0; j < 5; j++) {
      const x = WIN.x + 14 + ((j * 96 + t * 46 + i * 31) % (GATE.x - WIN.x - 60));
      const bob = Math.sin(t * 3 + i * 1.7 + j) * 2;
      ctx.fillStyle = LANE_COL[i];
      ctx.beginPath();
      ctx.arc(x, y + bob, 11, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(x - 3, y - 3 + bob, 3.5, 0, TAU);
      ctx.fill();
    }
    if (st.filterA > 0.01) {
      const fx = WIN.x + 14 + ((t * 70 + i * 53) % (GATE.x - WIN.x - 80));
      drawFilterIcon(ctx, fx, y, LANE_COL[i], st.filterA);
    }
  }
  // pointwise gate + convergence
  if (st.gateA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= st.gateA;
    for (let i = 0; i < LANES; i++) {
      ctx.strokeStyle = withAlpha(LANE_COL[i], 0.55);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(GATE.x - 44, laneY(i));
      ctx.quadraticCurveTo(GATE.x - 12, laneY(i), GATE.x + 6, WIN.y + WIN.h / 2);
      ctx.stroke();
    }
    rr(ctx, GATE.x, WIN.y + 16, GATE.w, WIN.h - 32, 10);
    const gg = ctx.createLinearGradient(GATE.x, 0, GATE.x + GATE.w, 0);
    gg.addColorStop(0, CHROME_LO);
    gg.addColorStop(0.5, CHROME_HI);
    gg.addColorStop(1, CHROME_LO);
    ctx.fillStyle = gg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    text(ctx, '1×1', GATE.x + GATE.w / 2, WIN.y + 46, {
      size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center', alpha: st.gateA,
    });
  }
  ctx.restore();
  // plates served out of the window (foreground, unclipped)
  if (st.gateA > 0.01) {
    for (let k = 0; k < 3; k++) {
      const px = 700 + ((t * 70 + k * 110) % 200);
      const a = st.gateA * (1 - clamp((px - 780) / 120));
      drawPlate(ctx, px, 740, a);
    }
  }
  // one plate handed to the customer
  if (env.is('owner2')) {
    const p = easeInOut(clamp(env.phase('owner2').local / 1.4));
    drawPlate(ctx, lerp(830, 782, p), lerp(740, 946, p) - Math.sin(p * Math.PI) * 60, 1 - p * 0.25);
  }
}

function drawAwning(ctx) {
  const x0 = 280;
  const x1 = 840;
  const y0 = 516;
  const h = 64;
  const n = 10;
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? CREAM : TEAL;
    ctx.fillRect(x0 + i * w, y0, w + 1, h);
    ctx.beginPath();
    ctx.arc(x0 + i * w + w / 2, y0 + h, w / 2, 0, Math.PI);
    ctx.fill();
  }
  const sg = ctx.createLinearGradient(0, y0 + h, 0, y0 + h + 30);
  sg.addColorStop(0, 'rgba(0,0,0,0.35)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(x0, y0 + h, x1 - x0, 30);
}

function drawStrip(ctx, t, env) {
  const stripA = env.reached('dials') ? 1 - clamp(env.phase('dials').local / 0.5) : 1;
  if (stripA <= 0.01) return;
  const i = env.beatIndex;
  const cur = MODES[env.current.key] || MODES.lock;
  const prev = i > 0 ? MODES[env.beats[i - 1].key] || cur : cur;
  const k = clamp(env.phase(env.current.key).local / 0.35);
  const x = 230;
  const y = 910;
  const w = 560;
  const h = 100;
  ctx.save();
  ctx.globalAlpha *= stripA;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = '#0C0A08';
  ctx.fill();
  ctx.strokeStyle = CHROME_LO;
  ctx.lineWidth = 3;
  ctx.stroke();
  // cost odometer
  text(ctx, 'COST', x + 18, y + 38, { size: 36, weight: 700, family: 'mono', color: DIM, letterSpacing: 3 });
  const racing = cur.race;
  text(ctx, commas(Math.floor(racing ? t * 7919 : t * 997 + 113)), x + 18, y + 84, {
    size: 40, weight: 700, family: 'mono', color: racing ? ORANGE_D : TEAL_L,
  });
  // formula (crossfaded between beats)
  const fx = x + w * 0.63;  const drawMode = (m, a) => {
    if (a <= 0.01) return;
    text(ctx, m.label, fx, y + 38, { size: 36, weight: 700, family: 'mono', color: withAlpha(m.col, 0.75), align: 'center', alpha: a, letterSpacing: 2 });
    text(ctx, m.formula, fx, y + 86, { size: 40, weight: 700, family: 'mono', color: m.col, align: 'center', alpha: a });
    if (m.strike) {
      const lw = measureText(ctx, m.label, { size: 36, weight: 700, family: 'mono', letterSpacing: 2 });
      const sp = env.is('pointwise') ? clamp(env.phase('pointwise').local / 0.8) : 1;
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.strokeStyle = ORANGE_D;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - lw / 2 - 6, y + 26);
      ctx.lineTo(fx - lw / 2 - 6 + (lw + 12) * sp, y + 26);
      ctx.stroke();
      ctx.restore();
    }
  };
  drawMode(prev, 1 - k);
  drawMode(cur, k);
  ctx.restore();
}

function wheel(ctx, cx, cy, r) {
  ctx.fillStyle = '#120E0C';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  ctx.stroke();
  const hg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 4, cx, cy, r * 0.42);
  hg.addColorStop(0, CHROME_HI);
  hg.addColorStop(1, CHROME_LO);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3A3F4A';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.26, cy + Math.sin(a) * r * 0.26, 5, 0, TAU);
    ctx.fill();
  }
}

function drawTruck(ctx, t, env, st) {
  drawGenerator(ctx, t, st);
  // roof sign (flickers on during the hook)
  const hookPh = env.phase('hook');
  const signA = hookPh.local < 0.5 && env.is('hook') ? (Math.sin(t * 45) > 0 ? 1 : 0.25) : 1;
  ctx.save();
  ctx.globalAlpha *= signA;
  ctx.fillStyle = '#0A2E2B';
  ctx.fillRect(340, 410, 16, 20);
  ctx.fillRect(724, 410, 16, 20);
  rr(ctx, 300, 336, 480, 74, 14);
  ctx.fillStyle = '#0B3A36';
  ctx.fill();
  ctx.strokeStyle = CHROME_LO;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = TEAL_L;
  ctx.shadowBlur = 18;
  text(ctx, 'MOBILENET V1', 540, 384, { size: 56, weight: 800, family: 'display', color: CREAM, align: 'center', letterSpacing: 2 });
  ctx.restore();
  ctx.restore();
  // body
  const bg = ctx.createLinearGradient(0, 430, 0, 1150);
  bg.addColorStop(0, '#12968A');
  bg.addColorStop(0.5, '#0E7C72');
  bg.addColorStop(1, '#0A5A54');
  rr(ctx, 110, 430, 840, 720, 30);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.save();
  rr(ctx, 110, 430, 840, 720, 30);
  ctx.clip();
  // top highlight + chrome bumper strip
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(110, 430, 840, 6);
  const cg = ctx.createLinearGradient(0, 1108, 0, 1140);
  cg.addColorStop(0, CHROME_HI);
  cg.addColorStop(0.5, CHROME_LO);
  cg.addColorStop(1, '#5A6270');
  ctx.fillStyle = cg;
  ctx.fillRect(110, 1108, 840, 32);
  ctx.restore();
  drawWindow(ctx, t, env, st);
  drawAwning(ctx);
  drawStrip(ctx, t, env);
  wheel(ctx, 270, 1160, 60);
  wheel(ctx, 810, 1160, 60);
}

// ── foreground characters and instruments ──
function drawCustomer(ctx, st) {
  if (st.custA <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= st.custA;
  ctx.fillStyle = '#140B12';
  rr(ctx, 790, 1010, 140, 170, 40);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(860, 962, 42, 0, TAU);
  ctx.fill();
  rr(ctx, 818, 936, 84, 14, 7);
  ctx.fill();
  ctx.strokeStyle = '#140B12';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(812, 1040);
  ctx.lineTo(778, 952);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(776, 946, 14, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = withAlpha(TEAL_L, 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(860, 962, 42, Math.PI * 0.6, Math.PI * 1.1);
  ctx.stroke();
  ctx.restore();
}

function dial(ctx, cx, cy, r, v, labelStr, a) {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = '#1A1214';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = CHROME_LO;
  ctx.lineWidth = 3;
  ctx.stroke();
  const fg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 6, cx, cy, r);
  fg.addColorStop(0, '#FFF3D6');
  fg.addColorStop(1, '#E8C9A0');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  for (let i = 0; i <= 8; i++) {
    const ang = ((-220 + i * 32.5) * Math.PI) / 180;
    ctx.strokeStyle = 'rgba(20,10,12,0.55)';
    ctx.lineWidth = i % 4 === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (r - 14), cy + Math.sin(ang) * (r - 14));
    ctx.lineTo(cx + Math.cos(ang) * (r - 4), cy + Math.sin(ang) * (r - 4));
    ctx.stroke();
  }
  const ang = ((-220 + v * 260) * Math.PI) / 180;
  ctx.strokeStyle = ORANGE_D;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * r * 0.72, cy + Math.sin(ang) * r * 0.72);
  ctx.stroke();
  ctx.fillStyle = '#1A1214';
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, TAU);
  ctx.fill();
  text(ctx, labelStr, cx, cy - r - 24, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
  ctx.restore();
}

function drawDials(ctx, env, st) {
  if (st.dialA <= 0.01) return;
  const ph = env.phase('dials');
  const v1 = 0.5 + 0.38 * Math.sin(ph.local * 1.7);
  const v2 = 0.5 + 0.38 * Math.sin(ph.local * 1.7 + 2.1);
  dial(ctx, 180, 1040, 46, v1, 'WIDTH', st.dialA);
  dial(ctx, 880, 1040, 46, v2, 'RES', st.dialA);
}

function drawSeesaw(ctx, env, st) {
  if (st.seesawA <= 0.01) return;
  const ph = env.phase('dials');
  const ang = 0.16 * Math.sin(ph.local * 1.6);
  const px = 540;
  const py = 1120;
  const half = 130;
  ctx.save();
  ctx.globalAlpha *= st.seesawA;
  ctx.fillStyle = '#3A2A1E';
  ctx.beginPath();
  ctx.moveTo(px - 26, py);
  ctx.lineTo(px + 26, py);
  ctx.lineTo(px, py - 46);
  ctx.closePath();
  ctx.fill();
  const dx = Math.cos(ang) * half;
  const dy = Math.sin(ang) * half;
  ctx.strokeStyle = CHROME_HI;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - dx, py - 46 - dy);
  ctx.lineTo(px + dx, py - 46 + dy);
  ctx.stroke();
  for (const s of [-1, 1]) {
    const ex = px + s * dx;
    const ey = py - 46 + s * dy;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex, ey + 26);
    ctx.stroke();
    ctx.fillStyle = s < 0 ? ORANGE : TEAL;
    rr(ctx, ex - 46, ey + 26, 92, 14, 7);
    ctx.fill();
  }
  text(ctx, 'ACCURACY', px - half + 10, 1190, { size: 36, weight: 700, family: 'mono', color: ORANGE, align: 'center' });
  text(ctx, 'COMPUTE', px + half - 10, 1190, { size: 36, weight: 700, family: 'mono', color: TEAL_L, align: 'center' });
  ctx.restore();
}

function drawGauge(ctx, t, st) {
  if (st.gaugeA <= 0.01) return;
  const cx = 540;
  const cy = 1060;
  const r = 84;
  ctx.save();
  ctx.globalAlpha *= st.gaugeA;
  ctx.fillStyle = '#140D10';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = CHROME_LO;
  ctx.lineWidth = 3;
  ctx.stroke();
  const fg = ctx.createRadialGradient(cx - 20, cy - 24, 8, cx, cy, r);
  fg.addColorStop(0, '#FFF3D6');
  fg.addColorStop(1, '#D9B98C');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  const a0 = (-220 * Math.PI) / 180;
  const a1 = (40 * Math.PI) / 180;
  ctx.strokeStyle = 'rgba(20,10,12,0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 14, a0, a1);
  ctx.stroke();
  ctx.strokeStyle = ORANGE_D;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 14, a0 + (a1 - a0) * 0.75, a1);
  ctx.stroke();
  const v = clamp(0.55 + 0.28 * Math.sin(t * 11) + 0.14 * Math.sin(t * 6.7 + 1.3));
  const ang = a0 + (a1 - a0) * v;
  ctx.strokeStyle = '#1A1214';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(ang) * 12, cy - Math.sin(ang) * 12);
  ctx.lineTo(cx + Math.cos(ang) * (r - 24), cy + Math.sin(ang) * (r - 24));
  ctx.stroke();
  ctx.fillStyle = '#1A1214';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, TAU);
  ctx.fill();
  text(ctx, 'LATENCY', cx, cy + r + 52, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
  ctx.restore();
}

function drawLockText(ctx, env) {
  if (!env.reached('lock')) return;
  const ph = env.phase('lock');
  text(ctx, 'SEPARATE THE PREP', 540, 216, {
    size: 52, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: clamp(ph.local / 0.5),
  });
  text(ctx, 'COMBINE AT THE PASS', 540, 278, {
    size: 52, weight: 800, family: 'display', color: TEAL_L, align: 'center', alpha: clamp((ph.local - 0.25) / 0.5),
  });
}

// ── foreground: dim bokeh, flanking crates, bottom railing (keeps the lower frame alive but dark) ──
function drawForeground(ctx, t) {
  const R = rng(207);
  for (let i = 0; i < 26; i++) {
    const x = R() * W;
    const y = 1250 + R() * 340;
    const r = 5 + R() * 9;
    const a = 0.05 + R() * 0.04;
    ctx.fillStyle = `rgba(255,194,74,${a})`;
    ctx.beginPath();
    ctx.arc(x + Math.sin(t * 0.5 + i) * 6, y, r, 0, TAU);
    ctx.fill();
  }
  // flanking crates
  for (const cx of [-30, 990]) {
    rr(ctx, cx, 1300, 120, 190, 14);
    ctx.fillStyle = '#120C18';
    ctx.fill();
    ctx.strokeStyle = 'rgba(46,230,200,0.10)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 10, 1352);
    ctx.lineTo(cx + 110, 1352);
    ctx.moveTo(cx + 10, 1438);
    ctx.lineTo(cx + 110, 1438);
    ctx.stroke();
  }
  // bottom railing silhouette
  ctx.fillStyle = '#0A0710';
  ctx.fillRect(0, 1724, W, H - 1724);
  ctx.fillStyle = 'rgba(255,194,74,0.12)';
  ctx.fillRect(0, 1724, W, 3);
  ctx.fillStyle = '#0A0710';
  ctx.fillRect(180, 1640, 26, 90);
  ctx.fillRect(874, 1640, 26, 90);
}

export default defineVideo({
  id: 107,
  accent: 'teal',
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env, t);
    drawSky(ctx, t);
    drawLights(ctx, t, env);
    drawGround(ctx);
    // the truck rolls in during the hook
    const slide = env.is('hook') ? (1 - easeOut(clamp(env.phase('hook').local / 0.9))) * 520 : 0;
    ctx.save();
    ctx.translate(slide, 0);
    drawTruck(ctx, t, env, st);
    ctx.restore();
    drawCustomer(ctx, st);
    drawDials(ctx, env, st);
    drawSeesaw(ctx, env, st);
    drawGauge(ctx, t, st);
    drawLockText(ctx, env);
    drawForeground(ctx, t);
    vignette(ctx, 0.45);
    grain(ctx, t, 0.05);
  },
});
