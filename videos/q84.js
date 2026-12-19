// Q84 · "A Hole Draws the Street" — format: camera-obscura. Pinhole projection u = f X / Z + c_x.
// World: a darkened sepia-blue room in side section, a beam of dusty light through a pinhole, a sliding wall, a depth slider.
import { defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng, rr, text, grain, vignette, glow } from '../lib/kit.js';

const SANS = "'Gill Sans', 'Optima', Candara, 'Trebuchet MS', sans-serif";
const MONO = "Menlo, 'SF Mono', 'Courier New', monospace";
const CREAM = '#F6E6C4';
const BEAM = '#FFD98A';
const BLUE = '#7DB8D8';
const CX = W / 2;
const KS = 250;           // screen px per metre (uniform)
const WALL_X = 690;
const AXIS_Y = 345;
const FSCALE = 0.5;       // screen px per f unit

const world = (Z, X) => [WALL_X - Z * KS, AXIS_Y - X * KS];
const imagePt = (f, Z, X) => [WALL_X + f * FSCALE, AXIS_Y + f * FSCALE * X / Z];
const fmt = (v, d = 1) => v.toFixed(d);

function room(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b2c3a'); g.addColorStop(0.5, '#142029'); g.addColorStop(1, '#090d12');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sepia bloom from the pinhole side
  const b = ctx.createRadialGradient(WALL_X, AXIS_Y, 20, WALL_X, AXIS_Y, 900);
  b.addColorStop(0, 'rgba(255,200,120,0.16)'); b.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = b; ctx.fillRect(0, 0, W, H);
  // plank lines on the floor
  ctx.strokeStyle = 'rgba(246,230,196,0.05)'; ctx.lineWidth = 2;
  for (let y = 700; y < H; y += 70) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

/** Scene objects: tree (tracked, slides in Z) + street furniture at fixed depth. */
function drawScene(ctx, o) {
  const { Z, f, Xtip, Xbase, a = 1, showRays = true, imgA = 1, flip = 1, dust = 0, t = 0, label = true } = o;
  ctx.save(); ctx.globalAlpha *= a;
  // wall with pinhole
  ctx.fillStyle = '#05080c';
  ctx.fillRect(WALL_X - 14, 130, 28, AXIS_Y - 6 - 130); ctx.fillRect(WALL_X - 14, AXIS_Y + 6, 28, 560 - AXIS_Y);
  ctx.strokeStyle = BEAM; ctx.lineWidth = 3; ctx.strokeRect(WALL_X - 14, 130, 28, 430);
  // image plane (paper screen)
  const px = WALL_X + f * FSCALE;
  ctx.globalAlpha *= imgA;
  const sg = ctx.createLinearGradient(px, 0, px + 40, 0);
  sg.addColorStop(0, 'rgba(246,230,196,0.9)'); sg.addColorStop(1, 'rgba(246,230,196,0.35)');
  ctx.fillStyle = sg; ctx.fillRect(px, 130, 16, 430);
  ctx.globalAlpha /= imgA;
  // ground line + far houses
  const house = (Zh, x0, x1) => {
    const [ax, ay] = world(Zh, x1), [bx, by] = world(Zh, x0);
    ctx.fillStyle = 'rgba(125,184,216,0.35)'; ctx.fillRect(ax - 22, ay, 44, by - ay);
    const [i0x, i0y] = imagePt(f, Zh, x1), [i1x, i1y] = imagePt(f, Zh, x0);
    ctx.fillStyle = 'rgba(125,184,216,0.8)'; ctx.fillRect(i0x - 3, i0y, 14, i1y - i0y);
  };
  house(3.0, -0.35, 0.3);
  // tracked tree: trunk + crown
  const [tx, tyTip] = world(Z, Xtip), [, tyBase] = world(Z, Xbase);
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(tx, tyBase); ctx.lineTo(tx, tyTip + 30); ctx.stroke();
  ctx.fillStyle = '#5fd08a'; ctx.beginPath(); ctx.arc(tx, tyTip + 24, 34, 0, 7); ctx.fill();
  const [ix, iTip] = imagePt(f, Z, Xtip), [, iBase] = imagePt(f, Z, Xbase);
  // inverted image of the tree on the screen
  ctx.save(); ctx.globalAlpha *= imgA;
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ix + 8, iBase); ctx.lineTo(ix + 8, iTip - 12 * (iTip < iBase ? -1 : 1)); ctx.stroke();
  ctx.fillStyle = '#5fd08a'; ctx.beginPath(); ctx.arc(ix + 8, iTip, Math.max(8, 34 * 220 / (Z * 250) * f / 500 * 0.9 ), 0, 7); ctx.fill();
  ctx.restore();
  if (showRays) {
    // beam: tip→hole→image, base→hole→image
    const beamGrad = ctx.createLinearGradient(tx, 0, ix, 0);
    beamGrad.addColorStop(0, 'rgba(255,217,138,0.05)'); beamGrad.addColorStop(0.5, 'rgba(255,217,138,0.30)'); beamGrad.addColorStop(1, 'rgba(255,217,138,0.12)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath(); ctx.moveTo(tx, tyTip); ctx.lineTo(WALL_X, AXIS_Y - 4); ctx.lineTo(ix, iBase); ctx.lineTo(ix, iTip); ctx.lineTo(WALL_X, AXIS_Y + 4); ctx.lineTo(tx, tyBase); ctx.closePath(); ctx.fill();
    glow(ctx, BEAM, 14, () => {
      ctx.strokeStyle = BEAM; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(tx, tyTip); ctx.lineTo(ix, iTip); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,217,138,0.7)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(tx, tyBase); ctx.lineTo(ix, iBase); ctx.stroke();
    });
    // dust motes drifting in the beam
    if (dust) {
      const r = rng(13);
      for (let k = 0; k < 46; k++) {
        const u = (r() + t * 0.04 * (0.4 + r())) % 1, s = r();
        const x = lerp(tx, WALL_X, u), yTop = lerp(tyTip, AXIS_Y, u), yBot = lerp(tyBase, AXIS_Y, u);
        ctx.fillStyle = `rgba(255,236,190,${0.25 + 0.5 * Math.abs(Math.sin(t * 2 + k))})`;
        ctx.fillRect(x, lerp(yTop, yBot, s) + Math.sin(t + k) * 4, 3.4, 3.4);
      }
    }
  }
  // pinhole glint
  glow(ctx, BEAM, 24, () => { ctx.fillStyle = '#FFF2C8'; ctx.beginPath(); ctx.arc(WALL_X, AXIS_Y, 6, 0, 7); ctx.fill(); });
  // optical axis
  ctx.setLineDash([6, 12]); ctx.strokeStyle = 'rgba(246,230,196,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(40, AXIS_Y); ctx.lineTo(px + 40, AXIS_Y); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  return { tx, ix, iTip, iBase, tyTip, tyBase, px };
}

const lab = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 38, weight: 700, family: SANS, color: CREAM, align: 'left', letterSpacing: 2, ...o });
const mono = (ctx, str, x, y, o = {}) => text(ctx, str, x, y, { size: 46, weight: 700, family: MONO, color: CREAM, align: 'left', ...o });

function dimension(ctx, x1, y, x2, str, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.moveTo(x1, y - 12); ctx.lineTo(x1, y + 12); ctx.moveTo(x2, y - 12); ctx.lineTo(x2, y + 12); ctx.stroke();
  text(ctx, str, (x1 + x2) / 2, y + 44, { size: 38, weight: 700, family: SANS, color: col, align: 'center', letterSpacing: 2 });
  ctx.restore();
}

function pixelFrame(ctx, x, y, s, hit, t) {
  // 640×480 sensor, principal point (320,240), target (370,265)
  const w = 640 * s, h = 480 * s;
  ctx.fillStyle = '#0a1219'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(125,184,216,0.18)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 640; i += 80) { ctx.beginPath(); ctx.moveTo(x + i * s, y); ctx.lineTo(x + i * s, y + h); ctx.stroke(); }
  for (let j = 0; j <= 480; j += 80) { ctx.beginPath(); ctx.moveTo(x, y + j * s); ctx.lineTo(x + w, y + j * s); ctx.stroke(); }
  ctx.strokeStyle = BLUE; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
  const cx0 = x + 320 * s, cy0 = y + 240 * s;
  ctx.strokeStyle = 'rgba(246,230,196,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx0 - 14, cy0); ctx.lineTo(cx0 + 14, cy0); ctx.moveTo(cx0, cy0 - 14); ctx.lineTo(cx0, cy0 + 14); ctx.stroke();
  text(ctx, 'c', cx0 - 26, cy0 - 10, { size: 30, family: MONO, color: CREAM, align: 'right', alpha: 0.7 });
  text(ctx, '(0,0)', x + 8, y - 12, { size: 28, family: MONO, color: BLUE, align: 'left' });
  text(ctx, 'u', x + w - 6, y - 12, { size: 30, family: MONO, color: BLUE, align: 'right' });
  text(ctx, 'v', x - 10, y + 30, { size: 30, family: MONO, color: BLUE, align: 'right' });
  if (hit > 0) {
    const px = x + 370 * s, py = y + 265 * s;
    const k = easeOutBack(clamp(hit));
    ctx.save(); ctx.globalAlpha = clamp(hit * 2);
    ctx.strokeStyle = BEAM; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y + h); ctx.moveTo(x, py); ctx.lineTo(x + w, py); ctx.stroke(); ctx.setLineDash([]);
    glow(ctx, BEAM, 30, () => { ctx.fillStyle = '#FFF2C8'; ctx.beginPath(); ctx.arc(px, py, 14 * k, 0, 7); ctx.fill(); });
    ctx.restore();
  }
}

// ── shots ────────────────────────────────────────────────────────────────────
const TREE = { Xtip: 0.52, Xbase: -0.22 };

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const k = easeOut(clamp(ph.local / 1.4));
  ctx.save(); ctx.translate(WALL_X, AXIS_Y); const z = lerp(1.0, 1.0 + 0.02 * ph.local, 1); ctx.scale(z, z); ctx.translate(-WALL_X, -AXIS_Y);
  drawScene(ctx, { Z: 2.0, f: 500, ...TREE, t, dust: 1, imgA: k, a: 1 });
  ctx.restore();
  lab(ctx, 'camera obscura · dark room', 60, 240 + 520, { color: BEAM, size: 36 });
  const a = clamp((ph.local - 0.5) / 0.8);
  text(ctx, 'ONE', 60, 880, { size: 150, weight: 800, family: SANS, color: CREAM, alpha: a, letterSpacing: 6 });
  text(ctx, 'tiny hole.', 60, 1010, { size: 120, weight: 400, family: SANS, color: BEAM, alpha: a, style: 'italic' });
}

function shotInvert(ctx, t, env) {
  const ph = env.phase('invert');
  const s = drawScene(ctx, { Z: 2.0, f: 500, ...TREE, t, dust: 1 });
  const k = clamp((env.cue('invert', 'upside') + 0.4) / 0.8);
  // swap arrows
  ctx.save(); ctx.globalAlpha = clamp(ph.local / 0.5);
  lab(ctx, 'UP', 60, 150, { color: BEAM, size: 34 }); lab(ctx, 'DOWN', 60, 585, { color: BEAM, size: 34 });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = k;
  lab(ctx, 'image: flipped', s.px + 50, 660, { color: BEAM, size: 34, align: 'right' });
  ctx.restore();
  // ghost upright tree vs flipped image
  const f = easeOutBack(clamp((env.cue('invert', 'lands') + 0.2) / 0.6));
  text(ctx, 'up  to  down', CX, 800, { size: 110, weight: 800, family: SANS, color: CREAM, align: 'center', alpha: f, letterSpacing: 4 });
  text(ctx, 'left  to  right', CX, 930, { size: 70, weight: 400, family: SANS, color: BLUE, align: 'center', alpha: f, style: 'italic' });
}

function shotDepth(ctx, t, env) {
  const ph = env.phase('depth');
  const go = easeInOut(clamp((env.cue('depth', 'twice') + 0.2) / 1.8));
  const Z = lerp(1.0, 2.0, go);
  const s = drawScene(ctx, { Z, f: 500, ...TREE, t, dust: 1 });
  const hImg = Math.abs(s.iBase - s.iTip);
  // slider rail
  const rx0 = 60, rx1 = 560, ry = 700;
  ctx.strokeStyle = 'rgba(246,230,196,0.4)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(rx0, ry); ctx.lineTo(rx1, ry); ctx.stroke();
  const sx = lerp(rx0 + 40, rx1 - 40, (Z - 1) / 1.5);
  glow(ctx, BEAM, 20, () => { rr(ctx, sx - 24, ry - 30, 48, 60, 12); ctx.fillStyle = BEAM; ctx.fill(); });
  lab(ctx, `Z = ${fmt(Z)} m`, 60, ry + 80, { color: BEAM, size: 54 });
  // readouts
  mono(ctx, `image height`, 60, 880, { size: 40, color: BLUE });
  mono(ctx, `= ${fmt(hImg * 2, 0)} px`, 60, 950, { size: 80, color: CREAM });
  const h2 = clamp((env.cue('depth', 'halves') + 0.1) / 0.5);
  glow(ctx, BEAM, 26, () => text(ctx, '∝ 1 / Z', 500, 1010, { size: 100, weight: 800, family: MONO, color: BEAM, align: 'left', alpha: h2 }));
  void ph;
}

function shotFocal(ctx, t, env) {
  const go = easeInOut(clamp((env.cue('focal', 'back') + 0.1) / 1.6));
  const f = lerp(300, 540, go);
  const s = drawScene(ctx, { Z: 2.0, f, ...TREE, t, dust: 1 });
  const hImg = Math.abs(s.iBase - s.iTip);
  dimension(ctx, WALL_X, 640, s.px, `f = ${Math.round(f)}`, BEAM);
  mono(ctx, 'image height', 60, 840, { size: 40, color: BLUE });
  mono(ctx, `= ${fmt(hImg * 2, 0)} px`, 60, 910, { size: 80, color: CREAM });
  const a = clamp((env.cue('focal', 'proportion') + 0.1) / 0.5);
  glow(ctx, BEAM, 26, () => text(ctx, '∝ f', 500, 1010, { size: 100, weight: 800, family: MONO, color: BEAM, align: 'left', alpha: a }));
}

function shotFormula(ctx, t, env) {
  const ph = env.phase('formula');
  const Z = 2, f = 500;
  // similar triangles drawn on a zoomed-in section
  ctx.save();
  const s = drawScene(ctx, { Z, f, ...TREE, t, dust: 0, showRays: false });
  const [tx, ty] = world(Z, TREE.Xtip);
  const [ix, iy] = imagePt(f, Z, TREE.Xtip);
  const k1 = clamp((env.cue('formula', 'times') + 0.2) / 0.7);
  // object triangle: (tip, axis point, hole) ; image triangle (image tip, axis point, hole)
  ctx.fillStyle = 'rgba(95,208,138,0.30)'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, AXIS_Y); ctx.lineTo(WALL_X, AXIS_Y); ctx.closePath(); ctx.globalAlpha = k1; ctx.fill();
  ctx.fillStyle = 'rgba(255,217,138,0.30)'; ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix, AXIS_Y); ctx.lineTo(WALL_X, AXIS_Y); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  glow(ctx, BEAM, 12, () => { ctx.strokeStyle = BEAM; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ix, iy); ctx.stroke(); });
  dimension(ctx, tx, 560, WALL_X, 'Z', '#5fd08a', k1);
  dimension(ctx, WALL_X, 560, ix, 'f', BEAM, k1);
  ctx.restore();
  lab(ctx, 'X', tx - 40, (ty + AXIS_Y) / 2 + 12, { color: '#5fd08a', size: 44, alpha: k1 });
  // formula
  const parts = [['u', 'equals', CREAM], [' = ', 'equals', DIM()], ['f', 'times', BEAM], [' · ', 'times', DIM()], ['X', 'over', '#5fd08a'], [' / ', 'over', DIM()], ['Z', 'over', '#5fd08a'], [' + ', 'plus', DIM()], ['c_x', 'plus', BLUE]];
  let x = 60;
  ctx.font = `800 84px ${MONO}`;
  parts.forEach(([str, cue, col]) => {
    const a = clamp((env.cue('formula', cue) + 0.15) / 0.4);
    const w = ctx.measureText(str).width;
    ctx.save(); ctx.translate(0, (1 - a) * 24);
    text(ctx, str, x, 900, { size: 84, weight: 800, family: MONO, color: col, alpha: a });
    ctx.restore();
    x += w;
  });
  const v = clamp((env.cue('formula', 'recipe') + 0.1) / 0.5);
  mono(ctx, 'v = f · Y / Z + c_y', 60, 1040, { size: 64, color: CREAM, alpha: v * 0.9 });
  void ph;
}
function DIM() { return 'rgba(246,230,196,0.6)'; }

function shotNumbers(ctx, t, env) {
  const ph = env.phase('numbers');
  const Z = 2, f = 500;
  drawScene(ctx, { Z, f, Xtip: 0.2, Xbase: -0.22, t, dust: 1 });
  const s = 0.55;
  const fx = 70, fy = 690;
  const hit = (env.cue('numbers', 'seventy') + 0.2) / 0.7;
  pixelFrame(ctx, fx, fy, s, hit, t);
  const a1 = clamp((env.cue('numbers', 'point') + 0.2) / 0.5);
  mono(ctx, 'X = (0.2, 0.1, 2.0)', 440, 760, { size: 40, color: '#5fd08a', alpha: a1, align: 'left' });
  mono(ctx, 'f = 500   c = (320, 240)', 70, 1060, { size: 40, color: BLUE, alpha: clamp((env.cue('numbers', 'five') + 0.1) / 0.5), align: 'left' });
  const u = clamp((env.cue('numbers', 'seventy') + 0.1) / 0.5), v = clamp((env.cue('numbers', 'sixty') + 0.1) / 0.5);
  mono(ctx, 'u = 500·0.2/2 + 320 = 370', 70, 1110, { size: 40, color: CREAM, alpha: u });
  mono(ctx, 'v = 500·0.1/2 + 240 = 265', 70, 1160, { size: 40, color: CREAM, alpha: v });
  glow(ctx, BEAM, 30, () => mono(ctx, '(370, 265)', 500, 880, { size: 80, color: BEAM, alpha: v }));
  void ph;
}

function chip(ctx, x, y, w, h, title, sub, col, a) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, (1 - a) * 30);
  rr(ctx, x, y, w, h, 22); ctx.fillStyle = 'rgba(8,14,20,0.85)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, title, x + w / 2, y + h / 2 + 4, { size: 44, weight: 800, family: SANS, color: col, align: 'center', letterSpacing: 2 });
  text(ctx, sub, x + w / 2, y + h / 2 + 50, { size: 32, weight: 400, family: MONO, color: CREAM, align: 'center' });
  ctx.restore();
}
function arrowR(ctx, x1, x2, y, col, a, str) {
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2 - 14, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y); ctx.lineTo(x2 - 20, y - 12); ctx.lineTo(x2 - 20, y + 12); ctx.fill();
  text(ctx, str, (x1 + x2) / 2, y - 24, { size: 44, weight: 800, family: MONO, color: col, align: 'center' });
  ctx.restore();
}

function shotExtrinsics(ctx, t, env) {
  const ph = env.phase('extrinsics');
  drawScene(ctx, { Z: 2.0, f: 500, ...TREE, t, a: 0.5, dust: 0 });
  const w = clamp((env.cue('extrinsics', 'world') + 0.2) / 0.5);
  const e = clamp((env.cue('extrinsics', 'extrinsics') + 0.2) / 0.5);
  const c = clamp((env.cue('extrinsics', 'camera') + 0.2) / 0.5);
  chip(ctx, 50, 760, 280, 160, 'WORLD', 'X̃ = (X,Y,Z,1)', '#5fd08a', w);
  arrowR(ctx, 335, 395, 840, '#E88A5C', e, '');
  chip(ctx, 400, 760, 280, 160, 'CAMERA', 'R X + t', '#E88A5C', c);
  arrowR(ctx, 685, 745, 840, BEAM, c, '');
  chip(ctx, 750, 760, 280, 160, 'PIXEL', 'u = f X/Z + c', BEAM, clamp((env.cue('extrinsics', 'first') + 0.5) / 0.5));
  text(ctx, '[R | t]', 365, 740, { size: 40, weight: 800, family: MONO, color: '#E88A5C', align: 'center', alpha: e });
  text(ctx, 'K', 715, 740, { size: 48, weight: 800, family: MONO, color: BEAM, align: 'center', alpha: c });
  mono(ctx, 'λ x̃ = K [R | t] X̃', CX, 1080, { size: 66, color: CREAM, align: 'center', alpha: clamp((env.cue('extrinsics', 'move') + 0.2) / 0.5) });
  void ph;
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  drawScene(ctx, { Z: 2.0 + 0.2 * Math.sin(t), f: 500, ...TREE, t, a: 0.55, dust: 1 });
  const a = clamp(ph.local / 0.5), b = clamp((env.cue('lock', 'intrinsics') + 0.1) / 0.5);
  text(ctx, 'EXTRINSICS', CX, 770, { size: 110, weight: 800, family: SANS, color: '#E88A5C', align: 'center', alpha: a, letterSpacing: 4 });
  text(ctx, 'place the camera.', CX, 850, { size: 58, weight: 400, family: SANS, color: CREAM, align: 'center', alpha: a, style: 'italic' });
  text(ctx, 'INTRINSICS', CX, 1000, { size: 110, weight: 800, family: SANS, color: BEAM, align: 'center', alpha: b, letterSpacing: 4 });
  text(ctx, 'make the picture.', CX, 1080, { size: 58, weight: 400, family: SANS, color: CREAM, align: 'center', alpha: b, style: 'italic' });
}

const SHOTS = { hook: shotHook, invert: shotInvert, depth: shotDepth, focal: shotFocal, formula: shotFormula, numbers: shotNumbers, extrinsics: shotExtrinsics, lock: shotLock };

export default defineVideo({
  id: 84,
  accent: 'amber',
  posterBeat: 'numbers',
  backdrop: false,
  draw(ctx, t, env) {
    room(ctx, t);
    (SHOTS[env.key] || shotLock)(ctx, t, env);
    vignette(ctx, 0.8);
    grain(ctx, t, 0.05);
  },
});
