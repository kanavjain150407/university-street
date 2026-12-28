// University Street (2013): the covered street that joins the campus from end to end. Its line and level are the Lands Department's
// survey (see STREET in overrides.js). The look was modelled by eye from the picture on HKU Estates' page about it: brick laid in
// herringbone, glass panels in the floor, steel columns, white louvres under a glass roof, and planters along both sides.
// Where it passes through a building it becomes a lit passage with glazed fronts.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { U } from '../look.js';

const BRICK = '#a9705a', EDGE = '#8d857b', STEEL = '#dcd8ca', DARK = '#4d565c', WHITE = '#efeade', TILE = '#9aa4a8', CAP = '#a9b1b5', SOIL = '#4a3a2c', GLASS = '#5f7d7a', WOOD = '#a06f49', INNER = '#e2ddd2', SLAB = '#8f8b83';
const PAVED = -2, PANE = -1, LIT = { glow: 3 }, OUT = 1.15; // planters stand on a ledge this wide beyond the walk
export const HEAD = 4.0, ROOF = 4.9;

export function buildStreet({ line, y, half }, ways, terrainAt, zero) {
  const group = new THREE.Group(), shrubs = [], solids = [], panes = [], wide = half + OUT, y0 = y - zero;
  const seg = line.slice(1).map((b, i) => { const a = line[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; });
  const turn = (p, q) => p && q ? Math.tan(Math.atan2(p.u[0] * q.u[1] - p.u[1] * q.u[0], p.u[0] * q.u[0] + p.u[1] * q.u[1]) / 2) : 0;
  const doors = ways.shafts.flatMap(q => q.doors).filter(d => d.at && Math.abs(d.y - y0) < 1), others = (x, z) => doors.some(d => Math.hypot(d.at[0] - x, d.at[1] - z) < 2) || ways.grid.at(x, z).some(P => { if (P.street) return false; const h = ways.on(P, x, z, 0.35); return h !== null && Math.abs(h - y0) < 1.1; });
  seg.forEach((S, i) => {
    const K = new Kit({ o: S.a, u: S.u, y: y0 }), m0 = turn(seg[i - 1], S), m1 = turn(S, seg[i + 1]), lo = t => t * m0, hi = t => S.L - t * m1;
    const world = (u, v) => { const p = K.at(u, v, 0); return [p[0], p[2]]; };
    const band = (t0, t1, h, n, col, k = 1, glow = 0) => K.face([[lo(t0), t0, h], [hi(t0), t0, h], [hi(t1), t1, h], [lo(t1), t1, h]], [0, 0, n], col, k, glow);
    const edge = (t, h0, h1, s, col, k = 1) => K.face([[lo(t), t, h0], [hi(t), t, h0], [hi(t), t, h1], [lo(t), t, h1]], [0, s], col, k);
    const floor = (a, b, g) => { const t = (t0, t1, col, h, glow) => K.face([[a(t0), t0, h], [b(t0), t0, h], [b(t1), t1, h], [a(t1), t1, h]], [0, 0, 1], col, 1, glow); t(-half + 0.35, half - 0.35, BRICK, 0.025, PAVED - g); t(1.55, 1.95, '#c9ba86', 0.032, g ? 3 : 0); for (const s of [-1, 1]) t(s * (half - 0.35), s * wide, EDGE, 0.03, g ? 3 : 0); };
    for (const s of [-1, 1]) { edge(s * wide, -0.5, 0.03, s, SLAB); } band(-wide, wide, -0.5, -1, SLAB);
    // where is it inside a building? walk along and split it there
    const inn = u => { const [x, z] = world(u, 0); return ways.grid.at(x, z).some(P => P.street && P.kind === 'room' && ways.on(P, x, z) !== null); }, runs = [], first = Math.max(lo(-wide), lo(wide)), last = Math.min(hi(-wide), hi(wide));
    for (let u = first; u < last; u += 0.5) { const k = inn(u); if (!runs.length || runs.at(-1).k !== k) runs.push({ k, a: u, b: u }); runs.at(-1).b = Math.min(last, u + 0.5); }
    runs.forEach((R, k) => floor(k ? () => R.a : lo, k < runs.length - 1 ? () => R.b : hi, R.k ? 10 : 0));
    for (const R of runs) {
      const n = Math.max(1, Math.round((R.b - R.a) / 6)), bw = (R.b - R.a) / n;
      for (let b = 0; b < n; b++) {
        const u0 = R.a + b * bw, u1 = u0 + bw, um = (u0 + u1) / 2, busy = s => [0.15, 0.35, 0.5, 0.65, 0.85].some(f => others(...world(u0 + bw * f, s * (half + 0.35))));
        if (!R.k && bw > 4) { const w = Math.min(1.7, bw * 0.3); K.box(um - 0.5, um + 0.5, -w - 0.07, w + 0.07, -0.02, 0.035, CAP, { bottom: false }); K.face([[um - 0.44, -w, 0.04], [um + 0.44, -w, 0.04], [um + 0.44, w, 0.04], [um - 0.44, w, 0.04]], [0, 0, 1], '#7fa8a0', 1, PANE); for (const v of [-w / 3, w / 3]) K.box(um - 0.44, um + 0.44, v - 0.012, v + 0.012, 0.03, 0.045, DARK, { bottom: false }); }
        for (const s of [-1, 1]) {
          const free = !busy(s), at = v => s * v;
          if (R.k) { // a passage through a building: glazed fronts, doors and notice boards between columns
            if (free) { K.face([[u0, at(wide), 0], [u1, at(wide), 0], [u1, at(wide), HEAD], [u0, at(wide), HEAD]], [0, -s], INNER, 1, 3); const g0 = u0 + 0.7, g1 = u1 - 0.7; K.box(u0, u1, at(wide), at(wide - 0.03), 0.03, 0.16, DARK, LIT);
              const kind = (b + (s > 0 ? 1 : 0)) % 3; if (kind < 2) { K.box(g0 - 0.06, g1 + 0.06, at(wide), at(wide - 0.07), 0.12, 2.95, DARK, LIT); const c = Math.max(2, Math.round((g1 - g0) / 1.2)); for (let j = 0; j < c; j++) { const p = g0 + (g1 - g0) * j / c + 0.03, q = g0 + (g1 - g0) * (j + 1) / c - 0.03; K.face([[p, at(wide - 0.075), 0.2], [q, at(wide - 0.075), 0.2], [q, at(wide - 0.075), 2.25], [p, at(wide - 0.075), 2.25]], [0, -s], GLASS, 1, PANE); K.face([[p, at(wide - 0.075), 2.32], [q, at(wide - 0.075), 2.32], [q, at(wide - 0.075), 2.88], [p, at(wide - 0.075), 2.88]], [0, -s], GLASS, 1, PANE); if (kind === 0 && j === (c >> 1)) K.box(p + 0.08, p + 0.12, at(wide - 0.08), at(wide - 0.14), 0.9, 1.4, CAP, LIT); } }
              else { K.box(g0, g1, at(wide), at(wide - 0.06), 1.0, 2.35, WOOD, LIT); K.face([[g0 + 0.07, at(wide - 0.065), 1.07], [g1 - 0.07, at(wide - 0.065), 1.07], [g1 - 0.07, at(wide - 0.065), 2.28], [g0 + 0.07, at(wide - 0.065), 2.28]], [0, -s], '#3e6b5c', 1, 3); const c = Math.floor((g1 - g0) / 0.62); for (let j = 0; j < c; j++) { const p = g0 + 0.2 + j * 0.6, h = 1.2 + ((j * 7) % 3) * 0.12, col = ['#f3efe4', '#e8c65a', '#d9e4ea', '#e79a7c', '#f3efe4'][(j * 3 + b) % 5]; K.face([[p, at(wide - 0.075), h], [p + 0.42, at(wide - 0.075), h], [p + 0.42, at(wide - 0.075), h + 0.6], [p, at(wide - 0.075), h + 0.6]], [0, -s], col, 1, 3); } K.box(um - 1.1, um + 1.1, at(half + 0.2), at(half + 0.7), 0.4, 0.46, WOOD, LIT); for (const q of [-0.9, 0.9]) K.box(um + q - 0.04, um + q + 0.04, at(half + 0.25), at(half + 0.65), 0, 0.4, DARK, LIT); } }
            K.box(u0 - 0.28, u0 + 0.28, at(half + 0.45), at(wide), 0, HEAD, WHITE, LIT);
          } else {
            // steel columns, and piers down to the ground under them
            K.box(u0 - 0.17, u0 + 0.17, at(half + 0.05), at(half + 0.6), 0, ROOF - 0.32, STEEL); K.box(u0 - 0.21, u0 + 0.21, at(half + 0.01), at(half + 0.64), 0, 0.14, DARK); K.box(u0 - 0.05, u0 + 0.05, at(half - 0.02), at(half + 0.05), 1.9, 2.55, WHITE, { glow: 0.8 });
            { const [x, z] = world(u0, at(half - 0.4)), g = terrainAt(x, z) - y0; if (g < -1) K.box(u0 - 0.4, u0 + 0.4, at(half - 0.8), at(half), g - 0.6, -0.5, SLAB); }
            if (free) { // planter with a glass screen behind it
              const p0 = u0 + 0.3, p1 = u1 - 0.3; K.box(p0, p1, at(half + 0.05), at(half + 0.2), 0, 0.62, TILE); K.box(p0, p1, at(half + 0.02), at(half + 0.24), 0.62, 0.68, CAP); K.box(p0, p0 + 0.12, at(half + 0.2), at(wide - 0.05), 0, 0.62, TILE); K.box(p1 - 0.12, p1, at(half + 0.2), at(wide - 0.05), 0, 0.62, TILE); K.face([[p0, at(half + 0.2), 0.52], [p1, at(half + 0.2), 0.52], [p1, at(wide - 0.05), 0.52], [p0, at(wide - 0.05), 0.52]], [0, 0, 1], SOIL);
              for (let u = p0 + 0.3; u < p1 - 0.2; u += 0.55) shrubs.push([...world(u, at(half + 0.62)), y0 + 0.5, 0.42, 3]); panes.push([K, u0 + 0.2, u1 - 0.2, at(wide - 0.03), 0.6, 1.55]); K.box(u0, u1, at(wide - 0.06), at(wide), 1.55, 1.61, STEEL);
              if (b % 3 === 1 && bw > 4) { const v = half - 0.45; K.box(um - 1.2, um + 1.2, at(v - 0.24), at(v + 0.24), 0.41, 0.47, WOOD); for (const q of [-0.95, 0.95]) K.box(um + q - 0.05, um + q + 0.05, at(v - 0.2), at(v + 0.2), 0.03, 0.41, DARK); const r = [[um - 1.2, at(v - 0.24)], [um + 1.2, at(v - 0.24)], [um + 1.2, at(v + 0.24)], [um - 1.2, at(v + 0.24)]].map(p => world(...p)); solids.push({ rings: [r], y0: y0 - 0.5, y1: y0 + 0.47 }); }
            }
          }
        }
        if (R.k) { K.face([[u0, -wide, HEAD], [u1, -wide, HEAD], [u1, wide, HEAD], [u0, wide, HEAD]], [0, 0, -1], '#f4f2ea', 1, 3); for (const v of [-half * 0.5, half * 0.5]) K.box(u0 + 0.5, u1 - 0.5, v - 0.09, v + 0.09, HEAD - 0.05, HEAD, '#ffffff', { glow: 4 }); K.box(u0 - 0.2, u0 + 0.2, -wide, wide, HEAD - 0.3, HEAD, WHITE, LIT); for (let j = 1; j < 5; j++) K.box(u0 + bw * j / 5 - 0.02, u0 + bw * j / 5 + 0.02, -wide, wide, HEAD - 0.02, HEAD, '#d5d2c9', LIT); }
        else { // roof: a beam at each bay, louvres between, a solid edge on both sides
          K.box(u0 - 0.11, u0 + 0.11, -wide - 0.25, wide + 0.25, ROOF - 0.32, ROOF - 0.02, WHITE); for (const s of [-1, 1]) { K.box(u0, u1, s * (half + 0.1), s * (wide + 0.35), ROOF - 0.12, ROOF + 0.1, WHITE); K.box(u0, u1, s * (wide + 0.35), s * (wide + 0.45), ROOF - 0.2, ROOF + 0.16, STEEL); } K.box(u0, u1, -0.06, 0.06, ROOF - 0.2, ROOF - 0.04, WHITE);
          const c = Math.round(bw / 0.36); for (let j = 1; j < c; j++) { const u = u0 + bw * j / c; K.box(u - 0.02, u + 0.02, -half - 0.1, half * 0.55, ROOF - 0.1, ROOF + 0.08, WHITE); } panes.push([K, u0, u1, null, ROOF + 0.14, half + 0.1]);
        }
      }
      if (!R.k) for (const s of [-1, 1]) K.box(R.b - 0.17, R.b + 0.17, s * (half + 0.05), s * (half + 0.6), 0, ROOF - 0.32, STEEL);
    }
    // corners: a flat roof over the wedge the bays do not reach
    for (const [a, b] of [[lo, () => first], [() => last, hi]]) if (Math.abs(a(wide) - b(wide)) + Math.abs(a(-wide) - b(-wide)) > 0.2) for (const [h, n] of [[ROOF - 0.12, -1], [ROOF + 0.12, 1]]) K.face([[a(-wide), -wide, h], [b(-wide), -wide, h], [b(wide), wide, h], [a(wide), wide, h]], [0, 0, n], WHITE);
    group.add(K.build());
  });
  { const P = [], N = []; for (const [K, a, b, v, h, k] of panes) { const q = v === null ? [[a, -k, h], [b, -k, h], [b, k, h], [a, k, h]] : [[a, v, h], [b, v, h], [b, v, k], [a, v, k]]; const w = q.map(p => K.at(...p)); for (const j of [0, 1, 2, 0, 2, 3]) P.push(...w[j]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: 'uniform float uNight; varying vec3 w; void main() { vec3 n = normalize(cross(dFdx(w), dFdy(w))), v = normalize(w - cameraPosition); float f = pow(1.0 - abs(dot(n, v)), 3.0); gl_FragColor = vec4(mix(vec3(0.62, 0.76, 0.76), vec3(0.85, 0.92, 0.95), f) * (1.0 - 0.8 * uNight), 0.16 + 0.45 * f); }' })); m.renderOrder = 3; m.layers.set(1); group.add(m); }
  return { group, shrubs, solids };
}
