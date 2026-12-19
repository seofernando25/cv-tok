import json, sys
sys.path.insert(0, 'tools')
import plan3_data as d

F = json.load(open('data/formats.json'))
A = json.load(open('data/assignments.json'))
B = json.load(open('data/briefs.json'))
bands = F['lengthBands']

# ── Register trial 101 first ──────────────────────────────────────────
if '101' not in A['videos']:
    F['formats'].append({
        'slug': 'whiteboard-derby', 'name': 'Whiteboard derby', 'group': 'craft',
        'seconds': bands['mid'],
        'premise': 'A marker races across a whiteboard computing a full forward and backward pass by hand; erased wrong turns, margin scribbles, a stopwatch.',
        'structure': [], 'cast': {},
        'visual': 'Off-white whiteboard with marker handwriting drawn stroke by stroke, coloured pens for forward (blue) and backward (red), eraser smears, a graph of nodes and arrows drawn live.',
        'mood': 'playful', 'captions': 'karaoke',
    })
    A['videos']['101'] = {'format': 'whiteboard-derby', 'group': 'craft', 'length': 'mid'}
    B['videos'].append({
        'id': 101, 'module': 'g-autodiff',
        'title': 'Leaky ReLU: forward and backward on a graph',
        'gist': 'Leaky ReLU backprop on a computation graph',
        'visual': 'Whiteboard graph of x,w,b -> z -> leaky relu -> loss',
        'facts': 'Leaky ReLU a=z if z>0 else alpha*z, alpha=0.1; slope 1 for z>0, alpha for z<=0, so a negative pre-activation still passes alpha of the gradient (no dead neuron). Graph: z=w*x+b, a=LReLU(z), L=(a-y)^2. x=2,w=-1,b=-1,y=1,alpha=0.1: forward z=-3, a=-0.3, L=1.69. Backward: dL/da=2(a-y)=-2.6; da/dz=0.1 so dL/dz=-0.26; dL/dw=dL/dz*x=-0.52; dL/db=-0.26; dL/dx=dL/dz*w=0.26. Plain ReLU would give all zeros. Gradient step with lr=1: w=-0.48.',
    })
    print('Registered 101')

# ── New modules for batch 3 ───────────────────────────────────────────
mods = {
    'g-arch2':  ('Batch 3: Key Architectures', 'ARCH2', 'violet'),
    'g-conv2':  ('Batch 3: Convolution Types', 'CONV2', 'teal'),
    'g-flow':   ('Batch 3: Optical Flow', 'FLOW', 'sky'),
    'g-swin':   ('Batch 3: Swin Deep Dive', 'SWIN', 'rose'),
    'g-vit':    ('Batch 3: ViT Worked Attention', 'VIT', 'amber'),
}
for k, (l, s, a) in mods.items():
    B['modules'][k] = {'label': l, 'short': s, 'accent': a, 'set': 'batch3'}

# ── Add formats, assignments, briefs for 102-142 ──────────────────────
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

# ── Interleave new ids into order, no adjacent same group ─────────────
old = A['order'][:]           # existing 1-100
new = [101] + [t[0] for t in d.P]  # 101-142
grp = lambda i: A['videos'][str(i)]['group']

order = []
o = list(old)
n = list(new)
while o or n:
    for src in (o, n):
        if src:
            order.append(src.pop(0))

# Fix adjacent same-group by swapping forward
for i in range(1, len(order)):
    if grp(order[i]) == grp(order[i-1]):
        for j in range(i+1, len(order)):
            if grp(order[j]) != grp(order[i-1]):
                order[i], order[j] = order[j], order[i]
                break

A['order'] = order

json.dump(F, open('data/formats.json', 'w'), indent=2, ensure_ascii=False)
json.dump(A, open('data/assignments.json', 'w'), indent=2)
json.dump(B, open('data/briefs.json', 'w'), indent=2, ensure_ascii=False)

adj = sum(grp(order[i]) == grp(order[i-1]) for i in range(1, len(order)))
print(f'formats={len(F["formats"])} order={len(order)} adjacent_same_group={adj}')
print(f'new ids: 101-{new[-1]} ({len(new)} videos)')
