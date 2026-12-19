// Q76 · SGD vs Adam — rap-battle. World: arena stage, additive lasers, LED screen with real optimizer paths, crowd meter.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glow, vignette, grain, rr, text, withAlpha,
} from '../lib/kit.js';

const SGD_C = NEON.amber;
const ADAM_C = NEON.pink;
const MOM_C = NEON.lime;
const CX = W / 2;
const SCR = { x: 72, y: 280, w: 936, h: 560 };

// Loss bowl f = 0.5 (x^2 + 12 y^2). Real update rules, deterministic noise.
const gradF = (x, y, n) => [x + n[0], 12 * y + n[1]];
function simulate(kind) {
  const r = rng(11 + kind.length);
  let x = -2.6, y = 1.0, vx = 0, vy = 0, mx = 0, my = 0, sx = 0, sy = 0;
  const pts = [[x, y]];
  for (let i = 1; i <= 64; i++) {
    const g = gradF(x, y, [(r() - 0.5) * 0.5, (r() - 0.5) * 1.6]);
    if (kind === 'sgd') { x -= 0.12 * g[0]; y -= 0.12 * g[1]; }
    if (kind === 'mom') { vx = 0.9 * vx + g[0]; vy = 0.9 * vy + g[1]; x -= 0.011 * vx; y -= 0.011 * vy; }
    if (kind === 'adam') {
      mx = 0.9 * mx + 0.1 * g[0]; my = 0.9 * my + 0.1 * g[1];
      sx = 0.999 * sx + 0.001 * g[0] * g[0]; sy = 0.999 * sy + 0.001 * g[1] * g[1];
      const b1 = 1 - Math.pow(0.9, i), b2 = 1 - Math.pow(0.999, i);
      const lr = 0.16 * Math.max(0.25, 1 - i / 70);
      x -= lr * (mx / b1) / (Math.sqrt(sy * 0 + sx / b2) + 1e-8);
      y -= lr * (my / b1) / (Math.sqrt(sy / b2) + 1e-8);
    }
    pts.push([x, y]);
  }
  return pts;
}
const PATHS = { sgd: simulate('sgd'), mom: simulate('mom'), adam: simulate('adam') };
const toScr = ([x, y]) => [SCR.x + SCR.w * (0.5 + x / 6.4), SCR.y + SCR.h * (0.5 + y / 2.8)];

const BEATS = {
  open:     { round: 'ROUND 0', formula: 'SGD  vs  ADAM', sub: 'the loss surface decides', meter: 0.5 },
  sgd:      { round: 'ROUND 1', formula: 'θ ← θ - η·g', sub: 'noisy mini-batch gradient', meter: 0.42, path: 'sgd' },
  momentum: { round: 'ROUND 1', formula: 'v ← μ·v + g', sub: 'mu about 0.9 · smooths the zigzag', meter: 0.36, path: 'mom' },
  adam:     { round: 'ROUND 2', formula: 'm / (sqrt(v) + ε)', sub: 'beta1 0.9 · beta2 0.999', meter: 0.62, path: 'adam' },
  scale:    { round: 'ROUND 2', formula: 'step ≈ 0.001', sub: 'g 0.5 · rate 0.001 · SGD only 0.0005', meter: 0.74 },
  lean:     { round: 'ROUND 3', formula: '+0  vs  +2', sub: 'extra tensors per parameter', meter: 0.4 },
  home:     { round: 'ROUND 3', formula: 'AdamW', sub: 'Transformers · sparse · badly scaled', meter: 0.64 },
  verdict:  { round: 'FINAL', formula: 'IT DEPENDS', sub: 'task · memory · tuning budget', meter: 0.5 },
};

function laser(ctx, t, x0, col, ph, spread) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath(); ctx.rect(0, 0, W, 1190); ctx.clip();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + Math.sin(t * 0.9 + ph + i * 0.7) * spread + (i - 2.5) * 0.12 * (x0 < CX ? 1 : -1) + (x0 < CX ? 0.3 : -0.3);
    const x1 = x0 + Math.cos(a) * 1700, y1 = Math.sin(a) * 1700;
    const g = ctx.createLinearGradient(x0, 0, x1, y1);
    g.addColorStop(0, withAlpha(col, 0.26)); g.addColorStop(1, withAlpha(col, 0));
    ctx.strokeStyle = g; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, -10); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.restore();
}

function eqWall(ctx, t, level, col) {
  const n = 27, bw = W / n;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const v = 0.35 + 0.65 * Math.abs(Math.sin(t * (3.1 + (i % 5) * 0.7) + i * 1.3)) * level;
    const h = 120 + v * 560;
    const g = ctx.createLinearGradient(0, 1190 - h, 0, 1190);
    g.addColorStop(0, withAlpha(col, 0.2)); g.addColorStop(1, withAlpha(col, 0.02));
    ctx.fillStyle = g;
    ctx.fillRect(i * bw + 4, 1190 - h, bw - 8, h);
  }
  ctx.restore();
}

function crowd(ctx, t, level) {
  ctx.save();
  const r = rng(5);
  ctx.fillStyle = '#05030a';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * W, bob = Math.sin(t * 4 + i * 1.7) * 6 * level;
    const hy = 1720 - r() * 70 - bob;
    ctx.lineTo(x, hy + 40); ctx.arc(x + 20, hy, 34, Math.PI, 0); 
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function ledScreen(ctx, t, env, cfg) {
  const { x, y, w, h } = SCR;
  ctx.save();
  rr(ctx, x - 14, y - 14, w + 28, h + 28, 34); ctx.fillStyle = '#0a0612'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = withAlpha(env.speaker === 'ADAM' ? ADAM_C : SGD_C, 0.8);
  ctx.shadowColor = env.speaker === 'ADAM' ? ADAM_C : SGD_C; ctx.shadowBlur = 30; ctx.stroke();
  ctx.shadowBlur = 0;
  rr(ctx, x, y, w, h, 24); ctx.clip();
  ctx.fillStyle = '#10081e'; ctx.fillRect(x, y, w, h);
  // contours
  ctx.lineWidth = 2.5;
  for (let c = 1; c <= 8; c++) {
    const rx = Math.sqrt(2 * c * 0.45) / 6.4 * w, ry = Math.sqrt(2 * c * 0.45 / 12) / 2.8 * h;
    ctx.strokeStyle = withAlpha('#9a7bff', 0.12 + 0.05 * (9 - c));
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // LED dot-matrix texture
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let yy = y; yy < y + h; yy += 8) ctx.fillRect(x, yy, w, 2);
  const drawPath = (key, col, name, tag) => {
    const reached = env.reached(tag);
    if (!reached) return;
    const p = env.key === tag ? easeInOut(clamp(env.phase(tag).local / Math.max(0.5, env.phase(tag).dur * 0.85))) : 1;
    const pts = PATHS[key];
    const n = Math.floor(p * (pts.length - 1));
    const sc = pts.slice(0, n + 1).map(toScr);
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.strokeStyle = col; ctx.lineWidth = key === 'adam' ? 7 : 5;
    ctx.beginPath(); sc.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    const [hx, hy] = sc[sc.length - 1];
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    label(ctx, name, x + 30, y + h - 36 - ({ sgd: 0, mom: 1, adam: 2 }[key]) * 44, { color: col, size: 30 });
  };
  drawPath('sgd', SGD_C, 'SGD zigzags', 'sgd');
  drawPath('mom', MOM_C, 'momentum glides', 'momentum');
  drawPath('adam', ADAM_C, 'adam cuts through', 'adam');
  const [sx, sy] = toScr([0, 0]);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'minimum', sx + 22, sy + 44, { size: 26, color: '#fff' });
  ctx.restore();
}

export default defineVideo({
  id: 76,
  accent: 'pink',
  posterBeat: 'adam',
  backdrop: false,
  draw(ctx, t, env) {
    const cfg = BEATS[env.key] || BEATS.verdict;
    const ph = env.phase(env.key);
    const beat = env.speaker === 'ADAM' ? ADAM_C : env.speaker === 'SGD' ? SGD_C : NEON.sky;
    // stage
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c0518'); bg.addColorStop(0.6, '#07030f'); bg.addColorStop(1, '#030208');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const beatKick = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 2.1)), 6);
    eqWall(ctx, t, 0.7 + 0.3 * beatKick, beat);
    laser(ctx, t, 90, ADAM_C, 0, 0.5);
    laser(ctx, t, W - 90, SGD_C, 2, 0.5);
    laser(ctx, t, CX, NEON.sky, 4, 0.35);

    // banner
    const bp = easeOutBack(clamp(ph.local / 0.4));
    ctx.save();
    ctx.translate(CX, 190); ctx.scale(bp, bp);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    rr(ctx, -300, -62, 600, 124, 14); ctx.fillStyle = beat; ctx.fill();
    text(ctx, cfg.round, 0, 28, { size: 86, weight: 900, color: '#10051a', align: 'center', letterSpacing: 6 });
    ctx.restore();
    // mic tags
    [['SGD', SGD_C, 72, 'left'], ['ADAM', ADAM_C, W - 72, 'right']].forEach(([n, c, x, al]) => {
      const on = env.speaker === n;
      text(ctx, n, x, 215, { size: on ? 52 : 40, weight: 900, family: 'display', color: on ? c : withAlpha(c, 0.4), align: al, letterSpacing: 2 });
    });

    ledScreen(ctx, t, env, cfg);

    // formula punch
    const fp = easeOutBack(clamp(ph.local / 0.35));
    ctx.save();
    ctx.translate(CX, 975); ctx.scale(fp, fp);
    ctx.transform(1, 0, -0.1, 1, 0, 0);
    glow(ctx, beat, 36, () => text(ctx, cfg.formula, 0, 0, { size: cfg.formula.length > 14 ? 78 : 104, weight: 900, color: DARK.ink, align: 'center', letterSpacing: -2 }));
    ctx.restore();
    label(ctx, cfg.sub, CX, 1040, { align: 'center', color: beat, size: 34, alpha: clamp(ph.local / 0.5) });

    // crowd meter
    const prev = Object.keys(BEATS).indexOf(env.key);
    const from = prev > 0 ? BEATS[Object.keys(BEATS)[prev - 1]].meter : 0.5;
    const m = lerp(from, cfg.meter, easeOut(clamp(ph.local / 0.9))) + Math.sin(t * 9) * 0.008;
    const mx = 120, mw = W - 240, my = 1110;
    const mg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    mg.addColorStop(0, SGD_C); mg.addColorStop(1, ADAM_C);
    rr(ctx, mx, my, mw, 26, 13); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    rr(ctx, mx, my, mw, 26, 13); ctx.save(); ctx.clip(); ctx.fillStyle = mg; ctx.globalAlpha = 0.85; ctx.fillRect(mx, my, mw, 26); ctx.restore();
    glow(ctx, '#fff', 20, () => { ctx.fillStyle = '#fff'; rr(ctx, mx + mw * m - 10, my - 12, 20, 50, 8); ctx.fill(); });
    label(ctx, 'crowd', CX, my + 74, { align: 'center', size: 28, color: DARK.dim });

    crowd(ctx, t, 0.6 + 0.4 * beatKick);
    vignette(ctx, 0.7);
    grain(ctx, t, 0.05);
  },
});
