// Q58 · "The Great Flip" — format: magic-trick. Velvet curtains, spotlight, flipping cards, mirror box, ta-da.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, grain, vignette, rr, text, label, rng,
} from '../lib/kit.js';

const CX = W / 2;
const GOLD = '#FFD36B', CREAM = '#FFF4DC', RED = '#7A0F26', ROSE = '#FF4F6E';
const KER = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];

function curtains(ctx, t, open) {
  ctx.fillStyle = '#12030A'; ctx.fillRect(0, 0, W, H);
  const side = (x0, dir) => {
    const w = 380 * (1 - open * 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, 0); ctx.lineTo(x0 + dir * w, 0);
    for (let y = 0; y <= 1500; y += 100) ctx.lineTo(x0 + dir * (w + 40 * Math.sin(y * 0.01 + t * 0.6) * 0.5 + 50 * (y / 1500)), y);
    ctx.lineTo(x0, 1500); ctx.closePath(); ctx.clip();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const gx = x0 + dir * (i * w / n) , gw = (dir * w) / n;
      const g = ctx.createLinearGradient(gx, 0, gx + gw, 0);
      g.addColorStop(0, '#2A0510'); g.addColorStop(0.5, i % 2 ? '#8E1530' : '#A81A38'); g.addColorStop(1, '#2A0510');
      ctx.fillStyle = g; ctx.fillRect(Math.min(gx, gx + gw), 0, Math.abs(gw) + 1, 1500);
    }
    ctx.restore();
  };
  // back wall
  const bg = ctx.createRadialGradient(CX, 700, 50, CX, 700, 900);
  bg.addColorStop(0, '#3A0C1C'); bg.addColorStop(1, '#14040B');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, 1500);
  side(0, 1); side(W, -1);
  // valance
  ctx.fillStyle = '#5E0C20'; ctx.fillRect(0, 0, W, 90);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 86, W, 8);
  for (let x = 40; x < W; x += 90) { ctx.beginPath(); ctx.arc(x, 94, 12, 0, 7); ctx.fill(); }
  // floor
  const fl = ctx.createLinearGradient(0, 1380, 0, H);
  fl.addColorStop(0, '#2A0A12'); fl.addColorStop(1, '#050204');
  ctx.fillStyle = fl; ctx.fillRect(0, 1380, W, H - 1380);
}

function cone(ctx, x, y, a = 0.25) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 0, 0, 1380);
  g.addColorStop(0, `rgba(255,236,190,${a})`); g.addColorStop(1, 'rgba(255,236,190,0.03)');
  ctx.beginPath(); ctx.moveTo(CX - 50, 0); ctx.lineTo(CX + 50, 0); ctx.lineTo(x + 460, 1380); ctx.lineTo(x - 460, 1380); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  const pool = ctx.createRadialGradient(x, y, 20, x, y, 520);
  pool.addColorStop(0, 'rgba(255,230,170,0.22)'); pool.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = pool; ctx.fillRect(0, y - 520, W, 1040);
  ctx.restore();
}

function glitter(ctx, t, n, cx, cy, spread, a = 1) {
  const r = rng(58);
  for (let i = 0; i < n; i++) {
    const ang = r() * 6.283, d = r() * spread, ph = r() * 6.283;
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d * 0.7 + ((t * 40 * (0.3 + r())) % 200);
    const s = 3 + 5 * (0.5 + 0.5 * Math.sin(t * 7 + ph));
    ctx.save(); ctx.globalAlpha = a * (0.4 + 0.6 * Math.abs(Math.sin(t * 5 + ph)));
    ctx.translate(x, y); ctx.rotate(0.785); ctx.fillStyle = r() > 0.5 ? GOLD : '#FFFFFF';
    ctx.fillRect(-s, -s / 3, s * 2, s * 0.66); ctx.fillRect(-s / 3, -s, s * 0.66, s * 2);
    ctx.restore();
  }
}

/** A playing card that flips around its vertical axis. flip 0 = face-down, 1 = face-up. */
function card(ctx, x, y, w, h, flip, face, { rot = 0, lift = 0, tilt = 0 } = {}) {
  const ang = (1 - flip) * Math.PI;
  const sx = Math.cos(ang);
  ctx.save();
  ctx.translate(x, y - lift); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 18;
  ctx.scale(Math.abs(sx) < 0.02 ? 0.02 : Math.abs(sx), 1 + tilt);
  rr(ctx, -w / 2, -h / 2, w, h, 26);
  if (sx < 0) {
    // back
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, '#B71C3C'); g.addColorStop(1, '#5E0C20');
    ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(-w / 2 + 24, i * h / 8); ctx.lineTo(w / 2 - 24, i * h / 8 + 50); ctx.strokeStyle = 'rgba(255,211,107,0.35)'; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fillStyle = GOLD; ctx.fill();
    text(ctx, '?', 0, 22, { size: 70, weight: 900, color: RED, align: 'center' });
  } else {
    ctx.fillStyle = CREAM; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.strokeStyle = GOLD; ctx.stroke();
    face(ctx);
  }
  ctx.restore();
}

function kernelFace(ctx, flipped, w, h, col = RED, small = false) {
  const s = Math.min(w, h) * 0.26;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const v = flipped ? KER[2 - r][2 - c] : KER[r][c];
    const x = (c - 1) * s, y = (r - 1) * s + (small ? 0 : 20);
    rr(ctx, x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88, 10);
    ctx.fillStyle = v === 1 ? ROSE : 'rgba(122,15,38,0.14)'; ctx.fill();
    text(ctx, String(v), x, y + s * 0.2, { size: s * 0.58, weight: 900, color: v === 1 ? '#fff' : col, align: 'center' });
  }
}

function banner(ctx, str, y, p, col = GOLD, size = 76) {
  const k = easeOutBack(clamp(p));
  if (k <= 0) return;
  ctx.save(); ctx.translate(CX, y); ctx.scale(k, k);
  glow(ctx, col, 30, () => text(ctx, str, 0, 0, { size, weight: 900, family: 'display', color: col, align: 'center', letterSpacing: 3 }));
  ctx.restore();
}

function tophat(ctx, x, y, s, wobble = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(wobble);
  ctx.fillStyle = '#0B0B10';
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.9, s * 0.22, 0, 0, 7); ctx.fill();
  rr(ctx, -s * 0.55, -s * 1.1, s * 1.1, s * 1.1, 16); ctx.fill();
  ctx.fillStyle = ROSE; ctx.fillRect(-s * 0.55, -s * 0.38, s * 1.1, s * 0.2);
  ctx.fillStyle = '#23232F'; ctx.beginPath(); ctx.ellipse(0, -s * 1.1, s * 0.55, s * 0.12, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function pixelStrip(ctx, x, y, cell, vals, hiFrom = -1, hiN = 3, col = ROSE) {
  vals.forEach((v, i) => {
    rr(ctx, x + i * cell + 3, y, cell - 6, cell - 6, 10);
    ctx.fillStyle = i >= hiFrom && i < hiFrom + hiN ? col : 'rgba(255,244,220,0.14)'; ctx.fill();
    text(ctx, String(v), x + i * cell + cell / 2, y + cell * 0.62, { size: cell * 0.46, weight: 800, color: CREAM, align: 'center' });
  });
}

export default defineVideo({
  id: 58,
  backdrop: false,
  draw(ctx, t, env) {
    const key = env.key;
    const L = env.phase(key).local;
    curtains(ctx, t, key === 'prestige' ? easeOut(clamp(L / 1.2)) * 0.7 : 0);
    cone(ctx, CX, 800, key === 'prestige' ? 0.32 : 0.24);
    // table
    ctx.fillStyle = '#1B0A10'; rr(ctx, 120, 1180, W - 240, 24, 10); ctx.fill();

    if (key === 'pick') {
      const picked = easeInOut(clamp((env.cue('pick', 'kernel') - 0.2) / 0.8));
      const fan = easeOut(clamp(L / 0.8));
      [-1, 0, 1].forEach((i) => {
        const sel = i === 0;
        const rot = i * 0.28 * fan;
        const x = CX + i * 300 * fan, y = 760 + Math.abs(i) * 50;
        card(ctx, x, y, 270, 390, 0, (c) => kernelFace(c, false, 270, 390), { rot: sel ? rot * (1 - picked) : rot, lift: sel ? picked * 120 : 0 });
        if (sel && picked < 1) void 0;
      });
      // card flipping up on the selected one
      const fl = easeInOut(clamp((env.cue('pick', 'any') - 0.1) / 0.7));
      if (fl > 0) card(ctx, CX, 640, 330, 470, fl, (c) => kernelFace(c, false, 330, 470), { lift: 60 });
      banner(ctx, 'PICK A KERNEL', 1110, L / 0.5);
    } else if (key === 'pledge') {
      // mirror box: kernel card flipped in the box
      const bx = CX, by = 700;
      // box
      const open = clamp(L / 0.6);
      ctx.save();
      rr(ctx, bx - 330, by - 260, 660, 560, 36);
      const g = ctx.createLinearGradient(bx - 330, by, bx + 330, by);
      g.addColorStop(0, '#2B1A3F'); g.addColorStop(0.5, '#6E4B9A'); g.addColorStop(1, '#2B1A3F');
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = GOLD; ctx.stroke();
      ctx.restore();
      label(ctx, 'THE MIRROR BOX', bx, by - 290, { align: 'center', color: GOLD, size: 34, spacing: 10 });
      // mirror line
      ctx.setLineDash([14, 12]); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, by - 220); ctx.lineTo(bx, by + 260); ctx.stroke(); ctx.setLineDash([]);
      // the kernel being flipped: rotate 180 degrees (flip both axes) via cell values
      const f = easeInOut(clamp(env.cue('pledge', 'flips') / 1.0 + 0.1));
      const s = 150;
      ctx.save(); ctx.translate(bx, by + 30);
      const a = f * Math.PI;
      ctx.rotate(a);
      void open;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const v = KER[r][c];
        const x = (c - 1) * s, y = (r - 1) * s;
        rr(ctx, x - 66, y - 66, 132, 132, 16);
        ctx.fillStyle = v === 1 ? ROSE : CREAM; ctx.fill();
        ctx.save(); ctx.translate(x, y + 24); ctx.rotate(-a);
        text(ctx, String(v), 0, 0, { size: 80, weight: 900, color: v === 1 ? '#fff' : RED, align: 'center' });
        ctx.restore();
      }
      ctx.restore();
      banner(ctx, 'FLIP: TOP ↔ BOTTOM, LEFT ↔ RIGHT', 1080, env.cue('pledge', 'left') / 0.4 + 0.3, CREAM, 40);
      glitter(ctx, t, 26, bx, by, 300, f);
    } else if (key === 'turn') {
      // top hat, no flip; kernel slides over strip unflipped
      const wob = Math.sin(t * 8) * 0.04 * (1 - clamp(L / 1.2));
      tophat(ctx, CX, 1110, 150, wob);
      const slide = easeInOut(clamp((env.cue('turn', 'slides') - 0.1) / 2.0));
      const cell = 124, x0 = CX - 3.5 * cell, y0 = 560;
      pixelStrip(ctx, x0, y0, cell, [3, 1, 4, 1, 5, 9, 2], Math.floor(slide * 4.99), 3);
      const pos = slide * 4;
      ctx.save();
      ctx.translate(x0 + pos * cell + 1.5 * cell, y0 + 150);
      ctx.fillStyle = GOLD; ctx.fillRect(-cell * 1.5, -20, cell * 3, 8);
      [1, 2, 3].forEach((v, i) => {
        rr(ctx, (i - 1.5) * cell + 8, 0, cell - 16, cell - 16, 10); ctx.fillStyle = 'rgba(255,79,110,0.9)'; ctx.fill();
        text(ctx, String(v), (i - 1) * cell, 78, { size: 58, weight: 900, color: '#fff', align: 'center' });
      });
      ctx.restore();
      label(ctx, 'kernel 1 · 2 · 3 — NOT flipped', CX, 900, { align: 'center', color: GOLD, size: 34 });
      banner(ctx, 'CROSS-CORRELATION', 1000 - 0, env.cue('turn', 'correlation') / 0.4 + 0.2, ROSE, 70);
      glitter(ctx, t, 14, CX, 700, 380, 0.7);
    } else if (key === 'why') {
      // learned K vs flipped K: training finds whichever
      const a = easeOut(clamp(L / 0.6));
      const cx1 = CX - 250, cx2 = CX + 250;
      ctx.save(); ctx.globalAlpha = a;
      card(ctx, cx1, 640, 340, 480, 1, (c) => kernelFace(c, false, 340, 480));
      card(ctx, cx2, 640, 340, 480, 1, (c) => kernelFace(c, true, 340, 480));
      ctx.restore();
      label(ctx, 'what it learned', cx1, 930, { align: 'center', color: GOLD, size: 32 });
      label(ctx, 'what a flip needs', cx2, 930, { align: 'center', color: GOLD, size: 32 });
      const eq = easeOutBack(clamp(env.cue('why', 'learn') / 0.5 + 0.1));
      banner(ctx, 'TRAINING JUST LEARNS IT', 1040, eq, CREAM, 50);
      banner(ctx, 'no one can tell', 1110, env.cue('why', 'tell') / 0.4 + 0.1, ROSE, 62);
      glitter(ctx, t, 10, CX, 640, 420, 0.5);
    } else if (key === 'backprop') {
      const a = easeOut(clamp(L / 0.5));
      const row = (y, head, line1, tag, col, p) => {
        ctx.save(); ctx.globalAlpha = clamp(p);
        rr(ctx, 90, y, W - 180, 320, 30);
        ctx.fillStyle = 'rgba(20,4,12,0.78)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
        label(ctx, head, 130, y + 62, { color: col, size: 32, spacing: 6 });
        text(ctx, line1, 130, y + 170, { size: 56, weight: 800, family: 'mono', color: CREAM });
        text(ctx, tag, 130, y + 260, { size: 62, weight: 900, color: col });
        ctx.restore();
      };
      row(300, 'KERNEL GRADIENT', 'x  ⋆  ∂L/∂y', 'cross-correlation', GOLD, a);
      const p2 = clamp(env.cue('backprop', 'input') / 0.5 + 0.2);
      row(660, 'INPUT GRADIENT', '∂L/∂y  ∗  flip(W)', 'true convolution', ROSE, p2);
      const sp = easeOutBack(clamp(env.cue('backprop', 'hides') / 0.5));
      if (sp > 0) { ctx.save(); ctx.translate(CX, 1090); ctx.scale(sp, sp); text(ctx, 'the flip hides here', 0, 0, { size: 62, weight: 900, color: GOLD, align: 'center' }); ctx.restore(); }
    } else {
      // prestige: giant card flips CONVOLUTION -> CROSS-CORRELATION, ta-da
      const fl = easeInOut(clamp((env.cue('prestige', 'prestige') - 0.2) / 0.9));
      card(ctx, CX, 640, 700, 760, fl, (c) => {
        text(c, 'it was', 0, -230, { size: 60, weight: 700, color: RED, align: 'center' });
        text(c, 'a naming', 0, -110, { size: 108, weight: 900, color: RED, align: 'center', letterSpacing: -2 });
        text(c, 'SCANDAL', 0, 20, { size: 126, weight: 900, color: ROSE, align: 'center', letterSpacing: -2 });
        text(c, 'conv2d = cross-correlation', 0, 160, { size: 44, weight: 800, family: 'mono', color: RED, align: 'center' });
        c.beginPath(); c.arc(0, 270, 44, 0, 7); c.fillStyle = GOLD; c.fill();
        text(c, '★', 0, 290, { size: 56, weight: 900, color: RED, align: 'center' });
      }, { lift: 0 });
      const ta = easeOutBack(clamp((env.cue('prestige', 'scandal') - 0.3) / 0.5));
      if (ta > 0) {
        ctx.save(); ctx.translate(CX + 240, 1070); ctx.rotate(-0.12); ctx.scale(ta, ta);
        glow(ctx, GOLD, 30, () => text(ctx, 'ta-da!', 0, 0, { size: 150, weight: 900, color: GOLD, align: 'center', letterSpacing: -4 }));
        ctx.restore();
      }
      glitter(ctx, t, 60, CX, 600, 520, clamp(fl * 1.5));
    }
    vignette(ctx, 0.75);
    grain(ctx, t, 0.05);
    void lerp;
  },
});
