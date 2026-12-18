// Q35 · nature-doc — a hushed documentary on SSD's multi-scale feature maps.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  label, glass, glow, rr, text, bigType, camera, drift, particles, spotlight, transition, vignette, grain, withAlpha,
} from '../lib/kit.js';

const AC = NEON.emerald;
const WARM = NEON.amber;
const CX = W / 2;
const LV = [
  { n: 38, w: 660, top: 760, name: '38×38' },
  { n: 19, w: 520, top: 610, name: '19×19' },
  { n: 10, w: 410, top: 480, name: '10×10' },
  { n: 5, w: 320, top: 375, name: '5×5' },
  { n: 3, w: 240, top: 290, name: '3×3' },
  { n: 1, w: 160, top: 225, name: '1×1' },
];
const SK = 0.6, FL = 0.42;
const proj = (i, u, v) => { const L = LV[i]; return [CX + (u - 0.5) * L.w - (v - 0.5) * SK * L.w, L.top + v * FL * L.w]; };
function quad(ctx, i, u0, v0, u1, v1) {
  const p = [proj(i, u0, v0), proj(i, u1, v0), proj(i, u1, v1), proj(i, u0, v1)];
  ctx.beginPath(); ctx.moveTo(...p[0]); for (let k = 1; k < 4; k++) ctx.lineTo(...p[k]); ctx.closePath();
}
function slab(ctx, i, { alpha = 1, hl = [], t = 0, tint = AC }) {
  const L = LV[i];
  ctx.save(); ctx.globalAlpha *= alpha;
  quad(ctx, i, 0, 0, 1, 1);
  ctx.fillStyle = 'rgba(10,26,22,0.82)'; ctx.fill();
  ctx.strokeStyle = withAlpha(tint, 0.55); ctx.lineWidth = 3; ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = withAlpha(tint, i === 0 ? 0.16 : 0.3);
  ctx.beginPath();
  for (let k = 1; k < L.n; k++) { const q = k / L.n; const a = proj(i, q, 0), b = proj(i, q, 1), c = proj(i, 0, q), d = proj(i, 1, q); ctx.moveTo(...a); ctx.lineTo(...b); ctx.moveTo(...c); ctx.lineTo(...d); }
  ctx.stroke();
  hl.forEach(({ r, c, col, a = 1, span = 1 }) => {
    const u = c / L.n, v = r / L.n;
    quad(ctx, i, u, v, u + span / L.n, v + span / L.n);
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillStyle = withAlpha(col, 0.55 * a); ctx.fill(); ctx.strokeStyle = withAlpha(col, a); ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
  });
  ctx.restore();
}
function boxOn(ctx, i, cu, cv, bw, bh, col, w = 4, dash = false) {
  quad(ctx, i, cu - bw / 2, cv - bh / 2, cu + bw / 2, cv + bh / 2);
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; if (dash) ctx.setLineDash([12, 8]); ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.stroke(); ctx.restore();
}

function hud(ctx, t, env) {
  const m = 70;
  ctx.strokeStyle = 'rgba(244,241,234,0.55)'; ctx.lineWidth = 3;
  [[m, 110, 1, 1], [W - m, 110, -1, 1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x, y + 50 * sy); ctx.lineTo(x, y); ctx.lineTo(x + 50 * sx, y); ctx.stroke(); });
  const on = Math.sin(t * 3) > -0.3;
  if (on) { ctx.fillStyle = NEON.rose; ctx.beginPath(); ctx.arc(m + 14, 150, 9, 0, 7); ctx.fill(); }
  label(ctx, 'REC', m + 36, 160, { size: 26, color: DARK.ink, spacing: 4 });
  const s = env.t;
  label(ctx, `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`, W - m, 160, { size: 26, align: 'right', color: DARK.ink, spacing: 3 });
  label(ctx, '600mm  f/5.6  ISO 3200', W - m, 196, { size: 22, align: 'right', color: DARK.dim, spacing: 2 });
}
function specimen(ctx, str, sub, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  text(ctx, str, 80, 1130, { size: 46, weight: 600, family: 'display', color: DARK.ink, style: 'italic' });
  label(ctx, sub, 80, 1168, { size: 22, color: AC, spacing: 3 });
  ctx.restore();
}

export default defineVideo({
  id: 35,
  accent: 'emerald',
  backdrop: { style: 'void', glow: 0.9, glowAt: [CX, 700] },
  draw(ctx, t, env) {
    // bokeh
    const R = rng(3);
    for (let i = 0; i < 16; i++) {
      const x = R() * W, y = R() * H, r = 40 + R() * 90;
      const px = x + Math.sin(t * 0.2 + i) * 40, py = y + Math.cos(t * 0.17 + i * 2) * 30;
      ctx.fillStyle = withAlpha(i % 3 ? AC : WARM, 0.05 + 0.03 * Math.sin(t + i)); ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    }
    particles(ctx, t, { n: 30, colour: WARM, alpha: 0.25, speed: 12, size: 2.5 });

    const k = env.key;
    const ph = env.phase(k);
    // camera per beat
    let zoom = 1, fx = CX, fy = 620;
    const ease = easeInOut(clamp(ph.local / 1.4));
    if (k === 'small' || k === 'anchors') { zoom = lerp(1, 1.5, ease); fx = CX - 40; fy = 900; }
    if (k === 'large') { zoom = lerp(1, 1.7, ease); fx = CX; fy = 350; }
    if (k === 'habitat') zoom = lerp(1.25, 1, easeOut(clamp(ph.local / 3)));
    ctx.save();
    camera(ctx, { zoom, x: fx, y: fy, t });
    ctx.translate(drift(t, 8, 0.1), drift(t, 5, 0.13, 1));

    // reveal levels bottom-up in habitat/maps, then all present
    const levelAlpha = (i) => {
      if (k === 'habitat') return clamp((ph.local - 0.3 - i * 0.5) / 0.6) * 0.7;
      if (k === 'creature') return 0.75;
      return 1;
    };
    const dim = (i) => {
      if (k === 'small' || k === 'anchors') return i === 0 ? 1 : 0.28;
      if (k === 'large') return i === 4 ? 1 : 0.28;
      return 1;
    };
    const hlFor = (i) => {
      const out = [];
      if (i === 0 && ['small', 'anchors', 'hunt', 'adapt', 'rule'].includes(k)) out.push({ r: 25, c: 8, col: NEON.pink, a: k === 'small' ? clamp(env.cue('small', 'car') / 0.4 + 0.5) : 1, span: 2 });
      if (i === 4 && ['large', 'hunt', 'adapt', 'rule'].includes(k)) out.push({ r: 1, c: 1, col: WARM, a: k === 'large' ? clamp(env.cue('large', 'bus') / 0.4 + 0.4) : 1 });
      return out;
    };
    for (let i = 5; i >= 0; i--) {
      slab(ctx, i, { alpha: levelAlpha(i) * dim(i), hl: hlFor(i), t });
    }
    // creature: scanning cell sweeps across all slabs
    if (k === 'creature' || k === 'maps') {
      const sp = ((k === 'creature' ? ph.local : ph.local + 4) * 0.18) % 1;
      for (let i = 0; i < 6; i++) { const L = LV[i]; const c = Math.floor(sp * L.n); const r = Math.floor(L.n / 2); slab(ctx, i, { alpha: 0.001, hl: [{ r, c, col: AC, a: 0.7 }] }); }
    }
    // size labels
    if (k === 'maps' || k === 'rule' || k === 'adapt') {
      const cues = ['thirty', 'nineteen', 'ten', 'five', 'three', 'one'];
      LV.forEach((L, i) => {
        const a = k === 'maps' ? clamp(env.cue('maps', cues[i]) / 0.35) : 0.8;
        if (a <= 0) return;
        const [x, y] = proj(i, 1, 0.5);
        label(ctx, L.name, x + 34, y + 8, { size: 30, color: i === 0 ? NEON.pink : i === 4 ? WARM : AC, alpha: a });
      });
    }
    // anchors on one cell of slab 0 (centered on car cell)
    if (k === 'anchors') {
      const cu = 9 / 38, cv = 26 / 38;
      const shapes = [[0.07, 0.07], [0.12, 0.06], [0.06, 0.12], [0.1, 0.1], [0.17, 0.07], [0.07, 0.17]];
      const cols = [NEON.teal, NEON.violet, NEON.pink, NEON.sky, NEON.lime, WARM];
      shapes.forEach(([bw, bh], j) => { const a = clamp(env.cue('anchors', 'boxes') / 0.4 - j * 0.35 + 0.4); if (a > 0) { ctx.save(); ctx.globalAlpha = a; boxOn(ctx, 0, cu, cv, bw, bh, cols[j], 3.5); ctx.restore(); } });
      const o = clamp(env.cue('anchors', 'whispers') / 0.5);
      if (o > 0) { const [x, y] = proj(0, cu, cv); ctx.save(); ctx.globalAlpha = o; glass(ctx, x + 40, y - 170, 330, 120, { r: 22, accent: 'emerald' }); text(ctx, 'class scores', x + 62, y - 122, { size: 34, weight: 700, family: 'mono', color: NEON.lime }); text(ctx, 'box offsets', x + 62, y - 78, { size: 34, weight: 700, family: 'mono', color: NEON.sky }); ctx.restore(); }
    }
    // final boxes
    if (k === 'small') boxOn(ctx, 0, 9 / 38, 26 / 38, 0.1, 0.075, NEON.pink, 5);
    if (k === 'large') boxOn(ctx, 4, 0.5 / 3 + 0.04, 1.5 / 3, 0.36, 0.4, WARM, 6);
    if (['hunt', 'adapt', 'rule'].includes(k)) { boxOn(ctx, 0, 9 / 38, 26 / 38, 0.1, 0.075, NEON.pink, 4); boxOn(ctx, 4, 0.5 / 3 + 0.04, 1.5 / 3, 0.36, 0.4, WARM, 5); }
    ctx.restore();

    // overlays (screen space)
    if (k === 'hunt') {
      const p = ph.local;
      glass(ctx, 560, 300, 450, 330, { r: 28, accent: 'emerald', alpha: clamp(p / 0.5) });
      label(ctx, 'DETECTIONS', 590, 350, { size: 26, color: AC, alpha: clamp(p / 0.5) });
      const rows = [['car 0.91', NEON.pink, 0], ['car 0.88', NEON.pink, 0.4], ['bus 0.94', WARM, 0.8], ['bus 0.90', WARM, 1.2], ['bus 0.62', WARM, 1.6]];
      const nms = clamp((p - 2.8) / 0.8);
      rows.forEach(([s, c, d], i) => {
        const a = clamp((p - 0.4 - d) / 0.3);
        const dup = i === 1 || i >= 3;
        text(ctx, s, 600, 410 + i * 40 + (dup ? 0 : 0), { size: 32, weight: 700, family: 'mono', color: c, alpha: a * (dup ? 1 - nms * 0.85 : 1) });
        if (dup && nms > 0) { ctx.strokeStyle = NEON.rose; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(596, 400 + i * 40); ctx.lineTo(596 + 190 * nms, 400 + i * 40); ctx.stroke(); }
      });
      if (nms > 0.6) label(ctx, 'NMS · 2 kept', 590, 610, { size: 24, color: DARK.ink, alpha: clamp((nms - 0.6) * 2.5) });
    }
    if (k === 'adapt') {
      const p = ph.local;
      const a = clamp(p / 0.5);
      glass(ctx, 70, 300, 300, 280, { r: 28, accent: 'rose', alpha: a });
      for (let j = 0; j < 3; j++) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = withAlpha(NEON.sky, 0.3); const s = 160 - j * 34; ctx.fillRect(110 + j * 24, 350 + j * 24 + 40, s, s * 0.7); ctx.strokeStyle = NEON.sky; ctx.lineWidth = 2; ctx.strokeRect(110 + j * 24, 390 + j * 24, s, s * 0.7); ctx.restore(); }
      label(ctx, 'resize again + again', 90, 560, { size: 22, color: NEON.rose, alpha: a });
      const x = clamp((p - 1) / 0.4);
      ctx.save(); ctx.globalAlpha = x; ctx.strokeStyle = NEON.rose; ctx.lineWidth = 10; ctx.shadowColor = NEON.rose; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(90, 330); ctx.lineTo(350, 560); ctx.moveTo(350, 330); ctx.lineTo(90, 560); ctx.stroke(); ctx.restore();
    }
    if (k === 'rule') {
      const p = ph.local;
      const a1 = clamp(p / 0.6), a2 = clamp((env.cue('rule', 'large') + 0.2) / 0.6);
      bigType(ctx, 'SMALL → SHALLOW', CX, 1050, { size: 70, p: a1, mode: 'rise', glowColor: NEON.pink, color: DARK.ink, glowBlur: 18 });
      bigType(ctx, 'LARGE → DEEP', CX, 330, { size: 70, p: a2, mode: 'rise', glowColor: WARM, color: DARK.ink, glowBlur: 18 });
    }
    // specimen captions
    const spec = {
      habitat: ['Habitat: the forward pass', 'FIELD NOTES · DAY 1'],
      creature: ['Ssd multiboxus unicus', 'SINGLE SHOT DETECTOR · SOLITARY HUNTER'],
      maps: ['Pyramis featuralis', 'SIX FEATURE MAPS · SSD300'],
      small: ['Cellula minima', 'FINE GRID · SMALL PREY'],
      anchors: ['Capsa defaulta', 'DEFAULT BOXES · SEVERAL SHAPES'],
      large: ['Cellula magna', 'COARSE GRID · LARGE PREY'],
      hunt: ['Sightings, collated', 'NON-MAX SUPPRESSION'],
      adapt: ['The adaptation', 'NO IMAGE PYRAMID'],
    }[k];
    if (spec) specimen(ctx, spec[0], spec[1], clamp(ph.local / 0.8));
    hud(ctx, t, env);
    if (env.beatIndex > 0) transition(ctx, 0.5 + clamp(ph.local / 0.5) * 0.5, { kind: 'flash', colour: '#0a1a14' });
    vignette(ctx, 0.9);
    grain(ctx, t, 0.07);
  },
});
