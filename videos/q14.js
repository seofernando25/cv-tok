// Q14 · "Forward vs Reverse" — format: split-race (hard vertical split, live sweep counters, finish-line flash).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const FC = NEON.teal, RC = NEON.rose, AM = NEON.amber;
const LANE_W = 480;
const LX = 50, RX = 550;
const RACE_SECONDS = 7;
const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(0)},000,000` : n >= 1000 ? `${Math.floor(n / 1000)},${String(Math.floor(n % 1000)).padStart(3, '0')}` : String(Math.floor(n)));

function lanes(ctx, t, env, alpha = 1) {
  // hard vertical split
  [[LX, FC, 'FORWARD', 'sweep per input'], [RX, RC, 'REVERSE', 'sweep per output']].forEach(([x, col, name, sub]) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    rr(ctx, x, 120, LANE_W, 1040, 30);
    ctx.fillStyle = withAlpha(col, 0.05);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = withAlpha(col, 0.5);
    ctx.stroke();
    glow(ctx, col, 20, () => text(ctx, name, x + LANE_W / 2, 200, { size: 62, weight: 800, family: 'display', color: col, align: 'center' }));
    label(ctx, sub, x + LANE_W / 2, 245, { align: 'center', color: DARK.dim, size: 24 });
    ctx.restore();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(CX - 3, 120, 6, 1040);
}

/** Jacobian grid: rows×cols cells, fraction lit by column (forward) or row (reverse). */
function grid(ctx, x, y, w, h, rows, cols, col, mode, frac, label1, pulse) {
  const cw = w / cols, ch = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let lit;
      if (mode === 'col') lit = clamp(frac * cols - c); else lit = clamp(frac * rows - r);
      rr(ctx, x + c * cw + 3, y + r * ch + 3, cw - 6, ch - 6, 8);
      ctx.fillStyle = lit > 0 ? withAlpha(col, 0.25 + 0.65 * lit) : 'rgba(255,255,255,0.05)';
      ctx.fill();
      // scanning highlight
      const scan = mode === 'col' ? Math.floor(frac * cols) === c : Math.floor(frac * rows) === r;
      if (scan && frac < 1 && pulse) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    }
  }
  label(ctx, label1, x + w / 2, y + h + 44, { align: 'center', color: DARK.inkSoft, size: 28 });
}

function race(ctx, t, env, cfg, tau, started) {
  const { rows, cols, needF, needR, dim } = cfg;
  const units = 20;
  const done = tau * units;
  const dF = Math.min(needF, done), dR = Math.min(needR, done);
  [[LX, FC, 'col', dF, needF], [RX, RC, 'row', dR, needR]].forEach(([x, col, mode, d, need]) => {
    grid(ctx, x + 50, 320, LANE_W - 100, 330, rows, cols, col, mode, d / need, dim, started);
    // progress bar
    const frac = d / need;
    rr(ctx, x + 40, 760, LANE_W - 80, 40, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    rr(ctx, x + 40, 760, Math.max(10, (LANE_W - 80) * frac), 40, 20);
    ctx.fillStyle = col;
    glow(ctx, col, 18, () => ctx.fill());
    label(ctx, 'sweeps done', x + LANE_W / 2, 850, { align: 'center', color: DARK.dim, size: 24 });
    text(ctx, fmt(d), x + LANE_W / 2, 940, { size: 84, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
    text(ctx, `of ${fmt(need)} needed`, x + LANE_W / 2, 995, { size: 34, weight: 700, family: 'mono', color: col, align: 'center' });
    const finished = d >= need;
    if (finished) {
      const k = easeOutBack(clamp((tau * units - need) / 1.2));
      ctx.save();
      ctx.translate(x + LANE_W / 2, 1090);
      ctx.scale(k, k);
      glow(ctx, AM, 40, () => text(ctx, 'WINNER', 0, 0, { size: 84, weight: 800, family: 'display', color: AM, align: 'center' }));
      ctx.restore();
    }
  });
  // finish-line flash
  const winTau = Math.min(needF, needR) / units;
  const fl = clamp(1 - (tau - winTau) * 12);
  if (tau >= winTau && fl > 0) { ctx.fillStyle = `rgba(255,255,255,${0.5 * fl})`; ctx.fillRect(0, 0, W, H); }
}

function raceTau(env, key, anchorWord, offset = 0) {
  const b = env.beats.find((x) => x.key === key);
  if (!b) return 0;
  const w = anchorWord && b.words.find((x) => x.w.toLowerCase().replace(/[^a-z]/g, '').includes(anchorWord));
  const start = (w ? w.s : b.start) + offset;
  return clamp((env.t - start) / RACE_SECONDS);
}

function shotChallenge(ctx, t, env) {
  const ph = env.phase('challenge');
  lanes(ctx, t, env, easeOut(clamp(ph.local / 0.4)));
  const k = easeOutBack(clamp((ph.local - 0.2) / 0.5));
  ctx.save();
  ctx.translate(CX, 640);
  ctx.scale(k, k);
  glow(ctx, '#fff', 40, () => text(ctx, 'VS', 0, 0, { size: 240, weight: 800, family: 'display', color: DARK.ink, align: 'center', baseline: 'middle' }));
  ctx.restore();
  label(ctx, 'autodiff cup', CX, 400, { align: 'center', color: AM, size: 30, alpha: clamp(ph.local * 2) });
  // finish line chequer
  const cw = 30;
  for (let i = 0; i < 2 * 16; i++) {
    const c = i % 16, r = Math.floor(i / 16);
    ctx.fillStyle = (c + r) % 2 ? '#fff' : '#111';
    ctx.globalAlpha = 0.8;
    ctx.fillRect(60 + c * 60, 1000 + r * 30, 60, 30);
  }
  ctx.globalAlpha = 1;
  label(ctx, 'finish', CX, 1075, { align: 'center', color: DARK.dim, size: 24 });
}

function shotSetup1(ctx, t, env) {
  const ph = env.phase('setup-one');
  lanes(ctx, t, env);
  const a = clamp(ph.local / 0.5);
  [[LX, FC], [RX, RC]].forEach(([x, col]) => {
    ctx.save(); ctx.globalAlpha = a;
    grid(ctx, x + 50, 320, LANE_W - 100, 330, 6, 2, col, 'col', 0, '1000 × 2', false);
    ctx.restore();
  });
  const i = easeOutBack(clamp(env.cue('setup-one', 'inputs') / 0.4));
  const o = easeOutBack(clamp(env.cue('setup-one', 'outputs') / 0.4));
  [['2 inputs', i, 810], ['1000 outputs', o, 920]].forEach(([s, k, y]) => {
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, y); ctx.scale(k, k);
    glass(ctx, -300, -48, 600, 96, { accent: 'amber', rim: 0.5 });
    text(ctx, s, 0, 16, { size: 52, weight: 800, family: 'mono', color: AM, align: 'center' });
    ctx.restore();
  });
}

function shotGo(ctx, t, env) {
  lanes(ctx, t, env);
  const c1 = env.cue('go', 'marks') >= 0, c2 = env.cue('go', 'reverse') >= 0 && env.cue('go', 'reverse') > 0;
  const g = env.cue('go', 'go') >= 0 && env.cue('go', 'go') > 0.0 && env.cue('go', 'go') !== undefined;
  // start lights
  const lights = [env.cue('go', 'marks') >= 0, env.cue('go', 'sweep') >= 0, false];
  const goCue = env.cue('go', 'go');
  lights[2] = goCue >= 0;
  lights.forEach((on, i) => {
    glow(ctx, lights[2] ? '#3dff9a' : RC, on ? 30 : 0, () => {
      ctx.beginPath();
      ctx.arc(CX - 120 + i * 120, 600, 46, 0, 7);
      ctx.fillStyle = on ? (lights[2] ? '#3dff9a' : RC) : 'rgba(255,255,255,0.08)';
      ctx.fill();
    });
  });
  const ph = env.phase('go');
  grid(ctx, LX + 50, 760, LANE_W - 100, 160, 6, 2, FC, 'col', 0, '', false);
  grid(ctx, RX + 50, 760, LANE_W - 100, 160, 6, 2, RC, 'row', 0, '', false);
  if (goCue >= 0) {
    const k = easeOutBack(clamp(goCue / 0.3));
    ctx.save(); ctx.translate(CX, 440); ctx.scale(k, k);
    glow(ctx, '#3dff9a', 50, () => text(ctx, 'GO!', 0, 0, { size: 200, weight: 800, family: 'display', color: '#3dff9a', align: 'center' }));
    ctx.restore();
  }
}

function shotRaceOne(ctx, t, env) {
  lanes(ctx, t, env);
  const tau = Math.max(raceTau(env, 'go', 'go'), 0);
  race(ctx, t, env, { rows: 6, cols: 2, needF: 2, needR: 1000, dim: '1000 × 2' }, tau, true);
}

function shotSetupTwo(ctx, t, env) {
  const ph = env.phase('setup-two');
  lanes(ctx, t, env);
  const a = clamp(ph.local / 0.5);
  ctx.save(); ctx.globalAlpha = a;
  grid(ctx, LX + 50, 420, LANE_W - 100, 90, 1, 8, FC, 'col', 0, '1 × 1,000,000', false);
  grid(ctx, RX + 50, 420, LANE_W - 100, 90, 1, 8, RC, 'row', 0, '1 × 1,000,000', false);
  ctx.restore();
  const i = easeOutBack(clamp(env.cue('setup-two', 'million') / 0.4));
  const o = easeOutBack(clamp(env.cue('setup-two', 'scalar') / 0.4));
  [['1,000,000 weights', i, 700], ['1 scalar loss', o, 820]].forEach(([s, k, y]) => {
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, y); ctx.scale(k, k);
    glass(ctx, -330, -48, 660, 96, { accent: 'amber', rim: 0.5 });
    text(ctx, s, 0, 16, { size: 50, weight: 800, family: 'mono', color: AM, align: 'center' });
    ctx.restore();
  });
}

function shotRaceTwo(ctx, t, env) {
  lanes(ctx, t, env);
  const tau = raceTau(env, 'race-two', 'reverse', -0.2);
  race(ctx, t, env, { rows: 1, cols: 8, needF: 1000000, needR: 1, dim: '1 × 1,000,000' }, tau, true);
}

function shotWhy(ctx, t, env) {
  const ph = env.phase('why');
  // two rule cards, one per lane
  const a = easeOutBack(clamp(env.cue('why', 'few') / 0.5));
  const b = easeOutBack(clamp(env.cue('why', 'many') / 0.5));
  lanes(ctx, t, env, 0.55);
  if (a > 0) {
    ctx.save(); ctx.translate(LX + LANE_W / 2, 560); ctx.scale(a, a);
    glass(ctx, -210, -130, 420, 260, { accent: 'teal', rim: 0.8 });
    text(ctx, 'FEW in', 0, -40, { size: 56, weight: 800, family: 'display', color: FC, align: 'center' });
    text(ctx, 'MANY out', 0, 30, { size: 56, weight: 800, family: 'display', color: FC, align: 'center' });
    label(ctx, 'forward wins', 0, 95, { align: 'center', color: DARK.ink, size: 26 });
    ctx.restore();
  }
  if (b > 0) {
    ctx.save(); ctx.translate(RX + LANE_W / 2, 560); ctx.scale(b, b);
    glass(ctx, -210, -130, 420, 260, { accent: 'rose', rim: 0.8 });
    text(ctx, 'MANY in', 0, -40, { size: 56, weight: 800, family: 'display', color: RC, align: 'center' });
    text(ctx, 'ONE out', 0, 30, { size: 56, weight: 800, family: 'display', color: RC, align: 'center' });
    label(ctx, 'reverse wins', 0, 95, { align: 'center', color: DARK.ink, size: 26 });
    ctx.restore();
  }
  const c = easeOutBack(clamp(env.cue('why', 'backprop') / 0.5));
  if (c > 0) {
    ctx.save(); ctx.translate(RX + LANE_W / 2, 900); ctx.scale(c, c);
    glow(ctx, AM, 30, () => text(ctx, 'BACKPROP', 0, 0, { size: 74, weight: 800, family: 'display', color: AM, align: 'center' }));
    label(ctx, '= reverse mode', 0, 56, { align: 'center', color: AM, size: 26 });
    ctx.restore();
  }
}

function shotClose(ctx, t, env) {
  const ph = env.phase('close');
  lanes(ctx, t, env, 0.3);
  bigType(ctx, 'COUNT THE', CX, 560, { size: 120, p: clamp(ph.local / 0.5), glowColor: AM });
  bigType(ctx, 'SWEEPS.', CX, 700, { size: 150, p: clamp((ph.local - 0.3) / 0.5), glowColor: AM, color: AM });
  const k = easeOut(clamp((ph.local - 1) / 0.5));
  text(ctx, 'few in → forward   ·   many in → reverse', CX, 850, { size: 34, weight: 700, family: 'mono', color: DARK.inkSoft, align: 'center', alpha: k });
}

const SHOTS = { challenge: shotChallenge, 'setup-one': shotSetup1, go: shotGo, 'race-one': shotRaceOne, 'setup-two': shotSetupTwo, 'race-two': shotRaceTwo, why: shotWhy, close: shotClose };

export default defineVideo({
  id: 14,
  accent: 'sky',
  backdrop: { style: 'scan', glow: 0.5, glowAt: [W * 0.5, H * 0.4] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: NEON.sky, alpha: 0.2, speed: 60, size: 2, dir: [0, -1] });
    (SHOTS[env.key] || shotClose)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.15) * 0.5, { kind: 'flash', colour: '#cfeeff' });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
