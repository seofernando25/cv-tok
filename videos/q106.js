// Q106 · "Three knobs, one ratio" — format: volume-knob.
// A brushed-charcoal hi-fi faceplate: three big rotary knobs (DEPTH, WIDTH, RESOLUTION),
// an oscilloscope whose waveform distorts when the knobs are unbalanced and clears when they
// turn together in ratio, VU meters, and a B0–B7 model ladder. All motion keys off env phases.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, vignette, grain, withAlpha,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const AMBER = '#FFC23D';
const RED = '#FF4D6A';
const INK = '#C9C6D3';
const DIM = '#8A8D9C';

const PANEL = { x: 40, y: 100, w: 1000, h: 1460 };
const SCOPE = { x: 90, y: 155, w: 900, h: 285 };
const KNOB_CY = 730;
const KNOB_R = 96;
const KNOBS = [
  { cx: 250, key: 'd', label: 'DEPTH' },
  { cx: 540, key: 'w', label: 'WIDTH' },
  { cx: 830, key: 'r', label: 'RESOLUTION' },
];

// target knob positions per beat (0.5 = B0 baseline)
const TARGETS = {
  hook: { d: 0.95, w: 0.5, r: 0.5 },
  panel: { d: 0.5, w: 0.5, r: 0.5 },
  'depth-alone': { d: 0.92, w: 0.5, r: 0.5 },
  'width-alone': { d: 0.5, w: 0.92, r: 0.5 },
  'res-alone': { d: 0.5, w: 0.5, r: 0.92 },
  compound: { d: 0.85, w: 0.85, r: 0.85 },
  ladder: { d: 0.85, w: 0.85, r: 0.85 },
  b7: { d: 0.95, w: 0.95, r: 0.95 },
  budget: { d: 0.95, w: 0.95, r: 0.95 },
  lock: { d: 0.85, w: 0.85, r: 0.85 },
};

const knobAngle = (v) => ((135 + 270 * v) * Math.PI) / 180;

function valsAt(env) {
  const i = env.beatIndex;
  const cur = TARGETS[env.current.key] || TARGETS.lock;
  const prev = i > 0 ? TARGETS[env.beats[i - 1].key] || cur : { d: 0.5, w: 0.5, r: 0.5 };
  const k = easeInOut(clamp(env.phase(env.current.key).local / 0.9));
  return { d: lerp(prev.d, cur.d, k), w: lerp(prev.w, cur.w, k), r: lerp(prev.r, cur.r, k) };
}

/** Imbalance between the three knobs drives the distortion; the worst offender picks its character. */
function signal(v) {
  const mean = (v.d + v.w + v.r) / 3;
  const devs = [
    ['smear', Math.abs(v.d - mean)],
    ['flutter', Math.abs(v.w - mean)],
    ['hiss', Math.abs(v.r - mean)],
  ].sort((a, b) => b[1] - a[1]);
  const imb = (devs[0][1] + devs[1][1] + devs[2][1]) / 2;
  const distort = clamp(imb * 2.4);
  return { mean, distort, mode: distort < 0.06 ? 'clean' : devs[0][0] };
}

function waveY(u, t, mode, d) {
  const base = Math.sin(u * TAU * 2.5 + t * 2.0);
  if (mode === 'clean' || d <= 0.001) return base;
  if (mode === 'smear') {
    return base * (1 - 0.3 * d) + d * 0.55 * Math.sin(u * TAU * 5.3 - t * 1.7) + d * 0.25 * Math.sin(u * TAU * 11.1 + t * 3.3);
  }
  if (mode === 'flutter') {
    const m = 1 - d * 0.75 * (0.5 + 0.5 * Math.sin(u * TAU * 7 + t * 9));
    return base * m;
  }
  // hiss: quantized steps plus high-frequency noise
  const q = Math.round(base * 6) / 6;
  return lerp(base, q, d) + d * 0.22 * Math.sin(u * TAU * 47 + t * 17) * Math.sin(u * 91.7 + t * 5.1);
}

// ── room + faceplate ──
function drawRoom(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0B0C10');
  g.addColorStop(0.55, '#07080B');
  g.addColorStop(1, '#040507');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(540, 520, 80, 540, 520, 950);
  rg.addColorStop(0, 'rgba(255,194,61,0.055)');
  rg.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, 1400);
}

function drawPanel(ctx) {
  const { x, y, w, h } = PANEL;
  // body
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#22262C');
  bg.addColorStop(0.08, '#1A1D22');
  bg.addColorStop(0.9, '#101216');
  bg.addColorStop(1, '#0B0D10');
  rr(ctx, x, y, w, h, 28);
  ctx.fillStyle = bg;
  ctx.fill();
  // brushed texture (static, seeded)
  ctx.save();
  rr(ctx, x, y, w, h, 28);
  ctx.clip();
  const R = rng(106);
  for (let i = 0; i < 122; i++) {
    const yy = y + i * 12 + R() * 6;
    ctx.strokeStyle = `rgba(255,255,255,${0.012 + R() * 0.022})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy + (R() - 0.5) * 3);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${0.05 + R() * 0.06})`;
    ctx.lineWidth = 2 + R() * 3;
    const yy = y + R() * h;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy + (R() - 0.5) * 8);
    ctx.stroke();
  }
  ctx.restore();
  // edge light + hairline
  rr(ctx, x, y, w, h, 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = withAlpha(AMBER, 0.35);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 40, y + 2);
  ctx.lineTo(x + w - 40, y + 2);
  ctx.stroke();
  // screws
  [[x + 30, y + 30], [x + w - 30, y + 30], [x + 30, y + h - 30], [x + w - 30, y + h - 30]].forEach(([sx, sy]) => {
    ctx.fillStyle = '#2E333A';
    ctx.beginPath();
    ctx.arc(sx, sy, 11, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy);
    ctx.lineTo(sx + 6, sy);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(sx - 3, sy - 3, 4, 0, TAU);
    ctx.fill();
  });
}

// ── lower deck: seam + dim speaker grille (kept dark so the caption band stays calm) ──
function drawLowerDeck(ctx) {
  const { x, w } = PANEL;
  // seam groove
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 24, 1196);
  ctx.lineTo(x + w - 24, 1196);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 24, 1201);
  ctx.lineTo(x + w - 24, 1201);
  ctx.stroke();
  // grille
  const gx = 90;
  const gy = 1236;
  const gw = 900;
  const gh = 264;
  rr(ctx, gx, gy, gw, gh, 20);
  ctx.fillStyle = '#080A0D';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  rr(ctx, gx, gy, gw, gh, 20);
  ctx.clip();
  const rg = ctx.createRadialGradient(540, gy + gh / 2, 40, 540, gy + gh / 2, 520);
  rg.addColorStop(0, 'rgba(255,194,61,0.05)');
  rg.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(gx, gy, gw, gh);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let yy = gy + 16; yy < gy + gh - 8; yy += 26) {
    for (let xx = gx + 16 + ((yy / 26) % 2) * 13; xx < gx + gw - 8; xx += 26) {
      ctx.beginPath();
      ctx.arc(xx, yy, 3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ── oscilloscope ──
function drawScope(ctx, t, sig) {
  const { x, y, w, h } = SCOPE;
  rr(ctx, x - 8, y - 8, w + 16, h + 16, 22);
  ctx.fillStyle = '#0A0C10';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.clip();
  const sg = ctx.createLinearGradient(0, y, 0, y + h);
  sg.addColorStop(0, '#060A0C');
  sg.addColorStop(1, '#030506');
  ctx.fillStyle = sg;
  ctx.fillRect(x, y, w, h);
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (w * i) / 8, y);
    ctx.lineTo(x + (w * i) / 8, y + h);
    ctx.stroke();
  }
  for (const f of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(x, y + h * f);
    ctx.lineTo(x + w, y + h * f);
    ctx.stroke();
  }
  // waveform (ghost + main trace)
  const cy = y + h / 2;
  const amp = (h / 2 - 30) * (0.55 + 0.45 * sig.mean);
  const trace = (width, blur, alpha) => {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = blur;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 6) {
      const u = px / w;
      let v = waveY(u, t, sig.mode, sig.distort);
      v = clamp(v * (1 + 1.1 * sig.distort), -1, 1);
      const yy = cy - v * amp;
      if (px === 0) ctx.moveTo(x + px, yy);
      else ctx.lineTo(x + px, yy);
    }
    ctx.stroke();
    ctx.restore();
  };
  trace(9, 26, 0.22);
  trace(4, 12, 0.95);
  ctx.restore();
  // labels
  text(ctx, 'OUTPUT', x + 24, y + 46, { size: 36, weight: 700, family: 'mono', color: 'rgba(255,255,255,0.35)', letterSpacing: 4 });
  const clipOn = sig.distort > 0.45 && Math.sin(t * 10) > -0.3;
  text(ctx, 'CLIP', x + w - 66, y + 46, { size: 36, weight: 700, family: 'mono', align: 'right', color: clipOn ? RED : 'rgba(255,255,255,0.14)', letterSpacing: 4 });
  ctx.save();
  if (clipOn) {
    ctx.shadowColor = RED;
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = clipOn ? RED : 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.arc(x + w - 38, y + 34, 10, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ── VU meter strip ──
function drawVU(ctx, t, sig) {
  text(ctx, 'VU', 110, 498, { size: 36, weight: 700, family: 'mono', color: DIM, letterSpacing: 4 });
  const n = 20;
  const x0 = 180;
  const segW = 34;
  const gap = 4.4;
  const level = clamp(0.22 + 0.18 * Math.sin(t * 2.3) + 0.12 * Math.sin(t * 5.7 + 1.3) + sig.distort * 0.6 + (sig.mean - 0.5) * 0.3);
  const lit = level * n;
  for (let i = 0; i < n; i++) {
    const on = i < lit;
    const hot = i >= n - 3;
    ctx.fillStyle = on ? (hot ? RED : AMBER) : 'rgba(255,255,255,0.06)';
    if (on) {
      ctx.save();
      ctx.shadowColor = hot ? RED : AMBER;
      ctx.shadowBlur = 8;
      rr(ctx, x0 + i * (segW + gap), 472, segW, 26, 5);
      ctx.fill();
      ctx.restore();
    } else {
      rr(ctx, x0 + i * (segW + gap), 472, segW, 26, 5);
      ctx.fill();
    }
  }
}

// ── rotary knob ──
function drawKnob(ctx, cx, cy, r, v, labelStr, active) {
  const a0 = knobAngle(0);
  const av = knobAngle(v);
  // bezel
  const bg = ctx.createLinearGradient(cx, cy - r - 16, cx, cy + r + 16);
  bg.addColorStop(0, '#343A42');
  bg.addColorStop(1, '#0D0F13');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 16, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // ticks
  for (let i = 0; i <= 10; i++) {
    const a = knobAngle(i / 10);
    const major = i % 5 === 0;
    ctx.strokeStyle = major ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = major ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
    ctx.lineTo(cx + Math.cos(a) * (r + (major ? 15 : 10)), cy + Math.sin(a) * (r + (major ? 15 : 10)));
    ctx.stroke();
  }
  // LED arc
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 24, a0, knobAngle(1));
  ctx.stroke();
  if (v > 0.01) {
    ctx.save();
    ctx.globalAlpha *= active;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 24, a0, av);
    ctx.stroke();
    ctx.restore();
  }
  // body
  const rg = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  rg.addColorStop(0, '#4C525B');
  rg.addColorStop(0.55, '#262B32');
  rg.addColorStop(1, '#121419');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (r * i) / 4, 0, TAU);
    ctx.stroke();
  }
  // pointer
  ctx.save();
  ctx.globalAlpha *= active;
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.shadowColor = AMBER;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(av) * r * 0.16, cy - Math.sin(av) * r * 0.16);
  ctx.lineTo(cx + Math.cos(av) * r * 0.74, cy + Math.sin(av) * r * 0.74);
  ctx.stroke();
  ctx.restore();
  // cap
  ctx.fillStyle = '#0C0E12';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // engraved label + readout
  text(ctx, labelStr, cx, cy + r + 54, { size: 40, weight: 700, family: 'mono', color: INK, align: 'center', letterSpacing: 6, alpha: 0.55 + 0.45 * active });
  const mult = 1 + (v - 0.5) * 1.8;
  text(ctx, '×' + mult.toFixed(1), cx, cy + r + 96, { size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center', alpha: active });
}

// ── info row: B0–B7 ladder chips, then the params/memory/detail gauges ──
function drawInfoRow(ctx, env, t, sig) {
  const budgetPh = env.phase('budget');
  const gaugeA = env.reached('budget') ? clamp(budgetPh.local / 0.6) : 0;
  const chipA = 1 - gaugeA;
  if (chipA > 0.01) {
    const ladderPh = env.phase('ladder');
    for (let i = 0; i < 8; i++) {
      const x = 90 + i * 113.5;
      const y = 962;
      const w = 103;
      const h = 64;
      let lit = i === 0;
      let pulse = 0;
      if (env.reached('b7')) {
        lit = true;
        if (i === 7) pulse = 0.5 + 0.5 * Math.sin(t * 4);
      } else if (env.reached('ladder')) {
        lit = ladderPh.local > 0.4 + i * 0.5;
      }
      ctx.save();
      ctx.globalAlpha *= chipA;
      rr(ctx, x, y, w, h, 12);
      ctx.fillStyle = lit ? withAlpha(AMBER, 0.14 + 0.12 * pulse) : 'rgba(255,255,255,0.04)';
      ctx.fill();
      if (lit && pulse > 0) {
        ctx.shadowColor = AMBER;
        ctx.shadowBlur = 20 * pulse;
      }
      ctx.strokeStyle = lit ? AMBER : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = lit ? 2.5 : 1.5;
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      text(ctx, 'B' + i, x + w / 2, y + h / 2 + 13, {
        size: 36, weight: 700, family: 'mono', align: 'center',
        color: lit ? AMBER : 'rgba(255,255,255,0.30)',
      });
      ctx.restore();
    }
  }
  if (gaugeA > 0.01) {
    const g = clamp((sig.mean - 0.5) / 0.45);
    const grow = easeOut(clamp(budgetPh.local / 1.2));
    const labels = ['PARAMS', 'MEMORY', 'DETAIL'];
    KNOBS.forEach((k, i) => {
      ctx.save();
      ctx.globalAlpha *= gaugeA;
      text(ctx, labels[i], k.cx, 995, { size: 36, weight: 700, family: 'mono', color: INK, align: 'center', letterSpacing: 4 });
      rr(ctx, k.cx - 110, 1008, 220, 20, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      const fw = 220 * g * grow;
      if (fw > 2) {
        ctx.save();
        ctx.shadowColor = AMBER;
        ctx.shadowBlur = 10;
        rr(ctx, k.cx - 110, 1008, Math.max(20, fw), 20, 10);
        ctx.fillStyle = AMBER;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    });
  }
}

// ── compound banner + closing line ──
function drawBanner(ctx, env) {
  if (!env.reached('compound')) return;
  const a = clamp(env.phase('compound').local / 0.8);
  text(ctx, 'ONE COEFFICIENT · FIXED RATIO', 540, 565, {
    size: 36, weight: 700, family: 'mono', color: AMBER, align: 'center', alpha: a, letterSpacing: 3,
  });
}

function drawLock(ctx, env) {
  if (!env.reached('lock')) return;
  const ph = env.phase('lock');
  const p = easeOutBack(clamp(ph.local / 0.7));
  const a = clamp(ph.local / 0.4);
  text(ctx, 'ALL THREE, IN RATIO', 540, 1105, { size: 56, weight: 800, family: 'display', color: AMBER, align: 'center', alpha: a });
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(540 - 250 * p, 1128);
  ctx.lineTo(540 + 250 * p, 1128);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'DEPTH · WIDTH · RESOLUTION', 540, 1165, {
    size: 36, weight: 700, family: 'mono', color: INK, align: 'center',
    alpha: clamp((ph.local - 0.3) / 0.5), letterSpacing: 4,
  });
}

export default defineVideo({
  id: 106,
  accent: 'amber',
  backdrop: false,
  draw(ctx, t, env) {
    const vals = valsAt(env);
    const sig = signal(vals);
    drawRoom(ctx, t);
    ctx.save();
    // gentle drift + distortion shake (panel bottom stays above the caption band)
    ctx.translate(
      Math.sin(t * 0.31) * 5 + Math.sin(t * 37) * sig.distort * 4,
      Math.sin(t * 0.23) * 4 + Math.cos(t * 41) * sig.distort * 3,
    );
    drawPanel(ctx);
    drawScope(ctx, t, sig);
    drawVU(ctx, t, sig);
    drawBanner(ctx, env);
    let activeIdx = -1;
    if (env.is('hook', 'depth-alone')) activeIdx = 0;
    else if (env.is('width-alone')) activeIdx = 1;
    else if (env.is('res-alone')) activeIdx = 2;
    KNOBS.forEach((k, i) => {
      const active = activeIdx < 0 ? 1 : i === activeIdx ? 1 : 0.4;
      drawKnob(ctx, k.cx, KNOB_CY, KNOB_R, vals[k.key], k.label, active);
    });
    drawInfoRow(ctx, env, t, sig);
    drawLock(ctx, env);
    drawLowerDeck(ctx);
    ctx.restore();
    vignette(ctx, 0.5);
    grain(ctx, t, 0.05);
  },
});
