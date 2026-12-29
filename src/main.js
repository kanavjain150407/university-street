// main.js: loads the baked data, builds the campus in steps while the loading bar moves, then runs the walk.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import * as FIX from './overrides.js';
import { makeHeightField, buildTerrain } from './terrain.js';
import { buildWalkways } from './walkways.js';
import { buildBuildings, buildingMaterial } from './buildings.js';
import { buildPlants } from './plants.js';
import { buildStreet } from './landmarks/street.js';
import { buildEntrances } from './entrances.js';
import { createRouter } from './route.js';
import { createGuide } from './guide.js';
import * as knowles from './landmarks/knowles.js';
import { dressCampus } from './landmarks/campus.js';
import { realView } from './tour.js';
import * as mainBuilding from './landmarks/mainbuilding.js';
import { paintGround } from './ground.js';
import { buildTrees } from './trees.js';
import { buildSigns } from './signs.js';
import { label } from './label.js';
import { createEnv, WEATHER } from './env.js';
import { createPlayer } from './player.js';
import { createMap } from './map.js';
import { defaultLook } from './character.js';
import { inside, toPts, Grid, closest } from './geom.js';
import { U } from './look.js';
import * as report from './report.js';

const $ = id => document.getElementById(id), canvas = $('view'), Q = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches || Q.has('touch');
const settings = { quality: 'auto', sensitivity: 1, invertY: false, hour: 9.5, weather: 'hazy', flow: true, ...(() => { try { return JSON.parse(localStorage.getItem('settings-v1')) || {}; } catch { return {}; } })() };
const keep = () => { try { localStorage.setItem('settings-v1', JSON.stringify(settings)); } catch { /* nothing to do */ } };
const QUALITY = {
  low: { dpr: 1, px: 1.0e6, shadow: 0, shadowRange: 0, shadowEvery: 3, far: 500 },
  medium: { dpr: Math.min(devicePixelRatio, 1.5), px: 1.8e6, shadow: 2048, shadowRange: 90, shadowEvery: 2, far: 900 },
  high: { dpr: Math.min(devicePixelRatio, 2), px: 3.7e6, shadow: 4096, shadowRange: 140, shadowEvery: 1, far: 1600 },
};
let preset = settings.quality === 'auto' ? (MOBILE ? 'medium' : 'high') : settings.quality, scale = 1;
const quality = () => QUALITY[preset];
document.title = CONFIG.name; for (const e of document.querySelectorAll('[data-name]')) e.textContent = CONFIG.name; $('tagline').textContent = CONFIG.tagline;
const bar = (p, t) => { $('fill').style.transform = `scaleX(${p})`; $('stage').textContent = t; return new Promise(r => setTimeout(r)); };
const fail = t => { $('stage').textContent = t; $('stage').classList.add('bad'); $('play').hidden = true; };
const get = async f => { const r = await fetch(f); if (!r.ok) throw Object.assign(new Error(`${f}: ${r.status}`), { status: r.status }); return r.json(); };

async function start() {
  if (!document.createElement('canvas').getContext('webgl2')) return fail('This browser cannot show 3D graphics (WebGL 2). Try a recent Chrome, Edge, Safari or Firefox.');
  await bar(0.05, 'Fetching the map');
  let data, land, practice = Q.has('practice');
  if (!practice) try { [data, land] = await Promise.all([get('data/hku.osm.json'), get('data/hku.landsd.json')]); } catch (e) { if (e.status !== 404) throw e; practice = true; }
  if (practice) { [data, land] = await Promise.all([get('data/practice.osm.json'), get('data/practice.landsd.json')]); $('practice').hidden = false; }
  await bar(0.25, 'Shaping the hill');
  if (!practice) for (const w of FIX.EXTRA_WALKS) land.net.push({ k: 'walk', in: w.in ?? 1, w: w.w, n: w.n, p: [...w.p] });
  // put sea level at the middle of the map: every height in the data moves by the same amount
  const T = land.terrain, zero = T.h[(T.nz >> 1) * T.nx + (T.nx >> 1)]; T.h = T.h.map(v => v - zero); for (const s of land.net) for (let i = 1; i < s.p.length; i += 3) s.p[i] -= zero; for (const k in land.heights) land.heights[k] = land.heights[k].map(v => v - zero);
  for (const b of data.buildings) if (land.outlines?.[b.id]) b.rings = land.outlines[b.id]; // surveyed outlines, where the map's is off
  const MARKS = practice ? {} : { r2424275: mainBuilding }, pads = Object.values(MARKS).map(m => m.pad).filter(Boolean);
  for (const p of pads) for (let j = 0; j < T.nz; j++) for (let i = 0; i < T.nx; i++) { const x = T.x0 + i * T.dx - p.o[0], z = T.z0 + j * T.dz - p.o[1], u = x * p.u[0] + z * p.u[1], v = -x * p.u[1] + z * p.u[0]; if (u > p.box[0] && u < p.box[1] && v > p.box[2] && v < p.box[3]) T.h[j * T.nx + i] = p.y - zero; }
  if (!practice) for (let j = 0; j < T.nz; j++) for (let i = 0; i < T.nx; i++) { const x = T.x0 + i * T.dx, z = T.z0 + j * T.dz, S = FIX.STREET, y = S.y - zero - 0.35; if (T.h[j * T.nx + i] > y && T.h[j * T.nx + i] < y + 2.5 && S.line.slice(1).some((b, k) => { const a = S.line[k], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); return Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z) < 8.2; })) T.h[j * T.nx + i] = y; } // the street's floor lies clear of the ground
  if (!practice) { for (const { at: q, y } of FIX.LEVEL) for (let j = 0; j < T.nz; j++) for (let i = 0; i < T.nx; i++) { const x = T.x0 + i * T.dx, z = T.z0 + j * T.dz; if (x > q[0] && x < q[2] && z > q[1] && z < q[3]) T.h[j * T.nx + i] = y - zero; } for (const s of land.net) for (const q of FIX.OPEN) if (s.p[0] > q[0] && s.p[0] < q[2] && s.p[2] > q[1] && s.p[2] < q[3]) { s.cov = 0; if (s.k === 'steps') s.bare = 1; } }
  const field = makeHeightField(T), terrainAt = field.heightAt; data.buildings = data.buildings.filter(b => !FIX.REMOVE.has(b.id));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.1, 9000);
  renderer.autoClear = true; renderer.shadowMap.enabled = false; camera.layers.enable(1); camera.layers.enable(2); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('title').classList.remove('gone'); fail('The graphics card ran out of memory. Reload the page, and choose Low quality in Settings.'); });

  // which building is a spot inside, at that height? (walkways need it before the buildings are drawn)
  const pre = new Grid(16), roof = {}; for (const b of data.buildings) { const rings = b.rings.map(toPts), xs = rings[0].map(p => p[0]), zs = rings[0].map(p => p[1]), h = land.heights?.[b.id], y = h ? h[1] : terrainAt(xs[0], zs[0]) + b.h; roof[b.id] = y; if (!b.mh) pre.add({ id: b.id, rings, top: y }, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); }
  const ways = buildWalkways(land.net, terrainAt, (x, z, y) => pre.at(x, z).find(b => y < b.top - 1.5 && inside(b.rings, x, z))?.id || null, FIX.WALKWAYS, practice ? [] : FIX.EXTRA_LIFTS.map(l => ({ ...l, stops: l.stops.map(y => y - zero) })), practice ? null : { ...FIX.STREET, y: FIX.STREET.y - zero, y0: zero }); scene.add(ways.group);
  await bar(0.45, 'Putting up the buildings');
  const facade = buildingMaterial(), buildings = buildBuildings(data, land, terrainAt, ways.openingsIn, new Set(Object.keys(MARKS)), FIX.BUILDINGS, facade); scene.add(buildings.group);
  const palms = [], shrubs = [], solid = (id, s) => { const r = s.rings[0], xs = r.map(p => p[0]), zs = r.map(p => p[1]); buildings.grid.add({ id, rings: s.rings, base: s.y0, foot: s.y0, top: s.y1, small: true }, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); }; for (const id in MARKS) { const m = MARKS[id].build(zero, facade); scene.add(m.group); palms.push(...m.palms); shrubs.push(...m.shrubs); for (const s of m.solids) solid(id + ' part', s); }
  if (!practice) { const s = buildStreet(FIX.STREET, ways, terrainAt, zero); scene.add(s.group); shrubs.push(...s.shrubs); s.solids.forEach(q => solid('bench', q)); const kn = buildings.records.find(b => b.id === knowles.id); if (kn) scene.add(knowles.dress(kn, 81 - zero)); const c = dressCampus({ buildings, zero, terrainAt, ways }); scene.add(c.group); shrubs.push(...c.shrubs); c.solids.forEach(q => solid('campus', q)); }
  buildings.inside = (b, x, z) => inside(b.rings, x, z);
  await bar(0.6, 'Painting the ground');
  const ground = paintGround(data, field, ways, pads, MOBILE ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize), practice ? null : FIX.HEART); const hill = buildTerrain(field, ground.tex, ground.core); scene.add(hill);
  await bar(0.72, 'Planting trees');
  const trees = buildTrees(data, terrainAt, buildings, ground, { nearLod: MOBILE ? 0 : 45, midLod: MOBILE ? 60 : 150, step: MOBILE ? 9 : 7, space: 4.5, clear: (x, z) => !ground.blocked(x, z) && !ways.grid.at(x, z).some(P => ways.on(P, x, z, 1.6) !== null) }); scene.add(trees.group);
  scene.add(buildPlants(palms, shrubs));
  const signs = buildSigns(buildings, ways, terrainAt); scene.add(signs.group);
  await bar(0.85, 'Letting the haze in');
  const env = createEnv({ renderer, quality }); env.setShadowSize(quality().shadow); scene.add(env.sky, env.rain); env.state.hour = settings.hour; env.state.weather = settings.weather in WEATHER ? settings.weather : 'hazy'; Object.assign(env.state.w, WEATHER[env.state.weather]); env.state.speed = settings.flow ? 1 / 60 : 0;

  const world = { field, terrainAt, ways, grid: buildings.grid, trunks: trees.trunks, water: ground.water }, player = createPlayer({ camera, dom: canvas, world, look: { ...defaultLook(), top: 0, topStyle: 1, bottom: 3, extra: 2 }, settings }); scene.add(player.rig);

  // ---- station exits, and where you begin
  // An exit is a point on the map. Stand it on the walkway beside it: the start on the highest one, the others at street level.
  const exits = (data.exits || []).filter(e => e.ref && e.ref !== 'C'); for (const e of exits) { const high = e.ref === CONFIG.start.exit; let best = null; for (const P of ways.pieces) { if (P.kind === 'tunnel') continue; const d = Math.hypot(P.a[0] - e.p[0], P.a[2] - e.p[1]); if (d > 24) continue; const v = high ? P.a[1] * 1.2 - d : -d - Math.abs(P.a[1] - terrainAt(P.a[0], P.a[2])); if (!best || v > best.v) best = { v, P }; }
    e.y = best ? best.P.a[1] : terrainAt(...e.p); e.at = best ? [best.P.a[0], best.P.a[2]] : e.p; const m = label(`HKU ${e.ref}`, 0.42, { color: '#ffffff', glow: 1 }); m.position.set(e.at[0], e.y + 2.6, e.at[1]); scene.add(m); e.sign = m; }
  function open(x, z, y = null) { // the nearest spot to (x, z) where you can stand
    for (let r = 0; r < 40; r += 0.7) for (let k = 0; k < (r ? 12 : 1); k++) { const px = x + Math.cos(k * Math.PI / 6) * r, pz = z + Math.sin(k * Math.PI / 6) * r; const h = y === null ? terrainAt(px, pz) : y, g = player.groundAt(px, pz, h + 0.4); if (g !== null && Math.abs(g - h) < 1.5 && player.free(px, pz, g)) return [px, pz, g]; } return [x, z, terrainAt(x, z)]; }
  const from = exits.find(e => e.ref === CONFIG.start.exit) || { p: [0, 0], at: [0, 0], y: terrainAt(0, 0) }, first = open(...from.at, from.y);
  function facing() { if (CONFIG.start.facing !== null) return -CONFIG.start.facing * Math.PI / 180; let best = [0, -1]; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; let d = 0; for (; d < 40; d += 1) { const x = first[0] - Math.sin(a) * d, z = first[1] - Math.cos(a) * d, g = player.groundAt(x, z, first[2] + 1); if (g === null || Math.abs(g - first[2]) > 1.6 || !player.free(x, z, g) || (d >= 1 && ways.shafts.some(s => s.doors.some(q => Math.hypot(q.at[0] - x, q.at[1] - z) < 1.3)))) break; } if (d > best[1]) best = [a, d]; } return best[0]; }
  const ahead = facing(); player.place(first[0], first[1], first[2], ahead); // step out of the lift: a few metres on, so its door is not in your back
  for (let d = 0.5; d <= 6; d += 0.5) { const x = first[0] - Math.sin(ahead) * d, z = first[1] - Math.cos(ahead) * d, g = player.groundAt(x, z, player.pos.y + 0.2); if (g === null || Math.abs(g - player.pos.y) > 0.6 || !player.free(x, z, g)) break; player.place(x, z, g, ahead); }
  if (!practice) player.place(...FIX.START.at, FIX.START.y - zero, -FIX.START.facing * Math.PI / 180);

  // ---- the panels
  let state = 'title', panel = null; const lockable = !MOBILE && canvas.requestPointerLock;
  const lock = () => { if (lockable && !panel) try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch { /* the next click tries again */ } };
  const show = id => { if (panel) hide(false); panel = id; $(id).hidden = false; document.exitPointerLock?.(); player.state.frozen = true; ($(id).querySelector('textarea') || $(id).querySelector('button'))?.focus({ preventScroll: true }); };
  const hide = (back = true) => { if (!panel) return; $(panel).hidden = true; if (panel === 'p-report') mark(null); panel = null; player.state.frozen = state !== 'play'; if (back && state === 'play') { document.activeElement?.blur(); lock(); } };
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => hide(); for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => openers[b.dataset.open]();
  for (const p of document.querySelectorAll('.panel')) p.addEventListener('pointerdown', e => { if (e.target === p) hide(); });
  const toast = t => { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); setTimeout(() => e.remove(), 4200); while ($('toasts').children.length > 2) $('toasts').firstChild.remove(); };
  const fade = f => { $('fade').classList.add('on'); setTimeout(() => { f(); setTimeout(() => $('fade').classList.remove('on'), 60); }, 260); };
  const map = createMap({ data, field, ground, ways, buildings, exits, player, travel: (x, z) => { const p = open(x, z); hide(); fade(() => player.place(...p)); toast(map.nameAt(x, z) ? `Near ${map.nameAt(x, z)}` : 'Here you are'); } });

  // ---- lifts
  let lift = null; const liftHere = () => { for (const s of ways.shafts) for (let i = 0; i < s.doors.length; i++) { const d = s.doors[i]; if (Math.abs(d.y - player.pos.y) < 1.2 && Math.hypot(d.at[0] - player.pos.x, d.at[1] - player.pos.z) < 2.1) return { s, i }; } return null; };
  function openLift() { if (!lift) return; const { s, i } = lift, names = s.names || FIX.LIFTS[ways.shafts.indexOf(s)] || [], box = $('stops'); box.replaceChildren(); [...s.doors.keys()].reverse().forEach(k => { const b = document.createElement('button'), d = Math.round(s.doors[k].y - s.doors[i].y); b.textContent = names[k] || nameNear(s.doors[k]) || `Level ${k + 1}`; const n = document.createElement('small'); n.textContent = k === i ? 'You are here' : `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} m`; b.append(n); b.disabled = k === i; b.onclick = () => { hide(); fade(() => { const q = s.doors[k], v = [q.x - q.at[0], q.z - q.at[1]], l = Math.hypot(...v), p = open(q.x, q.z, q.y); player.place(...p, l > 0.2 ? Math.atan2(-v[0], -v[1]) : null); }); }; box.append(b); }); show('p-lift'); }
  const nameNear = d => ways.grid.at(d.x, d.z).find(P => P.seg.n && Math.abs(P.a[1] - d.y) < 1.5)?.seg.n;

  // ---- reports
  let target = null; const box = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffb400', depthTest: false })); box.layers.set(2); box.renderOrder = 9; box.visible = false; box.frustumCulled = false; scene.add(box);
  function mark(t) { box.visible = !!t; if (!t) return; const P = []; if (t.rec) for (const r of t.rec.rings) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; P.push(p[0], t.rec.top + 1, p[1], q[0], t.rec.top + 1, q[1], p[0], t.rec.base, p[1], p[0], t.rec.top + 1, p[1]); }); else for (const [a, b] of [[1, 0], [0, 1]]) P.push(t.x - a * 0.6, t.y + 0.1, t.z - b * 0.6, t.x + a * 0.6, t.y + 0.1, t.z + b * 0.6); box.geometry.dispose(); box.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); }
  function openReport() { const dir = camera.getWorldDirection(new THREE.Vector3()); target = report.pick({ camera, player, buildings, ways, terrainAt, field, dir }) || { type: 'ground', id: 'ground', name: 'Where I am standing', x: player.pos.x, y: player.pos.y, z: player.pos.z }; mark(target); const i = report.describe(target, player, field, data.center, data.bbox || [0, 0, 0, 0]); $('r-name').textContent = target.name; $('r-id').textContent = `${target.id} · ${i.where}`; $('r-what').value = ''; $('r-send').textContent = report.formReady() ? 'Open the form' : 'Save and copy'; $('r-note').textContent = report.formReady() ? 'Opens a form with this filled in. Press Submit there to send it.' : 'Reports are kept in this browser and copied, ready to paste.'; count(); show('p-report'); }
  const count = () => { const n = report.all().length; $('r-all').hidden = !n; $('r-all').textContent = `Download my reports (${n})`; };
  $('r-send').onclick = async () => { const what = $('r-what').value.trim(); if (!what) { $('r-what').focus(); $('r-note').textContent = 'Write a few words about what is wrong first.'; return; } const r = { ...report.describe(target, player, field, data.center, data.bbox || [0, 0, 0, 0]), what }; report.save(r); hide(false); player.state.frozen = false; if (report.formReady()) { window.open(report.formUrl(r), '_blank', 'noopener'); toast('Press Submit in the form to send it'); } else { let ok = true; try { await navigator.clipboard.writeText(report.asText(r)); } catch { ok = false; } toast(ok ? 'Saved and copied' : 'Saved in this browser'); } };
  $('r-all').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(report.all(), null, 1)], { type: 'application/json' })); a.download = 'campus-reports.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

  // ---- settings
  const opt = (id, val, f) => { const e = $(id); if (e.type === 'checkbox') e.checked = val; else e.value = val; e.oninput = () => { f(e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value); keep(); }; };
  opt('s-quality', settings.quality, v => { settings.quality = v; preset = v === 'auto' ? (MOBILE ? 'medium' : 'high') : v; scale = 1; env.setShadowSize(quality().shadow); resize(); });
  opt('s-sens', settings.sensitivity, v => { settings.sensitivity = v; }); opt('s-invert', settings.invertY, v => { settings.invertY = v; }); opt('s-weather', env.state.weather, v => { settings.weather = env.state.weather = v; }); opt('s-hour', settings.hour, v => { settings.hour = env.state.hour = v; }); opt('s-flow', settings.flow, v => { settings.flow = v; env.state.speed = v ? 1 / 60 : 0; });
  // ---- doors, the way to places, guided walks
  const doors = buildEntrances({ buildings, ways, doors: data.doors, terrainAt, box: practice ? [-1e4, -1e4, 1e4, 1e4] : [-440, -290, 270, 130], skip: new Set(Object.keys(MARKS)) }); scene.add(doors.group);
  const router = createRouter(ways, zero), home = { x: player.pos.x, y: player.pos.y, z: player.pos.z };
  const guide = createGuide({ scene, router, ways, buildings, player, exits, zero, toast, hide: () => { if (panel) hide(); }, liftNames: s => s.names || FIX.LIFTS[ways.shafts.indexOf(s)] || [], travel: q => { const R = router.find(home, q.b ? { rec: buildings.records.find(b => b.id === q.b) } : { x: q.at[0], z: q.at[1], y: q.at[2] === undefined ? undefined : q.at[2] - zero }); if (R) { const e = R.path.at(-1).p; player.place(e[0], e[2], e[1]); } } });
  const seeReal = () => { const { x, y, z } = player.pos; let best = null; for (const b of buildings.records) { if (!b.name || b.small) continue; const d = Math.hypot(Math.max(b.box[0] - x, 0, x - b.box[2]), Math.max(b.box[1] - z, 0, z - b.box[3])); if (d < 14 && (!best || d < best.d)) best = { d, id: b.id }; } document.exitPointerLock?.(); const link = document.createElement('a'); link.href = realView(x, z, best?.id); link.target = '_blank'; link.rel = 'noopener'; document.body.append(link); link.click(); link.remove(); }; $('t-real').onclick = seeReal;
  const openers = { guide: () => show('p-guide'), map: () => { show('p-map'); map.open(); }, settings: () => { $('s-hour').value = env.state.hour; show('p-settings'); }, credits: () => show('p-credits'), report: openReport };
  const use = () => { if (lift) openLift(); };

  // ---- keys, mouse, touch
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '') && e.code !== 'Escape') return; if (e.code === 'Escape' && panel) return hide(); if (state !== 'play' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (panel) { if (e.code === 'KeyM' && panel === 'p-map') hide(); return; } const k = { KeyV: seeReal, KeyG: openers.guide, KeyN: guide.next, KeyX: guide.stop, KeyM: openers.map, KeyR: openers.report, KeyE: use, KeyO: openers.settings, KeyC: openers.credits, KeyT: () => { env.state.hour = Math.floor(env.state.hour + 2) % 24; toast(`${env.state.hour}:00`); }, KeyK: () => { const l = Object.keys(WEATHER); settings.weather = env.state.weather = l[(l.indexOf(env.state.weather) + 1) % l.length]; $('s-weather').value = settings.weather; keep(); toast({ hazy: 'Hazy', clear: 'Clear', overcast: 'Overcast', rain: 'Rain', storm: 'Typhoon signal' }[settings.weather]); } }[e.code]; if (k) { e.preventDefault(); k(); } });
  canvas.addEventListener('click', () => { if (state === 'play' && !panel) lock(); });
  if (!lockable || MOBILE) { let id = null, x = 0, y = 0; canvas.addEventListener('pointerdown', e => { if (id === null && state === 'play') { id = e.pointerId; x = e.clientX; y = e.clientY; canvas.setPointerCapture(id); } }); canvas.addEventListener('pointermove', e => { if (e.pointerId === id) { player.addLook((e.clientX - x) * 1.7, (e.clientY - y) * 1.7); x = e.clientX; y = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.pointerId === id) id = null; }); }
  if (MOBILE) { document.body.classList.add('touch'); const s = $('stick'), k = $('knob'); let id = null; const mv = e => { const b = s.getBoundingClientRect(), RR = b.width / 2; let dx = e.clientX - b.left - RR, dy = e.clientY - b.top - RR; const d = Math.hypot(dx, dy); player.input.run = d > RR * 1.25; if (d > RR) { dx *= RR / d; dy *= RR / d; } k.style.transform = `translate(${dx}px, ${dy}px)`; player.input.mx = dx / RR; player.input.mz = dy / RR; };
    s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); mv(e); e.preventDefault(); }); s.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, e => { if (e.pointerId === id) { id = null; player.input.mx = player.input.mz = 0; player.input.run = false; k.style.transform = ''; } }); $('t-jump').addEventListener('pointerdown', () => player.jump()); }
  $('prompt').onclick = use;
  $('play').onclick = () => { state = 'play'; $('title').classList.add('gone'); $('hud').hidden = false; player.state.frozen = false; lock(); };

  // ---- the loop
  function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(quality().dpr, Math.sqrt(quality().px / (w * h))) * scale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 74 : 58; camera.updateProjectionMatrix(); } addEventListener('resize', () => { resize(); if (panel === 'p-map') map.open(); }); resize();
  let last = performance.now(), slow = 0, frames = 0, tick = 0, fly = 0.6, placeWas = '';
  const near = () => { let best = null; const { x, y, z } = player.pos; for (let a = 0; a < 9; a++) { const px = x + (a % 3 - 1) * 11, pz = z + (Math.floor(a / 3) - 1) * 11; for (const b of buildings.grid.at(px, pz)) { if (!b.name || y > b.top || y < b.foot - 4) continue; let d = inside(b.rings, x, z) ? 0 : Infinity; if (d) { const r = b.rings[0]; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], ex = q[0] - p[0], ez = q[1] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(p[0] + ex * t - x, p[1] + ez * t - z)); } } if (d < 14 && (!best || d < best[1])) best = [b.name, d]; } } return best?.[0] || player.state.on?.seg.n || ''; };
  function hud() { const n = near(); if (n !== placeWas) { placeWas = n; $('place').textContent = n; $('place').classList.toggle('on', !!n); } lift = liftHere(); $('prompt').hidden = !lift || !!panel; map.drawMini(); }
  function frame(dt) {
    if (state === 'title') { fly += dt * 0.03; const c = from.p, r = 105, y = from.y; camera.position.set(c[0] + Math.sin(fly) * r, 0, c[1] + Math.cos(fly) * r); camera.position.y = Math.max(terrainAt(camera.position.x, camera.position.z) + 30, y + 42); camera.lookAt(c[0], y + 6, c[1]); player.char.pose({ mode: 'walk', phase: 0, speed: 0, t: fly * 30 }, dt); player.rig.position.copy(player.pos); player.rig.rotation.y = player.yaw; }
    else player.update(dt);
    env.update(dt, camera.position); trees.update(camera.position, quality().far); signs.update(camera.position); for (const e of exits) e.sign.rotation.y = Math.atan2(camera.position.x - e.at[0], camera.position.z - e.at[1]);
    env.renderShadow(scene, state === 'title' ? new THREE.Vector3(from.p[0], from.y, from.p[1]) : player.pos); renderer.render(scene, camera);
    if (state === 'play') guide.update(dt); if (state === 'play' && ++tick % 3 === 0) hud();
  }
  function loop(now) { requestAnimationFrame(loop); if (window.toolkit?.hold) return; const ms = now - last; last = now; frame(Math.min(0.05, ms / 1000));
    if (settings.quality === 'auto' && ms < 250) { slow += ms; if (++frames === 45) { const a = slow / 45, goal = MOBILE ? 30 : 17.5; slow = frames = 0; const was = scale; if (a > goal * 1.12) scale = Math.max(0.55, scale * 0.9); else if (a < goal * 0.75) scale = Math.min(1, scale * 1.06); if (was === 0.55 && a > goal * 1.25 && preset !== 'low') { preset = preset === 'high' ? 'medium' : 'low'; scale = 1; env.setShadowSize(quality().shadow); } if (scale !== was) resize(); } } }
  window.toolkit = { guide, router, doors, scene, camera, renderer, player, ways, buildings, env, world, exits, trees, frame, get state() { return state; }, near, hold: Q.has('hold'), go: (x, z, y = null, yaw = null) => player.place(...open(x, z, y), yaw), zero, info: { practice, buildings: buildings.records.length, pieces: ways.pieces.length, lifts: ways.shafts.length, trees: trees.stats.trees } };
  await bar(0.95, 'Nearly there'); frame(0.016); await bar(1, practice ? 'Practice hill ready' : 'Ready'); $('play').hidden = false; $('play').focus({ preventScroll: true }); $('loading').classList.add('done'); requestAnimationFrame(loop); if (Q.has('play')) $('play').click();
}
start().catch(e => { console.error(e); fail(`Something went wrong while loading: ${e.message}`); });
