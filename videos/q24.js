// Q24 · "Forty-nine" — format: the-number. Reference scene for the cv-tok swarm.
// Pattern: one beat → one composed shot; entrances keyed to env.phase(key).local; word cues via env.cue().
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, karaoke, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, counter, rr, text,
} from '../lib/kit.js';

const AC = NEON.blue;
const HOT = NEON.amber;
const CX = W / 2;

/** One square cell of a kernel grid. */
function cell(ctx, x, y, s, fill, alpha = 1, stroke = 'rgba(255,255,255,0.18)') {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x + 3, y + 3, s - 6, s - 6, s * 0.14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

/** Beat 1: the number slams in. */
function shotNumber(ctx, t, env) {
  const ph = env.phase('number');
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save();
  camera(ctx, { zoom: lerp(1.25, 1, easeOut(clamp(ph.local / 1.2))), shake: ph.local < 0.35 ? 10 * (1 - ph.local / 0.35) : 0, t });
  label(ctx, 'the number', CX, 560, { align: 'center', color: AC, spacing: 10, alpha: clamp(ph.local * 3) });
  ctx.save();
  ctx.translate(CX, 900);
  ctx.scale(k, k);
  glow(ctx, AC, 60, () => text(ctx, '49', 0, 0, { size: 460, weight: 800, family: 'display', color: DARK.ink, align: 'center', baseline: 'middle', letterSpacing: -20 }));
  ctx.restore();
  ctx.restore();
}

/** Beat 2: 49 cells fill one by one; the counter climbs. */
function shotWhere(ctx, t, env) {
  const ph = env.phase('where');
  const s = 104;
  const x0 = CX - (7 * s) / 2;
  const y0 = 330;
  const lit = Math.floor(clamp((ph.local - 0.2) / 2.2) * 49);
  for (let i = 0; i < 49; i++) {
    const r = Math.floor(i / 7), c = i % 7;
    const on = i < lit;
    cell(ctx, x0 + c * s, y0 + r * s, s, on ? 'rgba(77,168,255,0.85)' : 'rgba(255,255,255,0.04)', 1);
  }
  glow(ctx, AC, 24, () => text(ctx, `${lit}`, CX, y0 + 7 * s + 150, { size: 120, weight: 800, family: 'mono', color: DARK.ink, align: 'center' }));
  label(ctx, 'weights · 7 × 7 filter', CX, y0 + 7 * s + 210, { align: 'center' });
  const pc = clamp(env.cue('where', 'pair') / 0.6);
  if (pc > 0) {
    glass(ctx, CX - 260, 190, 520, 92, { accent: 'blue', alpha: pc });
    text(ctx, '× C_in × C_out', CX, 252, { size: 48, weight: 700, family: 'mono', color: HOT, align: 'center', alpha: pc });
  }
}

/** Isometric 3-layer stack of 3×3 stamps (beat 3). */
function shotSwap(ctx, t, env) {
  const ph = env.phase('swap');
  const gone = clamp(ph.local / 0.8);
  // the old 7×7 dissolves upward
  if (gone < 1) {
    const s = 104;
    for (let i = 0; i < 49; i++) {
      const r = Math.floor(i / 7), c = i % 7;
      const d = clamp(gone * 2 - ((i * 37) % 49) / 49);
      cell(ctx, CX - 364 + c * s, 330 + r * s - d * 260, s, 'rgba(77,168,255,0.85)', 1 - d);
    }
  }
  const colours = [NEON.teal, NEON.violet, NEON.rose];
  const cue = env.cue('swap', 'stacked');
  for (let L = 0; L < 3; L++) {
    const k = easeOutBack(clamp((cue - L * 0.28) / 0.5));
    if (k <= 0) continue;
    const s = 120;
    const ox = CX - 1.5 * s + (L - 1) * 70 - 140;
    const oy = 820 - L * 150 + (1 - k) * 200;
    ctx.save();
    ctx.globalAlpha = clamp(k);
    ctx.translate(ox + 1.5 * s, oy + 1.5 * s);
    ctx.transform(1, -0.28, 0.9, 0.5, 0, 0);
    ctx.translate(-1.5 * s, -1.5 * s);
    for (let i = 0; i < 9; i++) cell(ctx, (i % 3) * s, Math.floor(i / 3) * s, s, colours[L] + 'cc', 1, 'rgba(255,255,255,0.4)');
    ctx.restore();
    label(ctx, `layer ${L + 1}`, ox + 1.5 * s + 300, oy + 1.5 * s + 10, { color: colours[L], alpha: clamp(k) });
  }
}

/** Receptive field: one output pixel's view grows 3 → 5 → 7 (beat 4). */
function shotField(ctx, t, env) {
  const ph = env.phase('field');
  const s = 108;
  const x0 = CX - 3.5 * s;
  const y0 = 300;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) cell(ctx, x0 + c * s, y0 + r * s, s, 'rgba(255,255,255,0.035)');
  const steps = [
    { n: 3, colour: NEON.teal, at: env.cue('field', 'three') },
    { n: 5, colour: NEON.violet, at: env.cue('field', 'five') },
    { n: 7, colour: NEON.rose, at: env.cue('field', 'seven') },
  ];
  steps.forEach(({ n, colour, at }, i) => {
    const k = easeOutBack(clamp(at / 0.45));
    if (k <= 0) return;
    const half = (n * s) / 2;
    ctx.save();
    ctx.translate(CX, y0 + 3.5 * s);
    ctx.scale(k, k);
    glow(ctx, colour, 30, () => {
      rr(ctx, -half + 4, -half + 4, n * s - 8, n * s - 8, 18);
      ctx.lineWidth = 7;
      ctx.strokeStyle = colour;
      ctx.stroke();
    });
    ctx.restore();
    label(ctx, `${n}×${n}`, x0 + 3.5 * s + half + 8, y0 + 3.5 * s - half + 34 + i * 4, { color: colour, size: 30, alpha: clamp(k) });
  });
  const pulse = 0.6 + 0.4 * Math.sin(t * 6);
  glow(ctx, HOT, 40, () => cell(ctx, x0 + 3 * s, y0 + 3 * s, s, HOT, pulse));
  label(ctx, 'one output pixel', CX, y0 + 7 * s + 90, { align: 'center', color: HOT, alpha: clamp(ph.local) });
}

/** 9 + 9 + 9 assembles (beat 5) and resolves into 27 vs 49 (beat 6). */
function shotCount(ctx, t, env) {
  const nines = ['nine', 'plus', 'plus'].map((_, i) => i);
  const cues = [env.cue('count', 'nine'), env.cue('count', 'plus') - 0.35, env.cue('count', 'plus') + 0.75];
  const reveal = env.phase('reveal');
  const merge = env.reached('reveal') ? easeInOut(clamp(reveal.local / 0.7)) : 0;
  const colours = [NEON.teal, NEON.violet, NEON.rose];
  nines.forEach((i) => {
    const k = easeOutBack(clamp(cues[i] / 0.4));
    if (k <= 0) return;
    const x = lerp(CX - 300 + i * 300, CX, merge);
    ctx.save();
    ctx.globalAlpha = 1 - merge;
    ctx.translate(x, 640);
    ctx.scale(k, k);
    glow(ctx, colours[i], 30, () => text(ctx, '9', 0, 0, { size: 260, weight: 800, family: 'display', color: colours[i], align: 'center', baseline: 'middle' }));
    ctx.restore();
    if (i < 2 && merge < 1) text(ctx, '+', CX - 150 + i * 300, 650, { size: 110, weight: 700, family: 'display', color: DARK.dim, align: 'center', baseline: 'middle', alpha: k * (1 - merge) });
  });
  if (merge > 0) {
    const pop = easeOutBack(clamp((reveal.local - 0.45) / 0.5));
    ctx.save();
    ctx.translate(CX, 560);
    ctx.scale(pop, pop);
    glow(ctx, HOT, 50, () => text(ctx, '27', 0, 0, { size: 330, weight: 800, family: 'display', color: DARK.ink, align: 'center', baseline: 'middle', letterSpacing: -12 }));
    ctx.restore();
    // bars: 49 vs 27
    const grow = easeOut(clamp((reveal.local - 0.9) / 1.2));
    const bw = 620;
    const bx = CX - bw / 2 - 70;
    [['ONE 7×7', 49, 'rgba(255,255,255,0.28)', 880], ['THREE 3×3', 27, HOT, 1010]].forEach(([name, n, fill, y]) => {
      label(ctx, name, bx, y - 18, { color: n === 27 ? HOT : DARK.dim });
      rr(ctx, bx, y, Math.max(12, (bw * n / 49) * grow), 54, 12);
      ctx.fillStyle = fill;
      ctx.fill();
      text(ctx, `${counter(0, n, grow)} C²`, bx + (bw * n / 49) * grow + 18, y + 42, { size: 38, weight: 700, family: 'mono', color: DARK.ink, alpha: grow });
    });
    const off = clamp((reveal.local - 2) / 0.5);
    label(ctx, '−45% parameters · same 7×7 view', CX, 1130, { align: 'center', color: NEON.lime, alpha: off, size: 28 });
  }
}

/** ReLU hinges: one straight path vs a stack that bends three times (beat 7). */
function shotBonus(ctx, t, env) {
  const ph = env.phase('bonus');
  const top = 330;
  glass(ctx, 90, top, W - 180, 330, { accent: 'blue', rim: 0.3 });
  label(ctx, 'one 7×7 → one ReLU', 130, top + 60, { color: DARK.dim });
  neonPath(ctx, [[150, top + 270], [520, top + 270], [930, top + 110]], { colour: 'rgba(255,255,255,0.55)', width: 6, blur: 0, p: clamp(ph.local / 1) });
  const y2 = top + 400;
  glass(ctx, 90, y2, W - 180, 430, { accent: 'rose', rim: 0.8 });
  label(ctx, 'three 3×3 → three ReLUs', 130, y2 + 60, { color: NEON.rose });
  const cue = env.cue('bonus', 'relus');
  const pts = [[150, y2 + 370], [330, y2 + 370], [480, y2 + 290], [630, y2 + 300], [760, y2 + 170], [930, y2 + 110]];
  neonPath(ctx, pts, { colour: NEON.rose, width: 8, p: clamp(cue / 1.4) });
  [1, 2, 4].forEach((i, n) => {
    const k = easeOutBack(clamp((cue - 0.3 - n * 0.35) / 0.4));
    if (k <= 0) return;
    glow(ctx, HOT, 30, () => {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 16 * k, 0, Math.PI * 2);
      ctx.fillStyle = HOT;
      ctx.fill();
    });
  });
  const bend = clamp(env.cue('bonus', 'bend') / 0.5);
  label(ctx, 'more non-linearity = more expressive', CX, y2 + 520, { align: 'center', color: HOT, alpha: bend });
}

/** Final lock: three-line kinetic rule (beat 8). */
function shotLock(ctx, t, env) {
  const lines = [['SAME EYES.', 'eyes', NEON.teal], ['FEWER WEIGHTS.', 'weights', HOT], ['MORE THINKING.', 'thinking', NEON.rose]];
  lines.forEach(([str, cue, colour], i) => {
    const p = clamp(env.cue('lock', cue) / 0.5 + 0.35);
    if (env.cue('lock', cue) < -0.3) return;
    bigType(ctx, str, CX, 520 + i * 170, { size: 120, p, mode: 'rise', glowColor: colour, glowBlur: 22, color: i === 1 ? colour : DARK.ink });
  });
  const tail = clamp(env.cue('lock', 'small') / 0.6);
  if (tail > 0) {
    glass(ctx, CX - 330, 1000, 660, 110, { accent: 'blue', alpha: tail });
    text(ctx, '3 × (3×3) = 7×7 view · 27 vs 49', CX, 1068, { size: 38, weight: 700, family: 'mono', color: DARK.ink, align: 'center', alpha: tail });
  }
}

const SHOTS = {
  number: shotNumber,
  where: shotWhere,
  swap: shotSwap,
  field: shotField,
  count: shotCount,
  reveal: shotCount,
  bonus: shotBonus,
  lock: shotLock,
};

export default defineVideo({
  id: 24,
  accent: 'blue',
  backdrop: { style: 'grid', glow: 0.7, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 40, colour: AC, alpha: 0.25, speed: 14, size: 2.5 });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    // a quick flash on every cut between shots (not between count → reveal, which is one shot)
    const ph = env.phase(env.key);
    if (env.key !== 'reveal' && env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: 'flash', colour: AC });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
