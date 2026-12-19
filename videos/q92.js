// Q92 · kung-fu-training — 70s martial-arts ink wash. Teacher = slow afterimage of the student (EMA).
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, text, rr, glow, grain, vignette } from '../lib/kit.js';

const INK = '#0b0908', PAPER = '#d9cba8', PAPER2 = '#b9a77c', SEAL = '#c4262e', GOLD = '#e0b84a', CX = W / 2;
const SERIF = '"Songti SC","STSong","Times New Roman",serif';
const f2 = (v) => v.toFixed(2);

// -------- numbers
const TL = [0.30, 0.10, 0.00].map((v) => v / 0.04), SL = [0.2, 0.1, 0].map((v) => v / 0.1);
const sm = (a) => { const m = Math.max(...a), e = a.map((v) => Math.exp(v - m)), s = e.reduce((x, y) => x + y); return e.map((v) => v / s); };
const PT = sm(TL), PS = sm(SL);
const HX = -PT.reduce((s, p, i) => s + p * Math.log(PS[i]), 0); // ~0.415

// -------- pieces
function backdrop(ctx, t, lit = 1) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  // ink mountains
  const r = rng(11);
  for (let L = 0; L < 3; L++) {
    ctx.fillStyle = `rgba(${40 + L * 14},${34 + L * 12},${30 + L * 10},${0.55})`;
    ctx.beginPath(); ctx.moveTo(0, 520 + L * 90);
    for (let x = 0; x <= W; x += 60) ctx.lineTo(x, 430 + L * 90 - Math.abs(Math.sin(x * 0.006 + L * 2)) * 150 - r() * 14);
    ctx.lineTo(W, 760); ctx.lineTo(0, 760); ctx.fill();
  }
  // moon seal
  glow(ctx, '#d9cba8', 40, () => { ctx.beginPath(); ctx.arc(840, 250, 64, 0, 7); ctx.fillStyle = `rgba(217,203,168,${0.55 * lit})`; ctx.fill(); });
  // dojo floor boards
  ctx.fillStyle = '#17110d'; ctx.fillRect(0, 1000, W, 220);
  ctx.strokeStyle = 'rgba(217,203,168,0.08)'; ctx.lineWidth = 3;
  for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(0, 1000 + i * 24); ctx.lineTo(W, 1000 + i * 24); ctx.stroke(); }
  // dark apron for caption bands
  const g = ctx.createLinearGradient(0, 1150, 0, 1240); g.addColorStop(0, 'rgba(11,9,8,0)'); g.addColorStop(1, INK);
  ctx.fillStyle = g; ctx.fillRect(0, 1150, W, 90); ctx.fillStyle = INK; ctx.fillRect(0, 1240, W, H - 1240);
  // top beam
  ctx.fillStyle = '#2a1a12'; ctx.fillRect(0, 100, W, 26); ctx.fillStyle = SEAL; ctx.fillRect(0, 126, W, 5);
}

// fighter silhouette (stick-brush) at pose angle a, centred (x,y) feet baseline
function fighter(ctx, x, y, s, a, color, alpha, lw = 18) {
  const L = 1.0;
  const hip = [x, y - 150 * s], sh = [x + Math.sin(a * 0.3) * 20 * s, y - 290 * s], hd = [sh[0] + 6 * s, sh[1] - 52 * s];
  const arm = (side) => { const ang = a * side + (side > 0 ? -0.2 : 0.5); return [sh[0] + Math.cos(ang - 1.2) * 110 * s * L * side * -1 * -1, sh[1] + Math.sin(ang) * 110 * s + 40 * s]; };
  const A1 = [sh[0] + 130 * s * Math.cos(a), sh[1] + 10 * s + 80 * s * Math.sin(a)], A2 = [sh[0] - 90 * s * Math.cos(a * 0.6), sh[1] + 70 * s];
  const F1 = [x - 80 * s - 18 * s * Math.sin(a), y], F2 = [x + 80 * s + 30 * s * Math.sin(a), y];
  void arm;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const seg = (p, q) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
  seg(hip, sh); seg(sh, A1); seg(sh, A2); seg(hip, F1); seg(hip, F2);
  ctx.beginPath(); ctx.arc(hd[0], hd[1], 30 * s, 0, 7); ctx.fill();
  ctx.restore();
}
const pose = (t) => 0.9 * Math.sin(t * 1.7) + 0.5 * Math.sin(t * 3.1);

function scroll(ctx, x, y, w, h, alpha = 1, label = '', col = PAPER) {
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.fillStyle = col; rr(ctx, x, y, w, h, 6); ctx.fill();
  ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 10, y - 10, w + 20, 14); ctx.fillRect(x - 10, y + h - 4, w + 20, 14);
  ctx.beginPath(); ctx.arc(x - 10, y - 3, 9, 0, 7); ctx.arc(x + w + 10, y - 3, 9, 0, 7); ctx.arc(x - 10, y + h + 3, 9, 0, 7); ctx.arc(x + w + 10, y + h + 3, 9, 0, 7); ctx.fill();
  if (label) text(ctx, label, x + w / 2, y + h + 56, { size: 36, weight: 700, family: 'serif', color: PAPER, align: 'center' });
  ctx.restore();
}

function seal(ctx, x, y, s, str, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(-0.06);
  ctx.fillStyle = SEAL; rr(ctx, -s / 2, -s / 2, s, s, 6); ctx.fill();
  text(ctx, str, 0, s * 0.17, { size: Math.max(36, s * 0.46), weight: 900, family: 'serif', color: '#f3e3c0', align: 'center' });
  ctx.restore();
}

function sub(ctx, str, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.font = `700 46px ${SERIF}`; ctx.textAlign = 'center';
  ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.strokeText(str, CX, 1150);
  ctx.fillStyle = '#f4e9a8'; ctx.fillText(str, CX, 1150); ctx.restore();
}

function bars(ctx, x, y, w, vals, col, label, scaleH = 180, a = 1, size = 30) {
  ctx.save(); ctx.globalAlpha *= a;
  const bw = w / vals.length;
  vals.forEach((v, i) => {
    const h = Math.max(4, v * scaleH);
    ctx.fillStyle = col; rr(ctx, x + i * bw + 12, y - h, bw - 24, h, 6); ctx.fill();
    text(ctx, f2(v).replace(/^0/, '0'), x + i * bw + bw / 2, y + 40, { size, weight: 700, family: 'mono', color: PAPER, align: 'center' });
  });
  ctx.fillStyle = PAPER2; ctx.fillRect(x, y, w, 4);
  text(ctx, label, x + w / 2, y - scaleH - 26, { size: 38, weight: 800, family: 'serif', color: col, align: 'center' });
  ctx.restore();
}

function textc(ctx, s, y, size = 44, color = PAPER, a = 1, family = 'mono') { text(ctx, s, CX, y, { size, weight: 800, family, color, align: 'center', alpha: a }); }
const k = (env, w, d = 0.4) => easeOut(clamp(env.cue(env.key, w) / d));

// -------- shots
function hook(ctx, t, env) {
  const p = env.phase('hook').local;
  backdrop(ctx, t, clamp(p / 1.2));
  const a = pose(t);
  fighter(ctx, CX, 1000, 1.5, a, '#050403', 1, 16);
  // piece of the move revealed through a scroll window
  scroll(ctx, 280, 300, 520, 420, easeOut(clamp((p - 0.6) / 0.5)), '', PAPER);
  ctx.save(); ctx.beginPath(); ctx.rect(280, 300, 520, 420); ctx.clip(); ctx.globalAlpha = easeOut(clamp((p - 0.8) / 0.5));
  fighter(ctx, CX, 1000, 1.5, a, '#050403', 1, 16); ctx.restore();
  seal(ctx, 880, 230, 110, '師', easeOutBack(clamp((p - 1.2) / 0.5)));
  textc(ctx, 'ONLY A PIECE. YET THE WHOLE.', 800, 46, GOLD, easeOut(clamp((p - 1.4) / 0.5)), 'serif');
}

function setup(ctx, t, env) {
  backdrop(ctx, t);
  const a = pose(t);
  const lag = pose(t - 0.9);
  // teacher: slow afterimage; student: sharp
  fighter(ctx, 330, 1000, 1.05, lag, '#8a7a5a', 0.55, 16);
  fighter(ctx, 750, 1000, 1.05, a, '#050403', 1, 16);
  glow(ctx, SEAL, 18, () => fighter(ctx, 750, 1000, 1.05, a, '#050403', 1, 16));
  text(ctx, 'TEACHER', 330, 640, { size: 46, weight: 900, family: 'serif', color: '#c9b98a', align: 'center', alpha: k(env, 'teacher') });
  text(ctx, 'STUDENT', 750, 640, { size: 46, weight: 900, family: 'serif', color: SEAL, align: 'center', alpha: k(env, 'student') });
  const ke = env.cue('setup', 'labels');
  const x = easeOutBack(clamp((ke) / 0.4));
  if (ke > -0.2) { seal(ctx, CX, 330, 130, '無', x); textc(ctx, 'NO LABELS · NO NEGATIVES', 470, 48, GOLD, x, 'serif'); }
  textc(ctx, 'DINO = self-distillation', 230, 52, PAPER, k(env, 'dino', 0.5), 'serif');
}

function crops(ctx, t, env) {
  backdrop(ctx, t);
  const p = env.phase('crops').local;
  // base image: simple dojo scene card
  const bx = 190, by = 230, bw = 700, bh = 560;
  ctx.fillStyle = PAPER2; rr(ctx, bx, by, bw, bh, 8); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
  ctx.fillStyle = '#7e6f4b'; ctx.beginPath(); ctx.moveTo(bx, by + 400); ctx.lineTo(bx + 220, by + 170); ctx.lineTo(bx + 420, by + 380); ctx.lineTo(bx + 560, by + 250); ctx.lineTo(bx + bw, by + 420); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh); ctx.fill();
  fighter(ctx, bx + 330, by + 520, 1.0, pose(t), '#0b0908', 1, 14);
  ctx.restore();
  const G = [[bx + 20, by + 20, 400, 400], [bx + 280, by + 140, 400, 400]];
  const Lc = [[bx + 60, by + 330, 170, 170], [bx + 480, by + 60, 170, 170], [bx + 260, by + 250, 170, 170], [bx + 20, by + 20, 170, 170]];
  const gk = easeOut(clamp(env.cue('crops', 'global') / 0.5)), lk = easeOut(clamp(env.cue('crops', 'local') / 0.5));
  ctx.lineWidth = 8;
  G.forEach(([x, y, w, h], i) => { ctx.save(); ctx.globalAlpha = gk; ctx.strokeStyle = GOLD; ctx.strokeRect(x, y, w, h); ctx.restore(); void i; });
  Lc.forEach(([x, y, w, h], i) => { ctx.save(); ctx.globalAlpha = lk * clamp((env.cue('crops', 'local') - i * 0.15) / 0.3); ctx.strokeStyle = SEAL; ctx.strokeRect(x, y, w, h); ctx.restore(); });
  text(ctx, '2 global · 224×224', 330, 880, { size: 42, weight: 800, family: 'serif', color: GOLD, align: 'left', alpha: gk });
  text(ctx, 'teacher sees only these', 330, 930, { size: 36, weight: 700, family: 'serif', color: PAPER2, align: 'left', alpha: gk });
  text(ctx, 'several local · 96×96', 330, 1010, { size: 42, weight: 800, family: 'serif', color: SEAL, align: 'left', alpha: lk });
  text(ctx, 'student sees all', 330, 1060, { size: 36, weight: 700, family: 'serif', color: PAPER2, align: 'left', alpha: lk });
  ctx.fillStyle = GOLD; ctx.fillRect(280, 850, 28, 28); ctx.fillStyle = SEAL; ctx.fillRect(280, 985, 28, 28);
  void p;
}

function temps(ctx, t, env) {
  backdrop(ctx, t);
  const sh = clamp(env.cue('temps', 'sharp') / 0.8);
  const sa = easeOut(clamp(env.phase('temps').local / 0.4));
  const soft = [0.5, 0.3, 0.2];
  const sharp = [0.9, 0.08, 0.02];
  const tv = soft.map((v, i) => lerp(v, sharp[i], easeInOut(sh)));
  bars(ctx, 110, 640, 380, soft, SEAL, 'STUDENT τ 0.1', 340, sa, 32);
  bars(ctx, 590, 640, 380, tv, GOLD, 'TEACHER τ 0.04', 340, sa, 32);
  const cc = easeOut(clamp(env.cue('temps', 'centred') / 0.5));
  if (cc > 0) { text(ctx, 'minus c (centred)', 780, 760, { size: 40, weight: 800, family: 'serif', color: GOLD, align: 'center', alpha: cc }); }
  textc(ctx, 'softer  ←  temperature  →  sharper', 190, 40, PAPER2, sa, 'serif');
}

function loss(ctx, t, env) {
  backdrop(ctx, t);
  const a = easeOut(clamp(env.phase('loss').local / 0.4));
  bars(ctx, 100, 560, 360, PT, GOLD, 'P_t', 260, a, 30);
  bars(ctx, 620, 560, 360, PS, SEAL, 'P_s', 260, a, 30);
  const ar = easeOut(clamp(env.cue('loss', 'cross') / 0.5));
  ctx.save(); ctx.globalAlpha = ar; ctx.strokeStyle = PAPER; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(470, 440); ctx.lineTo(610, 440); ctx.stroke();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(620, 440); ctx.lineTo(590, 420); ctx.lineTo(590, 460); ctx.fill(); ctx.restore();
  textc(ctx, 'H(P_t, P_s) = −Σ P_t log P_s', 760, 48, PAPER, ar, 'mono');
  // gradient flow only into student
  const kg = easeOut(clamp(env.cue('loss', 'gradient') / 0.5));
  if (kg > 0) {
    ctx.save(); ctx.globalAlpha = kg;
    for (let i = 0; i < 6; i++) { const yy = 620 + ((t * 120 + i * 60) % 340) * -1 + 340; ctx.fillStyle = SEAL; ctx.beginPath(); ctx.arc(800 + (i % 3) * 50 - 50, 840 + ((t * 140 + i * 50) % 220), 9, 0, 7); ctx.fill(); void yy; }
    ctx.restore();
    textc(ctx, 'gradient → student only', 930, 42, SEAL, kg, 'serif');
    textc(ctx, 'teacher: stop-grad', 990, 38, PAPER2, kg, 'serif');
  }
  seal(ctx, 130, 250, 100, '罰', a);
}

function example(ctx, t, env) {
  backdrop(ctx, t);
  const ph = env.phase(env.key);
  const two = env.key === 'ex2';
  const A = (w, d = 0.4) => (two && (w === 'teacher' || w === 'softmax') ? 1 : easeOut(clamp(env.cue(env.key, w) / d)));
  const row = (y, col, name, logits, tau, probs, show1, show2) => {
    text(ctx, name, 80, y, { size: 40, weight: 900, family: 'serif', color: col });
    text(ctx, `logits (${logits.join(', ')}) / ${tau}`, 80, y + 56, { size: 34, weight: 700, family: 'mono', color: PAPER, alpha: show1 });
    text(ctx, `= (${(logits.map((v) => v / tau)).map((v) => (+v.toFixed(1))).join(', ')})`, 80, y + 106, { size: 36, weight: 800, family: 'mono', color: col, alpha: show1 });
    text(ctx, `P = (${probs.map((v) => v.toFixed(4)).join(', ')})`, 80, y + 160, { size: 34, weight: 800, family: 'mono', color: PAPER, alpha: show2 });
    probs.forEach((v, i) => { ctx.save(); ctx.globalAlpha = show2; ctx.fillStyle = col; rr(ctx, 100 + i * 100, y + 300 - 110 * v, 70, 110 * v + 2, 5); ctx.fill(); ctx.restore(); });
  };
  row(190, GOLD, 'TEACHER  τ = 0.04', [0.30, 0.10, 0.00], 0.04, PT, A('teacher'), A('softmax'));
  void ph;
  const y2 = 620;
  text(ctx, 'STUDENT  τ = 0.1', 80, y2 + 0, { size: 40, weight: 900, family: 'serif', color: SEAL });
  const sa = A('student');
  text(ctx, 'logits (0.2, 0.1, 0) / 0.1', 80, y2 + 56, { size: 34, weight: 700, family: 'mono', color: PAPER, alpha: sa });
  text(ctx, '= (2, 1, 0)', 80, y2 + 106, { size: 36, weight: 800, family: 'mono', color: SEAL, alpha: sa });
  const sm2 = A('six');
  text(ctx, `P = (${PS.map((v) => v.toFixed(4)).join(', ')})`, 80, y2 + 160, { size: 34, weight: 800, family: 'mono', color: PAPER, alpha: sm2 });
  PS.forEach((v, i) => { ctx.save(); ctx.globalAlpha = sm2; ctx.fillStyle = SEAL; rr(ctx, 100 + i * 100, y2 + 300 - 110 * v, 70, 110 * v + 2, 5); ctx.fill(); ctx.restore(); });
  const l = A('loss', 0.5);
  if (l > 0) { seal(ctx, 800, 840, 200, 'H', easeOutBack(clamp(env.cue(env.key, 'loss') / 0.5))); textc(ctx, `H ≈ ${HX.toFixed(3)}`, 1090, 70, GOLD, l, 'mono'); }
}

function ema(ctx, t, env) {
  const two = env.key === 'ema2';
  backdrop(ctx, t);
  const p = env.phase(env.key).local;
  // student leaps, teacher trails
  const s = (tt) => ({ x: CX + 230 * Math.sin(tt * 1.3), a: pose(tt) });
  const st = s(t), N = 8;
  for (let i = N; i >= 1; i--) { const q = s(t - i * 0.12); fighter(ctx, lerp(q.x, st.x, 0), 1000, 1.05, q.a, '#c9b98a', 0.07 + 0.04 * (N - i), 14); }
  const te = s(t - 0.9);
  fighter(ctx, te.x * 0.5 + CX * 0.5, 1000, 1.05, te.a, '#c9b98a', 0.6, 16);
  fighter(ctx, st.x, 1000, 1.05, st.a, '#050403', 1, 16);
  glow(ctx, SEAL, 14, () => fighter(ctx, st.x, 1000, 1.05, st.a, '#050403', 1, 16));
  textc(ctx, 'θt ← λ θt + (1 − λ) θs', 210, 56, GOLD, easeOut(clamp(p / 0.5)), 'mono');
  textc(ctx, 'λ ≈ 0.996  →  1  (cosine schedule)', 290, 38, PAPER, two ? 1 : k(env, 'lambda', 0.5), 'mono');
  const ex = two ? easeOut(clamp(p / 0.4)) : 0;
  if (ex > 0) {
    ctx.fillStyle = 'rgba(11,9,8,0.8)'; ctx.fillRect(60, 380, 960, 210);
    textc(ctx, '0.996 × 1.0 + 0.004 × 2.0', 460, 48, PAPER, ex, 'mono');
    textc(ctx, '= 1.004', 550, 74, GOLD, easeOut(clamp(env.cue('ema2', 'moves') / 0.5)), 'mono');
  }
  if (two && env.cue('ema2', 'moves') > 0) { const a = easeOut(clamp(env.cue('ema2', 'moves') / 0.5)); seal(ctx, 900, 700, 110, '影', a); }
}

function collapse(ctx, t, env) {
  backdrop(ctx, t);
  const p = env.phase('collapse').local;
  const a = easeOut(clamp(p / 0.4));
  const cdom = easeOut(clamp(env.cue('collapse', 'centring') / 0.6)), shp = easeOut(clamp(env.cue('collapse', 'sharpening') / 0.6));
  // dominating dimension
  const dom = [0.82, 0.1, 0.05, 0.03], cen = [0.4, 0.25, 0.2, 0.15];
  const uni = [0.25, 0.25, 0.25, 0.25], good = [0.55, 0.2, 0.15, 0.1];
  const A1 = dom.map((v, i) => lerp(v, cen[i], cdom));
  const A2 = uni.map((v, i) => lerp(v, good[i], shp));
  bars(ctx, 80, 640, 420, A1, GOLD, 'one dimension wins', 300, a, 28);
  bars(ctx, 580, 640, 420, A2, SEAL, 'flat uniform', 300, a, 28);
  textc(ctx, 'CENTRING: subtract c', 760, 50, GOLD, cdom, 'serif');
  textc(ctx, 'SHARPENING: τt = 0.04', 830, 50, SEAL, shp, 'serif');
  textc(ctx, 'c ← 0.9 c + 0.1 · batch mean', 900, 40, PAPER, easeOut(clamp(env.cue('collapse', 'momentum') / 0.5)), 'mono');
  const tg = easeOut(clamp(env.cue('collapse', 'together') / 0.5));
  if (tg > 0) { seal(ctx, CX, 1010, 130, '勝', easeOutBack(tg)); textc(ctx, 'no collapse', 1120, 48, GOLD, tg, 'serif'); }
  textc(ctx, 'DANGER: COLLAPSE', 190, 56, SEAL, a, 'serif');
}

function payoff(ctx, t, env) {
  backdrop(ctx, t);
  const p = env.phase('payoff').local;
  // attention map over a scene
  const bx = 150, by = 230, bw = 780, bh = 560;
  ctx.fillStyle = PAPER2; rr(ctx, bx, by, bw, bh, 8); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
  ctx.fillStyle = '#7e6f4b'; ctx.fillRect(bx, by + 400, bw, 160);
  fighter(ctx, bx + 400, by + 520, 1.3, pose(t * 0.6), '#0b0908', 1, 16);
  const a = easeOut(clamp(env.cue('payoff', 'attention') / 0.8));
  const hm = ctx.createRadialGradient(bx + 400, by + 300, 10, bx + 400, by + 300, 260);
  hm.addColorStop(0, `rgba(196,38,46,${0.7 * a})`); hm.addColorStop(0.6, `rgba(224,184,74,${0.35 * a})`); hm.addColorStop(1, 'rgba(224,184,74,0)');
  ctx.fillStyle = hm; ctx.fillRect(bx, by, bw, bh);
  ctx.restore();
  ctx.strokeStyle = SEAL; ctx.lineWidth = 6; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 30; ctx.strokeRect(bx + 250, by + 150, 300, 390); ctx.setLineDash([]);
  textc(ctx, 'ATTENTION MAPS SEGMENT OBJECTS', 870, 40, GOLD, a, 'serif');
  const fz = easeOut(clamp(env.cue('payoff', 'frozen') / 0.5));
  textc(ctx, 'frozen backbone', 960, 54, PAPER, fz, 'serif');
  const vg = easeOut(clamp(env.cue('payoff', 'VGGT') / 0.5));
  if (vg > 0) { ctx.save(); ctx.globalAlpha = vg; rr(ctx, 160, 1000, 760, 110, 14); ctx.fillStyle = 'rgba(196,38,46,0.9)'; ctx.fill(); ctx.restore(); textc(ctx, 'VGGT ← DINO patch features', 1075, 46, '#f3e3c0', vg, 'serif'); }
  void p;
}

function lock(ctx, t, env) {
  const p = env.phase('lock').local;
  backdrop(ctx, t);
  const a = pose(t);
  fighter(ctx, 360, 1000, 1.3, a, '#050403', 1, 16);
  fighter(ctx, 720, 1000, 1.3, pose(t - 0.9), '#8a7a5a', 0.55, 16);
  seal(ctx, CX, 330, 170, '道', easeOutBack(clamp(p / 0.5)));
  textc(ctx, 'THE MASTER', 540, 70, PAPER, easeOut(clamp((p - 0.4) / 0.4)), 'serif');
  textc(ctx, 'IS THE STUDENT\'S SHADOW', 620, 52, GOLD, easeOut(clamp((p - 0.9) / 0.4)), 'serif');
}

const SHOTS = { hook, setup, crops, temps, loss, ex1: example, ex2: example, ema, ema2: ema, collapse, payoff, lock };

export default defineVideo({
  id: 92,
  backdrop: false,
  draw(ctx, t, env) {
    (SHOTS[env.key] || lock)(ctx, t, env);
    sub(ctx, '', 0);
    vignette(ctx, 0.75);
    grain(ctx, t, 0.12);
  },
});
