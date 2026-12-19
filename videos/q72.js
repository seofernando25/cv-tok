// Q72 · "ConvNeXt Block, Assembled" — format: flat-pack-manual. Off-white line art on flat navy, zero gradients.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, text, grain, vignette } from '../lib/kit.js';

const NAVY = '#11213D', LINE = '#EDE8DA', DIM = 'rgba(237,232,218,0.35)', ORG = '#F2A33A', RED = '#FF6B5B';
const CX = W / 2;
const C = 96;
const PARTS = {
  A: { name: 'depthwise 7×7', f: '49C + C = 50C', n: 50 * C },
  B: { name: 'LayerNorm', f: '2C', n: 2 * C },
  C: { name: '1×1 expand C→4C', f: '4C² + 4C', n: 4 * C * C + 4 * C },
  D: { name: '1×1 project 4C→C', f: '4C² + C', n: 4 * C * C + C },
  E: { name: 'layer scale', f: 'C', n: C },
};
const ORDER = ['A', 'B', 'C', 'D', 'E'];
const BEAT = { 'part-a': 'A', 'part-b': 'B', 'part-c': 'C', 'part-d': 'D', 'part-e': 'E' };
const SLOT = { A: 1000, B: 900, C: 780, D: 640, E: 545 };
const fmt = (n) => n.toLocaleString('en-US');

function stroke(ctx, lw = 5, col = LINE) { ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
function reveal(ctx, p, len = 2600) { ctx.setLineDash([len, len]); ctx.lineDashOffset = len * (1 - clamp(p)); }
const L = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { family: 'body', weight: 600, color: LINE, align: 'center', ...o });

/** part geometry centred at (x,y) with scale s (s=1 → 300 wide) */
function part(ctx, id, x, y, s, p = 1, lw = 5, col = LINE) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const q = lw / s;
  ctx.beginPath();
  if (id === 'A') {
    // three offset sheets, each with a 7×7 grid (skewed)
    for (let k = 2; k >= 0; k--) {
      ctx.save(); ctx.translate(k * 24 - 24, -k * 26 + 20); ctx.transform(1, 0, -0.5, 0.5, 0, 0);
      ctx.beginPath(); ctx.rect(-110, -110, 220, 220);
      if (k === 0) for (let i = 1; i < 7; i++) { const g = -110 + i * (220 / 7); ctx.moveTo(g, -110); ctx.lineTo(g, 110); ctx.moveTo(-110, g); ctx.lineTo(110, g); }
      reveal(ctx, p); stroke(ctx, q, col); ctx.restore();
    }
  } else if (id === 'B') {
    ctx.rect(-150, -28, 300, 56); reveal(ctx, p); stroke(ctx, q, col);
    ctx.beginPath(); ctx.arc(-60, 0, 14, 0, 7); ctx.moveTo(100, 0); ctx.arc(80, 0, 14, 0, 7); reveal(ctx, p); stroke(ctx, q, col);
  } else if (id === 'C') {
    ctx.moveTo(-90, 70); ctx.lineTo(90, 70); ctx.lineTo(150, -70); ctx.lineTo(-150, -70); ctx.closePath(); ctx.moveTo(-70, 40); ctx.lineTo(70, 40); reveal(ctx, p); stroke(ctx, q, col);
  } else if (id === 'D') {
    ctx.moveTo(-150, 70); ctx.lineTo(150, 70); ctx.lineTo(90, -70); ctx.lineTo(-90, -70); ctx.closePath(); ctx.moveTo(-70, -40); ctx.lineTo(70, -40); reveal(ctx, p); stroke(ctx, q, col);
  } else {
    ctx.rect(-60, -24, 120, 48); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); reveal(ctx, p); stroke(ctx, q, col);
  }
  ctx.restore();
}

function callout(ctx, id, x, y, a = 1, col = ORG) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.beginPath(); ctx.arc(x, y, 38, 0, 7); stroke(ctx, 5, col);
  text(ctx, id, x, y + 2, { size: 52, family: 'display', weight: 800, color: col, align: 'center', baseline: 'middle' });
  ctx.restore();
}

/** tiny assembler: carries a part box from the left */
function assembler(ctx, x, y, t, carry) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 5; ctx.strokeStyle = LINE; ctx.lineCap = 'round';
  const bob = Math.sin(t * 8) * 4;
  ctx.translate(0, bob);
  ctx.beginPath(); ctx.arc(0, -78, 18, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(0, -8); ctx.moveTo(0, -8); ctx.lineTo(-16, 36); ctx.moveTo(0, -8); ctx.lineTo(16 + Math.sin(t * 8) * 6, 36);
  ctx.moveTo(0, -48); ctx.lineTo(34, -34); ctx.stroke();
  if (carry) { ctx.beginPath(); ctx.rect(30, -52, 40, 28); ctx.stroke(); }
  ctx.restore();
}

function page(ctx, step, id) {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
  ctx.beginPath(); ctx.rect(56, 130, W - 112, 1040); ctx.lineWidth = 3; ctx.strokeStyle = DIM; ctx.stroke();
  ctx.beginPath(); ctx.rect(70, 144, W - 140, 1012); ctx.lineWidth = 1.5; ctx.stroke();
  if (step) text(ctx, String(step), 130, 260, { size: 130, family: 'display', weight: 800, color: LINE, align: 'left' });
  void id;
}

function stackUpTo(ctx, upto, t, env, newId, newP) {
  const idx = ORDER.indexOf(upto);
  ORDER.forEach((id, i) => {
    if (i > idx) return;
    const isNew = id === newId;
    const p = isNew ? newP : 1;
    const y = SLOT[id] + (isNew ? (1 - easeOut(clamp(p * 1.2))) * -160 : 0);
    const sc = id === 'A' ? 0.95 : 1.0;
    ctx.save(); ctx.globalAlpha = isNew ? clamp(p * 3) : 1;
    const hot = isNew && p < 1;
    part(ctx, id, CX + 60, y, sc * (id === 'A' ? 0.9 : 0.9), 1, 4, hot ? ORG : LINE);
    callout(ctx, id, 215, y, 1, isNew ? ORG : DIM);
    L(ctx, '1×', 880, y + 14, { size: 40, family: 'mono', color: DIM, align: 'right' });
    ctx.restore();
  });
}

function runningTotal(ctx, upto, newId, p) {
  const idx = ORDER.indexOf(upto);
  let n = 0;
  ORDER.forEach((id, i) => { if (i < idx || (i === idx && id !== newId)) n += PARTS[id].n; });
  if (newId) n += Math.round(PARTS[newId].n * easeOut(clamp(p)));
  else n += PARTS[upto].n;
  L(ctx, 'RUNNING TOTAL', CX - 120, 1122, { size: 28, color: DIM, family: 'mono', align: 'right' });
  text(ctx, fmt(n), CX - 100, 1128, { size: 52, family: 'mono', weight: 700, color: LINE, align: 'left' });
}

function bag(ctx, t, env) {
  const l = env.phase('bag').local;
  page(ctx, 0);
  L(ctx, 'BEFORE YOU BEGIN', CX, 250, { size: 44, family: 'mono', color: DIM });
  // the bag
  ctx.beginPath(); ctx.moveTo(180, 400); ctx.lineTo(900, 400); ctx.lineTo(930, 1060); ctx.lineTo(150, 1060); ctx.closePath();
  reveal(ctx, l / 1.2); stroke(ctx, 5);
  ctx.beginPath(); for (let i = 0; i < 24; i++) { ctx.moveTo(180 + i * 30, 380); ctx.lineTo(195 + i * 30, 400); } stroke(ctx, 4, DIM);
  ORDER.forEach((id, i) => {
    const k = easeOutBack(clamp((l - 0.8 - i * 0.18) / 0.4));
    if (k <= 0) return;
    const col = i % 2, row = Math.floor(i / 2);
    const x = 320 + col * 400 + (i === 4 ? 210 : 0) - (i === 4 ? 210 : 0) * 0, y = 560 + row * 220;
    ctx.save(); ctx.globalAlpha = clamp(k);
    part(ctx, id, i === 4 ? CX : x, y, 0.45 * k, 1, 4);
    callout(ctx, id, (i === 4 ? CX : x) - 170, y - 40, 1);
    L(ctx, '1×', (i === 4 ? CX : x) + 135, y + 10, { size: 36, family: 'mono', color: DIM });
    ctx.restore();
  });
  assembler(ctx, 130, 1120, t, false);
  L(ctx, 'ConvNeXt block · C = 96', CX + 40, 1120, { size: 36, family: 'mono', color: LINE });
}

function partShot(ctx, t, env) {
  const id = BEAT[env.key], ph = env.phase(env.key), l = ph.local;
  const step = ORDER.indexOf(id) + 1;
  page(ctx, step);
  // detail drawing
  const p = clamp(l / 1.2);
  part(ctx, id, CX + 60, 340, 0.85, p, 5);
  callout(ctx, id, 250, 330, clamp(l * 2));
  const fa = clamp((l - 0.9) / 0.5);
  L(ctx, PARTS[id].name, CX + 60, 480, { size: 42, alpha: fa });
  text(ctx, PARTS[id].f, CX + 60, 540, { size: 56, family: 'mono', weight: 700, color: ORG, align: 'center', alpha: fa });
  if (id === 'A') L(ctx, 'one filter per channel · ×96', CX + 60, 220, { size: 34, family: 'mono', color: DIM, alpha: fa });
  if (id === 'C') L(ctx, 'channels  C → 4C', CX + 60, 214, { size: 36, family: 'mono', color: DIM, alpha: fa });
  if (id === 'D') L(ctx, 'channels  4C → C', CX + 60, 214, { size: 36, family: 'mono', color: DIM, alpha: fa });
  if (id === 'B') L(ctx, 'scale + shift · each C numbers', CX + 60, 214, { size: 34, family: 'mono', color: DIM, alpha: fa });
  if (id === 'E') L(ctx, 'one number per channel', CX + 60, 214, { size: 34, family: 'mono', color: DIM, alpha: fa });
  // divider arrow
  ctx.beginPath(); ctx.moveTo(CX, 575); ctx.lineTo(CX, 612); ctx.moveTo(CX - 16, 598); ctx.lineTo(CX, 614); ctx.lineTo(CX + 16, 598); stroke(ctx, 4, DIM);
  // stack
  const sp = clamp((l - 1.1) / 1.0);
  stackUpTo(ctx, id, t, env, id, sp);
  assembler(ctx, 120 + (1 - easeOut(clamp(sp * 1.4))) * 0, SLOT[id] + 60, t, sp < 1);
  runningTotal(ctx, id, id, sp);
}

function total(ctx, t, env) {
  const l = env.phase('total').local;
  page(ctx, 0);
  stackUpTo(ctx, 'E', t, env, null, 1);
  // brace
  const bp = clamp(l / 0.8);
  ctx.beginPath(); ctx.moveTo(880, 520); ctx.quadraticCurveTo(930, 520, 930, 600); ctx.lineTo(930, 780); ctx.quadraticCurveTo(930, 820, 960, 820); ctx.quadraticCurveTo(930, 820, 930, 860); ctx.lineTo(930, 1020); ctx.quadraticCurveTo(930, 1100, 880, 1100);
  reveal(ctx, bp, 1400); stroke(ctx, 5, ORG);
  text(ctx, fmt(Math.round(79296 * easeOut(clamp((l - 0.3) / 1.3)))), CX, 330, { size: 150, family: 'mono', weight: 800, color: LINE, align: 'center' });
  L(ctx, 'parameters', CX, 400, { size: 44, family: 'mono', color: DIM });
  const f = clamp(env.cue('total', 'Eight') / 0.5);
  text(ctx, '8C² + 58C', CX, 500, { size: 80, family: 'mono', weight: 800, color: ORG, align: 'center', alpha: f });
  text(ctx, '= 8·9,216 + 5,568', CX, 1135, { size: 40, family: 'mono', color: LINE, align: 'center', alpha: clamp((l - 2) / 0.5) });
}

function wrongTool(ctx, t, env) {
  const l = env.phase('wrong-tool').local;
  page(ctx, 0);
  L(ctx, 'NOT INCLUDED', CX, 250, { size: 44, family: 'mono', color: RED });
  // big 7x7 conv "tool" with giant red X
  ctx.save(); ctx.translate(CX, 600);
  ctx.beginPath(); ctx.rect(-200, -200, 400, 400);
  for (let i = 1; i < 7; i++) { const g = -200 + i * (400 / 7); ctx.moveTo(g, -200); ctx.lineTo(g, 200); ctx.moveTo(-200, g); ctx.lineTo(200, g); }
  reveal(ctx, l / 0.8); stroke(ctx, 5);
  const x = easeOut(clamp((l - 1.2) / 0.5));
  ctx.beginPath(); ctx.moveTo(-230, -230); ctx.lineTo(-230 + 460 * x, -230 + 460 * x); ctx.moveTo(230, -230); ctx.lineTo(230 - 460 * x, -230 + 460 * x); stroke(ctx, 16, RED);
  ctx.restore();
  L(ctx, 'ordinary 7×7 conv, C → C', CX, 900, { size: 40, family: 'mono' });
  text(ctx, fmt(451680), CX, 1010, { size: 110, family: 'mono', weight: 800, color: RED, align: 'center', alpha: clamp((l - 0.9) / 0.5) });
  // bar compare
  const gp = easeOut(clamp((l - 2) / 1.2));
  ctx.beginPath(); ctx.rect(120, 1070, 840 * gp, 26); ctx.fillStyle = RED; ctx.fill();
  ctx.beginPath(); ctx.rect(120, 1110, 840 * (79296 / 451680) * gp, 26); ctx.fillStyle = ORG; ctx.fill();
  L(ctx, 'whole block 79,296', 140, 1160, { size: 28, family: 'mono', color: ORG, align: 'left', alpha: gp });
}

function done(ctx, t, env) {
  const l = env.phase('done').local;
  page(ctx, 0);
  const s = easeOutBack(clamp(l / 0.6));
  ctx.save(); ctx.translate(CX, 600); ctx.scale(s, s);
  ctx.beginPath(); ctx.rect(-300, -300, 600, 600); stroke(ctx, 6);
  ORDER.forEach((id, i) => part(ctx, id, 0, -230 + (4 - i) * 110 - 40 + (id === 'E' ? 20 : 0), 0.34, 1, 4));
  ctx.restore();
  const c = clamp((l - 0.7) / 0.5);
  ctx.beginPath(); ctx.arc(CX, 1000, 70, 0, 7); stroke(ctx, 6, ORG);
  ctx.beginPath(); ctx.moveTo(CX - 32, 1000); ctx.lineTo(CX - 8, 1026); ctx.lineTo(CX + 36, 972); reveal(ctx, c, 300); stroke(ctx, 9, ORG);
  text(ctx, '79,296 parameters', CX, 1130, { size: 54, family: 'mono', weight: 700, color: LINE, align: 'center', alpha: c });
  assembler(ctx, 120, 1100, t, false);
}

const SHOTS = { bag, 'part-a': partShot, 'part-b': partShot, 'part-c': partShot, 'part-d': partShot, 'part-e': partShot, total, 'wrong-tool': wrongTool, done };

export default defineVideo({
  id: 72,
  backdrop: false,
  draw(ctx, t, env) {
    (SHOTS[env.key] || done)(ctx, t, env);
    vignette(ctx, 0.25); grain(ctx, t, 0.02);
  },
});
