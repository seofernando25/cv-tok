// Q147 · "Three Artists, One Street" — segmentation-types.
// A bright minimal gallery: the same procedural street scene hangs three times.
// Each panel really gets painted region-by-region with a left-to-right wipe:
// semantic (class colors, cars merge), instance (unique car colors, stuff blank),
// panoptic (everything colored). All timing keys off env phases/cues.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, rr, text, withAlpha, bigType, grain,
} from '../lib/kit.js';

const WALL = '#F6F4EE';
const FLOOR = '#17181C';
const INK = '#22242A';
const GRAY = '#6B6F76';
const PENCIL = '#C9C2B4';
const FRAME = '#2A2B31';
const CORAL = '#EA580C';
const TEAL = '#1F9E8E';
const VIOLET = '#6C5CE7';
const RED = '#E8483F';

const PW = 296, PH = 660, PY = 210;
const PX = [64, 392, 720];

function roundRectSub(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}
function rectPath(x, y, w, h) {
  return (ctx) => { ctx.beginPath(); ctx.rect(x, y, w, h); };
}
function carPath(x, y, w, h) {
  return (ctx) => {
    const cabH = h * 0.34;
    ctx.beginPath();
    roundRectSub(ctx, x + w * 0.16, y, w * 0.68, cabH + 8, 8);
    roundRectSub(ctx, x, y + cabH * 0.7, w, h - cabH * 0.7, 10);
  };
}

// id, kind, path, mid-y, colors per mode
const REGIONS = [
  { id: 'sky',  kind: 'stuff', cy: 117, path: rectPath(0, 0, 296, 235),       sem: '#8FD0F5', pan: '#8FD0F5' },
  { id: 'b1',   kind: 'stuff', cy: 345, path: rectPath(14, 255, 84, 180),     sem: '#F2C14E', pan: '#F2C14E' },
  { id: 'b2',   kind: 'stuff', cy: 325, path: rectPath(106, 215, 88, 220),    sem: '#F2C14E', pan: '#F2C14E' },
  { id: 'b3',   kind: 'stuff', cy: 355, path: rectPath(202, 275, 80, 160),    sem: '#F2C14E', pan: '#F2C14E' },
  { id: 'road', kind: 'stuff', cy: 547, path: rectPath(0, 435, 296, 225),     sem: '#A9B2BA', pan: '#A9B2BA' },
  { id: 'car1', kind: 'thing', cy: 524, path: carPath(26, 492, 92, 64),  sem: RED,   inst: RED,    pan: RED },
  { id: 'car2', kind: 'thing', cy: 524, path: carPath(118, 492, 92, 64), sem: RED,   inst: TEAL,   pan: TEAL },
  { id: 'car3', kind: 'thing', cy: 529, path: carPath(224, 506, 60, 46), sem: RED,   inst: VIOLET, pan: VIOLET },
];
const CARS = [
  { x: 26, y: 492, w: 92, h: 64 },
  { x: 118, y: 492, w: 92, h: 64 },
  { x: 224, y: 506, w: 60, h: 46 },
];

const PANEL_BEAT = [null, 'semantic', 'instance', 'panoptic'];
const PANEL_NAME = [null, 'SEMANTIC', 'INSTANCE', 'PANOPTIC'];
const PANEL_SUB = [null, 'class colors', 'object colors', 'every pixel'];
const PANEL_ACC = [null, RED, TEAL, VIOLET];

const ANNOT = {
  semantic: { s: '2 cars, 1 region', c: INK },
  instance: { s: 'stuff stays unpainted', c: INK },
  panoptic: { s: 'stuff + things, every pixel', c: INK },
  union: { s: 'semantic + instance = panoptic', c: CORAL },
  trap: { s: 'instance masks: stuff gets no label', c: '#C0392B' },
  ambiguity: { s: 'humans disagree on borders', c: TEAL },
  lock: { s: 'match the mask to the question', c: INK },
};

function panelFills(env, panel) {
  const res = new Array(REGIONS.length).fill(0);
  const key = PANEL_BEAT[panel];
  const seq = panel === 2 ? [5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  if (!env.reached(key)) return res;
  const ph = env.phase(key);
  if (ph.active) {
    const q = clamp((ph.p - 0.06) / 0.78) * seq.length;
    seq.forEach((ri, k) => { res[ri] = clamp(q - k); });
  } else {
    seq.forEach((ri) => { res[ri] = 1; });
  }
  return res;
}

function regionColor(panel, rg) {
  if (panel === 1) return rg.sem;
  if (panel === 2) return rg.inst;
  return rg.pan;
}

function drawCarDetails(ctx, fills) {
  CARS.forEach((c, i) => {
    const p = fills[5 + i];
    const cabH = c.h * 0.34;
    // window tint once painted
    if (p > 0) {
      ctx.fillStyle = `rgba(18,28,38,${0.28 * p})`;
      ctx.fillRect(c.x + c.w * 0.22, c.y + 5, c.w * 0.56, cabH - 3);
    }
    // wheels always visible (part of the sketch)
    ctx.fillStyle = '#33343B';
    const wy = c.y + c.h - 3, wr = Math.max(6, c.h * 0.16);
    [c.x + c.w * 0.24, c.x + c.w * 0.76].forEach((wx) => {
      ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8A8D96';
      ctx.beginPath(); ctx.arc(wx, wy, wr * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#33343B';
    });
  });
}

function drawPanel(ctx, env, t, panel) {
  const px = PX[panel - 1];
  const fills = panelFills(env, panel);
  ctx.save();
  ctx.translate(px, PY);
  // mat + shadow
  ctx.fillStyle = 'rgba(30,30,36,0.10)';
  ctx.fillRect(-6, 8, PW + 20, PH + 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-12, -12, PW + 24, PH + 24);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, PW, PH); ctx.clip();
  ctx.fillStyle = '#FDFCF9';
  ctx.fillRect(0, 0, PW, PH);
  // paint wipes
  REGIONS.forEach((rg, i) => {
    const p = fills[i];
    if (p <= 0) return;
    ctx.save();
    rg.path(ctx); ctx.clip();
    ctx.fillStyle = regionColor(panel, rg);
    ctx.fillRect(0, 0, PW * p, PH);
    if (p < 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(PW * p - 9, 0, 9, PH);
    }
    ctx.restore();
  });
  // outlines on top
  REGIONS.forEach((rg, i) => {
    const p = fills[i];
    ctx.save();
    rg.path(ctx);
    if (p >= 1) {
      ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 2; ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = PENCIL; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
    }
    ctx.stroke();
    ctx.restore();
  });
  drawCarDetails(ctx, fills);
  // trap beat: hatch the unlabeled stuff on the instance panel
  if (panel === 2) {
    const ph = env.phase('trap');
    const a = ph.active ? clamp(ph.local / 0.5) * (1 - clamp((ph.p - 0.88) / 0.12)) : 0;
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      REGIONS.forEach((rg) => {
        if (rg.kind !== 'stuff') return;
        ctx.save();
        rg.path(ctx); ctx.clip();
        ctx.strokeStyle = 'rgba(192,57,43,0.55)'; ctx.lineWidth = 3;
        for (let d = -PH; d < PW + PH; d += 16) {
          ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + PH, PH); ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        rg.path(ctx);
        ctx.strokeStyle = '#C0392B'; ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    }
  }
  // ambiguity beat: two human borders around car2 on the panoptic panel
  if (panel === 3) {
    const ph = env.phase('ambiguity');
    const a = ph.active ? clamp(ph.local / 0.5) * (1 - clamp((ph.p - 0.9) / 0.1)) : 0;
    if (a > 0) {
      const c = CARS[1];
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 7]);
      ctx.strokeStyle = CORAL;
      ctx.strokeRect(c.x - 8, c.y - 6, c.w + 14, c.h + 10);
      ctx.strokeStyle = TEAL;
      ctx.strokeRect(c.x + 6, c.y + 4, c.w + 14, c.h + 10);
      ctx.setLineDash([]);
      text(ctx, 'A', c.x - 30, c.y - 14, { size: 36, weight: 800, color: CORAL });
      text(ctx, 'B', c.x + c.w + 22, c.y + c.h + 34, { size: 36, weight: 800, color: TEAL });
      ctx.restore();
    }
  }
  // live brush tip at the wipe front of the region currently being painted
  const key = PANEL_BEAT[panel];
  const ph = env.phase(key);
  if (ph.active) {
    for (let i = 0; i < REGIONS.length; i++) {
      const p = fills[i];
      if (p > 0.02 && p < 0.98) {
        const rg = REGIONS[i];
        const bx = PW * p, by = rg.cy;
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(bx + 26, by - 34); ctx.lineTo(bx + 6, by - 8); ctx.stroke();
        ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fillStyle = regionColor(panel, rg); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3.5; ctx.stroke();
        ctx.restore();
        break;
      }
    }
  }
  ctx.restore(); // unclip
  // frame
  ctx.strokeStyle = FRAME; ctx.lineWidth = 6;
  ctx.strokeRect(-3, -3, PW + 6, PH + 6);
  ctx.restore();

  // label under the panel
  const lk = PANEL_BEAT[panel];
  const lph = env.phase(lk);
  const la = env.reached(lk) ? (lph.active ? clamp(lph.local / 0.45) : 1) : 0;
  if (la > 0) {
    const cx = px + PW / 2;
    ctx.save();
    ctx.globalAlpha = la;
    text(ctx, PANEL_NAME[panel], cx, 936, { size: 42, weight: 800, color: INK, align: 'center', letterSpacing: 2 });
    ctx.fillStyle = PANEL_ACC[panel];
    ctx.fillRect(cx - 34, 952, 68, 6);
    text(ctx, PANEL_SUB[panel], cx, 1000, { size: 36, weight: 600, color: GRAY, align: 'center' });
    ctx.restore();
  }
}

function drawBrush(ctx, x, y, col, alpha, rot) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  rr(ctx, -7, -98, 14, 76, 7); ctx.fillStyle = '#8A5A33'; ctx.fill();
  ctx.fillStyle = '#B9BEC7'; ctx.fillRect(-10, -26, 20, 15);
  ctx.beginPath();
  ctx.moveTo(-13, -11); ctx.lineTo(13, -11); ctx.lineTo(7, 16); ctx.lineTo(-7, 16);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.restore();
}

export default defineVideo({
  id: 147,
  backdrop: false,
  draw(ctx, t, env) {
    // wall + floor
    ctx.fillStyle = WALL;
    ctx.fillRect(0, 0, W, 1150);
    const fg = ctx.createLinearGradient(0, 1150, 0, H);
    fg.addColorStop(0, '#1E1F26');
    fg.addColorStop(1, '#0E0F13');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 1150, W, H - 1150);
    ctx.fillStyle = '#D8D2C4';
    ctx.fillRect(0, 1146, W, 5);

    // title
    const hp = env.phase('hook');
    bigType(ctx, 'ONE STREET, THREE MASKS', W / 2, 172, {
      size: 44, weight: 800, color: INK, align: 'center', letterSpacing: 6,
      p: hp.active ? clamp(hp.local / 0.9) : (env.reached('hook') ? 1 : 0), mode: 'rise',
    });

    // panels
    for (let panel = 1; panel <= 3; panel++) drawPanel(ctx, env, t, panel);

    // hook: brushes drop in above each panel
    if (env.is('hook')) {
      const local = hp.local;
      for (let i = 0; i < 3; i++) {
        const k = easeOutBack(clamp((local - 0.15 - i * 0.22) / 0.75));
        const y = lerp(-150, 192, k) + Math.sin(t * 2.2 + i * 1.7) * 4;
        const fade = 1 - clamp((hp.p - 0.82) / 0.18);
        drawBrush(ctx, PX[i] + PW / 2, y, PANEL_ACC[i + 1], fade, Math.sin(t * 1.6 + i) * 0.06);
      }
    }

    // union beat: + and = badges in the gaps
    if (env.reached('union')) {
      const cue = env.cue('union', 'union');
      const pop = easeOutBack(clamp((env.t - (env.beat('union')?.start ?? 0)) / 0.5));
      const s = env.reached('union') ? Math.max(0.01, pop) : 0;
      [[376, '+'], [704, '=']].forEach(([bx, sym], i) => {
        const k = easeOutBack(clamp((env.t - (env.beat('union')?.start ?? 0) - i * 0.35) / 0.5));
        if (k <= 0) return;
        ctx.save();
        ctx.translate(bx, PY + PH / 2);
        ctx.scale(k, k);
        ctx.beginPath(); ctx.arc(0, 0, 37, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.strokeStyle = CORAL; ctx.lineWidth = 5; ctx.stroke();
        text(ctx, sym, 0, 20, { size: 56, weight: 800, color: CORAL, align: 'center' });
        ctx.restore();
      });
    }

    // annotation strip
    const a = ANNOT[env.key];
    if (a) {
      const ph = env.phase(env.key);
      let alpha = ph.active ? clamp(ph.local / 0.45) : 0;
      if (env.key !== 'lock') alpha *= 1 - clamp((ph.p - 0.86) / 0.14);
      if (alpha > 0) {
        text(ctx, a.s, W / 2, 1082, { size: 40, weight: 700, color: a.c, align: 'center', alpha });
      }
    }

    grain(ctx, t, 0.02);
  },
});
