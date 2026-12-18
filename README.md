# cv·tok

A dark, TikTok-style feed of 50 computer-vision explainers for CSI 5341. Each "video" is a canvas scene drawn live in the browser, clocked by a Gemini voiceover. There is no MP4 anywhere.

```bash
PORT=4174 bun server.mjs        # → http://localhost:4174
```

Controls: scroll / ↑ ↓ / j k to move between videos · space to pause · ← → to seek 5 s · double-click to like · c for comments · b to browse · m to mute · n to toggle the music bed · a to switch between auto-advance and loop.

## Layout

| path | what |
| --- | --- |
| `index.html`, `js/feed.js`, `css/feed.css` | the feed: snap-scroll slides, live canvases for nearby slides only, audio-clocked playback, word-synced captions, ambient light, comments, browse |
| `js/soundbed.js` | procedural WebAudio music beds, one per mood, ducked under the voice |
| `lib/` | scene kit (`kit.js`): `cine.js` (dark stage, camera, kinetic type, props), `timeline.js` (beats, word cues), geometry helpers |
| `content/qNN.json` | script: format, cast (Gemini voices + style), beats, social set dressing |
| `videos/qNN.js` | scene module: `defineVideo({ draw(ctx, t, env) })` |
| `data/formats.json` | the 50 video formats · `data/assignments.json` question → format, length band, feed order |
| `data/audio/qNN.json`, `audio/qNN.wav` | measured beat timings + word timings, and the voiceover |
| `DIRECTION.md` | creative + technical brief for anyone (or any agent) making a video |
| `legacy/` | the v1 light-mode quiz videos, kept for reference |

## Pipeline

```bash
bun tools/check_video.mjs 7 --sheet      # validate + qa/sheets/q07.png contact sheet (two frames per beat)
bun tools/tts_direct.mjs 7               # Gemini TTS per beat (cached), assemble WAV, Parakeet word alignment
bun tools/tts_direct.mjs all --no-align  # fast pass without ASR
```

The TTS step reads `OPENROUTER_API_KEY` from `~/.hermes/.env` (then `./.env`). The cache key is model, voice, style and text, so only beats you change get re-synthesized. A clip costs roughly $0.0013 per 8 seconds of speech. Word alignment uses the vault's Parakeet transcriber (`Tools/transcribe`). Captions always show the script text, placed at the spoken times.
