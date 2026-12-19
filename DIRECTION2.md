# cv·tok — batch 2 addendum (ids 51–100, from the Study Guide PDF)

Read `DIRECTION.md` first; everything there applies (schema v2, kit, safe areas, anti-slop). This addendum changes the *source of truth* and raises the bar on visual originality.

## Source of truth
- Concept + exact numbers: `data/briefs.json` → `videos[id]` has `title`, `gist` and **`facts`** (distilled from the guide; numbers are verified, use them exactly). There is **no** `questions.json` entry for 51–100 and no MCQ.
- Format: `data/formats.json` entry whose slug is in `data/assignments.json` (`format`, `length`). It gives the premise and visual signature. These formats are NEW, built for this batch. Commit to the bit.
- The guide itself (optional): `/Users/fern/Downloads/CV_DeepLearning_Study_Guide.pdf` (`pdftotext` works).
- Set `"module"` in content to the brief's module (`g-conv`, `g-autodiff`, …).

## Originality bar (the user's three rules: look stunning, no repetitive design, be as creative as you can)
- **Every video must have its own rendering paradigm, palette and typography.** Before coding, check `videos/` of siblings (q51–q100 in progress) and q01–q50; do not reuse another video's background, layout or card style. No generic "dark grid + neon cards". Pick a distinct world: paper, glass, CRT, brass, ink wash, blueprint, neon, felt, tile, etc.
- Be a **simulation/animation, not a slideshow**: real physics, particles, sliding windows, evolving geometry, procedural textures. The concept's maths must be what is animated (e.g. the kernel really slides over the numbers shown; the counter really sums).
- Draw with canvas 2D primitives and your own helpers: gradients, clipping, compositing, noise, shadows, 3-D-ish projection. **Fill the full 1080×1920 frame vertically** — content must extend from near the top (y~120) down to at least y~1100 (57% of canvas height). No big empty black areas in the bottom half. Use floor planes, ground grids, foreground elements, environmental depth, or vertical set pieces to fill the lower portion. The camera's y-center should be near H/2 (960), not y~700.
- Min text size ~36 px on canvas, high contrast (WCAG-ish), never put scene content in the caption band (bottom) or meta band (right/top) — the layout check enforces this.
- **CRITICAL: Vertical fill.** Many previous videos only used the top 30-50% of the canvas, leaving the bottom as empty black. This looks broken on mobile. Your scene MUST fill at least 55% of the canvas height (content from y~120 to y~1100+). If using a camera transform, center it at y~900-960 (not y~700). If using a clip region, make it tall enough (e.g. `ctx.rect(0, 80, W, 1100)` not `ctx.rect(0, 100, W, 800)`). Add floor planes, ground reflections, foreground silhouettes, or environmental elements in the lower third.
- Hook within 2 s. Accurate numbers. End on a line worth screenshotting.
- Voices vary: each video picks voices/styles matching its character; use 2–4 speakers when the format has characters.
- Length per assignment band; fewer, richer shots over many thin ones.

## Workflow & validation
1. Write `content/qNN.json` and `videos/qNN.js` (do NOT edit shared files: `lib/`, `server.mjs`, `data/*`).
2. `bun tools/check_video.mjs NN` until it passes (no crashes, layout ok, hot reload). Fix every problem it reports.
3. Do NOT run TTS (the lead does). Do not touch other ids.
4. Reply with one line per id: title, format, anything notable.
