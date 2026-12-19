// Q141 · "Your address means nothing" — format: neighbor-bias.
// Pastel suburbia at dusk, top-down. Every house is a patch; the 3x3 block is one window.
// Arrows between houses carry learned relative-position bias tags, the bias really gets
// added onto an attention logit bar, the (2M-1)^2 table appears as a 25-cell heatmap,
// and the ViT neighbor only knows absolute addresses. All motion keys off env cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  setFont, text, rr, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const CREAM = '#F2E3CC';
const AMBER = '#FFC23D';
const INK = '#241A2E';
const ROSE = '#FF8FA8';
const SKY = '#5CD6FF';
const VIOLET = '#8B7CF6';
const PANEL_BG = 'rgba(22,17,36,0.94)';

const COLS = [280, 540, 800];
const ROWS = [400, 660, 920];
const HS = 100; // house size
const QUERY = { x: 540, y: 920 };
const HOUSE_COLS = ['#F2B8C6', '#A8D5BA', '#F7C9A9', '#C9B8E8', '#F5E6A8', '#9FD8E8', '#E8B8A0', '#B8E0C8', '#F0C8E0'];

// deterministic scenery
const sceneryRng = rng(141);
const TREES = [];
for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 3; c++) {
    const n = sceneryRng() > 0.45 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      TREES.push({ x: COLS[c] + (sceneryRng() > 0.5 ? 1 : -1) * (62 + sceneryRng() * 26), y: ROWS[r] + (sceneryRng() - 0.5) * 90, r: 16 + sceneryRng() * 10 });
    }
  }
}
const STARS = Array.from({ length: 70 }, () => ({ x: sceneryRng() * W, y: sceneryRng() * 1000, s: 1 + sceneryRng() * 2, ph: sceneryRng() * TAU }));
const BIAS_VALS = [];
const biasRng = rng(141);
for (let r = 0; r < 5; r++) {
  BIAS_VALS.push([]);
  for (let c = 0; c < 5; c++) BIAS_VALS[r].push((biasRng() * 2 - 1) * 0.9);
}
BIAS_VALS[2][3] = 0.8; // the "1 right" bias, matching the map tag

// ── camera ──
const CAMS = {
  hook:    { z: 1.15, fx: 540, fy: 860, sx: 540, sy: 700 },
  map:     { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  offsets: { z: 1.05, fx: 540, fy: 720, sx: 540, sy: 720 },
  logit:   { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  table:   { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  vit:     { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  schemes: { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
  lock:    { z: 1.0,  fx: 540, fy: 960, sx: 540, sy: 960 },
};
function camAt(env) {
  const i = env.beatIndex;
  const cur = CAMS[env.current.key] || CAMS.map;
  const prev = i > 0 ? CAMS[env.beats[i - 1].key] || cur : cur;
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.7));
  return {
    z: lerp(prev.z, cur.z, k), fx: lerp(prev.fx, cur.fx, k), fy: lerp(prev.fy, cur.fy, k),
    sx: lerp(prev.sx, cur.sx, k), sy: lerp(prev.sy, cur.sy, k),
  };
}
function cam(ctx, c) {
  ctx.translate(c.sx, c.sy);
  ctx.scale(c.z, c.z);
  ctx.translate(-c.fx, -c.fy);
}

// ── helpers ──
function pill(ctx, str, cx, cy, o = {}) {
  const { size = 36, family = 'mono', weight = 700, bg = PANEL_BG, col = CREAM, stroke = null, alpha = 1, scale = 1, padX = 20, h = 50 } = o;
  if (alpha <= 0 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  setFont(ctx, { size, weight, family });
  const w = ctx.measureText(str).width + padX * 2;
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, 0, 2);
  ctx.restore();
}

function house(ctx, cx, cy, s, col, o = {}) {
  const { alpha = 1, bob = 0 } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  rr(ctx, cx - s / 2 + 6, cy - s / 2 + 8, s, s, 12);
  ctx.fill();
  rr(ctx, cx - s / 2, cy - s / 2, s, s, 12);
  ctx.fillStyle = col;
  ctx.fill();
  const r = s * 0.16;
  rr(ctx, cx - s / 2 + r, cy - s / 2 + r, s - 2 * r, s - 2 * r, 8);
  ctx.fillStyle = mix(col, '#000000', 0.18);
  ctx.fill();
  ctx.strokeStyle = mix(col, '#000000', 0.38);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - s / 2 + r, cy);
  ctx.lineTo(cx + s / 2 - r, cy);
  ctx.stroke();
  ctx.fillStyle = mix(col, '#000000', 0.5);
  rr(ctx, cx - s * 0.09, cy + s / 2 - s * 0.24, s * 0.18, s * 0.24, 3);
  ctx.fill();
  ctx.fillStyle = withAlpha('#FFD98A', 0.95);
  ctx.beginPath(); ctx.arc(cx - s * 0.24, cy - s * 0.24, s * 0.07, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.24, cy - s * 0.24, s * 0.07, 0, TAU); ctx.fill();
  ctx.restore();
}

function tree(ctx, x, y, r, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.arc(x + 4, y + 5, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7FB88A';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9FD8A8';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, TAU); ctx.fill();
  ctx.restore();
}

function arrowLine(ctx, x1, y1, x2, y2, p, col, w = 7, alpha = 1) {
  if (p <= 0 || alpha <= 0) return;
  const k = easeOut(clamp(p));
  const ex = lerp(x1, x2, k);
  const ey = lerp(y1, y2, k);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  if (k > 0.85) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const hl = 24 * clamp((k - 0.85) / 0.15);
    ctx.beginPath();
    ctx.moveTo(ex - Math.cos(a - 0.5) * hl, ey - Math.sin(a - 0.5) * hl);
    ctx.lineTo(ex, ey);
    ctx.lineTo(ex - Math.cos(a + 0.5) * hl, ey - Math.sin(a + 0.5) * hl);
    ctx.stroke();
  }
  ctx.restore();
}

function panelBox(ctx, x, y, w, h, alpha, stroke = withAlpha(CREAM, 0.25)) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 20);
  ctx.fillStyle = PANEL_BG;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// ── the map (world space) ──
function drawMap(ctx, t, env) {
  const cue = (k, w) => env.cue(k, w);
  const lockA = env.reached('lock') ? clamp(env.phase('lock').local / 0.4) : 0;
  const vitA = env.reached('vit') && !env.reached('schemes') ? 1 : 0;
  const dimForPanel = env.reached('table') && !env.reached('lock') ? 0.45 : 0;

  // streets
  ctx.save();
  ctx.globalAlpha *= 1 - dimForPanel * 0.5;
  [410, 670].forEach((x) => {
    ctx.fillStyle = 'rgba(242,227,204,0.07)';
    ctx.fillRect(x - 28, 300, 56, 740);
    ctx.strokeStyle = 'rgba(242,227,204,0.16)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, 1040); ctx.stroke();
    ctx.setLineDash([]);
  });
  [530, 790].forEach((y) => {
    ctx.fillStyle = 'rgba(242,227,204,0.07)';
    ctx.fillRect(170, y - 28, 740, 56);
    ctx.strokeStyle = 'rgba(242,227,204,0.16)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.moveTo(170, y); ctx.lineTo(910, y); ctx.stroke();
    ctx.setLineDash([]);
  });
  // streetlight pools
  [[410, 530], [670, 530], [410, 790], [670, 790]].forEach(([x, y]) => {
    const g = ctx.createRadialGradient(x, y, 10, x, y, 130);
    g.addColorStop(0, withAlpha('#FFD98A', 0.10));
    g.addColorStop(1, withAlpha('#FFD98A', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 130, y - 130, 260, 260);
  });
  ctx.restore();

  // window boundary + label (map beat onward)
  const winA = env.reached('map') ? clamp(cue('map', 'window') / 0.5 + 0.001) : 0;
  const boundA = clamp((env.reached('map') ? env.phase('map').local / 0.6 : 0)) * (1 - lockA);
  if (boundA > 0) {
    ctx.save();
    ctx.globalAlpha *= boundA;
    ctx.strokeStyle = withAlpha(CREAM, 0.55);
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -t * 30;
    rr(ctx, 170, 300, 740, 740, 24);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    text(ctx, 'ONE WINDOW · 3 x 3 PATCHES', 540, 270, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.85), align: 'center', alpha: boundA * clamp(winA * 4) });
  }

  // foreground road strip
  ctx.save();
  ctx.globalAlpha *= 1 - dimForPanel * 0.5;
  ctx.fillStyle = 'rgba(242,227,204,0.05)';
  ctx.fillRect(120, 1080, 840, 60);
  ctx.strokeStyle = 'rgba(242,227,204,0.14)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 16]);
  ctx.lineDashOffset = -t * 24;
  ctx.beginPath(); ctx.moveTo(120, 1110); ctx.lineTo(960, 1110); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  tree(ctx, 200, 1110, 20, 0.8 - dimForPanel * 0.4);
  tree(ctx, 880, 1110, 24, 0.8 - dimForPanel * 0.4);

  // trees + houses
  TREES.forEach((tr) => tree(ctx, tr.x, tr.y, tr.r, 1 - dimForPanel * 0.5));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const bob = Math.sin(t * 1.2 + r * 3 + c * 7) * 2.5;
      house(ctx, COLS[c], ROWS[r], HS, HOUSE_COLS[r * 3 + c], { bob, alpha: 1 - dimForPanel * 0.5 });
    }
  }

  // query house ring + label
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  ctx.save();
  ctx.strokeStyle = withAlpha(AMBER, 0.45 + 0.35 * pulse);
  ctx.lineWidth = 5;
  const q = 66 + pulse * 8 + lockA * 6;
  rr(ctx, QUERY.x - q, QUERY.y - q, q * 2, q * 2, 18);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'QUERY', QUERY.x, QUERY.y + 13, { size: 36, weight: 800, family: 'display', color: INK, align: 'center' });

  // hook: address pill gets crossed out, curiosity stubs toward neighbors
  if (env.is('hook')) {
    const pillA = 1 - clamp(env.phase('map').local / 0.4);
    const xA = clamp(cue('hook', 'address') / 0.35);
    pill(ctx, '#37', QUERY.x, 815, { alpha: pillA, stroke: withAlpha(CREAM, 0.6), col: CREAM });
    if (xA > 0) {
      ctx.save();
      ctx.globalAlpha *= pillA;
      ctx.strokeStyle = withAlpha('#FF4D6A', 0.95);
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lerp(500, 530, xA), lerp(795, 835, xA));
      ctx.lineTo(lerp(580, 550, xA), lerp(835, 795, xA));
      ctx.moveTo(lerp(580, 550, xA), lerp(795, 835, xA));
      ctx.lineTo(lerp(500, 530, xA), lerp(835, 795, xA));
      ctx.stroke();
      ctx.restore();
    }
    const stub = easeOut(clamp(cue('hook', 'neighbors') / 0.5));
    arrowLine(ctx, QUERY.x, QUERY.y - 66, QUERY.x, QUERY.y - 66 - 60 * stub, 1, withAlpha(AMBER, 0.8), 6, 0.9);
    arrowLine(ctx, QUERY.x + 66, QUERY.y, QUERY.x + 66 + 60 * stub, QUERY.y, 1, withAlpha(AMBER, 0.8), 6, 0.9);
  }

  // offset arrows + tags
  const offA = env.reached('offsets') ? 1 : 0;
  if (offA > 0) {
    const logitBeat = env.is('logit');
    const pRight = easeOut(clamp(cue('offsets', 'right') / 0.5));
    const p2up = easeOut(clamp(cue('offsets', 'two') / 0.5));
    const pRest = easeOut(clamp(cue('offsets', 'every') / 0.5));
    const tagP = (c) => easeOutBack(clamp((c - 0.12) / 0.35));
    const biasP = easeOut(clamp(cue('offsets', 'bias') / 0.4));
    const dim = logitBeat ? 0.3 : 1;
    const hi = logitBeat ? 1 : 0.85;
    const arrowCol = lockA > 0 ? AMBER : withAlpha(CREAM, 0.9);

    // 1 right (highlighted during logit)
    arrowLine(ctx, 590, 920, 750, 920, pRight, logitBeat || lockA > 0 ? AMBER : arrowCol, 8, hi);
    pill(ctx, '1 RIGHT', 670, 840, { alpha: tagP(cue('offsets', 'right')), scale: tagP(cue('offsets', 'right')), stroke: withAlpha(CREAM, 0.6) });
    pill(ctx, '+0.8', 670, 1000, { alpha: biasP * tagP(cue('offsets', 'bias')), scale: tagP(cue('offsets', 'bias')), bg: AMBER, col: INK });
    // 2 up
    arrowLine(ctx, 540, 870, 540, 450, p2up, arrowCol, 7, dim);
    pill(ctx, '2 UP', 640, 530, { alpha: tagP(cue('offsets', 'two')) * dim, scale: tagP(cue('offsets', 'two')), stroke: withAlpha(CREAM, 0.6) });
    pill(ctx, '-0.4', 440, 530, { alpha: biasP * tagP(cue('offsets', 'bias')) * dim, scale: tagP(cue('offsets', 'bias')), bg: ROSE, col: INK });
    // 1 up + 1 left (context)
    arrowLine(ctx, 540, 870, 540, 710, pRest, arrowCol, 6, dim * 0.8);
    pill(ctx, '1 UP', 640, 790, { alpha: tagP(cue('offsets', 'every')) * dim * 0.9, scale: tagP(cue('offsets', 'every')), stroke: withAlpha(CREAM, 0.5) });
    pill(ctx, '+0.2', 440, 790, { alpha: biasP * tagP(cue('offsets', 'bias')) * dim * 0.9, scale: tagP(cue('offsets', 'bias')), bg: AMBER, col: INK });
    arrowLine(ctx, 490, 920, 330, 920, pRest, arrowCol, 6, dim * 0.8);
    pill(ctx, '1 LEFT', 410, 840, { alpha: tagP(cue('offsets', 'every')) * dim * 0.9, scale: tagP(cue('offsets', 'every')), stroke: withAlpha(CREAM, 0.5) });
    pill(ctx, '-0.6', 410, 1000, { alpha: biasP * tagP(cue('offsets', 'bias')) * dim * 0.9, scale: tagP(cue('offsets', 'bias')), bg: ROSE, col: INK });

    // lock: glow pass over all arrows
    if (lockA > 0) {
      ctx.save();
      ctx.globalAlpha *= lockA * 0.35;
      arrowLine(ctx, 590, 920, 750, 920, 1, AMBER, 18, 1);
      arrowLine(ctx, 540, 870, 540, 450, 1, AMBER, 16, 1);
      arrowLine(ctx, 540, 870, 540, 710, 1, AMBER, 14, 1);
      arrowLine(ctx, 490, 920, 330, 920, 1, AMBER, 14, 1);
      ctx.restore();
    }
  }

  // vit beat: right-side contrast label
  if (vitA > 0) {
    text(ctx, 'SWIN · RELATIONSHIPS', 1000, 340, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'right', alpha: clamp(env.phase('vit').local / 0.4) });
  }
}

// ── logit panel (screen space) ──
function logitPanel(ctx, env, a) {
  if (a <= 0) return;
  const cue = (k, w) => env.cue(k, w);
  const L = env.phase('logit').local;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(0, (1 - a) * 90);
  panelBox(ctx, 64, 1050, 952, 144, 1, withAlpha(AMBER, 0.5));
  text(ctx, 'ATTENTION LOGIT · QUERY TO 1 RIGHT', 92, 1090, { size: 36, weight: 700, family: 'mono', color: CREAM });
  rr(ctx, 92, 1110, 560, 48, 12);
  ctx.fillStyle = '#2A2440';
  ctx.fill();
  const scoreP = easeOut(clamp(L / 0.5));
  const w1 = 560 * 0.55 * scoreP;
  if (w1 > 2) {
    const g = ctx.createLinearGradient(92, 0, 92 + w1, 0);
    g.addColorStop(0, SKY);
    g.addColorStop(1, '#2E9BD6');
    rr(ctx, 92, 1110, w1, 48, 12);
    ctx.fillStyle = g;
    ctx.fill();
    if (w1 > 130) text(ctx, 'score', 92 + w1 / 2, 1144, { size: 36, weight: 700, family: 'display', color: '#0B2030', align: 'center' });
  }
  const biasP = easeOut(clamp(cue('logit', 'added') / 0.5));
  const w2 = 560 * 0.25 * biasP;
  if (w2 > 2) {
    rr(ctx, 92 + w1, 1110, w2, 48, 12);
    ctx.fillStyle = AMBER;
    ctx.fill();
    if (w2 > 100) text(ctx, '+0.8', 92 + w1 + w2 / 2, 1144, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  }
  text(ctx, 'SCORE', 690, 1126, { size: 36, weight: 700, family: 'mono', color: withAlpha(SKY, 0.95) });
  text(ctx, '+ BIAS', 690, 1172, { size: 36, weight: 700, family: 'mono', color: AMBER, alpha: biasP });
  ctx.restore();
}

// ── bias table heatmap (screen space) ──
function tablePanel(ctx, env, a) {
  if (a <= 0) return;
  const cue = (k, w) => env.cue(k, w);
  const ph = env.phase('table');
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(0, (1 - a) * 60);
  panelBox(ctx, 240, 290, 600, 720, 1, withAlpha(CREAM, 0.3));
  text(ctx, 'RELATIVE BIAS TABLE', 540, 342, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
  text(ctx, '3 x 3 WINDOW · 25 ENTRIES', 540, 390, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center' });
  const cell = 84, gap = 8, x0 = 314, y0 = 452;
  const labels = ['-2', '-1', '0', '+1', '+2'];
  for (let i = 0; i < 5; i++) {
    text(ctx, labels[i], x0 + i * (cell + gap) + cell / 2, 436, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.75), align: 'center' });
    text(ctx, labels[i], 296, y0 + i * (cell + gap) + cell / 2 + 13, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.75), align: 'right' });
  }
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const i = r * 5 + c;
      const cp = easeOutBack(clamp((ph.p - i * 0.025) / 0.3));
      if (cp <= 0) continue;
      const v = BIAS_VALS[r][c];
      const col = v >= 0 ? mix('#2A2440', '#FF9A6C', v) : mix('#2A2440', '#5B7CFF', -v);
      const x = x0 + c * (cell + gap);
      const y = y0 + r * (cell + gap);
      ctx.save();
      ctx.translate(x + cell / 2, y + cell / 2);
      ctx.scale(cp, cp);
      rr(ctx, -cell / 2, -cell / 2, cell, cell, 12);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = withAlpha(CREAM, 0.15);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      if (r === 2 && c === 3) {
        const hl = 0.5 + 0.5 * Math.sin(env.t * 4);
        ctx.save();
        ctx.globalAlpha *= clamp(cue('table', 'twenty') / 0.4 + 0.001) * (0.6 + 0.4 * hl);
        rr(ctx, x - 4, y - 4, cell + 8, cell + 8, 14);
        ctx.strokeStyle = CREAM;
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  text(ctx, 'OFFSET (DY, DX) · LEARNED', 540, 962, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.7), align: 'center' });
  ctx.restore();
}

// ── ViT absolute-address panel (screen space) ──
function vitPanel(ctx, env, a) {
  if (a <= 0) return;
  const cue = (k, w) => env.cue(k, w);
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate((1 - a) * -80, 0);
  panelBox(ctx, 64, 290, 476, 720, 1, withAlpha(SKY, 0.45));
  text(ctx, 'V I T · ABSOLUTE', 92, 342, { size: 36, weight: 700, family: 'mono', color: SKY });
  const addrA = clamp(cue('vit', 'memorize') / 0.4);
  [['#37', 150], ['#38', 270], ['#41', 390]].forEach(([tag, x], i) => {
    house(ctx, x, 430, 76, HOUSE_COLS[i + 1], { alpha: addrA });
    pill(ctx, tag, x, 512, { alpha: addrA, scale: easeOutBack(addrA), size: 36, h: 46, stroke: withAlpha(SKY, 0.7), col: SKY });
  });
  text(ctx, 'one address per patch', 92, 580, { size: 36, weight: 700, family: 'display', color: withAlpha(CREAM, 0.85), alpha: addrA });
  const contentA = clamp(cue('vit', 'memorize') / 0.4);
  const posA = clamp(cue('vit', 'position') / 0.4);
  const tokA = clamp(cue('vit', 'done') / 0.4);
  rr(ctx, 92, 620, 348, 48, 10);
  ctx.fillStyle = withAlpha(CREAM, contentA);
  ctx.fill();
  text(ctx, 'patch content', 112, 652, { size: 36, weight: 700, family: 'display', color: INK, alpha: contentA });
  text(ctx, '+', 266, 706, { size: 44, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: posA });
  rr(ctx, 92, 722, 348, 48, 10);
  ctx.fillStyle = withAlpha(VIOLET, posA);
  ctx.fill();
  text(ctx, 'position vector', 112, 754, { size: 36, weight: 700, family: 'display', color: '#FFFFFF', alpha: posA });
  text(ctx, '=', 266, 812, { size: 44, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: tokA });
  const tg = ctx.createLinearGradient(92, 0, 440, 0);
  tg.addColorStop(0, withAlpha(CREAM, tokA));
  tg.addColorStop(1, withAlpha(VIOLET, tokA));
  rr(ctx, 92, 828, 348, 48, 10);
  ctx.fillStyle = tg;
  ctx.fill();
  text(ctx, 'token', 112, 860, { size: 36, weight: 800, family: 'display', color: INK, alpha: tokA });
  text(ctx, 'added before the transformer', 92, 930, { size: 36, weight: 700, family: 'display', color: withAlpha(CREAM, 0.7), alpha: tokA });
  ctx.restore();
}

// ── three schemes chips (screen space) ──
function schemesPanel(ctx, env, a) {
  if (a <= 0) return;
  const cue = (k, w) => env.cue(k, w);
  const ph = env.phase('schemes');
  ctx.save();
  ctx.globalAlpha *= a;
  text(ctx, 'THREE POSITION SCHEMES', 540, 430, { size: 36, weight: 700, family: 'mono', color: withAlpha(CREAM, 0.85), align: 'center' });
  const chips = [
    { x: 210, title: 'FIXED', sub: 'sinusoidal', key: 'fixed' },
    { x: 540, title: 'ABSOLUTE', sub: 'learned · ViT', key: 'absolute' },
    { x: 870, title: 'RELATIVE', sub: 'learned · Swin', key: 'relative' },
  ];
  chips.forEach((chip, i) => {
    const cp = easeOutBack(clamp((ph.p - i * 0.12) / 0.4));
    if (cp <= 0) return;
    const hl = i === 2 ? clamp(cue('schemes', 'relationship') / 0.4) : 0;
    ctx.save();
    ctx.translate(chip.x, 610);
    ctx.scale(cp * (1 + 0.05 * hl), cp * (1 + 0.05 * hl));
    rr(ctx, -150, -130, 300, 260, 20);
    ctx.fillStyle = PANEL_BG;
    ctx.fill();
    ctx.strokeStyle = hl > 0 ? withAlpha(AMBER, 0.4 + 0.6 * hl) : withAlpha(CREAM, 0.25);
    ctx.lineWidth = hl > 0 ? 5 : 2.5;
    ctx.stroke();
    text(ctx, chip.title, 0, -80, { size: 36, weight: 700, family: 'mono', color: hl > 0 ? AMBER : CREAM, align: 'center' });
    // icons
    if (i === 0) {
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const x = -100 + (200 * k) / 40;
        const y = Math.sin((k / 40) * TAU * 1.5) * 26;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (i === 1) {
      house(ctx, -45, 10, 56, HOUSE_COLS[1], {});
      pill(ctx, '#37', 62, 10, { size: 36, h: 44, scale: 0.85, stroke: withAlpha(SKY, 0.7), col: SKY });
    } else {
      house(ctx, -78, 14, 48, HOUSE_COLS[0], {});
      house(ctx, 78, 14, 48, HOUSE_COLS[2], {});
      arrowLine(ctx, -50, 14, 50, 14, 1, AMBER, 6, 1);
      pill(ctx, '+0.8', 0, -34, { size: 36, h: 42, scale: 0.8, bg: AMBER, col: INK });
    }
    text(ctx, chip.sub, 0, 92, { size: 36, weight: 700, family: 'display', color: withAlpha(CREAM, 0.85), align: 'center' });
    ctx.restore();
  });
  ctx.restore();
}

// ── scene ──
export default defineVideo({
  id: 141,
  accent: 'rose',
  backdrop: false,
  draw(ctx, t, env) {
    const L = (k) => env.phase(k).local;
    const beatStart = (k) => (env.beat(k) ? env.beat(k).start : 1e9);

    // dusk sky
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2A2340');
    bg.addColorStop(0.5, '#1B1530');
    bg.addColorStop(1, '#0E0A1A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    STARS.forEach((s) => {
      ctx.fillStyle = `rgba(255,255,255,${0.10 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.1 + s.ph))})`;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    });
    const horizon = ctx.createRadialGradient(540, 1050, 60, 540, 1050, 700);
    horizon.addColorStop(0, withAlpha('#FF9A6C', 0.10));
    horizon.addColorStop(1, withAlpha('#FF9A6C', 0));
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 500, W, 900);

    // map under camera
    const c = camAt(env);
    ctx.save();
    cam(ctx, c);
    drawMap(ctx, t, env);
    ctx.restore();

    // scrims for panel beats
    const tableA = env.reached('table') && !env.reached('vit') ? clamp(L('table') / 0.4) : 0;
    const vitA = env.reached('vit') && !env.reached('schemes') ? clamp(L('vit') / 0.4) : 0;
    const schemesA = env.reached('schemes') && !env.reached('lock') ? clamp(L('schemes') / 0.4) : 0;
    const logitA = env.is('logit') ? clamp(L('logit') / 0.4) : env.reached('table') ? 1 - clamp(L('table') / 0.4) : 0;
    const scrimA = Math.max(tableA * 0.55, vitA * 0.5, schemesA * 0.6, logitA * 0.3);
    if (scrimA > 0) {
      ctx.fillStyle = `rgba(10,7,20,${scrimA})`;
      ctx.fillRect(0, 110, W, 1060);
    }

    logitPanel(ctx, env, logitA);
    tablePanel(ctx, env, tableA);
    vitPanel(ctx, env, vitA);
    schemesPanel(ctx, env, schemesA);

    // lock lines
    if (env.reached('lock')) {
      const l1 = clamp(env.cue('lock', 'address') / 0.4);
      const l2 = clamp(env.cue('lock', 'relationship') / 0.4);
      text(ctx, 'NOT THE ADDRESS.', 540, 176, { size: 54, weight: 800, family: 'display', color: CREAM, align: 'center', alpha: l1 });
      text(ctx, 'THE RELATIONSHIP.', 540, 240, { size: 54, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: l2 });
    }

    // calm dark gradient over caption + meta bands
    const calm = ctx.createLinearGradient(0, 1150, 0, 1420);
    calm.addColorStop(0, 'rgba(8,5,16,0)');
    calm.addColorStop(1, 'rgba(8,5,16,0.92)');
    ctx.fillStyle = calm;
    ctx.fillRect(0, 1150, W, H - 1150);

    vignette(ctx, 0.5);
    grain(ctx, t, 0.05);
  },
});
