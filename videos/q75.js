// Q75 · "Same Miss, Unfair Score" — format: archery-range. Quiet minimalist green, perspective lanes.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, grain, vignette } from '../lib/kit.js';

const CX = W / 2;
const BG = '#061610', LANEC = '#0E2C20', LINE = '#9FE8B8', DIM = 'rgba(159,232,184,0.35)', LIME = '#D6FF7A', WARN = '#FF8F70', INK = '#EAFBF0';
const LY = [395, 860];      // lane centres
const TX = 780;             // target x in lane view
const T_SMALL = 20, T_BIG = 400, SC = 0.9;

const T = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { family: 'body', weight: 500, color: INK, align: 'center', ...o });
const M = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { family: 'mono', weight: 700, color: INK, align: 'center', ...o });

function bg(ctx, t) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(CX, 600, 50, CX, 600, 1000);
  g.addColorStop(0, 'rgba(60,160,110,0.16)'); g.addColorStop(1, 'rgba(60,160,110,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 1300);
  const b = ctx.createLinearGradient(0, 1150, 0, 1270); b.addColorStop(0, 'rgba(3,10,7,0)'); b.addColorStop(1, 'rgba(3,10,7,1)');
  ctx.fillStyle = b; ctx.fillRect(0, 1150, W, 770);
  void t;
}

function laneShape(ctx, cy, a = 1) {
  const vp = [1500, cy];
  ctx.save(); ctx.globalAlpha *= a;
  // perspective trapezoid
  ctx.beginPath(); ctx.moveTo(0, cy - 190); ctx.lineTo(1080, cy - 190 + (vp[1] - (cy - 190)) * (1080 / 1500)); ctx.lineTo(1080, cy + 190 - (cy + 190 - vp[1]) * (1080 / 1500)); ctx.lineTo(0, cy + 190); ctx.closePath();
  ctx.fillStyle = LANEC; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = DIM; ctx.stroke();
  // distance ticks
  for (let i = 1; i < 8; i++) {
    const x = (i * i * 15) + 60;
    const k = x / 1500; const hh = 190 * (1 - k);
    ctx.beginPath(); ctx.moveTo(x, cy - hh); ctx.lineTo(x, cy + hh); ctx.strokeStyle = 'rgba(159,232,184,0.12)'; ctx.stroke();
  }
  ctx.restore();
}

function archer(ctx, x, cy, draw = 0) {
  ctx.save(); ctx.translate(x, cy + 40); ctx.strokeStyle = LINE; ctx.fillStyle = LINE; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -130, 17, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -108); ctx.lineTo(0, -30); ctx.moveTo(0, -30); ctx.lineTo(-20, 40); ctx.moveTo(0, -30); ctx.lineTo(20, 40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -90); ctx.lineTo(60, -92); ctx.moveTo(0, -90); ctx.lineTo(60 - draw * 40, -90); ctx.stroke();
  ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(66, -92, 60, -1.2, 1.2); ctx.stroke();
  ctx.restore();
}

/** concentric-ring target of diameter d (canvas px), arrow tip offset ox px */
function target(ctx, x, y, d, ox = null, a = 1, scaleBadge = true) {
  ctx.save(); ctx.globalAlpha *= a;
  const cols = ['#1C4D39', '#2D7A58', '#46A87C', '#8CE0B2', LIME];
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x, y, (d / 2) * (1 - i / 5), 0, 7); ctx.fillStyle = cols[i]; ctx.fill(); }
  ctx.lineWidth = Math.max(1, d / 150); ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x, y, (d / 2) * (1 - i / 5), 0, 7); ctx.stroke(); }
  if (ox != null) {
    const s = Math.max(1, d / 60);
    ctx.beginPath(); ctx.arc(x + ox, y, 4 * s, 0, 7); ctx.fillStyle = WARN; ctx.fill(); // arrow tip
    ctx.beginPath(); ctx.moveTo(x + ox, y); ctx.lineTo(x + ox + 90 * Math.min(s, 2), y - 36 * Math.min(s, 2)); ctx.lineWidth = Math.max(2, 3 * s); ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
  void scaleBadge;
}

function flight(ctx, p, x0, y0, x1, y1) {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const q = (i / n) * p;
    const x = lerp(x0, x1, q), y = lerp(y0, y1, q) - Math.sin(Math.PI * q) * 70;
    ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fillStyle = `rgba(214,255,122,${0.15 + 0.5 * (i / n)})`; ctx.fill();
  }
  const x = lerp(x0, x1, p), y = lerp(y0, y1, p) - Math.sin(Math.PI * p) * 70;
  const ang = Math.atan2(y1 - y0 - Math.PI * Math.cos(Math.PI * p) * 70, x1 - x0);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(0, 0); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
}

function lanesBoth(ctx, t, l, opts = {}) {
  const { shoot = 0, showTargets = 1, labels = 1 } = opts;
  LY.forEach((cy, i) => {
    laneShape(ctx, cy);
    archer(ctx, 130, cy, clamp(shoot * 4) * (shoot < 1 ? 1 : 0));
    const d = (i ? T_BIG : T_SMALL) * SC;
    target(ctx, TX, cy, d, shoot >= 1 ? 4 * SC : null, showTargets);
    if (!i) { ctx.beginPath(); ctx.arc(TX, cy, 40, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = LIME; ctx.setLineDash([6, 8]); ctx.stroke(); ctx.setLineDash([]); }
    if (shoot > 0 && shoot < 1) flight(ctx, shoot, 200, cy - 50, TX, cy);
    if (labels) {
      M(ctx, i ? 'BARN DOOR · 400 px' : 'POSTAGE STAMP · 20 px', i ? 760 : 700, cy - 235 + (i ? 28 : 0), { size: 34, color: LINE, alpha: labels });
    }
  });
}

function hook(ctx, t, env) {
  const l = env.phase('hook').local;
  lanesBoth(ctx, t, l, { shoot: clamp((l - 0.4) / 1.0), labels: 0 });
  const k = easeOutBack(clamp((l - 1.3) / 0.4));
  ctx.save(); ctx.translate(CX, 628); ctx.scale(k, k);
  rr(ctx, -250, -70, 500, 140, 70); ctx.fillStyle = BG; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = LIME; ctx.stroke();
  T(ctx, '4 px', 0, 30, { size: 100, weight: 700, color: LIME, baseline: 'alphabetic' });
  ctx.restore();
}

function lanes(ctx, t, env) {
  const l = env.phase('lanes').local;
  const sh = clamp((l - 1.8) / 1.2);
  lanesBoth(ctx, t, l, { shoot: sh, labels: clamp(l / 0.6) });
  if (sh >= 1) {
    const a = clamp((l - 3.0) / 0.4);
    LY.forEach((cy) => { M(ctx, '+4 px', TX + 130, cy - 60, { size: 38, color: WARN, alpha: a }); });
  }
}

function score(ctx, t, env) {
  const l = env.phase('score').local;
  lanesBoth(ctx, t, l, { shoot: 1, labels: 0.5 });
  const a = easeOut(clamp(l / 0.5));
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, 90, 585, 900, 150 + 0, 28); ctx.fillStyle = 'rgba(6,22,16,0.96)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = LINE; ctx.stroke();
  M(ctx, 'JUDGE · MSE', 190, 640, { size: 28, color: DIM });
  const c1 = clamp(env.cue('score', 'Four') / 0.3), c2 = clamp(env.cue('score', 'Sixteen') / 0.3);
  M(ctx, '4² = 16', 320, 705, { size: 64, color: LIME, alpha: c1 + 0.01 });
  M(ctx, '=', CX, 705, { size: 80, color: INK, alpha: c2 });
  M(ctx, '4² = 16', 760, 705, { size: 64, color: LIME, alpha: c1 + 0.01 });
  ctx.restore();
}

function zoom(ctx, t, env) {
  const l = env.phase('zoom').local;
  // two magnifier windows
  const k = easeOut(clamp(l / 0.8));
  const R = 215, y = 470;
  [['STAMP', 300, 20, LIME], ['BARN DOOR', 780, 400, LINE]].forEach(([name, x, w, col], i) => {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R * k, 0, 7); ctx.clip();
    const d = 2 * R * 0.9 * (i ? 1.0 : 1.0);
    ctx.fillStyle = BG; ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
    // target fills the window; scale px per image-px
    const spx = d / w;
    target(ctx, x, y, d, 4 * spx, 1);
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, R * k, 0, 7); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
    M(ctx, name, x, y - R - 28, { size: 36, color: col });
    const sp = d / w;
    // error bracket
    const bk = clamp((l - 1.0) / 0.5);
    ctx.save(); ctx.globalAlpha = bk;
    ctx.beginPath(); ctx.moveTo(x, y + R + 36); ctx.lineTo(x + 4 * sp, y + R + 36); ctx.lineWidth = 6; ctx.strokeStyle = WARN; ctx.stroke();
    ctx.restore();
    const pct = i ? '1%' : '20%';
    const pc = clamp(env.cue('zoom', i ? 'one' : 'twenty') / 0.4);
    M(ctx, pct, x, y + R + 120, { size: 96, color: WARN, alpha: pc, weight: 800 });
    M(ctx, i ? 'of the box' : 'of the box', x, y + R + 168, { size: 28, color: DIM, alpha: pc });
  });
  // relative-error bars
  const g = easeOut(clamp((l - 2) / 1.0));
  ctx.beginPath(); ctx.rect(120, 1060, 840 * 0.2 * g * 4.5 / 4.5, 22); ctx.fillStyle = LIME; ctx.fill();
  ctx.beginPath(); ctx.rect(120, 1100, 840 * 0.01 * g * 4.5 / 4.5, 22); ctx.fillStyle = LINE; ctx.fill();
  M(ctx, 'relative error: 4/20  vs  4/400', CX, 1030, { size: 32, color: DIM, alpha: g });
}

function example(ctx, t, env) {
  const l = env.phase('example').local;
  // true vs pred box diagram
  const bx = 170, by = 170, s = 15;
  const tr = [50, 40, 20, 30], pr = [52, 38, 24, 30];
  const ox = 110, oy = 190;
  ctx.save();
  rr(ctx, 70, 150, 940, 330, 24); ctx.fillStyle = '#0B2419'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = DIM; ctx.stroke();
  const draw = (b, col, dash, a) => { ctx.save(); ctx.globalAlpha *= a; ctx.setLineDash(dash); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.strokeRect(ox + (b[0] - 40) * 11, oy + (b[1] - 30) * 8 + 0, b[2] * 11, b[3] * 8); ctx.restore(); };
  void bx; void by; void s;
  draw(tr, LIME, [], clamp(l / 0.5));
  draw(pr, WARN, [14, 10], clamp((l - 0.4) / 0.5));
  M(ctx, 'true  (50, 40, 20, 30)', 570, 270, { size: 32, color: LIME, align: 'left', alpha: clamp(l / 0.5) });
  M(ctx, 'pred  (52, 38, 24, 30)', 570, 330, { size: 32, color: WARN, align: 'left', alpha: clamp((l - 0.4) / 0.5) });
  ctx.restore();
  // ledger
  const rows = [['error', ['2', '-2', '4', '0']], ['squared', ['4', '4', '16', '0']]];
  rows.forEach(([name, v], r) => {
    const y = 600 + r * 150;
    M(ctx, name, 110, y, { size: 38, color: DIM, align: 'left' });
    v.forEach((x, i) => {
      const a = clamp((l - 1.0 - r * 1.2 - i * 0.12) / 0.3);
      rr(ctx, 330 + i * 160, y - 62, 130, 96, 18); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = r ? '#12402D' : '#0B2419'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = r ? LIME : LINE; ctx.stroke();
      M(ctx, x, 330 + i * 160 + 65, y + 8, { size: 60, color: r ? LIME : INK }); ctx.restore();
    });
  });
  const f = clamp((l - 3.6) / 0.6);
  M(ctx, '(4 + 4 + 16 + 0) / 4', CX, 950, { size: 54, color: INK, alpha: f });
  M(ctx, 'MSE = 6', CX, 1075, { size: 110, color: LIME, weight: 800, alpha: f });
}

function fix(ctx, t, env) {
  const l = env.phase('fix').local;
  const k = easeInOut(clamp((l - 0.3) / 1.3));
  // both targets normalised to the same size
  [['STAMP', 300, T_SMALL, 4 / 20], ['BARN DOOR', 780, T_BIG, 4 / 400]].forEach(([n, x, w, r]) => {
    const dNow = lerp(Math.max(18, w * 0.5), 300, k);
    ctx.save(); ctx.translate(0, 0);
    target(ctx, x, 390, i2d(w, k), (4 / w) * i2d(w, k), 1);
    ctx.restore();
    M(ctx, n, x, 190, { size: 34, color: LINE });
    M(ctx, `err = ${(r * 100).toFixed(r < 0.05 ? 0 : 0)}%`, x, 620, { size: 44, color: WARN, alpha: clamp((k - 0.8) * 5) });
    void dNow;
  });
  // loss chips
  const names = ['normalise', 'L1', 'smooth-L1', 'IoU'];
  names.forEach((nm, i) => {
    const a = easeOutBack(clamp((l - 1.8 - i * 0.35) / 0.4));
    if (a <= 0) return;
    const x = 140 + (i % 2) * 400, y = 740 + Math.floor(i / 2) * 130;
    ctx.save(); ctx.translate(x + 180, y); ctx.scale(a, a);
    rr(ctx, -180, -48, 360, 96, 48); ctx.fillStyle = '#0B2419'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = i === 3 ? LIME : LINE; ctx.stroke();
    M(ctx, nm, 0, 14, { size: 40, color: i === 3 ? LIME : INK });
    ctx.restore();
  });
  // IoU ring
  const q = clamp((l - 3.4) / 0.8);
  if (q > 0) {
    const cx = CX, cy = 950, r = 62;
    ctx.save(); ctx.globalAlpha = q;
    ctx.beginPath(); ctx.arc(cx - 26, cy, r, 0, 7); ctx.fillStyle = 'rgba(214,255,122,0.25)'; ctx.fill(); ctx.strokeStyle = LIME; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 26, cy, r, 0, 7); ctx.fillStyle = 'rgba(255,143,112,0.25)'; ctx.fill(); ctx.strokeStyle = WARN; ctx.stroke();
    ctx.restore();
  }
  M(ctx, 'judge the miss relative to the box', CX, 1100, { size: 40, color: LIME, alpha: clamp((l - 2.6) / 0.6) });
}

const i2d = (w, k) => lerp(Math.max(16, w * SC * (w > 100 ? 0.55 : 1)), 290, k);

const SHOTS = { hook, lanes, score, zoom, example, fix };

export default defineVideo({
  id: 75,
  backdrop: false,
  draw(ctx, t, env) {
    bg(ctx, t);
    (SHOTS[env.key] || fix)(ctx, t, env);
    vignette(ctx, 0.4); grain(ctx, t, 0.025);
  },
});
