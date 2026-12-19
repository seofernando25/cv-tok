// Q60 · "Pressure adds at forks" — format: plumbing-blueprint. White-on-blue drafting, valves, flowing dashes, gauges, summing junction.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, grain, vignette, rr, text, label,
} from '../lib/kit.js';

const CX = W / 2;
const LINE = '#EAF2FF', WATER = '#5CE1FF', PRESS = '#FFC23D', BGD = '#0A2C78';

const NODES = {
  v1: { x: 540, y: 330, w: 340, h: 120, name: 'v1', val: '2' },
  v2: { x: 280, y: 650, w: 300, h: 120, name: 'v2', val: '4' },
  v3: { x: 800, y: 650, w: 300, h: 120, name: 'v3', val: '6' },
  L: { x: 540, y: 960, w: 340, h: 120, name: 'L', val: '10' },
};
const PIPES = {
  p12: [[450, 390], [450, 470], [280, 470], [280, 590]],
  p13: [[630, 390], [630, 470], [800, 470], [800, 590]],
  p24: [[280, 710], [280, 800], [450, 800], [450, 900]],
  p34: [[800, 710], [800, 800], [630, 800], [630, 900]],
};
const VALVE = { p12: [280, 530], p13: [800, 530], p24: [365, 800], p34: [715, 800] };

function blueprint(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0E3A94'); g.addColorStop(0.7, '#082A74'); g.addColorStop(1, '#050F2C');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 36) { ctx.strokeStyle = x % 180 === 0 ? 'rgba(200,225,255,0.20)' : 'rgba(200,225,255,0.07)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1180); ctx.stroke(); }
  for (let y = 0; y <= 1180; y += 36) { ctx.strokeStyle = y % 180 === 0 ? 'rgba(200,225,255,0.20)' : 'rgba(200,225,255,0.07)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // sheet border
  ctx.strokeStyle = 'rgba(234,242,255,0.55)'; ctx.lineWidth = 3; ctx.strokeRect(36, 110, W - 72, 1100 - 0);
}

function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function polyPartial(ctx, pts, p, reverse = false) {
  const P = reverse ? pts.slice().reverse() : pts;
  const total = polyLen(P) * clamp(p);
  ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
  let acc = 0;
  for (let i = 1; i < P.length; i++) {
    const seg = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (acc + seg <= total) { ctx.lineTo(P[i][0], P[i][1]); acc += seg; }
    else { const k = (total - acc) / seg; ctx.lineTo(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k); break; }
  }
}

/** Hollow pipe with optional fill (0..1) in a colour, flowing down (forward) or up (backward). */
function pipe(ctx, t, pts, { fill = 0, col = WATER, up = false, draw = 1 } = {}) {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  polyPartial(ctx, pts, draw); ctx.lineWidth = 38; ctx.strokeStyle = LINE; ctx.stroke();
  polyPartial(ctx, pts, draw); ctx.lineWidth = 30; ctx.strokeStyle = '#0B2F80'; ctx.stroke();
  if (fill > 0) {
    polyPartial(ctx, pts, fill, up); ctx.lineWidth = 22; ctx.strokeStyle = col; ctx.globalAlpha = 0.9;
    glow(ctx, col, 16, () => ctx.stroke());
    ctx.globalAlpha = 1;
    polyPartial(ctx, pts, fill, up); ctx.lineWidth = 8; ctx.strokeStyle = '#FFFFFF'; ctx.setLineDash([16, 26]); ctx.lineDashOffset = (up ? 1 : -1) * t * 90; ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

function tank(ctx, n, { value = null, adj = null, pv = 1, pa = 1, hot = 0 } = {}) {
  const x = n.x - n.w / 2, y = n.y - n.h / 2;
  rr(ctx, x, y, n.w, n.h, 18);
  ctx.fillStyle = hot ? 'rgba(255,194,61,0.18)' : 'rgba(10,44,120,0.95)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = hot ? PRESS : LINE; ctx.stroke();
  // corner ticks
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(234,242,255,0.5)';
  ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.moveTo(x, y - 14); ctx.lineTo(x, y + 14); ctx.stroke();
  text(ctx, n.name, x + 20, y + 44, { size: 38, weight: 800, family: 'mono', color: '#9CC4FF' });
  if (value != null) text(ctx, `= ${value}`, x + n.w - 20, y + 48, { size: 46, weight: 800, family: 'mono', color: WATER, align: 'right', alpha: pv });
  if (adj != null) text(ctx, `adj ${adj}`, x + n.w - 20, y + 98, { size: 40, weight: 800, family: 'mono', color: PRESS, align: 'right', alpha: pa });
}

function valve(ctx, t, [x, y], coef, p, side, spin = 0) {
  if (p <= 0) return;
  const k = easeOutBack(clamp(p));
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fillStyle = '#0B2F80'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = PRESS; ctx.stroke();
  ctx.rotate(spin);
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.moveTo(0, -26); ctx.lineTo(0, 26); ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();
  const al = side === 'l' ? 'right' : side === 'r' ? 'left' : 'center';
  const lx = side === 'l' ? x - 52 : side === 'r' ? x + 52 : x;
  const ly = side === 'b' ? y - 38 : y + 14;
  rr(ctx, side === 'l' ? lx - 150 : side === 'r' ? lx - 6 : lx - 78, ly - 46, 156, 64, 14);
  ctx.save(); ctx.globalAlpha = clamp(p); ctx.fillStyle = 'rgba(5,15,44,0.85)'; ctx.fill();
  text(ctx, coef, side === 'l' ? lx - 12 : side === 'r' ? lx + 70 : lx, ly, { size: 46, weight: 800, family: 'mono', color: PRESS, align: side === 'r' ? 'center' : side === 'l' ? 'center' : 'center' });
  ctx.restore();
  void al;
}

function gauge(ctx, x, y, r, val, max, p, col = PRESS, caption = '') {
  if (p <= 0) return;
  ctx.save(); ctx.translate(x, y); const k = easeOutBack(clamp(p)); ctx.scale(k, k);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#071B52'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = LINE; ctx.stroke();
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.8 + 1.4 * i / 10); ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r - 10), Math.sin(a) * (r - 10)); ctx.lineTo(Math.cos(a) * (r - (i % 5 ? 18 : 28)), Math.sin(a) * (r - (i % 5 ? 18 : 28))); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(234,242,255,0.8)'; ctx.stroke(); }
  const a = Math.PI * (0.8 + 1.4 * clamp(val / max));
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r - 22), Math.sin(a) * (r - 22)); ctx.lineWidth = 7; ctx.strokeStyle = col; ctx.lineCap = 'round'; glow(ctx, col, 14, () => ctx.stroke());
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fillStyle = col; ctx.fill();
  text(ctx, String(Math.round(val * 10) / 10), 0, r * 0.62, { size: r * 0.5, weight: 900, family: 'mono', color: col, align: 'center' });
  if (caption) text(ctx, caption, 0, r + 44, { size: 36, weight: 800, family: 'mono', color: LINE, align: 'center' });
  ctx.restore();
}

function titleBlock(ctx, env) {
  rr(ctx, 36, 1100, 520, 110, 0);
  ctx.fillStyle = 'rgba(5,15,44,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(234,242,255,0.55)'; ctx.stroke();
  label(ctx, 'DWG 60 · BACKPROP LOOP', 56, 1148, { size: 28, color: '#9CC4FF', spacing: 3 });
  const sp = env.speaker === 'PLUMBER' ? 'PLUMBER' : 'APPRENTICE';
  text(ctx, sp, 56, 1192, { size: 40, weight: 900, family: 'mono', color: sp === 'PLUMBER' ? PRESS : WATER });
}

export default defineVideo({
  id: 60,
  backdrop: false,
  draw(ctx, t, env) {
    blueprint(ctx, t);
    const key = env.key;
    const L = env.phase(key).local;
    const R = (k) => env.reached(k);
    const c = (k, w) => env.cue(k, w);
    let drawP = 1;
    const S = { p12: 0, p13: 0, p24: 0, p34: 0 };      // forward fill
    const B = { p12: 0, p13: 0, p24: 0, p34: 0 };      // backward fill
    const val = { v1: 0, v2: 0, v3: 0, L: 0 };
    let adj = { v1: 0, v2: 0, v3: 0, L: 0 };
    let coef = { p12: 0, p13: 0, p24: 0, p34: 0 };
    const fwdDone = R('valves');
    if (key === 'hook') {
      drawP = easeOut(clamp(L / 1.2));
      const f = clamp((L - 0.6) / 1.4), b = clamp((L - 2.0) / 1.6);
      Object.keys(S).forEach((k) => { S[k] = f; B[k] = b; });
      val.v1 = 1; val.v2 = f > 0.6 ? 1 : 0; val.v3 = val.v2; val.L = f > 0.95 ? 1 : 0;
      adj = { v1: b > 0.9 ? 1 : 0, v2: b > 0.5 ? 1 : 0, v3: b > 0.5 ? 1 : 0, L: b > 0 ? 1 : 0 };
    } else if (key === 'forward') {
      val.v1 = c(key, 'two') > 0 ? 1 : 0;
      S.p12 = clamp(c(key, 'square') / 1.0); S.p13 = clamp(c(key, 'triple') / 1.0);
      val.v2 = c(key, 'four') > 0 ? 1 : 0; val.v3 = c(key, 'six') > 0 ? 1 : 0;
      S.p24 = S.p34 = clamp(c(key, 'add') / 1.0); val.L = c(key, 'ten') > 0 ? 1 : 0;
    } else if (fwdDone) {
      Object.keys(S).forEach((k) => { S[k] = 1; });
      val.v1 = val.v2 = val.v3 = val.L = 1;
    }
    if (key === 'valves') {
      coef.p24 = coef.p34 = clamp(c(key, 'coefficient') / 0.4);
      coef.p12 = clamp(c(key, 'squaring') / 0.4); coef.p13 = clamp(c(key, 'tripling') / 0.4);
    } else if (R('back')) { coef = { p12: 1, p13: 1, p24: 1, p34: 1 }; }
    if (key === 'back') {
      adj.L = c(key, 'pressure') > 0 ? 1 : 0;
      B.p24 = B.p34 = clamp(c(key, 'push') / 1.4);
      adj.v2 = adj.v3 = c(key, 'multiplied') > 0 ? 1 : 0;
    } else if (R('ask')) {
      adj.L = adj.v2 = adj.v3 = 1; B.p24 = B.p34 = 1;
    }
    if (key === 'ask') { B.p12 = clamp((L - 0.7) / 1.4); B.p13 = B.p12; }
    if (R('fork')) { B.p12 = B.p13 = 1; }
    if (R('fork')) adj.v1 = c('fork', 'seven') > 0 || R('rule') ? 7 : 0;

    // pipes
    Object.keys(PIPES).forEach((k) => {
      const backward = B[k] > 0;
      pipe(ctx, t, PIPES[k], { fill: backward ? B[k] : S[k], col: backward ? PRESS : WATER, up: backward, draw: drawP });
    });
    // valves
    const spin = key === 'back' || key === 'ask' || key === 'fork' ? t * 1.2 : 0;
    valve(ctx, t, VALVE.p12, '×4', coef.p12, 'l', spin);
    valve(ctx, t, VALVE.p13, '×3', coef.p13, 'r', spin);
    valve(ctx, t, VALVE.p24, '×1', coef.p24, 'b', spin);
    valve(ctx, t, VALVE.p34, '×1', coef.p34, 'b', spin);
    // tanks
    const vtxt = { v1: '2', v2: '4', v3: '6', L: '10' };
    Object.keys(NODES).forEach((k) => {
      const hot = (key === 'ask' && k === 'v1') || (key === 'fork' && k === 'v1');
      tank(ctx, NODES[k], { value: val[k] ? vtxt[k] : null, adj: adj[k] ? adj[k] : null, pv: 1, pa: 1, hot });
    });
    // L pressure gauge at source
    if (adj.L) gauge(ctx, 900, 960, 80, 1, 8, 1, PRESS, '');
    if (key === 'valves' || key === 'forward') void 0;

    if (key === 'ask') {
      const q = easeOutBack(clamp(L / 0.5));
      ctx.save(); ctx.translate(900, 330); ctx.scale(q, q);
      ctx.beginPath(); ctx.arc(0, 0, 80, 0, 7); ctx.fillStyle = '#071B52'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = PRESS; ctx.stroke();
      text(ctx, '?', 0, 30, { size: 100, weight: 900, color: PRESS, align: 'center' });
      ctx.restore();
      const a = clamp((L - 1.0) / 0.5);
      text(ctx, '1×4', 215, 440, { size: 46, weight: 800, family: 'mono', color: PRESS, align: 'center', alpha: a });
      text(ctx, '1×3', 870, 440, { size: 46, weight: 800, family: 'mono', color: PRESS, align: 'center', alpha: a });
    }
    if (key === 'fork' || key === 'rule' || key === 'order') {
      const m = key === 'fork' ? easeInOut(clamp(c('fork', 'adds') / 0.9)) : 1;
      const chip = (n, from, col) => {
        const px = lerp(from[0], 900, m), py = lerp(from[1], 330, m) - Math.sin(m * Math.PI) * 80;
        if (m >= 1) return;
        rr(ctx, px - 40, py - 34, 80, 68, 18); ctx.fillStyle = col; ctx.fill();
        text(ctx, String(n), px, py + 18, { size: 54, weight: 900, family: 'mono', color: '#0A1B4D', align: 'center' });
      };
      const showChips = c('fork', 'four') > -0.5 || key !== 'fork';
      if (key === 'fork' && showChips) { chip(4, [450, 430], PRESS); chip(3, [630, 430], PRESS); }
      const g1 = key === 'fork' ? easeOut(clamp((c('fork', 'seven') + 0.1) / 0.4)) : 1;
      if (m >= 1 || c('fork', 'seven') > 0) gauge(ctx, 900, 330, 90, 7, 8, g1, PRESS, 'sum = 7');
    }
    if (key === 'rule') {
      const a = easeOut(clamp(L / 0.6));
      ctx.save(); ctx.globalAlpha = a;
      rr(ctx, 64, 120, W - 128, 430, 24); ctx.fillStyle = 'rgba(5,15,44,0.94)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = PRESS; ctx.stroke();
      label(ctx, 'THE RULE', 100, 180, { size: 32, color: '#9CC4FF', spacing: 6 });
      text(ctx, 'adj(i) = Σ adj(j) × valve', 100, 290, { size: 52, weight: 800, family: 'mono', color: LINE });
      text(ctx, 'j = every child of i', 100, 360, { size: 40, weight: 700, family: 'mono', color: '#9CC4FF' });
      text(ctx, '7 = 1×4 + 1×3', 100, 470, { size: 74, weight: 900, family: 'mono', color: PRESS, alpha: clamp((c('rule', 'valve') + 0.5) / 0.6) });
      ctx.restore();
    }
    if (key === 'order') {
      [['v1', 3], ['v2', 2], ['v3', 2], ['L', 1]].forEach(([k, n], i) => {
        const nd = NODES[k];
        const p = easeOutBack(clamp((L - 0.5 - (n === 1 ? 0 : n === 2 ? 1.1 : 2.4)) / 0.4));
        if (p <= 0) return;
        ctx.save(); ctx.translate(nd.x - nd.w / 2 - 6, nd.y - nd.h / 2 - 6); ctx.scale(p, p);
        ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.fillStyle = PRESS; ctx.fill();
        text(ctx, String(n), 0, 17, { size: 52, weight: 900, family: 'mono', color: '#0A1B4D', align: 'center' });
        ctx.restore();
        void i;
      });
      label(ctx, 'children report before parents', CX, 200, { align: 'center', color: PRESS, size: 36, spacing: 3, alpha: clamp(L / 0.6) });
    }
    if (key === 'hook') {
      const a = clamp((L - 0.2) / 0.5);
      const back = L > 2;
      text(ctx, back ? 'PRESSURE COMES BACK' : 'WATER GOES IN', 72, 215, { size: 46, weight: 900, family: 'mono', color: back ? PRESS : WATER, alpha: a });
    }
    if (key === 'forward') label(ctx, 'FORWARD · VALUES FILL THE PIPES', 72, 205, { size: 32, color: WATER, spacing: 4 });
    if (key === 'valves') label(ctx, 'VALVE = LOCAL DERIVATIVE', 72, 205, { size: 32, color: PRESS, spacing: 4 });
    if (key === 'back') label(ctx, 'BACKWARD · PRESSURE PUMPED UP', 72, 205, { size: 32, color: PRESS, spacing: 4 });
    titleBlock(ctx, env);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.03);
  },
});
