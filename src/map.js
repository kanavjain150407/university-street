// map.js: the round minimap and the big map, both from one picture painted at the start.
import { toPts, inside } from './geom.js';

export function createMap({ data, field, ground, ways, buildings, exits, player, travel }) {
  const S = 2, { x0, z0, W, D } = field, img = document.createElement('canvas'); img.width = W * S; img.height = D * S; const c = img.getContext('2d');
  c.fillStyle = '#d9d4c6'; c.fillRect(0, 0, img.width, img.height); c.globalAlpha = 0.6; c.drawImage(ground.canvas, 0, 0, img.width, img.height); c.globalAlpha = 1;
  const X = x => (x - x0) * S, Z = z => (z - z0) * S;
  for (const b of buildings.records) { c.fillStyle = b.name ? '#a4553f' : '#bdb5a6'; c.strokeStyle = '#0003'; c.beginPath(); for (const r of b.rings) { r.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); c.closePath(); } c.fill('evenodd'); c.stroke(); }
  c.lineCap = 'round'; for (const P of ways.pieces) { if (P.kind === 'ground' || P.kind === 'tunnel') continue; c.strokeStyle = P.k === 'steps' ? '#7a5b2e' : P.k === 'escalator' ? '#2f6e62' : '#fffdf6'; c.lineWidth = Math.max(2, P.hw * 1.5); c.beginPath(); c.moveTo(X(P.a[0]), Z(P.a[2])); c.lineTo(X(P.b[0]), Z(P.b[2])); c.stroke(); }
  const dot = (g, x, y, r, t) => { g.fillStyle = '#143d36'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${r * 1.05}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 0.5); };
  const mini = document.getElementById('mini'), m = mini.getContext('2d'), px = Math.min(devicePixelRatio, 2) * 132; mini.width = mini.height = px;
  function drawMini() {
    const k = px / 150 / S, h = px / 2; m.setTransform(1, 0, 0, 1, 0, 0); m.fillStyle = '#d9d4c6'; m.fillRect(0, 0, px, px); m.translate(h, h); m.rotate(player.state.camYaw); m.scale(k, k); m.drawImage(img, -X(player.pos.x), -Z(player.pos.z));
    m.setTransform(1, 0, 0, 1, 0, 0); const a = player.state.camYaw, e = 150 / px;
    for (const q of exits) { const dx = (q.p[0] - player.pos.x) / e, dz = (q.p[1] - player.pos.z) / e, u = dx * Math.cos(a) - dz * Math.sin(a), v = dx * Math.sin(a) + dz * Math.cos(a); if (Math.hypot(u, v) < h - 8) dot(m, h + u, h + v, px / 17, q.ref); }
    const nx = h - Math.sin(-a) * (h - px / 13), ny = h - Math.cos(-a) * (h - px / 13); m.fillStyle = '#143d36'; m.font = `800 ${px / 11}px system-ui, sans-serif`; m.textAlign = 'center'; m.textBaseline = 'middle'; m.fillText('N', nx, ny);
    m.translate(h, h); m.rotate(-(player.yaw - a)); m.fillStyle = '#e0452e'; m.strokeStyle = '#fff'; m.lineWidth = px / 60; m.beginPath(); m.moveTo(0, -px / 14); m.lineTo(px / 20, px / 18); m.lineTo(0, px / 32); m.lineTo(-px / 20, px / 18); m.closePath(); m.stroke(); m.fill();
  }
  // ---- the big one: drag, zoom, click to go there
  const big = document.getElementById('bigmap'), g = big.getContext('2d'), v = { x: 0, z: 0, k: 1 }; let drag = null; const ptr = new Map();
  const size = () => { const r = big.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); big.width = r.width * d; big.height = r.height * d; return d; };
  const fit = () => Math.max(big.width / W, big.height / D);
  const at = e => { const r = big.getBoundingClientRect(), d = big.width / r.width; return [v.x + ((e.clientX - r.left) * d - big.width / 2) / v.k, v.z + ((e.clientY - r.top) * d - big.height / 2) / v.k]; };
  const clamp = () => { v.k = Math.min(8, Math.max(fit(), v.k)); const w = big.width / 2 / v.k, h = big.height / 2 / v.k; v.x = Math.min(x0 + W - w, Math.max(x0 + w, v.x)); v.z = Math.min(z0 + D - h, Math.max(z0 + h, v.z)); };
  function drawBig() {
    clamp(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#d9d4c6'; g.fillRect(0, 0, big.width, big.height); const k = v.k / S; g.setTransform(k, 0, 0, k, big.width / 2 - X(v.x) * k, big.height / 2 - Z(v.z) * k); g.drawImage(img, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    const d = Math.min(devicePixelRatio, 2), to = (x, z) => [big.width / 2 + (x - v.x) * v.k, big.height / 2 + (z - v.z) * v.k], used = [];
    g.font = `600 ${11.5 * d}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const b of buildings.records.filter(b => b.name).sort((a, c) => (c.box[2] - c.box[0]) * (c.box[3] - c.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]))) { const [x, y] = to((b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2); if (x < 0 || y < 0 || x > big.width || y > big.height) continue; const w = g.measureText(b.name).width / 2 + 4 * d, h = 8 * d; if (used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < u[3] + h)) continue; used.push([x, y, w, h]); g.lineWidth = 3.5 * d; g.strokeStyle = '#fffdf6'; g.strokeText(b.name, x, y); g.fillStyle = '#1d2b28'; g.fillText(b.name, x, y); }
    for (const q of exits) dot(g, ...to(...q.p), 11 * d, q.ref); const [x, y] = to(player.pos.x, player.pos.z); g.fillStyle = '#e0452e'; g.strokeStyle = '#fff'; g.lineWidth = 3 * d; g.beginPath(); g.arc(x, y, 7 * d, 0, 7); g.fill(); g.stroke();
  }
  big.addEventListener('pointerdown', e => { ptr.set(e.pointerId, e); big.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, far: ptr.size > 1 }; });
  big.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const d = big.width / big.getBoundingClientRect().width; if (ptr.size === 2) { const q = [...ptr.entries()].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(o.clientX - q.clientX, o.clientY - q.clientY), b = Math.hypot(e.clientX - q.clientX, e.clientY - q.clientY); v.k *= b / Math.max(1, a); drag.far = true; } else { v.x -= (e.clientX - o.clientX) * d / v.k; v.z -= (e.clientY - o.clientY) * d / v.k; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.far = true; } ptr.set(e.pointerId, e); drawBig(); });
  const up = e => { if (!ptr.delete(e.pointerId) || ptr.size) return; if (!drag.far && e.type === 'pointerup') { const [x, z] = at(e); travel(x, z); } }; big.addEventListener('pointerup', up); big.addEventListener('pointercancel', up);
  big.addEventListener('wheel', e => { const p = at(e); v.k *= e.deltaY > 0 ? 0.85 : 1.18; clamp(); const q = at(e); v.x += p[0] - q[0]; v.z += p[1] - q[1]; drawBig(); e.preventDefault(); }, { passive: false });
  const nameAt = (x, z) => buildings.grid.at(x, z).find(b => b.name && inside(b.rings, x, z))?.name;
  return { drawMini, open() { size(); v.x = player.pos.x; v.z = player.pos.z; v.k = Math.max(fit(), 1.6 * Math.min(devicePixelRatio, 2)); drawBig(); }, nameAt };
}
