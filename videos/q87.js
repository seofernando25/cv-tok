// Q87 · "One pixel, twelve metres" — format: parking-sensor. Night asphalt, top-down car, LED HUD, live Z = fB/d.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, glow, vignette, grain,
} from '../lib/kit.js';

const GREEN = '#35ff7d', YEL = '#ffd426', RED = '#ff3b4a', CYAN = '#4de1ff', INK = '#e9f1ff';
const F = 700;
const PXM = 35;          // canvas px per metre in the top-down view
const WALL = 215;        // y of the wall face
const CX = W / 2;

const step = (c, d = 0.25) => easeOut(clamp(c / d));

/** Current distance in metres, driven by beat and word cues. */
function distance(env) {
  const k = env.key;
  if (k === 'hook') return lerp(11, 6, easeInOut(clamp(env.phase('hook').local / 2.4)));
  if (['rig', 'near'].includes(k)) return 6;
  if (k === 'jitter') {
    return 6 + 0.46 * step(env.cue('jitter', 'thirteen')) - 0.86 * step(env.cue('jitter', 'fifteen')) + 0.4 * step(env.cue('jitter', 'forty'), 0.4);
  }
  if (k === 'far') return lerp(6, 12, easeInOut(clamp(env.phase('far').local / 1.2)));
  if (k === 'curve' || k === 'fix') return 12;
  return lerp(12, 3.2, easeInOut(clamp(env.phase('lock').local / 2.6)));
}

function asphalt(ctx, t, Z) {
  ctx.fillStyle = '#080a0e';
  ctx.fillRect(0, 0, W, H);
  const r = rng(5);
  for (let i = 0; i < 700; i++) { ctx.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.04})`; ctx.fillRect(r() * W, r() * 880 + 0, 2, 2); }
  // parking bay lines
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(CX - 190, WALL + 40); ctx.lineTo(CX - 190, 860); ctx.moveTo(CX + 190, WALL + 40); ctx.lineTo(CX + 190, 860); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,210,38,0.35)'; ctx.lineWidth = 6; ctx.setLineDash([36, 30]);
  ctx.beginPath(); ctx.moveTo(CX - 330, WALL + 40); ctx.lineTo(CX - 330, 860); ctx.moveTo(CX + 330, WALL + 40); ctx.lineTo(CX + 330, 860); ctx.stroke(); ctx.setLineDash([]);
  // metre ticks
  for (let m = 2; m <= 12; m += 2) {
    const y = WALL + m * PXM;
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(CX + 190, y - 2, 40, 4);
    text(ctx, `${m}m`, CX + 240, y + 9, { size: 30, weight: 700, family: 'mono', color: 'rgba(255,255,255,0.55)' });
  }
}

function wall(ctx, t) {
  ctx.save();
  ctx.fillStyle = '#1b1e26'; ctx.fillRect(0, 140, W, WALL - 140);
  ctx.beginPath(); ctx.rect(0, 150, W, WALL - 150); ctx.clip();
  ctx.fillStyle = 'rgba(255,59,74,0.9)';
  for (let x = -60; x < W + 60; x += 100) { ctx.beginPath(); ctx.moveTo(x, 150); ctx.lineTo(x + 50, 150); ctx.lineTo(x + 10, WALL); ctx.lineTo(x - 40, WALL); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, WALL - 6, W, 6);
  // feature marks on the wall that the cameras match
  [-80, 40, 150].forEach((dx) => { ctx.fillStyle = CYAN; ctx.fillRect(CX + dx - 6, 170, 12, 28); });
}

function car(ctx, t, Z, B, beepOn, col) {
  const yr = WALL + Z * PXM;      // rear bumper y
  const cw = 250, ch = 250;
  ctx.save();
  // body
  const body = ctx.createLinearGradient(CX - cw / 2, 0, CX + cw / 2, 0);
  body.addColorStop(0, '#2b3342'); body.addColorStop(0.5, '#4a5568'); body.addColorStop(1, '#2b3342');
  rr(ctx, CX - cw / 2, yr, cw, ch, 56); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, CX - cw / 2 + 28, yr + 86, cw - 56, 100, 34); ctx.fillStyle = '#0c1118'; ctx.fill();
  rr(ctx, CX - cw / 2 + 40, yr + 30, cw - 80, 40, 14); ctx.fillStyle = '#0c1118'; ctx.fill();
  // tail lights
  [-1, 1].forEach((s) => glow(ctx, RED, beepOn ? 36 : 14, () => { rr(ctx, CX + s * 88 - 30, yr + 4, 60, 14, 6); ctx.fillStyle = beepOn ? '#ff8f98' : RED; ctx.fill(); }));
  // stereo rig on the bumper
  ctx.fillStyle = '#10151d'; rr(ctx, CX - B - 40, yr - 10, 2 * B + 80, 34, 12); ctx.fill();
  ctx.strokeStyle = CYAN; ctx.lineWidth = 3; ctx.stroke();
  [-B, B].forEach((dx) => glow(ctx, CYAN, 18, () => { ctx.beginPath(); ctx.arc(CX + dx, yr + 7, 11, 0, 6.3); ctx.fillStyle = '#d7f8ff'; ctx.fill(); }));
  // sight rays to a wall feature
  ctx.strokeStyle = 'rgba(77,225,255,0.55)'; ctx.lineWidth = 3;
  [-B, B].forEach((dx) => { ctx.beginPath(); ctx.moveTo(CX + dx, yr); ctx.lineTo(CX - 80 + 0 * dx, WALL); ctx.stroke(); });
  ctx.restore();
  return yr;
}

function arcs(ctx, t, Z, yr, beepOn) {
  const lit = Z < 4 ? 3 : Z < 7 ? 2 : Z < 10 ? 1 : 0;
  const cols = [GREEN, YEL, RED];
  const c = Z < 4 ? RED : Z < 7 ? YEL : GREEN;
  for (let i = 0; i < 3; i++) {
    const on = i <= lit;
    ctx.save();
    ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.strokeStyle = on ? c : 'rgba(255,255,255,0.08)';
    ctx.globalAlpha = on ? (beepOn ? 1 : 0.55) : 1;
    if (on) { ctx.shadowColor = c; ctx.shadowBlur = beepOn ? 28 : 10; }
    ctx.beginPath(); ctx.arc(CX, yr + 30, 160 + i * 52, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke();
    ctx.restore();
  }
}

function errBand(ctx, Zlo, Zhi, alpha, colour = YEL) {
  const y0 = WALL + Zlo * PXM, y1 = WALL + Zhi * PXM;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour + '55';
  ctx.fillRect(CX - 330, y0, 660, Math.max(3, y1 - y0));
  ctx.fillStyle = colour; ctx.fillRect(CX - 330, y0 - 1.5, 660, 3); ctx.fillRect(CX - 330, y1 - 1.5, 660, 3);
  ctx.restore();
}

function ledBar(ctx, t, Z, beepOn) {
  const n = 16, sw = 50, gap = 7, x0 = CX - (n * (sw + gap) - gap) / 2, y = 868;
  const lit = Math.round(clamp(1 - (Z - 2.5) / 10.5) * n);
  for (let i = 0; i < n; i++) {
    const c = i < 7 ? GREEN : i < 12 ? YEL : RED;
    const on = i < lit;
    ctx.save();
    if (on) { ctx.shadowColor = c; ctx.shadowBlur = beepOn ? 22 : 8; }
    ctx.fillStyle = on ? c : 'rgba(255,255,255,0.07)';
    ctx.globalAlpha = on ? (beepOn ? 1 : 0.7) : 1;
    rr(ctx, x0 + i * (sw + gap), y, sw, 46, 8); ctx.fill();
    ctx.restore();
  }
}

// ── bottom panel (y 960–1200): changes every beat ───────────────────────────────

function panelFrame(ctx, title, col = GREEN, p = 1) {
  ctx.save(); ctx.globalAlpha = clamp(p);
  rr(ctx, 70, 965, W - 140, 235, 22); ctx.fillStyle = 'rgba(6,10,16,0.94)'; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, title, 100, 1004, { size: 26, color: col, spacing: 5 });
  ctx.restore();
}

function panelRig(ctx, env) {
  panelFrame(ctx, 'stereo rig · rectified', CYAN);
  const a = step(env.cue('rig', 'twelve'), 0.3), b = step(env.cue('rig', 'seven'), 0.3), c = step(env.cue('rig', 'divided'), 0.4);
  const y = 1128;
  text(ctx, 'Z', 130, y, { size: 96, weight: 800, family: 'display', color: INK });
  text(ctx, '=', 215, y - 8, { size: 80, weight: 700, family: 'display', color: 'rgba(255,255,255,0.6)' });
  text(ctx, 'f', 300, y - 24, { size: 84, weight: 800, family: 'display', color: YEL, alpha: b });
  text(ctx, '·', 345, y - 30, { size: 70, weight: 800, family: 'display', color: INK, alpha: c });
  text(ctx, 'B', 380, y - 24, { size: 84, weight: 800, family: 'display', color: CYAN, alpha: a });
  ctx.fillStyle = INK; ctx.globalAlpha = c; ctx.fillRect(285, y - 10, 190, 6); ctx.globalAlpha = 1;
  text(ctx, 'd', 365, y + 62, { size: 66, weight: 800, family: 'display', color: GREEN, alpha: c });
  text(ctx, 'f = 700 px', 590, 1075, { size: 42, weight: 700, family: 'mono', color: YEL, alpha: b });
  text(ctx, 'B = 0.12 m', 590, 1130, { size: 42, weight: 700, family: 'mono', color: CYAN, alpha: a });
  text(ctx, 'd = u_L - u_R', 590, 1182, { size: 36, weight: 600, family: 'mono', color: GREEN, alpha: c });
}

function panelNear(ctx, env) {
  panelFrame(ctx, 'worked example', GREEN);
  const a = step(env.cue('near', 'disparity'), 0.3), b = step(env.cue('near', 'eighty'), 0.3), c = step(env.cue('near', 'metres'), 0.4);
  text(ctx, 'd = 14 px', 110, 1078, { size: 46, weight: 800, family: 'mono', color: GREEN, alpha: a });
  text(ctx, '700 × 0.12 = 84', 110, 1132, { size: 46, weight: 800, family: 'mono', color: INK, alpha: b });
  text(ctx, '84 / 14', 110, 1184, { size: 46, weight: 800, family: 'mono', color: INK, alpha: b });
  ctx.save(); ctx.translate(800, 1110); ctx.scale(0.6 + 0.4 * easeOutBack(c), 0.6 + 0.4 * easeOutBack(c));
  glow(ctx, GREEN, 30, () => text(ctx, '6.0 m', 0, 0, { size: 110, weight: 800, family: 'mono', color: GREEN, align: 'center', baseline: 'middle', alpha: clamp(c * 2) }));
  ctx.restore();
}

function panelJitter(ctx, env) {
  panelFrame(ctx, 'one pixel of noise', YEL);
  const rowsd = [['d = 13', '6.46 m', 'thirteen', 1075], ['d = 14', '6.00 m', null, 1135], ['d = 15', '5.60 m', 'fifteen', 1195]];
  rowsd.forEach(([a, b, cw, y]) => {
    const k = cw ? step(env.cue('jitter', cw), 0.3) : 1;
    text(ctx, a, 120, y - 8, { size: 52, weight: 800, family: 'mono', color: cw ? YEL : 'rgba(255,255,255,0.55)', alpha: k });
    text(ctx, b, 420, y - 8, { size: 52, weight: 800, family: 'mono', color: cw ? INK : 'rgba(255,255,255,0.55)', alpha: k });
  });
  const w = step(env.cue('jitter', 'forty'), 0.4);
  text(ctx, '±0.43 m', 940, 1136, { size: 72, weight: 800, family: 'mono', color: YEL, align: 'right', alpha: w });
  label(ctx, '36 / 84', 940, 1182, { size: 28, color: 'rgba(255,255,255,0.7)', align: 'right', alpha: w, spacing: 2 });
}

function panelFar(ctx, env) {
  panelFrame(ctx, 'twelve metres out', RED);
  const a = step(env.cue('far', 'seven'), 0.3), b = step(env.cue('far', 'one'), 0.3) ; const c = step(env.cue('far', 'metres') , 0.3);
  const cc = easeOut(clamp(env.phase('far').local / 3 - 0.55));
  text(ctx, 'd = 7 px', 110, 1085, { size: 46, weight: 800, family: 'mono', color: GREEN, alpha: a });
  text(ctx, '84 / 7 = 12 m', 110, 1150, { size: 46, weight: 800, family: 'mono', color: INK, alpha: a });
  const k = step(env.cue('far', 'point'), 0.4);
  ctx.save(); ctx.translate(780, 1100); ctx.scale(0.7 + 0.3 * easeOutBack(clamp(k)), 0.7 + 0.3 * easeOutBack(clamp(k)));
  glow(ctx, RED, 30, () => text(ctx, '±1.71 m', 0, 0, { size: 88, weight: 800, family: 'mono', color: RED, align: 'center', baseline: 'middle', alpha: clamp(k * 2) }));
  ctx.restore();
  label(ctx, 'same 1 px · 144 / 84', 790, 1182, { size: 26, color: 'rgba(255,255,255,0.75)', align: 'center', alpha: clamp(k) , spacing: 2});
}

/** Z = fB/d plot with 1-px band, drawn in the bottom panel. */
function panelCurve(ctx, env, t, mode) {
  const col = mode === 'lock' ? YEL : CYAN;
  panelFrame(ctx, 'Z = fB / d', col);
  const px = 120, py = 1190, pw = 800, ph = 165;
  const dMin = 4.5, dMax = 20, zMax = 15;
  const X = (d) => px + ((d - dMin) / (dMax - dMin)) * pw;
  const Y = (z) => py - (z / zMax) * ph;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px, py - ph - 10); ctx.lineTo(px, py); ctx.lineTo(px + pw + 10, py); ctx.stroke();
  label(ctx, 'd (px)', px + pw - 30, py - 8, { size: 24, color: 'rgba(255,255,255,0.6)', spacing: 2 });
  label(ctx, 'Z', px + 14, py - ph - 4, { size: 24, color: 'rgba(255,255,255,0.6)', spacing: 2 });
  const grow = mode === 'curve' ? easeOut(clamp(env.phase('curve').local / 1.4)) : 1;
  ctx.save();
  ctx.beginPath(); ctx.rect(px, 1030, pw + 20, 200); ctx.clip();
  // 1-px band at the near (d=14) and far (d=7) points
  const bands = [[14, GREEN], [7, RED]];
  const bandP = mode === 'curve' ? step(env.cue('curve', 'flat'), 0.4) : 1;
  bands.forEach(([d, c], i) => {
    const lo = F * 0.12 / (d + 1), hi = F * 0.12 / (d - 1);
    ctx.globalAlpha = bandP * (i === 1 ? clamp(env.cue('curve', 'cliff') >= 0 || mode === 'lock' ? 1 : 0.0) : 1);
    ctx.fillStyle = c + '40'; ctx.fillRect(X(d - 1), Y(hi), X(d + 1) - X(d - 1), Y(lo) - Y(hi));
    ctx.fillStyle = c + 'aa'; ctx.fillRect(px - 2, Y(hi), 22, Y(lo) - Y(hi));
    ctx.fillStyle = c; ctx.fillRect(X(d - 1) - 1.5, Y(hi), 3, Y(lo) - Y(hi) + 0);
    ctx.globalAlpha = 1;
  });
  // curve
  ctx.beginPath();
  const nSteps = 70;
  for (let i = 0; i <= nSteps * grow; i++) {
    const d = dMin + (i / nSteps) * (dMax - dMin);
    const z = 84 / d;
    i ? ctx.lineTo(X(d), Y(z)) : ctx.moveTo(X(d), Y(z));
  }
  ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.shadowColor = col; ctx.shadowBlur = 16; ctx.stroke();
  ctx.restore();
  const eNear = clamp(env.cue(mode === 'lock' ? 'lock' : 'curve', mode === 'lock' ? 'near' : 'flat') / 0.4);
  text(ctx, '±0.43 m', X(14) + 80, Y(6) + 6, { size: 38, weight: 800, family: 'mono', color: GREEN, alpha: mode === 'lock' ? 1 : bandP });
  const farP = mode === 'lock' ? 1 : step(env.cue('curve', 'cliff'), 0.4);
  text(ctx, '±1.71 m', X(7) + 70, Y(12) - 8, { size: 38, weight: 800, family: 'mono', color: RED, alpha: farP });
  if (mode === 'curve') {
    const q = step(env.cue('curve', 'squared'), 0.4);
    text(ctx, 'ΔZ ≈ Z² / fB', 970, 1060, { size: 40, weight: 800, family: 'mono', color: YEL, align: 'right', alpha: q });
  }
}

function panelFix(ctx, env, B) {
  panelFrame(ctx, 'error ≈ Z² / (f · B)', YEL);
  const a = step(env.cue('fix', 'double'), 0.3), h = step(env.cue('fix', 'halves'), 0.5);
  const bw = 620, x = 110;
  const bars = [['B = 0.12 m', 1.71, 1, 1070, RED], ['B = 0.24 m', 0.86, h, 1150, GREEN]];
  bars.forEach(([name, v, k, y, c], i) => {
    label(ctx, name, x, y - 6, { size: 28, color: c, spacing: 3 });
    const w = (bw * v / 1.71) * (i ? easeOut(clamp(h)) * 0 + 1 : 1);
    const wid = i === 0 ? bw : lerp(bw, bw * 0.5, easeOut(clamp(h)));
    ctx.save(); ctx.globalAlpha = i === 0 ? 1 : clamp(a);
    rr(ctx, x, y, wid, 30, 10); ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.fill(); ctx.restore();
    text(ctx, i === 0 ? '1.71 m' : (h > 0.5 ? '0.86 m' : '1.71 m'), x + wid + 20, y + 28, { size: 40, weight: 800, family: 'mono', color: INK, alpha: i === 0 ? 1 : clamp(a) });
  });
}

function panelLock(ctx, env) {
  panelCurve(ctx, env, 0, 'lock');
}

export default defineVideo({
  id: 87,
  accent: 'emerald',
  posterBeat: 'far',
  backdrop: false,
  draw(ctx, t, env) {
    const Z = distance(env);
    const rate = lerp(1.2, 9, clamp(1 - (Z - 2.5) / 9.5));
    const beepOn = Math.sin(t * rate * Math.PI * 2) > 0.55;
    asphalt(ctx, t, Z);
    wall(ctx, t);
    // baseline widens in the fix beat
    const Bpx = env.reached('fix') ? lerp(46, 98, easeInOut(clamp(env.phase('fix').local / 1.2))) : 46;
    const baseB = env.key === 'lock' ? 98 : Bpx;
    // error band
    const k = env.key;
    if (k === 'jitter') errBand(ctx, 5.6, 6.46, step(env.cue('jitter', 'wiggle'), 0.3) || step(env.cue('jitter', 'forty'), 0.4));
    if (k === 'far') errBand(ctx, 10.29, 13.71, step(env.cue('far', 'point'), 0.4), RED);
    if (k === 'curve') errBand(ctx, 10.29, 13.71, 1, RED);
    if (k === 'fix') { const h = easeOut(clamp(env.cue('fix', 'halves') / 0.6)); const e = lerp(1.71, 0.86, h); errBand(ctx, 12 - e, 12 + e, 1, h > 0.4 ? GREEN : RED); }
    if (k === 'lock') { const e = Z * Z / (F * 0.24); errBand(ctx, Z - e, Z + e, 1, Z < 6 ? GREEN : YEL); }
    const yr = car(ctx, t, Z, baseB, beepOn, null);
    arcs(ctx, t, Z, yr, beepOn);
    // readout
    glow(ctx, GREEN, 18, () => text(ctx, `${Z.toFixed(1)} m`, 90, 350, { size: 84, weight: 800, family: 'mono', color: Z < 4 ? RED : Z < 7 ? YEL : GREEN }));
    label(ctx, `d = ${(F * 0.12 / Z).toFixed(1)} px`, 92, 400, { size: 32, color: 'rgba(255,255,255,0.75)', spacing: 2 });
    ledBar(ctx, t, Z, beepOn);
    ({ rig: () => panelRig(ctx, env), near: () => panelNear(ctx, env), jitter: () => panelJitter(ctx, env), far: () => panelFar(ctx, env), curve: () => panelCurve(ctx, env, t, 'curve'), fix: () => panelFix(ctx, env), lock: () => panelLock(ctx, env) }[k] || (() => {
      panelFrame(ctx, 'stereo parking sensor', GREEN);
      text(ctx, 'Z = ?', W / 2, 1125, { size: 120, weight: 800, family: 'mono', color: INK, align: 'center', alpha: 0.9 });
    }))();
    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
