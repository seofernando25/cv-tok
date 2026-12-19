// Q138 · "Two cities, one attention bill" — format: window-vs-whole.
// World: a night-time architectural model, split down the middle. Left (blue): the old city,
// global attention — every token building wired to every other, the web really is all N² pairs
// (a deterministic sample of 64 buildings stands in for the 4096 tokens; the counters are exact).
// Right (orange): the new city, Swin — four window pods, attention only inside each pod,
// plus shifted-window bridges during the monthly mixer. All timings key off env phases.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, rng, text, rr, vignette, grain, commas,
} from '../lib/kit.js';

const BLUE = '#4DA8FF';
const ORANGE = '#FF7A45';
const INK = '#F4F1EA';
const DIM = '#8A8D9C';
const FAINT = 'rgba(255,255,255,0.08)';
const N_TOKENS = 4096;
const W_WINDOW = 49;
const GLOBAL_PAIRS = N_TOKENS * N_TOKENS;      // 16,777,216
const WINDOW_PAIRS = N_TOKENS * W_WINDOW;      // 200,704
const RATIO = GLOBAL_PAIRS / WINDOW_PAIRS;     // ~83.6 → "about 84x"

// ── left city: 8x8 token buildings ───────────────────────────────────────────
const LC = { x0: 112, y0: 332, dx: 54, dy: 78 };
const leftPos = (i) => [LC.x0 + (i % 8) * LC.dx, LC.y0 + ((i / 8) | 0) * LC.dy];

const PAIRS = (() => {
  const p = [];
  for (let i = 0; i < 64; i++) for (let j = i + 1; j < 64; j++) p.push([i, j]);
  const r = rng(138);
  for (let i = p.length - 1; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
  }
  return p;
})();

// ── right city: 4 window pods, 4x4 dots each ─────────────────────────────────
const PODS = [{ x: 570, y: 310 }, { x: 800, y: 310 }, { x: 570, y: 600 }, { x: 800, y: 600 }];
const PW = 210;
const PH = 270;
const podDot = (pi, i) => [PODS[pi].x + 32 + (i % 4) * 46, PODS[pi].y + 40 + ((i / 4) | 0) * 56];
const POD_PAIRS = [0, 1, 2, 3].map((pi) => {
  const p = [];
  for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) p.push([i, j]);
  return p;
});

// shifted-window bridges between adjacent pods
const BRIDGES = (() => {
  const b = [];
  for (let r = 0; r < 4; r++) {
    b.push({ a: podDot(0, r * 4 + 3), b: podDot(1, r * 4) });       // top row, horizontal
    b.push({ a: podDot(2, r * 4 + 3), b: podDot(3, r * 4) });       // bottom row, horizontal
  }
  for (let c = 0; c < 4; c++) {
    b.push({ a: podDot(0, 12 + c), b: podDot(2, c) });              // left column, vertical
    b.push({ a: podDot(1, 12 + c), b: podDot(3, c) });              // right column, vertical
  }
  return b.map((br) => ({
    ...br,
    cx: (br.a[0] + br.b[0]) / 2 + (br.a[1] === br.b[1] ? 0 : 26),
    cy: (br.a[1] + br.b[1]) / 2 + (br.a[1] === br.b[1] ? -30 : 0),
  }));
})();

// ── helpers ──────────────────────────────────────────────────────────────────
function label(ctx, str, x, y, o = {}) {
  const { size = 36, col = DIM, align = 'center', alpha = 1, weight = 700, family = 'mono', blur = 0 } = o;
  if (alpha <= 0) return;
  ctx.save();
  if (blur) { ctx.shadowColor = col; ctx.shadowBlur = blur; }
  text(ctx, str, x, y, { size, family, weight, color: col, align, alpha });
  ctx.restore();
}

function building(ctx, x, y, lit, alpha, scale = 1) {
  if (alpha <= 0 || scale <= 0) return;
  const w = 28 * scale;
  const h = 38 * scale;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  rr(ctx, -w / 2, -h, w, h, 4);
  ctx.fillStyle = lit ? 'rgba(77,168,255,0.20)' : '#0C1524';
  ctx.fill();
  ctx.strokeStyle = lit ? BLUE : 'rgba(77,168,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // roof line + antenna
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 3, -h);
  ctx.lineTo(w / 2 + 3, -h);
  ctx.stroke();
  if (lit) {
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(0, -h - 10 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function podDotSq(ctx, x, y, lit, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x - 10, y - 10, 20, 20, 5);
  ctx.fillStyle = lit ? 'rgba(255,122,69,0.28)' : '#1A0F0A';
  ctx.fill();
  ctx.strokeStyle = lit ? ORANGE : 'rgba(255,122,69,0.40)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ── scene parts ──────────────────────────────────────────────────────────────
function drawHeader(ctx, env) {
  const p = easeOut(clamp(env.phase('hook').local / 0.7));
  // divider
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(540, 150);
  ctx.lineTo(540, 1150);
  ctx.stroke();
  ctx.restore();
  // VS badge
  ctx.save();
  ctx.globalAlpha = p;
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(540, 182, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  label(ctx, 'VS', 540, 194, { size: 36, col: DIM, alpha: p });
  label(ctx, 'OLD CITY', 280, 182, { size: 44, col: BLUE, alpha: p, blur: 12, family: 'display' });
  label(ctx, 'GLOBAL · N = 4096 TOKENS', 280, 238, { size: 36, col: 'rgba(77,168,255,0.55)', alpha: p });
  label(ctx, 'NEW CITY', 790, 182, { size: 44, col: ORANGE, alpha: p, blur: 12, family: 'display' });
  label(ctx, 'WINDOWS OF 49 · 7 x 7', 790, 238, { size: 36, col: 'rgba(255,122,69,0.55)', alpha: p });
}

function leftState(env) {
  // web reveal fraction + alpha of the whole left half
  const k = env.key;
  let reveal = 1;
  let alpha = 1;
  if (k === 'hook') {
    reveal = 0.30 * easeOut(clamp(env.phase('hook').local / (env.phase('hook').dur * 0.9)));
  } else if (k === 'old-city') {
    const ph = env.phase('old-city');
    reveal = lerp(0.30, 1, easeOut(clamp(ph.local / (ph.dur * 0.75))));
  } else if (k === 'new-city') alpha = 0.30;
  else if (k === 'savings') alpha = 0.12;
  else if (k === 'mixer-q' || k === 'mixer') alpha = 0.14;
  else if (k === 'lock') alpha = 0.10;
  return { reveal, alpha };
}

function drawLeftCity(ctx, t, env) {
  const { reveal, alpha } = leftState(env);
  if (alpha <= 0) return;
  const hookP = env.phase('hook');
  const roar = env.is('hook', 'old-city', 'count') ? 0.5 + 0.5 * Math.sin(t * 9.3) : 0.25;
  // buildings
  for (let i = 0; i < 64; i++) {
    const [x, y] = leftPos(i);
    let pop = 1;
    if (env.is('hook')) pop = easeOutBack(clamp((hookP.local - i * 0.022) / 0.35));
    const lit = reveal > 0.05 && (i % 3 !== 0 || roar > 0.6);
    building(ctx, x, y, lit, alpha * clamp(pop * 1.2), Math.max(0.01, pop));
  }
  // the all-pairs web, batched into one path
  const K = Math.floor(PAIRS.length * clamp(reveal));
  if (K > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * (0.10 + 0.10 * roar);
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < K; i++) {
      const [a, b] = PAIRS[i];
      const pa = leftPos(a);
      const pb = leftPos(b);
      ctx.moveTo(pa[0], pa[1] - 19);
      ctx.lineTo(pb[0], pb[1] - 19);
    }
    ctx.stroke();
    ctx.restore();
  }
  // roar arcs
  if (env.is('hook', 'old-city', 'count')) {
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const r = ((t * 150 + k * 107) % 330) + 30;
      ctx.globalAlpha = alpha * 0.14 * (1 - r / 360);
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(280, 600, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function rightState(env) {
  const k = env.key;
  if (k === 'hook' || k === 'old-city' || k === 'count') return { podAlpha: 0.14, dotAlpha: 0, webP: 0, alpha: 1 };
  if (k === 'new-city') {
    const ph = env.phase('new-city');
    return { podAlpha: 1, dotAlpha: 1, webP: easeOut(clamp(ph.local / (ph.dur * 0.7))), alpha: 1, stagger: ph.local };
  }
  if (k === 'savings') return { podAlpha: 1, dotAlpha: 1, webP: 1, alpha: 0.35 };
  if (k === 'lock') return { podAlpha: 1, dotAlpha: 1, webP: 1, alpha: 0.12 };
  return { podAlpha: 1, dotAlpha: 1, webP: 1, alpha: 1 }; // mixer-q, mixer
}

function drawRightCity(ctx, t, env) {
  const st = rightState(env);
  if (st.alpha <= 0) return;
  for (let pi = 0; pi < 4; pi++) {
    let pop = 1;
    if (env.is('new-city')) pop = easeOutBack(clamp((st.stagger - pi * 0.18) / 0.4));
    const pa = st.podAlpha * st.alpha * clamp(pop * 1.2);
    if (pa <= 0) continue;
    ctx.save();
    ctx.globalAlpha = pa;
    rr(ctx, PODS[pi].x, PODS[pi].y, PW, PH, 18);
    ctx.fillStyle = 'rgba(255,122,69,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,69,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    // dots
    for (let i = 0; i < 16; i++) {
      const [x, y] = podDot(pi, i);
      podDotSq(ctx, x, y, st.webP > 0.1, st.dotAlpha * st.alpha * clamp(pop * 1.2));
    }
    // internal web
    const K = Math.floor(POD_PAIRS[pi].length * clamp(st.webP));
    if (K > 0) {
      ctx.save();
      ctx.globalAlpha = 0.22 * st.alpha * clamp(pop);
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < K; i++) {
        const [a, b] = POD_PAIRS[pi][i];
        const pa2 = podDot(pi, a);
        const pb2 = podDot(pi, b);
        ctx.moveTo(pa2[0], pa2[1]);
        ctx.lineTo(pb2[0], pb2[1]);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawCounters(ctx, env) {
  const k = env.key;
  // the mixer beats hand the bottom strip over to the block pills
  if (k === 'mixer-q' || k === 'mixer') return;
  const leftA = k === 'hook' ? 0.5 : leftState(env).alpha;
  const rightA = rightState(env).alpha * (env.reached('new-city') ? 1 : 0);
  // left counter
  let lv = 0;
  if (env.reached('count')) lv = GLOBAL_PAIRS;
  else if (env.is('old-city')) lv = Math.round(GLOBAL_PAIRS * easeOut(clamp(env.phase('old-city').local / (env.phase('old-city').dur * 0.85))));
  label(ctx, 'PAIRS', 280, 975, { size: 36, col: 'rgba(77,168,255,0.6)', alpha: leftA });
  label(ctx, commas(lv), 280, 1055, { size: 64, col: BLUE, alpha: leftA, blur: 14 });
  label(ctx, '4096 x 4096', 280, 1115, { size: 36, col: DIM, alpha: leftA * 0.8 });
  // count-beat landing flash
  if (env.is('count')) {
    const fl = 1 - clamp(env.phase('count').local / 0.6);
    if (fl > 0) {
      ctx.save();
      ctx.globalAlpha = fl * 0.5;
      ctx.fillStyle = BLUE;
      rr(ctx, 80, 1000, 400, 80, 16);
      ctx.fill();
      ctx.restore();
    }
  }
  // right counter
  if (rightA > 0) {
    let rv = WINDOW_PAIRS;
    if (env.is('new-city')) rv = Math.round(WINDOW_PAIRS * easeOut(clamp(env.phase('new-city').local / (env.phase('new-city').dur * 0.8))));
    label(ctx, 'PAIRS', 790, 975, { size: 36, col: 'rgba(255,122,69,0.6)', alpha: rightA });
    label(ctx, commas(rv), 790, 1055, { size: 64, col: ORANGE, alpha: rightA, blur: 14 });
    label(ctx, '4096 x 49', 790, 1115, { size: 36, col: DIM, alpha: rightA * 0.8 });
  }
}

function drawSavings(ctx, env) {
  if (!env.is('savings')) return;
  const ph = env.phase('savings');
  const p = easeOut(clamp(ph.local / 0.6));
  ctx.save();
  ctx.globalAlpha = 0.88 * p;
  ctx.fillStyle = '#05070C';
  rr(ctx, 110, 510, W - 220, 400, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  label(ctx, 'THE ATTENTION BILL', W / 2, 575, { size: 40, col: INK, alpha: p, family: 'display' });
  // global bar
  const bp = easeOut(clamp((ph.local - 0.3) / 0.7));
  label(ctx, 'GLOBAL · N x N', 160, 655, { size: 36, col: 'rgba(77,168,255,0.8)', align: 'left', alpha: p });
  label(ctx, commas(GLOBAL_PAIRS), 920, 655, { size: 36, col: BLUE, align: 'right', alpha: p });
  ctx.save();
  ctx.globalAlpha = p;
  rr(ctx, 160, 675, 760 * bp, 40, 8);
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.restore();
  // window bar (same scale: a sliver)
  label(ctx, 'WINDOW · N x w', 160, 765, { size: 36, col: 'rgba(255,122,69,0.8)', align: 'left', alpha: p });
  label(ctx, commas(WINDOW_PAIRS), 920, 765, { size: 36, col: ORANGE, align: 'right', alpha: p });
  ctx.save();
  ctx.globalAlpha = p;
  rr(ctx, 160, 785, Math.max(3, (760 / RATIO) * bp), 40, 4);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  ctx.restore();
  label(ctx, 'SAME SCALE', 160, 855, { size: 36, col: DIM, align: 'left', alpha: p * 0.8 });
  const sp = easeOutBack(clamp((ph.local - 1.1) / 0.5));
  label(ctx, 'ABOUT 84x FEWER', W / 2 + 120, 862, { size: 54, col: INK, alpha: clamp(sp), blur: 16, family: 'display' });
}

function drawMixerQ(ctx, t, env) {
  if (!env.is('mixer-q')) return;
  const ph = env.phase('mixer-q');
  // a news packet tries to leave the top-left pod and bounces off the window boundary
  const q = (ph.local * 0.9) % 2;
  const pos = q < 1 ? q : 2 - q;
  const x0 = PODS[0].x + PW / 2;
  const x1 = PODS[0].x + PW - 16;
  const x = lerp(x0, x1, pos);
  const y = PODS[0].y + PH / 2;
  ctx.save();
  ctx.fillStyle = INK;
  ctx.shadowColor = ORANGE;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (pos > 0.88) {
    const rp = (pos - 0.88) / 0.12;
    ctx.save();
    ctx.globalAlpha = (1 - rp) * 0.8;
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x1, y, 10 + rp * 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    label(ctx, 'BLOCKED', PODS[0].x + PW / 2, PODS[0].y + 44, { size: 36, col: ORANGE, alpha: 1 - rp * 0.5, blur: 10 });
  }
  label(ctx, 'NEWS CANNOT CROSS THE STREET', W / 2, 1000, { size: 36, col: DIM, alpha: easeOut(clamp(ph.local / 0.5)) });
}

function drawMixer(ctx, t, env) {
  if (!env.is('mixer')) return;
  const ph = env.phase('mixer');
  // bridges draw on, staggered
  for (let i = 0; i < BRIDGES.length; i++) {
    const bp = easeOut(clamp((ph.local - i * 0.05) / 0.45));
    if (bp <= 0) continue;
    const br = BRIDGES[i];
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = ORANGE;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(br.a[0], br.a[1]);
    ctx.quadraticCurveTo(br.cx, br.cy, lerp(br.a[0], br.b[0], bp), lerp(br.a[1], br.b[1], bp));
    ctx.stroke();
    ctx.restore();
    // visitor packet crossing the bridge
    if (bp >= 1) {
      const f = (t * 0.55 + i * 0.17) % 1;
      const ix = lerp(br.a[0], br.b[0], f);
      const iy = lerp(br.a[1], br.b[1], f) + Math.sin(f * Math.PI) * -24;
      ctx.save();
      ctx.fillStyle = INK;
      ctx.shadowColor = ORANGE;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(ix, iy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  label(ctx, 'SHIFTED WINDOWS · THE MONTHLY MIXER', W / 2, 930, { size: 36, col: ORANGE, alpha: easeOut(clamp(ph.local / 0.5)), blur: 8 });
  // alternating blocks
  const active = Math.floor(t / 1.1) % 2;
  const pills = ['BLOCK 1 · W-MSA', 'BLOCK 2 · SW-MSA'];
  for (let i = 0; i < 2; i++) {
    const y = 985 + i * 66;
    const on = active === i;
    ctx.save();
    ctx.globalAlpha = on ? 1 : 0.45;
    rr(ctx, W / 2 - 190, y - 40, 380, 56, 28);
    ctx.fillStyle = on ? 'rgba(255,122,69,0.22)' : 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = on ? ORANGE : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    label(ctx, pills[i], W / 2, y, { size: 36, col: on ? INK : DIM, alpha: on ? 1 : 0.6 });
  }
}

function drawLock(ctx, env) {
  if (!env.is('lock')) return;
  const ph = env.phase('lock');
  const p = easeOut(clamp(ph.local / 0.6));
  ctx.save();
  ctx.globalAlpha = 0.85 * p;
  ctx.fillStyle = '#05070C';
  rr(ctx, 90, 540, W - 180, 330, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  label(ctx, 'SAME TOKENS. SAME CITY.', W / 2, 640, { size: 54, col: INK, alpha: p, family: 'display' });
  const p2 = easeOutBack(clamp((ph.local - 0.5) / 0.5));
  label(ctx, '84x FEWER CONVERSATIONS.', W / 2, 730, { size: 60, col: ORANGE, alpha: clamp(p2), blur: 18, family: 'display' });
  label(ctx, 'THAT IS THE WHOLE TRICK', W / 2, 810, { size: 36, col: DIM, alpha: easeOut(clamp((ph.local - 0.9) / 0.5)) });
}

// ── scene ────────────────────────────────────────────────────────────────────
export default defineVideo({
  id: 138,
  backdrop: false,
  draw(ctx, t, env) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#080B12');
    g.addColorStop(1, '#04060B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    drawHeader(ctx, env);
    drawLeftCity(ctx, t, env);
    drawRightCity(ctx, t, env);
    drawCounters(ctx, env);
    drawSavings(ctx, env);
    drawMixerQ(ctx, t, env);
    drawMixer(ctx, t, env);
    drawLock(ctx, env);
    label(ctx, 'DOTS ARE A SAMPLE · COUNTERS ARE EXACT', W / 2, 1150, { size: 36, col: 'rgba(138,141,156,0.55)' });
    vignette(ctx, 0.45);
    grain(ctx, t, 0.025);
  },
});
