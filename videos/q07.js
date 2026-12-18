// Q07 · Boundary vs. the World — format: two-voice-argument.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut, rng,
  bigType, label, glass, glow, particles, grain, vignette, transition, rr, text, waveform,
} from '../lib/kit.js';

const CA = NEON.amber;   // GEN
const CB = NEON.sky;     // DISC
const C1 = NEON.lime;
const C2 = NEON.violet;
const CX = W / 2;
const P = { x: 70, y: 575, w: 940, h: 590 };
const PCY = P.y + P.h / 2;
const SC = 280;

const gauss = (r) => (r() + r() + r() + r() - 2) * 0.55;
const mk = (seed, cx, cy, n) => { const r = rng(seed); return Array.from({ length: n }, () => [cx + gauss(r) * 0.42, cy + gauss(r) * 0.42]); };
const A1 = [-0.62, 0.1], A2 = [0.62, -0.1];
const PTS1 = mk(3, ...A1, 26);
const PTS2 = mk(5, ...A2, 26);
const NEWS = [...mk(31, ...A1, 14), ...mk(37, ...A2, 14)].map((p, i) => ({ p, c: i < 14 ? 0 : 1 })).sort((a, b) => ((a.p[0] * 7.3) % 1) - ((b.p[0] * 7.3) % 1));

const sig = (x) => 1 / (1 + Math.exp(-x));
const U = (x, y) => [CX + x * SC, PCY + y * SC];

function dot(ctx, x, y, r, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke(); ctx.restore();
}

/** Mini data panel drawn around (0,0) in panel-local units (caller translates/scales). */
function diagram(ctx, t, o = {}) {
  const { pts = 1, line = 0, contours = 0, heat = 0, grey = 0, extra } = o;
  ctx.save();
  rr(ctx, -P.w / 2, -P.h / 2, P.w, P.h, 36);
  ctx.fillStyle = 'rgba(9,10,16,0.82)'; ctx.fill();
  ctx.clip();
  ctx.save(); ctx.translate(CX, PCY); ctx.restore();
  // everything below in absolute canvas coords shifted by (-CX,-PCY)
  ctx.translate(-CX, -PCY);
  if (heat > 0) {
    const g = ctx.createLinearGradient(CX - 0.35 * SC, 0, CX + 0.35 * SC, 0);
    g.addColorStop(0, C1 + Math.round(70 * heat).toString(16).padStart(2, '0'));
    g.addColorStop(1, C2 + Math.round(70 * heat).toString(16).padStart(2, '0'));
    ctx.fillStyle = g; ctx.fillRect(P.x, P.y, P.w, P.h);
    ctx.fillStyle = C1 + '22'; ctx.fillRect(P.x, P.y, CX - 0.35 * SC - P.x, P.h);
    ctx.fillStyle = C2 + '22'; ctx.fillRect(CX + 0.35 * SC, P.y, P.x + P.w - CX - 0.35 * SC, P.h);
  }
  if (contours > 0) {
    for (const [c, col] of [[A1, C1], [A2, C2]]) {
      for (let k = 3; k >= 1; k--) {
        const [x, y] = U(...c);
        ctx.save(); ctx.globalAlpha = 0.9 * contours;
        ctx.beginPath(); ctx.ellipse(x, y, k * 0.27 * SC * contours, k * 0.2 * SC * contours, 0.3, 0, 7);
        ctx.fillStyle = col + '0c'; ctx.fill(); ctx.strokeStyle = col + '88'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      }
    }
  }
  PTS1.forEach(([x, y], i) => { const k = clamp(pts * 1.5 - i / 26 * 0.5); if (k > 0) dot(ctx, ...U(x, y), 9 * k, grey ? '#888' : C1); });
  PTS2.forEach(([x, y], i) => { const k = clamp(pts * 1.5 - i / 26 * 0.5); if (k > 0) dot(ctx, ...U(x, y), 9 * k, grey ? '#888' : C2); });
  if (line > 0) {
    ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 24; ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    const L = 600 * line;
    ctx.beginPath(); ctx.moveTo(CX - 0.1 * L * 0.35, PCY + L); ctx.lineTo(CX + 0.1 * L * 0.35, PCY - L); ctx.stroke(); ctx.restore();
  }
  if (extra) extra(ctx);
  ctx.restore();
  rr(ctx, -P.w / 2, -P.h / 2, P.w, P.h, 36);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.stroke();
}
function inPanel(ctx, fn, { x = CX, y = PCY, s = 1 } = {}) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); fn(); ctx.restore(); }

// ── characters ───────────────────────────────────────────────────────────────
const SCORES = { hook: 0.5, posterior: 0.42, joint: 0.58, sample: 0.7, weird: 0.5, outlier: 0.66, labels: 0.78, busted: 0.22, bayes: 0.28, truce: 0.5, rule: 0.5 };

function avatar(ctx, t, env, who) {
  const gen = who === 'GEN';
  const col = gen ? CA : CB;
  const active = env.speaker === who;
  const truce = env.reached('truce') ? easeInOut(clamp(env.phase('truce').local / 0.9)) : 0;
  const x = (gen ? 215 : 865) + (gen ? 1 : -1) * truce * 150 * (env.reached('rule') ? 1 : 1);
  const y = 340;
  const bob = active ? Math.sin(t * 9) * 4 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  const s = active ? 1.08 : 0.92;
  ctx.scale(s, s);
  if (active) { for (let k = 0; k < 3; k++) { const q = ((t * 1.4 + k / 3) % 1); ctx.beginPath(); ctx.arc(0, 0, 92 + q * 60, 0, 7); ctx.strokeStyle = col; ctx.globalAlpha = (1 - q) * 0.5; ctx.lineWidth = 4; ctx.stroke(); } ctx.globalAlpha = 1; }
  glow(ctx, col, active ? 36 : 8, () => { ctx.beginPath(); ctx.arc(0, 0, 90, 0, 7); ctx.fillStyle = '#0b0d16'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = col; ctx.stroke(); });
  // face
  ctx.fillStyle = col;
  const blink = Math.sin(t * 1.7) > 0.96 ? 2 : 9;
  ctx.beginPath(); ctx.ellipse(-28, -20, 9, blink, 0, 0, 7); ctx.ellipse(28, -20, 9, blink, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath();
  const m = active ? 8 + 10 * Math.abs(Math.sin(t * 14)) : 4;
  if (gen) { ctx.arc(0, 18, 30, 0.15 * Math.PI, 0.85 * Math.PI); } else { ctx.moveTo(-26, 36); ctx.lineTo(26, 36 - (active ? 0 : 0)); }
  ctx.stroke();
  if (active) { ctx.beginPath(); ctx.ellipse(0, 40, 18, m * 0.5, 0, 0, 7); ctx.fillStyle = '#0b0d16'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.restore();
  label(ctx, gen ? 'generative' : 'discriminative', x, y + 150, { align: 'center', color: col, size: 24, spacing: 3 });
  text(ctx, gen ? 'P(x, y)' : 'P(y | x)', x, y + 196, { size: 44, weight: 800, family: 'mono', color: col, align: 'center', alpha: active ? 1 : 0.55 });
}

function versus(ctx, t, env) {
  const i = env.beatIndex;
  const keys = env.beats.map((b) => b.key);
  const cur = SCORES[keys[i]] ?? 0.5;
  const prev = i > 0 ? SCORES[keys[i - 1]] ?? 0.5 : 0.5;
  const v = lerp(prev, cur, easeInOut(clamp(env.phase(keys[i]).local / 0.7)));
  const x0 = 120, w = W - 240, y = 140;
  rr(ctx, x0, y, w, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  glow(ctx, CA, 16, () => { rr(ctx, x0, y, Math.max(30, w * v - 4), 30, 15); ctx.fillStyle = CA; ctx.fill(); });
  glow(ctx, CB, 16, () => { rr(ctx, x0 + w * v + 4, y, Math.max(30, w * (1 - v) - 4), 30, 15); ctx.fillStyle = CB; ctx.fill(); });
  const truce = env.reached('truce');
  label(ctx, truce ? 'draw' : 'who is winning?', CX, y + 70, { align: 'center', color: DARK.dim, size: 22, spacing: 6 });
}

// ── shots ────────────────────────────────────────────────────────────────────
function shotHook(ctx, t, env) {
  const l = env.phase('hook').local;
  const a = easeOut(clamp(l / 0.7));
  const b = easeOut(clamp(env.cue('hook', 'world') / 0.8));
  inPanel(ctx, () => diagram(ctx, t, { pts: a, line: clamp(l / 0.9) }), { x: 305, s: 0.47 });
  inPanel(ctx, () => diagram(ctx, t, { pts: a, contours: b }), { x: 775, s: 0.47 });
  label(ctx, 'just a line', 305, 1010, { align: 'center', color: CB, size: 28 });
  label(ctx, 'the whole world', 775, 1010, { align: 'center', color: CA, size: 28, alpha: b });
}

function shotPosterior(ctx, t, env) {
  const l = env.phase('posterior').local;
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, line: 1, heat: easeOut(clamp(l / 0.8)), extra: (c) => {
    // sigmoid curve and a probe
    const base = P.y + P.h - 70;
    c.beginPath();
    for (let i = 0; i <= 80; i++) { const x = P.x + 40 + (i / 80) * (P.w - 80); const u = (x - CX) / SC; const y = base - sig(u * 5) * 150; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.strokeStyle = CB; c.lineWidth = 6; c.shadowColor = CB; c.shadowBlur = 16; c.stroke(); c.shadowBlur = 0;
    const px = CX + Math.sin(t * 0.9) * 1.1 * SC; const pu = (px - CX) / SC; const pv = sig(pu * 5);
    c.beginPath(); c.moveTo(px, P.y + 40); c.lineTo(px, base); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.setLineDash([8, 8]); c.lineWidth = 3; c.stroke(); c.setLineDash([]);
    dot(c, px, base - pv * 150, 14, CB);
    glass(c, px - 90, P.y + 90, 180, 70, { r: 16, accent: 'sky' });
    text(c, pv.toFixed(2), px, P.y + 142, { size: 46, weight: 800, family: 'mono', color: CB, align: 'center' });
  } }));
  label(ctx, 'P(y | x) · the label odds, straight', P.x + 34, P.y + 60, { color: CB, size: 26 });
}

function shotJoint(ctx, t, env) {
  const c = easeOut(clamp(env.phase('joint').local / 1.0));
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, contours: c }));
  label(ctx, 'P(x, y) · where data + labels live', P.x + 34, P.y + 60, { color: CA, size: 26, alpha: c });
}

function shotSample(ctx, t, env) {
  const l = env.phase('sample').local;
  const cs = env.cue('sample', 'sample');
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, contours: 1, extra: (c) => {
    NEWS.forEach((n, i) => {
      const k = clamp((cs - 0.3 - i * 0.12) / 0.3);
      if (k <= 0) return;
      const [x, y] = U(...n.p);
      c.save(); c.globalAlpha = 1 - clamp((k - 0.2) * 1.2) * 0.0;
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.globalAlpha = 1 - k; c.beginPath(); c.arc(x, y, 12 + k * 50, 0, 7); c.stroke(); c.restore();
      glow(c, CA, 14, () => dot(c, x, y, 11 * easeOutBack(k), n.c ? C2 : C1));
      c.save(); c.strokeStyle = CA; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 17 * k, 0, 7); c.stroke(); c.restore();
    });
  } }));
  label(ctx, 'new samples · never in the dataset', P.x + 34, P.y + 60, { color: CA, size: 26, alpha: clamp(cs / 0.5) });
}

function shotWeird(ctx, t, env) {
  const l = env.phase('weird').local;
  // a cat / dog question mark framing
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, line: 1, heat: 0.5 }));
  const k = easeOutBack(clamp(env.cue('weird', 'entire') / 0.5));
  if (k > 0) {
    ctx.save(); ctx.translate(CX, PCY); ctx.scale(k, k);
    glow(ctx, CA, 20, () => { ctx.strokeStyle = CA; ctx.lineWidth = 6; ctx.setLineDash([16, 12]); ctx.beginPath(); ctx.ellipse(0, 0, 440, 280, 0, 0, 7); ctx.stroke(); });
    ctx.restore();
    label(ctx, 'model the entire distribution?', CX, PCY - 320 + 60, { align: 'center', color: CA, size: 26, alpha: k });
  }
  const q = clamp(env.cue('weird', 'cat') / 0.4);
  text(ctx, 'cat or dog?', CX, P.y + P.h - 40, { size: 54, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: q });
}

function shotOutlier(ctx, t, env) {
  const l = env.phase('outlier').local;
  const ox = 1.35, oy = 0.8;
  const k = easeOutBack(clamp(l / 0.7));
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, line: 1, contours: 1, extra: (c) => {
    const [x, y] = U(ox, oy);
    const al = 0.5 + 0.5 * Math.sin(t * 8);
    c.save(); c.globalAlpha = k; c.strokeStyle = NEON.rose; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 50 + 10 * al, 0, 7); c.stroke(); c.restore();
    glow(c, NEON.rose, 24, () => dot(c, x, y, 16 * k, C2));
  } }));
  const a = clamp(env.cue('outlier', 'tiny') / 0.5);
  glass(ctx, P.x + 34, P.y + 30, 400, 130, { accent: 'amber', alpha: a });
  label(ctx, 'p(x) likelihood', P.x + 64, P.y + 78, { color: CA, size: 24, alpha: a });
  rr(ctx, P.x + 64, P.y + 98, 340, 24, 12); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.globalAlpha = a; ctx.fill(); ctx.globalAlpha = 1;
  rr(ctx, P.x + 64, P.y + 98, 12 * a, 24, 8); ctx.fillStyle = NEON.rose; ctx.globalAlpha = a; ctx.fill(); ctx.globalAlpha = 1;
  const s = clamp(env.cue('outlier', 'shrug') / 0.4);
  glass(ctx, P.x + P.w - 400, P.y + P.h - 150, 370, 120, { accent: 'sky', alpha: s });
  text(ctx, '¯\\_(ツ)_/¯', P.x + P.w - 215, P.y + P.h - 70, { size: 56, weight: 700, family: 'mono', color: CB, align: 'center', alpha: s });
}

function shotLabels(ctx, t, env) {
  const l = env.phase('labels').local;
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, grey: 1 }));
  const k = easeOutBack(clamp(l / 0.5));
  ctx.save(); ctx.translate(CX, PCY); ctx.scale(k, k);
  glow(ctx, CA, 22, () => text(ctx, 'NO LABELS NEEDED', 0, 20, { size: 92, weight: 800, family: 'display', color: DARK.ink, align: 'center' }));
  ctx.restore();
  label(ctx, 'unsupervised, apparently', CX, PCY + 90, { align: 'center', color: CA, size: 28, alpha: clamp((l - 0.6) / 0.4) });
}

function shotBusted(ctx, t, env) {
  const l = env.phase('busted').local;
  const col = easeOut(clamp(l / 0.5));
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, contours: 1, grey: 0, extra: (c) => {} }));
  const tag = (x, y, str, colr, a) => { glass(ctx, x, y, 320, 80, { r: 18, alpha: a }); text(ctx, str, x + 160, y + 56, { size: 46, weight: 800, family: 'mono', color: colr, align: 'center', alpha: a }); };
  tag(P.x + 40, P.y + 40, 'P(x | y=1)', C1, clamp(env.cue('busted', 'x') / 0.4));
  tag(P.x + P.w - 360, P.y + 40, 'P(x | y=2)', C2, clamp(env.cue('busted', 'x') / 0.4 - 0.4));
  const py = clamp(env.cue('busted', 'and') / 0.4);
  glass(ctx, CX - 130, P.y + P.h - 130, 260, 90, { r: 18, alpha: py });
  text(ctx, 'P(y)', CX, P.y + P.h - 66, { size: 54, weight: 800, family: 'mono', color: DARK.ink, align: 'center', alpha: py });
  const k = easeOutBack(clamp((l - 0.2) / 0.4));
  ctx.save(); ctx.translate(CX, PCY - 20); ctx.rotate(-0.18); ctx.scale(k, k);
  ctx.strokeStyle = NEON.rose; ctx.lineWidth = 12; rr(ctx, -260, -85, 520, 170, 16); ctx.stroke();
  glow(ctx, NEON.rose, 24, () => text(ctx, 'WRONG', 0, 40, { size: 130, weight: 800, family: 'display', color: NEON.rose, align: 'center', letterSpacing: 6 }));
  ctx.restore();
}

function shotBayes(ctx, t, env) {
  const tile = (x, y, w, str, col, k) => { if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); glass(ctx, -w / 2, -60, w, 120, { r: 24, accent: null, rim: 0.4 }); rr(ctx, -w / 2, -60, w, 120, 24); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); text(ctx, str, 0, 22, { size: 62, weight: 800, family: 'mono', color: col, align: 'center' }); ctx.restore(); };
  const kp = easeOutBack(clamp((env.phase('bayes').local - 0.7) / 0.4));
  const ke = easeOutBack(clamp(env.cue('bayes', 'equals') / 0.35));
  const kn = easeOutBack(clamp(env.cue('bayes', 'times') / 0.4 + 0.7));
  const k1 = easeOutBack(clamp(env.cue('bayes', 'times') / 0.4));
  const kd = easeOutBack(clamp(env.cue('bayes', 'over') / 0.4));
  tile(190, 720, 240, 'P(y|x)', CB, easeOutBack(clamp((env.phase('bayes').local - 0.4) / 0.4)));
  text(ctx, '=', 365, 738, { size: 90, weight: 800, family: 'display', color: DARK.ink, align: 'center', alpha: ke });
  tile(560, 600, 250, 'P(x|y)', CA, ke);
  text(ctx, '×', 718, 620, { size: 70, weight: 800, family: 'display', color: DARK.dim, align: 'center', alpha: k1 });
  tile(840, 600, 170, 'P(y)', CA, k1);
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.globalAlpha = clamp(kd); ctx.fillRect(430, 705, 500 * clamp(kd), 6); ctx.globalAlpha = 1;
  tile(680, 820, 240, 'P(x)', DARK.ink, kd);
  const j = clamp(env.cue('bayes', 'joint') / 0.5);
  if (j > 0) {
    glass(ctx, 140, 980, 800, 130, { accent: 'amber', alpha: j });
    text(ctx, 'joint  →  posterior', CX, 1066, { size: 62, weight: 800, family: 'display', color: CA, align: 'center', alpha: j });
  }
}

function shotTruce(ctx, t, env) {
  const l = env.phase('truce').local;
  const k = easeOut(clamp(l / 1.2));
  const r = 250;
  ctx.save();
  glow(ctx, CA, 0, () => { ctx.beginPath(); ctx.arc(CX - 160 * (1 - k * 0.6), 830, r, 0, 7); ctx.fillStyle = CA + '10'; ctx.fill(); ctx.strokeStyle = CA; ctx.lineWidth = 6; ctx.stroke(); ctx.shadowBlur = 0; });
  glow(ctx, CB, 0, () => { ctx.beginPath(); ctx.arc(CX + 160 * (1 - k * 0.6), 830, r, 0, 7); ctx.fillStyle = CB + '10'; ctx.fill(); ctx.strokeStyle = CB; ctx.lineWidth = 6; ctx.stroke(); ctx.shadowBlur = 0; });
  ctx.restore();
  const a = clamp(env.cue('truce', 'data') / 0.4), b = clamp(env.cue('truce', 'labels') / 0.4);
  text(ctx, 'how data', CX - 250, 800, { size: 46, weight: 800, family: 'display', color: CA, align: 'center', alpha: a });
  text(ctx, 'is made', CX - 250, 856, { size: 46, weight: 800, family: 'display', color: CA, align: 'center', alpha: a });
  text(ctx, 'where labels', CX + 250, 800, { size: 46, weight: 800, family: 'display', color: CB, align: 'center', alpha: b });
  text(ctx, 'flip', CX + 250, 856, { size: 46, weight: 800, family: 'display', color: CB, align: 'center', alpha: b });
  const m = clamp((l - 1.4) / 0.6);
  text(ctx, 'both are models of the same data', CX, 1130, { size: 34, weight: 700, family: 'mono', color: DARK.dim, align: 'center', alpha: m });
}

function shotRule(ctx, t, env) {
  ctx.save(); ctx.globalAlpha = 0.5;
  inPanel(ctx, () => diagram(ctx, t, { pts: 1, contours: 1, line: 1 }));
  ctx.restore();
  const a = env.cue('rule', 'posterior'), b = env.cue('rule', 'joint');
  if (a > -0.2) bigType(ctx, 'POSTERIOR → BORDER', CX, 700, { size: 82, p: clamp(a / 0.5 + 0.4), mode: 'rise', color: CB, glowColor: CB });
  if (b > -0.2) bigType(ctx, 'JOINT → WORLD', CX, 880, { size: 96, p: clamp(b / 0.5 + 0.4), mode: 'rise', color: CA, glowColor: CA });
}

const SHOTS = { hook: shotHook, posterior: shotPosterior, joint: shotJoint, sample: shotSample, weird: shotWeird, outlier: shotOutlier, labels: shotLabels, busted: shotBusted, bayes: shotBayes, truce: shotTruce, rule: shotRule };

export default defineVideo({
  id: 7,
  accent: 'violet',
  backdrop: { style: 'dots', glow: 0.8, glowAt: [W * 0.5, H * 0.3] },
  draw(ctx, t, env) {
    particles(ctx, t, { n: 30, colour: NEON.violet, alpha: 0.2, speed: 12, size: 2.5 });
    versus(ctx, t, env);
    avatar(ctx, t, env, 'GEN');
    avatar(ctx, t, env, 'DISC');
    (SHOTS[env.key] || shotRule)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, 0.55 + clamp(ph.local / 0.2) * 0.45, { kind: 'flash', colour: env.speaker === 'GEN' ? CA : CB });
    vignette(ctx, 0.6);
    grain(ctx, t, 0.05);
  },
});
