// Q148 · "The Division Trap" — cross-validation.
// A game-show stage: 8 team podiums of 50 contestant dots each. A spotlight rotates
// the judges' podium (validation) while the other seven train. The trap beat really
// builds the arithmetic: 400/8 = 50 is the FOLD size; one bar of 50 lifts out as
// validation, leaving 7 bars = 350 training. All timing keys off env phases/cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, rng, rr, text, withAlpha, bigType, counter, grain, vignette,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const AMBER = '#FFC23D';
const CYAN = '#4DD2E1';
const RED = '#FF4D5E';
const INK = '#E8ECFF';
const TEAMS = ['#FF5D5D', '#FFB03A', '#FFE14D', '#5DD97A', '#4DD2E1', '#5D8BFF', '#B06BFF', '#FF6BCB'];
const SCORES = [0.82, 0.78, 0.85, 0.80, 0.83, 0.79, 0.84, 0.77]; // mean 0.81, std 0.03
const cxOf = (i) => 118 + i * 112;
const CARD_Y = 762;

function judgeIdx(env) {
  const k = env.key;
  if (k === 'round') return Math.min(2, Math.floor(env.phase('round').p * 3));
  if (k === 'rotate') return Math.min(7, Math.floor(env.phase('rotate').p * 8));
  return -1;
}

// continuous 0..8: how many fold scores are on the board
function fillF(env) {
  if (env.reached('score')) return 8;
  if (env.key === 'rotate') return env.phase('rotate').p * 8;
  return 0;
}

function counters(env) {
  if (!env.reached('round')) return null;
  if (env.key === 'round') {
    const k = easeOut(clamp(env.phase('round').local / 1.4));
    const train = Math.round(lerp(400, 350, k));
    return { train, val: 400 - train };
  }
  return { train: 350, val: 50 };
}

function drawBackdrop(ctx, t) {
  ctx.fillStyle = '#0A0E24';
  ctx.fillRect(0, 0, W, 1000);
  const g = ctx.createRadialGradient(540, 260, 40, 540, 260, 900);
  g.addColorStop(0, 'rgba(255,194,61,0.10)');
  g.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 1000);
  // sunburst
  ctx.save();
  ctx.translate(540, -80);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + t * 0.05;
    const w = 0.035;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - w) * 1500, Math.sin(a - w) * 1500);
    ctx.lineTo(Math.cos(a + w) * 1500, Math.sin(a + w) * 1500);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // glossy floor
  const fg = ctx.createLinearGradient(0, 1000, 0, H);
  fg.addColorStop(0, '#101736');
  fg.addColorStop(1, '#070A18');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1000, W, H - 1000);
  ctx.fillStyle = 'rgba(255,194,61,0.25)';
  ctx.fillRect(0, 998, W, 3);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 - i * 0.006})`;
    ctx.fillRect(0, 1012 + i * 18, W, 2);
  }
}

function drawScoreboard(ctx, env, t) {
  const k = env.reached('hook') ? clamp(env.phase('hook').local / 0.6) : 0;
  text(ctx, 'K-FOLD CROSS-VALIDATION', W / 2, 182, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 5, alpha: k });
  const f = fillF(env);
  for (let i = 0; i < 8; i++) {
    const x = 82 + i * 116;
    const a = clamp(f - i);
    rr(ctx, x, 225, 104, 110, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = a > 0 ? withAlpha(TEAMS[i], 0.8) : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = a > 0 ? 3 : 2;
    ctx.stroke();
    text(ctx, `F${i + 1}`, x + 52, 268, { size: 36, weight: 800, color: withAlpha(TEAMS[i], 0.85), align: 'center' });
    if (a > 0) {
      const s = easeOutBack(a);
      ctx.save();
      ctx.translate(x + 52, 318);
      ctx.scale(Math.max(0.01, s), Math.max(0.01, s));
      text(ctx, SCORES[i].toFixed(2), 0, 0, { size: 44, weight: 800, color: INK, align: 'center' });
      ctx.restore();
    }
  }
  // mean / std
  if (env.reached('score')) {
    let mean = '0.81', std = '0.03';
    if (env.key === 'score') {
      const kk = easeOut(clamp((env.phase('score').local - 0.6) / 1.6));
      mean = (0.81 * kk).toFixed(2);
      std = (0.03 * kk).toFixed(2);
    }
    text(ctx, `MEAN ${mean}     STD ${std}`, W / 2, 392, { size: 44, weight: 800, color: AMBER, align: 'center' });
  }
}

function drawPodium(ctx, env, t, i, judge, dim) {
  const cx = cxOf(i);
  const rise = env.is('hook') ? easeOutBack(clamp((env.phase('hook').local - 0.05 - i * 0.08) / 0.7)) : 1;
  ctx.save();
  ctx.globalAlpha *= dim;
  ctx.translate(0, (1 - rise) * 320);
  const isJudge = judge === i;
  // training rim
  if (!isJudge && judge >= 0) {
    ctx.strokeStyle = withAlpha(CYAN, 0.22 + 0.14 * Math.sin(t * 4 + i));
    ctx.lineWidth = 3;
    rr(ctx, cx - 51, CARD_Y - 5, 102, 134, 18);
    ctx.stroke();
  }
  // card
  rr(ctx, cx - 46, CARD_Y, 92, 124, 14);
  ctx.fillStyle = '#141B36';
  ctx.fill();
  ctx.strokeStyle = isJudge ? AMBER : withAlpha(TEAMS[i], 0.55);
  ctx.lineWidth = isJudge ? 4 : 2.5;
  ctx.stroke();
  // 50 contestant dots
  for (let k = 0; k < 50; k++) {
    let appear = 1;
    if (env.is('hook')) {
      appear = easeOutBack(clamp((env.phase('hook').local - 0.55 - i * 0.08 - k * 0.005) / 0.3));
    }
    if (appear <= 0) continue;
    const col = k % 10, row = Math.floor(k / 10);
    ctx.beginPath();
    ctx.arc(cx - 37.8 + col * 8.4, CARD_Y + 22 + row * 20, 3.4 * Math.min(1.15, appear), 0, TAU);
    ctx.fillStyle = isJudge ? AMBER : TEAMS[i];
    ctx.fill();
  }
  // pedestal
  ctx.beginPath();
  ctx.moveTo(cx - 46, 886);
  ctx.lineTo(cx + 46, 886);
  ctx.lineTo(cx + 54, 1000);
  ctx.lineTo(cx - 54, 1000);
  ctx.closePath();
  ctx.fillStyle = '#1A2340';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(i + 1), cx, 966, { size: 52, weight: 800, color: isJudge ? AMBER : INK, align: 'center' });
  // judges pill
  if (isJudge) {
    const s = 1 + 0.04 * Math.sin(t * 7);
    ctx.save();
    ctx.translate(cx, 729);
    ctx.scale(s, s);
    rr(ctx, -80, -23, 160, 46, 23);
    ctx.fillStyle = '#2A1F0E';
    ctx.fill();
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'JUDGES', 0, 13, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 2 });
    ctx.restore();
  }
  ctx.restore();
}

function drawCone(ctx, t, i) {
  const cx = cxOf(i);
  const g = ctx.createLinearGradient(0, 400, 0, 770);
  g.addColorStop(0, 'rgba(255,194,61,0.26)');
  g.addColorStop(1, 'rgba(255,194,61,0.03)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 400);
  ctx.lineTo(cx + 22, 400);
  ctx.lineTo(cx + 80, 768);
  ctx.lineTo(cx - 80, 768);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, 1002, 92, 16, 0, 0, TAU);
  ctx.fillStyle = 'rgba(255,194,61,0.16)';
  ctx.fill();
}

function drawHookZone(ctx, env) {
  const local = env.phase('hook').local;
  const v = Math.round(Number(counter(0, 400, clamp(local / 1.5))));
  text(ctx, String(v), W / 2, 545, { size: 120, weight: 800, color: AMBER, align: 'center' });
  text(ctx, 'CONTESTANTS', W / 2, 605, { size: 40, weight: 800, color: INK, align: 'center', letterSpacing: 6, alpha: clamp((local - 0.3) / 0.5) });
  text(ctx, '8 teams of 50', W / 2, 672, { size: 44, weight: 800, color: CYAN, align: 'center', alpha: clamp(env.cue('hook', 'eight') / 0.4) });
}

function drawSetupZone(ctx, env) {
  const local = env.phase('setup').local;
  bigType(ctx, '400 / 8 = 50', W / 2, 535, { size: 88, weight: 800, color: '#FFFFFF', align: 'center', p: clamp(local / 1.7), mode: 'type' });
  text(ctx, 'FOLD SIZE', W / 2, 605, { size: 40, weight: 800, color: AMBER, align: 'center', letterSpacing: 6, alpha: clamp(env.cue('setup', 'fifty') / 0.4) });
}

function drawTrapZone(ctx, env) {
  const eqA = clamp(env.cue('trap', 'trap') / 0.4);
  // wrong equation
  text(ctx, 'TRAIN = 400 / 8', W / 2, 500, { size: 52, weight: 800, color: '#FF8A8A', align: 'center', alpha: eqA });
  const xp = clamp((env.cue('trap', 'not') - 0.2) / 0.6);
  if (xp > 0) {
    ctx.save();
    ctx.strokeStyle = RED;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(338, 460);
    ctx.lineTo(lerp(338, 742, clamp(xp * 2)), lerp(460, 514, clamp(xp * 2)));
    ctx.stroke();
    if (xp > 0.5) {
      const x2 = clamp((xp - 0.5) * 2);
      ctx.beginPath();
      ctx.moveTo(742, 460);
      ctx.lineTo(lerp(742, 338, x2), lerp(460, 514, x2));
      ctx.stroke();
    }
    ctx.restore();
    text(ctx, 'WRONG', 1000, 508, { size: 40, weight: 800, color: RED, align: 'right', alpha: clamp((env.cue('trap', 'not') - 0.8) / 0.4) });
  }
  // the eight folds as bars of 50
  const barBase = env.cue('trap', 'four');
  const lift = easeOutBack(clamp((env.cue('trap', 'held') - 0.2) / 0.7));
  const ROW_Y = 725;
  for (let i = 0; i < 8; i++) {
    const a = easeOutBack(clamp((barBase - 0.3 - i * 0.12) / 0.4));
    if (a <= 0) continue;
    const x = 98 + i * 112;
    const isLifted = i === 2;
    const y = ROW_Y - (isLifted ? 85 * lift : 0);
    ctx.save();
    ctx.translate(x + 50, y + 32);
    ctx.scale(Math.max(0.01, a), Math.max(0.01, a));
    ctx.translate(-(x + 50), -(y + 32));
    rr(ctx, x, y, 100, 64, 10);
    ctx.fillStyle = isLifted ? AMBER : withAlpha(TEAMS[i], 0.85);
    ctx.fill();
    if (isLifted && lift > 0.05) {
      ctx.shadowColor = AMBER;
      ctx.shadowBlur = 24;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    text(ctx, '50', x + 50, y + 45, { size: 40, weight: 800, color: '#0A0E24', align: 'center' });
    ctx.restore();
    // dashed empty slot where the lifted bar came from
    if (isLifted && lift > 0.05) {
      ctx.save();
      ctx.globalAlpha = clamp(lift);
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = withAlpha(AMBER, 0.7);
      ctx.lineWidth = 2.5;
      rr(ctx, x, ROW_Y, 100, 64, 10);
      ctx.stroke();
      ctx.restore();
    }
  }
  // validation label above the lifted bar
  const vlA = clamp((env.cue('trap', 'held') + 0.3) / 0.5);
  if (vlA > 0) {
    text(ctx, 'VALIDATION 50 (held out)', 372, 616, { size: 36, weight: 800, color: AMBER, align: 'center', alpha: vlA });
  }
  // bracket under the seven training bars
  const brA = clamp((env.cue('trap', 'three') - 0.2) / 0.5);
  if (brA > 0) {
    ctx.save();
    ctx.globalAlpha = brA;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    [[98, 310], [434, 982]].forEach(([x0, x1]) => {
      ctx.beginPath();
      ctx.moveTo(x0, 801); ctx.lineTo(x0, 813); ctx.lineTo(x1, 813); ctx.lineTo(x1, 801);
      ctx.stroke();
    });
    ctx.restore();
    text(ctx, 'TRAIN = 350', W / 2, 872, { size: 44, weight: 800, color: CYAN, align: 'center', alpha: brA });
  }
}

function drawBottomStrip(ctx, env, t) {
  const c = counters(env);
  if (c && ['round', 'rotate', 'score', 'trap'].includes(env.key)) {
    rr(ctx, 150, 1030, 360, 64, 32);
    ctx.fillStyle = 'rgba(77,210,225,0.12)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(CYAN, 0.6);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, `TRAINING ${c.train}`, 330, 1074, { size: 40, weight: 800, color: CYAN, align: 'center' });
    rr(ctx, 570, 1030, 360, 64, 32);
    ctx.fillStyle = 'rgba(255,194,61,0.12)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.6);
    ctx.stroke();
    text(ctx, `VALIDATION ${c.val}`, 750, 1074, { size: 40, weight: 800, color: AMBER, align: 'center' });
  }
  if (env.key === 'test') {
    const local = env.phase('test').local;
    const k = easeOutBack(clamp(local / 0.7));
    text(ctx, 'TEST SET STAYS LOCKED', W / 2, 1040, { size: 36, weight: 800, color: AMBER, align: 'center', letterSpacing: 3, alpha: clamp(local / 0.4) });
    ctx.save();
    ctx.translate(540, 1101);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    ctx.translate(-540, -1101);
    rr(ctx, 460, 1056, 160, 90, 16);
    ctx.fillStyle = '#1A2340';
    ctx.fill();
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(540, 1101, 24, 0, TAU);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(540, 1101);
    ctx.lineTo(554, 1088);
    ctx.stroke();
    // padlock
    ctx.beginPath();
    ctx.arc(540, 1052, 17, Math.PI, 0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke();
    rr(ctx, 521, 1052, 38, 30, 7);
    ctx.fillStyle = AMBER;
    ctx.fill();
    ctx.restore();
  }
  if (env.key === 'lock') {
    const a = clamp(env.phase('lock').local / 0.5);
    text(ctx, '400 / 8 = FOLD SIZE', W / 2, 1064, { size: 52, weight: 800, color: AMBER, align: 'center', alpha: a });
    text(ctx, 'not TRAINING size', W / 2, 1128, { size: 52, weight: 800, color: '#FFFFFF', align: 'center', alpha: a });
  }
}

function drawConfetti(ctx, env) {
  if (env.key !== 'score') return;
  const local = env.phase('score').local;
  const r = rng(9);
  for (let i = 0; i < 70; i++) {
    const x0 = r() * W, y0 = r() * 400, sp = 120 + r() * 160, ph = r() * TAU;
    const y = 100 + ((y0 + local * sp) % 980);
    const x = x0 + Math.sin(local * 2 + ph) * 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(local * 3 + ph);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = TEAMS[i % 8];
    ctx.fillRect(-5, -8, 10, 16);
    ctx.restore();
  }
}

export default defineVideo({
  id: 148,
  backdrop: false,
  draw(ctx, t, env) {
    drawBackdrop(ctx, t);
    const judge = judgeIdx(env);
    if (judge >= 0) drawCone(ctx, t, judge);
    drawScoreboard(ctx, env, t);
    if (env.key === 'hook') drawHookZone(ctx, env);
    if (env.key === 'setup') drawSetupZone(ctx, env);
    if (env.key === 'trap') drawTrapZone(ctx, env);
    // podiums fade out for the trap arithmetic, back in for the round rotation
    let dim = 1;
    if (env.key === 'trap') dim = 1 - clamp(env.phase('trap').local / 0.4);
    else if (env.key === 'rotate') dim = clamp(env.phase('rotate').local / 0.4);
    else if (env.key === 'test') dim = 0.5;
    if (dim > 0.01) for (let i = 0; i < 8; i++) drawPodium(ctx, env, t, i, judge, dim);
    drawBottomStrip(ctx, env, t);
    drawConfetti(ctx, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.03);
  },
});
