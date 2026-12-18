// Q05 · "The Case of the Brighter Suspect" — format: detective-noir (blinds, pinboard, one red accent).
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut,
  label, glow, grain, vignette, transition, rr, text, particles,
} from '../lib/kit.js';

const CX = W / 2;
const RED = '#ff3b3b';
const INK = '#e8e6e1';
const DIM = '#8f8c86';
const PAPER = '#d9d3c4';
const BLACK = '#0b0b0d';

function room(ctx, t) {
  ctx.fillStyle = BLACK; ctx.fillRect(0, 0, W, H);
  // venetian blind light
  ctx.save(); ctx.transform(1, 0, -0.35, 1, 0, 0);
  for (let i = 0; i < 14; i++) {
    const y = 40 + i * 120 + Math.sin(t * 0.3) * 6;
    ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fillRect(300, y, 1200, 52);
  }
  ctx.restore();
  const g = ctx.createRadialGradient(CX, 560, 40, CX, 560, 900);
  g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// a 3-pixel patch drawn as a strip of grey cells with values
function patch(ctx, cx, y, vals, { s = 120, name = '', col = INK, a = 1, tilt = 0, hue = null } = {}) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(cx, y + s / 2); ctx.rotate(tilt);
  const w = vals.length * s + 40;
  rr(ctx, -w / 2, -s / 2 - 70, w, s + 130, 14); ctx.fillStyle = PAPER; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke();
  vals.forEach((v, i) => {
    const x = -w / 2 + 20 + i * s;
    const g = Math.round(clamp(v / 70) * 255);
    ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(x + 4, -s / 2 + 4, s - 8, s - 8);
    text(ctx, `${v}`, x + s / 2, -s / 2 + s / 2 + 2, { size: 50, weight: 800, family: 'mono', color: g > 130 ? '#111' : '#fff', align: 'center', baseline: 'middle' });
  });
  text(ctx, name, 0, -s / 2 - 30, { size: 36, weight: 800, family: 'display', color: '#1b1b1b', align: 'center' });
  ctx.restore();
}

function stamp(ctx, str, x, y, rot, a, col = RED, size = 80) {
  if (a <= 0) return;
  const k = easeOutBack(clamp(a));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k); ctx.globalAlpha = clamp(a * 1.5);
  const w = str.length * size * 0.62 + 50;
  ctx.lineWidth = 8; ctx.strokeStyle = col; rr(ctx, -w / 2, -size * 0.7, w, size * 1.4, 10); ctx.stroke();
  text(ctx, str, 0, 0, { size, weight: 800, family: 'display', color: col, align: 'center', baseline: 'middle' });
  ctx.restore();
}

function arrow(ctx, x0, y0, x1, y1, col, wd = 8) {
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 34 * Math.cos(a - 0.4), y1 - 34 * Math.sin(a - 0.4)); ctx.lineTo(x1 - 34 * Math.cos(a + 0.4), y1 - 34 * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
}

const T = [10, 20, 30], B2 = [20, 40, 60], WR = [30, 20, 10];

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const fl = 0.5 + 0.5 * Math.sin(t * 40) * (ph.local < 0.8 ? 1 : 0);
  // silhouette of a figure under a lamp, then lights go up
  const up = easeOut(clamp(ph.local / 1.4));
  ctx.save(); ctx.globalAlpha = 0.9 - up * 0.3;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(CX, 560, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(CX - 210, 680, 420, 460); ctx.restore();
  ctx.save(); ctx.globalAlpha = lerp(0.1, 0.9, up) * (0.7 + 0.3 * fl);
  const g = ctx.createRadialGradient(CX, 300, 20, CX, 700, 700); g.addColorStop(0, 'rgba(255,240,200,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 1200); ctx.restore();
  const v = clamp(env.cue('hook', 'vanished') / 0.4);
  if (v > 0) ctx.clearRect(0, 0, 0, 0);
  const gone = clamp(env.cue('hook', 'suspect') / 0.8);
  ctx.save(); ctx.globalAlpha = gone * 0.9; ctx.fillStyle = BLACK; ctx.fillRect(CX - 260, 380, 520, 800); ctx.restore();
  glow(ctx, RED, 30, () => text(ctx, 'CASE FILE 05', CX, 260, { size: 70, weight: 800, family: 'display', color: RED, align: 'center', letterSpacing: 8 }));
  stamp(ctx, 'MISSING', CX, 820, -0.1, gone, RED, 120);
}

function shotCase(ctx, t, env) {
  const ph = env.phase('case');
  label(ctx, 'exhibit a · the template', CX, 280, { align: 'center', color: DIM, size: 30, spacing: 6 });
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, 640); ctx.scale(k, k); patch(ctx, 0, -60, T, { name: 'WITNESS', col: RED }); ctx.restore();
  const n = clamp(env.cue('case', 'ten') / 0.4);
  // pinboard thread to a photo grid
  ctx.save(); ctx.globalAlpha = clamp(env.cue('case', 'photo') / 0.5);
  rr(ctx, 120, 860, 840, 260, 14); ctx.fillStyle = '#1b1a1c'; ctx.fill(); ctx.strokeStyle = DIM; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i < 9; i++) { const g = 40 + ((i * 53) % 150); ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(150 + i * 90, 940, 76, 100); }
  text(ctx, 'THE PHOTO', CX, 905, { size: 34, weight: 800, family: 'mono', color: DIM, align: 'center' });
  ctx.restore();
}

function shotSsd(ctx, t, env) {
  const ph = env.phase('ssd');
  label(ctx, 'sum of squared differences', CX, 260, { align: 'center', color: DIM, size: 30, spacing: 4 });
  const k = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.globalAlpha = clamp(k);
  glow(ctx, RED, 20, () => text(ctx, 'SSD = Σ (a − b)²', CX, 440, { size: 76, weight: 800, family: 'mono', color: INK, align: 'center' }));
  ctx.restore();
  const d = clamp(env.cue('ssd', 'distance') / 0.6);
  // two patches with tiny distance
  patch(ctx, 300, 620, T, { s: 90, name: 'TEMPLATE', col: INK, a: 1 });
  patch(ctx, 780, 620, [11, 19, 31], { s: 90, name: 'CANDIDATE', col: INK, a: 1 });
  if (d > 0) {
    ctx.save(); ctx.globalAlpha = d; ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(430, 680); ctx.lineTo(650, 680); ctx.stroke(); ctx.restore();
    text(ctx, 'small distance', CX, 760, { size: 38, weight: 700, family: 'display', color: RED, align: 'center', alpha: d });
  }
  const g = clamp(env.cue('ssd', 'good') / 0.4);
  stamp(ctx, 'LOOKS GOOD', CX, 1010, -0.05, g, '#7ad9a6', 72);
  const n = clamp(env.cue('ssd', 'naive') / 0.4);
  stamp(ctx, 'NAIVE', CX, 1130, 0.06, n, RED, 72);
}

function shotTwist(ctx, t, env) {
  const ph = env.phase('twist');
  const dk = clamp(env.cue('twist', 'doubled') / 0.5);
  ctx.save(); ctx.globalAlpha = dk * 0.18; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.restore();
  patch(ctx, 280, 300, T, { name: 'TEMPLATE', col: INK, s: 120 });
  const sw = easeOut(clamp(env.cue('twist', 'match') / 0.6));
  patch(ctx, 800, 300, sw < 0.5 ? T : B2, { name: 'TRUE MATCH ×2', col: RED, s: 120 });
  glow(ctx, '#ffe9a8', 40 * dk, () => text(ctx, '× 2', CX, 260, { size: 70, weight: 800, family: 'display', color: '#ffe9a8', align: 'center', alpha: dk }));
  const c = clamp(env.cue('twist', 'distance') / 0.5);
  if (c > 0) {
    const rows = [['(20 − 10)²', 100], ['(40 − 20)²', 400], ['(60 − 30)²', 900]];
    rows.forEach((r, i) => text(ctx, `${r[0]} = ${r[1]}`, CX, 640 + i * 84, { size: 56, weight: 700, family: 'mono', color: INK, align: 'center', alpha: clamp(c * 3 - i) }));
  }
  const tot = clamp(env.cue('twist', 'fourteen') / 0.5);
  glow(ctx, RED, 30, () => text(ctx, 'SSD = 1400', CX, 1010, { size: 110, weight: 800, family: 'display', color: RED, align: 'center', alpha: tot }));
  stamp(ctx, 'FAR', 800, 1100, 0.1, clamp(env.cue('twist', 'fourteen') / 0.6) , RED, 60);
}

function shotFraud(ctx, t, env) {
  const ph = env.phase('fraud');
  patch(ctx, 290, 300, T, { name: 'TEMPLATE', s: 100 });
  const s = easeOutBack(clamp(env.cue('fraud', 'stranger') / 0.5 + 0.2));
  ctx.save(); ctx.translate(790, 0); patch(ctx, 0, 300, WR, { name: 'STRANGER', col: RED, s: 100, a: clamp(s), tilt: 0.03 }); ctx.restore();
  const r = clamp(env.cue('fraud', 'backwards') / 0.5);
  text(ctx, 'reversed', 790, 520, { size: 40, weight: 700, family: 'display', color: DIM, align: 'center', alpha: r });
  const d = clamp(env.cue('fraud', 'distance') / 0.5);
  const rows = ['(30 − 10)² = 400', '(20 − 20)² = 0', '(10 − 30)² = 400'];
  rows.forEach((x, i) => text(ctx, x, CX, 680 + i * 80, { size: 52, weight: 700, family: 'mono', color: INK, align: 'center', alpha: clamp(d * 3 - i) }));
  const e = clamp(env.cue('fraud', 'eight') / 0.5);
  glow(ctx, RED, 30, () => text(ctx, 'SSD = 800', CX, 1010, { size: 110, weight: 800, family: 'display', color: '#7ad9a6', align: 'center', alpha: e }));
  const c = clamp(env.cue('fraud', 'closer') / 0.5);
  text(ctx, '800 < 1400', CX, 1110, { size: 60, weight: 800, family: 'mono', color: RED, align: 'center', alpha: c });
  stamp(ctx, 'WRONG MAN', 800, 590, -0.1, clamp(env.cue('fraud', 'wrong') / 0.5), RED, 56);
}

function shotNcc(ctx, t, env) {
  const ph = env.phase('ncc');
  label(ctx, 'normalized cross correlation', CX, 260, { align: 'center', color: DIM, size: 30, spacing: 4 });
  const k = clamp(ph.local / 0.5);
  text(ctx, 'NCC =', CX, 400, { size: 70, weight: 800, family: 'mono', color: INK, align: 'center', alpha: k });
  const f = clamp(env.cue('ncc', 'angle') / 0.5);
  ctx.save(); ctx.globalAlpha = f; ctx.strokeStyle = INK; ctx.lineWidth = 5;
  text(ctx, 'a · b', CX, 520, { size: 70, weight: 700, family: 'mono', color: INK, align: 'center' });
  ctx.beginPath(); ctx.moveTo(CX - 120, 560); ctx.lineTo(CX + 120, 560); ctx.stroke();
  text(ctx, '|a| |b|', CX, 640, { size: 70, weight: 700, family: 'mono', color: INK, align: 'center' });
  ctx.restore();
  // angle diagram
  const ang = clamp(env.cue('ncc', 'angle') / 0.8);
  if (ang > 0) {
    const ox = 260, oy = 1100, L = 520 * ang;
    arrow(ctx, ox, oy, ox + L * 0.96, oy - L * 0.28, INK);
    arrow(ctx, ox, oy, ox + L * 0.7, oy - L * 0.72, RED);
    ctx.strokeStyle = DIM; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ox, oy, 150, -1.25, -0.28); ctx.stroke();
    text(ctx, 'θ', ox + 190, oy - 90, { size: 70, weight: 800, family: 'display', color: DIM, align: 'center', alpha: ang });
  }
  const cs = clamp(env.cue('ncc', 'cosine') / 0.5);
  if (cs > 0) glow(ctx, RED, 26, () => text(ctx, 'cos θ', 800, 1100, { size: 100, weight: 800, family: 'display', color: RED, align: 'center', alpha: cs }));
}

function shotVerdict(ctx, t, env) {
  const ph = env.phase('verdict');
  const ox = 200, oy = 900;
  const stretch = easeInOut(clamp(env.cue('verdict', 'doubling') / 1.2));
  const L = lerp(340, 680, stretch);
  // template ray
  arrow(ctx, ox, oy, ox + 340 * 0.88, oy - 340 * 0.48, INK);
  // image patch ray stretches
  arrow(ctx, ox, oy, ox + L * 0.88, oy - L * 0.48, RED);
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.setLineDash([8, 12]); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + 800 * 0.88, oy - 800 * 0.48); ctx.stroke(); ctx.restore();
  label(ctx, 'template', ox + 340 * 0.88 + 20, oy - 340 * 0.48 + 56, { color: INK, size: 30 });
  label(ctx, 'brightened patch', ox + L * 0.88 - 260, oy - L * 0.48 - 30, { color: RED, size: 30 });
  text(ctx, 'length changes. angle does not.', CX, 260, { size: 52, weight: 800, family: 'display', color: INK, align: 'center', alpha: clamp(env.cue('verdict', 'stretches') / 0.5) });
  const a = easeOutBack(clamp(env.cue('verdict', 'brightened') / 0.5));
  const b = easeOutBack(clamp(env.cue('verdict', 'stranger') / 0.5));
  ctx.save(); ctx.globalAlpha = clamp(a); rr(ctx, 90, 1030, 420, 110, 16); ctx.fillStyle = PAPER; ctx.fill();
  text(ctx, 'true match  1.00', 300, 1085, { size: 44, weight: 800, family: 'mono', color: '#0b6b2f', align: 'center', baseline: 'middle' }); ctx.restore();
  ctx.save(); ctx.globalAlpha = clamp(b); rr(ctx, 560, 1030, 420, 110, 16); ctx.fillStyle = PAPER; ctx.fill();
  text(ctx, 'stranger  0.71', 770, 1085, { size: 44, weight: 800, family: 'mono', color: '#8a1b1b', align: 'center', baseline: 'middle' }); ctx.restore();
}

function shotAlibis(ctx, t, env) {
  const items = [['padding at corners', 'same for both', 'padding'], ['rotation', 'rotate template, search again', 'rotation']];
  label(ctx, 'ruling out the other suspects', CX, 260, { align: 'center', color: DIM, size: 30, spacing: 4 });
  items.forEach((it, i) => {
    const c = clamp(env.cue('alibis', it[2]) / 0.5);
    ctx.save(); ctx.globalAlpha = c; ctx.translate(CX, 480 + i * 330);
    rr(ctx, -430, -110, 860, 200, 18); ctx.fillStyle = PAPER; ctx.fill();
    text(ctx, it[0].toUpperCase(), 0, -40, { size: 50, weight: 800, family: 'display', color: '#1b1b1b', align: 'center' });
    text(ctx, it[1], 0, 20, { size: 38, weight: 700, family: 'mono', color: '#444', align: 'center' });
    ctx.restore();
    const x = clamp(env.cue('alibis', i === 0 ? 'same' : 'folds') / 0.4);
    stamp(ctx, 'ALIBI HOLDS', 640, 480 + i * 330 + 150, -0.08 + i * 0.1, x, RED, 52);
  });
  const nm = clamp(env.cue('alibis', 'culprit') / 0.5);
  text(ctx, 'NOT THE CULPRIT', CX, 1130, { size: 72, weight: 800, family: 'display', color: RED, align: 'center', alpha: nm });
}

function shotClose(ctx, t, env) {
  const ph = env.phase('close');
  const k = easeOutBack(clamp(ph.local / 0.6));
  ctx.save(); ctx.translate(CX, 460); ctx.rotate(-0.06); ctx.scale(k, k);
  glow(ctx, RED, 40, () => text(ctx, 'CASE', 0, -90, { size: 200, weight: 800, family: 'display', color: RED, align: 'center' }));
  glow(ctx, RED, 40, () => text(ctx, 'CLOSED', 0, 110, { size: 200, weight: 800, family: 'display', color: RED, align: 'center' }));
  ctx.restore();
  const l = clamp(env.cue('close', 'lighting') / 0.5);
  text(ctx, 'LIGHTING CHANGES THE LENGTH.', CX, 870, { size: 54, weight: 800, family: 'display', color: INK, align: 'center', alpha: l });
  const a = clamp(env.cue('close', 'trust') / 0.5);
  text(ctx, 'TRUST THE ANGLE.', CX, 980, { size: 80, weight: 800, family: 'display', color: RED, align: 'center', alpha: a });
}

const SHOTS = { hook: shotHook, case: shotCase, ssd: shotSsd, twist: shotTwist, fraud: shotFraud, ncc: shotNcc, verdict: shotVerdict, alibis: shotAlibis, close: shotClose };

export default defineVideo({
  id: 5,
  accent: 'red',
  backdrop: false,
  draw(ctx, t, env) {
    room(ctx, t);
    particles(ctx, t, { n: 24, colour: '#ffffff', alpha: 0.08, speed: 6, size: 2 });
    (SHOTS[env.key] || shotClose)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.25) * 0.5, { kind: 'flash', colour: '#000' });
    vignette(ctx, 0.8);
    grain(ctx, t, 0.07);
  },
});
