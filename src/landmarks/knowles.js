// Knowles Building: the white concrete frame that shades it. Modelled by eye from openly licensed photographs on Wikimedia Commons
// (Sun Yat-sen Place, 2017 and 2021): piers from top to bottom with pairs of sloping blades across them, and on the side facing the
// library, tapering fins on the upper floors. The north and east sides are assumed to match; no photograph of them was found.
import * as THREE from 'three';
import { Kit } from './kit.js';
const WHITE = '#ebe9e2';
export const id = 'w182023171';
export function dress(rec, floor) { // floor: height of Sun Yat-sen Place
  const r = rec.rings[0], group = new THREE.Group(), y0 = floor + 4.2, top = rec.top + 2.6, fh = 3.7, n = Math.floor((rec.top - y0) / fh), mid = [(rec.box[0] + rec.box[2]) / 2, (rec.box[1] + rec.box[3]) / 2];
  for (let i = 0; i < r.length; i++) { let a = r[i], b = r[(i + 1) % r.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 12) continue; let u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; if (-u[1] * (mid[0] - a[0]) + u[0] * (mid[1] - a[1]) < 0) { u = [-u[0], -u[1]]; a = b; } // v points into the building
    const K = new Kit({ o: a, u, y: 0 }), west = u[1] < -0.7, m = Math.max(2, Math.round(L / 5.4)), bw = L / m, D = 1.35; // facing west: walking along it with the building on the right-hand side means going north
    K.box(-0.2, L + 0.2, -D - 0.1, 0, y0 - 0.75, y0, WHITE); K.box(-0.2, L + 0.2, -D - 0.05, -D + 0.3, top - 0.45, top, WHITE); K.box(-0.2, L + 0.2, -0.35, 0, rec.top, rec.top + 0.5, WHITE);
    for (let j = 0; j <= m; j++) { const s = j * bw; K.face([[s - 0.28, -D, y0], [s + 0.28, -D, y0], [s + 0.28, -D, top], [s - 0.28, -D, top]], [0, -1], WHITE); for (const e of [-1, 1]) K.face([[s + e * 0.28, -D, y0], [s + e * 0.28, 0, y0], [s + e * 0.28, 0, top], [s + e * 0.28, -D, top]], [e, 0], WHITE, 0.96); }
    for (let f = 0; f < n; f++) { const y = y0 + f * fh; if (west && f >= 5) { // fins: a triangle in each half bay
        K.box(0, L, -D, 0, y - 0.09, y + 0.09, WHITE); for (let j = 0; j < m * 3; j++) { const s = (j + 0.5) * bw / 3; for (const e of [-1, 1]) K.face([[s, 0, y], [s, -D, y + (j % 2 ? 0 : fh)], [s, 0, y + fh]], [e, 0], WHITE, 0.95); K.box(s - 0.05, s + 0.05, -0.25, 0, y, y + fh, WHITE); } }
      else for (const h of [2.45, 3.25]) { const a0 = y + h, t = 0.16, d = 0.42; for (let j = 0; j < m; j++) { const p = j * bw + 0.28, q = (j + 1) * bw - 0.28; K.face([[p, -D, a0], [q, -D, a0], [q, -D + 0.75, a0 + d], [p, -D + 0.75, a0 + d]], [0, -0.5, 0.86], WHITE); K.face([[p, -D, a0 - t], [q, -D, a0 - t], [q, -D + 0.75, a0 + d - t], [p, -D + 0.75, a0 + d - t]], [0, 0.5, -0.86], WHITE, 0.82); K.face([[p, -D, a0 - t], [q, -D, a0 - t], [q, -D, a0], [p, -D, a0]], [0, -1], WHITE); } } }
    group.add(K.build()); }
  return group;
}
