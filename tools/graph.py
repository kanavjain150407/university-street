"""The walkway network as a graph: which parts can be reached from exit A2, and the way to a place. Used by tests/routes.py."""
import heapq, json, math, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def load():
    o = json.load(open(ROOT + '/data/hku.osm.json', encoding='utf-8')); l = json.load(open(ROOT + '/data/hku.landsd.json', encoding='utf-8'))
    src = open(ROOT + '/src/overrides.js', encoding='utf-8').read(); m = re.search(r'EXTRA_LIFTS = (\[.*?\n\]);', src, re.S)
    lifts = [(float(a), float(b), [float(v) for v in c.split(',')]) for a, b, c in re.findall(r'at: \[([-\d.]+), ([-\d.]+)\], stops: \[([^\]]+)\]', m.group(1))] if m else []
    m = re.search(r'EXTRA_WALKS = (\[.*?\n\]);', src, re.S); l['net'] += [{'k': 'walk', 'in': 1, 'n': n, 'p': [float(v) for v in p.split(',')]} for n, p in re.findall(r"n: '([^']+)', p: \[([^\]]+)\]", m.group(1))] if m else []
    nodes, cells, G = [], {}, {}
    def node(p):
        k = (int(p[0] // 1.5), int(p[2] // 1.5))
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for i in cells.get((k[0] + a, k[1] + b), ()):
                    q = nodes[i]
                    if math.hypot(q[0] - p[0], q[2] - p[2]) < 0.9 and abs(q[1] - p[1]) < 0.9: return i
        nodes.append(p); cells.setdefault(k, []).append(len(nodes) - 1); G[len(nodes) - 1] = {}; return len(nodes) - 1
    def link(a, b, w):
        if a != b: G[a][b] = min(w, G[a].get(b, 1e9)); G[b][a] = min(w, G[b].get(a, 1e9))
    for s in l['net']:
        P = [s['p'][i:i + 3] for i in range(0, len(s['p']), 3)]
        for a, b in zip(P, P[1:]):
            n = max(1, round(math.dist(a, b) / 2)) if s['k'] != 'lift' else 1; q = [node([a[k] + (b[k] - a[k]) * i / n for k in range(3)]) for i in range(n + 1)]
            for i, j in zip(q, q[1:]): link(i, j, math.dist(nodes[i], nodes[j]) if s['k'] != 'lift' else 15)
    for x, z, stops in lifts:
        q = [min((i for i in G if abs(nodes[i][1] - y) < 1.6), key=lambda i: math.hypot(nodes[i][0] - x, nodes[i][2] - z)) for y in stops]
        for i, j in zip(q, q[1:]): link(i, j, 15.5)
    return o, l, nodes, G
def reach(G, a):
    d = {a: 0}; back = {}; h = [(0, a)]
    while h:
        w, i = heapq.heappop(h)
        if w > d[i]: continue
        for j, c in G[i].items():
            if w + c < d.get(j, 1e18): d[j] = w + c; back[j] = i; heapq.heappush(h, (w + c, j))
    return d, back
def nearest(nodes, x, z, y=None, among=None): return min(among if among is not None else range(len(nodes)), key=lambda i: math.hypot(nodes[i][0] - x, nodes[i][2] - z) + (0 if y is None else 3 * abs(nodes[i][1] - y)))
