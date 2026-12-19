// Q151 · "One Kitchen, Two Losses" — multitask-loss.
// A warm line-kitchen at night, side elevation. One shared prep trunk feeds two stations
// (heads). Ingredient particles really flow in, through the trunk, and split to both pans.
// Each station has a loss meter (flame + gauge) and a lambda dial; the total-loss bar
// really recomputes its split from the dial weights. Raw scales: classification tiny,
// regression enormous — so even loss_weights [0.995, 0.005] leave regression on top.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  rr, text, label, dot, polyline, sampleBezier, pointAlong, bigType, grain, vignette, withAlpha,
} from '../lib/kit.js';

const MONO = 'Menlo, Consolas, "Courier New", monospace';
const UI = 'Helvetica, Arial, sans-serif';
const CREAM = '#F4E9D8';
const AMBER = '#FFB23E';
const AMBER_HI = '#FFD98A';
const ROSE = '#FF6B8A';
const ROSE_HI = '#FF9DB4';
const STEEL_D = '#23282E';
const STEEL_M = '#39414A';
const STEEL_L = '#6B7683';
const BG0 = '#150C06';

// ── simulation constants (illustrative raw scales; the weights are the course facts) ──
const RAW_CE = 0.7;    // cross-entropy scale: tiny
const RAW_MSE = 160;   // squared-error scale: enormous
const W_SHAPE = 0.995; // dSprites notebook loss_weights
const W_POS = 0.005;

// ── geometry ──
const TRUNK = { x: 480, y: 380, w: 120, h: 320 }; // shared trunk column
const JUNCTION = [540, 700];
const PIPE_TOP = [540, 170];
const LEFT = { cx: 280, pan: 640, meter: { x: 88, y: 400, w: 48, h: 320 }, dial: [280, 962] };
const RIGHT = { cx: 800, pan: 640, meter: { x: 944, y: 400, w: 48, h: 320 }, dial: [800, 962] };
const BAR = { x: 140, y: 1060, w: 760, h: 70 };

const PIPE = [[540, 170], [540, 380]];
const TRUNK_PATH = [[540, 380], [540, 700]];
const SPLIT_L = sampleBezier([[540, 700], [430, 730], [330, 710], [280, 652]], 28);
const SPLIT_R = sampleBezier([[540, 700], [650, 730], [750, 710], [800, 652]], 28);

function stream(ctx, t, pts, { count = 10, speed = 0.22, col = AMBER, size = 7, alpha = 1, from = 0, to = 1 } = {}) {
  for (let i = 0; i < count; i++) {
    const f = (((t * speed + i / count) % 1) + 1) % 1;
    const g = lerp(from, to, f);
    const [x, y] = pointAlong(pts, g);
    const fade = Math.sin(Math.PI * clamp(f * 1.06));
    dot(ctx, x, y, size, col, { alpha: alpha * (0.25 + 0.75 * fade) });
  }
}

function flame(ctx, t, cx, baseY, h, seed, intensity) {
  if (h < 4 || intensity <= 0.02) return;
  const r = rng(seed);
  const flick = 1 + 0.07 * Math.sin(t * 11 + seed) + 0.04 * Math.sin(t * 23.7 + seed * 2);
  const hh = h * flick;
  const sway = Math.sin(t * 7.3 + seed) * 6;
  const layers = [
    { w: 46, c: withAlpha(ROSE, 0.5), k: 1.0 },
    { w: 32, c: withAlpha(AMBER, 0.75), k: 0.78 },
    { w: 18, c: withAlpha(AMBER_HI, 0.95), k: 0.5 },
  ];
  for (const L of layers) {
    ctx.beginPath();
    ctx.moveTo(cx - L.w, baseY);
    ctx.bezierCurveTo(cx - L.w, baseY - hh * L.k * 0.55, cx - L.w * 0.5 + sway, baseY - hh * L.k * 0.8, cx + sway * 0.6, baseY - hh * L.k);
    ctx.bezierCurveTo(cx + L.w * 0.5 + sway, baseY - hh * L.k * 0.8, cx + L.w, baseY - hh * L.k * 0.55, cx + L.w, baseY);
    ctx.closePath();
    ctx.fillStyle = L.c;
    ctx.fill();
  }
  // embers
  for (let i = 0; i < 7; i++) {
    const ph = r();
    const life = ((t * (0.5 + ph * 0.6) + ph * 7) % 1);
    const ex = cx + (r() - 0.5) * 70 + Math.sin(t * 3 + i * 2.1) * 10;
    const ey = baseY - hh * 0.7 - life * (70 + ph * 90);
    dot(ctx, ex, ey, 3.5 * (1 - life) + 1, AMBER_HI, { alpha: (1 - life) * 0.8 * intensity });
  }
}

function meter(ctx, m, level, col, { alpha = 1, pegged = false, t = 0 } = {}) {
  const { x, y, w, h } = m;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(10,7,4,0.85)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // red zone (top 18%)
  ctx.save();
  rr(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = withAlpha(ROSE, pegged ? 0.28 + 0.18 * Math.sin(t * 9) : 0.14);
  ctx.fillRect(x, y, w, h * 0.18);
  // fill
  const fh = h * clamp(level);
  const g = ctx.createLinearGradient(0, y + h - fh, 0, y + h);
  g.addColorStop(0, withAlpha(col, 0.95));
  g.addColorStop(1, withAlpha(col, 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(x + 4, y + h - fh, w - 8, fh);
  ctx.restore();
  // ticks
  ctx.strokeStyle = withAlpha(CREAM, 0.25);
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    const ty = y + (h * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x + w - 14, ty);
    ctx.lineTo(x + w - 4, ty);
    ctx.stroke();
  }
  ctx.restore();
}

function dial(ctx, cx, cy, r, value, col, { alpha = 1, labelTxt = '' } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  // body
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  g.addColorStop(0, STEEL_M);
  g.addColorStop(1, STEEL_D);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.9);
  ctx.lineWidth = 3;
  ctx.stroke();
  // ticks around the top 270 degrees
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) {
    const a = lerp(a0, a1, i / 10);
    const r0 = r - 12, r1 = i % 5 === 0 ? r - 26 : r - 19;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = withAlpha(CREAM, i % 5 === 0 ? 0.7 : 0.3);
    ctx.lineWidth = i % 5 === 0 ? 4 : 2;
    ctx.stroke();
  }
  // needle: value 0..1 maps across the sweep
  const a = lerp(a0, a1, clamp(value));
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * 12, cy - Math.sin(a) * 12);
  ctx.lineTo(cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30));
  ctx.strokeStyle = col;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  // digits inside
  text(ctx, value.toFixed(3), cx, cy + r * 0.52, { size: 36, family: MONO, weight: 700, color: CREAM, align: 'center' });
  if (labelTxt) text(ctx, labelTxt, cx, cy - r - 16, { size: 36, family: UI, weight: 700, color: withAlpha(CREAM, 0.85), align: 'center' });
  ctx.restore();
}

function station(ctx, t, env, S, side) {
  const isLeft = side === 'left';
  const col = isLeft ? AMBER : ROSE;
  const colHi = isLeft ? AMBER_HI : ROSE_HI;
  const st = stationState(env, isLeft);
  const slide = st.slide; // 0..1 entrance
  const off = (1 - easeOut(slide)) * (isLeft ? -420 : 420);
  ctx.save();
  ctx.translate(off, 0);
  ctx.globalAlpha *= clamp(slide * 1.4);

  // dish labels
  text(ctx, isLeft ? 'DISH 1' : 'DISH 2', S.cx, 306, { size: 48, weight: 800, family: UI, color: CREAM, align: 'center' });
  text(ctx, isLeft ? 'shape - classification' : 'position - regression', S.cx, 352, { size: 36, weight: 600, family: UI, color: col, align: 'center' });

  // steam
  ctx.save();
  ctx.strokeStyle = withAlpha(CREAM, 0.13);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const sx = S.cx - 40 + i * 40;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const yy = S.pan - 30 - k * 14;
      const xx = sx + Math.sin(t * 1.6 + k * 0.5 + i * 2) * 9;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // pan
  ctx.beginPath();
  ctx.ellipse(S.cx, S.pan, 100, 24, 0, 0, Math.PI * 2);
  const pg = ctx.createLinearGradient(0, S.pan - 24, 0, S.pan + 24);
  pg.addColorStop(0, STEEL_M);
  pg.addColorStop(1, STEEL_D);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.9);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(S.cx, S.pan - 6, 84, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(col, 0.16 + 0.1 * st.level);
  ctx.fill();
  // handle
  ctx.beginPath();
  ctx.moveTo(S.cx + (isLeft ? -100 : 100), S.pan);
  ctx.lineTo(S.cx + (isLeft ? -168 : 168), S.pan - 14);
  ctx.strokeStyle = STEEL_M;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.stroke();

  // flame between pan and stove
  flame(ctx, t, S.cx, 792, 30 + st.level * 120, isLeft ? 3 : 8, st.level);

  // stove band
  rr(ctx, S.cx - 130, 792, 260, 58, 10);
  const sg = ctx.createLinearGradient(0, 792, 0, 850);
  sg.addColorStop(0, STEEL_M);
  sg.addColorStop(1, STEEL_D);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.7);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = withAlpha('#000000', 0.5);
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const bx = S.cx - 100 + i * 50;
    ctx.beginPath();
    ctx.moveTo(bx, 800);
    ctx.lineTo(bx, 842);
    ctx.stroke();
  }

  // loss meter
  meter(ctx, S.meter, st.level, col, { alpha: st.meterAlpha, pegged: !isLeft && st.level > 0.95, t });
  text(ctx, 'LOSS', S.meter.x + S.meter.w / 2, S.meter.y + S.meter.h + 44, { size: 36, weight: 700, family: UI, color: withAlpha(CREAM, 0.8 * st.meterAlpha), align: 'center' });

  // lambda dial
  dial(ctx, S.dial[0], S.dial[1], 64, st.weight, col, { alpha: st.dialAlpha, labelTxt: 'lambda' });
  ctx.restore();
}

// per-station animated state driven by beats
function stationState(env, isLeft) {
  const k = env.key;
  const reached = (key) => env.reached(key);
  let slide = 1, level = isLeft ? 0.12 : 1.0, meterAlpha = 0, dialAlpha = 0, weight = 1;
  if (k === 'hook') {
    slide = clamp(env.phase('hook').local / 0.7);
    level = isLeft ? 0.12 : 1.0;
  }
  if (reached('meters')) meterAlpha = 1;
  if (reached('dials')) dialAlpha = 1;
  if (k === 'meters') {
    const p = easeOut(clamp(env.phase('meters').local / 1.1));
    level = isLeft ? lerp(0.05, 0.12, p) : lerp(0.3, 1.0, p);
  }
  if (reached('dials')) {
    const p = easeInOut(clamp(env.phase('dials').local / Math.max(0.8, env.phase('dials').dur * 0.55)));
    weight = isLeft ? lerp(1, W_SHAPE, p) : lerp(1, W_POS, p);
  }
  if (k === 'hook') meterAlpha = 0;
  return { slide, level, meterAlpha, dialAlpha, weight };
}

function trunkAndFlow(ctx, t, env) {
  const k = env.key;
  const on = env.reached('setup') ? 1 : 0;
  if (!on && k !== 'setup') return;
  const appear = k === 'setup' ? easeOut(clamp(env.phase('setup').local / 0.9)) : 1;
  const flowing = env.reached('split');
  ctx.save();
  ctx.globalAlpha *= appear;

  // inflow pipe
  polyline(ctx, PIPE, { color: withAlpha(STEEL_L, 0.55), width: 26, cap: 'round' });
  polyline(ctx, PIPE, { color: withAlpha('#000000', 0.35), width: 16, cap: 'round' });

  // trunk column
  rr(ctx, TRUNK.x, TRUNK.y, TRUNK.w, TRUNK.h, 16);
  const tg = ctx.createLinearGradient(TRUNK.x, 0, TRUNK.x + TRUNK.w, 0);
  tg.addColorStop(0, STEEL_D);
  tg.addColorStop(0.5, STEEL_M);
  tg.addColorStop(1, STEEL_D);
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.9);
  ctx.lineWidth = 3;
  ctx.stroke();
  // inner glow core
  const core = ctx.createLinearGradient(0, TRUNK.y, 0, TRUNK.y + TRUNK.h);
  core.addColorStop(0, withAlpha(AMBER, 0.05));
  core.addColorStop(0.5, withAlpha(AMBER, flowing ? 0.3 : 0.12));
  core.addColorStop(1, withAlpha(AMBER, 0.05));
  ctx.fillStyle = core;
  ctx.fillRect(TRUNK.x + 14, TRUNK.y + 10, TRUNK.w - 28, TRUNK.h - 20);
  // bands
  ctx.strokeStyle = withAlpha('#000000', 0.4);
  ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    const by = TRUNK.y + (TRUNK.h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(TRUNK.x + 6, by);
    ctx.lineTo(TRUNK.x + TRUNK.w - 6, by);
    ctx.stroke();
  }
  // vertical label
  text(ctx, 'SHARED TRUNK', TRUNK.x + TRUNK.w / 2 + 12, TRUNK.y + TRUNK.h / 2, {
    size: 36, weight: 800, family: UI, color: withAlpha(CREAM, 0.9), align: 'center', rotation: -Math.PI / 2, letterSpacing: 6,
  });

  // split pipes (drawn as faint guides once split begins)
  if (flowing) {
    polyline(ctx, SPLIT_L, { color: withAlpha(AMBER, 0.28), width: 10 });
    polyline(ctx, SPLIT_R, { color: withAlpha(ROSE, 0.28), width: 10 });
    // junction glow
    const jp = 0.6 + 0.4 * Math.sin(t * 5);
    ctx.beginPath();
    ctx.arc(JUNCTION[0], JUNCTION[1], 26 + 6 * jp, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(AMBER_HI, 0.25 * jp);
    ctx.fill();
  }

  // particles
  if (flowing) {
    stream(ctx, t, PIPE, { count: 6, speed: 0.3, col: AMBER_HI, size: 7 });
    stream(ctx, t, TRUNK_PATH, { count: 8, speed: 0.24, col: AMBER_HI, size: 8 });
    stream(ctx, t, SPLIT_L, { count: 7, speed: 0.2, col: AMBER, size: 7 });
    stream(ctx, t, SPLIT_R, { count: 7, speed: 0.2, col: ROSE, size: 7 });
  }
  ctx.restore();
}

function totalBar(ctx, t, env) {
  if (!env.reached('drown')) return;
  const appear = env.key === 'drown' ? easeOut(clamp(env.phase('drown').local / 0.7)) : 1;
  const wS = stationState(env, true).weight;
  const wP = stationState(env, false).weight;
  const cS = wS * RAW_CE;
  const cP = wP * RAW_MSE;
  const total = cS + cP;
  const fracS = cS / total;
  ctx.save();
  ctx.globalAlpha *= appear;
  ctx.translate(0, (1 - appear) * 60);
  text(ctx, 'TOTAL LOSS', BAR.x, BAR.y - 18, { size: 36, weight: 800, family: UI, color: withAlpha(CREAM, 0.9), letterSpacing: 3 });
  text(ctx, 'weighted sum of both dishes', BAR.x + BAR.w, BAR.y - 18, { size: 36, weight: 600, family: UI, color: withAlpha(CREAM, 0.55), align: 'right' });
  // track
  rr(ctx, BAR.x, BAR.y, BAR.w, BAR.h, 14);
  ctx.fillStyle = 'rgba(10,7,4,0.85)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  // segments (real weighted split)
  ctx.save();
  rr(ctx, BAR.x, BAR.y, BAR.w, BAR.h, 14);
  ctx.clip();
  const wSegS = BAR.w * fracS;
  const gS = ctx.createLinearGradient(BAR.x, 0, BAR.x + wSegS, 0);
  gS.addColorStop(0, withAlpha(AMBER, 0.9));
  gS.addColorStop(1, withAlpha(AMBER, 0.55));
  ctx.fillStyle = gS;
  ctx.fillRect(BAR.x, BAR.y, wSegS, BAR.h);
  const gP = ctx.createLinearGradient(BAR.x + wSegS, 0, BAR.x + BAR.w, 0);
  gP.addColorStop(0, withAlpha(ROSE, 0.55));
  gP.addColorStop(1, withAlpha(ROSE, 0.95));
  ctx.fillStyle = gP;
  ctx.fillRect(BAR.x + wSegS, BAR.y, BAR.w - wSegS, BAR.h);
  ctx.restore();
  // segment labels when wide enough
  if (wSegS > 150) text(ctx, 'shape', BAR.x + wSegS / 2, BAR.y + BAR.h / 2 + 13, { size: 36, weight: 800, family: UI, color: '#20120A', align: 'center' });
  if (BAR.w - wSegS > 150) text(ctx, 'position', BAR.x + wSegS + (BAR.w - wSegS) / 2, BAR.y + BAR.h / 2 + 13, { size: 36, weight: 800, family: UI, color: '#20120A', align: 'center' });
  // divider
  ctx.beginPath();
  ctx.moveTo(BAR.x + wSegS, BAR.y + 4);
  ctx.lineTo(BAR.x + wSegS, BAR.y + BAR.h - 4);
  ctx.strokeStyle = withAlpha(CREAM, 0.9);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // hand-choice stamp during 'still'
  if (env.key === 'still') {
    const since = env.cue('still', 'hand');
    const p = easeOutBack(clamp(since / 0.45));
    if (p > 0) {
      ctx.save();
      ctx.translate(540, 930);
      ctx.rotate(-0.05);
      ctx.scale(Math.max(0.01, p), Math.max(0.01, p));
      rr(ctx, -170, -55, 340, 110, 14);
      ctx.fillStyle = 'rgba(20,10,8,0.88)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(ROSE_HI, 0.95);
      ctx.lineWidth = 6;
      ctx.stroke();
      text(ctx, 'HAND CHOICE', 0, -8, { size: 42, weight: 800, family: UI, color: ROSE_HI, align: 'center', letterSpacing: 3 });
      text(ctx, 'not tuned', 0, 38, { size: 36, weight: 700, family: UI, color: withAlpha(CREAM, 0.8), align: 'center' });
      ctx.restore();
    }
  }
}

function tickets(ctx, t, env) {
  if (!env.reached('mtcnn')) return;
  const dim = env.key === 'mtcnn' ? easeOut(clamp(env.phase('mtcnn').local / 0.5)) : (env.key === 'end' ? 1 - easeOut(clamp(env.phase('end').local / 0.5)) : 1);
  if (dim <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= dim;
  ctx.fillStyle = `rgba(8,5,3,${0.62 * dim})`;
  ctx.fillRect(0, 120, W, 1030);
  const items = [
    { txt: 'face presence - classify', col: AMBER },
    { txt: 'box adjustments - regress', col: ROSE },
    { txt: '5 landmarks - regress', col: '#7FD4FF' },
  ];
  text(ctx, 'M T C N N - three tasks, one cascade', W / 2, 470, { size: 44, weight: 800, family: UI, color: CREAM, align: 'center' });
  items.forEach((it, i) => {
    const p = easeOutBack(clamp((env.phase('mtcnn').local - 0.35 - i * 0.3) / 0.5));
    if (p <= 0) return;
    const y = 540 + i * 150;
    ctx.save();
    ctx.globalAlpha *= clamp(p * 1.5);
    ctx.translate((1 - p) * 300, 0);
    rr(ctx, 240, y, 600, 110, 18);
    ctx.fillStyle = 'rgba(24,16,10,0.95)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(it.col, 0.9);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = it.col;
    ctx.fillRect(240, y, 14, 110);
    text(ctx, it.txt, 290, y + 68, { size: 40, weight: 700, family: UI, color: CREAM });
    ctx.restore();
  });
  ctx.restore();
}

function pendantLamp(ctx, t, cx, panY, col) {
  // cord + shade
  ctx.strokeStyle = withAlpha(STEEL_L, 0.7);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, 120);
  ctx.lineTo(cx, 168);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 46, 208);
  ctx.lineTo(cx - 16, 168);
  ctx.lineTo(cx + 16, 168);
  ctx.lineTo(cx + 46, 208);
  ctx.closePath();
  const sg = ctx.createLinearGradient(0, 168, 0, 208);
  sg.addColorStop(0, STEEL_M);
  sg.addColorStop(1, STEEL_D);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.8);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // bulb
  const bg = ctx.createRadialGradient(cx, 214, 2, cx, 214, 26);
  bg.addColorStop(0, withAlpha(AMBER_HI, 0.95));
  bg.addColorStop(1, withAlpha(AMBER, 0));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, 214, 26, 0, Math.PI * 2);
  ctx.fill();
  // light cone down to the pan
  const cone = ctx.createLinearGradient(0, 208, 0, panY);
  cone.addColorStop(0, withAlpha(col, 0.13));
  cone.addColorStop(1, withAlpha(col, 0));
  ctx.beginPath();
  ctx.moveTo(cx - 40, 208);
  ctx.lineTo(cx + 40, 208);
  ctx.lineTo(cx + 150, panY);
  ctx.lineTo(cx - 150, panY);
  ctx.closePath();
  ctx.fillStyle = cone;
  ctx.fill();
}

function topFunnel(ctx, t, env) {
  if (!env.reached('setup')) return;
  const appear = env.key === 'setup' ? easeOut(clamp(env.phase('setup').local / 0.9)) : 1;
  ctx.save();
  ctx.globalAlpha *= appear;
  ctx.beginPath();
  ctx.moveTo(540 - 64, 128);
  ctx.lineTo(540 + 64, 128);
  ctx.lineTo(540 + 20, 172);
  ctx.lineTo(540 - 20, 172);
  ctx.closePath();
  const fg = ctx.createLinearGradient(0, 128, 0, 172);
  fg.addColorStop(0, STEEL_M);
  fg.addColorStop(1, STEEL_D);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.strokeStyle = withAlpha(STEEL_L, 0.8);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, 'INPUTS', 540, 112, { size: 36, weight: 800, family: UI, color: withAlpha(CREAM, 0.75), align: 'center', letterSpacing: 4 });
  ctx.restore();
}

export default defineVideo({
  id: 151,
  backdrop: false,
  draw(ctx, t, env) {
    // warm kitchen background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1C0F07');
    bg.addColorStop(0.55, BG0);
    bg.addColorStop(1, '#080503');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const glowG = ctx.createRadialGradient(540, 520, 60, 540, 520, 900);
    glowG.addColorStop(0, withAlpha(AMBER, 0.13));
    glowG.addColorStop(1, withAlpha(AMBER, 0));
    ctx.fillStyle = glowG;
    ctx.fillRect(0, 0, W, H);
    // faint wall tiles
    ctx.strokeStyle = 'rgba(255,190,120,0.045)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 108) {
      ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 420); ctx.stroke();
    }
    for (let y = 120; y <= 420; y += 100) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    pendantLamp(ctx, t, LEFT.cx, LEFT.pan, AMBER);
    pendantLamp(ctx, t, RIGHT.cx, RIGHT.pan, ROSE);
    topFunnel(ctx, t, env);
    trunkAndFlow(ctx, t, env);
    station(ctx, t, env, LEFT, 'left');
    station(ctx, t, env, RIGHT, 'right');
    totalBar(ctx, t, env);
    tickets(ctx, t, env);

    // end card
    if (env.key === 'end') {
      const p = easeOut(clamp(env.phase('end').local / 0.6));
      ctx.save();
      ctx.globalAlpha *= p;
      ctx.fillStyle = `rgba(8,5,3,${0.55 * p})`;
      ctx.fillRect(0, 120, W, 1030);
      bigType(ctx, 'BALANCE THE SCALES', W / 2, 560, { size: 88, p, mode: 'rise', color: CREAM, glowColor: AMBER, glowBlur: 40 });
      const p2 = easeOut(clamp((env.cue('end', 'recipes') + 0.15) / 0.5));
      if (p2 > 0) bigType(ctx, 'first. then the recipes.', W / 2, 690, { size: 54, p: p2, mode: 'rise', color: AMBER });
      ctx.restore();
    }

    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
