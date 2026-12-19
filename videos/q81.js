// Q81 · "Twelve Musicians, One Score" — format: orchestra-pit. Multi-head attention as an orchestra.
// World: velvet violet pit, gold serif type, a top-down seating chart whose 12 sections are the 12 heads.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, camera, grain, vignette, glow,
} from '../lib/kit.js';

const SERIF = "Georgia, 'Times New Roman', serif";
const GOLD = '#F2C14E';
const GOLD2 = '#FFE7A8';
const CREAM = '#FFF4DC';
const CX = W / 2;
const NH = 12;
const sec = (i, l = 66, a = 1) => `hsla(${(38 + i * 29) % 360},86%,${l}%,${a})`;

// ── attention maps drawn on the music stands (real row-softmaxed 8×8 patterns) ─────────────
const N = 8;
function norm(m) { return m.map((r) => { const s = r.reduce((a, b) => a + b, 0); return r.map((v) => v / s); }); }
const MAPS = {
  near: norm(Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => Math.exp(-Math.abs(i - j) * 1.3)))),
  far: norm(Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => 0.04 + (j === (i + 4) % N ? 1 : 0) + (j === (i + 3) % N ? 0.25 : 0)))),
  gram: norm(Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => 0.05 + (j === [1, 0, 3, 2, 5, 4, 7, 6][i] ? 1 : 0) + (j === 0 && i > 1 ? 0.3 : 0)))),
};
function heat(ctx, x, y, s, m, hue, alpha = 1, scan = 1) {
  const c = s / N;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, x - 12, y - 12, s + 24, s + 24, 18);
  ctx.fillStyle = 'rgba(8,2,18,0.8)';
  ctx.fill();
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const v = Math.min(1, m[i][j] * 2.2);
      ctx.fillStyle = `hsla(${hue},90%,${28 + v * 50}%,${0.25 + v * 0.75})`;
      ctx.fillRect(x + j * c + 1, y + i * c + 1, c - 2, c - 2);
    }
  }
  // sweeping query row
  const r = Math.floor(scan * N) % N;
  ctx.strokeStyle = GOLD2;
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 1, y + r * c, s + 2, c);
  ctx.restore();
}

function pit(ctx, t) {
  const g = ctx.createRadialGradient(CX, 700, 60, CX, 800, 1500);
  g.addColorStop(0, '#34145f');
  g.addColorStop(0.55, '#170733');
  g.addColorStop(1, '#07010f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // velvet curtain folds
  for (let i = 0; i < 14; i++) {
    const x = (i / 14) * W;
    const gr = ctx.createLinearGradient(x, 0, x + W / 14, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.0)');
    gr.addColorStop(0.5, `rgba(180,90,255,${0.035 + 0.02 * Math.sin(i * 2.1 + t * 0.4)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x, 0, W / 14, H);
  }
  // gold dust
  const r = rng(21);
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y0 = r() * H, sp = 8 + r() * 14;
    const y = (y0 - t * sp + H * 4) % H;
    ctx.fillStyle = `rgba(255,220,130,${0.12 + 0.2 * r()})`;
    ctx.fillRect(x, y, 3, 3);
  }
}

/** Fan seating chart. Returns seat positions per section. */
function seatChart(ctx, t, { cx, cy, r0, r1, active = null, lit = 1, pulse = 0, tint = null, dotR = 9, spread = 1 } = {}) {
  const a0 = Math.PI + 0.06, a1 = Math.PI * 2 - 0.06;
  const da = (a1 - a0) / NH;
  for (let s = 0; s < NH; s++) {
    const on = active === null || active === s || (Array.isArray(active) && active.includes(s));
    const base = a0 + s * da;
    // section floor wedge
    ctx.beginPath();
    ctx.arc(cx, cy, r1 + 22, base + 0.01, base + da - 0.01);
    ctx.arc(cx, cy, r0 - 22, base + da - 0.01, base + 0.01, true);
    ctx.closePath();
    ctx.fillStyle = sec(s, 50, (on ? 0.16 : 0.04) * lit);
    ctx.fill();
    ctx.strokeStyle = sec(s, 70, (on ? 0.55 : 0.12) * lit);
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) {
        const rad = lerp(r0, r1, row / 3);
        const ang = base + da * (0.16 + 0.68 * (k / 3));
        const px = cx + Math.cos(ang) * rad * spread;
        const py = cy + Math.sin(ang) * rad * spread;
        const beat = 0.5 + 0.5 * Math.sin(t * 5 + s * 0.8 + row);
        ctx.beginPath();
        ctx.arc(px, py, dotR * (on ? 1 + pulse * 0.25 * beat : 0.8), 0, Math.PI * 2);
        ctx.fillStyle = tint || sec(s, on ? 70 : 40, (on ? 0.95 : 0.35) * lit);
        ctx.fill();
      }
    }
  }
  // podium + conductor
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.fillStyle = '#2A0F4D';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.stroke();
  const sw = Math.sin(t * 4.2) * 0.5;
  ctx.strokeStyle = GOLD2;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(sw) * 64, cy - Math.cos(sw) * 64);
  ctx.stroke();
}

function title(ctx, str, y, a = 1, size = 64, col = GOLD) {
  text(ctx, str, CX, y, { size, weight: 700, family: SERIF, color: col, align: 'center', alpha: a, style: 'italic', letterSpacing: 1 });
}
function tag(ctx, str, x, y, col = GOLD2, size = 36, align = 'center', a = 1) {
  text(ctx, str, x, y, { size, weight: 700, family: SERIF, color: col, align, alpha: a });
}

// ── shots ────────────────────────────────────────────────────────────────────
function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOutBack(clamp(ph.local / 0.6));
  camera(ctx, { zoom: lerp(1.18, 1, easeOut(clamp(ph.local / 2))), x: CX, y: 760, t });
  seatChart(ctx, t, { cx: CX, cy: 1000, r0: 190, r1: 470, pulse: 1 });
  // ripple rings from each section
  for (let s = 0; s < NH; s++) {
    const a = Math.PI + 0.06 + (s + 0.5) * ((Math.PI - 0.12) / NH);
    const ph2 = ((t * 0.5 + s * 0.083) % 1);
    ctx.beginPath();
    ctx.arc(CX + Math.cos(a) * 330, 1000 + Math.sin(a) * 330, 20 + ph2 * 130, 0, Math.PI * 2);
    ctx.strokeStyle = sec(s, 70, (1 - ph2) * 0.5);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(CX, 300);
  ctx.scale(k, k);
  glow(ctx, GOLD, 40, () => text(ctx, 'TWELVE', 0, 0, { size: 170, weight: 800, family: SERIF, color: CREAM, align: 'center', letterSpacing: 6 }));
  ctx.restore();
  title(ctx, 'musicians · one score', 400, clamp(ph.local / 0.6), 60);
}

function staff(ctx, x, y, w, t, notes, colours) {
  ctx.strokeStyle = 'rgba(255,230,160,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x, y + i * 26); ctx.lineTo(x + w, y + i * 26); ctx.stroke(); }
  const off = (t * 90) % 120;
  for (let i = -1; i < notes; i++) {
    const nx = x + 40 + i * 120 - off + 120;
    if (nx < x + 10 || nx > x + w - 10) continue;
    const ny = y + ((i * 37 + 91) % 5) * 26 - 8;
    const col = colours[((i % colours.length) + colours.length) % colours.length];
    ctx.beginPath();
    rr(ctx, nx - 26, ny - 26, 52, 52, 12);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#fff6';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function shotScore(ctx, t, env) {
  const ph = env.phase('score');
  pit(ctx, 0); // soft re-lighten
  title(ctx, 'THE SCORE = YOUR TOKENS', 230, clamp(ph.local / 0.5), 56);
  const cols = ['#F2C14E', '#E96A9C', '#7E7BFF', '#43D6B6', '#FF8A4C'];
  rr(ctx, 70, 290, W - 140, 220, 26);
  ctx.fillStyle = 'rgba(20,6,40,0.75)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  staff(ctx, 100, 340, W - 200, t, 12, cols);
  // beams from the score into the seating chart: everyone reads the whole thing
  const n = clamp((ph.local - 0.5) / 1.5);
  seatChart(ctx, t, { cx: CX, cy: 1110, r0: 150, r1: 400, dotR: 8, lit: 0.9, pulse: 0.7 });
  for (let s = 0; s < NH; s++) {
    const a = Math.PI + 0.06 + (s + 0.5) * ((Math.PI - 0.12) / NH);
    const x2 = CX + Math.cos(a) * 270, y2 = 1110 + Math.sin(a) * 270;
    const x1 = lerp(150, W - 150, (s + 0.5) / NH);
    ctx.strokeStyle = sec(s, 70, 0.55 * n);
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 12]);
    ctx.lineDashOffset = -t * 40;
    ctx.beginPath();
    ctx.moveTo(x1, 515);
    ctx.lineTo(lerp(x1, x2, n), lerp(515, y2, n));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  tag(ctx, 'every section reads all of it', CX, 600, CREAM, 44, 'center', clamp(env.cue('score', 'reads') / 0.5 + 0.2));
}

function shotSplit(ctx, t, env) {
  const ph = env.phase('split');
  const k = easeInOut(clamp((env.cue('split', 'twelve') + 0.1) / 1.4));
  const cx = CX, cy = 700;
  // 768 dots: a single mega-player disc morphs into 12 wedges of 64
  const r = rng(5);
  const hold = 1 - k;
  for (let i = 0; i < 768; i++) {
    const s = Math.floor(i / 64), q = i % 64;
    // disc position (spiral)
    const ang0 = i * 2.39996, rad0 = 11 * Math.sqrt(i) * 1.05;
    const dx0 = cx + Math.cos(ang0) * rad0, dy0 = cy + Math.sin(ang0) * rad0;
    // wedge position: 12 clusters on a ring; each 8×8 grid
    const ca = (s / NH) * Math.PI * 2 - Math.PI / 2;
    const gx = cx + Math.cos(ca) * 330, gy = cy + Math.sin(ca) * 330;
    const dx1 = gx + ((q % 8) - 3.5) * 14, dy1 = gy + (Math.floor(q / 8) - 3.5) * 14;
    const x = lerp(dx0, dx1, k), y = lerp(dy0, dy1, k);
    ctx.fillStyle = sec(s, 66, 0.9);
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
  if (hold > 0.05) {
    glow(ctx, GOLD, 30, () => text(ctx, '768', cx, cy + 30, { size: 130, weight: 800, family: SERIF, color: CREAM, align: 'center', alpha: hold }));
    tag(ctx, 'one giant player', cx, cy + 110, GOLD, 38, 'center', hold);
  }
  if (k > 0.6) {
    const a = clamp((k - 0.6) * 2.5);
    for (let s = 0; s < NH; s++) {
      const ca = (s / NH) * Math.PI * 2 - Math.PI / 2;
      tag(ctx, '64', cx + Math.cos(ca) * 330 * 1.0, cy + Math.sin(ca) * 330 + (Math.sin(ca) > 0.3 ? 78 : Math.sin(ca) < -0.3 ? -52 : 10) , sec(s, 75), 38, 'center', a);
    }
    title(ctx, '12 heads × 64 dimensions', cy + 500, a, 58);
  }
}

function stand(ctx, x, y, w, name, col, a, delay = 0) {
  const k = easeOutBack(clamp(a - delay));
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  // sheet on a music stand
  ctx.strokeStyle = '#b08d3a';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(0, 140); ctx.lineTo(0, 300); ctx.moveTo(-70, 310); ctx.lineTo(0, 290); ctx.lineTo(70, 310); ctx.stroke();
  rr(ctx, -w / 2, -150, w, 290, 18);
  ctx.fillStyle = '#FFF4DC';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 6;
  ctx.stroke();
  text(ctx, name, 0, -20, { size: 120, weight: 800, family: SERIF, color: col, align: 'center', style: 'italic' });
  text(ctx, 'W', -30, 90, { size: 56, weight: 700, family: SERIF, color: '#2a1250', align: 'center' });
  text(ctx, name, 12, 106, { size: 36, weight: 700, family: SERIF, color: '#2a1250', align: 'left' });
  ctx.restore();
}

function shotStands(ctx, t, env) {
  const ph = env.phase('stands');
  // single section close-up
  camera(ctx, { zoom: 1, t });
  const a = ph.local;
  const s = 3;
  const ang = Math.PI + 0.06 + (s + 0.5) * ((Math.PI - 0.12) / NH);
  title(ctx, 'ONE SECTION · ONE HEAD', 220, clamp(a / 0.4), 54);
  // mini chart showing which section
  ctx.save();
  ctx.translate(CX, 1130);
  ctx.scale(1.0, 1.0);
  seatChart(ctx, t, { cx: 0, cy: 0, r0: 110, r1: 270, active: s, dotR: 7, pulse: 1 });
  ctx.restore();
  const cols = ['#FF7AD9', '#7FE3FF', '#FFD166'];
  const qa = clamp((env.cue('stands', 'queries') + 0.2) / 0.5);
  const ka = clamp((env.cue('stands', 'keys') + 0.2) / 0.5);
  const va = clamp((env.cue('stands', 'values') + 0.2) / 0.5);
  stand(ctx, 210, 520, 250, 'Q', cols[0], qa, 0);
  stand(ctx, 540, 520, 250, 'K', cols[1], ka, 0);
  stand(ctx, 870, 520, 250, 'V', cols[2], va, 0);
  tag(ctx, 'queries', 210, 740, cols[0], 38, 'center', qa);
  tag(ctx, 'keys', 540, 740, cols[1], 38, 'center', ka);
  tag(ctx, 'values', 870, 740, cols[2], 38, 'center', va);
  const own = clamp((env.cue('stands', 'separate') + 0.1) / 0.5);
  title(ctx, 'its own W_Q · W_K · W_V', 840, own, 54, CREAM);
  void ang;
}

function shotHeads(ctx, t, env) {
  const ph = env.phase('heads');
  title(ctx, 'WHAT EACH SECTION LISTENS TO', 215, clamp(ph.local / 0.4), 48);
  const defs = [
    { m: MAPS.near, hue: 45, name: 'nearby', cue: 'neighbours', y: 300 },
    { m: MAPS.far, hue: 300, name: 'far away', cue: 'far', y: 645 },
    { m: MAPS.gram, hue: 190, name: 'grammar', cue: 'grammar', y: 990 },
  ];
  defs.forEach((d, i) => {
    const a = easeOutBack(clamp((env.cue('heads', d.cue) + 0.6) / 0.6));
    if (a <= 0) return;
    const s = 280;
    ctx.save();
    ctx.translate(0, (1 - a) * 60);
    heat(ctx, 130, d.y, s, d.m, d.hue, clamp(a), ((t * 0.7 + i * 0.3) % 1));
    // tiny notation tokens along the map
    tag(ctx, d.name, 130 + s + 70, d.y + 110, `hsl(${d.hue},90%,72%)`, 52, 'left', clamp(a));
    tag(ctx, ['i listens to i±1', 'i listens to i+4', 'subject finds verb'][i], 130 + s + 70, d.y + 170, CREAM, 36, 'left', clamp(a));
    ctx.restore();
  });
}

function shotCost(ctx, t, env) {
  const ph = env.phase('cost');
  const bw = 880, x0 = (W - bw) / 2;
  title(ctx, 'THE BILL', 250, clamp(ph.local / 0.4), 56);
  // one-head bar
  tag(ctx, 'one head · 768', x0, 420, GOLD2, 40, 'left');
  rr(ctx, x0, 440, bw, 90, 16); ctx.fillStyle = 'rgba(242,193,78,0.85)'; ctx.fill();
  // twelve-head bar
  const k = easeInOut(clamp((env.cue('cost', 'twelve') + 0.1) / 1.2));
  tag(ctx, '12 heads · 12 × 64', x0, 640, GOLD2, 40, 'left');
  for (let s = 0; s < NH; s++) {
    const w = bw / NH;
    rr(ctx, x0 + s * w + lerp(0, 2, k), 660, w - lerp(0, 4, k), 90, 12);
    ctx.fillStyle = sec(s, 62, 0.95);
    ctx.fill();
    text(ctx, '64', x0 + s * w + w / 2, 718, { size: 34, weight: 800, family: SERIF, color: '#1a0838', align: 'center', alpha: k });
  }
  const eq = clamp((env.cue('cost', 'times') + 0.1) / 0.5);
  glow(ctx, GOLD, 34, () => text(ctx, `12 × 64 = ${Math.round(lerp(0, 768, easeOut(clamp(env.cue('cost', 'seven') / 0.8 + 0.2))))}`, CX, 960, { size: 132, weight: 800, family: SERIF, color: CREAM, align: 'center', alpha: eq }));
  title(ctx, 'same width · same cost', 1060, clamp((env.cue('cost', 'dividing') + 0.8) / 0.6), 52);
}

function shotConduct(ctx, t, env) {
  const ph = env.phase('conduct');
  title(ctx, 'CONCATENATE', 240, clamp(ph.local / 0.4), 60);
  const bw = 900, x0 = (W - bw) / 2, w = bw / NH;
  const k = easeInOut(clamp((env.cue('conduct', 'concatenates') + 0.1) / 1.6));
  for (let s = 0; s < NH; s++) {
    const sx = CX + (s % 6 - 2.5) * 150, sy = 460 + Math.floor(s / 6) * 130;
    const x = lerp(sx - 60, x0 + s * w, k), y = lerp(sy, 760, k);
    const ww = lerp(120, w - 2, k), hh = lerp(90, 100, k);
    rr(ctx, x, y, ww, hh, 12);
    ctx.fillStyle = sec(s, 62, 0.95);
    ctx.fill();
    text(ctx, '64', x + ww / 2, y + hh / 2 + 12, { size: lerp(40, 28, k), weight: 800, family: SERIF, color: '#1a0838', align: 'center' });
  }
  // baton scanning the strip
  const bx = x0 + ((t * 0.35) % 1) * bw;
  ctx.strokeStyle = GOLD2; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(bx, 735); ctx.lineTo(bx, 880); ctx.stroke();
  const f = clamp((env.cue('conduct', 'seven') + 0.1) / 0.5);
  glow(ctx, GOLD, 30, () => text(ctx, '768 numbers per token', CX, 960, { size: 66, weight: 800, family: SERIF, color: CREAM, align: 'center', alpha: f * k }));
}

function shotDesk(ctx, t, env) {
  const ph = env.phase('desk');
  title(ctx, 'W_O · THE MIXING DESK', 240, clamp(ph.local / 0.4), 56);
  // 12 faders on a desk
  rr(ctx, 80, 380, W - 160, 440, 30);
  ctx.fillStyle = '#1b0a35'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke();
  const fw = (W - 220) / NH;
  for (let s = 0; s < NH; s++) {
    const x = 110 + fw * (s + 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x, 770); ctx.stroke();
    const pos = 0.5 + 0.38 * Math.sin(t * 1.4 + s * 1.3);
    const kn = lerp(760, 440, pos);
    rr(ctx, x - 15, kn - 22, 30, 44, 8);
    ctx.fillStyle = sec(s, 66); ctx.fill();
  }
  // output merging into one waveform
  const a = clamp((env.cue('desk', 'single') + 0.3) / 0.6);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 8;
  glow(ctx, GOLD, 24, () => {
    ctx.beginPath();
    for (let x = 100; x <= W - 100; x += 6) {
      const u = (x - 100) / (W - 200);
      let y = 0;
      for (let s = 0; s < 4; s++) y += Math.sin(u * (5 + s * 3) * Math.PI + t * (2 + s) + s) * (40 / (s + 1));
      y = y * (0.2 + 0.8 * a) + 980;
      x === 100 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
  tag(ctx, 'one sound for the next layer', CX, 1100, CREAM, 44, 'center', a);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  seatChart(ctx, t, { cx: CX, cy: 1050, r0: 170, r1: 440, dotR: 9, pulse: 1, lit: 0.8 });
  const a = clamp(ph.local / 0.5);
  const b = clamp((env.cue('lock', 'many') + 0.2) / 0.6);
  ctx.save();
  glow(ctx, GOLD, 30, () => {
    text(ctx, 'ONE HEAD', CX, 330, { size: 120, weight: 800, family: SERIF, color: '#d9c9ff', align: 'center', alpha: a, letterSpacing: 4 });
    text(ctx, 'ONE RELATION.', CX, 460, { size: 90, weight: 700, family: SERIF, color: '#d9c9ff', align: 'center', alpha: a, style: 'italic' });
  });
  glow(ctx, GOLD, 50, () => {
    text(ctx, 'MANY HEADS', CX, 650, { size: 100, weight: 800, family: SERIF, color: CREAM, align: 'center', alpha: b, letterSpacing: 4 });
    text(ctx, 'THE WHOLE PIECE.', CX, 760, { size: 76, weight: 700, family: SERIF, color: GOLD, align: 'center', alpha: b, style: 'italic' });
  });
  ctx.restore();
}

const SHOTS = { hook: shotHook, score: shotScore, split: shotSplit, stands: shotStands, heads: shotHeads, cost: shotCost, conduct: shotConduct, desk: shotDesk, lock: shotLock };

export default defineVideo({
  id: 81,
  accent: 'violet',
  posterBeat: 'heads',
  backdrop: false,
  draw(ctx, t, env) {
    pit(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.7);
    grain(ctx, t, 0.04);
  },
});
