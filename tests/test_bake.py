"""python3 tests/test_bake.py : runs the whole bake on made-up responses in the shapes the services document. No network."""
import io, math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
import bake, hk80, osm_toolkit as osm
try:
    from pyproj import Transformer
    t = Transformer.from_crs(4326, 2326)
    for p in [(22.284, 114.1378), (22.2775, 114.1315), (22.287, 114.144)]:
        n, e = t.transform(*p); a = hk80.to_grid(*p); assert math.dist(a, (e, n)) < 0.01, (a, e, n)
except ImportError: print('(pyproj is not installed: skipping the comparison)')
for p in [(22.284, 114.1378), (22.2775, 114.1315)]: assert math.dist(hk80.to_wgs(*hk80.to_grid(*p)), p) < 1e-9

BB = (22.2830, 114.1360, 22.2850, 114.1385); pr = osm.Proj((BB[0] + BB[2]) / 2, (BB[1] + BB[3]) / 2)
ll = lambda x, z: pr.inv(x, z)
# a plane that climbs 1 m in 10 to the south (northing falls), written as the DTM file is
e0, n0 = hk80.to_grid(22.282, 114.135); nc, nr = 90, 90; cs = 5
true = lambda e, n: 60 - (n - n0) / 10
asc = f'ncols {nc}\nnrows {nr}\nxllcorner {e0}\nyllcorner {n0}\ncellsize {cs}\nNODATA_value -9999\n' + '\n'.join(' '.join(f'{true(0, n0 + (nr - 1 - r) * cs + cs / 2):.2f}' for c in range(nc)) for r in range(nr)) + '\n'
c = [hk80.to_grid(a, b) for a in (BB[0], BB[2]) for b in (BB[1], BB[3])]
s = bake.read_asc(io.StringIO(asc), min(p[0] for p in c), min(p[1] for p in c), max(p[0] for p in c), max(p[1] for p in c))
for p in c: assert abs(s(*p) - true(*p)) < 0.02, (p, s(*p), true(*p))

def line(ft, pts, order='lonlat', **a):
    f = lambda x, z, y: ([ll(x, z)[1], ll(x, z)[0], y] if order == 'lonlat' else [*hk80.to_grid(*ll(x, z)), y])
    return {'attributes': {'FeatureType': ft, 'Location': 1, 'Direction': 0, 'WeatherProof': 2, 'Enabled': 1, **a}, 'geometry': {'paths': [[f(*p) for p in pts]]}}
gr = lambda x, z: true(*hk80.to_grid(*ll(x, z)))
ped = [line(1, [(-50, 0, gr(-50, 0) + 1.5), (50, 0, gr(50, 0) + 1.5)]), line(2, [(0, 0, gr(0, 0) + 9), (0, 40, gr(0, 0) + 9)], 'grid'), line(12, [(0, 0, gr(0, 0)), (6, 0, gr(0, 0) + 9)]),
       line(10, [(0, 0, gr(0, 0) + 1.5), (0, 0, gr(0, 0) + 9)]), line(10, [(0, 0, gr(0, 0) - 70), (0, 0, gr(0, 0) + 9)]), line(1, [(0, 0, gr(0, 0) - 70), (30, 0, gr(0, 0) - 70)], Location=2), line(1, [(0, 0, 5), (9, 0, 5)], Location=3)]
sq = lambda x, z, r: [(x - r, z - r), (x + r, z - r), (x + r, z + r), (x - r, z + r), (x - r, z - r)]
bld = [{'attributes': {'BaseHeight': 60, 'TopHeight': 75, 'BuildingNameEN': 'PODIUM'}, 'geometry': {'rings': [[[ll(*p)[1], ll(*p)[0]] for p in sq(60, 60, 20)]]}},
       {'attributes': {'BaseHeight': 75, 'TopHeight': 120, 'BuildingNameEN': 'TOWER'}, 'geometry': {'rings': [[[ll(*p)[1], ll(*p)[0]] for p in sq(60, 60, 6)]]}}]
nodes = []; ways = []
def way(pts, **t):
    ids = []
    for p in pts: nodes.append({'type': 'node', 'id': len(nodes) + 1, 'lat': ll(*p)[0], 'lon': ll(*p)[1]}); ids.append(len(nodes))
    if len(pts) > 3 and pts[0] == pts[-1]: ids[-1] = ids[0]
    ways.append({'type': 'way', 'id': 1000 + len(ways), 'nodes': ids, 'tags': t})
way(sq(60, 60, 20), building='university'); way([(-50, 0), (50, 0)], highway='footway'); way([(0, 0), (0, 40)], highway='footway', covered='yes')
nodes.append({'type': 'node', 'id': 9999, 'lat': ll(0, 0)[0], 'lon': ll(0, 0)[1], 'tags': {'railway': 'subway_entrance', 'ref': 'A2'}})
o, l, n = bake.build({'elements': nodes + ways}, ped, bld, s, BB)
g = lambda x, z: osm.bilinear(l['terrain'], x, z)
assert abs(g(20, 0) - gr(20, 0) - 1.5) < 0.4, 'ground follows the surveyed path'
assert abs(g(-90, -90) - gr(-90, -90)) < 0.2, 'and stays put elsewhere'
k = sorted(q['k'] for q in l['net']); assert k == ['bridge', 'lift', 'steps', 'walk'], k       # the station and the paid area are gone
br = next(q for q in l['net'] if q['k'] == 'bridge'); assert math.dist((br['p'][0], br['p'][2]), (0, 0)) < 0.05 and abs(br['p'][1] - gr(0, 0) - 9) < 0.01, br
assert l['heights'][o['buildings'][0]['id']] == [60, 75] and o['exits'][0]['ref'] == 'A2' and o['paths'][1]['up'] == 1
print('bake: all good')
