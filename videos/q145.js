// Q145 · "Warp, Compare, Mask" — photometric-loss.
// A night animation light table with two registration cels. The footage is procedural,
// so the photometric error, the occlusion test (something in front covers the match),
// the boundary mask and the edge-aware smoothness springs are all really computed.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack,
  text, rr, withAlpha, mix, vignette, grain, bigType,
} from '../lib/kit.js';

const TAU = Math.PI * 2;
const MONO = "'JetBrains Mono', Menlo, Consolas, monospace";
const DISP = "'Bricolage Grotesque', 'Inter', system-ui, sans-serif";

const AMBER = '#FFC23D';
const CYAN = '#4FE0E8';
const RED = '#FF4D6A';
const GREEN = '#3DFFA2';
const MAG = '#FF4FD8';
const CHALK = '#E8F1EE';
const DIM = '#8A93A6';

// ── cel geometry ──
const CW = 952, CH = 340;
const CEL1 = { x: 64, y: 280 };
const CEL0 = { x: 64, y: 660 };

// ── procedural footage (cel-local coords) ──
const SHAPES = {
  ball:  { f0: [300, 190], motion: [152, 0],   flow: [152, 0],   color: [255, 90, 60],  rank: 1 },
  crate: { f0: [620, 210], motion: [0, -130],  flow: [0, -104],  color: [60, 108, 255], rank: 2 }, // predicted flow is wrong on purpose
  tri:   { f0: [880, 100], motion: [130, 0],   flow: [130, 0],   color: [61, 255, 162], rank: 3 },
  pole:  { f0: [440, 170], motion: [0, 0],     flow: [0, 0],     color: [46, 50, 56],   rank: 0 },
};
const POLE = { x0: 380, x1: 500 };
const GROUND_Y = 245;

const skyCol = (y) => {
  const t = clamp(y / GROUND_Y);
  return [lerp(24, 46, t), lerp(38, 66, t), lerp(54, 88, t)];
};
const GROUND_COL = [58, 50, 44];

function shapePos(name, frame) {
  const s = SHAPES[name];
  return [s.f0[0] + s.motion[0] * frame, s.f0[1] + s.motion[1] * frame];
}

function shapeAt(frame, x, y) {
  if (x >= POLE.x0 && x <= POLE.x1) return 'pole';
  const [bx, by] = shapePos('ball', frame);
  if (Math.hypot(x - bx, y - by) <= 34) return 'ball';
  const [cx, cy] = shapePos('crate', frame);
  if (Math.abs(x - cx) <= 38 && Math.abs(y - cy) <= 38) return 'crate';
  const [tx, ty] = shapePos('tri', frame);
  if (Math.hypot(x - tx, y - ty) <= 40) return 'tri';
  if (y > GROUND_Y) return 'ground';
  return 'sky';
}

function colorAt(frame, x, y) {
  const s = shapeAt(frame, x, y);
  if (s === 'sky') return skyCol(y);
  if (s === 'ground') return GROUND_COL;
  return SHAPES[s].color;
}

const RANK = { pole: 0, ball: 1, crate: 2, tri: 3, ground: 4, sky: 5 };
const cdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 441.7;

function flowAt(x, y) {
  const s = shapeAt(0, x, y);
  return SHAPES[s] ? SHAPES[s].flow : [0, 0];
}

// ── precompute the cell grid: validity, error, robust penalty ──
const COLS = 24, ROWS = 8;
const CELLW = CW / COLS, CELLH = CH / ROWS;
const CELLS = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const px = (c + 0.5) * CELLW, py = (r + 0.5) * CELLH;
    const s0 = shapeAt(0, px, py);
    const f = flowAt(px, py);
    const qx = px + f[0], qy = py + f[1];
    const inB = qx >= 0 && qx <= CW && qy >= 0 && qy <= CH;
    const s1 = inB ? shapeAt(1, qx, qy) : null;
    const valid = inB && !(RANK[s1] < RANK[s0]);
    let err;
    if (!inB) err = 1;
    else err = cdist(colorAt(0, px, py), colorAt(1, clamp(qx, 0, CW), clamp(qy, 0, CH)));
    const rho = Math.sqrt(err * err + 0.0004); // Charbonnier, eps = 0.02
    CELLS.push({ c, r, px, py, valid, err, rho, s0 });
  }
}
const LOSS_ALL = CELLS.reduce((s, cell) => s + cell.rho, 0);
const LOSS_VALID = CELLS.reduce((s, cell) => s + (cell.valid ? cell.rho : 0), 0);
const N_VALID = CELLS.filter((cell) => cell.valid).length;
const N_MASKED = CELLS.length - N_VALID;

// ── helpers ──
function tag(ctx, str, x, y, o = {}) {
  const { size = 36, color = CHALK, align = 'center', alpha = 1, edge = null } = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `700 ${size}px ${MONO}`;
  const w = ctx.measureText(str).width + 26;
  const h = size + 20;
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(ctx, bx, y - h + 8, w, h, 10);
  ctx.fillStyle = 'rgba(6,9,14,0.88)';
  ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  text(ctx, str, align === 'center' ? x : align === 'right' ? x - 13 : x + 13, y - 6, { size, family: MONO, weight: 700, color, align });
  ctx.restore();
}

function arrow(ctx, x1, y1, x2, y2, color, width = 4, alpha = 1, head = 14) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2 - Math.cos(a - 0.5) * head, y2 - Math.sin(a - 0.5) * head);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * head, y2 - Math.sin(a + 0.5) * head);
  ctx.stroke();
  ctx.restore();
}

// ── cel rendering ──
function drawSceneContent(ctx, ox, oy, frame, warpP) {
  // sky + ground
  const g = ctx.createLinearGradient(0, oy, 0, oy + GROUND_Y);
  g.addColorStop(0, 'rgb(24,38,54)');
  g.addColorStop(1, 'rgb(46,66,88)');
  ctx.fillStyle = g;
  ctx.fillRect(ox, oy, CW, GROUND_Y);
  ctx.fillStyle = 'rgb(58,50,44)';
  ctx.fillRect(ox, oy + GROUND_Y, CW, CH - GROUND_Y);
  // shapes back to front: tri, crate, ball, pole
  const disp = (name) => {
    const p = shapePos(name, frame);
    const f = SHAPES[name].flow;
    const k = frame === 1 ? warpP : 0;
    return [ox + p[0] - f[0] * k, oy + p[1] - f[1] * k];
  };
  // triangle
  let [tx, ty] = disp('tri');
  ctx.fillStyle = 'rgb(61,255,162)';
  ctx.beginPath();
  ctx.moveTo(tx, ty - 40);
  ctx.lineTo(tx + 36, ty + 28);
  ctx.lineTo(tx - 36, ty + 28);
  ctx.closePath();
  ctx.fill();
  // crate
  const [cx, cy] = disp('crate');
  ctx.fillStyle = 'rgb(60,108,255)';
  ctx.fillRect(cx - 38, cy - 38, 76, 76);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 38, cy - 38, 76, 76);
  // ball
  const [bx, by] = disp('ball');
  ctx.fillStyle = 'rgb(255,90,60)';
  ctx.beginPath();
  ctx.arc(bx, by, 34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.stroke();
  // pole (foreground)
  ctx.fillStyle = 'rgb(46,50,56)';
  ctx.fillRect(ox + POLE.x0, oy, POLE.x1 - POLE.x0, CH);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(ox + POLE.x0, oy, 6, CH);
  ctx.fillRect(ox + POLE.x1 - 6, oy, 6, CH);
}

function drawCel(ctx, cel, frame, warpP, slideX) {
  const x = cel.x + slideX, y = cel.y;
  // light-table underglow
  const g = ctx.createRadialGradient(x + CW / 2, y + CH / 2, 60, x + CW / 2, y + CH / 2, CW * 0.72);
  g.addColorStop(0, 'rgba(255,190,90,0.10)');
  g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 80, y - 80, CW + 160, CH + 160);
  // cel base
  rr(ctx, x, y, CW, CH, 10);
  ctx.fillStyle = 'rgba(16,22,30,0.6)';
  ctx.fill();
  ctx.save();
  rr(ctx, x, y, CW, CH, 10);
  ctx.clip();
  drawSceneContent(ctx, x, y, frame, warpP);
  ctx.restore();
  // edge + peg holes
  rr(ctx, x, y, CW, CH, 10);
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (const px of [x + 76, x + CW / 2, x + CW - 76]) {
    ctx.beginPath();
    ctx.arc(px, y + CH - 16, 11, 0, TAU);
    ctx.fillStyle = '#0A0C10';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,120,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  return x;
}

// ── main ──
export default defineVideo({
  id: 145,
  backdrop: false,
  draw(ctx, t, env) {
    const k = env.key;
    const ph = (key) => env.phase(key);

    // background: dark studio + table
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0A0D12');
    bg.addColorStop(1, '#05070B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const tg = ctx.createRadialGradient(540, 640, 100, 540, 640, 780);
    tg.addColorStop(0, 'rgba(255,180,80,0.07)');
    tg.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, W, H);

    // ── state ──
    const hookSlide = 1 - easeOut(clamp(ph('hook').p * 1.6));
    const slide1 = hookSlide * 420, slide0 = hookSlide * -420;
    const warpP = env.reached('warp') ? easeInOut(clamp(ph('warp').p * 1.3)) : 0;
    const maskP = env.reached('mask') ? easeOut(clamp(ph('mask').p * 2)) : 0;
    const smoothA = env.reached('smoothness') ? easeOut(clamp(ph('smoothness').p * 2)) * (1 - clamp(ph('methods').p * 2)) : 0;
    const relax = k === 'smooth-why' ? easeInOut(clamp(ph('smooth-why').p * 1.2)) : env.reached('smooth-why') && k !== 'methods' && k !== 'recap' ? 1 : 0;
    const heatAppear = env.reached('photometric') ? 1 : 0;
    const heatA = heatAppear * (k === 'smoothness' || k === 'smooth-why' || k === 'methods' ? 1 - clamp(ph('smoothness').p * 2) : 1);
    const meshA = env.reached('warp') ? 1 - clamp(ph('smoothness').p * 2) : 0;
    const loss = lerp(LOSS_ALL, LOSS_VALID, maskP);
    const recapP = k === 'recap' ? easeOut(clamp(ph('recap').p * 1.5)) : 0;

    // ── header ──
    if (recapP < 0.5) {
      text(ctx, 'SELF-SUPERVISED FLOW · LEC 10', 80, 172, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.9 * (1 - recapP * 2)) });
      text(ctx, 'FT 0214', 1000, 172, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.9 * (1 - recapP * 2)), align: 'right' });
    }
    const STATE = {
      hook: ['NO TRACKING DATA', RED],
      setup: ['NO MOTION LABELS', AMBER],
      warp: ['WARP I1 BY THE FLOW', CYAN],
      direction: ['O01: 0 -> 1 · WARP I1 BACK · COMPARE TO I0', CYAN],
      photometric: ['L_photo = Σ ρ(I0(p) - I1(p + flow(p)))', AMBER],
      robust: ['ρ ROBUST: CHARBONNIER OR SSIM', GREEN],
      occlusion: ['OCCLUDED IN FRAME 1 → INVALID', RED],
      mask: ['LOSS COUNTS VALID PIXELS ONLY', GREEN],
      smoothness: ['L_smooth = Σ |∇flow| · e^(-|∇I|)', MAG],
      'smooth-why': ['FLAT: AGREE · EDGE: FREE TO DIFFER', MAG],
      methods: ['PHOTOMETRIC + SMOOTHNESS + OCCLUSION', AMBER],
    };
    if (STATE[k] && recapP < 0.5) {
      tag(ctx, STATE[k][0], 540, 232, { color: STATE[k][1], alpha: 1 - recapP * 2, edge: withAlpha(STATE[k][1], 0.45) });
    }

    // ── cels ──
    const x1 = drawCel(ctx, CEL1, 1, warpP, slide1);
    const x0 = drawCel(ctx, CEL0, 0, 0, slide0);

    // cel labels (inside top-left corners)
    tag(ctx, 'CEL 1 · FRAME 1', x1 + 20, CEL1.y + 42, { color: CYAN, align: 'left', size: 36, edge: withAlpha(CYAN, 0.4) });
    tag(ctx, 'CEL 0 · FRAME 0', x0 + 20, CEL0.y + 42, { color: AMBER, align: 'left', size: 36, edge: withAlpha(AMBER, 0.4) });

    // hook: no-labels tag in the gap
    if (k === 'hook') {
      tag(ctx, 'NO LABELS', 540, 648, { color: RED, alpha: easeOut(clamp(ph('hook').p * 2)), edge: withAlpha(RED, 0.5) });
    }

    // ── setup: motion arrows on cel 1 ──
    if (k === 'setup') {
      const a = easeOut(clamp(ph('setup').p * 2));
      const [bx, by] = shapePos('ball', 1);
      arrow(ctx, x1 + bx - 20, CEL1.y + by, x1 + bx + 62, CEL1.y + by, AMBER, 5, a);
      const [cx, cy] = shapePos('crate', 1);
      arrow(ctx, x1 + cx, CEL1.y + cy + 20, x1 + cx, CEL1.y + cy - 52, AMBER, 5, a);
      // triangle exited the right edge
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.moveTo(x1 + 860, CEL1.y + 100);
      ctx.lineTo(x1 + CW - 4, CEL1.y + 100);
      ctx.stroke();
      ctx.restore();
      arrow(ctx, x1 + 880, CEL1.y + 100, x1 + CW - 6, CEL1.y + 100, RED, 4, a);
      tag(ctx, 'off the edge', x1 + 830, CEL1.y + 158, { color: RED, alpha: a, edge: withAlpha(RED, 0.4) });
    }

    // ── warp: pin mesh on cel 1 ──
    if (meshA > 0.01) {
      const pins = [];
      for (let j = 0; j <= 3; j++) {
        for (let i = 0; i <= 9; i++) {
          const bx = (i * CW) / 9, by = (j * CH) / 3;
          const f = flowAt(clamp(bx, 1, CW - 1), clamp(by, 1, CH - 1));
          pins.push([x1 + bx - f[0] * warpP, CEL1.y + by - f[1] * warpP, bx, by]);
        }
      }
      ctx.save();
      ctx.globalAlpha = 0.4 * meshA;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.6;
      for (let j = 0; j <= 3; j++) {
        ctx.beginPath();
        for (let i = 0; i <= 9; i++) {
          const p = pins[j * 10 + i];
          if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
      }
      for (let i = 0; i <= 9; i++) {
        ctx.beginPath();
        for (let j = 0; j <= 3; j++) {
          const p = pins[j * 10 + i];
          if (j === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
      }
      ctx.fillStyle = AMBER;
      for (const p of pins) {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // ── direction beat: flow arrows on cel 1 + warp-back arrow ──
    if (k === 'direction') {
      const a = easeOut(clamp(ph('direction').p * 2));
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 6; i++) {
          const bx = (i + 0.5) * (CW / 6), by = (j + 0.5) * (CH / 3);
          const f = flowAt(bx, by);
          if (f[0] === 0 && f[1] === 0) continue;
          arrow(ctx, x1 + bx, CEL1.y + by, x1 + bx + f[0] * 0.35, CEL1.y + by + f[1] * 0.35, CYAN, 4, a * 0.9, 12);
        }
      }
      // warp-back arrow in the gap between cels
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(540, CEL1.y + CH - 6);
      ctx.quadraticCurveTo(700, (CEL1.y + CH + CEL0.y) / 2, 540, CEL0.y + 6);
      ctx.stroke();
      ctx.restore();
      arrow(ctx, 560, CEL0.y - 22, 540, CEL0.y + 8, CYAN, 5, a, 16);
    }

    // ── heatmap + mask on cel 0 ──
    if (heatA > 0.01) {
      for (const cell of CELLS) {
        const appear = clamp((ph('photometric').local - 0.2 - (cell.r * COLS + cell.c) * 0.012) / 0.3);
        const a = appear * heatA;
        if (a <= 0.01) continue;
        const cx = x0 + cell.c * CELLW, cy = CEL0.y + cell.r * CELLH;
        if (cell.valid) {
          const col = mix(AMBER, RED, clamp(cell.err * 1.6));
          ctx.save();
          ctx.globalAlpha = a * (0.14 + 0.55 * clamp(cell.err * 2.2));
          ctx.fillStyle = col;
          ctx.fillRect(cx + 1, cy + 1, CELLW - 2, CELLH - 2);
          ctx.restore();
        } else {
          // invalid cell: error heat (dim), pulsing border on occlusion beat, hatch+X once masked
          ctx.save();
          ctx.globalAlpha = a * 0.3;
          ctx.fillStyle = mix(AMBER, RED, clamp(cell.err * 1.6));
          ctx.fillRect(cx + 1, cy + 1, CELLW - 2, CELLH - 2);
          ctx.restore();
          if (k === 'occlusion') {
            const pulse = 0.55 + 0.45 * Math.sin(t * 7 + cell.c);
            ctx.save();
            ctx.globalAlpha = a * pulse;
            ctx.strokeStyle = RED;
            ctx.lineWidth = 3;
            ctx.strokeRect(cx + 2, cy + 2, CELLW - 4, CELLH - 4);
            ctx.restore();
          }
          if (maskP > 0.01) {
            ctx.save();
            ctx.globalAlpha = a * maskP;
            ctx.beginPath();
            ctx.rect(cx + 1, cy + 1, CELLW - 2, CELLH - 2);
            ctx.clip();
            ctx.strokeStyle = withAlpha(RED, 0.75);
            ctx.lineWidth = 2.5;
            for (let d = -CELLH; d < CELLW; d += 12) {
              ctx.beginPath();
              ctx.moveTo(cx + d, cy + CELLH);
              ctx.lineTo(cx + d + CELLH, cy);
              ctx.stroke();
            }
            ctx.restore();
            ctx.save();
            ctx.globalAlpha = a * maskP;
            ctx.strokeStyle = RED;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(cx + 8, cy + 8);
            ctx.lineTo(cx + CELLW - 8, cy + CELLH - 8);
            ctx.moveTo(cx + CELLW - 8, cy + 8);
            ctx.lineTo(cx + 8, cy + CELLH - 8);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
      // mask tape tags
      if (maskP > 0.3) {
        const a = (maskP - 0.3) / 0.7;
        tag(ctx, 'MASKED · occlusion', x0 + 300, CEL0.y + 108, { color: RED, alpha: a, edge: withAlpha(RED, 0.5) });
        tag(ctx, 'MASKED · off edge', x0 + CW - 20, CEL0.y + 176, { color: RED, alpha: a, align: 'right', edge: withAlpha(RED, 0.5) });
      }
    }

    // ── occlusion beat: pole highlight on cel 1 ──
    if (k === 'occlusion') {
      const a = easeOut(clamp(ph('occlusion').p * 2));
      const pulse = 0.6 + 0.4 * Math.sin(t * 7);
      ctx.save();
      ctx.globalAlpha = a * pulse;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(x1 + POLE.x0 - 4, CEL1.y + 4, POLE.x1 - POLE.x0 + 8, CH - 8);
      ctx.restore();
      tag(ctx, 'ball hidden behind pole', x1 + 440, CEL1.y + 262, { color: RED, alpha: a, edge: withAlpha(RED, 0.5) });
    }

    // ── robust curve card (beat 6) ──
    if (k === 'robust') {
      const a = easeOut(clamp(ph('robust').p * 2));
      ctx.save();
      ctx.globalAlpha = a;
      rr(ctx, 660, 300, 330, 214, 14);
      ctx.fillStyle = 'rgba(8,12,18,0.94)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(GREEN, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, 'ρ ROBUST vs L2', 680, 340, { size: 36, family: MONO, weight: 700, color: GREEN });
      // axes
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(690, 480); ctx.lineTo(960, 480);
      ctx.moveTo(690, 480); ctx.lineTo(690, 366);
      ctx.stroke();
      // L2 (dashed red) and Charbonnier (solid green)
      const plot = (fn, color, dash) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.5;
        if (dash) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const x = i / 40;
          const px = 690 + x * 265;
          const py = 480 - fn(x) * 108;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };
      plot((x) => x * x, RED, true);
      plot((x) => Math.sqrt(x * x + 0.0004) / 1.0002, GREEN, false);
      text(ctx, 'L2', 905, 396, { size: 36, family: MONO, weight: 700, color: RED });
      text(ctx, 'ρ', 905, 446, { size: 36, family: MONO, weight: 700, color: GREEN });
      ctx.restore();
    }

    // ── smoothness: flow arrows + edge-aware springs on cel 0 ──
    if (smoothA > 0.01) {
      const GX = 12, GY = 4;
      const pts = [];
      for (let j = 0; j < GY; j++) {
        for (let i = 0; i < GX; i++) {
          const gx = (i + 0.5) * (CW / GX), gy = (j + 0.5) * (CH / GY);
          const f = flowAt(gx, gy);
          // image gradient magnitude at this point (frame 0)
          const c1 = colorAt(0, clamp(gx + 12, 0, CW), gy), c2 = colorAt(0, clamp(gx - 12, 0, CW), gy);
          const c3 = colorAt(0, gx, clamp(gy + 12, 0, CH)), c4 = colorAt(0, gx, clamp(gy - 12, 0, CH));
          const grad = clamp((cdist(c1, c2) + cdist(c3, c4)) * 2.2);
          const w = Math.exp(-3 * grad);
          // neighbor average flow
          let ax = 0, ay = 0, n = 0;
          for (const [dx, dy] of [[79, 0], [-79, 0], [0, 85], [0, -85]]) {
            const nx = clamp(gx + dx, 1, CW - 1), ny = clamp(gy + dy, 1, CH - 1);
            const nf = flowAt(nx, ny);
            ax += nf[0]; ay += nf[1]; n++;
          }
          ax /= n; ay /= n;
          const fx = lerp(f[0], ax, relax * w);
          const fy = lerp(f[1], ay, relax * w);
          pts.push({ gx, gy, fx, fy, w, i, j });
        }
      }
      // springs between neighbors
      for (const p of pts) {
        const right = pts.find((q) => q.i === p.i + 1 && q.j === p.j);
        const down = pts.find((q) => q.i === p.i && q.j === p.j + 1);
        for (const q of [right, down]) {
          if (!q) continue;
          const wmin = Math.min(p.w, q.w);
          const x1s = x0 + p.gx + p.fx * 0.45, y1s = CEL0.y + p.gy + p.fy * 0.45;
          const x2s = x0 + q.gx + q.fx * 0.45, y2s = CEL0.y + q.gy + q.fy * 0.45;
          ctx.save();
          ctx.globalAlpha = smoothA * (wmin > 0.55 ? 0.55 : 0.3);
          ctx.strokeStyle = wmin > 0.55 ? GREEN : DIM;
          ctx.lineWidth = wmin > 0.55 ? 2.5 : 2;
          if (wmin <= 0.55) ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(x1s, y1s);
          ctx.lineTo(x2s, y2s);
          ctx.stroke();
          ctx.restore();
        }
      }
      // flow arrows
      for (const p of pts) {
        const col = mix(MAG, CYAN, p.w);
        arrow(ctx, x0 + p.gx, CEL0.y + p.gy, x0 + p.gx + p.fx * 0.45, CEL0.y + p.gy + p.fy * 0.45, col, 4, smoothA * 0.95, 12);
      }
      tag(ctx, 'L_smooth = Σ |∇flow| · e^(-|∇I|)', 540, CEL1.y + CH - 26, { color: MAG, alpha: smoothA, edge: withAlpha(MAG, 0.45) });
    }

    // ── methods slates (beat 11) ──
    if (k === 'methods') {
      const dim = easeOut(clamp(ph('methods').p * 2.5));
      ctx.save();
      ctx.globalAlpha = 0.6 * dim;
      ctx.fillStyle = '#05070B';
      ctx.fillRect(64, 280, CW, CH);
      ctx.fillRect(64, 660, CW, CH);
      ctx.restore();
      const slates = [
        { name: 'UFlow', cue: 'U', x: 90, y: 330, w: 290 },
        { name: 'ARFlow', cue: 'R', x: 395, y: 330, w: 290 },
        { name: 'SMURF', cue: 'Smurf', x: 700, y: 330, w: 290 },
        { name: 'DepthStillation', cue: 'Depth', x: 92, y: 480, w: 440 },
        { name: 'RealFlow', cue: 'Real', x: 547, y: 480, w: 440 },
      ];
      for (const s of slates) {
        const a = easeOutBack(clamp(env.cue('methods', s.cue) / 0.35));
        if (a <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = clamp(a);
        ctx.translate(s.x + s.w / 2, s.y + 65);
        ctx.scale(lerp(0.7, 1, clamp(a)), lerp(0.7, 1, clamp(a)));
        rr(ctx, -s.w / 2, -65, s.w, 130, 10);
        ctx.fillStyle = '#14181F';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // clapper stripe
        ctx.save();
        rr(ctx, -s.w / 2, -65, s.w, 130, 10);
        ctx.clip();
        ctx.fillStyle = AMBER;
        ctx.fillRect(-s.w / 2, -65, s.w, 26);
        ctx.fillStyle = '#14181F';
        for (let i = -s.w / 2; i < s.w / 2; i += 44) {
          ctx.beginPath();
          ctx.moveTo(i, -65);
          ctx.lineTo(i + 22, -65);
          ctx.lineTo(i + 2, -39);
          ctx.lineTo(i - 20, -39);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        text(ctx, s.name, 0, 26, { size: 40, family: MONO, weight: 700, color: CHALK, align: 'center' });
        ctx.restore();
      }
    }

    // ── control strip ──
    rr(ctx, 64, 1020, 952, 130, 14);
    ctx.fillStyle = 'rgba(8,12,18,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const lossShown = env.reached('photometric');
    text(ctx, 'PHOTOMETRIC LOSS', 84, 1058, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.9) });
    text(ctx, lossShown ? `L = ${loss.toFixed(2)}` : 'L = --', 84, 1114, { size: 48, family: MONO, weight: 700, color: lossShown ? (maskP > 0.5 ? GREEN : AMBER) : DIM });
    text(ctx, 'VALID', 450, 1058, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.9) });
    text(ctx, `${N_VALID} / ${CELLS.length}`, 450, 1112, { size: 40, family: MONO, weight: 700, color: CYAN, alpha: 0.35 + 0.65 * maskP });
    text(ctx, 'MASKED', 720, 1058, { size: 36, family: MONO, weight: 700, color: withAlpha(DIM, 0.9) });
    text(ctx, `${N_MASKED}`, 720, 1112, { size: 40, family: MONO, weight: 700, color: RED, alpha: 0.35 + 0.65 * maskP });
    // legend: heat bar, or spring legend during smoothness
    if (smoothA > 0.5) {
      tag(ctx, 'taut · flat', 800, 1085, { color: GREEN, align: 'left', alpha: smoothA, size: 36 });
      tag(ctx, 'slack · edge', 800, 1135, { color: DIM, align: 'left', alpha: smoothA, size: 36 });
    } else if (heatA > 0.3) {
      const lg = ctx.createLinearGradient(800, 0, 990, 0);
      lg.addColorStop(0, 'rgba(255,194,61,0.15)');
      lg.addColorStop(0.5, 'rgba(255,194,61,0.8)');
      lg.addColorStop(1, 'rgba(255,77,106,0.95)');
      ctx.save();
      ctx.globalAlpha = heatA;
      rr(ctx, 800, 1085, 190, 22, 6);
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.restore();
    }

    // ── recap end line ──
    if (k === 'recap') {
      bigType(ctx, 'MASK WHAT CANNOT MATCH', 540, 196, { size: 62, p: clamp(ph('recap').p * 1.8), color: AMBER, glowColor: AMBER, glowBlur: 22, family: DISP });
      text(ctx, 'smooth only where the image is flat', 540, 262, { size: 40, family: MONO, weight: 700, color: withAlpha(CHALK, 0.8), align: 'center', alpha: clamp((ph('recap').local - 0.9) / 0.6) });
    }

    vignette(ctx, 0.5);
    grain(ctx, t, 0.04);
  },
});
