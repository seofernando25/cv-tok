// Q143 · "The Ruler Lies" — scale-invariant-loss.
// A night metrology lab. Two steel rulers with different unit sizes measure the same
// depth pins (predictions = 1.6x the ghosted ground truth). The derivation is etched
// line by line on the instrument panel; a brass lambda dial and a bar meter really
// compute L = c^2 (1 - lambda) from the common log error c = log 1.6.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack,
  text, rr, withAlpha, vignette, grain, bigType, drawCheck,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', Menlo, Consolas, monospace";
const DISP = "'Bricolage Grotesque', 'Inter', system-ui, sans-serif";

const BG0 = '#080C11', BG1 = '#04060A';
const WALL = '#0C1116';
const STEEL0 = '#9AA3AB', STEEL1 = '#565E66';
const BRASS = '#C9A227', BRASS_HI = '#E8C45A';
const CYAN = '#4FE0E8';
const CHALK = '#E8F1EE';
const AMBER = '#FFC23D';
const RED = '#FF4D6A';
const GREEN = '#3DFFA2';
const DIM = '#7E8B96';

// ── data (facts: MegaDepth scale-invariant loss, lecture 10 pp. 17-19) ──
const Y = [2, 5, 3, 8, 4, 6];        // true depths
const S = 1.6;                        // the unknown global scale
const PH = Y.map((y) => y * S);      // predictions
const N = Y.length;
const C = Math.log(S);                // 0.4700 — common log error
const C2 = C * C;                     // 0.2209
const U = 26;                         // px per depth unit on ruler A
const LOGK = 95;                      // px per log unit
const RAIL_Y = 900;
const XS = [168, 312, 456, 600, 744, 888];
const PIN_W = 64;
const WALL_Y = 396;

const linH = (v) => v * U;
const logH = (v) => Math.log(v) * LOGK;

// ── instrument panel script ──
const PANEL = [
  { k: 'hook', t: 'SCENE 6 PX · GT [2 5 3 8 4 6]', c: DIM },
  { k: 'hook', t: 'PRED = s × GT · s UNKNOWN', c: DIM },
  { k: 'sfm-scale', t: 'VALID FOR ANY s > 0', c: AMBER },
  { k: 'pairwise-formula', t: 'PAIRWISE FORM', c: AMBER },
  { k: 'pairwise-formula', t: 'L = (1/2n^2) SUM_ij e_ij^2' },
  { k: 'pairwise-formula', t: 'e_ij = log(yh_i/yh_j) - log(y_i/y_j)' },
  { k: 'define-d', t: 'd_i = log yh_i - log y_i', c: CYAN },
  { k: 'expand-1', t: 'L = (1/n) SUM d_i^2' },
  { k: 'expand-2', t: '    - (1/n^2) SUM_ij d_i d_j' },
  { k: 'lambda-form', t: 'LAMBDA FORM', c: AMBER },
  { k: 'lambda-form', t: 'L = (1/n) SUM d_i^2' },
  { k: 'lambda-form', t: '    - (lambda/n^2) (SUM d_i)^2' },
  { k: 'lambda-zero', t: 'lambda = 0 -> plain MSE on log depths', c: RED },
  { k: 'lambda-one', t: 'lambda = 1 -> blind to constant log shift', c: GREEN },
  { k: 'megadepth-grad', t: 'MegaDepth: + L_grad (gradient match)', c: AMBER },
  { k: 'megadepth-ord', t: 'L_ord: P_ij = -r_ij (yh_i - yh_j)' },
  { k: 'megadepth-ord', t: 'robust: log(1+e^P) if P >= tau' },
  { k: 'megadepth-ord', t: 'else log(1+e^sqrt(P)) + c' },
];

// ── small helpers ──
function tag(ctx, str, x, y, o = {}) {
  const { size = 36, color = CHALK, align = 'center', alpha = 1, bg = 'rgba(6,10,14,0.85)', edge = null, family = MONO, weight = 700 } = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${family}`;
  const w = ctx.measureText(str).width + 26;
  const h = size + 22;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(ctx, bx, y - h + 8, w, h, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  text(ctx, str, align === 'center' ? x : align === 'right' ? x - 13 : x + 13, y - 8, { size, family, weight, color, align });
  ctx.restore();
}

function dashH(ctx, x1, x2, y, color, alpha = 1, dash = [10, 8]) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function arcBetween(ctx, x1, y1, x2, y2, bulge, color, p = 1, width = 3, alpha = 1) {
  if (p <= 0 || alpha <= 0.01) return null;
  const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - bulge;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, lerp(x1, x2, clamp(p)), lerp(y1, y2, clamp(p)));
  ctx.stroke();
  ctx.restore();
  return { ax: mx, ay: my + bulge * 0.25 };
}

// ── scene state from env ──
function state(env) {
  const k = env.key;
  const ph = (key) => env.phase(key);
  const m = easeInOut(clamp(ph('logs-trick').p * 1.2));            // linear -> log morph
  const rulerOut = 1 - easeInOut(clamp(ph('logs-trick').p * 1.6)); // rulers leave for log view
  const rA = easeOut(clamp(ph('ruler-a').p * 1.5)) * rulerOut;
  const rB = easeOut(clamp(ph('ruler-b').p * 1.5)) * rulerOut;
  const lam = easeInOut(clamp(ph('lambda-one').p / 0.55));
  const ctrl = easeOut(clamp(ph('lambda-form').p * 1.7));           // control strip rises
  const counters = env.reached('expand-1') ? 1 - clamp(ph('lambda-form').p * 2.2) : 0;
  const loss = C2 * (1 - lam);
  let shift = 0;
  if (k === 'logs-cancel') shift = 12 * Math.sin(ph('logs-cancel').local * 1.5) * easeOut(clamp(ph('logs-cancel').p * 2.5));
  if (k === 'lambda-one') shift = 30 * Math.sin(ph('lambda-one').local * 1.1) * easeOut(clamp((ph('lambda-one').p - 0.45) / 0.25));
  if (k === 'recap') shift = 6 * Math.sin(ph('recap').local * 1.2);
  return { k, m, rA, rB, lam, ctrl, counters, loss, shift };
}

function barTops(st) {
  const pred = [], ghost = [];
  for (let i = 0; i < N; i++) {
    const hp = lerp(linH(PH[i]), logH(PH[i]), st.m) + st.shift * st.m;
    const hg = lerp(linH(Y[i]), logH(Y[i]), st.m);
    pred.push(RAIL_Y - hp);
    ghost.push(RAIL_Y - hg);
  }
  return { pred, ghost };
}

// ── bench pieces ──
function drawRail(ctx) {
  const g = ctx.createLinearGradient(0, RAIL_Y - 8, 0, RAIL_Y + 12);
  g.addColorStop(0, BRASS_HI);
  g.addColorStop(0.5, BRASS);
  g.addColorStop(1, '#6B5416');
  ctx.fillStyle = g;
  rr(ctx, 96, RAIL_Y - 7, 888, 16, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(96, RAIL_Y + 9, 888, 10);
}

function drawPin(ctx, x, top, w, h, o) {
  const { fill, edge, dash = null, alpha = 1, capColor = null } = o;
  if (h <= 1 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x - w / 2, top, w, h, 8);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = edge;
  ctx.lineWidth = 3;
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
  if (capColor) {
    ctx.fillStyle = capColor;
    rr(ctx, x - w / 2 - 5, top - 7, w + 10, 9, 4);
    ctx.fill();
  }
  ctx.restore();
}

function drawRuler(ctx, x, w, unitPx, maxUnits, labelEvery, o) {
  const { slide = 0, alpha = 1, name = '', nameColor = CHALK } = o;
  if (alpha <= 0.01) return;
  const top = RAIL_Y - maxUnits * unitPx;
  const left = x < W / 2;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(slide, 0);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, STEEL1);
  g.addColorStop(0.35, STEEL0);
  g.addColorStop(0.7, '#7C848C');
  g.addColorStop(1, STEEL1);
  ctx.fillStyle = g;
  rr(ctx, x, top, w, RAIL_Y - top, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const inner = left ? x + w : x;
  const dir = left ? -1 : 1;
  for (let u = 0; u <= maxUnits; u++) {
    const y = RAIL_Y - u * unitPx;
    const major = u % labelEvery === 0;
    ctx.strokeStyle = 'rgba(10,14,18,0.85)';
    ctx.lineWidth = major ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(inner, y);
    ctx.lineTo(inner + dir * (major ? 20 : 11), y);
    ctx.stroke();
    if (major && u > 0) {
      text(ctx, String(u), x + w / 2, y + 12, { size: 36, family: MONO, weight: 700, color: '#10161C', align: 'center' });
    }
  }
  if (left) text(ctx, name, x + w / 2, top - 16, { size: 36, family: MONO, weight: 700, color: nameColor, align: 'center' });
  else text(ctx, name, x + w, top - 16, { size: 36, family: MONO, weight: 700, color: nameColor, align: 'right' });
  ctx.restore();
}

function drawDial(ctx, cx, cy, R, lam, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.2, cx, cy, R);
  g.addColorStop(0, '#1A222B');
  g.addColorStop(1, '#0A0F14');
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = withAlpha(BRASS_HI, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 7, 0, Math.PI * 2);
  ctx.stroke();
  const ang = (l) => ((135 + 270 * l) * Math.PI) / 180;
  for (let i = 0; i <= 10; i++) {
    const l = i / 10;
    const a = ang(l);
    const major = i % 5 === 0;
    const r0 = R - (major ? 20 : 13);
    ctx.strokeStyle = major ? BRASS_HI : withAlpha(BRASS, 0.55);
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5));
    ctx.stroke();
    if (major && (l === 0 || l === 1)) {
      const lr = R + 22;
      text(ctx, l === 0 ? '0' : '1', cx + Math.cos(a) * lr, cy + Math.sin(a) * lr + 12, { size: 36, family: MONO, weight: 700, color: CHALK, align: 'center' });
    }
  }
  const a = ang(lam);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * 12, cy - Math.sin(a) * 12);
  ctx.lineTo(cx + Math.cos(a) * (R - 16), cy + Math.sin(a) * (R - 16));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fillStyle = BRASS_HI;
  ctx.fill();
  ctx.restore();
}

// ── instrument panel ──
function drawPanel(ctx, t, env) {
  const x = 64, y = 128, w = 952, h = 260;
  ctx.save();
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(8,13,18,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'SCALE-INVARIANT LOSS · LEC 10 PP. 17-19', x + 28, y + 44, { size: 36, family: MONO, weight: 700, color: withAlpha(CYAN, 0.55) });
  ctx.strokeStyle = 'rgba(120,200,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 60);
  ctx.lineTo(x + w - 28, y + 60);
  ctx.stroke();

  const reached = PANEL.map((l, i) => ({ ...l, i })).filter((l) => env.reached(l.k));
  const win = reached.slice(-3);
  const curKey = env.key;
  win.forEach((l, row) => {
    const ly = y + 108 + row * 60;
    let p = 1;
    if (l.k === curKey) {
      const groupIdx = reached.filter((q) => q.k === l.k).findIndex((q) => q.i === l.i);
      p = clamp((env.phase(l.k).local - 0.2 - groupIdx * 0.5) / 0.55);
    }
    const isCur = l.k === curKey;
    const col = l.c || CHALK;
    const shown = l.t.slice(0, Math.round(l.t.length * p));
    text(ctx, shown, x + 28, ly, {
      size: 36, family: MONO, weight: 700,
      color: isCur ? col : withAlpha(col, 0.42),
    });
    if (isCur && p < 1) {
      ctx.save();
      ctx.font = `700 36px ${MONO}`;
      const cw = ctx.measureText(shown).width;
      ctx.restore();
      ctx.fillStyle = withAlpha(AMBER, 0.85);
      ctx.fillRect(x + 28 + cw + 6, ly - 30, 14, 36);
    }
  });
  if (!reached.length) {
    text(ctx, 'STANDBY', x + 28, y + 108, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.6) });
    if (Math.sin(t * 6) > 0) {
      ctx.fillStyle = withAlpha(AMBER, 0.8);
      ctx.fillRect(x + 208, y + 78, 16, 36);
    }
  }
  ctx.restore();
}

// ── persistent bench plate + vernier decoration ──
function drawBasePlate(ctx, t, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, 64, 928, 952, 222, 16);
  ctx.fillStyle = 'rgba(8,13,18,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'METROLOGY BENCH 07 · NIGHT SHIFT', 92, 984, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.9) });
  text(ctx, 'TWO RULERS · ONE SCENE · SCALE UNKNOWN', 92, 1036, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.55) });
  // vernier caliper decoration, jaw slides slowly
  const vx = 760, vy = 1078, vw = 228;
  const g = ctx.createLinearGradient(0, vy, 0, vy + 34);
  g.addColorStop(0, STEEL0);
  g.addColorStop(1, STEEL1);
  ctx.fillStyle = g;
  rr(ctx, vx, vy, vw, 34, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,18,0.8)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i <= 22; i++) {
    const xx = vx + 8 + i * 9.6;
    const major = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(xx, vy + 34);
    ctx.lineTo(xx, vy + 34 - (major ? 16 : 9));
    ctx.stroke();
  }
  const jaw = vx + 40 + 90 * (0.5 + 0.5 * Math.sin(t * 0.5));
  ctx.fillStyle = BRASS;
  rr(ctx, jaw, vy - 12, 26, 58, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,18,0.8)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i <= 10; i++) {
    const xx = jaw + 3 + i * 2;
    ctx.beginPath();
    ctx.moveTo(xx, vy + 46);
    ctx.lineTo(xx, vy + 46 - (i % 5 === 0 ? 12 : 7));
    ctx.stroke();
  }
  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 143,
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env);
    const k = st.k;
    const { pred, ghost } = barTops(st);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BG0);
    bg.addColorStop(1, BG1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const z = 1 + 0.014 * Math.sin(t * 0.23);
    ctx.translate(W / 2, 700);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -700 + 5 * Math.sin(t * 0.17));

    // lab wall behind the bench
    ctx.fillStyle = WALL;
    ctx.fillRect(0, WALL_Y, W, 932 - WALL_Y);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1.5;
    for (let yy = WALL_Y + 40; yy < 930; yy += 44) {
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120,200,255,0.05)';
    ctx.fillRect(0, WALL_Y, W, 3);

    drawPanel(ctx, t, env);

    // ── pins ──
    const riseP = (i, extra = 0) => easeOutBack(clamp(env.phase('hook').p * 1.7 - i * 0.09 - extra));
    const breathe = k === 'sfm-scale' ? 1 + 0.05 * Math.sin(env.phase('sfm-scale').local * 1.6) : 1;
    for (let i = 0; i < N; i++) {
      const rp = riseP(i, 0.12), rg = riseP(i, 0);
      const hp = (RAIL_Y - pred[i]) * rp * breathe;
      const hg = (RAIL_Y - ghost[i]) * rg;
      drawPin(ctx, XS[i], RAIL_Y - hg, PIN_W, hg, {
        fill: 'rgba(201,162,39,0.07)', edge: withAlpha(BRASS, 0.75), dash: [9, 7], capColor: withAlpha(BRASS_HI, 0.8),
      });
      const g = ctx.createLinearGradient(0, RAIL_Y - hp, 0, RAIL_Y);
      g.addColorStop(0, withAlpha(CYAN, 0.34));
      g.addColorStop(1, withAlpha(CYAN, 0.10));
      drawPin(ctx, XS[i], RAIL_Y - hp, PIN_W, hp, { fill: g, edge: CYAN, capColor: CYAN });
    }
    drawRail(ctx);

    // focus ring
    const focus = k === 'ruler-a' || k === 'ruler-b' ? 1 : k === 'constant-factor' ? 3 : -1;
    if (focus >= 0 && st.m < 0.5) {
      const top = Math.min(pred[focus], ghost[focus]) - 14;
      const h = RAIL_Y - top + 10;
      ctx.save();
      ctx.strokeStyle = withAlpha(AMBER, 0.75 + 0.25 * Math.sin(t * 5));
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 9]);
      rr(ctx, XS[focus] - PIN_W / 2 - 12, top, PIN_W + 24, h, 12);
      ctx.stroke();
      ctx.restore();
    }

    // ── rulers ──
    drawRuler(ctx, 76, 50, U, 13, 4, { slide: (1 - st.rA) * -170, alpha: st.rA, name: 'RULER A', nameColor: CYAN });
    drawRuler(ctx, 940, 50, U * S, 8, 4, { slide: (1 - st.rB) * 170, alpha: st.rB, name: 'RULER B', nameColor: AMBER });

    // ── beat annotations ──
    const wallTag = (str, y, color, alpha = 1, size = 38) => tag(ctx, str, 540, y, { color, alpha, size, edge: withAlpha(color, 0.4) });

    if (k === 'hook') {
      bigType(ctx, '×1.6 ?', 540, 520, { size: 100, p: clamp(env.phase('hook').p * 1.8), color: AMBER, glowColor: AMBER, glowBlur: 24, family: DISP });
    }
    if (k === 'sfm-scale') {
      const p = easeOut(clamp(env.phase('sfm-scale').p * 2));
      const topY = Math.min(...pred) - 10;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(132, RAIL_Y - 6);
      ctx.lineTo(132, topY);
      ctx.stroke();
      for (const yy of [RAIL_Y - 6, topY]) {
        ctx.beginPath();
        ctx.moveTo(122, yy + (yy === topY ? 12 : -12));
        ctx.lineTo(132, yy);
        ctx.lineTo(142, yy + (yy === topY ? 12 : -12));
        ctx.stroke();
      }
      ctx.restore();
      wallTag('one global scale s = ?', 470, AMBER, p);
    }
    if ((k === 'ruler-a' || k === 'ruler-b' || k === 'constant-factor') && st.m < 0.5) {
      const i = k === 'constant-factor' ? 3 : 1;
      const py = pred[i], gy = ghost[i];
      const aA = k === 'ruler-a' ? easeOut(clamp(env.phase('ruler-a').p * 2)) : 1;
      const aB = k === 'ruler-b' ? easeOut(clamp(env.phase('ruler-b').p * 2)) : k === 'constant-factor' ? 1 : 0;
      dashH(ctx, XS[i] + PIN_W / 2, 126, py, withAlpha(CYAN, 0.8), aA * st.rA);
      dashH(ctx, XS[i] + PIN_W / 2, 940, py, withAlpha(AMBER, 0.8), aB * st.rB);
      dashH(ctx, XS[i] - PIN_W / 2, 126, gy, withAlpha(BRASS, 0.7), aA * st.rA);
      const dim = k === 'constant-factor' ? 0.4 : 1;
      tag(ctx, `A reads ${PH[i].toFixed(1)}`, XS[i], py - 54, { color: CYAN, alpha: aA * dim, edge: withAlpha(CYAN, 0.5) });
      tag(ctx, `B reads ${(PH[i] / S).toFixed(1)}`, XS[i], py - 118, { color: AMBER, alpha: aB * dim, edge: withAlpha(AMBER, 0.5) });
      tag(ctx, `GT ${Y[i].toFixed(1)}`, XS[i] + 130, gy + 14, { color: BRASS_HI, alpha: aA * dim, align: 'left', size: 36 });
      if (k === 'constant-factor') {
        const p1 = easeOut(clamp((env.phase('constant-factor').local - 0.4) / 0.5));
        const p2 = easeOut(clamp((env.phase('constant-factor').local - 1.6) / 0.5));
        tag(ctx, '12.8 / 8.0 = 1.6', 540, 996, { color: AMBER, alpha: p1, size: 40, edge: withAlpha(AMBER, 0.4) });
        tag(ctx, '8.0 / 5.0 = 1.6', 540, 1064, { color: AMBER, alpha: p2, size: 40, edge: withAlpha(AMBER, 0.4) });
        tag(ctx, `A reads ${PH[1].toFixed(1)}`, XS[1], pred[1] - 54, { color: CYAN, alpha: 0.4 });
        tag(ctx, `B reads ${(PH[1] / S).toFixed(1)}`, XS[1], pred[1] - 118, { color: AMBER, alpha: 0.4 });
      }
    }
    if (k === 'ratios-agree' && st.m < 0.5) {
      const p = easeOut(clamp(env.phase('ratios-agree').p * 2.2));
      arcBetween(ctx, XS[0], pred[0] - 8, XS[1], pred[1] - 8, 46, CYAN, p, 4);
      arcBetween(ctx, XS[0], ghost[0] - 8, XS[1], ghost[1] - 8, 30, BRASS_HI, p, 4);
      tag(ctx, '8.0 / 3.2 = 2.5', (XS[0] + XS[1]) / 2, Math.min(pred[0], pred[1]) - 76, { color: CYAN, alpha: p, edge: withAlpha(CYAN, 0.5) });
      tag(ctx, '5.0 / 2.0 = 2.5', (XS[0] + XS[1]) / 2, Math.min(ghost[0], ghost[1]) - 52, { color: BRASS_HI, alpha: p, edge: withAlpha(BRASS, 0.5) });
      bigType(ctx, '=', 540, 480, { size: 80, p: clamp((env.phase('ratios-agree').local - 1.2) / 0.5), color: GREEN, glowColor: GREEN, glowBlur: 20, family: DISP });
      wallTag('scale cancels in every ratio', 545, GREEN, easeOut(clamp((env.phase('ratios-agree').local - 1.8) / 0.6)), 36);
    }
    if (k === 'logs-trick') {
      wallTag('LOG VIEW', 470, CYAN, easeOut(clamp(env.phase('logs-trick').p * 2.5)), 40);
    }
    if (k === 'logs-cancel') {
      const p = easeOut(clamp(env.phase('logs-cancel').p * 2));
      const i = 5;
      const y1 = pred[i], y2 = ghost[i];
      ctx.save();
      ctx.globalAlpha = p;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(946, y1); ctx.lineTo(946, y2);
      ctx.moveTo(936, y1); ctx.lineTo(956, y1);
      ctx.moveTo(936, y2); ctx.lineTo(956, y2);
      ctx.stroke();
      ctx.restore();
      tag(ctx, 'gap = log 1.6 = 0.47', 1006, 672, { color: GREEN, alpha: p, align: 'right', size: 36, edge: withAlpha(GREEN, 0.4) });
      for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) {
        arcBetween(ctx, XS[a], pred[a] - 8, XS[b], pred[b] - 8, 34, withAlpha(CYAN, 0.9), p, 3);
      }
      wallTag('every bar lifts by the same log 1.6', 470, AMBER, easeOut(clamp((env.phase('logs-cancel').local - 1.0) / 0.6)), 36);
    }
    if (k === 'pairwise-formula') {
      const pairs = [[0, 1], [1, 3], [2, 4], [3, 5]];
      pairs.forEach(([a, b], j) => {
        const p = easeOut(clamp((env.phase('pairwise-formula').local - 0.3 - j * 0.55) / 0.5));
        const apex = arcBetween(ctx, XS[a], pred[a] - 8, XS[b], pred[b] - 8, 40 + j * 8, CYAN, p, 3);
        if (apex && p > 0.6) tag(ctx, `e_${a}${b}`, apex.ax, apex.ay - 12, { color: CYAN, alpha: (p - 0.6) / 0.4, size: 36 });
      });
    }
    if (k === 'define-d' || k === 'expand-1' || k === 'expand-2') {
      const fade = k === 'define-d' ? 1 : 1 - clamp(env.phase('lambda-form').p * 3);
      for (let i = 0; i < N; i++) {
        const p = easeOut(clamp((env.phase('define-d').local - 0.2 - i * 0.22) / 0.4));
        tag(ctx, 'd=0.47', XS[i], pred[i] - 46, { color: CYAN, alpha: p * fade, size: 36 });
      }
      if (k !== 'define-d') {
        wallTag('all d_i equal: the scale, in log space', 470, AMBER, easeOut(clamp(env.phase('define-d').p * 2)) * fade, 36);
      }
    }
    if (k === 'lambda-zero') {
      const i = 3;
      const p = easeOut(clamp(env.phase('lambda-zero').p * 2));
      ctx.save();
      ctx.globalAlpha = p;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(XS[i] + 48, pred[i]); ctx.lineTo(XS[i] + 48, ghost[i]);
      ctx.moveTo(XS[i] + 38, pred[i]); ctx.lineTo(XS[i] + 58, pred[i]);
      ctx.moveTo(XS[i] + 38, ghost[i]); ctx.lineTo(XS[i] + 58, ghost[i]);
      ctx.stroke();
      ctx.restore();
      wallTag('error c = 0.47 on every pixel', 470, RED, p, 36);
    }
    if (k === 'lambda-one') {
      const p = easeOut(clamp((env.phase('lambda-one').p - 0.4) / 0.3));
      const shiftLog = st.shift / LOGK;
      tag(ctx, `log shift ${shiftLog >= 0 ? '+' : ''}${shiftLog.toFixed(2)}`, 540, 556, { color: CYAN, alpha: p, size: 40, edge: withAlpha(CYAN, 0.4) });
      tag(ctx, 'L unchanged', 540, 616, { color: GREEN, alpha: p, size: 40, edge: withAlpha(GREEN, 0.5) });
    }
    if (k === 'megadepth-grad') {
      const p0 = env.phase('megadepth-grad').local;
      for (let i = 0; i < N - 1; i++) {
        const p = easeOut(clamp((p0 - 0.3 - i * 0.3) / 0.4));
        const y1 = pred[i] - 6, y2 = pred[i + 1] - 6;
        ctx.save();
        ctx.globalAlpha = p;
        ctx.strokeStyle = CYAN;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(XS[i] + PIN_W / 2 + 4, y1);
        ctx.lineTo(XS[i + 1] - PIN_W / 2 - 4, y2);
        ctx.stroke();
        ctx.strokeStyle = withAlpha(BRASS_HI, 0.9);
        ctx.beginPath();
        ctx.moveTo(XS[i] + PIN_W / 2 + 4, ghost[i] - 6);
        ctx.lineTo(XS[i + 1] - PIN_W / 2 - 4, ghost[i + 1] - 6);
        ctx.stroke();
        ctx.restore();
        if (i === 1 || i === 3) drawCheck(ctx, (XS[i] + XS[i + 1]) / 2, Math.min(y1, y2) - 26, 20, { color: GREEN, width: 6, progress: p });
      }
      wallTag('L_grad: depth gradients match', 470, GREEN, easeOut(clamp((p0 - 1.6) / 0.6)), 36);
    }
    if (k === 'megadepth-ord') {
      const p0 = env.phase('megadepth-ord').local;
      const pairs = [[0, 1], [1, 3], [2, 4]];
      pairs.forEach(([a, b], j) => {
        const p = easeOut(clamp((p0 - 0.3 - j * 0.7) / 0.5));
        const apex = arcBetween(ctx, XS[a], pred[a] - 8, XS[b], pred[b] - 8, 44, CYAN, p, 3);
        arcBetween(ctx, XS[a], ghost[a] - 8, XS[b], ghost[b] - 8, 26, BRASS_HI, p, 3);
        if (apex) drawCheck(ctx, apex.ax, apex.ay - 14, 22, { color: GREEN, width: 7, progress: clamp((p - 0.5) / 0.5) });
      });
      wallTag('L_ord: predicted order keeps the GT sign', 470, GREEN, easeOut(clamp((p0 - 2.2) / 0.6)), 36);
    }
    if (k === 'recap') {
      bigType(ctx, 'RATIOS, NOT ABSOLUTES', 540, 600, { size: 74, p: clamp(env.phase('recap').p * 1.6), color: AMBER, glowColor: AMBER, glowBlur: 26, family: DISP });
    }

    // ── bottom plate: base flavor, counters, then control strip ──
    drawBasePlate(ctx, t, 1 - st.ctrl);

    if (st.counters > 0.01) {
      ctx.save();
      ctx.globalAlpha = st.counters;
      rr(ctx, 64, 928, 656, 222, 16);
      ctx.fillStyle = 'rgba(8,13,18,0.95)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(CYAN, 0.25);
      ctx.lineWidth = 2;
      ctx.stroke();
      const l1 = easeOut(clamp((env.phase('expand-1').local - 0.3) / 0.5));
      const l2 = easeOut(clamp((env.phase('expand-1').local - 1.4) / 0.5));
      const l3 = easeOut(clamp((env.phase('expand-2').local - 0.3) / 0.5));
      const l4 = easeOut(clamp((env.phase('expand-2').local - 1.5) / 0.5));
      text(ctx, 'TERM 1  (1/n) SUM d_i^2', 92, 982, { size: 36, family: MONO, weight: 700, color: withAlpha(CHALK, l1) });
      text(ctx, '= 6 × 0.221 / 6 = 0.221', 92, 1032, { size: 36, family: MONO, weight: 700, color: withAlpha(CYAN, l2) });
      text(ctx, 'TERM 2  (1/n^2) (SUM d_i)^2', 92, 1082, { size: 36, family: MONO, weight: 700, color: withAlpha(CHALK, l3) });
      text(ctx, '= 2.82^2 / 36 = 0.221', 92, 1124, { size: 36, family: MONO, weight: 700, color: withAlpha(AMBER, l4) });
      ctx.restore();
    }

    if (st.ctrl > 0.01) {
      const a = st.ctrl;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 60);
      rr(ctx, 64, 928, 952, 222, 16);
      ctx.fillStyle = 'rgba(8,13,18,0.96)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(BRASS, 0.3);
      ctx.lineWidth = 2;
      ctx.stroke();
      drawDial(ctx, 172, 1052, 72, st.lam, 1);
      text(ctx, `λ = ${st.lam.toFixed(2)}`, 172, 968, { size: 36, family: MONO, weight: 700, color: AMBER, align: 'center' });
      const bx = 350, bw = 330, by = 1044, bh = 30;
      text(ctx, 'LOSS  L', bx, 992, { size: 36, family: MONO, weight: 700, color: withAlpha(CHALK, 0.6) });
      text(ctx, '0', bx, 1032, { size: 36, family: MONO, weight: 700, color: withAlpha(CHALK, 0.55) });
      text(ctx, '0.221', bx + bw, 1032, { size: 36, family: MONO, weight: 700, color: withAlpha(CHALK, 0.55), align: 'right' });
      rr(ctx, bx, by, bw, bh, 8);
      ctx.fillStyle = '#141B23';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const frac = clamp(st.loss / C2);
      if (frac > 0.005) {
        const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        g.addColorStop(0, RED);
        g.addColorStop(1, AMBER);
        rr(ctx, bx + 3, by + 3, (bw - 6) * frac, bh - 6, 6);
        ctx.fillStyle = g;
        ctx.fill();
      }
      const nx = bx + bw * frac;
      ctx.strokeStyle = CHALK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(nx, by - 10);
      ctx.lineTo(nx, by + bh + 10);
      ctx.stroke();
      const stateStr = st.lam < 0.02 ? 'NOT INVARIANT' : st.lam > 0.98 ? 'SCALE-INVARIANT' : 'BLENDING';
      const stateCol = st.lam < 0.02 ? RED : st.lam > 0.98 ? GREEN : AMBER;
      text(ctx, stateStr, 515, 1112, { size: 36, family: MONO, weight: 700, color: stateCol, align: 'center' });
      text(ctx, `L = ${st.loss.toFixed(3)}`, 858, 1056, { size: 48, family: MONO, weight: 700, color: st.lam > 0.98 ? GREEN : AMBER, align: 'center' });
      text(ctx, 'c = 0.47', 858, 1112, { size: 36, family: MONO, weight: 700, color: withAlpha(CHALK, 0.5), align: 'center' });
      ctx.restore();
    }

    ctx.restore(); // camera

    vignette(ctx, 0.5);
    grain(ctx, t, 0.045);
  },
});
