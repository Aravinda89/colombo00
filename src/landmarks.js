import * as THREE from 'three';
import { MAP } from './world.js';
import { tex } from './textures.js';
import { piece, merge, box, cyl, vcMat, signedArea, reverseRing, hash } from './util.js';
const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export function buildLandmarks(scene) {
  const anim = [], add = (parts, mat = vcMat()) => { const m = new THREE.Mesh(merge(parts), mat); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };

  // Lotus Tower: heights follow the map data (stem to 210 m, bud 210-255 m, mast to 356 m)
  { const L = { p: [1505, 0, -279] }, P = [];
    P.push(piece(lathe([[17, 0], [13, 22], [9.5, 60], [8, 120], [7.6, 200], [9, 212]], 20), '#6d9a5f', L));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; P.push(piece(box(1.1, 200, 1.6), '#88b173', { p: [1505 + Math.cos(a) * 9.2, 104, -279 + Math.sin(a) * 9.2], r: [0, -a, 0] })); }
    P.push(piece(lathe([[8, 207], [15, 213], [20, 222], [21, 231], [18.5, 241], [13, 250], [9, 255], [0, 256]], 32), '#a23f8f', L));
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, lo = i % 2; P.push(piece(new THREE.SphereGeometry(1, 8, 8), lo ? '#7fae62' : '#c25aa6', { p: [1505 + Math.cos(a) * (lo ? 14.5 : 17), lo ? 218 : 233, -279 + Math.sin(a) * (lo ? 14.5 : 17)], r: [0, -a, lo ? -.5 : -.12], s: [2.6, lo ? 13 : 19, 4.6] })); }
    P.push(piece(cyl(5.5, 7, 14, 16), '#d5d9dc', { p: [1505, 262, -279] }), piece(cyl(2.2, 3.6, 27, 12), '#c9ced2', { p: [1505, 282, -279] }), piece(cyl(.5, 1.7, 61, 8), '#d8493c', { p: [1505, 325.5, -279] })); add(P); }

  // Old lighthouse / Chatham Street clock tower, 29 m, standing in the road
  { const x = -208, z = -1131, P = [piece(box(7.5, 1.2, 7.5), '#d8cdb4', { p: [x, .6, z] }), piece(box(5.6, 9, 5.6), '#f1e8d2', { p: [x, 5.6, z] }), piece(box(6.3, .5, 6.3), '#d6c9ab', { p: [x, 10.2, z] }), piece(box(4.9, 9.4, 4.9), '#f5eddb', { p: [x, 15, z] }), piece(box(5.8, .6, 5.8), '#d6c9ab', { p: [x, 19.9, z] }), piece(cyl(2, 2.2, 3.2, 12), '#f7f2e6', { p: [x, 21.8, z] }), piece(cyl(1.7, 1.7, 2.4, 12), '#9fc2c9', { p: [x, 24.5, z] }), piece(cyl(.1, 2.2, 1.7, 12), '#5a6a63', { p: [x, 26.5, z] }), piece(cyl(.06, .06, 2, 5), '#444444', { p: [x, 28.2, z] })];
    for (const y of [4, 8, 13]) for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const w = y < 10 ? 2.81 : 2.46; P.push(piece(box(a ? .1 : 1, 1.9, a ? 1 : .1), '#55635f', { p: [x + a * w, y, z + b * w] })); }
    add(P); const face = tex(256, 256, g => { g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#2d2a26'; g.stroke(); g.translate(128, 128); g.fillStyle = '#2d2a26'; g.font = '600 32px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => g.fillText(n, Math.sin(i * Math.PI / 6) * 95, -Math.cos(i * Math.PI / 6) * 95)); g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(46, 26); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(-10, -80); g.stroke(); }, { repeat: false });
    const fm = new THREE.MeshLambertMaterial({ map: face, alphaTest: .5 }); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), fm); m.position.set(x + Math.sin(i * Math.PI / 2) * 2.5, 17.2, z + Math.cos(i * Math.PI / 2) * 2.5); m.rotation.y = i * Math.PI / 2; scene.add(m); } }

  // Old Parliament: colonnade and entablature wrapped around the mapped footprint
  { const b = MAP.buildings.find(q => q.id === 340617005), r = signedArea(b.p) < 0 ? reverseRing(b.p) : b.p, P = [];
    for (let i = 0; i < r.length; i += 2) { const ax = r[i], az = r[i + 1], bx = r[(i + 2) % r.length], bz = r[(i + 3) % r.length], L = Math.hypot(bx - ax, bz - az); if (L < 12) continue; const dx = (bx - ax) / L, dz = (bz - az) / L, n = Math.round((L - 2) / 3.8), rot = Math.atan2(-dz, dx);
      const at = (d, o, y) => [ax + dx * d + dz * o, y, az + dz * d - dx * o]; for (let k = 0; k <= n; k++) P.push(piece(cyl(.42, .5, b.h - 2.6, 10), '#ead9b6', { p: at(1 + (L - 2) * k / n, 1.6, (b.h - 2.6) / 2 + .9) })); P.push(piece(box(L + 2.4, 1.9, 2.6), '#dcc9a3', { p: at(L / 2, 1.2, b.h - .75), r: [0, rot, 0] }), piece(box(L + 3, .9, 3.4), '#cdbb95', { p: at(L / 2, 1.4, .45), r: [0, rot, 0] })); } add(P); }

  // The mapped stupas at Gangaramaya and Seema Malaka
  for (const [x, z, r] of [[1327.5, 882.4, 3.6], [1096.4, 864.3, 1.9]]) { const P = [[r * 1.15, 0], [r * 1.15, r * .18], [r * 1.02, r * .2], [r, r * .55], [r * .86, r * 1.02], [r * .5, r * 1.36], [r * .3, r * 1.44]], L = { p: [x, 0, z] }; add([piece(lathe(P, 28), '#fbfaf5', L), piece(box(r * .56, r * .34, r * .56), '#f4efe0', { p: [x, r * 1.55, z] }), piece(cyl(.02, r * .17, r * 1.1, 10), '#d9a62e', { p: [x, r * 2.25, z] })]); }

  // National flag on the Green
  { const x = -36, z = -2; add([piece(cyl(.12, .3, 34, 8), '#eceff0', { p: [x, 17, z] }), piece(cyl(1.4, 1.8, 1, 12), '#d9d2c4', { p: [x, .5, z] })]);
    const ft = tex(512, 256, (g, w, h) => { g.fillStyle = '#f7b718'; g.fillRect(0, 0, w, h); g.fillStyle = '#00534e'; g.fillRect(16, 16, 58, h - 32); g.fillStyle = '#df7500'; g.fillRect(74, 16, 58, h - 32); g.fillStyle = '#8d2029'; g.fillRect(150, 16, w - 166, h - 32); g.fillStyle = '#f7b718'; for (const [a, b] of [[166, 32], [w - 32, 32], [166, h - 32], [w - 32, h - 32]]) { g.beginPath(); g.ellipse(a, b, 8, 11, Math.atan2(h / 2 - b, w * .63 - a) + 1.57, 0, 7); g.fill(); }
      g.save(); g.translate(330, 128); g.beginPath(); g.ellipse(6, 6, 58, 24, 0, 0, 7); g.fill(); g.beginPath(); g.arc(-52, -20, 27, 0, 7); g.fill(); for (const lx of [-40, -14, 34, 56]) g.fillRect(lx, 14, 13, 58); g.lineWidth = 9; g.strokeStyle = '#f7b718'; g.lineCap = 'round'; g.beginPath(); g.moveTo(60, 0); g.bezierCurveTo(100, -10, 64, -52, 96, -62); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(-58, 14); g.lineTo(-92, 2); g.lineTo(-92, -76); g.stroke(); g.restore(); }, { repeat: false });
    const geo = new THREE.PlaneGeometry(9, 4.5, 18, 1).translate(4.5, 0, 0), base = geo.attributes.position.array.slice(), f = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide })); f.position.set(x, 31, z); f.rotation.y = -.35; f.castShadow = true; scene.add(f);
    anim.push(t => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(t * 4 - base[i * 3] * .9) * .09 * base[i * 3]); a.needsUpdate = true; }); }

  // Kites over the Green
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.3, 0, -.9, .2, .1, 0, -1.5, 0, 0, 1.3, 0, 0, -1.5, 0, .9, .2, .1, -.06, -1.5, 0, .06, -1.5, 0, .25, -4.4, 0], 3)); g.computeVertexNormals(); const N = 14, cs = ['#e5342b', '#f4b41a', '#1e8bc3', '#e85d9e', '#38a169', '#ffffff'];
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), o = new THREE.Object3D(), ln = new THREE.BufferGeometry(), lp = new Float32Array(N * 6); ln.setAttribute('position', new THREE.BufferAttribute(lp, 3)); m.frustumCulled = false; for (let i = 0; i < N; i++) m.setColorAt(i, new THREE.Color(cs[i % cs.length])); scene.add(m); const lines = new THREE.LineSegments(ln, new THREE.LineBasicMaterial({ color: '#e8eef0', transparent: true, opacity: .35 })); lines.frustumCulled = false; scene.add(lines);
    anim.push(t => { for (let i = 0; i < N; i++) { const gx = -20 + hash(i) * 45, gz = -120 + i * 26, a = t * .4 + i * 1.7, x = gx + 26 + Math.sin(a) * 6, y = 26 + hash(i + 40) * 34 + Math.sin(a * 1.7) * 2.5, z = gz + Math.cos(a * .8) * 7; o.position.set(x, y, z); o.rotation.set(-.35, -1.2 + Math.sin(a) * .3, Math.sin(a * 2.1) * .35); o.scale.setScalar(1.1 + hash(i + 9) * .7); o.updateMatrix(); m.setMatrixAt(i, o.matrix); lp.set([gx, 1.2, gz, x, y, z], i * 6); } m.instanceMatrix.needsUpdate = true; ln.attributes.position.needsUpdate = true; }); }

  // Clouds
  { const ct = tex(256, 128, g => { for (let i = 0; i < 70; i++) { const u = hash(i) * 2 - 1, r = (10 + hash(i + 90) * 24) * (1.15 - Math.abs(u) * .7), x = 128 + u * 88, y = 88 - r * .55 - hash(i + 60) * 34 * (1 - u * u), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); } }, { repeat: false });
    for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: .85, depthWrite: false, fog: false, toneMapped: false })), a = i / 16 * 6.28 + hash(i) * .3, d = 2700 + hash(i + 7) * 700; s.position.set(Math.cos(a) * d, 520 + hash(i + 3) * 620, Math.sin(a) * d); s.scale.set(900 + hash(i + 5) * 700, 300 + hash(i + 6) * 200, 1); scene.add(s); } }
  return { anim };
}
