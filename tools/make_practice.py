#!/usr/bin/env python3
"""A made-up hill for testing, in the same format as the real bake. It is NOT HKU and uses no real place names. It has one of
everything that is hard about a stacked campus: two streets above each other, a bridge into a building, stairs, an escalator,
a three-stop lift, a trench, a tunnel and a path through a building."""
import json, math, os, random
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); R = random.Random(4)
H = lambda x, z: 40 + 0.17 * z + 2 * math.sin(x / 60) + 9 / (1 + math.exp(-(z - 40) / 7))   # climbs to the south, with a step in it
n, d = 121, 5.0; x0 = z0 = -300.0
grid = [round(H(x0 + i * d, z0 + j * d), 1) for j in range(n) for i in range(n)]
rect = lambda cx, cz, w, h: [cx - w / 2, cz - h / 2, cx + w / 2, cz - h / 2, cx + w / 2, cz + h / 2, cx - w / 2, cz + h / 2]
B, hs = [], {}
def bld(cx, cz, w, h, base, top, name=None, **k):
    i = f'p{len(B) + 1}'; B.append({'id': i, 'h': top - base, 'rings': [rect(cx, cz, w, h)], **({'name': name} if name else {}), **k}); hs[i] = [round(base, 1), round(top, 1)]
UP, LOW, ROAD = 58.0, 53.2, H(-60, -40)
bld(0, 62, 70, 26, H(0, 49), 82, 'Long Hall'); bld(-75, 60, 34, 34, H(-75, 43), 95, 'West Tower'); bld(75, 60, 40, 30, H(75, 45), 76, 'East Library'); bld(-20, -12, 34, 20, H(-20, -22), 52, 'Lower Hall'); bld(60, 130, 50, 26, H(60, 117), 100, 'Hill House')
for k in range(46):
    a, z = R.uniform(-285, 285), R.choice([R.uniform(-285, -95), R.uniform(170, 280)])
    if any(abs(a - (b['rings'][0][0] + 9)) < 26 and abs(z - (b['rings'][0][1] + 9)) < 26 for b in B): continue
    bld(a, z, 18, 18, H(a, z - 9), H(a, z) + R.uniform(25, 95), kind='apartments')
net = []
def seg(k, pts, **a): net.append({'k': k, **a, 'p': [round(v, 2) for p in pts for v in p]})
seg('walk', [(-130, UP, 30), (-60, UP, 30), (0, UP, 30), (60, UP, 30), (120, UP, 30)], cov=1, n='Upper Street')
seg('walk', [(-110, LOW, 30.5), (0, LOW, 30.5), (100, LOW, 30.5)], cov=1, n='Lower Street')
seg('steps', [(-30, LOW, 30.5), (-30, LOW, 26), (-22, UP, 26), (-22, UP, 30)]); seg('escalator', [(24, LOW, 26.5), (34, UP, 26.5)], dir=1)
seg('walk', [(24, LOW, 26.5), (24, LOW, 30.5)]); seg('walk', [(34, UP, 26.5), (34, UP, 30)])
seg('bridge', [(-60, UP, 30), (-60, UP, -40)], cov=1, n='Footbridge'); seg('lift', [(-60, ROAD, -42), (-60, UP, -42)]); seg('lift', [(-60, LOW, -42), (-60, UP, -42)])
seg('walk', [(-60, ROAD, -40), (-90, H(-90, -40), -40)]); seg('bridge', [(-60, LOW, -40), (-60, LOW, 30.5)])
seg('walk', [(10, UP, 30), (10, UP, 62), (30, UP, 62)], n='Long Hall corridor', **{'in': 1}); seg('steps', [(30, UP, 62), (30, UP + 6, 70)], **{'in': 1}); seg('walk', [(30, UP + 6, 70), (30, H(30, 80), 80)])
seg('walk', [(75, UP, 30), (75, UP, 75), (75, H(75, 84), 84)], **{'in': 1})
seg('walk', [(120, UP, 30), (150, H(150, 30), 30), (160, H(160, -60), -60)]); seg('steps', [(-130, UP, 30), (-138, H(-138, 30), 30)]); seg('walk', [(-138, H(-138, 30), 30), (-140, H(-140, -60), -60)])
P = [{'k': 'road', 'w': 9, 'p': [-300, -60, 300, -60], 'id': 1, 'c': 'secondary', 'name': 'Bottom Road'}, {'k': 'road', 'w': 6, 'p': [-300, 160, -100, 112, 100, 108, 300, 150], 'id': 2, 'c': 'residential'},
     {'k': 'path', 'w': 3, 'p': [-140, -60, -138, 30], 'id': 3}, {'k': 'path', 'w': 3, 'p': [150, 30, 160, -60], 'id': 4}, {'k': 'path', 'w': 3, 'p': [30, 80, 75, 84, 75, 108], 'id': 5}, {'k': 'path', 'w': 3, 'p': [-90, -40, -60, -40], 'id': 6}]
A = [{'k': 'wood', 'id': 'a1', 'rings': [[-300, 200, 300, 200, 300, 300, -300, 300]]}, {'k': 'park', 'id': 'a2', 'rings': [[20, -50, 140, -50, 140, 10, 20, 10]]}, {'k': 'water', 'id': 'a3', 'rings': [[80, -35, 100, -35, 104, -22, 82, -18]]}, {'k': 'campus', 'id': 'a4', 'rings': [[-150, -55, 170, -55, 170, 150, -150, 150]]}]
T = [v for k in range(24) for v in (-128 + k * 11, 14 + R.uniform(-3, 3))] + [v for k in range(20) for v in (-280 + k * 29, -70)]
osm = {'v': 2, 'name': 'practice', 'center': [0.0, 0.0], 'bbox': [0, 0, 0, 0], 'credit': 'Made up', 'buildings': B, 'paths': P, 'areas': A, 'trees': [round(v, 1) for v in T], 'props': [], 'parts': [], 'exits': [{'ref': 'A2', 'name': '', 'p': [-60, -36]}, {'ref': 'A1', 'name': '', 'p': [-66, -40]}], 'doors': []}
land = {'v': 2, 'credit': 'Made up', 'terrain': {'x0': x0, 'z0': z0, 'dx': d, 'dz': d, 'nx': n, 'nz': n, 'h': grid}, 'net': net, 'heights': hs, 'names': {}}
for f, o in (('practice.osm.json', osm), ('practice.landsd.json', land)): json.dump(o, open(os.path.join(OUT, f), 'w'), separators=(',', ':'))
print(len(B), 'buildings', len(net), 'walkways')
