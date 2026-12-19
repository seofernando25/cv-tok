#!/usr/bin/env bun
// cv-tok voice pipeline (v2): multi-speaker Gemini TTS via OpenRouter, cached per beat.
//   bun tools/tts_direct.mjs all              → sync every video's beats, then assemble + word-align
//   bun tools/tts_direct.mjs 1,2,7            → only those ids
//   bun tools/tts_direct.mjs 7 --force        → ignore the beat cache
//   bun tools/tts_direct.mjs all --no-assemble | --no-align
//
// content/qNN.json → cast: { SPEAKER: { voice, style, label?, rate? } }, beats: [{ key, speaker, narration, hold?, silent? }]
// Each beat is synthesized with the speaker's Gemini voice; `style` goes in the `instructions` field
// (never in the spoken text). Raw PCM s16le 24 kHz mono is cached at logs/tts/v2/qNN-<i>-<key>.pcm keyed by
// a hash of model|voice|style|text. tools/tts_assemble.py stitches beats, writes audio/qNN.wav, and (unless
// --no-align) runs Parakeet ASR to get word timings for the karaoke captions.
//
// Key: OPENROUTER_API_KEY from ~/.hermes/.env, then ./.env, then the environment.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_ID = Math.max(0, ...readdirSync(join(ROOT, 'content')).filter((f) => /^q\d+\.json$/.test(f)).map((f) => parseInt(f.slice(1), 10)));
const RAW = join(ROOT, 'logs/tts/v2');
const MODEL = 'google/gemini-3.8-flash-lite-tts';
const ENDPOINT = 'https://openrouter.ai/api/v1/audio/speech';
const KEY_INFO = 'https://openrouter.ai/api/v1/key';
export const VOICES = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede', 'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat'];

function readKey(path) {
  if (!existsSync(path)) return '';
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = line.match(/^\s*(?:export\s+)?OPENROUTER_API_KEY\s*=\s*(.*)\s*$/);
    if (match) return match[1].replace(/^["']|["']$/g, '').trim();
  }
  return '';
}

const key = readKey(join(homedir(), '.hermes/.env')) || readKey(join(ROOT, '.env')) || process.env.OPENROUTER_API_KEY || '';
if (!key) throw new Error('OPENROUTER_API_KEY not found in ~/.hermes/.env, ./.env or the environment');

const args = process.argv.slice(2);
const force = args.includes('--force');
const passthrough = args.filter((a) => a === '--no-align');
const target = args.find((a) => !a.startsWith('--')) || 'all';
const ids = target === 'all' ? Array.from({ length: MAX_ID }, (_, i) => i + 1) : target.split(',').map(Number).filter((n) => n >= 1 && n <= MAX_ID);
const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
const pad = (n) => String(n).padStart(2, '0');

async function keyInfo() {
  const response = await fetch(KEY_INFO, { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
  if (!response?.ok) return null;
  const data = (await response.json()).data;
  return { usage: Number(data.usage ?? 0), remaining: Number(data.limit_remaining ?? NaN) };
}

async function synthesize({ text, voice, style }, attempt = 0) {
  const body = { model: MODEL, input: text, voice, response_format: 'pcm' };
  if (style) body.instructions = style;
  const response = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(body) }).catch((error) => ({ ok: false, status: 0, text: async () => error.message }));
  if (response.ok) return Buffer.from(await response.arrayBuffer());
  const detail = await response.text().catch(() => '');
  const retryable = response.status === 0 || response.status === 429 || response.status >= 500;
  if (retryable && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    return synthesize({ text, voice, style }, attempt + 1);
  }
  throw new Error(`TTS HTTP ${response.status}: ${String(detail).slice(0, 300)}`);
}

function collectTasks() {
  const tasks = [];
  for (const id of ids) {
    const path = join(ROOT, `content/q${pad(id)}.json`);
    if (!existsSync(path)) continue;
    let content;
    try {
      content = JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
      console.warn(`Q${pad(id)}: content JSON not parseable (${error.message}), skipping`);
      continue;
    }
    const cast = content.cast || {};
    (content.beats || []).forEach((beat, index) => {
      const text = String(beat.narration || '').trim();
      if (!text) return;
      const who = cast[beat.speaker] || Object.values(cast)[0] || { voice: 'Charon' };
      const voice = VOICES.includes(who.voice) ? who.voice : 'Charon';
      const style = String(who.style || '').trim();
      const name = `q${pad(id)}-${pad(index)}-${String(beat.key).replace(/[^a-z0-9-]/gi, '_')}`;
      const hash = createHash('sha1').update(`${MODEL}|${voice}|${style}|${text}`).digest('hex');
      const pcmPath = join(RAW, `${name}.pcm`);
      const hashPath = join(RAW, `${name}.hash`);
      const cached = !force && existsSync(pcmPath) && existsSync(hashPath) && readFileSync(hashPath, 'utf8').trim() === hash;
      tasks.push({ id, name, text, voice, style, hash, pcmPath, hashPath, cached });
    });
  }
  return tasks;
}

const before = await keyInfo();
if (before) console.log(`OpenRouter key: used $${before.usage.toFixed(4)} · remaining $${before.remaining.toFixed(4)}`);
mkdirSync(RAW, { recursive: true });
const tasks = collectTasks();
const todo = tasks.filter((t) => !t.cached);
console.log(`${tasks.length} spoken beats · ${tasks.length - todo.length} cached · ${todo.length} to synthesize`);

let cursor = 0;
let done = 0;
let failed = 0;
async function worker() {
  while (cursor < todo.length) {
    const task = todo[cursor++];
    try {
      const bytes = await synthesize(task);
      writeFileSync(task.pcmPath, bytes);
      writeFileSync(task.hashPath, task.hash);
      done++;
      if (done % 10 === 0 || done === todo.length) console.log(`  ${done}/${todo.length} (${task.name} · ${task.voice} · ${(bytes.length / 48000).toFixed(1)}s)`);
    } catch (error) {
      failed++;
      console.error(`  FAILED ${task.name}: ${error.message}`);
    }
  }
}
const concurrency = Number(process.env.TTS_CONCURRENCY || 6);
await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, todo.length)) }, () => worker()));
console.log(`synthesized ${done}, failed ${failed}`);
const after = await keyInfo();
if (after && before) console.log(`spent ~$${(after.usage - before.usage).toFixed(4)} · remaining $${after.remaining.toFixed(4)} (usage can lag a minute)`);

if (!args.includes('--no-assemble')) {
  const touched = [...new Set(tasks.map((t) => t.id))];
  const res = spawnSync('python3', [join(ROOT, 'tools/tts_assemble.py'), ...passthrough, ...touched.map(String)], { cwd: ROOT, stdio: 'inherit' });
  if (res.status) process.exitCode = res.status;
}
if (failed) process.exitCode = 1;
