// Q146 · "The Gate And The Receipt" — ap-map-roc. A night detection arena scoring the
// Lecture 06 worked example live: 15 GT objects, 24 detections ranked by confidence,
// a threshold gate sweeping the ladder, TP/FP stamps, the sawtooth PR curve traced in
// real time, VOC 11-point vs interpolated-envelope calculators (26.84% vs 24.56%),
// an mAP leaderboard, COCO IoU chips, ROC/AUC and the MNIST threshold trade-off.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, text, line, circle, rr,
  vignette, grain, withAlpha,
} from '../lib/kit.js';

const MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
const SANS = 'Inter, Helvetica, Arial, sans-serif';
const BG = '#06080d';
const PANEL = 'rgba(13,18,25,0.88)';
const LINE = '#1e2836';
const AMBER = '#ffb23e';
const GOLD = '#ffd166';
const GREEN = '#35d07f';
const RED = '#ff4d5e';
const CYAN = '#4fd8ff';
const ROSE = '#ff7a9c';
const SKY = '#7cc4ff';
const INK = '#e8edf4';
const DIM = '#7c8794';

// ── the lecture 06 pp. 37-39 worked example: 15 GT, 24 detections ────────────
// [letter, confidence %, isTP] — TP/FP from the lecture table (IoU >= 0.5 matching).
const DETS = [
  ['A', 88, 0], ['B', 70, 1], ['C', 80, 0], ['D', 71, 0], ['E', 54, 1], ['F', 74, 0],
  ['G', 18, 1], ['H', 67, 0], ['I', 38, 0], ['J', 91, 1], ['K', 44, 0], ['L', 35, 0],
  ['M', 78, 0], ['N', 45, 0], ['O', 14, 0], ['P', 62, 1], ['Q', 44, 0], ['R', 95, 1],
  ['S', 23, 0], ['T', 45, 0], ['U', 84, 0], ['V', 43, 0], ['X', 48, 1], ['Y', 95, 0],
];
const GT = 15;
const RANKED = DETS.map((d, i) => ({ letter: d[0], conf: d[1], tp: !!d[2], i }))
  .sort((a, b) => b.conf - a.conf || a.i - b.i);

let acc = 0;
const ROWS = RANKED.map((d, k) => {
  if (d.tp) acc++;
  const fp = k + 1 - acc;
  return { ...d, rank: k + 1, accTP: acc, accFP: fp, P: acc / (k + 1), R: acc / GT };
});
const PTS = ROWS.map((r) => ({ r: r.R, p: r.P }));

function pInterp(r) {
  let m = 0;
  for (const q of PTS) if (q.r >= r - 1e-9 && q.p > m) m = q.p;
  return m;
}
const VOC_SAMPLES = Array.from({ length: 11 }, (_, j) => pInterp(j / 10));
const RECALLS = [...new Set(PTS.map((q) => q.r))].sort((a, b) => a - b);
const ENV = [];
let prevR = 0;
for (const r of RECALLS) {
  if (r <= 0) continue;
  ENV.push({ r0: prevR, r1: r, p: pInterp(r) });
  prevR = r;
}
const ENV_PTS = [[0, ENV[0].p]];
for (let i = 0; i < ENV.length; i++) {
  ENV_PTS.push([ENV[i].r1, ENV[i].p]);
  if (i + 1 < ENV.length) ENV_PTS.push([ENV[i].r1, ENV[i + 1].p]);
}
const MAXR = RECALLS[RECALLS.length - 1];

// ── geometry ─────────────────────────────────────────────────────────────────
const PLOT = { x0: 170, x1: 980, yT: 340, yB: 1030 };
const SPLIT = { x0: 150, x1: 600, yT: 340, yB: 1000 };
const px = (r, P = PLOT) => P.x0 + r * (P.x1 - P.x0);
const py = (p, P = PLOT) => P.yB - p * (P.yB - P.yT);

const ROW_H = 58, LIST_Y = 250, LIST_X = 64, LIST_W = 556, VISIBLE = 15;
const rowY = (i, scroll) => LIST_Y + (i - scroll) * ROW_H;

const CLASSES = [['person', 0.412], ['car', 0.387], ['cat', 0.331], ['dog', 0.264], ['chair', 0.198]];
const IOU_CHIPS = ['0.50', '0.55', '0.60', '0.65', '0.70', '0.75', '0.80', '0.85', '0.90', '0.95'];
const ROC_PTS = [[0, 0], [0.03, 0.30], [0.08, 0.48], [0.15, 0.62], [0.25, 0.74], [0.38, 0.83], [0.55, 0.90], [0.75, 0.96], [1, 1]];

// ── state ────────────────────────────────────────────────────────────────────
function modeOf(k) {
  if (k === 'hook') return 'stats';
  if (['rank', 'gate', 'match', 'found', 'counts'].includes(k)) return 'ladder';
  if (['pr-points', 'pr-curve', 'ap-intro'].includes(k)) return 'plot';
  if (k === 'voc' || k === 'voc-result') return 'voc';
  if (k === 'interp') return 'interp';
  if (k === 'interp-result') return 'versus';
  if (k === 'map' || k === 'coco') return 'board';
  if (k === 'roc') return 'roc';
  if (k === 'mnist') return 'mnist';
  return 'close';
}

function gateCount(env) {
  const k = env.key;
  if (k === 'hook' || k === 'rank') return 0;
  if (k === 'gate') return Math.min(8, 2 + Math.floor(easeInOut(clamp(env.phase('gate').p)) * 6.999));
  if (k === 'match' || k === 'counts') return 8;
  if (k === 'pr-points') return Math.min(24, Math.floor(clamp(env.phase('pr-points').p) * 24.999));
  return 24;
}

const rowAt = (g) => (g > 0 ? ROWS[g - 1] : { accTP: 0, accFP: 0, P: 0, R: 0 });
const thrAt = (g) => (g > 0 ? RANKED[g - 1].conf : 100);

// ── small helpers ────────────────────────────────────────────────────────────
function polyProgress(ctx, pts, f, color, width = 5, glow = 0, dash = null) {
  if (f <= 0 || pts.length < 2) return;
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(d); total += d;
  }
  let remain = total * clamp(f);
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (dash) ctx.setLineDash(dash);
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (remain <= 0) break;
    const d = segs[i - 1] || 1e-6;
    if (remain >= d) { ctx.lineTo(pts[i][0], pts[i][1]); remain -= d; }
    else {
      const q = remain / d;
      ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], q), lerp(pts[i - 1][1], pts[i][1], q));
      remain = 0;
    }
  }
  ctx.stroke();
  ctx.restore();
}

function panelBox(ctx, x, y, w, h, stroke = LINE) {
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
}

// ── background + header ──────────────────────────────────────────────────────
function drawBG(ctx, t) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  for (const [bx, ph] of [[190, 0], [540, 1.7], [890, 3.1]]) {
    const x = bx + Math.sin(t * 0.5 + ph) * 14;
    const g = ctx.createLinearGradient(0, 120, 0, 900);
    g.addColorStop(0, 'rgba(255,214,150,0.10)');
    g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 30, 120); ctx.lineTo(x + 30, 120);
    ctx.lineTo(x + 190, 900); ctx.lineTo(x - 190, 900);
    ctx.closePath(); ctx.fill();
    circle(ctx, x, 128, 13, { fill: 'rgba(255,226,170,0.85)' });
  }
  const fg = ctx.createRadialGradient(540, 1180, 60, 540, 1180, 700);
  fg.addColorStop(0, 'rgba(255,178,62,0.09)');
  fg.addColorStop(1, 'rgba(255,178,62,0)');
  ctx.fillStyle = fg; ctx.fillRect(0, 900, W, 320);
}

function drawHeader(ctx, env, mode, g) {
  const row = rowAt(g);
  text(ctx, 'DETECTION ARENA', 64, 168, { size: 42, weight: 800, family: MONO, color: AMBER });
  text(ctx, 'GT 15 | DET 24 | IoU 0.5', 64, 210, { size: 36, family: MONO, color: DIM });
  const tags = {
    stats: ['FINAL SCORING', ''],
    ladder: [`GATE ${thrAt(g)}%`, `PASS ${g}/24`],
    plot: [`PASS ${g}/24`, `P ${row.P.toFixed(3)} | R ${row.R.toFixed(3)}`],
    voc: ['METHOD 1', 'VOC 11-POINT'],
    interp: ['METHOD 2', 'ENVELOPE AREA'],
    versus: ['TWO METHODS', 'ONE CURVE'],
    board: [env.key === 'coco' ? 'COCO mAP' : 'mAP BOARD', env.key === 'coco' ? '10 IoU THRESHOLDS' : 'MEAN OF CLASS APs'],
    roc: ['ROC | AUC', 'TPR vs FPR'],
    mnist: ['MNIST', 'TRADE-OFF'],
    close: ['', ''],
  }[mode] || ['', ''];
  if (tags[0]) text(ctx, tags[0], 1016, 168, { size: 40, weight: 800, family: MONO, color: SKY, align: 'right' });
  if (tags[1]) text(ctx, tags[1], 1016, 210, { size: 36, family: MONO, color: DIM, align: 'right' });
  line(ctx, 64, 228, 1016, 228, { color: LINE, width: 2 });
}

// ── mode: stats (hook) ───────────────────────────────────────────────────────
function drawStats(ctx, env, local) {
  const items = [
    ['15', 'GROUND TRUTH OBJECTS', GOLD],
    ['24', 'DETECTIONS RANKED', CYAN],
    ['1', 'SCORE DECIDES', AMBER],
  ];
  items.forEach(([num, lab, col], i) => {
    const p = easeOutBack(clamp((local - 0.15 - i * 0.55) / 0.5));
    if (p <= 0) return;
    const y = 430 + i * 230;
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.4);
    ctx.translate(540, y);
    ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
    text(ctx, num, 0, 0, { size: 150, weight: 800, family: MONO, color: col, align: 'center', baseline: 'middle' });
    text(ctx, lab, 0, 110, { size: 40, weight: 700, family: SANS, color: INK, align: 'center' });
    ctx.restore();
  });
}

// ── mode: ladder ─────────────────────────────────────────────────────────────
function drawLadder(ctx, t, env, local, g) {
  const scroll = clamp(g - 8, 0, 24 - VISIBLE);
  const stampsOn = env.reached('match');
  const isRank = env.key === 'rank';

  for (let i = scroll; i < Math.min(24, scroll + VISIBLE); i++) {
    const r = ROWS[i];
    const y = rowY(i, scroll);
    const cy = y + ROW_H / 2;
    const accepted = r.rank <= g;
    let slideX = 0, alpha = accepted ? 1 : 0.38;
    if (isRank) {
      const p = easeOutBack(clamp((local - i * 0.07) / 0.45));
      slideX = (1 - p) * 340;
      alpha *= clamp(p * 1.5);
    }
    if (alpha <= 0.02) continue;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(slideX, 0);
    if (accepted) {
      ctx.fillStyle = 'rgba(255,178,62,0.07)';
      ctx.fillRect(LIST_X, y, LIST_W, ROW_H);
    }
    text(ctx, String(r.rank).padStart(2, '0'), LIST_X + 16, cy + 12, { size: 36, family: MONO, color: DIM });
    text(ctx, r.letter, LIST_X + 78, cy + 14, { size: 42, weight: 800, family: SANS, color: INK });
    // confidence bar
    rr(ctx, LIST_X + 130, cy - 11, 200, 22, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    rr(ctx, LIST_X + 130, cy - 11, Math.max(6, (r.conf / 100) * 200), 22, 6);
    ctx.fillStyle = withAlpha(AMBER, accepted ? 0.9 : 0.5); ctx.fill();
    text(ctx, `${r.conf}%`, LIST_X + 348, cy + 12, { size: 36, family: MONO, color: accepted ? AMBER : DIM });
    // TP / FP stamp
    if (stampsOn && accepted) {
      let sp = 1;
      if (env.key === 'match') sp = easeOutBack(clamp((local - 0.35 - (r.rank - 1) * 0.4) / 0.35));
      if (sp > 0) {
        const col = r.tp ? GREEN : RED;
        ctx.save();
        ctx.translate(LIST_X + 470, cy);
        ctx.scale(Math.max(0.01, sp), Math.max(0.01, sp));
        rr(ctx, -60, -24, 120, 48, 10);
        ctx.fillStyle = withAlpha(col, 0.14); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
        text(ctx, r.tp ? 'TP' : 'FP', 0, 13, { size: 36, weight: 800, family: MONO, color: col, align: 'center' });
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // gate line
  if (g >= 0 && g <= 24) {
    const gy = rowY(g, scroll);
    if (gy >= LIST_Y - 2 && gy <= LIST_Y + VISIBLE * ROW_H + 2) {
      ctx.save();
      ctx.shadowColor = AMBER; ctx.shadowBlur = 18;
      line(ctx, LIST_X, gy, LIST_X + LIST_W, gy, { color: AMBER, width: 5 });
      ctx.restore();
      if (g > 0 && g < 24) {
        const label = `GATE ${thrAt(g)}%`;
        rr(ctx, LIST_X + 8, gy - 24, 200, 48, 10);
        ctx.fillStyle = 'rgba(6,8,13,0.94)'; ctx.fill();
        ctx.strokeStyle = withAlpha(AMBER, 0.7); ctx.lineWidth = 2; ctx.stroke();
        text(ctx, label, LIST_X + 108, gy + 13, { size: 36, weight: 700, family: MONO, color: AMBER, align: 'center' });
      }
    }
  }

  // row-3 callout (counts beat)
  if (env.key === 'counts') {
    const p = easeOut(clamp((local - 0.4) / 0.5));
    const r3 = ROWS[2];
    const y3 = rowY(2, scroll);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(LIST_X - 6, y3 - 4, LIST_W + 12, ROW_H + 8);
    rr(ctx, LIST_X, 880, LIST_W, 240, 16);
    ctx.fillStyle = 'rgba(10,14,20,0.94)'; ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, `ROW 3 | ${r3.letter} | ${r3.conf}%`, LIST_X + 24, 936, { size: 40, weight: 800, family: MONO, color: AMBER });
    text(ctx, `TP ${r3.accTP} | FP ${r3.accFP}`, LIST_X + 24, 990, { size: 40, family: MONO, color: INK });
    text(ctx, `P = ${r3.accTP}/${r3.rank} = ${r3.P.toFixed(3)}`, LIST_X + 24, 1044, { size: 40, family: MONO, color: CYAN });
    text(ctx, `R = ${r3.accTP}/${GT} = ${r3.R.toFixed(3)}`, LIST_X + 24, 1098, { size: 40, family: MONO, color: GOLD });
    ctx.restore();
  }

  // found beat: big overlay
  if (env.key === 'found') {
    const p = easeOutBack(clamp((local - 0.3) / 0.5));
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.3);
    ctx.fillStyle = 'rgba(6,8,13,0.93)';
    ctx.fillRect(LIST_X, 420, LIST_W, 340);
    ctx.strokeStyle = withAlpha(AMBER, 0.6); ctx.lineWidth = 3;
    ctx.strokeRect(LIST_X, 420, LIST_W, 340);
    ctx.translate(LIST_X + LIST_W / 2, 560);
    ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
    text(ctx, '7 / 15', 0, 0, { size: 130, weight: 800, family: MONO, color: GOLD, align: 'center', baseline: 'middle' });
    text(ctx, 'OBJECTS EVER FOUND', 0, 92, { size: 40, weight: 700, family: SANS, color: INK, align: 'center' });
    text(ctx, 'MAX RECALL = 7/15 = 0.467', 0, 152, { size: 40, family: MONO, color: AMBER, align: 'center' });
    ctx.restore();
  }

  drawCountPanel(ctx, env, local, g);
}

function drawCountPanel(ctx, env, local, g) {
  const row = rowAt(g);
  const X = 650, Y = 250, Wd = 366, Hd = 870;
  panelBox(ctx, X, Y, Wd, Hd);
  const lx = X + 22, rx = X + Wd - 22;
  text(ctx, 'ACCEPTED', lx, Y + 52, { size: 36, family: MONO, color: DIM });
  text(ctx, `${g}/24`, lx, Y + 110, { size: 56, weight: 800, family: MONO, color: INK });
  text(ctx, 'TP', lx, Y + 176, { size: 36, weight: 700, family: MONO, color: GREEN });
  text(ctx, String(row.accTP), rx, Y + 182, { size: 52, weight: 800, family: MONO, color: GREEN, align: 'right' });
  text(ctx, 'FP', lx, Y + 236, { size: 36, weight: 700, family: MONO, color: RED });
  text(ctx, String(row.accFP), rx, Y + 242, { size: 52, weight: 800, family: MONO, color: RED, align: 'right' });
  line(ctx, lx, Y + 272, rx, Y + 272, { color: LINE, width: 2 });
  const pulse = env.key === 'found' ? 0.6 + 0.4 * Math.sin(env.t * 6) : 1;
  text(ctx, 'PRECISION', lx, Y + 322, { size: 36, family: MONO, color: DIM });
  text(ctx, row.P.toFixed(3), lx, Y + 380, { size: 56, weight: 800, family: MONO, color: CYAN });
  text(ctx, 'RECALL', lx, Y + 446, { size: 36, family: MONO, color: DIM });
  ctx.save();
  ctx.globalAlpha *= pulse;
  text(ctx, row.R.toFixed(3), lx, Y + 504, { size: 56, weight: 800, family: MONO, color: GOLD });
  ctx.restore();
  text(ctx, 'GT FOUND', lx, Y + 570, { size: 36, family: MONO, color: DIM });
  text(ctx, `${row.accTP}/${GT}`, rx, Y + 570, { size: 40, weight: 700, family: MONO, color: INK, align: 'right' });
  for (let i = 0; i < GT; i++) {
    const cx = lx + (i % 5) * 62, cy = Y + 606 + Math.floor(i / 5) * 62;
    rr(ctx, cx, cy, 48, 48, 8);
    ctx.fillStyle = i < row.accTP ? withAlpha(GREEN, 0.85) : 'rgba(255,255,255,0.07)';
    ctx.fill();
  }
}

// ── PR plot shared bits ──────────────────────────────────────────────────────
function drawPlotFrame(ctx, P, xLab, yLab) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
  for (let j = 0; j <= 10; j++) {
    const x = px(j / 10, P);
    line(ctx, x, P.yT, x, P.yB, { color: 'rgba(255,255,255,0.06)', width: 2 });
  }
  for (let j = 0; j <= 5; j++) {
    const y = py(j / 5, P);
    line(ctx, P.x0, y, P.x1, y, { color: 'rgba(255,255,255,0.06)', width: 2 });
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.strokeRect(P.x0, P.yT, P.x1 - P.x0, P.yB - P.yT);
  ctx.restore();
  text(ctx, '0', P.x0, P.yB + 64, { size: 36, family: MONO, color: DIM, align: 'center' });
  text(ctx, '0.5', px(0.5, P), P.yB + 64, { size: 36, family: MONO, color: DIM, align: 'center' });
  text(ctx, '1', P.x1, P.yB + 64, { size: 36, family: MONO, color: DIM, align: 'center' });
  text(ctx, '0', P.x0 - 16, P.yB + 12, { size: 36, family: MONO, color: DIM, align: 'right' });
  text(ctx, '1', P.x0 - 16, P.yT + 12, { size: 36, family: MONO, color: DIM, align: 'right' });
  text(ctx, xLab, (P.x0 + P.x1) / 2, P.yB + 116, { size: 36, weight: 700, family: MONO, color: DIM, align: 'center' });
  text(ctx, yLab, P.x0 - 74, (P.yT + P.yB) / 2, { size: 36, weight: 700, family: MONO, color: DIM, align: 'center', rotation: -Math.PI / 2 });
}

function curvePts(upto, P) {
  const pts = [];
  for (let i = 0; i < Math.min(upto, 24); i++) pts.push([px(PTS[i].r, P), py(PTS[i].p, P)]);
  return pts;
}

function drawSawtooth(ctx, upto, P, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 1; i < Math.min(upto, 24); i++) {
    const col = ROWS[i].tp ? CYAN : RED;
    line(ctx, px(PTS[i - 1].r, P), py(PTS[i - 1].p, P), px(PTS[i].r, P), py(PTS[i].p, P), { color: col, width: 5 });
  }
  for (let i = 0; i < Math.min(upto, 24); i++) {
    circle(ctx, px(PTS[i].r, P), py(PTS[i].p, P), 7, { fill: ROWS[i].tp ? CYAN : RED });
  }
  ctx.restore();
}

function drawEnvelope(ctx, P, f, fillAlpha = 0) {
  const pts = ENV_PTS.map(([r, p]) => [px(r, P), py(p, P)]);
  if (fillAlpha > 0 && f > 0) {
    ctx.save();
    ctx.globalAlpha *= fillAlpha * clamp(f * 1.5);
    ctx.beginPath();
    ctx.moveTo(px(0, P), py(0, P));
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(pts[pts.length - 1][0], py(0, P));
    ctx.closePath();
    ctx.fillStyle = withAlpha(ROSE, 0.24); ctx.fill();
    ctx.restore();
  }
  polyProgress(ctx, pts, f, ROSE, 5, 14, [14, 10]);
}

// ── mode: plot (pr-points, pr-curve, ap-intro) ───────────────────────────────
function drawPlotMode(ctx, t, env, local, dur, g) {
  const P = PLOT;
  drawPlotFrame(ctx, P, 'RECALL', 'PRECISION');
  // max recall marker
  line(ctx, px(MAXR, P), P.yT, px(MAXR, P), P.yB, { color: withAlpha(GOLD, 0.4), width: 3, dash: [10, 8] });
  text(ctx, 'MAX RECALL 7/15', px(MAXR, P) + 12, P.yT + 40, { size: 36, family: MONO, color: GOLD });

  if (env.key === 'pr-points') {
    drawSawtooth(ctx, g, P);
    if (g > 0) {
      const i = g - 1;
      const cx = px(PTS[i].r, P), cy = py(PTS[i].p, P);
      ctx.save();
      ctx.shadowColor = '#fff'; ctx.shadowBlur = 20;
      circle(ctx, cx, cy, 13, { fill: '#fff' });
      ctx.restore();
      line(ctx, cx, cy, cx, P.yB, { color: 'rgba(255,255,255,0.35)', width: 2, dash: [8, 8] });
      line(ctx, P.x0, cy, cx, cy, { color: 'rgba(255,255,255,0.35)', width: 2, dash: [8, 8] });
      const bx = Math.min(cx + 26, 760), by = Math.max(cy - 120, P.yT + 10);
      panelBox(ctx, bx, by, 240, 108, withAlpha(CYAN, 0.5));
      text(ctx, `P ${PTS[i].p.toFixed(3)}`, bx + 18, by + 46, { size: 40, weight: 700, family: MONO, color: CYAN });
      text(ctx, `R ${PTS[i].r.toFixed(3)}`, bx + 18, by + 92, { size: 40, weight: 700, family: MONO, color: GOLD });
    }
  } else if (env.key === 'pr-curve') {
    const f = easeOut(clamp(local / (dur * 0.75)));
    drawSawtooth(ctx, Math.ceil(f * 24), P);
  } else {
    drawSawtooth(ctx, 24, P, 0.35);
    const p = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.save();
    ctx.globalAlpha *= 0.75 + 0.25 * p;
    text(ctx, 'AP = ?', 575, 640, { size: 130, weight: 800, family: MONO, color: GOLD, align: 'center', baseline: 'middle' });
    text(ctx, 'ONE NUMBER FOR THE WHOLE CURVE', 575, 740, { size: 40, weight: 700, family: SANS, color: INK, align: 'center' });
    ctx.restore();
  }
}

// ── mode: voc ────────────────────────────────────────────────────────────────
function drawVoc(ctx, t, env, local, dur) {
  const P = SPLIT;
  drawPlotFrame(ctx, P, 'RECALL', 'PRECISION');
  drawSawtooth(ctx, 24, P, 0.5);
  const fEnv = easeOut(clamp(local / (dur * 0.5)));
  drawEnvelope(ctx, P, fEnv);
  // 11 sample markers
  for (let j = 0; j < 11; j++) {
    const appear = clamp((local - 0.3 - j * 0.22) / 0.3);
    if (appear <= 0) continue;
    const r = j / 10, p = VOC_SAMPLES[j];
    const x = px(r, P);
    ctx.save();
    ctx.globalAlpha *= appear;
    ctx.fillStyle = p > 0 ? AMBER : DIM;
    ctx.beginPath();
    ctx.moveTo(x, P.yB + 4); ctx.lineTo(x - 11, P.yB + 24); ctx.lineTo(x + 11, P.yB + 24);
    ctx.closePath(); ctx.fill();
    if (p > 0) {
      line(ctx, x, P.yB, x, py(p, P), { color: withAlpha(AMBER, 0.55), width: 3, dash: [6, 8] });
      const off = j === 0 ? 0 : j === 1 ? 0 : (j - 2) * 52;
      text(ctx, p.toFixed(2), x, py(p, P) - 18 - off, { size: 36, weight: 700, family: MONO, color: AMBER, align: 'center' });
    }
    ctx.restore();
  }
  drawVocPanel(ctx, env, local, dur);
}

function drawVocPanel(ctx, env, local, dur) {
  const X = 630, Y = 300, Wd = 386, Hd = 690;
  panelBox(ctx, X, Y, Wd, Hd, withAlpha(AMBER, 0.4));
  const lx = X + 20;
  text(ctx, 'VOC 2007', lx, Y + 56, { size: 42, weight: 800, family: MONO, color: AMBER });
  text(ctx, '11-POINT AP', lx, Y + 102, { size: 36, family: MONO, color: DIM });
  const lines = [
    ['r 0.0 -> 1.000', AMBER], ['r 0.1 -> 0.667', AMBER], ['r 0.2 -> 0.429', AMBER],
    ['r 0.3 -> 0.429', AMBER], ['r 0.4 -> 0.429', AMBER], ['r 0.5+ -> 0', DIM],
  ];
  lines.forEach(([s, col], i) => {
    const a = clamp((local - 0.5 - i * 0.3) / 0.3);
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha *= a;
    text(ctx, s, lx, Y + 168 + i * 52, { size: 36, family: MONO, color: col });
    ctx.restore();
  });
  const fa = clamp((local - 2.6) / 0.4);
  if (fa > 0) {
    ctx.save(); ctx.globalAlpha *= fa;
    text(ctx, 'AP = (1 + 2/3 +', lx, Y + 520, { size: 36, weight: 700, family: MONO, color: INK });
    text(ctx, '3 x 3/7) / 11', lx, Y + 566, { size: 36, weight: 700, family: MONO, color: INK });
    ctx.restore();
  }
  if (env.key === 'voc-result') {
    const p = easeOut(clamp((local - 0.2) / (dur * 0.6)));
    const val = (26.84 * p).toFixed(2);
    ctx.save();
    ctx.shadowColor = GOLD; ctx.shadowBlur = 30;
    text(ctx, `${val}%`, X + Wd / 2, Y + 660, { size: 84, weight: 800, family: MONO, color: GOLD, align: 'center' });
    ctx.restore();
  }
}

// ── mode: interp ─────────────────────────────────────────────────────────────
function drawInterp(ctx, t, env, local, dur) {
  const P = SPLIT;
  drawPlotFrame(ctx, P, 'RECALL', 'PRECISION');
  drawSawtooth(ctx, 24, P, 0.4);
  const f = easeOut(clamp(local / (dur * 0.7)));
  drawEnvelope(ctx, P, f, 1);
  // recall breakpoint ticks
  for (const seg of ENV) {
    const x = px(seg.r1, P);
    line(ctx, x, P.yB, x, P.yB + 14, { color: withAlpha(ROSE, 0.7), width: 3 });
  }
  const X = 630, Y = 300, Wd = 386, Hd = 690;
  panelBox(ctx, X, Y, Wd, Hd, withAlpha(ROSE, 0.4));
  const lx = X + 20;
  text(ctx, 'ENVELOPE AP', lx, Y + 56, { size: 42, weight: 800, family: MONO, color: ROSE });
  text(ctx, 'p_env(r) = max p', lx, Y + 108, { size: 36, family: MONO, color: DIM });
  text(ctx, 'at r or higher', lx, Y + 152, { size: 36, family: MONO, color: DIM });
  const terms = [
    ['1.000 x 1/15', INK], ['0.667 x 1/15', INK], ['0.429 x 1/15', INK],
    ['(four terms)', DIM], ['0.304 x 1/15', INK],
  ];
  terms.forEach(([s, col], i) => {
    const a = clamp((local - 0.6 - i * 0.35) / 0.3);
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha *= a;
    text(ctx, s, lx, Y + 230 + i * 52, { size: 36, family: MONO, color: col });
    ctx.restore();
  });
  const fa = clamp((local - 2.8) / 0.4);
  if (fa > 0) {
    ctx.save(); ctx.globalAlpha *= fa;
    text(ctx, 'AREA UNDER', lx, Y + 560, { size: 36, weight: 700, family: MONO, color: INK });
    text(ctx, 'THE ENVELOPE', lx, Y + 606, { size: 36, weight: 700, family: MONO, color: INK });
    ctx.restore();
  }
}

// ── mode: versus (interp-result) ─────────────────────────────────────────────
function drawVersus(ctx, t, env, local) {
  // faint curve watermark
  ctx.save();
  ctx.globalAlpha *= 0.14;
  drawSawtooth(ctx, 24, PLOT);
  ctx.restore();
  const p1 = easeOutBack(clamp((local - 0.1) / 0.5));
  const p2 = easeOutBack(clamp((local - 0.5) / 0.5));
  const cards = [
    { x: 64, p: p1, title: 'VOC 11-POINT', val: '26.84%', col: GOLD },
    { x: 556, p: p2, title: 'ENVELOPE AREA', val: '24.56%', col: ROSE },
  ];
  for (const c of cards) {
    if (c.p <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= clamp(c.p * 1.3);
    ctx.translate(c.x + 230, 590);
    ctx.scale(Math.max(0.01, c.p), Math.max(0.01, c.p));
    ctx.translate(-(c.x + 230), -590);
    panelBox(ctx, c.x, 380, 460, 420, withAlpha(c.col, 0.55));
    text(ctx, c.title, c.x + 230, 462, { size: 36, weight: 700, family: MONO, color: DIM, align: 'center' });
    ctx.save();
    ctx.shadowColor = c.col; ctx.shadowBlur = 34;
    text(ctx, c.val, c.x + 230, 600, { size: 96, weight: 800, family: MONO, color: c.col, align: 'center' });
    ctx.restore();
    text(ctx, 'AP', c.x + 230, 668, { size: 40, weight: 700, family: MONO, color: INK, align: 'center' });
    ctx.restore();
  }
  const pb = easeOut(clamp((local - 1.0) / 0.5));
  if (pb > 0) {
    ctx.save();
    ctx.globalAlpha *= pb;
    rr(ctx, 64, 850, 952, 110, 18);
    ctx.fillStyle = 'rgba(13,18,25,0.9)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'SAME 24 DETECTIONS | ONE CURVE', 540, 920, { size: 44, weight: 800, family: SANS, color: INK, align: 'center' });
    text(ctx, 'TWO JUDGES | TWO SCORES', 540, 1010, { size: 36, family: MONO, color: DIM, align: 'center' });
    text(ctx, 'LECTURE 06 | WORKED EXAMPLE', 540, 1064, { size: 36, family: MONO, color: withAlpha(DIM, 0.7), align: 'center' });
    ctx.restore();
  }
}

// ── mode: board (map, coco) ──────────────────────────────────────────────────
function drawBoard(ctx, t, env, local) {
  const isCoco = env.key === 'coco';
  text(ctx, 'mAP LEADERBOARD', 64, 292, { size: 48, weight: 800, family: MONO, color: AMBER });
  text(ctx, 'example classes', 1016, 292, { size: 36, family: MONO, color: DIM, align: 'right' });
  let shown = 0, sum = 0;
  CLASSES.forEach(([name, ap], i) => {
    const a = isCoco ? 1 : clamp((local - 0.25 - i * 0.35) / 0.4);
    if (a <= 0) return;
    shown++; sum += ap;
    const cy = 380 + i * 96;
    ctx.save();
    ctx.globalAlpha *= isCoco ? 0.45 : a;
    ctx.translate((1 - easeOut(a)) * -60, 0);
    text(ctx, name, 90, cy + 14, { size: 42, weight: 700, family: SANS, color: INK });
    rr(ctx, 330, cy - 16, 420, 32, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    rr(ctx, 330, cy - 16, Math.max(8, (ap / 0.5) * 420 * (isCoco ? 1 : easeOut(a))), 32, 8);
    ctx.fillStyle = withAlpha(AMBER, 0.85); ctx.fill();
    text(ctx, ap.toFixed(3), 790, cy + 14, { size: 42, weight: 700, family: MONO, color: AMBER });
    ctx.restore();
  });
  if (shown > 0) {
    const mean = sum / shown;
    text(ctx, 'mAP = mean of class APs', 90, 892, { size: 36, family: MONO, color: DIM });
    text(ctx, mean.toFixed(3), 990, 900, { size: 64, weight: 800, family: MONO, color: GOLD, align: 'right' });
  }
  if (isCoco) {
    const la = easeOut(clamp(local / 0.4));
    ctx.save();
    ctx.globalAlpha *= la;
    text(ctx, 'COCO | mAP@[.5:.95]', 64, 985, { size: 40, weight: 800, family: MONO, color: SKY });
    IOU_CHIPS.forEach((lab, i) => {
      const lit = clamp((local - 0.15 - i * 0.16) / 0.25);
      const col = i % 5, row = Math.floor(i / 5);
      const x = 140 + col * 162, y = 1010 + row * 66;
      rr(ctx, x, y, 150, 56, 10);
      ctx.fillStyle = withAlpha(SKY, 0.05 + 0.13 * lit); ctx.fill();
      ctx.strokeStyle = withAlpha(SKY, 0.25 + 0.6 * lit); ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, lab, x + 75, y + 40, { size: 36, weight: 700, family: MONO, color: lit > 0.5 ? SKY : DIM, align: 'center' });
    });
    ctx.restore();
  }
}

// ── mode: roc ────────────────────────────────────────────────────────────────
function drawRoc(ctx, t, env, local, dur) {
  const P = { x0: 210, x1: 940, yT: 370, yB: 1010 };
  drawPlotFrame(ctx, P, 'FALSE POSITIVE RATE', 'TRUE POSITIVE RATE');
  line(ctx, P.x0, P.yB, P.x1, P.yT, { color: 'rgba(255,255,255,0.18)', width: 3, dash: [12, 10] });
  text(ctx, 'random', 640, 620, { size: 36, family: MONO, color: DIM, alpha: 0.7 });
  const pts = ROC_PTS.map(([fpr, tpr]) => [px(fpr, P), py(tpr, P)]);
  const f = easeOut(clamp(local / (dur * 0.7)));
  if (f > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(f * 1.4) * 0.9;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], py(0, P));
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(pts[pts.length - 1][0], py(0, P));
    ctx.closePath();
    ctx.fillStyle = withAlpha(SKY, 0.14); ctx.fill();
    ctx.restore();
  }
  polyProgress(ctx, pts, f, SKY, 6, 18);
  const pulse = 0.7 + 0.3 * Math.sin(t * 4);
  ctx.save();
  ctx.globalAlpha *= pulse * clamp(f * 1.5);
  text(ctx, 'AUC', 420, 800, { size: 56, weight: 800, family: MONO, color: SKY, align: 'center' });
  text(ctx, 'area under the curve', 420, 852, { size: 36, family: MONO, color: DIM, align: 'center' });
  ctx.restore();
}

// ── mode: mnist ──────────────────────────────────────────────────────────────
function drawMnist(ctx, t, env, local, dur) {
  const P = { x0: 210, x1: 940, yT: 370, yB: 1010 };
  drawPlotFrame(ctx, P, 'THRESHOLD', 'PRECISION | RECALL');
  const prec = (th) => 1 / (1 + Math.exp(-9 * (th - 0.42)));
  const rec = (th) => 0.05 + 0.9 / (1 + Math.exp(9 * (th - 0.5)));
  const sample = (fn) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) { const th = i / 60; pts.push([px(th, P), py(fn(th), P)]); }
    return pts;
  };
  polyProgress(ctx, sample(prec), 1, GREEN, 6, 14);
  polyProgress(ctx, sample(rec), 1, AMBER, 6, 14);
  // direction labels in the empty middle-left
  ctx.fillStyle = GREEN;
  ctx.beginPath(); ctx.moveTo(232, 614); ctx.lineTo(218, 642); ctx.lineTo(246, 642); ctx.closePath(); ctx.fill();
  text(ctx, 'PRECISION', 258, 640, { size: 40, weight: 800, family: MONO, color: GREEN });
  text(ctx, 'RECALL', 258, 760, { size: 40, weight: 800, family: MONO, color: AMBER });
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(232, 786); ctx.lineTo(218, 758); ctx.lineTo(246, 758); ctx.closePath(); ctx.fill();
  // sweeping threshold
  const th = 0.12 + 0.76 * easeInOut(clamp(local / (dur * 0.85)));
  const x = px(th, P);
  line(ctx, x, P.yT, x, P.yB, { color: 'rgba(255,255,255,0.55)', width: 3 });
  const pv = prec(th), rv = rec(th);
  circle(ctx, x, py(pv, P), 11, { fill: GREEN });
  circle(ctx, x, py(rv, P), 11, { fill: AMBER });
  // fixed readout panel in the empty middle-right
  panelBox(ctx, 690, 590, 260, 130, 'rgba(255,255,255,0.25)');
  text(ctx, `P ${pv.toFixed(2)}`, 712, 642, { size: 40, weight: 700, family: MONO, color: GREEN });
  text(ctx, `R ${rv.toFixed(2)}`, 712, 698, { size: 40, weight: 700, family: MONO, color: AMBER });
}

// ── mode: close ──────────────────────────────────────────────────────────────
function drawClose(ctx, t, env, local) {
  const lines = [
    ['lower', 'LOWER THE GATE', INK, 84, 400],
    ['recall', 'BUY RECALL', AMBER, 84, 510],
    ['precision', 'PRECISION PAYS', CYAN, 84, 620],
  ];
  for (const [word, str, col, size, y] of lines) {
    const c = env.cue('close', word);
    const p = c >= 0 ? easeOutBack(clamp(c / 0.4)) : easeOut(clamp((local - 0.2) / 0.4));
    if (p <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.3);
    ctx.translate(540, y);
    ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
    text(ctx, str, 0, 0, { size, weight: 800, family: SANS, color: col, align: 'center', baseline: 'middle' });
    ctx.restore();
  }
  const c = env.cue('close', 'receipt');
  const p = c >= 0 ? easeOutBack(clamp(c / 0.5)) : easeOut(clamp((local - 2.2) / 0.5));
  if (p > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.3);
    ctx.translate(540, 800);
    ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
    ctx.shadowColor = GOLD; ctx.shadowBlur = 40;
    text(ctx, 'AP IS THE RECEIPT', 0, 0, { size: 92, weight: 800, family: MONO, color: GOLD, align: 'center', baseline: 'middle' });
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.3);
    text(ctx, 'VOC 26.84% | ENVELOPE 24.56%', 540, 920, { size: 40, family: MONO, color: DIM, align: 'center' });
    ctx.restore();
  }
}

// ── main ─────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 146,
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    const mode = modeOf(k);
    const ph = env.phase(k);
    const local = Math.max(0, ph.local);
    const dur = Math.max(0.01, ph.dur);
    const g = gateCount(env);

    drawBG(ctx, t);
    drawHeader(ctx, env, mode, g);

    ctx.save();
    ctx.globalAlpha *= easeOut(clamp(local / 0.3));
    if (mode === 'stats') drawStats(ctx, env, local);
    else if (mode === 'ladder') drawLadder(ctx, t, env, local, g);
    else if (mode === 'plot') drawPlotMode(ctx, t, env, local, dur, g);
    else if (mode === 'voc') drawVoc(ctx, t, env, local, dur);
    else if (mode === 'interp') drawInterp(ctx, t, env, local, dur);
    else if (mode === 'versus') drawVersus(ctx, t, env, local);
    else if (mode === 'board') drawBoard(ctx, t, env, local);
    else if (mode === 'roc') drawRoc(ctx, t, env, local, dur);
    else if (mode === 'mnist') drawMnist(ctx, t, env, local, dur);
    else drawClose(ctx, t, env, local);
    ctx.restore();

    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
