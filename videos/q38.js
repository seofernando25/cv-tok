// Q38 · "The U line" — format: map-journey (metro map of U-Net; express lines = skip connections).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const ENC = NEON.teal, DEC = NEON.amber, EXP = NEON.rose;
const CX = W / 2;
const LX = 210, RX = 870, YS = [380, 550, 720, 890], BP = [540, 1050];
const SIZE = [150, 116, 84, 58];
const RES = [14, 8, 4, 2];

// Route as stations 0..8 : E1..E4, B, D4..D1
const ST = [
  [LX, YS[0]], [LX, YS[1]], [LX, YS[2]], [LX, YS[3]], BP,
  [RX, YS[3]], [RX, YS[2]], [RX, YS[1]], [RX, YS[0]],
];
function routePts(from, to) { // polyline with a curved bottom
  const pts = [];
  const full = [[LX, YS[0]], [LX, YS[3]]];
  for (let i = 0; i <= 14; i++) { const a = i / 14; const x = lerp(LX, RX, a); const y = YS[3] + Math.sin(a * Math.PI) * (BP[1] - YS[3]) * 1.0; pts.push([x, y]); }
  return full.concat(pts, [[RX, YS[3]], [RX, YS[0]]]);
}
function trainPos(u) {
  const pts = routePts();
  const lens = [];
  let tot = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); tot += l; }
  // station distances
  const stD = [0, lens[0] * 0 + (YS[1] - YS[0]), YS[2] - YS[0], YS[3] - YS[0]];
  const down = YS[3] - YS[0];
  let curve = 0; for (let i = 1; i < 16; i++) curve += lens[i];
  const sd = [0, 170, 340, 510, 510 + curve / 2, 510 + curve, 510 + curve + 170, 510 + curve + 340, 510 + curve + 510];
  const i = Math.floor(clamp(u, 0, 8 - 1e-6)); const f = clamp(u, 0, 8) - i;
  let d = lerp(sd[i], sd[i + 1], f);
  for (let k = 0; k < lens.length; k++) { if (d <= lens[k] || k === lens.length - 1) { const a = clamp(d / lens[k]); return [lerp(pts[k][0], pts[k + 1][0], a), lerp(pts[k][1], pts[k + 1][1], a), Math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0])]; } d -= lens[k]; }
  return [pts[0][0], pts[0][1], 0];
}

/** Blob "image" rasterised at n×n: sharp (n high) vs blocky (n low). */
function tile(ctx, cx, cy, size, n, col, { alpha = 1, frame = true, ring = null } = {}) {
  const x0 = cx - size / 2, y0 = cy - size / 2, c = size / n;
  ctx.save(); ctx.globalAlpha *= alpha;
  rr(ctx, x0 - 6, y0 - 6, size + 12, size + 12, 12); ctx.fillStyle = 'rgba(8,10,20,0.92)'; ctx.fill();
  ctx.fillStyle = withAlpha(col, 0.95);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5, v = (j + 0.5) / n - 0.5; const r = Math.hypot(u, v), th = Math.atan2(v, u);
    const edge = 0.36 + 0.07 * Math.sin(th * 5 + 0.6);
    if (r < edge) ctx.fillRect(x0 + i * c, y0 + j * c, Math.ceil(c), Math.ceil(c));
  }
  if (frame) { ctx.lineWidth = 4; ctx.strokeStyle = ring || col; rr(ctx, x0 - 6, y0 - 6, size + 12, size + 12, 12); ctx.stroke(); }
  ctx.restore();
}

function drawLines(ctx, p = 1) {
  const pts = routePts();
  // split: encoder to mid-curve, decoder after
  const enc = pts.slice(0, 2 + 8), dec = pts.slice(2 + 7);
  neonPath(ctx, enc, { colour: ENC, width: 16, p: clamp(p), blur: 14 });
  neonPath(ctx, dec, { colour: DEC, width: 16, p: clamp(p * 1.2 - 0.1), blur: 14 });
}

function station(ctx, i, { mush = false, sharp = false, a = 1, ring = null, tag = true } = {}) {
  const enc = i < 4; const lvl = enc ? i : 7 - (i - 5) - 4 + 0; // for decoder, i=5..8 → level 3..0
  const L = i === 4 ? 3 : enc ? i : 8 - i;
  const [x, y] = ST[i];
  const col = i === 4 ? NEON.violet : enc ? ENC : DEC;
  const size = i === 4 ? 52 : SIZE[L];
  let n = i === 4 ? 2 : RES[L];
  if (!enc && i !== 4) n = sharp ? 14 : (mush ? 3 : 3);
  if (!enc && i !== 4) tile(ctx, x, y, size, n, sharp ? NEON.lime : col, { alpha: a, ring });
  else tile(ctx, x, y, size, n, col, { alpha: a, ring });
  if (tag && i !== 4) label(ctx, enc ? `E${i + 1}` : `D${9 - i}`, x + (enc ? -SIZE[L] / 2 - 14 : SIZE[L] / 2 + 14), y + 10, { size: 28, color: col, align: enc ? 'right' : 'left', alpha: a });
}

function train(ctx, u, t, on = 1) {
  const [x, y, ang] = trainPos(u);
  ctx.save(); ctx.globalAlpha *= on; ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2 * 0); 
  glow(ctx, '#ffffff', 30, () => { rr(ctx, -46, -22, 92, 44, 20); ctx.fillStyle = '#fff'; ctx.fill(); });
  ctx.fillStyle = '#10131f'; ctx.fillRect(-26, -9, 14, 18); ctx.fillRect(-4, -9, 14, 18); ctx.fillRect(18, -9, 10, 18);
  ctx.restore();
}

function board(ctx, str, p = 1, c = AMBER()) {
  ctx.save(); ctx.globalAlpha *= clamp(p);
  rr(ctx, 90, 170, W - 180, 84, 14); ctx.fillStyle = '#07090f'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.stroke();
  glow(ctx, c, 14, () => text(ctx, str, CX, 228, { size: 40, weight: 700, family: 'mono', color: c, align: 'center', letterSpacing: 4 }));
  ctx.restore();
}
function AMBER() { return NEON.amber; }

function mapBase(ctx, env, { stations = 1, lines = 1, mushDec = true, sharpUpTo = -1, express = null } = {}) {
  drawLines(ctx, lines);
  for (let i = 0; i < 9; i++) {
    if (i < 4 || i === 4) station(ctx, i, { a: clamp(stations * 9 - i) });
    else { const L = 8 - i; station(ctx, i, { a: clamp(stations * 9 - i), sharp: L >= sharpUpTo && sharpUpTo >= 0 ? false : false }); }
  }
}

function shotHook(ctx, t, env) {
  const L = env.phase('hook').local, p = env.phase('hook').p;
  const steps = [16, 8, 4, 2];
  const s = Math.min(3, Math.floor(clamp(p * 1.15) * 4));
  const prog = (p * 1.15 * 4) % 1;
  tile(ctx, CX, 640, 560, steps[s], NEON.teal, { ring: NEON.teal });
  for (let i = 0; i < 4; i++) {
    const on = i <= s;
    ctx.save(); ctx.globalAlpha = on ? 1 : 0.25;
    ctx.beginPath(); ctx.arc(CX - 150 + i * 100, 1030, 22, 0, 7); ctx.fillStyle = on ? ENC : '#2a2f45'; ctx.fill();
    ctx.restore();
    if (i) { ctx.strokeStyle = i <= s ? ENC : '#2a2f45'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(CX - 150 + (i - 1) * 100 + 22, 1030); ctx.lineTo(CX - 150 + i * 100 - 22, 1030); ctx.stroke(); }
  }
  label(ctx, `station ${s + 1}`, CX, 1110, { align: 'center', color: ENC });
  label(ctx, 'sharper → blockier', CX, 290, { align: 'center', color: DARK.dim });
}

function shotMap(ctx, t, env) {
  const L = env.phase('map').local;
  board(ctx, 'U-NET LINE · ALL STOPS', clamp(L / 0.4));
  mapBase(ctx, env, { stations: clamp(L / 1.4), lines: easeOut(clamp(L / 1.2)) });
  const dn = clamp(env.cue('map', 'smaller') / 0.5), up = clamp(env.cue('map', 'grows') / 0.5);
  label(ctx, 'down · smaller', LX + 10, 1150, { color: ENC, alpha: dn, size: 28 });
  label(ctx, 'up · bigger', RX - 10, 1150, { color: DEC, align: 'right', alpha: up, size: 28 });
  train(ctx, clamp(L / 3) * 0.2, t, 1);
}

function shotDown(ctx, t, env) {
  const p = env.phase('down');
  const u = easeInOut(clamp(p.p * 1.05)) * 3;
  const names = ['FULL RESOLUTION', 'POOL · ÷2', 'POOL · ÷2', 'POOL · ÷2'];
  board(ctx, names[Math.min(3, Math.round(u))]);
  mapBase(ctx, env);
  train(ctx, u, t);
  label(ctx, 'smarter · blurrier', CX, 1160, { align: 'center', color: ENC, alpha: clamp((u - 0.6) / 0.6), size: 28 });
}

function shotBottom(ctx, t, env) {
  const p = env.phase('bottom');
  const u = 3 + easeInOut(clamp(p.p * 1.6));
  board(ctx, 'BOTTLENECK · TINY MAP');
  mapBase(ctx, env);
  train(ctx, u, t);
  const k = clamp(env.cue('bottom', 'understanding') / 0.5), q = clamp(env.cue('bottom', 'boundary') / 0.5);
  ctx.save(); ctx.translate(CX, 1130); ctx.globalAlpha = k;
  text(ctx, 'WHAT: ✓ deep   WHERE: ?', 0, 0, { size: 38, weight: 800, family: 'mono', color: NEON.violet, align: 'center' });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = q; glow(ctx, NEON.violet, 20, () => text(ctx, '?', BP[0], BP[1] - 80, { size: 90, weight: 800, family: 'display', color: DARK.ink, align: 'center' })); ctx.restore();
}

function shotUp(ctx, t, env) {
  const p = env.phase('up');
  const u = 4 + easeInOut(clamp(p.p * 1.1)) * 1.0;
  board(ctx, 'UPSAMPLE ×2 · TRANSPOSED CONV', 1, DEC);
  mapBase(ctx, env);
  train(ctx, u, t);
  const g = clamp(env.cue('up', 'gone') / 0.4);
  if (g > 0) {
    ctx.save(); ctx.globalAlpha = g; label(ctx, 'detail lost · blocky mush', CX, 1130, { align: 'center', color: DEC, size: 30 });
    ctx.restore();
  }
  // ghost of lost sharp detail
  const gt = clamp(env.cue('up', 'sharp') / 0.5) * (1 - g * 0.8);
  if (gt > 0) tile(ctx, CX, 640, 150, 14, NEON.lime, { alpha: gt * 0.5 });
}

function shotExpress(ctx, t, env) {
  const p = env.phase('express');
  board(ctx, 'EXPRESS · SKIP + CONCAT', 1, EXP);
  drawLines(ctx, 1);
  const arc = (k) => { const y = YS[3 - k]; return { y, x0: LX + SIZE[3 - k] / 2 + 12, x1: RX - SIZE[3 - k] / 2 - 12, top: y - 86 }; };
  for (let i = 0; i < 9; i++) {
    const L = i < 4 ? i : 8 - i;
    let sharp = false;
    if (i >= 5) { const k = 3 - L; const s = clamp((p.p - 0.2 - k * 0.17) / 0.2); sharp = s >= 1; }
    station(ctx, i, { sharp });
  }
  for (let k = 0; k < 4; k++) { // k=0 is the deepest (E4→D4)
    const lvl = 3 - k; const s = clamp((p.p - 0.18 - k * 0.17) / 0.16); if (s <= 0) continue;
    const a = arc(k);
    const x0 = a.x0, x1 = a.x1, y = a.y, topY = a.top;
    ctx.save(); ctx.strokeStyle = EXP; ctx.lineWidth = 8; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -t * 50; ctx.shadowColor = EXP; ctx.shadowBlur = 16; ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.moveTo(x0, y - 20);
    const N = 30; for (let i = 1; i <= N * s; i++) { const f = i / N; const px = lerp(x0, x1, f); const py = y - 20 - Math.sin(f * Math.PI) * 66; ctx.lineTo(px, py); } ctx.stroke(); ctx.restore();
    // packet
    if (s < 1) { const f = s; const px = lerp(x0, x1, f), py = y - 20 - Math.sin(f * Math.PI) * 66; tile(ctx, px, py, 40, 14, NEON.lime, { ring: '#fff' }); }
  }
  train(ctx, 5 + clamp((p.p - 0.2) / 0.6) * 3, t);
}

function shotMix(ctx, t, env) {
  const p = env.phase('mix');
  board(ctx, 'CONCAT · BOTH IN HAND', 1, NEON.lime);
  drawLines(ctx, 1);
  for (let i = 0; i < 9; i++) station(ctx, i, { sharp: i >= 5 });
  for (let k = 0; k < 4; k++) { const y = YS[k]; ctx.save(); ctx.strokeStyle = EXP; ctx.globalAlpha = 0.5; ctx.lineWidth = 5; ctx.setLineDash([22, 14]); ctx.lineDashOffset = -t * 50;
    ctx.beginPath(); ctx.moveTo(LX + SIZE[k] / 2 + 12, y - 20); for (let i = 1; i <= 30; i++) { const f = i / 30; ctx.lineTo(lerp(LX + SIZE[k] / 2 + 12, RX - SIZE[k] / 2 - 12, f), y - 20 - Math.sin(f * Math.PI) * 66); } ctx.stroke(); ctx.restore(); }
  // callouts
  const c1 = clamp(env.cue('mix', 'context') / 0.5), c2 = clamp(env.cue('mix', 'detail') / 0.5);
  glass(ctx, 280, 1010, 520, 70, { accent: 'violet', alpha: c1 }); text(ctx, 'from below · WHAT', CX, 1058, { size: 38, weight: 700, family: 'mono', color: NEON.violet, align: 'center', alpha: c1 });
  glass(ctx, 280, 1100, 520, 70, { accent: 'rose', alpha: c2 }); text(ctx, 'from across · WHERE', CX, 1148, { size: 38, weight: 700, family: 'mono', color: EXP, align: 'center', alpha: c2 });
  train(ctx, 8, t);
}

function shotArrive(ctx, t, env) {
  const p = env.phase('arrive');
  board(ctx, 'ARRIVAL · FULL-RES MASK', 1, NEON.lime);
  const k = easeOutBack(clamp(p.local / 0.6));
  ctx.save(); ctx.translate(CX, 600); ctx.scale(k, k);
  tile(ctx, 0, 0, 640, 40, NEON.lime, { ring: NEON.lime });
  ctx.restore();
  const soft = clamp(env.cue('arrive', 'skip') / 0.6);
  if (soft > 0) {
    ctx.save(); ctx.globalAlpha = soft; ctx.translate(CX, 600);
    tile(ctx, 0, 0, 640, 8, NEON.amber, { ring: EXP });
    ctx.restore();
    label(ctx, 'without the express · soft edges', CX, 1020, { align: 'center', color: EXP, alpha: soft, size: 30 });
  } else label(ctx, 'with skips · crisp boundary', CX, 1020, { align: 'center', color: NEON.lime, size: 30, alpha: clamp(p.local / 0.8) });
}

function shotLock(ctx, t, env) {
  const lines = [['CONTEXT', 'context', NEON.violet, 'FROM BELOW.'], ['DETAIL', 'detail', EXP, 'FROM ACROSS.']];
  lines.forEach(([a, cue, col, b], i) => {
    const at = env.cue('lock', cue); if (at < -0.2) return;
    bigType(ctx, a, CX, 420 + i * 330, { size: 150, p: clamp(at / 0.5 + 0.3), glowColor: col, glowBlur: 24, color: col });
    bigType(ctx, b, CX, 420 + i * 330 + 120, { size: 84, p: clamp(at / 0.7), color: DARK.ink });
  });
  const u = clamp(env.cue('lock', 'u') / 0.5);
  if (u > 0) {
    const pts = [[CX - 120, 1020], [CX - 120, 1120], [CX - 70, 1170], [CX + 70, 1170], [CX + 120, 1120], [CX + 120, 1020]];
    neonPath(ctx, pts, { colour: NEON.amber, width: 18, p: u });
  }
}

const SHOTS = { hook: shotHook, map: shotMap, down: shotDown, bottom: shotBottom, up: shotUp, express: shotExpress, mix: shotMix, arrive: shotArrive, lock: shotLock };

export default defineVideo({
  id: 38,
  accent: 'rose',
  backdrop: { style: 'dots', glow: 0.7, glowAt: [W * 0.5, H * 0.35] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 20, colour: EXP, alpha: 0.18, speed: 8, size: 2.5 });
    ctx.save();
    camera(ctx, { zoom: 1 + 0.01 * Math.sin(t * 0.5), t });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    ctx.restore();
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: 'iris', colour: '#05060c' });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
