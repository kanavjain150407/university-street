"""python3 tests/routes.py [shots-dir] : on the real campus, sweeps every walkway for blocked spots and walks real routes."""
import math, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'tools')); import graph
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else None; o, l, N, G = graph.load(); e = next(q for q in o['exits'] if q['ref'] == 'A2'); start = graph.nearest(N, *e['p'], 91); dist, back = graph.reach(G, start); t = l['terrain']; zero = t['h'][(t['nz'] >> 1) * t['nx'] + (t['nx'] >> 1)]
def at(word):
    b = max((b for b in o['buildings'] if word in (b.get('name') or '')), key=lambda b: b['h'] * len(b['rings'][0])); r = b['rings'][0]; return sum(r[::2]) * 2 / len(r), sum(r[1::2]) * 2 / len(r)
def way(x, z, y=None):
    i = graph.nearest(N, x, z, y, dist.keys()); p = [i]
    while p[-1] != start: p.append(back[p[-1]])
    q = p[::-1]; return [[N[k][0], N[k][1] - zero, N[k][2], int(i > 0 and G[q[i - 1]][k] in (15, 15.5) and abs(N[k][1] - N[q[i - 1]][1]) > 2)] for i, k in enumerate(q)]
GO = """(path) => { const p = toolkit.player, bad = []; p.place(path[0][0], path[0][2], path[0][1]); p.state.frozen = false; p.input.run = true; let secs = 0;
  for (let i = 1; i < path.length; i++) { const [x, y, z] = path[i], q = path[i - 1]; if (path[i][3]) { p.place(x, z, y); continue; }
    let n = 0; p.input.mz = -1; for (; n < 150; n++) { p.state.camYaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)); p.update(1 / 60); if (Math.hypot(x - p.pos.x, z - p.pos.z) < 0.9) break; } secs += n / 60;
    if (n >= 150 || Math.abs(p.pos.y - y) > 1.6 + 1.2 * Math.min(1, Math.abs(y - q[1]) / Math.max(0.1, Math.hypot(x - q[0], z - q[2])))) { bad.push([x, y, z, +(p.pos.y - y).toFixed(1), +Math.hypot(x - p.pos.x, z - p.pos.z).toFixed(1)].map(v => +v.toFixed(1))); p.place(x, z, y); } } p.input.mz = 0; return { bad, secs: Math.round(secs), end: p.pos.toArray().map(v => +v.toFixed(1)) }; }"""
SWEEP = """() => { const p = toolkit.player, r = { n: 0, bad: [] }; for (const P of toolkit.ways.pieces) { const [x, y, z] = [0, 1, 2].map(i => (P.a[i] + P.b[i]) / 2); if (x < -470 || x > 260 || z < -260 || z > 200) continue; r.n++; const g = p.groundAt(x, z, y + 0.4); if (g === null || Math.abs(g - y) > 1.1 || !p.free(x, z, g)) r.bad.push([P.k, P.kind, P.seg.n, x, y, z, g === null ? null : g - y].map(v => typeof v === 'number' ? +v.toFixed(1) : v)); } return r; }"""
PLACES = {'Main Building': at('Main Building'), 'Main Library': at('Main Library'), 'Run Run Shaw Tower': at('逸夫教學樓'), 'Jockey Club Tower': at('賽馬會教學樓'), 'K.K. Leung Building': at('K.K. Leung'), 'Chong Yuet Ming Amenities Centre': at('文娛中心'), 'Meng Wah Complex': at('明華'), 'Eliot Hall': at('儀禮堂'), 'Haking Wong Building': at('黃克競樓')}
srv = subprocess.Popen([sys.executable, os.path.join(HERE, '..', 'tools', 'serve.py'), '5397'], stdout=subprocess.DEVNULL); time.sleep(1); fails = 0
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 1100, 'height': 680}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:5397/?hold&play', wait_until='commit'); pg.wait_for_function('window.toolkit && toolkit.state === "play"', timeout=280000); print(pg.evaluate('toolkit.info'))
        s = pg.evaluate('toolkit.player.pos.toArray()'); ok = abs(s[1] + zero - 91) < 1.2; fails += not ok; print('ok  ' if ok else 'FAIL', 'start on University Street level:', round(s[1] + zero, 1), 'm at', [round(v) for v in s])
        r = pg.evaluate(SWEEP); share = 1 - len(r['bad']) / r['n']; ok = share > 0.97; fails += not ok; print('ok  ' if ok else 'FAIL', f"{share:.1%} of {r['n']} campus walkway pieces can be stood on")
        if '-v' in sys.argv:
            from collections import Counter
            print(Counter((q[0], q[1]) for q in r['bad']).most_common(12)); [print('   ', q) for q in r['bad'][::max(1, len(r['bad']) // 25)]]
        for n, p in list(PLACES.items()) + [('Bonham Road (East Gate side)', (120, -270)), ('Pok Fu Lam Road by the lift', (-112, -130, 54.4))]:
            w = way(*p); g = pg.evaluate(GO, w); ok = len(g['bad']) == 0; fails += not ok; print('ok  ' if ok else 'FAIL', f"A2 to {n}: {len(w) * 2} m, {g['secs']} s", 'stuck at' if g['bad'] else '', g['bad'][:4])
        w = pg.evaluate("""() => { const k = toolkit, recs = new Map(k.buildings.records.map(b => [b.id, b])), g = s => s.b ? { rec: recs.get(s.b) } : { x: s.at[0], z: s.at[1], y: s.at[2] - k.zero }, out = []; for (const w of k.guide.WALKS) { let from = { x: -109, y: 91 - k.zero, z: -100 }, m = 0, steps = 0, lost = []; w.stops.forEach((s, i) => { const R = k.router.find(from, g(s), i ? w.stepFree : false); if (!R) return lost.push(s.name); const e = R.path.at(-1).p; from = { x: e[0], y: e[1], z: e[2] }; if (i) { m += R.len; if (w.stepFree) steps += R.path.filter(q => /steps|escalator/.test(q.k)).length; } }); out.push([w.name, Math.round(m), steps, lost]); }
          const none = [...document.querySelectorAll('#g-to option')].filter(o => !o.value.startsWith('exit') && !k.router.find({ x: -109, y: 91 - k.zero, z: -100 }, { rec: recs.get(o.value) })).map(o => o.textContent); return { out, none, places: document.querySelectorAll('#g-to option').length }; }""")
        for n, m, st, lost in w['out']: ok = not lost and not st and m < 1500; fails += not ok; print('ok  ' if ok else 'FAIL', f'guided walk "{n}": {m} m', lost or '')
        ok = not w['none']; fails += not ok; print('ok  ' if ok else 'FAIL', f"the guide knows a way to all {w['places']} places", w['none'])
        if errs: fails += 1; print('FAIL errors', errs[:3])
        if out:
            shots = {'c_start': None, 'c_main': (75, -262, None, 'Main Building'), 'c_podium': (-300, -95, 91, '賽馬會教學樓'), 'c_street': (-190, -104, 91, None), 'c_sys': (40, -95, 81, 'Main Library'), 'c_road': (-130, -165, None, None)}
            pg.evaluate('() => { const p = toolkit.player; toolkit.go(%f, %f, %f, %f); }' % (s[0], s[2], s[1], pg.evaluate('toolkit.player.yaw')))
            for k, v in shots.items():
                if v:
                    look = at(v[3]) if v[3] else (v[0] - 40, v[1]); pg.evaluate('([x, z, y, a, b]) => { toolkit.go(x, z, y); const p = toolkit.player; p.state.yaw = p.state.camYaw = Math.atan2(-(a - p.pos.x), -(b - p.pos.z)); p.state.camPitch = 0.08; }', [v[0], v[1], None if v[2] is None else v[2] - zero, *look])
                pg.evaluate('() => { for (let i = 0; i < 25; i++) toolkit.player.update(1/60); for (let i = 0; i < 4; i++) toolkit.frame(1/60); }'); pg.screenshot(path=f'{out}/{k}.png')
        b.close()
finally: srv.terminate()
print('all good' if not fails else f'{fails} failed'); sys.exit(bool(fails))
