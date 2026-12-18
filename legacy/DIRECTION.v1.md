# Gauntlet Tok — creative direction

**The product:** a light-mode, TikTok-style study feed. 50 vertical canvas "videos", one per question in the shared CSI 5341 Theory Gauntlet. You open the feed, it plays, you scroll. No quiz UI, no answer gates — just 30-second explainers you can watch (and rewatch) like TikToks.

**The twist:** nothing is rendered to MP4. Each video is a small ES module that draws its current frame live on an HTML canvas. The site supplies the TikTok chrome (top tabs, right rail, handle, comments, bottom nav); the canvas supplies the moving explainer and subtitles.

## The 30-second shape (5 beats, fixed keys)

| # | key | role | typical length |
| --- | --- | --- | --- |
| 1 | `hook` | Ask/set up the question as a sharp, clickable hook. | ~4.5–5.5 s |
| 2 | `see` | Build the picture: the 3D geometry, grid, network, curve or flow. | ~6–8 s |
| 3 | `test` | Walk the trap: why the tempting options are wrong. Show them on screen. | ~5.5–7 s |
| 4 | `why` | Reveal the correct answer with the standard answer card + the clearest mechanism shot. | ~6.5–8 s |
| 5 | `recap` | One memorable takeaway, formula or mnemonic. Clean end card. | ~4.5–6 s |

Timings are not fixed: the timeline snaps to the real Charon voiceover per beat once TTS lands. Drive every animation from `env.phase(key)` / `env.current.key`, never hard-coded seconds. Total duration lands around 28–33 s.

## Voice — Charon (Gemini 3.8 Flash Lite TTS)

- Written for the ear, not the page: "s equals T of r", "three by three", "one by one", "L cls plus lambda times L box".
- Confident, curious, brisk. No filler ("um", "basically"), no markdown/LaTeX/emoji. Each beat is one or two clean sentences, 8–16 words; whole script **56–66 words** (hard max 68). Charon's measured pace here is roughly 2.1–2.4 words/second with natural pauses, so 56–66 words lands at ~27–31 s of speech; the assembly step then nudges the tempo within ±20% to hit 30 s. Longer scripts will feel rushed or overrun — cut filler, keep the technical nouns.
- Each beat's narration doubles as the on-screen subtitle. Short, declarative, readable in 3 seconds.
- Do not mention "the correct answer is option D" unless it helps; name the idea and its letter if natural. The correct answer is in `data/questions.json`.

## Visual language

- **Light paper** (#FAF7F2) with blueprint dots, large soft shadows, white rounded cards, ink type, one accent colour per module (see `data/briefs.json`).
- **Geometry is the star:** an orbiting 3D camera, voxel columns, tensors as glass slabs, kernels as stencils, networks as glowing wires, curves and plots with real axis labels, scatter clouds, flow particles, scanline rigs. Use the kit's `View3D`, `makePlot`, `drawMatrix`, `arrow`, `bezier`, `flow`, and your own drawing code freely.
- **One idea per beat.** A viewer should be able to pause anywhere, read the subtitle + the diagram, and get it. Labels ≥ 26 px, values/data callouts big, formulas in display/mono. Avoid dense paragraphs on canvas.
- **Motion:** ease-out entrances, meaningful travel (data flows, gradients move, telescopes fold), a small reveal pop on the answer, gentle continuous camera drift so nothing feels frozen. No gratuitous shake.
- **Answer clarity:** beat `why` should use `answerBanner` (or an equally unmistakable correct-answer card) and show the option text; beat `test` should show the options and make the trap legible with `choiceCard` states.
- **Recap:** large formula or 3–5 word rule + 2–4 supporting chips. Memorable, shareable, clean.
- **Safe area:** stage is roughly x 72–1008, y 200–1420 in embedded feed mode (captions and TikTok chrome live below ~y 1350); posters show canvas header/progress instead. Keep labels off the right rail (x > 960, y > 880) in the lower half.

## Freedom clause

The visual brief in `data/briefs.json` is a **starting point, not a cage**. You are the art director for your video: if you find a sharper metaphor, a better composition, a more beautiful 3D construction, a different palette accent or motion rhythm that teaches the idea better, do it. Improve the title, the hook wording, the visual metaphor, the fake comment thread — make it feel like a real creator's TikTok, not a textbook slide. The only non-negotiables: light mode, 9:16, five beats, accurate CS explanation, readable on a phone, deterministic rendering, and the shared kit import (`../lib/kit.js`). If the kit lacks something, write local helpers inside your own scene file; don't edit shared files while 99 other agents are running.

## Sounds & social (fake, playful, exam-safe)

The `social` block in `content/qNN.json` powers the feed's overlay for your video: handle (default `cv.gauntlet`), caption, hashtags, likes/saves/shares counts and a comment pool with replies, reply-likes and timestamps. Invent a lived-in comment section: inside jokes about the exam, "this clicked at 2am", a student confidently getting it wrong, a reply from `cv.gauntlet`, maybe a lecturer cameo. Keep it kind, study-flavoured and obviously set-dressing.

## References

- `data/questions.json` — all 50 questions, options, correct answer, explanation per option, hint.
- `data/briefs.json` — module map + your video's starting visual brief.
- `reference/exam-notes.md` — the exam/notebook study notes (accuracy check for CS claims).
- `reference/` also has the extracted workbook content in the vault if you need deeper theory: `/Users/fern/Library/Mobile Documents/iCloud~md~obsidian/Documents/ComputerVision/`.
- `videos/q01.js` + `content/q01.json` — reference scene built by the showrunner: 3D pixel columns, transfers curves, option cards, answer banner, plus social thread.
