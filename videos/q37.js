// Q37 · "No anchors, no NMS" — format: first-principles (blueprint that accumulates; v0 → v4 → DETR).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const BLUE = NEON.blue, GOOD = NEON.lime, BAD = NEON.coral, AMB = NEON.amber;
const CX = W / 2;
const OBJ = [
  { k: 'c', fx: 0.24, fy: 0.55, r: 0.085, col: NEON.amber },
  { k: 's', fx: 0.55, fy: 0.36, r: 0.09, col: NEON.rose },
  { k: 't', fx: 0.8, fy: 0.64, r: 0.095, col: NEON.teal },
];

function shape(ctx, k, x, y, r, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.beginPath();
  if (k === 'c') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (k === 's') { rr(ctx, x - r, y - r, r * 2, r * 2, r * 0.25); }
  else { ctx.moveTo(x, y - r * 1.1); ctx.lineTo(x + r * 1.1, y + r * 0.9); ctx.lineTo(x - r * 1.1, y + r * 0.9); ctx.closePath(); }
  ctx.fill(); ctx.restore();
}

/** The photo frame with the three objects. Returns helpers to place things inside. */
function pic(ctx, x, y, w, h, { objs = 1, edge = 'rgba(120,180,255,0.7)' } = {}) {
  ctx.save();
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = 'rgba(20,40,80,0.45)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = edge; ctx.stroke();
  ctx.restore();
  OBJ.forEach((o, i) => shape(ctx, o.k, x + o.fx * w, y + o.fy * h, o.r * w, o.col, clamp(objs * 3 - i)));
  return { box: (i, pad = 1.35) => { const o = OBJ[i]; const r = o.r * w * pad; return [x + o.fx * w - r, y + o.fy * h - r, r * 2, r * 2]; }, x, y, w, h };
}
function boxStroke(ctx, b, col, width = 5, p = 1, dash = null) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = width; ctx.globalAlpha *= clamp(p);
  if (dash) ctx.setLineDash(dash);
  ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.strokeRect(b[0], b[1], b[2], b[3]); ctx.restore();
}

/** Version tag + status stamp (blueprint chrome). */
function chrome(ctx, env, ver, status, t) {
  const ph = env.phase(env.key);
  const k = easeOutBack(clamp(ph.local / 0.4));
  ctx.save(); ctx.translate(72, 150); ctx.scale(k, k);
  rr(ctx, 0, -42, 150, 64, 14); ctx.fillStyle = 'rgba(77,168,255,0.18)'; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, ver, 75, 4, { size: 44, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  ctx.restore();
  if (status) {
    const c = status === 'PROBLEM' ? BAD : GOOD;
    const s = easeOutBack(clamp((ph.local - 0.15) / 0.4));
    ctx.save(); ctx.translate(W - 72, 150); ctx.rotate(-0.05); ctx.scale(s, s);
    rr(ctx, -240, -42, 240, 64, 14); ctx.fillStyle = withAlpha(c, 0.18); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, status === 'FIX' ? 'FIX  ✓' : status, -120, 4, { size: 36, weight: 800, family: 'mono', color: c, align: 'center', letterSpacing: 4 });
    ctx.restore();
  }
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook'); const L = ph.local;
  const p = pic(ctx, 90, 330, 900, 640, { objs: 1 });
  const cols = 14, rows = 9; const gx = 90, gy = 330, gw = 900, gh = 640;
  const kill = clamp(env.cue('hook', 'still') / 0.6);
  const a = (1 - kill) * clamp(L / 0.5);
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(255,170,90,0.55)'; ctx.lineWidth = 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = gx + (c + 0.5) * gw / cols, y = gy + (r + 0.5) * gh / rows;
    for (const s of [0.7, 1.4]) ctx.strokeRect(x - gw / cols * s * 0.5, y - gh / rows * s * 0.5, gw / cols * s, gh / rows * s);
  }
  ctx.restore();
  // duplicates to be NMS'd
  OBJ.forEach((o, i) => { for (let d = 0; d < 3; d++) { const b = p.box(i, 1.15 + d * 0.12); b[0] += d * 9 - 8; b[1] += d * 7 - 7; boxStroke(ctx, b, 'rgba(255,90,90,0.8)', 3, clamp((L - 0.5) / 0.4) * (1 - kill)); } });
  // clean boxes
  OBJ.forEach((o, i) => boxStroke(ctx, p.box(i), o.col, 6, easeOut(kill)));
  const s1 = clamp(env.cue('hook', 'anchors') / 0.35), s2 = clamp(env.cue('hook', 'delete') / 0.01);
  const w1 = clamp(env.cue('hook', 'anchors') / 0.4), w2 = clamp(env.cue('hook', 'm') / 0.4);
  [['ANCHORS', 1150, w1], ['NMS', 1150, w2]].forEach(([s, y, w], i) => {
    const x = i === 0 ? 300 : 770;
    if (w <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(easeOutBack(w), easeOutBack(w));
    text(ctx, s, 0, 0, { size: 84, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: 1 - 0.4 * w });
    ctx.strokeStyle = BAD; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-(i ? 120 : 200), -10 - 14); ctx.lineTo((i ? 120 : 200) * clamp(w * 2), -34 + 0); ctx.stroke();
    ctx.restore();
  });
  label(ctx, 'object detection · classic pipeline', CX, 260, { align: 'center', color: BLUE });
}

function shotGoal(ctx, t, env) {
  const L = env.phase('goal').local;
  pic(ctx, 150, 300, 780, 440, { objs: 1 });
  const ar = clamp((L - 0.3) / 0.7);
  neonPath(ctx, [[CX, 770], [CX, 890]], { colour: BLUE, width: 8, p: ar });
  const set = clamp(env.cue('goal', 'set') / 0.5);
  glass(ctx, 110, 920, 860, 250, { accent: 'blue', rim: 0.5, alpha: clamp(ar * 2) });
  text(ctx, '{', 150, 1090, { size: 220, weight: 300, family: 'display', color: BLUE, alpha: set * 0.9 });
  text(ctx, '}', 930, 1090, { size: 220, weight: 300, family: 'display', color: BLUE, align: 'right', alpha: set * 0.9 });
  const names = ['circle', 'square', 'triangle'];
  OBJ.forEach((o, i) => {
    const k = easeOutBack(clamp((env.cue('goal', 'boxes') - i * 0.25) / 0.4));
    if (k <= 0) return;
    const x = 330 + i * 210 + Math.sin(t * 1.3 + i * 2) * 8, y = 1030 + Math.cos(t * 1.1 + i) * 8;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.strokeStyle = o.col; ctx.lineWidth = 5; ctx.strokeRect(-60, -60, 120, 120);
    shape(ctx, o.k, 0, 0, 34, o.col);
    ctx.restore();
    text(ctx, names[i], x, y + 100, { size: 30, weight: 700, family: 'mono', color: o.col, align: 'center', alpha: clamp(k) });
  });
  label(ctx, 'no order · no duplicates', CX, 1215, { align: 'center', color: DARK.dim, alpha: set });
}

function slotsRow(ctx, y, n, size, gap, fn) {
  const total = n * size + (n - 1) * gap, x0 = CX - total / 2;
  for (let i = 0; i < n; i++) fn(i, x0 + i * (size + gap), y);
}

function shotNaive(ctx, t, env) {
  const L = env.phase('naive').local;
  const p = pic(ctx, 290, 240, 500, 280, { objs: 1 });
  neonPath(ctx, [[CX, 540], [CX, 610]], { colour: BLUE, width: 6, p: clamp(L / 0.5) });
  const k = easeOutBack(clamp((L - 0.3) / 0.5));
  ctx.save(); ctx.translate(CX, 680); ctx.scale(k, k);
  glass(ctx, -190, -60, 380, 120, { accent: 'blue' }); text(ctx, 'NETWORK', 0, 14, { size: 48, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  ctx.restore();
  const n = 8; const fill = clamp(env.cue('naive', 'hundred') / 0.6);
  slotsRow(ctx, 860, n, 92, 14, (i, x, y) => {
    const a = easeOutBack(clamp(fill * 1.6 - i * 0.12));
    if (a <= 0) return;
    ctx.save(); ctx.translate(x + 46, y + 46); ctx.scale(a, a); ctx.translate(-46, -46);
    rr(ctx, 0, 0, 92, 92, 14); ctx.fillStyle = 'rgba(77,168,255,0.12)'; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, `${i + 1}`, 46, 62, { size: 40, weight: 700, family: 'mono', color: DARK.ink, align: 'center' });
    ctx.restore();
  });
  text(ctx, '… ×100', 120, 1060, { size: 44, weight: 700, family: 'mono', color: BLUE, alpha: fill });
  neonPath(ctx, [[CX, 725], [CX, 850]], { colour: BLUE, width: 6, p: clamp(L / 1.4 - 0.2) });
  // loss compare by index
  const cmp = clamp(env.cue('naive', 'train') / 0.6);
  const labs = ['circle', 'square', 'triangle'];
  OBJ.forEach((o, i) => {
    const x = 320 + i * 110;
    ctx.save(); ctx.globalAlpha = cmp; shape(ctx, o.k, x - 30 + 0, 1080, 26, o.col);
    ctx.restore();
  });
  label(ctx, 'slot i = answer i', CX + 120, 1100, { color: AMB, alpha: cmp, align: 'left', size: 28 });
}

function shotSwap(ctx, t, env) {
  const L = env.phase('swap').local;
  const sw = easeInOut(clamp(env.cue('swap', 'swap') / 0.8));
  const xs = [260, 540, 820];
  label(ctx, 'prediction', 120, 360, { color: DARK.dim });
  label(ctx, 'answer list', 120, 720, { color: DARK.dim });
  OBJ.forEach((o, i) => { // prediction row fixed
    shape(ctx, o.k, xs[i], 480, 54, o.col);
    ctx.strokeStyle = o.col; ctx.lineWidth = 4; ctx.strokeRect(xs[i] - 78, 402, 156, 156);
  });
  // answer row: items 0 and 1 swap places
  const pos = [lerp(xs[0], xs[1], sw), lerp(xs[1], xs[0], sw), xs[2]];
  OBJ.forEach((o, i) => {
    const y = 830 - Math.sin(sw * Math.PI) * (i < 2 ? (i === 0 ? 60 : -60) : 0);
    shape(ctx, o.k, pos[i], y, 54, o.col);
    ctx.strokeStyle = o.col; ctx.lineWidth = 4; ctx.strokeRect(pos[i] - 78, y - 78, 156, 156);
  });
  for (let i = 0; i < 3; i++) {
    const bad = pos.map((p, j) => ({ j, p })).find((q) => OBJ[q.j] && Math.abs(q.p - xs[i]) < 5);
    const col = sw > 0.5 && i < 2 ? BAD : GOOD;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.setLineDash([14, 12]); ctx.globalAlpha = 0.9;
    const target = OBJ.findIndex((_, j) => Math.abs(pos[j] - xs[i]) < 6);
    ctx.beginPath(); ctx.moveTo(xs[i], 565); const tx = target >= 0 ? pos[target] : xs[i]; ctx.lineTo(tx, 745); ctx.stroke(); ctx.restore();
  }
  const shake = sw > 0.9 ? (1 - clamp((L - 2) / 1)) * 5 : 0;
  const loss = Math.round(lerp(0.4, 9.8, sw) * 10) / 10;
  ctx.save(); ctx.translate(Math.sin(t * 60) * shake, 0);
  glass(ctx, CX - 300, 1000, 600, 150, { accent: sw > 0.5 ? 'coral' : 'lime', rim: 0.9 });
  label(ctx, 'loss', CX - 250, 1052, { color: DARK.dim });
  text(ctx, loss.toFixed(1), CX + 250, 1100, { size: 96, weight: 800, family: 'mono', color: sw > 0.5 ? BAD : GOOD, align: 'right' });
  ctx.restore();
  label(ctx, 'same objects · different order', CX, 940, { align: 'center', color: AMB, alpha: sw });
}

function shotMatch(ctx, t, env) {
  const L = env.phase('match').local;
  const px = 230, gx = 850;
  const preds = [0, 1, 2, 3, 4].map((i) => 380 + i * 130);
  const gts = [0, 1, 2].map((i) => 440 + i * 190);
  label(ctx, 'predictions', px, 290, { color: DARK.dim, align: 'center' });
  label(ctx, 'real objects', gx, 290, { color: DARK.dim, align: 'center' });
  const all = clamp(env.cue('match', 'every') / 0.8);
  const best = [[2, 0], [0, 1], [4, 2]]; // pred index -> gt
  const win = easeOut(clamp(env.cue('match', 'cheapest') / 0.8));
  preds.forEach((py, pi) => gts.forEach((gy, gi) => {
    const isBest = best.some(([a, b]) => a === pi && b === gi);
    const a = isBest ? lerp(0.25 * all, 1, win) : 0.25 * all * (1 - win);
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = isBest && win > 0.2 ? OBJ[gi].col : '#8fb4ff'; ctx.lineWidth = isBest && win > 0.2 ? 8 : 2.5;
    if (isBest && win > 0.2) { ctx.shadowColor = OBJ[gi].col; ctx.shadowBlur = 18; }
    ctx.beginPath(); ctx.moveTo(px + 50, py); ctx.lineTo(gx - 50, gy); ctx.stroke(); ctx.restore();
  }));
  preds.forEach((py, pi) => {
    ctx.save(); rr(ctx, px - 50, py - 40, 100, 80, 16); ctx.fillStyle = 'rgba(77,168,255,0.14)'; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    text(ctx, `${pi + 1}`, px, py + 14, { size: 40, weight: 700, family: 'mono', color: DARK.ink, align: 'center' });
  });
  gts.forEach((gy, gi) => {
    ctx.save(); rr(ctx, gx - 50, gy - 50, 100, 100, 16); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill(); ctx.strokeStyle = OBJ[gi].col; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    shape(ctx, OBJ[gi].k, gx, gy, 30, OBJ[gi].col);
  });
  const lab = clamp(env.cue('match', 'bipartite') / 0.5);
  glass(ctx, 130, 1020, 820, 150, { accent: 'blue', alpha: lab });
  text(ctx, 'HUNGARIAN MATCHING', CX, 1085, { size: 46, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: lab });
  label(ctx, 'min total cost · class + L1 + GIoU', CX, 1140, { align: 'center', color: AMB, alpha: lab, size: 28 });
  const one = clamp(env.cue('match', 'exactly') / 0.5);
  label(ctx, '1 object  =  1 prediction', CX, 975, { align: 'center', color: GOOD, alpha: one });
}

function dotsGrid(ctx, litCount, p, spacing = 78) {
  const n = 10, x0 = CX - (n - 1) * spacing / 2, y0 = 330;
  const r = rng(9); const lit = [13, 47, 82];
  for (let i = 0; i < 100; i++) {
    const c = i % n, rw = Math.floor(i / n);
    const li = lit.indexOf(i);
    const x = x0 + c * spacing, y = y0 + rw * spacing;
    const on = li >= 0;
    const a = on ? 1 : 0.35 * clamp(p * 3 - r());
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.beginPath(); ctx.arc(x, y, on ? 22 : 15, 0, Math.PI * 2);
    ctx.fillStyle = on ? OBJ[li].col : '#8aa3d6'; if (on) { ctx.shadowColor = OBJ[li].col; ctx.shadowBlur = 24; }
    ctx.fill(); ctx.restore();
  }
}
function shotSurplus(ctx, t, env) {
  const L = env.phase('surplus').local;
  dotsGrid(ctx, 3, clamp(L / 0.8));
  const nine = clamp(env.cue('surplus', 'ninetyseven') > -1 ? env.cue('surplus', 'ninetyseven') / 0.5 : env.cue('surplus', 'slots') / 0.5);
  const k = clamp(env.cue('surplus', 'objects') / 0.4);
  label(ctx, '100 slots', CX, 270, { align: 'center', color: BLUE });
  glow(ctx, BAD, 30, () => text(ctx, '97', CX - 160, 1130, { size: 150, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: clamp(env.cue('surplus', 'ninety') / 0.4) }));
  text(ctx, 'with nothing\nto match', CX + 140, 1090, { size: 40, weight: 700, family: 'body', color: DARK.dim, align: 'left', alpha: clamp(env.cue('surplus', 'nothing') / 0.4) });
}

function shotNothing(ctx, t, env) {
  const L = env.phase('nothing').local;
  const fade = easeInOut(clamp(env.cue('nothing', 'fade') / 1.2));
  const spacing = 78, n = 10, x0 = CX - (n - 1) * spacing / 2, y0 = 330; const lit = [13, 47, 82];
  const say = clamp(env.cue('nothing', 'nothing') / 0.5);
  for (let i = 0; i < 100; i++) {
    const c = i % n, rw = Math.floor(i / n); const li = lit.indexOf(i); const x = x0 + c * spacing, y = y0 + rw * spacing;
    if (li >= 0) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fillStyle = OBJ[li].col; ctx.shadowColor = OBJ[li].col; ctx.shadowBlur = 24; ctx.fill(); ctx.restore(); continue; }
    const a = 0.35 * (1 - fade);
    if (say > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, say) * (1 - fade) * 0.9; text(ctx, '∅', x, y + 11, { size: 30, weight: 800, family: 'mono', color: AMB, align: 'center' }); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = a * (1 - say * 0.7); ctx.beginPath(); ctx.arc(x, y, 15 * (1 - fade * 0.6), 0, Math.PI * 2); ctx.fillStyle = '#8aa3d6'; ctx.fill(); ctx.restore();
  }
  const add = easeOutBack(clamp(env.cue('nothing', 'add') / 0.5));
  ctx.save(); ctx.translate(CX, 1090); ctx.scale(add, add);
  glass(ctx, -330, -70, 660, 140, { accent: 'amber', rim: 0.9 });
  text(ctx, '∅  no-object class', 0, 20, { size: 54, weight: 800, family: 'mono', color: AMB, align: 'center' });
  ctx.restore();
}

function shotTwins(ctx, t, env) {
  const L = env.phase('twins').local;
  const p = pic(ctx, 250, 230, 580, 320, { objs: 1 });
  const k = clamp(env.cue('twins', 'slot') / 0.4);
  const xs = [190, 400, 610, 820];
  xs.forEach((x, i) => {
    const a = clamp((L - 0.3 - i * 0.18) / 0.4);
    ctx.save(); ctx.globalAlpha = a;
    neonPath(ctx, [[CX, 560], [x, 700]], { colour: 'rgba(120,170,255,0.6)', width: 4, blur: 6, p: a });
    rr(ctx, x - 80, 700, 160, 100, 16); ctx.fillStyle = 'rgba(77,168,255,0.14)'; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, `slot ${i + 1}`, x, 762, { size: 30, weight: 700, family: 'mono', color: DARK.ink, align: 'center' });
    ctx.restore();
    // identical output
    const s = easeOutBack(clamp(env.cue('twins', 'shout') / 0.4 - i * 0.2));
    if (s > 0) {
      ctx.save(); ctx.translate(x, 900); ctx.scale(s, s);
      rr(ctx, -80, -70, 160, 140, 12); ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fill();
      ctx.strokeStyle = NEON.amber; ctx.lineWidth = 5; ctx.strokeRect(-40, -40, 80, 80);
      shape(ctx, 'c', 0, 0, 22, NEON.amber);
      ctx.restore();
    }
  });
  const eq = clamp(env.cue('twins', 'same') / 0.4);
  text(ctx, '=   =   =', CX, 920, { size: 60, weight: 800, family: 'mono', color: BAD, align: 'center', alpha: clamp(env.cue('twins', 'shout') / 0.4) * 0.0 });
  label(ctx, 'four slots · one answer', CX, 1060, { align: 'center', color: BAD, alpha: clamp(env.cue('twins', 'shout') / 0.5) });
  label(ctx, 'need different jobs', CX, 1120, { align: 'center', color: DARK.dim, alpha: clamp(env.cue('twins', 'different') / 0.5) });
}

function shotQueries(ctx, t, env) {
  const L = env.phase('queries').local;
  const p = pic(ctx, 150, 220, 780, 400, { objs: 1 });
  const cols = [NEON.amber, NEON.rose, NEON.teal, NEON.violet];
  const targets = [0, 1, 2, -1];
  const qs = clamp(env.cue('queries', 'own') / 0.5);
  cols.forEach((c, i) => {
    const x = 210 + i * 220, y = 800;
    const a = easeOutBack(clamp(qs * 1.5 - i * 0.2));
    if (a <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(a, a);
    for (let j = 0; j < 5; j++) { rr(ctx, -18 + 0, -64 + j * 26, 36, 22, 6); ctx.fillStyle = withAlpha(c, 0.35 + 0.1 * ((i * 7 + j * 3) % 5)); ctx.fill(); }
    ctx.strokeStyle = c; ctx.lineWidth = 3; rr(ctx, -34, -78, 68, 148, 12); ctx.stroke();
    ctx.restore();
    text(ctx, `q${i + 1}`, x, y + 120, { size: 30, weight: 700, family: 'mono', color: c, align: 'center', alpha: a });
    const look = clamp(env.cue('queries', 'look') / 0.7 - i * 0.12);
    if (look > 0) {
      const tg = targets[i];
      const tx = tg >= 0 ? 150 + OBJ[tg].fx * 780 : 540 + Math.sin(t) * 20, ty = tg >= 0 ? 220 + OBJ[tg].fy * 400 : 460;
      ctx.save(); ctx.globalAlpha = look * 0.8; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.setLineDash([8, 10]); ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.moveTo(x, y - 80); ctx.quadraticCurveTo(x, 620, tx, ty + 40); ctx.stroke(); ctx.restore();
      if (tg >= 0) boxStroke(ctx, p.box(tg), c, 6, clamp(env.cue('queries', 'something') / 0.4));
    }
  });
  const dec = clamp(env.cue('queries', 'decoder') / 0.5);
  label(ctx, 'transformer decoder · cross-attention', CX, 1000, { align: 'center', color: BLUE, alpha: dec, size: 28 });
  const ask = clamp(env.cue('queries', 'ask') / 0.5);
  glass(ctx, 150, 1040, 780, 120, { accent: 'amber', alpha: ask });
  text(ctx, '“is there something for me?”', CX, 1115, { size: 46, weight: 700, family: 'body', color: DARK.ink, align: 'center', alpha: ask });
}

function shotEncoder(ctx, t, env) {
  const L = env.phase('encoder').local;
  const rows = [
    { n: 'IMAGE', c: DARK.ink, cue: null, y: 250 },
    { n: 'CNN BACKBONE', c: NEON.teal, cue: 'backbone', y: 440 },
    { n: '+ POSITIONAL ENCODING', c: NEON.violet, cue: 'positional', y: 630 },
    { n: 'TRANSFORMER ENCODER', c: NEON.sky, cue: 'transformer', y: 820 },
    { n: 'DECODER + QUERIES', c: NEON.amber, cue: null, y: 1010 },
  ];
  rows.forEach((r, i) => {
    const at = r.cue ? env.cue('encoder', r.cue) : (i === 0 ? L : env.cue('encoder', 'context'));
    const k = easeOutBack(clamp(at / 0.45));
    if (i > 0 && k > 0) neonPath(ctx, [[CX, rows[i - 1].y + 70], [CX, r.y - 10]], { colour: BLUE, width: 5, p: clamp(k), blur: 8 });
    if (k <= 0) return;
    const snap = (1 - k) * 120;
    ctx.save(); ctx.translate(CX + snap, r.y); ctx.globalAlpha = clamp(k);
    glass(ctx, -380, 0, 760, 120, { accent: null, rim: 0.2 }); rr(ctx, -380, 0, 760, 120, 32); ctx.strokeStyle = r.c; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, r.n, -340, 76, { size: 40, weight: 800, family: 'mono', color: r.c, letterSpacing: 2 });
    // little icons right
    const ix = 250;
    if (i === 0) for (let j = 0; j < 3; j++) shape(ctx, OBJ[j].k, ix + j * 50 - 40, 60, 14, OBJ[j].col);
    if (i === 1) for (let j = 0; j < 3; j++) { ctx.fillStyle = withAlpha(NEON.teal, 0.3 + j * 0.2); ctx.fillRect(ix - 50 + j * 36, 30 + j * 4, 28, 60 - j * 8); }
    if (i === 2) neonPath(ctx, Array.from({ length: 12 }, (_, j) => [ix - 70 + j * 12, 62 + Math.sin(j * 0.9 + t * 3) * 22]), { colour: NEON.violet, width: 4, blur: 6 });
    if (i === 3) for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) { ctx.strokeStyle = withAlpha(NEON.sky, 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ix - 60 + a * 30, 60 + (a % 2) * 12 - 6); ctx.lineTo(ix - 60 + b * 30, 60 + (b % 2) * 12 - 6); ctx.stroke(); }
    ctx.restore();
  });
}

function shotPayoff(ctx, t, env) {
  const L = env.phase('payoff').local;
  const p = pic(ctx, 150, 270, 780, 460, { objs: 1 });
  OBJ.forEach((o, i) => boxStroke(ctx, p.box(i), o.col, 7, easeOut(clamp(L / 0.5) - i * 0.0)));
  const items = [['NO ANCHORS', 'anchor', 800], ['NO NMS', 'N', 970]];
  items.forEach(([s, cue, y], i) => {
    const at = i === 0 ? env.cue('payoff', 'anchor') : env.cue('payoff', 'directly') + 0.0 > -1 ? env.cue('payoff', 'matching') - 0.4 : -1;
    const k = easeOutBack(clamp((i === 0 ? env.cue('payoff', 'missing') : env.cue('payoff', 'because') > 0 && env.cue('payoff', 'duplicates') < 0 ? env.cue('payoff', 'matching') : env.cue('payoff', 'matching')) / 0.5));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, y + 40); ctx.scale(k, k);
    glass(ctx, -400, -70, 800, 140, { accent: 'lime', rim: 0.8 });
    text(ctx, s, -330, 22, { size: 70, weight: 800, family: 'display', color: DARK.ink });
    glow(ctx, GOOD, 24, () => text(ctx, '✓', 340, 24, { size: 80, weight: 800, family: 'display', color: GOOD, align: 'center' }));
    ctx.restore();
  });
  const dup = clamp(env.cue('payoff', 'punished') / 0.5);
  if (dup > 0) {
    const b = p.box(1, 1.15); b[0] += 14; b[1] += 12;
    ctx.save(); ctx.globalAlpha = 1 - dup; boxStroke(ctx, b, BAD, 4); ctx.restore();
    label(ctx, 'duplicate  ✗  punished in training', CX, 1180, { align: 'center', color: BAD, alpha: dup, size: 28 });
  }
}

function shotName(ctx, t, env) {
  const L = env.phase('name').local;
  const w = 'DETR';
  const k = easeOutBack(clamp(Math.max(L - 0.1, env.cue('name', 'detr') + 0.1) / 0.5));
  ctx.save(); ctx.translate(CX, 640); ctx.scale(Math.max(0.001, k), Math.max(0.001, k));
  glow(ctx, BLUE, 60, () => text(ctx, w, 0, 0, { size: 330, weight: 800, family: 'display', color: DARK.ink, align: 'center', baseline: 'middle', letterSpacing: -8 }));
  ctx.restore();
  const ex = clamp(env.cue('name', 'detection') / 0.5);
  if (ex > 0) {
    const parts = [['DE', 'tection'], ['TR', 'ansformer']];
    parts.forEach(([a, b], i) => {
      const x = CX; const y = 900 + i * 110;
      ctx.save(); ctx.globalAlpha = ex;
      const wA = text(ctx, a, 0, 0, { size: 84, weight: 800, family: 'mono', align: 'left', alpha: 0 }) || 0;
      ctx.restore();
      text(ctx, a, CX - 250, y, { size: 84, weight: 800, family: 'mono', color: AMB, alpha: ex });
      text(ctx, b, CX - 250 + 100, y, { size: 84, weight: 600, family: 'mono', color: DARK.dim, alpha: ex });
    });
    text(ctx, 'DEtection', CX, 0, { size: 1, alpha: 0 });
  }
  label(ctx, 'End-to-End Object Detection with Transformers · 2020', CX, 1180, { align: 'center', color: DARK.dim, size: 24, alpha: ex });
}

function shotLock(ctx, t, env) {
  const lines = [['ONE TO ONE', 'one', NEON.sky], ['LOSS.', 'loss', DARK.ink], ['CLEANUP CREW', 'cleanup', AMB], ['GOES HOME.', 'home', GOOD]];
  lines.forEach(([s, cue, col], i) => {
    const at = env.cue('lock', cue);
    if (at < -0.3) return;
    bigType(ctx, s, CX, 460 + i * 170, { size: 120, p: clamp(at / 0.5 + 0.3), mode: 'rise', glowColor: col, glowBlur: 20, color: col });
  });
  label(ctx, 'v4 · DETR', CX, 1180, { align: 'center', color: BLUE, alpha: clamp(env.cue('lock', 'home') / 0.5) });
}

const SHOTS = { hook: shotHook, goal: shotGoal, naive: shotNaive, swap: shotSwap, match: shotMatch, surplus: shotSurplus, nothing: shotNothing, twins: shotTwins, queries: shotQueries, encoder: shotEncoder, payoff: shotPayoff, name: shotName, lock: shotLock };
const VER = { hook: ['', null], goal: ['v0', null], naive: ['v0', null], swap: ['v0', 'PROBLEM'], match: ['v1', 'FIX'], surplus: ['v1', 'PROBLEM'], nothing: ['v2', 'FIX'], twins: ['v2', 'PROBLEM'], queries: ['v3', 'FIX'], encoder: ['v4', 'FIX'], payoff: ['v4', null], name: ['', null], lock: ['', null] };

export default defineVideo({
  id: 37,
  accent: 'blue',
  backdrop: { style: 'grid', glow: 0.8, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: BLUE, alpha: 0.2, speed: 10, size: 2.5 });
    const ph = env.phase(env.key);
    ctx.save();
    camera(ctx, { zoom: 1 + 0.015 * Math.sin(t * 0.4), t });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    const v = VER[env.key];
    if (v && v[0]) chrome(ctx, env, v[0], v[1], t);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: 'wipe', colour: BLUE });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
