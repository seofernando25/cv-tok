// Q59 · "Follow the crumbs home" — format: breadcrumb-trail. Twilight forest parallax, glowing numbered crumbs, lantern, fog.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, grain, vignette, rr, text, label, rng,
} from '../lib/kit.js';

const CX = W / 2;
const AMB = '#FFB347', AMB2 = '#FFE0A3', TEAL = '#1E6F73', DEEP = '#07181F';
const GY = 1010;            // ground line
const UNIT = 330;           // pixels per path unit
const VALS = ['0.8', '1.9', '0.0', '2.4'];

const TREES = (() => {
  const r = rng(59);
  const layers = [];
  [[0.15, 26, 560, '#0E3038'], [0.35, 20, 760, '#0A2530'], [0.6, 14, 980, '#071A22']].forEach(([par, n, hmax, col]) => {
    const a = [];
    for (let i = 0; i < n; i++) a.push({ x: i * (2400 / n) + r() * 90, h: hmax * (0.6 + r() * 0.5), w: 150 + r() * 120 });
    layers.push({ par, a, col });
  });
  return layers;
})();

/** Walker state from the beat timeline. u = position on the path; dir = +1 / -1; lit = crumbs dropped (0..4). */
function journey(env) {
  const k = env.key;
  const P = (b) => env.phase(b).p;
  if (k === 'forest') return { u: lerp(0, 2.2, easeInOut(P('forest'))), dir: 1, mode: 'fwd' };
  if (k === 'crumbs') return { u: lerp(2.2, 5, easeInOut(P('crumbs'))), dir: 1, mode: 'fwd' };
  if (k === 'lost') return { u: 5, dir: P('lost') > 0.45 ? -1 : 1, mode: 'turn' };
  if (k === 'back') return { u: lerp(5, 0.2, easeInOut(P('back'))), dir: -1, mode: 'back' };
  if (k === 'update') return { u: 0.2, dir: 1, mode: 'home' };
  return { u: lerp(0, 3.4, easeInOut(P('inference'))), dir: 1, mode: 'inf' };
}

function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, GY + 200);
  g.addColorStop(0, '#05121A'); g.addColorStop(0.55, '#0B3A44'); g.addColorStop(1, '#14505A');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // moon
  const mg = ctx.createRadialGradient(900, 640, 10, 900, 640, 360);
  mg.addColorStop(0, 'rgba(255,240,210,0.55)'); mg.addColorStop(0.25, 'rgba(255,240,210,0.12)'); mg.addColorStop(1, 'rgba(255,240,210,0)');
  ctx.fillStyle = mg; ctx.fillRect(0, 0, W, 800);
  ctx.beginPath(); ctx.arc(900, 640, 62, 0, 7); ctx.fillStyle = '#FFF1D2'; ctx.fill();
  const r = rng(7);
  for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.4 * Math.abs(Math.sin(t + i))})`; ctx.fillRect(r() * W, r() * 520, 2.5, 2.5); }
}

function pines(ctx, cam, layer, fogA) {
  const span = 2400;
  ctx.fillStyle = layer.col;
  layer.a.forEach((tr) => {
    let x = ((tr.x - cam * layer.par) % span + span) % span - 300;
    const base = GY + 10 + (1 - layer.par) * -40;
    for (let k = 0; k < 3; k++) {
      const hh = tr.h * (1 - k * 0.22), ww = tr.w * (1 - k * 0.15);
      ctx.beginPath(); ctx.moveTo(x, base - tr.h * 0.3 * k - hh * 0.35 * 0); 
      ctx.moveTo(x - ww / 2, base - k * tr.h * 0.28);
      ctx.lineTo(x, base - k * tr.h * 0.28 - hh * 0.5); ctx.lineTo(x + ww / 2, base - k * tr.h * 0.28); ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(x - 10, base - 20, 20, 40);
  });
  // fog band
  const g = ctx.createLinearGradient(0, GY - 360, 0, GY + 40);
  g.addColorStop(0, 'rgba(70,150,150,0)'); g.addColorStop(1, `rgba(70,150,150,${fogA})`);
  ctx.fillStyle = g; ctx.fillRect(0, GY - 360, W, 400);
}

function ground(ctx, cam) {
  const g = ctx.createLinearGradient(0, GY, 0, H);
  g.addColorStop(0, '#0F2F33'); g.addColorStop(1, '#040B0E');
  ctx.fillStyle = g; ctx.fillRect(0, GY, W, H - GY);
  // path
  ctx.beginPath(); ctx.moveTo(0, GY + 16);
  for (let x = 0; x <= W; x += 60) ctx.lineTo(x, GY + 16 + Math.sin((x + cam) * 0.01) * 6);
  for (let x = W; x >= 0; x -= 60) ctx.lineTo(x, GY + 120 + Math.sin((x + cam) * 0.012) * 8);
  ctx.closePath(); ctx.fillStyle = '#2C3F3B'; ctx.fill();
}

function crumb(ctx, x, y, i, a, strength, val, showVal, t) {
  const bob = Math.sin(t * 2 + i) * 4;
  ctx.save(); ctx.globalAlpha *= a;
  const gg = ctx.createRadialGradient(x, y - 30 + bob, 4, x, y - 30 + bob, 120 * strength);
  gg.addColorStop(0, 'rgba(255,200,110,0.65)'); gg.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gg; ctx.fillRect(x - 140, y - 170, 280, 280);
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath(); ctx.arc(x, y - 30 + bob, 24, 0, 7); ctx.fillStyle = AMB2; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = AMB; ctx.stroke();
  if (showVal) {
    rr(ctx, x - 70, y - 190 + bob, 140, 76, 22); ctx.fillStyle = 'rgba(7,24,31,0.85)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = AMB; ctx.stroke();
    text(ctx, val, x, y - 134 + bob, { size: 50, weight: 800, family: 'mono', color: AMB2, align: 'center' });
    label(ctx, `layer ${i + 1}`, x, y - 210 + bob, { align: 'center', size: 26, color: '#9FD3CF' });
  }
  ctx.restore();
}

function walker(ctx, x, y, dir, t, walking) {
  const sw = walking ? Math.sin(t * 7) : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  // lantern light
  const lx = 70, ly = -150 + sw * 6;
  ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createRadialGradient(lx, ly, 6, lx, ly, 520);
  lg.addColorStop(0, 'rgba(255,190,100,0.55)'); lg.addColorStop(0.3, 'rgba(255,170,80,0.18)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = lg; ctx.fillRect(lx - 520, ly - 520, 1040, 1040);
  ctx.globalCompositeOperation = 'source-over';
  // legs
  ctx.strokeStyle = '#0A0F14'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, -70); ctx.lineTo(-10 + sw * 26, 0); ctx.moveTo(14, -70); ctx.lineTo(14 - sw * 26, 0); ctx.stroke();
  // cloak
  ctx.fillStyle = '#10222B';
  ctx.beginPath(); ctx.moveTo(-6, -270); ctx.quadraticCurveTo(-70, -150, -62, -62); ctx.lineTo(56, -62); ctx.quadraticCurveTo(46, -180, 20, -270); ctx.closePath(); ctx.fill();
  // hood + face
  ctx.beginPath(); ctx.arc(8, -292, 36, 0, 7); ctx.fillStyle = '#10222B'; ctx.fill();
  ctx.beginPath(); ctx.arc(26, -288, 18, 0, 7); ctx.fillStyle = '#E8B98A'; ctx.fill();
  // arm + lantern
  ctx.strokeStyle = '#10222B'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(20, -230); ctx.lineTo(lx - 10, ly - 22); ctx.stroke();
  rr(ctx, lx - 16, ly - 14, 32, 44, 8); ctx.fillStyle = AMB2; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#6B4A1E'; ctx.stroke();
  ctx.restore();
}

function house(ctx, x, y, a) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.fillStyle = '#0A1A20'; ctx.fillRect(x - 130, y - 190, 260, 190);
  ctx.beginPath(); ctx.moveTo(x - 160, y - 190); ctx.lineTo(x, y - 320); ctx.lineTo(x + 160, y - 190); ctx.closePath(); ctx.fill();
  const wg = ctx.createRadialGradient(x, y - 110, 5, x, y - 110, 240);
  wg.addColorStop(0, 'rgba(255,190,100,0.7)'); wg.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = wg; ctx.fillRect(x - 260, y - 360, 520, 520); ctx.globalCompositeOperation = 'source-over';
  rr(ctx, x - 40, y - 150, 80, 90, 10); ctx.fillStyle = AMB2; ctx.fill();
  ctx.restore();
}

function lossLamp(ctx, x, y, a, t) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.fillStyle = '#26181C'; ctx.fillRect(x - 8, y - 340, 16, 340);
  rr(ctx, x - 90, y - 440, 180, 110, 20); ctx.fillStyle = '#3A1620'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#FF5C7A'; ctx.stroke();
  glow(ctx, '#FF5C7A', 22, () => text(ctx, 'LOSS', x, y - 365, { size: 54, weight: 900, color: '#FF8FA3', align: 'center', letterSpacing: 4 }));
  ctx.restore();
}

export default defineVideo({
  id: 59,
  backdrop: false,
  draw(ctx, t, env) {
    const J = journey(env);
    const key = env.key;
    const L = env.phase(key).local;
    const wx = J.u * UNIT;
    const cam = wx - CX;                      // world x at the left edge
    const sx = (u) => u * UNIT - cam;
    sky(ctx, t);
    pines(ctx, cam, TREES[0], 0.55);
    pines(ctx, cam, TREES[1], 0.45);
    ground(ctx, cam);
    pines(ctx, cam, TREES[2], 0.35);
    // home and loss lamp
    house(ctx, sx(-0.2), GY + 30, 1);
    lossLamp(ctx, sx(5.2), GY + 70, 1, t);

    // crumbs: appear as the walker passes (forward), vanish as it passes back
    for (let i = 0; i < 4; i++) {
      const u = i + 1;
      let a = 1, showVal = true;
      if (J.mode === 'fwd') a = clamp((J.u - u + 0.2) / 0.4);
      else if (J.mode === 'turn') a = 1;
      else if (J.mode === 'back') a = clamp((J.u - u + 0.1) / 0.5);
      else if (J.mode === 'home') a = 0;
      else a = 0;
      if (J.mode === 'inf') { a = 0; }
      if (a > 0) crumb(ctx, sx(u), GY + 90, i, a, 0.6 + 0.4 * a, VALS[i], showVal, t);
    }
    // eaten crumb sparks (back mode): flying motes toward walker
    if (J.mode === 'back') {
      const r = rng(5);
      for (let i = 0; i < 18; i++) {
        const q = ((t * 0.7 + r()) % 1);
        ctx.fillStyle = `rgba(255,224,163,${(1 - q) * 0.7})`;
        ctx.beginPath(); ctx.arc(CX + (r() - 0.5) * 300 * (1 - q) - 60 * q, GY - 40 - q * 200, 3.5, 0, 7); ctx.fill();
      }
    }
    // inference: the footprints vanish behind him
    if (J.mode === 'inf') {
      for (let i = 0; i < 8; i++) {
        const age = i * 0.3;
        const fx = sx(J.u - age), fa = clamp(1 - age / 1.2) * 0.5;
        ctx.fillStyle = `rgba(160,220,220,${fa})`; ctx.beginPath(); ctx.ellipse(fx, GY + 88, 16, 6, 0, 0, 7); ctx.fill();
      }
    }
    walker(ctx, CX, GY + 100, J.dir, t, J.mode !== 'turn' && J.mode !== 'home');
    // fireflies
    const rf = rng(21);
    for (let i = 0; i < 26; i++) {
      const fx = (rf() * W + t * 12 * (0.4 + rf()) - cam * 0.3) % W, fy = 420 + rf() * 640 + Math.sin(t + i) * 20;
      ctx.fillStyle = `rgba(255,230,150,${0.3 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`; ctx.fillRect(fx, fy, 4, 4);
    }

    // beat overlays
    if (key === 'forest') {
      const a = clamp(L / 0.6);
      glow(ctx, AMB, 24, () => text(ctx, 'forward pass', CX, 330, { size: 84, weight: 800, color: AMB2, align: 'center', alpha: a, letterSpacing: 2 }));
      label(ctx, 'dropping crumbs behind', CX, 390, { align: 'center', color: '#9FD3CF', size: 32, alpha: a });
    } else if (key === 'crumbs') {
      label(ctx, 'each crumb = an activation, saved', CX, 330, { align: 'center', color: AMB2, size: 36, alpha: clamp(env.cue('crumbs', 'crumb') / 0.5 + 0.3) });
    } else if (key === 'lost') {
      const a = clamp((L - 0.4) / 0.6);
      glow(ctx, '#FF8FA3', 26, () => text(ctx, 'gradient = 1', CX, 330, { size: 84, weight: 900, color: '#FFD0D8', align: 'center', alpha: a }));
      label(ctx, 'starts at the loss, walks back', CX, 390, { align: 'center', color: '#9FD3CF', size: 32, alpha: a });
    } else if (key === 'back') {
      const r1 = clamp(env.cue('back', 'relu') / 0.4), r2 = clamp(env.cue('back', 'input') / 0.4);
      const card = (str, y, col, p) => {
        if (p <= 0) return;
        ctx.save(); ctx.globalAlpha = p; ctx.translate(0, (1 - p) * 20);
        rr(ctx, CX - 330, y, 660, 100, 28); ctx.fillStyle = 'rgba(7,24,31,0.85)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
        text(ctx, str, CX, y + 70, { size: 50, weight: 800, family: 'mono', color: AMB2, align: 'center' });
        ctx.restore();
      };
      card('ReLU slope: 0 or 1', 210, AMB, r1);
      card('dz/dw = x', 330, '#6FE3D6', r2);
    } else if (key === 'update') {
      // weights nudged at home
      const a = clamp(L / 0.5);
      rr(ctx, 120, 260, W - 240, 470, 36); ctx.fillStyle = 'rgba(7,24,31,0.82)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = AMB; ctx.stroke();
      label(ctx, 'OPTIMISER · NUDGE EVERY WEIGHT', CX, 330, { align: 'center', color: AMB2, size: 32, spacing: 4 });
      const nudge = easeOut(clamp(env.cue('update', 'nudges') / 1.2 + 0.1));
      [[0.35, 0.5], [0.7, 0.55], [0.5, 0.3], [0.62, 0.78]].forEach(([w0, w1], i) => {
        const y = 400 + i * 78, v = lerp(w0, w1, nudge);
        rr(ctx, 190, y, 700, 26, 13); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
        rr(ctx, 190, y, Math.max(26, 700 * v), 26, 13); ctx.fillStyle = AMB; ctx.fill();
        ctx.beginPath(); ctx.arc(190 + 700 * v, y + 13, 24, 0, 7); ctx.fillStyle = AMB2; ctx.fill();
        text(ctx, `w${i + 1}`, 140, y + 24, { size: 36, weight: 800, family: 'mono', color: '#9FD3CF', align: 'center' });
      });
      ctx.globalAlpha = a; ctx.globalAlpha = 1;
    } else {
      const a = clamp(L / 0.5);
      text(ctx, 'inference', CX, 340, { size: 84, weight: 800, color: '#CFEFEC', align: 'center', alpha: a, letterSpacing: 2 });
      label(ctx, 'no crumbs kept · nothing to walk back on', CX, 400, { align: 'center', color: '#9FD3CF', size: 32, alpha: a });
    }
    // fog + vignette
    const fg = ctx.createLinearGradient(0, GY - 120, 0, GY + 180);
    fg.addColorStop(0, 'rgba(90,170,170,0)'); fg.addColorStop(0.5, 'rgba(90,170,170,0.12)'); fg.addColorStop(1, 'rgba(90,170,170,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, GY - 120, W, 300);
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
    void easeOutBack;
  },
});
