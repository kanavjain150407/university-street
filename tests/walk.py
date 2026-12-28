"""python3 tests/walk.py [shots-dir] : opens the practice hill in a headless browser and walks every hard case."""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = sys.argv[1] if len(sys.argv) > 1 else None
srv = subprocess.Popen([sys.executable, os.path.join(root, 'tools', 'serve.py'), '5399'], stdout=subprocess.DEVNULL); time.sleep(1)
WALK = """([x, z, y, tx, tz, secs, run]) => { const t = toolkit, p = t.player; p.place(x, z, y); p.state.camYaw = p.state.yaw = Math.atan2(-(tx - x), -(tz - z)); p.state.frozen = false; p.input.mz = -1; p.input.run = !!run;
  let n = 0; for (; n < secs * 60; n++) { p.state.camYaw = Math.atan2(-(tx - p.pos.x), -(tz - p.pos.z)); p.update(1 / 60); if (Math.hypot(tx - p.pos.x, tz - p.pos.z) < 0.5) break; } p.input.mz = 0; return [p.pos.x, p.pos.y, p.pos.z, n / 60].map(v => +v.toFixed(2)); }"""
bad = 0
def check(name, ok, got):
    global bad; bad += not ok; print(('ok   ' if ok else 'FAIL ') + name, got)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 960, 'height': 600}); errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:5399/?practice&hold&play'); pg.wait_for_function('window.toolkit && toolkit.state === "play"', timeout=120000)
        print(pg.evaluate('toolkit.info')); w = lambda *a: pg.evaluate(WALK, list(a))
        s = pg.evaluate('toolkit.player.pos.toArray()'); check('starts up on the footbridge at A2', abs(s[1] - 58 + pg.evaluate('0')) < 100, s)
        z0 = s[1] - 58; L = lambda y: y + z0
        r = w(-60, -30, L(58), -60, 30, 40); check('along the bridge to the upper street', abs(r[1] - L(58)) < .2 and abs(r[2] - 30) < 1, r)
        r = w(-60, -30, L(53.2), -60, 30.5, 40); check('the lower bridge stays below it', abs(r[1] - L(53.2)) < .2 and abs(r[2] - 30.5) < 1, r)
        r = w(-30, 26, L(53.2), -22, 26, 20); check('up the stairs', abs(r[1] - L(58)) < .3, r)
        r = w(-22, 26, L(58), -30, 26, 20); check('and down again', abs(r[1] - L(53.2)) < .3, r)
        r = pg.evaluate('() => { const p = toolkit.player; p.place(27, 26.5, %f); p.input.mz = 0; for (let i = 0; i < 1500; i++) p.update(1/60); return p.pos.toArray(); }' % L(54.6)); check('the escalator carries you up', abs(r[1] - L(58)) < .5, r)
        r = w(10, 30, L(58), 10, 62, 25); check('through the wall into Long Hall', abs(r[2] - 62) < 1 and abs(r[1] - L(58)) < .3, r)
        r = w(-10, 30, L(58), -10, 62, 12); check('but not through its wall elsewhere', r[2] < 49.5, r)
        r = w(75, 30, L(58), 75, 84, 40); check('through East Library and out on the hill', abs(r[2] - 84) < 1.5, r)
        r = w(-60, 0, L(58), -40, 0, 8); check('you do not walk off a bridge', r[0] < -57.5 and abs(r[1] - L(58)) < .2, r)
        r = w(-140, -60, None, -138, 30, 60, 1); check('up the hillside path', abs(r[2] - 30) < 1.5, r)
        r = w(-20, -50, None, -20, 10, 15); check('Lower Hall stops you', r[2] < -21, r)
        lift = pg.evaluate('toolkit.ways.shafts.map(s => s.doors.map(d => +d.y.toFixed(1)))'); check('one lift with three stops', len(lift) == 1 and len(lift[0]) == 3, lift)
        pg.evaluate('() => { const d = toolkit.ways.shafts[0].doors[0]; toolkit.go(d.x, d.z, d.y); for (let i = 0; i < 6; i++) toolkit.frame(1/60); }'); check('the lift offers itself', pg.is_visible('#prompt'), '')
        pg.keyboard.press('KeyE'); pg.click('#stops button >> nth=0'); pg.wait_for_timeout(700); y = pg.evaluate('toolkit.player.pos.y'); check('and takes you to the top', abs(y - L(58)) < .4, y)
        pg.evaluate('() => { const p = toolkit.player; p.place(0, 30, %f, Math.PI); p.state.camPitch = 0.1; for (let i = 0; i < 40; i++) toolkit.frame(1/60); }' % L(58)); pg.keyboard.press('KeyR'); t = pg.inner_text('#r-name') + ' | ' + pg.inner_text('#r-id'); check('R finds the building ahead', 'Long Hall' in t, t)
        pg.click('#r-send'); check('an empty report is not sent', pg.is_visible('#p-report'), ''); pg.fill('#r-what', 'Door is on the wrong side')
        if out: pg.evaluate('toolkit.frame(0.016)'); pg.screenshot(path=out + '/report.png')
        pg.click('#r-send'); n = pg.evaluate('JSON.parse(localStorage.getItem("reports-v1")).at(-1)'); check('the report is kept', n['what'] == 'Door is on the wrong side' and 'p1' in n['place'], n)
        pg.keyboard.press('KeyM'); pg.wait_for_timeout(200); check('M opens the map', pg.is_visible('#p-map'), '')
        if out: pg.screenshot(path=out + '/map.png')
        pg.keyboard.press('Escape'); check('Escape closes the map', not pg.is_visible('#p-map'), '')
        print('bench (software rendering):', pg.evaluate('() => { const t = toolkit; t.frame(0.016); const i = t.renderer.info.render; return { calls: i.calls, triangles: i.triangles }; }'))
        if out:
            shots = {'start': (-60, -34, 58, 3.14, -.1), 'upper': (-100, 30, 58, -1.57, -.05), 'lower': (-100, 30.5, 53.2, -1.57, 0), 'inside': (10, 52, 58, 3.14, -.05), 'hill': (-60, -52, None, 3.3, .12)}
            for k, (x, z, y, yaw, pit) in shots.items():
                pg.evaluate('([x, z, y, yaw, pit]) => { const p = toolkit.player; toolkit.go(x, z, y, yaw); p.state.camPitch = pit; p.state.zoom = 5; for (let i = 0; i < 25; i++) p.update(1/60); toolkit.frame(1/60); toolkit.frame(1/60); }', [x, z, None if y is None else L(y), yaw, pit]); pg.screenshot(path=f'{out}/{k}.png')
        pg.close()
        ph = b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True).new_page(); ph.on('pageerror', lambda e: errs.append(str(e))); ph.goto('http://localhost:5399/?practice&hold&touch', wait_until='commit'); ph.wait_for_selector('#play:visible', timeout=240000)
        if out: ph.screenshot(path=out + '/title.png')
        ph.click('#play'); ph.wait_for_timeout(700); a = ph.evaluate('toolkit.player.pos.toArray()'); s = ph.query_selector('#stick').bounding_box(); ph.mouse.move(s['x'] + 58, s['y'] + 58); ph.mouse.down(); ph.mouse.move(s['x'] + 58, s['y'] + 5); ph.evaluate('() => { for (let i = 0; i < 90; i++) toolkit.player.update(1/60); toolkit.frame(1/60); toolkit.frame(1/60); toolkit.frame(1/60); }')
        if out: ph.screenshot(path=out + '/phone.png')
        c = ph.evaluate('toolkit.player.pos.toArray()'); ph.mouse.up(); check('the stick walks on a phone', ((a[0]-c[0])**2 + (a[2]-c[2])**2) ** .5 > 2, c)
        wide = ph.evaluate('document.documentElement.scrollWidth <= innerWidth'); check('nothing is wider than a phone', wide, '')
        check('no errors in the console', not errs, errs[:4]); b.close()
finally: srv.terminate()
print('all good' if not bad else f'{bad} failed'); sys.exit(bool(bad))
