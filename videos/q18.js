// Q18 · "POV: Too Much Momentum" — format: pov. You are the ball; classical momentum overshoots, Nesterov peeks ahead.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text, camera, rng,
} from '../lib/kit.js';

const CX = W / 2;
const MU = 0.9, LR = 0.15, X0 = -3.4, N = 60;
const VIO = NEON.violet, ORG = NEON.coral, TEAL = NEON.teal, AMB = NEON.amber;

function simClassic() { let x = X0, v = 0; const o = [{ x, v: 0 }]; for (let i = 0; i < N; i++) { v = MU * v - LR * x; x += v; o.push({ x, v }); } return o; }
function simNest() { let x = X0, v = 0; const o = [{ x, v: 0 }]; for (let i = 0; i < N; i++) { v = MU * v - LR * (x + MU * v); x += v; o.push({ x, v }); } return o; }
const CL = simClassic(), NE = simNest();
const at = (P, s) => { const i = Math.min(Math.floor(s), P.length - 2), k = Math.min(s - i, 1); return { x: lerp(P[i].x, P[i + 1].x, k), v: lerp(P[i].v, P[i + 1].v, k) }; };

const sx = (x) => CX + x * 125;
const sy = (x) => 1070 - 52 * x * x;          // valley floor
const ballPos = (x) => [sx(x), sy(x) - 34];

function terrain(ctx, t, alpha = 1) {
  const pts = []; for (let i = 0; i <= 60; i++) { const x = -4 + i * (8 / 60); pts.push([sx(x), sy(x)]); }
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineTo(sx(4), 1200); ctx.lineTo(sx(-4), 1200); ctx.closePath();
  const g = ctx.createLinearGradient(0, 400, 0, 1200); g.addColorStop(0, 'rgba(185,131,255,0.20)'); g.addColorStop(1, 'rgba(185,131,255,0.02)');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  neonPath(ctx, pts, { colour: VIO, width: 8, blur: 24 });
  // contour grid hints
  ctx.save(); ctx.strokeStyle = 'rgba(185,131,255,0.12)'; ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(sx(i), sy(i)); ctx.lineTo(sx(i), 1200); ctx.stroke(); }
  ctx.restore();
}

function ball(ctx, x, v, { col = '#fff', trail = [], r = 34, blur = true } = {}) {
  const [bx, by] = ballPos(x);
  if (blur) {
    const sp = Math.min(Math.abs(v) * 1.0, 1.2);
    for (let k = 1; k <= 5; k++) {
      const [px] = ballPos(x - v * k * 0.22);
      const py = sy(x - v * k * 0.22) - 34;
      ctx.beginPath(); ctx.arc(px, py, r * (1 - k * 0.07), 0, 7); ctx.fillStyle = `rgba(255,255,255,${0.12 * sp * (1 - k / 6)})`; ctx.fill();
    }
  }
  glow(ctx, col, 36, () => { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fillStyle = col; ctx.fill(); });
  ctx.beginPath(); ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
}

function trailPath(ctx, P, s, col, width = 6, alpha = 1) {
  const pts = [];
  for (let i = 0; i <= Math.floor(s) && i < P.length; i++) pts.push(ballPos(P[i].x));
  const h = at(P, s); pts.push(ballPos(h.x));
  // lift trail: draw as arcs above terrain? simple polyline of ball centres
  ctx.save(); ctx.globalAlpha *= alpha;
  if (pts.length > 1) neonPath(ctx, pts, { colour: col, width, blur: 12 });
  ctx.restore();
}

function arrowV(ctx, x, y, dx, dy, col, w = 10) {
  const len = Math.hypot(dx, dy); if (len < 4) return;
  const ux = dx / len, uy = dy / len;
  neonPath(ctx, [[x, y], [x + dx, y + dy]], { colour: col, width: w, blur: 14 });
  ctx.save(); ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x + dx + ux * 24, y + dy + uy * 24); ctx.lineTo(x + dx - uy * 16, y + dy + ux * 16); ctx.lineTo(x + dx + uy * 16, y + dy - ux * 16); ctx.closePath(); ctx.fill(); ctx.restore();
}

/** POV frame: viewfinder corners, top caption, speed lines. */
function povHUD(ctx, t, sub, speed = 0) {
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  [[70, 130, 1, 1], [W - 70, 130, -1, 1], [70, 1160, 1, -1], [W - 70, 1160, -1, -1]].forEach(([x, y, a, b]) => {
    ctx.beginPath(); ctx.moveTo(x, y + b * 60); ctx.lineTo(x, y); ctx.lineTo(x + a * 60, y); ctx.stroke();
  });
  ctx.restore();
  glass(ctx, CX - 80, 140, 160, 60, { r: 30, accent: 'violet', rim: 0.6 });
  label(ctx, 'POV', CX, 181, { align: 'center', color: '#fff', size: 32, spacing: 6 });
  if (sub) label(ctx, sub, CX, 245, { align: 'center', color: VIO, size: 28 });
  if (speed > 0.15) {
    const r = rng(4); ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.25, speed * 0.15)})`; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) { const y = 300 + r() * 800, x = r() * W, l = 80 + speed * 120 * r(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l, y); ctx.stroke(); }
    ctx.restore();
  }
}

const STEPS_PER_BEAT = { classic: [0, 16], over: [16, 46] };

function shotPov(ctx, t, env) {
  const ph = env.phase('pov');
  ctx.save(); camera(ctx, { zoom: lerp(1.2, 1, easeOut(clamp(ph.local / 1.4))), t });
  terrain(ctx, t);
  ball(ctx, X0, 0, {});
  const [bx, by] = ballPos(X0);
  label(ctx, 'you', bx + 20, by - 70, { align: 'center', color: '#fff', size: 34 });
  ctx.restore();
  bigType(ctx, 'TOO MUCH', CX, 420, { size: 120, p: clamp(ph.local / 0.9), glowColor: VIO });
  bigType(ctx, 'MOMENTUM', CX, 560, { size: 120, p: clamp((ph.local - 0.3) / 0.9), glowColor: ORG, color: ORG });
  povHUD(ctx, t, null);
}

function shotFeel(ctx, t, env) {
  const ph = env.phase('feel');
  terrain(ctx, t);
  const [bx, by] = ballPos(X0);
  // tangent along terrain
  const slope = -52 * 2 * X0 * (1 / 125) * -1;   // dy/dx in screen
  void slope;
  const tx = 1, ty = (sy(X0 + 0.01) - sy(X0)) / (0.01 * 125);
  const tl = Math.hypot(tx, ty);
  const k1 = easeOutBack(clamp(env.cue('feel', 'slope') / 0.5));
  const k2 = easeOutBack(clamp(env.cue('feel', 'speed') / 0.5));
  if (k1 > 0) { arrowV(ctx, bx, by, (tx / tl) * 230 * k1, (ty / tl) * 230 * k1, ORG); label(ctx, 'slope pushes', bx + 40, by - 150 + 120, { size: 30, color: ORG, alpha: k1 }); }
  if (k2 > 0) { arrowV(ctx, bx, by - 70, 150 * k2, 0, TEAL); label(ctx, 'old speed', bx + 20, by - 110, { size: 30, color: TEAL, alpha: k2 }); }
  ball(ctx, X0, 0, {});
  povHUD(ctx, t, 'you feel the slope under you');
}

function shotClassic(ctx, t, env) {
  const ph = env.phase('classic');
  const [a, b] = STEPS_PER_BEAT.classic;
  const s = lerp(a, b, ph.p);
  const st = at(CL, s);
  terrain(ctx, t);
  trailPath(ctx, CL, s, ORG, 5, 0.6);
  ball(ctx, st.x, st.v, {});
  const [bx, by] = ballPos(st.x);
  const g = st.x; // slope at current point = x
  arrowV(ctx, bx, by - 80, -g * 60, 0, ORG, 8);
  if (Math.abs(st.v) > 0.05) arrowV(ctx, bx, by - 130, st.v * 90, 0, TEAL, 8);
  label(ctx, 'slope HERE  +  old speed', CX, 340, { align: 'center', color: DARK.ink, size: 36 });
  label(ctx, 'CLASSICAL', CX, 395, { align: 'center', color: ORG, size: 30, spacing: 8 });
  povHUD(ctx, t, null, Math.abs(st.v));
}

function shotOver(ctx, t, env) {
  const ph = env.phase('over');
  const [a, b] = STEPS_PER_BEAT.over;
  const s = lerp(a, b, easeOut(ph.p * 0.9 + 0.1 * ph.p));
  const st = at(CL, s);
  terrain(ctx, t);
  trailPath(ctx, CL, s, ORG, 5, 0.5);
  ball(ctx, st.x, st.v, {});
  // overshoot markers: positive side peaks
  let peaks = 0;
  for (let i = 2; i <= Math.floor(s); i++) if ((CL[i - 1].x - CL[i - 2].x) * (CL[i].x - CL[i - 1].x) < 0) peaks++;
  label(ctx, 'overshoots', CX, 340, { align: 'center', color: DARK.dim, size: 30 });
  text(ctx, `${peaks}`, CX, 470, { size: 130, weight: 800, family: 'mono', color: ORG, align: 'center' });
  const [bx, by] = ballPos(st.x);
  if (Math.abs(st.x) < 0.25 && Math.abs(st.v) > 0.3) label(ctx, 'WHOOSH', bx, by - 120, { align: 'center', color: '#fff', size: 44 });
  povHUD(ctx, t, null, Math.abs(st.v) * 1.3);
}

function shotPeek(ctx, t, env) {
  const ph = env.phase('peek');
  const S0 = 6;
  const st = CL[S0]; const x = st.x, v = st.v;
  terrain(ctx, t);
  ball(ctx, x, 0, { blur: false });
  const la = x + MU * v;
  const k = easeInOut(clamp(env.cue('peek', 'look') / 0.9));
  // dashed arc to lookahead
  const [bx, by] = ballPos(x), [lx, ly] = ballPos(la);
  if (k > 0) {
    ctx.save(); ctx.setLineDash([16, 14]); ctx.strokeStyle = VIO; ctx.lineWidth = 6; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + lx) / 2, Math.min(by, ly) - 190, lerp(bx, lx, k), lerp(by, ly, k) - Math.sin(k * Math.PI) * 0 );
    ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.55 * k; glow(ctx, VIO, 36, () => { ctx.beginPath(); ctx.arc(lx, ly, 34, 0, 7); ctx.strokeStyle = VIO; ctx.lineWidth = 6; ctx.stroke(); }); ctx.restore();
    label(ctx, 'where my speed puts me', Math.min(lx, 760), ly - 90, { align: 'center', color: VIO, size: 28, alpha: k });
  }
  arrowV(ctx, bx, by - 80, v * 120, 0, TEAL, 8);
  const q = clamp(env.cue('peek', 'Where') / 0.5);
  bigType(ctx, 'LOOK AHEAD', CX, 420, { size: 110, p: q, glowColor: VIO });
  povHUD(ctx, t, null);
}

function shotAhead(ctx, t, env) {
  const ph = env.phase('ahead');
  const S0 = 6, st = CL[S0], x = st.x, v = st.v, la = x + MU * v;
  terrain(ctx, t);
  const [bx, by] = ballPos(x), [lx, ly] = ballPos(la);
  ctx.save(); ctx.setLineDash([16, 14]); ctx.strokeStyle = 'rgba(185,131,255,0.5)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx, ly); ctx.stroke(); ctx.restore();
  ball(ctx, x, 0, { blur: false, col: 'rgba(255,255,255,0.6)' });
  glow(ctx, VIO, 36, () => { ctx.beginPath(); ctx.arc(lx, ly, 34, 0, 7); ctx.fillStyle = VIO; ctx.fill(); });
  const k = easeOutBack(clamp(env.cue('ahead', 'Measure') / 0.5));
  const tx = 1, ty = (sy(la + 0.01) - sy(la)) / (0.01 * 125), tl = Math.hypot(tx, ty);
  if (k > 0) { arrowV(ctx, lx, ly - 34, -(tx / tl) * 220 * k, -(ty / tl) * 220 * k, ORG); label(ctx, 'slope measured here', Math.min(lx, 760), ly - 150, { align: 'center', color: ORG, size: 30, alpha: k }); }
  label(ctx, 'NESTEROV', CX, 380, { align: 'center', color: VIO, size: 34, spacing: 10 });
  povHUD(ctx, t, null);
}

function shotBrake(ctx, t, env) {
  const ph = env.phase('brake');
  const s = lerp(6, 40, easeOut(ph.p));
  const sn = at(NE, s), sc = at(CL, s);
  terrain(ctx, t);
  trailPath(ctx, CL, s, ORG, 5, 0.35);
  trailPath(ctx, NE, s, VIO, 7, 1);
  ball(ctx, sc.x, sc.v, { col: 'rgba(255,122,69,0.55)', r: 26, blur: false });
  ball(ctx, sn.x, sn.v, { col: '#fff' });
  const k = clamp(env.cue('brake', 'brake') / 0.5);
  label(ctx, 'braking early', CX, 360, { align: 'center', color: VIO, size: 40, alpha: k });
  const hold = 40; const pkC = Math.max(...CL.slice(6, 40).map((q) => Math.abs(q.x))), pkN = Math.max(...NE.slice(6, 40).map((q) => Math.abs(q.x)));
  void hold; void pkC; void pkN;
  label(ctx, 'classical', 120, 1060, { color: ORG, size: 28 }); label(ctx, 'Nesterov', 120, 1100, { color: VIO, size: 28 });
  povHUD(ctx, t, null, Math.abs(sn.v));
}

function shotRule(ctx, t, env) {
  const ph = env.phase('rule');
  const rows = [['same velocity', 'velocity', TEAL], ['first order only', 'first-order', AMB], ['no Hessian', 'Hessian', NEON.rose], ['new: where the slope is read', 'where', VIO]];
  rows.forEach(([s, c, col], i) => {
    const k = easeOutBack(clamp((env.cue('rule', c) + 0.1) / 0.5));
    if (k <= 0) return;
    const y = 330 + i * 190;
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate((1 - clamp(k)) * 160, 0);
    glass(ctx, 100, y, W - 200, 150, { accent: i === 3 ? 'violet' : null, rim: i === 3 ? 0.9 : 0.2 });
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(170, y + 75, 16, 0, 7); ctx.fill();
    text(ctx, s, 215, y + 92, { size: i === 3 ? 48 : 54, weight: 700, color: i === 3 ? VIO : DARK.ink });
    ctx.restore();
  });
  povHUD(ctx, t, null);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const cl = easeInOut(clamp(ph.local / 1.5));
  terrain(ctx, t, 0.2);
  const sn = at(NE, 6 + ph.local * 3);
  const [lx, ly] = ballPos(CL[6].x + MU * CL[6].v);
  glow(ctx, VIO, 40, () => { ctx.beginPath(); ctx.arc(lx, ly, 40 * (0.8 + 0.2 * Math.sin(t * 4)), 0, 7); ctx.strokeStyle = VIO; ctx.lineWidth = 8; ctx.stroke(); });
  void sn; void cl;
  const L = [['DON’T ASK', 'ask', DARK.ink, 410], ['WHERE YOU ARE.', 'are', DARK.ink, 530], ['ASK WHERE YOU’RE', 'Ask', VIO, 700], ['ABOUT TO BE.', 'be', VIO, 820]];
  L.forEach(([s, c, col, y], i) => {
    const e = env.cue('lock', c);
    const p = clamp(e / 0.6 + 0.3);
    if (e < -0.3 && i > 1) return;
    if (i < 2 && ph.local < i * 0.5) return;
    bigType(ctx, s, CX, y, { size: 92, p, glowColor: col === VIO ? VIO : null, color: col });
  });
  povHUD(ctx, t, null);
}

const SHOTS = { pov: shotPov, feel: shotFeel, classic: shotClassic, over: shotOver, peek: shotPeek, ahead: shotAhead, brake: shotBrake, rule: shotRule, lock: shotLock };

export default defineVideo({
  id: 18,
  accent: 'violet',
  backdrop: { style: 'dots', glow: 0.8, glowAt: [W * 0.5, H * 0.45] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: VIO, alpha: 0.25, speed: 12, size: 2.5 });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0 && !['over'].includes(env.key)) transition(ctx, 0.5 + clamp(ph.local / 0.22) * 0.5, { kind: 'flash', colour: VIO });
    vignette(ctx, 0.8);
    grain(ctx, t, 0.05);
  },
});
