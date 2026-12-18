# Gauntlet Tok — shared animation kit (`lib/kit.js`)

Every scene imports from one place:

```js
import { defineVideo, PALETTE, soft, withAlpha, clamp, lerp, segEase, easeOut, pop, View3D, ... } from '../lib/kit.js';
```

The kit is factored into small modules that `lib/kit.js` re-exports:

| file | what it gives you |
| --- | --- |
| `tokens.js` | `W` (1080), `H` (1920), `PALETTE`, `FONTS`, `BEAT_KEYS`, `BEAT_LABELS`, `color()`, `mix()`, `soft()`, `shade()`, `withAlpha()`, `texToUnicode()` |
| `motion.js` | `clamp`, `lerp`, `invLerp`, `remap`, `seg(t,a,b)`, `segEase`, easings (`easeIn/Out/InOut`, `easeOutBack/Elastic/Quint`, `smooth`), `pop(t,start,dur)`, `stagger`, `pulse`, `rng(seed)`, `range`, `fmt`, `commas` |
| `type.js` | `text`, `wrapText`, `wrapLines`, `measureText`, `fitText`, `textLines`, `setFont` |
| `shapes.js` | `fillRound`, `strokeRound`, `roundRectPath`, `pill`, `group`, `shadowed`, `drawCheck`, `drawCross`, `questionCard`, `choiceCard`, `answerBanner`, `callout` |
| `draw2d.js` | `line`, `circle`, `dot`, `polygon`, `box2d`, `polyline`, `bezier`, `arrow`, `arc`, `flow`, `makeGrid`, `drawMatrix`, `pointAlong`, `sampleBezier`, `arrowHead` |
| `plot.js` | `makePlot(ctx, {...})` → `{ X, Y, axes(), curve(), dot(), vline(), hline(), line(), arrow(), label() }` |
| `view3d.js` | `View3D` / `view3d({...})` → `project`, `line`, `path`, `poly`, `arrow`, `point`, `label`, `grid`, `axes`, `ring`, `curve`, `box` |
| `chrome.js` | `drawBackdrop`, `drawChrome`, `renderVideo(ctx, def, t, env)`, `defineVideo(def)` — **you do not call these**; the player/validator calls `renderVideo` for you |
| `timeline.js` (not exported by kit) | `makeEnv`, `estimateTimeline`, `buildEntry` — used by the player/server/validator |

## Scene contract

`videos/qNN.js` must default-export `defineVideo({ id, accent, posterBeat, draw(ctx, t, env) })`.

- `ctx` is a normal 2D canvas context. Draw in **1080 × 1920 logical coordinates** (top-left origin). The kit's `text`/`pill`/`View3D` etc. use those units. The player scales for you.
- `t` is seconds (0 → duration), `env` gives you beats and the catalog entry. **Do not draw the backdrop, header, captions or progress bar** — `renderVideo` adds those around your `draw`.
- The scene is rendered in three places: the For You feed with `env.embedded = true` (site supplies TikTok chrome, canvas hides its header/progress and moves subtitles up), gallery posters with `env.embedded` unset, and the Node validator. Your `draw` only needs to handle `t`/`env`; it should never depend on `window`, `document`, DOM, timers, audio or randomness that changes between frames.
- Keep essential content inside the "stage": roughly **x 72 → 1008, y 200 → 1440** in embedded mode (captions begin around y=1340–1400) and y 200 → 1500 in standalone/poster mode. The bottom 180 px are reserved for overlays. Keep labels >= 26 px, body text >= 28 px, and make sure things don't collide on a 367 px-wide phone preview (thick strokes, big type, generous spacing).

### `env` API

```js
env.current.key            // 'hook' | 'see' | 'test' | 'why' | 'recap'
env.phase('see')           // { p:0..1 clamped, raw, active, local:seconds since beat start, dur, start, end }
env.beat('why')            // timed beat { key, label, narration, caption, start, end, dur }
env.beats                  // all five timed beats
env.entry                  // { id, title, question, options:[{letter,text,correct,why}], answer:'D', hint, content, ... }
env.t, env.duration, env.accent, env.current, env.beatIndex, env.embedded
```

Use `env.phase('why').local` for seconds since a beat started, or `.p` / `.raw` for normalized progress. Timings change once real voiceover lands, so **never hard-code absolute seconds** — key everything off `env.phase(...)`, `env.current.key`, or `beat.start` / `beat.dur`.

### Canvas gotchas

- `ctx.save()` / `ctx.restore()` around transforms; globalAlpha multiplies, so passing `alpha` works as expected.
- `makePlot(ctx, opts)` takes `ctx` as its first argument.
- `View3D`: world `x` right, `y` **up**, `z` toward camera. Default camera looks down at the origin. `v.box(ctx, { x,y,z,w,h,d,fill,stroke })` draws a shaded, painter-sorted cuboid; `v.arrow(ctx, a, b, { color, width, head, label })`; `v.grid(ctx, { plane:'xz', at, a:[x0,x1], b:[z0,z1], step })`; `v.label(ctx, 'text', [x,y,z], { dx, dy, bg, color })`.
- Text: `text(ctx, str, x, y, { size, weight, family:'display'|'body'|'mono', color, align, baseline })` uses `y` as the baseline. `wrapText(ctx, str, x, topY, maxWidth, {...})` uses the **top** of the block and returns `{height, lines}`. `questionCard`, `choiceCard` and `answerBanner` return `{h}` so you can stack them.
- `choiceCard` states: `'idle' | 'focus' | 'correct' | 'wrong' | 'dim'`. `answerBanner(ctx, { x,y,w, letter, text, accent, appear })` is the standard green correct-answer card.
- `pill(ctx, label, x, y, { align:'left'|'center'|'right', bg, fg, size, padX, padY })` uses `y` as the top edge and returns `{x,y,w,h,cx,cy}`.
- Everything must be deterministic for a given `t`: use `rng(seed)` from the kit, never `Math.random()`.

### Minimal skeleton

```js
import { defineVideo, PALETTE, soft, clamp, segEase, easeOut, pop, text, pill, fillRound, questionCard, choiceCard, answerBanner, View3D } from '../lib/kit.js';

const ACCENT = PALETTE.blue;

export default defineVideo({
  id: 19,
  accent: 'blue',
  posterBeat: 'why',
  draw(ctx, t, env) {
    const key = env.current.key;
    if (key === 'hook') {
      const p = segEase(env.phase('hook').local, 0, 0.8, easeOut);
      questionCard(ctx, { x: 72, y: 280, w: 936, text: env.entry.question, accent: ACCENT, size: 52, p });
    } else if (key === 'see') {
      // your 3D / geometry scene, driven by env.phase('see')
    } else if (key === 'test') {
      // show why the distractors fail (choiceCard state 'dim'/'wrong')
    } else if (key === 'why') {
      // answerBanner + the clearest visual of the correct mechanism
    } else {
      // recap card: formula / takeaway / mnemonic
    }
  },
});
```

## Validation (run before finishing)

```bash
bun tools/check_video.mjs 19 --sheet     # schema + 15 frames across beats + qa/sheets/q19.png
# or: bun tools/check_video.mjs 19 --png  → qa/frames/q19-*.png
```

The validator uses `@napi-rs/canvas` (fonts fall back, so wrapping is approximate, but every runtime exception and blank frame is caught). `--sheet` writes a 5×3 contact sheet you can inspect. A clean run prints `PASS  Q19  frames=15  hook:… see:…`.

## Content file (`content/qNN.json`)

```json
{
  "id": 19,
  "title": "Dense web vs local stamp",
  "module": "cnn",
  "accent": "blue",
  "posterBeat": "why",
  "beats": [
    { "key": "hook",  "narration": "..." },
    { "key": "see",   "narration": "..." },
    { "key": "test",  "narration": "..." },
    { "key": "why",   "narration": "..." },
    { "key": "recap", "narration": "..." }
  ],
  "social": {
    "handle": "cv.gauntlet",
    "caption": "short post caption",
    "hashtags": "#computervision #cnn #examtok",
    "likes": 18400, "saves": 2100, "shares": 640,
    "sound": "original sound · Charon · Gemini 3.8 Flash Lite TTS",
    "comments": [
      { "user": "gradient_girl", "text": "the shared stamp visual 😮‍💨", "likes": 214, "time": "2h",
        "replies": [ { "user": "cv.gauntlet", "text": "that's the whole inductive bias!", "likes": 31, "time": "1h" } ] }
    ]
  }
}
```

- `module` and `accent` come from your brief's module; `title` can be improved if you find a sharper one.
- **Narration is spoken by TTS.** Write it phonetically: "three by three", "one by one", "s equals T of r", "log base two". No LaTeX, markdown, emoji or symbols like `$ \ * _ #`. Natural punctuation only. Each beat 8–16 words (hard max 19); total **56–66 words** (hard max 70). Charon's measured pace is ~2.1–2.4 words/second including pauses, so 56–66 words gives a natural ~28–31 s video. Written-out symbols ("three by three", "s equals T of r") count as extra syllables — keep those beats on the shorter side. Each beat's narration is also its on-screen subtitle, so make each one a clean, self-contained sentence.
- `social` is the playful TikTok set-dressing for that video. Invent a believable fake comment thread with replies, likes and timestamps (4–8 top-level comments, 0–3 replies each, varied voices — some funny, some confused, some study-brained, occasionally a reply from `cv.gauntlet`). Keep it friendly and exam-safe. Counts should feel proportional to a study feed (likes in the hundreds to tens of thousands, saves/shares smaller).
