// Q48 · "STTR picks a match" — format: dating-show. Game-show stage, doors, heart meter.
import {
  defineVideo, W, H, DARK, NEON, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, camera, grain, vignette, transition, rr, text, label, particles, bigType, rng, spotlight, glass,
} from '../lib/kit.js';

const CX = W / 2;
const PINK = NEON.pink;
const AMB = NEON.amber;
const TEAL = NEON.teal;
const VIO = NEON.violet;
const ROSE = NEON.rose;
const FX = 190, FY = 310, FW = 700, FH = 650; // door frame

// ── stage ────────────────────────────────────────────────────────────────────

function marquee(ctx, t) {
  const n = 46, inset = 34, w = W - inset * 2, h = 1420 - inset * 2;
  const per = 2 * (w + h);
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per;
    let x, y;
    if (d < w) { x = inset + d; y = inset + 70; }
    else if (d < w + h) { x = inset + w; y = inset + 70 + (d - w); }
    else if (d < 2 * w + h) { x = inset + w - (d - w - h); y = inset + 70 + h; }
    else { x = inset; y = inset + 70 + h - (d - 2 * w - h); }
    const on = (Math.floor(t * 5) + i) % 3 === 0;
    ctx.fillStyle = on ? AMB : 'rgba(255,200,80,0.22)';
    if (on) { ctx.shadowColor = AMB; ctx.shadowBlur = 20; }
    ctx.beginPath(); ctx.arc(x, y, on ? 8 : 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function lights(ctx, t) {
  for (let i = 0; i < 3; i++) {
    const a = Math.sin(t * 0.7 + i * 2.1) * 0.5;
    const x = W * (0.2 + 0.3 * i), y = 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x, y, x + Math.sin(a) * 500, 1300);
    const c = [PINK, VIO, TEAL][i];
    g.addColorStop(0, c + '55'); g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 30, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + Math.sin(a) * 700 + 300, 1300); ctx.lineTo(x + Math.sin(a) * 700 - 300, 1300); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.6, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.05, x + s, y - s * 0.4, x, y + s * 0.35);
  ctx.closePath();
}

const METER = {
  intro: [0.5, 0.5], meet: [0.5, 0.5], deal: [0.5, 0.5],
  door1: [0.5, 0.6], react1: [0.6, 0.1],
  door2: [0.1, 0.3], react2: [0.3, 0.1],
  door3: [0.1, 0.3], react3: [0.3, 0.12],
  door4: [0.12, 0.45], pitch: [0.45, 0.85], match: [0.85, 1], why: [1, 1], lock: [1, 1],
};

function meter(ctx, t, env) {
  const [a, b] = METER[env.key] || [0.5, 0.5];
  const v = lerp(a, b, easeInOut(env.phase(env.key).p));
  const n = 10, x0 = FX + 30, step = 64;
  label(ctx, 'compatibility', CX, 170, { align: 'center', color: PINK, size: 28 });
  for (let i = 0; i < n; i++) {
    const f = clamp(v * n - i);
    const beat = v > 0.95 ? 1 + 0.12 * Math.sin(t * 9 + i) : 1;
    const x = x0 + i * step, y = 245;
    ctx.save();
    heartPath(ctx, x, y, 30 * beat);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    ctx.clip();
    ctx.fillStyle = v < 0.2 ? '#7A7F94' : PINK;
    ctx.fillRect(x - 40, y + 20 - f * 70, 80, 90);
    ctx.restore();
    if (f > 0.99) glow(ctx, PINK, 14, () => { heartPath(ctx, x, y, 30 * beat); ctx.strokeStyle = PINK; ctx.lineWidth = 2; ctx.stroke(); });
  }
}

function stamp(ctx, str, x, y, at, colour, rot = -0.1, size = 110) {
  if (at < 0) return;
  const k = easeOutBack(clamp(at / 0.3), 2.2);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(lerp(2, 1, clamp(at / 0.3)) * k, lerp(2, 1, clamp(at / 0.3)) * k);
  ctx.globalAlpha = clamp(at / 0.1);
  ctx.setLineDash([]);
  const w = str.length * size * 0.62 + 50;
  rr(ctx, -w / 2, -size * 0.7, w, size * 1.4, 18);
  ctx.fillStyle = 'rgba(10,6,20,0.8)'; ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = colour; ctx.stroke();
  text(ctx, str, 0, 4, { size, weight: 800, color: colour, align: 'center', baseline: 'middle', letterSpacing: 4 });
  ctx.restore();
}

// ── suitor diagrams (drawn inside the door frame, centre CX, ~620×640) ──────

function iso(x, y, z, s) { return [x + (z - y) * s * 0.866 * 0.0 + (x * 0) , 0]; }

function cubeDiagram(ctx, t, p, { red = 0, windowCue = -1 } = {}) {
  const cx = CX - 30, cy = 690, s = 210 * (0.55 + 0.45 * easeOut(p));
  const dx = s * 0.7, dy = s * 0.42;
  const n = 7;
  const front = [[cx - s / 2, cy - s / 2 + dy], [cx + s / 2, cy - s / 2 + dy], [cx + s / 2, cy + s / 2 + dy], [cx - s / 2, cy + s / 2 + dy]];
  const face = (pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.stroke(); };
  const c = red > 0 ? ROSE : TEAL;
  const back = front.map(([x, y]) => [x + dx, y - dy]);
  face([front[0], front[1], back[1], back[0]], c + '55');                 // top
  face([front[1], front[2], back[2], back[1]], c + '33');                 // right
  face(front, c + '2a');                                                   // front
  // grid lines on the faces
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    ctx.beginPath(); ctx.moveTo(front[0][0] + s * k, front[0][1]); ctx.lineTo(front[3][0] + s * k, front[3][1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(front[0][0], front[0][1] + s * k); ctx.lineTo(front[1][0], front[1][1] + s * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(front[1][0] + dx * k, front[1][1] - dy * k); ctx.lineTo(front[2][0] + dx * k, front[2][1] - dy * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(front[0][0] + dx * k + s * 0, front[0][1] - dy * k); ctx.lineTo(front[1][0] + dx * k, front[1][1] - dy * k); ctx.stroke();
  }
  label(ctx, 'W', cx, front[3][1] + 60, { align: 'center', color: DARK.ink, size: 40 });
  label(ctx, 'H', cx - s / 2 - 50, cy + dy, { align: 'center', color: DARK.ink, size: 40 });
  label(ctx, 'D', cx + s / 2 + dx / 2 + 40, cy - s / 2 + dy / 2 + 10, { align: 'center', color: AMB, size: 44 });
  text(ctx, 'H × W × D scores', CX, 520, { size: 54, weight: 800, color: DARK.ink, align: 'center' });
  // memory bar
  const mb = easeOut(clamp(p * 1.2)) * (red > 0 ? 1 : 0.55);
  rr(ctx, FX + 70, 930, 560, 40, 20); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  rr(ctx, FX + 70, 930, Math.max(10, 560 * mb), 40, 20); ctx.fillStyle = red > 0 ? ROSE : TEAL; ctx.fill();
  label(ctx, 'gpu memory', FX + 70, 920, { size: 24, color: DARK.dim });
  if (windowCue > -0.1) {
    // fixed maximum disparity bracket on D
    const k = clamp((windowCue + 0.1) / 0.4);
    ctx.save(); ctx.globalAlpha = k;
    ctx.strokeStyle = AMB; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(front[1][0], front[1][1] + s + 30); ctx.lineTo(front[1][0] + dx, front[1][1] - dy + s + 30); ctx.stroke();
    text(ctx, 'max D fixed = 192', CX, 1000, { size: 36, weight: 800, family: 'mono', color: AMB, align: 'center' });
    ctx.restore();
  }
}

function cameraIcon(ctx, x, y, ang, s, col, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha *= alpha;
  ctx.fillStyle = col; rr(ctx, -s * 0.5, -s * 0.35, s, s * 0.7, s * 0.12); ctx.fill();
  ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.2); ctx.lineTo(s * 0.95, -s * 0.5); ctx.lineTo(s * 0.95, s * 0.5); ctx.lineTo(s * 0.5, s * 0.2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function bundleDiagram(ctx, t, p, { only2 = 0 } = {}) {
  const cx = CX, cy = 760, R = 240;
  const n = 7;
  // scene point
  glow(ctx, AMB, 30, () => { ctx.fillStyle = AMB; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill(); });
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.08 + 0.84 * (i / (n - 1))) + Math.PI;
    const k = easeOut(clamp(p * 2.2 - i * 0.18));
    const x = cx + Math.cos(a) * R * k * 1.2, y = cy + 40 + Math.sin(a) * R * k * 0.7 + 60;
    const isPair = i === 1 || i === 2;
    const dim = only2 > 0 && !isPair ? 0.18 : 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.globalAlpha = dim; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx, cy); ctx.stroke(); ctx.setLineDash([]);
    cameraIcon(ctx, x, y, Math.atan2(cy - y, cx - x), 58, isPair && only2 > 0 ? PINK : VIO);
    ctx.globalAlpha = 1;
  }
  text(ctx, 'N views, refined together', CX, 520, { size: 48, weight: 800, color: DARK.ink, align: 'center' });
  if (only2 > 0) {
    text(ctx, 'STTR gets 2', CX, 930, { size: 52, weight: 800, color: PINK, align: 'center', alpha: clamp(only2 / 0.3) });
  }
}

function textureDiagram(ctx, t, p) {
  const cx = CX, cy = 700, R = 200;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  const r = rng(8);
  const reveal = easeOut(clamp(p * 1.3));
  for (let y = -R; y < R; y += 30) for (let x = -R; x < R; x += 30) {
    const chk = ((x / 30 + y / 30) & 1) === 0;
    const noise = r();
    ctx.fillStyle = noise > reveal ? `hsl(${noise * 360},60%,${30 + noise * 30}%)` : (chk ? ROSE : VIO);
    ctx.fillRect(cx + x, cy + y, 30, 30);
  }
  const g = ctx.createRadialGradient(cx - 70, cy - 80, 20, cx, cy, R);
  g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'mesh textures', CX, 520, { size: 54, weight: 800, color: DARK.ink, align: 'center' });
  text(ctx, 'denoise → paint', CX, 930, { size: 44, weight: 800, family: 'mono', color: ROSE, align: 'center' });
}

/** Two rows of pixels with attention arcs from left pixel `sel` peaking at `sel - disp`. */
function attention(ctx, t, { x0, cw, y1, y2, n = 16, sel, disp, spread = 1.2, strength = 1, col = PINK, nearDisp = null, selB = null, window = 0 }) {
  const rowCell = (y, i, fill, a = 1) => { ctx.globalAlpha = a; rr(ctx, x0 + i * cw + 2, y, cw - 4, cw - 4, 6); ctx.fillStyle = fill; ctx.fill(); ctx.globalAlpha = 1; };
  for (let i = 0; i < n; i++) { rowCell(y1, i, 'rgba(120,170,255,0.35)'); rowCell(y2, i, 'rgba(255,170,120,0.35)'); }
  label(ctx, 'left row', x0, y1 - 14, { size: 26, color: 'rgba(160,200,255,0.9)' });
  label(ctx, 'right row', x0, y2 + cw + 30, { size: 22, color: 'rgba(255,190,150,0.9)' });
  const arcsFor = (s, d, c) => {
    const m = clamp(s - d, 0, n - 1);
    for (let j = 0; j < n; j++) {
      const wgt = Math.exp(-((j - m) * (j - m)) / (2 * spread * spread)) * strength;
      const wBase = 0.06 * strength;
      const a = clamp(wgt + wBase);
      ctx.strokeStyle = c; ctx.globalAlpha = a; ctx.lineWidth = 2 + 6 * wgt;
      const xa = x0 + s * cw + cw / 2, xb = x0 + j * cw + cw / 2;
      ctx.beginPath(); ctx.moveTo(xa, y1 + cw - 4); ctx.bezierCurveTo(xa, (y1 + y2) / 2 + 50, xb, (y1 + y2) / 2 - 50, xb, y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    rowCell(y1, s, c); rowCell(y2, Math.round(m), c);
    glow(ctx, c, 24, () => { rr(ctx, x0 + Math.round(m) * cw, y2 - 2, cw, cw, 8); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke(); });
  };
  arcsFor(sel, disp, col);
  if (selB !== null) arcsFor(selB, nearDisp, AMB);
  if (window > 0) {
    // the crossed-out hard window
    ctx.save(); ctx.globalAlpha = window; ctx.strokeStyle = ROSE; ctx.lineWidth = 6; ctx.setLineDash([16, 10]);
    ctx.strokeRect(x0 + 5 * cw, y2 - 12, 5 * cw, cw + 24); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x0 + 5 * cw, y2 - 12); ctx.lineTo(x0 + 10 * cw, y2 + cw + 12); ctx.moveTo(x0 + 10 * cw, y2 - 12); ctx.lineTo(x0 + 5 * cw, y2 + cw + 12); ctx.stroke();
    ctx.restore();
  }
}

// ── door ─────────────────────────────────────────────────────────────────────

function door(ctx, t, num, openK, drawInside, ghost = false) {
  ctx.save();
  glow(ctx, PINK, 40, () => { rr(ctx, FX - 14, FY - 14, FW + 28, FH + 28, 36); ctx.strokeStyle = PINK; ctx.lineWidth = 8; ctx.stroke(); });
  ctx.save();
  rr(ctx, FX, FY, FW, FH, 26); ctx.clip();
  const g = ctx.createLinearGradient(0, FY, 0, FY + FH);
  g.addColorStop(0, '#1E1236'); g.addColorStop(1, '#0B0816');
  ctx.fillStyle = g; ctx.fillRect(FX, FY, FW, FH);
  spotlight(ctx, CX, FY + 260, 520, 0.35);
  if (openK > 0.02) drawInside();
  ctx.restore();
  // panel swings open (hinged on left edge)
  const sx = 1 - easeInOut(clamp(openK));
  if (sx > 0.01) {
    ctx.save();
    ctx.beginPath(); rr(ctx, FX, FY, FW, FH, 26); ctx.clip();
    ctx.translate(FX, FY); ctx.scale(sx, 1);
    const pg = ctx.createLinearGradient(0, 0, FW, 0);
    pg.addColorStop(0, '#FF4FA3'); pg.addColorStop(1, '#8C3BFF');
    rr(ctx, 0, 0, FW, FH, 26); ctx.fillStyle = pg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 6; rr(ctx, 40, 50, FW - 80, FH - 100, 20); ctx.stroke();
    text(ctx, String(num), FW / 2, FH / 2 - 10, { size: 340, weight: 800, color: '#FFF3C4', align: 'center', baseline: 'middle' });
    ctx.fillStyle = AMB; ctx.beginPath(); ctx.arc(FW - 80, FH / 2 + 80, 22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function nameplate(ctx, str, p, col = AMB) {
  const k = easeOut(clamp(p));
  ctx.save(); ctx.globalAlpha = k;
  glass(ctx, FX, 1085, FW, 80, { accent: 'pink', rim: 0.5 });
  text(ctx, str, CX, 1138, { size: 30, weight: 800, family: 'mono', color: col, align: 'center', letterSpacing: 3 });
  ctx.restore();
}

// ── beat shots ───────────────────────────────────────────────────────────────

function intro(ctx, t, env) {
  const ph = env.phase('intro');
  const k = easeOutBack(clamp(ph.local / 0.6));
  ctx.save(); ctx.translate(CX, 480); ctx.scale(k, k);
  bigType(ctx, 'MATCH MADE', 0, 0, { size: 150, p: clamp(ph.local / 0.9), mode: 'scale', glowColor: PINK, glowBlur: 40 });
  bigType(ctx, 'IN STEREO', 0, 150, { size: 150, p: clamp((ph.local - 0.4) / 0.9), mode: 'scale', glowColor: AMB, glowBlur: 40, color: '#FFF3C4' });
  ctx.restore();
  // four closed doors
  for (let i = 0; i < 4; i++) {
    const x = 90 + i * 225, y = 780;
    const a = easeOutBack(clamp((env.cue('intro', 'four') - i * 0.2 + 0.1) / 0.4));
    if (a <= 0) continue;
    ctx.save(); ctx.translate(x + 85, y + 150); ctx.scale(a, a);
    rr(ctx, -85, -150, 170, 300, 20);
    const g = ctx.createLinearGradient(0, -150, 0, 150); g.addColorStop(0, '#FF4FA3'); g.addColorStop(1, '#8C3BFF');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, String(i + 1), 0, 0, { size: 130, weight: 800, color: '#FFF3C4', align: 'center', baseline: 'middle' });
    ctx.restore();
  }
  const q = env.cue('intro', 'decision');
  if (q > 0) text(ctx, '?', CX, 1130, { size: 150, weight: 800, color: AMB, align: 'center', baseline: 'middle', alpha: clamp(q / 0.2) });
}

function pair(ctx, cx, cy, s, t, p) {
  // left/right image pair with a matched pixel
  [[-1, 'rgba(120,170,255,0.2)', '#7FB0FF', 'L'], [1, 'rgba(255,170,120,0.2)', '#FFB080', 'R']].forEach(([side, fill, stroke, tag]) => {
    const x = cx + side * s * 0.62 - s * 0.5, y = cy - s * 0.4;
    rr(ctx, x, y, s, s * 0.8, 20); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, tag, x + 28, y + 56, { size: 48, weight: 800, family: 'mono', color: stroke });
  });
  const lx = cx - s * 0.62 + s * 0.05, rx = cx + s * 0.62 - s * 0.13;
  ctx.setLineDash([14, 10]); ctx.strokeStyle = PINK; ctx.lineWidth = 5; ctx.globalAlpha = clamp(p);
  ctx.beginPath(); ctx.moveTo(lx, cy + 20); ctx.lineTo(lerp(lx, rx, easeOut(p)), cy + 20); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  glow(ctx, PINK, 20, () => { ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(lx, cy + 20, 14, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(rx, cy + 20, 14, 0, Math.PI * 2); ctx.fill(); });
}

function meet(ctx, t, env) {
  const ph = env.phase('meet');
  const k = easeOutBack(clamp(ph.local / 0.5));
  // avatar
  ctx.save(); ctx.translate(CX, 520); ctx.scale(k, k);
  const g = ctx.createRadialGradient(0, -20, 10, 0, 0, 180); g.addColorStop(0, '#FF8AC4'); g.addColorStop(1, '#8C3BFF');
  glow(ctx, PINK, 40, () => { ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.fill(); });
  text(ctx, 'STTR', 0, 10, { size: 100, weight: 800, color: '#fff', align: 'center', baseline: 'middle' });
  ctx.restore();
  glass(ctx, 170, 730, 740, 120, { accent: 'pink', alpha: clamp(ph.local / 0.5) });
  text(ctx, 'CONTESTANT · STEREO TRANSFORMER', CX, 805, { size: 34, weight: 800, family: 'mono', color: AMB, align: 'center', alpha: clamp(ph.local / 0.5), letterSpacing: 2 });
  const m = env.cue('meet', 'match');
  pair(ctx, CX, 1000, 300, t, clamp(m / 1.2));
}

function deal(ctx, t, env) {
  const ph = env.phase('deal');
  label(ctx, 'dealbreakers', CX, 330, { align: 'center', color: ROSE, size: 34 });
  const cards = [
    { cue: 'memory', y: 370, title: 'NO MEMORY HOGS', draw: (x, y, k) => {
      for (let i = 0; i < 5; i++) { rr(ctx, x + i * 70, y + 40 - i * 7, 60, 90 + i * 14, 10); ctx.fillStyle = [TEAL, TEAL, AMB, ROSE, ROSE][i]; ctx.fill(); }
    } },
    { cue: 'nobody', y: 730, title: 'NO FIXED SEARCH WINDOW', draw: (x, y, k) => {
      ctx.strokeStyle = AMB; ctx.lineWidth = 6; ctx.strokeRect(x + 80, y + 40, 220, 100);
      ctx.beginPath(); ctx.moveTo(x + 40, y + 90); ctx.lineTo(x + 340, y + 90); ctx.stroke();
    } },
  ];
  cards.forEach((c, i) => {
    const a = easeOutBack(clamp(env.cue('deal', c.cue) / 0.45));
    if (a <= 0) return;
    ctx.save(); ctx.translate(CX, c.y + 150); ctx.scale(a, a); ctx.translate(-CX, -c.y - 150);
    glass(ctx, 100, c.y, W - 200, 300, { accent: 'rose', rim: 0.7 });
    c.draw(150, c.y + 20, a);
    text(ctx, c.title, CX, c.y + 240, { size: i ? 56 : 72, weight: 800, color: DARK.ink, align: 'center', maxWidth: 800 });
    // broken-heart badge
    glow(ctx, ROSE, 24, () => { heartPath(ctx, 830, c.y + 90, 60); ctx.fillStyle = ROSE; ctx.fill(); });
    ctx.strokeStyle = '#1B0A14'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(835, c.y + 50); ctx.lineTo(815, c.y + 90); ctx.lineTo(850, c.y + 100); ctx.lineTo(825, c.y + 135); ctx.stroke();
    ctx.restore();
  });
}

function suitor(idx, name, inside, state) {
  return (ctx, t, env) => {
    const key = env.key;
    const ph = env.phase(key);
    const open = state === 'pitch' ? clamp((ph.local - 0.25) / 0.9) : 1;
    // slow push-in on the door
    ctx.save();
    camera(ctx, { zoom: lerp(1.0, 1.02, clamp(ph.p)), t });
    door(ctx, t, idx, open, () => inside(ctx, t, env, state === 'pitch' ? clamp((ph.local - 0.6) / 2.4) : 1, ph));
    ctx.restore();
    nameplate(ctx, `SUITOR No.${idx} · ${name}`, clamp((ph.local - 0.3) / 0.4));
  };
}

const door1 = suitor(1, 'COST VOLUME', (ctx, t, env, p) => cubeDiagram(ctx, t, p), 'pitch');
function react1(ctx, t, env) {
  const ph = env.phase('react1');
  ctx.save(); camera(ctx, { zoom: 1.02, t });
  door(ctx, t, 1, 1, () => cubeDiagram(ctx, t, 1, { red: 1, windowCue: env.cue('react1', 'maximum') }));
  ctx.restore();
  nameplate(ctx, 'SUITOR No.1 · COST VOLUME', 1);
  stamp(ctx, 'NEXT!', CX, 620, env.cue('react1', 'next') > -0.05 ? env.cue('react1', 'next') : -1, ROSE);
}
const door2 = suitor(2, 'BUNDLE ADJUSTMENT', (ctx, t, env, p) => bundleDiagram(ctx, t, p), 'pitch');
function react2(ctx, t, env) {
  ctx.save(); camera(ctx, { zoom: 1.02, t });
  door(ctx, t, 2, 1, () => bundleDiagram(ctx, t, 1, { only2: clamp(env.cue('react2', 'two') + 0.2) }));
  ctx.restore();
  nameplate(ctx, 'SUITOR No.2 · BUNDLE ADJUSTMENT', 1);
  stamp(ctx, 'NOT COMPATIBLE', CX, 620, env.cue('react2', 'compatible'), ROSE, -0.08, 70);
}
const door3 = suitor(3, 'MESH-TEXTURE DIFFUSION', (ctx, t, env, p) => textureDiagram(ctx, t, p), 'pitch');
function react3(ctx, t, env) {
  ctx.save(); camera(ctx, { zoom: 1.02, t });
  door(ctx, t, 3, 1, () => textureDiagram(ctx, t, 1));
  ctx.restore();
  nameplate(ctx, 'SUITOR No.3 · MESH-TEXTURE DIFFUSION', 1);
  stamp(ctx, 'NEXT!', CX, 620, env.cue('react3', 'next'), ROSE);
}
const door4 = suitor(4, 'CROSS-ATTENTION', (ctx, t, env, p) => {
  attention(ctx, t, { x0: FX + 34, cw: 40, y1: 450, y2: 800, n: 16, sel: 11, disp: 4, strength: easeOut(p) });
  text(ctx, 'epipolar attention', CX, 400, { size: 44, weight: 800, color: DARK.ink, align: 'center' });
}, 'pitch');

function pitch(ctx, t, env) {
  const ph = env.phase('pitch');
  const n = 16, cw = 54, x0 = CX - (n * cw) / 2;
  // scanning left pixel, each finds its match along the row
  const sel = 5 + Math.floor((ph.local * 1.4) % 11);
  label(ctx, 'every left pixel asks:', CX, 290, { align: 'center', color: PINK, size: 32 });
  text(ctx, 'where are you?', CX, 370, { size: 72, weight: 800, color: DARK.ink, align: 'center' });
  attention(ctx, t, { x0, cw, y1: 480, y2: 860, n, sel, disp: 3, strength: 1 });
  const nc = env.cue('pitch', 'cube');
  if (nc > 0) {
    ctx.save(); ctx.globalAlpha = clamp(nc / 0.2);
    text(ctx, 'no cube', CX, 1090, { size: 100, weight: 800, color: AMB, align: 'center' });
    ctx.strokeStyle = ROSE; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CX - 200, 1090); ctx.lineTo(CX - 200 + 400 * easeOut(clamp(nc / 0.4)), 1060); ctx.stroke();
    ctx.restore();
  }
}

function match(ctx, t, env) {
  const ph = env.phase('match');
  // confetti
  const r = rng(5);
  const pc = [PINK, AMB, TEAL, VIO, '#fff'];
  for (let i = 0; i < 90; i++) {
    const x0 = r() * W, sp = 200 + r() * 500, ph0 = r() * 2, rot = r() * 6;
    const age = ph.local - ph0 * 0.3;
    if (age < 0) continue;
    const y = 120 + age * sp * 0.7 - 150, x = x0 + Math.sin(age * 3 + i) * 40;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot + age * 4); ctx.fillStyle = pc[i % 5]; ctx.fillRect(-8, -4, 16, 8); ctx.restore();
  }
  const k = easeOutBack(clamp(ph.local / 0.6));
  const beat = 1 + 0.08 * Math.sin(t * 8);
  ctx.save(); ctx.translate(CX, 640); ctx.scale(k * beat, k * beat);
  glow(ctx, PINK, 70, () => { heartPath(ctx, 0, 0, 330); ctx.fillStyle = PINK; ctx.fill(); });
  text(ctx, '100%', 0, -10, { size: 170, weight: 800, color: '#fff', align: 'center', baseline: 'middle' });
  ctx.restore();
  stamp(ctx, 'IT\'S A MATCH', CX, 1030, env.cue('match', 'heart') > -1 ? env.cue('match', 'heart') : ph.local - 1.5, AMB, -0.04, 84);
  const a = env.cue('match', 'cube');
  // crossed chips
  [['no cube', 'cube', 340], ['no max disparity', 'window', 740]].forEach(([s, c, x], i) => {
    const kk = easeOutBack(clamp((env.cue('match', i ? 'window' : 'cube')) / 0.35));
    if (kk <= 0) return;
    ctx.save(); ctx.translate(x - 20 + (i ? 20 : 0), 1000 - 0 + 120 + 0); ctx.scale(kk, kk);
    ctx.restore();
  });
  void a;
}

function why(ctx, t, env) {
  const ph = env.phase('why');
  const n = 16, cw = 54, x0 = CX - (n * cw) / 2;
  const nearK = env.cue('why', 'close'), farK = env.cue('why', 'far');
  text(ctx, 'near and far, same layer', CX, 300, { size: 62, weight: 800, color: DARK.ink, align: 'center' });
  attention(ctx, t, { x0, cw, y1: 450, y2: 860, n, sel: 13, disp: 1, strength: clamp(farK / 0.4 + 0.2), col: PINK, selB: 11, nearDisp: 6, window: clamp((env.cue('why', 'hard') + 0.2) / 0.4) });
  label(ctx, 'far: small shift', x0, 1000, { color: PINK, size: 30 });
  label(ctx, 'near: big shift', x0 + 440, 1000, { color: AMB, size: 30 });
  stamp(ctx, 'NO HARD LIMIT', CX, 1090, env.cue('why', 'dynamically'), TEAL, -0.04, 64);
}

function lock(ctx, t, env) {
  const ph = env.phase('lock');
  particles(ctx, t, { n: 40, colour: PINK, alpha: 0.5, speed: 30, size: 4 });
  ctx.save();
  camera(ctx, { zoom: lerp(1.1, 1, easeOut(clamp(ph.local / 1.4))), t });
  bigType(ctx, "DON'T SEARCH", CX, 420, { size: 130, p: clamp(ph.local / 0.7), glowColor: ROSE });
  bigType(ctx, 'A FIXED WINDOW.', CX, 570, { size: 112, p: clamp((ph.local - 0.1) / 0.8), color: 'rgba(255,255,255,0.6)' });
  const a = clamp(env.cue('lock', 'attend') / 0.5 + 0.4);
  if (env.cue('lock', 'attend') > -0.5) {
    bigType(ctx, 'ATTEND', CX, 850, { size: 220, p: a, glowColor: PINK, glowBlur: 50, color: '#FFF3C4' });
    bigType(ctx, 'ALONG THE LINE.', CX, 1010, { size: 105, p: clamp(env.cue('lock', 'line') / 0.6 + 0.2), color: AMB, glowColor: AMB });
  }
  ctx.restore();
}

const SHOTS = { intro, meet, deal, door1, react1, door2, react2, door3, react3, door4, pitch, match, why, lock };

export default defineVideo({
  id: 48,
  accent: 'pink',
  backdrop: false,
  draw(ctx, t, env) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1A0C30'); bg.addColorStop(0.7, '#120720'); bg.addColorStop(1, '#07030F');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    lights(ctx, t);
    marquee(ctx, t);
    if (!env.is('intro', 'match', 'lock')) meter(ctx, t, env);
    else if (!env.is('lock')) meter(ctx, t, env);
    (SHOTS[env.key] || lock)(ctx, t, env);
    const ph = env.phase(env.key);
    if (env.beatIndex > 0) transition(ctx, clamp(ph.local / 0.2), { kind: 'flash', colour: '#FFD6F0' });
    vignette(ctx, 0.55);
    grain(ctx, t, 0.05);
  },
});
