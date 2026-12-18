// Q27 · "Unboxing VGG sixteen" — format: unboxing. Matte-black box, foam trays, spec cards, a weigh-in bar.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, counter, rr, text, spotlight, rng,
} from '../lib/kit.js';

const AC = NEON.amber;
const CX = W / 2;
const CONV = NEON.teal, FC1 = NEON.rose, FC2 = NEON.coral, FC3 = NEON.pink;
const P = { conv: 14.71, fc1: 102.76, fc2: 16.78, fc3: 4.11 };
const TOTAL = 138.36;

const since = (env, key, delay = 0, dur = 0.8) => (env.reached(key) ? easeOut(clamp((env.phase(key).local - delay) / dur)) : 0);

/** Persistent weigh-in bar: segments fill as parts are put on the scale. */
function weighBar(ctx, t, env, y = 1040) {
  const x0 = 90, w = W - 180, h = 46;
  const segs = [
    [P.conv, CONV, since(env, 'convs', 1.4, 1.0), 'CONV'],
    [P.fc1, FC1, env.reached('heavy') ? easeOut(clamp(env.cue('heavy', 'hundred') / 1.4)) : 0, 'FC1'],
    [P.fc2, FC2, since(env, 'rest', 0.5, 0.7), 'FC2'],
    [P.fc3, FC3, since(env, 'rest', 1.5, 0.6), 'FC3'],
  ];
  label(ctx, 'ON THE SCALE', x0, y - 22, { size: 26, color: DARK.dim });
  rr(ctx, x0, y, w, h, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  let acc = 0, sum = 0;
  segs.forEach(([v, c, k]) => {
    const sw = (v / TOTAL) * w * k;
    if (sw > 1) {
      ctx.save();
      ctx.shadowColor = c; ctx.shadowBlur = 14;
      rr(ctx, x0 + acc, y, Math.max(8, sw), h, 12);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.restore();
    }
    acc += sw;
    sum += v * k;
  });
  text(ctx, `${sum.toFixed(1)} M`, x0 + w, y - 14, { size: 54, weight: 800, family: 'mono', color: DARK.ink, align: 'right' });
}

function foamBackdrop(ctx, x, y, w, h, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 34);
  ctx.fillStyle = '#10121A';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 3;
  ctx.stroke();
  const r = rng(5);
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 70; i++) { ctx.beginPath(); ctx.arc(x + 20 + r() * (w - 40), y + 20 + r() * (h - 40), 3 + r() * 5, 0, 7); ctx.fill(); }
  ctx.restore();
}

function shotBox(ctx, t, env) {
  const ph = env.phase('box');
  const open = easeInOut(clamp((env.cue('box', 'open') + 0.1) / 1.0));
  const drop = easeOutBack(clamp(ph.local / 0.7));
  ctx.save();
  camera(ctx, { zoom: lerp(1.15, 1, easeOut(clamp(ph.local / 1.6))), t });
  spotlight(ctx, CX, 760, 620, 0.5);
  const bx = CX - 330, by = 700 + (1 - drop) * -300, bw = 660, bh = 440;
  // inside of box (visible after lid lifts)
  rr(ctx, bx, by, bw, bh, 26);
  ctx.fillStyle = '#07080D'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3; ctx.stroke();
  // glow spills from inside
  ctx.save();
  ctx.globalAlpha = open * 0.9;
  const g = ctx.createRadialGradient(CX, by + 80, 10, CX, by + 80, 420);
  g.addColorStop(0, 'rgba(255,194,61,0.55)'); g.addColorStop(1, 'rgba(255,194,61,0)');
  ctx.fillStyle = g; ctx.fillRect(0, by - 360, W, 900);
  ctx.restore();
  text(ctx, 'VGG', CX, by + 250, { size: 170, weight: 800, family: 'display', color: DARK.ink, align: 'center', letterSpacing: 8, alpha: 1 - open });
  label(ctx, 'ONE HUNDRED THIRTY EIGHT MILLION', CX, by + 340, { align: 'center', color: AC, alpha: 1 - open, size: 26 });
  // lid
  const ly = by - 100 - open * 330, rot = open * -0.22;
  ctx.save();
  ctx.translate(CX, ly + 60);
  ctx.rotate(rot);
  rr(ctx, -bw / 2 - 20, -60, bw + 40, 120, 22);
  ctx.fillStyle = '#14161F'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '16', 0, 20, { size: 70, weight: 800, family: 'display', color: AC, align: 'center', letterSpacing: 10 });
  ctx.restore();
  ctx.restore();
  // spec sticker
  const k = easeOutBack(clamp((env.cue('box', 'million') + 0.2) / 0.5));
  if (k > 0) {
    ctx.save();
    ctx.translate(CX, 360);
    ctx.scale(k, k);
    glass(ctx, -330, -90, 660, 180, { accent: 'amber', rim: 0.9 });
    text(ctx, '138,357,544', 0, 25, { size: 88, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
    label(ctx, 'trainable parameters', 0, 68, { align: 'center', color: AC });
    ctx.restore();
  }
}

function shotConvs(ctx, t, env) {
  const ph = env.phase('convs');
  const tx = 70, ty = 250, tw = W - 140, th = 520;
  foamBackdrop(ctx, tx, ty, tw, th, clamp(ph.local * 3));
  const ch = [64, 64, 128, 128, 256, 256, 256, 512, 512, 512, 512, 512, 512];
  ch.forEach((c, i) => {
    const row = i < 7 ? 0 : 1, col = row ? i - 7 : i;
    const n = row ? 6 : 7;
    const cw = 108, gap = 22;
    const x = CX - (n * cw + (n - 1) * gap) / 2 + col * (cw + gap);
    const y = ty + 40 + row * 235;
    const k = easeOutBack(clamp((ph.local - 0.25 - i * 0.12) / 0.4));
    if (k <= 0) return;
    ctx.save();
    ctx.translate(x + cw / 2, y + 100);
    ctx.scale(k, k);
    ctx.translate(-cw / 2, -100);
    const col2 = ch.indexOf(c) < 0 ? CONV : CONV;
    glow(ctx, CONV, 14, () => { rr(ctx, 0, 0, cw, 200, 18); ctx.fillStyle = 'rgba(46,230,200,0.15)'; ctx.fill(); ctx.strokeStyle = col2; ctx.lineWidth = 3; ctx.stroke(); });
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { rr(ctx, 20 + b * 25, 22 + a * 25, 21, 21, 5); ctx.fillStyle = col2; ctx.fill(); }
    text(ctx, `${c}`, cw / 2, 150, { size: 38, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
    label(ctx, 'ch', cw / 2, 184, { align: 'center', size: 22 });
    ctx.restore();
  });
  const sp = easeOutBack(clamp((env.cue('convs', 'weigh') + 0.1) / 0.5));
  if (sp > 0) {
    ctx.save();
    ctx.translate(CX, 880);
    ctx.scale(sp, sp);
    glass(ctx, -400, -70, 800, 140, { accent: 'teal' });
    text(ctx, '13 × conv 3×3', -370, 12, { size: 44, weight: 800, family: 'mono', color: CONV });
    text(ctx, '≈ 14.7 M', 380, 12, { size: 56, weight: 800, family: 'mono', color: DARK.ink, align: 'right' });
    ctx.restore();
  }
}

function shotPools(ctx, t, env) {
  const ph = env.phase('pools');
  label(ctx, 'MAX POOL · 2×2 → 1', CX, 250, { align: 'center', color: NEON.sky });
  const vals = [[3, 8, 1, 5], [2, 9, 4, 7], [6, 1, 8, 3], [5, 7, 2, 9], [4, 6, 9, 1]];
  vals.forEach((v, i) => {
    const x = 90 + i * 176, y = 320;
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.18) / 0.4));
    if (k <= 0) return;
    ctx.save();
    ctx.translate(x + 70, y + 140); ctx.scale(k, k); ctx.translate(-70, -140);
    glass(ctx, 0, 0, 140, 280, { accent: 'sky', rim: 0.3, r: 22 });
    const mx = v.indexOf(Math.max(...v));
    v.forEach((n, j) => {
      const cx = 16 + (j % 2) * 58, cy = 20 + Math.floor(j / 2) * 58;
      const hot = j === mx;
      rr(ctx, cx, cy, 52, 52, 10);
      ctx.fillStyle = hot ? NEON.sky : 'rgba(255,255,255,0.07)'; ctx.fill();
      text(ctx, `${n}`, cx + 26, cy + 38, { size: 32, weight: 800, family: 'mono', color: hot ? '#05060A' : DARK.dim, align: 'center' });
    });
    text(ctx, '↓', 70, 168, { size: 44, weight: 700, color: DARK.dim, align: 'center' });
    rr(ctx, 44, 190, 52, 52, 10); ctx.fillStyle = NEON.sky; ctx.fill();
    text(ctx, `${Math.max(...v)}`, 70, 228, { size: 32, weight: 800, family: 'mono', color: '#05060A', align: 'center' });
    ctx.restore();
  });
  const z = easeOutBack(clamp((env.cue('pools', 'zero') + 0.1) / 0.5));
  if (z > 0) {
    ctx.save();
    ctx.translate(CX - 230, 770); ctx.scale(z, z);
    glow(ctx, NEON.sky, 40, () => text(ctx, '0', 0, 0, { size: 300, weight: 800, family: 'display', color: DARK.ink, align: 'center', baseline: 'middle' }));
    ctx.restore();
    label(ctx, 'WEIGHTS', CX - 230, 920, { align: 'center', color: NEON.sky });
  }
  const s = clamp((env.cue('pools', 'slot') + 0.2) / 0.6);
  if (s > 0) {
    ctx.save();
    ctx.globalAlpha = s;
    ctx.setLineDash([16, 12]);
    rr(ctx, CX + 20, 650, 450, 250, 26);
    ctx.strokeStyle = DARK.bad; ctx.lineWidth = 4; ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'BATCH NORM', CX + 245, 755, { size: 44, weight: 800, family: 'mono', color: DARK.bad, align: 'center' });
    text(ctx, 'not included', CX + 245, 810, { size: 36, weight: 600, family: 'body', color: DARK.dim, align: 'center' });
    ctx.restore();
  }
}

function shotHint(ctx, t, env) {
  const ph = env.phase('hint');
  const cx = CX, cy = 760, R = 330;
  const frac = P.conv / TOTAL;
  const wob = Math.sin(t * 30) * 0.012 * clamp(ph.local / 1.5);
  ctx.save();
  ctx.translate(Math.sin(t * 40) * 3 * clamp((ph.local - 0.8) / 1), 0);
  ctx.lineWidth = 34; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 2 * Math.PI); ctx.stroke();
  glow(ctx, CONV, 20, () => { ctx.strokeStyle = CONV; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * frac); ctx.stroke(); });
  const need = easeInOut(clamp((env.cue('hint', 'underneath') + 0.2) / 1.4)) * 0;
  const ang = Math.PI + Math.PI * (frac + wob);
  glow(ctx, AC, 18, () => {
    ctx.strokeStyle = AC; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (R - 40), cy + Math.sin(ang) * (R - 40)); ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.fillStyle = AC; ctx.fill();
  ctx.restore();
  text(ctx, '14.7 M', cx, cy + 150, { size: 120, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  label(ctx, 'weighed so far', cx, cy + 205, { align: 'center' });
  const q = clamp((ph.local - 1.0) / 0.6);
  glow(ctx, DARK.bad, 30, () => text(ctx, 'BOX SAYS 138.4 M', cx, 240, { size: 64, weight: 800, family: 'mono', color: DARK.bad, align: 'center', alpha: q }));
  label(ctx, 'where is the rest?', cx, 310, { align: 'center', color: DARK.dim, alpha: q });
}

function shotHeavy(ctx, t, env) {
  const ph = env.phase('heavy');
  const cu = (w) => env.cue('heavy', w);
  ctx.save();
  camera(ctx, { shake: ph.local < 0.6 ? 12 * (1 - ph.local / 0.6) : 0, t });
  // 7x7x512 cube
  const k1 = easeOutBack(clamp((cu('seven') + 0.1) / 0.5));
  if (k1 > 0) {
    ctx.save();
    ctx.translate(190, 420); ctx.scale(k1, k1);
    for (let i = 4; i >= 0; i--) {
      rr(ctx, i * 14, -i * 14 - 80, 130, 130, 10);
      ctx.fillStyle = `rgba(185,131,255,${0.2 + 0.12 * (4 - i)})`; ctx.fill();
      ctx.strokeStyle = NEON.violet; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    label(ctx, '7×7×512', 190, 520, { align: 'center', color: NEON.violet, size: 28, alpha: k1 });
  }
  // flatten bar
  const k2 = clamp((cu('flattened') + 0.1) / 0.7);
  if (k2 > 0) {
    const bx = 440, bh = 560 * easeOut(k2);
    rr(ctx, bx, 460 - bh / 2 - 30, 26, bh, 8);
    ctx.fillStyle = NEON.violet; ctx.fill();
    label(ctx, '25,088', bx + 13, 790, { align: 'center', color: NEON.violet, size: 28, alpha: k2 });
    text(ctx, '→', 330, 420, { size: 60, weight: 700, color: DARK.dim, align: 'center', alpha: k2 });
  }
  // fan to 4096
  const k3 = clamp((cu('wires') + 0.0) / 1.2);
  const rx = 900;
  const r = rng(11);
  for (let i = 0; i < 26; i++) {
    const y1 = 190 + (i / 25) * 560, y2 = 160 + r() * 620;
    neonPath(ctx, [[466, y1 - 30 + 0], [rx, y2]], { colour: FC1, width: 1.6, p: clamp(k3 * 1.5 - i * 0.02), blur: 4 });
  }
  if (k3 > 0) {
    rr(ctx, rx, 150, 34, 640, 10);
    ctx.fillStyle = FC1; ctx.globalAlpha = clamp(k3 * 3); ctx.fill(); ctx.globalAlpha = 1;
    label(ctx, '4096', rx + 17, 830, { align: 'center', color: FC1, size: 28 });
  }
  // counter
  const cc = clamp(cu('hundred') / 1.4);
  if (cu('hundred') > -0.3) {
    glow(ctx, FC1, 50, () => text(ctx, `${(102.76 * easeOut(cc)).toFixed(1)} M`, CX, 925, { size: 140, weight: 800, family: 'mono', color: DARK.ink, align: 'center' }));
  }
  ctx.restore();
  label(ctx, 'first dense layer · 25,088 × 4096', CX, 975, { align: 'center', color: FC1, alpha: clamp(cc * 2) * 0 + clamp(cu('layer') + 0.1) });
}

function shotRest(ctx, t, env) {
  const ph = env.phase('rest');
  const base = 940;
  // towers 4096 / 4096 / 1000
  const towers = [[4096, 'FC1', FC1, 'wide'], [4096, 'FC2', FC2], [1000, 'FC3', FC3]];
  towers.forEach(([n, nm, c], i) => {
    const k = easeOutBack(clamp((ph.local - i * 0.22) / 0.6));
    const h = (n / 4096) * 480 * k, x = 150 + i * 280, w = 200;
    glow(ctx, c, 24, () => { rr(ctx, x, base - h, w, h, 18); ctx.fillStyle = c + '44'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); });
    if (k > 0.4) {
      text(ctx, `${n}`, x + w / 2, base - h / 2 + 14, { size: 56, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
      label(ctx, nm, x + w / 2, base + 44, { align: 'center', color: c });
    }
  });
  const m = easeOut(clamp((env.cue('rest', 'seventeen') + 0.1) / 0.6));
  label(ctx, '+ 16.8 M', 150 + 280 + 100, 440, { align: 'center', color: FC2, size: 34, alpha: m });
  const m2 = easeOut(clamp((env.cue('rest', 'four') + 0.1) / 0.6));
  label(ctx, '+ 4.1 M', 150 + 560 + 100, 790, { align: 'center', color: FC3, size: 34, alpha: m2 });
  const pct = clamp((env.cue('rest', 'nearly') + 0.1) / 0.8);
  if (pct > 0) {
    ctx.save();
    ctx.translate(CX, 215); ctx.scale(easeOutBack(pct), easeOutBack(pct));
    glow(ctx, AC, 40, () => text(ctx, '≈ 89 %', 0, 0, { size: 150, weight: 800, family: 'display', color: AC, align: 'center', baseline: 'middle' }));
    ctx.restore();
    label(ctx, 'of every weight lives in the head', CX, 310, { align: 'center', color: DARK.inkSoft, alpha: pct });
  }
}

function shotVerdict(ctx, t, env) {
  const ph = env.phase('verdict');
  glass(ctx, 80, 190, W - 160, 840, { accent: 'amber', rim: 0.7 });
  label(ctx, 'FINAL VERDICT · VGG-16', 130, 270, { color: AC, size: 30 });
  const rows = [
    ['Conv eyes', 5, 'tiny 3×3, light', CONV, 'verdict', 0.4],
    ['Max pools', 5, 'weigh nothing', NEON.sky, 'verdict', 0.9],
    ['Dense head', 1, 'one layer = 103 M', FC1, 'global', 0],
  ];
  rows.forEach(([nm, stars, note, c, , d], i) => {
    const y = 360 + i * 190;
    const k = i < 2 ? easeOut(clamp((ph.local - d) / 0.5)) : easeOut(clamp((ph.local - 1.6) / 0.5));
    text(ctx, nm, 130, y, { size: 54, weight: 800, family: 'display', color: DARK.ink, alpha: k });
    label(ctx, note, 130, y + 44, { color: c, size: 28, alpha: k });
    for (let s = 0; s < 5; s++) {
      const on = s < stars;
      const sx = 560 + s * 80, st = easeOutBack(clamp((ph.local - (i < 2 ? d : 1.6) - 0.15 - s * 0.08) / 0.3));
      ctx.save(); ctx.translate(sx + 30, y - 18); ctx.scale(st, st);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rad = j % 2 ? 13 : 30; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      ctx.closePath();
      ctx.fillStyle = on ? c : 'rgba(255,255,255,0.08)'; ctx.fill();
      ctx.restore();
    }
  });
  const g = easeOutBack(clamp((env.cue('verdict', 'global') + 0.1) / 0.5));
  if (g > 0) {
    ctx.save();
    ctx.translate(CX, 1110); ctx.rotate(-0.04); ctx.scale(g, g);
    glass(ctx, -420, -70, 840, 140, { accent: 'emerald', rim: 1 });
    text(ctx, 'FIX: global average pooling = 0 weights', 0, 14, { size: 38, weight: 800, family: 'mono', color: NEON.emerald, align: 'center' });
    ctx.restore();
  }
}

const SHOTS = { box: shotBox, convs: shotConvs, pools: shotPools, hint: shotHint, heavy: shotHeavy, rest: shotRest, verdict: shotVerdict };

export default defineVideo({
  id: 27,
  accent: 'amber',
  backdrop: { style: 'dots', glow: 0.5, glowAt: [W * 0.5, H * 0.35] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 24, colour: AC, alpha: 0.18, speed: 8, size: 2.2 });
    (SHOTS[env.key] || shotVerdict)(ctx, t, env);
    if (env.key !== 'box' && env.key !== 'verdict' && env.key !== 'hint') weighBar(ctx, t, env, env.key === 'rest' ? 1060 : 1040);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: 'flash', colour: AC });
    vignette(ctx, 0.65);
    grain(ctx, t, 0.05);
  },
});
