// Q46 · "Don't punish the invisible" — format: x-ray (scan a frame pair layer by layer)
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  bigType, label, glass, glow, neonPath, particles, grain, vignette, transition, rr, text,
} from '../lib/kit.js';

const CX = W / 2;
const CY = '#7FE9FF', CYD = 'rgba(127,233,255,0.18)', ALERT = '#FF4F5E', OK = '#3DFFA2', AMB = NEON.amber;

// ---- the street scene (unit coords) ----------------------------------------------
const MAIL = { u0: 0.68, u1: 0.82, v0: 0.4, v1: 0.64 };
/**
 * look: 'color' | 'xray'. carU: left edge of the car (0..1). patch: draw a car-coloured smear over the mailbox.
 * focus/zoom: crop into the scene.
 */
function scene(ctx, x, y, w, h, { carU = 0.1, look = 'xray', focus = [0.5, 0.5], zoom = 1, patch = 0, mailbox = true, hideMail = false } = {}) {
  const X = (u) => x + ((u - focus[0]) * zoom + 0.5) * w;
  const Y = (v) => y + ((v - focus[1]) * zoom + 0.5) * h;
  const sw = (du) => du * w * zoom, sh = (dv) => dv * h * zoom;
  const col = look === 'color';
  ctx.save();
  rr(ctx, x, y, w, h, 18); ctx.clip();
  ctx.fillStyle = col ? '#3C5B7C' : '#020B12'; ctx.fillRect(x, y, w, h);
  if (col) { const g = ctx.createLinearGradient(0, y, 0, y + h * 0.6); g.addColorStop(0, '#6EA6DB'); g.addColorStop(1, '#BFD8EE'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h * 0.6); }
  // buildings
  [[0.02, 0.18, 0.2], [0.24, 0.12, 0.3], [0.5, 0.2, 0.16], [0.84, 0.1, 0.4]].forEach(([u, v, ww], i) => {
    ctx.fillStyle = col ? ['#7C6F87', '#8B7A6A', '#6A7F8E', '#85706A'][i] : 'rgba(127,233,255,0.07)';
    ctx.fillRect(X(u), Y(v), sw(ww > 0.3 ? 0.14 : ww * 0.62), sh(0.6 - v));
    ctx.strokeStyle = col ? 'rgba(0,0,0,0.0)' : 'rgba(127,233,255,0.55)'; ctx.lineWidth = 2; if (!col) ctx.strokeRect(X(u), Y(v), sw(ww > 0.3 ? 0.14 : ww * 0.62), sh(0.6 - v));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { ctx.fillStyle = col ? 'rgba(255,230,160,0.8)' : 'rgba(127,233,255,0.5)'; ctx.fillRect(X(u) + sw(0.02 + c * 0.04), Y(v) + sh(0.05 + r * 0.07), sw(0.02), sh(0.03)); }
  });
  // road + sidewalk
  ctx.fillStyle = col ? '#4A4F57' : 'rgba(127,233,255,0.10)'; ctx.fillRect(x, Y(0.64), w, sh(0.36) + h);
  ctx.fillStyle = col ? '#9A9AA3' : 'rgba(127,233,255,0.22)'; ctx.fillRect(x, Y(0.6), w, sh(0.04));
  ctx.strokeStyle = col ? '#E8D84A' : CY; ctx.lineWidth = Math.max(2, 5 * zoom); ctx.setLineDash([sh(0.08), sh(0.06)]);
  ctx.beginPath(); ctx.moveTo(x, Y(0.86)); ctx.lineTo(x + w, Y(0.86)); ctx.stroke(); ctx.setLineDash([]);
  // mailbox
  if (mailbox && !hideMail) {
    const mx = X(0.74);
    ctx.fillStyle = col ? '#6B4B2A' : 'rgba(127,233,255,0.6)'; ctx.fillRect(mx - sw(0.006), Y(0.5), sw(0.012), sh(0.1));
    rr(ctx, mx - sw(0.04), Y(0.43), sw(0.08), sh(0.075), sh(0.02));
    ctx.fillStyle = col ? '#2F6FE0' : 'rgba(127,233,255,0.85)'; ctx.fill();
    ctx.fillStyle = col ? '#E04A3A' : '#fff'; ctx.fillRect(mx + sw(0.03), Y(0.4), sw(0.01), sh(0.045));
  }
  // the car
  const cx = X(carU), cw = sw(0.32);
  const carCol = col ? '#E04A3A' : 'rgba(180,245,255,0.55)';
  const drawCar = (cx2, a = 1) => {
    ctx.save(); ctx.globalAlpha *= a;
    rr(ctx, cx2, Y(0.58), cw, sh(0.17), sh(0.05)); ctx.fillStyle = carCol; ctx.fill();
    rr(ctx, cx2 + cw * 0.22, Y(0.5), cw * 0.5, sh(0.1), sh(0.04)); ctx.fillStyle = col ? '#C23A2D' : 'rgba(180,245,255,0.75)'; ctx.fill();
    ctx.fillStyle = col ? '#CFE7F5' : 'rgba(2,11,18,0.9)'; ctx.fillRect(cx2 + cw * 0.27, Y(0.52), cw * 0.17, sh(0.06)); ctx.fillRect(cx2 + cw * 0.5, Y(0.52), cw * 0.17, sh(0.06));
    [0.2, 0.78].forEach((f) => { ctx.beginPath(); ctx.arc(cx2 + cw * f, Y(0.76), sh(0.04), 0, 7); ctx.fillStyle = col ? '#111' : '#02070B'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col ? '#999' : CY; ctx.stroke(); });
    ctx.restore();
  };
  drawCar(cx);
  if (patch > 0) { ctx.save(); ctx.globalAlpha = patch; rr(ctx, X(MAIL.u0), Y(MAIL.v0), sw(MAIL.u1 - MAIL.u0), sh(MAIL.v1 - MAIL.v0), 10); ctx.fillStyle = carCol; ctx.fill(); ctx.restore(); }
  ctx.restore();
  rr(ctx, x, y, w, h, 18); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(127,233,255,0.6)'; ctx.stroke();
}

/** HUD corner brackets around a panel. */
function brackets(ctx, x, y, w, h, c = CY, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.shadowColor = c; ctx.shadowBlur = 14;
  const L = 40;
  [[x - 12, y - 12, 1, 1], [x + w + 12, y - 12, -1, 1], [x - 12, y + h + 12, 1, -1], [x + w + 12, y + h + 12, -1, -1]].forEach(([px, py, sx, sy]) => { ctx.beginPath(); ctx.moveTo(px, py + sy * L); ctx.lineTo(px, py); ctx.lineTo(px + sx * L, py); ctx.stroke(); });
  ctx.restore();
}

/** heat / difference panel. kind: 'diff' (patch lit), 'mask', 'masked' */
function diffPanel(ctx, x, y, w, h, { kind = 'diff', k = 1, t = 0, hot = ALERT, bgGlow = 0 } = {}) {
  ctx.save(); rr(ctx, x, y, w, h, 18); ctx.clip();
  ctx.fillStyle = '#02080D'; ctx.fillRect(x, y, w, h);
  const R = rng(9);
  for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(127,233,255,${0.04 + 0.05 * R()})`; ctx.fillRect(x + R() * w, y + R() * h, 4 + R() * 12, 3); }
  const px = x + MAIL.u0 * w, py = y + MAIL.v0 * h, pw = (MAIL.u1 - MAIL.u0) * w, ph = (MAIL.v1 - MAIL.v0) * h;
  if (kind === 'diff') {
    const g = ctx.createRadialGradient(px + pw / 2, py + ph / 2, 4, px + pw / 2, py + ph / 2, pw * 1.4);
    g.addColorStop(0, hot); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = k * (0.85 + 0.15 * Math.sin(t * 9)); ctx.fillStyle = g; ctx.fillRect(px - pw, py - ph, pw * 3, ph * 3);
    ctx.fillStyle = hot; rr(ctx, px, py, pw, ph, 8); ctx.fill();
  }
  if (kind === 'mask') {
    ctx.fillStyle = 'rgba(127,233,255,0.55)'; ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
    ctx.globalAlpha = k; ctx.fillStyle = '#02080D'; rr(ctx, px, py, pw, ph, 8); ctx.fill();
    ctx.strokeStyle = ALERT; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); rr(ctx, px, py, pw, ph, 8); ctx.stroke();
  }
  if (kind === 'masked') {
    ctx.globalAlpha = k; ctx.fillStyle = 'rgba(61,255,162,0.22)'; ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  }
  if (bgGlow > 0) { ctx.globalAlpha = bgGlow * 0.5; ctx.fillStyle = OK; ctx.fillRect(x, y, w, h); }
  ctx.restore();
  rr(ctx, x, y, w, h, 18); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(127,233,255,0.6)'; ctx.stroke();
}

// ---- HUD chrome -------------------------------------------------------------------
const SLICE = { exterior: ['SURFACE', 0], frames: ['FRAME PAIR', 0], warp: ['PHOTOMETRIC', 1], background: ['BACKGROUND', 2], hidden: ['OCCLUSION', 3], 'false-alarm': ['LOSS MAP', 3], finding: ['FINDING', 4], mask: ['TREATMENT', 4], lock: ['CLEAR', 4] };
function hud(ctx, env, t) {
  const [nm, n] = SLICE[env.key] || ['', 0];
  label(ctx, 'RADIOLOGY', 72, 150, { size: 28, color: CY });
  label(ctx, `SLICE ${n}/4 · ${nm}`, W - 72, 150, { size: 28, color: n === 3 ? ALERT : CY, align: 'right' });
  ctx.save(); ctx.fillStyle = CY; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4); ctx.beginPath(); ctx.arc(72, 186, 7, 0, 7); ctx.fill(); ctx.restore();
  for (let i = 0; i < 4; i++) { rr(ctx, 100 + i * 46, 180, 36, 12, 6); ctx.fillStyle = i < n ? CY : 'rgba(127,233,255,0.18)'; ctx.fill(); }
}

function beam(ctx, y0, y1, p, c = CY, x = 60, w = 960) {
  const y = lerp(y0, y1, p);
  ctx.save();
  const g = ctx.createLinearGradient(0, y - 90, 0, y + 6);
  g.addColorStop(0, 'rgba(127,233,255,0)'); g.addColorStop(1, 'rgba(127,233,255,0.35)');
  ctx.fillStyle = g; ctx.fillRect(x, y - 90, w, 96);
  ctx.shadowColor = c; ctx.shadowBlur = 30; ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, 5);
  ctx.restore();
  return y;
}

// ---- stack layout ------------------------------------------------------------------
const PX = 90, PW = 600, PH = 290, YS = [240, 570, 900];
const sideLabel = (ctx, str, y, c = CY, a = 1, sub = '') => { text(ctx, str, 730, y + 140, { size: 48, weight: 800, family: 'display', color: c, alpha: a }); if (sub) text(ctx, sub, 730, y + 190, { size: 32, weight: 600, family: 'body', color: DARK.inkSoft, alpha: a }); };

function shotExterior(ctx, t, env) {
  const ph = env.phase('exterior');
  const x = 72, w = 936, y = 330, h = 600;
  const bp = easeInOut(clamp((ph.local - 0.3) / 1.6));
  scene(ctx, x, y, w, h, { carU: 0.1 + 0.05 * Math.sin(t), look: 'color' });
  // x-ray revealed above the beam
  const by = lerp(y, y + h, bp);
  ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 4, w + 8, by - y + 4); ctx.clip();
  scene(ctx, x, y, w, h, { carU: 0.1 + 0.05 * Math.sin(t), look: 'xray', mailbox: true });
  ctx.restore();
  if (bp > 0 && bp < 1) beam(ctx, y, y + h, bp, CY, x, w);
  brackets(ctx, x, y, w, h, CY, clamp(ph.local * 2));
  label(ctx, bp < 1 ? (bp > 0 ? 'SCANNING…' : 'SUBJECT · FRAME PAIR') : 'SCAN COMPLETE', CX, y + h + 80, { align: 'center', size: 34, color: CY });
}

function shotFrames(ctx, t, env) {
  const ph = env.phase('frames');
  const sx = 120, w = 840, h = 400;
  [[250, 0.08, 'I0'], [700, 0.56, 'I1']].forEach(([y, cu, nm], i) => {
    const k = easeOut(clamp((ph.local - i * 0.5) / 0.6));
    ctx.save(); ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 40);
    scene(ctx, sx, y, w, h, { carU: cu, look: 'xray' });
    brackets(ctx, sx, y, w, h);
    text(ctx, nm, sx + 24, y + 62, { size: 56, weight: 900, family: 'display', color: CY, shadow: { color: '#000', blur: 8 } });
    ctx.restore();
  });
  // car flow arrow from I0 car to I1 car
  const f = clamp(env.cue('frames', 'drives') / 0.8);
  if (f > 0) {
    const a = [sx + 0.24 * w, 250 + 0.68 * 400 - 0], b = [sx + 0.72 * w, 700 + 0.68 * 400];
    neonPath(ctx, [[sx + 0.24 * w, 250 + 0.66 * 400], [sx + 0.58 * w, 250 + 0.66 * 400 + 40], [sx + 0.72 * w, 700 + 0.5 * 400]], { colour: AMB, width: 6, p: f, blur: 14, dash: [14, 10] });
  }
}

function stack(ctx, env, t, o) {
  // I0, warped I1, difference
  const { warp = 0, diff = 0, hot = ALERT, bg = 0, show = 3, patch = 1 } = o;
  scene(ctx, PX, YS[0], PW, PH, { carU: 0.08, look: 'xray' }); brackets(ctx, PX, YS[0], PW, PH);
  sideLabel(ctx, 'I zero', YS[0], CY, 1, 'reference');
  if (warp > 0) {
    ctx.save(); ctx.globalAlpha = clamp(warp * 1.5);
    scene(ctx, PX, YS[1], PW, PH, { carU: 0.08, look: 'xray', patch: patch * clamp(warp) }); brackets(ctx, PX, YS[1], PW, PH);
    sideLabel(ctx, 'I one, warped', YS[1], CY, 1, 'by forward flow');
    ctx.restore();
    // warp arrow
    ctx.save(); ctx.globalAlpha = warp; ctx.strokeStyle = AMB; ctx.lineWidth = 6; ctx.shadowColor = AMB; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(PX + PW + 24, YS[1] + 30); ctx.bezierCurveTo(PX + PW + 90, YS[1] - 20, PX + PW + 90, YS[0] + PH - 20, PX + PW + 24, YS[0] + PH - 30); ctx.stroke(); ctx.restore();
  }
  if (diff > 0) {
    ctx.save(); ctx.globalAlpha = clamp(diff * 1.5);
    diffPanel(ctx, PX, YS[2], PW, PH, { kind: 'diff', k: diff * (o.patchHot ?? 1), t, hot, bgGlow: bg }); brackets(ctx, PX, YS[2], PW, PH, hot);
    sideLabel(ctx, 'difference', YS[2], hot, 1, o.diffSub || 'photometric error');
    ctx.restore();
  }
}

function shotWarp(ctx, t, env) {
  const ph = env.phase('warp');
  const w = clamp(env.cue('warp', 'warp') / 0.8), d = clamp(env.cue('warp', 'difference') / 0.8);
  // hold the patch out here: the first pass shows only the idealised lined-up warp
  stack(ctx, env, t, { warp: w, diff: d, patch: 0, patchHot: 0, diffSub: 'near nothing' });
  const sc = clamp((ph.local - 0.2) / 1.6);
}

function shotBackground(ctx, t, env) {
  const ph = env.phase('background');
  stack(ctx, env, t, { warp: 1, diff: 1, patch: 0, patchHot: 0, bg: 0.18 * clamp(ph.local / 0.6), diffSub: 'error ≈ 0' });
  const by = beam(ctx, 570, 1190, clamp(ph.local / 2.2), OK, 60, 960);
  const k = clamp(env.cue('background', 'Almost') / 0.5);
  label(ctx, 'static background · lines up', 730, 1100, { size: 30, color: OK, alpha: clamp(ph.local / 0.8) });
}

function shotHidden(ctx, t, env) {
  const ph = env.phase('hidden');
  const z = easeInOut(clamp(ph.local / 1.0));
  const w = 840, h = 400, x = 120;
  // zoom crop into the mailbox in both frames
  [[250, 0.08, 'I0'], [700, 0.56, 'I1']].forEach(([y, cu, nm], i) => {
    scene(ctx, x, y, w, h, { carU: cu, look: 'xray', focus: [lerp(0.5, 0.74, z), lerp(0.5, 0.55, z)], zoom: lerp(1, 2.2, z) });
    brackets(ctx, x, y, w, h);
    text(ctx, nm, x + 24, y + 62, { size: 56, weight: 900, family: 'display', color: CY });
  });
  // target ring on the mailbox location in both frames
  const ring = clamp(env.cue('hidden', 'mailbox') / 0.5);
  if (ring > 0 && z > 0.8) {
    [[250, OK, 'visible'], [700, ALERT, 'hidden']].forEach(([y, c, msg]) => {
      const cx = x + w / 2, cy = y + h * 0.5 - 0.02 * 0;
      ctx.save(); ctx.globalAlpha = ring; ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.setLineDash([16, 10]);
      ctx.beginPath(); ctx.arc(cx, cy - 20, 96 + 6 * Math.sin(t * 6), 0, 7); ctx.stroke(); ctx.restore();
      label(ctx, msg.toUpperCase(), x + w - 24, y + 62, { align: 'right', size: 36, color: c, alpha: ring });
    });
  }
  const q = clamp(env.cue('hidden', 'match') / 0.4);
  if (q > 0) text(ctx, 'NO MATCH', CX, 665, { size: 64, weight: 900, family: 'display', color: ALERT, align: 'center', alpha: q * (0.7 + 0.3 * Math.sin(t * 10)) });
}

function shotFalse(ctx, t, env) {
  const ph = env.phase('false-alarm');
  const lit = clamp(env.cue('false-alarm', 'lights') / 0.4 + 0.1);
  stack(ctx, env, t, { warp: 1, diff: 1, patch: 1, patchHot: lit, diffSub: 'LOSS ▲' });
  // alarm flash
  if (lit > 0.2) { ctx.save(); ctx.globalAlpha = 0.07 * (1 + Math.sin(t * 14)); ctx.fillStyle = ALERT; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  const q = clamp(env.cue('false-alarm', 'wrong') / 0.4);
  if (q > 0) { glass(ctx, 690, 1010, 330, 190, { accent: null, alpha: q }); text(ctx, 'flow is', 855, 1060, { size: 44, weight: 800, family: 'display', color: OK, align: 'center', alpha: q }); text(ctx, 'fine', 855, 1118, { size: 64, weight: 900, family: 'display', color: OK, align: 'center', alpha: q }); text(ctx, 'but no answer', 855, 1165, { size: 34, weight: 700, family: 'body', color: DARK.inkSoft, align: 'center', alpha: q }); }
}

function shotFinding(ctx, t, env) {
  const ph = env.phase('finding');
  const k = easeOutBack(clamp(ph.local / 0.6));
  // big mailbox thumbnail with pulsing ring
  scene(ctx, 160, 260, 760, 440, { carU: 0.08, look: 'xray', focus: [0.74, 0.55], zoom: 2.4 });
  brackets(ctx, 160, 260, 760, 440, ALERT);
  ctx.save(); ctx.strokeStyle = ALERT; ctx.lineWidth = 7; ctx.shadowColor = ALERT; ctx.shadowBlur = 24; ctx.beginPath(); ctx.arc(540, 450, 110 + 8 * Math.sin(t * 5), 0, 7); ctx.stroke(); ctx.restore();
  // report card
  ctx.save(); ctx.translate(CX, 880); ctx.scale(k, k);
  glass(ctx, -440, -110, 880, 250, { accent: 'rose', rim: 0.9 });
  label(ctx, 'FINDING', -400, -52, { size: 28, color: ALERT });
  bigType(ctx, 'OCCLUSION', 0, 52, { size: 110, p: clamp(ph.local / 0.9), color: DARK.ink, glowColor: ALERT, glowBlur: 24 });
  ctx.restore();
  const s = clamp(env.cue('finding', 'valid') / 0.5);
  text(ctx, 'hidden in the other frame · no valid match', CX, 1090, { size: 36, weight: 700, family: 'body', color: DARK.inkSoft, align: 'center', alpha: s });
}

function shotMask(ctx, t, env) {
  const ph = env.phase('mask');
  const m = clamp(env.cue('mask', 'mask') / 0.7);
  diffPanel(ctx, PX, YS[0], PW, PH, { kind: 'diff', k: 1, t, hot: ALERT }); brackets(ctx, PX, YS[0], PW, PH, ALERT);
  sideLabel(ctx, 'raw error', YS[0], ALERT, 1, 'false alarm');
  ctx.save(); ctx.globalAlpha = m;
  diffPanel(ctx, PX, YS[1], PW, PH, { kind: 'mask', k: 1, t }); brackets(ctx, PX, YS[1], PW, PH);
  sideLabel(ctx, 'valid mask', YS[1], CY, 1, 'occluded = 0');
  ctx.restore();
  const d = clamp(env.cue('mask', 'Drop') / 0.7);
  ctx.save(); ctx.globalAlpha = d;
  diffPanel(ctx, PX, YS[2], PW, PH, { kind: 'masked', k: 1, t }); brackets(ctx, PX, YS[2], PW, PH, OK);
  sideLabel(ctx, 'masked loss', YS[2], OK, 1, 'no false error');
  ctx.restore();
  if (d > 0) { ctx.save(); ctx.globalAlpha = d; ctx.fillStyle = OK; ctx.font = '800 48px sans-serif'; text(ctx, '×', PX + PW + 36, YS[1] + PH + 40, { size: 60, weight: 800, color: AMB, align: 'center' }); ctx.restore(); }
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const s = 760, x = CX - s / 2;
  ctx.save(); ctx.globalAlpha = 0.5; scene(ctx, x, 260, s, 380, { carU: 0.08, look: 'xray', focus: [0.74, 0.5], zoom: 1.6 }); ctx.restore();
  brackets(ctx, x, 260, s, 380, OK);
  label(ctx, 'STATUS · CLEAR', CX, 700, { align: 'center', size: 32, color: OK });
  bigType(ctx, 'DON\'T PUNISH', CX, 840, { size: 120, p: clamp(ph.local / 0.7), glowColor: CY, glowBlur: 24 });
  bigType(ctx, 'THE INVISIBLE.', CX, 990, { size: 120, p: clamp((ph.local - 0.4) / 0.8), color: CY, glowColor: CY, glowBlur: 28 });
}

const SHOTS = { exterior: shotExterior, frames: shotFrames, warp: shotWarp, background: shotBackground, hidden: shotHidden, 'false-alarm': shotFalse, finding: shotFinding, mask: shotMask, lock: shotLock };

export default defineVideo({
  id: 46,
  accent: 'sky',
  backdrop: false,
  draw(ctx, t, env) {
    ctx.fillStyle = '#01060A'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(CX, 640, 40, CX, 640, 1000); g.addColorStop(0, 'rgba(127,233,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // faint scan lines
    ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = CY; for (let y = (t * 20) % 8; y < H; y += 8) ctx.fillRect(0, y, W, 1); ctx.restore();
    particles(ctx, t, { n: 18, colour: CY, alpha: 0.15, speed: 8, size: 2 });
    hud(ctx, env, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.2) * 0.5, { kind: 'flash', colour: '#7FE9FF' });
    vignette(ctx, 0.7);
    grain(ctx, t, 0.05);
  },
});
