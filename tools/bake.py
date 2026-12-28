#!/usr/bin/env python3
"""Bake the real HKU campus into data/. Run it on a computer with normal internet access:

    python3 tools/bake.py            # needs Python 3.8+, nothing to install. About 5 minutes the first time.
    python3 tools/bake.py --refetch  # download everything again

It writes two files, kept apart on purpose because their licences differ:
    data/hku.osm.json     footprints, paths, land cover, station exits  (c) OpenStreetMap contributors, ODbL
    data/hku.landsd.json  terrain, walkway levels, roof heights         Lands Department, HKSAR Government / DATA.GOV.HK
The browser joins them by building id. Raw downloads are cached in data/raw/ (git-ignored).
"""
import argparse, io, json, math, os, sys, time, urllib.parse, urllib.request, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import osm_toolkit as osm, hk80

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA, RAW = os.path.join(ROOT, 'data'), os.path.join(ROOT, 'data', 'raw')
BBOX = (22.2775, 114.1315, 22.2870, 114.1440)          # south, west, north, east
CAMPUS_RELATION = 4246029
DTM_ZIP = 'https://www.landsd.gov.hk/landsd_psi_data/SMO/data/Whole_HK_DTM_5m.zip'
REST = 'https://portal.csdi.gov.hk/server/rest/services/common/%s/MapServer/0/query'
PEDESTRIAN, BUILDING = 'landsd_rcd_1637222018065_52265', 'landsd_rcd_1637211194312_35158'
UA = {'User-Agent': 'university-street-campus-walk/1.0 (personal fan project)'}
STEP = 5.0                                               # terrain grid, metres

# FeatureType codes of the 3D Pedestrian Network that we draw differently
FOOTBRIDGE, SUBWAY, ESCALATOR, TRAVELATOR, LIFT, RAMP, STAIRS = {2}, {4}, {8, 16}, {9, 17}, {10, 18}, {11, 19}, {12, 20}
ON_GROUND = {1, 5, 6, 7, 15, 23, 24, 25, 26, 30, 31, 32, 33}
OUTDOOR, INDOOR, PAID = 1, 2, 3
def kind(ft):
    for name, codes in (('bridge', FOOTBRIDGE), ('subway', SUBWAY), ('escalator', ESCALATOR), ('escalator', TRAVELATOR), ('lift', LIFT), ('ramp', RAMP), ('steps', STAIRS)):
        if ft in codes: return name
    return 'walk'


# ---- downloads -----------------------------------------------------------------------------------------------------
def download(url, name, refetch=False):
    path = os.path.join(RAW, name)
    if os.path.exists(path) and not refetch: return path
    print(f'  downloading {name} ...', flush=True)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r, open(path + '.part', 'wb') as f:
                got = 0
                while True:
                    b = r.read(1 << 20)
                    if not b: break
                    f.write(b); got += len(b)
                    if got % (25 << 20) < (1 << 20): print(f'    {got >> 20} MB', flush=True)
            os.replace(path + '.part', path); return path
        except Exception as e:
            print(f'  failed: {e}', file=sys.stderr)
            if attempt == 2: raise SystemExit(f'Could not download {url}\nCheck your connection and run the script again: finished downloads are kept.')
            time.sleep(6)

def layer(service, name, bbox, refetch):
    """Every feature of a CSDI layer in the box, as [{attributes, geometry}], with heights, in pages."""
    path = os.path.join(RAW, name + '.json')
    if os.path.exists(path) and not refetch: return json.load(open(path, encoding='utf-8'))
    s, w, n, e = bbox; out = []; page = 1000
    print(f'  querying {name} ...', flush=True)
    while True:
        q = urllib.parse.urlencode({'where': '1=1', 'geometry': f'{w},{s},{e},{n}', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'outSR': 4326,
            'spatialRel': 'esriSpatialRelIntersects', 'outFields': '*', 'returnZ': 'true', 'f': 'json', 'orderByFields': 'OBJECTID', 'resultOffset': len(out), 'resultRecordCount': page})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(REST % service + '?' + q, headers=UA), timeout=120) as r: d = json.loads(r.read())
                if 'error' in d: raise RuntimeError(d['error'])
                break
            except Exception as err:
                print(f'  failed: {err}', file=sys.stderr)
                if attempt == 2: raise SystemExit(f'The Lands Department service did not answer for {name}. Try again later.')
                time.sleep(6)
        got = d.get('features', []); out += got
        print(f'    {len(out)}', flush=True)
        if not got or not (d.get('exceededTransferLimit') or len(got) == page): break
    json.dump(out, open(path, 'w', encoding='utf-8')); return out

def overpass(bbox, refetch):
    path = os.path.join(RAW, 'osm.json')
    if os.path.exists(path) and not refetch: return json.load(open(path, encoding='utf-8'))
    raw = osm.overpass(*bbox)
    b = '%s,%s,%s,%s' % bbox
    q = f'[out:json][timeout:60];(node["railway"="subway_entrance"]({b});node["entrance"]({b});relation({CAMPUS_RELATION}););out body;>;out skel qt;'
    try: extra = osm.http(osm.OVERPASS, urllib.parse.urlencode({'data': q}).encode(), tries=3, wait=20)
    except Exception as e: raise SystemExit(f'Overpass did not answer the second query ({e}). Try again in a minute.')
    seen = {(x['type'], x['id']): x for x in raw['elements']}
    for x in extra['elements']:
        k = (x['type'], x['id'])
        if k not in seen or 'tags' in x and 'tags' not in seen[k]: seen[k] = x
    raw['elements'] = list(seen.values())
    json.dump(raw, open(path, 'w', encoding='utf-8')); return raw


# ---- terrain -------------------------------------------------------------------------------------------------------
def read_asc(f, e0, n0, e1, n1):
    """The part of an ESRI ASCII grid inside a box, read row by row. Returns (sample(e, n) -> metres or None)."""
    head = {}
    for _ in range(6):
        k, v = f.readline().split()[:2]; head[k.lower()] = float(v)
    nc, nr, cs = int(head['ncols']), int(head['nrows']), head['cellsize']
    # cell centres: the header names either the corner of the grid or the middle of its first cell
    xc = head['xllcenter'] if 'xllcenter' in head else head['xllcorner'] + cs / 2
    yc = head['yllcenter'] if 'yllcenter' in head else head['yllcorner'] + cs / 2
    none = head.get('nodata_value', -9999)
    c0, c1 = max(0, int((e0 - xc) / cs) - 1), min(nc - 1, int((e1 - xc) / cs) + 2)
    top = yc + (nr - 1) * cs
    r0, r1 = max(0, int((top - n1) / cs) - 1), min(nr - 1, int((top - n0) / cs) + 2)
    if c1 <= c0 or r1 <= r0: raise SystemExit('The terrain file does not cover the campus: is it the whole-territory DTM?')
    rows = []; r = 0
    for line in f:
        if r > r1: break
        if r >= r0:
            v = line.split()
            if len(v) < nc: raise SystemExit('Unexpected layout in the terrain file (a row is split over lines).')
            rows.append([None if float(q) == none else float(q) for q in v[c0:c1 + 1]])
        r += 1
    def sample(e, n):
        fc, fr = (e - xc) / cs - c0, (top - n) / cs - r0
        i, j = max(0, min(len(rows[0]) - 2, int(fc))), max(0, min(len(rows) - 2, int(fr))); u, v = fc - i, fr - j
        q = [(rows[j][i], (1 - u) * (1 - v)), (rows[j][i + 1], u * (1 - v)), (rows[j + 1][i], (1 - u) * v), (rows[j + 1][i + 1], u * v)]
        q = [(h, w) for h, w in q if h is not None and w > 0]; s = sum(w for _, w in q)
        return sum(h * w for h, w in q) / s if s > 1e-6 else None
    return sample

def dtm(bbox, refetch):
    path = download(DTM_ZIP, 'Whole_HK_DTM_5m.zip', refetch)
    s, w, n, e = bbox; c = [hk80.to_grid(a, b) for a in (s, n) for b in (w, e)]
    print('  reading the terrain ...', flush=True)
    with zipfile.ZipFile(path) as z:
        name = next((q for q in z.namelist() if q.lower().endswith(('.asc', '.txt', '.grd'))), None)
        if not name: raise SystemExit(f'No ASCII grid in the terrain zip, only {z.namelist()[:5]}')
        with z.open(name) as f: return read_asc(io.TextIOWrapper(f, 'ascii', errors='ignore'), min(p[0] for p in c) - 20, min(p[1] for p in c) - 20, max(p[0] for p in c) + 20, max(p[1] for p in c) + 20)

def terrain(proj, bbox, sample):
    s, w, n, e = bbox; x0, z1 = proj(s, w); x1, z0 = proj(n, e)
    nx, nz = int((x1 - x0) / STEP) + 1, int((z1 - z0) / STEP) + 1; h = []
    for j in range(nz):
        for i in range(nx): h.append(sample(*hk80.to_grid(*proj.inv(x0 + i * STEP, z0 + j * STEP))))
    for k, v in enumerate(h):                                             # holes (sea, missing cells): the last known height
        if v is None: h[k] = h[k - 1] if k and h[k - 1] is not None else 0.0
    return {'x0': round(x0, 2), 'z0': round(z0, 2), 'dx': STEP, 'dz': STEP, 'nx': nx, 'nz': nz, 'h': h}


# ---- walkways ------------------------------------------------------------------------------------------------------
def points(geom):
    """The lines of a feature as [[lat, lon, z], ...], whatever the service calls them and whichever axis comes first."""
    if not geom: return []
    lines = geom.get('paths')
    if lines is None:
        c = geom.get('coordinates') or []; lines = [c] if geom.get('type') == 'LineString' else c
    out = []
    for l in lines:
        r = []
        for p in l:
            a, b = p[0], p[1]; z = p[2] if len(p) > 2 and p[2] is not None else None
            if abs(a) > 1000: a, b = hk80.to_wgs(*((a, b) if a > b else (b, a)))   # HK1980 metres (easting > northing here)
            elif a > b: a, b = b, a                                                  # lon, lat
            r.append([a, b, z])
        if len(r) > 1: out.append(r)
    return out

def network(features, proj, bbox):
    segs = []; flat = 0
    for f in features:
        a = {k.lower(): v for k, v in (f.get('attributes') or f.get('properties') or {}).items()}
        ft, loc = int(a.get('featuretype') or 1), int(a.get('location') or 1)
        if loc == PAID or a.get('enabled') == 2: continue
        for l in points(f.get('geometry')):
            if any(p[2] is None for p in l): flat += 1; continue
            p = [(*proj(q[0], q[1]), q[2]) for q in l]
            segs.append({'k': kind(ft), 'loc': loc, 'cov': 1 if a.get('weatherproof') == 1 or loc == INDOOR else 0, 'dir': int(a.get('direction') or 0), 'ft': ft, 'p': p,
                         'n': (a.get('aliasnameen') or '').strip() or None})
    if flat > len(segs): raise SystemExit('The walkway data came back without heights, so the levels cannot be built. Please report this.')
    return segs

def drop_deep(segs, grid, depth=18):
    """The MTR station lies some 70 m down. Keep what a person on campus walks: nothing far below the ground, and lifts only
    between levels that are kept."""
    keep = []
    for s in segs:
        if s['k'] == 'lift': keep.append(s); continue
        if min(z - grid(x, y) for x, y, z in s['p']) > -depth: keep.append(s)
    spans = [(p, q) for s in keep if s['k'] != 'lift' for p, q in zip(s['p'], s['p'][1:])]
    def near(p):
        for a, b in spans:
            dx, dy = b[0] - a[0], b[1] - a[1]; u = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy or 1)))
            if math.hypot(a[0] + dx * u - p[0], a[1] + dy * u - p[1]) < 5 and abs(a[2] + (b[2] - a[2]) * u - p[2]) < 1.5: return True
        return False
    return [s for s in keep if s['k'] != 'lift' or (near(s['p'][0]) and near(s['p'][-1]))]

def fit_ground(t, segs, reach=22.0, most=45.0, deck=3.0):
    """Bend the 5 m terrain onto the surveyed footpaths. The model is good to about 5 m, and worse where it took a roof, a
    podium or a tree crown for the ground: an open-air path is never under the ground, so there the path wins at any depth.
    Where paths lie above each other the lowest one counts. Stairs only ever pull the ground down."""
    g = lambda x, z: osm.bilinear(t, x, z); cell = {}
    for s in segs:
        if s['k'] not in ('walk', 'steps', 'ramp') or s['loc'] != OUTDOOR: continue
        for a, b in zip(s['p'], s['p'][1:]):
            n = max(1, int(math.dist(a[:2], b[:2]) / 2))
            for i in range(n + 1):
                u = i / n; x, z, y = (a[k] + (b[k] - a[k]) * u for k in range(3)); d = y - g(x, z)
                if d > (deck if s['k'] == 'walk' else 0) or d < -most: continue
                k = (int(x // 5), int(z // 5)); cell[k] = min(cell.get(k, 99), d)
    if not cell: return 0
    r = int(reach // 5) + 1; new = []
    for j in range(t['nz']):
        for i in range(t['nx']):
            x, z = t['x0'] + i * t['dx'], t['z0'] + j * t['dz']; ci, cj = int(x // 5), int(z // 5); sw = sd = 0.0; close = 1e9
            for a in range(ci - r, ci + r + 1):
                for b in range(cj - r, cj + r + 1):
                    d = cell.get((a, b))
                    if d is None: continue
                    q = math.hypot((a + .5) * 5 - x, (b + .5) * 5 - z)
                    if q > reach: continue
                    w = 1 / (q ** 3 + 4); sw += w; sd += w * d; close = min(close, q)
            f = max(0.0, 1 - max(0.0, close - 6) / (reach - 6)) if sw else 0.0
            new.append(t['h'][j * t['nx'] + i] + (sd / sw * f if sw else 0.0))
    t['h'] = new; return len(cell)


def smooth(t, segs, rounds=4):
    """Calm the ground away from the footpaths: between them the model still carries crowns, cars and roof edges."""
    nx, nz = t['nx'], t['nz']; hold = set()
    for s in segs:
        if s['loc'] != OUTDOOR or s['k'] not in ('walk', 'steps', 'ramp'): continue
        for a, b in zip(s['p'], s['p'][1:]):
            n = max(1, int(math.dist(a[:2], b[:2]) / 2))
            for i in range(n + 1):
                x, z = (a[k] + (b[k] - a[k]) * i / n for k in (0, 1)); ci, cj = (x - t['x0']) / t['dx'], (z - t['z0']) / t['dz']
                hold.update((int(ci) + p, int(cj) + q) for p in (0, 1) for q in (0, 1))
    for _ in range(rounds):
        h = t['h']; new = h[:]
        for j in range(1, nz - 1):
            for i in range(1, nx - 1):
                if (i, j) not in hold: k = j * nx + i; new[k] = (h[k] * 2 + h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx]) / 6
        t['h'] = new


# ---- roof heights --------------------------------------------------------------------------------------------------
def inside(r, x, z):
    c = False; j = len(r) - 1
    for i in range(len(r)):
        if (r[i][1] > z) != (r[j][1] > z) and x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]: c = not c
        j = i
    return c

def heights(buildings, features, proj):
    """For each OSM footprint: [ground level, roof level] of the surveyed blocks that stand in it, roof weighted by area."""
    polys = []
    for f in features:
        a = {k.lower(): v for k, v in (f.get('attributes') or f.get('properties') or {}).items()}; g = f.get('geometry') or {}
        rings = g.get('rings') or (g.get('coordinates') if g.get('type') == 'Polygon' else [r for q in g.get('coordinates') or [] for r in q])
        base, top = a.get('baseheight'), a.get('topheight')
        if not rings or base is None or top is None or top - base < 1.5: continue
        ring = [proj(*((q[1], q[0]) if q[0] > q[1] else (q[0], q[1]))) for q in rings[0]]
        polys.append((min(p[0] for p in ring), min(p[1] for p in ring), max(p[0] for p in ring), max(p[1] for p in ring), ring, base, top, (a.get('buildingnameen') or '').strip()))
    out, names = {}, {}
    for b in buildings:
        r = [(b['rings'][0][i], b['rings'][0][i + 1]) for i in range(0, len(b['rings'][0]), 2)]
        x0, x1, z0, z1 = min(p[0] for p in r), max(p[0] for p in r), min(p[1] for p in r), max(p[1] for p in r); hit = {}
        near = [k for k, p in enumerate(polys) if p[0] < x1 and p[2] > x0 and p[1] < z1 and p[3] > z0]
        if not near: continue
        total = 0
        for i in range(12):
            for j in range(12):
                x, z = x0 + (i + .5) / 12 * (x1 - x0), z0 + (j + .5) / 12 * (z1 - z0)
                if not inside(r, x, z): continue
                total += 1; k = max((q for q in near if inside(polys[q][4], x, z)), key=lambda q: polys[q][6], default=None)
                if k is not None: hit[k] = hit.get(k, 0) + 1
        if not hit or sum(hit.values()) < 0.3 * total: continue
        main = max(hit, key=hit.get); out[b['id']] = [round(min(polys[k][5] for k in hit if hit[k] > 0.1 * total or k == main), 1), round(polys[main][6], 1)]
        if polys[main][7] and not b.get('name'): names[b['id']] = polys[main][7]
    return out, names


# ---- everything ----------------------------------------------------------------------------------------------------
def write(name, d):
    path = os.path.join(DATA, name)
    with open(path, 'w', encoding='utf-8') as f: json.dump(d, f, separators=(',', ':'), ensure_ascii=False)
    print(f'  wrote data/{name} ({os.path.getsize(path) // 1024} KB)')

def build(raw, ped, bld, sample, bbox):
    proj = osm.Proj((bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2)
    keep = json.loads(json.dumps(raw))                                    # the toolkit drops covered and raised paths: put a mark on them instead
    o = osm.bake(keep, proj, list(bbox), 'hku', 8, lambda *a: None)
    tags = {f"{e['id']}": e.get('tags', {}) for e in raw['elements'] if e['type'] == 'way'}
    for p in o['paths']:
        t = tags.get(str(p['id']), {})
        if t.get('covered') in ('yes', 'arcade') or t.get('bridge', 'no') != 'no' or num(t.get('layer')) > 0: p['up'] = 1   # not painted on the ground
    exits = [{'ref': e['tags'].get('ref', ''), 'name': e['tags'].get('name', ''), 'p': [round(v, 1) for v in proj(e['lat'], e['lon'])]}
             for e in raw['elements'] if e['type'] == 'node' and e.get('tags', {}).get('railway') == 'subway_entrance']
    doors = [{'id': e['id'], 'p': [round(v, 1) for v in proj(e['lat'], e['lon'])], 'main': e['tags']['entrance'] == 'main'}
             for e in raw['elements'] if e['type'] == 'node' and e.get('tags', {}).get('entrance') and e['tags'].get('entrance') not in ('no', 'emergency', 'service')]
    osm_out = {'v': 2, 'name': 'hku', 'center': o['center'], 'bbox': o['bbox'], 'licence': 'ODbL 1.0', 'credit': '© OpenStreetMap contributors',
               'buildings': o['buildings'], 'paths': o['paths'], 'areas': o['areas'], 'trees': o['trees'], 'props': o['props'], 'parts': o['parts'], 'exits': exits, 'doors': doors}
    t = terrain(proj, bbox, sample); segs = network(ped, proj, bbox)
    n = [fit_ground(t, segs) for _ in range(3)][0]; smooth(t, segs); segs = drop_deep(segs, lambda x, z: osm.bilinear(t, x, z))
    h, names = heights(o['buildings'], bld, proj); t['h'] = [round(v, 1) for v in t['h']]
    land = {'v': 2, 'credit': 'Lands Department, HKSAR Government, via DATA.GOV.HK', 'datum': 'metres above Hong Kong Principal Datum', 'terrain': t,
            'net': [{'k': s['k'], **({'in': 1} if s['loc'] == INDOOR else {}), **({'cov': 1} if s['cov'] else {}), **({'dir': s['dir']} if s['dir'] and s['k'] == 'escalator' else {}),
                     **({'n': s['n']} if s['n'] else {}), 'p': [round(v, 2) for q in s['p'] for v in (q[0], q[2], q[1])]} for s in segs], 'heights': h, 'names': names}
    return osm_out, land, n

def num(s):
    try: return float(s or 0)
    except ValueError: return 0

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--refetch', action='store_true', help='ignore cached downloads'); a = ap.parse_args()
    os.makedirs(RAW, exist_ok=True)
    print('1/4 OpenStreetMap'); raw = overpass(BBOX, a.refetch)
    print('2/4 Walkway levels'); ped = layer(PEDESTRIAN, 'pedestrian', BBOX, a.refetch)
    print('3/4 Roof heights'); bld = layer(BUILDING, 'building', BBOX, a.refetch)
    print('4/4 Terrain'); sample = dtm(BBOX, a.refetch)
    o, l, n = build(raw, ped, bld, sample, BBOX)
    old = os.path.join(DATA, 'hku.landsd.json')  # outlines added by hand for landmarks are kept
    if os.path.exists(old): l.update({k: v for k, v in json.load(open(old)).items() if k == 'outlines'})
    write('hku.osm.json', o); write('hku.landsd.json', l)
    count = {}
    for s in l['net']: count[s['k']] = count.get(s['k'], 0) + 1
    hs = l['terrain']['h']
    print(f"\n{len(o['buildings'])} buildings ({len(l['heights'])} with a surveyed roof), {len(o['paths'])} paths, {len(l['net'])} walkway pieces {count}")
    print(f"ground from {min(hs):.0f} to {max(hs):.0f} m, fitted to {n} footpath points; station exits: {', '.join(sorted(e['ref'] for e in o['exits'])) or 'NONE'}")
    for want in ('A1', 'A2', 'C1'):
        if want not in [e['ref'] for e in o['exits']]: print(f'WARNING: exit {want} is not in the map data')
    print('Done. Now run:  python3 tools/serve.py')

if __name__ == '__main__': main()
