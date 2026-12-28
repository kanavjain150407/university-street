// player.js: walking, and the camera behind you. The skeleton and the figure are the campus toolkit's (rig.js, character.js).
// What is ours is the ground: at every spot there can be several floors (walkways.js), and the one under your feet counts.
import * as THREE from 'three';
import { createCharacter } from './character.js';
import { strideOf } from './rig.js';
import { inside } from './geom.js';
import { STEP } from './walkways.js';

const WALK = 2.9, RUN = 6.4, EYE = 1.5, DROP = 1.3, R = 0.32;

export function createPlayer({ camera, dom, world, look, settings }) {
  const pos = new THREE.Vector3(), char = createCharacter(look), rig = new THREE.Group(); rig.add(char.root);
  const st = { yaw: 0, camYaw: 0, camPitch: -0.14, dist: 4.6, zoom: 4.6, vy: 0, ground: true, v: 0, vx: 0, vz: 0, phase: 0, t: 0, land: 0, on: null, frozen: true };
  const keys = new Set(), input = { mx: 0, mz: 0, run: false };
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
  addEventListener('keydown', e => { if (typing(e)) return; keys.add(e.code); if (e.code === 'Space' && !e.repeat && !st.frozen) { e.preventDefault(); jump(); } });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', e => { if (document.pointerLockElement === dom && !st.frozen) addLook(e.movementX, e.movementY); });
  dom.addEventListener('wheel', e => { st.zoom = THREE.MathUtils.clamp(st.zoom * (1 + Math.sign(e.deltaY) * 0.12), 1.6, 14); e.preventDefault(); }, { passive: false });
  function addLook(dx, dy) { const s = 0.0025 * settings.sensitivity; st.camYaw -= dx * s; st.camPitch = THREE.MathUtils.clamp(st.camPitch - dy * s * (settings.invertY ? -1 : 1), -1.25, 0.8); }
  function jump() { if (st.ground) { st.vy = 5; st.ground = false; } }

  const { terrainAt, ways, grid } = world, W = world.field;
  // the highest surface your feet can reach from height y
  function groundAt(x, z, y) {
    let g = ways.floorAt(x, z, y); st.probe = ways.found.piece;
    const h = terrainAt(x, z); if (h <= y + (h > y + STEP && ways.pathAt(x, z) ? 1.4 : STEP) && (g === null || h > g) && !ways.holeAt(x, z)) { g = h; st.probe = null; }
    if (g === null || g < y - STEP) for (const b of grid.at(x, z)) if (b.top <= y + STEP && (g === null || b.top > g) && inside(b.rings, x, z)) { g = b.top; st.probe = null; } // a roof, unless a walkway carries you
    return g;
  }
  // may you be here? Walls stop you, except where a walkway goes through them; so does the hill beside a trench
  function free(x, z, y) {
    if (x < W.x0 + 6 || z < W.z0 + 6 || x > W.x0 + W.W - 6 || z > W.z0 + W.D - 6) return false;
    const way = ways.corridor(x, z, y);
    if (way) return true;
    for (const b of grid.at(x, z)) if (y < b.top - STEP && y + 1.7 > b.foot && inside(b.rings, x, z)) return false;
    if (terrainAt(x, z) > y + STEP && !ways.pathAt(x, z)) return false;                        // the hillside itself
    for (const t of world.trunks.at(x, z)) if (Math.hypot(t[0] - x, t[1] - z) < t[2] + 0.2 && Math.abs(terrainAt(x, z) - y) < 1.5) return false;
    return !world.water(x, z);
  }
  function can(x, z) {
    if (!free(x, z, pos.y)) return false;
    if (!st.ground) return true;
    const g = groundAt(x, z, pos.y); return g !== null && g > pos.y - (st.probe && (/steps|escalator|ramp/.test(st.probe.k) || Math.abs(st.probe.a[1] - st.probe.b[1]) > st.probe.L * 0.6) ? 2.6 : DROP); // railings and ledges: you do not walk off them, but you may step down onto a stair
  }
  function step(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18)); dx /= n; dz /= n;
    for (let i = 0; i < n; i++) {
      const fx = Math.sign(dx) * R, fz = Math.sign(dz) * R, l = Math.hypot(dx, dz) || 1, ok = (a, b) => can(pos.x + a, pos.z + b) && can(pos.x + a + dx / l * R, pos.z + b + dz / l * R);
      if (ok(dx, dz)) { pos.x += dx; pos.z += dz; } else if (Math.abs(dx) > 1e-5 && can(pos.x + dx + fx, pos.z)) pos.x += dx; else if (Math.abs(dz) > 1e-5 && can(pos.x, pos.z + dz + fz)) pos.z += dz; else return;
      if (st.ground) { const g = groundAt(pos.x, pos.z, pos.y); if (g !== null) pos.y = g; }
    }
  }
  function place(x, z, y = null, yaw = null) { // y: near this height; otherwise the ground
    pos.set(x, 0, z); const g = groundAt(x, z, y === null ? terrainAt(x, z) + 0.1 : y + 0.4); pos.y = g ?? terrainAt(x, z); st.vy = st.v = st.vx = st.vz = 0; st.ground = true; if (yaw !== null) st.yaw = st.camYaw = yaw; st.shownY = pos.y;
  }
  const fwd = new THREE.Vector3(), pivot = new THREE.Vector3(), want = new THREE.Vector3();
  function update(dt) {
    st.t += dt; const x0 = pos.x, z0 = pos.z; let mx = input.mx, mz = input.mz;
    if (!st.frozen) { if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1; } else mx = mz = 0;
    const amt = Math.min(1, Math.hypot(mx, mz)), run = input.run || keys.has('ShiftLeft') || keys.has('ShiftRight'), top = (run ? RUN : WALK) * amt;
    if (amt > 0.05) { const a = Math.atan2(-mx, -mz) + st.camYaw; const tx = -Math.sin(a) * top, tz = -Math.cos(a) * top, k = 1 - Math.exp(-dt * 11); st.vx += (tx - st.vx) * k; st.vz += (tz - st.vz) * k; let d = a - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * (1 - Math.exp(-dt * 12)); }
    else { const k = Math.exp(-dt * 12); st.vx *= k; st.vz *= k; }
    let mvx = st.vx * dt, mvz = st.vz * dt;
    if (st.ground && st.on?.k === 'escalator') { const s = st.on.dir * 0.65 * dt; mvx += st.on.dx * s; mvz += st.on.dz * s; }  // it carries you
    if (Math.hypot(mvx, mvz) > 1e-5) step(mvx, mvz);
    if (st.ground) { const g = groundAt(pos.x, pos.z, pos.y); st.on = st.probe; if (g === null || g < pos.y - 0.7) st.ground = false; else pos.y = g; }
    if (!st.ground) { st.on = null; st.vy -= 14 * dt; const y1 = pos.y + st.vy * dt, g = st.vy < 0 ? groundAt(pos.x, pos.z, pos.y) : null; if (g !== null && y1 <= g) { pos.y = g; st.ground = true; st.land = Math.min(1, -st.vy / 8); st.vy = 0; } else pos.y = y1; if (pos.y < terrainAt(pos.x, pos.z) - 40) place(pos.x, pos.z); }
    const moved = Math.hypot(pos.x - x0, pos.z - z0), riding = st.on?.k === 'escalator' && amt < 0.05; st.v += ((riding ? 0 : moved / Math.max(dt, 1e-4)) - st.v) * (1 - Math.exp(-dt * 14));
    if (!riding) st.phase = (st.phase + moved / strideOf(Math.max(0.4, st.v))) % 1; st.land = Math.max(0, st.land - dt * 4.5);
    char.pose({ mode: st.ground ? 'walk' : 'air', phase: st.phase, speed: st.v < 0.12 ? 0 : st.v, move: 0, t: st.t, vy: st.vy, land: st.land, look: 0, stance: 0 }, dt);
    st.shownY += (pos.y - st.shownY) * (1 - Math.exp(-dt * 16)); if (Math.abs(st.shownY - pos.y) > 1.2 || !st.ground) st.shownY = pos.y; // treads do not shake the view
    rig.position.set(pos.x, st.shownY, pos.z); rig.rotation.y = st.yaw; aim(dt);
  }
  // is there something between you and the camera?
  function solid(x, y, z) {
    if (ways.corridor(x, z, y, -0.12, 2.8)) return false;
    if (y < terrainAt(x, z) + 0.2 && !ways.holeAt(x, z)) return true;
    for (const b of grid.at(x, z)) if (y < b.top + 0.3 && y > b.foot - 0.2 && inside(b.rings, x, z)) return true;
    for (const P of ways.grid.at(x, z)) { if (P.kind === 'ground') continue; const h = ways.on(P, x, z); if (h !== null && y < h + 0.12 && y > h - 0.5) return true; }
    return false;
  }
  function aim(dt) {
    pivot.set(pos.x, st.shownY + EYE, pos.z); const cp = Math.cos(st.camPitch); fwd.set(-Math.sin(st.camYaw) * cp, Math.sin(st.camPitch), -Math.cos(st.camYaw) * cp);
    let d = 0.35; for (; d < st.zoom; d += 0.16) if (solid(pivot.x - fwd.x * (d + 0.2), pivot.y - fwd.y * (d + 0.2), pivot.z - fwd.z * (d + 0.2))) break;
    d = Math.min(d, st.zoom); st.dist = d < st.dist ? d : st.dist + (d - st.dist) * (1 - Math.exp(-dt * 5));
    camera.position.copy(pivot).addScaledVector(fwd, -st.dist); camera.lookAt(want.copy(pivot).addScaledVector(fwd, 10)); char.root.visible = st.dist > 0.8;
  }
  return { pos, state: st, rig, char, input, addLook, jump, update, place, groundAt, solid, free, aim, get yaw() { return st.yaw; }, setLook: l => char.setLook(l) };
}
