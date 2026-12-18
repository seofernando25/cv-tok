#!/usr/bin/env bun
// Vibe swarm orchestrator for Gauntlet Tok.
//   bun tools/swarm.mjs                       → 50 builder agents (Mistral 5 Flash preview) in parallel,
//                                               each followed by a paired verifier agent (100 agents total).
//   bun tools/swarm.mjs --ids 2,3,4           → only those videos (useful for retries)
//   bun tools/swarm.mjs --skip-build          → only verifiers
//   bun tools/swarm.mjs --skip-verify         → only builders
//   bun tools/swarm.mjs --model mistral-5-flash --build-turns 46 --build-time 900 --verify-turns 30 --verify-time 480
//
// Every agent runs the real `vibe` CLI headless with full permissions (--auto-approve --trust).
// Logs: logs/swarm/build-qNN.log, logs/swarm/verify-qNN.log, prompts in logs/swarm/prompts/,
// live state in logs/swarm/status.json. A verifier is spawned the moment its builder exits, even on
// failure, so missing/broken work gets a second independent pass.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, openSync, closeSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(ROOT, 'logs/swarm');
const PROMPT_DIR = join(LOG_DIR, 'prompts');
mkdirSync(PROMPT_DIR, { recursive: true });
mkdirSync(join(ROOT, 'qa/reports'), { recursive: true });

const argv = process.argv.slice(2);
const flag = (name, fallback = null) => {
  const hit = argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  if (hit.includes('=')) return hit.slice(hit.indexOf('=') + 1);
  const idx = argv.indexOf(hit);
  return argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : true;
};
const MODEL = String(flag('model', 'mistral-5-flash'));
const BUILD_TURNS = String(flag('build-turns', '46'));
const BUILD_TIME = String(flag('build-time', '960'));
const VERIFY_TURNS = String(flag('verify-turns', '30'));
const VERIFY_TIME = String(flag('verify-time', '480'));
const SKIP_BUILD = Boolean(flag('skip-build', false));
const SKIP_VERIFY = Boolean(flag('skip-verify', false));
const idsArg = flag('ids', null);
const ids = idsArg ? String(idsArg).split(',').map((n) => Number(n.trim())).filter((n) => n >= 1 && n <= 50) : Array.from({ length: 50 }, (_, i) => i + 1);
const TAG = flag('tag', null);
const STATUS_PATH = join(LOG_DIR, TAG ? `status-${TAG}.json` : 'status.json');
const EVENTS_PATH = join(LOG_DIR, TAG ? `events-${TAG}.log` : 'events.log');

const briefs = JSON.parse(readFileSync(join(ROOT, 'data/briefs.json'), 'utf8'));
const questions = JSON.parse(readFileSync(join(ROOT, 'data/questions.json'), 'utf8'));
const pad = (id) => String(id).padStart(2, '0');
const now = () => new Date().toISOString();

const status = {
  startedAt: now(), updatedAt: now(), model: MODEL, root: ROOT, ids,
  builders: {}, verifiers: {},
};
function saveStatus() {
  status.updatedAt = now();
  const tmp = `${STATUS_PATH}.tmp`;
  writeFileSync(tmp, JSON.stringify(status, null, 2));
  renameSync(tmp, STATUS_PATH);
}
function event(line) {
  writeFileSync(EVENTS_PATH, `${now()}  ${line}\n`, { flag: 'a' });
}

function questionText(q) {
  const opts = q.options.map((o) => `  ${o.letter}${o.correct ? ' [CORRECT]' : ''}: ${o.text}\n      why: ${o.why}`).join('\n');
  return `QUESTION ${q.id}: ${q.question}\n\nOPTIONS (letters are as displayed in the original quiz; preserve this order if you show them):\n${opts}\n\nCorrect answer: ${q.answer}\nHint from the quiz: ${q.hint}`;
}

function builderPrompt(id) {
  const nn = pad(id);
  const q = questions.find((x) => x.id === id);
  const brief = briefs.videos.find((x) => x.id === id);
  const mod = briefs.modules[brief.module];
  return `You are the BUILDER agent for video Q${nn} ("${brief.title}") in Gauntlet Tok — a light-mode, TikTok-style For You feed of 50 vertical (9:16) live-canvas explainers for the CSI 5341 Learning-Based Computer Vision theory gauntlet. You are one of 50 builders working in parallel, each with full ownership of one video, paired with an independent verifier.

PROJECT ROOT: ${ROOT}
Use the real files there. Do not ask questions; make decisions and ship.

READ FIRST (fast, in this order):
1. DIRECTION.md — the 30-second format, voice, visual language, safe area, and your freedom clause.
2. lib/README.md — the shared animation kit API (import everything from '../lib/kit.js').
3. videos/q01.js and content/q01.json — the showrunner's reference video (3D columns, curves, options, answer banner, social block). Use it to learn the contract, not as a style to copy.
4. reference/exam-notes.md — accuracy check for the CS claims (skim relevant sections only).
5. data/briefs.json + data/questions.json — also inlined below.

YOUR FILES (only these — 49 other agents share this folder):
- content/q${nn}.json  (you own it)
- videos/q${nn}.js     (you own it; may add videos/q${nn}.helpers.js for local helpers)
- qa/reports/q${nn}-build.md (optional short note)
Do NOT edit lib/*, js/*, css/*, server.mjs, index.html, watch.html, data/*, tools/*, reference/*, or any other qNN files. The shared kit is frozen while the swarm runs; if you need something it lacks, write a local helper in your own scene or helper file. No git, no npm/pnpm/yarn, no package installs. Use bun only to run the validator.

${questionText(q)}

MODULE: ${mod.label} (key: ${brief.module}, accent: ${mod.accent}, palette token: PALETTE.${mod.accent}).
SUGGESTED TITLE: ${brief.title}
ONE-LINE TRUTH: ${brief.gist}
STARTING VISUAL BRIEF (a launchpad, not a cage): ${brief.visual}
If you can make the idea land harder or look better with a different metaphor, palette accent, composition, motion rhythm or title — do it. You are the art director for Q${nn}.

DELIVERABLES
A) content/q${nn}.json — exact shape:
{
  "id": ${id}, "title": "...", "module": "${brief.module}", "accent": "${mod.accent}", "posterBeat": "why",
  "beats": [
    { "key": "hook",  "narration": "..." },
    { "key": "see",   "narration": "..." },
    { "key": "test",  "narration": "..." },
    { "key": "why",   "narration": "..." },
    { "key": "recap", "narration": "..." }
  ],
  "social": { ... }
}
- Exactly these five beat keys, in order. Narration is SPOKEN by Gemini TTS (Charon voice) and is also shown on screen as the subtitle. Write it for the ear: "three by three", "one by one", "s equals T of r", "log base two", "L cls plus lambda times L box". NO LaTeX, markdown, emoji or symbols like $ \\ * _ # in narration. Each beat 8–16 words (hard max 19); total 56–66 words (hard max 70). Charon's measured pace is ~2.1–2.4 words/second including pauses, so this lands at ~28–31 s. Beats with written-out symbols ("s equals T of r", "three by three") should stay on the shorter side. Sentence case, natural punctuation, no stage directions. Every beat must be accurate and self-contained.
- Suggested 30-second arc: hook = the question as a hook; see = build the picture; test = why the tempting options are wrong; why = correct answer + mechanism (name the letter and the idea); recap = one memorable rule/formula.
- social: the TikTok set-dressing for this video. Invent a fresh, funny, exam-brained fake comment pool specific to THIS question: 5–8 top-level comments with varied usernames, like counts, timestamps, and 0–3 replies each (replies with their own likes, including occasional replies from the creator handle "cv.gauntlet"). Add caption, hashtags, likes/saves/shares counts, sound line. Keep it friendly, kind and study-safe. Feel free to improve handle/caption mentions.

B) videos/q${nn}.js — default-export defineVideo({ id: ${id}, accent: '${mod.accent}', posterBeat: 'why', draw(ctx, t, env) {...} }).
- Import from '../lib/kit.js' only (plus your own q${nn}.helpers.js if you make one). Never use window/document/DOM/timers/network/Math.random in draw; everything deterministic in t.
- The player/validator draws the paper backdrop, header (posters), captions and progress bar for you via renderVideo. Your draw() supplies ONLY the stage content for the current beat (env.current.key) — do not paint a full-screen opaque background over the backdrop, and do not add your own subtitle bar.
- Drive every animation from env.phase('hook'|'see'|'test'|'why'|'recap') (.p clamped, .raw, .local seconds) or env.current.key; never hard-code absolute seconds — real voiceover timings arrive later. Use beat-local time for your intake animations and loops on t for gentle continuous motion.
- Make it a real visual explainer, not bullet slides. Prefer 3D geometry/lines/grids/networks/plots (View3D is in the kit, and you may write your own projection or 2D drawing). Each beat should have a clear visual job:
   hook: the question and/or a provocative visual teaser (questionCard or your own bold composition);
   see: the mechanism built step by step;
   test: the options shown with the tempting traps visibly ruled out (choiceCard supports 'idle'|'focus'|'correct'|'wrong'|'dim' — or your own design);
   why: correct answer unmistakably revealed (answerBanner or equally clear card) + the cleanest view of the right mechanism;
   recap: big takeaway / formula / mnemonic + supporting chips. Clean, memorable end card.
- Light mode, ink on paper, accent colour ${mod.accent}. Fonts: 'display' = Bricolage Grotesque (bold, editorial), 'body' = Inter, 'mono' = JetBrains Mono. Labels >= 26 logical px, body >= 28 px, generous spacing.
- Logical canvas is 1080 × 1920. In the feed (embedded mode) captions start around y=1340 and TikTok chrome covers the bottom ~330 logical px, so keep essential content within x 64–1016, y 200–1360 (standalone posters also show a small header at top and progress at bottom). Keep lower-right labels clear of the rail. Ensure nothing overlaps or gets cut off at 367 px-wide phone size. Avoid huge paragraphs; each beat should read in 3 seconds.
- Performance: draw stays smooth at 30fps on a laptop. Avoid thousands of path segments/text calls per frame; precompute static arrays outside draw. Wrap nothing in try/catch that hides errors.

VALIDATE YOUR OWN WORK
Run: bun tools/check_video.mjs ${id} --sheet
This validates the content schema/word budget, imports your scene through Node canvas, renders 15 frames across all five beats and writes a 5×3 contact sheet to qa/sheets/q${nn}.png (plus it flags runtime errors and blank frames). Open/read the contact sheet if your tools let you view images; otherwise reason from the code. Iterate until you get PASS and are proud of the composition. Also sanity-check timings by mentally running each beat from 0→1 progress (early/mid/late) so nothing overlaps or gets clipped.
When truly done, reply with a short summary and the exact line: BUILD COMPLETE Q${nn}`;
}

function verifierPrompt(id) {
  const nn = pad(id);
  const q = questions.find((x) => x.id === id);
  const brief = briefs.videos.find((x) => x.id === id);
  const mod = briefs.modules[brief.module];
  const exists = existsSync(join(ROOT, `content/q${nn}.json`)) && existsSync(join(ROOT, `videos/q${nn}.js`));
  return `You are the VERIFIER agent for video Q${nn} ("${brief.title}") in Gauntlet Tok, a light-mode TikTok-style For You feed of 50 live-canvas explainers for CSI 5341. The builder agent assigned to Q${nn} has just exited. ${exists ? 'Their files exist; treat them as a strong draft and independently verify, polish and fix.' : 'Their files are missing or incomplete — you must create/fix what is needed.'} You are one of 50 independent verifiers; +49 other agents share this folder.

PROJECT ROOT: ${ROOT}
Read first: DIRECTION.md, lib/README.md, reference/exam-notes.md (accuracy), videos/q01.js + content/q01.json (reference quality), data/briefs.json, data/questions.json.

YOUR FILES: you may edit only content/q${nn}.json and videos/q${nn}.js (and videos/q${nn}.helpers.js if it exists). Write your report to qa/reports/q${nn}.md with VERDICT: PASS or VERDICT: FAIL. Do NOT edit lib/*, js/*, css/*, server.mjs, index.html, watch.html, data/*, tools/*, or other qNN files. No installs, no git. Use bun only for the validator.

${questionText(q)}

MODULE: ${mod.label} (accent ${mod.accent}). STARTING VISUAL INTENT: ${brief.visual}
You have art-director freedom to improve anything that weakens the video, but stay within light mode, 9:16, five beats and the shared kit.

VERIFY ALL OF THIS (fix directly when wrong — don't just complain):
1. Accuracy: every spoken claim in the five narrations is correct for this question and its correct answer (${q.answer}: ${q.options.find((o) => o.correct).text}). The why explanation matches. No distractor is accidentally endorsed. Narration never contradicts the on-screen visuals.
2. Voice script: content/q${nn}.json has exactly beats hook, see, test, why, recap; each 8–16 words (hard max 19); total 56–66 (hard max 70); TTS-friendly plain text (no LaTeX/markdown/emoji/symbols like $ \\ * _ #); each beat reads as a clean subtitle and is spoken naturally ("three by three", "one by one", "s equals T of r").
3. Scene contract: videos/q${nn}.js default-exports defineVideo; imports only from ../lib/kit.js (+ own helper); deterministic in t; no DOM/window/timers/Math.random inside draw; drives timing from env.phase/env.current.key, not absolute seconds; no opaque full-screen fill covering the shared backdrop; no hand-drawn subtitle/progress chrome; content stays within x 64–1016, y 200–1360 for the embedded feed (captions + TikTok chrome sit below); labels >= 26 px.
4. Visual quality — run: bun tools/check_video.mjs ${id} --sheet
   Then inspect qa/sheets/q${nn}.png if you can view images. Check every beat: things are on-screen where they should be (no unreadable overlaps, clipped text, off-canvas elements, empty/blank beats, or dangling arrows), the hook pulls you in, 'see' genuinely visualizes the mechanism (3D geometry/lines/grids/plots — not just paragraphs), 'test' rules out the traps, 'why' clearly reveals the correct answer and the right mechanism, 'recap' lands a memorable takeaway. If something looks weak or broken, improve it and rerun.
5. Social block: content/social exists with a fresh question-specific fake comment pool (5–8 top-level comments with varied usernames, likes, times, 0–3 replies each with likes, occasional creator replies from cv.gauntlet), caption, hashtags, likes/saves/shares, sound. Kind, study-brained, playful. Replace any placeholder/generic text.
6. Run the validator again after your last edit and require PASS. If you cannot get it to PASS after real effort, document the blocker in the report.

Write qa/reports/q${nn}.md (short: what you checked, what you fixed, final validator output, verdict). Finish your reply with a short summary and the exact line: VERDICT: PASS Q${nn}  (or VERDICT: FAIL Q${nn})`;
}

const children = new Map();
let finishResolve;
const finished = new Promise((resolve) => { finishResolve = resolve; });
function maybeFinish() {
  const active = children.size;
  const buildersPending = Object.values(status.builders).filter((b) => b.state === 'running' || b.state === 'queued').length;
  const verifiersPending = Object.values(status.verifiers).filter((v) => v.state === 'running' || v.state === 'queued').length;
  if (active === 0 && buildersPending === 0 && verifiersPending === 0) finishResolve();
}

function parseVerdict(logPath) {
  try {
    const text = readFileSync(logPath, 'utf8');
    if (/VERDICT:\s*PASS/i.test(text)) return 'PASS';
    if (/VERDICT:\s*FAIL/i.test(text)) return 'FAIL';
    if (/BUILD COMPLETE/i.test(text)) return 'COMPLETE';
  } catch (error) { /* no log */ }
  return null;
}

function runAgent(kind, id) {
  const nn = pad(id);
  const promptPath = join(PROMPT_DIR, `${kind}-q${nn}.md`);
  writeFileSync(promptPath, kind === 'build' ? builderPrompt(id) : verifierPrompt(id));
  const logPath = join(LOG_DIR, `${kind}-q${nn}.log`);
  const turns = kind === 'build' ? BUILD_TURNS : VERIFY_TURNS;
  const seconds = kind === 'build' ? BUILD_TIME : VERIFY_TIME;
  const args = ['--prompt-file', promptPath, '--model', MODEL, '--auto-approve', '--trust', '--workdir', ROOT, '--max-turns', turns, '--time-limit', seconds, '--output', 'text'];
  const fd = openSync(logPath, 'w');
  const bucket = kind === 'build' ? status.builders : status.verifiers;
  const startedAt = now();
  bucket[id] = { state: 'running', pid: null, startedAt, exitCode: null, verdict: null, log: logPath };
  saveStatus();
  event(`START ${kind} Q${nn} (pid pending)`);
  let child;
  try {
    child = spawn('vibe', args, { cwd: ROOT, env: { ...process.env, NO_COLOR: '1' }, stdio: ['ignore', fd, fd] });
  } catch (error) {
    closeSync(fd);
    bucket[id] = { state: 'failed', pid: null, startedAt, finishedAt: now(), exitCode: -1, verdict: null, error: error.message, log: logPath };
    saveStatus(); event(`SPAWN-FAIL ${kind} Q${nn}: ${error.message}`);
    afterAgentExit(kind, id);
    return;
  }
  bucket[id].pid = child.pid;
  children.set(`${kind}-${nn}`, child);
  saveStatus();
  child.on('error', (error) => {
    try { closeSync(fd); } catch (closeError) { /* already closed */ }
    children.delete(`${kind}-${nn}`);
    bucket[id].state = 'failed';
    bucket[id].finishedAt = now();
    bucket[id].error = error.message;
    saveStatus(); event(`ERROR ${kind} Q${nn}: ${error.message}`);
    afterAgentExit(kind, id);
  });
  child.on('exit', (code, signal) => {
    try { closeSync(fd); } catch (closeError) { /* already closed */ }
    children.delete(`${kind}-${nn}`);
    const verdict = parseVerdict(logPath);
    const ok = code === 0;
    bucket[id] = { ...bucket[id], state: ok ? 'done' : 'failed', finishedAt: now(), exitCode: code, signal: signal || null, verdict };
    saveStatus();
    event(`EXIT ${kind} Q${nn} code=${code} signal=${signal || '-'} verdict=${verdict || '-'}`);
    afterAgentExit(kind, id);
  });
}

function afterAgentExit(kind, id) {
  const nn = pad(id);
  if (kind === 'build' && !SKIP_VERIFY) {
    // Spawn the paired verifier synchronously; never let the orchestrator's finish check race this.
    runAgent('verify', id);
  } else if (kind === 'verify') {
    const report = join(ROOT, `qa/reports/q${nn}.md`);
    if (existsSync(report)) {
      try {
        const verdict = readFileSync(report, 'utf8').match(/VERDICT:\s*(PASS|FAIL)/i);
        if (verdict) { status.verifiers[id].reportVerdict = verdict[1].toUpperCase(); saveStatus(); }
      } catch (error) { /* ignore */ }
    }
  }
  maybeFinish();
}

// ── launch ──────────────────────────────────────────────────────────────────
event(`SWARM RUN ids=${ids.join(',')} model=${MODEL} skipBuild=${SKIP_BUILD} skipVerify=${SKIP_VERIFY}`);
console.log(`Swarm: model=${MODEL} ids=${ids.length} buildTurns=${BUILD_TURNS} buildTime=${BUILD_TIME}s verifyTurns=${VERIFY_TURNS} verifyTime=${VERIFY_TIME}s`);
for (const id of ids) {
  if (!SKIP_BUILD) runAgent('build', id);
  else if (!SKIP_VERIFY) runAgent('verify', id);
}
if (ids.length === 0) finishResolve();
saveStatus();

process.on('SIGINT', () => {
  event('SIGINT — terminating children');
  for (const child of children.values()) { try { child.kill('SIGTERM'); } catch (error) { /* ignore */ } }
  process.exit(130);
});

await finished;
const buildersDone = Object.values(status.builders).filter((b) => b.state === 'done').length;
const verifiersDone = Object.values(status.verifiers).filter((v) => v.state === 'done').length;
const passes = Object.values(status.verifiers).filter((v) => v.verdict === 'PASS' || v.reportVerdict === 'PASS').length;
status.finishedAt = now();
saveStatus();
event(`FINISHED buildersDone=${buildersDone} verifiersDone=${verifiersDone} passes=${passes}`);
console.log(`Swarm finished: builders done ${buildersDone}/50 · verifiers done ${verifiersDone}/50 · verifier PASS ${passes}`);
process.exit(0);
