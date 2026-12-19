// Q150 · "The Rare Book Room" — info-theory-loss.
// A warm deep-green library, amber lamplight, drifting dust. Book height = probability,
// book glow = self-information (-log P). The real numbers run at module load:
// H(P) = 1.30, KL(P||Q) = 0.10, H(P,Q) = 1.40, and during the minimize beats the
// catalog Q really morphs toward P while KL is recomputed live and the decomposition
// bar shrinks. All timing keys off env phases/cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, withAlpha, bigType, grain, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const AMBER = '#FFB84D';
const AMBER_L = '#FFD98A';
const GREEN = '#3DF29A';
const CORAL = '#FF7A59';
const PALE = '#E8F5EC';
const DIM = '#9DB8A8';

// ── the real numbers ──────────────────────────────────────────────────────────
const P = [0.5, 0.25, 0.12, 0.08, 0.05];   // the collection
const Q = [0.3, 0.3, 0.2, 0.1, 0.1];       // the catalog
const ln = Math.log;
const H_P = -P.reduce((s, p) => s + p * ln(p), 0);                       // 1.30
const klOf = (q) => P.reduce((s, p, i) => s + p * ln(p / Math.max(1e-6, q[i])), 0); // 0.10 at Q
const ceOf = (q) => -P.reduce((s, p, i) => s + p * ln(Math.max(1e-6, q[i])), 0);   // 1.40 at Q
const infoOf = (p) => -ln(p);

// ── shelf geometry ────────────────────────────────────────────────────────────
const BW = 110, STEP = 150, BX0 = 185;
const bx = (i) => BX0 + i * STEP;
const bookH = (p) => 40 + p * 320;
const PLANK_A = 470, PLANK_B = 830;
const BOOK_COLS = ['#1F3D2B', '#274A33', '#1B3527', '#2E5539', '#22402E'];
const glowFor = (p) => clamp(infoOf(p) / 3, 0, 1.15);

const SHELF_A = { hook: 0.55, selfinfo: 0.05, entropy: 1, kl: 1, ce: 0.4, 'minimize-q': 0.8, 'minimize-a': 0.8, mle: 0.1, logloss: 0.08, lock: 0.22 };
const SHELF_B = { hook: 0.35, selfinfo: 0.05, entropy: 0, kl: 1, ce: 0.4, 'minimize-q': 0.8, 'minimize-a': 0.8, mle: 0.08, logloss: 0.06, lock: 0.18 };
const KICKER = {
  hook: 'THE RARE BOOK ROOM', selfinfo: 'SELF-INFORMATION', entropy: 'ENTROPY = AVERAGE SURPRISE',
  kl: 'KL DIVERGENCE', ce: 'CROSS-ENTROPY', 'minimize-q': 'MINIMIZE CROSS-ENTROPY',
  'minimize-a': 'MINIMIZE CROSS-ENTROPY', mle: 'MAXIMUM LIKELIHOOD', logloss: 'ONE-HOT LOG LOSS', lock: 'THE GRADIENT',
};

function shelfAlpha(env, which) {
  const map = which === 'a' ? SHELF_A : SHELF_B;
  const cur = map[env.key] ?? 0;
  const idx = env.beatIndex;
  const prevKey = idx > 0 ? env.beats[idx - 1].key : env.key;
  const prev = map[prevKey] ?? cur;
  return lerp(prev, cur, clamp(env.phase(env.key).local / 0.35));
}
function morphK(env) {
  if (!env.reached('minimize-q')) return 0;
  if (env.key === 'minimize-q') return 0.7 * easeInOut(clamp((env.phase('minimize-q').local - 0.3) / 2.2));
  if (env.key === 'minimize-a') return 0.7 + 0.3 * easeInOut(clamp(env.phase('minimize-a').local / 1.8));
  return 1;
}
const qNow = (env) => Q.map((q, i) => lerp(q, P[i], morphK(env)));

// ── props ─────────────────────────────────────────────────────────────────────
function drawBook(ctx, x, baseY, w, h, col, glow, alpha) {
  if (alpha <= 0.01 || h <= 1) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (glow > 0.02) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,184,77,0.9)';
    ctx.shadowBlur = 46 * glow;
    rr(ctx, x, baseY - h, w, h, 7);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }
  rr(ctx, x, baseY - h, w, h, 7);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x + 6, baseY - h + 14, w - 12, 5);
  ctx.fillRect(x + 6, baseY - 24, w - 12, 5);
  ctx.fillStyle = withAlpha(AMBER_L, 0.35 + 0.55 * clamp(glow));
  ctx.fillRect(x + w / 2 - 14, baseY - h + 34, 28, 4);
  ctx.restore();
}
function drawPlank(ctx, y, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#2A1F14';
  ctx.fillRect(64, y, 952, 18);
  ctx.fillStyle = 'rgba(255,184,77,0.35)';
  ctx.fillRect(64, y, 952, 3);
  ctx.restore();
}
function drawShelf(ctx, env, t, which) {
  const isA = which === 'a';
  const alpha = shelfAlpha(env, which);
  if (alpha <= 0.01) return;
  const baseY = isA ? PLANK_A : PLANK_B;
  const probs = isA ? P : qNow(env);
  probs.forEach((p, i) => {
    let glow = glowFor(isA ? P[i] : probs[i]) * (isA ? 1 : 0.8);
    if (isA && env.key === 'hook' && i === 4) glow = 1.5 + 0.3 * Math.sin(t * 3);
    drawBook(ctx, bx(i), baseY, BW, bookH(p), BOOK_COLS[i], glow, alpha);
  });
  drawPlank(ctx, baseY, alpha);
  probs.forEach((p, i) => {
    text(ctx, p.toFixed(2), bx(i) + BW / 2, baseY + 60, { size: 36, weight: 700, family: 'mono', color: '#C9E8D8', align: 'center', alpha });
  });
  // rotated row label in the left margin
  ctx.save();
  ctx.translate(100, isA ? 370 : 730);
  ctx.rotate(-Math.PI / 2);
  text(ctx, isA ? 'COLLECTION P' : 'CATALOG Q', 0, 0, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 3, alpha });
  ctx.restore();
}
function drawConnectors(ctx, env) {
  if (!env.reached('kl')) return;
  const a = Math.min(shelfAlpha(env, 'a'), shelfAlpha(env, 'b'));
  if (a <= 0.05) return;
  const q = qNow(env);
  const fade = 1 - morphK(env);
  const local = env.key === 'kl' ? env.phase('kl').local : 99;
  P.forEach((p, i) => {
    const build = env.key === 'kl' ? clamp((local - 0.4 - i * 0.15) / 0.5) : 1;
    const al = a * fade * build * (0.2 + Math.abs(p - q[i]) * 2.2);
    if (al <= 0.02) return;
    const x = bx(i) + BW / 2;
    const y1 = PLANK_A - bookH(p), y2 = PLANK_B - bookH(q[i]);
    ctx.save();
    ctx.globalAlpha = al;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(x, y1, 6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y2, 6, 0, TAU); ctx.fill();
    ctx.restore();
  });
}
function drawDust(ctx, t) {
  const r = rng(4);
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const x0 = r() * W, y0 = r() * H, sp = 6 + r() * 10, ph = r() * TAU, s = 1.5 + r() * 2.5;
    const y = ((y0 - t * sp) % H + H) % H;
    const x = x0 + Math.sin(t * 0.5 + ph) * 24;
    ctx.globalAlpha = 0.10 + 0.16 * (0.5 + 0.5 * Math.sin(t * 0.8 + ph));
    ctx.fillStyle = AMBER_L;
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ── beat scenes ───────────────────────────────────────────────────────────────
function drawKicker(ctx, env) {
  const s = KICKER[env.key];
  if (!s) return;
  text(ctx, s, 540, 172, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 5, alpha: clamp(env.phase(env.key).local / 0.4) });
}

function drawSelfInfo(ctx, env, t) {
  const local = env.phase('selfinfo').local;
  const baseY = 700;
  const k1 = easeOutBack(clamp((local - 0.2) / 0.6));
  const k2 = easeOutBack(clamp((local - 0.8) / 0.6));
  drawBook(ctx, 300, baseY, 130, bookH(0.5) * k1, BOOK_COLS[0], 0.35, 1);
  drawBook(ctx, 620, baseY, 130, bookH(0.05) * k2, BOOK_COLS[4], 0.85 + 0.15 * Math.sin(t * 3), 1);
  const bar = (x, val, k) => {
    const h = 420 * (val / 3) * k;
    if (h <= 1) return;
    const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    g.addColorStop(0, AMBER_L);
    g.addColorStop(1, withAlpha(AMBER, 0.25));
    rr(ctx, x, baseY - h, 44, h, 10);
    ctx.fillStyle = g;
    ctx.fill();
    text(ctx, `I = ${val.toFixed(2)}`, x + 22, baseY - h - 18, { size: 40, weight: 800, color: AMBER, align: 'center', alpha: clamp(k) });
  };
  bar(470, infoOf(0.5), clamp((local - 0.5) / 0.6));
  bar(790, infoOf(0.05), clamp((local - 1.1) / 0.6));
  const la = clamp((local - 0.4) / 0.5);
  text(ctx, 'P = 0.50', 365, 752, { size: 36, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: la });
  text(ctx, 'P = 0.05', 685, 752, { size: 36, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: la });
  text(ctx, 'COMMON', 365, 802, { size: 36, weight: 800, color: DIM, align: 'center', letterSpacing: 3, alpha: la });
  text(ctx, 'RARE', 685, 802, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 3, alpha: la });
  text(ctx, 'I = -log P', 540, 1090, { size: 48, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: clamp(env.cue('selfinfo', 'minus') / 0.4) });
}

function drawEntropyExtras(ctx, env) {
  const local = env.phase('entropy').local;
  P.forEach((p, i) => {
    const a = clamp((local - 0.3 - i * 0.15) / 0.4);
    if (a <= 0) return;
    text(ctx, infoOf(p).toFixed(2), bx(i) + BW / 2, PLANK_A - bookH(p) - 16, { size: 36, weight: 700, family: 'mono', color: AMBER_L, align: 'center', alpha: a });
  });
  const b = clamp((local - 1.4) / 0.5);
  if (b > 0) {
    ctx.save();
    ctx.globalAlpha = b;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(BX0, 556); ctx.lineTo(BX0, 568);
    ctx.lineTo(BX0 + 4 * STEP + BW, 568); ctx.lineTo(BX0 + 4 * STEP + BW, 556);
    ctx.stroke();
    ctx.restore();
    text(ctx, `H(P) = ${H_P.toFixed(2)}`, 540, 622, { size: 44, weight: 800, color: AMBER, align: 'center', alpha: b });
    text(ctx, 'H(P) = -sum P log P', 540, 1090, { size: 40, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: clamp((local - 1.8) / 0.5) });
  }
}

function drawKLText(ctx, env) {
  const local = env.phase('kl').local;
  text(ctx, `KL(P||Q) = ${klOf(Q).toFixed(2)}`, 540, 1000, { size: 44, weight: 800, color: AMBER, align: 'center', alpha: clamp((local - 1.0) / 0.5) });
  text(ctx, 'always zero or positive', 540, 1060, { size: 36, weight: 600, color: DIM, align: 'center', alpha: clamp((local - 1.5) / 0.5) });
}

function drawCEBar(ctx, env) {
  const local = env.key === 'ce' ? env.phase('ce').local : 99;
  const build = env.key === 'ce' ? easeOut(clamp((local - 0.2) / 1.0)) : 1;
  const buildK = env.key === 'ce' ? easeOut(clamp((local - 1.0) / 0.8)) : 1;
  const q = qNow(env);
  const kl = klOf(q), ce = ceOf(q);
  const x0 = 190, y = 980, h = 56, scale = 500;
  const wH = H_P * scale * build, wK = Math.max(0, kl * scale * buildK);
  const g = ctx.createLinearGradient(x0, y, x0, y + h);
  g.addColorStop(0, AMBER_L);
  g.addColorStop(1, '#E8A23D');
  rr(ctx, x0, y, Math.max(4, wH), h, 12);
  ctx.fillStyle = g;
  ctx.fill();
  if (wK > 1) {
    rr(ctx, x0 + wH, y, wK, h, 12);
    ctx.fillStyle = CORAL;
    ctx.fill();
  }
  text(ctx, `H(P) = ${H_P.toFixed(2)}`, x0 + wH / 2, y + 40, { size: 36, weight: 800, color: '#14261C', align: 'center', alpha: build });
  text(ctx, `KL = ${kl.toFixed(2)}`, 1016, y - 18, { size: 36, weight: 800, color: CORAL, align: 'right', alpha: buildK });
  const tot = wH + wK;
  ctx.save();
  ctx.globalAlpha = build;
  ctx.strokeStyle = PALE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y + h + 8); ctx.lineTo(x0, y + h + 20);
  ctx.lineTo(x0 + tot, y + h + 20); ctx.lineTo(x0 + tot, y + h + 8);
  ctx.stroke();
  ctx.restore();
  text(ctx, `H(P,Q) = ${ce.toFixed(2)}`, x0 + tot / 2, y + h + 66, { size: 44, weight: 800, color: PALE, align: 'center', alpha: build });
  if (env.key === 'ce') {
    text(ctx, 'H(P,Q) = H(P) + KL(P||Q)', 540, 235, { size: 40, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: clamp(local / 0.5) });
  } else {
    text(ctx, 'H(P,Q) = H(P) + KL(P||Q)', 540, 235, { size: 40, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: 1 });
  }
}

function drawMinTag(ctx, env) {
  text(ctx, 'P fixed: H(P) stays 1.30', 540, 930, { size: 40, weight: 800, color: AMBER, align: 'center', alpha: clamp(env.phase('minimize-a').local / 0.5) });
}

function drawMLE(ctx, env) {
  const local = env.phase('mle').local;
  const logCue = env.cue('mle', 'logs');
  const morph = clamp((logCue - 0.2) / 0.8);
  for (let i = 0; i < 5; i++) {
    const k = easeOutBack(clamp((local - 0.2 - i * 0.15) / 0.5));
    if (k <= 0) continue;
    const x = 105 + i * 180;
    ctx.save();
    ctx.translate(x + 80, 675);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    ctx.translate(-(x + 80), -675);
    rr(ctx, x, 620, 160, 110, 14);
    ctx.fillStyle = '#14261C';
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.5);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, `P(y${i + 1}|x)`, x + 80, 688, { size: 36, weight: 700, family: 'mono', color: PALE, align: 'center' });
    ctx.restore();
    const lk = easeOutBack(clamp((logCue - 0.1 - i * 0.12) / 0.5));
    if (lk > 0) {
      const py = lerp(520, 576, lk);
      rr(ctx, x + 45, py, 70, 40, 20);
      ctx.fillStyle = 'rgba(61,242,154,0.15)';
      ctx.fill();
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, 'log', x + 80, py + 30, { size: 36, weight: 800, color: GREEN, align: 'center' });
    }
    if (i < 4) {
      const isPlus = morph > 0.5;
      text(ctx, isPlus ? '+' : 'x', x + 170, 692, { size: 44, weight: 800, color: isPlus ? GREEN : AMBER, align: 'center', alpha: clamp(k) });
    }
  }
  text(ctx, 'max product  =  max sum of logs', 540, 830, { size: 40, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: clamp((logCue + 0.6) / 0.5) });
  text(ctx, 'same best weights', 540, 895, { size: 40, weight: 800, color: AMBER, align: 'center', alpha: clamp((logCue + 1.2) / 0.5) });
}

function drawLogLoss(ctx, env) {
  const local = env.phase('logloss').local;
  const baseY = 700, full = 320;
  text(ctx, 'averaged over samples = expected cross-entropy', 540, 240, { size: 36, weight: 600, color: DIM, align: 'center', alpha: clamp(local / 0.5) });
  const kT = easeOut(clamp((local - 0.2) / 0.7));
  const kP = easeOut(clamp((local - 0.7) / 0.7));
  // target bar (one-hot)
  const hT = full * kT;
  if (hT > 1) {
    rr(ctx, 340, baseY - hT, 120, hT, 10);
    ctx.fillStyle = 'rgba(61,242,154,0.12)';
    ctx.fill();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  text(ctx, 'y = 1', 400, 360, { size: 36, weight: 800, color: GREEN, align: 'center', alpha: kT });
  text(ctx, 'TRUE CLASS', 400, 748, { size: 36, weight: 800, color: DIM, align: 'center', letterSpacing: 2, alpha: kT });
  // prediction bar
  const hP = full * 0.7 * kP;
  if (hP > 1) {
    const g = ctx.createLinearGradient(0, baseY - hP, 0, baseY);
    g.addColorStop(0, AMBER_L);
    g.addColorStop(1, '#E8A23D');
    rr(ctx, 620, baseY - hP, 120, hP, 10);
    ctx.fillStyle = g;
    ctx.fill();
  }
  text(ctx, 'Q = 0.70', 680, 456, { size: 36, weight: 800, color: AMBER, align: 'center', alpha: kP });
  text(ctx, 'PREDICTION', 680, 748, { size: 36, weight: 800, color: DIM, align: 'center', letterSpacing: 2, alpha: kP });
  // the gap = the loss
  const gk = clamp((env.cue('logloss', 'one-hot') + 0.2) / 0.5);
  if (gk > 0) {
    ctx.save();
    ctx.globalAlpha = gk;
    ctx.strokeStyle = CORAL;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(768, baseY - full); ctx.lineTo(792, baseY - full);
    ctx.moveTo(780, baseY - full); ctx.lineTo(780, baseY - full * 0.7);
    ctx.moveTo(768, baseY - full * 0.7); ctx.lineTo(792, baseY - full * 0.7);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'loss = -log 0.70 = 0.36', 540, 812, { size: 40, weight: 800, color: CORAL, align: 'center', alpha: gk });
    text(ctx, 'one-hot target: only the true class counts', 540, 872, { size: 36, weight: 600, color: DIM, align: 'center', alpha: clamp((env.cue('logloss', 'one-hot') + 0.8) / 0.5) });
    text(ctx, 'L = -log Q(y)', 540, 1090, { size: 44, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: clamp((env.cue('logloss', 'one-hot') + 1.2) / 0.5) });
  }
}

function drawLock(ctx, env) {
  const local = env.phase('lock').local;
  text(ctx, 'softmax + cross-entropy gradient', 540, 430, { size: 40, weight: 700, color: PALE, align: 'center', alpha: clamp(local / 0.5) });
  bigType(ctx, 'p - y', 540, 600, {
    size: 150, weight: 800, color: AMBER, align: 'center',
    p: clamp((local - 0.3) / 0.8), mode: 'scale', glowColor: AMBER, glowBlur: 40,
  });
  text(ctx, 'prediction minus target', 540, 700, { size: 44, weight: 800, color: AMBER_L, align: 'center', alpha: clamp((local - 1.0) / 0.5) });
  text(ctx, 'dL/dz = p - y', 540, 1090, { size: 44, weight: 700, family: 'mono', color: PALE, align: 'center', alpha: clamp((local - 1.4) / 0.5) });
}

export default defineVideo({
  id: 150,
  backdrop: false,
  draw(ctx, t, env) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0C1F16');
    bg.addColorStop(1, '#081510');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const gl = ctx.createRadialGradient(220, 300, 60, 220, 300, 900);
    gl.addColorStop(0, 'rgba(255,184,77,0.13)');
    gl.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(0, Math.sin(t * 0.2) * 4);
    drawKicker(ctx, env);
    drawConnectors(ctx, env);
    drawShelf(ctx, env, t, 'a');
    drawShelf(ctx, env, t, 'b');
    if (env.key === 'selfinfo') drawSelfInfo(ctx, env, t);
    if (env.key === 'entropy') drawEntropyExtras(ctx, env);
    if (env.key === 'kl') drawKLText(ctx, env);
    if (env.key === 'ce' || env.key === 'minimize-q' || env.key === 'minimize-a') drawCEBar(ctx, env);
    if (env.key === 'minimize-a') drawMinTag(ctx, env);
    if (env.key === 'mle') drawMLE(ctx, env);
    if (env.key === 'logloss') drawLogLoss(ctx, env);
    if (env.key === 'lock') drawLock(ctx, env);
    drawDust(ctx, t);
    ctx.restore();
    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
