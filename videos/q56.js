// Q56 · "Who started the rumour?" — format: telephone-game. Warm group-chat world, avatars, widening cone.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeOutBack, easeInOut,
  glow, grain, vignette, rr, text, label, rng, counter,
} from '../lib/kit.js';

const CX = W / 2;
const WARM = ['#FF8A5B', '#FFC23D', '#FF5E8A', '#FFAE7A', '#E9A1FF', '#FFD98A', '#FF7A6B', '#F7B267', '#FF9EBB'];
const CONE = '#FFD23F';
const FACES = ['#F4C7A1', '#D9A066', '#8D5A3B', '#F1D3B5', '#C68642', '#E0AC69', '#A86B45', '#FFDBB0', '#7A4A30'];

/** Pyramid configs: rows[0] = input row (bottom). k = kernel size, s = stride per layer. */
const CFG = {
  k3: { k: 3, s: [1, 1, 1], n: [7, 5, 3, 1] },
  k5: { k: 5, s: [1, 1], n: [9, 5, 1] },
  st: { k: 3, s: [2, 2], n: [7, 3, 1] },
};
const Y0 = 960, DY = 180;
const spOf = (cfg) => Math.min(130, 860 / (cfg.n[0] - 1));

const nodePos = (cfg, r, i) => {
  const n = cfg.n[r];
  const SP = spOf(cfg);
  const span = (cfg.n[0] - 1) * SP;
  // keep every node centred over its children
  const cs = cfg.s.slice(0, r).reduce((a, b) => a * b, 1);
  const off = r === 0 ? 0 : (cfg.k - 1) / 2;
  let x;
  if (r === 0) x = CX - span / 2 + i * SP;
  else {
    const first = cfg.s.slice(0, r).reduce((acc, st, rr2) => acc, 0);
    void first; void cs; void off;
    // position = mean of children positions
    const st = cfg.s[r - 1];
    let sum = 0;
    for (let c = 0; c < cfg.k; c++) sum += nodePos(cfg, r - 1, i * st + c).x;
    x = sum / cfg.k;
  }
  return { x, y: Y0 - r * DY };
};

function avatar(ctx, x, y, r, i, { mood = 0, hot = 0, t = 0, ring = null }) {
  const bob = Math.sin(t * 2 + i) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  if (ring) {
    glow(ctx, ring, 26, () => { ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, 7); ctx.lineWidth = 7; ctx.strokeStyle = ring; ctx.stroke(); });
  }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7);
  ctx.fillStyle = hot > 0 ? CONE : WARM[i % WARM.length];
  ctx.fill();
  // face
  ctx.fillStyle = FACES[(i * 5) % FACES.length];
  ctx.beginPath(); ctx.arc(0, 4, r * 0.62, 0, 7); ctx.fill();
  ctx.fillStyle = '#2A1218';
  ctx.beginPath(); ctx.arc(-r * 0.22, 0, r * 0.07, 0, 7); ctx.arc(r * 0.22, 0, r * 0.07, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2A1218'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood > 0) ctx.arc(0, r * 0.14, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
  else { ctx.moveTo(-r * 0.15, r * 0.3); ctx.lineTo(r * 0.15, r * 0.3); }
  ctx.stroke();
  ctx.restore();
}

function bubble(ctx, x, y, str, alpha = 1, size = 38) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `800 ${size}px sans-serif`;
  const w = Math.max(80, ctx.measureText(str).width + 44);
  rr(ctx, x - w / 2, y - 64, w, 62, 28);
  ctx.fillStyle = '#FFF3E0'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 10, y - 4); ctx.lineTo(x, y + 14); ctx.lineTo(x + 12, y - 4); ctx.fill();
  text(ctx, str, x, y - 20, { size, weight: 800, color: '#3A1B12', align: 'center' });
  ctx.restore();
}

/** The cone: which nodes (row r, index i) lie under the top node, as sets of index ranges. */
function coneRange(cfg, topRow, topIdx, r) {
  let lo = topIdx, hi = topIdx;
  for (let q = topRow; q > r; q--) {
    const st = cfg.s[q - 1];
    lo = lo * st; hi = hi * st + cfg.k - 1;
  }
  return [lo, hi];
}

/** Draw the whole pyramid with `reach` rows lit (float, 0..rows). */
function pyramid(ctx, t, cfg, reach, opts = {}) {
  const rows = cfg.n.length;
  const top = rows - 1;
  // links
  for (let r = 1; r < rows; r++) {
    for (let i = 0; i < cfg.n[r]; i++) {
      const a = nodePos(cfg, r, i);
      for (let c = 0; c < cfg.k; c++) {
        const b = nodePos(cfg, r - 1, i * cfg.s[r - 1] + c);
        const [lo, hi] = coneRange(cfg, top, 0, r);
        const inCone = i >= lo && i <= hi && reach >= top - r + 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y + 40); ctx.lineTo(b.x, b.y - 40);
        ctx.strokeStyle = inCone ? CONE : 'rgba(255,230,200,0.12)';
        ctx.lineWidth = inCone ? 5 : 2;
        ctx.stroke();
      }
    }
  }
  // wide translucent cone
  const k = clamp(reach / top);
  if (reach > 0) {
    const g = ctx.createLinearGradient(0, Y0, 0, Y0 - top * DY);
    g.addColorStop(0, 'rgba(255,210,63,0.30)'); g.addColorStop(1, 'rgba(255,210,63,0.04)');
    const topP = nodePos(cfg, top, 0);
    const [lo, hi] = coneRange(cfg, top, 0, 0);
    const lx = nodePos(cfg, 0, lo).x - 62, rx = nodePos(cfg, 0, hi).x + 62;
    ctx.save();
    ctx.globalAlpha = Math.min(1, reach);
    ctx.beginPath(); ctx.moveTo(topP.x - 50, topP.y); ctx.lineTo(rx, Y0 + 50); ctx.lineTo(lx, Y0 + 50); ctx.lineTo(topP.x + 50, topP.y);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }
  void k;
  // nodes
  for (let r = rows - 1; r >= 0; r--) {
    for (let i = 0; i < cfg.n[r]; i++) {
      const p = nodePos(cfg, r, i);
      const [lo, hi] = coneRange(cfg, top, 0, r);
      const hot = i >= lo && i <= hi && reach >= top - r ? 1 : 0;
      const rad = r === top ? 52 : 44;
      avatar(ctx, p.x, p.y, rad, r * 4 + i, { mood: hot, hot, t, ring: r === top ? '#FFF3E0' : null });
    }
  }
  return coneRange(cfg, top, 0, 0);
}

function counterBadge(ctx, n, y, ring, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, CX - 330, y, 660, 150, 40);
  ctx.fillStyle = 'rgba(40,14,22,0.88)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = CONE; ctx.stroke();
  label(ctx, 'who could have started this?', CX, y + 46, { align: 'center', color: '#FFE3B8', size: 30, spacing: 3 });
  glow(ctx, CONE, 24, () => text(ctx, String(n), CX, y + 128, { size: 92, weight: 800, color: CONE, align: 'center' }));
  ctx.restore();
}

function background(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3A1030'); g.addColorStop(0.45, '#4A1A2A'); g.addColorStop(0.75, '#2A0F18'); g.addColorStop(1, '#0E0508');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(56);
  // floating chat-bubble ghosts
  for (let i = 0; i < 14; i++) {
    const x = r() * W, sp = 8 + r() * 12, y = ((r() * H - t * sp) % (H + 200) + H + 200) % (H + 200) - 100;
    ctx.save(); ctx.globalAlpha = 0.07;
    rr(ctx, x, y, 90 + r() * 90, 52, 24); ctx.fillStyle = '#FFB77A'; ctx.fill();
    ctx.restore();
  }
  const rg = ctx.createRadialGradient(CX, 520, 50, CX, 520, 900);
  rg.addColorStop(0, 'rgba(255,170,90,0.20)'); rg.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
}

function header(ctx, str, sub) {
  rr(ctx, 72, 150, W - 144, 96, 30);
  ctx.fillStyle = 'rgba(255,240,220,0.10)'; ctx.fill();
  ctx.beginPath(); ctx.arc(130, 198, 30, 0, 7); ctx.fillStyle = CONE; ctx.fill();
  text(ctx, str, 186, 190, { size: 40, weight: 800, color: '#FFF3E0' });
  text(ctx, sub, 186, 228, { size: 26, weight: 600, color: '#E7B9A0' });
}

export default defineVideo({
  id: 56,
  backdrop: false,
  draw(ctx, t, env) {
    background(ctx, t);
    const key = env.key;
    const L = env.phase(key).local;
    const hold = (k) => (k < 0 ? 0 : k);
    let cfg = CFG.k3, reach = 0, badge = null, sub = 'rumour mill · 7 friends';
    const rows3 = 3;
    if (key === 'hook') {
      // question mark dims everything, nodes light up bottom-up like a ripple
      reach = clamp(L / 2.2) * rows3;
      sub = 'someone whispered a rumour';
      badge = '?';
    } else if (key === 'one') {
      const c = env.cue('one', 'three') ;
      reach = 0; cfg = { k: 3, s: [1, 1, 1], n: [7, 5, 3, 1] };
      const k1 = clamp(env.cue('one', 'one') / 0.8 + 0.2);
      reach = 0;
      badge = hold(c) > 0 || env.cue('one', 'people') > 0 ? 3 : null;
      void k1;
    } else if (key === 'two') {
      reach = 0; badge = env.cue('two', 'five') > 0 ? 5 : env.cue('two', 'nine') > 0 ? 9 : null;
    } else if (key === 'three') {
      badge = env.cue('three', 'seven') > -0.2 ? 7 : null;
    } else if (key === 'formula') {
      badge = 7;
    } else if (key === 'five') {
      cfg = CFG.k5; sub = 'bigger ears · five neighbours'; badge = env.cue('five', 'nine') > 0 ? 9 : null;
    } else if (key === 'stride') {
      cfg = CFG.st; sub = 'skipping voices · stride two'; badge = env.cue('stride', 'seven') > 0 ? 7 : null;
    } else if (key === 'lock') {
      badge = 7;
    }
    // reach per beat (rows lit from the top)
    const top = cfg.n.length - 1;
    const stepP = (cue0) => clamp(cue0 / 0.6);
    if (key === 'one') reach = 0.001 + stepP(env.cue('one', 'rule') + 0.3) * 1;
    if (key === 'two') reach = 1 + stepP(env.cue('two', 'pass') + 0.2);
    if (key === 'three') reach = 2 + stepP(env.cue('three', 'one') + 0.2);
    if (key === 'formula') reach = 3;
    if (key === 'five') reach = stepP(env.cue('five', 'try') + 0.3) + stepP(env.cue('five', 'two') - 0.2);
    if (key === 'stride') reach = stepP(env.cue('stride', 'skip') + 0.3) + stepP(env.cue('stride', 'second') - 0.1);
    if (key === 'lock') reach = top;
    reach = Math.min(reach, top);
    if (key === 'hook') reach = clamp(L / 2.0) * top;

    header(ctx, 'rumour_mill', sub);
    const range = pyramid(ctx, t, cfg, reach, {});
    // top node speech bubble
    const tp = nodePos(cfg, top, 0);
    if (key === 'hook') bubble(ctx, tp.x, tp.y - 70, '...psst... guess who?', clamp(L / 0.6));
    else bubble(ctx, tp.x, tp.y - 70, 'wait, WHAT?', clamp(L / 0.6) * (key === 'lock' ? 1 : 0.0));
    // bottom row label
    
    if (badge != null) counterBadge(ctx, badge, 1050, CONE, 1);
    // formula chip
    const fy = 262;
    if (key === 'formula' || key === 'five' || key === 'stride' || key === 'lock') {
      const str = key === 'formula' ? '1 + 2 + 2 + 2 = 7' : key === 'five' ? '1 + 4 + 4 = 9' : key === 'stride' ? '1 + 2 + 2 × 2 = 7' : 'R = 1 + Σ (k − 1)';
      rr(ctx, CX - 330, fy, 660, 100, 30);
      ctx.fillStyle = 'rgba(255,243,224,0.92)'; ctx.fill();
      text(ctx, str, CX, fy + 70, { size: 54, weight: 800, family: 'mono', color: '#3A1B12', align: 'center', alpha: clamp(L / 0.4) });
    }
    if (key === 'one' || key === 'two' || key === 'three') {
      const msg = key === 'one' ? 'pass 1 · hears 3 neighbours' : key === 'two' ? 'pass 2 · neighbours overlap' : 'pass 3 · one more step out';
      rr(ctx, CX - 400, fy, 800, 90, 30);
      ctx.fillStyle = 'rgba(255,243,224,0.92)'; ctx.fill();
      text(ctx, msg, CX, fy + 62, { size: 44, weight: 800, color: '#3A1B12', align: 'center' });
    }
    if (key === 'lock') {
      const p = easeOutBack(clamp(L / 0.6));
      ctx.save(); ctx.translate(CX, 1190 - 20); ctx.scale(p, p);
      text(ctx, '', 0, 0);
      ctx.restore();
    }
    void counter; void lerp; void easeOut; void easeInOut; void range;
    vignette(ctx, 0.7);
    grain(ctx, t, 0.04);
  },
});
