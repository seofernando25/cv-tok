#!/usr/bin/env python3
"""Launch batch-3 swarm: ~10 parallel vibe Flash workers, each building 4-5 videos."""
import json, os, subprocess, sys, time

ROOT = os.path.expanduser('~/Downloads/cv-gauntlet-tiktok')
VIBE = os.path.expanduser('~/.local/bin/vibe')
LOG_DIR = os.path.join(ROOT, 'logs', 'swarm3')
PROMPT_DIR = os.path.join(LOG_DIR, 'prompts')
os.makedirs(PROMPT_DIR, exist_ok=True)

# Load briefs for prompt context
briefs = json.load(open(os.path.join(ROOT, 'data', 'briefs.json')))
formats = json.load(open(os.path.join(ROOT, 'data', 'formats.json')))
assignments = json.load(open(os.path.join(ROOT, 'data', 'assignments.json')))

brief_map = {v['id']: v for v in briefs['videos']}
format_map = {f['slug']: f for f in formats['formats']}
module_map = briefs['modules']

# Worker assignments: (worker_name, [ids], model)
WORKERS = [
    ('w01-arch-a',  [102, 103, 104, 105], 'mistral-5-0-flash'),
    ('w02-arch-b',  [106, 107, 108, 109], 'mistral-5-0-flash'),
    ('w03-arch-c',  [110, 111, 112, 113], 'mistral-5-0-flash'),
    ('w04-arch-d',  [114, 115, 116, 117], 'mistral-5-0-flash'),
    ('w05-arch-e',  [118, 119, 120, 121], 'mistral-5-0-flash'),
    ('w06-arch-f',  [122, 123, 124, 125, 126], 'mistral-5-0-flash'),
    ('w07-conv-flow-a', [127, 128, 129, 130, 131], 'mistral-5-0-flash'),
    ('w08-flow-b',  [132, 133, 134, 135, 136], 'mistral-5-0-flash'),
    ('w09-flow-swin', [137, 138, 139], 'mistral-5-0-flash'),
    ('w10-swin-vit', [140, 141, 142], 'mistral-5-0-flash'),
]

DIRECTION2 = open(os.path.join(ROOT, 'DIRECTION2.md')).read()
DIRECTION1 = open(os.path.join(ROOT, 'DIRECTION.md')).read()

def build_prompt(worker_name, ids):
    lines = []
    lines.append(f'# Batch 3 worker: {worker_name}')
    lines.append('')
    lines.append('You are a builder agent for cv-tok batch 3. You own the video ids listed below.')
    lines.append('Read DIRECTION.md and DIRECTION2.md first — they are the authoritative briefs.')
    lines.append('')
    lines.append('## Your ids and briefs')
    lines.append('')
    for vid in ids:
        nn = str(vid).zfill(2)
        brief = brief_map.get(vid, {})
        asg = assignments['videos'].get(str(vid), {})
        fmt = format_map.get(asg.get('format', ''), {})
        mod = module_map.get(brief.get('module', ''), {})
        lines.append(f'### Q{nn}: {brief.get("title", "?")}')
        lines.append(f'- **module**: {brief.get("module")} ({mod.get("label", "?")})')
        lines.append(f'- **format**: {asg.get("format")} — {fmt.get("name", "?")}')
        lines.append(f'- **length band**: {asg.get("length")} ({fmt.get("seconds", "?")} s)')
        lines.append(f'- **mood**: {fmt.get("mood", "?")}')
        lines.append(f'- **premise**: {fmt.get("premise", "?")}')
        lines.append(f'- **visual**: {fmt.get("visual", "?")}')
        lines.append(f'- **facts** (source of truth, use exact numbers):')
        lines.append(f'  {brief.get("facts", "?")}')
        lines.append('')
    lines.append('## Rules (READ CAREFULLY)')
    lines.append('')
    lines.append('1. Write ONLY `content/qNN.json` and `videos/qNN.js` for your ids. Do NOT edit shared files.')
    lines.append('2. Validate each video: `bun tools/check_video.mjs NN` until it passes. Fix every problem.')
    lines.append('3. Do NOT run TTS. Do NOT edit data/*.json, lib/*, server.mjs, js/*, tools/*, or other qNN files.')
    lines.append('4. Content schema v2: id, title, format, module, accent, mood, captions, posterBeat, cast, beats, social.')
    lines.append('5. Allowed moods ONLY: tense|epic|playful|noir|dreamy|hype|lofi|minimal. Do NOT invent others.')
    lines.append('6. Text on canvas must be >= 36 px. No glyphs like ✓ ★ → that need font fallbacks — draw shapes instead.')
    lines.append('7. Keep content out of the caption band (y ~1200-1500) and meta band (y > 1580, x > 940).')
    lines.append('8. Main action area: y 120-1150, x 64-1016. Fill the full 1080x1920 frame.')
    lines.append('9. Make it a SIMULATION, not a slideshow. The concept maths must be what is animated.')
    lines.append('10. Every video must have its own rendering paradigm, palette and typography. Check siblings first.')
    lines.append('11. Hook within 2 seconds. End on a line worth screenshotting.')
    lines.append('12. Narration: plain text for TTS, no LaTeX/markdown/emoji/symbols. Write "three by three" not "3x3".')
    lines.append('13. Beats: 4-30 beats, kebab-case unique keys. Each beat has speaker + narration. Use hold for pauses.')
    lines.append('14. Cast: 1-5 speakers from the Gemini voice list in DIRECTION.md.')
    lines.append('15. Social block: 5-8 comments with replies, caption, hashtags, likes/saves/shares, sound line.')
    lines.append('16. Scene file: `export default defineVideo({ id, backdrop, draw(ctx,t,env) })`. Import from ../lib/kit.js.')
    lines.append('17. Never hard-code absolute seconds — use env.phase(), env.cue(), env.current.key.')
    lines.append('18. Deterministic: no Math.random (use rng(seed)), no DOM/timers/fetch in draw().')
    lines.append('19. AVOID: clipped/off-screen graph layouts, text under 36px, invented moods, unicode glyphs.')
    lines.append('')
    lines.append('## Reference')
    lines.append('')
    lines.append('Study content/q51.json + videos/q51.js (schema v2 reference) and content/q101.json + videos/q101.js (recent Flash-built example).')
    lines.append('Do NOT copy their visual style — your formats have their own premises.')
    lines.append('')
    lines.append('## DIRECTION2.md (authoritative addendum)')
    lines.append('')
    lines.append(DIRECTION2)
    return '\n'.join(lines)

# Extract Mistral API key from macOS Keychain for subprocess env
API_KEY = subprocess.run(
    ['security', 'find-generic-password', '-s', 'ai.mistral.vibe', '-a', 'MISTRAL_API_KEY', '-w'],
    capture_output=True, text=True
).stdout.strip()

procs = []
for name, ids, model in WORKERS:
    prompt = build_prompt(name, ids)
    prompt_path = os.path.join(PROMPT_DIR, f'{name}.md')
    with open(prompt_path, 'w') as f:
        f.write(prompt)
    log_path = os.path.join(LOG_DIR, f'{name}.log')
    out_dir = os.path.join(LOG_DIR, f'out-{name}')
    os.makedirs(out_dir, exist_ok=True)
    cmd = [
        VIBE, '--workdir', ROOT, '--trust', '--auto-approve',
        '--model', model, '--max-turns', '60', '--time-limit', '1500',
        '--output-dir', out_dir, '--prompt-file', prompt_path,
    ]
    env = {**os.environ, 'MISTRAL_API_KEY': API_KEY}
    log_fd = open(log_path, 'w')
    p = subprocess.Popen(cmd, cwd=ROOT, stdout=log_fd, stderr=subprocess.STDOUT, env=env)
    procs.append((name, ids, p, log_fd, log_path))
    print(f'Launched {name}: ids={ids} pid={p.pid} model={model}')
    time.sleep(0.5)

print(f'\n{len(procs)} workers launched. Logs in {LOG_DIR}')
print('Monitor with: tail -f logs/swarm3/*.log')

# Save status
status = {
    'launched_at': time.strftime('%Y-%m-%dT%H:%M:%S'),
    'workers': [{'name': n, 'ids': i, 'pid': p.pid} for n, i, p, _, _ in procs],
}
with open(os.path.join(LOG_DIR, 'status.json'), 'w') as f:
    json.dump(status, f, indent=2)

# Wait for all
for name, ids, p, log_fd, log_path in procs:
    p.wait()
    log_fd.close()
    print(f'{name} exited with code {p.returncode}')

print('All workers done.')
