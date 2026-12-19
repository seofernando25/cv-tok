// Q109 · "You Only Look Once" — format: security-sweep.
// A dark control room dominated by a single circular radar scope (green phosphor CRT). The scope
// is divided into a 7x7 grid. A sweep line rotates; when it passes a target, a blip ignites and
// resolves into a bounding box with a class label and confidence score — all in one pass. The old
// method (sequential region-by-region camera) appears as a slow inset with a bleeding clock.
// The math beat zooms one cell to reveal its 30 outputs (2 boxes x 5 + 20 classes = 7x7x30).
// NMS suppresses a duplicate box. All timings key off env phases and cues; deterministic via rng.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rng,
  rr, text, vignette, grain, glow, withAlpha, mix,
} from '../lib/kit.js';

const TAU = Math.PI * 2;

// ── palette: green phosphor CRT + red alerts ──
const PHOS = '#3DFFA2';
const PHOS_D = '#0B3D2E';
const PHOS_M = '#1A6E4E';
const PHOS_L = '#7CFFC8';
const RED = '#FF4D6A';
const RED_D = '#7E2A33';
const AMBER = '#FFC23D';
const CREAM = '#E8F0E8';
const DIM = '#4A7A5E';
const BG = '#030806';

// ── radar geometry ──
const CX = 540;
const CY = 620;
const RAD = 400;
const GRID = 7; // 7x7 grid
const CELL = (RAD * 2) / GRID;

// grid cell center in screen coords
function cellCenter(gx, gy) {
  return {
    x: CX - RAD + (gx + 0.5) * CELL,
    y: CY - RAD + (gy + 0.5) * CELL,
  };
}

// ── targets (deterministic positions on the grid) ──
// Each target: grid cell, class name, size (w,h in px), confidence
const TARGETS = [
  { gx: 2, gy: 2, cls: 'car', w: 120, h: 70, conf: 0.92, id: 0 },
  { gx: 5, gy: 1, cls: 'person', w: 50, h: 110, conf: 0.87, id: 1 },
  { gx: 4, gy: 5, cls: 'dog', w: 80, h: 55, conf: 0.78, id: 2 },
  { gx: 1, gy: 4, cls: 'car', w: 100, h: 60, conf: 0.91, id: 3 },
  { gx: 1, gy: 4, cls: 'person', w: 40, h: 90, conf: 0.64, id: 4 }, // crowded with id 3
  { gx: 6, gy: 3, cls: 'bird', w: 45, h: 40, conf: 0.55, id: 5 },   // small object
];

// duplicate box for NMS demo (same target as id 0, slightly offset, lower conf)
const NMS_DUP = { gx: 2, gy: 2, cls: 'car', w: 130, h: 80, conf: 0.71, id: 6, offset: [15, 10] };

// ── deterministic props ──
const R = rng(109);
const SCANLINES = Array.from({ length: 80 }, (_, i) => ({ y: i / 80, a: 0.02 + R() * 0.03 }));
const NOISE = Array.from({ length: 120 }, () => ({ x: R(), y: R(), a: R() }));
const STARS = Array.from({ length: 30 }, () => ({ x: R(), y: R(), s: 1 + R() * 2, ph: R() * TAU }));

// ── sweep angle: rotates continuously, speed varies by beat ──
function sweepAngle(t, env) {
  let speed = 0.8; // rad/s baseline
  if (env.is('hook')) speed = 1.2;
  else if (env.is('old') || env.is('old2')) speed = 0.3; // slow during old-method contrast
  else if (env.reached('yolo')) speed = 2.5; // fast after YOLO reveal
  if (env.reached('lock')) speed = 1.5;
  // integrate: use t directly with a phase offset
  return -Math.PI / 2 + t * speed;
}

// ── has the sweep passed a target's angle? ──
function sweepPassed(target, t, env) {
  const c = cellCenter(target.gx, target.gy);
  const ang = Math.atan2(c.y - CY, c.x - CX);
  const sweep = sweepAngle(t, env);
  // normalize both to [0, TAU)
  const a = ((ang % TAU) + TAU) % TAU;
  const s = ((sweep % TAU) + TAU) % TAU;
  // check if sweep has passed this angle in the current rotation
  // (simple: compare against total rotations)
  const rotations = Math.floor((sweep + Math.PI / 2) / TAU);
  const targetRot = Math.floor((a + Math.PI / 2) / TAU);
  if (rotations > targetRot) return true;
  if (rotations === targetRot && s >= a) return true;
  return false;
}

// ── beat-driven state ──
function radarState(env, t) {
  const L = (k) => env.phase(k).local;
  // grid visibility
  let gridP = 0;
  if (env.reached('grid')) gridP = easeOut(clamp(L('grid') / 1.0));
  // voc labels
  const vocP = env.reached('voc') ? easeOut(clamp(L('voc') / 0.6)) : 0;
  // math zoom
  let mathP = 0;
  if (env.is('math')) mathP = easeInOut(clamp(L('math') / 0.8));
  else if (env.reached('scores')) mathP = 1 - easeInOut(clamp(L('scores') / 0.6));
  // which targets have been detected (sweep passed + past the sweep beat)
  const detecting = env.reached('sweep') || env.reached('math') || env.reached('scores');
  // nms state
  let nmsP = 0;
  if (env.is('nms')) nmsP = easeInOut(clamp(L('nms') / 1.0));
  else if (env.reached('tradeoff')) nmsP = 1;
  // tradeoff highlights
  const tradeP = env.reached('tradeoff') ? easeOut(clamp(L('tradeoff') / 0.6)) : 0;
  // old method inset
  let oldP = 0;
  if (env.is('old') || env.is('old2')) oldP = easeOut(clamp(L(env.is('old') ? 'old' : 'old2') / 0.5));
  else if (env.reached('yolo')) oldP = 1 - easeOut(clamp(L('yolo') / 0.5));
  // yolo slam
  const yoloP = env.is('yolo') ? easeOutBack(clamp(L('yolo') / 0.5)) : (env.reached('yolo') ? 1 : 0);
  // version tags
  const verP = env.reached('later') ? easeOut(clamp(L('later') / 0.6)) : 0;
  return { gridP, vocP, mathP, detecting, nmsP, tradeP, oldP, yoloP, verP };
}

// ── background: dark control room ──
function drawRoom(ctx, t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  // subtle green ambient glow from the scope
  const rg = ctx.createRadialGradient(CX, CY, 100, CX, CY, 700);
  rg.addColorStop(0, 'rgba(61,255,162,0.04)');
  rg.addColorStop(1, 'rgba(61,255,162,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  // faint stars/noise in the void
  for (const s of STARS) {
    ctx.fillStyle = `rgba(61,255,162,${0.03 + 0.02 * Math.sin(t * 2 + s.ph)})`;
    ctx.fillRect(s.x * W, s.y * H, s.s, s.s);
  }
}

// ── top HUD bar ──
function drawTopHUD(ctx, t, env, st) {
  const y = 140;
  ctx.fillStyle = 'rgba(3,8,6,0.9)';
  ctx.fillRect(40, y - 30, W - 80, 56);
  ctx.strokeStyle = withAlpha(PHOS_M, 0.4);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(40, y - 30, W - 80, 56);
  // left: sector info
  text(ctx, 'SECTOR 7G', 60, y + 8, { size: 28, weight: 700, family: 'mono', color: PHOS, letterSpacing: 3 });
  const mode = env.reached('yolo') ? 'ONE-PASS' : 'SEQUENTIAL';
  const modeCol = env.reached('yolo') ? PHOS : RED;
  text(ctx, mode, 300, y + 8, { size: 28, weight: 700, family: 'mono', color: modeCol, letterSpacing: 3 });
  // right: clock
  const secs = Math.floor(t);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, W - 60, y + 8, { size: 32, weight: 700, family: 'mono', color: PHOS_L, align: 'right', letterSpacing: 2 });
  // REC dot
  const blink = Math.sin(t * 4) > 0 ? 1 : 0.3;
  ctx.beginPath();
  ctx.arc(W - 200, y - 2, 8, 0, TAU);
  ctx.fillStyle = withAlpha(RED, blink);
  ctx.fill();
  text(ctx, 'REC', W - 185, y + 8, { size: 24, weight: 700, family: 'mono', color: RED, letterSpacing: 2 });
}

// ── the radar scope ──
function drawScope(ctx, t, env, st) {
  // outer glow ring
  ctx.save();
  ctx.shadowColor = PHOS;
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.arc(CX, CY, RAD + 8, 0, TAU);
  ctx.strokeStyle = withAlpha(PHOS, 0.3);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // scope face
  const sg = ctx.createRadialGradient(CX, CY, 20, CX, CY, RAD);
  sg.addColorStop(0, '#061A10');
  sg.addColorStop(0.7, '#04120A');
  sg.addColorStop(1, '#020A06');
  ctx.beginPath();
  ctx.arc(CX, CY, RAD, 0, TAU);
  ctx.fillStyle = sg;
  ctx.fill();

  // clip to circle for inner elements
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, RAD, 0, TAU);
  ctx.clip();

  // scanlines
  for (const sl of SCANLINES) {
    ctx.fillStyle = `rgba(61,255,162,${sl.a})`;
    ctx.fillRect(CX - RAD, CY - RAD + sl.y * RAD * 2, RAD * 2, 2);
  }

  // range rings
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.arc(CX, CY, (RAD / 4) * r, 0, TAU);
    ctx.strokeStyle = withAlpha(PHOS_M, 0.25);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // cross hairs
  ctx.strokeStyle = withAlpha(PHOS_M, 0.2);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(CX - RAD, CY); ctx.lineTo(CX + RAD, CY);
  ctx.moveTo(CX, CY - RAD); ctx.lineTo(CX, CY + RAD);
  ctx.stroke();

  // 7x7 grid
  if (st.gridP > 0) {
    ctx.save();
    ctx.globalAlpha = st.gridP;
    ctx.strokeStyle = withAlpha(PHOS, 0.35);
    ctx.lineWidth = 2;
    for (let i = 0; i <= GRID; i++) {
      const gx = CX - RAD + i * CELL;
      const gy = CY - RAD + i * CELL;
      // vertical line (clipped to circle)
      ctx.beginPath();
      ctx.moveTo(gx, CY - RAD);
      ctx.lineTo(gx, CY + RAD);
      ctx.stroke();
      // horizontal line
      ctx.beginPath();
      ctx.moveTo(CX - RAD, gy);
      ctx.lineTo(CX + RAD, gy);
      ctx.stroke();
    }
    // cell coordinate labels (corners)
    ctx.globalAlpha = st.gridP * 0.6;
    for (let gx = 0; gx < GRID; gx++) {
      for (let gy = 0; gy < GRID; gy++) {
        if ((gx + gy) % 2 !== 0) continue;
        const c = cellCenter(gx, gy);
        text(ctx, `${gx},${gy}`, c.x - CELL / 2 + 8, c.y - CELL / 2 + 22, {
          size: 18, weight: 600, family: 'mono', color: withAlpha(PHOS, 0.4),
        });
      }
    }
    ctx.restore();
  }

  // sweep line with trail
  const sa = sweepAngle(t, env);
  const trailLen = 0.6; // radians of trail
  // trail gradient
  for (let i = 0; i < 20; i++) {
    const a0 = sa - trailLen * (i / 20);
    const a1 = sa - trailLen * ((i + 1) / 20);
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, RAD, a1, a0);
    ctx.closePath();
    ctx.fillStyle = withAlpha(PHOS, 0.08 * (1 - i / 20));
    ctx.fill();
  }
  // bright leading edge
  ctx.save();
  ctx.shadowColor = PHOS;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.moveTo(CX, CY);
  ctx.lineTo(CX + Math.cos(sa) * RAD, CY + Math.sin(sa) * RAD);
  ctx.strokeStyle = PHOS_L;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // center hub
  ctx.beginPath();
  ctx.arc(CX, CY, 12, 0, TAU);
  ctx.fillStyle = PHOS;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 6, 0, TAU);
  ctx.fillStyle = BG;
  ctx.fill();

  ctx.restore(); // unclip

  // scope bezel
  ctx.beginPath();
  ctx.arc(CX, CY, RAD, 0, TAU);
  ctx.strokeStyle = withAlpha(PHOS, 0.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, RAD + 12, 0, TAU);
  ctx.strokeStyle = withAlpha(PHOS_M, 0.3);
  ctx.lineWidth = 8;
  ctx.stroke();

  // corner brackets (viewfinder style)
  const br = RAD + 30;
  const bl = 60;
  ctx.strokeStyle = withAlpha(PHOS, 0.6);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  // top-left
  ctx.beginPath();
  ctx.moveTo(CX - br, CY - br + bl); ctx.lineTo(CX - br, CY - br); ctx.lineTo(CX - br + bl, CY - br);
  ctx.stroke();
  // top-right
  ctx.beginPath();
  ctx.moveTo(CX + br - bl, CY - br); ctx.lineTo(CX + br, CY - br); ctx.lineTo(CX + br, CY - br + bl);
  ctx.stroke();
  // bottom-left
  ctx.beginPath();
  ctx.moveTo(CX - br, CY + br - bl); ctx.lineTo(CX - br, CY + br); ctx.lineTo(CX - br + bl, CY + br);
  ctx.stroke();
  // bottom-right
  ctx.beginPath();
  ctx.moveTo(CX + br - bl, CY + br); ctx.lineTo(CX + br, CY + br); ctx.lineTo(CX + br, CY + br - bl);
  ctx.stroke();

  // bearing labels around the bezel
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const lx = CX + Math.cos(a) * (RAD + 28);
    const ly = CY + Math.sin(a) * (RAD + 28);
    text(ctx, String(i * 30).padStart(3, '0'), lx, ly + 8, {
      size: 20, weight: 600, family: 'mono', color: withAlpha(PHOS, 0.5), align: 'center',
    });
  }
  ctx.restore();
}

// ── targets: blips and bounding boxes ──
function drawTargets(ctx, t, env, st) {
  const sweep = sweepAngle(t, env);

  for (const tgt of TARGETS) {
    const c = cellCenter(tgt.gx, tgt.gy);
    const ang = Math.atan2(c.y - CY, c.x - CX);
    // has the sweep passed this target?
    const a = ((ang % TAU) + TAU) % TAU;
    const s = ((sweep % TAU) + TAU) % TAU;
    const passed = st.detecting && (s >= a || Math.floor((sweep + Math.PI / 2) / TAU) > Math.floor((a + Math.PI / 2) / TAU));
    // also detect during math/scores beats for the math demo cell
    const mathCell = st.mathP > 0 && tgt.id === 0;

    if (!passed && !mathCell) {
      // show as faint unknown contact
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, TAU);
      ctx.fillStyle = withAlpha(PHOS_M, 0.3);
      ctx.fill();
      continue;
    }

    // blip ignition
    const sinceSweep = passed ? clamp((s - a) / 0.5) : 1;
    const blipR = 8 + 12 * (1 - sinceSweep);
    ctx.save();
    glow(ctx, PHOS, 20, () => {
      ctx.beginPath();
      ctx.arc(c.x, c.y, blipR, 0, TAU);
      ctx.fillStyle = withAlpha(PHOS_L, 0.9);
      ctx.fill();
    });
    ctx.restore();

    // bounding box (resolves after blip)
    const boxP = passed ? easeOutBack(clamp((s - a - 0.2) / 0.4)) : (mathCell ? st.mathP : 0);
    if (boxP <= 0) continue;

    // NMS: suppress the duplicate
    let boxAlpha = 1;
    let boxCol = PHOS;
    if (tgt.id === 4 && st.nmsP > 0) {
      // this is the crowded duplicate — gets suppressed
      boxAlpha = 1 - st.nmsP;
      boxCol = RED;
    }
    if (boxAlpha <= 0.01) continue;

    const bw = tgt.w * boxP;
    const bh = tgt.h * boxP;
    ctx.save();
    ctx.globalAlpha = boxAlpha;
    // corner brackets
    const bl = 20; // bracket length
    ctx.strokeStyle = boxCol;
    ctx.lineWidth = 4;
    ctx.shadowColor = boxCol;
    ctx.shadowBlur = 12;
    const x0 = c.x - bw / 2;
    const y0 = c.y - bh / 2;
    const x1 = c.x + bw / 2;
    const y1 = c.y + bh / 2;
    // top-left
    ctx.beginPath();
    ctx.moveTo(x0, y0 + bl); ctx.lineTo(x0, y0); ctx.lineTo(x0 + bl, y0);
    ctx.stroke();
    // top-right
    ctx.beginPath();
    ctx.moveTo(x1 - bl, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + bl);
    ctx.stroke();
    // bottom-left
    ctx.beginPath();
    ctx.moveTo(x0, y1 - bl); ctx.lineTo(x0, y1); ctx.lineTo(x0 + bl, y1);
    ctx.stroke();
    // bottom-right
    ctx.beginPath();
    ctx.moveTo(x1 - bl, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - bl);
    ctx.stroke();
    ctx.restore();

    // label above box
    if (boxP > 0.8 && boxAlpha > 0.5) {
      const label = `${tgt.cls} ${(tgt.conf * 100).toFixed(0)}%`;
      const lw = label.length * 16 + 20;
      ctx.save();
      ctx.globalAlpha = boxAlpha;
      rr(ctx, c.x - lw / 2, y0 - 36, lw, 30, 6);
      ctx.fillStyle = withAlpha(BG, 0.9);
      ctx.fill();
      ctx.strokeStyle = withAlpha(boxCol, 0.6);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, label, c.x, y0 - 14, {
        size: 22, weight: 700, family: 'mono', color: boxCol, align: 'center', letterSpacing: 1,
      });
      ctx.restore();
    }

    // tradeoff: highlight small/crowded objects
    if (st.tradeP > 0 && (tgt.id === 4 || tgt.id === 5)) {
      ctx.save();
      ctx.globalAlpha = st.tradeP * (0.6 + 0.4 * Math.sin(t * 6));
      ctx.strokeStyle = RED;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(bw, bh) / 2 + 20, 0, TAU);
      ctx.stroke();
      ctx.restore();
      text(ctx, 'HARD', c.x, c.y + bh / 2 + 40, {
        size: 24, weight: 800, family: 'mono', color: RED, align: 'center', alpha: st.tradeP, letterSpacing: 2,
      });
    }
  }

  // NMS duplicate box (appears during nms beat)
  if (env.reached('nms') || env.reached('sweep')) {
    const c = cellCenter(NMS_DUP.gx, NMS_DUP.gy);
    const ox = NMS_DUP.offset[0];
    const oy = NMS_DUP.offset[1];
    let dupA = 0;
    if (env.is('nms')) dupA = easeOut(clamp(env.phase('nms').local / 0.4));
    else if (env.reached('tradeoff')) dupA = 0; // already suppressed
    else if (env.reached('nms')) dupA = 1 - st.nmsP;
    if (dupA > 0.01) {
      const bw = NMS_DUP.w;
      const bh = NMS_DUP.h;
      ctx.save();
      ctx.globalAlpha = dupA * 0.8;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(c.x - bw / 2 + ox, c.y - bh / 2 + oy, bw, bh);
      ctx.restore();
      if (dupA > 0.5) {
        text(ctx, `dup ${(NMS_DUP.conf * 100).toFixed(0)}%`, c.x + ox, c.y - bh / 2 + oy - 12, {
          size: 22, weight: 700, family: 'mono', color: AMBER, align: 'center', alpha: dupA,
        });
      }
      // suppression X
      if (st.nmsP > 0.3) {
        const xp = clamp((st.nmsP - 0.3) / 0.4);
        ctx.save();
        ctx.globalAlpha = xp;
        ctx.strokeStyle = RED;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        const xs = c.x + ox;
        const ys = c.y + oy;
        const r = 30 * xp;
        ctx.beginPath();
        ctx.moveTo(xs - r, ys - r); ctx.lineTo(xs + r, ys + r);
        ctx.moveTo(xs + r, ys - r); ctx.lineTo(xs - r, ys + r);
        ctx.stroke();
        ctx.restore();
        text(ctx, 'SUPPRESSED', c.x + ox, c.y + oy + 60, {
          size: 26, weight: 800, family: 'mono', color: RED, align: 'center', alpha: xp, letterSpacing: 2,
        });
      }
    }
  }
}

// ── math beat: zoom one cell to show 30 outputs ──
function drawMathZoom(ctx, t, env, st) {
  if (st.mathP <= 0.01) return;
  const zoom = st.mathP;

  // darken everything except the zoom panel
  ctx.save();
  ctx.globalAlpha = zoom * 0.85;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // zoom panel
  const pw = 760;
  const ph = 640;
  const px = (W - pw) / 2;
  const py = 300;
  ctx.save();
  ctx.globalAlpha = zoom;
  // panel bg
  rr(ctx, px, py, pw, ph, 16);
  ctx.fillStyle = 'rgba(4,18,10,0.98)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PHOS, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();

  // title
  text(ctx, 'CELL (2,2) · 30 OUTPUTS', px + 28, py + 48, {
    size: 32, weight: 800, family: 'mono', color: PHOS, letterSpacing: 3,
  });
  ctx.fillStyle = withAlpha(PHOS_M, 0.4);
  ctx.fillRect(px + 28, py + 64, pw - 56, 2);

  // box 1: 5 values
  const bx = px + 28;
  const by = py + 100;
  text(ctx, 'BOX 1', bx, by + 22, { size: 26, weight: 700, family: 'mono', color: AMBER, letterSpacing: 2 });
  const vals1 = ['x', 'y', 'w', 'h', 'conf'];
  vals1.forEach((v, i) => {
    const vx = bx + i * 140;
    rr(ctx, vx, by + 40, 120, 60, 8);
    ctx.fillStyle = withAlpha(AMBER, 0.12);
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.4);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, v, vx + 60, by + 82, { size: 30, weight: 700, family: 'mono', color: AMBER, align: 'center' });
  });

  // box 2: 5 values
  const by2 = by + 140;
  text(ctx, 'BOX 2', bx, by2 + 22, { size: 26, weight: 700, family: 'mono', color: AMBER, letterSpacing: 2 });
  vals1.forEach((v, i) => {
    const vx = bx + i * 140;
    rr(ctx, vx, by2 + 40, 120, 60, 8);
    ctx.fillStyle = withAlpha(AMBER, 0.12);
    ctx.fill();
    ctx.strokeStyle = withAlpha(AMBER, 0.4);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, v, vx + 60, by2 + 82, { size: 30, weight: 700, family: 'mono', color: AMBER, align: 'center' });
  });

  // classes: 20 values (grid of small tiles, 10 per row)
  const cy2 = by2 + 140;
  text(ctx, 'CLASSES (20)', bx, cy2 + 22, { size: 26, weight: 700, family: 'mono', color: PHOS, letterSpacing: 2 });
  for (let i = 0; i < 20; i++) {
    const gx = bx + (i % 10) * 72;
    const gy = cy2 + 40 + Math.floor(i / 10) * 56;
    rr(ctx, gx, gy, 60, 44, 6);
    ctx.fillStyle = withAlpha(PHOS, 0.1);
    ctx.fill();
    ctx.strokeStyle = withAlpha(PHOS, 0.3);
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, String(i), gx + 30, gy + 31, { size: 22, weight: 600, family: 'mono', color: withAlpha(PHOS, 0.6), align: 'center' });
  }

  // formula at bottom — below the class tiles
  const formulaY = py + ph - 30;
  ctx.fillStyle = withAlpha(PHOS_M, 0.3);
  ctx.fillRect(px + 28, formulaY - 50, pw - 56, 2);
  text(ctx, '2 x 5 + 20 = 30  →  7 x 7 x 30', px + pw / 2, formulaY, {
    size: 40, weight: 800, family: 'mono', color: PHOS_L, align: 'center', letterSpacing: 2,
  });
  ctx.restore();
}

// ── VOC labels (S=7, B=2, C=20) ──
function drawVocLabels(ctx, t, env, st) {
  // hide during math zoom, later, and lock
  if (st.mathP > 0.1 || env.reached('later') || env.is('lock')) return;
  if (st.vocP <= 0.01) return;
  const y = 1080;
  const items = [
    { label: 'S = 7', sub: 'grid', col: PHOS },
    { label: 'B = 2', sub: 'boxes/cell', col: AMBER },
    { label: 'C = 20', sub: 'classes', col: PHOS_L },
  ];
  const totalW = 800;
  const itemW = totalW / 3;
  items.forEach((it, i) => {
    const x = (W - totalW) / 2 + i * itemW + itemW / 2;
    ctx.save();
    ctx.globalAlpha = st.vocP;
    text(ctx, it.label, x, y, { size: 48, weight: 800, family: 'mono', color: it.col, align: 'center', letterSpacing: 2 });
    text(ctx, it.sub, x, y + 36, { size: 24, weight: 600, family: 'mono', color: DIM, align: 'center', letterSpacing: 1 });
    ctx.restore();
  });
}

// ── old method inset (sequential region scanning) ──
function drawOldMethod(ctx, t, env, st) {
  if (st.oldP <= 0.01) return;
  const pw = 380;
  const ph = 280;
  const px = W - pw - 50;
  const py = 220;
  ctx.save();
  ctx.globalAlpha = st.oldP;
  // panel
  rr(ctx, px, py, pw, ph, 12);
  ctx.fillStyle = 'rgba(20,6,8,0.95)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(RED, 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();
  // title
  text(ctx, 'OLD METHOD', px + 16, py + 32, { size: 24, weight: 800, family: 'mono', color: RED, letterSpacing: 2 });
  text(ctx, 'region-by-region', px + 16, py + 58, { size: 20, weight: 600, family: 'mono', color: DIM });

  // mini grid with a moving reticle
  const gx0 = px + 20;
  const gy0 = py + 80;
  const gw = pw - 40;
  const gh = 140;
  const cols = 5;
  const rows = 3;
  ctx.strokeStyle = withAlpha(RED_D, 0.5);
  ctx.lineWidth = 1;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo(gx0 + (i / cols) * gw, gy0);
    ctx.lineTo(gx0 + (i / cols) * gw, gy0 + gh);
    ctx.stroke();
  }
  for (let i = 0; i <= rows; i++) {
    ctx.beginPath();
    ctx.moveTo(gx0, gy0 + (i / rows) * gh);
    ctx.lineTo(gx0 + gw, gy0 + (i / rows) * gh);
    ctx.stroke();
  }
  // reticle jumps cell to cell slowly
  const cellIdx = Math.floor(t * 1.5) % (cols * rows);
  const rc = cellIdx % cols;
  const rr2 = Math.floor(cellIdx / cols);
  const rx = gx0 + (rc + 0.5) * (gw / cols);
  const ry = gy0 + (rr2 + 0.5) * (gh / rows);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 3;
  ctx.strokeRect(rx - gw / cols / 2 + 4, ry - gh / rows / 2 + 4, gw / cols - 8, gh / rows - 8);
  // crosshair
  ctx.beginPath();
  ctx.moveTo(rx - 15, ry); ctx.lineTo(rx + 15, ry);
  ctx.moveTo(rx, ry - 15); ctx.lineTo(rx, ry + 15);
  ctx.stroke();

  // counter
  const count = Math.floor(t * 1.5);
  text(ctx, `regions scanned: ${count}`, px + 16, py + ph - 16, {
    size: 22, weight: 700, family: 'mono', color: RED, letterSpacing: 1,
  });
  ctx.restore();
}

// ── YOLO slam ──
function drawYoloSlam(ctx, t, env, st) {
  if (st.yoloP <= 0.01) return;
  const fade = env.reached('grid') ? 1 - clamp(env.phase('grid').local / 0.5) : 1;
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = st.yoloP * fade;
  ctx.translate(CX, CY);
  const sc = lerp(2.5, 1, st.yoloP);
  ctx.scale(sc, sc);
  glow(ctx, PHOS, 40, () => {
    text(ctx, 'YOLO', 0, 0, { size: 160, weight: 800, family: 'display', color: PHOS_L, align: 'center', baseline: 'middle', letterSpacing: 8 });
  });
  text(ctx, 'v1 · 2016', 0, 100, { size: 36, weight: 700, family: 'mono', color: PHOS, align: 'center', letterSpacing: 4 });
  ctx.restore();
}

// ── version tags (later beat) ──
function drawVersions(ctx, t, env, st) {
  if (st.verP <= 0.01 || env.is('lock')) return;
  const y = 1080;
  const versions = ['v1 · 2016', 'v2 · 2017', 'v3 · 2018', 'v4 · 2020', 'v5 · 2020', 'v8 · 2023'];
  const totalW = 900;
  const itemW = totalW / versions.length;
  versions.forEach((v, i) => {
    const x = (W - totalW) / 2 + i * itemW + itemW / 2;
    const active = i === 0;
    ctx.save();
    ctx.globalAlpha = st.verP * (active ? 1 : 0.4);
    text(ctx, v, x, y, {
      size: 28, weight: active ? 800 : 600, family: 'mono',
      color: active ? PHOS_L : DIM, align: 'center', letterSpacing: 1,
    });
    ctx.restore();
  });
  text(ctx, 'the one-pass idea stays', W / 2, y + 44, {
    size: 28, weight: 600, family: 'mono', color: PHOS, align: 'center', alpha: st.verP, letterSpacing: 2,
  });
}

// ── bottom HUD: detection count + confidence ──
function drawBottomHUD(ctx, t, env, st) {
  const y = 1160;
  // detection count
  let detected = 0;
  if (st.detecting) {
    const sweep = sweepAngle(t, env);
    for (const tgt of TARGETS) {
      const c = cellCenter(tgt.gx, tgt.gy);
      const ang = Math.atan2(c.y - CY, c.x - CX);
      const a = ((ang % TAU) + TAU) % TAU;
      const s = ((sweep % TAU) + TAU) % TAU;
      if (s >= a || Math.floor((sweep + Math.PI / 2) / TAU) > Math.floor((a + Math.PI / 2) / TAU)) detected++;
    }
  }
  // hide during math zoom, voc-only beats, and lock
  const hide = st.mathP > 0.1 || env.is('math') || env.is('voc') || env.is('lock') || env.is('grid');
  if (hide) return;
  ctx.save();
  ctx.globalAlpha = st.detecting ? 1 : 0.3;
  text(ctx, `CONTACTS: ${detected}`, 60, y, { size: 30, weight: 700, family: 'mono', color: PHOS, letterSpacing: 2 });
  ctx.restore();

  // confidence meter (right side)
  if (st.detecting) {
    const mx = W - 300;
    const my = y - 20;
    text(ctx, 'CONF', mx, y, { size: 24, weight: 700, family: 'mono', color: DIM, letterSpacing: 2 });
    rr(ctx, mx + 80, my, 180, 24, 6);
    ctx.fillStyle = withAlpha(PHOS_D, 0.5);
    ctx.fill();
    const level = 0.5 + 0.3 * Math.sin(t * 2);
    rr(ctx, mx + 80, my, 180 * level, 24, 6);
    ctx.fillStyle = withAlpha(PHOS, 0.7);
    ctx.fill();
  }
}

// ── lock overlay ──
function drawLock(ctx, t, env) {
  if (!env.is('lock')) return;
  const lp = easeOut(clamp(env.phase('lock').local / 0.8));
  ctx.save();
  ctx.globalAlpha = lp;
  rr(ctx, 80, 860, 920, 140, 20);
  ctx.fillStyle = 'rgba(3,8,6,0.95)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PHOS, 0.6);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'ONE PASS. WHOLE IMAGE.', W / 2, 920, {
    size: 44, weight: 800, family: 'display', color: PHOS_L, align: 'center', letterSpacing: 2,
  });
  text(ctx, 'boxes and classes together. that is YOLO.', W / 2, 975, {
    size: 34, weight: 700, family: 'display', color: PHOS, align: 'center',
  });
  ctx.restore();
}

// ── main draw ──
export default defineVideo({
  id: 109,
  backdrop: false,
  draw(ctx, t, env) {
    const st = radarState(env, t);
    drawRoom(ctx, t);
    drawTopHUD(ctx, t, env, st);
    drawScope(ctx, t, env, st);
    drawTargets(ctx, t, env, st);
    drawMathZoom(ctx, t, env, st);
    drawVocLabels(ctx, t, env, st);
    drawOldMethod(ctx, t, env, st);
    drawYoloSlam(ctx, t, env, st);
    drawVersions(ctx, t, env, st);
    drawBottomHUD(ctx, t, env, st);
    drawLock(ctx, t, env);
    vignette(ctx, 0.55);
    grain(ctx, t, 0.04);
  },
});
