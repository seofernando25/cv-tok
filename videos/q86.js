// Q86 · "Essential vs Fundamental" — format: top-trumps. Holographic foil trading cards, electric blue vs magenta.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, glow, vignette, grain, camera,
} from '../lib/kit.js';

const BLUE = '#2f7bff';
const MAG = '#ff2fb4';
const CY = '#6ff3ff';
const CW = 440, CH = 640;
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;

/** K with subscript and superscript, drawn by hand so no special glyphs are needed. */
function kTerm(ctx, x, y, sub, sup, size, colour) {
  const w = text(ctx, 'K', x, y, { size, weight: 800, family: 'display', color: colour });
  text(ctx, sub, x + w + 2, y + size * 0.1, { size: size * 0.5, weight: 800, family: 'display', color: colour });
  if (sup) text(ctx, sup, x + w + 2, y - size * 0.48, { size: size * 0.46, weight: 800, family: 'display', color: colour });
}

function backdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#07061a'); g.addColorStop(0.5, '#0b0a24'); g.addColorStop(1, '#05030f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // arena spotlight fans
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  [[W * 0.2, BLUE], [W * 0.8, MAG]].forEach(([x, c], k) => {
    for (let i = 0; i < 5; i++) {
      const a = (k ? 1 : -1) * (0.18 + i * 0.09) + Math.sin(t * 0.5 + i + k) * 0.03;
      ctx.save();
      ctx.translate(x, -60);
      ctx.rotate(a);
      const f = ctx.createLinearGradient(0, 0, 0, 1500);
      f.addColorStop(0, c + '30'); f.addColorStop(1, c + '00');
      ctx.fillStyle = f;
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(150, 1500); ctx.lineTo(-150, 1500); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  });
  // hex confetti dust
  const r = rng(11);
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = ((r() * H + t * (10 + r() * 22)) % (H + 80)) - 40, s = 3 + r() * 5;
    ctx.fillStyle = hsl(r() > 0.5 ? 215 : 320, 100, 70, 0.28);
    ctx.fillRect(x, y, s, s);
  }
  ctx.restore();
  // cut-corner floor lines
  ctx.strokeStyle = 'rgba(120,140,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(0, 1100 + i * 60); ctx.lineTo(W, 1100 + i * 60 - 120); ctx.stroke(); }
}

function rows(side) {
  return side === 'E'
    ? [{ k: 'dof', name: 'DEGREES OF FREEDOM', val: '5', n: 5, of: 9 }, { k: 'input', name: 'INPUT', val: 'NORMALISED', n: 0 }, { k: 'rank', name: 'RANK', val: '2', n: 2, of: 3 }]
    : [{ k: 'dof', name: 'DEGREES OF FREEDOM', val: '7', n: 7, of: 9 }, { k: 'input', name: 'INPUT', val: 'RAW PIXELS', n: 0 }, { k: 'rank', name: 'RANK', val: '2', n: 2, of: 3 }];
}

/** One trading card, drawn in its own local space centred on (0,0). */
function drawCard(ctx, t, side, env, flip) {
  const col = side === 'E' ? BLUE : MAG;
  const hue = side === 'E' ? 215 : 320;
  const x0 = -CW / 2, y0 = -CH / 2;
  const sx = Math.cos(flip * Math.PI);
  ctx.save();
  ctx.scale(Math.max(0.02, Math.abs(sx)), 1);
  const back = flip > 0.5;
  // foil border
  const bg = ctx.createLinearGradient(x0, y0, -x0, -y0);
  for (let i = 0; i <= 6; i++) bg.addColorStop(i / 6, hsl(hue + 60 * Math.sin(t * 1.4 + i), 100, 62));
  glow(ctx, col, 36, () => { rr(ctx, x0 - 10, y0 - 10, CW + 20, CH + 20, 38); ctx.fillStyle = bg; ctx.fill(); });
  rr(ctx, x0, y0, CW, CH, 30);
  const body = ctx.createLinearGradient(0, y0, 0, -y0);
  body.addColorStop(0, '#13123a'); body.addColorStop(1, '#07061c');
  ctx.fillStyle = body; ctx.fill();
  ctx.save();
  rr(ctx, x0, y0, CW, CH, 30); ctx.clip();
  if (back) {
    // card back: repeating pattern
    ctx.scale(-1, 1);
    for (let i = -8; i < 12; i++) {
      ctx.strokeStyle = hsl(hue + i * 8, 100, 60, 0.35); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x0 + i * 60, y0); ctx.lineTo(x0 + i * 60 + 340, -y0); ctx.stroke();
    }
    text(ctx, '?', 0, 60, { size: 360, weight: 800, family: 'display', color: hsl(hue, 100, 75, 0.9), align: 'center' });
    ctx.restore(); ctx.restore();
    return;
  }
  // art window with holographic sheen
  const ay = y0 + 24;
  rr(ctx, x0 + 24, ay, CW - 48, 190, 20);
  const art = ctx.createLinearGradient(x0, ay, -x0, ay + 190);
  art.addColorStop(0, hsl(hue, 90, 22)); art.addColorStop(1, hsl(hue + 50, 90, 12));
  ctx.fillStyle = art; ctx.fill();
  ctx.save(); rr(ctx, x0 + 24, ay, CW - 48, 190, 20); ctx.clip();
  const sheenX = ((t * 160) % (CW + 400)) - 200 + x0;
  const sh = ctx.createLinearGradient(sheenX, ay, sheenX + 120, ay + 190);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.42)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh; ctx.fillRect(x0, ay, CW, 190);
  // art: epipolar lines fan (F) or normalised plane (E)
  ctx.strokeStyle = hsl(hue, 100, 72, 0.7); ctx.lineWidth = 3;
  if (side === 'F') {
    for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(150, ay + 95); ctx.lineTo(-210, ay + 95 + i * 34); ctx.stroke(); }
    ctx.fillStyle = CY; ctx.beginPath(); ctx.arc(150, ay + 95, 9, 0, 6.3); ctx.fill();
  } else {
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(-210, ay + 95 + i * 26); ctx.lineTo(210, ay + 95 + i * 26); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * 58, ay); ctx.lineTo(i * 58, ay + 190); ctx.stroke(); }
    ctx.strokeStyle = CY; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, ay + 95, 52, 0, 6.3); ctx.stroke();
  }
  ctx.restore();
  text(ctx, side === 'E' ? 'ESSENTIAL' : 'FUNDAMENTAL', 0, ay + 262, { size: side === 'E' ? 52 : 46, weight: 800, family: 'display', color: '#fff', align: 'center', letterSpacing: 1 });
  text(ctx, side === 'E' ? 'E' : 'F', x0 + 44, ay + 150, { size: 120, weight: 800, family: 'display', color: 'rgba(255,255,255,0.9)', alpha: 0.9 });
  // stat rows
  rows(side).forEach((rw, i) => {
    const y = ay + 300 + i * 100;
    const rp = env.reached(rw.k) ? easeOut(clamp(env.phase(rw.k).local / 0.7)) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(ctx, x0 + 24, y - 12, CW - 48, 84, 14); ctx.fill();
    label(ctx, rw.name, x0 + 40, y + 12, { size: 22, color: 'rgba(255,255,255,0.7)', spacing: 2 });
    if (rp > 0) {
      if (rw.n) {
        const bw = 190;
        rr(ctx, x0 + 40, y + 28, bw, 22, 11); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
        rr(ctx, x0 + 40, y + 28, Math.max(12, bw * (rw.n / rw.of) * rp), 22, 11); ctx.fillStyle = col; ctx.fill();
        text(ctx, rw.val, x0 + CW - 44, y + 56, { size: 64, weight: 800, family: 'display', color: '#fff', align: 'right', alpha: rp });
      } else {
        text(ctx, rw.val, x0 + 40, y + 56, { size: 36, weight: 800, family: 'display', color: CY, alpha: rp, letterSpacing: 1 });
      }
    }
  });
  ctx.restore();
  ctx.restore();
}

const ROUND = { intro: 0, dof: 1, input: 2, rank: 3, sandwich: 4, lock: 4 };
const VERDICT = {
  dof: ['ROUND 1', 'F WINS +2 FREEDOM', MAG],
  input: ['ROUND 2', 'DIFFERENT DIET', CY],
  rank: ['ROUND 3', 'TIE · BOTH RANK 2', '#ffd23d'],
  sandwich: ['FINAL ROUND', 'SAME CARD', '#ffffff'],
  lock: ['FINAL ROUND', 'SAME CARD', '#ffffff'],
};

function refPanel(ctx, t, env) {
  const v = VERDICT[env.key];
  if (!v) return;
  const p = easeOut(clamp(env.phase(env.key).local / 0.5));
  const y = (env.key === 'sandwich' || env.key === 'lock' ? 985 : 940) + (1 - p) * 60;
  ctx.save();
  ctx.globalAlpha = p;
  rr(ctx, 90, y, W - 180, 190, 28);
  ctx.fillStyle = 'rgba(8,6,28,0.9)'; ctx.fill();
  ctx.save(); rr(ctx, 90, y, W - 180, 190, 28); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = -4; i < 20; i++) { ctx.beginPath(); ctx.moveTo(90 + i * 60 + 80, y); ctx.lineTo(90 + i * 60 + 130, y); ctx.lineTo(90 + i * 60 + 50, y + 190); ctx.lineTo(90 + i * 60, y + 190); ctx.fill(); }
  ctx.restore();
  rr(ctx, 90, y, W - 180, 190, 28); ctx.strokeStyle = v[2]; ctx.lineWidth = 4; ctx.stroke();
  label(ctx, v[0], W / 2, y + 62, { align: 'center', color: v[2], size: 32, spacing: 8 });
  glow(ctx, v[2], 20, () => text(ctx, v[1], W / 2, y + 140, { size: 66, weight: 800, family: 'display', color: '#fff', align: 'center' }));
  ctx.restore();
}

function hud(ctx, env) {
  const r = ROUND[env.key] ?? 0;
  label(ctx, 'ESSENTIAL  vs  FUNDAMENTAL', W / 2, 150, { align: 'center', color: 'rgba(255,255,255,0.75)', size: 30, spacing: 6 });
  for (let i = 0; i < 4; i++) {
    const on = i < r;
    glow(ctx, on ? MAG : BLUE, on ? 16 : 0, () => { ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 60, 196, 16, 0, 6.3); ctx.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.15)'; ctx.fill(); });
  }
}

function sandwich(ctx, t, env) {
  const ph = env.phase('sandwich');
  const cue = (w) => clamp(env.cue('sandwich', w) / 0.5);
  const parts = [
    { w: 'two', kind: 'K', sub: '2', sup: '-T', colour: MAG },
    { w: 'times', kind: 'E', colour: BLUE },
    { w: 'one', kind: 'K', sub: '1', sup: '-1', colour: MAG },
  ];
  // matching cue words in the line: "K two inverse transpose, times E, times K one inverse"
  const cues = [env.cue('sandwich', 'two'), env.cue('sandwich', 'times') - 0.2, env.cue('sandwich', 'inverse') > 0 ? env.cue('sandwich', 'one') : -1];
  const y = 740, bw = 260, gap = 30, x0 = W / 2 - (3 * bw + 2 * gap) / 2;
  parts.forEach((p, i) => {
    const k = easeOutBack(clamp(cues[i] / 0.5));
    const px = x0 + i * (bw + gap);
    const yy = y + (1 - clamp(k)) * 160;
    ctx.save();
    ctx.globalAlpha = clamp(k);
    glow(ctx, p.colour, 24, () => { rr(ctx, px, yy, bw, 150, i === 1 ? 20 : 54); ctx.fillStyle = i === 1 ? '#10163f' : hsl(320, 90, 46); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = p.colour; ctx.stroke(); });
    if (p.kind === 'E') text(ctx, 'E', px + bw / 2, yy + 108, { size: 110, weight: 800, family: 'display', color: '#fff', align: 'center' });
    else kTerm(ctx, px + bw / 2 - 64, yy + 106, p.sub, p.sup, 100, '#fff');
    ctx.restore();
  });
  label(ctx, 'bread', x0 + bw / 2, y + 205, { align: 'center', color: MAG, alpha: clamp(cues[0]) , size: 28});
  label(ctx, 'filling', W / 2, y + 205, { align: 'center', color: CY, alpha: clamp(cues[1]), size: 28 });
  label(ctx, 'bread', x0 + 2.5 * bw + 2 * gap, y + 205, { align: 'center', color: MAG, alpha: clamp(cues[2]), size: 28 });
  const eq = clamp(env.cue('sandwich', 'equals') / 0.4);
  text(ctx, '=', W / 2, 712, { size: 90, weight: 800, family: 'display', color: '#fff', align: 'center', alpha: eq });
}

function cardPose(side, env, t) {
  const L = side === 'E';
  const base = { x: L ? 300 : 780, y: 560, s: 1, a: 1, flip: 0, rot: 0 };
  // intro flip
  const fc = env.key === 'hook' ? -1 : env.cue('intro', L ? 'essential' : 'fundamental');
  const pose = { ...base };
  const hookP = env.key === 'hook' ? clamp(env.phase('hook').local / 0.7) : 1;
  pose.flip = env.key === 'hook' ? 1 - 0 : (fc < 0 ? 1 : 1 - easeInOut(clamp(fc / 0.7)));
  if (env.key === 'hook') { pose.y = 560 + (1 - easeOutBack(hookP)) * (L ? -900 : 900); pose.rot = (L ? -1 : 1) * (1 - hookP) * 0.5; }
  // flip: 1 = showing back (cos(pi)=-1 -> mirrored), 0 = front. map to 0..1 range of cos
  pose.flipAngle = pose.flip;
  if (env.reached('sandwich')) {
    const k = easeInOut(clamp(env.phase('sandwich').local / 0.8));
    if (L) { pose.a = 1 - k; pose.s = lerp(1, 0.4, k); pose.y = lerp(560, 820, k); pose.x = lerp(300, W / 2, k); }
    else { pose.x = lerp(780, W / 2, k); pose.y = lerp(560, 450, k); pose.s = lerp(1, 0.72, k); }
  }
  // tiny idle float
  pose.y += Math.sin(t * 1.6 + (L ? 0 : 2)) * 6;
  return pose;
}

export default defineVideo({
  id: 86,
  accent: 'pink',
  posterBeat: 'dof',
  backdrop: false,
  draw(ctx, t, env) {
    backdrop(ctx, t);
    ctx.save();
    camera(ctx, { zoom: 1 + 0.015 * Math.sin(t * 0.7), shake: env.key === 'intro' && env.phase('intro').local < 0.3 ? 6 : 0, t });
    ['E', 'F'].forEach((side) => {
      const p = cardPose(side, env, t);
      if (p.a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.s, p.s);
      // flip: angle goes 1 -> 0 ; cos(pi * f) where f=1 is back
      drawCard(ctx, t, side, env, p.flipAngle);
      ctx.restore();
    });
    ctx.restore();
    hud(ctx, env);
    if (env.key === 'intro') {
      const k = easeOutBack(clamp(env.cue('intro', 'fight') / 0.4));
      if (k > 0) glow(ctx, '#ffe14d', 40, () => text(ctx, 'FIGHT!', W / 2, 600, { size: 190, weight: 800, family: 'display', color: '#fff', align: 'center', rotation: -0.08, stroke: MAG, strokeWidth: 16, alpha: clamp(k) }));
    }
    if (env.reached('sandwich')) sandwich(ctx, t, env);
    refPanel(ctx, t, env);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
