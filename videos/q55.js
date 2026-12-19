// Q55 · "One Guard, Nine Screens" — cctv-wall. Nine live-ish camera feeds, a suspect with a cap, and a payroll counter.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, rng, grain, vignette } from '../lib/kit.js';

const MONO = '"Courier New", Menlo, Consolas, monospace';
const SANS = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const CY = '#6ef2d6';
const GREEN = '#3bff7a';
const RED = '#ff4a4a';
const MW = 296, MH = 250, GAP = 24, MX = 72, MY = 340;
const mx = (i) => MX + (i % 3) * (MW + GAP);
const my = (i) => MY + Math.floor(i / 3) * (MH + GAP);

// where the suspect is in each feed (normalised), and which feeds he is in
const SPOT = { 1: [0.28, 0.62], 4: [0.64, 0.5], 6: [0.45, 0.7] };
const hash = (i, k) => { const r = rng(i * 17 + k); return r(); };

function target(ctx, x, y, s, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.fillStyle = '#cfeee6'; ctx.beginPath(); ctx.arc(x, y - s * 0.25, s * 0.2, 0, 7); ctx.fill();
  ctx.fillRect(x - s * 0.22, y - s * 0.02, s * 0.44, s * 0.5);
  ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(x - s * 0.26, y - s * 0.34); ctx.lineTo(x + s * 0.26, y - s * 0.34); ctx.lineTo(x + s * 0.12, y - s * 0.6); ctx.lineTo(x - s * 0.12, y - s * 0.6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function bystander(ctx, x, y, s, shade) {
  ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(x, y - s * 0.25, s * 0.18, 0, 7); ctx.fill();
  ctx.fillRect(x - s * 0.2, y - s * 0.04, s * 0.4, s * 0.46);
}

function feed(ctx, i, t, o) {
  const x = mx(i), y = my(i);
  ctx.save();
  rr(ctx, x - 8, y - 8, MW + 16, MH + 16, 14); ctx.fillStyle = '#081414'; ctx.fill();
  ctx.beginPath(); ctx.rect(x, y, MW, MH); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + MH);
  g.addColorStop(0, '#0b2c2b'); g.addColorStop(1, '#134642');
  ctx.fillStyle = g; ctx.fillRect(x, y, MW, MH);
  // room: floor line, door/window by hash
  ctx.fillStyle = 'rgba(110,242,214,0.10)'; ctx.fillRect(x, y + MH * 0.72, MW, MH * 0.28);
  const wx = x + 20 + hash(i, 1) * 160;
  ctx.fillStyle = 'rgba(110,242,214,0.14)'; ctx.fillRect(wx, y + 28, 70 + hash(i, 2) * 40, 80 + hash(i, 3) * 50);
  ctx.strokeStyle = 'rgba(110,242,214,0.25)'; ctx.lineWidth = 3; ctx.strokeRect(wx, y + 28, 70 + hash(i, 2) * 40, 80 + hash(i, 3) * 50);
  // bystanders drifting
  for (let k = 0; k < 2; k++) {
    const bx = x + MW * (0.15 + 0.7 * ((hash(i, 10 + k) + t * (0.02 + 0.015 * k) * (k ? 1 : -1) + 1) % 1));
    bystander(ctx, bx, y + MH * 0.72, 110 + k * 20, 'rgba(160,210,200,0.55)');
  }
  // the suspect
  const sp = o.spots[i];
  if (sp) target(ctx, x + sp[0] * MW, y + sp[1] * MH, 120, o.suspectAlpha);
  // scanlines + flicker
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let yy = y + 2; yy < y + MH; yy += 6) { ctx.moveTo(x, yy); ctx.lineTo(x + MW, yy); }
  ctx.stroke();
  const rf = rng(Math.floor(t * 10) * 9 + i);
  ctx.fillStyle = 'rgba(180,255,240,0.07)'; ctx.fillRect(x, y + rf() * MH, MW, 4 + rf() * 8);
  // static burst
  if (o.burst[i] > 0) {
    const rs = rng(Math.floor(t * 30) + i * 5);
    for (let n = 0; n < 60; n++) { ctx.fillStyle = `rgba(220,255,250,${0.15 + rs() * 0.5 * o.burst[i]})`; ctx.fillRect(x + rs() * MW, y + rs() * MH, 20 + rs() * 60, 3); }
  }
  // HUD text
  text(ctx, `CAM ${String(i + 1).padStart(2, '0')}`, x + 12, y + 36, { size: 28, family: MONO, weight: 800, color: CY });
  if (Math.floor(t * 1.6 + i) % 2 === 0) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x + MW - 26, y + 26, 9, 0, 7); ctx.fill(); }
  text(ctx, `03:14:${String(Math.floor(t + i * 3) % 60).padStart(2, '0')}`, x + MW - 12, y + MH - 12, { size: 26, family: MONO, weight: 700, color: CY, align: 'right' });
  ctx.restore();
  // monitor highlight frame
  if (o.frame[i] > 0) {
    ctx.save(); ctx.strokeStyle = CY; ctx.lineWidth = 8; ctx.shadowColor = CY; ctx.shadowBlur = 24 * o.frame[i]; ctx.globalAlpha = o.frame[i];
    ctx.strokeRect(x - 6, y - 6, MW + 12, MH + 12); ctx.restore();
  }
  // bounding box
  const bb = o.box[i];
  if (bb && bb.a > 0 && sp) {
    const bx = x + sp[0] * MW, by = y + sp[1] * MH;
    ctx.save(); ctx.globalAlpha = bb.a; ctx.strokeStyle = GREEN; ctx.lineWidth = 6; ctx.shadowColor = GREEN; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.rect(bx - 62, by - 105, 124, 165); ctx.clip();
    ctx.restore();
    ctx.save(); ctx.globalAlpha = bb.a; ctx.strokeStyle = GREEN; ctx.lineWidth = 6; ctx.shadowColor = GREEN; ctx.shadowBlur = 18;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, MW, MH); ctx.clip();
    ctx.strokeRect(bx - 62, by - 105, 124, 165);
    text(ctx, 'MATCH', bx - 62, by - 112, { size: 28, family: MONO, weight: 800, color: GREEN });
    ctx.restore(); ctx.restore();
  }
}

function guardIcon(ctx, x, y, s, colour) {
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y - s * 0.2, s * 0.22, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - s * 0.34, y + s * 0.4); ctx.quadraticCurveTo(x, y - s * 0.1, x + s * 0.34, y + s * 0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#04100f'; ctx.fillRect(x - s * 0.22, y - s * 0.34, s * 0.44, s * 0.08);
}

function hud(ctx, t, env, payroll, caption) {
  ctx.fillStyle = '#071312'; ctx.fillRect(0, 96, W, 220);
  ctx.strokeStyle = 'rgba(110,242,214,0.3)'; ctx.lineWidth = 3; ctx.strokeRect(40, 112, W - 80, 190);
  text(ctx, 'GUARDS ON PAYROLL', 70, 164, { size: 34, family: MONO, weight: 800, color: CY });
  text(ctx, String(payroll), 70, 276, { size: 130, family: MONO, weight: 800, color: payroll > 1 ? RED : GREEN });
  const k = payroll > 1 ? payroll : 1;
  for (let n = 0; n < k; n++) guardIcon(ctx, 310 + n * 54, 250, 64, payroll > 1 ? `hsl(${n * 40},70%,62%)` : GREEN);
  // suspect photo
  ctx.fillStyle = '#0d2a28'; ctx.fillRect(W - 270, 128, 200, 160);
  ctx.strokeStyle = CY; ctx.lineWidth = 4; ctx.strokeRect(W - 270, 128, 200, 160);
  target(ctx, W - 170, 262, 190);
  text(ctx, 'WANTED', W - 170, 164, { size: 30, family: MONO, weight: 800, color: CY, align: 'center' });
}

export default defineVideo({
  id: 55,
  backdrop: false,
  draw(ctx, t, env) {
    ctx.fillStyle = '#04100f'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, 700, 100, W / 2, 700, 900);
    g.addColorStop(0, 'rgba(40,160,150,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const key = env.key;
    const ph = env.phase(key);
    const l = ph.local;
    const o = { spots: {}, box: {}, frame: Array(9).fill(0), burst: Array(9).fill(0), suspectAlpha: 1 };
    let payroll = 9;
    let note = '';
    if (key === 'hook') {
      payroll = 0; o.suspectAlpha = 0;
      if (l > 1.2) { payroll = 9; }
    }
    if (key === 'hire') {
      payroll = Math.min(9, Math.floor(l * 2.2) + 1);
      // each guard appears on its own monitor with own colour
    }
    if (key === 'one') payroll = Math.max(1, 9 - Math.floor(l * 5));
    if (key === 'scan' || key === 'shift' || key === 'lock' || key === 'one') { if (key !== 'one') payroll = 1; }
    if (key === 'scan') {
      const hop = 0.5;
      const idx = Math.min(8, Math.floor(Math.max(0, l - 0.3) / hop));
      const fr = ((Math.max(0, l - 0.3)) % hop) / hop;
      for (let i = 0; i < 9; i++) {
        if (i <= idx && l > 0.3) {
          if (SPOT[i]) { o.spots[i] = SPOT[i]; o.box[i] = { a: i < idx || fr > 0.35 ? 1 : 0 }; }
        }
        if (i === idx && l > 0.3) { o.frame[i] = 1; o.burst[i] = fr < 0.2 ? 1 - fr / 0.2 : 0; }
      }
    }
    if (key === 'shift' || key === 'lock') {
      const m = key === 'shift' ? easeInOut(clamp(l / 2.2)) : 1;
      for (const k of [1, 4, 6]) {
        const s0 = SPOT[k];
        o.spots[k] = [lerp(s0[0], 0.5 + (1 - s0[0]) * 0.0 + (k === 1 ? 0.22 : k === 4 ? -0.3 : 0.28), m), s0[1]];
        o.box[k] = { a: 1 };
      }
      // all nine feeds show the suspect in 'shift' to make equivariance visible
      if (key === 'shift') for (let i = 0; i < 9; i++) if (!SPOT[i]) { o.spots[i] = null; }
    }
    if (key === 'hire') {
      for (let i = 0; i < 9; i++) o.frame[i] = i < payroll ? 0.6 : 0;
    }
    if (key === 'one') for (let i = 0; i < 9; i++) o.frame[i] = 0;
    for (let i = 0; i < 9; i++) feed(ctx, i, t, o);
    // guard badges on monitors
    if (key === 'hire') {
      for (let i = 0; i < payroll; i++) {
        const k = easeOutBack(clamp((l - i / 2.2) / 0.3));
        ctx.save(); ctx.translate(mx(i) + MW / 2, my(i) + MH * 0.55); ctx.scale(k, k);
        guardIcon(ctx, 0, 0, 120, `hsl(${i * 40},70%,62%)`);
        ctx.restore();
      }
    }
    if (key === 'scan' || key === 'shift' || key === 'lock') {
      // roaming guard badge in the HUD already; add label strip
    }
    hud(ctx, t, env, payroll, '');
    // lower label strip under the wall
    let lab = '';
    if (key === 'hook') lab = '9 FEEDS \u00b7 1 SUSPECT';
    if (key === 'hire') lab = 'FULLY CONNECTED \u00b7 9 SEPARATE GUARDS';
    if (key === 'one') lab = 'CONV \u00b7 1 SHARED GUARD';
    if (key === 'scan') lab = 'SAME WEIGHTS, EVERY FEED';
    if (key === 'shift') lab = 'SUSPECT MOVES, BOX MOVES';
    if (key === 'lock') lab = '9 + 1 = 10 PARAMS \u00b7 9 POSITIONS';
    const ly = MY + 3 * (MH + GAP) + 14;
    ctx.fillStyle = key === 'hire' ? 'rgba(255,74,74,0.16)' : 'rgba(59,255,122,0.14)';
    rr(ctx, 72, ly, W - 144, 66, 12); ctx.fill();
    text(ctx, lab, W / 2, ly + 46, { size: 38, family: MONO, weight: 800, color: key === 'hire' ? RED : (key === 'hook' ? CY : GREEN), align: 'center' });
    // top chrome static
    vignette(ctx, 0.6);
    grain(ctx, t, 0.07);
  },
});
