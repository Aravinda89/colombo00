import * as THREE from 'three';
import MAP from './map.json';
import { FACADES, tex, asphaltTex, grassTex, pavingTex, waterNormals } from './textures.js';
import { hash, signedArea, reverseRing, centroid, piece, merge, box, cyl, vcMat } from './util.js';
export { MAP };
const V2 = THREE.Vector2;
export const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary']);

// --- geometry buffers -------------------------------------------------------
class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, n, ua, ub, uc, col) { this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.u.push(...ua, ...ub, ...uc); if (col) this.c.push(...col, ...col, ...col); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const UP = [0, 1, 0];
function flatTri(B, ax, az, bx, bz, cx, cz, y = 0, s = .1, col) {
  if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) [bx, bz, cx, cz] = [cx, cz, bx, bz];
  B.tri([ax, y, az], [bx, y, bz], [cx, y, cz], UP, [ax * s, az * s], [bx * s, bz * s], [cx * s, cz * s], col);
}
function flatPoly(B, o, holes = [], y = 0, s = .1, col) {
  const v = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push(new V2(a[i], a[i + 1])); return r; };
  const c = v(signedArea(o) < 0 ? reverseRing(o) : o), h = holes.map(q => v(signedArea(q) > 0 ? reverseRing(q) : q)), all = c.concat(...h);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c, h)) flatTri(B, all[i].x, all[i].y, all[j].x, all[j].y, all[k].x, all[k].y, y, s, col);
}
function ribbon(B, p, w, { off = 0, y = 0, s = .1, cap = false } = {}) {
  const n = p.length / 2, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let d1x = p[i * 2] - p[a * 2], d1z = p[i * 2 + 1] - p[a * 2 + 1], d2x = p[b * 2] - p[i * 2], d2z = p[b * 2 + 1] - p[i * 2 + 1];
    const l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
    if (i === 0) { d1x = d2x / l2; d1z = d2z / l2; } else { d1x /= l1; d1z /= l1; } if (i === n - 1) { d2x = d1x; d2z = d1z; } else { d2x /= l2; d2z /= l2; }
    let tx = d1x + d2x, tz = d1z + d2z; const tl = Math.hypot(tx, tz); if (tl < .2) { tx = d1x; tz = d1z; } else { tx /= tl; tz /= tl; }
    const m = 1 / Math.max(.5, tx * d1x + tz * d1z), nx = tz * m, nz = -tx * m; // points to the left of travel
    L.push(p[i * 2] + nx * (off + w / 2), p[i * 2 + 1] + nz * (off + w / 2)); R.push(p[i * 2] + nx * (off - w / 2), p[i * 2 + 1] + nz * (off - w / 2));
  }
  for (let i = 0; i < n - 1; i++) { const j = i * 2; flatTri(B, L[j], L[j + 1], R[j], R[j + 1], L[j + 2], L[j + 3], y, s); flatTri(B, R[j], R[j + 1], R[j + 2], R[j + 3], L[j + 2], L[j + 3], y, s); }
  if (cap) for (const e of [0, n - 1]) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832, b = (k + 1) / 10 * 6.2832, x = p[e * 2], z = p[e * 2 + 1]; flatTri(B, x, z, x + Math.cos(a) * w / 2, z + Math.sin(a) * w / 2, x + Math.cos(b) * w / 2, z + Math.sin(b) * w / 2, y, s); }
}

// --- street network: used for traffic, directions and "which street am I on" ---
export const graph = (() => {
  const nodes = [], ids = new Map();
  const at = (id, x, z) => { if (!ids.has(id)) { ids.set(id, nodes.length); nodes.push({ x, z, out: [], nb: new Set() }); } return ids.get(id); };
  for (const r of MAP.roads) if (r.nd) for (let i = 0; i + 1 < r.nd.length; i++) {
    const a = at(r.nd[i], r.p[i * 2], r.p[i * 2 + 1]), b = at(r.nd[i + 1], r.p[i * 2 + 2], r.p[i * 2 + 3]); if (a === b) continue;
    const len = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); nodes[a].nb.add(b); nodes[b].nb.add(a);
    if (r.o !== -1) nodes[a].out.push({ a, b, r, len }); if (r.o !== 1) nodes[b].out.push({ a: b, b: a, r, len });
  }
  return { nodes, ids };
})();
const junction = id => { const i = graph.ids.get(id); return i !== undefined && graph.nodes[i].nb.size > 2; };

// segment lookup grid
const CELL = 40, segs = new Map();
for (const r of MAP.roads) for (let i = 0; i + 3 < r.p.length; i += 2) {
  const s = { r, ax: r.p[i], az: r.p[i + 1], bx: r.p[i + 2], bz: r.p[i + 3] };
  for (let cx = Math.floor(Math.min(s.ax, s.bx) / CELL); cx <= Math.floor(Math.max(s.ax, s.bx) / CELL); cx++) for (let cz = Math.floor(Math.min(s.az, s.bz) / CELL); cz <= Math.floor(Math.max(s.az, s.bz) / CELL); cz++) { const k = cx * 4096 + cz; if (!segs.has(k)) segs.set(k, []); segs.get(k).push(s); }
}
export function nearestRoad(x, z, ok = () => true, max = 45) {
  let best = null, bd = max; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of segs.get((cx + i) * 4096 + cz + j) || []) {
    if (!ok(s.r)) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2)), px = s.ax + dx * t, pz = s.az + dz * t, d = Math.max(0, Math.hypot(x - px, z - pz) - s.r.w / 2);
    if (d < bd || (best && d === bd && Math.hypot(x - px, z - pz) < best.c)) { const l = Math.sqrt(l2); bd = d; best = { r: s.r, d, c: Math.hypot(x - px, z - pz), px, pz, dx: dx / l, dz: dz / l }; }
  }
  return best;
}

// --- walkable grid, 1 m cells: 0 free, 1 water, 2 building, 3 edge of the map ---
const [X0, Z0, X1, Z1] = MAP.bounds, GW = Math.ceil(X1 - X0), GH = Math.ceil(Z1 - Z0);
export const SIZE = { X0, Z0, GW, GH };
const trace = (g, a, close = true) => { g.beginPath(); g.moveTo(a[0] - X0, a[1] - Z0); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i] - X0, a[i + 1] - Z0); if (close) g.closePath(); };
const fillRing = (g, o, h = []) => { g.beginPath(); for (const a of [o, ...h]) { g.moveTo(a[0] - X0, a[1] - Z0); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i] - X0, a[i + 1] - Z0); g.closePath(); } g.fill('evenodd'); };
export const solid = b => (b.m || 0) < 2.2;
const grid = (() => {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#f00'; g.fillRect(0, 0, GW, GH); g.fillStyle = '#000'; MAP.land.forEach(a => fillRing(g, a));
  g.fillStyle = '#f00'; MAP.water.forEach(w => fillRing(g, w.o, w.h)); g.fillStyle = '#000'; [...MAP.piers, ...MAP.plazas].forEach(a => fillRing(g, a));
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000'; for (const r of MAP.roads) { g.lineWidth = r.w + 1; trace(g, r.p, false); g.stroke(); }
  g.fillStyle = '#0f0'; for (const b of MAP.buildings) if (solid(b)) fillRing(g, b.p, b.i);
  for (const r of MAP.roads) { g.lineWidth = r.nd ? 4.5 : r.t ? 2.6 : 1.8; trace(g, r.p, false); g.stroke(); } // every mapped way stays passable
  const d = g.getImageData(0, 0, GW, GH).data, o = new Uint8Array(GW * GH); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 1] > 127 ? 2 : d[i * 4] > 127 ? 1 : 0; return o;
})();
export const cellAt = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 3 || j < 3 || i >= GW - 3 || j >= GH - 3 ? 3 : grid[j * GW + i]; };
export function findFree(x, z, r = 1) { for (let d = 0; d < 80; d += 1) for (let a = 0; a < 6.28; a += .5) { const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([i, j]) => cellAt(px + i, pz + j))) return [px, pz]; } return [x, z]; }

// Land beyond the playable area, so the map never ends in a false straight coast.
export const outerLand = new Path2D(); for (const a of MAP.land) { outerLand.moveTo(a[0] - X0, a[1] - Z0); for (let i = 2; i < a.length; i += 2) outerLand.lineTo(a[i] - X0, a[i + 1] - Z0); outerLand.closePath(); }

// --- the paper map used by the minimap and the full map ---
export const mapCanvas = (() => {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH; const g = c.getContext('2d');
  g.fillStyle = '#8fc6d8'; g.fillRect(0, 0, GW, GH); g.fillStyle = '#efe9dc'; MAP.land.forEach(a => fillRing(g, a)); g.fillStyle = '#b5ab98'; MAP.rocks.forEach(a => fillRing(g, a));
  g.fillStyle = '#ecd9a6'; MAP.beach.forEach(a => fillRing(g, a)); g.fillStyle = '#b9d79b'; MAP.green.forEach(a => fillRing(g, a.o)); g.fillStyle = '#8fc6d8'; MAP.water.forEach(w => fillRing(g, w.o, w.h)); g.fillStyle = '#e3dccd'; [...MAP.piers, ...MAP.plazas].forEach(a => fillRing(g, a));
  g.fillStyle = '#d3c8b6'; for (const b of MAP.buildings) if (solid(b)) fillRing(g, b.p, b.i);
  g.lineCap = g.lineJoin = 'round'; const order = ['footway', 'steps', 'path', 'cycleway', 'pedestrian', 'service', 'living_street', 'residential', 'unclassified', 'busway', 'tertiary_link', 'secondary_link', 'primary_link', 'trunk_link', 'tertiary', 'secondary', 'primary', 'trunk'];
  const rs = MAP.roads.slice().sort((a, b) => order.indexOf(a.c) - order.indexOf(b.c)); const stroke = (r, w, s) => { g.strokeStyle = s; g.lineWidth = w; trace(g, r.p, false); g.stroke(); };
  for (const r of rs) if (!r.nd) stroke(r, r.c === 'service' ? 3 : 1.4, r.c === 'service' ? '#fbf8f1' : '#c9b79b');
  for (const r of rs) if (r.nd) stroke(r, r.w + 2.5, '#bfae93'); for (const r of rs) if (r.nd) stroke(r, r.w, r.c.startsWith('trunk') ? '#f6b84c' : r.c.startsWith('primary') ? '#fad27a' : r.c.startsWith('secondary') ? '#fdeaa8' : '#ffffff');
  for (const p of MAP.rail) { g.strokeStyle = '#6b6259'; g.lineWidth = 1.4; trace(g, p, false); g.stroke(); }
  return c;
})();

// --- build the scene ----------------------------------------------------------
const PLASTER = ['#f3ecdf', '#f3e6c8', '#e9dccb', '#e2e8df', '#dbe4ea', '#efd9cd', '#ffffff', '#e8e1d5', '#eedfb8', '#d5ddd0'];
const TINROOF = ['#8b4a36', '#a2543b', '#7a7f80', '#969a98', '#6f5a4c', '#b0674a', '#84897f'];
const AWNING = ['#d2402e', '#1e78b4', '#e8a61c', '#2a9561', '#e2572b'];
const HOTEL = new Set([341982691, 341982692, 341982694, 341982695]), TEMPLE = new Set([1054624853, 1054624854, 1054624855, 1054624856, 1054624857, 1489786377]), STUPA = new Set([1465794695, 1348845597]), SEEMA = new Set([1348845598, 1348845600, 1348845602, 1465813469]);
function look(b, A) {
  const q = hash(b.id % 1e7), q2 = hash(b.id % 1e7 + 5), h = b.h, [x, z] = b.ctr, pick = a => a[Math.floor(q2 * a.length)];
  if (b.id === 340617005) return { st: 'colonial', tint: '#dcc9a3', roof: '#b9a988' };
  if (HOTEL.has(b.id)) return { st: 'colonial', tint: '#fff6e2', roof: '#a8432f', hip: 1 };
  if (TEMPLE.has(b.id)) return { st: 'colonial', tint: '#fbf1d8', roof: '#b4542f', hip: 1 };
  if (SEEMA.has(b.id)) return { st: 'hut', tint: '#c9a27a', roof: '#1f6f86', hip: 2 };
  if (x > -130 && x < 70 && z > -200 && z < 320 && A < 70 && h < 4) return { st: 'stall', tint: '#ffffff', roof: pick(AWNING), hip: 1 };
  if (h > 60) return q < .5 || /Altair|World Trade|WTC|Shangri|Capital/.test(b.n || '') ? { st: 'glass', tint: ['#ffffff', '#dfeef2', '#cfe0e4'][Math.floor(q2 * 3)], roof: '#8f9694' } : { st: 'tower', tint: ['#ffffff', '#f3efe6', '#e6e9ea'][Math.floor(q2 * 3)], roof: '#a5a49e' };
  if (h > 24) return { st: q < .3 ? 'glass' : q < .65 || b.k === 'hotel' || b.k === 'apartments' ? 'tower' : 'office', tint: ['#ffffff', '#f2ead9', '#e4e6e2'][Math.floor(q2 * 3)], roof: '#a29e95' };
  if (/church|mosque|chapel/.test(b.k)) return { st: 'colonial', tint: '#ffffff', roof: '#a2543b', hip: 1 };
  if (z < -560 && x < 520 && h < 22 && q < .5) return { st: 'colonial', tint: pick(['#f7ecd2', '#f2dcc0', '#ffffff', '#ecd8c8']), roof: '#a2543b', hip: 1, front: q2 < .5 };
  if (A < 60 || h < 4) return { st: 'hut', tint: pick(PLASTER), roof: pick(TINROOF), hip: 1 };
  if (h > 13 || A > 1200) return { st: 'office', tint: pick(PLASTER), roof: '#a09b91', front: q < .45 };
  return { st: 'shop', tint: pick(PLASTER), roof: pick(TINROOF), hip: q < .75 ? 1 : 0, front: q2 < .5 };
}
const rgb = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
function walls(B, ring, y0, y1, F, col, shift = 0) { // shift starts on a different bay, so neighbours differ
  const rows = Math.max(1, Math.round((y1 - y0) / F.fh)) / F.rows;
  for (let i = 0, n = ring.length; i < n; i += 2) {
    const ax = ring[i], az = ring[i + 1], bx = ring[(i + 2) % n], bz = ring[(i + 3) % n], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue;
    const s = shift ? (shift + i / 2) % F.cols / F.cols : 0, nm = [(bz - az) / L, 0, -(bx - ax) / L], u = L < F.cw * .55 ? .012 : Math.max(1, Math.round(L / F.cw)) / F.cols;
    B.tri([bx, y0, bz], [ax, y0, az], [ax, y1, az], nm, [s, 0], [s + u, 0], [s + u, rows], col); B.tri([bx, y0, bz], [ax, y1, az], [bx, y1, bz], nm, [s, 0], [s + u, rows], [s, rows], col);
  }
}
function hipRoof(B, q, y, col, rise = .3) {
  const P = i => [q[(i % 4) * 2], q[(i % 4) * 2 + 1]], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const s = len(P(0), P(1)) >= len(P(1), P(2)) ? 0 : 1, a = P(s), b = P(s + 1), c = P(s + 2), d = P(s + 3), W = len(b, c), L = len(a, b), cx = (a[0] + c[0]) / 2, cz = (a[1] + c[1]) / 2;
  const out = p => { const l = Math.hypot(p[0] - cx, p[1] - cz) || 1; return [p[0] + (p[0] - cx) / l * .6, y - .1, p[1] + (p[1] - cz) / l * .6]; };
  const m1 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], m2 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], t = Math.min(.45, W * .42 / L), H = y + Math.min(W * rise, 4.2);
  const r1 = [m1[0] + (m2[0] - m1[0]) * t, H, m1[1] + (m2[1] - m1[1]) * t], r2 = [m2[0] + (m1[0] - m2[0]) * t, H, m2[1] + (m1[1] - m2[1]) * t], [A, Bb, C, D] = [a, b, c, d].map(out);
  const face = (i, j, k) => { const u = new THREE.Vector3(j[0] - i[0], j[1] - i[1], j[2] - i[2]), v = new THREE.Vector3(k[0] - i[0], k[1] - i[1], k[2] - i[2]), n = u.cross(v).normalize(); if (n.y < 0) { n.negate(); [j, k] = [k, j]; } B.tri(i, j, k, n.toArray(), [0, 0], [0, 0], [0, 0], col); };
  face(A, Bb, r1); face(A, r1, r2); face(C, D, r2); face(C, r2, r1); face(Bb, C, r1); face(D, A, r2);
}
const boxOf = a => { let i = 1e9, j = 1e9, k = -1e9, l = -1e9; for (let n = 0; n < a.length; n += 2) { i = Math.min(i, a[n]); k = Math.max(k, a[n]); j = Math.min(j, a[n + 1]); l = Math.max(l, a[n + 1]); } return [i, j, k, j, k, l, i, l]; };

export function buildWorld(scene) {
  const anim = [];
  // Ground is painted back-to-front with depth writes off, so flat layers can never flicker.
  const layer = (B, mat, order) => { mat.depthWrite = false; const m = new THREE.Mesh(B.geo ? B.geo() : B, mat); m.renderOrder = order; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const lam = (color, map = null) => new THREE.MeshLambertMaterial({ color, map });
  // Blend three scales of ripples so open water never shows a repeating tile.
  const ripple = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `vec2 wu = vNormalMapUv; vec3 mapN = (texture2D(normalMap, wu).xyz + texture2D(normalMap, mat2(.8, .6, -.6, .8) * wu * .23).xyz * 1.3 + texture2D(normalMap, mat2(.6, -.8, .8, .6) * wu * .047).xyz * 1.5) / 3.8 * 2.0 - 1.0; mapN.xy *= normalScale * (1. - smoothstep(60., 900., length(vViewPosition)) * .8); normal = normalize(tbn * mapN);`); }; return m; };
  const wn = waterNormals(), sea = new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2); wn.repeat.set(420, 420);
  layer(sea, ripple(new THREE.MeshPhongMaterial({ color: '#2b7285', specular: '#8d9c98', shininess: 46, normalMap: wn, normalScale: new V2(1.1, 1.1) })), -30).position.y = -2.5;
  const foam = new Buf(); for (const [o, w] of [[-3, 5], [-11, 3.2], [-21, 2.2]]) ribbon(foam, MAP.coast, w, { off: o, y: -2.45, s: .06 });
  const foamTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${hash(i) * .42})`; g.beginPath(); g.arc(hash(i + 300) * w, hash(i + 600) * h, 1 + hash(i + 900) * 6, 0, 7); g.fill(); } });
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, blending: THREE.AdditiveBlending, color: '#889' }); layer(foam, foamMat, -29);
  const wall = new Buf(); for (let i = 0; i + 3 < MAP.coast.length; i += 2) { const [ax, az, bx, bz] = MAP.coast.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az) || 1, n = [-(bz - az) / L, 0, (bx - ax) / L]; wall.tri([ax, -2.6, az], [bx, -2.6, bz], [bx, 0, bz], n, [0, 0], [1, 0], [1, 1]); wall.tri([ax, -2.6, az], [bx, 0, bz], [ax, 0, az], n, [0, 0], [1, 1], [0, 1]); }
  layer(wall, new THREE.MeshLambertMaterial({ color: '#7d766a', side: THREE.DoubleSide }), -28);
  const polyLayer = (list, mat, order, s = .1) => { const B = new Buf(); for (const a of list) flatPoly(B, a.o || a, a.h || [], 0, s); if (B.p.length) return layer(B, mat, order); };
  const asphalt = asphaltTex(), paving = pavingTex(), grass = grassTex();
  polyLayer(MAP.land, lam('#b5ae9f', asphalt), -27); polyLayer(MAP.rocks, lam('#8d8577', asphalt), -27); polyLayer(MAP.beach, lam('#e6cf9c', asphalt), -26);
  polyLayer(MAP.green, lam('#86985a', grass), -25, .14); polyLayer(MAP.green.filter(g => g.k), lam('#93a964', grass), -24, .14);
  const lakeN = wn.clone(); lakeN.repeat.set(.6, .6); polyLayer(MAP.water, ripple(new THREE.MeshPhongMaterial({ color: '#5b7a6b', specular: '#7d8c86', shininess: 60, normalMap: lakeN, normalScale: new V2(.5, .5) })), -23);
  polyLayer([...MAP.piers, ...MAP.plazas], lam('#cbbfa9', paving), -22, .25); polyLayer(MAP.platforms, lam('#b9b2a4', paving), -17, .25);

  const walk = new Buf(), foot = new Buf(), svc = new Buf(), road = new Buf(), paint = new Buf(), ballast = new Buf(), steel = new Buf();
  for (const r of MAP.roads) {
    if (r.nd) { if (r.c !== 'living_street') ribbon(walk, r.p, r.w + (MAJOR.has(r.c) ? 5 : 2.2), { cap: true, s: .25 }); ribbon(road, r.p, r.w, { cap: true, s: .12 }); }
    else if (r.c === 'service' || r.c === 'busway') ribbon(svc, r.p, r.w, { cap: true, s: .12 }); else ribbon(foot, r.p, r.w, { cap: true, s: .25 });
  }
  // lane paint, skipped close to junctions
  const quad = (x, z, dx, dz, len, w) => { const nx = dz * w / 2, nz = -dx * w / 2, ex = dx * len / 2, ez = dz * len / 2; flatTri(paint, x - ex + nx, z - ez + nz, x - ex - nx, z - ez - nz, x + ex + nx, z + ez + nz); flatTri(paint, x - ex - nx, z - ez - nz, x + ex - nx, z + ez - nz, x + ex + nx, z + ez + nz); };
  for (const r of MAP.roads) if (r.nd && r.w >= 5.5) {
    const lanes = r.l || (r.o ? (r.w > 7 ? 2 : 1) : 2), offs = []; for (let i = 1; i < lanes; i++) offs.push(-r.w / 2 + r.w * i / lanes); if (!r.o && lanes % 2) offs.splice(0, offs.length, 0);
    let run = 0;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3], L = Math.hypot(bx - ax, bz - az); if (L < .1) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, j0 = junction(r.nd[i / 2]), j1 = junction(r.nd[i / 2 + 1]);
      for (let d = (6 - run % 6) % 6; d < L; d += 6) { if ((j0 && d < 11) || (j1 && L - d < 11)) continue; const x = ax + dx * d, z = az + dz * d; for (const o of offs) quad(x + dz * o, z - dx * o, dx, dz, 2.6, .16);
        if (r.o && MAJOR.has(r.c) && Math.round((run + d) / 6) % 9 === 4) { const s = r.o; quad(x, z, dx, dz, 2.4, .22); const tx = x + dx * s * 2.4, tz = z + dz * s * 2.4, qx = x + dx * s, qz = z + dz * s; flatTri(paint, tx, tz, qx + dz * .6, qz - dx * .6, qx - dz * .6, qz + dx * .6); } }
      run += L;
    }
  }
  for (const [x, z, dx, dz, w] of MAP.zebra) for (let o = -w / 2 + .5; o < w / 2; o += 1.1) quad(x + dz * o, z - dx * o, dx, dz, 3, .55);
  for (const p of MAP.rail) { ribbon(ballast, p, 3.1, { s: .5 }); ribbon(steel, p, .13, { off: .84 }); ribbon(steel, p, .13, { off: -.84 }); }
  layer(walk, lam('#c4bcae', paving), -21); layer(foot, lam('#d3c5aa', paving), -20); layer(svc, lam('#8d8b86', asphalt), -19); layer(ballast, lam('#85796b', asphalt), -18); layer(steel, lam('#c9ccce'), -17);
  layer(road, lam('#5a5c5f', asphalt), -16); layer(paint, lam('#eeeade'), -15);

  // buildings, merged by facade style and 400 m tile
  const bufs = new Map(), get = (st, x, z) => { const k = st + '|' + Math.floor(x / 400) + '|' + Math.floor(z / 400); if (!bufs.has(k)) bufs.set(k, new Buf()); return bufs.get(k); };
  for (const b of MAP.buildings) {
    if (STUPA.has(b.id)) continue; // modelled by hand in landmarks.js
    b.ctr = centroid(b.p); const sa = signedArea(b.p), A = Math.abs(sa), ring = sa < 0 ? reverseRing(b.p) : b.p, holes = (b.i || []).map(q => signedArea(q) > 0 ? reverseRing(q) : q), S = look(b, A), y0 = b.m || 0, col = rgb(S.tint), roofC = rgb(S.roof), [x, z] = b.ctr;
    const thin = y0 > 0 && b.h - y0 < 1, bay = 1 + b.id % 4, B = get(thin ? 'roof' : S.st, x, z), R = get('roof', x, z); let base = y0;
    if (S.front && !y0 && b.h > 3.4 && S.st !== 'front') { base = b.h < 5 ? b.h - .4 : 3.6; for (const q of [ring, ...holes]) walls(get('front', x, z), q, 0, base, FACADES.front, [1, 1, 1], bay); }
    for (const q of [ring, ...holes]) if (b.h > base) walls(B, q, base, b.h, thin ? { cw: 9, fh: 9, cols: 1, rows: 1 } : FACADES[S.st], thin ? roofC : col, S.st === 'stall' ? bay : 0);
    if (thin) for (const [k] of [[0]]) for (let i = 0; i < ring.length; i += Math.max(2, Math.floor(ring.length / 8) * 2)) { const px = ring[i] * .94 + x * .06, pz = ring[i + 1] * .94 + z * .06; walls(R, [px - .12, pz - .12, px + .12, pz - .12, px + .12, pz + .12, px - .12, pz + .12], 0, y0, { cw: 9, fh: 9, cols: 1, rows: 1 }, [.5, .5, .5]); }
    if (S.hip === 2) hipRoof(R, boxOf(ring), b.h, roofC, .5); else if (S.hip && ring.length === 8 && b.h < 24) hipRoof(R, ring, b.h, roofC); else flatPoly(R, ring, holes, b.h, .1, roofC);
    if (b.h > 30 && !y0 && A > 200 && !S.hip) { const k = Math.sqrt(A) * .22, t = [x - k, z - k, x + k, z - k, x + k, z + k, x - k, z + k]; walls(R, t, b.h, b.h + 4, { cw: 9, fh: 9, cols: 1, rows: 1 }, roofC); flatPoly(R, t, [], b.h + 4, .1, roofC); }
  }
  const mats = { roof: vcMat() }; for (const [k, F] of Object.entries(FACADES)) mats[k] = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex(F.px || 512, 512, F.draw) });
  for (const [k, B] of bufs) { const m = new THREE.Mesh(B.geo(), mats[k.split('|')[0]]); m.castShadow = m.receiveShadow = true; scene.add(m); }

  // trees: palms near the sea, spreading rain-trees and others inland
  const leaf = new THREE.IcosahedronGeometry(1, 1), tree = merge([piece(cyl(.16, .28, 3.4, 6), '#6d5541', { p: [0, 1.7, 0] }), piece(leaf, '#4f7a35', { p: [0, 5, 0], s: [2.7, 1.7, 2.7] }), piece(leaf, '#5f8c3f', { p: [1.3, 4.4, .6], s: [1.7, 1.2, 1.7] }), piece(leaf, '#456e30', { p: [-1.2, 4.3, -.7], s: [1.8, 1.2, 1.8] })]);
  const frond = () => { const g = new THREE.BufferGeometry(), v = [], pts = [[0, 0, .05], [1, .35, .34], [2, .1, .36], [3, -.75, .05]]; for (let i = 0; i < 3; i++) { const [a, ya, wa] = pts[i], [b, yb, wb] = pts[i + 1]; for (const s of [1, -1]) v.push(a, ya, 0, b, yb - .12, wb * s, a, ya - .12, wa * s, a, ya, 0, b, yb, 0, b, yb - .12, wb * s); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); return g; };
  const palm = merge([piece(cyl(.12, .2, 3.6, 6), '#8f7d64', { p: [.1, 1.8, 0], r: [0, 0, -.07] }), piece(cyl(.1, .13, 3.6, 6), '#99876c', { p: [.45, 5.2, 0], r: [0, 0, -.12] }), ...Array.from({ length: 10 }, (_, i) => piece(frond(), i % 2 ? '#5c8a3a' : '#4b7a33', { p: [.66, 6.95, 0], r: [0, i * .628, i % 2 ? .18 : -.12] })), piece(new THREE.SphereGeometry(.17, 5, 4), '#7b8f3c', { p: [.8, 6.75, .15] })]);
  const tm = vcMat({ side: THREE.DoubleSide }), cells = new Map();
  for (let i = 0; i < MAP.trees.length; i += 2) { const x = MAP.trees[i], z = MAP.trees[i + 1]; let sea = 1e9; for (let j = 0; j < MAP.coast.length; j += 2) sea = Math.min(sea, Math.hypot(MAP.coast[j] - x, MAP.coast[j + 1] - z)); const k = (sea < 160 ? hash(i) < .8 : hash(i) < .22) ? 'p' : 't', key = k + Math.floor(x / 500) + '|' + Math.floor(z / 500); if (!cells.has(key)) cells.set(key, []); cells.get(key).push([x, z, .8 + hash(i + 1) * .6, hash(i + 2) * 6.28]); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
  for (const [k, l] of cells) { const m = new THREE.InstancedMesh(k[0] === 'p' ? palm : tree, tm, l.length); l.forEach(([x, z, s, a], i) => m.setMatrixAt(i, M.compose(P.set(x, 0, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), Sc.set(s, s * (.9 + hash(i) * .25), s)))); m.castShadow = true; m.computeBoundingSphere(); scene.add(m); }

  // street-name boards at the start of each named street, and bus stops
  const cols = 4, rows = Math.ceil(MAP.names.length / cols), atlas = tex(2048, rows * 64, g => { MAP.names.forEach((n, i) => { const x = i % cols * 512, y = Math.floor(i / cols) * 64; g.fillStyle = '#0e4f8a'; g.fillRect(x, y, 512, 64); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 502, 54); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 34; do g.font = `600 ${s--}px "Segoe UI",Arial,sans-serif`; while (g.measureText(n).width > 478); g.fillText(n, x + 256, y + 34); }); }, { repeat: false });
  const plates = new Buf(), posts = [], placed = [];
  for (const r of MAP.roads) if (r.nd && r.n >= 0) for (const e of [0, r.nd.length - 1]) {
    if (!junction(r.nd[e])) continue; const k = e ? e - 1 : 1; let x = r.p[e * 2], z = r.p[e * 2 + 1], dx = r.p[k * 2] - x, dz = r.p[k * 2 + 1] - z; const L = Math.hypot(dx, dz); if (L < 6) continue; dx /= L; dz /= L;
    x += dx * Math.min(9, L * .8) + dz * (r.w / 2 + 1.3); z += dz * Math.min(9, L * .8) - dx * (r.w / 2 + 1.3); if (cellAt(x, z) || placed.some(p => p[2] === r.n && Math.hypot(p[0] - x, p[1] - z) < 170)) continue; placed.push([x, z, r.n]);
    const u0 = r.n % cols / cols, u1 = u0 + 1 / cols, v1 = 1 - Math.floor(r.n / cols) / rows, v0 = v1 - 1 / rows, w = 1.5, y0 = 2.35, y1 = 2.73;
    for (const s of [1, -1]) { const ax = x - dx * w * s + dz * .04 * s, az = z - dz * w * s - dx * .04 * s, bx = x + dx * w * s + dz * .04 * s, bz = z + dz * w * s - dx * .04 * s, n = [dz * s, 0, -dx * s]; plates.tri([bx, y0, bz], [ax, y0, az], [ax, y1, az], n, [u0, v0], [u1, v0], [u1, v1]); plates.tri([bx, y0, bz], [ax, y1, az], [bx, y1, bz], n, [u0, v0], [u1, v1], [u0, v1]); }
    posts.push(piece(cyl(.05, .05, 2.75, 5), '#8a9096', { p: [x, 1.37, z] }));
  }
  scene.add(new THREE.Mesh(plates.geo(), new THREE.MeshBasicMaterial({ map: atlas })));
  for (const [x, z] of MAP.stops) { const n = nearestRoad(x, z, r => r.nd), a = n ? Math.atan2(n.dx, n.dz) : 0, at = (ox, oy, oz) => [x + Math.cos(a) * ox + Math.sin(a) * oz, oy, z - Math.sin(a) * ox + Math.cos(a) * oz]; posts.push(piece(box(1.5, .12, 4.4), '#1f5f9e', { p: at(0, 2.6, 0), r: [0, a, 0] }), piece(box(.1, 2.6, .1), '#d7dadb', { p: at(0, 1.3, 2) }), piece(box(.1, 2.6, .1), '#d7dadb', { p: at(0, 1.3, -2) }), piece(box(.45, .12, 3.4), '#b98a4e', { p: at(0, .5, 0), r: [0, a, 0] }), piece(box(.08, .7, .7), '#f2c022', { p: at(0, 3.05, 2.1), r: [0, a, 0] })); }
  const pm = new THREE.Mesh(merge(posts), vcMat()); pm.castShadow = true; scene.add(pm);
  anim.push(t => { wn.offset.set(t * .012, t * .02); lakeN.offset.set(t * .008, t * .005); foamTex.offset.set(Math.sin(t * .45) * .12, t * .015); foamMat.color.setScalar(.42 + Math.sin(t * .9) * .16); });
  return { anim };
}
