// Q10 · The Test Score Heist — format: heist (blueprint cyan on black, lower thirds, laser grids).
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, particles, camera, grain, vignette, transition, rr, text, spotlight,
} from '../lib/kit.js';

const BP = '#35e0ff';
const GC = [NEON.amber, NEON.sky, NEON.emerald, NEON.rose];
const CX = W / 2;
const WALL_Y0 = 330, WALL_Y1 = 1010;
const CARDS = [];
for (let g = 0; g < 4; g++) for (let i = 0; i < 4; i++) CARDS.push({ g, i, mixedSide: (i + g) % 2, groupSide: g < 2 ? 0 : 1 });

function slotPos(side, n) {
  const col = n % 3, row = Math.floor(n / 3);
  return [(side ? 600 : 130) + col * 130, 470 + row * 150];
}
function layout(sideKey) {
  const cnt = [0, 0];
  return CARDS.map((c) => { const s = c[sideKey]; const p = slotPos(s, cnt[s]++); return { x: p[0], y: p[1], s }; });
}
const LM = layout('mixedSide'), LG = layout('groupSide');

function blueprint(ctx, t, a = 1) {
  ctx.save(); ctx.globalAlpha = 0.16 * a; ctx.strokeStyle = BP; ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 110); ctx.lineTo(x, 1180); ctx.stroke(); }
  for (let y = 110; y <= 1180; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  label(ctx, 'blueprint 10 · the score job', 72, 150, { color: BP, size: 24, spacing: 6, alpha: 0.8 * a });
  ctx.save(); ctx.strokeStyle = BP; ctx.globalAlpha = 0.6 * a; ctx.lineWidth = 3;
  for (const [x, y, sx, sy] of [[50, 120, 1, 1], [W - 50, 120, -1, 1]]) { ctx.beginPath(); ctx.moveTo(x, y + 36 * sy); ctx.lineTo(x, y); ctx.lineTo(x + 36 * sx, y); ctx.stroke(); }
  ctx.restore();
}

function wall(ctx, t, { a = 1, lock = 0 } = {}) {
  ctx.save(); ctx.globalAlpha = a;
  glow(ctx, lock > 0 ? NEON.emerald : BP, 18, () => { ctx.fillStyle = lock > 0 ? NEON.emerald : BP; ctx.fillRect(CX - 5, WALL_Y0, 10, WALL_Y1 - WALL_Y0); });
  label(ctx, 'TRAIN', 130, WALL_Y0 + 30, { color: BP, size: 34, spacing: 8 });
  label(ctx, 'TEST', W - 130, WALL_Y0 + 30, { color: BP, size: 34, spacing: 8, align: 'right' });
  ctx.restore();
}

function glyph(ctx, g, w, h, wob) {
  const col = GC[g];
  ctx.strokeStyle = col; ctx.fillStyle = col + '55'; ctx.lineWidth = 4;
  if (g < 2) { // bug
    ctx.beginPath(); ctx.ellipse(0, 4, w * 0.18, h * 0.28, wob, 0, 7); ctx.fill(); ctx.stroke();
    for (const d of [-1, 1]) for (const k of [-0.1, 0.1, 0.3]) { ctx.beginPath(); ctx.moveTo(d * w * 0.16, h * k); ctx.lineTo(d * w * 0.34, h * (k + 0.08)); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, -h * 0.28, w * 0.09, 0, 7); ctx.stroke();
  } else { // sign
    ctx.beginPath(); ctx.moveTo(0, -h * 0.3); ctx.lineTo(w * 0.3, h * 0.2); ctx.lineTo(-w * 0.3, h * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h * 0.2); ctx.lineTo(0, h * 0.38); ctx.stroke();
  }
}
function card(ctx, x, y, g, i, { k = 1, hi = 0, wob = 0 } = {}) {
  const w = 96, h = 112;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  rr(ctx, -w / 2, -h / 2, w, h, 12); ctx.fillStyle = 'rgba(6,18,30,0.92)'; ctx.fill();
  ctx.strokeStyle = hi ? '#fff' : GC[g] + '99'; ctx.lineWidth = hi ? 5 : 3; ctx.stroke();
  glyph(ctx, g, w, h, wob + i * 0.1);
  ctx.restore();
}

function cards(ctx, t, m, { hiGroup = -1, k = 1, alphaFn = null } = {}) {
  CARDS.forEach((c, n) => {
    const x = lerp(LM[n].x, LG[n].x, m), y = lerp(LM[n].y, LG[n].y, m);
    const q = alphaFn ? alphaFn(n) : 1;
    if (q <= 0) return;
    ctx.save(); ctx.globalAlpha = q;
    card(ctx, x, y, c.g, c.i, { k: k * (0.8 + 0.2 * q), hi: hiGroup === c.g ? 1 : 0 });
    ctx.restore();
  });
}

function lasers(ctx, t, m, a, col) {
  for (let g = 0; g < 4; g++) {
    const l = CARDS.map((c, n) => c.g === g ? n : -1).filter((n) => n >= 0);
    const left = l.filter((n) => LM[n].s === 0), right = l.filter((n) => LM[n].s === 1);
    if (!left.length || !right.length) continue;
    const A = left[0], B = right[0];
    ctx.save(); ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(t * 8 + g)); ctx.strokeStyle = col || GC[g]; ctx.lineWidth = 4; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 60;
    glow(ctx, col || GC[g], 14, () => { ctx.beginPath(); ctx.moveTo(LM[A].x + 48, LM[A].y); ctx.lineTo(LM[B].x - 48, LM[B].y); ctx.stroke(); });
    ctx.restore();
  }
}

function lower(ctx, name, role, col, p) {
  if (p <= 0) return;
  const x = 72, y = 1000, w = 700, h = 130;
  ctx.save(); ctx.translate(lerp(-w, 0, easeOut(p)), 0);
  ctx.fillStyle = 'rgba(4,12,22,0.9)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x, y, 10, h);
  ctx.strokeStyle = col + '88'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  text(ctx, name, x + 36, y + 62, { size: 56, weight: 800, family: 'display', color: DARK.ink });
  label(ctx, role, x + 36, y + 108, { color: col, size: 28, spacing: 5 });
  ctx.restore();
}

function vault(ctx, t, x, y, r, { open = 0, dial = t } = {}) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = BP; ctx.lineWidth = 8;
  glow(ctx, BP, 20, () => { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, 7); ctx.stroke(); });
  ctx.rotate(dial * 0.6);
  for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(r * 0.2, 0); ctx.lineTo(r * 0.7, 0); ctx.stroke(); }
  ctx.restore();
  if (open > 0) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${0.85 * open})`; ctx.beginPath(); ctx.arc(x, y, r * 0.76, 0, 7); ctx.fill(); ctx.restore(); }
}

function shotVault(ctx, t, env) {
  const l = env.phase('vault').local;
  vault(ctx, t, CX, 560, 300);
  const n = Math.round(99 * easeOut(clamp(l / 1.2)));
  glow(ctx, BP, 30, () => text(ctx, `${n}%`, CX, 620, { size: 200, weight: 800, family: 'display', color: DARK.ink, align: 'center' }));
  label(ctx, 'test accuracy', CX, 760, { align: 'center', color: BP, size: 34, spacing: 8 });
  // laser sweep
  const y = 300 + (t * 380) % 600;
  ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#ff3b5c'; glow(ctx, '#ff3b5c', 20, () => ctx.fillRect(80, y, W - 160, 3)); ctx.restore();
}
function shotFake(ctx, t, env) {
  const l = env.phase('fake').local;
  vault(ctx, t, CX, 560, 300);
  text(ctx, '99%', CX, 620, { size: 200, weight: 800, family: 'display', color: DARK.ink, align: 'center' });
  const k = easeOutBack(clamp(env.cue('fake', 'forged') / 0.4));
  if (k > 0) { ctx.save(); ctx.translate(CX, 880); ctx.rotate(-0.1); ctx.scale(k, k); glow(ctx, '#ff3b5c', 24, () => text(ctx, 'FORGED?', 0, 40, { size: 140, weight: 800, family: 'display', color: '#ff3b5c', align: 'center', letterSpacing: 6 })); ctx.restore(); }
}
function shotCrew(ctx, t, env) {
  const l = env.phase('crew').local;
  const names = [['SPECIMEN', GC[0]], ['TRACK', GC[2]], ['SHUFFLE', NEON.violet], ['LOOKALIKE', GC[3]]];
  names.forEach(([n, col], i) => {
    const p = easeOutBack(clamp((l - i * 0.35) / 0.5));
    const x = 150 + (i % 2) * 400 + 40, y = 440 + Math.floor(i / 2) * 250;
    ctx.save(); ctx.translate(x + 170, y); ctx.scale(p, p);
    glass(ctx, -170, -90, 340, 180, { accent: null, rim: 0.7 });
    ctx.strokeStyle = col; ctx.lineWidth = 4; rr(ctx, -170, -90, 340, 180, 28); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -25, 34, 0, 7); ctx.fillStyle = col + '66'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 60, 44, Math.PI, 0); ctx.stroke();
    ctx.restore();
    label(ctx, n, x + 170, y + 130, { align: 'center', color: col, size: 28, alpha: p });
  });
}
function shotSpecimen(ctx, t, env) {
  const l = env.phase('specimen').local;
  wall(ctx, t, { a: 0 });
  for (let i = 0; i < 12; i++) {
    const p = easeOutBack(clamp((l - 0.3 - i * 0.12) / 0.4));
    if (p <= 0) continue;
    const x = 190 + (i % 4) * 233, y = 400 + Math.floor(i / 4) * 170;
    card(ctx, x, y, 0, i, { k: p * 1.35 });
  }
  lower(ctx, 'THE SPECIMEN', 'ONE BUG · MANY PHOTOS', GC[0], clamp(l / 0.4));
}
function shotTrack(ctx, t, env) {
  const l = env.phase('track').local;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const p = easeOutBack(clamp((l - 0.3 - i * 0.09) / 0.35));
    if (p <= 0) continue;
    const s = 0.7 + i * 0.03;
    const x = 120 + (i % 7) * 140, y = 440 + Math.floor(i / 7) * 230 ;
    card(ctx, x + 20, y, 2, 0, { k: p * s * 1.1 });
  }
  label(ctx, 'one sign · about 30 frames', CX, 760, { align: 'center', color: GC[2], size: 30, alpha: clamp(l / 0.8) });
  lower(ctx, 'THE TRACK', 'ONE SIGN · A RUN OF FRAMES', GC[2], clamp(l / 0.4));
}
function shotShuffle(ctx, t, env) {
  const l = env.phase('shuffle').local;
  const r = rng(5);
  wall(ctx, t, { a: clamp(l / 0.5) });
  CARDS.forEach((c, n) => {
    const p = easeOut(clamp((l - 0.2 - n * 0.08) / 0.7));
    const sx = CX + (r() - 0.5) * 260, sy = 360 - 60 + Math.sin(t * 3 + n) * 12;
    const x = lerp(sx, LM[n].x, p), y = lerp(sy, LM[n].y, p) - Math.sin(p * Math.PI) * 120;
    card(ctx, x, y, c.g, c.i, { k: 0.9 });
  });
  lower(ctx, 'THE RANDOM SHUFFLE', 'DEALS BY PHOTO · ASKS NO QUESTIONS', NEON.violet, clamp(l / 0.4));
}
function shotLookalike(ctx, t, env) {
  const l = env.phase('lookalike').local;
  wall(ctx, t, { a: 1 });
  const a = easeOutBack(clamp(l / 0.5));
  card(ctx, 250, 560, 3, 0, { k: 1.6 * a });
  card(ctx, W - 250 + 6, 566, 3, 0, { k: 1.6 * a, wob: 0.03 });
  const z = clamp(env.cue('lookalike', 'twin') / 0.5);
  ctx.save(); ctx.globalAlpha = z; ctx.strokeStyle = GC[3]; ctx.lineWidth = 5; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 70;
  glow(ctx, GC[3], 16, () => { ctx.beginPath(); ctx.moveTo(340, 560); ctx.lineTo(W - 340, 566); ctx.stroke(); });
  ctx.restore();
  text(ctx, '≈', CX, 610, { size: 100, weight: 800, family: 'display', color: '#fff', align: 'center', alpha: z });
  lower(ctx, 'THE LOOKALIKE', 'NEAR DUPLICATE · BOTH SIDES OF THE WALL', GC[3], clamp(l / 0.4));
}
function shotPlan(ctx, t, env) {
  const l = env.phase('plan').local;
  wall(ctx, t, { a: 1 });
  cards(ctx, t, 0, { k: 0.95 });
  lasers(ctx, t, 0, easeOut(clamp(env.cue('plan', 'lookalikes') / 0.6)));
  label(ctx, 'shuffle by image', CX, 1060, { align: 'center', color: BP, size: 32, spacing: 6 });
}
function shotJob(ctx, t, env) {
  const l = env.phase('job').local;
  wall(ctx, t, { a: 1 });
  cards(ctx, t, 0, { k: 0.95 });
  lasers(ctx, t, 0, 0.5);
  const n = Math.round(99 * easeOut(clamp(env.cue('job', 'ninety') / 0.6 + (env.cue('job', 'ninety') > -1 ? 0 : -1))));
  const sc = easeOut(clamp(env.cue('job', 'ninety') / 0.8 + 0.2));
  if (env.cue('job', 'ninety') > -0.2) glow(ctx, NEON.emerald, 30, () => text(ctx, `${Math.round(99 * sc)}%`, CX, 1100, { size: 120, weight: 800, family: 'display', color: NEON.emerald, align: 'center' }));
}
function shotTwist(ctx, t, env) {
  const l = env.phase('twist').local;
  wall(ctx, t, { a: 1 });
  cards(ctx, t, 0, { k: 0.8, alphaFn: () => 0.35 });
  const p = easeOut(clamp((l - 0.3) / 1.0));
  const y = lerp(300, 620, p);
  card(ctx, W - 250, y, 1, 3, { k: 1.7, hi: 1 });
  glow(ctx, '#fff', 20, () => text(ctx, '?', W - 250, y + 22, { size: 90, weight: 800, family: 'display', color: '#fff', align: 'center' }));
  // falling bar
  const f = clamp(env.cue('twist', 'falls') / 1.2);
  const lvl = lerp(0.99, 0.12, easeInOut(f));
  rr(ctx, 130, 1070, 700, 34, 17); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  const col = f > 0.1 ? '#ff3b5c' : NEON.emerald;
  glow(ctx, col, 14, () => { rr(ctx, 130, 1070, Math.max(30, 700 * lvl), 34, 17); ctx.fillStyle = col; ctx.fill(); });
  label(ctx, 'new specimen accuracy', 130, 1060, { color: col, size: 24 });
}
function shotEmpty(ctx, t, env) {
  const l = env.phase('empty').local;
  const o = easeOut(clamp(l / 1.2));
  vault(ctx, t, CX, 560, 300, { open: o, dial: 0 });
  glow(ctx, '#ff3b5c', 24, () => text(ctx, 'EMPTY', CX, 600, { size: 150, weight: 800, family: 'display', color: '#ff3b5c', align: 'center', alpha: o, letterSpacing: 8 }));
  label(ctx, 'memory  ≠  skill', CX, 900, { align: 'center', color: DARK.ink, size: 40, spacing: 8, alpha: clamp(env.cue('empty', 'memory') / 0.4) });
}
function shotFix(ctx, t, env) {
  const l = env.phase('fix').local;
  const m = easeInOut(clamp((l - 0.4) / 1.4));
  wall(ctx, t, { a: 1, lock: m });
  cards(ctx, t, m, { k: 0.95 });
  lasers(ctx, t, 0, 0.6 * (1 - m));
  const k = easeOut(clamp(env.cue('fix', 'never') / 0.4));
  if (k > 0) glow(ctx, NEON.emerald, 24, () => text(ctx, 'GROUPS STAY TOGETHER', CX, 1090, { size: 54, weight: 800, family: 'display', color: NEON.emerald, align: 'center', alpha: k }));
}
function shotTracks(ctx, t, env) {
  const l = env.phase('tracks').local;
  wall(ctx, t, { a: 1, lock: 1 });
  cards(ctx, t, 1, { k: 0.95, hiGroup: l > 0.5 ? 2 : -1 });
  label(ctx, 'split by track ID', CX, 1070, { align: 'center', color: NEON.emerald, size: 34, spacing: 6 });
}
function shotRule(ctx, t, env) {
  ctx.save(); ctx.globalAlpha = 0.25; wall(ctx, t, { a: 1, lock: 1 }); cards(ctx, t, 1, { k: 0.95 }); ctx.restore();
  const rows = [['RULE ONE', null, BP], ['SPLIT BY', 'split', DARK.ink], ['THE GROUP.', 'group', NEON.emerald], ['NEVER BY', 'never', DARK.ink], ['THE PHOTO.', 'photo', '#ff3b5c']];
  rows.forEach(([s, cue, col], i) => {
    const c = cue ? env.cue('rule', cue) : 0.4;
    if (c < -0.3) return;
    bigType(ctx, s, CX, 380 + i * 150, { size: i === 0 ? 60 : 118, p: clamp(c / 0.45 + 0.3), mode: 'rise', color: col, glowColor: i === 0 || col === DARK.ink ? null : col, glowBlur: 22 });
  });
}

const SHOTS = { vault: shotVault, fake: shotFake, crew: shotCrew, specimen: shotSpecimen, track: shotTrack, shuffle: shotShuffle, lookalike: shotLookalike, plan: shotPlan, job: shotJob, twist: shotTwist, empty: shotEmpty, fix: shotFix, tracks: shotTracks, rule: shotRule };

export default defineVideo({
  id: 10,
  accent: 'cyan',
  backdrop: { style: 'none', glow: 0.5, glowAt: [W * 0.5, 600] },
  draw(ctx, t, env) {
    ctx.fillStyle = '#03080f'; ctx.fillRect(0, 0, W, H);
    blueprint(ctx, t);
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.55 + clamp(ph.local / 0.25) * 0.45, { kind: 'flash', colour: '#03121c' });
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
  },
});
