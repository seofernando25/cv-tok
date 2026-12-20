#!/usr/bin/env python3
"""Generate interactive quiz videos from MCQs in data/questions.json.

Each quiz is framed as a fake tech-company interview question.
Creates content/q2NN.json + videos/q2NN.js + data entries.

Usage: python3 tools/gen_quiz.py [--start 202] [--count 10]
"""
import json, sys, os, random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

COMPANIES = [
    {"name": "Tesla", "color": "#E82127", "domain": "self-driving perception",
     "scenario": "your perception team needs to detect pedestrians in rain at night"},
    {"name": "Google", "color": "#4DA8FF", "domain": "mobile ML",
     "scenario": "your model must run real-time on a phone with no GPU"},
    {"name": "Nvidia", "color": "#76B900", "domain": "GPU inference",
     "scenario": "you are optimizing a vision model for tensor core throughput"},
    {"name": "Amazon", "color": "#FF9900", "domain": "warehouse robotics",
     "scenario": "your robot needs to grasp objects from a cluttered bin"},
    {"name": "Microsoft", "color": "#00A4EF", "domain": "cloud AI",
     "scenario": "you are serving a vision API to millions of users"},
    {"name": "Meta", "color": "#0866FF", "domain": "AR/VR",
     "scenario": "your headset needs to track hands in real time"},
    {"name": "Anduril", "color": "#FF5C38", "domain": "defense",
     "scenario": "your drone must detect threats at the edge with no cloud"},
    {"name": "Lockheed Martin", "color": "#005EB8", "domain": "aerospace",
     "scenario": "your satellite processes imagery on orbit with limited power"},
    {"name": "Apple", "color": "#A2AAAD", "domain": "on-device ML",
     "scenario": "your neural engine runs vision models on device"},
    {"name": "Waymo", "color": "#00A7E1", "domain": "autonomous driving",
     "scenario": "your car must fuse lidar and camera in real time"},
]

COMMENT_TEMPLATES = [
    ("grad.student.wav", "{letter} because {reason}?? am I cook", 200),
    ("notsurejustguessing", "{letter}?? {wrong_reason} right", 80),
    ("interview_prep_acct", "my interviewer asked this exact question last week. i said '{wrong_answer}' and he just stared at me for 10 seconds", 800),
    ("deep_fried_weights", "{letter} sounds like something a {buzzword} would do. throwing up a little", 40),
    ("tech_lead_energy", "as someone who has shipped {topic} to production: {letter} is the only answer that makes sense", 500),
    ("phd_procrastinating", "ok but what if we just used more GPUs", 300),
    ("stack_overflow_copy", "this is literally just {topic} but with extra steps", 150),
]

BUZZWORDS = ["blockchain", "quantum", "Haar cascade", "SVM", "random forest", "XGBoost", "LSTM"]

def pick_company(mcq_id, used):
    """Pick a company not yet used, seeded by mcq_id for determinism."""
    rng = random.Random(mcq_id * 7919)
    available = [c for c in COMPANIES if c["name"] not in used]
    if not available:
        available = COMPANIES
    return rng.choice(available)

def generate_comments(mcq, company, correct_letter):
    """Generate creative fake comments with guesses."""
    rng = random.Random(mcq["id"] * 104729)
    comments = []
    wrong_letters = [o["letter"] for o in mcq["options"] if o["letter"] != correct_letter]
    
    for i, (user, template, likes) in enumerate(COMMENT_TEMPLATES[:5]):
        letter = rng.choice([correct_letter] + wrong_letters)
        opt = next(o for o in mcq["options"] if o["letter"] == letter)
        text = template.format(
            letter=letter,
            reason=opt["text"][:40].lower(),
            wrong_reason=rng.choice(["it is cheaper", "it is faster", "everyone knows this", "i read it on a blog"]),
            wrong_answer=rng.choice(["uint8 quantization", "just use a bigger model", "more data", "batch normalization"]),
            buzzword=rng.choice(BUZZWORDS),
            topic=company["domain"],
        )
        c = {"user": user, "text": text, "likes": rng.randint(likes // 2, likes * 2), "time": f"{rng.randint(1, 6)}h"}
        # Add a reply from cv.tok to some comments
        if i == 1 and letter != correct_letter:
            c["replies"] = [{"user": "cv.tok", "text": rng.choice([
                "not quite bestie",
                "close but no",
                "the math says otherwise",
                "read option B again",
            ]), "likes": rng.randint(50, 200), "time": f"{rng.randint(1, 3)}h"}]
        comments.append(c)
    return comments

def sanitize_for_tts(text):
    """Replace math symbols and special chars with TTS-readable text."""
    import re
    # Replace LaTeX math
    text = re.sub(r'\$\\lambda\$', 'lambda', text)
    text = re.sub(r'\$\\mathcal\{L\}_\{\\text\{cls\}\} \+ \\lambda \\mathcal\{L\}_\{\\text\{box\}\}\$', 'the classification plus box loss', text)
    text = re.sub(r'\$[^$]*\$', '', text)  # remove remaining $...$
    # Replace math expressions
    text = re.sub(r'\(([^)]*)\*([^)]*)\)', r'\1 times \2', text)  # (A * B) -> A times B
    text = text.replace(' * ', ' times ')
    text = text.replace('*', ' times ')
    text = re.sub(r'W_e\^\{\(([^)]*)\)\}', r'W sub \1', text)  # W_e^{(l)} -> W sub l
    text = re.sub(r'W_\{?([^}]*)\}?', r'W sub \1', text)  # W_e -> W sub e
    text = re.sub(r'\^\{?([^}]*)\}?', r' to the \1', text)  # x^2 -> x to the 2
    text = re.sub(r'_[\{]?([^}\s]*)[\}]?', r' sub \1', text)  # x_i -> x sub i
    text = text.replace('×', ' times ')
    text = text.replace('÷', ' divided by ')
    text = text.replace('≈', ' approximately ')
    text = text.replace('<=', ' less than or equal to ')
    text = text.replace('>=', ' greater than or equal to ')
    text = text.replace('≤', ' less than or equal to ')
    text = text.replace('≥', ' greater than or equal to ')
    text = text.replace('<', ' less than ')
    text = text.replace('>', ' greater than ')
    text = text.replace('→', ' leads to ')
    text = text.replace('≠', ' does not equal ')
    text = text.replace('∝', ' is proportional to ')
    text = text.replace('√', ' square root of ')
    text = text.replace('∞', ' infinity')
    text = text.replace('∂', ' partial derivative of ')
    text = text.replace('∇', ' gradient of ')
    text = text.replace('∑', ' sum of ')
    text = text.replace('∏', ' product of ')
    text = text.replace('∈', ' in ')
    text = text.replace('∀', ' for all ')
    text = text.replace('∃', ' there exists ')
    text = text.replace('⊂', ' is a subset of ')
    text = text.replace('∪', ' union ')
    text = text.replace('∩', ' intersection ')
    text = text.replace('°', ' degrees')
    text = text.replace('±', ' plus or minus ')
    text = text.replace('·', ' ')
    text = text.replace('*', ' times ')
    text = text.replace('_', ' ')
    text = text.replace('{', '')
    text = text.replace('}', '')
    text = text.replace('#', '')
    text = text.replace('`', '')
    # Remove any remaining non-ASCII that TTS can't handle
    text = re.sub(r'[^\x00-\x7F]+', '', text)
    # Clean up extra spaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def mcq_to_quiz_content(mcq, company, quiz_id):
    """Transform an MCQ into a quiz video content object."""
    correct = next(o for o in mcq["options"] if o["correct"])
    correct_letter = correct["letter"]
    
    # Build narration beats
    beats = [
        {"key": "hook", "speaker": "HOST", "narration": sanitize_for_tts(f"Can you solve this {company['name']} interview question?")},
    ]
    
    # Scenario beats (split into ~20 word chunks)
    scenario_text = f"You are on the {company['domain']} team at {company['name']}. {company['scenario'].capitalize()}. The stakes are high. What do you do?"
    scenario_text = sanitize_for_tts(scenario_text)
    words = scenario_text.split()
    chunk_size = 25
    for i in range(0, len(words), chunk_size):
        chunk = ' '.join(words[i:i+chunk_size])
        beats.append({
            "key": f"setup-{i//chunk_size}",
            "speaker": "HOST",
            "narration": chunk,
        })
    
    # Question beat with quizPause
    question_text = sanitize_for_tts(mcq["question"])
    beats.append({
        "key": "question",
        "speaker": "HOST",
        "narration": question_text,
        "hold": 1.5,
        "quizPause": True,
    })
    
    # Option explanation beats
    for opt in mcq["options"]:
        letter = opt["letter"]
        verdict = "Correct" if opt["correct"] else "Wrong"
        explanation = sanitize_for_tts(opt["why"])
        opt_text = sanitize_for_tts(opt["text"])
        # Split long explanations
        words = f"Option {letter}. {opt_text}. {verdict}. {explanation}".split()
        for i in range(0, len(words), 30):
            chunk = ' '.join(words[i:i+30])
            key = f"opt-{letter.lower()}" if i == 0 else f"opt-{letter.lower()}-{i//30}"
            beats.append({
                "key": key,
                "speaker": "HOST",
                "narration": chunk,
            })
    
    # Outro
    correct_why = sanitize_for_tts(correct["why"])
    beats.append({
        "key": "outro",
        "speaker": "HOST",
        "narration": sanitize_for_tts(f"The answer is {correct_letter}. {correct_why} Now you know. Drop your reasoning in the comments."),
    })
    
    return {
        "id": quiz_id,
        "type": "quiz",
        "title": f"Can you solve this {company['name']} interview question?",
        "format": "interview-quiz",
        "module": "g-quiz",
        "accent": company["color"],
        "mood": "tense",
        "captions": "bottom",
        "posterBeat": "setup-0",
        "company": company["name"],
        "quiz": {
            "scenario": company["scenario"],
            "question": mcq["question"].replace("$", ""),
            "options": [
                {"letter": o["letter"], "text": o["text"].replace("$", ""), "correct": o["correct"], "explanation": o["why"].replace("$", "")}
                for o in mcq["options"]
            ],
        },
        "cast": {
            "HOST": {
                "voice": "Charon",
                "style": "urgent, smart, slightly playful — like a tech recruiter who actually understands the math",
                "label": "INTERVIEWER",
                "color": company["color"],
            }
        },
        "beats": beats,
        "social": {
            "handle": "cv.tok",
            "caption": f"{company['name']} interview question · {company['domain']} · drop your answer below",
            "hashtags": f"#computervision #machinelearning #{company['name'].lower()} #interviewprep",
            "likes": random.Random(quiz_id).randint(5000, 50000),
            "saves": random.Random(quiz_id + 1).randint(1000, 10000),
            "shares": random.Random(quiz_id + 2).randint(200, 3000),
            "sound": "original sound · cv.tok",
            "comments": generate_comments(mcq, company, correct_letter),
        },
    }

def generate_video_js(content, company_dict=None):
    """Generate a templated video JS for a quiz with bold visuals and large text."""
    company = content["company"]
    color = content["accent"]
    quiz_id = content["id"]
    question = content["quiz"]["question"][:200]
    scenario = content["quiz"]["scenario"]
    correct_letter = next(o["letter"] for o in content["quiz"]["options"] if o["correct"])
    domain = company_dict.get("domain", "technology") if company_dict else "technology"
    
    return f'''// Q{quiz_id} · "{company} interview quiz" — format: interview-quiz.
// Interactive quiz: pauses at question beat for user answer.
import {{
  defineVideo, W, H, clamp, lerp, easeOut, easeInOut, easeOutBack, rr, text, glow, grain, vignette,
}} from '../lib/kit.js';

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const DISPLAY = "'Bricolage Grotesque', var(--display), sans-serif";
const BG0 = '#0A1228';
const BG1 = '#142048';
const INK = '#EDF4FF';
const DIM = '#8B9ABB';
const ACCENT = '{color}';
const GREEN = '#3DF29A';
const RED = '#FF4D6A';
const AMBER = '#FFC23D';
const CYAN = '#4DD8FF';

// ── background: dark tech lab with animated grid and particles ──
function paintBg(ctx, t) {{
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BG1); g.addColorStop(0.4, BG0); g.addColorStop(1, '#030508');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // perspective grid floor
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 24; i++) {{
    const y = 900 + i * i * 2.2;
    if (y > H) break;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }}
  for (let i = -12; i <= 12; i++) {{
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 50, 900);
    ctx.lineTo(W / 2 + i * 180, H);
    ctx.stroke();
  }}

  // floating data particles
  for (let i = 0; i < 50; i++) {{
    const px = ((i * 137.5 + t * 40) % (W + 100)) - 50;
    const py = ((i * 89.3 + t * 25) % (H + 100)) - 50;
    const size = 2 + (i % 4);
    ctx.fillStyle = `rgba(${{i % 3 === 0 ? '77,168,255' : i % 3 === 1 ? '61,242,154' : '255,255,255'}},${{0.08 + 0.05 * Math.sin(t * 2 + i)}})`;
    ctx.beginPath(); ctx.arc(px, py, size, 0, 7); ctx.fill();
  }}

  // animated accent orb
  const orbX = W / 2 + Math.sin(t * 0.4) * 250;
  const orbY = 350 + Math.cos(t * 0.3) * 120;
  const orb = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, 350);
  orb.addColorStop(0, `{color}30`);
  orb.addColorStop(0.5, `{color}15`);
  orb.addColorStop(1, `{color}00`);
  ctx.fillStyle = orb; ctx.fillRect(0, 0, W, H);

  // scanning line effect
  const scanY = (t * 80) % H;
  const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
  scanGrad.addColorStop(0, 'rgba(255,255,255,0)');
  scanGrad.addColorStop(0.5, `{color}08`);
  scanGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = scanGrad; ctx.fillRect(0, scanY - 40, W, 80);
}}

// ── company badge ──
function drawCompanyBadge(ctx, x, y, scale, alpha) {{
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // hexagon badge
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {{
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * 80;
    const py = Math.sin(a) * 80;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }}
  ctx.closePath();
  ctx.fillStyle = `{color}22`;
  ctx.fill();
  ctx.strokeStyle = ACCENT; ctx.lineWidth = 3; ctx.stroke();

  // inner glow
  const ig = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
  ig.addColorStop(0, `{color}44`); ig.addColorStop(1, `{color}00`);
  ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 7); ctx.fill();

  ctx.restore();
}}

// ── animated neural network graphic ──
function drawNeuralNet(ctx, cx, cy, t, alpha) {{
  ctx.save();
  ctx.globalAlpha = alpha;
  const layers = [4, 6, 6, 3];
  const layerGap = 140;
  const nodeGap = 50;
  const startX = cx - (layers.length - 1) * layerGap / 2;

  // draw connections
  ctx.strokeStyle = `{color}18`; ctx.lineWidth = 1;
  for (let l = 0; l < layers.length - 1; l++) {{
    const x1 = startX + l * layerGap;
    const x2 = startX + (l + 1) * layerGap;
    for (let n1 = 0; n1 < layers[l]; n1++) {{
      for (let n2 = 0; n2 < layers[l + 1]; n2++) {{
        const y1 = cy + (n1 - (layers[l] - 1) / 2) * nodeGap;
        const y2 = cy + (n2 - (layers[l + 1] - 1) / 2) * nodeGap;
        const pulse = 0.3 + 0.7 * Math.max(0, Math.sin(t * 3 - l * 0.5 - n1 * 0.2));
        ctx.strokeStyle = `{color}${{Math.floor(pulse * 30).toString(16).padStart(2, '0')}}`;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }}
    }}
  }}

  // draw nodes
  for (let l = 0; l < layers.length; l++) {{
    const x = startX + l * layerGap;
    for (let n = 0; n < layers[l]; n++) {{
      const y = cy + (n - (layers[l] - 1) / 2) * nodeGap;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4 + l + n * 0.5);
      ctx.fillStyle = l === 0 ? CYAN : l === layers.length - 1 ? AMBER : ACCENT;
      ctx.globalAlpha = alpha * (0.4 + 0.6 * pulse);
      ctx.beginPath(); ctx.arc(x, y, 10 + pulse * 4, 0, 7); ctx.fill();
      ctx.globalAlpha = alpha;
    }}
  }}
  ctx.restore();
}}

// ── option result badges (shown after user answers) ──
function drawResultBadges(ctx, env) {{
  if (!env.quizAnswer) return;
  const opts = env.entry.content.quiz?.options || [];
  opts.forEach((opt, i) => {{
    const letter = opt.letter.toLowerCase();
    const reached = env.reached(`opt-${{letter}}`) || env.reached(`opt-${{letter}}-0`);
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
    ctx.fillStyle = '#000'; ctx.font = `800 36px ${{DISPLAY}}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(opt.letter, 120, y + 65);
    // result label
    if (isCorrect) {{
      ctx.fillStyle = GREEN; ctx.font = `800 36px ${{MONO}}`; ctx.textAlign = 'left';
      ctx.fillText('CORRECT', 180, y + 50);
    }} else if (isPicked) {{
      ctx.fillStyle = RED; ctx.font = `800 36px ${{MONO}}`; ctx.textAlign = 'left';
      ctx.fillText('YOUR PICK', 180, y + 50);
    }}
    // option text (larger)
    ctx.fillStyle = INK; ctx.font = `600 28px ${{MONO}}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const words = opt.text.split(' ');
    let line = ''; let ly = y + (isCorrect || isPicked ? 95 : 65);
    for (const w of words) {{
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > W - 280) {{ ctx.fillText(line, 180, ly); line = w; ly += 36; }}
      else line = test;
    }}
    if (line) ctx.fillText(line, 180, ly);
    ctx.restore();
  }});
}}

export default defineVideo({{
  id: {quiz_id},
  backdrop: false,
  draw(ctx, t, env) {{
    paintBg(ctx, t);
    const hookPh = env.phase('hook');
    const questionPh = env.phase('question');
    const outroPh = env.phase('outro');

    // Hook: company badge + big text + neural net
    if (env.t < 3.5) {{
      const a = clamp(hookPh.p * 2.5);
      ctx.save(); ctx.globalAlpha = a;

      drawCompanyBadge(ctx, W / 2, 280, 1.2, a);
      drawNeuralNet(ctx, W / 2, 750, t, a * 0.6);

      glow(ctx, ACCENT, 50, () => {{
        text(ctx, '{company.upper()}', W / 2, 480, {{ size: 130, weight: 800, family: 'display', color: INK, align: 'center' }});
      }});
      text(ctx, 'INTERVIEW', W / 2, 630, {{ size: 130, weight: 800, family: 'display', color: ACCENT, align: 'center' }});
      text(ctx, 'QUESTION', W / 2, 780, {{ size: 130, weight: 800, family: 'display', color: INK, align: 'center' }});
      ctx.restore();
    }}

    // Setup: scenario with large text + neural net visual
    if (env.t >= 3.5 && questionPh.raw < 0) {{
      const a = clamp((env.t - 3.5) * 1.5);
      ctx.save(); ctx.globalAlpha = a;

      drawNeuralNet(ctx, W / 2, 350, t, a * 0.4);
      drawCompanyBadge(ctx, W / 2, 200, 0.7, a);

      ctx.fillStyle = ACCENT; ctx.font = `800 32px ${{MONO}}`; ctx.textAlign = 'center';
      ctx.fillText('{company.upper()} · {domain.upper()}', W / 2, 520);

      ctx.fillStyle = INK; ctx.font = `700 56px ${{DISPLAY}}`; ctx.textAlign = 'center';
      const words = `{scenario}`.split(' ');
      let line = ''; let y = 640;
      for (const w of words) {{
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > W - 160) {{ ctx.fillText(line, W/2, y); line = w; y += 72; }}
        else line = test;
      }}
      if (line) ctx.fillText(line, W/2, y);
      ctx.restore();
    }}

    // Question: BIG text + visual
    if (questionPh.raw >= 0 && !env.quizAnswer) {{
      const a = clamp(questionPh.p * 2.5);
      ctx.save(); ctx.globalAlpha = a;

      drawNeuralNet(ctx, W / 2, 300, t, a * 0.3);

      // question banner
      ctx.fillStyle = `{color}18`;
      rr(ctx, 60, 480, W - 120, 400, 24); ctx.fill();
      ctx.strokeStyle = `{color}44`; ctx.lineWidth = 2; ctx.stroke();

      ctx.fillStyle = AMBER; ctx.font = `800 28px ${{MONO}}`; ctx.textAlign = 'center';
      ctx.fillText('INTERVIEW QUESTION', W / 2, 540);

      ctx.fillStyle = INK; ctx.font = `800 64px ${{DISPLAY}}`; ctx.textAlign = 'center';
      const words = `{question}`.split(' ');
      let line = ''; let y = 640;
      for (const w of words) {{
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > W - 200) {{ ctx.fillText(line, W/2, y); line = w; y += 80; }}
        else line = test;
      }}
      if (line) ctx.fillText(line, W/2, y);

      ctx.fillStyle = AMBER; ctx.font = `800 40px ${{MONO}}`;
      ctx.fillText('Pick an answer below', W/2, 950);
      ctx.restore();
    }}

    // After answer: result badges
    if (env.quizAnswer) drawResultBadges(ctx, env);

    // Persistent footer
    {{
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, H - 70, W, 70);
      ctx.fillStyle = DIM; ctx.font = `600 24px ${{MONO}}`; ctx.textAlign = 'center';
      ctx.fillText('{company} · cv.tok interview series', W/2, H - 30);
      ctx.restore();
    }}

    // Outro: big answer reveal
    if (outroPh.raw >= 0) {{
      const a = clamp(outroPh.p * 2.5);
      ctx.save(); ctx.globalAlpha = a;
      const og = ctx.createLinearGradient(0, 0, 0, H);
      og.addColorStop(0, `{color}40`); og.addColorStop(1, `{color}15`);
      ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);

      drawCompanyBadge(ctx, W / 2, 350, 1.0, a);

      ctx.fillStyle = GREEN; ctx.font = `800 96px ${{DISPLAY}}`; ctx.textAlign = 'center';
      ctx.fillText('Answer: {correct_letter}', W/2, 620);
      ctx.fillStyle = INK; ctx.font = `600 44px ${{MONO}}`;
      ctx.fillText('Now you know.', W/2, 740);
      ctx.restore();
    }}

    vignette(ctx, 0.35); grain(ctx, t, 0.025);
  }},
}});
'''

def main():
    start_id = 202
    count = 10
    args = sys.argv[1:]
    for i, a in enumerate(args):
        if a == '--start' and i + 1 < len(args):
            start_id = int(args[i + 1])
        if a == '--count' and i + 1 < len(args):
            count = int(args[i + 1])
    
    with open(os.path.join(ROOT, 'data/questions.json')) as f:
        mcqs = json.load(f)
    
    with open(os.path.join(ROOT, 'data/assignments.json')) as f:
        assignments = json.load(f)
    
    with open(os.path.join(ROOT, 'data/briefs.json')) as f:
        briefs = json.load(f)
    
    used_companies = set()
    created = []
    
    for i in range(count):
        mcq = mcqs[i % len(mcqs)]
        quiz_id = start_id + i
        company = pick_company(mcq['id'], used_companies)
        used_companies.add(company['name'])
        
        content = mcq_to_quiz_content(mcq, company, quiz_id)
        video_js = generate_video_js(content, company)
        
        # Write content
        content_path = os.path.join(ROOT, 'content', f'q{quiz_id}.json')
        with open(content_path, 'w') as f:
            json.dump(content, f, indent=2)
        
        # Write video
        video_path = os.path.join(ROOT, 'videos', f'q{quiz_id}.js')
        with open(video_path, 'w') as f:
            f.write(video_js)
        
        # Update assignments
        assignments.setdefault('videos', {})[str(quiz_id)] = {"format": "interview-quiz", "length": "mid"}
        if 'order' not in assignments:
            assignments['order'] = []
        if quiz_id not in assignments['order']:
            assignments['order'].append(quiz_id)
        
        # Update briefs
        briefs['videos'].append({
            "id": quiz_id,
            "module": "g-quiz",
            "title": content['title'],
            "gist": f"Interactive quiz: {mcq['question'][:80]}",
            "facts": f"MCQ #{mcq['id']}. Correct: {next(o['letter'] for o in mcq['options'] if o['correct'])}. {next(o['why'] for o in mcq['options'] if o['correct'])}",
        })
        
        created.append((quiz_id, company['name'], mcq['id']))
        print(f"Q{quiz_id}: {company['name']} · MCQ #{mcq['id']} · {content['title']}")
    
    # Save updated data files
    with open(os.path.join(ROOT, 'data/assignments.json'), 'w') as f:
        json.dump(assignments, f, indent=2)
    with open(os.path.join(ROOT, 'data/briefs.json'), 'w') as f:
        json.dump(briefs, f, indent=2)
    
    print(f"\nCreated {len(created)} quiz videos (ids {start_id}-{start_id + count - 1})")

if __name__ == '__main__':
    main()
