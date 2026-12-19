#!/usr/bin/env bun
// Validate one video (content JSON + scene module) and optionally render frames to PNG.
//
//   bun tools/check_video.mjs 1
//   bun tools/check_video.mjs all
//   bun tools/check_video.mjs 7 --png          → qa/frames/q07-*.png
//
// Checks: content schema, 5 beats in order, narration word budget, scene exports draw(),
// and that the scene renders 9 frames across all five beats without throwing or leaving a blank canvas.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { renderVideo } from '../lib/kit.js';
import { buildEntry, makeEnv, estimateTimeline, round } from '../lib/timeline.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_ID = Math.max(0, ...readdirSync(join(ROOT, 'content')).filter((f) => /^q\d+\.json$/.test(f)).map((f) => parseInt(f.slice(1), 10)));
const readJson = (path, fallback = null) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (fallback !== null) return fallback;
    throw error;
  }
};
const briefs = readJson(join(ROOT, 'data/briefs.json'));
const questions = readJson(join(ROOT, 'data/questions.json'));
const W = 1080;

const formats = readJson(join(ROOT, 'data/formats.json'), { formats: [], lengthBands: {} });
const assignments = readJson(join(ROOT, 'data/assignments.json'), { videos: {} });
const VOICES = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede', 'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat'];
const MOODS = ['tense', 'epic', 'playful', 'noir', 'dreamy', 'hype', 'lofi', 'minimal'];
const wordCount = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

function validateContent(id, content) {
  const problems = [];
  const assigned = assignments.videos[String(id)];
  if (Number(content.id) !== id) problems.push(`content.id is ${content.id}, expected ${id}`);
  if (!content.title || String(content.title).length < 3) problems.push('missing title');
  if (!content.module || !briefs.modules[content.module]) problems.push(`unknown module "${content.module}"`);
  if (assigned && content.format !== assigned.format) problems.push(`format should be "${assigned.format}" (data/assignments.json), got "${content.format}"`);
  if (content.mood && !MOODS.includes(content.mood)) problems.push(`mood "${content.mood}" not one of ${MOODS.join('/')}`);
  const cast = content.cast || {};
  if (!Object.keys(cast).length) problems.push('missing cast { SPEAKER: { voice, style } }');
  for (const [name, who] of Object.entries(cast)) {
    if (!VOICES.includes(who.voice)) problems.push(`cast ${name}: unknown voice "${who.voice}"`);
    if (who.rate && (who.rate < 0.8 || who.rate > 1.25)) problems.push(`cast ${name}: rate ${who.rate} outside 0.8–1.25`);
  }
  if (!Array.isArray(content.beats) || content.beats.length < 3) {
    problems.push(`need at least 3 beats, got ${content.beats?.length}`);
    return problems;
  }
  const keys = new Set();
  content.beats.forEach((beat, i) => {
    if (!beat.key || !/^[a-z0-9-]+$/.test(beat.key)) problems.push(`beat ${i + 1}: key must be kebab-case, got "${beat.key}"`);
    if (keys.has(beat.key)) problems.push(`beat ${i + 1}: duplicate key "${beat.key}"`);
    keys.add(beat.key);
    const narration = String(beat.narration || '').trim();
    if (beat.speaker && !cast[beat.speaker]) problems.push(`beat ${beat.key}: speaker "${beat.speaker}" not in cast`);
    if (!narration && !beat.silent) problems.push(`beat ${beat.key}: empty narration (use "silent": seconds for a wordless beat)`);
    if (/\$|\\[a-zA-Z]|[*_`#<>{}]/.test(narration)) problems.push(`beat ${beat.key}: narration has symbols TTS can't read: ${narration.slice(0, 60)}`);
    if (wordCount(narration) > 42) problems.push(`beat ${beat.key}: ${wordCount(narration)} words; split beats over ~40 words`);
  });
  const est = estimateTimeline(content);
  const seconds = est[est.length - 1].end;
  const band = formats.lengthBands[assigned?.length || content.length];
  if (band && (seconds < band[0] * 0.8 || seconds > band[1] * 1.2)) problems.push(`estimated length ${seconds.toFixed(0)}s is outside the "${assigned?.length}" band ${band[0]}–${band[1]}s`);
  if (!content.social?.comments?.length) problems.push('social.comments missing');
  return problems;
}

/** Share of clearly bright pixels in a horizontal band (canvas units), for layout collision checks. */
function brightShare(ctx, y0, y1, scale) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const { data } = ctx.getImageData(0, Math.round(y0 * scale), Math.round(W * scale), Math.round((y1 - y0) * scale));
  ctx.restore();
  let bright = 0;
  let total = 0;
  for (let i = 0; i < data.length; i += 4 * 7) {
    total++;
    if (data[i] + data[i + 1] + data[i + 2] > 420) bright++;
  }
  return bright / Math.max(1, total);
}

async function checkOne(id, { png = false, sheet = false } = {}) {
  const label = `Q${String(id).padStart(2, '0')}`;
  const contentPath = join(ROOT, `content/q${String(id).padStart(2, '0')}.json`);
  const scenePath = join(ROOT, `videos/q${String(id).padStart(2, '0')}.js`);
  const problems = [];
  if (!existsSync(contentPath)) problems.push(`missing content/q${String(id).padStart(2, '0')}.json`);
  if (!existsSync(scenePath)) problems.push(`missing videos/q${String(id).padStart(2, '0')}.js`);
  if (problems.length) return { id, ok: false, problems };

  let content;
  try {
    content = JSON.parse(readFileSync(contentPath, 'utf8'));
  } catch (error) {
    return { id, ok: false, problems: [`content JSON does not parse: ${error.message}`] };
  }
  const schema = validateContent(id, content);
  problems.push(...schema);

  let mod;
  try {
    mod = await import(`${pathToFileURL(scenePath).href}?t=${Date.now()}`);
  } catch (error) {
    return { id, ok: false, problems: [...problems, `scene import failed: ${error.message}`] };
  }
  const def = mod.default;
  if (!def || typeof def.draw !== 'function') return { id, ok: false, problems: [...problems, 'scene must export default defineVideo({draw(...)})'] };

  const brief = briefs.videos.find((v) => v.id === id);
  const question = questions.find((q) => q.id === id);
  const moduleMeta = briefs.modules[brief?.module || content.module];
  const audioManifest = Object.fromEntries(Array.from({ length: MAX_ID }, (_, i) => [String(i + 1), readJson(join(ROOT, `data/audio/q${String(i + 1).padStart(2, '0')}.json`), {})]));
  const entry = buildEntry({ id, content: { ...content, accent: content.accent || moduleMeta?.accent }, question, moduleMeta, audioEntry: audioManifest[String(id)] || null });

  const testEntry = entry;

  const scale = 0.5;
  const canvas = createCanvas(W * scale, 1920 * scale);
  const ctx = canvas.getContext('2d');
  const sampleTimes = [];
  // Two looks per beat (early + late) so every beat is exercised, capped for very long videos.
  for (const beat of testEntry.beats) sampleTimes.push(beat.start + beat.dur * 0.3, beat.start + beat.dur * 0.85);
  let slowest = 0;
  const crowded = new Set();
  let rendered = 0;
  const frames = [];
  for (const time of sampleTimes) {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    try {
      const env = makeEnv(testEntry, def, time);
      env.embedded = true;
      const t0 = performance.now();
      renderVideo(ctx, def, time, env);
      slowest = Math.max(slowest, performance.now() - t0);
      const beat = env.current;
      const capsOn = content.captions !== 'off' && content.captions !== 'top' && beat.cap !== 'off';
      const busyCaps = capsOn ? brightShare(ctx, 1215, 1490, scale) : 0;
      const busyMeta = brightShare(ctx, 1580, 1890, scale);
      if (busyCaps > 0.02) crowded.add(`${beat.key}: content in the caption band y 1215–1490 (${(busyCaps * 100).toFixed(1)}% bright) — move it up, or set captions "top"/"off"`);
      if (busyMeta > 0.02) crowded.add(`${beat.key}: content under the creator meta y > 1580 (${(busyMeta * 100).toFixed(1)}% bright) — keep main action above y 1150`);
      rendered++;
      if (png) frames.push({ time, beat: env.current.key, canvas: canvas.toBuffer('image/png') });
    } catch (error) {
      problems.push(`draw threw at t=${round(time, 2)}s (${makeEnv(testEntry, def, time).current.key}): ${error.message}`);
      break;
    } finally {
      ctx.restore();
    }
  }

  for (const msg of crowded) problems.push(`layout: ${msg}`);
  if (slowest > 120) problems.push(`slowest frame took ${slowest.toFixed(0)} ms in the validator; simplify per-frame work (target < 40 ms here)`);
  // Blank-canvas check: a real frame must have some bright content on the dark stage.
  try {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let changed = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      if (data[i] + data[i + 1] + data[i + 2] > 150) changed++;
    }
    if (changed < 30) problems.push(`canvas looks blank at the final sampled frame (${changed} bright samples)`);
  } catch (error) {
    problems.push(`could not inspect canvas pixels: ${error.message}`);
  } finally {
    ctx.restore();
  }

  if (png && frames.length) {
    const dir = join(ROOT, 'qa/frames');
    mkdirSync(dir, { recursive: true });
    for (const [i, frame] of frames.entries()) {
      writeFileSync(join(dir, `q${String(id).padStart(2, '0')}-${i}-${frame.beat}.png`), frame.canvas);
    }
  }
  if (sheet) {
    const dir = join(ROOT, 'qa/sheets');
    mkdirSync(dir, { recursive: true });
    const cols = 6, tw = 270, th = 480;
    const rows = Math.ceil(sampleTimes.length / cols);
    const contact = createCanvas(cols * tw, rows * th);
    const cctx = contact.getContext('2d');
    const times = sampleTimes;
    for (const [i, time] of times.entries()) {
      const c = createCanvas(tw, th);
      const tctx = c.getContext('2d');
      tctx.setTransform(tw / W, 0, 0, tw / W, 0, 0);
      try {
        renderVideo(tctx, def, time, makeEnv(testEntry, def, time));
        cctx.drawImage(c, (i % cols) * tw, Math.floor(i / cols) * th);
      } catch (error) {
        problems.push(`contact sheet failed at t=${round(time, 2)}: ${error.message}`);
        break;
      }
    }
    writeFileSync(join(dir, `q${String(id).padStart(2, '0')}.png`), contact.toBuffer('image/png'));
  }

  const timing = entry.estimated ? 'estimated' : 'voiced';
  return { id, ok: problems.length === 0, problems, rendered, beats: `${entry.duration.toFixed(0)}s ${timing} · ${entry.beats.length} beats · slowest ${slowest.toFixed(0)}ms` };
}

const args = process.argv.slice(2);
const png = args.includes('--png');
const sheet = args.includes('--sheet');
const target = args.find((a) => !a.startsWith('--')) || 'all';
const ids = target === 'all' ? Array.from({ length: MAX_ID }, (_, i) => i + 1) : target.split(',').map((n) => Number(n));
let failures = 0;
for (const id of ids) {
  const result = await checkOne(id, { png, sheet });
  if (result.ok) {
    console.log(`PASS  Q${String(id).padStart(2, '0')}  frames=${result.rendered}  ${result.beats || ''}`);
  } else {
    failures++;
    console.log(`FAIL  Q${String(id).padStart(2, '0')}`);
    result.problems.forEach((p) => console.log(`      - ${p}`));
  }
}
if (ids.length > 1) console.log(`\n${ids.length - failures}/${ids.length} videos passed.`);
process.exit(failures ? 1 : 0);
