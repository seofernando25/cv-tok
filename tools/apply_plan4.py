import json, sys
sys.path.insert(0, 'tools')
import plan4_data as d

F = json.load(open('data/formats.json'))
A = json.load(open('data/assignments.json'))
B = json.load(open('data/briefs.json'))
bands = F['lengthBands']

# ── New module for batch 4 ────────────────────────────────────────────
B['modules']['g-exam'] = {
    'label': 'Batch 4: Exam-Critical Gaps',
    'short': 'EXAM',
    'accent': 'amber',
    'set': 'batch4',
}

# ── Add formats, assignments, briefs ──────────────────────────────────
have = {f['slug'] for f in F['formats']}
for (i, slug, name, grp, mod, ln, mood, topic, facts, prem, vis) in d.P:
    assert slug not in have, f'duplicate slug: {slug}'
    have.add(slug)
    F['formats'].append({
        'slug': slug, 'name': name, 'group': grp, 'seconds': bands[ln],
        'premise': prem, 'structure': [], 'cast': {}, 'visual': vis,
        'mood': mood, 'captions': 'karaoke',
    })
    A['videos'][str(i)] = {'format': slug, 'group': grp, 'length': ln}
    B['videos'].append({
        'id': i, 'module': mod, 'title': topic, 'gist': topic,
        'visual': vis, 'facts': facts,
    })

# ── Append new ids to order (no interleaving needed — new module) ─────
new_ids = [t[0] for t in d.P]
A['order'].extend(new_ids)

json.dump(F, open('data/formats.json', 'w'), indent=2, ensure_ascii=False)
json.dump(A, open('data/assignments.json', 'w'), indent=2)
json.dump(B, open('data/briefs.json', 'w'), indent=2, ensure_ascii=False)

print(f'formats={len(F["formats"])} order={len(A["order"])}')
print(f'new ids: {new_ids[0]}-{new_ids[-1]} ({len(new_ids)} videos)')
