# cv·tok — swarm brief (v2)

**cv·tok** is a dark, immersive, TikTok-style feed of 50 computer-vision explainers (CSI 5341). You scroll, a video plays with voice, music bed and word-synced captions. **Nothing is ever rendered to MP4**: every "video" is an ES module (`videos/qNN.js`) that draws each frame live on a 1080×1920 canvas in the browser, clocked by the voiceover audio. Your job is to make 1 video feel like a real creator's short, not a slide deck.

The old v1 videos (5 fixed beats, light paper, quiz cards, one voice) were repetitive slop. They are archived in `legacy/` — **do not copy them**. You may glance at `legacy/videos/qNN.js` only to salvage a good geometric idea.

## Your assignment

For each id you own:
1. `data/assignments.json` → `videos["NN"]` gives your **format** slug and **length** band (`short` 30–55 s, `mid` 55–110 s, `long` 110–180 s).
2. `data/formats.json` → that format's premise, suggested beat structure, suggested cast (voices + style), visual signature and mood. It is a starting point; keep the spirit, improve freely.
3. `data/questions.json` → the concept, the correct idea and why each wrong idea is wrong. This is the *content*, not the *format*: **do not present it as a multiple-choice question**. Never say "option C", "the answer is", "which of the following". Teach the idea; misconceptions can appear as characters, myths, wrong takes, traps.
4. Facts: `reference/exam-notes.md`, and the course vault at `/Users/fern/Library/Mobile Documents/iCloud~md~obsidian/Documents/ComputerVision/` (`Concepts/`, `Sources/`). Be technically exact. If unsure, say less.

Reference implementation: **`content/q24.json` + `videos/q24.js`** (format "the-number"). Study its patterns (shots per beat, `env.cue`, cine helpers, safe areas), not its look: your video must look different.

## Anti-slop rules (read twice)

- **Hook in the first 2 seconds.** First beat ≤ 10 words, provocative, concrete, curious. No "In this video", "Let's dive in", "Have you ever wondered", "Today we'll learn".
- **Every beat changes the picture.** One composed shot per beat (or a continuous shot evolving with the words). No static text walls. No bullet lists. No "card with a paragraph".
- **Show, then name.** Demonstrate the mechanism visually before or while the term is spoken. Concrete numbers, shapes, pixels, arrows, motion.
- **Voice like a person.** Contractions, rhythm, short sentences, a little attitude fitting the format's character. Each beat 3–35 words. Write the way it's spoken: "three by three", "C squared", "lambda", "R-CNN" ("R C N N"), "ResNet", "I zero and I one". No symbols, LaTeX, emoji, markdown, `#`, `*`, `_`, `<>`, `{}` in narration.
- **End on a line worth screenshotting** (a rule, a twist, a callback to the hook). No "Thanks for watching", no "Follow for more" (the feed has its own chrome).
- **Format fidelity.** A courtroom has a judge and a verdict. A group chat looks like a phone messenger. A nature doc whispers. A speedrun has a split timer. Commit to the bit for the whole video.
- **Accuracy over jokes.** The joke is the vehicle; the CS must be right.

## Content file `content/qNN.json` (schema v2)

```json
{
  "id": 7, "title": "≤ 5 punchy words", "format": "<your format slug>", "module": "<from data/briefs.json videos[id].module>",
  "accent": "indigo|teal|coral|blue|violet|rose|amber|emerald|sky|lime|pink",
  "mood": "tense|epic|playful|noir|dreamy|hype|lofi|minimal",
  "captions": "karaoke | top | off",
  "posterBeat": "<beat key for thumbnails>",
  "cast": {
    "HOST":  { "voice": "Puck", "style": "Upbeat, teasing, quick. Leans on key words.", "label": "", "color": "amber", "rate": 1.0 },
    "JUDGE": { "voice": "Gacrux", "style": "Stern, slow, gravelly courtroom judge.", "label": "THE JUDGE" }
  },
  "beats": [
    { "key": "cold-open", "speaker": "HOST", "narration": "...", "hold": 0.4 },
    { "key": "silence", "silent": 1.5, "cap": "off" }
  ],
  "social": { "handle": "cv.tok", "caption": "...", "hashtags": "#... (4-6)", "likes": 0, "saves": 0, "shares": 0,
              "sound": "original sound · cv.tok · <voice names>",
              "comments": [ { "user": "...", "text": "...", "likes": 0, "time": "3h", "replies": [ { "user": "cv.tok", "text": "...", "likes": 0, "time": "2h" } ] } ] }
}
```

- `beats`: 4–30 beats, kebab-case unique keys, in order. `speaker` must be a cast key. `hold` adds silence after a beat (dramatic pause, a reveal landing). A beat with no narration needs `"silent": seconds`. `cap: "off"` hides captions for that beat (e.g. when the scene shows the words itself).
- `cast`: 1–5 speakers. **Voices** (all Gemini): Zephyr (bright), Puck (upbeat), Charon (informative, low), Kore (firm), Fenrir (excitable), Leda (youthful), Orus (firm, deep), Aoede (breezy), Callirrhoe (easy-going), Autonoe (bright), Enceladus (breathy), Iapetus (clear), Umbriel (easy-going, mysterious), Algieba (smooth), Despina (smooth), Erinome (clear), Algenib (gravelly), Rasalgethi (informative), Laomedeia (upbeat), Achernar (soft), Alnilam (firm), Schedar (even), Gacrux (mature), Pulcherrima (forward), Achird (friendly), Zubenelgenubi (casual), Vindemiatrix (gentle), Sadachbia (lively), Sadaltager (knowledgeable), Sulafat (warm). `style` is a direction for the voice actor (sent as TTS instructions, never spoken). `label` (optional) shows the speaker name above the captions — use it in multi-speaker formats. `rate` 0.8–1.25 speeds a speaker up/down.
- **Length**: words ÷ 2.5 + pauses ≈ seconds. Hit your band. Long formats earn their length with more story/acts, not slower talking.
- `social`: a lived-in comment section (5–8 top-level comments, some replies, one from `cv.tok`, a confidently wrong student corrected kindly, an inside joke about the format). Counts plausible for a study creator.

## Scene file `videos/qNN.js`

```js
import { defineVideo, W, H, DARK, NEON, neon, clamp, lerp, easeOut, easeOutBack, /* … */ } from '../lib/kit.js';
export default defineVideo({
  id: 7,
  backdrop: { style: 'void' },   // or false to paint your own full background in draw()
  draw(ctx, t, env) { /* full-bleed 1080×1920 */ },
});
```

**Timing — never hard-code absolute seconds.** Real voice timings replace estimates later.
- `env.key` / `env.current` — current beat; `env.is('a','b')`; `env.reached('key')`.
- `env.phase('key')` → `{ p 0..1, local seconds since start, dur, active }`; `env.span('a','c')` spans several beats (continuous shots).
- `env.cue('key', 'word')` → seconds since that word was spoken in that beat (negative = not yet). Sync reveals to words: `easeOutBack(clamp(env.cue('reveal','twenty') / 0.4))`.
- `env.spoken()` → words spoken so far in the current beat (for typing/karaoke inside the scene).
- `env.beats` (all timed beats: `start,end,dur,speaker,words`), `env.speaker`, `env.duration`, `env.t`.

**Screen layout (1080×1920 canvas units):**
- Main action: **y 120–1150**. The DOM captions occupy **y ~1200–1500** (keep that band calm/dark), creator meta y ≥ 1560. On phones the like/comment rail floats over **x > 940, y > 1000**: nothing important there.
- `captions: "top"` moves captions to y ~210–450 (then you may use the lower area); `"off"` hides them (kinetic-type or chat formats that show the words themselves).
- Type ≥ 30 px for labels, ≥ 48 px for things that must be read; the phone view is ~380 px wide.

**Kit (`lib/kit.js`)** — new cinematic layer (`lib/cine.js`) plus the old geometry helpers:
- Stage/light: `stage(ctx,t,{accent,style:'void|grid|stars|scan|dots|horizon|paper-night',glow,glowAt})` (drawn for you unless `backdrop:false`), `grain(ctx,t,a)`, `vignette(ctx,s)`, `spotlight(ctx,x,y,r,a)`, `glow(ctx,colour,blur,fn)`, `particles(ctx,t,{…})`, `fog(c,k)`.
- Camera: `camera(ctx,{zoom,x,y,rot,shake,t})` inside save/restore; `drift(t,amp,speed)`.
- Type: `bigType(ctx,str,x,y,{size,p,mode:'rise|type|scale|blur',glowColor})`, `karaoke(ctx,{words|str,t|p,x,y,maxW,size})`, `typed(str,p)`, `label(ctx,str,x,y,{…})` (mono caps), `counter(a,b,p)`, `chapter(ctx,kicker,title,{p})`, `text(ctx,str,x,y,{size,weight,family:'display|body|mono',color,align,alpha})`, `wrapLines`.
- Surfaces/props: `rr` (rounded rect path), `glass(ctx,x,y,w,h,{accent,rim})`, `neonPath(ctx,pts,{colour,width,p})`, `chatBubble(ctx,{x,y,w,str,side,name,p,typing,t})`, `waveform(ctx,t,{x,y,w,h,level})`, `lowerThird(ctx,name,role,{p})`, `clockHUD(ctx,seconds,x,y)`, `transition(ctx,p,{kind:'flash|wipe|iris|glitch'})`.
- Geometry: `View3D`, `makePlot`, `drawMatrix`, `arrow`, `bezier`, `line`, `circle`, … (see `lib/README.md`). Colours: `DARK` (bg, ink, dim, good, bad…), `NEON[name]`, `neon(name)`, `withAlpha`, `mix`.
- The old light helpers (`questionCard`, `choiceCard`, `answerBanner`, `pill`, `PALETTE.paper`) are **banned** in v2.
- Write your own local helpers freely inside your scene file. **Do not edit** anything in `lib/`, `js/`, `css/`, `tools/`, `server.mjs`, `index.html`, `data/*.json` (shared by other agents running right now). Only touch `content/qNN.json`, `videos/qNN.js` for your ids (plus generated `audio/qNN.wav`, `data/audio/qNN.json`, `logs/tts/v2/qNN-*`, `qa/sheets/qNN.png`).

**Look:** dark, cinematic, luminous. Big shapes, neon light, depth, camera motion, grain, vignette. Each format has its own visual signature (formats.json) — a courtroom is wood and gavels, a group chat is a phone UI, a nature doc is shallow-focus telephoto, a speedrun is a HUD. Vary composition, palette and motion. **Deterministic** (no `Math.random`, use `rng(seed)`), no DOM/timers/fetch, **< 8 ms per frame** (avoid thousands of draw calls; cache nothing that depends on t).

## Workflow per video

1. Write `content/qNN.json`, then `videos/qNN.js`.
2. `bun tools/check_video.mjs NN --sheet` → fix every FAIL. Then **look at** `qa/sheets/qNN.png` with your Read tool (two frames per beat). Check: nothing clipped, captions band clear, readable, beautiful, every beat visually distinct, format obvious at a glance. Iterate until it's genuinely good.
3. Voice it: `bun tools/tts_direct.mjs NN --no-align` (OpenRouter Gemini TTS; cached per beat, ~$0.01/video — don't loop it pointlessly; re-run only after narration/cast changes). Then re-run the check with real timings and look at the sheet again.
4. Report one line per video: id, format, duration, beats, voices, and anything you couldn't resolve.
