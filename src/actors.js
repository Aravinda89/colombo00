import * as THREE from 'three';
import { MAP, graph, MAJOR, cellAt } from './world.js';
import { piece, merge, box, cyl, vcMat, clamp, wrapA, hash } from './util.js';
const wheel = (x, z, r = .3, w = .18) => piece(cyl(r, r, w, 12), '#1c1c1e', { p: [x, r, z], r: [0, 0, Math.PI / 2] });
const W = '#ffffff', G = '#26343c', K = '#1d1f21', S = '#b9bfc2';
// All vehicles face +z. White parts take the paint colour of each vehicle.
export const tukGeo = (W = '#ffffff') => merge([piece(box(1.24, .16, 2.3), K, { p: [0, .36, -.1] }), piece(box(1.3, .62, 1.05), W, { p: [0, .72, -.82] }), piece(box(1.26, .3, .12), K, { p: [0, .5, -1.36] }), piece(box(.98, .5, .3), W, { p: [0, .62, .86], r: [-.16, 0, 0] }), piece(box(.62, .5, .34), W, { p: [0, .62, 1.08], r: [-.3, 0, 0] }), piece(box(1.06, .07, .3), W, { p: [0, .9, .88] }), piece(box(1.04, .62, .03), '#8fb0b8', { p: [0, 1.28, .78], r: [-.22, 0, 0] }), piece(box(1.36, .07, 2.15), '#34383b', { p: [0, 1.76, -.3] }), piece(box(1.2, .06, 1.8), '#3d4246', { p: [0, 1.82, -.3] }), piece(box(1.3, .74, .06), K, { p: [0, 1.4, -1.34] }), ...[-1, 1].flatMap(s => [piece(box(.05, .75, .7), K, { p: [s * .64, 1.4, -1.02] }), piece(box(.05, 1.15, .05), K, { p: [s * .6, 1.2, .7], r: [-.2, 0, 0] }), wheel(s * .56, -.85, .25, .14), piece(box(.1, .09, .05), '#c8211b', { p: [s * .5, .62, -1.42] })]), piece(box(1.1, .16, .5), '#6a3a2a', { p: [0, .86, -.7] }), piece(box(1.1, .45, .12), '#6a3a2a', { p: [0, 1.15, -1] }), piece(box(.5, .14, .4), '#6a3a2a', { p: [0, .82, .12] }), wheel(0, 1.05, .25, .13), piece(new THREE.SphereGeometry(.11, 8, 6), '#fff3c4', { p: [0, .84, 1.24] })]);
const carGeo = () => merge([piece(box(1.68, .55, 4), W, { p: [0, .62, 0] }), piece(box(1.5, .52, 2.1), G, { p: [0, 1.13, -.2] }), piece(box(1.44, .07, 1.7), W, { p: [0, 1.41, -.22] }), piece(box(1.5, .14, .08), S, { p: [0, .5, 2.02] }), ...[-1, 1].flatMap(s => [wheel(s * .76, 1.25), wheel(s * .76, -1.25), piece(box(.34, .15, .06), '#fff6d8', { p: [s * .6, .74, 2.01] }), piece(box(.3, .15, .06), '#c8211b', { p: [s * .62, .74, -2.01] })])]);
const vanGeo = () => merge([piece(box(1.7, 1.25, 4.3), W, { p: [0, 1.05, 0] }), piece(box(1.73, .5, 3.4), G, { p: [0, 1.4, -.15] }), piece(box(1.5, .55, .05), '#5f7a85', { p: [0, 1.38, 2.15] }), piece(box(1.6, .06, 4), W, { p: [0, 1.7, 0] }), ...[-1, 1].flatMap(s => [wheel(s * .76, 1.35), wheel(s * .76, -1.35), piece(box(.3, .16, .06), '#fff6d8', { p: [s * .62, .74, 2.16] })])]);
const busGeo = () => merge([piece(box(2.45, 2.35, 10), W, { p: [0, 1.7, 0] }), piece(box(2.49, .82, 8.9), G, { p: [0, 2.12, -.25] }), piece(box(2.2, 1.05, .06), '#6e8b95', { p: [0, 2.02, 5] }), piece(box(1.7, .34, .07), '#f3c53a', { p: [0, 2.72, 5] }), piece(box(2.49, .16, 10.02), '#f0e6cf', { p: [0, 1.3, 0] }), piece(box(.05, 1.9, 1), K, { p: [1.24, 1.5, 3.9] }), ...[-1, 1].flatMap(s => [wheel(s * 1.1, 3.1, .48, .3), wheel(s * 1.1, -3, .48, .3), piece(box(.34, .22, .06), '#fff6d8', { p: [s * .85, .95, 5.01] }), piece(box(.3, .3, .06), '#c8211b', { p: [s * .95, 1, -5.01] })])]);
const motoGeo = () => merge([wheel(0, .62, .29, .1), wheel(0, -.62, .29, .1), piece(box(.24, .32, .85), W, { p: [0, .68, .02] }), piece(box(.26, .09, .62), K, { p: [0, .86, -.3] }), piece(box(.62, .05, .05), K, { p: [0, 1.06, .46] }), piece(box(.42, .58, .26), '#3f6c94', { p: [0, 1.22, -.16], r: [.14, 0, 0] }), piece(new THREE.SphereGeometry(.17, 8, 7), '#c7cdd0', { p: [0, 1.68, -.08] }), ...[-1, 1].flatMap(s => [piece(box(.1, .1, .6), '#3f6c94', { p: [s * .24, 1.24, .14] }), piece(box(.14, .5, .16), '#2c3238', { p: [s * .18, .68, .06], r: [-.3, 0, 0] })])]);
const TYPES = [
  { k: 'tuk', geo: tukGeo, len: 2.9, v: 8.5, w: 34, paint: ['#c0261f', '#1d6b38', '#1c4f9c', '#e2a31a', '#c0261f', '#22262a'] },
  { k: 'car', geo: carGeo, len: 4.2, v: 10.5, w: 28, paint: ['#f4f5f5', '#d5d8da', '#8f979c', '#23272b', '#7b1f22', '#2b4a6e', '#f4f5f5'] },
  { k: 'van', geo: vanGeo, len: 4.5, v: 9.5, w: 10, paint: ['#f4f5f5', '#c9cdd0', '#3a4a57'] },
  { k: 'bus', geo: busGeo, len: 10.4, v: 8.5, w: 11, paint: ['#c5261d', '#c5261d', '#f2f4f5', '#2a6db5', '#c5261d'] }, // red = SLTB
  { k: 'moto', geo: motoGeo, len: 2, v: 11, w: 17, paint: ['#22262a', '#a3201c', '#1c4f9c'] },
];
const CW = { trunk: 6, primary: 5, secondary: 4, tertiary: 3, unclassified: 1, residential: .7, living_street: .1 }, O = new THREE.Object3D(), C = new THREE.Color();
const laneOff = (e, lane) => { const r = e.r; if (!r.o) return r.w / 4; const n = Math.max(1, Math.min(4, r.l || (r.w > 7 ? 2 : 1))); return r.w / 2 - r.w * ((lane % n) + .5) / n; };
export class Traffic {
  constructor(scene, max = 78) {
    this.v = []; this.max = max; const mat = vcMat();
    this.mesh = TYPES.map(t => { const m = new THREE.InstancedMesh(t.geo(), mat, max); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.setColorAt(0, C.set('#fff')); scene.add(m); return m; });
  }
  spawn(px, pz, near) {
    for (let k = 0; k < 24; k++) {
      const n = graph.nodes[Math.random() * graph.nodes.length | 0], d = Math.hypot(n.x - px, n.z - pz); if (d < near || d > 420 || !n.out.length) continue;
      const e = n.out[Math.random() * n.out.length | 0]; if (Math.random() * 6 > (CW[e.r.c] || .8)) continue;
      let q = Math.random() * 100, ti = 0; while ((q -= TYPES[ti].w) > 0 && ti < TYPES.length - 1) ti++; const t = TYPES[ti]; if (t.k === 'bus' && !MAJOR.has(e.r.c)) continue;
      const lane = Math.random() * 4 | 0, dx = (graph.nodes[e.b].x - n.x) / e.len, dz = (graph.nodes[e.b].z - n.z) / e.len, o = laneOff(e, lane), x = n.x + dz * o, z = n.z - dx * o; if (this.v.some(c => Math.hypot(c.x - x, c.z - z) < 13)) continue;
      this.v.push({ ti, t, e, s: 0, sp: t.v * .6, max: t.v * (.8 + Math.random() * .35), lane, x, z, h: Math.atan2(dx, dz), stuck: 0, ghost: 0, paint: t.paint[Math.random() * t.paint.length | 0] }); return;
    }
  }
  next(v) {
    const e = v.e, N = graph.nodes, n = N[e.b], ax = (N[e.b].x - N[e.a].x) / e.len, az = (N[e.b].z - N[e.a].z) / e.len; let best = null, tot = 0;
    for (const o of n.out) { if (o.b === e.a || (v.t.k === 'bus' && !MAJOR.has(o.r.c))) continue; const d = ((N[o.b].x - n.x) * ax + (N[o.b].z - n.z) * az) / o.len, w = Math.exp(d * 2.2) * (CW[o.r.c] || .5); tot += w; if (Math.random() * tot < w) best = o; } return best;
  }
  update(dt, P) {
    const N = graph.nodes; while (this.v.length < this.max) { const n = this.v.length; this.spawn(P.x, P.z, this.warm ? 170 : 25); if (this.v.length === n) break; } this.warm = true;
    for (let i = this.v.length - 1; i >= 0; i--) {
      const v = this.v[i]; if (Math.hypot(v.x - P.x, v.z - P.z) > 470) { this.v.splice(i, 1); continue; }
      const fx = Math.sin(v.h), fz = Math.cos(v.h); let lim = v.max * (CW[v.e.r.c] < 1.5 ? .65 : 1), hit = false;
      const see = (x, z, len, h, isP) => { const dx = x - v.x, dz = z - v.z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx), gap = f - (v.t.len + len) / 2, along = Math.cos(h - v.h); if (f <= 0 || s > (isP ? 1.9 : along > .3 ? 1.5 : 1.9) || gap > 14) return; if (!isP && along < -.3) return; const l = gap < 1.6 ? 0 : (gap - 1.6) * 1.1; if (l < lim) { lim = l; if (l < .3) hit = true; } };
      if (v.ghost <= 0) for (const c of this.v) if (c !== v && Math.abs(c.x - v.x) < 24 && Math.abs(c.z - v.z) < 24) see(c.x, c.z, c.t.len, c.h, false);
      const before = hit; hit = false; if (v.ghost <= 0) see(P.x, P.z, P.len, P.h, true); v.blockedByPlayer = hit; hit = hit || before; v.ghost -= dt;
      // Waiting on the player: honk, then squeeze past so nobody is ever stuck nose to nose.
      if (v.blockedByPlayer && v.sp < .3) { v.wait = (v.wait || 0) + dt; if (v.wait > 2.5 && !v.honked) { v.honked = true; this.onHonk?.(); } if (v.wait > 6) { v.ghost = 4; v.wait = 0; v.honked = false; } } else if (!v.blockedByPlayer) { v.wait = 0; v.honked = false; }
      if (v.sp < .25 && !v.blockedByPlayer) { v.stuck += dt; if (v.stuck > 3.5 + hash(i) * 3) { v.ghost = 2.5; v.stuck = 0; } } else v.stuck = 0;
      let dx = (N[v.e.b].x - N[v.e.a].x) / v.e.len, dz = (N[v.e.b].z - N[v.e.a].z) / v.e.len; const turn = Math.abs(wrapA(Math.atan2(dx, dz) - v.h)); if (turn > .35) lim = Math.min(lim, 4.5);
      v.sp += clamp(lim - v.sp, -14 * dt, 3.2 * dt); if (v.sp < 0) v.sp = 0; v.s += v.sp * dt; let gone = false;
      while (v.s > v.e.len) { const n = this.next(v); if (!n) { gone = true; break; } v.s -= v.e.len; v.e = n; } if (gone) { this.v.splice(i, 1); continue; }
      const a = N[v.e.a], o = laneOff(v.e, v.lane); dx = (N[v.e.b].x - a.x) / v.e.len; dz = (N[v.e.b].z - a.z) / v.e.len;
      const k = 1 - Math.exp(-Math.max(.6, v.sp) * .55 * dt); v.x += v.sp * dt * Math.sin(v.h) * .35; v.z += v.sp * dt * Math.cos(v.h) * .35; v.x += (a.x + dx * v.s + dz * o - v.x) * k; v.z += (a.z + dz * v.s - dx * o - v.z) * k; v.h += wrapA(Math.atan2(dx, dz) - v.h) * (1 - Math.exp(-Math.min(v.sp, 6) * .75 * dt));
    }
    const cnt = TYPES.map(() => 0); for (const v of this.v) { const m = this.mesh[v.ti], j = cnt[v.ti]++; O.position.set(v.x, 0, v.z); O.rotation.set(0, v.h, 0); O.scale.setScalar(1); O.updateMatrix(); m.setMatrixAt(j, O.matrix); m.setColorAt(j, C.set(v.paint)); }
    this.mesh.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
}

// --- people -------------------------------------------------------------------
const limb = (r, h) => new THREE.CapsuleGeometry(r, h - r * 2, 3, 8).translate(0, -h / 2 + r * .6, 0);
const PARTS = { torso: new THREE.CapsuleGeometry(.19, .3, 3, 8).scale(1.12, 1, .72).translate(0, 1.16, 0), hips: cyl(.185, .165, .3, 10).scale(1, 1, .8).translate(0, .87, 0), skirt: cyl(.2, .31, .78, 10).translate(0, .52, 0), head: new THREE.SphereGeometry(.125, 10, 8).scale(1, 1.18, 1.02).translate(0, 1.6, 0), hair: new THREE.SphereGeometry(.134, 12, 8, 0, 6.3, 0, 1.5).rotateX(-.42).scale(1, 1.13, 1.04).translate(0, 1.615, -.012), armL: limb(.048, .6), armR: limb(.048, .6), legL: limb(.076, .84), legR: limb(.076, .84) };
const JOINT = { armL: [.25, 1.36], armR: [-.25, 1.36], legL: [.095, .8], legR: [-.095, .8] };
const SKIN = ['#8a5a3c', '#74492f', '#9c6b48', '#6a4129', '#a97852'], SHIRT = ['#f4f4f0', '#3b78b8', '#d9534a', '#f0b83a', '#5aa469', '#7d5ba6', '#e8e2d0', '#e77fa3', '#2f3f52', '#ffffff'], LOW = ['#2d3440', '#4b4036', '#6c7a89', '#7a2e2e', '#25486b', '#3f5b3a', '#a0522d'];
export function makePerson({ skin = SKIN[0], shirt = '#f2a51e', low = '#2c4a66', pack } = {}) {
  const g = new THREE.Group(), j = {}; for (const [k, geo] of Object.entries(PARTS)) { if (k === 'skirt') continue; const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: k === 'hair' ? '#17120f' : k === 'head' ? skin : k.startsWith('leg') || k === 'hips' ? low : k.startsWith('arm') ? skin : shirt })); m.castShadow = true; if (JOINT[k]) m.position.set(JOINT[k][0], JOINT[k][1], 0); g.add(m); j[k] = m; }
  if (pack) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.125, .16, 4, 10).scale(1.05, 1, .72), new THREE.MeshLambertMaterial({ color: pack })); m.position.set(0, 1.2, -.19); m.castShadow = true; g.add(m); } g.userData.j = j; return g;
}
export const swing = (g, phase, amt) => { const j = g.userData.j, s = Math.sin(phase) * amt; j.legL.rotation.x = s; j.legR.rotation.x = -s; j.armL.rotation.x = -s * .8; j.armR.rotation.x = s * .8; };
const ways = MAP.roads.filter(r => r.c !== 'steps' && !r.b && !/link|trunk/.test(r.c) && r.p.length >= 4 || r.c === 'trunk').map(r => { let L = 0; const d = [0]; for (let i = 2; i < r.p.length; i += 2) d.push(L += Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1])); return { r, d, L }; }).filter(w => w.L > 18);
export class Crowd {
  constructor(scene, max = 95) {
    this.max = max; this.p = []; this.fixed = []; this.mesh = {}; const mat = new THREE.MeshLambertMaterial({ color: '#fff' });
    for (const [k, geo] of Object.entries(PARTS)) { const m = new THREE.InstancedMesh(geo, mat, max + 60); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.setColorAt(0, C.set('#fff')); scene.add(m); this.mesh[k] = m; }
  }
  person(o) { const r = Math.random, f = r() < .48, pick = a => a[r() * a.length | 0]; return { skin: pick(SKIN), shirt: pick(SHIRT), low: pick(LOW), skirt: f ? r() < .7 : r() < .3, long: f, size: f ? .93 + r() * .06 : .97 + r() * .09, ph: r() * 6, dodge: 0, ...o }; }
  stand(x, z, h, o = {}) { this.fixed.push(this.person({ x, z, h, sp: 0, still: true, ...o })); return this.fixed.at(-1); }
  update(dt, P) {
    for (let k = 0; k < 6 && this.p.length < this.max; k++) { const w = ways[Math.random() * ways.length | 0], s = Math.random() * w.L, i = Math.max(0, w.d.findIndex(d => d > s) - 1), d = Math.hypot(w.r.p[i * 2] - P.x, w.r.p[i * 2 + 1] - P.z); if (d > 190 || (this.warm && d < 60)) { k -= .97; continue; } this.p.push(this.person({ w, s, dir: Math.random() < .5 ? 1 : -1, off: (Math.random() < .5 ? 1 : -1) * (w.r.nd ? w.r.w / 2 + .9 + Math.random() * .7 : Math.random() * .7), sp: .95 + Math.random() * .55, x: w.r.p[i * 2], z: w.r.p[i * 2 + 1], h: 0, fresh: true })); }
    this.warm = true; const all = this.fixed.filter(p => Math.hypot(p.x - P.x, p.z - P.z) < 230), cnt = {}; for (const k in PARTS) cnt[k] = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const p = this.p[i], { r, d, L } = p.w; p.s += p.sp * p.dir * dt; if (p.s < 0 || p.s > L) { p.dir *= -1; p.off *= -1; p.s = clamp(p.s, 0, L); } let j = 1; while (j < d.length - 1 && d[j] < p.s) j++;
      const ax = r.p[j * 2 - 2], az = r.p[j * 2 - 1], l = d[j] - d[j - 1] || 1, dx = (r.p[j * 2] - ax) / l, dz = (r.p[j * 2 + 1] - az) / l, t = p.s - d[j - 1]; let o = p.off; if (cellAt(ax + dx * t + dz * o, az + dz * t - dx * o)) o = r.nd ? Math.sign(o) * (r.w / 2 - .3) : 0;
      const tx = ax + dx * t + dz * o, tz = az + dz * t - dx * o, k = p.fresh ? 1 : 1 - Math.exp(-3 * dt); p.fresh = false; p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; p.h += wrapA(Math.atan2(dx * p.dir, dz * p.dir) - p.h) * (1 - Math.exp(-6 * dt));
      if (P.fast) { const qx = p.x - P.x, qz = p.z - P.z, q = Math.hypot(qx, qz); const ahead = qx * Math.sin(P.h) + qz * Math.cos(P.h), side = Math.abs(qx * Math.cos(P.h) - qz * Math.sin(P.h)); if (q < 2.2 || (ahead > 0 && ahead < 5 && side < 1.2)) { p.x += qx / (q || 1) * 7 * dt; p.z += qz / (q || 1) * 7 * dt; if (ahead > 0 && side < 1) P.scare = true; } } // people jump clear
      if (Math.hypot(p.x - P.x, p.z - P.z) > 215) { this.p.splice(i, 1); continue; } p.ph += dt * p.sp * 5.2; all.push(p);
    }
    const base = new THREE.Matrix4(), m = new THREE.Matrix4(), rx = new THREE.Matrix4();
    for (const p of all) {
      O.position.set(p.x, 0, p.z); O.rotation.set(0, p.h, 0); O.scale.setScalar(p.size); O.updateMatrix(); base.copy(O.matrix); const s = p.still ? 0 : Math.sin(p.ph) * .5; if (p.still) p.ph += dt;
      for (const k in PARTS) { if ((k === 'hips' && p.skirt) || (k === 'skirt' && !p.skirt)) continue; const J = JOINT[k], M = this.mesh[k], n = cnt[k]; if (n >= this.max + 58) continue; cnt[k]++; m.copy(base); if (J) { const a = k === 'legL' ? s : k === 'legR' ? -s : k === 'armL' ? -s * .8 + (p.still ? Math.sin(p.ph * .8) * .08 : 0) : s * .8 - (p.wave ? 2.5 + Math.sin(p.ph * 6) * .25 : 0); m.multiply(rx.makeRotationX(p.skirt && k.startsWith('leg') ? a * .45 : a).setPosition(J[0], J[1], 0)); } M.setMatrixAt(n, m); M.setColorAt(n, C.set(k === 'hair' ? '#17120f' : k === 'head' || (k.startsWith('leg') && p.skirt) || k.startsWith('arm') ? p.skin : k.startsWith('leg') || k === 'hips' ? p.low : k === 'skirt' ? (p.long ? p.shirt : p.low) : p.shirt)); }
    }
    for (const k in PARTS) { const M = this.mesh[k]; M.count = cnt[k]; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; }
  }
}
