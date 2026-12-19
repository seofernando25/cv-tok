// Q113 · "Every pixel gets a class" — format: paint-by-numbers.
// A night art studio: an easel under a window light beam, a cream canvas, pastel watercolor.
// The FCN maths really runs on a 16x16 grid precomputed at module load: 2x2 average pooling
// (encoder), transposed-convolution scatter (decoder), and skip fusion (coarse + fine scores
// added per cell, then argmax). Every reveal keys off env cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, glow, vignette, grain, withAlpha, mix, camera, particles, bigType,
  neonPath, sampleBezier, pointAlong,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
// pastel watercolor palette on a night-studio ground
const PAPER = '#F1E8D6';
const PAPER_D = '#DDD2BC';
const INK = '#2A2620';
const GRAY = '#8A8378';
const WOOD = '#4A3421';
const WOOD_L = '#6B4E33';
const BRASS = '#C9A86A';
const CREAM = '#F5EEDF';
const PINK = '#FF9ECF';
const CLASS_COL = ['#A9CBE8', '#F2D98C', '#A8D8B9', '#EFB9C8']; // sky, sun, hill, tree
const CLASS_DEEP = ['#6F9CC4', '#C9A94E', '#6FA383', '#D17F9E'];
const CLASS_NAME = ['sky', 'sun', 'hill', 'tree'];

const N = 16;
const CANVAS = { x: 210, y: 270, w: 660, h: 660 };
const cv = (u, v) => [CANVAS.x + u * CANVAS.w, CANVAS.y + v * CANVAS.h];

// ── the true scene: sky, sun, hill, tree ──
function classAt(u, v) {
  if (Math.hypot(u - 0.72, v - 0.26) < 0.13) return 1; // sun
  if (Math.hypot(u - 0.3, v - 0.5) < 0.155) return 3; // canopy
  if (Math.abs(u - 0.3) < 0.035 && v > 0.5 && v < 0.74) return 3; // trunk
  if (v > 0.66 - 0.09 * Math.sin(u * 3.1 + 0.6)) return 2; // hill
  return 0; // sky
}

// ── the FCN simulation, precomputed once (deterministic, no t dependence) ──
const SCORES = (() => {
  const S = [];
  for (let r = 0; r < N; r++) {
    const row = [];
    for (let c = 0; c < N; c++) {
      const counts = [0, 0, 0, 0];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          counts[classAt((c + (j + 0.5) / 3) / N, (r + (i + 0.5) / 3) / N)]++;
        }
      }
      row.push(counts.map((k) => k / 9));
    }
    S.push(row);
  }
  return S;
})();

function pool2(S, n) {
  const m = n / 2;
  const out = [];
  for (let r = 0; r < m; r++) {
    const row = [];
    for (let c = 0; c < m; c++) {
      const acc = [0, 0, 0, 0];
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          const s = S[r * 2 + i][c * 2 + j];
          for (let k = 0; k < 4; k++) acc[k] += s[k] / 4;
        }
      }
      row.push(acc);
    }
    out.push(row);
  }
  return out;
}
function up2(S, n) {
  const m = n * 2;
  const out = Array.from({ length: m }, () => Array.from({ length: m }, () => [0, 0, 0, 0]));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) out[r * 2 + i][c * 2 + j] = S[r][c].slice();
    }
  }
  return out;
}
const argmax = (s) => s.indexOf(Math.max(s[0], s[1], s[2], s[3]));
const S8 = pool2(SCORES, N); // encoder: 16 -> 8
const S4 = pool2(S8, N / 2); // encoder: 8 -> 4
const U8 = up2(S4, N / 4); // decoder: transposed conv 4 -> 8
const U16 = up2(U8, N / 2); // decoder: transposed conv 8 -> 16
const TRUE = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => argmax(SCORES[r][c])));
const MUSH = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => argmax(U16[r][c])));
const FUSED = Array.from({ length: N }, (_, r) =>
  Array.from({ length: N }, (_, c) => U16[r][c].map((v, k) => v + SCORES[r][c][k])));
const SHARP = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => argmax(FUSED[r][c])));
const ERRS = [];
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (MUSH[r][c] !== SHARP[r][c]) ERRS.push([r, c]);
const isBoundary = (r, c) =>
  (r > 0 && TRUE[r - 1][c] !== TRUE[r][c]) || (r < N - 1 && TRUE[r + 1][c] !== TRUE[r][c]) ||
  (c > 0 && TRUE[r][c - 1] !== TRUE[r][c]) || (c < N - 1 && TRUE[r][c + 1] !== TRUE[r][c]);

// ── camera schedule (ys keep the canvas bottom, world y 930, above screen y 1215) ──
const CAMS = {
  hook: { x: 450, y: 770, z: 1.5 },
  kit: { x: 540, y: 690, z: 1.0 },
  'why-blurry': { x: 470, y: 790, z: 1.7 },
  downsample: { x: 540, y: 700, z: 0.95 },
  coarse: { x: 540, y: 730, z: 1.2 },
  upsample: { x: 540, y: 720, z: 1.1 },
  mushy: { x: 470, y: 780, z: 1.35 },
  fuse: { x: 540, y: 710, z: 1.05 },
  conv: { x: 540, y: 700, z: 0.95 },
  lock: { x: 540, y: 690, z: 0.92 },
};

function camAt(env) {
  const i = env.beatIndex;
  const key = env.current.key;
  const cur = { ...(CAMS[key] || CAMS.lock) };
  if (key === 'downsample') cur.x = lerp(360, 700, easeInOut(clamp(env.phase(key).p)));
  const prevKey = i > 0 ? env.beats[i - 1].key : key;
  const prev = { ...(CAMS[prevKey] || cur) };
  if (prevKey === 'downsample') prev.x = lerp(360, 700, easeInOut(clamp(env.phase(prevKey).p)));
  const k = easeInOut(clamp(env.phase(key).local / 0.7));
  return { x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k), z: lerp(prev.z, cur.z, k) };
}

// ── helpers ──
function tagS(ctx, str, y, col, alpha = 1, size = 36, family = 'mono') {
  text(ctx, str, 540, y, {
    size, weight: 700, family, color: col, align: 'center', alpha,
    stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8,
  });
}

function cellRect(r, c, n) {
  const s = CANVAS.w / n;
  return [CANVAS.x + c * s, CANVAS.y + r * s, s];
}

/** The true scene as vector shapes. mode: 'full' | 'faint' | 'contours'. */
function drawTrueScene(ctx, alpha, mode = 'full') {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const [x0, y0] = cv(0, 0);
  if (mode !== 'contours') {
    // sky wash
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + CANVAS.h);
    sg.addColorStop(0, withAlpha(CLASS_COL[0], 0.95));
    sg.addColorStop(1, withAlpha(mix(CLASS_COL[0], PAPER, 0.45), 0.95));
    ctx.fillStyle = sg;
    ctx.fillRect(x0, y0, CANVAS.w, CANVAS.h);
    // sun
    const [sx, sy] = cv(0.72, 0.26);
    const rg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 0.13 * CANVAS.w);
    rg.addColorStop(0, withAlpha(CLASS_COL[1], 1));
    rg.addColorStop(1, withAlpha(CLASS_COL[1], 0.55));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.13 * CANVAS.w, 0, TAU);
    ctx.fill();
    // hill
    ctx.beginPath();
    ctx.moveTo(x0, y0 + CANVAS.h);
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const [hx, hy] = cv(u, 0.66 - 0.09 * Math.sin(u * 3.1 + 0.6));
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(x0 + CANVAS.w, y0 + CANVAS.h);
    ctx.closePath();
    ctx.fillStyle = withAlpha(CLASS_COL[2], 0.95);
    ctx.fill();
    // tree
    const [tx, ty] = cv(0.3, 0.5);
    ctx.fillStyle = withAlpha(CLASS_COL[3], 0.95);
    ctx.beginPath();
    ctx.arc(tx, ty, 0.155 * CANVAS.w, 0, TAU);
    ctx.fill();
    ctx.fillStyle = withAlpha(mix(CLASS_COL[3], WOOD, 0.55), 0.95);
    const [trx, try_] = cv(0.3, 0.5);
    ctx.fillRect(trx - 0.035 * CANVAS.w, try_, 0.07 * CANVAS.w, 0.24 * CANVAS.h);
  }
  if (mode === 'contours' || mode === 'full') {
    // smooth contours
    ctx.strokeStyle = withAlpha(INK, mode === 'contours' ? 0.55 : 0.35);
    ctx.lineWidth = mode === 'contours' ? 4 : 3;
    ctx.setLineDash(mode === 'contours' ? [14, 10] : []);
    const [sx, sy] = cv(0.72, 0.26);
    ctx.beginPath();
    ctx.arc(sx, sy, 0.13 * CANVAS.w, 0, TAU);
    ctx.stroke();
    const [tx, ty] = cv(0.3, 0.5);
    ctx.beginPath();
    ctx.arc(tx, ty, 0.155 * CANVAS.w, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const [hx, hy] = cv(u, 0.66 - 0.09 * Math.sin(u * 3.1 + 0.6));
      i ? ctx.lineTo(hx, hy) : ctx.moveTo(hx, hy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** Cream paper with texture, inside the easel frame. */
function drawPaper(ctx, dim = 0) {
  ctx.save();
  const g = ctx.createLinearGradient(0, CANVAS.y, 0, CANVAS.y + CANVAS.h);
  g.addColorStop(0, PAPER);
  g.addColorStop(1, PAPER_D);
  rr(ctx, CANVAS.x, CANVAS.y, CANVAS.w, CANVAS.h, 6);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, CANVAS.x, CANVAS.y, CANVAS.w, CANVAS.h, 6);
  ctx.clip();
  const R = rng(113);
  ctx.fillStyle = 'rgba(90,80,60,0.05)';
  for (let i = 0; i < 220; i++) ctx.fillRect(CANVAS.x + R() * CANVAS.w, CANVAS.y + R() * CANVAS.h, 2.5, 2.5);
  // soft watercolor washes
  [[0.25, 0.3, CLASS_COL[0]], [0.75, 0.7, CLASS_COL[2]], [0.5, 0.5, CLASS_COL[3]]].forEach(([u, v, col]) => {
    const [wx, wy] = cv(u, v);
    const wg = ctx.createRadialGradient(wx, wy, 10, wx, wy, 260);
    wg.addColorStop(0, withAlpha(col, 0.07));
    wg.addColorStop(1, withAlpha(col, 0));
    ctx.fillStyle = wg;
    ctx.fillRect(CANVAS.x, CANVAS.y, CANVAS.w, CANVAS.h);
  });
  if (dim > 0) {
    ctx.fillStyle = `rgba(16,18,26,${dim})`;
    ctx.fillRect(CANVAS.x, CANVAS.y, CANVAS.w, CANVAS.h);
  }
  ctx.restore();
  // frame
  ctx.strokeStyle = WOOD_L;
  ctx.lineWidth = 10;
  rr(ctx, CANVAS.x - 5, CANVAS.y - 5, CANVAS.w + 10, CANVAS.h + 10, 8);
  ctx.stroke();
  ctx.restore();
}

function drawEasel(ctx) {
  // legs
  ctx.fillStyle = WOOD;
  [[CANVAS.x + 60, CANVAS.x - 40], [CANVAS.x + CANVAS.w - 60, CANVAS.x + CANVAS.w + 40]].forEach(([topX, botX]) => {
    ctx.beginPath();
    ctx.moveTo(topX - 13, 930);
    ctx.lineTo(topX + 13, 930);
    ctx.lineTo(botX + 17, 1180);
    ctx.lineTo(botX - 17, 1180);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = WOOD_L;
  ctx.fillRect(CANVAS.x + CANVAS.w / 2 - 11, 930, 22, 250);
  // ledge
  const lg = ctx.createLinearGradient(0, 930, 0, 962);
  lg.addColorStop(0, WOOD_L);
  lg.addColorStop(1, WOOD);
  ctx.fillStyle = lg;
  rr(ctx, CANVAS.x - 36, 930, CANVAS.w + 72, 32, 8);
  ctx.fill();
  // top clamp
  ctx.fillStyle = WOOD_L;
  rr(ctx, CANVAS.x + CANVAS.w / 2 - 40, 244, 80, 30, 8);
  ctx.fill();
}

function drawStudio(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0D1119');
  g.addColorStop(0.55, '#0A0D14');
  g.addColorStop(1, '#07080D');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // window light beam from upper left
  const lg = ctx.createLinearGradient(0, 0, 0, 1200);
  lg.addColorStop(0, 'rgba(220,230,240,0.07)');
  lg.addColorStop(1, 'rgba(220,230,240,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(120, -20);
  ctx.lineTo(360, -20);
  ctx.lineTo(700, 1200);
  ctx.lineTo(40, 1200);
  ctx.closePath();
  ctx.fill();
  // window frame hint
  ctx.strokeStyle = 'rgba(220,230,240,0.08)';
  ctx.lineWidth = 6;
  ctx.strokeRect(60, 40, 320, 260);
  ctx.beginPath();
  ctx.moveTo(220, 40);
  ctx.lineTo(220, 300);
  ctx.moveTo(60, 170);
  ctx.lineTo(380, 170);
  ctx.stroke();
  // floor fade
  const fg = ctx.createLinearGradient(0, 1000, 0, 1200);
  fg.addColorStop(0, 'rgba(7,8,13,0)');
  fg.addColorStop(1, 'rgba(7,8,13,0.95)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 1000, W, 200);
  ctx.fillStyle = '#07080D';
  ctx.fillRect(0, 1200, W, H - 1200);
}

function drawBrush(ctx, x, y, ang, s = 1, tipCol = CLASS_COL[0]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  // handle
  const hg = ctx.createLinearGradient(0, -70, 0, 0);
  hg.addColorStop(0, WOOD_L);
  hg.addColorStop(1, WOOD);
  ctx.fillStyle = hg;
  rr(ctx, -9, -86, 18, 66, 8);
  ctx.fill();
  // ferrule
  ctx.fillStyle = '#9AA0A8';
  rr(ctx, -11, -24, 22, 18, 4);
  ctx.fill();
  // bristles
  ctx.fillStyle = '#3A3128';
  ctx.beginPath();
  ctx.moveTo(-11, -6);
  ctx.lineTo(11, -6);
  ctx.lineTo(6, 26);
  ctx.lineTo(-6, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = withAlpha(tipCol, 0.9);
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.lineTo(6, 14);
  ctx.lineTo(4, 27);
  ctx.lineTo(-4, 27);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** n x n grid over the canvas; colorFn(r,c) -> [color, alpha] or null to skip. */
function drawGrid(ctx, n, colorFn, opts = {}) {
  const { lineCol = withAlpha(INK, 0.25), lineW = 2, radius = 4, inset = 1.5 } = opts;
  const s = CANVAS.w / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const res = colorFn(r, c);
      if (!res) continue;
      const [col, alpha] = res;
      const [x, y] = cellRect(r, c, n);
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.fillStyle = col;
      rr(ctx, x + inset, y + inset, s - inset * 2, s - inset * 2, radius);
      ctx.fill();
      if (lineW > 0) {
        ctx.strokeStyle = lineCol;
        ctx.lineWidth = lineW;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/** Transposed-conv morph: fine cells slide out from their parent cell centres. */
function drawMorph(ctx, fromN, toN, p, scoreGrid) {
  const k = easeOut(clamp(p));
  const fine = CANVAS.w / toN;
  const coarse = CANVAS.w / fromN;
  for (let r = 0; r < toN; r++) {
    for (let c = 0; c < toN; c++) {
      const [px, py] = cv((Math.floor(c / 2) + 0.5) / fromN, (Math.floor(r / 2) + 0.5) / fromN);
      const [fx, fy] = cv((c + 0.5) / toN, (r + 0.5) / toN);
      const x = lerp(px, fx, k);
      const y = lerp(py, fy, k);
      const s = lerp(coarse * 0.94, fine * 0.92, k);
      ctx.fillStyle = withAlpha(CLASS_COL[argmax(scoreGrid[r][c])], 0.92);
      rr(ctx, x - s / 2, y - s / 2, s, s, 5);
      ctx.fill();
      ctx.strokeStyle = withAlpha(INK, 0.2);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

// ── beats ──
function drawHook(ctx, t, env) {
  const P = (w, d = 0.4) => clamp(env.cue('hook', w) / d);
  drawPaper(ctx);
  drawTrueScene(ctx, 0.16, 'full');
  // paint-by-numbers outlines + region numbers
  const lineP = P('every', 0.6);
  ctx.save();
  ctx.globalAlpha *= clamp(lineP);
  drawTrueScene(ctx, 0.5, 'contours');
  ctx.restore();
  const nums = [[0.5, 0.12, 1], [0.72, 0.26, 2], [0.5, 0.86, 3], [0.3, 0.5, 4]];
  nums.forEach(([u, v, n], i) => {
    const [x, y] = cv(u, v);
    text(ctx, String(n), x, y + 14, {
      size: 44, weight: 700, family: 'mono', color: withAlpha(INK, 0.55), align: 'center',
      alpha: clamp(lineP * 1.4 - i * 0.15),
    });
  });
  // the paint wave: every cell gets its class (starts on "pixel", word two)
  const waveP = env.cue('hook', 'pixel');
  if (waveP > 0) {
    drawGrid(ctx, N, (r, c) => {
      const d = (r + c) / (2 * N);
      const p = clamp((waveP - d * 1.1) / 0.35);
      if (p <= 0) return null;
      return [CLASS_COL[TRUE[r][c]], 0.88 * p];
    }, { lineW: 0 });
  }
  // "even between the lines": boundary cells pulse
  const betP = P('between', 0.5);
  if (betP > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!isBoundary(r, c)) continue;
        const [x, y, s] = cellRect(r, c, N);
        ctx.save();
        ctx.globalAlpha *= betP * (0.35 + 0.45 * pulse);
        ctx.strokeStyle = CREAM;
        ctx.lineWidth = 3.5;
        rr(ctx, x + 3, y + 3, s - 6, s - 6, 5);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  // the brush rides the wave front
  if (waveP > 0) {
    const f = clamp(waveP / 1.6);
    const [bx, by] = cv(0.15 + f * 0.6, 0.2 + f * 0.45);
    drawBrush(ctx, bx, by - 30, -0.5 + Math.sin(t * 2) * 0.06, 1.1, CLASS_COL[TRUE[Math.min(N - 1, Math.floor((0.2 + f * 0.45) * N))][Math.min(N - 1, Math.floor((0.15 + f * 0.6) * N))]]);
  }
}

function drawKit(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('kit', w) / d);
  drawPaper(ctx);
  // the coarse 4x4 sketch (starts on "paint-by-numbers", word two)
  const sketchP = env.cue('kit', 'paintbynumbers');
  const n = 4;
  const s = CANVAS.w / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const p = clamp((sketchP - (r + c) * 0.12) / 0.4);
      if (p <= 0) continue;
      const cls = argmax(S4[r][c]);
      const [x, y] = cellRect(r, c, n);
      ctx.save();
      ctx.globalAlpha *= p;
      ctx.fillStyle = withAlpha(CLASS_COL[cls], 0.32);
      rr(ctx, x + 2, y + 2, s - 4, s - 4, 6);
      ctx.fill();
      ctx.strokeStyle = withAlpha(GRAY, 0.8);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, String(cls + 1), x + s / 2, y + s / 2 + 16, {
        size: 52, weight: 700, family: 'mono', color: withAlpha(INK, 0.6), align: 'center',
      });
      ctx.restore();
    }
  }
  // key card (screen space)
  const keyP = P('think', 0.6);
  if (keyP > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp(keyP);
    const items = CLASS_NAME.map((name, i) => ({ name, col: CLASS_COL[i], n: i + 1 }));
    const wItem = 230;
    const x0 = 540 - (wItem * 4) / 2;
    items.forEach((it, i) => {
      const x = x0 + i * wItem;
      ctx.fillStyle = withAlpha(it.col, 0.9);
      rr(ctx, x + 8, 152, 46, 46, 10);
      ctx.fill();
      ctx.strokeStyle = withAlpha(INK, 0.4);
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, `${it.n} ${it.name}`, x + 64, 186, { size: 36, weight: 700, family: 'mono', color: CREAM });
    });
    ctx.restore();
  }
}

function drawWhyBlurry(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('why-blurry', w) / d);
  drawPaper(ctx);
  // coarse sketch everywhere...
  const n = 4;
  const s = CANVAS.w / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const cls = argmax(S4[r][c]);
      const [x, y] = cellRect(r, c, n);
      ctx.fillStyle = withAlpha(CLASS_COL[cls], 0.3);
      rr(ctx, x + 2, y + 2, s - 4, s - 4, 6);
      ctx.fill();
      ctx.strokeStyle = withAlpha(GRAY, 0.7);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, String(cls + 1), x + s / 2, y + s / 2 + 16, {
        size: 52, weight: 700, family: 'mono', color: withAlpha(INK, 0.5), align: 'center',
      });
    }
  }
  // ...except inside the magnifier lens, where the true smooth scene shows
  const lensP = P('blurry', 0.5);
  if (lensP > 0) {
    const [lx, ly] = cv(0.42, 0.52);
    const R = 150 * easeOutBack(clamp(lensP));
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, R, 0, TAU);
    ctx.clip();
    ctx.fillStyle = PAPER;
    ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
    drawTrueScene(ctx, 1, 'full');
    ctx.restore();
    // lens rim + handle
    ctx.save();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(lx, ly, R, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(CREAM, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(lx, ly, R - 9, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = WOOD_L;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx + R * 0.72, ly + R * 0.72);
    ctx.lineTo(lx + R * 1.25, ly + R * 1.25);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMapPanel(ctx, x, y, n, cellPx, scores, opts = {}) {
  const { stacks = 0, alpha = 1, glowCol = null } = opts;
  // channel stacks behind (depth grows as the map shrinks)
  for (let k = stacks; k >= 1; k--) {
    ctx.save();
    ctx.globalAlpha *= 0.16 * alpha;
    ctx.fillStyle = withAlpha(CLASS_COL[0], 0.5);
    rr(ctx, x - k * 9, y - k * 9, n * cellPx, n * cellPx, 10);
    ctx.fill();
    ctx.strokeStyle = withAlpha(CREAM, 0.25);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (glowCol) {
    ctx.shadowColor = glowCol;
    ctx.shadowBlur = 24;
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const s = scores[r][c];
      const cls = argmax(s);
      const conf = Math.max(s[0], s[1], s[2], s[3]);
      ctx.fillStyle = withAlpha(CLASS_COL[cls], 0.3 + 0.65 * conf);
      rr(ctx, x + c * cellPx + 1.5, y + r * cellPx + 1.5, cellPx - 3, cellPx - 3, 4);
      ctx.fill();
      ctx.strokeStyle = withAlpha(INK, 0.22);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = withAlpha(CREAM, 0.5);
  ctx.lineWidth = 3;
  rr(ctx, x - 4, y - 4, n * cellPx + 8, n * cellPx + 8, 10);
  ctx.stroke();
  ctx.restore();
}

function drawDownsample(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('downsample', w) / d);
  drawPaper(ctx, 0.55);
  const p2 = easeOut(clamp(env.cue('downsample', 'shrinks') / 0.7));
  const p3 = easeOut(clamp(env.cue('downsample', 'trading') / 0.7));
  const stackP = P('meaning', 0.6);
  // panel 1: the photo, 16x16
  drawMapPanel(ctx, 150, 330, 16, 20, SCORES, { stacks: 1, alpha: 1 - 0.35 * P('fine', 0.5) });
  text(ctx, '16 by 16', 150 + 160, 330 + 320 + 44, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center', stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8 });
  // arrow 1 -> 2
  if (p2 > 0) {
    ctx.save();
    ctx.globalAlpha *= p2;
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(480, 490);
    ctx.lineTo(530, 490);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(518, 478);
    ctx.lineTo(532, 490);
    ctx.lineTo(518, 502);
    ctx.stroke();
    ctx.restore();
  }
  // panel 2: 8x8, slides out of panel 1
  if (p2 > 0) {
    const x = lerp(150, 540, p2);
    const y = lerp(330, 430, p2);
    drawMapPanel(ctx, x, y, 8, 34, S8, { stacks: Math.round(2 * stackP) + 1, alpha: p2 });
    text(ctx, '8 by 8', x + 136, y + 272 + 44, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center', alpha: p2, stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8 });
  }
  // arrow 2 -> 3
  if (p3 > 0) {
    ctx.save();
    ctx.globalAlpha *= p3;
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(822, 590);
    ctx.lineTo(872, 590);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(860, 578);
    ctx.lineTo(874, 590);
    ctx.lineTo(860, 602);
    ctx.stroke();
    ctx.restore();
  }
  // panel 3: 4x4, the coarse semantic map
  if (p3 > 0) {
    const x = lerp(540, 850, p3);
    const y = lerp(430, 560, p3);
    drawMapPanel(ctx, x, y, 4, 60, S4, { stacks: Math.round(4 * stackP) + 1, alpha: p3, glowCol: withAlpha(CLASS_COL[1], 0.8) });
    text(ctx, '4 by 4', x + 120, y + 240 + 44, { size: 36, weight: 700, family: 'mono', color: CLASS_COL[1], align: 'center', alpha: p3, stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8 });
  }
}

function drawCoarse(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('coarse', w) / d);
  drawPaper(ctx, 0.6);
  const popP = env.cue('coarse', 'comes');
  const n = 4;
  const s = CANVAS.w / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const p = clamp((popP - (r + c) * 0.1) / 0.35);
      if (p <= 0) continue;
      const sc = S4[r][c];
      const cls = argmax(sc);
      const conf = Math.max(sc[0], sc[1], sc[2], sc[3]);
      const [x, y] = cellRect(r, c, n);
      const k = easeOutBack(p);
      ctx.save();
      ctx.globalAlpha *= clamp(p * 1.5);
      ctx.translate(x + s / 2, y + s / 2);
      ctx.scale(k, k);
      ctx.fillStyle = withAlpha(CLASS_COL[cls], 0.92);
      rr(ctx, -s / 2 + 3, -s / 2 + 3, s - 6, s - 6, 10);
      ctx.fill();
      ctx.strokeStyle = withAlpha(INK, 0.35);
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, conf.toFixed(1), 0, 16, { size: 52, weight: 700, family: 'mono', color: withAlpha(INK, 0.85), align: 'center' });
      text(ctx, CLASS_NAME[cls], 0, 62, { size: 36, weight: 700, family: 'mono', color: withAlpha(INK, 0.6), align: 'center' });
      ctx.restore();
    }
  }
  tagS(ctx, '4 by 4 score map', 176, CREAM, P('score', 0.5), 40);
  tagS(ctx, 'low-res class evidence', 232, CLASS_COL[1], P('evidence', 0.5), 36);
}

function drawUpsample(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('upsample', w) / d);
  drawPaper(ctx, 0.6);
  const p1 = clamp(env.cue('upsample', 'stretches') / 0.8);
  const p2 = clamp(env.cue('upsample', 'transposed') / 0.8);
  if (p2 > 0) drawMorph(ctx, 8, 16, p2, U16);
  else if (p1 > 0) drawMorph(ctx, 4, 8, p1, U8);
  else {
    // static 4x4 until the stretch starts
    drawGrid(ctx, 4, (r, c) => [CLASS_COL[argmax(S4[r][c])], 0.92], { lineW: 2 });
  }
  tagS(ctx, 'transposed convolution', 176, CREAM, P('transposed', 0.5), 44, 'display');
  tagS(ctx, 'loose name: deconvolution', 234, CLASS_COL[1], P('deconvolution', 0.5), 36);
}

function drawMushy(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('mushy', w) / d);
  drawPaper(ctx, 0.35);
  // the blocky upsampled map
  drawGrid(ctx, N, (r, c) => [CLASS_COL[MUSH[r][c]], 0.9], { lineW: 1.5 });
  // the true smooth boundaries over it
  const edgeP = P('edges', 0.6);
  ctx.save();
  ctx.globalAlpha *= clamp(edgeP);
  drawTrueScene(ctx, 0.9, 'contours');
  ctx.restore();
  // boundary error cells pulse pink
  const mushP = P('mushy', 0.5);
  if (mushP > 0) {
    ERRS.forEach(([r, c], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + i * 0.7);
      const [x, y, s] = cellRect(r, c, N);
      ctx.save();
      ctx.globalAlpha *= mushP * (0.3 + 0.5 * pulse);
      ctx.fillStyle = PINK;
      rr(ctx, x + 3, y + 3, s - 6, s - 6, 5);
      ctx.fill();
      ctx.restore();
    });
  }
  tagS(ctx, 'boundary errors', 176, PINK, mushP, 40);
}

function drawFuse(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('fuse', w) / d);
  drawPaper(ctx, 0.3);
  // skip arcs flying in from earlier layers (left edge)
  const skipP = env.cue('fuse', 'skip');
  if (skipP > 0) {
    const arcs = [
      { from: [-60, 470], to: [CANVAS.x + 30, 500], col: CLASS_COL[0] },
      { from: [-60, 640], to: [CANVAS.x + 30, 640], col: CLASS_COL[3] },
      { from: [-60, 810], to: [CANVAS.x + 30, 780], col: CLASS_COL[2] },
    ];
    arcs.forEach((a, i) => {
      const p = clamp((skipP - i * 0.15) / 0.6);
      if (p <= 0) return;
      const pts = sampleBezier([a.from, [180, a.from[1]], [CANVAS.x - 120, a.to[1]], a.to], 36);
      glow(ctx, a.col, 12, () => neonPath(ctx, pts, { colour: a.col, width: 8, p, blur: 12 }));
      const f = ((t * 0.5 + i * 0.3) % 1) * p;
      const [dx, dy] = pointAlong(pts, f);
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.arc(dx, dy, 7, 0, TAU);
      ctx.fill();
    });
    // the earlier sharp map thumbnail, dissolving into the canvas
    const thumbA = clamp(skipP / 0.4) * (1 - clamp((env.cue('fuse', 'fuse') - 0.2) / 0.6));
    if (thumbA > 0) {
      ctx.save();
      ctx.globalAlpha *= thumbA;
      const tx = 60;
      const ty = 540;
      const ts = 150;
      const cell = ts / N;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          ctx.fillStyle = withAlpha(CLASS_COL[TRUE[r][c]], 0.9);
          ctx.fillRect(tx + c * cell, ty + r * cell, cell - 1, cell - 1);
        }
      }
      ctx.strokeStyle = withAlpha(CREAM, 0.6);
      ctx.lineWidth = 3;
      ctx.strokeRect(tx - 4, ty - 4, ts + 8, ts + 8);
      ctx.restore();
      text(ctx, 'earlier map', tx + ts / 2, ty + ts + 40, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center', alpha: thumbA, stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8 });
    }
  }
  // the fusion wave: coarse + fine, per cell, really added
  const fuseCue = env.cue('fuse', 'fuse');
  if (fuseCue > 0) {
    drawGrid(ctx, N, (r, c) => {
      const wp = clamp((fuseCue - c * 0.05 - r * 0.02) / 0.35);
      if (wp <= 0) return [CLASS_COL[MUSH[r][c]], 0.9];
      const col = mix(CLASS_COL[MUSH[r][c]], CLASS_COL[SHARP[r][c]], easeOut(wp));
      return [col, 0.92];
    }, { lineW: 1.5 });
  } else {
    drawGrid(ctx, N, (r, c) => [CLASS_COL[MUSH[r][c]], 0.9], { lineW: 1.5 });
  }
  // the detail brush refines the boundary
  const detP = env.cue('fuse', 'detail');
  if (detP > 0) {
    const ang = lerp(-2.4, 1.0, clamp(detP / 1.4));
    const [bx, by] = cv(0.3 + 0.155 * Math.cos(ang), 0.5 + 0.155 * Math.sin(ang));
    // sharp cells near the tip glow
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const [cx, cy] = cv((c + 0.5) / N, (r + 0.5) / N);
        const d = Math.hypot(cx - bx, cy - by);
        if (d > 90) continue;
        const [x, y, s] = cellRect(r, c, N);
        ctx.save();
        ctx.globalAlpha *= clamp(1 - d / 90) * 0.8;
        ctx.strokeStyle = CREAM;
        ctx.lineWidth = 3;
        rr(ctx, x + 3, y + 3, s - 6, s - 6, 5);
        ctx.stroke();
        ctx.restore();
      }
    }
    drawBrush(ctx, bx, by - 26, ang + Math.PI / 2, 1.0, CLASS_COL[SHARP[Math.min(N - 1, Math.max(0, Math.floor((0.5 + 0.155 * Math.sin(ang)) * N)))][Math.min(N - 1, Math.max(0, Math.floor((0.3 + 0.155 * Math.cos(ang)) * N)))]]);
  }
  tagS(ctx, 'skip connections fuse', 176, CREAM, P('skip', 0.5), 40);
  tagS(ctx, 'detail brush refines', 232, CLASS_COL[3], P('detail', 0.5), 36);
}

function drawConv(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('conv', w) / d);
  drawPaper(ctx, 0.6);
  // the OLD classifier: a rigid frame that only fits one size
  const oldA = clamp(env.cue('conv', 'old') / 0.4) * (1 - clamp(env.cue('conv', 'convolutions') / 0.5));
  if (oldA > 0) {
    ctx.save();
    ctx.globalAlpha *= oldA;
    const fx = 540;
    const fy = 540;
    const fs = 300;
    // jammed small canvas
    ctx.fillStyle = PAPER;
    rr(ctx, fx - 80, fy - 80, 160, 160, 6);
    ctx.fill();
    ctx.save();
    rr(ctx, fx - 80, fy - 80, 160, 160, 6);
    ctx.clip();
    ctx.translate(fx - 80, fy - 80);
    ctx.scale(160 / CANVAS.w, 160 / CANVAS.h);
    ctx.translate(-CANVAS.x, -CANVAS.y);
    drawTrueScene(ctx, 1, 'full');
    ctx.restore();
    // rigid ornate frame
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 14;
    rr(ctx, fx - fs / 2, fy - fs / 2, fs, fs, 10);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(BRASS, 0.5);
    ctx.lineWidth = 4;
    rr(ctx, fx - fs / 2 + 18, fy - fs / 2 + 18, fs - 36, fs - 36, 6);
    ctx.stroke();
    // red strain glow + cracks
    const crackP = clamp(env.cue('conv', 'became') / 0.5);
    ctx.strokeStyle = withAlpha('#FF6A5C', 0.5 + 0.3 * Math.sin(t * 5));
    ctx.lineWidth = 5;
    rr(ctx, fx - fs / 2 - 8, fy - fs / 2 - 8, fs + 16, fs + 16, 12);
    ctx.stroke();
    if (crackP > 0) {
      ctx.strokeStyle = '#FF6A5C';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      [[-1, -1], [1, 0.4], [0.2, 1]].forEach(([dx, dy], i) => {
        const p = clamp(crackP * 1.4 - i * 0.2);
        if (p <= 0) return;
        ctx.beginPath();
        ctx.moveTo(fx + dx * fs * 0.5, fy + dy * fs * 0.5);
        ctx.lineTo(fx + dx * fs * 0.5 - dy * 60 * p, fy + dy * fs * 0.5 + dx * 60 * p);
        ctx.lineTo(fx + dx * fs * 0.3, fy + dy * fs * 0.3);
        ctx.stroke();
      });
    }
    ctx.restore();
    text(ctx, 'one size only', fx, fy + fs / 2 + 56, { size: 36, weight: 700, family: 'mono', color: '#FF6A5C', align: 'center', alpha: oldA, stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8 });
  }
  // two canvases of different sizes, same sliding conv window
  const winP = clamp(env.cue('conv', 'any') / 1.2);
  if (winP > 0 || env.cue('conv', 'convolutions') > 0) {
    const wp = easeInOut(clamp(Math.max(winP, env.cue('conv', 'convolutions') / 1.2)));
    const minis = [
      { x: 140, y: 360, w: 340, h: 170, label: 'wide canvas' },
      { x: 640, y: 330, w: 170, h: 340, label: 'tall canvas' },
    ];
    minis.forEach((m, i) => {
      ctx.save();
      ctx.fillStyle = PAPER;
      rr(ctx, m.x, m.y, m.w, m.h, 6);
      ctx.fill();
      ctx.save();
      rr(ctx, m.x, m.y, m.w, m.h, 6);
      ctx.clip();
      // uniform scale + centre crop: the scene never distorts
      const sc = Math.max(m.w / CANVAS.w, m.h / CANVAS.h);
      ctx.translate(m.x + m.w / 2, m.y + m.h / 2);
      ctx.scale(sc, sc);
      ctx.translate(-(CANVAS.x + CANVAS.w / 2), -(CANVAS.y + CANVAS.h / 2));
      drawTrueScene(ctx, 1, 'full');
      ctx.restore();
      ctx.strokeStyle = WOOD_L;
      ctx.lineWidth = 6;
      rr(ctx, m.x - 3, m.y - 3, m.w + 6, m.h + 6, 8);
      ctx.stroke();
      // the same conv window sliding over each
      const ws = 90;
      const wx = i === 0 ? lerp(m.x + 10, m.x + m.w - ws - 10, wp) : m.x + (m.w - ws) / 2;
      const wy = i === 0 ? m.y + (m.h - ws) / 2 : lerp(m.y + 10, m.y + m.h - ws - 10, wp);
      ctx.strokeStyle = CLASS_COL[1];
      ctx.lineWidth = 5;
      rr(ctx, wx, wy, ws, ws, 8);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(CLASS_COL[1], 0.5);
      ctx.lineWidth = 2;
      for (let k = 1; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(wx + (ws / 3) * k, wy);
        ctx.lineTo(wx + (ws / 3) * k, wy + ws);
        ctx.moveTo(wx, wy + (ws / 3) * k);
        ctx.lineTo(wx + ws, wy + (ws / 3) * k);
        ctx.stroke();
      }
      ctx.restore();
      text(ctx, m.label, m.x + m.w / 2, m.y + m.h + 44, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center', stroke: 'rgba(10,12,18,0.85)', strokeWidth: 8 });
    });
  }
  // trained end to end: one unbroken thread from input to output
  const endP = clamp(env.cue('conv', 'end') / 0.7);
  if (endP > 0) {
    const pts = sampleBezier([[130, 840], [400, 780], [680, 900], [950, 840]], 48);
    glow(ctx, CLASS_COL[1], 14, () => neonPath(ctx, pts, { colour: CLASS_COL[1], width: 7, p: endP, blur: 14 }));
    const [dx, dy] = pointAlong(pts, (t * 0.4) % 1 * endP);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(dx, dy, 8, 0, TAU);
    ctx.fill();
    // input photo icon + output map icon
    ctx.save();
    ctx.globalAlpha *= endP;
    ctx.fillStyle = PAPER;
    rr(ctx, 96, 800, 68, 68, 8);
    ctx.fill();
    ctx.fillStyle = withAlpha(CLASS_COL[0], 0.9);
    ctx.fillRect(102, 806, 56, 30);
    ctx.fillStyle = withAlpha(CLASS_COL[2], 0.9);
    ctx.fillRect(102, 836, 56, 26);
    ctx.fillStyle = withAlpha(CLASS_COL[1], 0.9);
    ctx.beginPath();
    ctx.arc(140, 820, 9, 0, TAU);
    ctx.fill();
    // output map icon
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = withAlpha(CLASS_COL[argmax(S4[r][c])], 0.95);
        ctx.fillRect(916 + c * 17, 800 + r * 17, 15, 15);
      }
    }
    ctx.strokeStyle = withAlpha(CREAM, 0.6);
    ctx.lineWidth = 3;
    ctx.strokeRect(912, 796, 76, 76);
    ctx.restore();
  }
  tagS(ctx, 'any size canvas', 176, CREAM, P('any', 0.5), 40);
  tagS(ctx, 'trained end to end', 232, CLASS_COL[1], P('end', 0.5), 36);
}

function drawLock(ctx, t, env) {
  const P = (w, d = 0.5) => clamp(env.cue('lock', w) / d);
  drawPaper(ctx);
  // the finished painting: every cell painted with its fused class, full bleed
  drawGrid(ctx, N, (r, c) => [CLASS_COL[SHARP[r][c]], 0.97], { lineW: 0, inset: 0.5, radius: 2 });
  // watercolor texture over the paint
  ctx.save();
  rr(ctx, CANVAS.x, CANVAS.y, CANVAS.w, CANVAS.h, 6);
  ctx.clip();
  const R = rng(213);
  for (let i = 0; i < 14; i++) {
    const [wx, wy] = cv(R(), R());
    const wg = ctx.createRadialGradient(wx, wy, 4, wx, wy, 60 + R() * 120);
    wg.addColorStop(0, `rgba(255,255,255,${0.05 + R() * 0.05})`);
    wg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(CANVAS.x, CANVAS.y, CANVAS.w, CANVAS.h);
  }
  ctx.restore();
  // crisp boundaries snap in
  const sharpP = P('sharp', 0.6);
  ctx.save();
  ctx.globalAlpha *= 0.3 + 0.5 * clamp(sharpP);
  if (sharpP > 0) {
    ctx.shadowColor = withAlpha(CREAM, 0.8);
    ctx.shadowBlur = 12 * clamp(sharpP);
  }
  drawTrueScene(ctx, 1, 'contours');
  ctx.restore();
  // re-stroke contours softly for crispness
  ctx.save();
  ctx.globalAlpha *= clamp(sharpP) * 0.6;
  ctx.strokeStyle = withAlpha(INK, 0.4);
  ctx.lineWidth = 4;
  const [sx, sy] = cv(0.72, 0.26);
  ctx.beginPath();
  ctx.arc(sx, sy, 0.13 * CANVAS.w, 0, TAU);
  ctx.stroke();
  const [tx, ty] = cv(0.3, 0.5);
  ctx.beginPath();
  ctx.arc(tx, ty, 0.155 * CANVAS.w, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const [hx, hy] = cv(u, 0.66 - 0.09 * Math.sin(u * 3.1 + 0.6));
    i ? ctx.lineTo(hx, hy) : ctx.moveTo(hx, hy);
  }
  ctx.stroke();
  ctx.restore();
  // brush resting on the ledge
  drawBrush(ctx, CANVAS.x + CANVAS.w - 90, 916, 1.35, 1.0, CLASS_COL[3]);
}

/** Screen-space closing type (drawn after the camera restore). */
function drawLockType(ctx, env) {
  const P = (w, d = 0.5) => clamp(env.cue('lock', w) / d);
  bigType(ctx, 'FULLY CONVOLUTIONAL', 540, 235, { size: 62, color: CREAM, p: P('fully', 0.6), mode: 'rise' });
  bigType(ctx, 'EVERY PIXEL PAINTED', 540, 315, { size: 44, color: CLASS_COL[0], p: P('painted', 0.5), mode: 'rise' });
  bigType(ctx, 'EVERY BOUNDARY SHARP', 540, 375, { size: 44, color: CLASS_COL[2], p: P('sharp', 0.5), mode: 'rise', glowColor: CLASS_COL[2], glowBlur: 16 });
}

// ── the scene ──
export default defineVideo({
  id: 113,
  accent: 'sky',
  backdrop: false,
  draw(ctx, t, env) {
    const key = env.current.key;
    drawStudio(ctx, t);
    const cam = camAt(env);
    ctx.save();
    camera(ctx, { zoom: cam.z, x: cam.x, y: cam.y, t });
    drawEasel(ctx);
    if (key === 'hook') drawHook(ctx, t, env);
    else if (key === 'kit') drawKit(ctx, t, env);
    else if (key === 'why-blurry') drawWhyBlurry(ctx, t, env);
    else if (key === 'downsample') drawDownsample(ctx, t, env);
    else if (key === 'coarse') drawCoarse(ctx, t, env);
    else if (key === 'upsample') drawUpsample(ctx, t, env);
    else if (key === 'mushy') drawMushy(ctx, t, env);
    else if (key === 'fuse') drawFuse(ctx, t, env);
    else if (key === 'conv') drawConv(ctx, t, env);
    else if (key === 'lock') drawLock(ctx, t, env);
    ctx.restore();

    if (key === 'lock') drawLockType(ctx, env);

    // screen-space dust in the light beam
    particles(ctx, t, { n: 30, seed: 113, colour: '#DCE6F0', area: [0, 120, W, 980], speed: 10, size: 2.4, alpha: 0.16, dir: [0.2, -1] });
    // safety scrim: caption band and meta band stay dark under any camera
    const scrim = ctx.createLinearGradient(0, 1180, 0, 1215);
    scrim.addColorStop(0, 'rgba(7,8,13,0)');
    scrim.addColorStop(1, 'rgba(7,8,13,1)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 1180, W, H - 1180);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.045);
  },
});
