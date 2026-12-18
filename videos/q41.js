// Q41 · "The sliding windows" — format: hypnotic-loop (seamless symmetric loop, sparse narration).
import {
  defineVideo, W, H, DARK, NEON, clamp, easeOut, easeInOut, rng,
  bigType, label, glass, glow, particles, grain, vignette, rr, text, withAlpha, stage,
} from '../lib/kit.js';

const CX = W / 2;
const PAL = [NEON.violet, NEON.sky, NEON.pink, NEON.teal, NEON.amber, NEON.rose];
const N = 8, CS = 96, X0 = CX - N * CS / 2, Y0 = 300, WIN = 4;
const PERIOD = 8;

function offsetAt(t) { // 0 -> 2 -> 0 smoothly, seamless
  const u = (t % PERIOD) / PERIOD;
  return 1 - Math.cos(u * Math.PI * 2) > 0 ? (1 - Math.cos(u * Math.PI * 2)) : 0; // 0..2
}

function loopGrid(ctx, t, amt) {
  const off = offsetAt(t);
  const cyc = off / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(X0, Y0, N * CS, N * CS); ctx.clip();
  for (let ky = -1; ky <= 2; ky++) for (let kx = -1; kx <= 2; kx++) {
    const x = X0 + (kx * WIN + off) * CS, y = Y0 + (ky * WIN + off) * CS;
    const c = PAL[(((kx + 1) * 2 + (ky + 1) * 3) % PAL.length + PAL.length) % PAL.length];
    ctx.fillStyle = withAlpha(c, 0.16 * amt); ctx.fillRect(x, y, WIN * CS, WIN * CS);
    ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 20;
    ctx.strokeStyle = withAlpha(c, 0.9 * amt); ctx.lineWidth = 6; ctx.strokeRect(x + 4, y + 4, WIN * CS - 8, WIN * CS - 8); ctx.restore();
  }
  ctx.restore();
  // tokens
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + i * CS + CS / 2, y = Y0 + j * CS + CS / 2;
    // distance to nearest old boundary (x or y = 4 cells) lights when shifted
    const nearB = Math.max(0, 1 - Math.min(Math.abs(i + 0.5 - 4), 99) / 1.2) + Math.max(0, 1 - Math.abs(j + 0.5 - 4) / 1.2);
    const r = 14 + 6 * Math.sin(t * 2 + i * 0.7 + j * 0.9) * 0.5 + nearB * cyc * 6;
    ctx.fillStyle = withAlpha('#ffffff', 0.55 + 0.4 * Math.min(1, nearB * cyc) * amt);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  // bridges across old borders once shifted
  const b = clamp((cyc - 0.55) / 0.35) * amt;
  if (b > 0) {
    ctx.save(); ctx.shadowColor = NEON.amber; ctx.shadowBlur = 22; ctx.lineCap = 'round';
    for (let k = 2; k <= 5; k++) {
      const y = Y0 + k * CS + CS / 2, x = X0 + 4 * CS;
      ctx.strokeStyle = withAlpha(NEON.amber, 0.85 * b); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - CS * 0.5, y); ctx.lineTo(x + CS * 0.5, y); ctx.stroke();
      const x2 = X0 + k * CS + CS / 2, y2 = Y0 + 4 * CS;
      ctx.beginPath(); ctx.moveTo(x2, y2 - CS * 0.5); ctx.lineTo(x2, y2 + CS * 0.5); ctx.stroke();
    }
    ctx.restore();
  }
  return cyc;
}

function modeLabel(ctx, cyc, amt) {
  const a = 1 - clamp((cyc - 0.2) / 0.3), b = clamp((cyc - 0.5) / 0.3);
  glow(ctx, NEON.violet, 16, () => text(ctx, 'W · MSA', CX, 1170, { size: 60, weight: 800, family: 'display', color: NEON.violet, align: 'center', alpha: a * amt, letterSpacing: 8 }));
  glow(ctx, NEON.amber, 16, () => text(ctx, 'SW · MSA', CX, 1170, { size: 60, weight: 800, family: 'display', color: NEON.amber, align: 'center', alpha: b * amt, letterSpacing: 8 }));
}

function costBars(ctx, t, env) {
  const p = easeOut(clamp(env.cue('windows', 'linear') / 1.2));
  if (p <= 0) return;
  // windowed linear vs global quadratic, drawn as a thin card above the grid
  glass(ctx, 156, 128, 768, 160, { accent: 'violet', rim: 0.3 });
  const w1 = 120 * p, w2 = 560 * p;
  label(ctx, 'windows · linear', 180, 170, { size: 24, color: NEON.teal, alpha: p });
  ctx.fillStyle = NEON.teal; rr(ctx, 180, 180, w1, 20, 10); ctx.fill();
  label(ctx, 'global · quadratic', 180, 238, { size: 24, color: '#ff8aa0', alpha: p });
  ctx.fillStyle = withAlpha('#ff8aa0', 0.8); rr(ctx, 180, 248, w2, 20, 10); ctx.fill();
}

function backdropRings(ctx, t) {
  for (let i = 0; i < 5; i++) {
    const ph = ((t / 10 + i / 5) % 1);
    ctx.strokeStyle = withAlpha(PAL[i % PAL.length], 0.12 * (1 - ph)); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CX, Y0 + N * CS / 2, 380 + ph * 520, 0, 7); ctx.stroke();
  }
}

export default defineVideo({
  id: 41,
  accent: 'violet',
  backdrop: false,
  draw(ctx, t, env) {
    stage(ctx, t, { accent: 'violet', style: 'void', tint: '#0a0716', glow: 0.5, glowAt: [W / 2, 700] });
    backdropRings(ctx, t);
    particles(ctx, t, { count: 40, seed: 41, color: '#cdbbff', alpha: 0.35 });
    const k = env.key;
    const amt = k === 'hook' ? easeOut(clamp(env.phase('hook').local / 0.6)) : 1;
    const cyc = loopGrid(ctx, t, amt);
    if (k !== 'hook' && k !== 'lock') modeLabel(ctx, cyc, 1);
    if (k === 'lock') {
      modeLabel(ctx, cyc, 1);
    }
    if (k === 'windows') costBars(ctx, t, env);
    if (k === 'hook') bigType(ctx, 'SLIDE', CX, 200, { size: 120, p: amt, color: DARK.ink, glowColor: NEON.violet, glowBlur: 24 });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.05);
  },
});
