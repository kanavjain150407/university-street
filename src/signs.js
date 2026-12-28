// signs.js: each building's name in letters on its wall, on the side people walk past, at the height they walk at.
import * as THREE from 'three';
import { label } from './label.js';
import { inside } from './geom.js';
export function buildSigns(buildings, ways, terrainAt) {
  const group = new THREE.Group(), all = [];
  for (const b of buildings.records) {
    if (!b.name || b.raised) continue; let best = null; const r = b.rings[0];
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 3) continue; const nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      if (buildings.grid.at(mx + nx * 2.5, mz + nz * 2.5).some(o => o !== b && inside(o.rings, mx + nx * 2.5, mz + nz * 2.5))) continue;
      let y = terrainAt(mx + nx * 2, mz + nz * 2), near = 0; for (const d of [2, 5, 8]) for (const P of ways.grid.at(mx + nx * d, mz + nz * d)) { const h = ways.on(P, mx + nx * d, mz + nz * d, 1); if (h !== null) { near = Math.max(near, 12 - d); if (h > y && h < b.top - 4) y = h; } }
      const score = Math.min(L, 30) + near * 2; if (y < b.top - 3.5 && (!best || score > best.score)) best = { score, x: mx, z: mz, nx, nz, y, L }; }
    if (!best) continue;
    const two = b.zh && b.zh !== b.name, m = label(b.name, two ? 0.62 : 0.8, { color: '#f7f3e8', weight: 700, spacing: 0.03, font: '"Avenir Next", "Segoe UI", Roboto, system-ui, sans-serif' }), w = m.geometry.parameters.width, s = Math.min(1, (best.L - 0.6) / w); m.scale.setScalar(Math.max(0.35, s));
    const zh = two ? label(b.zh, 0.62, { color: '#f7f3e8', weight: 600, spacing: 0.08, font: '"PingFang HK", "Microsoft JhengHei", "Noto Sans HK", sans-serif' }) : null, back = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(w, zh?.geometry.parameters.width || 0) + 0.5, two ? 1.75 : 1.25), plate()); if (zh) zh.scale.copy(m.scale); back.scale.copy(m.scale); back.layers.set(1);
    const y = Math.min(best.y + 4, b.top - 0.9); for (const [o, d, up] of [[back, 0.06, 0], [m, 0.09, two ? -0.38 : 0], ...(zh ? [[zh, 0.09, 0.4]] : [])]) { o.position.set(best.x + best.nx * d, y + up * m.scale.y, best.z + best.nz * d); o.rotation.y = Math.atan2(best.nx, best.nz); group.add(o); }
    all.push({ b, objs: zh ? [m, back, zh] : [m, back], x: best.x, z: best.z });
  }
  return { group, update(cam) { for (const s of all) { const v = Math.hypot(s.x - cam.x, s.z - cam.z) < 220; for (const o of s.objs) o.visible = v; } } };
}
import { panelMaterial } from './label.js'; let mat = null;
function plate() { if (!mat) { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = '#1d4a41'; x.fillRect(0, 0, 4, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mat = panelMaterial(t); } return mat; }
