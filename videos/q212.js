// Q212 · "Anduril interview quiz" — format: interview-quiz.
// Interactive quiz: pauses at question beat for user answer.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rr, text, glow, grain, vignette,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const DISPLAY = "'Bricolage Grotesque', var(--display), sans-serif";
const BG0 = '#0A1228';
const BG1 = '#142048';
const INK = '#EDF4FF';
const DIM = '#8B9ABB';
const ACCENT = '#FF5C38';
const GREEN = '#3DF29A';
const RED = '#FF4D6A';
const AMBER = '#FFC23D';
const CYAN = '#4DD8FF';

// ── background: dark tech lab with animated grid and particles ──
function paintBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BG1); g.addColorStop(0.4, BG0); g.addColorStop(1, '#030508');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // perspective grid floor
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 24; i++) {
    const y = 900 + i * i * 2.2;
    if (y > H) break;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 50, 900);
    ctx.lineTo(W / 2 + i * 180, H);
    ctx.stroke();
  }

  // floating data particles
  for (let i = 0; i < 50; i++) {
    const px = ((i * 137.5 + t * 40) % (W + 100)) - 50;
    const py = ((i * 89.3 + t * 25) % (H + 100)) - 50;
    const size = 2 + (i % 4);
    ctx.fillStyle = `rgba(${i % 3 === 0 ? '77,168,255' : i % 3 === 1 ? '61,242,154' : '255,255,255'},${0.08 + 0.05 * Math.sin(t * 2 + i)})`;
    ctx.beginPath(); ctx.arc(px, py, size, 0, 7); ctx.fill();
  }

  // animated accent orb
  const orbX = W / 2 + Math.sin(t * 0.4) * 250;
  const orbY = 350 + Math.cos(t * 0.3) * 120;
  const orb = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, 350);
  orb.addColorStop(0, `#FF5C3830`);
  orb.addColorStop(0.5, `#FF5C3815`);
  orb.addColorStop(1, `#FF5C3800`);
  ctx.fillStyle = orb; ctx.fillRect(0, 0, W, H);

  // scanning line effect
  const scanY = (t * 80) % H;
  const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
  scanGrad.addColorStop(0, 'rgba(255,255,255,0)');
  scanGrad.addColorStop(0.5, `#FF5C3808`);
  scanGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = scanGrad; ctx.fillRect(0, scanY - 40, W, 80);
}

// ── company badge ──
function drawCompanyBadge(ctx, x, y, scale, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // hexagon badge
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * 80;
    const py = Math.sin(a) * 80;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = `#FF5C3822`;
  ctx.fill();
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 3; ctx.stroke();

  // inner glow
  const ig = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
  ig.addColorStop(0, `#FF5C3844`); ig.addColorStop(1, `#FF5C3800`);
  ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 7); ctx.fill();

  ctx.restore();
}

// ── animated neural network graphic ──
function drawNeuralNet(ctx, cx, cy, t, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const layers = [4, 6, 6, 3];
  const layerGap = 140;
  const nodeGap = 50;
  const startX = cx - (layers.length - 1) * layerGap / 2;

  // draw connections
  ctx.strokeStyle = `#FF5C3818`; ctx.lineWidth = 1;
  for (let l = 0; l < layers.length - 1; l++) {
    const x1 = startX + l * layerGap;
    const x2 = startX + (l + 1) * layerGap;
    for (let n1 = 0; n1 < layers[l]; n1++) {
      for (let n2 = 0; n2 < layers[l + 1]; n2++) {
        const y1 = cy + (n1 - (layers[l] - 1) / 2) * nodeGap;
        const y2 = cy + (n2 - (layers[l + 1] - 1) / 2) * nodeGap;
        const pulse = 0.3 + 0.7 * Math.max(0, Math.sin(t * 3 - l * 0.5 - n1 * 0.2));
        ctx.strokeStyle = `#FF5C38${Math.floor(pulse * 30).toString(16).padStart(2, '0')}`;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
  }

  // draw nodes
  for (let l = 0; l < layers.length; l++) {
    const x = startX + l * layerGap;
    for (let n = 0; n < layers[l]; n++) {
      const y = cy + (n - (layers[l] - 1) / 2) * nodeGap;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4 + l + n * 0.5);
      ctx.fillStyle = l === 0 ? CYAN : l === layers.length - 1 ? AMBER : ACCENT;
      ctx.globalAlpha = alpha * (0.4 + 0.6 * pulse);
      ctx.beginPath(); ctx.arc(x, y, 10 + pulse * 4, 0, 7); ctx.fill();
      ctx.globalAlpha = alpha;
    }
  }
  ctx.restore();
}

// ── option result badges (shown after user answers) ──
function drawResultBadges(ctx, env) {
  if (!env.quizAnswer) return;
  const opts = env.entry.content.quiz?.options || [];
  opts.forEach((opt, i) => {
    const letter = opt.letter.toLowerCase();
    const reached = env.reached(`opt-${letter}`) || env.reached(`opt-${letter}-0`);
    if (!reached) return;
    const isCorrect = opt.correct;
    const isPicked = env.quizAnswer === opt.letter;
    const y = 280 + i * 160;
    ctx.save();
    const bgColor = isCorrect ? 'rgba(61,242,154,0.18)' : isPicked ? 'rgba(255,77,106,0.18)' : 'rgba(255,255,255,0.06)';
    const borderColor = isCorrect ? GREEN : isPicked ? RED : 'rgba(255,255,255,0.15)';
    ctx.fillStyle = bgColor; ctx.strokeStyle = borderColor;
    ctx.lineWidth = isCorrect || isPicked ? 4 : 2;
    rr(ctx, 60, y, W - 120, 130, 20); ctx.fill(); ctx.stroke();
    // letter circle
    ctx.fillStyle = isCorrect ? GREEN : isPicked ? RED : DIM;
    ctx.beginPath(); ctx.arc(120, y + 65, 36, 0, 7); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = `800 36px ${DISPLAY}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(opt.letter, 120, y + 65);
    // result label
    if (isCorrect) {
      ctx.fillStyle = GREEN; ctx.font = `800 36px ${MONO}`; ctx.textAlign = 'left';
      ctx.fillText('CORRECT', 180, y + 50);
    } else if (isPicked) {
      ctx.fillStyle = RED; ctx.font = `800 36px ${MONO}`; ctx.textAlign = 'left';
      ctx.fillText('YOUR PICK', 180, y + 50);
    }
    // option text (larger)
    ctx.fillStyle = INK; ctx.font = `600 28px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const words = opt.text.split(' ');
    let line = ''; let ly = y + (isCorrect || isPicked ? 95 : 65);
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > W - 280) { ctx.fillText(line, 180, ly); line = w; ly += 36; }
      else line = test;
    }
    if (line) ctx.fillText(line, 180, ly);
    ctx.restore();
  });
}

export default defineVideo({
  id: 212,
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);
    const hookPh = env.phase('hook');
    const questionPh = env.phase('question');
    const outroPh = env.phase('outro');

    // Hook: company badge + big text + neural net
    if (env.t < 3.5) {
      const a = clamp(hookPh.p * 2.5);
      ctx.save(); ctx.globalAlpha = a;

      drawCompanyBadge(ctx, W / 2, 280, 1.2, a);
      drawNeuralNet(ctx, W / 2, 750, t, a * 0.6);

      glow(ctx, ACCENT, 50, () => {
        text(ctx, 'ANDURIL', W / 2, 480, { size: 130, weight: 800, family: 'display', color: INK, align: 'center' });
      });
      text(ctx, 'INTERVIEW', W / 2, 630, { size: 130, weight: 800, family: 'display', color: ACCENT, align: 'center' });
      text(ctx, 'QUESTION', W / 2, 780, { size: 130, weight: 800, family: 'display', color: INK, align: 'center' });
      ctx.restore();
    }

    // Setup: scenario with large text + neural net visual
    if (env.t >= 3.5 && questionPh.raw < 0) {
      const a = clamp((env.t - 3.5) * 1.5);
      ctx.save(); ctx.globalAlpha = a;

      drawNeuralNet(ctx, W / 2, 350, t, a * 0.4);
      drawCompanyBadge(ctx, W / 2, 200, 0.7, a);

      ctx.fillStyle = ACCENT; ctx.font = `800 32px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillText('ANDURIL · DEFENSE', W / 2, 520);

      ctx.fillStyle = INK; ctx.font = `700 56px ${DISPLAY}`; ctx.textAlign = 'center';
      const words = `your drone must detect threats at the edge with no cloud`.split(' ');
      let line = ''; let y = 640;
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > W - 160) { ctx.fillText(line, W/2, y); line = w; y += 72; }
        else line = test;
      }
      if (line) ctx.fillText(line, W/2, y);
      ctx.restore();
    }

    // Question: BIG text + visual
    if (questionPh.raw >= 0 && !env.quizAnswer) {
      const a = clamp(questionPh.p * 2.5);
      ctx.save(); ctx.globalAlpha = a;

      drawNeuralNet(ctx, W / 2, 300, t, a * 0.3);

      // question banner
      ctx.fillStyle = `#FF5C3818`;
      rr(ctx, 60, 480, W - 120, 400, 24); ctx.fill();
      ctx.strokeStyle = `#FF5C3844`; ctx.lineWidth = 2; ctx.stroke();

      ctx.fillStyle = AMBER; ctx.font = `800 28px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillText('INTERVIEW QUESTION', W / 2, 540);

      ctx.fillStyle = INK; ctx.font = `800 64px ${DISPLAY}`; ctx.textAlign = 'center';
      const words = `In Assignment 3's multi-task loss \mathcal{L}_{\text{cls}} + \lambda \mathcal{L}_{\text{box}}, why is a scaling weight \lambda needed alongside Smooth L1 box regression?`.split(' ');
      let line = ''; let y = 640;
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > W - 200) { ctx.fillText(line, W/2, y); line = w; y += 80; }
        else line = test;
      }
      if (line) ctx.fillText(line, W/2, y);

      ctx.fillStyle = AMBER; ctx.font = `800 40px ${MONO}`;
      ctx.fillText('Pick an answer below', W/2, 950);
      ctx.restore();
    }

    // After answer: result badges
    if (env.quizAnswer) drawResultBadges(ctx, env);

    // Persistent footer
    {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, H - 70, W, 70);
      ctx.fillStyle = DIM; ctx.font = `600 24px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillText('Anduril · cv.tok interview series', W/2, H - 30);
      ctx.restore();
    }

    // Outro: big answer reveal
    if (outroPh.raw >= 0) {
      const a = clamp(outroPh.p * 2.5);
      ctx.save(); ctx.globalAlpha = a;
      const og = ctx.createLinearGradient(0, 0, 0, H);
      og.addColorStop(0, `#FF5C3840`); og.addColorStop(1, `#FF5C3815`);
      ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);

      drawCompanyBadge(ctx, W / 2, 350, 1.0, a);

      ctx.fillStyle = GREEN; ctx.font = `800 96px ${DISPLAY}`; ctx.textAlign = 'center';
      ctx.fillText('Answer: A', W/2, 620);
      ctx.fillStyle = INK; ctx.font = `600 44px ${MONO}`;
      ctx.fillText('Now you know.', W/2, 740);
      ctx.restore();
    }

    vignette(ctx, 0.35); grain(ctx, t, 0.025);
  },
});
