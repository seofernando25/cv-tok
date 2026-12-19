// Q57 · "Pitch: The 3x3 Stack" — format: investor-pitch. Demo-day deck, pitch timer, investor panel, cap-table bar.
import {
  defineVideo, W, H, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, grain, vignette, rr, text, label, counter,
} from '../lib/kit.js';

const CX = W / 2;
const INK = '#F7F4FF';
const VIO = '#8B5CFF', MAG = '#FF4FD8', LIM = '#C6FF3D', COR = '#FF6B5E', CYA = '#4DE1FF';
const SX = 72, SY = 240, SW = W - 144, SH = 600;

function bg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#120A2C'); g.addColorStop(0.5, '#1B0F3F'); g.addColorStop(1, '#07040F');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stage lights
  for (let i = 0; i < 3; i++) {
    const x = 180 + i * 360 + Math.sin(t * 0.5 + i) * 40;
    const lg = ctx.createRadialGradient(x, -80, 10, x, 400, 520);
    lg.addColorStop(0, ['rgba(139,92,255,0.35)', 'rgba(255,79,216,0.28)', 'rgba(77,225,255,0.25)'][i]); lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, W, 1000);
  }
}

function slideFrame(ctx, kicker, idx, p, accentA = VIO, accentB = MAG) {
  const k = easeOut(clamp(p));
  ctx.save();
  ctx.translate(CX, SY + SH / 2);
  ctx.scale(lerp(0.92, 1, k), lerp(0.92, 1, k));
  ctx.globalAlpha *= k;
  ctx.translate(-CX, -(SY + SH / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
  rr(ctx, SX, SY, SW, SH, 44);
  const g = ctx.createLinearGradient(SX, SY, SX + SW, SY + SH);
  g.addColorStop(0, '#2A1763'); g.addColorStop(1, '#14092F');
  ctx.fillStyle = g; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 3;
  const eg = ctx.createLinearGradient(SX, SY, SX + SW, SY);
  eg.addColorStop(0, accentA); eg.addColorStop(1, accentB);
  ctx.strokeStyle = eg; ctx.stroke();
  label(ctx, `${idx} · ${kicker}`, SX + 48, SY + 74, { size: 32, color: accentB, spacing: 6 });
  ctx.restore();
}

function grid(ctx, x, y, n, s, col, alpha = 1, lit = n * n) {
  for (let i = 0; i < n * n; i++) {
    ctx.save(); ctx.globalAlpha *= alpha * (i < lit ? 1 : 0.15);
    rr(ctx, x + (i % n) * s + 2, y + Math.floor(i / n) * s + 2, s - 4, s - 4, s * 0.16);
    ctx.fillStyle = col; ctx.fill(); ctx.restore();
  }
}

function timer(ctx, env) {
  const left = Math.max(0, 180 - (env.t / env.duration) * 180);
  const m = Math.floor(left / 60), s = Math.floor(left % 60);
  rr(ctx, 72, 130, 250, 76, 38);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  ctx.beginPath(); ctx.arc(112, 168, 12, 0, 7); ctx.fillStyle = COR;
  glow(ctx, COR, 16, () => ctx.fill());
  text(ctx, `${m}:${String(s).padStart(2, '0')}`, 140, 188, { size: 54, weight: 800, family: 'mono', color: INK });
  label(ctx, 'DEMO DAY', 360, 178, { color: '#B9A6FF', size: 30, spacing: 8 });
}

function face(ctx, x, y, r, col, mood, speaking, t) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = col; ctx.fill();
  if (speaking) { ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(0, 0, r + 10 + Math.sin(t * 9) * 2, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#1A0F33';
  ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.12, r * 0.09, 0, 7); ctx.arc(r * 0.3, -r * 0.12, r * 0.09, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1A0F33'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
  if (mood > 0) ctx.arc(0, r * 0.1, r * 0.35, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood < 0) ctx.arc(0, r * 0.55, r * 0.3, 1.15 * Math.PI, 1.85 * Math.PI);
  else { ctx.moveTo(-r * 0.3, r * 0.4); ctx.lineTo(r * 0.3, r * 0.4); }
  ctx.stroke();
  if (mood < 0) { ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.4); ctx.lineTo(-r * 0.1, -r * 0.3); ctx.moveTo(r * 0.5, -r * 0.4); ctx.lineTo(r * 0.1, -r * 0.3); ctx.stroke(); }
  ctx.restore();
}

function panel(ctx, t, env, moods, who, reaction) {
  const y = 1010;
  const cols = [COR, '#FFC23D', CYA];
  moods.forEach((m, i) => {
    const x = 220 + i * 320;
    face(ctx, x, y + 40, 62, cols[i], m, who === i, t);
    label(ctx, ['VC · SEED', 'VC · SERIES A', 'ANGEL'][i], x, y + 150, { align: 'center', size: 26, color: '#B9A6FF', spacing: 3 });
  });
  if (reaction) {
    const [i, str, col, p] = reaction;
    const x = 220 + i * 320, k = easeOutBack(clamp(p));
    ctx.save(); ctx.translate(x, y - 50); ctx.scale(k, k);
    ctx.font = '800 40px sans-serif';
    const w = ctx.measureText(str).width + 56;
    rr(ctx, -w / 2, -64, w, 70, 34); ctx.fillStyle = col; ctx.fill();
    text(ctx, str, 0, -14, { size: 40, weight: 800, color: '#15092E', align: 'center' });
    ctx.restore();
  }
}

function sevenGridBig(ctx, x, y, s, t, k) { grid(ctx, x, y, 7, s, COR, k); }

export default defineVideo({
  id: 57,
  backdrop: false,
  draw(ctx, t, env) {
    bg(ctx, t);
    timer(ctx, env);
    const key = env.key;
    const L = env.phase(key).local;
    const sx = SX + 48;
    const mid = SY + 330;
    let moods = [0, 0, 0], who = -1, reaction = null;

    if (key === 'problem') {
      slideFrame(ctx, 'PROBLEM', '01', L / 0.5, COR, MAG);
      const n = clamp(env.cue('problem', 'seven') / 0.5 + 0.2);
      const a = easeOut(clamp(L / 1.0));
      glow(ctx, COR, 40, () => text(ctx, '49C²', sx, mid + 40, { size: 250, weight: 900, color: INK, letterSpacing: -10, alpha: a }));
      sevenGridBig(ctx, SX + SW - 48 - 7 * 44, SY + 130, 44, t, n * 0.9);
      label(ctx, 'weights per 7×7 filter', sx, mid + 120, { color: COR, size: 34 });
      moods = [-1, -1, 0];
    } else if (key === 'solution') {
      slideFrame(ctx, 'SOLUTION', '02', L / 0.4, LIM, CYA);
      const a = easeOut(clamp(L / 0.8));
      glow(ctx, LIM, 40, () => text(ctx, '27C²', sx, mid + 40, { size: 250, weight: 900, color: INK, letterSpacing: -10, alpha: a }));
      [0, 1, 2].forEach((i) => {
        const k = easeOutBack(clamp((env.cue('solution', 'three') - 0.3 - i * 0.35) / 0.4));
        if (k > 0) { ctx.save(); ctx.translate(SX + SW - 270 + i * 30, SY + 150 + i * 70); ctx.scale(k, k); grid(ctx, 0, 0, 3, 52, [CYA, LIM, '#FFFFFF'][i], 0.95); ctx.restore(); }
      });
      const pb = easeOut(clamp(env.cue('solution', 'fifty') / 0.8));
      rr(ctx, sx, mid + 150, 560, 40, 20); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
      rr(ctx, sx, mid + 150, Math.max(16, 560 * 0.55 * pb + 560 * 0.45 * 0), 40, 20); ctx.fillStyle = LIM; ctx.fill();
      text(ctx, `${counter(100, 55, pb)}% of the cost`, sx + 580, mid + 182, { size: 36, weight: 800, color: LIM, alpha: pb });
      moods = [1, 0, 0];
    } else if (key === 'same') {
      slideFrame(ctx, 'Q&A', '02b', L / 0.4, '#FFC23D', COR);
      const a = clamp(L / 0.6);
      text(ctx, 'but do you', sx, mid - 60, { size: 100, weight: 900, color: INK, alpha: a, letterSpacing: -4 });
      text(ctx, 'see less?', sx, mid + 60, { size: 150, weight: 900, color: '#FFC23D', alpha: a, letterSpacing: -6 });
      reaction = [1, 'hmm.', '#FFC23D', env.cue('same', 'see') / 0.3 + 1];
      who = 1; moods = [0, 0, -1];
    } else if (key === 'answer') {
      slideFrame(ctx, 'FIELD OF VIEW', '02c', 1, CYA, VIO);
      // bar of 7 cells built from 1 + 2 + 2 + 2
      const parts = [[1, '#FFFFFF'], [2, CYA], [2, MAG], [2, LIM]];
      const cs = (SW - 96) / 7;
      let cx = sx;
      const cues = ['one', 'plus', 'plus', 'plus'];
      let seen = 0;
      parts.forEach(([n, col], i) => {
        const c = i === 0 ? env.cue('answer', 'one') : env.cue('answer', 'two') - (i - 1) * 0.65;
        const k = easeOutBack(clamp(c / 0.4));
        for (let j = 0; j < n; j++) {
          ctx.save(); ctx.globalAlpha *= clamp(k);
          const h = 150 * Math.max(0.01, k);
          rr(ctx, cx + j * cs + 4, mid - 90 - h / 2 + 75, cs - 8, h, 18); ctx.fillStyle = col; ctx.fill(); ctx.restore();
        }
        cx += n * cs; seen += n; void seen; void cues;
      });
      const a = easeOut(clamp(env.cue('answer', 'seven') / 0.5));
      glow(ctx, CYA, 40, () => text(ctx, '= 7', sx + 20, mid + 215, { size: 150, weight: 900, color: INK, alpha: a, letterSpacing: -6 }));
      text(ctx, 'same field of view', sx + 330, mid + 210, { size: 46, weight: 800, color: CYA, alpha: a });
      moods = [1, 1, 0]; reaction = [0, 'nice', LIM, env.cue('answer', 'compromise') / 0.3 + 0.5];
    } else if (key === 'traction') {
      slideFrame(ctx, 'TRACTION', '03', L / 0.4, MAG, VIO);
      glow(ctx, MAG, 30, () => text(ctx, 'VGG-16', sx, mid - 20, { size: 190, weight: 900, color: INK, letterSpacing: -8, alpha: clamp(L / 0.5) }));
      // rising chart
      const px = sx, py = mid + 270, pw = SW - 96;
      const prog = easeOut(clamp(env.cue('traction', 'built') / 1.8 + 0.1));
      ctx.beginPath(); ctx.moveTo(px, py);
      const N = 40;
      for (let i = 0; i <= N * prog; i++) { const u = i / N; ctx.lineTo(px + pw * u, py - 220 * (Math.pow(u, 2.2) * 0.9 + 0.1 * u)); }
      ctx.lineWidth = 12; ctx.lineJoin = 'round'; ctx.strokeStyle = MAG;
      glow(ctx, MAG, 24, () => ctx.stroke());
      label(ctx, 'almost all 3×3 convolutions', px, mid + 90, { color: '#D9C8FF', size: 34 });
      moods = [1, 1, 1];
    } else if (key === 'objection') {
      slideFrame(ctx, 'Q&A', '03b', L / 0.4, '#FFC23D', COR);
      text(ctx, 'savings: real.', sx, mid - 30, { size: 110, weight: 900, color: INK, letterSpacing: -4, alpha: clamp(L / 0.5) });
      text(ctx, 'anything else?', sx, mid + 110, { size: 120, weight: 900, color: '#FFC23D', letterSpacing: -4, alpha: clamp((L - 0.8) / 0.5) });
      who = 1; reaction = [1, 'and?', '#FFC23D', L / 0.3 - 1]; moods = [0, 0, 0];
    } else if (key === 'bonus') {
      slideFrame(ctx, 'BONUS', '04', L / 0.4, LIM, CYA);
      text(ctx, '3 × ReLU', sx, mid - 40, { size: 190, weight: 900, color: INK, letterSpacing: -6, alpha: clamp(L / 0.5) });
      const cue = env.cue('bonus', 'bend');
      const py = mid + 270, px = sx, pw = SW - 96;
      const pts = [[0, 0], [0.22, 0], [0.4, 60], [0.55, 55], [0.72, 150], [1, 210]];
      const p = clamp(cue / 1.4 + 0.2);
      ctx.beginPath();
      pts.forEach(([u, v], i) => { const e = Math.min(u, p); if (u <= p || i === 0) ctx.lineTo(px + pw * u, py - v); });
      ctx.lineWidth = 12; ctx.strokeStyle = LIM; ctx.lineJoin = 'round';
      glow(ctx, LIM, 24, () => ctx.stroke());
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw * 0.4, py - 30); ctx.lineTo(px + pw, py - 130);
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.setLineDash([14, 12]); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'one 7×7 = one bend', px + 10, mid + 90, { color: '#D9C8FF', size: 32 });
      moods = [1, 0, 1];
    } else if (key === 'ask') {
      slideFrame(ctx, 'TERM SHEET', '05', L / 0.3, LIM, CYA);
      ['same view', 'fewer weights', 'more expressive'].forEach((s, i) => {
        const k = easeOutBack(clamp((L - 0.4 - i * 0.9) / 0.4));
        ctx.save(); ctx.globalAlpha *= clamp(k); ctx.translate(0, (1 - clamp(k)) * 30);
        text(ctx, '✓ ' + s, sx, mid - 40 + i * 110, { size: 78, weight: 900, color: i === 1 ? LIM : INK, letterSpacing: -2 });
        ctx.restore();
      });
      const st = easeOutBack(clamp((env.cue('ask', 'in') - 0.0) / 0.35));
      if (st > 0) {
        ctx.save(); ctx.translate(SX + SW - 230, mid + 250); ctx.rotate(-0.18); ctx.scale(st, st);
        ctx.lineWidth = 10; ctx.strokeStyle = COR; rr(ctx, -150, -60, 300, 120, 20); ctx.stroke();
        text(ctx, 'FUNDED', 0, 28, { size: 84, weight: 900, color: COR, align: 'center' });
        ctx.restore();
      }
      who = 1; moods = [1, 1, 1];
    } else {
      // close: cap-table bar of weights
      slideFrame(ctx, 'THE ASK', '06', L / 0.4, VIO, MAG);
      text(ctx, 'stack small.', sx, mid - 20, { size: 150, weight: 900, color: INK, letterSpacing: -6, alpha: clamp(L / 0.5) });
      const bw = SW - 96, by = mid + 100;
      const k = easeOut(clamp((L - 0.6) / 1.4));
      label(ctx, 'CAP TABLE · weights per channel pair', sx, by - 18, { size: 28, color: '#D9C8FF' });
      rr(ctx, sx, by, bw, 64, 20); ctx.fillStyle = 'rgba(255,107,94,0.9)'; ctx.fill();
      text(ctx, '49C²  one 7×7', sx + 24, by + 46, { size: 38, weight: 800, family: 'mono', color: '#2A0C0A' });
      rr(ctx, sx, by + 100, Math.max(20, bw * (27 / 49) * k), 64, 20);
      ctx.fillStyle = LIM; ctx.fill();
      text(ctx, '27C²  three 3×3', sx + 24, by + 146, { size: 38, weight: 800, family: 'mono', color: '#1A2A05', alpha: k });
      moods = [1, 1, 1]; who = 0;
    }
    panel(ctx, t, env, moods, who, reaction);
    // speaker chip
    const sp = env.speaker;
    const isF = sp === 'FOUNDER';
    rr(ctx, SX, 880, 340, 64, 32);
    ctx.fillStyle = isF ? VIO : '#FFC23D'; ctx.fill();
    text(ctx, isF ? 'FOUNDER' : 'INVESTOR', SX + 170, 924, { size: 36, weight: 900, color: isF ? INK : '#241400', align: 'center', letterSpacing: 4 });
    void easeInOut; void NEON;
    vignette(ctx, 0.6);
    grain(ctx, t, 0.04);
  },
});
