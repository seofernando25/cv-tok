// Q20 · "Which One Repeats?" — format: odd-one-out. Four layer cards; the fully connected one slides off, the rest line up on a sharing spectrum.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text,
} from '../lib/kit.js';

const CX = W / 2;
const AMB = NEON.amber, TEAL = NEON.teal, ROSE = NEON.rose, VIO = NEON.violet;
const CARDS = [
  { name: 'CONVOLUTION', sub: 'one kernel', col: TEAL, kind: 'conv' },
  { name: 'FULLY CONNECTED', sub: 'sees everything', col: ROSE, kind: 'fc' },
  { name: 'LOCALLY CONNECTED', sub: 'a kernel per spot', col: VIO, kind: 'lc' },
  { name: 'TILED CONVOLUTION', sub: 'a bank, repeating', col: AMB, kind: 'tiled' },
];
const CW = 440, CH = 400, GX = 60, GY = 50;
const gx = (i) => CX - CW - GX / 2 + (i % 2) * (CW + GX);
const gy = (i) => 260 + Math.floor(i / 2) * (CH + GY);

/** mini diagram: 1D row of 8 cells, with kernel colours per cell */
function mini(ctx, c, x, y, w, t, hot = false) {
  const n = 8, s = w / n;
  const KC = [TEAL, AMB, ROSE, VIO];
  for (let i = 0; i < n; i++) {
    let col;
    if (c.kind === 'conv') col = TEAL;
    else if (c.kind === 'lc') col = ['#2EE6C8', '#FFC23D', '#FF4F8B', '#9B7BFF', '#5AB0FF', '#7BF2A0', '#FF9A5C', '#E87BFF'][i];
    else if (c.kind === 'tiled') col = KC[i % 3];
    else col = '#8A93A8';
    rr(ctx, x + i * s + 3, y, s - 6, s - 6, 8);
    ctx.fillStyle = col; ctx.globalAlpha *= 0.9; ctx.fill(); ctx.globalAlpha /= 0.9;
  }
  // reach lines to an output dot
  const ox = x + w / 2, oy = y + s + 70;
  const reach = c.kind === 'fc' ? [0, 1, 2, 3, 4, 5, 6, 7] : [3, 4, 5];
  ctx.lineWidth = 3;
  reach.forEach((i) => { ctx.strokeStyle = c.kind === 'fc' ? 'rgba(255,79,139,0.7)' : 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.moveTo(x + i * s + s / 2 - 3, y + s - 6); ctx.lineTo(ox, oy - 12); ctx.stroke(); });
  glow(ctx, c.col, hot ? 18 : 8, () => { ctx.beginPath(); ctx.arc(ox, oy, 14, 0, 7); ctx.fillStyle = c.col; ctx.fill(); });
}

function card(ctx, i, { dx = 0, dy = 0, rot = 0, alpha = 1, scale = 1, dim = 1, t = 0, hot = false, pos } = {}) {
  const c = CARDS[i], x = pos ? pos[0] : gx(i), y = pos ? pos[1] : gy(i);
  ctx.save(); ctx.globalAlpha *= alpha * dim;
  ctx.translate(x + CW / 2 + dx, y + CH / 2 + dy); ctx.rotate(rot); ctx.scale(scale, scale); ctx.translate(-CW / 2, -CH / 2);
  glass(ctx, 0, 0, CW, CH, { accent: 'amber', rim: hot ? 0.9 : 0.35 });
  ctx.strokeStyle = c.col; ctx.lineWidth = hot ? 6 : 3; rr(ctx, 0, 0, CW, CH, 28); ctx.stroke();
  text(ctx, c.name.split(' ')[0], CW / 2, 66, { size: 38, weight: 800, color: c.col, align: 'center' });
  text(ctx, c.name.split(' ').slice(1).join(' ') || ' ', CW / 2, 108, { size: 38, weight: 800, color: c.col, align: 'center' });
  mini(ctx, c, 40, 150, CW - 80, t, hot);
  text(ctx, c.sub, CW / 2, CH - 36, { size: 30, weight: 600, color: DARK.inkSoft, align: 'center' });
  ctx.restore();
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  for (let i = 0; i < 4; i++) {
    const k = easeOutBack(clamp((ph.local - i * 0.15) / 0.5));
    card(ctx, i, { scale: k, alpha: clamp(k), t, rot: (1 - k) * (i % 2 ? 0.4 : -0.4) });
  }
  const q = clamp((ph.local - 1.2) / 0.5);
  bigType(ctx, 'ONE IS AN IMPOSTOR', CX, 1160, { size: 76, p: q, glowColor: AMB });
}

function shotMeet(ctx, t, env) {
  for (let i = 0; i < 4; i++) {
    const name = ['standard', 'fully', 'locally', 'tiled'][i];
    const hot = env.cue('meet', name) > 0 && env.cue('meet', name) < 1.6;
    card(ctx, i, { t, hot, scale: hot ? 1.04 : 1 });
  }
}

function shotThree(ctx, t, env) {
  const ph = env.phase('three');
  const k = clamp(ph.local / 0.6);
  for (let i = 0; i < 4; i++) card(ctx, i, { t, dim: i === 1 ? lerp(1, 0.55, k) : 1, hot: i !== 1 });
  // lens over a local patch
  label(ctx, 'LOCAL PATCH ONLY', CX, 1240, { align: 'center', color: '#fff', size: 34, spacing: 6, alpha: k });
}

function shotFc(ctx, t, env) {
  const ph = env.phase('fc');
  const slide = easeInOut(clamp(env.cue('fc', 'Off') / 0.9));
  for (let i = 0; i < 4; i++) {
    if (i === 1) {
      const lookk = clamp(env.cue('fc', 'everything') / 0.5);
      card(ctx, 1, { dx: slide * 1000, dy: slide * 200, rot: slide * 0.8, alpha: 1 - slide, hot: true, t });
      void lookk;
    } else card(ctx, i, { t });
  }
  if (slide < 0.1) label(ctx, 'sees every pixel', gx(1) + CW / 2, gy(1) - 24, { align: 'center', color: ROSE, size: 32 });
  const x = clamp(env.cue('fc', 'Off') / 0.4);
  if (x > 0) bigType(ctx, 'OFF IT GOES', CX, 1230, { size: 84, p: x, glowColor: ROSE, color: ROSE });
}

// reduced three-card layout row used in the rest of the shots
const ROW = [[CX - 480, 520], [CX - 480, 820], [CX - 480, 1120]];
function stackPos(k) { return [CX - CW / 2 - 20, 210 + k * 330]; }

function sharingBars(ctx, t, env, key) {
  // horizontal rows: one per layer, showing kernel colour per position
  const rows = [
    { name: 'CONVOLUTION', col: TEAL, f: () => TEAL, note: 'one kernel for all' },
    { name: 'TILED', col: AMB, f: (i) => [TEAL, AMB, ROSE][i % 3], note: 'bank of t, repeating' },
    { name: 'LOCALLY CONNECTED', col: VIO, f: (i) => `hsl(${i * 33},85%,62%)`, note: 'unique at every spot' },
  ];
  const n = 12, s = 70, x0 = CX - (n * s) / 2;
  rows.forEach((r, ri) => {
    const y = 300 + ri * 280;
    label(ctx, r.name, x0, y - 30, { color: r.col, size: 32, spacing: 4 });
    for (let i = 0; i < n; i++) {
      const c = r.f(i);
      rr(ctx, x0 + i * s + 3, y, s - 6, 110, 10);
      ctx.fillStyle = c; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
    }
    label(ctx, r.note, x0, y + 160, { color: DARK.inkSoft, size: 30 });
  });
}

function shotScale(ctx, t, env) {
  const ph = env.phase('scale');
  const rows = [['CONVOLUTION', TEAL, () => TEAL, 'one kernel everywhere', 'convolution'], ['LOCALLY CONNECTED', VIO, (i) => `hsl(${i * 33},85%,62%)`, 'its own kernel at every location', 'Locally']];
  const n = 12, s = 70, x0 = CX - (n * s) / 2;
  rows.forEach(([nm, col, f, note, cue], ri) => {
    const k = clamp(env.cue('scale', cue) / 0.5 + 0.0); const y = 330 + ri * 400;
    const a = ri === 0 ? clamp(ph.local / 0.5) : clamp(env.cue('scale', 'Locally') / 0.5);
    ctx.save(); ctx.globalAlpha = a;
    label(ctx, nm, x0, y - 32, { color: col, size: 34, spacing: 4 });
    for (let i = 0; i < n; i++) { rr(ctx, x0 + i * s + 3, y, s - 6, 120, 10); ctx.fillStyle = f(i); ctx.fill(); }
    label(ctx, note, x0, y + 180, { color: DARK.inkSoft, size: 30 });
    ctx.restore(); void k;
  });
  label(ctx, 'ALL SHARING   ←   →   NO SHARING', CX, 1130, { align: 'center', color: '#fff', size: 28, spacing: 4, alpha: 0.7 });
}

function shotTiled(ctx, t, env) {
  const ph = env.phase('tiled');
  const n = 12, s = 70, x0 = CX - (n * s) / 2;
  const bank = clamp(env.cue('tiled', 'small') / 0.6);
  // the bank
  label(ctx, 'THE BANK · t = 3', CX, 220, { align: 'center', color: AMB, size: 34, spacing: 6, alpha: bank });
  [TEAL, AMB, ROSE].forEach((c, i) => {
    ctx.save(); ctx.globalAlpha = bank; rr(ctx, CX - 270 + i * 190, 260, 170, 140, 20); ctx.fillStyle = c; ctx.fill();
    text(ctx, `K${i}`, CX - 185 + i * 190, 350, { size: 56, weight: 800, family: 'mono', color: '#06070B', align: 'center' }); ctx.restore();
  });
  // the row repeating
  const rep = clamp(env.cue('tiled', 'repeats') / 0.4);
  for (let i = 0; i < n; i++) {
    const k = clamp((ph.local - 0.8 - i * 0.12) / 0.3);
    const y = 640, c = [TEAL, AMB, ROSE][i % 3];
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(0, (1 - easeOut(clamp(k))) * -60);
    rr(ctx, x0 + i * s + 3, y, s - 6, 130, 10); ctx.fillStyle = c; ctx.fill();
    text(ctx, String(i), x0 + i * s + s / 2, y + 168, { size: 28, family: 'mono', color: DARK.dim, align: 'center' });
    ctx.restore();
  }
  // i and i+t link
  const lk = clamp(env.cue('tiled', 'plus') / 0.5);
  if (lk > 0) {
    [[1, 4], [4, 7]].forEach(([a, b]) => {
      ctx.strokeStyle = AMB; ctx.lineWidth = 5; glow(ctx, AMB, 14, () => {
        ctx.beginPath(); ctx.moveTo(x0 + a * s + s / 2, 600); ctx.quadraticCurveTo((x0 + a * s + x0 + b * s) / 2 + s / 2, 480, x0 + b * s + s / 2, 600);
        ctx.globalAlpha = lk; ctx.stroke(); ctx.globalAlpha = 1;
      });
    });
    label(ctx, 'i  and  i + t  share a kernel', CX, 960, { align: 'center', color: DARK.ink, size: 36, alpha: lk });
  }
  label(ctx, 'kernel = position mod t', CX, 1060, { align: 'center', color: AMB, size: 36, spacing: 4, alpha: rep });
}

function shotCost(ctx, t, env) {
  const ph = env.phase('cost');
  // spectrum bar
  const y = 380;
  const x0 = 150, x1 = W - 150;
  const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, TEAL); g.addColorStop(0.5, AMB); g.addColorStop(1, VIO);
  rr(ctx, x0, y, x1 - x0, 26, 13); ctx.fillStyle = g; ctx.fill();
  label(ctx, 'CONVOLUTION', x0, y - 30, { color: TEAL, size: 28 });
  label(ctx, 'LOCALLY CONNECTED', x1, y - 30, { color: VIO, size: 28, align: 'right' });
  label(ctx, 'fewest weights', x0, y + 70, { color: DARK.inkSoft, size: 28 });
  label(ctx, 'most weights', x1, y + 70, { color: DARK.inkSoft, size: 28, align: 'right' });
  const px = lerp(x0, (x0 + x1) / 2, easeOut(clamp(ph.local / 1.2)));
  glow(ctx, AMB, 26, () => { ctx.beginPath(); ctx.arc(px, y + 13, 30, 0, 7); ctx.fillStyle = AMB; ctx.fill(); });
  card(ctx, 3, { pos: [CX - CW / 2, 560], hot: true, t });
  const r1 = clamp(env.cue('cost', 'richer') / 0.5), r2 = clamp(env.cue('cost', 'cheaper') / 0.5);
  label(ctx, 'richer than convolution', CX, 1060, { align: 'center', color: TEAL, size: 34, alpha: r1 });
  label(ctx, 'cheaper than locally connected', CX, 1110, { align: 'center', color: VIO, size: 34, alpha: r2 });
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const n = 12, s = 70, x0 = CX - (n * s) / 2;
  for (let i = 0; i < n; i++) { rr(ctx, x0 + i * s + 3, 230, s - 6, 90, 10); ctx.fillStyle = [TEAL, AMB, ROSE][i % 3]; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; }
  bigType(ctx, 'TILED CONVOLUTION', CX, 560, { size: 84, p: clamp(ph.local / 0.7), glowColor: AMB, color: AMB });
  bigType(ctx, 'A LITTLE SHARING,', CX, 760, { size: 78, p: clamp(env.cue('lock', 'little') / 0.6 + 0.3), glowColor: '#fff' });
  bigType(ctx, 'ON REPEAT.', CX, 880, { size: 92, p: clamp(env.cue('lock', 'repeat') / 0.6 + 0.3), glowColor: AMB, color: AMB });
}

const SHOTS = { hook: shotHook, meet: shotMeet, three: shotThree, fc: shotFc, scale: shotScale, tiled: shotTiled, cost: shotCost, lock: shotLock };

export default defineVideo({
  id: 20,
  accent: 'amber',
  backdrop: { style: 'grid', glow: 0.7, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 20, colour: '#FFC23D', alpha: 0.3, speed: 10, size: 3 });
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.35) * 0.5, { kind: 'wipe', colour: '#1a1405' });
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
  },
});
