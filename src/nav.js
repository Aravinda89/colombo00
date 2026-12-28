import { graph } from './world.js';
import { wrapA } from './util.js';
const N = graph.nodes;
export function nearestNode(x, z, ok = () => true) { let b = -1, bd = 1e9; for (let i = 0; i < N.length; i++) { const d = (N[i].x - x) ** 2 + (N[i].z - z) ** 2; if (d < bd && ok(i)) { bd = d; b = i; } } return b; }
// Shortest legal drive: respects one-way streets.
export function route(x, z, tx, tz) {
  const s = nearestNode(x, z, i => N[i].out.length), D = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length), heap = [[0, s]]; D[s] = 0;
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
  while (heap.length) { const [d, u] = pop(); if (done[u]) continue; done[u] = 1; for (const e of N[u].out) { const c = d + e.len * (/residential|living/.test(e.r.c) ? 1.5 : 1); if (c < D[e.b]) { D[e.b] = c; prev[e.b] = u; push([c, e.b]); } } }
  const t = nearestNode(tx, tz, i => D[i] < Infinity), path = []; for (let i = t; i >= 0; i = prev[i]) path.unshift(i);
  const pts = path.map(i => ({ x: N[i].x, z: N[i].z, j: N[i].nb.size > 2 })); let L = 0; pts.forEach((p, i) => { if (i) L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.d = L; });
  const at = d => { d = Math.max(0, Math.min(L, d)); let i = 1; while (i < pts.length - 1 && pts[i].d < d) i++; const a = pts[i - 1] || pts[0], b = pts[i] || pts[0], k = (d - a.d) / (b.d - a.d || 1); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
  const turns = []; for (const p of pts) { if (!p.j || p.d < 12 || p.d > L - 12) continue; const a = at(p.d - 14), b = at(p.d + 14), ang = wrapA(Math.atan2(p.x - a.x, p.z - a.z) - Math.atan2(b.x - p.x, b.z - p.z)); if (Math.abs(ang) < .62) continue; const k = ang > 0 ? 'right' : 'left', l = turns.at(-1); if (l && p.d - l.d < 24 && l.k === k) continue; turns.push({ d: p.d, k, x: p.x, z: p.z }); }
  return { pts, len: L, turns, at, end: pts.at(-1), ids: path };
}
export function progress(R, x, z, from = 0) { let best = 1e9, bd = 0; for (let i = 1; i < R.pts.length; i++) { const a = R.pts[i - 1], b = R.pts[i]; if (b.d < from - 30 || a.d > from + 160) continue; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < best) { best = d; bd = a.d + t * Math.sqrt(l2); } } return { d: bd, off: best }; }
