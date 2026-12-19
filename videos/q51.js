// Q51 · "The Sheet Is The Layer" — spreadsheet-live. A dark spreadsheet app; the window really slides and the sums are really computed.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rr, text, grain, vignette } from '../lib/kit.js';

const X = [[1, 2, 0, 1, 3], [0, 1, 3, 2, 1], [2, 1, 0, 1, 0], [1, 0, 2, 3, 1], [3, 1, 1, 0, 2]];
const K = [[1, 0, -1], [1, 0, -1], [1, 0, -1]];
const BIAS = 1;
const MONO = 'Menlo, Consolas, "Courier New", monospace';
const UI = 'Helvetica, Arial, sans-serif';
const GREEN = '#2fd27a';
const AMBER = '#ffb23e';
const TEAL = '#4fe0e8';
const ROSE = '#ff6b8a';
const BG = '#101517';
const LINE = '#243035';

// geometry
const RH = 82, CW = 96, HX = 40, GX = 96, GY = 300;
const colX = (c) => GX + c * CW;
const rowY = (r) => GY + r * RH;
const KX = 648; // kernel columns G..I
const YR0 = 6;  // Y lives in rows 7..9 (index 6..8)

const outAt = (i, j) => {
  let s = 0;
  const parts = [];
  for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) { const p = K[u][v] * X[i + u][j + v]; s += p; parts.push(p); }
  return { sum: s, y: s + BIAS, parts };
};
const Y = [0, 1, 2].map((i) => [0, 1, 2].map((j) => outAt(i, j).y));
const COLS = 'ABCDEFGHI';

function cellBox(ctx, x, y, w, h, fill, stroke = LINE) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
}
function num(ctx, v, x, y, w, h, { size = 44, color = '#e8f1ee', alpha = 1, sub = null } = {}) {
  text(ctx, String(v).replace('-', '\u2212'), x + w - 14, y + h / 2 + size * 0.34 + (sub ? 8 : 0), { size, weight: 600, family: MONO, color, align: 'right', alpha });
  if (sub != null) text(ctx, String(sub).replace('-', '\u2212'), x + 10, y + 28, { size: 26, family: MONO, color: '#7d8d92', alpha, weight: 500 });
}

function state(env) {
  const k = env.key;
  let pos = 0, show = false, products = false, filled = 0, popAt = -1, popIdx = -1, p = 0;
  if (k === 'hook' || k === 'setup') { show = false; filled = 0; }
  else if (k === 'first') { show = true; const l = env.phase('first').local; products = l > 1.3; filled = l > 6 ? 1 : 0; popIdx = filled ? 0 : -1; popAt = l - 6; }
  else if (k === 'trick') { show = true; products = true; filled = 1; }
  else if (k === 'slide') {
    show = true; products = true;
    p = env.phase('slide').p;
    const q = clamp(p * 1.05) * 9;
    pos = Math.min(8, Math.floor(q));
    filled = pos + 1;
    popIdx = pos; popAt = (q - pos) * env.phase('slide').dur / 9;
  } else { show = k !== 'result' ? false : false; filled = 9; }
  if (k === 'result') { filled = 9; show = false; }
  if (env.reached('params')) filled = 9;
  return { pos, show, products, filled, popAt, popIdx };
}

function drawSheet(ctx, t, env, st) {
  // background + chrome
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  // title bar
  ctx.fillStyle = '#0b0f10'; ctx.fillRect(0, 96, W, 54);
  text(ctx, 'conv_by_hand.xlsx', 40, 134, { size: 32, family: UI, weight: 600, color: '#cfd9d6' });
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(W - 220 + i * 44, 123, 11, 0, 7); ctx.fill(); });
  // formula bar
  ctx.fillStyle = '#161d20'; ctx.fillRect(0, 150, W, 84);
  rr(ctx, 24, 164, 150, 56, 8); ctx.fillStyle = '#0d1113'; ctx.fill();
  const i = Math.floor(st.pos / 3), j = st.pos % 3;
  const cellName = st.filled ? `${COLS[st.show ? Math.min(st.pos % 3, 2) : 0]}${YR0 + 1 + (st.show ? Math.floor(Math.min(st.pos, 8) / 3) : 0)}` : 'A1';
  text(ctx, cellName, 99, 205, { size: 38, family: MONO, color: '#cfd9d6', align: 'center' });
  text(ctx, 'fx', 214, 207, { size: 38, family: UI, weight: 700, color: GREEN, style: 'italic' });
  const a = `${COLS[j]}${i + 1}:${COLS[j + 2]}${i + 3}`;
  const f = st.show ? `=SUMPRODUCT(${a},$G$1:$I$3)+$G$5` : (env.is('hook', 'setup') ? '=SUMPRODUCT(...)' : '');
  const typing = env.key === 'first' ? clamp(env.phase('first').local / 1.3) : 1;
  text(ctx, f.slice(0, Math.round(f.length * typing)), 276, 205, { size: 38, family: MONO, color: '#e8f1ee' });
  // column letters
  ctx.fillStyle = '#1b2428'; ctx.fillRect(0, 234, W, 66);
  for (let c = 0; c < 9; c++) {
    const x = c < 5 ? colX(c) : (c === 5 ? 576 : KX + (c - 6) * CW);
    if (c === 5) continue;
    const cx = c < 5 ? colX(c) : KX + (c - 6) * CW;
    ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.strokeRect(cx, 234, CW, 66);
    text(ctx, COLS[c], cx + CW / 2, 280, { size: 36, family: UI, weight: 600, color: '#9fb0b4', align: 'center' });
  }
  // row numbers
  for (let r = 0; r < 9; r++) {
    ctx.fillStyle = '#1b2428'; ctx.fillRect(HX, rowY(r), GX - HX, RH);
    ctx.strokeStyle = LINE; ctx.strokeRect(HX, rowY(r), GX - HX, RH);
    text(ctx, String(r + 1), HX + (GX - HX) / 2, rowY(r) + 54, { size: 34, family: UI, color: '#9fb0b4', align: 'center' });
  }
  // X grid
  const win = (r, c) => st.show && r >= i && r < i + 3 && c >= j && c < j + 3;
  const setup = env.key === 'setup' ? easeOut(clamp(env.phase('setup').local / 0.8)) : 1;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const inW = win(r, c);
    cellBox(ctx, colX(c), rowY(r), CW, RH, inW ? 'rgba(255,178,62,0.14)' : '#121a1d');
    const prod = inW && st.products ? K[r - i][c - j] * X[r][c] : null;
    if (prod != null) num(ctx, prod, colX(c), rowY(r), CW, RH, { color: prod === 0 ? '#7d8d92' : prod > 0 ? AMBER : ROSE, sub: X[r][c], size: 46 });
    else num(ctx, X[r][c], colX(c), rowY(r), CW, RH, { alpha: env.key === 'hook' ? 0.5 : 1 });
  }
  // kernel + bias
  const kv = env.key === 'hook' ? 0.3 : setup;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    cellBox(ctx, KX + c * CW, rowY(r), CW, RH, 'rgba(79,224,232,0.08)');
    num(ctx, K[r][c], KX + c * CW, rowY(r), CW, RH, { color: c === 1 && env.key === 'trick' ? '#7d8d92' : TEAL, alpha: kv });
  }
  text(ctx, 'kernel K', KX + 3 * CW / 2, rowY(3) + 50, { size: 34, family: UI, color: TEAL, align: 'center', alpha: kv });
  cellBox(ctx, KX, rowY(4), CW, RH, 'rgba(47,210,122,0.1)');
  num(ctx, BIAS, KX, rowY(4), CW, RH, { color: GREEN, alpha: kv });
  text(ctx, '\u2190 bias b', KX + CW + 18, rowY(4) + 54, { size: 34, family: UI, color: GREEN, alpha: kv });
  if (env.key === 'trick') {
    const g = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.strokeStyle = `rgba(255,107,138,${0.5 + 0.5 * g})`; ctx.lineWidth = 6; ctx.strokeRect(KX + CW + 2, rowY(0) + 2, CW - 4, 3 * RH - 4);
  }
  // window outline
  if (st.show) {
    const wp = env.key === 'slide' ? 1 : 1;
    ctx.save();
    ctx.shadowColor = AMBER; ctx.shadowBlur = 24;
    ctx.strokeStyle = AMBER; ctx.lineWidth = 7;
    ctx.strokeRect(colX(j) + 2, rowY(i) + 2, 3 * CW - 4, 3 * RH - 4);
    ctx.restore();
  }
  // Y grid rows 7..9
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const idx = r * 3 + c;
    const on = idx < st.filled;
    cellBox(ctx, colX(c), rowY(YR0 + r), CW, RH, on ? 'rgba(47,210,122,0.12)' : '#101517');
    if (on) {
      const k = idx === st.popIdx ? easeOutBack(clamp(st.popAt / 0.35)) : 1;
      const v = Y[r][c];
      ctx.save();
      ctx.translate(colX(c) + CW / 2, rowY(YR0 + r) + RH / 2); ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
      ctx.translate(-(colX(c) + CW / 2), -(rowY(YR0 + r) + RH / 2));
      num(ctx, v, colX(c), rowY(YR0 + r), CW, RH, { color: v === 4 && env.is('result') ? '#fff' : GREEN, size: 48 });
      ctx.restore();
    }
  }
  text(ctx, 'output Y', colX(0) + 1.5 * CW, rowY(YR0) - 12, { size: 34, family: UI, color: GREEN, align: 'center', alpha: st.filled ? 1 : 0.4 });
  // result emphasis
  if (env.key === 'result') {
    const g = 0.6 + 0.4 * Math.sin(t * 6);
    ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 30 * g;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(colX(2) + 2, rowY(YR0 + 1) + 2, CW - 4, RH - 4); ctx.restore();
    text(ctx, 'dark \u2192 bright', colX(2) + CW + 20, rowY(YR0 + 1) + 56, { size: 38, family: UI, weight: 700, color: '#fff' });
  }
  // right-hand side panel (rows 7..9, columns G-I): running sum
  if (st.show) {
    const o = outAt(i, j);
    const x = KX, y = rowY(YR0);
    rr(ctx, x, y, 3 * CW, 3 * RH, 12); ctx.fillStyle = '#161d20'; ctx.fill();
    text(ctx, 'sum', x + 18, y + 56, { size: 36, family: MONO, color: '#9fb0b4' });
    text(ctx, String(o.sum).replace('-', '\u2212'), x + 3 * CW - 18, y + 56, { size: 44, family: MONO, weight: 700, color: AMBER, align: 'right' });
    text(ctx, '+ bias', x + 18, y + 128, { size: 36, family: MONO, color: '#9fb0b4' });
    text(ctx, '+1', x + 3 * CW - 18, y + 128, { size: 44, family: MONO, weight: 700, color: GREEN, align: 'right' });
    text(ctx, '= ' + String(o.y).replace('-', '\u2212'), x + 3 * CW - 18, y + 214, { size: 64, family: MONO, weight: 800, color: '#fff', align: 'right' });
    text(ctx, `position ${st.pos + 1} of 9`, x + 18, y + 186, { size: 32, family: UI, color: '#7d8d92' });
  } else if (env.key === 'params' || env.key === 'lock') {
    const x = KX, y = rowY(YR0);
    const pr = env.key === 'params' ? easeOut(clamp(env.phase('params').local / 1.2)) : 1;
    rr(ctx, x, y, 3 * CW, 3 * RH, 12); ctx.fillStyle = '#161d20'; ctx.fill();
    text(ctx, '9 + 1 = 10', x + 18, y + 90, { size: 62, family: MONO, weight: 800, color: '#fff', alpha: pr });
    text(ctx, 'weights + bias', x + 18, y + 140, { size: 32, family: UI, color: '#9fb0b4', alpha: pr });
    text(ctx, '\u00d7 9 positions', x + 18, y + 210, { size: 44, family: MONO, weight: 700, color: GREEN, alpha: pr });
  }
  // sheet tabs + status bar (above caption band)
  const ty = rowY(9) + 18;
  ctx.fillStyle = '#0b0f10'; ctx.fillRect(0, ty, W, 70);
  ['image', 'kernel', 'output'].forEach((n, k) => {
    const x = 40 + k * 190;
    rr(ctx, x, ty, 176, 56, 10); ctx.fillStyle = k === 0 ? '#1f2d27' : '#141b1e'; ctx.fill();
    text(ctx, n, x + 88, ty + 40, { size: 32, family: UI, weight: 600, color: k === 0 ? GREEN : '#7d8d92', align: 'center' });
  });
  const sum = st.show ? outAt(i, j).sum : 0;
  text(ctx, st.show ? `SUM: ${String(sum).replace('-', '\u2212')}` : 'READY', W - 40, ty + 42, { size: 34, family: MONO, color: '#9fb0b4', align: 'right' });
  // hook overlay
  if (env.key === 'hook') {
    const p = easeOut(clamp(env.phase('hook').local / 0.6));
    ctx.fillStyle = `rgba(16,21,23,${0.0 + 0.0})`;
    ctx.save(); ctx.globalAlpha = p;
    rr(ctx, 60, 760, 960, 230, 24); ctx.fillStyle = 'rgba(11,15,16,0.92)'; ctx.fill();
    ctx.strokeStyle = GREEN; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, 'neural_net_FINAL_v3.xlsx', W / 2, 850, { size: 44, family: MONO, color: '#e8f1ee', align: 'center', weight: 700 });
    text(ctx, '#REF! no. it\u2019s fine.', W / 2, 930, { size: 40, family: MONO, color: GREEN, align: 'center' });
    ctx.restore();
  }
}

export default defineVideo({
  id: 51,
  backdrop: false,
  draw(ctx, t, env) {
    const st = state(env);
    drawSheet(ctx, t, env, st);
    vignette(ctx, 0.45);
    grain(ctx, t, 0.03);
  },
});
