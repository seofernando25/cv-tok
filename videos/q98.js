// Q98 · "The Town Hall Problem" — format: town-hall. Isometric civic map: terracotta, teal, sand.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, rr, text, label, bigType, grain, vignette, glow, counter,
} from '../lib/kit.js';

const CX = W / 2;
const GOT = "'Trebuchet MS', 'Gill Sans', 'Segoe UI', sans-serif";
const TERRA = '#D2693E';
const TEAL = '#1E8C8A';
const SAND = '#F3DFB8';
const INK = '#2A1A14';
const GOLD = '#F6B93B';
const com = (n) => Math.round(n).toLocaleString('en-US');

const iso = (ox, oy, s) => (x, y, z = 0) => [ox + (x - y) * 0.866 * s, oy + (x + y) * 0.5 * s - z * s];
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.round(clamp(v * k, 0, 255)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function ground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#F8E8C6'); g.addColorStop(0.55, '#E9C99A'); g.addColorStop(0.72, '#3B2A2E'); g.addColorStop(1, '#171012');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // blueprint-ish street grid
  ctx.strokeStyle = 'rgba(120,70,40,0.12)'; ctx.lineWidth = 3;
  for (let i = -6; i < 16; i++) { ctx.beginPath(); ctx.moveTo(i * 110, 0); ctx.lineTo(i * 110 + 600, 1300); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * 110 + 1100, 0); ctx.lineTo(i * 110 + 500, 1300); ctx.stroke(); }
}

function poly(ctx, pts, fill, stroke = 'rgba(42,26,20,0.5)') {
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke();
}
function box(ctx, P, x, y, w, d, z0, z1, col) {
  poly(ctx, [P(x, y + d, z1), P(x + w, y + d, z1), P(x + w, y + d, z0), P(x, y + d, z0)], shade(col, 0.85));
  poly(ctx, [P(x + w, y, z1), P(x + w, y + d, z1), P(x + w, y + d, z0), P(x + w, y, z0)], shade(col, 0.65));
  poly(ctx, [P(x, y, z1), P(x + w, y, z1), P(x + w, y + d, z1), P(x, y + d, z1)], col);
}

const SPOTS = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) SPOTS.push([-5 + c * 2.4, r ? 3.1 : -4.3]);

/** token dots around a roof; returns their screen positions. */
function roofTokens(ctx, P, bx, by, z, n, col, alpha = 1, r = 6) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = P(bx + 0.9 + Math.cos(a) * 0.55, by + 0.9 + Math.sin(a) * 0.55, z + 0.02);
    out.push(p);
    ctx.fillStyle = col; ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  return out;
}

function city(ctx, t, { rise = 1, local = 0, global = 0, domeOpen = 0, tokens = 5, flash = -1, s = 56, oy = 560 } = {}) {
  const P = iso(CX - 1.3 * 0.866 * s, oy, s);
  // plaza
  poly(ctx, [P(-7, -6.5), P(7.5, -6.5), P(7.5, 7), P(-7, 7)], '#EAD2A6', 'rgba(120,70,40,0.4)');
  // dome hall base
  const dp = P(0.9, 0.0, 0);
  const sc = s / 56;
  const R = s * 2.9;
  const hall = () => {
    ctx.save();
    ctx.fillStyle = shade(TEAL, 0.7); ctx.beginPath(); ctx.ellipse(dp[0], dp[1] + 10, R * 1.05, R * 0.5, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(dp[0] - 50, dp[1] - R * 0.7, 20, dp[0], dp[1] - R * 0.3, R * 1.1);
    g.addColorStop(0, lerp1('#7FE0D8', '#FFF3B0', global)); g.addColorStop(1, shade(TEAL, 0.8));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(dp[0], dp[1], R, R * 0.5, 0, 0, Math.PI); ctx.lineTo(dp[0] - R, dp[1]); ctx.arc(dp[0], dp[1], R, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  };
  const toks = [];
  const order = SPOTS.map((s, i) => i).sort((a, b) => SPOTS[a][1] - SPOTS[b][1]);
  // back row first, then hall, then front row
  const drawB = (i) => {
    const [gx, gy] = SPOTS[i];
    const k = easeOutBack(clamp(rise * 3 - i * 0.2));
    const h = 1.5 * Math.max(0.01, k);
    const col = i % 2 ? TERRA : '#E58A5A';
    box(ctx, P, gx, gy, 1.8, 1.8, 0, h, col);
    if (k > 0.9) {
      // windows
      ctx.fillStyle = 'rgba(255,240,190,0.85)';
      for (let w = 0; w < 3; w++) { const a = P(gx + 0.25 + w * 0.5, gy + 1.8, 0.35), b = P(gx + 0.25 + w * 0.5 + 0.3, gy + 1.8, 0.7); ctx.fillRect(a[0], b[1], b[0] - a[0], a[1] - b[1]); }
      const tp = roofTokens(ctx, P, gx, gy, h, tokens, GOLD, 1, 5 * sc);
      toks.push(...tp.map((p) => ({ p, i })));
      if (local > 0) { ctx.save(); ctx.globalAlpha = local * (0.55 + 0.45 * Math.sin(t * 9 + i)); ctx.strokeStyle = '#1B6A68'; ctx.lineWidth = 3.5; ctx.beginPath(); for (let a = 0; a < tp.length; a++) for (let b = a + 1; b < tp.length; b++) { ctx.moveTo(tp[a][0], tp[a][1]); ctx.lineTo(tp[b][0], tp[b][1]); } ctx.stroke(); ctx.restore(); }
      if (flash === i) { ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 8; ctx.beginPath(); const c = [P(gx, gy, h), P(gx + 1.8, gy, h), P(gx + 1.8, gy + 1.8, h), P(gx, gy + 1.8, h)]; c.forEach((p, q) => (q ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke(); ctx.restore(); }
    }
  };
  order.filter((i) => SPOTS[i][1] < 0).forEach(drawB);
  hall();
  order.filter((i) => SPOTS[i][1] > 0).forEach(drawB);
  if (global > 0) {
    ctx.save(); ctx.globalAlpha = 0.6 * global; ctx.strokeStyle = '#B03A18'; ctx.lineWidth = 2; ctx.beginPath();
    const pts = toks.filter((_, q) => q % Math.max(1, Math.floor(tokens / 3)) === 0);
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) { if (pts[a].i === pts[b].i) continue; ctx.moveTo(pts[a].p[0], pts[a].p[1]); ctx.lineTo(pts[b].p[0], pts[b].p[1]); }
    ctx.stroke(); ctx.restore();
    glow(ctx, GOLD, 26, () => { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(dp[0], dp[1] - R - 10, 18, 0, 7); ctx.fill(); });
  }
  return { P, toks };
}
const lerp1 = (a, b, k) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const c = (s) => Math.round(lerp((A >> s) & 255, (B >> s) & 255, k));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};

function panel(ctx, x, y, w, h, fill = 'rgba(30,20,22,0.88)') { rr(ctx, x, y, w, h, 26); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.stroke(); }
const ptxt = (ctx, s, x, y, o) => text(ctx, s, x, y, { family: GOT, weight: 800, ...o });

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  city(ctx, t, { rise: easeOut(clamp(ph.local / 2)), local: clamp((ph.local - 2) / 0.6) * 0, global: clamp(env.cue('hook', 'town') / 0.8), tokens: 4 });
  const k = clamp(ph.local / 0.5);
  ptxt(ctx, 'S rooms', 90, 1060, { size: 84, color: TEAL, alpha: k });
  ptxt(ctx, '+ 1 hall', 90 + 380, 1060, { size: 84, color: TERRA, alpha: clamp(env.cue('hook', 'town') / 0.5) });
}

function shotRooms(ctx, t, env) {
  const ph = env.phase('rooms');
  const P = iso(CX, 470, 100);
  const k = easeOutBack(clamp(ph.local / 0.8));
  ctx.save(); ctx.translate(0, (1 - k) * 200); ctx.globalAlpha = clamp(k);
  box(ctx, P, -2, -2, 4, 4, 0, 2.2 * k, TERRA);
  // grid of tokens on the roof (9x9 sampled view of 37x37)
  const n = 9;
  const seen = clamp((ph.local - 0.8) / 2.4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const idx = j * n + i;
    if (idx / (n * n) > seen) continue;
    const p = P(-2 + 0.2 + (i + 0.5) * (3.6 / n), -2 + 0.2 + (j + 0.5) * (3.6 / n), 2.2);
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(p[0], p[1], 10, 0, 7); ctx.fill();
  }
  ctx.restore();
  const cnt = Math.round(1369 * clamp((ph.local - 0.8) / 2.6));
  panel(ctx, 110, 880, 860, 190);
  ptxt(ctx, '518 ÷ 14 = 37  →  37 × 37', CX, 955, { size: 48, color: '#FFE9C2', align: 'center' });
  ptxt(ctx, `${com(cnt)} tokens`, CX, 1042, { size: 74, color: GOLD, align: 'center' });
}

function counterPanel(ctx, y, title, value, col, sub) {
  panel(ctx, 70, y, 940, 190);
  ptxt(ctx, title, 110, y + 62, { size: 38, color: '#FFE9C2' });
  ptxt(ctx, com(value), 110, y + 150, { size: 84, color: col, family: "'Courier New', monospace" });
  if (sub) ptxt(ctx, sub, 970, y + 62, { size: 38, color: col, align: 'right' });
}

function shotFrame(ctx, t, env) {
  const ph = env.phase('frame');
  const local = clamp((env.cue('frame', 'gossip') + 0.2) / 0.5);
  city(ctx, t, { rise: 1, local, tokens: 6, flash: Math.floor((ph.local * 3) % 10) });
  const k = easeOut(clamp(env.cue('frame', 'eighteen') / 1.4));
  counterPanel(ctx, 900, 'frame attention  =  S · N²', 18741610 * (env.cue('frame', 'eighteen') > -0.2 ? k : 0), TEAL === '' ? '' : '#5FE3DA', 'x 1');
}

function shotGlobal(ctx, t, env) {
  const ph = env.phase('global');
  const g = easeOut(clamp(env.cue('global', 'global') / 0.9 + 0.05));
  city(ctx, t, { rise: 1, local: 0, global: g, tokens: 6 });
  const k = easeOut(clamp(env.cue('global', 'hundred') / 1.4));
  counterPanel(ctx, 900, 'global attention  =  (S · N)²', 187416100 * k, '#FF8A5C', 'x 10');
  void ph;
}

function shotRatio(ctx, t, env) {
  const ph = env.phase('ratio');
  panel(ctx, 70, 200, 940, 900);
  ptxt(ctx, 'handshakes per layer', 110, 270, { size: 40, color: '#FFE9C2' });
  // S = 10 bars, then S = 100
  const hund = easeInOut(clamp(env.cue('ratio', 'hundred') / 0.9));
  const S = Math.round(lerp(10, 100, hund));
  const frameW = 70;
  const globalW = 70 * S;
  const sc = 860 / Math.max(globalW, 860);
  const bars = [['frame', frameW * sc, '#5FE3DA'], ['global', globalW * sc, '#FF8A5C']];
  ptxt(ctx, `S = ${S}`, CX, 420, { size: 150, color: GOLD, align: 'center' });
  bars.forEach(([n, w, c], i) => {
    const y = 560 + i * 250;
    ptxt(ctx, n, 110, y - 16, { size: 46, color: c });
    rr(ctx, 110, y, 860, 120, 18); ctx.fillStyle = '#120B0D'; ctx.fill();
    const on = easeOut(clamp(ph.local / 0.7 - i * 0.3));
    glow(ctx, c, 22, () => { rr(ctx, 110, y, Math.max(14, w * on), 120, 18); ctx.fillStyle = c; ctx.fill(); });
  });
  const ex = clamp(env.cue('ratio', 'ten') / 0.4);
  ptxt(ctx, `×${S}`, CX, 1060, { size: 110, color: '#FF8A5C', align: 'center', alpha: ex });
}

function shotAlternate(ctx, t, env) {
  const ph = env.phase('alternate');
  const mode = Math.floor(ph.local / 1.1) % 2; // 0 frame, 1 global
  const blend = easeInOut(clamp((ph.local % 1.1) / 0.4));
  const g = mode === 1 ? blend : 1 - blend;
  const P = iso(CX, 420, 40);
  const layersN = 6;
  // layer stack on top
  for (let i = 0; i < layersN; i++) {
    const isG = i % 2 === 1;
    const active = Math.floor(ph.local / 1.1) % layersN === i || (ph.local / 1.1) > layersN;
    const on = (ph.local / 1.1) >= i;
    const y = 190 + i * 76;
    ctx.save(); ctx.globalAlpha = on ? 1 : 0.28;
    rr(ctx, 90, y, 900, 64, 18); ctx.fillStyle = isG ? '#B24A22' : '#16706E'; ctx.fill(); ctx.strokeStyle = on ? GOLD : 'rgba(255,255,255,0.2)'; ctx.lineWidth = on ? 4 : 2; ctx.stroke();
    ptxt(ctx, isG ? 'global attention' : 'frame attention', 120, y + 46, { size: 42, color: '#FFF3DC' });
    ptxt(ctx, isG ? 'hall' : 'rooms', 960, y + 46, { size: 40, color: GOLD, align: 'right' });
    ctx.restore();
    void active;
  }
  city(ctx, t, { rise: 1, local: 1 - g, global: g, tokens: 5, s: 36, oy: 1000 });
}

function shotHeads(ctx, t, env) {
  const ph = env.phase('heads');
  // tokens flowing to two heads
  const rowY = 300;
  for (let i = 0; i < 5; i++) {
    const x = 130 + i * 200;
    rr(ctx, x - 70, rowY - 70, 140, 140, 18); ctx.fillStyle = TERRA; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ptxt(ctx, `img ${i + 1}`, x, rowY + 80 + 28, { size: 34, color: INK, align: 'center' });
    // camera token (gold) and patch tokens
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x - 30, rowY - 20, 16, 0, 7); ctx.fill();
    ctx.fillStyle = '#FFE9C2'; for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(x + 4 + (q % 2) * 28, rowY - 12 + Math.floor(q / 2) * 34, 9, 0, 7); ctx.fill(); }
  }
  const cam = easeOut(clamp(env.cue('heads', 'camera') / 0.8));
  const dpt = easeOut(clamp(env.cue('heads', 'dpt') / 0.8));
  const flow = (x0, y0, x1, y1, k, col) => { if (k <= 0) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 60; ctx.globalAlpha = k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0, (y0 + y1) / 2, x1, y1); ctx.stroke(); ctx.restore(); };
  for (let i = 0; i < 5; i++) flow(100 + i * 200, 420, 300, 640, cam, GOLD);
  for (let i = 0; i < 5; i++) flow(160 + i * 200, 420, 760, 640, dpt, '#FFE9C2');
  const head = (x, name, col, k, out) => {
    ctx.save(); ctx.globalAlpha = clamp(k * 1.5); ctx.translate(x, 700);
    rr(ctx, -200, -60, 400, 120, 22); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ptxt(ctx, name, 0, 14, { size: 48, color: '#FFF3DC', align: 'center' });
    ptxt(ctx, out, 0, 140, { size: 38, color: '#FFE9C2', align: 'center' });
    ctx.restore();
  };
  head(300, 'camera head', '#16706E', cam, 'extrinsics + intrinsics');
  head(760, 'DPT head', '#B24A22', dpt, 'depth · pointmaps · tracks');
  const one = clamp(env.cue('heads', 'forward') / 0.5);
  if (one > 0) { rr(ctx, 150, 960, 780, 120, 60); ctx.fillStyle = GOLD; ctx.fill(); ptxt(ctx, 'ONE forward pass', CX, 1040, { size: 66, color: INK, align: 'center' }); }
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  city(ctx, t, { rise: 1, local: 0.5 + 0.5 * Math.sin(t * 3), global: 0.5 + 0.5 * Math.sin(t * 3 + 3), tokens: 4 });
  panel(ctx, 70, 860, 940, 270, 'rgba(30,20,22,0.92)');
  ptxt(ctx, 'ROOMS FOR DETAIL.', CX, 960, { size: 64, color: '#5FE3DA', align: 'center', alpha: clamp(ph.local / 0.5) });
  ptxt(ctx, 'THE HALL FOR AGREEMENT.', CX, 1040, { size: 60, color: GOLD, align: 'center', alpha: clamp((ph.local - 1.2) / 0.5) });
  ptxt(ctx, 'THE BILL GROWS WITH S.', CX, 1110, { size: 56, color: '#FF8A5C', align: 'center', alpha: clamp((env.cue('lock', 'bill')) / 0.5) });
}

const SHOTS = { hook: shotHook, rooms: shotRooms, frame: shotFrame, global: shotGlobal, ratio: shotRatio, alternate: shotAlternate, heads: shotHeads, lock: shotLock };

export default defineVideo({
  id: 98,
  backdrop: false,
  draw(ctx, t, env) {
    ground(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.5);
    grain(ctx, t, 0.035);
  },
});
