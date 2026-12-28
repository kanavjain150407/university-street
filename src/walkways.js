// walkways.js: everything you walk on that is not the hillside itself. HKU is stacked: Upper and Lower University Street lie
// above each other, footbridges land on fifth floors, and paths run through buildings. One ground height per spot cannot hold
// that, so every surveyed walkway (data/hku.landsd.json, "net") becomes a strip of floor at its own height.
//
// Each line is cut into pieces of about 2 m. A piece is one of:
//   ground  on the hillside: nothing is drawn, the terrain carries it      cut     a trench: the ground above it is removed
//   deck    above the ground: a slab with railings                          tunnel  well below the ground: a tube
//   room    inside a building: floor, walls and ceiling
// Where the hillside would stick up through a floor, the ground there is taken away (open).
// Railings and walls are left out wherever another walkway joins, so junctions stay open by themselves.
import { BRICK } from './overrides.js';
import * as THREE from 'three';
import { Grid, inside, hash } from './geom.js';
import { palette, solidMaterial, tone } from './look.js';

const WIDTH = { walk: 3, bridge: 3.6, subway: 3.4, steps: 2.6, ramp: 2.2, escalator: 1.5 }, HEAD = 3, CHUNK = 160;
export const STEP = 0.65;

export function buildWalkways(net, terrainAt, buildingsAt, tune = {}, extraLifts = [], street = null) {
  const pieces = [], grid = new Grid(8), lifts = [];
  // The survey draws stairs from centre line to centre line. Real ones begin at the edge of the floor they leave: give each end a
  // short landing as wide as that floor, or the first treads lie buried in it.
  const STAIR = new Set(['steps', 'escalator']), flat = new Grid(8), landings = [], wide = s => (tune[s.n]?.width || WIDTH[s.k] || 3) / 2;
  for (const s of net) if (!STAIR.has(s.k) && s.k !== 'lift') for (let i = 3; i < s.p.length; i += 3) { const f = { s, a: s.p.slice(i - 3, i), b: s.p.slice(i, i + 3) }; flat.add(f, Math.min(f.a[0], f.b[0]) - 1, Math.min(f.a[2], f.b[2]) - 1, Math.max(f.a[0], f.b[0]) + 1, Math.max(f.a[2], f.b[2]) + 1); }
  net = net.map(s => {
    if (!STAIR.has(s.k)) return s; const P = []; for (let i = 0; i < s.p.length; i += 3) P.push(s.p.slice(i, i + 3));
    for (const end of [0, 1]) {
      if (end) P.reverse(); const [e, q] = P, dx = q[0] - e[0], dz = q[2] - e[2], L = Math.hypot(dx, dz), rise = Math.abs(q[1] - e[1]); let trim = 0;
      if (L > 0.5 && rise > 0.3) for (const f of flat.at(e[0], e[2])) { const fx = f.b[0] - f.a[0], fz = f.b[2] - f.a[2], l = Math.hypot(fx, fz) || 1, t = Math.min(1, Math.max(0, ((e[0] - f.a[0]) * fx + (e[2] - f.a[2]) * fz) / l / l)); if (Math.hypot(f.a[0] + fx * t - e[0], f.a[2] + fz * t - e[2]) > 0.8 || Math.abs(f.a[1] + (f.b[1] - f.a[1]) * t - e[1]) > 0.6) continue; const sin = Math.abs(fx * dz - fz * dx) / l / L; trim = Math.max(trim, sin > 0.35 ? wide(f.s) / sin : wide(f.s) * 0.6); }
      trim = Math.min(trim, L * 0.4, Math.max(0, L - rise / 1.15)); if (trim > 0.15) { const m = [e[0] + dx * trim / L, e[1], e[2] + dz * trim / L]; landings.push({ k: 'walk', n: s.n, in: s.in, cov: s.cov, w: WIDTH[s.k], p: [...e, ...m] }); P[0] = m; }
      if (end) P.reverse();
    }
    return { ...s, p: P.flat() };
  }).concat(landings);
  // the pieces that lie along University Street, which is wider and has its own builder (landmarks/street.js)
  const off = (x, z) => Math.min(...street.line.slice(1).map((b, i) => { const a = street.line[i], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); return Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z); }));
  const along = (m, P) => Math.abs(m[1] - street.y) < 0.8 && off(P.a[0], P.a[2]) < 0.9 && off(P.b[0], P.b[2]) < 0.9;
  // ---- cut into pieces
  net.forEach((s, id) => {
    const pts = []; for (let i = 0; i < s.p.length; i += 3) pts.push([s.p[i], s.p[i + 1], s.p[i + 2]]);
    if (s.k === 'lift') { lifts.push(pts); return; }
    const own = tune[s.n] || {}, w = own.width || s.w || (WIDTH[s.k] || 3) + (s.in && s.k === 'walk' ? 0.2 : 0), lift = (hash(id) - 0.5) * 0.03; // a hair apart, so floors that overlap do not flicker
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.05) continue;
      const n = Math.max(1, Math.round(L / 2)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + lift, a[2] + (b[2] - a[2]) * t];
      for (let k = 0; k < n; k++) {
        const p = at(k / n), q = at((k + 1) / n), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], g = terrainAt(m[0], m[2]), d = m[1] - g;
        const host = buildingsAt(m[0], m[2], m[1]);
        const kind = host ? 'room' : s.in && d < -2 ? 'tunnel' : d < -HEAD - 0.4 && s.k !== 'walk' ? 'tunnel' : d < (s.k === 'walk' ? -1 : -0.45) ? 'cut' : d > 0.45 || s.k === 'steps' || s.k === 'escalator' ? 'deck' : 'ground';
        const P = { id, seg: s, k: s.k, a: p, b: q, dx: (q[0] - p[0]) * n / L, dz: (q[2] - p[2]) * n / L, L: L / n, hw: w / 2, kind, host, open: kind === 'cut' || (kind !== 'ground' && kind !== 'deck' && d < 0.12 && d > -HEAD - 0.4), cov: !!s.cov, dir: s.dir || (s.k === 'escalator' ? 1 : 0) };
        if (street && (s.k === 'walk' || s.k === 'bridge') && along(m, P)) { P.street = true; P.hw = street.half; }
        if (s.bare) P.bare = true; pieces.push(P); grid.add(P, Math.min(p[0], q[0]) - w, Math.min(p[2], q[2]) - w, Math.max(p[0], q[0]) + w, Math.max(p[2], q[2]) + w);
      }
    }
  });
  // height of a piece at a spot, or null when the spot is not on it. pad widens (+) or narrows (-) it
  const on = (P, x, z, pad = 0) => {
    const rx = x - P.a[0], rz = z - P.a[2], s = rx * P.dx + rz * P.dz, t = Math.abs(rx * P.dz - rz * P.dx), end = P.hw * 0.6 + pad;
    if (t > P.hw + pad || s < -end || s > P.L + end) return null;
    return P.a[1] + (P.b[1] - P.a[1]) * Math.min(1, Math.max(0, s / P.L));
  };
  // ---- the questions the player, the camera and the builders ask
  const holeAt = (x, z) => grid.at(x, z).some(P => P.open && on(P, x, z) !== null);
  const pathAt = (x, z) => grid.at(x, z).some(P => P.kind === 'ground' && on(P, x, z, -0.2) !== null);
  // the highest floor at (x, z) you can stand on when your feet are at y, or null. `found` receives the piece
  const found = { piece: null };
  function floorAt(x, z, y) {
    let best = null; found.piece = null;
    for (const P of grid.at(x, z)) { if (P.kind === 'ground') continue; const h = on(P, x, z); if (h !== null && h <= y + (Math.abs(P.b[1] - P.a[1]) > P.L * 0.9 ? 1.4 : STEP) && (best === null || h > best)) { best = h; found.piece = P; } }
    return best;
  }
  // is (x, y, z) in the free space of a walkway? (y: feet)
  const corridor = (x, z, y, pad = -0.28, up = 1.3) => grid.at(x, z).some(P => { const h = on(P, x, z, pad); return h !== null && y > h - (P.kind === 'ground' ? 2.2 : Math.abs(P.b[1] - P.a[1]) > P.L * 0.9 ? 1.6 : 0.8) && y < h + (P.kind === 'ground' ? Math.max(up, 2.2) : up); });
  const joins = (P, x, z, y) => grid.at(x, z).some(Q => { if (Q === P) return false; const h = on(Q, x, z, -0.05); return h !== null && Math.abs(h - y) < 0.75; });

  // ---- lifts: shafts standing on the same spot become one lift with several stops
  const shafts = [];
  for (const l of lifts) { const x = l[0][0], z = l[0][2]; let s = shafts.find(q => Math.hypot(q.x - x, q.z - z) < 2.2); if (!s) shafts.push(s = { x, z, stops: [] }); for (const p of [l[0], l[l.length - 1]]) if (!s.stops.some(h => Math.abs(h - p[1]) < 1.2)) s.stops.push(p[1]); }
  for (const s of shafts) { s.stops.sort((a, b) => a - b); s.doors = s.stops.map(y => { let best = null; // you step out onto the nearest floor at that level
      for (const P of pieces) { if (Math.abs((P.a[1] + P.b[1]) / 2 - y) > 1.6) continue; const t = Math.min(1, Math.max(0, ((s.x - P.a[0]) * P.dx + (s.z - P.a[2]) * P.dz) / P.L)), x = P.a[0] + (P.b[0] - P.a[0]) * t, z = P.a[2] + (P.b[2] - P.a[2]) * t, d = Math.hypot(x - s.x, z - s.z); if (!best || d < best.d) best = { d, x, z, y: P.a[1] + (P.b[1] - P.a[1]) * t, reach: P.street ? P.hw + 0.6 : 1.2 }; }
      return best && best.d < 9 ? best : { d: 0, x: s.x, z: s.z, y }; }); }

  for (const l of extraLifts) { const s = { x: l.at[0], z: l.at[1], stops: l.stops, names: l.names }; s.doors = l.stops.map(y => { let best = null; for (const P of pieces) { const h = (P.a[1] + P.b[1]) / 2; if (Math.abs(h - y) > 1.6) continue; const d = Math.hypot(P.a[0] - s.x, P.a[2] - s.z); if (!best || d < best.d) best = { d, x: P.a[0], z: P.a[2], y: P.a[1], reach: P.street ? P.hw + 0.6 : 1.2 }; } return best; }).filter(Boolean); shafts.push(s); }

  // ---- meshes
  const chunks = new Map(), mat = solidMaterial({ paved: true }), group = new THREE.Group();
  const out = (x, z) => { const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = { P: [], N: [], C: [], G: [] }); return c; };
  const quad = (c, a, b, d, e, n, hex, k = 1, glow = 0) => { // a b d e round the face; wound to agree with n
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], s = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2], t = tone(hex);
    for (const p of s >= 0 ? [a, b, d, a, d, e] : [a, d, b, a, e, d]) { c.P.push(...p); c.N.push(...n); c.C.push(t.r * k, t.g * k, t.b * k); c.G.push(glow); }
  };
  const box = (c, x, z, dx, dz, hl, hw, y0, y1, hex, glow = 0) => { // upright box round (x, z), long side along (dx, dz)
    const q = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => [x + dx * s - dz * t, z + dz * s + dx * t]), nn = [[dz, 0, -dx], [dx, 0, dz], [-dz, 0, dx], [-dx, 0, -dz]];
    for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4]; quad(c, [p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], y1, r[1]], [p[0], y1, p[1]], nn[i], hex, 1, glow); }
    quad(c, ...q.map(p => [p[0], y1, p[1]]), [0, 1, 0], hex, 1.05, glow); quad(c, ...q.map(p => [p[0], y0, p[1]]), [0, -1, 0], hex, 0.8, glow);
  };
  pieces.forEach((P, idx) => {
    if (P.kind === 'ground' || P.street) return;
    if (street && (P.k === 'walk' || P.k === 'bridge') && P.kind !== 'tunnel' && Math.abs(P.a[1] - street.y) < 0.6 && Math.abs(P.b[1] - street.y) < 0.6 && off(P.a[0], P.a[2]) < street.half + 0.3 && off(P.b[0], P.b[2]) < street.half + 0.3) return;
    const { a, b, dx, dz, hw, L } = P, sx = -dz, sz = dx, c = out(a[0], a[2]), slope = [-(b[1] - a[1]) / L * dx, 1, -(b[1] - a[1]) / L * dz], sl = Math.hypot(...slope), up = slope.map(v => v / sl);
    const A = (t, s, y = 0) => [a[0] + (b[0] - a[0]) * t + sx * s, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t + sz * s];
    const brick = P.k !== 'steps' && P.k !== 'escalator' && street && BRICK.walks.some(q => a[0] > q[0] && a[0] < q[2] && a[2] > q[1] && a[2] < q[3] && a[1] > q[4] - street.y0 && a[1] < q[5] - street.y0);
    const color = brick ? '#a9705a' : P.k === 'steps' ? palette.stair : P.k === 'escalator' ? palette.escalator : P.kind === 'room' ? palette.floor : palette.deck, rise = Math.abs(b[1] - a[1]);
    if ((P.k === 'steps' || P.k === 'escalator') && rise > 0.12) { // real treads
      const n = Math.max(1, Math.round(rise / 0.165)), dir = Math.sign(b[1] - a[1]);
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y = a[1] + (b[1] - a[1]) * (i + 0.5) / n, f = (t, s, h) => [a[0] + (b[0] - a[0]) * t + sx * s, h, a[2] + (b[2] - a[2]) * t + sz * s], r = rise / n;
        quad(c, f(t0, -hw, y), f(t1, -hw, y), f(t1, hw, y), f(t0, hw, y), [0, 1, 0], color, i % 2 ? 1 : 0.97); const e = dir > 0 ? t0 : t1; quad(c, f(e, -hw, y - r), f(e, hw, y - r), f(e, hw, y), f(e, -hw, y), [-dx * dir, 0, -dz * dir], color, 0.8); }
    } else quad(c, A(0, -hw), A(1, -hw), A(1, hw), A(0, hw), up, color, 1, P.kind === 'room' || P.kind === 'tunnel' ? (brick ? -12 : -13) : brick ? -2 : -3);
    // round off the ends, so bends have no gaps
    if (P.k !== 'steps' && P.k !== 'escalator') for (const [p, d] of [[a, -1], [b, 1]]) { const y = p[1] - 0.006, R = []; for (let i = 0; i <= 4; i++) { const w = -Math.PI / 2 + i * Math.PI / 4; R.push([p[0] + dx * d * Math.cos(w) * hw * 0.6 + sx * Math.sin(w) * hw, y, p[2] + dz * d * Math.cos(w) * hw * 0.6 + sz * Math.sin(w) * hw]); } for (let i = 1; i < 4; i++) quad(c, R[0], R[i], R[i + 1], R[i + 1], [0, 1, 0], color, 1, P.kind === 'room' || P.kind === 'tunnel' ? (brick ? -12 : -13) : brick ? -2 : -3); }
    if (P.kind !== 'cut') { quad(c, A(0, -hw, -0.35), A(1, -hw, -0.35), A(1, hw, -0.35), A(0, hw, -0.35), [0, -1, 0], palette.soffit); for (const s of [-1, 1]) quad(c, A(0, s * hw, -0.35), A(1, s * hw, -0.35), A(1, s * hw), A(0, s * hw), [sx * s, 0, sz * s], palette.soffit, 1.1); }
    const closed = P.kind === 'room' || P.kind === 'tunnel';
    for (const s of [-1, 1]) {
      const m = A(0.5, s * (hw + 0.25)); if (joins(P, m[0], m[2], m[1])) continue;
      const g = terrainAt(m[0], m[2]), n = [-sx * s, 0, -sz * s];
      if (closed) quad(c, A(0, s * hw), A(1, s * hw), A(1, s * hw, HEAD), A(0, s * hw, HEAD), n, palette.inner, 1, 3), quad(c, A(0, s * (hw - 0.02), 0), A(1, s * (hw - 0.02), 0), A(1, s * (hw - 0.02), 0.12), A(0, s * (hw - 0.02), 0.12), n, palette.soffit, 0.7, 3);
      else if (P.kind === 'cut') { const y0 = a[1] - 0.1, h = t => { const q = A(t, s * hw); return [q[0], Math.max(terrainAt(q[0], q[2]) + 0.35, q[1]), q[2]]; }; const p = A(0, s * hw), q = A(1, s * hw); quad(c, [p[0], y0, p[2]], [q[0], Math.min(y0, b[1] - 0.1), q[2]], h(1), h(0), n, palette.retain); quad(c, h(0), h(1), ...[1, 0].map(t => { const e = h(t); return [e[0] + sx * s * 0.25, e[1], e[2] + sz * s * 0.25]; }), [0, 1, 0], palette.retain, 1.1); }
      else if (P.bare) { /* its balustrade is drawn elsewhere */ }
      else if (m[1] - g > 0.5 || P.k === 'steps' || P.k === 'escalator') { // a railing: top rail, mid rail, posts; escalators get solid sides
        const t = s * (hw - 0.06), solid = P.k === 'escalator';
        const bar = (y0, y1, w) => { for (const e of [-1, 1]) quad(c, A(0, t + e * w, y0), A(1, t + e * w, y0), A(1, t + e * w, y1), A(0, t + e * w, y1), [sx * e, 0, sz * e], palette.rail); quad(c, A(0, t - w, y1), A(1, t - w, y1), A(1, t + w, y1), A(0, t + w, y1), [0, 1, 0], palette.rail, 1.2); };
        if (solid) bar(0, 0.95, 0.05); else { bar(1.02, 1.1, 0.035); for (const h of [0.2, 0.4, 0.6, 0.8]) bar(h, h + 0.025, 0.01); const p = A(0, t); box(c, p[0], p[2], dx, dz, 0.025, 0.025, p[1], p[1] + 1.05, palette.rail); }
      }
    }
    if (closed) { quad(c, A(0, -hw, HEAD), A(1, -hw, HEAD), A(1, hw, HEAD), A(0, hw, HEAD), [0, -1, 0], palette.ceiling, 1, 3); if (idx % 2) quad(c, A(0.2, -0.3, HEAD - 0.03), A(0.8, -0.3, HEAD - 0.03), A(0.8, 0.3, HEAD - 0.03), A(0.2, 0.3, HEAD - 0.03), [0, -1, 0], '#ffffff', 1, 4); }
    else if (P.cov && P.kind === 'deck' && P.k !== 'escalator') { // a roof over the walkway, on slim posts
      const y = HEAD + 0.15, clear = !grid.at((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).some(Q => { const h = on(Q, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2); return h !== null && h - a[1] > 1.5 && h - a[1] < y + 1; });
      if (clear) { quad(c, A(0, -hw - 0.3, y), A(1, -hw - 0.3, y), A(1, hw + 0.3, y), A(0, hw + 0.3, y), [0, -1, 0], palette.canopy, 0.9); quad(c, A(0, -hw - 0.3, y + 0.14), A(1, -hw - 0.3, y + 0.14), A(1, hw + 0.3, y + 0.14), A(0, hw + 0.3, y + 0.14), [0, 1, 0], palette.canopy);
        for (const s of [-1, 1]) { quad(c, A(0, s * (hw + 0.3), y), A(1, s * (hw + 0.3), y), A(1, s * (hw + 0.3), y + 0.14), A(0, s * (hw + 0.3), y + 0.14), [sx * s, 0, sz * s], palette.canopy, 1.1); if (idx % 3 === 0) { const p = A(0.5, s * (hw - 0.05)); if (!joins(P, p[0] + sx * s * 0.4, p[2] + sz * s * 0.4, p[1])) box(c, p[0], p[2], dx, dz, 0.07, 0.07, p[1], p[1] + y, palette.canopy); } } }
    }
    // a column under a high deck, now and then
    if (P.kind === 'deck' && P.k !== 'escalator' && idx % 6 === 0) { const m = A(0.5, 0), g = terrainAt(m[0], m[2]), below = floorAt(m[0], m[2], m[1] - 1.5); if (m[1] - g > 2.6 && below === null) box(c, m[0], m[2], dx, dz, 0.3, 0.3, g - 0.5, m[1] - 0.3, palette.soffit); }
  });
  // lift doors: a lit frame at every stop
  for (const s of shafts) if (s.stops.length > 1) s.doors.forEach(d => { const vx = s.x - d.x, vz = s.z - d.z, l = Math.hypot(vx, vz), f = l > 0.6 ? [vx / l, vz / l] : [1, 0], r = d.reach > 1.2 ? d.reach : Math.min(l, 1.2), x = d.x + f[0] * r, z = d.z + f[1] * r, c = out(x, z); d.at = [x, z]; if (d.reach > 1.2) { const o = 1.25; box(c, x + f[0] * o, z + f[1] * o, -f[1], f[0], 1.15, 1.15, d.y - 5, d.y + 3.4, palette.lift); box(c, x + f[0] * o, z + f[1] * o, -f[1], f[0], 1.25, 1.25, d.y + 3.4, d.y + 3.55, palette.canopy); }
    box(c, x, z, -f[1], f[0], 0.75, 0.09, d.y, d.y + 2.25, palette.lift); box(c, x - f[0] * 0.05, z - f[1] * 0.05, -f[1], f[0], 0.58, 0.1, d.y + 0.02, d.y + 2.05, '#c9d2d0'); box(c, x - f[0] * 0.07, z - f[1] * 0.07, -f[1], f[0], 0.3, 0.1, d.y + 2.1, d.y + 2.2, '#fff1c9', 1); });
  for (const c of chunks.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c.C, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(c.G, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = true; group.add(m); }
  // openings for the walls of a building: the pieces that touch its outline
  const openingsIn = rec => { const o = []; const [x0, z0, x1, z1] = rec.box; for (const P of pieces) { if (Math.max(P.a[0], P.b[0]) < x0 - 1 || Math.min(P.a[0], P.b[0]) > x1 + 1 || Math.max(P.a[2], P.b[2]) < z0 - 1 || Math.min(P.a[2], P.b[2]) > z1 + 1) continue; if (inside(rec.rings, P.a[0], P.a[2]) !== inside(rec.rings, P.b[0], P.b[2])) o.push({ a: [P.a[0], P.a[2]], b: [P.b[0], P.b[2]], ya: P.a[1], yb: P.b[1], hw: P.street ? P.hw + 1.15 : P.hw, head: P.street ? 4 : 0 }); } return o; };
  return { group, pieces, grid, on, floorAt, found, holeAt, pathAt, corridor, shafts: shafts.filter(s => s.stops.length > 1), openingsIn };
}
