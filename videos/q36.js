// Q36 · thought-experiment — CornerNet, a detector with no anchors.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  label, glass, glow, rr, text, bigType, particles, transition, vignette, grain, withAlpha,
} from '../lib/kit.js';

const PK = NEON.pink, VI = NEON.violet, SK = NEON.sky, TE = NEON.teal, WARM = NEON.amber;
const CX = W / 2;
// the imagined scene: a soft cat-like blob (rounded rect) floating
const OB = { x: 330, y: 480, w: 420, h: 300 };
const TL = [OB.x, OB.y], BR = [OB.x + OB.w, OB.y + OB.h];

function floaters(ctx, t) {
  const R = rng(9);
  const cols = [PK, VI, SK, TE];
  for (let i = 0; i < 12; i++) {
    const x = R() * W, y = 140 + R() * 1000, s = 30 + R() * 70;
    const px = x + Math.sin(t * 0.3 + i) * 30, py = y + Math.cos(t * 0.25 + i * 1.7) * 36;
    ctx.save(); ctx.translate(px, py); ctx.rotate(t * 0.15 + i);
    ctx.globalAlpha = 0.12; ctx.fillStyle = cols[i % 4];
    ctx.shadowColor = cols[i % 4]; ctx.shadowBlur = 30;
    if (i % 2) { ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, 7); ctx.fill(); } else { rr(ctx, -s / 2, -s / 2, s, s, s / 4); ctx.fill(); }
    ctx.restore();
  }
}
function scene(ctx, t, a = 1, outline = 0) {
  ctx.save(); ctx.globalAlpha *= a;
  const bob = Math.sin(t * 0.8) * 6;
  ctx.translate(0, bob);
  const g = ctx.createLinearGradient(OB.x, OB.y, OB.x + OB.w, OB.y + OB.h);
  g.addColorStop(0, withAlpha(VI, 0.55)); g.addColorStop(1, withAlpha(SK, 0.55));
  ctx.shadowColor = VI; ctx.shadowBlur = 40;
  ctx.fillStyle = g; rr(ctx, OB.x + 30, OB.y + 30, OB.w - 60, OB.h - 40, 90); ctx.fill();
  // ears
  ctx.beginPath(); ctx.moveTo(OB.x + 70, OB.y + 70); ctx.lineTo(OB.x + 90, OB.y - 20); ctx.lineTo(OB.x + 170, OB.y + 40); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(OB.x + OB.w - 70, OB.y + 70); ctx.lineTo(OB.x + OB.w - 90, OB.y - 20); ctx.lineTo(OB.x + OB.w - 170, OB.y + 40); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(OB.x + 150, OB.y + 150, 20, 0, 7); ctx.arc(OB.x + OB.w - 150, OB.y + 150, 20, 0, 7); ctx.fill();
  ctx.restore();
}
function heat(ctx, cx, cy, p, col, t, R0 = 190) {
  if (p <= 0) return;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R0 * (0.6 + 0.4 * p));
  g.addColorStop(0, withAlpha(col, 0.85 * p)); g.addColorStop(0.5, withAlpha(col, 0.3 * p)); g.addColorStop(1, withAlpha(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, 7); ctx.fill();
}
function dot(ctx, x, y, col, r = 16, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, 7); ctx.fill(); ctx.restore();
}
function beam(ctx, x0, y0, x1, y1, col, p, wid = 10) {
  if (p <= 0) return;
  const x = lerp(x0, x1, p), y = lerp(y0, y1, p);
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.lineCap = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
  // arrowhead
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 26 * Math.cos(a - 0.5), y - 26 * Math.sin(a - 0.5)); ctx.moveTo(x, y); ctx.lineTo(x - 26 * Math.cos(a + 0.5), y - 26 * Math.sin(a + 0.5)); ctx.stroke();
  ctx.restore();
}
function box(ctx, a, b, col, p, w = 6) {
  if (p <= 0) return;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.globalAlpha *= p;
  ctx.setLineDash([]); rr(ctx, a[0], a[1], b[0] - a[0], b[1] - a[1], 14); ctx.stroke(); ctx.restore();
}
function tag(ctx, str, x, y, col, a = 1, size = 34) {
  ctx.save(); ctx.globalAlpha *= a;
  const w = str.length * size * 0.62 + 40;
  glass(ctx, x - w / 2, y - size, w, size + 34, { r: 20 });
  label(ctx, str, x, y + 8, { size, align: 'center', color: col, spacing: 2 });
  ctx.restore();
}

export default defineVideo({
  id: 36,
  accent: 'pink',
  backdrop: { style: 'void', glow: 0.9, glowAt: [CX, 600] },
  draw(ctx, t, env) {
    floaters(ctx, t);
    particles(ctx, t, { n: 40, colour: PK, alpha: 0.25, speed: 10, size: 2.5 });
    const k = env.key, ph = env.phase(k), L = ph.local;
    const bob = Math.sin(t * 0.8) * 6;
    const tl = [TL[0], TL[1] + bob], br = [BR[0], BR[1] + bob];

    // ---- imagine: a world appears, with a "no box" strike
    if (k === 'imagine') {
      scene(ctx, t, clamp(L / 1.2));
      const p = clamp((L - 1.2) / 0.8);
      if (p > 0) {
        ctx.save(); ctx.globalAlpha = p; ctx.setLineDash([16, 12]); ctx.strokeStyle = withAlpha(DARK.ink, 0.5); ctx.lineWidth = 4; rr(ctx, tl[0] - 10, tl[1] - 30, OB.w + 20, OB.h + 40, 20); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = NEON.rose; ctx.lineWidth = 10; ctx.shadowColor = NEON.rose; ctx.shadowBlur = 20;
        ctx.beginPath(); ctx.moveTo(300, 420); ctx.lineTo(780, 840); ctx.moveTo(780, 420); ctx.lineTo(300, 840); ctx.stroke(); ctx.restore();
      }
      bigType(ctx, 'NO BOX.', CX, 1010, { size: 120, p: clamp((L - 0.6) / 0.8), mode: 'rise', glowColor: PK, color: DARK.ink, glowBlur: 26 });
    }
    // ---- rules
    if (k === 'rules') {
      scene(ctx, t, 0.85);
      const items = [['NO ANCHORS', 'anchors'], ['NO TEMPLATES', 'templates'], ['NO SIZE GUESSES', 'sizes']];
      items.forEach(([s, w], i) => {
        const a = clamp(env.cue('rules', w) / 0.4 + 0.2);
        if (i === 0 && env.cue('rules', 'anchors') < 0) return;
        const y = 920 + i * 86;
        if (a > 0) { ctx.save(); ctx.globalAlpha = a; label(ctx, s, 150, y, { size: 52, color: DARK.ink, spacing: 3 }); ctx.strokeStyle = NEON.rose; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(130, y - 18); ctx.lineTo(130 + s.length * 33, y - 18); ctx.stroke(); ctx.restore(); }
      });
      const p = clamp(env.cue('rules', 'two') / 0.5);
      dot(ctx, tl[0], tl[1], PK, 18, p); dot(ctx, br[0], br[1], SK, 18, p);
    }
    // ---- corners: heatmaps
    if (k === 'corners') {
      scene(ctx, t, 0.9);
      const pa = clamp(env.cue('corners', 'top') / 0.9 + 0.1), pb = clamp(env.cue('corners', 'bottom') / 0.9 + 0.1);
      heat(ctx, tl[0], tl[1], env.cue('corners', 'top') < 0 ? 0 : pa, PK, t);
      heat(ctx, br[0], br[1], env.cue('corners', 'bottom') < 0 ? 0 : pb, SK, t);
      if (pa > 0.3 && env.cue('corners', 'top') > 0) dot(ctx, tl[0], tl[1], PK);
      if (pb > 0.3 && env.cue('corners', 'bottom') > 0) dot(ctx, br[0], br[1], SK);
      tag(ctx, 'TOP-LEFT HEATMAP', 320, 360, PK, clamp(env.cue('corners', 'top') / 0.4));
      tag(ctx, 'BOTTOM-RIGHT HEATMAP', 700, 930, SK, clamp(env.cue('corners', 'bottom') / 0.4));
    }
    // ---- blind: corner sits outside
    if (k === 'blind') {
      scene(ctx, t, 0.9);
      const a = clamp(L / 0.7);
      ctx.save(); ctx.globalAlpha = a; ctx.setLineDash([12, 12]); ctx.strokeStyle = withAlpha(PK, 0.8); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(tl[0], tl[1] - 120); ctx.lineTo(tl[0], tl[1] + 120); ctx.moveTo(tl[0] - 120, tl[1]); ctx.lineTo(tl[0] + 120, tl[1]); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      dot(ctx, tl[0], tl[1], PK, 18, a);
      const e = clamp(env.cue('blind', 'empty') / 0.5);
      if (e > 0) {
        ctx.save(); ctx.globalAlpha = e; ctx.strokeStyle = WARM; ctx.lineWidth = 6; ctx.shadowColor = WARM; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(tl[0], tl[1], 62 + Math.sin(t * 5) * 4, 0, 7); ctx.stroke(); ctx.restore();
        tag(ctx, 'EMPTY AIR', 300, 330, WARM, e);
      }
      const n = clamp(env.cue('blind', 'nothing') / 0.5);
      if (n > 0) tag(ctx, 'NO OBJECT EVIDENCE HERE', CX, 960, NEON.rose, n, 32);
    }
    // ---- pool: beams
    if (k === 'pool') {
      scene(ctx, t, 0.85);
      dot(ctx, tl[0], tl[1], PK, 18);
      const r = clamp((env.cue('pool', 'right') + 0.1) / 1.1), d = clamp((env.cue('pool', 'down') + 0.1) / 1.1);
      if (env.cue('pool', 'right') > -0.1) beam(ctx, tl[0], tl[1], tl[0] + 440, tl[1], TE, easeOut(r));
      if (env.cue('pool', 'down') > -0.1) beam(ctx, tl[0], tl[1], tl[0], tl[1] + 330, WARM, easeOut(d));
      const m = clamp(env.cue('pool', 'strongest') / 0.5);
      if (m > 0) {
        ctx.save(); ctx.globalAlpha = m; heat(ctx, tl[0], tl[1], 1, PK, t, 120); ctx.restore();
        tag(ctx, 'KEEP THE MAX', 690, 930, PK, m);
      }
      const c = clamp(env.cue('pool', 'corner') / 0.5);
      if (c > 0) bigType(ctx, 'CORNER POOLING', CX, 1070, { size: 76, p: c, mode: 'rise', glowColor: TE, color: DARK.ink, glowBlur: 20 });
    }
    // ---- pair: embeddings
    if (k === 'pair') {
      // two objects, two corner pairs
      const o2 = { x: 120, y: 700 }, o2e = [560, 940];
      const o1 = [560, 360], o1e = [960, 640];
      const A = [[o1[0], o1[1]], [o1e[0], o1e[1]]];
      const B = [[o2.x, o2.y], [o2e[0], o2e[1]]];
      ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = VI; rr(ctx, A[0][0], A[0][1], A[1][0] - A[0][0], A[1][1] - A[0][1], 40); ctx.fill(); ctx.fillStyle = SK; rr(ctx, B[0][0], B[0][1], B[1][0] - B[0][0], B[1][1] - B[0][1], 40); ctx.fill(); ctx.restore();
      const cA = TE, cB = WARM;
      const pts = [[A[0], PK, cA, '0.8'], [A[1], SK, cA, '0.8'], [B[0], PK, cB, '-0.7'], [B[1], SK, cB, '-0.7']];
      pts.forEach(([p, col, ec, v]) => { dot(ctx, p[0], p[1], col, 16); });
      const e = clamp(env.cue('pair', 'embedding') / 0.5);
      if (e > 0) pts.forEach(([p, , ec, v], i) => { ctx.save(); ctx.globalAlpha = e; label(ctx, 'e = ' + v, p[0] + (i % 2 ? -70 : 70), p[1] + (i % 2 ? 56 : -30), { size: 34, color: ec, align: 'center', spacing: 1 }); ctx.restore(); });
      const g = clamp(env.cue('pair', 'grouped') / 0.6);
      if (g > 0) { box(ctx, A[0], A[1], cA, g, 7); box(ctx, B[0], B[1], cB, g, 7); }
      const q = clamp(env.cue('pair', 'which') / 0.5) * (1 - g);
      if (q > 0) { ctx.save(); ctx.globalAlpha = q; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([10, 12]); ctx.lineWidth = 4; [[A[0], B[1]], [B[0], A[1]], [A[0], A[1]]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }); ctx.restore(); text(ctx, '?', CX, 700, { size: 120, weight: 800, color: DARK.ink, align: 'center', alpha: q }); }
    }
    // ---- box: offsets then box
    if (k === 'box') {
      scene(ctx, t, 0.8);
      const off = easeInOut(clamp((L - 0.2) / 1.6));
      const ax = lerp(tl[0] + 18, tl[0], off), ay = lerp(tl[1] + 14, tl[1], off);
      const bx = lerp(br[0] - 16, br[0], off), by = lerp(br[1] - 22, br[1], off);
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tl[0] + 18, tl[1] + 14); ctx.lineTo(ax, ay); ctx.moveTo(br[0] - 16, br[1] - 22); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore();
      dot(ctx, ax, ay, PK, 18); dot(ctx, bx, by, SK, 18);
      const p = clamp((env.cue('box', 'box') + 0.3) / 0.8);
      box(ctx, [ax, ay], [bx, by], TE, easeOutBack(p), 8);
      tag(ctx, 'OFFSETS', 330, 330, DARK.ink, clamp(env.cue('box', 'offsets') / 0.4), 32);
      const n = clamp(env.cue('box', 'never') / 0.5);
      if (n > 0) bigType(ctx, 'ZERO ANCHORS', CX, 1010, { size: 92, p: n, mode: 'rise', glowColor: PK, color: DARK.ink, glowBlur: 22 });
    }
    // ---- back: reality, diagram
    if (k === 'back') {
      const p = clamp(L / 0.6);
      const y0 = 330;
      const items = [
        ['IMAGE', 90, y0 + 120, 220, 110, DARK.dim, 0],
        ['STACKED HOURGLASS', 370, y0 + 100, 330, 150, VI, 0.4],
      ];
      ctx.save(); ctx.globalAlpha = p;
      glass(ctx, 70, y0 + 100, 220, 150, { r: 26 }); label(ctx, 'IMAGE', 180, y0 + 188, { size: 32, align: 'center', color: DARK.ink });
      ctx.restore();
      const a1 = clamp((L - 0.4) / 0.6);
      ctx.save(); ctx.globalAlpha = a1;
      glass(ctx, 360, y0 + 60, 330, 230, { r: 26, accent: 'violet' });
      // hourglass shape
      ctx.strokeStyle = VI; ctx.lineWidth = 5; ctx.shadowColor = VI; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(400, y0 + 90); ctx.lineTo(650, y0 + 90); ctx.lineTo(530, y0 + 175); ctx.lineTo(650, y0 + 260); ctx.lineTo(400, y0 + 260); ctx.lineTo(520, y0 + 175); ctx.closePath(); ctx.stroke();
      ctx.restore();
      label(ctx, 'STACKED HOURGLASS', 525, y0 + 330, { size: 28, align: 'center', color: VI, alpha: a1 });
      const a2 = clamp(env.cue('back', 'two') / 0.5);
      ctx.save(); ctx.globalAlpha = a2;
      glass(ctx, 740, y0 - 20, 270, 150, { r: 26, accent: 'pink' }); label(ctx, 'TOP-LEFT', 875, y0 + 52, { size: 30, align: 'center', color: PK }); label(ctx, 'MODULE', 875, y0 + 92, { size: 26, align: 'center', color: DARK.dim });
      glass(ctx, 740, y0 + 180, 270, 150, { r: 26, accent: 'sky' }); label(ctx, 'BOTTOM-RIGHT', 875, y0 + 252, { size: 28, align: 'center', color: SK }); label(ctx, 'MODULE', 875, y0 + 292, { size: 26, align: 'center', color: DARK.dim });
      ctx.restore();
      ctx.save(); ctx.globalAlpha = a1; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(290, y0 + 175); ctx.lineTo(360, y0 + 175); ctx.moveTo(690, y0 + 175); ctx.lineTo(725, y0 + 175); ctx.stroke(); ctx.restore();
      const t3 = clamp(env.cue('back', 'CornerNet') / 0.5);
      bigType(ctx, 'CORNERNET', CX, 900, { size: 110, p: t3, mode: 'rise', glowColor: PK, color: DARK.ink, glowBlur: 24 });
      label(ctx, 'HEATMAPS · EMBEDDINGS · OFFSETS', CX, 990, { size: 28, align: 'center', color: DARK.dim, alpha: clamp(env.cue('back', 'prediction') / 0.5) });
    }
    // ---- idea
    if (k === 'idea') {
      scene(ctx, t, 0.5);
      dot(ctx, tl[0], tl[1], PK, 22); dot(ctx, br[0], br[1], SK, 22);
      const p = clamp(L / 1);
      ctx.save(); ctx.globalAlpha = 0.5 * p; ctx.setLineDash([12, 12]); ctx.strokeStyle = TE; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(tl[0], tl[1]); ctx.lineTo(br[0], br[1]); ctx.stroke(); ctx.restore();
      bigType(ctx, 'TWO CORNERS', CX, 990, { size: 100, p, mode: 'rise', glowColor: PK, color: DARK.ink, glowBlur: 26 });
      bigType(ctx, 'ARE ENOUGH.', CX, 1100, { size: 100, p: clamp((L - 0.6) / 0.9), mode: 'rise', glowColor: SK, color: DARK.ink, glowBlur: 26 });
    }
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(L / 0.5) * 0.5, { kind: 'flash', colour: '#14081c' });
    vignette(ctx, 0.9);
    grain(ctx, t, 0.06);
  },
});
