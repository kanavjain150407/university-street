// report.js: "something is wrong here". Points at whatever is under the crosshair, takes one line of text, keeps it in this
// browser, and opens a pre-filled Google Form in a new tab (config.js) where the player presses Submit. No server of our own.
import { CONFIG } from './config.js';
import { inside } from './geom.js';
const KEY = 'reports-v1', load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }; let kept = load();

export function pick({ camera, player, buildings, ways, terrainAt, field, center, dir }) { // the first thing along the view, from the player outward
  const o = camera.position, skip = player.state.dist + 0.4;
  for (let d = skip; d < 400; d += d < 60 ? 0.2 : 0.6) {
    const x = o.x + dir.x * d, y = o.y + dir.y * d, z = o.z + dir.z * d, hit = (type, id, name) => ({ type, id, name, x, y, z, d });
    if (x < field.x0 || z < field.z0 || x > field.x0 + field.W || z > field.z0 + field.D) return null;
    for (const s of ways.shafts) for (const q of s.doors) if (Math.hypot(q.at[0] - x, q.at[1] - z) < 0.8 && y > q.y && y < q.y + 2.4) return hit('lift', 'lift ' + ways.shafts.indexOf(s), 'Lift');
    if (!ways.corridor(x, z, y, -0.05, 2.8)) for (const b of buildings.grid.at(x, z)) if (y < b.top && y > b.foot && inside(b.rings, x, z)) return { ...hit('building', b.id, b.name || 'Unnamed building'), rec: b };
    for (const P of ways.grid.at(x, z)) { if (P.kind === 'ground') continue; const h = ways.on(P, x, z); if (h !== null && y < h && y > h - 0.4) return hit('walkway', 'walkway ' + P.id, P.seg.n || { bridge: 'Footbridge', steps: 'Stairs', escalator: 'Escalator', ramp: 'Ramp', subway: 'Subway' }[P.k] || 'Walkway'); }
    if (y < terrainAt(x, z) && !ways.holeAt(x, z)) return hit('ground', 'ground', 'The ground here');
  }
  return null;
}
export function describe(t, player, field, center, bbox) {
  const lat = (bbox[1] + bbox[3], center[0] - t.z / 110574), lon = center[1] + t.x / (111320 * Math.cos(center[0] * Math.PI / 180)), p = player.pos;
  return { place: `${t.name} [${t.id}]`, where: `${lat.toFixed(6)}, ${lon.toFixed(6)}, ${t.y.toFixed(1)} m`, view: `v${CONFIG.version} standing ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)} looking ${Math.round(((-player.state.camYaw * 180 / Math.PI) % 360 + 360) % 360)}°` };
}
export function save(r) { kept.push({ ...r, date: new Date().toISOString() }); kept = kept.slice(-200); try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private window: this visit only */ } }
export const formReady = () => /^https:\/\/docs\.google\.com\/forms\//.test(CONFIG.report.form) && !!CONFIG.report.fields.what;
export function formUrl(r) { const u = new URL(CONFIG.report.form.replace(/\?.*$/, '')); u.searchParams.set('usp', 'pp_url'); for (const k in CONFIG.report.fields) if (CONFIG.report.fields[k]) u.searchParams.set(CONFIG.report.fields[k], r[k]); return u.href; }
export const all = () => kept, asText = r => `${r.place}\n${r.what}\n${r.where}\n${r.view}`;
