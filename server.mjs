#!/usr/bin/env bun
// Zero-dependency static server + live catalog API + Server-Sent Events for Gauntlet Tok.
//   bun server.mjs            → http://localhost:4173
//   PORT=8080 bun server.mjs
//
// GET /api/catalog   full live catalog (scans content/, videos/, data/audio_manifest.json on every call)
// GET /api/events    SSE stream: pushes { ready, withAudio, pending, added, changed, rev } whenever files change
//
// The feed and Explore grid call /api/catalog on load and subscribe to /api/events, so each builder's video
// appears (and hot-reloads) the moment its files land on disk — no build step, no restart.

import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync, createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntry } from './lib/timeline.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const MAX_ID = Math.max(0, ...readdirSync(join(ROOT, 'content')).filter((f) => /^q\d+\.json$/.test(f)).map((f) => parseInt(f.slice(1), 10)));
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fallback;
  }
}

function fileRev(paths) {
  const hash = createHash('sha1');
  for (const path of paths) {
    try {
      const stat = statSync(path);
      hash.update(`${stat.size}:${Math.round(stat.mtimeMs)}|`);
    } catch (error) {
      hash.update('missing|');
    }
  }
  return hash.digest('hex').slice(0, 10);
}

function catalog() {
  const briefs = readJson(join(ROOT, 'data/briefs.json'), { modules: {}, videos: [] });
  const questions = readJson(join(ROOT, 'data/questions.json'), []);
  const audioManifest = Object.fromEntries(Array.from({ length: MAX_ID }, (_, i) => [String(i + 1), readJson(join(ROOT, `data/audio/q${String(i + 1).padStart(2, '0')}.json`), null)]));
  const videos = [];
  const pending = [];
  const rev = {};
  let withAudio = 0;

  for (let id = 1; id <= MAX_ID; id++) {
    const nn = String(id).padStart(2, '0');
    const contentPath = join(ROOT, 'content', `q${nn}.json`);
    const scenePath = join(ROOT, 'videos', `q${nn}.js`);
    if (!existsSync(contentPath) || !existsSync(scenePath)) {
      pending.push(id);
      continue;
    }
    try {
      const content = JSON.parse(readFileSync(contentPath, 'utf8'));
      if (!Array.isArray(content.beats) || content.beats.length < 3 || !content.format) {
        pending.push(id);
        continue;
      }
      const brief = briefs.videos.find((v) => v.id === id);
      const moduleMeta = briefs.modules[brief?.module || content.module];
      const audioEntry = audioManifest[String(id)] || null;
      const entry = buildEntry({ id, content, question: questions.find((q) => q.id === id), moduleMeta, audioEntry });
      if (entry.audio) {
        if (existsSync(join(ROOT, entry.audio))) withAudio++;
        else entry.estimated = true;
      }
      entry.rev = fileRev([contentPath, scenePath, entry.audio ? join(ROOT, entry.audio) : join(ROOT, 'data/no-audio')]);
      rev[String(id)] = entry.rev;
      videos.push(entry);
    } catch (error) {
      pending.push(id);
    }
  }

  const assignments = readJson(join(ROOT, 'data/assignments.json'), { order: [] });
  const rank = new Map(assignments.order.map((id, i) => [id, i]));
  videos.sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
  const formats = readJson(join(ROOT, 'data/formats.json'), { formats: [] }).formats;
  const formatNames = Object.fromEntries(formats.map((f) => [f.slug, { name: f.name, group: f.group }]));
  return { generatedAt: new Date().toISOString(), total: MAX_ID, ready: videos.length, withAudio, pending, rev, modules: briefs.modules, formats: formatNames, videos };
}

// ── SSE broadcast: poll stat signatures twice a second, push only when something changes ──
const clients = new Set();
let lastSignature = '';
let lastRev = {};

function broadcastCatalog({ initial = false } = {}) {
  const full = catalog();
  const rev = full.rev;
  const added = initial ? [] : Object.keys(rev).filter((id) => !(id in lastRev));
  const changed = initial ? [] : Object.keys(rev).filter((id) => id in lastRev && lastRev[id] !== rev[id]);
  const removed = initial ? [] : Object.keys(lastRev).filter((id) => !(id in rev));
  const signature = JSON.stringify({ rev, withAudio: full.withAudio });
  if (!initial && signature === lastSignature) return;
  lastSignature = signature;
  lastRev = rev;
  const payload = JSON.stringify({
    type: 'catalog', ready: full.ready, total: full.total, withAudio: full.withAudio, pending: full.pending,
    added: added.map(Number), changed: changed.map(Number), removed: removed.map(Number), rev, at: Date.now(),
  });
  for (const res of clients) {
    try {
      res.write(`event: catalog\ndata: ${payload}\n\n`);
    } catch (error) {
      clients.delete(res);
    }
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(payload));
}

/** Parse a single `bytes=a-b` Range header. Returns null (no/ignored range), 'invalid', or { start, end }. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!match || (!match[1] && !match[2])) return null;
  let start;
  let end;
  if (match[1]) {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  } else {
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  }
  if (start > end || start >= size) return 'invalid';
  return { start, end };
}

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname === '/api/catalog') return sendJson(res, 200, catalog());
    if (url.pathname === '/api/health') {
      const full = catalog();
      return sendJson(res, 200, { ok: true, ready: full.ready, total: full.total, withAudio: full.withAudio, pending: full.pending });
    }
    if (url.pathname === '/api/events') {
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive', 'access-control-allow-origin': '*', 'x-accel-buffering': 'no',
      });
      res.write(`retry: 1500\n\n`);
      clients.add(res);
      const full = catalog();
      const hello = JSON.stringify({ type: 'hello', ready: full.ready, total: full.total, withAudio: full.withAudio, pending: full.pending, added: [], changed: [], rev: full.rev });
      res.write(`event: catalog\ndata: ${hello}\n\n`);
      const heartbeat = setInterval(() => { try { res.write(`: keep-alive ${Date.now()}\n\n`); } catch (error) { /* closed */ } }, 15000);
      req.on('close', () => { clearInterval(heartbeat); clients.delete(res); });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'method not allowed' });

    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = normalize(join(ROOT, pathname));
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) return sendJson(res, 403, { error: 'forbidden' });
    if (!existsSync(filePath) || !statSync(filePath).isFile()) return sendJson(res, 404, { error: 'not found' });

    const ext = extname(filePath).toLowerCase();
    const size = statSync(filePath).size;
    const headers = {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': ['.html', '.js', '.css', '.json'].includes(ext) ? 'no-cache' : 'public, max-age=60',
      'accept-ranges': 'bytes',
    };
    // Byte ranges: browsers need 206 responses to seek inside audio (pause/resume, scrubbing).
    const range = parseRange(req.headers.range, size);
    if (range === 'invalid') {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      return res.end();
    }
    if (range) {
      res.writeHead(206, { ...headers, 'content-range': `bytes ${range.start}-${range.end}/${size}`, 'content-length': range.end - range.start + 1 });
      if (req.method === 'HEAD') return res.end();
      return createReadStream(filePath, range).pipe(res);
    }
    res.writeHead(200, { ...headers, 'content-length': size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(filePath).pipe(res);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(PORT, () => {
  broadcastCatalog({ initial: true });
  setInterval(() => broadcastCatalog(), 650);
  console.log(`cv-tok running at http://localhost:${PORT}  (feed: / · SSE: /api/events)`);
});
