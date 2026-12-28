// ground.js: the hillside's colours, painted once from the map into one canvas, and quick questions about it.
import { BRICK } from './overrides.js';
import * as THREE from 'three';
import { toPts } from './geom.js';
import { palette } from './look.js';

// near: [x0, z0, x1, z1], the heart of campus, painted a second time in finer detail
export function paintGround(data, field, walkways, pads, size, near = null) {
  const whole = paint(data, field, walkways, pads, size, field); if (!near) return whole;
  const [a, b, c, d] = near, core = paint(data, field, walkways, pads, size, { x0: a, z0: b, W: c - a, D: d - b }); return { ...whole, core: { tex: core.tex, rect: [a, b, c - a, d - b] } };
}
function paint(data, field, walkways, pads, size, view) {
  const { x0, z0, W, D } = view, c = document.createElement('canvas'); c.width = size; c.height = Math.round(size * D / W);
  const k = size / W, x = c.getContext('2d'), m = document.createElement('canvas'); m.width = Math.ceil(W); m.height = Math.ceil(D); const mk = m.getContext('2d', { willReadFrequently: true });
  const ring = (ctx, r, s) => { ctx.moveTo((r[0][0] - x0) * s, (r[0][1] - z0) * s); for (let i = 1; i < r.length; i++) ctx.lineTo((r[i][0] - x0) * s, (r[i][1] - z0) * s); ctx.closePath(); };
  const fill = (ctx, a, col, s) => { ctx.fillStyle = col; ctx.beginPath(); for (const r of a.rings) ring(ctx, toPts(r), s); ctx.fill('evenodd'); };
  const line = (ctx, pts, w, col, s, cap = 'round') => { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * s); ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo']((p[0] - x0) * s, (p[1] - z0) * s)); ctx.stroke(); };
  x.fillStyle = palette.ground; x.fillRect(0, 0, c.width, c.height);
  // steep ground with nothing mapped on it is planted here: cut slopes and hillside, not paving
  const q = 10; for (let j = field.z0 - z0; j < D; j += q) for (let i = field.x0 - x0; i < W; i += q) { if (i < -q || j < -q) continue; const X = x0 + i + q / 2, Z = z0 + j + q / 2, g = Math.hypot(field.heightAt(X + 5, Z) - field.heightAt(X - 5, Z), field.heightAt(X, Z + 5) - field.heightAt(X, Z - 5)) / 10; if (g > 0.33) { x.globalAlpha = Math.min(1, (g - 0.33) * 6); x.fillStyle = palette.slope; x.beginPath(); x.arc((i + q / 2) * k, (j + q / 2) * k, q * 0.8 * k, 0, 7); x.fill(); } } x.globalAlpha = 1;
  const order = { paving: 0, park: 1, grass: 2, wood: 3, pitch: 4, water: 5 }, COL = { paving: palette.paving, park: palette.park, grass: palette.grass, wood: palette.wood, pitch: palette.pitch, water: palette.water };
  for (const a of data.areas.filter(a => a.k in order).sort((a, b) => order[a.k] - order[b.k])) { fill(x, a, BRICK.areas.includes(a.id) ? palette.brickPaving : COL[a.k], k); if (a.k === 'water') fill(mk, a, '#00f', 1); else if (a.k === 'paving' || a.k === 'pitch') fill(mk, a, '#f00', 1); }
  const flat = data.paths.filter(p => !p.up), roads = flat.filter(p => p.k === 'road'), rest = flat.filter(p => p.k !== 'road');
  for (const p of roads) line(x, toPts(p.p), p.w + 3, palette.path, k);
  for (const p of rest) line(x, toPts(p.p), p.w, p.k === 'steps' ? palette.steps : palette.path, k);
  for (const p of roads) line(x, toPts(p.p), p.w + 0.34, palette.kerb, k); // kerbs
  for (const p of roads) line(x, toPts(p.p), p.w, palette.road, k);
  for (const p of roads) if (['primary', 'secondary', 'tertiary'].includes(p.c) && !p.o) { x.setLineDash([3 * k, 4 * k]); line(x, toPts(p.p), 0.15, '#d9d7cf', k, 'butt'); x.setLineDash([]); }
  for (const p of flat) line(mk, toPts(p.p), p.w + (p.k === 'road' ? 3 : 0.6), '#f00', 1);
  for (const P of walkways.pieces) { const l = [[P.a[0], P.a[2]], [P.b[0], P.b[2]]]; if (P.kind === 'ground') line(x, l, P.hw * 2, palette.path, k); if (P.kind !== 'tunnel') line(mk, l, P.hw * 2 + 1.4, '#f00', 1); }
  for (const p of pads) { const [a, b, c0, d] = p.box, q = [[a, c0], [b, c0], [b, d], [a, d]].map(([u, v]) => [p.o[0] + p.u[0] * u - p.u[1] * v, p.o[1] + p.u[1] * u + p.u[0] * v]); for (const [ctx, col, s] of [[x, palette.brickPaving, k], [mk, '#f00', 1]]) { ctx.fillStyle = col; ctx.beginPath(); ring(ctx, q, s); ctx.fill(); } }
  x.globalCompositeOperation = 'destination-out';      // trenches: the ground shader leaves these out
  for (const P of walkways.pieces) if (P.open) { const e = P.hw * 0.55; line(x, [[P.a[0] - P.dx * e, P.a[2] - P.dz * e], [P.b[0] + P.dx * e, P.b[2] + P.dz * e]], P.hw * 2, '#000', k, 'butt'); }
  x.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const px = mk.getImageData(0, 0, m.width, m.height).data, at = (X, Z, o) => { const i = Math.floor(X - x0), j = Math.floor(Z - z0); return i < 0 || j < 0 || i >= m.width || j >= m.height || px[(j * m.width + i) * 4 + o] > 100; };
  return { tex, canvas: c, blocked: (X, Z) => at(X, Z, 0) || at(X, Z, 2), water: (X, Z) => { const i = Math.floor(X - x0), j = Math.floor(Z - z0); return i >= 0 && j >= 0 && i < m.width && j < m.height && px[(j * m.width + i) * 4 + 2] > 100; } };
}
