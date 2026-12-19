// Q74 · "Prediction Minus Target" — format: tug-of-war. Wooden arena, rope physics, force arrows.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, grain, vignette } from '../lib/kit.js';

const CX = W / 2;
const RED = '#E8412F', BLUE = '#2F8CFF', GOLD = '#FFD23F', WOOD = '#2E1B0E', CREAM = '#FFF3DA';
const P0 = [0.6652, 0.2447, 0.0900];
const Y = [1, 0, 0];
const LANE = [560, 810, 1060];
const NAMES = ['CLASS 1 · TRUE', 'CLASS 2', 'CLASS 3'];
const SCALE = 520; // px of knot travel per unit force difference

function arena(ctx, t) {
  ctx.fillStyle = WOOD; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) {
    const x = i * 64 - 10;
    ctx.fillStyle = i % 2 ? '#352011' : '#2A180B'; ctx.fillRect(x, 0, 62, H);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 62, 0, 2, H);
    // grain streaks
    ctx.fillStyle = 'rgba(255,200,140,0.04)'; ctx.fillRect(x + 12 + (i * 7) % 20, 0, 3, H);
  }
  // spot light cone
  const g = ctx.createRadialGradient(CX, 700, 80, CX, 700, 900);
  g.addColorStop(0, 'rgba(255,230,170,0.22)'); g.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 1250);
  const b = ctx.createLinearGradient(0, 1130, 0, 1280); b.addColorStop(0, 'rgba(10,5,2,0)'); b.addColorStop(1, 'rgba(10,5,2,1)');
  ctx.fillStyle = b; ctx.fillRect(0, 1130, W, 790);
  void t;
}

function skew(ctx, str, x, y, o) {
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -0.18, 1, 0, 0);
  text(ctx, str, 0, 0, { family: 'display', weight: 800, align: 'center', ...o });
  ctx.restore();
}

function figure(ctx, x, footY, ropeY, dir, col, sc, lean, bob) {
  // dir=-1: faces right toward knot from left side? figure pulls away from knot (leans back)
  ctx.save(); ctx.translate(x, footY); ctx.scale(sc, sc);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const lx = -dir * lean * 60; // lean away from knot
  const hipY = -90, shY = -190 + bob, headY = -235 + bob;
  ctx.beginPath(); ctx.moveTo(lx * 0.2, hipY); ctx.lineTo(lx, shY); ctx.stroke(); // torso
  ctx.beginPath(); ctx.arc(lx * 1.2, headY, 24, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(lx * 0.2, hipY); ctx.lineTo(-dir * 10 - 30, 0); ctx.moveTo(lx * 0.2, hipY); ctx.lineTo(dir * 40 + 20, 0); ctx.stroke(); // legs
  const handX = -dir * -(-40);
  void handX;
  const hx = dir * -70 * -1 * -1; // hands toward knot
  ctx.beginPath(); ctx.moveTo(lx, shY + 10); ctx.lineTo(-hx * 0 + (-dir) * -80, ropeY - footY + 0); ctx.stroke();
  ctx.restore();
}

function lane(ctx, t, i, p, y, opts) {
  const { dim = 1, knotOff = 0, showForces = true, wob = 0, labelNet = null, hl = null } = opts;
  const cy = LANE[i];
  const kx = CX + knotOff;
  ctx.save(); ctx.globalAlpha *= dim;
  // floor line
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(40, cy + 82, W - 80, 10);
  // centre mark
  ctx.fillStyle = 'rgba(255,243,218,0.5)'; ctx.fillRect(CX - 3, cy - 70, 6, 150);
  // rope (slight sag)
  const ropeY = cy - 6;
  ctx.beginPath(); ctx.moveTo(60, ropeY);
  ctx.quadraticCurveTo(kx, ropeY + 10 + wob * 8, W - 60, ropeY);
  ctx.lineWidth = 14; ctx.strokeStyle = '#D9B87A'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.setLineDash([6, 12]); ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(80,50,20,0.55)'; ctx.stroke(); ctx.setLineDash([]);
  // teams
  const lf = p, rf = y;
  for (let n = 0; n < 3; n++) {
    const sl = 0.55 + 0.45 * lf, sr = 0.55 + 0.45 * rf;
    const bob = Math.sin(t * 6 + n) * 3 * (lf + rf);
    // left team (prediction)
    ctx.save(); ctx.globalAlpha *= hl === 'y' ? 0.25 : 1;
    figure(ctx, 130 + n * 130 + (lf - rf) * -40, cy + 80, ropeY, -1, RED, sl * 0.95, 0.3 + lf * 0.9, bob);
    ctx.restore();
    ctx.save(); ctx.globalAlpha *= hl === 'p' ? 0.25 : 1;
    figure(ctx, W - 130 - n * 130 + (lf - rf) * -40, cy + 80, ropeY, 1, BLUE, sr * 0.95, 0.3 + rf * 0.9, bob);
    ctx.restore();
  }
  // knot flag
  ctx.save(); ctx.translate(kx, ropeY + 4 + wob * 4);
  ctx.fillStyle = '#FF1E1E'; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -64); ctx.lineTo(46, -48 + Math.sin(t * 9) * 3); ctx.lineTo(0, -34); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = CREAM; ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -64); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 4, 17, 0, 7); ctx.fillStyle = '#FF1E1E'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = CREAM; ctx.stroke();
  ctx.restore();
  // force arrows
  if (showForces) {
    const Ln = 330 * lf, Rn = 330 * rf;
    arrowH(ctx, kx - 28, cy - 112, kx - 28 - Ln, RED, lf > 0.02 ? 'p=' + lf.toFixed(3) : '');
    arrowH(ctx, kx + 28, cy - 112, kx + 28 + Rn, BLUE, rf > 0.02 ? 'y=' + rf.toFixed(0) : '');
  }
  text(ctx, NAMES[i], 70, cy - 170 + 40, { size: 34, family: 'display', weight: 800, color: CREAM, alpha: 0.9 });
  if (labelNet != null) {
    const v = labelNet;
    arrowH(ctx, kx, cy - 40, kx - v * 520, v < 0 ? BLUE : RED, '');
    const neg = v < 0;
    rr(ctx, CX - 230, cy + 94 - 6, 460, 62, 16); ctx.fillStyle = neg ? BLUE : RED; ctx.fill();
    text(ctx, `p - y = ${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(3)}`, CX, cy + 140, { size: 44, family: 'mono', weight: 800, color: '#fff', align: 'center' });
  }
  ctx.restore();
}

function arrowH(ctx, x0, y, x1, col, lab) {
  if (Math.abs(x1 - x0) < 6) return;
  const d = Math.sign(x1 - x0);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1 - d * 22, y); ctx.lineWidth = 12; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 - d * 34, y - 22); ctx.lineTo(x1 - d * 34, y + 22); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  if (lab) text(ctx, lab, (x0 + x1) / 2, y - 22, { size: 36, family: 'mono', weight: 800, color: CREAM, align: 'center' });
}

function wobble(l, target) { return target * (1 - Math.exp(-3.2 * l) * Math.cos(11 * l)); }

function banner(ctx, str, sub, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  skew(ctx, str, CX, 260, { size: 92, color: CREAM, stroke: '#000', strokeWidth: 16 });
  if (sub) text(ctx, sub, CX, 335, { size: 44, family: 'mono', weight: 700, color: col, align: 'center' });
  ctx.restore();
}

export default defineVideo({
  id: 74,
  backdrop: false,
  draw(ctx, t, env) {
    arena(ctx, t);
    const key = env.key;
    const l = env.phase(key).local;
    const equal = (i) => (Y[i] - P0[i]) * SCALE;
    const off = (i, ll) => wobble(ll, equal(i));
    if (key === 'hook') {
      const k = easeOutBack(clamp(l / 0.4));
      ctx.save(); ctx.translate(CX, 250); ctx.scale(k, k);
      skew(ctx, 'p - y', 0, 60, { size: 230, color: GOLD, stroke: '#000', strokeWidth: 26 });
      ctx.restore();
      text(ctx, 'THE CLEANEST GRADIENT IN DEEP LEARNING', CX, 372, { size: 34, family: 'display', weight: 800, color: CREAM, align: 'center', letterSpacing: 3, alpha: clamp((l - 0.4) / 0.4) });
      lane(ctx, t, 0, P0[0], 1, { showForces: false, knotOff: off(0, l) });
      lane(ctx, t, 1, P0[1], 0, { showForces: false, knotOff: off(1, l) });
      lane(ctx, t, 2, P0[2], 0, { showForces: false, knotOff: off(2, l) });
    } else if (key === 'teams') {
      banner(ctx, 'ONE ROPE PER CLASS', 'prediction p_k  vs  truth y_k', GOLD);
      text(ctx, 'PREDICTION', 190, 400, { size: 40, family: 'display', weight: 800, color: RED, align: 'center', alpha: clamp(env.cue('teams', 'prediction') / 0.3 + 0.2) });
      text(ctx, 'TRUTH', W - 190, 400, { size: 40, family: 'display', weight: 800, color: BLUE, align: 'center', alpha: clamp(env.cue('teams', 'truth') / 0.3) });
      const a = clamp(l / 0.6);
      for (let i = 0; i < 3; i++) {
        const showY = clamp(env.cue('teams', 'truth') / 0.3);
        lane(ctx, t, i, P0[i] * easeOut(a), Y[i] * showY, { knotOff: 0, wob: 0, showForces: true });
      }
    } else if (key === 'log' || key === 'softmax') {
      const hlt = key === 'log' ? 'y' : 'p';
      banner(ctx, 'L = -z_c + ln Σ e^z', key === 'log' ? 'first term:  ∂/∂z_k (-z_c) = -y_k' : 'second term:  ∂/∂z_k ln Σ e^z = p_k', key === 'log' ? BLUE : RED);
      for (let i = 0; i < 3; i++) lane(ctx, t, i, P0[i], Y[i], { knotOff: off(i, 10), hl: hlt === 'y' ? 'p' : 'y', dim: 1 });
    } else if (key === 'net') {
      banner(ctx, 'NET FORCE = p - y', 'the gradient on every logit', GOLD);
      for (let i = 0; i < 3; i++) {
        const ll = Math.max(0, l - i * 0.35);
        const net = P0[i] - Y[i];
        lane(ctx, t, i, P0[i], Y[i], { showForces: false, knotOff: wobble(ll, equal(i)), wob: Math.sin(ll * 11) * Math.exp(-3 * ll), labelNet: clamp(env.cue('net', 'Net') + 0.5 - i * 0.2) >= 0 && ll > 0.4 ? net : null });
      }
    } else {
      // settle: p → y, rope stops
      const k = easeInOut(clamp((l - 0.3) / (Math.max(2, env.phase('settle').dur - 1.5))));
      banner(ctx, k > 0.98 ? 'p = y · ROPE STOPS' : 'GRADIENT DESCENT', k > 0.98 ? 'gradient = 0' : 'true logit ↑   others ↓', k > 0.98 ? '#7DFF9A' : GOLD);
      for (let i = 0; i < 3; i++) {
        const p = lerp(P0[i], Y[i], k);
        lane(ctx, t, i, p, Y[i], { knotOff: (Y[i] - p) * SCALE, labelNet: i === 0 ? null : null });
        const up = i === 0;
        const ax = 980, ay = LANE[i] + 20;
        if (k < 0.98) { ctx.save(); ctx.translate(ax - 20, ay + 90); ctx.fillStyle = up ? '#7DFF9A' : '#FF8A8A'; ctx.beginPath(); if (up) { ctx.moveTo(0, -26); ctx.lineTo(24, 10); ctx.lineTo(-24, 10); } else { ctx.moveTo(0, 26); ctx.lineTo(24, -10); ctx.lineTo(-24, -10); } ctx.fill(); ctx.restore(); }
      }
    }
    vignette(ctx, 0.5); grain(ctx, t, 0.05);
  },
});
