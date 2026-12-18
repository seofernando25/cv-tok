// Q33 · beat-the-clock — three loss-curve cases, five seconds each.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  label, glass, glow, rr, text, neonPath, bigType, particles, transition, vignette, grain, withAlpha, counter,
} from '../lib/kit.js';

const AC = NEON.amber;
const CX = W / 2;
const PX = 120, PY = 480, PW = 800, PH = 270;

const CASES = [
  { n: 1, name: 'UNDERFIT', col: NEON.coral, train: (x) => 1.25 + 0.9 * Math.exp(-6 * x), val: (x) => 1.35 + 0.9 * Math.exp(-6 * x) + 0.02 * Math.sin(x * 20) },
  { n: 2, name: 'OVERFIT', col: NEON.rose, train: (x) => 1.7 * Math.exp(-3.4 * x) + 0.02, val: (x) => 0.7 + 1.1 * Math.exp(-6 * x) + 1.0 * Math.max(0, x - 0.3) ** 1.4 },
  { n: 3, name: 'NORMAL', col: NEON.emerald, train: (x) => 0.35 + 1.5 * Math.exp(-4 * x), val: (x) => 0.2 + 1.5 * Math.exp(-4 * x) },
];
const KEYS = { rules: 0, case1: 0, clock1: 0, reveal1: 0, case2: 1, clock2: 1, reveal2: 1, case3: 2, clock3: 2, reveal3: 2, score: 3 };

function curve(ctx, fn, colour, p, w = 8) {
  const pts = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const x = i / n;
    pts.push([PX + x * PW, PY + PH - 20 - clamp(fn(x) / 2.2) * (PH - 40)]);
  }
  neonPath(ctx, pts, { colour, width: w, p, blur: 18 });
  const k = clamp(p) * n;
  const i = Math.floor(k);
  const a = pts[Math.min(i, n)];
  return a;
}

function chart(ctx, cs, p, t, hot) {
  glass(ctx, PX - 50, PY - 70, PW + 100, PH + 140, { r: 36, accent: hot ? 'amber' : null, rim: 0.4 });
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(PX, PY - 10); ctx.lineTo(PX, PY + PH); ctx.lineTo(PX + PW, PY + PH); ctx.stroke();
  for (let i = 1; i < 4; i++) { ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(PX, PY + (PH * i) / 4 - 10); ctx.lineTo(PX + PW, PY + (PH * i) / 4 - 10); ctx.stroke(); }
  label(ctx, 'loss', PX + 4, PY - 28, { size: 26 });
  label(ctx, 'epoch', PX + PW, PY + PH + 46, { size: 26, align: 'right' });
  const a = curve(ctx, cs.train, DARK.ink, p, 8);
  const b = curve(ctx, cs.val, AC, p, 8);
  if (p > 0.04) {
    ctx.beginPath(); ctx.arc(a[0], a[1], 12, 0, 7); ctx.fillStyle = DARK.ink; ctx.fill();
    ctx.beginPath(); ctx.arc(b[0], b[1], 12, 0, 7); ctx.fillStyle = AC; ctx.fill();
  }
  ctx.fillStyle = DARK.ink; ctx.fillRect(PX + 440, PY - 40, 28, 8); label(ctx, 'train', PX + 480, PY - 28, { size: 26, color: DARK.ink });
  ctx.fillStyle = AC; ctx.fillRect(PX + 620, PY - 40, 28, 8); label(ctx, 'val', PX + 660, PY - 28, { size: 26, color: AC });
}

function ring(ctx, cx, cy, r, frac, col, label2, big = true) {
  ctx.save();
  ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  glow(ctx, col, 26, () => { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(frac)); ctx.stroke(); });
  text(ctx, label2, cx, cy + r * 0.36, { size: r * 1.05, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  ctx.restore();
}

// inset for reveals: model fit versus data
function inset(ctx, which, ap, t) {
  const x = 120, y = 920, w = 840, h = 230;
  glass(ctx, x - 50, y - 40, w + 100, h + 70, { r: 36, accent: CASES[which].col, rim: 0.6 });
  const R = rng(7);
  const pts = [];
  for (let i = 0; i < 14; i++) { const u = i / 13; pts.push([u, 0.85 - 4 * (u - 0.5) ** 2 + (R() - 0.5) * 0.22 ]); }
  const mapx = (u) => x + 40 + u * (w - 80), mapy = (v) => y + h - 20 - v * (h - 60);
  if (which === 0) {
    pts.forEach(([u, v]) => { ctx.beginPath(); ctx.arc(mapx(u), mapy(v), 11, 0, 7); ctx.fillStyle = withAlpha(NEON.sky, 0.9); ctx.fill(); });
    neonPath(ctx, [[mapx(0), mapy(0.38)], [mapx(1), mapy(0.38)]], { colour: NEON.coral, width: 8, p: easeOut(ap) });
    label(ctx, 'a straight line cannot bend to fit', x + w / 2, y + h + 40, { align: 'center', color: NEON.coral, size: 26, alpha: clamp(ap * 2 - 0.5) });
  } else if (which === 1) {
    pts.forEach(([u, v]) => { ctx.beginPath(); ctx.arc(mapx(u), mapy(v), 11, 0, 7); ctx.fillStyle = withAlpha(NEON.sky, 0.9); ctx.fill(); });
    neonPath(ctx, pts.map(([u, v]) => [mapx(u), mapy(v)]), { colour: NEON.rose, width: 8, p: easeOut(ap) });
    label(ctx, 'fits every training point, nothing else', x + w / 2, y + h + 40, { align: 'center', color: NEON.rose, size: 26, alpha: clamp(ap * 2 - 0.5) });
  } else {
    // dropout: train pass has dead neurons, val pass all alive
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      const cx = x + 80 + i * 85, cy = y + 80 + r * 100;
      const off = r === 0 && (i * 7 + 3) % 3 === 0;
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7);
      if (off) { ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3; ctx.stroke(); } else { ctx.fillStyle = r === 0 ? withAlpha(NEON.coral, 0.9) : NEON.emerald; ctx.fill(); }
    }
    label(ctx, 'training pass: dropout on', x, y + 20, { size: 24, color: NEON.coral });
    label(ctx, 'validation pass: dropout off', x, y + 145, { size: 24, color: NEON.emerald });
  }
}

function hud(ctx, env, t) {
  const ci = KEYS[env.key];
  label(ctx, ci > 2 ? 'FINAL' : `ROUND ${ci + 1} / 3`, 80, 190, { size: 34, color: AC, spacing: 6 });
  label(ctx, 'BEAT THE CLOCK', 80, 240, { size: 24, color: DARK.dim, spacing: 6 });
  [0, 1, 2].forEach((i) => {
    const done = env.reached(`reveal${i + 1}`);
    const k = done ? easeOutBack(clamp(env.phase(`reveal${i + 1}`).local / 0.4)) : 0;
    const cx = W - 300 + i * 90, cy = 205;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.stroke();
    if (done) { ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fillStyle = CASES[i].col; ctx.fill(); ctx.restore(); }
  });
}

export default defineVideo({
  id: 33,
  accent: 'amber',
  backdrop: { style: 'scan', glow: 0.8, glowAt: [W * 0.5, H * 0.45] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: AC, alpha: 0.2, speed: 22, size: 3 });
    const ci = Math.min(2, KEYS[env.key]);
    const cs = CASES[ci];
    const k = env.key;
    hud(ctx, env, t);
    if (k === 'rules') {
      const ph = env.phase('rules');
      ring(ctx, CX, 640, 230, 1, AC, '5.0');
      bigType(ctx, 'NAME THAT', CX, 1010, { size: 104, p: clamp(ph.local / 0.5), mode: 'rise', glowColor: AC, color: DARK.ink });
      bigType(ctx, 'CURVE', CX, 1130, { size: 132, p: clamp((ph.local - 0.25) / 0.5), mode: 'scale', glowColor: AC, color: AC });
    } else if (k === 'score') {
      const ph = env.phase('score');
      const rows = [['HIGH + FLAT', 'UNDERFIT', NEON.coral], ['WIDENING GAP', 'OVERFIT', NEON.rose]];
      rows.forEach(([a, b, col], i) => {
        const q = clamp((ph.local - 0.1 - i * 1.3) / 0.5);
        const y = 480 + i * 330;
        glass(ctx, 90, y, W - 180, 260, { r: 40, accent: null, alpha: q });
        // mini curves
        const f = i === 0 ? CASES[0] : CASES[1];
        const mini = (fn, c) => { const pts = []; for (let j = 0; j <= 24; j++) { const u = j / 24; pts.push([140 + u * 320, y + 230 - clamp(fn(u) / 2.2) * 200]); } neonPath(ctx, pts, { colour: c, width: 6, p: easeOut(q), blur: 12 }); };
        mini(f.train, DARK.ink); mini(f.val, AC);
        text(ctx, a, 520, y + 110, { size: 42, weight: 700, family: 'mono', color: DARK.dim, alpha: q });
        glow(ctx, col, 24, () => text(ctx, b, 520, y + 190, { size: 82, weight: 800, family: 'display', color: col, alpha: q }));
      });
    } else {
      const isReveal = k.startsWith('reveal');
      const isClock = k.startsWith('clock');
      const isCase = k.startsWith('case');
      const drawP = isCase ? easeInOut(clamp(env.phase(k).local / Math.max(1.2, env.phase(k).dur * 0.8))) : 1;
      chart(ctx, cs, drawP, t, isClock);
      if (isCase || isClock) {
        const frac = isClock ? 1 - env.phase(k).p : 1;
        const secs = isClock ? 5 * frac : 5;
        const urgent = isClock && frac < 0.3;
        const col = urgent ? NEON.rose : AC;
        const sh = urgent ? Math.sin(t * 50) * 5 : 0;
        ctx.save(); ctx.translate(sh, 0);
        ring(ctx, CX, 1020, isClock ? 150 : 100, frac, col, secs.toFixed(1));
        ctx.restore();
        if (isCase) { const q = clamp((env.phase(k).local - 0.3) / 0.5); text(ctx, `CASE ${cs.n}`, CX, 1210, { size: 54, weight: 800, family: 'display', color: AC, align: 'center', alpha: q }); }
        if (isClock && frac < 0.02) { ctx.fillStyle = 'rgba(255,60,90,0.35)'; ctx.fillRect(0, 0, W, H); }
        if (isClock) label(ctx, 'ANSWER NOW', CX, 1240, { align: 'center', color: urgent ? NEON.rose : DARK.dim, size: 30, alpha: 0.6 + 0.4 * Math.sin(t * 8) });
      }
      if (isReveal) {
        const ph = env.phase(k);
        const pop = easeOutBack(clamp(ph.local / 0.45));
        ctx.save();
        ctx.translate(CX, 360); ctx.scale(pop, pop); ctx.rotate(-0.04 * (1 - pop) - 0.02);
        const col = cs.col;
        glow(ctx, col, 34, () => text(ctx, cs.name + (cs.n === 3 ? ' · NOT A PROBLEM' : '!'), 0, 0, { size: cs.n === 3 ? 58 : 100, weight: 800, family: 'display', color: col, align: 'center', stroke: null }));
        ctx.restore();
        inset(ctx, ci, easeOut(clamp((ph.local - 0.4) / 1.4)), t);
      }
    }
    if (env.beatIndex > 0) { const ph = env.phase(env.key); transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: AC }); }
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
