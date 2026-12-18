// Q30 · "A ConvNet for the 2020s" — format: history-drama. Sepia-to-colour grade, year slates, moving timeline ruler.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, neonPath, particles, camera, grain, vignette, transition, counter, rr, text, typed, spotlight,
} from '../lib/kit.js';

const AC = NEON.amber;
const CX = W / 2;
const YEARS = { 'slate-2015': 2015, 'status-quo': 2015, challenger: 2020, swin: 2021, doubt: 2021, paper: 2022, title: 2022, method: 2022, macro: 2022, micro: 2022, showdown: 2022, legacy: 2023, moral: 2023 };
const ORDER = Object.keys(YEARS);

function ruler(ctx, t, env) {
  const idx = env.beatIndex, key = env.key;
  const cur = YEARS[key] ?? 2023, prev = idx > 0 ? (YEARS[ORDER[idx - 1]] ?? cur) : cur;
  const year = lerp(prev, cur, easeInOut(clamp(env.phase(key).local / 1.4)));
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(40, 168, W - 80, 3);
  for (let y = 2012; y <= 2024; y++) {
    const x = CX + (y - year) * 150;
    if (x < 20 || x > W - 20) continue;
    const near = clamp(1 - Math.abs(y - year) / 1.2);
    ctx.fillStyle = `rgba(255,194,61,${0.25 + 0.7 * near})`;
    ctx.fillRect(x - 1.5, 168 - 14 - near * 12, 3, 28 + near * 12);
    text(ctx, String(y), x, 135 - near * 4, { size: 30 + near * 12, weight: 700, family: 'mono', color: near > 0.5 ? AC : '#8A8D9C', align: 'center', alpha: 0.5 + near * 0.5 });
  }
  ctx.beginPath(); ctx.moveTo(CX - 14, 200); ctx.lineTo(CX + 14, 200); ctx.lineTo(CX, 176); ctx.closePath(); ctx.fillStyle = AC; ctx.fill();
  ctx.restore();
}

/** Sepia → colour grade (1 = full archive). */
function grade(ctx, amt) {
  if (amt <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = `rgba(128,128,128,${0.92 * amt})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(214,168,110,${0.85 * amt})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(60,36,12,${0.25 * amt})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
function scratches(ctx, t, amt) {
  if (amt < 0.05) return;
  const r = rng(Math.floor(t * 12));
  ctx.save(); ctx.globalAlpha = 0.22 * amt; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) { const x = r() * W, y = r() * H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 6, y + 80 + r() * 380); ctx.stroke(); }
  ctx.restore();
}

function bar(ctx, cx, y, w, h, c, name, a = 1, sub = '') {
  ctx.save(); ctx.globalAlpha *= a;
  glow(ctx, c, 14, () => { rr(ctx, cx - w / 2, y, w, h, 18); ctx.fillStyle = c + '30'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); });
  text(ctx, name, cx, y + h / 2 + 14, { size: 40, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
  if (sub) label(ctx, sub, cx + w / 2 + 24, y + h / 2 + 8, { color: c, size: 26 });
  ctx.restore();
}

/** ── 1: clapper-board year slate ── */
function shotSlate(ctx, t, env) {
  const ph = env.phase('slate-2015');
  const clap = easeOut(clamp(ph.local / 0.35));
  ctx.save();
  ctx.translate(CX, 640); ctx.rotate(-0.03);
  rr(ctx, -380, -60, 760, 600, 20); ctx.fillStyle = '#12141C'; ctx.fill(); ctx.strokeStyle = '#E9E4D8'; ctx.lineWidth = 6; ctx.stroke();
  // clapper arm
  ctx.save(); ctx.translate(-380, -60); ctx.rotate(-0.5 * (1 - clap));
  rr(ctx, 0, -110, 760, 110, 12); ctx.fillStyle = '#E9E4D8'; ctx.fill();
  ctx.save(); rr(ctx, 0, -110, 760, 110, 12); ctx.clip();
  for (let i = -2; i < 12; i++) { ctx.beginPath(); ctx.moveTo(i * 90, 0); ctx.lineTo(i * 90 + 60, 0); ctx.lineTo(i * 90 + 110, -110); ctx.lineTo(i * 90 + 50, -110); ctx.closePath(); ctx.fillStyle = '#12141C'; ctx.fill(); }
  ctx.restore(); ctx.restore();
  text(ctx, '2015', 0, 190, { size: 330, weight: 800, family: 'display', color: DARK.ink, align: 'center', letterSpacing: -10 });
  label(ctx, 'SCENE 1 · THE STATUS QUO', -340, 280, { color: AC, size: 28 });
  label(ctx, 'ImageNet · ILSVRC winner', -340, 340, { color: DARK.dim, size: 28 });
  const k = clamp((ph.local - 0.6) / 0.5);
  glow(ctx, AC, 30, () => text(ctx, 'ResNet', 0, 470, { size: 130, weight: 800, family: 'display', color: AC, align: 'center', alpha: k }));
  ctx.restore();
}

/** ── 2: the bottleneck block, wide-narrow-wide, stacked ── */
function shotStatus(ctx, t, env) {
  const ph = env.phase('status-quo');
  const stack = (ox, oy, sc, a) => {
    ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc); ctx.globalAlpha *= a;
    const rows = [['256', 420, NEON.sky], ['1×1', 150, NEON.teal], ['3×3', 150, NEON.teal], ['1×1', 420, NEON.teal]];
    rows.forEach(([n, w, c], i) => bar(ctx, 0, i * 105, w, 78, c, n));
    // skip arc
    ctx.strokeStyle = NEON.amber; ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(w2(420), 39); ctx.bezierCurveTo(330, 39, 330, 330, w2(420), 354); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, '+', 250, 200, { size: 56, weight: 800, family: 'mono', color: NEON.amber, align: 'center' });
    ctx.restore();
  };
  const w2 = (w) => w / 2;
  const a1 = easeOut(clamp(ph.local / 0.6));
  stack(CX - 120, 300, 1, a1);
  const more = clamp((ph.local - 2.2) / 1.2);
  stack(CX - 120, 300 + 460, 0.0 + 0.0, 0);
  label(ctx, 'bottleneck block · wide → narrow → wide', CX, 780, { align: 'center', color: DARK.inkSoft, size: 30, alpha: a1 });
  const c = clamp((env.cue('status-quo', 'hundred') + 0.1) / 0.5);
  if (c > 0) {
    ctx.save(); ctx.translate(CX, 910); ctx.scale(easeOutBack(c), easeOutBack(c));
    glow(ctx, AC, 30, () => text(ctx, '50 · 101 · 152 layers', 0, 0, { size: 62, weight: 800, family: 'mono', color: AC, align: 'center' }));
    ctx.restore();
  }
  // trophies
  const tr = clamp((env.cue('status-quo', 'leaderboards') + 0.1) / 0.5);
  if (tr > 0) label(ctx, '★  1st on every leaderboard  ★', CX, 1000, { align: 'center', color: DARK.inkSoft, size: 30, alpha: tr });
}

/** ── 3: Vision Transformer: patches + attention ── */
function shotChallenger(ctx, t, env) {
  const ph = env.phase('challenger');
  const g = 4, s = 130, x0 = CX - (g * s) / 2, y0 = 290;
  const slice = easeInOut(clamp((env.cue('challenger', 'patches') + 0.4) / 1.2));
  for (let i = 0; i < g * g; i++) {
    const r = Math.floor(i / g), c = i % g;
    const hue = 190 + r * 28 + c * 14;
    const gx = x0 + c * s + (c - 1.5) * 10 * slice, gy = y0 + r * s + (r - 1.5) * 10 * slice;
    const px = lerp(gx, CX - 7.5 * 56 + i * 56 + 2, clamp((slice - 0.5) * 2));
    const py = lerp(gy, 800, clamp((slice - 0.5) * 2));
    const sz = lerp(s - 6, 48, clamp((slice - 0.5) * 2));
    rr(ctx, px, py, sz, sz, 8);
    ctx.fillStyle = `hsl(${hue},75%,${46 + (r + c) * 3}%)`; ctx.fill();
  }
  const att = clamp((env.cue('challenger', 'attention') + 0.1) / 1.4);
  if (att > 0) {
    for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) {
      if ((i * 7 + j * 3) % 5 > 1 && j - i > 1) continue;
      const xa = CX - 7.5 * 56 + i * 56 + 26, xb = CX - 7.5 * 56 + j * 56 + 26;
      ctx.save(); ctx.globalAlpha = 0.35 * att; ctx.strokeStyle = NEON.violet; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(xa, 800); ctx.bezierCurveTo(xa, 800 - 40 - (j - i) * 22, xb, 800 - 40 - (j - i) * 22, xb, 800); ctx.stroke(); ctx.restore();
    }
  }
  glow(ctx, NEON.violet, 20, () => text(ctx, 'ViT', CX, 1010, { size: 90, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: clamp(slice * 2) }));
  const nc = clamp((env.cue('challenger', 'convolutions') + 0.1) / 0.3);
  if (nc > 0) {
    ctx.save(); ctx.globalAlpha = nc; ctx.translate(CX, 1080);
    label(ctx, 'zero convolutions', 0, 0, { align: 'center', color: NEON.rose, size: 32 });
    ctx.restore();
  }
}

/** ── 4: Swin shifted windows + obituary ── */
function shotSwin(ctx, t, env) {
  const ph = env.phase('swin');
  const g = 8, s = 84, x0 = CX - (g * s) / 2, y0 = 270;
  for (let r = 0; r < g; r++) for (let c = 0; c < g; c++) {
    rr(ctx, x0 + c * s + 3, y0 + r * s + 3, s - 6, s - 6, 8);
    ctx.fillStyle = `hsl(${200 + r * 8 + c * 10},45%,${22 + ((r + c) % 2) * 5}%)`; ctx.fill();
  }
  const sh = easeInOut(clamp((env.cue('swin', 'shifted') + 0.2) / 1.0));
  [[0, NEON.teal, 1 - sh], [2, NEON.rose, sh]].forEach(([off, c, a]) => {
    for (let wr = 0; wr < 2; wr++) for (let wc = 0; wc < 2; wc++) {
      const o = off ? 2 * s * 0.5 : 0;
      ctx.save(); ctx.globalAlpha = Math.max(0.0, a) * 0.95;
      glow(ctx, c, 14, () => { rr(ctx, x0 + wc * 4 * s + o + 6, y0 + wr * 4 * s + o + 6, 4 * s - 12 - (off ? 0 : 0), 4 * s - 12, 10); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke(); });
      ctx.restore();
    }
  });
  label(ctx, 'SWIN · 2021 · shifted windows', CX, 990 - 250 + 0, { align: 'center', color: NEON.teal, size: 28, alpha: 1 });
  // newspaper obituary
  const k = easeOutBack(clamp((env.cue('swin', 'headlines') + 0.1) / 0.5));
  if (k > 0) {
    ctx.save(); ctx.translate(CX, 1000); ctx.rotate(-0.045); ctx.scale(k, k);
    rr(ctx, -380, -90, 760, 190, 6); ctx.fillStyle = '#E8E0CC'; ctx.fill();
    text(ctx, 'CONVOLUTIONS', 0, -10, { size: 66, weight: 800, family: 'display', color: '#1A1712', align: 'center', letterSpacing: 2 });
    text(ctx, 'ARE FINISHED?', 0, 70, { size: 66, weight: 800, family: 'display', color: '#1A1712', align: 'center', letterSpacing: 2 });
    ctx.restore();
  }
}

/** ── 5: the nagging question ── */
function shotDoubt(ctx, t, env) {
  const ph = env.phase('doubt');
  const q = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 380); ctx.scale(q, q);
  glow(ctx, AC, 50, () => text(ctx, 'ATTENTION?', 0, 0, { size: 130, weight: 800, family: 'display', color: DARK.ink, align: 'center' }));
  ctx.restore();
  const o = clamp((env.cue('doubt', 'else') + 0.1) / 0.5);
  if (o > 0) {
    ctx.save(); ctx.translate(CX, 520); ctx.scale(easeOutBack(o), easeOutBack(o));
    text(ctx, 'or EVERYTHING ELSE?', 0, 0, { size: 76, weight: 800, family: 'display', color: NEON.rose, align: 'center' });
    ctx.restore();
  }
  const chips = [['training recipe', 'recipe', 0], ['patchify stem', 'stem', 1], ['normalization', 'normalization', 2]];
  chips.forEach(([nm, cue, x], i) => {
    const k = easeOutBack(clamp((env.cue('doubt', cue) + 0.15) / 0.5));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, 740 + x * 150 - (1 - k) * 100); ctx.scale(k, k);
    ctx.rotate((i - 1) * 0.05);
    glass(ctx, -300, -55, 600, 110, { accent: 'amber', rim: 0.7 });
    text(ctx, nm, 0, 14, { size: 38, weight: 800, family: 'mono', color: AC, align: 'center' });
    ctx.restore();
  });
}

/** ── 6/7: the paper ── */
function paperCard(ctx, t, env, title, p) {
  ctx.save(); ctx.translate(CX, 640); ctx.rotate(-0.02 + Math.sin(t * 0.6) * 0.004);
  rr(ctx, -400, -360, 800, 760, 8); ctx.fillStyle = '#EDE7D6'; ctx.fill();
  ctx.strokeStyle = '#B7AD94'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(40,34,20,0.14)'; ctx.fillRect(-340, 150 + i * 28, 680 - (i % 3) * 120, 10); }
  label(ctx, 'arXiv · JANUARY 2022', 0, -290, { align: 'center', color: '#6F6650', size: 28 });
  const lines = title;
  lines.forEach((l, i) => bigType(ctx, l, 0, -150 + i * 110, { size: 92, p: clamp(p * lines.length - i), mode: 'type', color: '#1A1712', letterSpacing: 0 }));
  ctx.restore();
}
function shotPaper(ctx, t, env) {
  const ph = env.phase('paper');
  paperCard(ctx, t, env, ['A ConvNet', 'for the 2020s'], clamp((ph.local - 0.6) / 1.4) * 0.0);
  label(ctx, 'FACEBOOK AI RESEARCH · UC BERKELEY', CX, 1100, { align: 'center', color: AC, size: 28, alpha: clamp((env.cue('paper', 'facebook') + 0.1) / 0.5) });
}
function shotTitle(ctx, t, env) {
  const ph = env.phase('title');
  const p = clamp((ph.local - 0.1) / 1.4);
  paperCard(ctx, t, env, ['A ConvNet', 'for the 2020s'], p);
  spotlight(ctx, CX, 640, 700, 0.18);
  const k = clamp((ph.local - 1.6) / 0.5);
  if (ph.local > 1.6) label(ctx, 'ZHUANG LIU et al. · CVPR 2022', CX, 1100, { align: 'center', color: AC, size: 28, alpha: k });
}

/** ── 8: the method: one change at a time, ladder of accuracy ── */
function ladder(ctx, steps, shown, y0 = 1010, h = 70) {
  // horizontal staircase of bars; each row is a step
  steps.forEach(([name, val, c], i) => {
    const k = easeOut(clamp(shown - i));
    if (k <= 0) return;
    const y = y0 - (steps.length - 1 - i) * (h + 18) * 0 - (steps.length - 1 - i) * 0;
  });
}
function shotMethod(ctx, t, env) {
  const ph = env.phase('method');
  const rows = [['ResNet-50', 76.1, NEON.sky, 'start'], ['one change', null, NEON.violet, 'change'], ['keep if it helps', null, NEON.emerald, 'keep']];
  const k0 = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 480); ctx.scale(k0, k0);
  bar(ctx, 0, -60, 520, 130, NEON.sky, 'ResNet-50', 1);
  label(ctx, 'baseline · 76.1 %', 0, 120, { align: 'center', color: NEON.sky, size: 32 });
  ctx.restore();
  // loop arrow: change -> measure -> keep/revert
  const loop = clamp((env.cue('method', 'change') + 0.1) / 0.6);
  if (loop > 0) {
    const cx = CX, cy = 880, R = 170;
    const spin = ((env.cue('method', 'change') + 0.1) * 0.8) % 1;
    ctx.save(); ctx.globalAlpha = loop;
    ctx.lineWidth = 8; ctx.strokeStyle = NEON.violet; ctx.shadowColor = NEON.violet; ctx.shadowBlur = 20; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, R, spin * 6.28, spin * 6.28 + 4.6); ctx.stroke(); ctx.restore();
    text(ctx, 'tweak', cx, cy - 10, { size: 52, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: loop });
    label(ctx, 'measure · keep', cx, cy + 50, { align: 'center', color: DARK.inkSoft, size: 28, alpha: loop });
  }
  const up = clamp((env.cue('method', 'up') + 0.1) / 0.4);
  if (up > 0) glow(ctx, NEON.emerald, 30, () => text(ctx, 'ACCURACY ↑  =  KEEP', CX, 1110, { size: 54, weight: 800, family: 'mono', color: NEON.emerald, align: 'center', alpha: up }));
}

/** ── 9: macro: recipe + patchify + inverted bottleneck morph ── */
function shotMacro(ctx, t, env) {
  const ph = env.phase('macro');
  // top: accuracy chip 76.1 -> 78.8
  const a = easeOut(clamp((env.cue('macro', 'climbs') + 0.2) / 1.0));
  glass(ctx, 120, 250, 840, 170, { accent: 'sky', rim: 0.5 });
  label(ctx, 'STEP 1 · MODERN TRAINING RECIPE', 160, 300, { color: NEON.sky, size: 26 });
  text(ctx, `${(76.1 + 2.7 * a).toFixed(1)} %`, 160, 385, { size: 88, weight: 800, family: 'mono', color: DARK.ink });
  text(ctx, '+2.7', 900, 385, { size: 64, weight: 800, family: 'mono', color: NEON.emerald, align: 'right', alpha: a });
  // patchify
  const pk = easeOutBack(clamp((env.cue('macro', 'patchify') + 0.1) / 0.5));
  if (pk > 0) {
    ctx.save(); ctx.translate(250, 560); ctx.scale(pk, pk);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { rr(ctx, -80 + j * 40, -80 + i * 40, 36, 36, 5); ctx.fillStyle = `hsl(${200 + i * 20 + j * 12},70%,50%)`; ctx.fill(); }
    ctx.restore();
    label(ctx, 'patchify · 4×4 stride 4', 250, 700, { align: 'center', color: NEON.teal, size: 24, alpha: pk });
  }
  // morph: wide-narrow-wide -> narrow-wide-narrow
  const mp = easeInOut(clamp((env.cue('macro', 'inverted') + 0.1) / 1.4));
  const wA = [260, 120, 260], wB = [120, 260, 120];
  const flip = easeInOut(clamp((env.cue('macro', 'flipped') + 0.0) / 0.9));
  [0, 1, 2].forEach((i) => {
    const w = lerp(wA[i], wB[i], Math.max(mp, 0));
    const col = mp > 0.5 ? NEON.violet : NEON.teal;
    bar(ctx, 700, 500 + i * 120, w, 88, col, ['1×1', '3×3', '1×1'][i], clamp(pk + 0.2) );
  });
  label(ctx, mp > 0.5 ? 'inverted · narrow → wide → narrow' : 'ResNet · wide → narrow → wide', CX, 880, { align: 'center', color: mp > 0.5 ? NEON.violet : NEON.teal, size: 28 });
  const nw = easeOutBack(clamp((env.cue('macro', 'flipped') + 0.1) / 0.5));
  if (nw > 0) glow(ctx, NEON.violet, 40, () => text(ctx, 'FLIPPED', CX, 1020, { size: 110, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: clamp(nw) }));
}

/** ── 10: micro: the ConvNeXt block ── */
function shotMicro(ctx, t, env) {
  const ph = env.phase('micro');
  const items = [
    ['depthwise 7×7', NEON.teal, 'seven'],
    ['LayerNorm', NEON.amber, 'layer'],
    ['1×1  ↑ 4× wide', NEON.violet, 'seven'],
    ['GELU', NEON.rose, 'gelu'],
    ['1×1  ↓ back', NEON.violet, 'gelu'],
  ];
  const cues = [env.cue('micro', 'seven'), env.cue('micro', 'norm') , env.cue('micro', 'seven') - 0.6, env.cue('micro', 'gelu'), env.cue('micro', 'once') - 0.1];
  const y0 = 290, gap = 150;
  items.forEach(([nm, c, _], i) => {
    const k = easeOutBack(clamp((cues[i] + 0.1) / 0.5 + (i === 1 ? 0 : 0)));
    const wide = i === 2 || i === 3 ? 700 : 440;
    ctx.save(); ctx.translate(0, (1 - clamp(k)) * -70);
    bar(ctx, CX, y0 + i * gap, wide, 100, c, nm, clamp(k));
    ctx.restore();
  });
  // skip
  const sk = clamp((cues[4] + 0.3) / 0.8);
  ctx.save(); ctx.globalAlpha = sk; ctx.strokeStyle = AC; ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.moveTo(CX - 260, y0 + 50); ctx.bezierCurveTo(70, y0 + 50, 70, y0 + 4 * gap + 50, CX - 260, y0 + 4 * gap + 50); ctx.stroke(); ctx.restore();
  // strike through ReLU / BatchNorm tags
  const sw = clamp((env.cue('micro', 'instead') + 0.1) / 0.5);
  if (sw > 0) { label(ctx, 'not ReLU', 940, y0 + 3 * gap + 28, { align: 'right', color: DARK.dim, size: 26, alpha: sw }); }
  const nb = clamp((env.cue('micro', 'batch') + 0.1) / 0.4);
  if (nb > 0) label(ctx, 'not BatchNorm', 940, y0 + gap + 28, { align: 'right', color: DARK.dim, size: 26, alpha: nb });
  label(ctx, 'ONE GELU · ONE NORM PER BLOCK', CX, 1070, { align: 'center', color: DARK.inkSoft, size: 28, alpha: clamp((env.cue('micro', 'once') + 0.1) / 0.5) });
}

/** ── 11: showdown ── */
function shotShowdown(ctx, t, env) {
  const ph = env.phase('showdown');
  const items = [['ConvNeXt-T', 82.1, NEON.amber, 'convnext'], ['Swin-T', 81.3, NEON.sky, 'swin']];
  label(ctx, 'IMAGENET-1K TOP-1', CX, 270, { align: 'center', color: DARK.dim, size: 30 });
  items.forEach(([nm, v, c, cue], i) => {
    const k = easeOutBack(clamp((env.cue('showdown', cue) + (i ? -0.0 : 0.2)) / 0.6));
    const grow = easeOut(clamp((ph.local - 0.4 - i * 0.5) / 1.4));
    const base = 960, bh = (v - 78) / 5 * 520 * grow, x = 330 + i * 420;
    glow(ctx, c, 30, () => { rr(ctx, x - 130, base - bh, 260, bh, 16); ctx.fillStyle = c + '55'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke(); });
    text(ctx, `${(78 + (v - 78) * grow).toFixed(1)}`, x, base - bh - 26, { size: 78, weight: 800, family: 'mono', color: DARK.ink, align: 'center' });
    text(ctx, nm, x, base + 62, { size: 44, weight: 800, family: 'display', color: c, align: 'center' });
  });
  label(ctx, 'no attention · pure convolution', CX, 1090, { align: 'center', color: NEON.emerald, size: 30, alpha: clamp((env.cue('showdown', 'pure') + 0.1) / 0.5) });
  label(ctx, 'axis starts at 78 %', CX, 1135, { align: 'center', color: DARK.faint, size: 24 });
}

/** ── 12: legacy timeline ── */
function shotLegacy(ctx, t, env) {
  const ph = env.phase('legacy');
  const nodes = [['2015', 'ResNet', NEON.sky], ['2020', 'ViT', NEON.violet], ['2021', 'Swin', NEON.teal], ['2022', 'ConvNeXt', NEON.amber], ['2023', 'ConvNeXt V2', NEON.rose]];
  const y0 = 300, gap = 150;
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(250, y0, 4, gap * 4);
  nodes.forEach(([yr, nm, c], i) => {
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.35) / 0.5));
    const kk = i === 4 ? easeOutBack(clamp((env.cue('legacy', 'second') + 0.2) / 0.5)) : k;
    if (kk <= 0) return;
    const y = y0 + i * gap;
    ctx.save(); ctx.globalAlpha = clamp(kk);
    glow(ctx, c, 24, () => { ctx.beginPath(); ctx.arc(252, y, 22 * kk, 0, 7); ctx.fillStyle = c; ctx.fill(); });
    text(ctx, yr, 190, y + 14, { size: 40, weight: 800, family: 'mono', color: c, align: 'right' });
    text(ctx, nm, 310, y + 18, { size: i === 3 ? 74 : 56, weight: 800, family: 'display', color: i === 3 ? AC : DARK.ink });
    ctx.restore();
  });
  const u = clamp((env.cue('legacy', 'backbone') + 0.1) / 0.5);
  if (u > 0) {
    ctx.save(); ctx.globalAlpha = u; ctx.translate(CX, 990);
    glass(ctx, -420, -60, 840, 120, { accent: 'amber', rim: 0.6 });
    text(ctx, 'classification · detection · segmentation', 0, 12, { size: 34, weight: 700, family: 'mono', color: DARK.ink, align: 'center' });
    ctx.restore();
  }
}

/** ── 13: moral ── */
function shotMoral(ctx, t, env) {
  const ph = env.phase('moral');
  const r = rng(9);
  const dots = easeOut(clamp(ph.local / 2.2));
  for (let i = 0; i < 100; i++) {
    const x = 90 + (i % 20) * 45, y = 300 + Math.floor(i / 20) * 45;
    const k = clamp(dots * 130 - i);
    if (k <= 0) continue;
    ctx.beginPath(); ctx.arc(x + 12, y, 11 * Math.min(1, k), 0, 7);
    ctx.fillStyle = `hsl(${30 + (i * 3) % 60},95%,${58 + (i % 4) * 4}%)`; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
  }
  bigType(ctx, 'ONE MAGIC LAYER?', CX, 650, { size: 76, p: clamp((ph.local - 0.2) / 0.8), mode: 'rise', color: DARK.dim });
  const l = clamp((env.cue('moral', 'hundred') + 0.1) / 1.0);
  glow(ctx, AC, 40, () => bigType(ctx, 'A HUNDRED', CX, 800, { size: 120, p: l, mode: 'rise', color: AC }));
  bigType(ctx, 'SMALL DECISIONS.', CX, 920, { size: 100, p: clamp((env.cue('moral', 'small') + 0.1) / 0.9), mode: 'rise', color: DARK.ink });
}

const SHOTS = { 'slate-2015': shotSlate, 'status-quo': shotStatus, challenger: shotChallenger, swin: shotSwin, doubt: shotDoubt, paper: shotPaper, title: shotTitle, method: shotMethod, macro: shotMacro, micro: shotMicro, showdown: shotShowdown, legacy: shotLegacy, moral: shotMoral };

export default defineVideo({
  id: 30,
  accent: 'amber',
  backdrop: { style: 'paper-night', glow: 0.5, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    (SHOTS[env.key] || shotMoral)(ctx, t, env);
    ruler(ctx, t, env);
    const idx = env.beatIndex, ph = env.phase(env.key);
    const g = clamp(1 - (idx + clamp(ph.local / 3) - 3.5) / 3.5);
    grade(ctx, g);
    scratches(ctx, t, g);
    if (idx > 0) transition(ctx, 0.5 + clamp(ph.local / 0.3) * 0.5, { kind: 'iris', colour: '#000' });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.06 + g * 0.05);
  },
});
