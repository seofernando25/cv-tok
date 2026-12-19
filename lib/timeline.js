// Timeline model shared by the browser player, the live catalog server and the Node validator.
// v2 (cv-tok): any number of beats with free-form keys, per-beat speakers, word-level timings.

import { color } from './tokens.js';
import { clamp, lerp } from './motion.js';

const LEAD_IN = 0.45;
const GAP = 0.28;
const TAIL = 1.4;
const WORDS_PER_SECOND = 2.5;

const wordsOf = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);

/** Estimate a beat timeline from word counts (used until real TTS timings exist). */
export function estimateTimeline(content) {
  const beats = content.beats || [];
  let cursor = 0;
  return beats.map((beat, index) => {
    const n = wordsOf(beat.narration).length;
    const speech = n ? Math.max(0.9, n / WORDS_PER_SECOND) : Number(beat.silent || 2);
    const lead = index === 0 ? LEAD_IN : 0;
    const tail = (index === beats.length - 1 ? TAIL : GAP) + Number(beat.hold || 0);
    const start = cursor;
    const end = cursor + lead + speech + tail;
    cursor = end;
    const speechStart = start + lead;
    return { key: beat.key, start: round(start), end: round(end), speechStart: round(speechStart), speechEnd: round(speechStart + speech) };
  });
}

export function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Spread the narration's words over [a, b] by character length (fallback when no ASR timings). */
function spreadWords(narration, a, b) {
  const words = wordsOf(narration);
  const total = words.reduce((s, w) => s + w.length + 1, 0) || 1;
  let acc = 0;
  return words.map((w) => {
    const s = a + ((b - a) * acc) / total;
    acc += w.length + 1;
    return { w, s: round(s), e: round(a + ((b - a) * acc) / total) };
  });
}

/** True when the audio manifest's beats line up key-for-key with the content's beats. */
function hasMeasuredTimings(audioEntry, beats) {
  const measured = audioEntry?.beats;
  if (!Array.isArray(measured) || measured.length !== beats.length) return false;
  return measured.every((b, i) => b.key === beats[i].key);
}

/** Merge content + optional measured audio timings into timed beats. */
export function resolveBeats(content, audioEntry = null) {
  const defaults = content.beats || [];
  const timed = hasMeasuredTimings(audioEntry, defaults) ? audioEntry.beats : estimateTimeline(content);
  const cast = content.cast || {};
  return defaults.map((beat, index) => {
    const t = timed[index] || {};
    const start = Number(t.start ?? 0);
    const end = Number(t.end ?? start + 1);
    const ss = Number(t.speechStart ?? start);
    const se = Number(t.speechEnd ?? end);
    const words = Array.isArray(t.words) && t.words.length ? t.words : spreadWords(beat.narration, ss, se);
    const speaker = beat.speaker || Object.keys(cast)[0] || 'NARRATOR';
    return {
      ...beat,
      key: beat.key || `b${index + 1}`,
      index,
      speaker,
      speakerLabel: cast[speaker]?.label || '',
      narration: beat.narration || '',
      caption: beat.caption ?? beat.narration ?? '',
      start: round(start),
      end: round(end),
      dur: round(Math.max(0.01, end - start)),
      speechStart: round(ss),
      speechEnd: round(se),
      words,
    };
  });
}

/** Build the catalog entry used by the client from the raw files. */
export function buildEntry({ id, content, question, moduleMeta, audioEntry = null }) {
  const beats = resolveBeats(content, audioEntry);
  const measured = hasMeasuredTimings(audioEntry, beats);
  const duration = measured && audioEntry.duration ? Number(audioEntry.duration) : beats[beats.length - 1].end;
  return {
    id,
    title: content.title || `Question ${id}`,
    format: content.format || '',
    module: content.module || 'misc',
    moduleLabel: moduleMeta?.label || content.module || '',
    moduleShort: moduleMeta?.short || '',
    set: moduleMeta?.set || 'course',
    accent: content.accent || moduleMeta?.accent || 'indigo',
    mood: content.mood || 'minimal',
    captions: content.captions || 'karaoke',
    question: question?.question || '',
    options: question?.options || [],
    answer: question?.answer || '',
    hint: question?.hint || '',
    content,
    beats,
    duration: round(duration),
    audio: measured ? audioEntry.audio : null,
    estimated: !measured,
    posterBeat: content.posterBeat || beats[Math.min(beats.length - 1, 1)].key,
  };
}

/** Which beat is active at time t. */
export function beatIndexAt(beats, t) {
  for (let i = beats.length - 1; i >= 0; i--) {
    if (t >= beats[i].start) return i;
  }
  return 0;
}

function phaseOf(beat, time) {
  const raw = (time - beat.start) / beat.dur;
  return { key: beat.key, p: clamp(raw), raw, active: raw >= 0 && raw < 1, local: time - beat.start, dur: beat.dur, start: beat.start, end: beat.end };
}

const NO_PHASE = { p: 0, raw: -1, active: false, local: -1, dur: 1, start: 0, end: 0 };

/** Build the env passed to scene.draw and the shared chrome. */
export function makeEnv(entry, def, t) {
  const time = clamp(t, 0, entry.duration);
  const index = beatIndexAt(entry.beats, time);
  const current = entry.beats[index];
  const find = (k) => (typeof k === 'number' ? entry.beats[k] : entry.beats.find((b) => b.key === k)) || null;
  return {
    id: entry.id,
    t: time,
    duration: entry.duration,
    entry,
    def,
    accent: color(entry.accent),
    accentName: entry.accent,
    beats: entry.beats,
    beatIndex: index,
    current,
    key: current.key,
    speaker: current.speaker,
    /** Timed beat by key or index (null if missing). */
    beat: find,
    /** Phase of a beat: { p 0..1, raw, active, local seconds, dur, start, end }. */
    phase(k) {
      const beat = find(k);
      return beat ? phaseOf(beat, time) : { ...NO_PHASE, key: k };
    },
    /** Phase across a run of beats, from the start of `a` to the end of `b` (inclusive). */
    span(a, b) {
      const A = find(a);
      const B = find(b ?? a);
      if (!A || !B) return { ...NO_PHASE };
      return phaseOf({ key: `${A.key}..${B.key}`, start: A.start, end: B.end, dur: Math.max(0.01, B.end - A.start) }, time);
    },
    /** Is the current beat one of these keys? */
    is(...keys) {
      return keys.includes(current.key);
    },
    /** Has playback reached the start of beat k? */
    reached(k) {
      const beat = find(k);
      return !!beat && time >= beat.start;
    },
    /** Words of a beat (default current) that have started being spoken. */
    spoken(k) {
      const beat = k ? find(k) : current;
      if (!beat) return { words: [], count: 0, last: null, lastP: 0 };
      const words = beat.words.filter((w) => w.s <= time);
      const last = words[words.length - 1] || null;
      return { words, count: words.length, last, lastP: last ? clamp((time - last.s) / Math.max(0.05, last.e - last.s)) : 0 };
    },
    /** Seconds since a word containing `needle` in beat k was spoken (negative = not yet / missing). */
    cue(k, needle) {
      const beat = find(k);
      if (!beat) return -1;
      const n = String(needle).toLowerCase().replace(/[^a-z0-9]/g, '');
      const w = beat.words.find((x) => x.w.toLowerCase().replace(/[^a-z0-9]/g, '').includes(n));
      return w ? time - w.s : -1;
    },
    progress: entry.duration ? time / entry.duration : 0,
    between(a, b) {
      return clamp((time - a) / Math.max(1e-6, b - a));
    },
    lerpTime(a, b, fraction) {
      return lerp(a, b, clamp(fraction));
    },
  };
}
