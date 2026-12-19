// Q160 · "Bigger By Inserting Nothing" — fractionally-strided.
// World: a tungsten darkroom ENLARGER (amber lamp, negative carrier, sliding lens,
// cream print easel) — not q63's red-safelight film strips. The maths is real:
// input [1,2,3,4], one blank inserted between each pair, full conv with kernel
// [1,1,1] gives the print [1,1,3,2,5,3,7,4,4] (9 pixels), computed in code.
// All motion keys off env phases/cues, never absolute seconds.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack,
  text, measureText, rr, vignette, grain, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const AMBER = '#FFB35C';
const AMBER_HI = '#FFD9A0';
const CREAM = '#F0E4CC';
const INK = '#3A2A18';
const DIM = '#8A6F52';
const RED = '#FF5A4E';
const GREEN = '#5FD68A';
const SKY = '#7EC8FF';
const WOOD = '#241A13';
const WOOD_EDGE = '#3E2E20';

// ── the real maths ───────────────────────────────────────────────────────────
const IN = [1, 2, 3, 4];
const KER = [1, 1, 1];
// zero-insert (s=2 -> one blank between each pair) + full-conv padding (k-1 each side)
const EXT = [0, 0, 1, 0, 2, 0, 3, 0, 4, 0, 0];
const OUT = Array.from({ length: 9 }, (_, i) => KER.reduce((s, k, j) => s + k * EXT[i + j], 0));

// ── geometry ─────────────────────────────────────────────────────────────────
const P = 72, SW = 60, SX0 = 144;           // extended-strip slots (11)
const slotCX = (i) => SX0 + i * P + SW / 2;
const WW = 150, WG = 20, WX0 = 210;         // wide layout (4 real frames)
const wideCX = (j) => WX0 + j * (WW + WG) + WW / 2;
const STRIP = { x: 130, y: 390, w: 820, h: 120 };
const FRAME_Y = 410, FRAME_H = 80;
const PRINT = { x: 120, y: 830, w: 840, h: 100 };
const SIGN = { x: 660, y: 130, w: 356, h: 180 };

// rich mono text with sub/superscript runs (sizes clamped >= 36)
function rich(ctx, parts, x, y, o = {}) {
  const size = o.size || 36;
  const weight = o.weight || 700;
  const family = o.family || 'mono';
  const alpha = o.alpha ?? 1;
  const subSize = (s) => Math.max(36, Math.round(s * 0.72));
  let total = 0;
  const widths = parts.map((pt) => {
    const s = pt.size || size;
    const wMain = measureText(ctx, pt.t, { size: s, weight, family });
    const wSub = pt.sub ? measureText(ctx, pt.sub, { size: subSize(s), weight, family }) : 0;
    const w = wMain + wSub;
    total += w;
    return { wMain, w };
  });
  let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
  parts.forEach((pt, i) => {
    const s = pt.size || size;
    const col = pt.col || o.color || CREAM;
    text(ctx, pt.t, cx, y, { size: s, weight, family, color: col, alpha });
    if (pt.sub) text(ctx, pt.sub, cx + widths[i].wMain, y + s * 0.22, { size: subSize(s), weight, family, color: col, alpha });
    cx += widths[i].w;
  });
  return total;
}

function bracket(ctx, x1, x2, y, label, col, alpha = 1, labelDy = -14) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y - 12); ctx.lineTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2, y - 12);
  ctx.stroke();
  ctx.restore();
  text(ctx, label, (x1 + x2) / 2, y + labelDy + 36, { size: 36, weight: 700, family: 'mono', color: col, align: 'center', alpha });
}

// ── machine state (derived from env, never absolute seconds) ─────────────────
function machineState(env) {
  const k = env.key;
  let zp = 0; // zero-insertion layout progress
  if (k === 'zeros') zp = easeInOut(clamp(env.phase('zeros').p / 0.6));
  else if (env.reached('zeros')) zp = 1;
  let lensX = slotCX(1);
  let f = -1; // float output index under the lens (-1 = parked)
  let revealed = 0;
  if (k === 'filter') {
    const lp = easeInOut(clamp((env.phase('filter').p - 0.08) / 0.84));
    f = lp * 8;
    lensX = slotCX(1 + f);
    revealed = clamp(Math.floor(f + 0.2) + 1, 0, 9);
  } else if (env.reached('worked')) {
    revealed = 9;
    if (k === 'worked') lensX = slotCX(9);
    else if (k === 'size') lensX = lerp(slotCX(9), slotCX(1), easeInOut(clamp(env.phase('size').p / 0.25)));
  }
  let power = 1;
  if (k === 'hook') {
    const l = env.phase('hook').local;
    power = l < 0.25 ? 0 : l < 0.9 ? (Math.sin(l * 40) > 0 ? 1 : 0.25) : 1;
  }
  const dim = env.is('transpose', 'name', 'myth') ? 0.15 : 1;
  return { zp, lensX, f, revealed, power, dim };
}

// ── background ───────────────────────────────────────────────────────────────
function drawBg(ctx, t, power) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#170F0B');
  g.addColorStop(0.6, '#100A07');
  g.addColorStop(1, '#080503');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // lamp glow on the wall
  const rg = ctx.createRadialGradient(390, 240, 30, 390, 240, 620);
  rg.addColorStop(0, withAlpha(AMBER, 0.20 * power));
  rg.addColorStop(0.5, withAlpha(AMBER, 0.06 * power));
  rg.addColorStop(1, withAlpha(AMBER, 0));
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  // faint plaster texture
  ctx.fillStyle = 'rgba(255,255,255,0.014)';
  for (let y = 0; y < H; y += 46) ctx.fillRect(0, y, W, 2);
}

// ── the enlarger ─────────────────────────────────────────────────────────────
function drawMachine(ctx, t, env, st) {
  const { zp, lensX, f, revealed, power } = st;
  ctx.save();
  ctx.globalAlpha *= st.dim;
  // column + base
  rr(ctx, 60, 170, 56, 960, 12);
  ctx.fillStyle = '#1E1610'; ctx.fill();
  ctx.strokeStyle = '#33261A'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = withAlpha(AMBER, 0.18 * power);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(112, 185); ctx.lineTo(112, 1115); ctx.stroke();
  rr(ctx, 36, 1120, 320, 36, 10);
  ctx.fillStyle = '#1A120C'; ctx.fill();
  // lamp head
  rr(ctx, 140, 170, 500, 120, 18);
  ctx.fillStyle = WOOD; ctx.fill();
  ctx.strokeStyle = WOOD_EDGE; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(170 + i * 26, 186, 14, 10);
  }
  // bulb
  ctx.save();
  ctx.shadowColor = AMBER_HI;
  ctx.shadowBlur = 70 * power;
  ctx.beginPath(); ctx.arc(390, 234, 24, 0, TAU);
  ctx.fillStyle = withAlpha(AMBER_HI, 0.95 * power);
  ctx.fill();
  ctx.restore();
  // lamp cone down to the carrier
  const cg = ctx.createLinearGradient(0, 290, 0, 395);
  cg.addColorStop(0, withAlpha(AMBER, 0.16 * power));
  cg.addColorStop(1, withAlpha(AMBER, 0.03 * power));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(200, 290); ctx.lineTo(580, 290); ctx.lineTo(936, 395); ctx.lineTo(144, 395);
  ctx.closePath(); ctx.fill();
  // negative carrier strip
  rr(ctx, STRIP.x, STRIP.y, STRIP.w, STRIP.h, 10);
  ctx.fillStyle = '#1C120D'; ctx.fill();
  ctx.strokeStyle = '#3A2A1E'; ctx.lineWidth = 3; ctx.stroke();
  // sprocket holes
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  for (let x = STRIP.x + 14; x < STRIP.x + STRIP.w - 10; x += 34) {
    ctx.fillRect(x, STRIP.y + 8, 16, 8);
    ctx.fillRect(x, STRIP.y + STRIP.h - 16, 16, 8);
  }
  // pad ghost slots (full-conv overhang)
  const padA = clamp((zp - 0.5) / 0.3) * 0.3;
  for (const i of [0, 1, 9, 10]) {
    ctx.save();
    ctx.globalAlpha *= padA;
    rr(ctx, SX0 + i * P, FRAME_Y, SW, FRAME_H, 8);
    ctx.strokeStyle = withAlpha(AMBER, 0.7);
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.restore();
  }
  // real frames (animate wide -> slotted)
  for (let j = 0; j < 4; j++) {
    const cx = lerp(wideCX(j), slotCX(2 + 2 * j), zp);
    const w = lerp(WW, SW, zp);
    rr(ctx, cx - w / 2, FRAME_Y, w, FRAME_H, 8);
    ctx.fillStyle = '#2A1C12'; ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.55); ctx.lineWidth = 3; ctx.stroke();
    text(ctx, String(IN[j]), cx, FRAME_Y + 56, { size: 44, weight: 800, family: 'mono', color: AMBER_HI, align: 'center' });
  }
  // inserted blanks with splice tape
  for (let i = 0; i < 3; i++) {
    const bp = clamp((zp - 0.35 - i * 0.08) / 0.3);
    if (bp <= 0) continue;
    const cx = slotCX(3 + 2 * i);
    const s = easeOutBack(bp);
    ctx.save();
    ctx.translate(cx, FRAME_Y + FRAME_H / 2);
    ctx.scale(s, s);
    ctx.translate(-cx, -(FRAME_Y + FRAME_H / 2));
    rr(ctx, cx - SW / 2, FRAME_Y, SW, FRAME_H, 8);
    ctx.fillStyle = '#140D09'; ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.8); ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '0', cx, FRAME_Y + 56, { size: 40, weight: 700, family: 'mono', color: withAlpha(AMBER, 0.75), align: 'center' });
    // splice tape
    ctx.fillStyle = withAlpha(AMBER_HI, 0.5);
    for (const dx of [-SW / 2 - 4, SW / 2 + 4]) {
      ctx.save();
      ctx.translate(cx + dx, FRAME_Y + 16);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-9, -4, 18, 8);
      ctx.restore();
      ctx.save();
      ctx.translate(cx + dx, FRAME_Y + FRAME_H - 16);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-9, -4, 18, 8);
      ctx.restore();
    }
    ctx.restore();
  }
  // input bracket
  const bx1 = lerp(wideCX(0), slotCX(2), zp);
  const bx2 = lerp(wideCX(3), slotCX(8), zp);
  bracket(ctx, bx1, bx2, 352, '4 in', AMBER, 0.9, -40);
  // lens assembly
  const ly = 560;
  // lens-to-print cone
  if (st.dim > 0.5) {
    const lg = ctx.createLinearGradient(0, 690, 0, 830);
    lg.addColorStop(0, withAlpha(AMBER, 0.13 * power));
    lg.addColorStop(1, withAlpha(AMBER, 0.02 * power));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(lensX - 36, 690); ctx.lineTo(lensX + 36, 690);
    ctx.lineTo(lensX + 64, 830); ctx.lineTo(lensX - 64, 830);
    ctx.closePath(); ctx.fill();
  }
  // barrel
  rr(ctx, lensX - 70, ly, 140, 130, 20);
  ctx.fillStyle = WOOD; ctx.fill();
  ctx.strokeStyle = WOOD_EDGE; ctx.lineWidth = 3; ctx.stroke();
  // glass
  const gg = ctx.createRadialGradient(lensX - 14, 611, 6, lensX, 625, 48);
  gg.addColorStop(0, withAlpha(AMBER_HI, 0.9 * power));
  gg.addColorStop(0.6, withAlpha(AMBER, 0.45 * power));
  gg.addColorStop(1, 'rgba(20,12,8,0.9)');
  ctx.beginPath(); ctx.arc(lensX, 625, 48, 0, TAU);
  ctx.fillStyle = gg; ctx.fill();
  ctx.strokeStyle = '#0E0906'; ctx.lineWidth = 5; ctx.stroke();
  // three aperture blades = the three taps
  ctx.strokeStyle = 'rgba(10,6,4,0.85)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let b = 0; b < 3; b++) {
    const a = -Math.PI / 2 + (b * TAU) / 3;
    ctx.beginPath();
    ctx.moveTo(lensX + Math.cos(a) * 44, 625 + Math.sin(a) * 44);
    ctx.lineTo(lensX + Math.cos(a + 2.1) * 44, 625 + Math.sin(a + 2.1) * 44);
    ctx.stroke();
  }
  // kernel window outline over the strip
  if (f >= 0) {
    const i = clamp(Math.round(f), 0, 8);
    ctx.save();
    ctx.strokeStyle = withAlpha(AMBER_HI, 0.85);
    ctx.lineWidth = 4;
    ctx.shadowColor = AMBER;
    ctx.shadowBlur = 16;
    rr(ctx, SX0 + i * P - 6, FRAME_Y - 6, 2 * P + SW + 12, FRAME_H + 12, 12);
    ctx.stroke();
    ctx.restore();
  }
  // print easel paper (skipped when the machine is faded back for wall beats)
  if (st.dim > 0.5) {
    rr(ctx, PRINT.x, PRINT.y, PRINT.w, PRINT.h, 10);
    ctx.fillStyle = '#E9DCBE'; ctx.fill();
    ctx.strokeStyle = '#B9A97F'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(120,95,60,0.06)';
    for (let y = PRINT.y + 12; y < PRINT.y + PRINT.h; y += 14) ctx.fillRect(PRINT.x + 6, y, PRINT.w - 12, 2);
  }
  // print frames
  if (st.dim > 0.5) for (let i = 0; i < 9; i++) {
    const cx = slotCX(i + 1);
    let pop = 0;
    if (env.key === 'filter' && f >= 0) pop = clamp((f - i) / 0.25);
    else if (env.reached('worked')) pop = 1;
    if (pop <= 0) {
      ctx.save();
      ctx.globalAlpha *= 0.35;
      rr(ctx, cx - SW / 2, PRINT.y + 10, SW, PRINT.h - 20, 8);
      ctx.strokeStyle = '#8A7A58';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const s = easeOutBack(pop);
    ctx.save();
    ctx.translate(cx, PRINT.y + PRINT.h / 2);
    ctx.scale(s, s);
    ctx.translate(-cx, -(PRINT.y + PRINT.h / 2));
    rr(ctx, cx - SW / 2, PRINT.y + 10, SW, PRINT.h - 20, 8);
    ctx.fillStyle = '#F5EBD4'; ctx.fill();
    ctx.strokeStyle = '#C9B98F'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(OUT[i]), cx, PRINT.y + 68, { size: 44, weight: 800, family: 'mono', color: INK, align: 'center' });
    ctx.restore();
  }
  // output bracket
  if (env.reached('filter') && st.dim > 0.5) {
    bracket(ctx, slotCX(1), slotCX(9), 952, '9 out', AMBER, 0.9, 8);
  }
  ctx.restore();
}

// ── wall sign ────────────────────────────────────────────────────────────────
function drawSign(ctx, env, st) {
  ctx.save();
  ctx.globalAlpha *= env.is('transpose', 'name', 'myth') ? 0.3 : 1;
  // cords
  ctx.strokeStyle = '#3A2A1E';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(700, 40); ctx.lineTo(708, SIGN.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(976, 40); ctx.lineTo(968, SIGN.y); ctx.stroke();
  rr(ctx, SIGN.x, SIGN.y, SIGN.w, SIGN.h, 14);
  ctx.fillStyle = WOOD; ctx.fill();
  ctx.strokeStyle = WOOD_EDGE; ctx.lineWidth = 3; ctx.stroke();
  const cx = SIGN.x + SIGN.w / 2;
  const k = env.key;
  if (k === 'size') {
    const a1 = clamp(env.cue('size', 'stride') / 0.3);
    const a2 = clamp(env.cue('size', 'kernel') / 0.3);
    const a3 = clamp(env.cue('size', 'two') / 0.3);
    rich(ctx, [{ t: 'n', sub: 'out' }, { t: ' = s(n-1)' }], cx, 186, { size: 36, align: 'center', alpha: a1 });
    rich(ctx, [{ t: '+ k - 2p' }], cx, 234, { size: 36, align: 'center', alpha: a2 });
    rich(ctx, [{ t: '2*3 + 3 - 0 = 9', col: AMBER_HI }], cx, 286, { size: 36, align: 'center', alpha: a3 });
  } else if (k === 'lock') {
    const p = env.phase('lock').p;
    const items = ['INSERT ZEROS', 'SMOOTH', 'UPSAMPLE'];
    items.forEach((s, i) => {
      const a = clamp(p * 3 - i * 0.7);
      const y = 152 + i * 54;
      rr(ctx, cx - 160, y, 320, 44, 12);
      ctx.fillStyle = withAlpha(AMBER, 0.10 + 0.14 * a);
      ctx.fill();
      ctx.strokeStyle = withAlpha(AMBER, 0.3 + 0.6 * a);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      text(ctx, s, cx, y + 32, { size: 36, weight: 700, family: 'mono', color: mix(DIM, AMBER_HI, a), align: 'center' });
    });
  } else {
    text(ctx, 'ENLARGER No.2', cx, 212, { size: 40, weight: 800, family: 'mono', color: CREAM, align: 'center' });
    text(ctx, 'darkroom 3', cx, 262, { size: 36, weight: 600, family: 'mono', color: DIM, align: 'center' });
  }
  ctx.restore();
}

// ── beat overlays ────────────────────────────────────────────────────────────
function drawZerosOverlay(ctx, env) {
  const a = clamp(env.phase('zeros').p * 2.5);
  text(ctx, 'insert s-1 = 1 blank', 540, 550, { size: 36, weight: 700, family: 'mono', color: AMBER_HI, align: 'center', alpha: a });
  const b = clamp(env.cue('zeros', 'fractional') / 0.3);
  if (b > 0) {
    const s = easeOutBack(b);
    ctx.save();
    ctx.translate(540, 1060); ctx.scale(s, s); ctx.translate(-540, -1060);
    rr(ctx, 330, 1020, 420, 76, 18);
    ctx.fillStyle = 'rgba(28,18,13,0.95)'; ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'FRACTIONAL STRIDE', 540, 1072, { size: 40, weight: 800, family: 'mono', color: AMBER_HI, align: 'center' });
    ctx.restore();
  }
}

function drawFilterOverlay(ctx, env) {
  const a = clamp(env.phase('filter').p * 3);
  text(ctx, '3-tap filter [1 1 1]', 540, 548, { size: 36, weight: 700, family: 'mono', color: AMBER_HI, align: 'center', alpha: a });
}

function drawWorkedOverlay(ctx, env) {
  const p = env.phase('worked').p;
  // sequential glow: inputs first, then print frames
  if (p < 0.45) {
    const gi = clamp(Math.floor((p / 0.45) * 4), 0, 3);
    const cx = slotCX(2 + 2 * gi);
    ctx.save();
    ctx.shadowColor = AMBER_HI;
    ctx.shadowBlur = 30;
    ctx.strokeStyle = AMBER_HI;
    ctx.lineWidth = 5;
    rr(ctx, cx - SW / 2 - 4, FRAME_Y - 4, SW + 8, FRAME_H + 8, 10);
    ctx.stroke();
    ctx.restore();
  } else {
    const pi = clamp(Math.floor(((p - 0.45) / 0.55) * 9), 0, 8);
    const cx = slotCX(pi + 1);
    ctx.save();
    ctx.shadowColor = '#FFF3D6';
    ctx.shadowBlur = 30;
    ctx.strokeStyle = '#FFF3D6';
    ctx.lineWidth = 5;
    rr(ctx, cx - SW / 2 - 4, PRINT.y + 6, SW + 8, PRINT.h - 12, 10);
    ctx.stroke();
    ctx.restore();
  }
  const c = clamp((p - 0.5) / 0.2);
  if (c > 0) {
    const s = easeOutBack(c);
    ctx.save();
    ctx.translate(190, 640); ctx.scale(s, s); ctx.translate(-190, -640);
    text(ctx, '4 -> 9', 190, 640, { size: 72, weight: 800, family: 'mono', color: AMBER_HI, align: 'center' });
    ctx.restore();
  }
}

function assistantBubble(ctx, str, x, y, p) {
  if (p <= 0) return;
  const s = easeOutBack(clamp(p));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-x, -y);
  ctx.beginPath(); ctx.arc(x + 44, y + 52, 40, 0, TAU);
  ctx.fillStyle = withAlpha(SKY, 0.22); ctx.fill();
  ctx.strokeStyle = SKY; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'A', x + 44, y + 66, { size: 44, weight: 800, family: 'display', color: SKY, align: 'center' });
  const bw = measureText(ctx, str, { size: 44, weight: 700, family: 'display' }) + 56;
  rr(ctx, x + 100, y, bw, 96, 26);
  ctx.fillStyle = 'rgba(16,24,36,0.95)'; ctx.fill();
  ctx.strokeStyle = withAlpha(SKY, 0.7); ctx.lineWidth = 3; ctx.stroke();
  text(ctx, str, x + 100 + bw / 2, y + 62, { size: 44, weight: 700, family: 'display', color: '#EAF4FF', align: 'center' });
  ctx.restore();
}

function stamp(ctx, cx, cy, lines, col, rot, scale, crossP) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const w = 560, h = lines.length > 1 ? 190 : 150;
  ctx.strokeStyle = col;
  ctx.lineWidth = 9;
  rr(ctx, -w / 2, -h / 2, w, h, 18);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  rr(ctx, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 10);
  ctx.stroke();
  lines.forEach((ln, i) => {
    text(ctx, ln, 0, (i - (lines.length - 1) / 2) * 62 + 20, { size: lines.length > 1 ? 52 : 64, weight: 800, family: 'display', color: col, align: 'center' });
  });
  if (crossP > 0) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    const k = easeOut(crossP);
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 20, -h / 2 - 20);
    ctx.lineTo(lerp(-w / 2 - 20, w / 2 + 20, k), lerp(-h / 2 - 20, h / 2 + 20, k));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2 + 20, -h / 2 - 20);
    ctx.lineTo(lerp(w / 2 + 20, -w / 2 - 20, k), lerp(-h / 2 - 20, h / 2 + 20, k));
    ctx.stroke();
  }
  ctx.restore();
}

function drawTranspose(ctx, env) {
  const p = env.phase('transpose').p;
  text(ctx, 'BACKPROP THROUGH CONV', 540, 522, { size: 36, weight: 700, family: 'mono', color: AMBER_HI, align: 'center' });
  const M = [[1, 2, 0], [0, 1, 3], [2, 0, 1]];
  const cell = 92, gap = 12, pitch = cell + gap;
  const L = { x: 135, y: 585 }, R = { x: 645, y: 585 };
  const lc = (r, c) => [L.x + c * pitch + cell / 2, L.y + r * pitch + cell / 2];
  const rc = (r, c) => [R.x + c * pitch + cell / 2, R.y + r * pitch + cell / 2];
  // plates
  for (const P0 of [{ x: 110, y: 560 }, { x: 620, y: 560 }]) {
    rr(ctx, P0.x, P0.y, 350, 350, 22);
    ctx.fillStyle = 'rgba(28,18,13,0.92)'; ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.4); ctx.lineWidth = 3; ctx.stroke();
  }
  // cell outlines
  ctx.strokeStyle = withAlpha(AMBER, 0.18);
  ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    rr(ctx, L.x + c * pitch, L.y + r * pitch, cell, cell, 12); ctx.stroke();
    rr(ctx, R.x + c * pitch, R.y + r * pitch, cell, cell, 12); ctx.stroke();
  }
  // values travel from (r,c) on the left to (c,r) on the right = the transpose
  const tp = easeInOut(clamp((p - 0.15) / 0.6));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const k = clamp(tp * 1.25 - (r + c) * 0.07);
    const [x1, y1] = lc(r, c);
    const [x2, y2] = rc(c, r);
    const x = lerp(x1, x2, k);
    const y = lerp(y1, y2, k) - Math.sin(k * Math.PI) * 40;
    text(ctx, String(M[r][c]), x, y + 16, { size: 48, weight: 800, family: 'mono', color: k > 0.98 ? AMBER_HI : CREAM, align: 'center' });
  }
  // arrow + labels
  const ap = easeOut(clamp(p * 2));
  ctx.save();
  ctx.strokeStyle = withAlpha(CREAM, 0.6);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(478, 735); ctx.lineTo(478 + 120 * ap, 735); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(478 + 120 * ap - 16, 721); ctx.lineTo(478 + 120 * ap, 735); ctx.lineTo(478 + 120 * ap - 16, 749); ctx.stroke();
  ctx.restore();
  text(ctx, 'flip', 540, 700, { size: 36, weight: 700, family: 'mono', color: DIM, align: 'center', alpha: ap });
  text(ctx, 'conv weights W', 285, 962, { size: 36, weight: 700, family: 'mono', color: CREAM, align: 'center' });
  text(ctx, 'W transpose', 795, 962, { size: 36, weight: 700, family: 'mono', color: AMBER_HI, align: 'center', alpha: clamp(p * 2 - 0.5) });
  text(ctx, 'backprop multiplies by the transpose', 540, 1030, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center', alpha: clamp(p * 2 - 0.8) });
}

function drawName(ctx, env) {
  const p = env.phase('name').p;
  assistantBubble(ctx, 'deconvolution?', 90, 1020, clamp(p * 3));
  const sp = clamp((p - 0.3) / 0.25);
  if (sp > 0) {
    const s = easeOutBack(sp);
    stamp(ctx, 540, 700, ['DECONVOLUTION'], RED, -0.12, s, 0);
  }
}

function drawMyth(ctx, env) {
  const p = env.phase('myth').p;
  // the crossed-out stamp moves left, the correction slams in on the right
  const mv = easeInOut(clamp(p / 0.3));
  stamp(ctx, lerp(540, 320, mv), 640, ['DECONVOLUTION'], RED, -0.12, 0.62, 1);
  const gp = clamp((p - 0.3) / 0.25);
  if (gp > 0) {
    const s = easeOutBack(gp);
    stamp(ctx, 770, 640, ['LEARNED', 'UPSAMPLING'], GREEN, 0.08, 0.62 * s, 0);
  }
  text(ctx, 'never inverts - learns to upsample', 540, 850, { size: 36, weight: 600, family: 'body', color: DIM, align: 'center', alpha: clamp(p * 2 - 0.6) });
}

function drawLock(ctx, env, st) {
  const p = env.phase('lock').p;
  // warm pulse over the finished print
  const pulse = 0.5 + 0.5 * Math.sin(env.t * 3);
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.2 * pulse;
  ctx.shadowColor = AMBER_HI;
  ctx.shadowBlur = 40;
  rr(ctx, PRINT.x, PRINT.y, PRINT.w, PRINT.h, 10);
  ctx.strokeStyle = AMBER_HI;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  const a = clamp(p * 2.5 - 0.5);
  text(ctx, "the decoder's zoom lens", 540, 1082, { size: 40, weight: 700, family: 'display', color: AMBER_HI, align: 'center', alpha: a });
}

// ── foreground ───────────────────────────────────────────────────────────────
function drawShelf(ctx) {
  // darkroom shelf with chemistry bottles, near-black with a faint amber rim
  const bottles = [
    { x: 812, w: 34, h: 96, fill: 0.5 },
    { x: 858, w: 40, h: 128, fill: 0.8 },
    { x: 908, w: 30, h: 76, fill: 0.35 },
  ];
  for (const b of bottles) {
    const base = 1102;
    rr(ctx, b.x, base - b.h, b.w, b.h, 8);
    ctx.fillStyle = '#0E0906';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,92,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // neck
    rr(ctx, b.x + b.w / 2 - 7, base - b.h - 18, 14, 20, 4);
    ctx.fillStyle = '#0E0906';
    ctx.fill();
    ctx.stroke();
    // liquid line
    ctx.fillStyle = `rgba(255,179,92,${0.10 * b.fill})`;
    ctx.fillRect(b.x + 3, base - b.h * b.fill, b.w - 6, b.h * b.fill - 4);
  }
  rr(ctx, 796, 1102, 160, 14, 5);
  ctx.fillStyle = '#1A120C';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,92,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawForeground(ctx) {
  drawShelf(ctx);
  // developing trays, near-black silhouettes
  for (let i = 0; i < 3; i++) {
    rr(ctx, 90 + i * 310, 1190 + (i % 2) * 26, 280, 90, 18);
    ctx.fillStyle = '#0C0705';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,92,0.07)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, 1140, 0, 1520);
  g.addColorStop(0, 'rgba(5,3,2,0)');
  g.addColorStop(0.5, 'rgba(5,3,2,0.7)');
  g.addColorStop(1, 'rgba(5,3,2,0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1140, W, H - 1140);
}

// ── main ─────────────────────────────────────────────────────────────────────

export default defineVideo({
  id: 160,
  backdrop: false,
  draw(ctx, t, env) {
    const st = machineState(env);
    drawBg(ctx, t, st.power);
    drawSign(ctx, env, st);
    // machine clunk shake on power-up
    ctx.save();
    if (env.key === 'hook') {
      const l = env.phase('hook').local;
      const decay = Math.max(0, 1 - Math.abs(l - 1.0) / 0.35);
      ctx.translate(Math.sin(l * 80) * 8 * decay, Math.cos(l * 67) * 6 * decay);
    }
    drawMachine(ctx, t, env, st);
    ctx.restore();
    const k = env.key;
    if (k === 'zeros') drawZerosOverlay(ctx, env);
    else if (k === 'filter') drawFilterOverlay(ctx, env);
    else if (k === 'worked') drawWorkedOverlay(ctx, env);
    else if (k === 'transpose') drawTranspose(ctx, env);
    else if (k === 'name') drawName(ctx, env);
    else if (k === 'myth') drawMyth(ctx, env);
    else if (k === 'lock') drawLock(ctx, env, st);
    drawForeground(ctx);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
