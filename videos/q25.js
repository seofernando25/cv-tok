// Q25 · "The Switch Room" — format: escape-room (dim room, padlocks, keypad, door crack of light)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, spotlight, particles, grain, vignette, transition, rr, text, withAlpha,
} from '../lib/kit.js';

const CX = W / 2;
const AC = NEON.amber;
const OK = NEON.lime;
const BAD = NEON.rose;

const IN = [[1, 9, 2, 0], [3, 4, 5, 1], [0, 2, 7, 6], [8, 1, 3, 2]];
// per 2×2 block: max value, switch index (row*2+col)
const BLK = [0, 1, 2, 3].map((b) => {
  const br = (b >> 1) * 2, bc = (b & 1) * 2;
  let best = -1, idx = 0;
  for (let k = 0; k < 4; k++) { const v = IN[br + (k >> 1)][bc + (k & 1)]; if (v > best) { best = v; idx = k; } }
  return { br, bc, v: best, idx };
});

const flick = (t) => 0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 5.3);

function padlock(ctx, x, y, s, open, glowK = 0, label_ = '') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const col = open ? OK : '#ff4d5e';
  glow(ctx, col, open ? 50 + 30 * glowK : 8, () => {
    ctx.lineWidth = 14; ctx.strokeStyle = withAlpha('#c9ced9', 0.9); ctx.lineCap = 'round';
    ctx.beginPath();
    if (open) { ctx.moveTo(-42, -86); ctx.arc(-42 + 42, -112, 42, Math.PI, 0); ctx.lineTo(42, -86); } else { ctx.moveTo(-42,-52); ctx.arc(0, -52, 42, Math.PI, 0); ctx.lineTo(42, -52); }
    ctx.stroke();
    rr(ctx, -62, -52, 124, 100, 20); ctx.fillStyle = col; ctx.fill();
  });
  ctx.fillStyle = '#1a1308'; ctx.beginPath(); ctx.arc(0, -8, 12, 0, 7); ctx.fill(); ctx.fillRect(-5, -8, 10, 30);
  ctx.restore();
}

function hud(ctx, t, env, opened) {
  const rem = Math.max(0, 900 - env.t * 3.2);
  const mm = String(Math.floor(rem / 60)).padStart(2, '0'), ss = String(Math.floor(rem % 60)).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, W - 200, 160, { size: 64, weight: 800, family: 'mono', color: rem < 120 ? BAD : AC, align: 'right' });
  for (let i = 0; i < 3; i++) padlock(ctx, 200 + i * 100, 190, 0.5, i < opened, 0);
}

function grid(ctx, x, y, s, vals, { hl = [], dim = false, col = '#fff', pickAlpha = 0, zeroShow = true } = {}) {
  const n = vals.length;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const v = vals[r][c];
    const h = hl[r * n + c] || 0;
    rr(ctx, x + c * s + 3, y + r * s + 3, s - 6, s - 6, 12);
    ctx.fillStyle = v === null ? 'rgba(255,255,255,0.03)' : withAlpha(col, v === 0 ? 0.05 : 0.14 + v * 0.015);
    ctx.fill();
    ctx.strokeStyle = h ? withAlpha(AC, 0.9 * h) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = h ? 5 : 2; ctx.stroke();
    if (v !== null && (v !== 0 || zeroShow)) text(ctx, String(v), x + c * s + s / 2, y + r * s + s / 2 + s * 0.17, { size: s * 0.46, weight: 800, family: 'mono', color: h ? AC : v === 0 ? 'rgba(255,255,255,0.25)' : '#fff', align: 'center' });
  }
}

function shotLocked(ctx, t, env) {
  const ph = env.phase('locked');
  spotlight(ctx, CX, 560, 620, 0.5 * flick(t) * clamp(ph.local / 0.6));
  // door
  const dx = CX - 260, dy = 230, dw = 520, dh = 800;
  const k = clamp(ph.local / 0.8);
  ctx.save(); ctx.globalAlpha = k;
  ctx.fillStyle = '#181410'; rr(ctx, dx - 30, dy - 30, dw + 60, dh + 30, 14); ctx.fill();
  const g = ctx.createLinearGradient(dx, 0, dx + dw, 0); g.addColorStop(0, '#3a2c1c'); g.addColorStop(0.5, '#4a3823'); g.addColorStop(1, '#2d2216');
  ctx.fillStyle = g; ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(dx + (dw / 5) * i, dy); ctx.lineTo(dx + (dw / 5) * i, dy + dh); ctx.stroke(); }
  // light crack at the bottom
  const cr = 0.5 + 0.5 * Math.sin(t * 2);
  ctx.fillStyle = withAlpha('#fff7d6', 0.35 + 0.25 * cr); ctx.fillRect(dx + 4, dy + dh - 6, dw - 8, 6);
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const a = easeOutBack(clamp((ph.local - 0.5 - i * 0.35) / 0.4));
    if (a > 0) { ctx.save(); ctx.translate(CX, 410 + i * 230); ctx.scale(a, a); padlock(ctx, 0, 0, 1.05, false, 0.4 * cr); ctx.restore();
      label(ctx, `LOCK ${i + 1}`, CX + 140, 430 + i * 230, { size: 30, color: AC, alpha: a }); }
  }
  bigType(ctx, 'LOCKED IN', CX, 1150, { size: 88, p: clamp((ph.local - 0.2) / 1.0), mode: 'type', glowColor: AC });
}

function shotWall(ctx, t, env) {
  const ph = env.phase('wall');
  hud(ctx, t, env, 0);
  const s = 120, x0 = 130, y0 = 320;
  label(ctx, 'wall panel · max pool 2×2', CX, 290, { align: 'center', color: AC, size: 30 });
  const cue = env.cue('wall', 'two');
  const step = Math.floor(clamp((ph.local - 0.8) / 4.8) * 4);
  const hl = new Array(16).fill(0);
  grid(ctx, x0, y0, s, IN);
  // highlight block `step`
  for (let b = 0; b < 4; b++) {
    const blk = BLK[b];
    const on = ph.local > 0.8 + b * 1.15;
    if (!on) continue;
    const a = clamp((ph.local - 0.8 - b * 1.15) / 0.3);
    ctx.save(); ctx.globalAlpha = a; glow(ctx, AC, 16, () => { ctx.strokeStyle = AC; ctx.lineWidth = 6; rr(ctx, x0 + blk.bc * s, y0 + blk.br * s, 2 * s, 2 * s, 16); ctx.stroke(); }); ctx.restore();
    // glowing max cell
    const mr = blk.br + (blk.idx >> 1), mc = blk.bc + (blk.idx & 1);
    ctx.save(); ctx.globalAlpha = a; glow(ctx, AC, 24, () => { rr(ctx, x0 + mc * s + 3, y0 + mr * s + 3, s - 6, s - 6, 12); ctx.fillStyle = withAlpha(AC, 0.7); ctx.fill(); }); ctx.restore();
    text(ctx, String(blk.v), x0 + mc * s + s / 2, y0 + mr * s + s / 2 + 20, { size: 56, weight: 800, family: 'mono', color: '#1a1308', align: 'center', alpha: a });
  }
  // arrow + pooled 2x2
  const px = 740, ps = 100;
  const out = [[null, null], [null, null]];
  BLK.forEach((b, i) => { if (ph.local > 1.1 + i * 1.15) out[i >> 1][i & 1] = b.v; });
  ctx.strokeStyle = withAlpha('#fff', 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(630, y0 + 240); ctx.lineTo(715, y0 + 240); ctx.stroke();
  grid(ctx, px, y0 + 140, ps, out, { col: AC });
  label(ctx, 'out', px + ps, y0 + 100, { align: 'center', size: 26, color: DARK.dim });
  const f = clamp(env.cue('wall', 'forgotten') / 0.5);
  bigType(ctx, 'THE REST: FORGOTTEN', CX, 880, { size: 62, p: f, mode: 'rise', glowColor: BAD, color: BAD });
}

function shotLockOne(ctx, t, env) {
  const ph = env.phase('lock-one');
  hud(ctx, t, env, 0);
  const s = 92, y0 = 320;
  // four blocks, each shows max position
  const names = ['9 · top right', '5 · bottom left', '8 · bottom left', '7 · top left'];
  const times = ['nine', 'five', 'eight', 'seven'];
  BLK.forEach((b, i) => {
    const bx = 120 + (i % 2) * 450, by = y0 + (i >> 1) * 300;
    const a = clamp(env.cue('lock-one', times[i]) / 0.35 + 0.15);
    const vals = [[IN[b.br][b.bc], IN[b.br][b.bc + 1]], [IN[b.br + 1][b.bc], IN[b.br + 1][b.bc + 1]]];
    const hl = [0, 0, 0, 0]; hl[b.idx] = env.cue('lock-one', times[i]) > 0 ? 1 : 0;
    ctx.save(); ctx.globalAlpha = Math.max(0.35, a);
    grid(ctx, bx, by, s, vals, { hl });
    ctx.restore();
    const lbl = clamp(env.cue('lock-one', times[i]) / 0.4);
    label(ctx, `index ${b.idx}`, bx + s, by + 2 * s + 38, { align: 'center', size: 26, color: AC, alpha: lbl });
  });
  // keypad code
  const code = [1, 2, 2, 0];
  const cueCode = env.cue('lock-one', 'row');
  const shown = Math.floor(clamp(env.cue('lock-one', 'one') / 1.8) * 4 + (env.cue('lock-one', 'one') > 0 ? 0.01 : 0));
  const ky = 950;
  for (let i = 0; i < 4; i++) {
    const on = i < shown;
    rr(ctx, CX - 250 + i * 130, ky, 110, 130, 18);
    ctx.fillStyle = on ? withAlpha(AC, 0.25) : 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = on ? AC : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 4; ctx.stroke();
    if (on) glow(ctx, AC, 18, () => text(ctx, String(code[i]), CX - 250 + i * 130 + 55, ky + 95, { size: 90, weight: 800, family: 'mono', color: AC, align: 'center' }));
  }
  label(ctx, 'LOCK 1 · code = the switches', CX, ky - 26, { align: 'center', color: AC, size: 28 });
  const done = env.cue('lock-one', 'switches');
  if (done > 0) { const a = easeOutBack(clamp(done / 0.4)); ctx.save(); ctx.translate(CX + 400, ky + 40); ctx.scale(a, a); padlock(ctx, 0, 0, 0.7, true, 0.6); ctx.restore(); }
}

function shotLockTwo(ctx, t, env) {
  const ph = env.phase('lock-two');
  hud(ctx, t, env, 1);
  const s = 92, y0 = 360;
  const gx = 90, sx = 560;
  label(ctx, 'UNPOOL · guess', gx + 2 * s, 300, { align: 'center', color: BAD, size: 28 });
  label(ctx, 'UNPOOL · switches', sx + 2 * s, 300, { align: 'center', color: OK, size: 28 });
  const reveal = env.cue('lock-two', 'backward');
  const guess = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  const sw = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  const ga = clamp((ph.local - 2.0) / 0.8), sa = clamp(env.cue('lock-two', 'switches') / 0.9 + 0.01);
  BLK.forEach((b) => { guess[b.br][b.bc] = b.v; sw[b.br + (b.idx >> 1)][b.bc + (b.idx & 1)] = b.v; });
  // guess grid: everything top-left. mark wrong ones red
  grid(ctx, gx, y0, s, ga > 0 ? guess : [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]], { col: BAD });
  grid(ctx, sx, y0, s, env.cue('lock-two', 'switches') > 0 ? sw : [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]], { col: OK });
  // truth ghost (dashed) on guess grid to show misses
  if (ga > 0.8) BLK.forEach((b) => {
    if (b.idx === 0) return;
    const mr = b.br + (b.idx >> 1), mc = b.bc + (b.idx & 1);
    ctx.save(); ctx.setLineDash([10, 8]); ctx.strokeStyle = withAlpha(OK, 0.9); ctx.lineWidth = 4; rr(ctx, gx + mc * s + 6, y0 + mr * s + 6, s - 12, s - 12, 10); ctx.stroke(); ctx.restore();
    const bx = gx + b.bc * s, by = y0 + b.br * s; ctx.strokeStyle = withAlpha(BAD, 0.95); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(bx + 20, by + 20); ctx.lineTo(bx + s - 20, by + s - 20); ctx.moveTo(bx + s - 20, by + 20); ctx.lineTo(bx + 20, by + s - 20); ctx.stroke();
  });
  const note = clamp(env.cue('lock-two', 'exact') / 0.5);
  label(ctx, 'dashed = true spot', gx + 2 * s, y0 + 4 * s + 50, { align: 'center', size: 24, color: OK, alpha: ga });
  bigType(ctx, 'WRONG GUESS = WRONG PICTURE', CX, 960, { size: 46, p: clamp(env.cue('lock-two', 'wrong') / 0.6), mode: 'rise', color: BAD });
  const k = env.cue('lock-two', 'zero');
  if (k > 0) { const a = easeOutBack(clamp(k / 0.4)); ctx.save(); ctx.translate(CX + 300, 1020); ctx.scale(a, a); padlock(ctx, 0, 0, 0.7, true, 0.6); ctx.restore(); }
  label(ctx, 'rest stay zero', sx + 2 * s, y0 + 4 * s + 50, { align: 'center', size: 24, color: OK, alpha: note });
}

// feature image 16×16: a thick diagonal bar + a ring
const IMG = (() => {
  const a = [];
  for (let j = 0; j < 16; j++) { a[j] = []; for (let i = 0; i < 16; i++) {
    const d = Math.abs(i - j) <= 1 ? 1 : 0;
    const r = Math.hypot(i - 11.5, j - 4.5); const ring = r > 2.2 && r < 3.6 ? 0.9 : 0;
    a[j][i] = Math.max(d * 0.95, ring) * (0.6 + 0.4 * (((i * 7 + j * 3) % 5) / 4));
  } }
  return a;
})();
function unpoolImg(random) {
  const out = Array.from({ length: 16 }, () => new Array(16).fill(0));
  const R = rng(7);
  for (let bj = 0; bj < 8; bj++) for (let bi = 0; bi < 8; bi++) {
    let best = -1, k0 = 0;
    for (let k = 0; k < 4; k++) { const v = IMG[bj * 2 + (k >> 1)][bi * 2 + (k & 1)]; if (v > best) { best = v; k0 = k; } }
    const k = random ? Math.floor(R() * 4) : k0;
    out[bj * 2 + (k >> 1)][bi * 2 + (k & 1)] = best;
  }
  return out;
}
const SHARP = unpoolImg(false), SMEAR = unpoolImg(true);

function pix(ctx, x, y, s, img, colour) {
  const c = s / 16;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const v = img[j][i]; if (v < 0.02) continue;
    ctx.fillStyle = withAlpha(colour, 0.15 + v * 0.85); ctx.fillRect(x + i * c + 0.5, y + j * c + 0.5, c - 1, c - 1);
  }
}

function shotLockThree(ctx, t, env) {
  const ph = env.phase('lock-three');
  hud(ctx, t, env, 2);
  const s = 400, y0 = 380;
  const ready = clamp(ph.local / 0.6);
  ctx.save(); ctx.globalAlpha = ready;
  label(ctx, 'what the neuron saw', 70 + s / 2, y0 - 36, { align: 'center', color: DARK.dim, size: 26 });
  label(ctx, 'rebuilt · switches', 70 + s / 2, y0 + s + 50, { align: 'center', color: OK, size: 26 });
  pix(ctx, 70, y0, s, IMG, '#ffffff');
  ctx.restore();
  // sharp rebuild vs smear (smear scrubs in after 'scramble')
  const sm = clamp(env.cue('lock-three', 'scramble') / 0.6);
  const sharpA = clamp(env.cue('lock-three', 'sharpness') / 0.5);
  ctx.save(); ctx.globalAlpha = sharpA; glass(ctx, 560 - 12, y0 - 12, s + 24, s + 24, { accent: 'lime', r: 24 }); pix(ctx, 560, y0, s, SHARP, OK); ctx.restore();
  label(ctx, 'with switches · sharp', 560 + s / 2, y0 - 36, { align: 'center', color: OK, size: 26, alpha: sharpA });
  // smear overlay slides over the sharp one
  if (sm > 0) {
    ctx.save(); ctx.globalAlpha = sm; ctx.fillStyle = '#0d0b08'; ctx.fillRect(560, y0, s, s); pix(ctx, 560, y0, s, SMEAR, BAD); ctx.restore();
    label(ctx, 'scrambled · mush', 560 + s / 2, y0 + s + 50, { align: 'center', color: BAD, size: 26, alpha: sm });
  }
  const k = env.cue('lock-three', 'smears');
  if (k > 0) { const a = easeOutBack(clamp(k / 0.5)); ctx.save(); ctx.translate(CX, 1000); ctx.scale(a, a); padlock(ctx, 0, 0, 0.8, true, 0.6); ctx.restore(); }
  else bigType(ctx, 'LOCK 3 · why switches?', CX, 1000, { size: 46, p: 1, mode: 'type', color: AC });
}

function shotDoor(ctx, t, env) {
  const ph = env.phase('door');
  const open = easeInOut(clamp((ph.local - 0.4) / 1.8));
  // light behind
  const bg = ctx.createRadialGradient(CX, 640, 20, CX, 640, 900);
  bg.addColorStop(0, withAlpha('#fff3c4', 0.95 * open)); bg.addColorStop(1, withAlpha('#fff3c4', 0));
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const dx = CX - 260, dy = 170, dw = 520, dh = 780;
  ctx.fillStyle = withAlpha('#fffbe6', 0.1 + 0.85 * open); ctx.fillRect(dx, dy, dw, dh);
  // door leaf swings: width shrinks around left hinge, skew
  const w = dw * (1 - open * 0.85);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + w, dy - open * 70); ctx.lineTo(dx + w, dy + dh + open * 70); ctx.lineTo(dx, dy + dh); ctx.closePath();
  const g = ctx.createLinearGradient(dx, 0, dx + w, 0); g.addColorStop(0, '#3a2c1c'); g.addColorStop(1, '#2a1f13');
  ctx.fillStyle = g; ctx.fill(); ctx.restore();
  // padlocks falling away
  for (let i = 0; i < 3; i++) {
    const f = clamp((ph.local - i * 0.15) / 1.2);
    ctx.save(); ctx.globalAlpha = 1 - f; ctx.translate(CX, 410 + i * 230 + f * f * 500); ctx.rotate(f * (i - 1) * 1.2);
    padlock(ctx, 0, 0, 1.0, true, 0); ctx.restore();
  }
  // silhouette of escapee
  const sil = clamp((ph.local - 2.2) / 1);
  if (sil > 0) { ctx.save(); ctx.globalAlpha = sil; ctx.fillStyle = '#07060a'; ctx.beginPath(); ctx.arc(CX + 60, 760, 36, 0, 7); ctx.fill(); rr(ctx, CX + 20, 798, 80, 200, 34); ctx.fill(); ctx.restore(); }
  const a = clamp(env.cue('door', 'forgets') / 0.5), b = clamp(env.cue('door', 'remember') / 0.5);
  bigType(ctx, 'POOLING FORGETS WHERE.', CX, 1115, { size: 50, p: a + (env.cue('door', 'forgets') < 0 ? 0 : 0), mode: 'rise', color: '#3b2a10' });
  bigType(ctx, 'SWITCHES REMEMBER.', CX, 1170, { size: 50, p: b, mode: 'rise', color: '#12351a' });
}

const SHOTS = { locked: shotLocked, wall: shotWall, 'lock-one': shotLockOne, 'lock-two': shotLockTwo, 'lock-three': shotLockThree, door: shotDoor };

export default defineVideo({
  id: 25,
  accent: 'amber',
  backdrop: { style: 'void', glow: 0.35, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    if (env.key !== 'door') spotlight(ctx, CX, 640, 800, 0.22 * flick(t));
    ctx.save();
    if (!env.is('locked', 'door')) { ctx.translate(CX, 140); ctx.scale(1.15, 1.15); ctx.translate(-CX, -170); }
    (SHOTS[env.key] || shotDoor)(ctx, t, env);
    ctx.restore();
    const p = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.55 + clamp(p.local / 0.3) * 0.45, { kind: 'flash', colour: '#000' });
    vignette(ctx, env.key === 'door' ? 0.4 : 0.85);
    grain(ctx, t, 0.06);
  },
});
