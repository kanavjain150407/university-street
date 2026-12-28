// buildings.js: every building, extruded from its map footprint and batched into ~250 m chunks that share one material.
// The batching and the facade shader are the campus toolkit's (MIT). New here, because HKU stands on a hill:
// - ground and roof levels come from the Lands Department survey where there is one (data/hku.landsd.json);
// - walls go down to the lowest ground around them, so a tower on a slope shows its lower floors on the low side;
// - walls open wherever a surveyed walkway goes through them, at whatever height that is.
import * as THREE from 'three';
import { U, LIGHT, FOG, GLASS, palette, tone } from './look.js';
import { toPts, hash, area, Grid, Floats, inside as insideRings } from './geom.js';

const CHUNK = 250;
const HOMES = new Set(['apartments', 'residential', 'dormitory', 'house', 'detached', 'terrace']);
// Wall colours by kind: small ceramic tiles and render on the towers around campus, concrete, tile and red brick on it.
const WALLS = { home: ['#d8cdbd', '#cdbfb0', '#dcd6cb', '#c4b6ab', '#cfd0cb', '#d3bfb0', '#bfc3c1'], campus: ['#cbc5b8', '#d8d3c8', '#bdb7ab', '#c9bfae', '#dedad1', '#b9a392'] };

// Per vertex: position, normal, color, aFac (u along the wall, v above the pad, wall top above the pad, kind),
// aStyle (floor height, window width, bay width, span of whole bays). kind 0 = roof, 1 to 1.45 = facade (the fraction is
// the window height: kind - 0.55 of a floor), 2 = plain wall.
export class Batch {
  constructor() { this.P = new Floats(); this.N = new Floats(); this.C = new Floats(); this.F = new Floats(); this.S = new Floats(); }
  tri(verts, n, col, fac, style) { for (let i = 0; i < verts.length; i += 3) this.one(verts[i], verts[i + 1], verts[i + 2], n, col, fac, style); }
  quad(a, b, c, d, n, col, fac, style) { this.one(a, b, c, n, col, fac, style); this.one(a, c, d, n, col, fac, style); }
  one(p, q, r, n, col, fac = NO_FAC, style = NO_STYLE) { // each corner: [[x, y, z], [u, v]?]
    // wound so that its front face agrees with the normal (the material draws front faces only)
    const a = p[0], b = q[0], c = r[0], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
    const back = (ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0;
    this.corner(p, n, col, fac, style); this.corner(back ? r : q, n, col, fac, style); this.corner(back ? q : r, n, col, fac, style);
  }
  corner(v, n, col, fac, style) {
    const p = v[0], uv = v[1]; this.P.add3(p[0], p[1], p[2]); this.N.add3(n[0], n[1], n[2]); this.C.add3(col[0], col[1], col[2]);
    this.F.add4(uv ? uv[0] : 0, uv ? uv[1] : 0, fac[0] ?? 0, fac[1] ?? 0); this.S.add4(style[0], style[1], style[2], style[3]);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.done(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.done(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.done(), 3));
    g.setAttribute('aFac', new THREE.BufferAttribute(this.F.done(), 4));
    g.setAttribute('aStyle', new THREE.BufferAttribute(this.S.done(), 4));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
}
const NO_STYLE = [3.6, 0, 1, 0], NO_FAC = [];
const rgb = (hex, k = 1) => { const c = tone(hex); return [c.r * k, c.g * k, c.b * k]; };

// Outward wall normal of edge a->b (outer rings are counter-clockwise in x/z, holes the other way; fetch_campus.py
// orients them), so this points away from the solid for both.
const outward = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dz / L, 0, -dx / L]; };

// Miter-offset a ring by d metres toward its solid side.
function inset(r, d) {
  return r.map((p, i) => {
    const n1 = outward(r[(i - 1 + r.length) % r.length], p), n2 = outward(p, r[(i + 1) % r.length]);
    let mx = n1[0] + n2[0], mz = n1[2] + n2[2]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = d / Math.max(0.5, mx * n1[0] + mz * n1[2]);
    return [p[0] - mx * k, p[1] - mz * k];
  });
}

// Walls of one ring from y0 to y1, with openings where walkways go through. An opening is { a: [x, z], b: [x, z], ya, yb, hw }:
// a stretch of walkway, its height at both ends and half its width. Window bays are centred on each wall.
const HEAD = 3.1;
function walls(B, r, y0, y1, base, top, col, kind, style, open = null) {
  const bay = style[2];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez); if (L < 0.05) continue;
    const count = Math.max(0, Math.floor((L - 1) / bay)), o = (L - count * bay) / 2, st = [style[0], style[1], bay, count * bay], n = outward(a, b), f = [top, kind === 1 ? 1 + (style[4] ?? 0.52) - 0.45 : kind];
    const holes = [];
    for (const q of open || []) {
      const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], den = ex * dz - ez * dx; if (Math.abs(den) < 1e-6) continue;
      const t = ((q.a[0] - a[0]) * dz - (q.a[1] - a[1]) * dx) / den, s = ((q.a[0] - a[0]) * ez - (q.a[1] - a[1]) * ex) / den; if (t < -0.02 || t > 1.02 || s < -0.05 || s > 1.05) continue;
      const slant = Math.min(3, Math.hypot(dx, dz) * L / Math.abs(den)), w = q.hw * slant / L, y = q.ya + (q.yb - q.ya) * Math.min(1, Math.max(0, s));
      if (y > y0 - 1 && y < y1 - 1.5) holes.push([Math.max(0, t - w), Math.min(1, t + w), y - 0.12, Math.min(y + (q.head || HEAD), y1)]);
    }
    const put = (t0, t1, lo, hi) => { if (hi - lo < 0.02 || t1 - t0 < 1e-4) return;
      const p = [a[0] + ex * t0, a[1] + ez * t0], q = [a[0] + ex * t1, a[1] + ez * t1], u0 = L * t0 - o, u1 = L * t1 - o;
      B.quad([[p[0], lo, p[1]], [u0, lo - base]], [[q[0], lo, q[1]], [u1, lo - base]], [[q[0], hi, q[1]], [u1, hi - base]], [[p[0], hi, p[1]], [u0, hi - base]], n, col, f, st); };
    if (!holes.length) { put(0, 1, y0, y1); continue; }
    const cuts = [...new Set([0, 1, ...holes.flatMap(h => [h[0], h[1]])])].sort((x, y) => x - y);
    for (let k = 1; k < cuts.length; k++) { const m = (cuts[k - 1] + cuts[k]) / 2, here = holes.filter(h => h[0] < m && h[1] > m).sort((x, y) => x[2] - y[2]); let lo = y0;
      for (const h of here) { if (h[2] > lo) put(cuts[k - 1], cuts[k], lo, h[2]); lo = Math.max(lo, h[3]); } put(cuts[k - 1], cuts[k], lo, y1); }
  }
}

function cap(B, rings, y, col, up = 1) {
  const V = THREE.Vector2, contour = rings[0].map(p => new V(p[0], p[1])), holes = rings.slice(1).map(r => r.map(p => new V(p[0], p[1])));
  const all = [contour, ...holes].flat();
  for (const f of THREE.ShapeUtils.triangulateShape(contour, holes)) B.tri(f.map(i => [[all[i].x, y, all[i].y]]), [0, up, 0], col);
}

// Minimum-area rectangle over the convex hull edges: [cx, cz, ux, uz (long axis), L, W].
function obb(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const p of r) { const s = p[0] * ux + p[1] * uz, t = -p[0] * uz + p[1] * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    if (!best || (s1 - s0) * (t1 - t0) < best.A) best = { A: (s1 - s0) * (t1 - t0), ux, uz, s: (s0 + s1) / 2, t: (t0 + t1) / 2, L: s1 - s0, W: t1 - t0 };
  }
  const { ux, uz, s, t } = best, cx = s * ux - t * uz, cz = s * uz + t * ux;
  return best.L >= best.W ? [cx, cz, ux, uz, best.L, best.W, best.A] : [cx, cz, -uz, ux, best.W, best.L, best.A];
}

// an upright box: centre, long axis, half sizes, from y0 to y1
function block(B, cx, cz, ux, uz, hl, hw, y0, y1, col, topCol) {
  const r = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => [cx + ux * s - uz * t, cz + uz * s + ux * t]);
  walls(B, r, y0, y1, y0, 0, col, 2, NO_STYLE); cap(B, [r], y1, topCol);
}

// Plant rooms, ducts and skylights on a big flat roof, lined up with the building and kept well inside its edge.
function rooftop(B, rings, top, id) {
  const outer = rings[0], [cx, cz, ux, uz, L, W] = obb(outer), n = Math.min(6, 1 + Math.floor(Math.abs(area(outer)) / 1100));
  for (let k = 0; k < n; k++) {
    const h = q => hash(id + 'p' + k + q), s = ((k + 0.25 + h('s') * 0.5) / n - 0.5) * L, t = (h('t') - 0.5) * W * 0.5;
    const flat = h('f') < 0.4, hl = flat ? 1 + h('l') * 5 : 2 + h('l') * 4, hw = flat ? 0.9 : 1.6 + h('w') * 1.8;
    const x = cx + ux * s - uz * t, z = cz + uz * s + ux * t;
    const clear = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([a, b]) => insideRings(rings, x + (ux * a * (hl + 2)) - uz * b * (hw + 2), z + (uz * a * (hl + 2)) + ux * b * (hw + 2)));
    if (clear) block(B, x, z, ux, uz, hl, hw, top, top + (flat ? 0.5 : 1.8 + h('h') * 1.4), rgb(flat ? '#c9cdd0' : ['#a7abad', '#8f9598', '#b7b3a9'][k % 3]), rgb(flat ? '#7f94a3' : '#8c8f90'));
  }
}


// Hong Kong names come as one string in two languages. The signs show both; the map and the banner use the English one.
const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+/g, SMALLS = /\b(Of|The|And|For|In)\b/g;
const english = n => { if (!n) return n; const e = n.replace(CJK, ' ').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim(); if (!/[A-Za-z]{2}/.test(e)) return n; return /[a-z]/.test(e) ? e : e.toLowerCase().replace(/(^|[\s(.\-/])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(SMALLS, (m, w, i) => (i ? m.toLowerCase() : m)); };
const chinese = n => (n?.match(CJK) || []).join('').replace(/^（|（$/g, '') || null;

export function buildBuildings(data, land, heightAt, openingsIn, skip = new Set(), style = {}, material = buildingMaterial()) {
  const chunks = new Map(), grid = new Grid(16), records = [];
  for (const b of data.buildings) {
    const rings = b.rings.map(toPts), outer = rings[0], g = [];
    for (let i = 0; i < outer.length; i++) { const p = outer[i], q = outer[(i + 1) % outer.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4)); for (let k = 0; k < n; k++) g.push(heightAt(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n)); }
    g.sort((x, y) => x - y);
    const survey = land.heights?.[b.id], own = style[b.id] || {}, base = survey ? survey[0] : g[Math.floor(g.length * 0.2)];
    const top = own.drop && survey ? survey[1] - own.drop : own.top ?? (survey ? Math.max(survey[1], g[g.length >> 1] + 2.5) : g[g.length >> 1] + b.h);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of outer) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const full = own.name || b.name || land.names?.[b.id], rec = { id: b.id, name: english(full), zh: chinese(full), rings, base, top, surveyed: !!survey, foot: b.mh ? base + b.mh : Math.min(base, g[0]) - 1, raised: !!b.mh, box: [x0, z0, x1, z1], src: b, own };
    records.push(rec); grid.add(rec, x0, z0, x1, z1);
  }
  for (const rec of records) {
    const b = rec.src; if (skip.has(b.id)) continue;
    const [x0, z0, x1, z1] = rec.box, key = `${Math.floor((x0 + x1) / 2 / CHUNK)},${Math.floor((z0 + z1) / 2 / CHUNK)}`;
    if (!chunks.has(key)) chunks.set(key, new Batch());
    const B = chunks.get(key), j = hash(b.id), set = WALLS[HOMES.has(b.kind) ? 'home' : 'campus'], hsl = {}, h = rec.top - rec.base;
    tone(rec.own.wall || set[Math.floor(hash(b.id + 'c') * set.length)]).getHSL(hsl);
    const wall = new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l + (rec.own.wall ? 0 : (j - 0.5) * 2 * palette.wallJitter)).toArray();
    const fh = b.lv ? Math.min(5, Math.max(2.8, h / b.lv)) : HOMES.has(b.kind) || h > 45 ? 3.1 : 3.9, w = hash(b.id + 'w'), gap = hash(b.id + 'b'), strip = !HOMES.has(b.kind) && hash(b.id + 'k') < 0.5;
    const st = rec.own.windows || (strip ? [fh, 1.4 + w * 0.8, 1.65 + w * 0.8, 0, 0.44 + gap * 0.12] : [fh, 1.2 + w * 0.6, 2.2 + w * 0.6 + gap * 1.1, 0, 0.52]), open = openingsIn(rec);
    const flat = Math.abs(area(rec.rings[0])) > 60, par = rec.top + (flat ? 1 : 0), trim = rgb(palette.trim);
    for (const r of rec.rings) walls(B, r, rec.foot, par, rec.base, par - rec.base, wall, 1, st, open);
    if (flat) { const ins = rec.rings.map(r => inset(r, 0.3)); for (const r of ins) walls(B, [...r].reverse(), rec.top, par, rec.base, 0, trim, 2, NO_STYLE);
      rec.rings.forEach((r, k) => { const s = ins[k]; for (let i = 0; i < r.length; i++) { const n = (i + 1) % r.length; B.quad([[r[i][0], par, r[i][1]]], [[r[n][0], par, r[n][1]]], [[s[n][0], par, s[n][1]]], [[s[i][0], par, s[i][1]]], [0, 1, 0], trim); } });
      cap(B, ins, rec.top, rgb(palette.roof, 0.94 + j * 0.12)); if (Math.abs(area(rec.rings[0])) > 300) rooftop(B, rec.rings, rec.top, b.id); }
    else cap(B, rec.rings, rec.top, rgb(palette.roof));
    if (rec.raised) cap(B, rec.rings, rec.foot, wall.map(c => c * 0.7), -1);
  }
  const group = new THREE.Group(); for (const B of chunks.values()) group.add(B.mesh(material));
  return { group, grid, records, byId: new Map(records.map(r => [r.id, r])), material };
}

// The ONE material for every extruded building. Restyle the facade here (window shapes, bands, glass) or add more
// window types keyed on an extra attribute; keep it a single shared material.
export function buildingMaterial() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: { ...U, uTrim: { value: new THREE.Color(palette.trim) }, uBase: { value: new THREE.Color(palette.base) }, uGlass: { value: new THREE.Color(palette.glass) } },
    vertexShader: /* glsl */`
      attribute vec4 aFac, aStyle;
      varying vec3 vWorld, vN, vCol; varying vec4 vFac, vStyle;
      void main() {
        vWorld = position; vN = normal; vCol = color; vFac = aFac; vStyle = aStyle;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`${LIGHT}uniform vec3 uSkyMid;
${FOG}${GLASS}
      uniform vec3 uTrim, uBase, uGlass;
      varying vec3 vWorld, vN, vCol; varying vec4 vFac, vStyle;
      void main() {
        vec3 n = normalize(vN), col = vCol, emis = vec3(0.0); float shine = 0.0;
        float u = vFac.x, v = vFac.y, top = vFac.z, kind = vFac.w;
        if (kind > 0.5) {
          float fw = max(fwidth(u), fwidth(v)) + 1e-4;
          float detail = 1.0 - smoothstep(0.12, 0.5, fw);                 // fade fine lines out with distance
          // the wall itself: grain, and brick courses on reddish walls, both only up close
          float gr = texture2D(uNoise, vec2(u, v) * 0.7).a, gr2 = texture2D(uNoise, vec2(u * 3.1, v * 3.1)).r;
          col *= 0.95 + 0.1 * gr * detail + 0.05 * (gr2 - 0.5) * detail;
          float brick = smoothstep(0.15, 0.2, vCol.r - vCol.b) * step(kind, 2.5);
          vec2 bp = vec2(u + mod(floor(v / 0.075), 2.0) * 0.105, v);
          vec2 bf = abs(fract(bp / vec2(0.21, 0.075)) - 0.5) * vec2(0.21, 0.075), bfw = fwidth(bp);
          float mortar = 1.0 - (1.0 - smoothstep(0.1 - bfw.x, 0.1, bf.x)) * (1.0 - smoothstep(0.0325 - bfw.y, 0.0325, bf.y));
          col = mix(col, col * 1.25 + 0.04, mortar * brick * (1.0 - smoothstep(0.02, 0.06, max(bfw.x, bfw.y))) * 0.6);
          // rain streaks and patches on render and concrete
          float streak = texture2D(uNoise, vec2(u * 0.06, v * 0.006)).a * 0.6 + texture2D(uNoise, vec2(u * 0.23, v * 0.014)).g * 0.4;
          col *= 1.0 - 0.12 * smoothstep(0.5, 0.78, streak) * (1.0 - 0.6 * brick) - 0.06 * (texture2D(uNoise, vec2(u, v) * 0.03).r - 0.5);
          if (kind > 2.5) { // dressed stone in courses: V-shaped joints, long blocks laid in bond
            float row = floor(v / 0.45), jy = abs(fract(v / 0.45) - 0.5) * 0.45, x = u + mod(row, 2.0) * 0.6, jx = abs(fract(x / 1.2) - 0.5) * 1.2;
            float jh = smoothstep(0.225 - 0.028 - fw, 0.225 - 0.012, jy), jv = smoothstep(0.6 - 0.016 - fw, 0.6 - 0.006, jx);
            col *= 0.96 + 0.08 * hash11(row * 3.1 + floor(x / 1.2) * 7.7); col *= 1.0 - (0.42 * jh + 0.12 * jv) * (1.0 - smoothstep(0.06, 0.25, fw));
          } else col = mix(col, uBase, step(top, 98.0) * (1.0 - smoothstep(0.55 - fw, 0.55 + fw, v))); // base course
          if (kind < 1.5) {
            col = mix(col, uTrim, smoothstep(top - 0.5 - fw, top - 0.5 + fw, v)); // cornice band
            float fh = vStyle.x, ww = vStyle.y, bay = vStyle.z, span = vStyle.w;
            float fl = floor(v / fh), fy = v - fl * fh;
            col *= 1.0 - 0.08 * detail * step(0.5, fl) * (1.0 - smoothstep(0.05, 0.05 + fw, abs(fy - 0.06))); // floor lines
            float share = kind - 0.55, home = step(abs(share - 0.5), 0.004), bayId = floor(u / bay), who = floor(vCol.r * 997.0 + vCol.g * 331.0);
            float wr = hash11(bayId * 7.0 + fl * 13.0 + who);                          // one random number per window
            float narrow = step(span, bay * 2.5), door = home * step(fl, 0.5) * mix(step(0.8, wr), step(bayId, 0.5), narrow); // a front door: the first bay of a narrow front
            float wh = mix(fh * share, 2.15, door), y0 = mix(fh * (0.82 - share), 0.08, door), cx = (fract(u / bay) - 0.5) * bay; ww = mix(ww, 1.02, door);
            vec2 q = abs(vec2(cx, fy - y0 - wh * 0.5)) - vec2(ww, wh) * 0.5;
            float on = step(0.0, u) * step(u, span) * step(0.0, fl) * step(fl * fh + y0 + wh, top - 0.6); // whole windows only
            float d = max(q.x, q.y);
            float hole = (1.0 - smoothstep(-fw, fw, d)) * on;
            vec3 far = mix(col, uGlass, on * ww * wh / (bay * fh) * 0.8), near = far;    // far: the average a distant facade reads as
            // lit rooms: brightness and warmth differ from room to room
            float r2 = hash11(wr * 91.0 + 5.0), lit = step(0.58, hash11(bayId + fl * 17.0 + who + floor(vCol.b * 131.0))) * (1.0 - door);
            vec3 lamp = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.88, 0.68), r2 * (1.0 - 0.6 * home)) * lit * (0.35 + 0.75 * r2);
            if (detail > 0.001) {
              // the pane sits 14 cm back in the wall, so the sides of the opening show at an angle
              vec3 ray = normalize(vWorld - cameraPosition), tn = vec3(-n.z, 0.0, n.x);
              vec3 dv = vec3(dot(ray, tn), ray.y, max(-dot(ray, n), 0.05));
              vec2 at = vec2(cx, fy - y0) + dv.xy / max(dv.z, 0.2) * 0.14;
              vec2 q2 = abs(at - vec2(0.0, wh * 0.5)) - vec2(ww, wh) * 0.5; float d2 = max(q2.x, q2.y);
              float pane = 1.0 - smoothstep(-fw, fw, d2);
              float bar = (1.0 - smoothstep(0.03 - fw, 0.03 + fw, abs(at.x))) * step(1.4, ww)              // a post in wide windows
                + (1.0 - smoothstep(0.025 - fw, 0.025 + fw, abs(at.y - wh * 0.7))) * step(0.6, share);      // a transom in tall ones
              float edge = clamp(1.0 - smoothstep(0.055 - fw, 0.055 + fw, -d2) + bar, 0.0, 1.0);
              vec3 inside = room(vec2(at.x + bay * 0.5, at.y + y0), vec2(bay, fh), dv, wr * 57.0);
              float blind = step(0.72, wr) * step(wh * (0.35 + 0.55 * fract(wr * 7.0)), at.y);
              vec3 cloth = uTrim * (0.86 + 0.08 * step(0.5, fract(at.y / 0.09)));
              vec3 g = mix(mix(uGlass * 0.55, inside * 0.42, 0.55), cloth, blind);
              vec3 wood = mix(vec3(0.16, 0.2, 0.17), mix(vec3(0.34, 0.12, 0.1), vec3(0.14, 0.2, 0.32), step(0.5, r2)), step(0.33, fract(wr * 31.0)));
              wood *= 1.0 - 0.25 * step(0.3, abs(at.x)) * step(0.2, at.y) - 0.2 * step(abs(at.y - 1.05), 0.03);
              g = mix(g, wood, door * (1.0 - step(1.5, at.y) * step(at.y, 1.95) * step(abs(at.x), 0.3)));
              vec3 frameCol = mix(uTrim, uTrim * 0.32, step(0.5, hash11(who + 2.0)) * (1.0 - home));
              g = mix(g, frameCol, edge);
              g *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.22, wh - at.y));                               // the lintel's shadow
              vec3 reveal = col * (at.y > wh ? 0.5 : at.y < 0.0 ? 1.05 : 0.72);
              g = mix(reveal, g, pane);
              vec2 sq = abs(vec2(cx, fy - y0 + 0.045)) - vec2(ww * 0.5 + 0.07, 0.045);                     // sill under each window
              float sill = (1.0 - smoothstep(-fw, fw, max(sq.x, sq.y))) * on * (1.0 - hole) * (1.0 - door);
              float under = (1.0 - smoothstep(0.0, 0.16, -(fy - y0 + 0.09))) * step(fy - y0, -0.09) * step(abs(cx), ww * 0.5 + 0.07) * on * (1.0 - door);
              near = mix(mix(col * (1.0 - 0.18 * under), uTrim * 1.05, sill), g, hole);
              float clearPane = hole * pane * (1.0 - edge) * (1.0 - door);
              shine = clearPane * detail * (0.1 + 0.62 * pow(1.0 - clamp(dv.z, 0.0, 1.0), 3.0)) * (1.0 - 0.6 * blind);
              emis = lamp * mix(inside * 1.25, vec3(0.75), blind) * clearPane;
            }
            col = mix(far, near, detail);
            emis = mix(lamp * on * ww * wh / (bay * fh) * 0.8, emis, detail) * uNight * 1.25;
          }
        }
        vec3 c = lightAt(col, n, vWorld) + emis;
        if (shine > 0.001) c = mix(c, mirror(n, vWorld), shine);
        gl_FragColor = vec4(fog(c, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
