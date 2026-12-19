// Q93 · magic-wand — a graphite photo editor: encoder loads once, clicks are instant, three masks with IoU badges.
import { defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut, rng, text, rr, glow, counter } from '../lib/kit.js';

const BLUE = '#3d8bff', BLUE_L = '#8cbcff', GR0 = '#16171a', GR1 = '#212328', GR2 = '#2d2f36', EDGE = 'rgba(255,255,255,0.12)', INK = '#eceff5', DIM = '#9aa0ae';
const PX = 90, PY = 250, PW = 900, PH = 620; // photo area

const px = (x) => PX + (x / 900) * PW;
const py = (y) => PY + (y / 620) * PH;

/** Image-space shapes for the masks. */
const SHAPES = {
  window: (c) => { c.rect(px(330), py(340), px(400) - px(330), py(410) - py(340)); },
  houseA: (c) => { c.moveTo(px(140), py(300)); c.lineTo(px(300), py(190)); c.lineTo(px(460), py(300)); c.lineTo(px(430), py(300)); c.lineTo(px(430), py(520)); c.lineTo(px(170), py(520)); c.lineTo(px(170), py(300)); c.closePath(); },
  houseB: (c) => { c.moveTo(px(540), py(360)); c.lineTo(px(650), py(280)); c.lineTo(px(760), py(360)); c.lineTo(px(740), py(360)); c.lineTo(px(740), py(520)); c.lineTo(px(560), py(520)); c.lineTo(px(560), py(360)); c.closePath(); },
};
const MASKS = [
  { name: 'part', iou: 0.88, draw: (c) => SHAPES.window(c) },
  { name: 'object', iou: 0.96, draw: (c) => SHAPES.houseA(c) },
  { name: 'group', iou: 0.81, draw: (c) => { SHAPES.houseA(c); SHAPES.houseB(c); } },
];
const CLICK = [px(365), py(375)];

function chrome(ctx, t, title = 'untitled.jpg @ 100%') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, GR1); g.addColorStop(0.65, GR0); g.addColorStop(1, '#0c0d0f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // menu bar
  ctx.fillStyle = '#101113'; ctx.fillRect(0, 100, W, 80);
  ['File', 'Edit', 'Select', 'Layer'].forEach((m, i) => text(ctx, m, 60 + i * 150, 152, { size: 34, weight: 600, family: 'body', color: i === 2 ? BLUE_L : DIM }));
  text(ctx, title, W - 50, 152, { size: 30, weight: 500, family: 'mono', color: DIM, align: 'right', alpha: 0.0 });
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(0, 180, W, 2);
}

function photo(ctx, t, { dim = 0, blur = 0 } = {}) {
  ctx.save();
  rr(ctx, PX, PY, PW, PH, 14); ctx.clip();
  const sky = ctx.createLinearGradient(0, PY, 0, PY + PH * 0.7);
  sky.addColorStop(0, '#2d5f9e'); sky.addColorStop(1, '#f3b27a');
  ctx.fillStyle = sky; ctx.fillRect(PX, PY, PW, PH);
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(px(780), py(150), 52, 0, 7); ctx.fill();
  ctx.fillStyle = '#4e5f7d'; ctx.beginPath(); ctx.moveTo(PX, py(420)); ctx.lineTo(px(200), py(300)); ctx.lineTo(px(420), py(400)); ctx.lineTo(px(640), py(250)); ctx.lineTo(PX + PW, py(400)); ctx.lineTo(PX + PW, py(520)); ctx.lineTo(PX, py(520)); ctx.fill();
  ctx.fillStyle = '#3b6b3f'; ctx.fillRect(PX, py(515), PW, PH - py(515) + PY);
  ctx.fillStyle = '#2d5231'; ctx.fillRect(PX, py(560), PW, 80);
  // houses
  [[170, 300, 260, 220, '#e8d7b5', '#a8452f', 300, 190, 140, 460, [[330, 340, 70, 70], [210, 340, 70, 70]], [250, 440, 90, 80]],
   [560, 360, 180, 160, '#d9c8a3', '#7a3b2e', 650, 280, 540, 760, [[610, 400, 60, 50]], [660, 450, 55, 70]]].forEach(([x, y, w, h, wall, roof, tx, ty, lx, rx, wins, door]) => {
    ctx.fillStyle = wall; ctx.fillRect(px(x), py(y), (w / 900) * PW, (h / 620) * PH);
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(px(lx), py(y)); ctx.lineTo(px(tx), py(ty)); ctx.lineTo(px(rx), py(y)); ctx.fill();
    wins.forEach(([wx, wy, ww, wh]) => { ctx.fillStyle = '#8fc4e8'; ctx.fillRect(px(wx), py(wy), (ww / 900) * PW, (wh / 620) * PH); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(px(wx), py(wy), (ww / 900) * PW, (wh / 620) * PH); });
    ctx.fillStyle = '#5a3a24'; ctx.fillRect(px(door[0]), py(door[1]), (door[2] / 900) * PW, (door[3] / 620) * PH);
  });
  // trees
  [[80, 470], [840, 470]].forEach(([x, y]) => { ctx.fillStyle = '#4a321f'; ctx.fillRect(px(x) - 8, py(y), 16, 60); ctx.fillStyle = '#2a6a3a'; ctx.beginPath(); ctx.arc(px(x), py(y), 50, 0, 7); ctx.fill(); });
  if (dim) { ctx.fillStyle = `rgba(10,11,14,${dim})`; ctx.fillRect(PX, PY, PW, PH); }
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2; rr(ctx, PX, PY, PW, PH, 14); ctx.stroke();
}

function maskOverlay(ctx, t, m, k = 1, fill = 0.35) {
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.beginPath(); m.draw(ctx);
  ctx.fillStyle = `rgba(61,139,255,${fill})`; ctx.fill('nonzero');
  ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 40; ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.lineDashOffset = -t * 40 + 14; ctx.strokeStyle = '#111'; ctx.globalAlpha *= 0.85; ctx.stroke();
  ctx.restore();
}

function cursor(ctx, x, y, press = 0) {
  ctx.save(); ctx.translate(x, y);
  if (press > 0) { ctx.strokeStyle = BLUE_L; ctx.lineWidth = 5; ctx.globalAlpha = 1 - press; ctx.beginPath(); ctx.arc(0, 0, 16 + press * 70, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 54); ctx.lineTo(14, 42); ctx.lineTo(28, 70); ctx.lineTo(40, 64); ctx.lineTo(26, 38); ctx.lineTo(44, 36); ctx.closePath();
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

function toolbar(ctx, active) {
  // right-hand slim toolbar kept inside the photo gutter (x 18..70)
  for (let i = 0; i < 6; i++) {
    const y = PY + i * 100;
    rr(ctx, 14, y, 62, 80, 14); ctx.fillStyle = i === active ? BLUE : GR2; ctx.fill();
    ctx.strokeStyle = i === active ? BLUE_L : EDGE; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(45, y + 40); ctx.strokeStyle = i === active ? '#fff' : DIM; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 4;
    if (i === 0) { ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-12, 14); ctx.lineTo(-4, 8); ctx.lineTo(4, 18); ctx.lineTo(10, 14); ctx.lineTo(2, 4); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill(); }
    else if (i === 1) { ctx.setLineDash([6, 5]); ctx.strokeRect(-14, -14, 28, 28); }
    else if (i === 2) { ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(10, -10); ctx.stroke(); ctx.fillRect(8, -18, 10, 10); }
    else if (i === 3) { ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.stroke(); }
    else if (i === 4) { ctx.strokeRect(-14, -10, 28, 20); }
    else { ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(0, -12); ctx.lineTo(14, 10); ctx.stroke(); }
    ctx.restore();
  }
}

function pill(ctx, str, x, y, w, { fill = GR2, color = INK, size = 34, stroke = EDGE } = {}) {
  rr(ctx, x, y, w, 64, 32); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, str, x + w / 2, y + 43, { size, weight: 700, family: 'mono', color, align: 'center' });
}

function statusBar(ctx, t, msStr, label, hot) {
  rr(ctx, 90, 890, 900, 76, 18); ctx.fillStyle = '#101113'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.stroke();
  text(ctx, label, 120, 940, { size: 34, weight: 600, family: 'mono', color: hot ? BLUE_L : DIM });
  text(ctx, msStr, 960, 940, { size: 38, weight: 800, family: 'mono', color: hot ? '#7dffb0' : DIM, align: 'right' });
}

function shotHook(ctx, t, env) {
  const ph = env.phase('hook');
  const cyc = Math.floor(clamp((ph.local - 1.0) / 1.2) * 3 + (ph.local > 2.2 ? (ph.local - 2.2) * 2.5 : 0)) % 3;
  chrome(ctx, t); toolbar(ctx, 0); photo(ctx, t);
  const mv = easeInOut(clamp(ph.local / 0.9));
  const cx = lerp(760, CLICK[0], mv), cy = lerp(780, CLICK[1], mv);
  const click = ph.local > 0.95 ? clamp((ph.local - 0.95) / 0.5) : 0;
  if (click > 0) maskOverlay(ctx, t, MASKS[cyc], 1);
  cursor(ctx, cx, cy, click);
  statusBar(ctx, t, click > 0 ? '14 ms' : '-- ms', click > 0 ? `click → mask ${cyc + 1} / 3` : 'Select · SAM', click > 0);
  // hook word slam
  const k = easeOutBack(clamp(ph.local / 0.4));
  ctx.save(); ctx.translate(540, 1060); ctx.scale(k, k);
  text(ctx, '1 CLICK  →  3 MASKS', 0, 0, { size: 84, weight: 800, family: 'display', color: INK, align: 'center', baseline: 'middle' });
  ctx.restore();
}

function shotEncoder(ctx, t, env) {
  const ph = env.phase('encoder');
  chrome(ctx, t); toolbar(ctx, 0); photo(ctx, t, { dim: 0.15 });
  const p = clamp(ph.local / (ph.dur * 0.8));
  // 64x64 token grid sweeping in (drawn coarse: 16x11 visual cells)
  const n = 16, cw = PW / n, ch = PH / n;
  ctx.save(); rr(ctx, PX, PY, PW, PH, 14); ctx.clip();
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const k = clamp(p * 1.6 - (r + c) / (2 * n));
    if (k <= 0) continue;
    ctx.fillStyle = `rgba(61,139,255,${0.12 + 0.25 * Math.sin(t * 3 + r * 0.7 + c * 0.5) ** 2})`;
    ctx.globalAlpha = k;
    ctx.fillRect(PX + c * cw + 2, PY + r * ch + 2, cw - 4, ch - 4);
  }
  ctx.restore();
  // loading bar
  rr(ctx, 90, 890, 900, 76, 18); ctx.fillStyle = '#101113'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.stroke();
  rr(ctx, 100, 900, Math.max(30, 880 * p), 56, 12); ctx.fillStyle = BLUE; ctx.fill();
  text(ctx, p < 1 ? 'Image encoder · ViT' : 'embedding ready', 120, 940, { size: 34, weight: 700, family: 'mono', color: '#fff' });
  const spin = p < 1 ? '⟳' : '✓';
  text(ctx, `${counter(0, 100, p)}%`, 960, 940, { size: 36, weight: 800, family: 'mono', color: '#fff', align: 'right' });
  void spin;
  // dimension card
  const k = easeOut(clamp(env.cue('encoder', 'sixty') / 0.5));
  ctx.save(); ctx.globalAlpha = k;
  rr(ctx, 90, 1000, 900, 150, 20); ctx.fillStyle = GR2; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '1024×1024×3  →  64×64×256', 540, 1070, { size: 48, weight: 800, family: 'mono', color: INK, align: 'center' });
  text(ctx, 'runs ONCE · slow · GPU', 540, 1124, { size: 36, weight: 700, family: 'mono', color: '#ffb454', align: 'center' });
  ctx.restore();
}

function shotClick(ctx, t, env) {
  const ph = env.phase('click');
  chrome(ctx, t); toolbar(ctx, 0); photo(ctx, t, { dim: 0.05 });
  const pts = [[CLICK[0], CLICK[1], 0], [px(300), py(230), 1], [px(650), py(450), 2]];
  const sel = Math.min(2, Math.floor(ph.local / (ph.dur / 3.2)));
  const lt = ph.local - sel * (ph.dur / 3.2);
  const m = [MASKS[0], { draw: (c) => { c.moveTo(px(140), py(300)); c.lineTo(px(300), py(190)); c.lineTo(px(460), py(300)); c.closePath(); } }, MASKS.slice(2)[0] && { draw: (c) => SHAPES.houseB(c) }][sel];
  maskOverlay(ctx, t, m, easeOut(clamp(lt / 0.15)));
  cursor(ctx, pts[sel][0], pts[sel][1], clamp(lt / 0.5));
  // token diagram under the canvas
  const ms = [9, 11, 8][sel];
  statusBar(ctx, t, `${ms} ms`, `click ${sel + 1} → mask decoded`, true);
  // two-way attention strip
  const y = 1010;
  rr(ctx, 90, y, 280, 130, 18); ctx.fillStyle = GR2; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'prompt', 230, y + 56, { size: 36, weight: 800, family: 'mono', color: BLUE_L, align: 'center' });
  text(ctx, 'tokens', 230, y + 100, { size: 36, weight: 800, family: 'mono', color: BLUE_L, align: 'center' });
  rr(ctx, 710, y, 280, 130, 18); ctx.fillStyle = GR2; ctx.fill(); ctx.strokeStyle = '#6e7686'; ctx.stroke();
  text(ctx, 'image', 850, y + 56, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  text(ctx, 'embedding', 850, y + 100, { size: 36, weight: 800, family: 'mono', color: INK, align: 'center' });
  for (let i = 0; i < 2; i++) {
    const yy = y + 42 + i * 46, dir = i ? -1 : 1;
    ctx.strokeStyle = i ? '#6e7686' : BLUE_L; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 60 * dir;
    ctx.beginPath(); ctx.moveTo(390, yy); ctx.lineTo(690, yy); ctx.stroke(); ctx.setLineDash([]);
  }
  text(ctx, 'attn', 540, y + 116, { size: 34, weight: 700, family: 'mono', color: DIM, align: 'center' });
}

function shotThree(ctx, t, env) {
  const ph = env.phase('three');
  chrome(ctx, t); toolbar(ctx, 0); photo(ctx, t, { dim: 0.1 });
  const hi = Math.min(2, Math.floor(ph.local / (ph.dur / 3.4)));
  const m = MASKS[hi];
  maskOverlay(ctx, t, m, 1, 0.3);
  cursor(ctx, CLICK[0], CLICK[1], 0);
  // layers panel: three thumbnails
  MASKS.forEach((mk, i) => {
    const k = easeOutBack(clamp((ph.local - 0.2 - i * 0.25) / 0.45));
    if (k <= 0) return;
    const w = 280, x = 90 + i * 310, y = 905;
    ctx.save(); ctx.translate(x + w / 2, y + 130); ctx.scale(k, k); ctx.translate(-w / 2, -130);
    rr(ctx, 0, 0, w, 260, 20); ctx.fillStyle = i === hi ? '#262d3d' : GR2; ctx.fill();
    ctx.strokeStyle = i === hi ? BLUE : EDGE; ctx.lineWidth = i === hi ? 5 : 2; ctx.stroke();
    // thumbnail: mini scene via clip + scale
    ctx.save(); rr(ctx, 14, 14, w - 28, 130, 10); ctx.clip();
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, w, 160);
    ctx.translate(14, 14); ctx.scale((w - 28) / PW, 130 / PH); ctx.translate(-PX, -PY);
    ctx.beginPath(); mk.draw(ctx); ctx.fillStyle = BLUE_L; ctx.fill();
    ctx.restore();
    text(ctx, `${mk.name}`, 20, 190, { size: 38, weight: 800, family: 'body', color: INK });
    text(ctx, `IoU ${mk.iou.toFixed(2)}`, 20, 236, { size: 36, weight: 800, family: 'mono', color: i === 1 ? '#7dffb0' : '#ffb454' });
    ctx.restore();
  });
  text(ctx, 'predicted IoU', 990, 1210, { size: 1, color: '#0000' });
}

function shotData(ctx, t, env) {
  const ph = env.phase('data');
  chrome(ctx, t); toolbar(ctx, 0); photo(ctx, t, { dim: 0.6 });
  const p = easeOut(clamp(ph.local / (ph.dur * 0.7)));
  // mosaic of mask thumbnails flooding in
  const r = rng(9), cols = ['#3d8bff', '#ff6b8b', '#7dffb0', '#ffb454', '#b58cff'];
  ctx.save(); rr(ctx, PX, PY, PW, PH, 14); ctx.clip();
  for (let i = 0; i < 90; i++) {
    const x = PX + r() * PW, y = PY + r() * PH, w = 40 + r() * 120, h = 30 + r() * 90;
    const k = clamp(p * 1.4 - i / 90);
    if (k <= 0) continue;
    ctx.globalAlpha = 0.55 * k; ctx.fillStyle = cols[i % 5];
    ctx.beginPath(); ctx.ellipse(x, y, w / 2 * k, h / 2 * k, r() * 3, 0, 7); ctx.fill();
  }
  ctx.restore();
  text(ctx, `${(1.1 * p).toFixed(1)}B`, 540, 520, { size: 190, weight: 800, family: 'display', color: '#fff', align: 'center', stroke: '#000', strokeWidth: 14 });
  text(ctx, 'masks', 540, 600, { size: 60, weight: 700, family: 'mono', color: BLUE_L, align: 'center', stroke: '#000', strokeWidth: 10 });
  text(ctx, `${Math.round(11 * p)}M images`, 540, 760, { size: 76, weight: 800, family: 'display', color: '#ffb454', align: 'center', stroke: '#000', strokeWidth: 12 });
  const k = easeOut(clamp(env.cue('data', 'loop') / 0.4));
  ctx.save(); ctx.globalAlpha = k;
  rr(ctx, 90, 920, 900, 190, 22); ctx.fillStyle = GR2; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'SA-1B · data engine', 540, 985, { size: 42, weight: 800, family: 'mono', color: INK, align: 'center' });
  ['model', 'proposes', 'human', 'fixes'].forEach((s, i) => text(ctx, s + (i < 3 ? '  →' : ''), 150 + i * 215, 1060, { size: 36, weight: 700, family: 'mono', color: i % 2 ? '#ffb454' : BLUE_L }));
  ctx.restore();
  statusBar(ctx, t, '', 'training data', false);
}

function bars(ctx, x, y, label, vals, colors, max) {
  text(ctx, label, x, y, { size: 38, weight: 800, family: 'mono', color: INK });
  return vals;
}

function shotLoss(ctx, t, env) {
  const ph = env.phase('loss');
  chrome(ctx, t); toolbar(ctx, 3);
  rr(ctx, PX, PY, PW, 780, 18); ctx.fillStyle = '#101113'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
  // 20 : 1
  text(ctx, 'LOSS = 20 · focal + 1 · dice', PX + 450, PY + 70, { size: 46, weight: 800, family: 'mono', color: '#ffb454', align: 'center' });
  // dice panel
  const dk = easeOut(clamp(env.cue('loss', 'dice') / 0.5));
  ctx.save(); ctx.globalAlpha = Math.max(0.0, dk);
  text(ctx, 'DICE', PX + 40, PY + 160, { size: 46, weight: 800, family: 'mono', color: BLUE_L });
  const p = [0.9, 0.8, 0.2, 0.1], g = [1, 1, 0, 0];
  p.forEach((v, i) => {
    const x = PX + 70 + i * 100;
    ctx.fillStyle = '#242730'; ctx.fillRect(x, PY + 190, 70, 110);
    ctx.fillStyle = g[i] ? '#7dffb0' : '#ff6b8b'; ctx.fillRect(x, PY + 300 - 110 * v * dk, 70, 110 * v * dk);
    text(ctx, v.toFixed(1), x + 35, PY + 340, { size: 34, weight: 700, family: 'mono', color: INK, align: 'center' });
  });
  text(ctx, '1 − 2·1.7 / 4', PX + 620, PY + 235, { size: 40, weight: 700, family: 'mono', color: INK, align: 'center' });
  text(ctx, '= 0.15', PX + 620, PY + 300, { size: 64, weight: 800, family: 'mono', color: '#7dffb0', align: 'center' });
  ctx.restore();
  // focal panel
  const fk = easeOut(clamp(env.cue('loss', 'focal') / 0.5));
  const fk2 = clamp(env.cue('loss', 'thousand') / 0.8);
  ctx.save(); ctx.globalAlpha = Math.max(0, env.cue('loss', 'focal') > 0 ? fk : 0);
  text(ctx, 'FOCAL (1−pt)^2', PX + 40, PY + 440, { size: 46, weight: 800, family: 'mono', color: '#ff9bb0' });
  const rowsF = [['easy pixel pt = 0.9', 0.0011, '0.0011', '#7dffb0'], ['hard pixel pt = 0.2', 1.03, '1.03', '#ff6b8b']];
  rowsF.forEach(([lab, v, s, c], i) => {
    const y = PY + 480 + i * 110;
    text(ctx, lab, PX + 40, y + 44, { size: 32, weight: 700, family: 'mono', color: DIM });
    const w = Math.max(6, 250 * Math.min(1, v) * fk);
    ctx.fillStyle = c; rr(ctx, PX + 480, y + 8, w, 50, 10); ctx.fill();
    text(ctx, s, PX + 480 + w + 12, y + 46, { size: 38, weight: 800, family: 'mono', color: INK });
  });
  ctx.restore();
  if (fk2 > 0) {
    ctx.save(); ctx.translate(PX + 450, PY + 750); ctx.scale(easeOutBack(fk2), easeOutBack(fk2));
    text(ctx, '≈ 1000× the loss', 0, 0, { size: 62, weight: 800, family: 'display', color: '#ffb454', align: 'center', baseline: 'middle' });
    ctx.restore();
  }
  // best-mask rule
  const bk = easeOut(clamp(env.cue('loss', 'best') / 0.5));
  if (bk > 0) {
    ctx.save(); ctx.globalAlpha = bk;
    rr(ctx, PX, 1055, PW, 100, 20); ctx.fillStyle = GR2; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.stroke();
    [0, 1, 2].forEach((i) => { rr(ctx, PX + 30 + i * 100, 1075, 80, 60, 12); ctx.fillStyle = i === 1 ? BLUE : '#2a2d36'; ctx.fill(); });
    text(ctx, 'only the best learns', PX + 340, 1118, { size: 38, weight: 800, family: 'mono', color: INK });
    ctx.restore();
  }
}

function shotLock(ctx, t, env) {
  const ph = env.phase('lock');
  chrome(ctx, t); toolbar(ctx, 0); photo(ctx, t);
  // rapid-fire clicks with ms counter
  const n = Math.floor(ph.local * 4.5);
  const spots = [[CLICK[0], CLICK[1], 0], [px(300), py(230), 1], [px(650), py(450), 2], [px(120), py(120), 3], [px(780), py(150), 4]];
  for (let i = Math.max(0, n - 2); i <= Math.min(n, 12); i++) {
    const s = spots[i % 5];
    ctx.save(); ctx.beginPath(); ctx.arc(s[0], s[1], 22, 0, 7); ctx.fillStyle = BLUE; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
  }
  maskOverlay(ctx, t, MASKS[n % 3], 1, 0.28);
  const s = spots[n % 5]; cursor(ctx, s[0], s[1], (ph.local * 4.5) % 1);
  statusBar(ctx, t, `${8 + (n * 3) % 6} ms`, `click ${n + 1}`, true);
  const a = easeOut(clamp(env.cue('lock', 'once') / 0.5 + 0.2));
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 20);
  text(ctx, 'Encode once.', 540, 1060, { size: 92, weight: 800, family: 'display', color: INK, align: 'center' });
  if (env.cue('lock', 'forever') > -0.3) text(ctx, 'Click forever.', 540, 1150, { size: 92, weight: 800, family: 'display', color: BLUE_L, align: 'center', alpha: clamp(env.cue('lock', 'forever') / 0.4 + 0.3) });
  ctx.restore();
}

const SHOTS = { hook: shotHook, encoder: shotEncoder, click: shotClick, three: shotThree, data: shotData, loss: shotLoss, lock: shotLock };

export default defineVideo({
  id: 93,
  backdrop: false,
  draw(ctx, t, env) { (SHOTS[env.key] || shotLock)(ctx, t, env); },
});
