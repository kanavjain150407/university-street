// guide.js: "Take me there" and the guided walks: arrows on the floor, and what to do next.
import * as THREE from 'three';
import { WALKS } from './walks.js';
import { NOT_HKU } from './overrides.js';
const $ = id => document.getElementById(id), GAP = 3, SHOW = 26;
export function createGuide({ scene, router, ways, buildings, player, exits, zero, toast, hide, travel, liftNames }) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([[-0.42, 0.35], [0, -0.45], [0, -0.1], [0.42, 0.35], [0, -0.1], [0, -0.45]].flatMap(([x, z]) => [x, 0, z]), 3));
  const mat = new THREE.MeshBasicMaterial({ color: '#ffd21a', side: THREE.DoubleSide, transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -4 }), arrows = new THREE.InstancedMesh(g, mat, SHOW); arrows.frustumCulled = false; arrows.visible = false; arrows.layers.set(1); arrows.renderOrder = 4; scene.add(arrows);
  const recs = new Map(buildings.records.map(b => [b.id, b])), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(1.7, 1, 2.1);
  const goalOf = s => s.b ? { rec: recs.get(s.b) } : { x: s.at[0], z: s.at[1], y: s.at[2] === undefined ? undefined : s.at[2] - zero };
  const inBuilding = q => q.P?.host ? recs.get(q.P.host)?.name : null, nameLift = (s, y) => { const i = s.doors.reduce((b, d, k) => Math.abs(d.y - y) < Math.abs(s.doors[b].y - y) ? k : b, 0); return liftNames(s)[i]; };
  let now = null, t = 0;
  function leg() { const s = now.stops[now.k], p = player.pos, R = router.find({ x: p.x, y: p.y, z: p.z }, goalOf(s), now.stepFree); if (!R) { toast(now.stepFree ? `No step-free way to ${s.name} is known here` : `No way to ${s.name} is known here`); return stop(); } now.R = R; now.say = router.say(R, inBuilding, nameLift); now.at = 0; card(); }
  function card() {
    const s = now.stops[now.k], P = now.R.path, left = Math.max(0, now.R.len - P[now.at].s), next = now.say.find(q => q.i >= now.at), d = next ? P[next.i].s - P[now.at].s : left;
    $('g-name').textContent = s.name; $('g-step').textContent = now.done ? s.note || '' : next ? (d > 6 ? `In ${Math.round(d / 5) * 5} m: ${next.text[0].toLowerCase()}${next.text.slice(1)}` : next.text) : 'Follow the arrows to the end';
    $('g-left').textContent = now.done ? '' : `${Math.round(left / 5) * 5} m, about ${Math.max(1, Math.round(left / 75))} min`; $('g-count').textContent = now.stops.length > 1 ? `Stop ${now.k + 1} of ${now.stops.length}` : ''; $('g-next').hidden = !now.done || now.k === now.stops.length - 1; $('g-end').lastElementChild.textContent = now.done && now.k === now.stops.length - 1 ? 'Finish' : 'End'; $('guide').hidden = false;
  }
  function draw() { // arrows from just ahead of you, evenly spaced along the path
    const P = now.R.path; let n = 0, s = Math.ceil((P[now.at].s + 1) / GAP) * GAP; for (let i = now.at + 1; i < P.length && n < SHOW; i++) { const a = P[i - 1], b = P[i]; if (b.k === 'lift') break; const L = b.s - a.s; if (L < 0.01) continue; const slope = Math.atan2(b.p[1] - a.p[1], L), y = b.k === 'steps' || b.k === 'escalator' ? 0.16 : 0.07;
      for (; s <= b.s && n < SHOW; s += GAP) { const f = (s - a.s) / L; Q.setFromAxisAngle(UP, Math.atan2(-(b.p[0] - a.p[0]), -(b.p[2] - a.p[2]))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), slope)); M.compose(new THREE.Vector3(a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f + y, a.p[2] + (b.p[2] - a.p[2]) * f), Q, V); arrows.setMatrixAt(n++, M); } }
    arrows.count = n; arrows.instanceMatrix.needsUpdate = true; arrows.visible = n > 0 && !now.done;
  }
  function start(w) { now = { ...w, k: 0, done: false }; if (now.jump) { travel(now.stops[0]); now.done = true; now.R = { path: [{ p: player.pos.toArray(), s: 0 }], len: 0 }; now.say = []; now.at = 0; card(); draw(); } else { leg(); if (now) face(); } if (now) draw(); hide(); }
  function face() { const P = now.R.path, q = P[Math.min(P.length - 1, 4)].p, x = q[0] - player.pos.x, z = q[2] - player.pos.z; if (Math.hypot(x, z) > 0.5) { player.state.yaw = player.state.camYaw = Math.atan2(-x, -z); player.state.camPitch = -0.28; } } // look the way you are going
  function stop() { now = null; arrows.visible = false; $('guide').hidden = true; }
  function update(dt) {
    if (!now || now.done || (t += dt) < 0.2) return; t = 0; const P = now.R.path, p = player.pos; let best = Infinity, at = now.at;
    for (let i = Math.max(0, now.at - 6); i < P.length && P[i].s < P[now.at].s + 30; i++) { const d = Math.hypot(P[i].p[0] - p.x, P[i].p[2] - p.z) + 2 * Math.abs(P[i].p[1] - p.y); if (d < best) { best = d; at = i; } }
    if (best > 14) return leg(); if (at > now.at || best < 4) now.at = at; if (now.R.len - P[now.at].s < 3 && now.at > P.length - 5) { now.done = true; toast(now.stops[now.k].name); } card(); draw();
  }
  const next = () => { if (!now || !now.done || now.k === now.stops.length - 1) return; now.k++; now.done = false; leg(); if (now) { face(); draw(); } };
  $('g-end').onclick = stop; $('g-next').onclick = next;
  // the panel
  const list = $('g-to'), names = [...new Map(buildings.records.filter(b => b.name && !NOT_HKU.test(b.name) && b.box[0] > -440 && b.box[2] < 270 && b.box[1] > -290 && b.box[3] < 130).sort((a, b) => a.name.localeCompare(b.name)).map(b => [b.name, b])).values()];
  for (const b of names) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; list.append(o); } exits.forEach((e, i) => { if (Math.hypot(...e.p) > 460) return; const o = document.createElement('option'); o.value = `exit ${i}`; o.textContent = `MTR exit ${e.ref}`; list.append(o); });
  if (recs.has('w182023175')) list.value = 'w182023175';
  $('g-go').onclick = () => { const v = list.value, e = v.startsWith('exit ') ? exits[+v.slice(5)] : null, s = e ? { at: [...e.p], name: `MTR exit ${e.ref}` } : { b: v, name: recs.get(v).name }; start({ stops: [s], stepFree: $('g-free').checked }); };
  for (const w of WALKS) { if (w.stops.some(s => s.b && !recs.has(s.b))) continue; const d = document.createElement('div'); d.className = 'walk'; const h = document.createElement('b'), p = document.createElement('p'), a = document.createElement('a'), b = document.createElement('button'); h.textContent = w.name; p.className = 'fine'; p.textContent = w.stops.map(s => s.name).join(' → '); a.href = w.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = w.by; a.className = 'fine'; b.className = 'btn'; b.textContent = 'Start'; b.setAttribute('aria-label', `Start: ${w.name}`); b.onclick = () => start({ ...w, jump: true }); d.append(h, p, a, b); $('g-walks').append(d); }
  return { start, stop, next, update, get now() { return now; }, WALKS };
}
