// Q66 · "Three Ways to Gradient" — format: talent-show (glossy purple-gold TV stage).
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, glow, grain, vignette, transition,
} from '../lib/kit.js';

const GOLD = '#FFC93C';
const MAG = '#FF3DB0';
const VIO = '#B983FF';
const CREAM = '#FFF4DA';
const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const TAU = Math.PI * 2;
const PX = 70, PY = 400, PW = 940, PH = 650; // main screen panel

const JUDGES = [270, 540, 810];
const CONTESTANTS = {
  hook: null,
  'num-intro': ['1', 'NUMERICAL', GOLD], 'num-wobble': ['1', 'NUMERICAL', GOLD], 'num-score': ['1', 'NUMERICAL', GOLD],
  'sym-intro': ['2', 'SYMBOLIC', MAG], 'sym-blowup': ['2', 'SYMBOLIC', MAG], 'sym-score': ['2', 'SYMBOLIC', MAG],
  'ad-intro': ['3', 'REVERSE-MODE AUTODIFF', '#5CF2C9'], 'ad-graph': ['3', 'REVERSE-MODE AUTODIFF', '#5CF2C9'],
  'ad-cost': ['3', 'REVERSE-MODE AUTODIFF', '#5CF2C9'], 'ad-score': ['3', 'REVERSE-MODE AUTODIFF', '#5CF2C9'],
  fwd: ['BONUS', 'FORWARD MODE', '#5CD6FF'],
};

const startOf = (env, k) => env.beat(k)?.start ?? 0;
const since = (env, k) => env.t - startOf(env, k);

function drawStage(ctx, t, env) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b0a55');
  g.addColorStop(0.35, '#16063a');
  g.addColorStop(0.7, '#0a0220');
  g.addColorStop(1, '#040110');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // sweeping spot beams
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  [[180, GOLD, 0], [540, MAG, 2], [900, VIO, 4]].forEach(([ox, col, ph]) => {
    const tx = ox + Math.sin(t * 0.7 + ph) * 330;
    const ty = 880 + Math.cos(t * 0.5 + ph) * 90;
    const gr = ctx.createLinearGradient(ox, -20, tx, ty);
    gr.addColorStop(0, col + '55');
    gr.addColorStop(1, col + '00');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(ox - 16, -20); ctx.lineTo(ox + 16, -20);
    ctx.lineTo(tx + 150, ty); ctx.lineTo(tx - 150, ty);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
  // curtains
  for (const side of [0, 1]) {
    const x0 = side ? W - 62 : 0;
    const cg = ctx.createLinearGradient(x0, 0, x0 + 62, 0);
    const c1 = '#4a0a3d', c2 = '#1d0420';
    cg.addColorStop(0, side ? c2 : c1); cg.addColorStop(0.5, side ? c1 : c2); cg.addColorStop(1, side ? c1 : c2);
    ctx.fillStyle = cg;
    ctx.fillRect(x0, 0, 62, 1300);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x0 + 8 + i * 15, 0, 5, 1300);
  }
  // bulb strip (marquee) along the top
  for (let i = 0; i < 18; i++) {
    const on = Math.floor(t * 4 + i) % 3 === 0;
    ctx.beginPath();
    ctx.arc(80 + i * 55.5, 118, 7, 0, TAU);
    ctx.fillStyle = on ? GOLD : 'rgba(255,201,60,0.25)';
    ctx.fill();
  }
}

function paddleValue(env, j) {
  const s1 = env.reached('num-score') ? 5 : null;
  const s2 = env.reached('sym-score') ? 6 : null;
  const s3 = env.reached('ad-score') ? 10 : null;
  // judge 0 gives 5 then 10 ; judge 1 gives 6 ; judge 2 echoes 10
  if (j === 0) return env.reached('ad-score') ? { v: 10, at: startOf(env, 'ad-score') } : (s1 ? { v: 5, at: startOf(env, 'num-score') } : null);
  if (j === 1) return env.reached('ad-score') ? { v: 10, at: startOf(env, 'ad-score') + 0.35 } : (s2 ? { v: 6, at: startOf(env, 'sym-score') } : null);
  return s3 ? { v: 10, at: startOf(env, 'ad-score') + 0.7 } : (env.reached('lock') ? null : null);
}

function drawJudges(ctx, t, env) {
  JUDGES.forEach((x, j) => {
    const speaking = (env.speaker === 'JUDGE' && j === 0) || (env.speaker === 'JUDGE2' && j === 1);
    const pv = paddleValue(env, j);
    // paddle
    const up = pv ? easeOutBack(clamp((env.t - pv.at) / 0.5)) : 0;
    const py = lerp(360, 150, up);
    if (up > 0.01) {
      ctx.save();
      ctx.translate(x, py + 60);
      ctx.rotate(Math.sin(t * 3 + j) * 0.02 * up);
      rr(ctx, -80, -60, 160, 120, 14);
      ctx.fillStyle = CREAM; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.stroke();
      text(ctx, String(pv.v), 0, 2, { size: 92, weight: 800, color: pv.v === 10 ? '#d4146a' : '#2b0a55', align: 'center', baseline: 'middle' });
      ctx.restore();
    }
    // judge body
    glow(ctx, GOLD, speaking ? 28 : 0, () => {
      ctx.beginPath(); ctx.arc(x, 274, 34, 0, TAU);
      ctx.fillStyle = speaking ? '#ffd9a0' : '#5a3f7d'; ctx.fill();
    });
    rr(ctx, x - 62, 316, 124, 40, 18);
    ctx.fillStyle = speaking ? '#8d4fd6' : '#3a1f5e'; ctx.fill();
  });
  // desk
  const dg = ctx.createLinearGradient(0, 330, 0, 372);
  dg.addColorStop(0, '#7a3cc6'); dg.addColorStop(1, '#2a0d52');
  ctx.fillStyle = dg;
  rr(ctx, 120, 342, 840, 34, 12); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(130, 346, 820, 3);
}

function drawMeter(ctx, t, env) {
  let lvl = 0.08;
  if (env.reached('num-score')) lvl = 0.3;
  if (env.reached('sym-score')) lvl = 0.5;
  if (env.reached('ad-score')) lvl = 1;
  const k = env.reached('ad-score') ? easeOut(clamp(since(env, 'ad-score') / 0.8)) : lvl;
  const shown = lvl === 1 ? lerp(0.5, 1, k) : lvl;
  const jitter = Math.sin(t * 9) * 0.015;
  const x = 30, y0 = 440, h = 560;
  rr(ctx, x, y0, 22, h, 11); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  const hh = h * clamp(shown + jitter);
  const g = ctx.createLinearGradient(0, y0 + h, 0, y0);
  g.addColorStop(0, '#5CF2C9'); g.addColorStop(0.6, GOLD); g.addColorStop(1, MAG);
  rr(ctx, x, y0 + h - hh, 22, hh, 11); ctx.fillStyle = g; ctx.fill();
}

function lowerThird(ctx, env) {
  const c = CONTESTANTS[env.key];
  if (!c) return;
  const p = easeOut(clamp(since(env, env.key) / 0.4));
  ctx.save();
  ctx.globalAlpha = p;
  ctx.translate((1 - p) * -80, 0);
  rr(ctx, 90, 1068, 620, 74, 12);
  ctx.fillStyle = 'rgba(10,2,32,0.9)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = c[2]; ctx.stroke();
  rr(ctx, 90, 1068, 96, 74, 12); ctx.fillStyle = c[2]; ctx.fill();
  text(ctx, c[0] === 'BONUS' ? '+' : '№' + c[0], 138, 1105, { size: 44, weight: 800, color: '#14052e', align: 'center', baseline: 'middle' });
  text(ctx, c[1], 204, 1106, { size: 36, weight: 800, color: '#fff', baseline: 'middle', letterSpacing: 2 });
  ctx.restore();
}

function panel(ctx, accent = VIO, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, PX, PY, PW, PH, 30);
  const g = ctx.createLinearGradient(0, PY, 0, PY + PH);
  g.addColorStop(0, 'rgba(60,20,110,0.78)'); g.addColorStop(1, 'rgba(14,4,40,0.88)');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = accent; ctx.stroke();
  ctx.restore();
}

// ---------- contestant 1 ----------
const f = (x) => 0.5 * Math.sin(1.8 * x) + 0.25 * x;
const df = (x) => 0.9 * Math.cos(1.8 * x) + 0.25;

function plotXY(x, y) { return [PX + 70 + ((x + 0.3) / 3.7) * 800, PY + 480 - (y + 0.8) / 2.0 * 330]; }

function drawNumIntro(ctx, t, env) {
  const ph = env.phase('num-intro');
  panel(ctx, GOLD);
  text(ctx, '(f(x+h) − f(x)) / h', W / 2, PY + 76, { size: 54, weight: 700, family: 'mono', color: GOLD, align: 'center' });
  // curve
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const x = -0.3 + (3.7 * i) / 120; const [px, py] = plotXY(x, f(x));
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.lineWidth = 7; ctx.strokeStyle = '#fff'; ctx.stroke();
  const x0 = 0.9;
  const hk = clamp(env.cue('num-intro', 'tiny') / 1.2);
  const h = ph.local < 0.2 ? 1.5 : lerp(1.5, 0.05, easeInOut(hk < 0 ? 0 : hk));
  const hShow = env.cue('num-intro', 'tiny') < 0 ? lerp(1.5, 1.0, clamp(ph.local / 3)) : h;
  const x1 = x0 + hShow;
  const slope = (f(x1) - f(x0)) / hShow;
  // true tangent
  const ext = 1.2;
  let a = plotXY(x0 - ext, f(x0) - df(x0) * ext), b = plotXY(x0 + ext, f(x0) + df(x0) * ext);
  ctx.setLineDash([14, 12]); ctx.lineWidth = 4; ctx.strokeStyle = '#5CF2C9';
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]);
  // secant
  a = plotXY(x0 - 0.9, f(x0) - slope * 0.9); b = plotXY(x1 + 0.9, f(x1) + slope * 0.9);
  glow(ctx, GOLD, 18, () => { ctx.lineWidth = 7; ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); });
  [x0, x1].forEach((x) => { const [px, py] = plotXY(x, f(x)); ctx.beginPath(); ctx.arc(px, py, 14, 0, TAU); ctx.fillStyle = MAG; ctx.fill(); });
  text(ctx, 'h = ' + hShow.toFixed(2), PX + 80, PY + 160, { size: 46, weight: 800, family: 'mono', color: MAG });
  text(ctx, 'slope ≈ ' + slope.toFixed(3), PX + 80, PY + 215, { size: 42, weight: 700, family: 'mono', color: GOLD });
  text(ctx, 'true  = ' + df(x0).toFixed(3), PX + 80, PY + 266, { size: 42, weight: 700, family: 'mono', color: '#5CF2C9' });
}

function drawNumWobble(ctx, t, env) {
  const ph = env.phase('num-wobble');
  panel(ctx, GOLD);
  text(ctx, 'ERROR  vs  STEP SIZE h', W / 2, PY + 70, { size: 40, weight: 800, family: 'mono', color: GOLD, align: 'center', letterSpacing: 3 });
  const X0 = PX + 90, X1 = PX + PW - 60, Y0 = PY + 130, Y1 = PY + 410;
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X0, Y1); ctx.lineTo(X1, Y1); ctx.stroke();
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const lh = -1 - (15 * i) / 80; // log10 h from -1 to -16
    const h = Math.pow(10, lh);
    let err = 0.8 * h + 1e-16 / h;
    let ly = Math.log10(err);
    if (lh < -9) ly += Math.sin(i * 12.9898) * 0.35 * clamp((-9 - lh) / 4);
    pts.push([X0 + (i / 80) * (X1 - X0), Y0 + ((ly - 0.2) / (-16 - 0.2)) * (Y1 - Y0)]);
  }
  const prog = clamp(ph.local / Math.max(2, ph.dur * 0.55));
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  const n = Math.floor(prog * 80);
  for (let i = 1; i <= n; i++) {
    ctx.strokeStyle = i < 36 ? GOLD : (i < 52 ? '#fff' : MAG);
    ctx.beginPath(); ctx.moveTo(...pts[i - 1]); ctx.lineTo(...pts[i]); ctx.stroke();
  }
  if (n > 0) { ctx.beginPath(); ctx.arc(...pts[n], 15, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
  text(ctx, 'h too big', X0 + 20, Y0 + 20, { size: 38, weight: 700, color: GOLD, baseline: 'top' });
  text(ctx, 'rounding noise', X1, Y0 + 20, { size: 38, weight: 700, color: MAG, align: 'right', baseline: 'top' });
  // evaluation counter
  const c = clamp(env.cue('num-wobble', 'parameter') / 1.0);
  const evals = Math.round(lerp(0, 1000001, easeOut(c)));
  rr(ctx, PX + 40, PY + 470, PW - 80, 150, 20);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  text(ctx, '1,000,000 parameters', PX + 70, PY + 525, { size: 40, weight: 700, family: 'mono', color: '#fff' });
  text(ctx, (c > 0 ? evals.toLocaleString('en-US') : '—') + ' evaluations', PX + 70, PY + 590, { size: 46, weight: 800, family: 'mono', color: GOLD });
}

function drawNumScore(ctx, t, env) {
  panel(ctx, GOLD);
  text(ctx, 'ASKING FOR THE SAME SLOPE…', W / 2, PY + 90, { size: 40, weight: 800, family: 'mono', color: GOLD, align: 'center', letterSpacing: 2 });
  const vals = [-0.141, -0.139, 0, -0.1427, -0.1338];
  const r = rng(7);
  for (let i = 0; i < 5; i++) {
    const wob = Math.floor(t * 8 + i * 3);
    const rr2 = rng(wob * 31 + i);
    const v = vals[i] + (rr2() - 0.5) * 0.006;
    const y = PY + 210 + i * 80;
    text(ctx, 'h = 1e-' + (4 + i * 3), PX + 90, y, { size: 44, weight: 700, family: 'mono', color: 'rgba(255,255,255,0.7)' });
    text(ctx, (i === 2 ? '0.000000' : v.toFixed(6)), PX + PW - 90, y, { size: 52, weight: 800, family: 'mono', color: i === 2 ? MAG : '#fff', align: 'right' });
  }
  void r;
  text(ctx, 'five answers, none agree', W / 2, PY + 620, { size: 42, weight: 700, color: GOLD, align: 'center' });
}

// ---------- contestant 2 ----------
function drawFigure(ctx, x, y, scaleX, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, -150, 46, 0, TAU); ctx.fillStyle = '#ffd9a0'; ctx.fill();
  rr(ctx, -70 * scaleX, -95, 140 * scaleX, 250, 40);
  ctx.fillStyle = col; ctx.fill();
  ctx.restore();
}

function drawSymIntro(ctx, t, env) {
  panel(ctx, MAG);
  const p = easeOut(clamp(since(env, 'sym-intro') / 0.6));
  drawFigure(ctx, PX + 170, PY + 340, 1, '#3a1f5e');
  text(ctx, 'f(x) = sin(x²)·eˣ', PX + 300, PY + 180, { size: 52, weight: 800, family: 'mono', color: '#fff', alpha: p });
  const k = clamp(env.cue('sym-intro', 'exact') / 0.5);
  const a2 = clamp(since(env, 'sym-intro') / 2.2 - 0.3);
  text(ctx, 'rewrite the formula ↓', PX + 300, PY + 262, { size: 38, weight: 700, color: MAG, alpha: a2 });
  text(ctx, "f′(x) = 2x·cos(x²)·eˣ", PX + 300, PY + 340, { size: 46, weight: 800, family: 'mono', color: GOLD, alpha: a2 });
  text(ctx, '        + sin(x²)·eˣ', PX + 300, PY + 400, { size: 46, weight: 800, family: 'mono', color: GOLD, alpha: a2 });
  if (k > 0) {
    ctx.save(); ctx.translate(PX + PW - 140, PY + 540); ctx.rotate(-0.15);
    ctx.globalAlpha = easeOutBack(k);
    rr(ctx, -120, -50, 240, 100, 12); ctx.lineWidth = 8; ctx.strokeStyle = '#5CF2C9'; ctx.stroke();
    text(ctx, 'EXACT', 0, 4, { size: 64, weight: 800, color: '#5CF2C9', align: 'center', baseline: 'middle' });
    ctx.restore();
  }
}

function drawBlowup(ctx, t, env, grow) {
  panel(ctx, MAG);
  const rows = 6;
  const rowH = 62;
  for (let r = 0; r < rows; r++) {
    const n = 1 << r;
    const vis = clamp(grow * rows - r);
    if (vis <= 0) continue;
    const total = 780;
    const cw = total / 32;
    const cnt = n;
    const w = (total / cnt) - 4;
    const y = PY + 90 + r * rowH;
    for (let i = 0; i < cnt; i++) {
      const a = clamp(vis * cnt - i);
      if (a <= 0) continue;
      rr(ctx, PX + 80 + i * (total / cnt), y, Math.max(6, w), 44, 8);
      ctx.fillStyle = i % 2 ? MAG : GOLD; ctx.globalAlpha = a; ctx.fill(); ctx.globalAlpha = 1;
    }
    void cw;
    text(ctx, String(n), PX + 40, y + 36, { size: 36, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: vis });
  }
  const terms = Math.pow(2, Math.floor(clamp(grow) * 5.99));
  text(ctx, 'terms in the derivative', W / 2, PY + 540, { size: 38, weight: 700, color: 'rgba(255,255,255,0.75)', align: 'center' });
  text(ctx, String(terms) + ' …', W / 2, PY + 615, { size: 76, weight: 800, family: 'mono', color: MAG, align: 'center' });
}

function drawSymScore(ctx, t, env) {
  drawBlowup(ctx, t, env, 1);
  const p = easeOutBack(clamp(since(env, 'sym-score') / 0.6));
  ctx.save(); ctx.translate(W / 2, PY + 320); ctx.rotate(-0.1);
  ctx.globalAlpha = p;
  rr(ctx, -330, -60, 660, 120, 14); ctx.fillStyle = 'rgba(10,2,32,0.9)'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = MAG; ctx.stroke();
  text(ctx, 'EXACT · NOT WEARABLE', 0, 4, { size: 54, weight: 800, color: '#fff', align: 'center', baseline: 'middle' });
  ctx.restore();
}

// ---------- contestant 3 ----------
const NODES = {
  x: { p: [PX + 120, PY + 190], v: 2, g: 12 }, w: { p: [PX + 120, PY + 380], v: 3, g: 8 }, b: { p: [PX + 120, PY + 570], v: 1, g: 4 },
  a: { p: [PX + 340, PY + 285], v: 6, g: 4, op: '×' }, z: { p: [PX + 560, PY + 430], v: 7, g: 4, op: '+' },
  e: { p: [PX + 740, PY + 430], v: 2, g: 4, op: '−5' }, L: { p: [PX + 870, PY + 250], v: 4, g: 1, op: '²' },
};
const EDGES = [['x', 'a'], ['w', 'a'], ['a', 'z'], ['b', 'z'], ['z', 'e'], ['e', 'L']];
const FORWARD_ORDER = { x: 0, w: 0, b: 0, a: 1, z: 2, e: 3, L: 4 };
const BACK_ORDER = { L: 0, e: 1, z: 2, a: 3, b: 3, w: 4, x: 4 };

function drawGraph(ctx, t, env, { fwd, back, dual = null, scale = 1 }) {
  // edges
  EDGES.forEach(([u, v]) => {
    const [x1, y1] = NODES[u].p, [x2, y2] = NODES[v].p;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const fu = clamp(fwd - FORWARD_ORDER[u] - 0.0);
    if (fu > 0) {
      const pr = clamp(fu);
      ctx.strokeStyle = '#5CD6FF'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(lerp(x1, x2, pr), lerp(y1, y2, pr)); ctx.stroke();
    }
    const bk = clamp(back - BACK_ORDER[v]);
    if (bk > 0) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 8;
      glow(ctx, GOLD, 16, () => { ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(lerp(x2, x1, bk), lerp(y2, y1, bk)); ctx.stroke(); });
    }
  });
  Object.entries(NODES).forEach(([name, n]) => {
    const [x, y] = n.p;
    const fOn = fwd > FORWARD_ORDER[name];
    const bOn = back > BACK_ORDER[name] + 0.5;
    ctx.beginPath(); ctx.arc(x, y, 50, 0, TAU);
    ctx.fillStyle = '#16063a'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = bOn ? GOLD : (fOn ? '#5CD6FF' : 'rgba(255,255,255,0.35)'); ctx.stroke();
    text(ctx, name === 'L' ? 'L' : name, x - 0, y - 20, { size: 34, weight: 800, color: 'rgba(255,255,255,0.8)', align: 'center', baseline: 'middle' });
    if (fOn && !dual) text(ctx, String(n.v), x, y + 18, { size: 44, weight: 800, family: 'mono', color: '#5CD6FF', align: 'center', baseline: 'middle' });
    if (dual && fOn) text(ctx, dual[name], x, y + 18, { size: 34, weight: 800, family: 'mono', color: '#5CD6FF', align: 'center', baseline: 'middle' });
    if (bOn && !dual) text(ctx, '∂=' + n.g, x, y + 82, { size: 38, weight: 800, family: 'mono', color: GOLD, align: 'center', baseline: 'middle' });
  });
}

function drawAdIntro(ctx, t, env) {
  panel(ctx, '#5CF2C9');
  text(ctx, 'L = (w·x + b − 5)²', W / 2, PY + 70, { size: 46, weight: 800, family: 'mono', color: '#fff', align: 'center' });
  const fwd = clamp(since(env, 'ad-intro') / env.phase('ad-intro').dur) * 5.2;
  drawGraph(ctx, t, env, { fwd, back: 0 });
  text(ctx, 'FORWARD · record the graph', W / 2, PY + 640, { size: 36, weight: 800, family: 'mono', color: '#5CD6FF', align: 'center', letterSpacing: 2 });
}

function drawAdGraph(ctx, t, env) {
  panel(ctx, '#5CF2C9');
  text(ctx, 'BACKWARD · chain rule, one sweep', W / 2, PY + 70, { size: 38, weight: 800, family: 'mono', color: GOLD, align: 'center', letterSpacing: 2 });
  const cue = env.cue('ad-graph', 'backwards');
  const back = cue < 0 ? 0 : cue / 0.65;
  drawGraph(ctx, t, env, { fwd: 9, back });
  const doneK = clamp(env.cue('ad-graph', 'exact') / 0.5);
  if (doneK > 0) text(ctx, '∂L/∂w = 8   ∂L/∂x = 12   ∂L/∂b = 4', W / 2, PY + 625, { size: 38, weight: 800, family: 'mono', color: '#5CF2C9', align: 'center', alpha: doneK });
}

function drawAdCost(ctx, t, env) {
  panel(ctx, '#5CF2C9');
  const k = clamp(since(env, 'ad-cost') / 1.2);
  const rows = [
    ['one forward pass', 1, '#5CD6FF', 'F'],
    ['all gradients, reverse mode', 3, GOLD, 'B'],
    ['numerical, N parameters', 9, MAG, 'F'],
  ];
  rows.forEach(([name, n, col, ch], i) => {
    const y = PY + 90 + i * 190;
    text(ctx, name, PX + 50, y, { size: 38, weight: 700, color: '#fff' });
    for (let j = 0; j < n; j++) {
      const a = clamp(k * (n + 1) - j);
      if (a <= 0) continue;
      const x = PX + 50 + j * 94;
      rr(ctx, x, y + 24, 84, 84, 14); ctx.fillStyle = col; ctx.globalAlpha = a; ctx.fill(); ctx.globalAlpha = 1;
      text(ctx, ch, x + 42, y + 68, { size: 44, weight: 800, color: '#14052e', align: 'center', baseline: 'middle', alpha: a });
    }
    if (i === 1) text(ctx, '≈ 2–3×', PX + PW - 50, y + 80, { size: 54, weight: 800, family: 'mono', color: GOLD, align: 'right', alpha: k });
    if (i === 2) text(ctx, '× N + 1 …', PX + PW - 50, y + 80, { size: 48, weight: 800, family: 'mono', color: MAG, align: 'right', alpha: k });
  });
}

function confetti(ctx, t, env) {
  const s = since(env, 'ad-score');
  if (s < 0) return;
  const r = rng(11);
  const cols = [GOLD, MAG, VIO, '#5CF2C9', '#fff'];
  for (let i = 0; i < 90; i++) {
    const x0 = r() * W, sp = 160 + r() * 280, ph = r() * 6, col = cols[i % 5], sz = 10 + r() * 14;
    const y = -40 + ((s * sp + r() * 600) % 1250) * 1;
    const x = x0 + Math.sin(s * 3 + ph) * 40;
    ctx.save(); ctx.translate(x, y); ctx.rotate(s * 4 + ph);
    ctx.fillStyle = col; ctx.fillRect(-sz / 2, -sz / 4, sz, sz / 2); ctx.restore();
  }
}

function drawAdScore(ctx, t, env) {
  panel(ctx, '#5CF2C9');
  text(ctx, 'L = (w·x + b − 5)²', W / 2, PY + 70, { size: 44, weight: 800, family: 'mono', color: '#fff', align: 'center' });
  drawGraph(ctx, t, env, { fwd: 9, back: 9 });
  text(ctx, 'EXACT · ONE SWEEP', W / 2, PY + 635, { size: 46, weight: 800, family: 'mono', color: '#5CF2C9', align: 'center', letterSpacing: 3 });
  confetti(ctx, t, env);
}

function drawFwd(ctx, t, env) {
  panel(ctx, '#5CD6FF');
  const ph = env.phase('fwd');
  text(ctx, '(value, tangent)  seed: dw = 1', W / 2, PY + 66, { size: 36, weight: 800, family: 'mono', color: '#5CD6FF', align: 'center' });
  const dual = { x: '2,0', w: '3,1', b: '1,0', a: '6,2', z: '7,2', e: '2,2', L: '4,8' };
  const fwd = clamp(ph.local / 3.5) * 5.2;
  ctx.save(); ctx.translate(0, -60); ctx.scale(1, 1);
  drawGraph(ctx, t, env, { fwd, back: 0, dual });
  ctx.restore();
  const c = clamp(env.cue('fwd', 'sweep') / 0.5);
  [['seed w', '8'], ['seed x', '12'], ['seed b', '4']].forEach(([s, v], i) => {
    const a = clamp(c * 1.5 - i * 0.4);
    const y = PY + 520 + i * 52;
    text(ctx, s + '  →  one sweep  →  ∂L = ' + v, PX + 70, y, { size: 36, weight: 700, family: 'mono', color: '#fff', alpha: a });
  });
}

function drawLock(ctx, t, env) {
  const ph = env.phase('lock');
  const items = [['5', 'GUESSES', GOLD, 'numerical'], ['6', 'SWELLS', MAG, 'symbolic'], ['10', 'RECORDS + REPLAYS', '#5CF2C9', 'autodiff']];
  const keys = ['guesses', 'swells', 'records'];
  items.forEach(([n, w, col], i) => {
    const k = easeOutBack(clamp(env.cue('lock', keys[i]) / 0.5));
    const x = 270 + i * 270;
    ctx.save(); ctx.translate(x, 760); ctx.scale(k, k);
    rr(ctx, -115, -170, 230, 340, 22);
    ctx.fillStyle = CREAM; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.stroke();
    text(ctx, n, 0, -40, { size: i === 2 ? 150 : 190, weight: 800, color: i === 2 ? '#d4146a' : '#2b0a55', align: 'center', baseline: 'middle' });
    text(ctx, w, 0, 100, { size: 30, weight: 800, color: '#2b0a55', align: 'center', baseline: 'middle', letterSpacing: 1, maxWidth: 210 });
    ctx.restore();
  });
  void ph;
}

function drawHook(ctx, t, env) {
  const p = easeOutBack(clamp(since(env, 'hook') / 0.5));
  const names = [['1', 'NUMERICAL', GOLD], ['2', 'SYMBOLIC', MAG], ['3', 'AUTODIFF', '#5CF2C9']];
  names.forEach(([n, nm, col], i) => {
    const k = easeOutBack(clamp((since(env, 'hook') - 0.2 - i * 0.45) / 0.45));
    ctx.save(); ctx.translate(540, 560 + i * 170); ctx.scale(k, k);
    rr(ctx, -380, -70, 760, 140, 24); ctx.fillStyle = 'rgba(14,4,40,0.88)'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
    text(ctx, '№' + n, -320, 0, { size: 70, weight: 800, color: col, baseline: 'middle' });
    text(ctx, nm, -170, 0, { size: 62, weight: 800, color: '#fff', baseline: 'middle', letterSpacing: 3 });
    ctx.restore();
  });
  glow(ctx, GOLD, 30, () => text(ctx, 'GET THE GRADIENT', W / 2, 1060, { size: 70, weight: 800, color: GOLD, align: 'center', alpha: p }));
}

const SHOTS = {
  hook: drawHook, 'num-intro': drawNumIntro, 'num-wobble': drawNumWobble, 'num-score': drawNumScore,
  'sym-intro': drawSymIntro, 'sym-blowup': (c, t, e) => drawBlowup(c, t, e, clamp(e.cue('sym-blowup', 'swell') / 3.5 + 0.1)),
  'sym-score': drawSymScore, 'ad-intro': drawAdIntro, 'ad-graph': drawAdGraph, 'ad-cost': drawAdCost, 'ad-score': drawAdScore,
  fwd: drawFwd, lock: drawLock,
};

export default defineVideo({
  id: 66,
  backdrop: false,
  draw(ctx, t, env) {
    drawStage(ctx, t, env);
    drawJudges(ctx, t, env);
    drawMeter(ctx, t, env);
    (SHOTS[env.key] || drawLock)(ctx, t, env);
    lowerThird(ctx, env);
    // keep the caption band dark
    const fade = ctx.createLinearGradient(0, 1150, 0, 1215);
    fade.addColorStop(0, 'rgba(4,1,16,0)'); fade.addColorStop(1, 'rgba(4,1,16,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 1150, W, 770);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.55 + clamp(ph.local / 0.25) * 0.45, { kind: 'flash', colour: GOLD });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
