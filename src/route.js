// route.js: finds the way. The surveyed walkways as a network of points two metres apart; lifts join their stops.
export function createRouter(ways, zero) {
  const N = [], cells = new Map(), E = [];
  const node = p => { const i = Math.floor(p[0] / 1.5), j = Math.floor(p[2] / 1.5); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of cells.get(`${i + a},${j + b}`) || []) { const q = N[k]; if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.9 && Math.abs(q[1] - p[1]) < 0.9) return k; } N.push(p); E.push([]); const key = `${i},${j}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(N.length - 1); return N.length - 1; };
  const join = (a, b, w, k, P) => { if (a === b) return; E[a].push({ to: b, w, k, P }); E[b].push({ to: a, w, k, P }); };
  for (const P of ways.pieces) { const w = Math.hypot(P.a[0] - P.b[0], P.a[1] - P.b[1], P.a[2] - P.b[2]); join(node(P.a), node(P.b), w * (P.k === 'steps' ? 1.5 : 1), P.k, P); }
  const nearest = (x, z, y = null, only = null, far = Infinity) => { let best = -1, d = far; for (let i = 0; i < N.length; i++) { if (only && !only(i)) continue; const e = Math.hypot(N[i][0] - x, N[i][2] - z) + (y === null ? 0 : 3 * Math.abs(N[i][1] - y)); if (e < d) { d = e; best = i; } } return best; };
  for (const s of ways.shafts) { const at = s.doors.map(d => nearest(d.x, d.z, d.y, null, 4)); for (let i = 1; i < at.length; i++) if (at[i] >= 0 && at[i - 1] >= 0) join(at[i - 1], at[i], 20, 'lift', { lift: s, from: i - 1, to: i }); }
  // one way per escalator, where the survey gives it
  const can = (e, stepFree) => !(stepFree && (e.k === 'steps' || e.k === 'escalator'));
  function spread(from, stepFree) { // cheapest way from one point to everywhere
    const D = new Float64Array(N.length).fill(Infinity), B = new Array(N.length), H = [[0, from]]; D[from] = 0;
    const up = i => { while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, down = () => { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } };
    while (H.length) { const [d, i] = H[0], l = H.pop(); if (H.length) { H[0] = l; down(); } if (d > D[i]) continue; for (const e of E[i]) if (can(e, stepFree)) { const w = d + e.w; if (w < D[e.to]) { D[e.to] = w; B[e.to] = { from: i, e }; H.push([w, e.to]); up(H.length - 1); } } }
    return { D, B };
  }
  // goal: { x, z, y? } or { rec } for a building: any of its doorsteps will do, the easiest to reach wins
  function find(start, goal, stepFree = false) {
    let from = -1, S = null; for (const i of [...N.keys()].map(i => [Math.hypot(N[i][0] - start.x, N[i][2] - start.z) + 3 * Math.abs(N[i][1] - start.y), i]).sort((a, b) => a[0] - b[0]).slice(0, 12).map(q => q[1])) { S = spread(i, stepFree); from = i; let n = 0; for (const d of S.D) if (d < Infinity && ++n > 400) break; if (n > 400) break; } // skip stubs that lead nowhere
    let end = -1, best = Infinity;
    if (goal.rec) { const r = goal.rec.rings[0], edge = (x, z) => { let d = Infinity; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], ex = q[0] - p[0], ez = q[1] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(p[0] + ex * t - x, p[1] + ez * t - z)); } return d; };
      for (const reach of [3, 7, 14, 28]) { for (let i = 0; i < N.length; i++) { const [x, y, z] = N[i], b = goal.rec.box; if (S.D[i] >= best || x < b[0] - reach || x > b[2] + reach || z < b[1] - reach || z > b[3] + reach || y > goal.rec.top - 2 || y < goal.rec.foot - 4) continue; if (edge(x, z) < reach) { best = S.D[i]; end = i; } } if (end >= 0) break; } }
    else end = nearest(goal.x, goal.z, goal.y ?? null, i => S.D[i] < Infinity);
    if (end < 0 || S.D[end] === Infinity) return null; const path = []; for (let i = end; ; i = S.B[i].from) { path.push({ p: N[i], k: i === from ? null : S.B[i].e.k, P: i === from ? null : S.B[i].e.P }); if (i === from) break; } path.reverse();
    let len = 0; path.forEach((q, i) => { if (i) { const a = path[i - 1].p; if (q.k !== 'lift') len += Math.hypot(a[0] - q.p[0], a[2] - q.p[2]); } q.s = len; }); return { path, len, secs: S.D[end] / 1.25, off: goal.rec ? 0 : Math.hypot(N[end][0] - goal.x, N[end][2] - goal.z) };
  }
  // the path as things to do: [{ i: where on the path, text }]
  function say(R, placeAt, liftName) {
    const out = [], P = R.path, dir = (a, b) => Math.atan2(P[b].p[0] - P[a].p[0], -(P[b].p[2] - P[a].p[2])); let was = null;
    for (let i = 1; i < P.length; i++) { const k = P[i].k;
      if (k === 'lift') { const e = P[i], up = e.p[1] > P[i - 1].p[1], n = liftName(e.P.lift, e.p[1]); if (P[i + 1]?.k !== 'lift') out.push({ i: i - 1, text: `Take the lift ${up ? 'up' : 'down'}${n ? ` to ${n}` : ''}`, lift: true }); }
      else if ((k === 'steps' || k === 'escalator') && P[i - 1].k !== k) { let j = i; while (P[j + 1] && (P[j + 1].k === k || P[j + 2]?.k === k)) j++; const h = Math.round(P[j].p[1] - P[i - 1].p[1]); if (Math.abs(h) >= 1) { out.push({ i: i - 1, text: `${k === 'steps' ? 'Take the stairs' : 'Take the escalator'} ${h > 0 ? 'up' : 'down'}, ${Math.abs(h)} m` }); i = j; } }
      else { const n = placeAt(P[i]); if (n && n !== was) { was = n; if (!out.length || R.path[i].s - R.path[out.at(-1).i].s > 6) out.push({ i, text: `Go through ${n}` }); }
        if (i > 3 && i < P.length - 3 && P[i + 1].k !== 'lift' && P[i - 1].k !== 'lift') { let t = dir(i, i + 3) - dir(i - 3, i); t = Math.atan2(Math.sin(t), Math.cos(t)); if (Math.abs(t) > 0.95 && (!out.length || P[i].s - P[out.at(-1).i].s > 9)) out.push({ i, text: t > 0 ? 'Turn right' : 'Turn left' }); } } }
    return out;
  }
  return { find, say, nodes: N };
}
