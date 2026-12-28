// kit.js: what a hand-built landmark is made of. Everything is given in the building's own measures: u along its front, v into
// it, y up from its ground floor. Walls go to the facade material (which draws brick courses on red walls and stone joints on
// rusticated ones); everything else, glass included, to one vertex-coloured material. Two draw calls per landmark.
import * as THREE from 'three';
import { Batch } from '../buildings.js';
import { solidMaterial, tone } from '../look.js';

const D = Math.PI * 2;
export class Kit {
  constructor({ o, u, y }) { this.o = o; this.u = u; this.v = [-u[1], u[0]]; this.y0 = y; this.W = new Batch(); this.S = { P: [], N: [], C: [], G: [] }; }
  at(u, v, y) { return [this.o[0] + this.u[0] * u + this.v[0] * v, this.y0 + y, this.o[1] + this.u[1] * u + this.v[1] * v]; }
  dir(u, v, y = 0) { return [this.u[0] * u + this.v[0] * v, y, this.u[1] * u + this.v[1] * v]; }
  // a flat face with corners in order round it; n in (u, v, y); wound to agree with n
  face(pts, n, col, k = 1, glow = 0) {
    const p = pts.map(q => this.at(...q)), m = this.dir(n[0], n[1], n[2] || 0), l = Math.hypot(...m) || 1, c = tone(col), S = this.S;
    const a = [0, 1, 2].map(i => p[1][i] - p[0][i]), b = [0, 1, 2].map(i => p[2][i] - p[0][i]), s = (a[1] * b[2] - a[2] * b[1]) * m[0] + (a[2] * b[0] - a[0] * b[2]) * m[1] + (a[0] * b[1] - a[1] * b[0]) * m[2];
    for (let i = 2; i < p.length; i++) for (const q of s >= 0 ? [p[0], p[i - 1], p[i]] : [p[0], p[i], p[i - 1]]) { S.P.push(...q); S.N.push(m[0] / l, m[1] / l, m[2] / l); S.C.push(c.r * k, c.g * k, c.b * k); S.G.push(glow); }
  }
  box(u0, u1, v0, v1, y0, y1, col, { glow = 0, bottom = true } = {}) {
    if (u0 > u1) [u0, u1] = [u1, u0]; if (v0 > v1) [v0, v1] = [v1, v0];
    this.face([[u0, v0, y0], [u1, v0, y0], [u1, v0, y1], [u0, v0, y1]], [0, -1], col, 1, glow); this.face([[u0, v1, y0], [u1, v1, y0], [u1, v1, y1], [u0, v1, y1]], [0, 1], col, 1, glow);
    this.face([[u0, v0, y0], [u0, v1, y0], [u0, v1, y1], [u0, v0, y1]], [-1, 0], col, 1, glow); this.face([[u1, v0, y0], [u1, v1, y0], [u1, v1, y1], [u1, v0, y1]], [1, 0], col, 1, glow);
    this.face([[u0, v0, y1], [u1, v0, y1], [u1, v1, y1], [u0, v1, y1]], [0, 0, 1], col, 1, glow); if (bottom) this.face([[u0, v0, y0], [u1, v0, y0], [u1, v1, y0], [u0, v1, y0]], [0, 0, -1], col, 0.85, glow);
  }
  // a turned shape: profile = [[radius, y], ...] from the bottom up
  lathe(u, v, prof, n, col, { turn = 0, flat = false } = {}) {
    for (let i = 0; i < n; i++) { const a = turn + i / n * D, b = turn + (i + 1) / n * D, m = (a + b) / 2;
      for (let j = 1; j < prof.length; j++) { const [r0, y0] = prof[j - 1], [r1, y1] = prof[j], up = (r0 - r1), h = y1 - y0 || 1e-6; if (r0 < 1e-3 && r1 < 1e-3) continue;
        const q = [[u + Math.cos(a) * r0, v + Math.sin(a) * r0, y0], [u + Math.cos(b) * r0, v + Math.sin(b) * r0, y0], [u + Math.cos(b) * r1, v + Math.sin(b) * r1, y1], [u + Math.cos(a) * r1, v + Math.sin(a) * r1, y1]].filter((p, k, l) => k === 0 || Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1], p[2] - l[k - 1][2]) > 1e-4);
        if (q.length > 2) this.face(q, Math.abs(h) < 1e-5 ? [0, 0, up > 0 ? 1 : -1] : [Math.cos(m) * Math.abs(h), Math.sin(m) * Math.abs(h), up * Math.sign(h)], col, flat ? 1 : 0.97 + 0.03 * Math.cos(m * 3)); } }
  }
  column(u, v, r, y0, y1, col, cap, n = 12) { this.box(u - r * 1.35, u + r * 1.35, v - r * 1.35, v + r * 1.35, y0, y0 + r * 0.5, cap); this.lathe(u, v, [[r * 1.25, y0 + r * 0.5], [r * 1.05, y0 + r], [r, y0 + r * 1.2], [r * 0.98, y0 + (y1 - y0) * 0.4], [r * 0.86, y1 - r * 1.3], [r * 1.05, y1 - r * 1.1]], n, col); for (const s of [-1, 1]) this.box(u + s * r * 0.95 - r * 0.3, u + s * r * 0.95 + r * 0.3, v - r * 1.05, v + r * 1.05, y1 - r * 1.2, y1 - r * 0.55, cap); this.box(u - r * 1.25, u + r * 1.25, v - r * 1.15, v + r * 1.15, y1 - r * 0.6, y1, cap); }
  // a wall from a to b (u, v), facing n, with openings { s: middle along the wall, w, y, h, arch: rise of the arched head, win }
  // kind 2: plain or brick, 3: stone blocks with joints
  wall(a, b, n, y0, y1, col, { kind = 2, open = [], depth = 0.32, reveal = null, frame = '#6b3a22', sill = '#e9e2d8' } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = tone(col), rgb = [c.r, c.g, c.b], N = this.dir(n[0], n[1]);
    const P = (s, y, d = 0) => [a[0] + t[0] * s - n[0] * d, a[1] + t[1] * s - n[1] * d, y], put = pts => { if (pts.length < 3) return; const v = pts.map(([s, y]) => [this.at(...P(s, y)), [s, y + 1]]); for (let i = 2; i < v.length; i++) this.W.one(v[0], v[i - 1], v[i], N, rgb, [99, kind]); };
    const O = [...open].sort((p, q) => p.s - q.s); let s0 = 0; for (let i = 1; i < O.length; i++) if (O[i].s - O[i].w / 2 < O[i - 1].s + O[i - 1].w / 2 - 0.01 && (Math.abs(O[i].s - O[i - 1].s) > 0.01 || Math.abs(O[i].w - O[i - 1].w) > 0.01)) throw new Error('openings above each other in a wall must have the same middle and width'); const cols = new Map(); for (const o of O) { const k = `${(o.s - o.w / 2).toFixed(2)},${(o.s + o.w / 2).toFixed(2)}`; if (!cols.has(k)) cols.set(k, []); cols.get(k).push(o); }
    for (const list of cols.values()) { const l = list[0].s - list[0].w / 2, r = list[0].s + list[0].w / 2; if (l > s0) put([[s0, y0], [l, y0], [l, y1], [s0, y1]]); list.sort((p, q) => p.y - q.y); let y = y0;
      list.forEach((o, i) => { put([[l, y], [r, y], [r, o.y], [l, o.y]]); const top = list[i + 1]?.y ?? y1, cap = o.y + o.h, m = o.arch ? 8 : 1, h = k => cap - (o.arch ? o.arch * (1 - Math.sqrt(Math.max(0, 1 - (2 * k / m - 1) ** 2))) : 0), x = k => l + (r - l) * k / m;
        for (let k = 0; k < m; k++) { put([[x(k), h(k)], [x(k + 1), h(k + 1)], [x(k + 1), top], [x(k), top]]); this.face([P(x(k), h(k)), P(x(k + 1), h(k + 1)), P(x(k + 1), h(k + 1), depth), P(x(k), h(k), depth)], [0, 0, -1], reveal || col, 0.75); }
        for (const [x0, d] of [[l, 1], [r, -1]]) this.face([P(x0, o.y), P(x0, h(d > 0 ? 0 : m)), P(x0, h(d > 0 ? 0 : m), depth), P(x0, o.y, depth)], [t[0] * d, t[1] * d], reveal || col, 0.85); this.face([P(l, o.y), P(r, o.y), P(r, o.y, depth), P(l, o.y, depth)], [0, 0, 1], sill);
        if (o.win !== false) { for (let k = 0; k < m; k++) this.face([P(x(k), o.y, depth), P(x(k + 1), o.y, depth), P(x(k + 1), h(k + 1), depth), P(x(k), h(k), depth)], n, '#2b3338', 1, -1); this.sash(P, l, r, o, n, depth, frame, h, m, x); }
        if (o.sill !== false && o.win !== false) { this.strip(P, l - 0.12, r + 0.12, o.y - 0.16, o.y, n, 0.1, sill); } if (o.trim) { this.strip(P, l - 0.2, l, o.y, h(0), n, 0.07, o.trim); this.strip(P, r, r + 0.2, o.y, h(m), n, 0.07, o.trim); for (let k = 0; k < m; k++) this.face([P(x(k), h(k), -0.07), P(x(k + 1), h(k + 1), -0.07), P(x(k + 1), h(k + 1) + 0.22, -0.07), P(x(k), h(k) + 0.22, -0.07)], n, o.trim); if (o.arch) this.strip(P, o.s - 0.16, o.s + 0.16, cap, cap + 0.42, n, 0.13, o.trim); }
        if (o.lintel) this.strip(P, l - 0.18, r + 0.18, cap, cap + 0.24, n, 0.06, o.lintel); y = top === y1 ? y1 : top; if (i < list.length - 1) y = top; });
      s0 = r; }
    if (s0 < L) put([[s0, y0], [L, y0], [L, y1], [s0, y1]]);
  }
  strip(P, s0, s1, y0, y1, n, d, col) { // a plank standing d proud of a wall
    this.face([P(s0, y0, -d), P(s1, y0, -d), P(s1, y1, -d), P(s0, y1, -d)], n, col); this.face([P(s0, y1, -d), P(s1, y1, -d), P(s1, y1, 0), P(s0, y1, 0)], [0, 0, 1], col); this.face([P(s0, y0, -d), P(s1, y0, -d), P(s1, y0, 0), P(s0, y0, 0)], [0, 0, -1], col, 0.8);
    const t = [-n[1], n[0]]; for (const [s, k] of [[s0, -1], [s1, 1]]) { const q = P(s1, 0), p = P(s0, 0), g = Math.sign((q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1]) * k; this.face([P(s, y0, -d), P(s, y1, -d), P(s, y1, 0), P(s, y0, 0)], [t[0] * g, t[1] * g], col, 0.9); }
  }
  sash(P, l, r, o, n, depth, col, h, m, x) { const d = depth - 0.05, f = (s0, s1, y0, y1) => this.face([P(s0, y0, d), P(s1, y0, d), P(s1, y1, d), P(s0, y1, d)], n, col), w = r - l, y1 = Math.min(h(0), h(m)), k = w > 1.7 ? 3 : 2, bar = 0.075;
    for (let i = 0; i <= k; i++) { const s = l + w * i / k, b = i % k ? bar * 0.6 : bar; f(Math.max(l, s - b), Math.min(r, s + b), o.y, i % k ? o.y + o.h - 0.02 - (o.arch ? 0.05 : 0) : y1); } for (const y of [o.y + bar, y1 - bar * 0.5, o.y + (y1 - o.y) * 0.66]) f(l, r, y - bar * 0.7, y + bar * 0.7); }
  // turned balusters under a rail, from a to b
  balustrade(a, b, y, h, col, step = 0.36) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], r = (y0, y1, w) => { const s = [-t[1] * w, t[0] * w], q = [[a[0] + s[0], a[1] + s[1]], [b[0] + s[0], b[1] + s[1]], [b[0] - s[0], b[1] - s[1]], [a[0] - s[0], a[1] - s[1]]];
      this.face([[...q[0], y0], [...q[1], y0], [...q[1], y1], [...q[0], y1]], [-t[1], t[0]], col); this.face([[...q[3], y0], [...q[2], y0], [...q[2], y1], [...q[3], y1]], [t[1], -t[0]], col); this.face(q.map(p => [...p, y1]), [0, 0, 1], col); this.face(q.map(p => [...p, y0]), [0, 0, -1], col, 0.8); };
    r(y, y + h * 0.14, 0.13); r(y + h * 0.84, y + h, 0.15); for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * L; this.lathe(a[0] + t[0] * s, a[1] + t[1] * s, [[0.05, y + h * 0.14], [0.1, y + h * 0.34], [0.045, y + h * 0.66], [0.075, y + h * 0.84]], 5, col); } }
  slab(rings, y, col, up = 1) { const V = THREE.Vector2, R = rings.map(r => r.map(p => new V(...p))), all = R.flat(); for (const f of THREE.ShapeUtils.triangulateShape(R[0], R.slice(1))) this.face(f.map(i => [all[i].x, all[i].y, y]), [0, 0, up], col); }
  build(material) { const S = this.S, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.C, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(S.G, 1)); g.computeBoundingSphere();
    const out = new THREE.Group(); if (this.W.P.length) out.add(this.W.mesh(material)); out.add(new THREE.Mesh(g, glossy())); for (const m of out.children) m.castShadow = true; out.userData.triangles = S.P.length / 9 + this.W.P.length / 9; return out; }
}
let gloss = null; export const glossy = () => (gloss ||= solidMaterial({ gloss: true, paved: true }));
