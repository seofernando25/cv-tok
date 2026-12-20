// Q215 · "Lockheed Martin interview quiz" — format: interview-quiz.
// Interactive quiz: pauses at question beat for user answer.
import {
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, rr, text, glow, grain, vignette,
} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const DISPLAY = "'Bricolage Grotesque', var(--display), sans-serif";
const BG0 = '#0A1228';
const BG1 = '#142048';
const INK = '#EDF4FF';
const DIM = '#6B7A99';
const ACCENT = '#005EB8';
const GREEN = '#3DF29A';
const RED = '#FF4D6A';
const AMBER = '#FFC23D';

function paintBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BG1); g.addColorStop(0.5, BG0); g.addColorStop(1, '#030508');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // grid floor (brighter)
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 20; i++) {
    const y = 1000 + i * i * 3;
    if (y > H) break;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 60, 1000);
    ctx.lineTo(W / 2 + i * 200, H);
    ctx.stroke();
  }
  // floating particles
  for (let i = 0; i < 40; i++) {
    const px = ((i * 137.5 + t * 30) % (W + 100)) - 50;
    const py = ((i * 89.3 + t * 20) % (H + 100)) - 50;
    ctx.fillStyle = `rgba(255,255,255,${0.06 + 0.04 * Math.sin(t * 2 + i)})`;
    ctx.beginPath(); ctx.arc(px, py, 2 + (i % 3), 0, 7); ctx.fill();
  }
  // accent glow orb
  const orbX = W / 2 + Math.sin(t * 0.5) * 200;
  const orbY = 400 + Math.cos(t * 0.3) * 100;
  const orb = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, 300);
  orb.addColorStop(0, `#005EB822`);
  orb.addColorStop(1, `#005EB800`);
  ctx.fillStyle = orb; ctx.fillRect(0, 0, W, H);
}

function drawResultBadges(ctx, env) {
  if (!env.quizAnswer) return;
  const opts = env.entry.content.quiz?.options || [];
  opts.forEach((opt, i) => {
    const letter = opt.letter.toLowerCase();
    const reached = env.reached(`opt-${letter}`) || env.reached(`opt-${letter}-0`);
    if (!reached) return;
    const isCorrect = opt.correct;
    const isPicked = env.quizAnswer === opt.letter;
    const y = 300 + i * 140;
    ctx.save();
    const bgColor = isCorrect ? 'rgba(61,242,154,0.15)' : isPicked ? 'rgba(255,77,106,0.15)' : 'rgba(255,255,255,0.05)';
    const borderColor = isCorrect ? GREEN : isPicked ? RED : 'rgba(255,255,255,0.1)';
    ctx.fillStyle = bgColor; ctx.strokeStyle = borderColor;
    ctx.lineWidth = isCorrect || isPicked ? 3 : 1;
    rr(ctx, 80, y, W - 160, 110, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isCorrect ? GREEN : isPicked ? RED : DIM;
    ctx.beginPath(); ctx.arc(130, y + 55, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = `800 28px ${DISPLAY}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(opt.letter, 130, y + 55);
    if (isCorrect) {
      ctx.fillStyle = GREEN; ctx.font = `800 32px ${MONO}`; ctx.textAlign = 'left';
      ctx.fillText('CORRECT', 180, y + 50);
    } else if (isPicked) {
      ctx.fillStyle = RED; ctx.font = `800 32px ${MONO}`; ctx.textAlign = 'left';
      ctx.fillText('YOUR PICK', 180, y + 50);
    }
    ctx.fillStyle = INK; ctx.font = `600 22px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const words = opt.text.split(' ');
    let line = ''; let ly = y + (isCorrect || isPicked ? 80 : 55);
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > W - 320) { ctx.fillText(line, 180, ly); line = w; ly += 28; }
      else line = test;
    }
    if (line) ctx.fillText(line, 180, ly);
    ctx.restore();
  });
}

export default defineVideo({
  id: 215,
  backdrop: false,
  draw(ctx, t, env) {
    paintBg(ctx, t);
    const hookPh = env.phase('hook');
    const questionPh = env.phase('question');
    const outroPh = env.phase('outro');

    // Hook: company name + INTERVIEW QUESTION
    if (hookPh.active || env.t < 3) {
      const a = clamp(hookPh.p * 2);
      ctx.save(); ctx.globalAlpha = a;
      glow(ctx, ACCENT, 40, () => {
        text(ctx, 'LOCKHEED MARTIN', W / 2, 400, { size: 110, weight: 800, family: 'display', color: INK, align: 'center' });
      });
      text(ctx, 'INTERVIEW', W / 2, 540, { size: 110, weight: 800, family: 'display', color: ACCENT, align: 'center' });
      text(ctx, 'QUESTION', W / 2, 680, { size: 110, weight: 800, family: 'display', color: INK, align: 'center' });
      ctx.restore();
    }

    // Setup: scenario text
    if (env.t >= 3 && questionPh.raw < 0) {
      ctx.save();
      ctx.fillStyle = INK; ctx.font = `700 40px ${DISPLAY}`; ctx.textAlign = 'center';
      const scenario = `your satellite processes imagery on orbit with limited power`;
      const words = scenario.split(' ');
      let line = ''; let y = 500;
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > W - 200) { ctx.fillText(line, W/2, y); line = w; y += 56; }
        else line = test;
      }
      if (line) ctx.fillText(line, W/2, y);
      ctx.restore();
    }

    // Question: show the question text
    if (questionPh.raw >= 0 && !env.quizAnswer) {
      const a = clamp(questionPh.p * 2);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = INK; ctx.font = `800 44px ${DISPLAY}`; ctx.textAlign = 'center';
      const q = `When is forward-mode automatic differentiation more efficien`;
      const words = q.split(' ');
      let line = ''; let y = 500;
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > W - 200) { ctx.fillText(line, W/2, y); line = w; y += 60; }
        else line = test;
      }
      if (line) ctx.fillText(line, W/2, y);
      ctx.fillStyle = AMBER; ctx.font = `800 36px ${MONO}`;
      ctx.fillText('Pick an answer below', W/2, y + 100);
      ctx.restore();
    }

    // After answer: result badges
    if (env.quizAnswer) drawResultBadges(ctx, env);

    // Outro — always render a persistent footer so canvas is never blank
    {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, H - 80, W, 80);
      ctx.fillStyle = DIM; ctx.font = `600 24px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillText('Lockheed Martin · cv.tok interview series', W/2, H - 35);
      ctx.restore();
    }

    // Outro: big answer reveal
    if (outroPh.raw >= 0) {
      const a = clamp(outroPh.p * 2);
      ctx.save(); ctx.globalAlpha = a;
      // bright accent background for outro
      const og = ctx.createLinearGradient(0, 0, 0, H);
      og.addColorStop(0, `#005EB833`); og.addColorStop(1, `#005EB811`);
      ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = GREEN; ctx.font = `800 72px ${DISPLAY}`; ctx.textAlign = 'center';
      ctx.fillText('Answer: A', W/2, 600);
      ctx.fillStyle = INK; ctx.font = `600 36px ${MONO}`;
      ctx.fillText('Now you know.', W/2, 720);
      ctx.restore();
    }

    vignette(ctx, 0.4); grain(ctx, t, 0.03);
  },
});
