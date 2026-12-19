// Q70 · "The ResNet Makeover" — format: pimp-my-ride (garage bay, catalogue card per upgrade, car silhouette, tach gauge).
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, glow, grain, vignette, rng } from '../lib/kit.js';

const OR = '#ff7a1a';
const CHROME = '#cfd6de';
const DARK = '#0e1013';
const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";

const STEPS = ['recipe', 'ratios', 'stem', 'depthwise', 'inverted', 'fewer', 'swap', 'downsample', 'layerscale'];
const STEP_NAME = {
  recipe: ['0', 'TUNE-UP', 'training recipe'],
  ratios: ['1', 'STAGE RATIOS', '3-4-6-3  >  3-3-9-3'],
  stem: ['2', 'PATCHIFY STEM', '4x4 conv, stride 4'],
  depthwise: ['3', 'DEPTHWISE 7x7', 'one filter per channel'],
  inverted: ['4', 'INVERTED BOTTLENECK', '1x1 up x4, work, 1x1 down'],
  fewer: ['5', 'FEWER PARTS', '1 GELU + 1 norm per block'],
  swap: ['6', 'NEW FLUIDS', 'LayerNorm + GELU'],
  downsample: ['7', 'SPLIT DOWNSAMPLE', 'norm, 2x2 conv stride 2'],
  layerscale: ['8', 'LAYER SCALE', 'tiny learned dial'],
};

function bay(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a1c20'); g.addColorStop(0.55, '#101215'); g.addColorStop(1, '#060708');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // corrugated wall
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let x = 0; x < W; x += 36) ctx.fillRect(x, 0, 14, 900);
  // floor
  const fl = ctx.createLinearGradient(0, 900, 0, 1250);
  fl.addColorStop(0, '#23262b'); fl.addColorStop(1, '#0b0c0e');
  ctx.fillStyle = fl; ctx.fillRect(0, 900, W, 350);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 900); ctx.lineTo(W, 900); ctx.stroke();
  // hazard line
  ctx.save(); ctx.beginPath(); ctx.rect(0, 1090, W, 20); ctx.clip();
  for (let x = -40; x < W + 40; x += 40) { ctx.fillStyle = (x / 40) % 2 === 0 ? OR : '#111'; ctx.beginPath(); ctx.moveTo(x, 1110); ctx.lineTo(x + 20, 1090); ctx.lineTo(x + 40, 1090); ctx.lineTo(x + 20, 1110); ctx.fill(); }
  ctx.restore();
  // overhead lamps
  [220, 540, 860].forEach((x, i) => {
    ctx.fillStyle = '#2a2d33'; ctx.fillRect(x - 70, 0, 140, 22);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const l = ctx.createRadialGradient(x, 30, 5, x, 600, 560);
    const fl2 = 0.18 + 0.02 * Math.sin(t * 3 + i * 2);
    l.addColorStop(0, `rgba(255,236,200,${fl2 + 0.08})`); l.addColorStop(1, 'rgba(255,236,200,0)');
    ctx.fillStyle = l; ctx.beginPath(); ctx.moveTo(x - 60, 22); ctx.lineTo(x + 60, 22); ctx.lineTo(x + 420, 1000); ctx.lineTo(x - 420, 1000); ctx.fill();
    ctx.restore();
  });
}

// side view car silhouette. cfg: boxy (old) vs slick; parts toggles via arg
function car(ctx, cx, cy, s, o) {
  const body = o.body || '#6a7480';
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(0, 112, 330, 22, 0, 0, Math.PI * 2); ctx.fill();
  // body
  ctx.fillStyle = body;
  ctx.beginPath();
  if (o.slick) {
    ctx.moveTo(-320, 90); ctx.lineTo(-320, 30); ctx.quadraticCurveTo(-300, 0, -220, -10); ctx.lineTo(-120, -70);
    ctx.quadraticCurveTo(-60, -110, 40, -108); ctx.quadraticCurveTo(140, -100, 190, -20); ctx.lineTo(290, 0);
    ctx.quadraticCurveTo(330, 20, 330, 60); ctx.lineTo(330, 90);
  } else {
    ctx.moveTo(-320, 90); ctx.lineTo(-320, 20); ctx.lineTo(-200, 10); ctx.lineTo(-150, -80); ctx.lineTo(120, -80); ctx.lineTo(190, 5);
    ctx.lineTo(320, 20); ctx.lineTo(330, 90);
  }
  ctx.closePath(); ctx.fill();
  // body highlight
  const hg = ctx.createLinearGradient(0, -100, 0, 90);
  hg.addColorStop(0, 'rgba(255,255,255,0.28)'); hg.addColorStop(0.5, 'rgba(255,255,255,0.02)'); hg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = hg; ctx.fill();
  // windows
  ctx.fillStyle = '#10161d';
  ctx.beginPath();
  if (o.slick) { ctx.moveTo(-105, -8); ctx.lineTo(-62, -80); ctx.quadraticCurveTo(0, -92, 40, -90); ctx.quadraticCurveTo(110, -84, 150, -8); }
  else { ctx.moveTo(-170, 0); ctx.lineTo(-130, -64); ctx.lineTo(105, -64); ctx.lineTo(160, 0); }
  ctx.closePath(); ctx.fill();
  if (o.stripe) { ctx.fillStyle = OR; ctx.fillRect(-318, 52, 646, 14); }
  if (o.spoiler) { ctx.fillStyle = OR; ctx.fillRect(-338, -10, 70, 12); ctx.fillRect(-318, 2, 12, 28); }
  // wheels
  [-190, 200].forEach((x) => {
    ctx.fillStyle = '#050505'; ctx.beginPath(); ctx.arc(x, 90, 54, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.chrome ? CHROME : '#777'; ctx.beginPath(); ctx.arc(x, 90, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
    for (let k = 0; k < 5; k++) { const a = (o.spin || 0) + k * 1.2566; ctx.beginPath(); ctx.moveTo(x, 90); ctx.lineTo(x + Math.cos(a) * 32, 90 + Math.sin(a) * 32); ctx.stroke(); }
  });
  // headlight
  ctx.fillStyle = o.lights ? '#fff4c8' : '#555'; ctx.beginPath(); ctx.arc(316, 40, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (o.lights) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(cx + 316 * s, 0, cx + 1000, 0);
    g.addColorStop(0, 'rgba(255,240,200,0.4)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx + 316 * s, cy + 40 * s); ctx.lineTo(W + 100, cy - 140); ctx.lineTo(W + 100, cy + 200); ctx.fill();
    ctx.restore();
  }
}

function gauge(ctx, cx, cy, R, v) {
  // tach with no numeric labels: just ticks and a needle
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = '#0a0b0d'; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = CHROME; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.8 + (i / 10) * Math.PI * 1.4;
    ctx.strokeStyle = i > 7 ? OR : '#9aa3ad'; ctx.lineWidth = i % 5 === 0 ? 6 : 3;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R - 12), Math.sin(a) * (R - 12)); ctx.lineTo(Math.cos(a) * (R - 34), Math.sin(a) * (R - 34)); ctx.stroke();
  }
  const a = Math.PI * 0.8 + clamp(v) * Math.PI * 1.4;
  ctx.strokeStyle = OR; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (R - 40), Math.sin(a) * (R - 40)); ctx.stroke();
  ctx.fillStyle = CHROME; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, 'MODERNITY', cx, cy + R * 0.55, { size: 36, weight: 800, family: 'mono', color: '#9aa3ad', align: 'center', letterSpacing: 2 });
}

function card(ctx, x, y, w, h, step, p) {
  const a = easeOut(clamp(p));
  ctx.save(); ctx.translate(x, y + (1 - a) * 60); ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30;
  rr(ctx, 0, 0, w, h, 22); ctx.fillStyle = '#1b1e23'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = OR; ctx.fillRect(0, 0, w, 84);
  const [n, name, sub] = STEP_NAME[step];
  text(ctx, 'UPGRADE ' + n, 28, 56, { size: 36, weight: 800, family: 'mono', color: '#111' });
  text(ctx, name, 40, 150, { size: 46, weight: 800, family: 'mono', color: '#fff', maxWidth: w - 60 });
  text(ctx, sub, 40, 202, { size: 36, weight: 700, family: 'mono', color: CHROME, maxWidth: w - 60 });
  ctx.restore();
}

function blockBox(ctx, x, y, w, h, label, col, a = 1) {
  rr(ctx, x, y, w, h, 12); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fill();
  text(ctx, label, x + w / 2, y + h / 2 + 12, { size: 36, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: a, maxWidth: w - 12 });
  ctx.globalAlpha = 1;
}

// per-step demo drawn in region y ~ 440..1050
function demo(ctx, t, env, step) {
  const p = env.phase(step);
  const l = p.local;
  const cx = 540;
  if (step === 'recipe') {
    const items = ['LONGER TRAINING', 'STRONG AUGMENTATION', 'MODERN OPTIMIZER'];
    items.forEach((s, i) => {
      const a = easeOutBack(clamp((l - 0.4 - i * 0.9) / 0.5));
      ctx.save(); ctx.translate(cx, 560 + i * 130); ctx.scale(clamp(a), clamp(a), 1);
      rr(ctx, -420, -50, 840, 100, 16); ctx.fillStyle = '#23272d'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OR; ctx.stroke();
      text(ctx, s, 0, 14, { size: 40, weight: 800, family: 'mono', color: '#fff', align: 'center' });
      ctx.restore();
    });
    text(ctx, 'same car, better driver', cx, 1000, { size: 44, weight: 800, family: 'mono', color: OR, align: 'center', alpha: clamp((l - 3) / 0.5) });
  } else if (step === 'ratios') {
    const old = [3, 4, 6, 3], nw = [3, 3, 9, 3];
    const m = easeInOut(clamp((env.cue('ratios', 'shift') + 0.2) / 1.2));
    old.forEach((v, i) => {
      const cur = lerp(v, nw[i], m);
      const x = 150 + i * 200;
      text(ctx, 'S' + (i + 1), x + 60, 500, { size: 38, weight: 800, family: 'mono', color: '#9aa3ad', align: 'center' });
      for (let k = 0; k < 9; k++) {
        const on = clamp(cur - k);
        if (on <= 0) continue;
        rr(ctx, x, 940 - k * 44 - 36, 120, 36, 8); ctx.fillStyle = i === 2 ? OR : '#4d5560'; ctx.globalAlpha = on; ctx.fill(); ctx.globalAlpha = 1;
      }
      text(ctx, String(Math.round(cur)), x + 60, 1010, { size: 54, weight: 800, family: 'mono', color: i === 2 ? OR : CHROME, align: 'center' });
    });
  } else if (step === 'stem') {
    // image grid; old: overlapping 7x7 s2 ; new: 4x4 non-overlapping patches
    const gx = 190, gy = 470, n = 16, cs = 38;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      ctx.fillStyle = `hsl(${200 + ((i * 7 + j * 11) % 40)},30%,${28 + ((i + j) % 4) * 3}%)`;
      ctx.fillRect(gx + i * cs, gy + j * cs, cs - 2, cs - 2);
    }
    const nw = clamp(env.cue('stem', 'patchify') + 0.8) > 0.5 || env.cue('stem', 'goes') > 0;
    const k = Math.floor(clamp(l / 5) * 15.99);
    const pcs = cs * 4;
    for (let q = 0; q <= k; q++) {
      const i = q % 4, j = Math.floor(q / 4);
      ctx.strokeStyle = OR; ctx.lineWidth = 6; ctx.strokeRect(gx + i * pcs + 2, gy + j * pcs + 2, pcs - 6, pcs - 6);
      ctx.fillStyle = 'rgba(255,122,26,0.25)'; ctx.fillRect(gx + i * pcs + 2, gy + j * pcs + 2, pcs - 6, pcs - 6);
    }
    void nw;
    text(ctx, '4x4 patches, no overlap', cx, 440, { size: 38, weight: 800, family: 'mono', color: OR, align: 'center' });
  } else if (step === 'depthwise') {
    // stack of channels, each with its own 7x7 window
    const n = 5;
    for (let i = n - 1; i >= 0; i--) {
      const x = 180 + i * 56, y = 520 + i * 26;
      rr(ctx, x, y, 360, 360, 10); ctx.fillStyle = `hsl(${210 + i * 8},25%,${22 + i * 3}%)`; ctx.fill(); ctx.strokeStyle = '#59616c'; ctx.lineWidth = 3; ctx.stroke();
      const k = (env.t * 0.9 + i * 0.3) % 1;
      const wx = x + 20 + k * 230, wy = y + 40 + ((i * 53) % 160);
      ctx.strokeStyle = OR; ctx.lineWidth = 6; ctx.strokeRect(wx, wy, 90, 90);
      ctx.fillStyle = 'rgba(255,122,26,0.3)'; ctx.fillRect(wx, wy, 90, 90);
    }
    text(ctx, '7x7 window', 780, 560, { size: 40, weight: 800, family: 'mono', color: OR });
    text(ctx, 'per channel', 780, 610, { size: 36, weight: 700, family: 'mono', color: CHROME });
    text(ctx, 'wide reach, cheap', 540, 1040, { size: 40, weight: 800, family: 'mono', color: OR, align: 'center' });
  } else if (step === 'inverted') {
    const e = easeInOut(clamp(l / 3));
    const ws = [1, 1, 4, 1, 1];
    const labels = ['96', 'x4', '384', 'x4', '96'];
    void labels;
    const stages = [['IN', 96], ['1x1 UP', 384], ['7x7 DW', 384], ['1x1 DOWN', 96]];
    stages.forEach(([nm, c], i) => {
      const a = clamp(e * 4 - i);
      const h = 100 + (c / 384) * 300;
      const x = 120 + i * 220;
      rr(ctx, x, 760 - h / 2, 170, h, 14); ctx.globalAlpha = a; ctx.fillStyle = c > 100 ? OR : '#59616c'; ctx.fill(); ctx.globalAlpha = 1;
      text(ctx, String(c), x + 85, 760 + 12, { size: 44, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: a });
      text(ctx, nm, x + 85, 1030, { size: 34, weight: 800, family: 'mono', color: CHROME, align: 'center', alpha: a, maxWidth: 200 });
    });
    void ws;
    text(ctx, 'wide in the middle', cx, 520, { size: 44, weight: 800, family: 'mono', color: OR, align: 'center', alpha: clamp((l - 2.5) / 0.5) });
  } else if (step === 'fewer') {
    const before = ['conv', 'BN', 'ReLU', 'conv', 'BN', 'ReLU', 'conv', 'BN'];
    const after = ['dw7', 'LN', '1x1', 'GELU', '1x1'];
    const m = easeInOut(clamp((env.cue('fewer', 'less') + 0.1) / 0.8));
    text(ctx, 'BEFORE', 120, 520, { size: 36, weight: 800, family: 'mono', color: '#9aa3ad' });
    before.forEach((b, i) => blockBox(ctx, 90 + (i % 4) * 225, 560 + Math.floor(i / 4) * 80, 205, 66, b, b === 'BN' ? '#a8442b' : b === 'ReLU' ? '#8d3b8f' : '#4d5560', 1 - m * 0.75));
    text(ctx, 'AFTER', 120, 800, { size: 36, weight: 800, family: 'mono', color: OR });
    after.forEach((b, i) => blockBox(ctx, 90 + (i % 3) * 300, 840 + Math.floor(i / 3) * 80, 270, 66, b, b === 'LN' ? '#2b7f5e' : b === 'GELU' ? '#d97a1a' : '#4d5560', 1));
  } else if (step === 'swap') {
    const m = easeInOut(clamp((env.cue('swap', 'layer') + 0.1) / 0.8));
    const m2 = easeInOut(clamp((env.cue('swap', 'gelu') + 0.1) / 0.8));
    [['BatchNorm', 'LayerNorm', m, 540], ['ReLU', 'GELU', m2, 800]].forEach(([a, b, k, y]) => {
      rr(ctx, 110, y - 80, 860, 160, 20); ctx.fillStyle = '#1b1e23'; ctx.fill();
      text(ctx, a, 330, y + 14, { size: 54, weight: 800, family: 'mono', color: '#9aa3ad', align: 'center', alpha: 1 - k * 0.7 });
      text(ctx, '>', 540, y + 14, { size: 54, weight: 800, family: 'mono', color: OR, align: 'center' });
      text(ctx, b, 750, y + 14, { size: 54, weight: 800, family: 'mono', color: k > 0.3 ? OR : '#444', align: 'center', alpha: 0.3 + 0.7 * k });
    });
    // curves
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 5; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const x = -3 + i * 0.1; const y = Math.max(0, x); const px = 300 + x * 60, py = 1030 - y * 50; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.strokeStyle = OR; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const x = -3 + i * 0.1; const y = x * 0.5 * (1 + Math.tanh(0.79788 * (x + 0.044715 * x * x * x))); const px = 700 + x * 60, py = 1030 - y * 50; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke();
  } else if (step === 'downsample') {
    const items = [['LN', '#2b7f5e'], ['2x2 conv, s2', OR]];
    items.forEach(([n, c], i) => {
      const a = easeOutBack(clamp((l - 0.3 - i * 0.7) / 0.5));
      ctx.save(); ctx.translate(250 + i * 430, 700); ctx.scale(clamp(a), clamp(a), 1);
      rr(ctx, -150, -70, 300, 140, 18); ctx.fillStyle = c; ctx.fill();
      text(ctx, n, 0, 14, { size: 44, weight: 800, family: 'mono', color: '#fff', align: 'center' });
      ctx.restore();
    });
    const sh = 0.5 + 0.5 * Math.sin(env.t * 2);
    void sh;
    const s = clamp((l - 1.5) / 1);
    rr(ctx, 380, 880, lerp(300, 150, easeOut(s)), lerp(300, 150, easeOut(s)), 8); ctx.strokeStyle = OR; ctx.lineWidth = 6; ctx.stroke();
    text(ctx, 'half the size', cx, 1060, { size: 38, weight: 800, family: 'mono', color: CHROME, align: 'center', alpha: s });
  } else if (step === 'layerscale') {
    // residual block output scaled by small gamma
    const a = clamp(l / 1.5);
    blockBox(ctx, 120, 640, 260, 120, 'BLOCK', '#4d5560', a);
    ctx.strokeStyle = CHROME; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(380, 700); ctx.lineTo(520, 700); ctx.stroke();
    // dial
    ctx.save(); ctx.translate(620, 700); ctx.fillStyle = '#0a0b0d'; ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = OR; ctx.lineWidth = 8; ctx.stroke();
    const ang = -2.2 + 0.2 * Math.min(1, l / 3) + 0.02 * Math.sin(env.t * 3);
    ctx.strokeStyle = OR; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * 60, Math.sin(ang) * 60); ctx.stroke();
    ctx.restore();
    text(ctx, 'gamma ~ 0', 620, 840, { size: 38, weight: 800, family: 'mono', color: OR, align: 'center' });
    ctx.beginPath(); ctx.moveTo(700, 700); ctx.lineTo(820, 700); ctx.stroke();
    ctx.strokeStyle = CHROME; ctx.beginPath(); ctx.moveTo(100, 700); ctx.lineTo(100, 560); ctx.lineTo(880, 560); ctx.lineTo(880, 700); ctx.lineTo(820, 700); ctx.stroke();
    ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(880, 700, 36, 0, Math.PI * 2); ctx.fill();
    text(ctx, '+', 880, 716, { size: 56, weight: 800, family: 'mono', color: '#111', align: 'center' });
    text(ctx, 'skip path', 490, 535, { size: 36, weight: 700, family: 'mono', color: CHROME, align: 'center' });
    text(ctx, 'deep stacks start calm', cx, 1040, { size: 40, weight: 800, family: 'mono', color: OR, align: 'center', alpha: clamp((l - 3) / 0.5) });
  }
}

function stepIndex(key) { return STEPS.indexOf(key); }

function drawStep(ctx, t, env) {
  const key = env.key;
  const idx = stepIndex(key);
  const p = env.phase(key);
  const carS = 0.55;
  // car upgrades progressively
  car(ctx, 330, 250, carS, { body: idx >= 2 ? '#5b6a7c' : '#6a7480', slick: idx >= 2, stripe: idx >= 4, spoiler: idx >= 5, chrome: idx >= 3, lights: idx >= 6, spin: t * 3 });
  card(ctx, 600, 150, 440, 240, key, p.local / 0.5);
  demo(ctx, t, env, key);
  // tach progress strip
  const v = (idx + clamp(p.local / p.dur)) / 9;
  for (let i = 0; i < 9; i++) {
    const on = i < idx || (i === idx);
    ctx.fillStyle = on ? OR : '#2a2d33'; rr(ctx, 90 + i * 100, 1100, 88, 14, 6); ctx.fill();
  }
  void v;
}

function drawHook(ctx, t, env) {
  const p = env.phase('hook');
  const x = lerp(-300, 540, easeOut(clamp(p.local / 1.2)));
  car(ctx, x, 620, 1.2, { body: '#6a7480', spin: t * 5 });
  const b = clamp((p.local - 1.2) / 0.4);
  glow(ctx, OR, 24, () => text(ctx, 'RESNET-50', 540, 300, { size: 110, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: clamp(p.local / 0.3) }));
  text(ctx, 'BEFORE', 540, 1000, { size: 64, weight: 800, family: 'mono', color: '#9aa3ad', align: 'center', letterSpacing: 8, alpha: b });
}

function drawIntro(ctx, t, env) {
  const p = env.phase('intro');
  car(ctx, 540, 520, 1.1, { body: '#6a7480', spin: t });
  // transformer-ish blocks ghost above
  const a = easeOut(clamp(p.local / 1.2));
  text(ctx, 'plain convnet', 270, 880, { size: 42, weight: 800, family: 'mono', color: CHROME, align: 'center' });
  text(ctx, '+ transformer-era design', 700, 960, { size: 42, weight: 800, family: 'mono', color: OR, align: 'center', alpha: a });
  ctx.strokeStyle = OR; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(440, 880); ctx.lineTo(480, 880); ctx.stroke();
  const n = clamp((env.cue('intro', 'one') + 0.1) / 0.5);
  text(ctx, 'one change at a time', 540, 1060, { size: 44, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: n });
}

function drawReveal(ctx, t, env) {
  const p = env.phase('reveal');
  const wipe = easeInOut(clamp((p.local - 0.8) / 1.2)) * (W + 400) - 200;
  car(ctx, 540, 620, 1.2, { body: '#6a7480', spin: t * 3 });
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, wipe, 1200); ctx.clip();
  bay(ctx, t);
  car(ctx, 540, 620, 1.2, { body: '#d8541a', slick: true, stripe: true, spoiler: true, chrome: true, lights: true, spin: t * 6 });
  ctx.restore();
  // lens flare at wipe edge
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(wipe, 600, 0, wipe, 600, 360);
  g.addColorStop(0, 'rgba(255,240,210,0.8)'); g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.globalAlpha = wipe > -150 && wipe < W + 150 ? 1 : 0; ctx.fillStyle = g; ctx.fillRect(wipe - 360, 240, 720, 720);
  ctx.restore();
  const k = easeOutBack(clamp((p.local - 2) / 0.6));
  if (k > 0) glow(ctx, OR, 30, () => text(ctx, 'CONVNEXT', 540, 330, { size: 120, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: clamp(k) }));
}

function drawCompare(ctx, t, env) {
  const p = env.phase('compare');
  car(ctx, 300, 420, 0.8, { body: '#d8541a', slick: true, stripe: true, spoiler: true, chrome: true, lights: false, spin: t * 4 });
  car(ctx, 780, 420, 0.8, { body: '#5a4aa0', slick: true, chrome: true, spin: -t * 4 });
  text(ctx, 'CONVNEXT', 300, 640, { size: 46, weight: 800, family: 'mono', color: OR, align: 'center' });
  text(ctx, 'convolutions', 300, 690, { size: 36, weight: 700, family: 'mono', color: CHROME, align: 'center' });
  text(ctx, 'ViT / Swin', 780, 640, { size: 46, weight: 800, family: 'mono', color: '#a99bff', align: 'center' });
  text(ctx, 'attention', 780, 690, { size: 36, weight: 700, family: 'mono', color: CHROME, align: 'center' });
  const k = easeOut(clamp((p.local - 0.5) / 1));
  // gauges, needles at the same level without numbers
  gauge(ctx, 300, 900, 120, 0.82 * k);
  gauge(ctx, 780, 900, 120, 0.82 * k);
  text(ctx, 'keeps pace', 540, 1100, { size: 48, weight: 800, family: 'mono', color: '#fff', align: 'center', alpha: clamp((env.cue('compare', 'pace') + 0.2) / 0.4) });
}

function drawLock(ctx, t, env) {
  const p = env.phase('lock');
  car(ctx, 540, 420, 1.0, { body: '#d8541a', slick: true, stripe: true, spoiler: true, chrome: true, lights: true, spin: t * 2 });
  const a = easeOut(clamp(p.local / 0.6));
  text(ctx, 'ATTENTION', 540, 760, { size: 56, weight: 800, family: 'mono', color: '#9aa3ad', align: 'center', alpha: a });
  const b = clamp((env.cue('lock', 'design') + 0.3) / 0.5);
  text(ctx, 'was partly', 540, 830, { size: 40, weight: 700, family: 'mono', color: CHROME, align: 'center', alpha: b });
  glow(ctx, OR, 28, () => text(ctx, 'GOOD DESIGN', 540, 940, { size: 96, weight: 800, family: 'mono', color: OR, align: 'center', alpha: b }));
}

export default defineVideo({
  id: 70,
  backdrop: false,
  draw(ctx, t, env) {
    bay(ctx, t);
    const k = env.key;
    if (k === 'hook') drawHook(ctx, t, env);
    else if (k === 'intro') drawIntro(ctx, t, env);
    else if (STEPS.includes(k)) drawStep(ctx, t, env);
    else if (k === 'reveal') drawReveal(ctx, t, env);
    else if (k === 'compare') drawCompare(ctx, t, env);
    else drawLock(ctx, t, env);
    const fade = ctx.createLinearGradient(0, 1150, 0, 1215);
    fade.addColorStop(0, 'rgba(6,7,8,0)'); fade.addColorStop(1, 'rgba(6,7,8,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 1150, W, 770);
    vignette(ctx, 0.6);
    grain(ctx, t, 0.06);
  },
});
