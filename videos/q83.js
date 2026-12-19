// Q83 · "One Ninety-Six Pieces" — format: jigsaw-shredder. ViT patchify as a photo shredder, candy tiles on dark slate.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, grain, vignette, glow } from '../lib/kit.js';

const FACE = "'Avenir Next Rounded', 'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, sans-serif";
const CANDY = ['#FF5FA2', '#3EE0FF', '#B6FF3C', '#FF9F3A', '#A06BFF', '#FFE14A'];
const CX = W / 2;

// ── procedural photo: candy landscape, sampled per cell ───────────────────────────────
function photo(u, v) {
  const sun = Math.hypot(u - 0.74, v - 0.24);
  if (sun < 0.11) return [255, 226, 90];
  const ridge = 0.56 - 0.13 * Math.sin(u * 7 + 1) - 0.06 * Math.sin(u * 17);
  const hill = 0.7 - 0.05 * Math.sin(u * 5 + 2);
  if (u > 0.22 && u < 0.46 && v > 0.58 && v < 0.78) {
    if (u > 0.32 && u < 0.37 && v > 0.67) return [90, 50, 130];
    return [255, 120, 100];
  }
  if (v > 0.44 && v < 0.6 && u > 0.2 && u < 0.48 && v < 0.58 - Math.abs(u - 0.34) * 1.2 + 0.08 && v < 0.58) return [190, 40, 110];
  if (u > 0.66 && u < 0.7 && v > 0.62 && v < 0.78) return [120, 70, 40];
  if (Math.hypot(u - 0.68, v - 0.56) < 0.095) return [60, 210, 120];
  if (v > hill) return [150, 240, 70];
  if (v > ridge) return [150, 100, 230];
  return [lerp(70, 255, v * 1.3), lerp(200, 190, v * 1.3), lerp(255, 240, v * 1.3)].map(Math.round);
}
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** Draw the picture region [u0,u1]×[v0,v1] at (x,y,w,h), sampled on a sub-grid of `res` cells. */
function paint(ctx, x, y, w, h, u0 = 0, u1 = 1, v0 = 0, v1 = 1, res = 6) {
  const cw = w / res, ch = h / res;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    ctx.fillStyle = rgb(photo(lerp(u0, u1, (i + 0.5) / res), lerp(v0, v1, (j + 0.5) / res)));
    ctx.fillRect(x + i * cw - 0.4, y + j * ch - 0.4, cw + 0.8, ch + 0.8);
  }
}

function slate(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#222c3a'); g.addColorStop(1, '#0f141c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // diagonal hazard-ish stripes along the sides + faint tile grid
  ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  const r = rng(4);
  for (let i = 0; i < 14; i++) {
    const x = r() * W, y = ((r() * H) + t * (12 + r() * 20)) % H, s = 16 + r() * 26;
    ctx.fillStyle = CANDY[i % 6] + '22';
    rr(ctx, x, y, s, s, 5); ctx.fill();
  }
}

const hud = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 44, weight: 900, family: FACE, color: '#fff', align: 'center', ...o });
function pillTag(ctx, str, x, y, col, a = 1, size = 40) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.font = `900 ${size}px ${FACE}`;
  const w = ctx.measureText(str).width + 44;
  rr(ctx, x - w / 2, y - size * 0.85, w, size * 1.4, size * 0.7);
  ctx.fillStyle = col; ctx.fill();
  text(ctx, str, x, y + size * 0.12, { size, weight: 900, family: FACE, color: '#1a1030', align: 'center' });
  ctx.restore();
}

function tileGrid(ctx, x, y, size, n, gap, fn, res = 2) {
  const c = size / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) fn(i, j, x + i * c, y + j * c, c - gap);
}

// ── shots ────────────────────────────────────────────────────────────────────
function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const S = 640, x0 = CX - S / 2;
  const slide = clamp((ph.local - 0.25) / 3.4);
  const line = 800; // shredder mouth
  const top = lerp(line - S - 10, line + 120, slide);
  const n = 14, c = S / n;
  // slots
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const ty = top + j * c;
    const hsh = ((i * 73856093) ^ (j * 19349663)) >>> 0;
    const above = ty + c <= line;
    let px = x0 + i * c, py = ty, rot = 0, a = 1;
    if (!above) {
      const d = clamp((ty + c - line) / 300);
      py = Math.max(ty, line) + d * d * (60 + (hsh % 5) * 40) * 1.3;
      px += Math.sin(hsh % 17 + t * 2) * 14 * d + ((hsh % 31) - 15) * d * 3;
      rot = (((hsh % 9) - 4) * 0.12) * d;
      if (ty < line) { /* partially in */ }
    }
    py = Math.min(py, 880 + ((hsh >> 3) % 7) * 18); a = 1;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(px + c / 2, py + c / 2); ctx.rotate(rot);
    ctx.beginPath(); ctx.rect(-c / 2 + 1, -c / 2 + 1, c - 2, c - 2); ctx.clip();
    paint(ctx, -c / 2, -c / 2, c, c, i / n, (i + 1) / n, j / n, (j + 1) / n, 2);
    ctx.restore();
  }
  // machine head
  rr(ctx, 90, line - 20, W - 180, 110, 26); ctx.fillStyle = '#394457'; ctx.fill();
  ctx.strokeStyle = '#FF5FA2'; ctx.lineWidth = 6; ctx.stroke();
  for (let k = 0; k < 28; k++) { ctx.fillStyle = k % 2 ? '#0e1219' : '#1c2330'; ctx.fillRect(110 + k * 33, line + 50, 22, 36); }
  rr(ctx, 160, line + 8, W - 320, 20, 10); ctx.fillStyle = '#05070b'; ctx.fill();
  // score counter
  const n196 = Math.round(196 * clamp((ph.local - 0.6) / 3.0));
  glow(ctx, '#FF5FA2', 40, () => text(ctx, String(n196), CX - 80, 1170, { size: 190, weight: 900, family: FACE, color: '#fff', align: 'center' }));
  pillTag(ctx, 'PIECES', 790, 1120, '#FFE14A', clamp(ph.local / 0.5));
}

function shotShred(ctx, t, env) {
  const ph = env.phase('shred');
  const S = 700, x0 = CX - S / 2, y0 = 300;
  const pop = easeOutBack(clamp(ph.local / 0.5));
  ctx.save(); ctx.translate(CX, y0 + S / 2); ctx.scale(pop, pop); ctx.translate(-CX, -(y0 + S / 2));
  tileGrid(ctx, x0, y0, S, 14, 4, (i, j, x, y, s) => {
    const a = clamp((ph.local - 0.3 - (i + j) * 0.02) / 0.3);
    ctx.save(); ctx.globalAlpha *= a;
    paint(ctx, x + 2, y + 2, s, s, i / 14, (i + 1) / 14, j / 14, (j + 1) / 14, 2);
    ctx.restore();
  });
  ctx.restore();
  // rulers
  const k224 = clamp((env.cue('shred', 'two') + 0.1) / 0.4);
  ctx.strokeStyle = '#3EE0FF'; ctx.lineWidth = 5; ctx.globalAlpha = k224;
  ctx.beginPath(); ctx.moveTo(x0, y0 - 40); ctx.lineTo(x0 + S, y0 - 40); ctx.stroke(); ctx.globalAlpha = 1;
  hud(ctx, '224 px', CX, y0 - 60, { color: '#3EE0FF', alpha: k224, size: 44 });
  // highlight one 16×16 piece
  const k16 = clamp((env.cue('shred', 'sixteen') + 0.1) / 0.5);
  const hi = 6, hj = 7, c = S / 14;
  ctx.save(); ctx.globalAlpha = k16;
  glow(ctx, '#FFE14A', 30, () => { ctx.strokeStyle = '#FFE14A'; ctx.lineWidth = 8; ctx.strokeRect(x0 + hi * c, y0 + hj * c, c, c); });
  ctx.restore();
  pillTag(ctx, '16 × 16 px', x0 + hi * c + c / 2, y0 + hj * c + c + 74, '#FFE14A', k16, 34);
  const kc = clamp((env.cue('shred', 'across') + 0.1) / 0.4);
  pillTag(ctx, '14 across · 14 down = 196', CX, y0 + S + 80, '#FF5FA2', kc, 42);
}

function shotFlatten(ctx, t, env) {
  const ph = env.phase('flatten');
  // one piece: 16×16×3 stack of RGB planes
  const tx = 150, ty = 300, ts = 260;
  const p1 = easeOut(clamp(ph.local / 0.7));
  ['#FF4D6A', '#3DFFA2', '#4DA8FF'].forEach((col, k) => {
    ctx.save(); ctx.translate(tx + k * 26, ty - k * 26);
    ctx.globalAlpha = p1;
    ctx.fillStyle = col; ctx.globalAlpha = 0.35 * p1; ctx.fillRect(0, 0, ts, ts);
    ctx.globalAlpha = p1;
    for (let r = 0; r < 16; r++) for (let q = 0; q < 16; q++) {
      const v = photo(0.08 + q / 16 * 0.14 + 0.4, 0.58 + r / 16 * 0.2)[k] / 255;
      ctx.fillStyle = `rgba(${k === 0 ? 255 : 0},${k === 1 ? 255 : 0},${k === 2 ? 255 : 0},${0.15 + 0.7 * v})`;
      ctx.fillRect(q * ts / 16, r * ts / 16, ts / 16 - 1, ts / 16 - 1);
    }
    ctx.restore();
  });
  hud(ctx, '16', tx + ts / 2, ty + ts + 56, { color: '#FFE14A', size: 40 });
  hud(ctx, '16 × 16 × 3', tx + 150, ty - 90 - 30, { color: '#FFF', size: 38 });
  // flatten: 768 cells in a long stripe (48 × 16 grid)
  const f = easeInOut(clamp((env.cue('flatten', 'flatten') + 0.1) / 1.2));
  const sx = 80, sy = 720, cw = (W - 160) / 96, chh = 26;
  for (let i = 0; i < 768; i++) {
    const col = i % 96, row = Math.floor(i / 96);
    const ch = i % 3;
    ctx.fillStyle = ['rgba(255,77,106,', 'rgba(61,255,162,', 'rgba(77,168,255,'][ch] + (0.25 + 0.65 * photo(0.4 + (i % 16) / 120, 0.6 + row / 60)[ch] / 255) + ')';
    const bx = lerp(tx + (i % 16) * ts / 16 + (i % 3) * 26, sx + col * cw, f);
    const by = lerp(ty + Math.floor(i / 48) * ts / 16 - (i % 3) * 26, sy + row * (chh + 2), f);
    ctx.fillRect(bx, by, f > 0.5 ? cw - 1 : ts / 16 - 1, f > 0.5 ? chh : ts / 16 - 1);
  }
  const a768 = clamp((env.cue('flatten', 'seven') + 0.1) / 0.4);
  glow(ctx, '#FF5FA2', 26, () => hud(ctx, '768 numbers', CX, 700, { size: 64, alpha: a768 }));
  // linear layer → token
  const lin = clamp((env.cue('flatten', 'linear') + 0.1) / 0.5);
  ctx.save(); ctx.globalAlpha = lin;
  rr(ctx, 120, 1010, 380, 90, 24); ctx.fillStyle = '#A06BFF'; ctx.fill();
  hud(ctx, 'linear E', 310, 1072, { color: '#1a1030', size: 46 });
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(520, 1055); ctx.lineTo(600, 1055); ctx.moveTo(580, 1035); ctx.lineTo(604, 1055); ctx.lineTo(580, 1075); ctx.stroke();
  for (let i = 0; i < 24; i++) { ctx.fillStyle = CANDY[i % 6]; ctx.fillRect(630 + i * 11, 1012, 10, 86); }
  ctx.restore();
  const cv = clamp((env.cue('flatten', 'convolution') + 0.1) / 0.4);
  pillTag(ctx, '= conv 16×16, stride 16', CX, 1160, '#3EE0FF', cv, 36);
}

function token(ctx, x, y, w, h, i, a = 1, col = null) {
  ctx.save(); ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = '#1a2230'; ctx.fill();
  ctx.strokeStyle = col || CANDY[i % 6]; ctx.lineWidth = 5; ctx.stroke();
  for (let k = 0; k < 8; k++) { ctx.fillStyle = (col || CANDY[(i + k) % 6]) + (k % 2 ? 'cc' : '88'); ctx.fillRect(x + 12, y + 14 + k * ((h - 28) / 8), w - 24, (h - 28) / 8 - 3); }
  ctx.restore();
}

function shotTags(ctx, t, env) {
  const ph = env.phase('tags');
  const n = 5, tw = 120, gap = 20, x0 = 260;
  const clsIn = easeOutBack(clamp((env.cue('tags', 'CLS') + 0.2) / 0.5));
  const x00 = x0 - 80 - (tw + gap) * 0;
  for (let i = 0; i < n; i++) {
    const a = easeOutBack(clamp((ph.local - 0.2 - i * 0.12) / 0.4));
    const x = x0 + i * (tw + gap) - 0;
    token(ctx, x, 560 + (1 - a) * 80, tw, 260, i, clamp(a));
    const tg = clamp((env.cue('tags', 'position') + 0.1 - i * 0.12) / 0.4);
    if (tg > 0) {
      ctx.save(); ctx.globalAlpha = tg; ctx.translate(x + tw / 2, 470 + (1 - tg) * -40);
      rr(ctx, -52, -34, 104, 68, 18); ctx.fillStyle = '#FFE14A'; ctx.fill();
      hud(ctx, `#${i + 1}`, 0, 14, { color: '#1a1030', size: 42 });
      ctx.restore();
      hud(ctx, '+', x + tw / 2, 530, { size: 44, color: '#fff', alpha: tg });
    }
  }
  // ellipsis
  hud(ctx, '…', x0 + n * (tw + gap) + 10, 700, { size: 70, color: '#8793a8' });
  // CLS slides in at the front
  if (clsIn > 0) {
    const x = x0 - (tw + gap) + (1 - clsIn) * -200;
    ctx.save(); ctx.globalAlpha = clamp(clsIn);
    glow(ctx, '#FFE14A', 36, () => token(ctx, x, 560, tw, 260, 0, 1, '#FFE14A'));
    hud(ctx, 'CLS', x + tw / 2, 900, { color: '#FFE14A', size: 54 });
    hud(ctx, '★', x + tw / 2, 700, { color: '#FFE14A', size: 90 });
    ctx.restore();
  }
  pillTag(ctx, 'learned position embeddings', CX, 1060, '#FF5FA2', clamp((env.cue('tags', 'learned') + 0.1) / 0.4), 40);
}

function shotCount(ctx, t, env) {
  const ph = env.phase('count');
  const n = 197, S = 680, x0 = CX - S / 2, y0 = 240, c = S / n;
  const reveal = easeOut(clamp(ph.local / 1.2));
  // seating-chart matrix: gridlines + lit cells swept by a query row
  ctx.fillStyle = '#10161f'; ctx.fillRect(x0, y0, S, S * reveal);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, S, S * reveal); ctx.clip();
  ctx.strokeStyle = 'rgba(62,224,255,0.28)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= n; i += 1) { ctx.moveTo(x0 + i * c, y0); ctx.lineTo(x0 + i * c, y0 + S); ctx.moveTo(x0, y0 + i * c); ctx.lineTo(x0 + S, y0 + i * c); }
  ctx.stroke();
  const r = rng(7);
  for (let k = 0; k < 3600; k++) { const a = Math.floor(r() * n); const b = Math.min(n - 1, Math.max(0, Math.round(a + (r() + r() + r() - 1.5) * (k % 3 ? 90 : 14)))); ctx.fillStyle = CANDY[k % 6] + (k % 4 ? '88' : 'dd'); ctx.fillRect(x0 + b * c, y0 + a * c, c * 1.5, c * 1.5); }
  // sweeping query row
  const row = Math.floor(((t * 0.5) % 1) * n);
  ctx.fillStyle = 'rgba(255,225,74,0.85)'; ctx.fillRect(x0, y0 + row * c, S, c * 1.4);
  ctx.restore();
  // CLS row/col highlighted (first)
  ctx.strokeStyle = '#FFE14A'; ctx.lineWidth = 3; ctx.strokeRect(x0, y0, S, S * reveal);
  hud(ctx, '197', x0 + S / 2, y0 - 22, { color: '#3EE0FF', size: 42 });
  ctx.save(); ctx.translate(x0 - 30, y0 + S / 2); ctx.rotate(-Math.PI / 2); hud(ctx, '197', 0, 0, { color: '#3EE0FF', size: 42 }); ctx.restore();
  const cnt = clamp((env.cue('count', 'thirty') + 0.1) / 1.4);
  const val = Math.round(38809 * easeOut(cnt));
  glow(ctx, '#FF5FA2', 34, () => hud(ctx, val.toLocaleString('en-US'), CX, y0 + S + 130, { size: 140, alpha: clamp(cnt * 6) }));
  pillTag(ctx, 'attention entries · per head', CX, y0 + S + 200, '#FFE14A', clamp(cnt * 4), 38);
}

function box(ctx, x, y, w, h, str, col, a = 1, ink = '#1a1030', size = 44) {
  ctx.save(); ctx.globalAlpha *= a;
  rr(ctx, x, y, w, h, 20); ctx.fillStyle = col; ctx.fill();
  hud(ctx, str, x + w / 2, y + h / 2 + size * 0.34, { color: ink, size });
  ctx.restore();
}

function shotBlock(ctx, t, env) {
  const ph = env.phase('block');
  const x = 300, w = 480;
  const items = [
    ['layer norm', '#3EE0FF', 0], ['multi-head attention', '#FF5FA2', 1], ['add', '#B6FF3C', 2],
    ['layer norm', '#3EE0FF', 3], ['MLP', '#FF9F3A', 4], ['add', '#B6FF3C', 5],
  ];
  const cues = ['layer', 'multi', 'add', 'norm', 'MLP', 'add'];
  const ys = [];
  items.forEach(([name, col, i]) => {
    const y = 1090 - i * 140;
    ys.push(y);
    const a = easeOutBack(clamp(((env.cue('block', i === 3 ? 'norm' : cues[i]) ?? 0) + 0.3 + (i === 3 || i === 5 ? 0 : 0)) / 0.5));
    const aa = i < 3 ? clamp((ph.local - 0.2 - i * 0.35) / 0.4) : clamp((ph.local - 1.6 - (i - 3) * 0.4) / 0.4);
    box(ctx, x, y - 100, w, 100, name, col, clamp(aa), '#1a1030', 42);
    void a;
  });
  // residual arcs
  const arc = (y1, y2, a) => { ctx.strokeStyle = '#FFE14A'; ctx.lineWidth = 6; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x - 20, y1); ctx.bezierCurveTo(x - 180, y1, x - 180, y2, x - 20, y2); ctx.stroke(); ctx.globalAlpha = 1; };
  arc(1090 - 20, ys[2] - 50, clamp((ph.local - 1.4) / 0.4));
  arc(ys[2] - 98 - 20, ys[5] - 50, clamp((ph.local - 2.6) / 0.4));
  hud(ctx, '× 12', x + w + 90, 700, { color: '#FFE14A', size: 80, alpha: clamp(env.cue('block', 'twelve') / 0.3 + 0.2) });
  // CLS readout
  const cl = clamp((env.cue('block', 'CLS') + 0.1) / 0.5);
  if (cl > 0) {
    ctx.save(); ctx.globalAlpha = cl;
    ctx.strokeStyle = '#FFE14A'; ctx.lineWidth = 6; ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.moveTo(x + w / 2, ys[5] - 100); ctx.lineTo(x + w / 2, 200); ctx.stroke(); ctx.setLineDash([]);
    box(ctx, x, 150, w, 90, 'linear layer · class scores', '#FFE14A', 1, '#1a1030', 38);
    ctx.restore();
  }
}

function shotHalve(ctx, t, env) {
  const ph = env.phase('halve');
  const S = 440;
  const sw = clamp((env.cue('halve', 'finer') + 0.1) / 0.8);
  [[CX - S - 40, 16, 14, 196], [CX + 40, 8, 28, 784]].forEach(([x, P, n, N], k) => {
    const y = 270;
    const a = k === 0 ? 1 : easeOut(sw);
    ctx.save(); ctx.globalAlpha = a;
    tileGrid(ctx, x, y, S, n, n > 20 ? 1.2 : 3, (i, j, px, py, s) => paint(ctx, px, py, s, s, i / n, (i + 1) / n, j / n, (j + 1) / n, n > 20 ? 1 : 2));
    ctx.restore();
    pillTag(ctx, `${P} × ${P} · ${N} patches`, x + S / 2, y + S + 70, k ? '#FF5FA2' : '#3EE0FF', a, 34);
  });
  const x4 = clamp((env.cue('halve', 'four') + 0.1) / 0.4);
  hud(ctx, '× 4 tokens', CX, 890, { size: 74, color: '#FFE14A', alpha: x4 });
  const x16 = easeOutBack(clamp((env.cue('halve', 'sixteen') + 0.1) / 0.5));
  ctx.save(); ctx.translate(CX, 1010); ctx.scale(x16, x16);
  glow(ctx, '#FF5FA2', 50, () => hud(ctx, '× 16 attention', 0, 0, { size: 110 }));
  ctx.restore();
  // attention bars
  const bw = clamp(x16);
  rr(ctx, 120, 1090, 120, 28, 10); ctx.fillStyle = '#3EE0FF'; ctx.fill();
  ctx.fillStyle = '#FF5FA2'; ctx.globalAlpha = bw; rr(ctx, 120, 1130, 120 * 8 * bw, 28, 10); ctx.fill(); ctx.globalAlpha = 1;
}

function shotCheck(ctx, t, env) {
  const ph = env.phase('check');
  const n = 24, S = 640, x0 = CX - S / 2, y0 = 260;
  const lit = Math.floor(clamp((ph.local - 0.8) / 2.0) * n * n);
  tileGrid(ctx, x0, y0, S, n, 2, (i, j, x, y, s) => {
    const idx = j * n + i;
    ctx.fillStyle = idx < lit ? CANDY[(i + j) % 6] : 'rgba(255,255,255,0.06)';
    rr(ctx, x, y, s, s, 3); ctx.fill();
  });
  hud(ctx, '384 px · 24 × 24', CX, y0 - 28, { size: 40, color: '#3EE0FF' });
  const sum = Math.min(576, lit);
  glow(ctx, '#FF5FA2', 30, () => hud(ctx, `${sum} + 1 = ${lit >= 576 ? 577 : '…'}`, CX, y0 + S + 150, { size: 120 }));
  pillTag(ctx, 'tokens (patch 16 + CLS)', CX, y0 + S + 230, '#FFE14A', clamp(lit / 100), 36);
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  const lines = [['HALVE THE PIECE.', '#3EE0FF', 'halve'], ['QUADRUPLE THE TOKENS.', '#FFE14A', 'quadruple'], ['16× THE PAIRS.', '#FF5FA2', 'sixteen']];
  lines.forEach(([str, col, cue], i) => {
    const k = easeOutBack(clamp((env.cue('lock', cue) + 0.15) / 0.5));
    if (k <= 0) return;
    ctx.save(); ctx.translate(CX, 380 + i * 250); ctx.scale(k, k); ctx.rotate((i - 1) * 0.02);
    ctx.font = `900 ${i === 2 ? 104 : 74}px ${FACE}`;
    const w = Math.min(960, ctx.measureText(str).width + 80);
    rr(ctx, -w / 2, -110, w, 190, 40); ctx.fillStyle = col; ctx.fill();
    text(ctx, str, 0, i === 2 ? 30 : 24, { size: i === 2 ? 104 : i === 1 ? 64 : 74, weight: 900, family: FACE, color: '#1a1030', align: 'center' });
    ctx.restore();
  });
  void ph;
}

const SHOTS = { hook: shotHook, shred: shotShred, flatten: shotFlatten, tags: shotTags, count: shotCount, block: shotBlock, halve: shotHalve, check: shotCheck, lock: shotLock };

export default defineVideo({
  id: 83,
  accent: 'pink',
  posterBeat: 'count',
  backdrop: false,
  draw(ctx, t, env) {
    slate(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.6);
    grain(ctx, t, 0.03);
  },
});
