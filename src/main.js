import * as THREE from 'three';
import { MAP, buildWorld, cellAt, findFree, nearestRoad, graph } from './world.js';
import { buildLandmarks } from './landmarks.js';
import { Traffic, Crowd, makePerson, swing, tukGeo } from './actors.js';
import { Missions, compass } from './missions.js';
import { PLACES, areaAt } from './content.js';
import { route } from './nav.js';
import { clamp, wrapA, vcMat } from './util.js';
import * as ui from './ui.js';
import * as snd from './audio.js';
const canvas = ui.$('#c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(ratio); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .3, 5200); scene.fog = new THREE.Fog('#cfdfe2', 500, 3300);
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 620 }); sun.shadow.bias = -.0004; scene.add(hemi, sun, sun.target); // no normalBias: it tears the shadows of low things like tuk-tuks
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 top,low,sunC,sunD;varying vec3 d;void main(){vec3 n=normalize(d);float h=pow(1.-max(n.y,0.),3.2);vec3 c=mix(top,low,h);float s=max(dot(n,sunD),0.);c+=sunC*(pow(s,900.)*3.+pow(s,24.)*.28+pow(s,5.)*.12);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 16), skyMat); sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);
const sunDir = new THREE.Vector3(), LOOKS = [{ d: [-.62, .66, .42], sun: '#fff0d2', si: 3.05, sky: '#eaf0f2', gr: '#c2b295', hi: 2.5, top: '#3f8fc9', low: '#cfe3ea', fog: '#c9dde3', sc: '#ffe9b8', ex: 1.02 }, { d: [-.93, .17, .2], sun: '#ff9d54', si: 3.3, sky: '#f6d3c2', gr: '#97807a', hi: 2, top: '#4a6fa8', low: '#f7b98a', fog: '#e9b796', sc: '#ff9a45', ex: .98 }]; let lookI = 0;
function setLook(i) { lookI = i; const L = LOOKS[i]; sunDir.set(...L.d).normalize(); sun.color.set(L.sun); sun.intensity = L.si; hemi.color.set(L.sky); hemi.groundColor.set(L.gr); hemi.intensity = L.hi; skyMat.uniforms.top.value.set(L.top); skyMat.uniforms.low.value.set(L.low); skyMat.uniforms.sunC.value.set(L.sc); skyMat.uniforms.sunD.value.copy(sunDir); scene.fog.color.set(L.fog); renderer.toneMappingExposure = L.ex; }
setLook(0);

const world = buildWorld(scene), marks = buildLandmarks(scene), anim = [...world.anim, ...marks.anim], traffic = new Traffic(scene), crowd = new Crowd(scene);
const me = makePerson({ shirt: '#f2a51e', low: '#2c4a66', pack: '#1f6f78' }); scene.add(me);
const tuk = new THREE.Group(), body = new THREE.Mesh(tukGeo('#c8261e'), vcMat()); body.castShadow = true; tuk.add(body); scene.add(tuk);
const driver = makePerson({ shirt: '#f2a51e', low: '#2c4a66' }), rider = makePerson({ shirt: '#e77fa3', low: '#2d3440' }); for (const [p, z] of [[driver, .12], [rider, -.62]]) { p.position.set(0, .06, z); p.scale.setScalar(.92); p.userData.j.legL.rotation.x = p.userData.j.legR.rotation.x = -1.3; p.userData.j.armL.rotation.x = p.userData.j.armR.rotation.x = p === driver ? -1.1 : -.5; tuk.add(p); }
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb32c', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false, fog: false })); beacon.visible = false; scene.add(beacon);

let saved = {}; try { saved = JSON.parse(localStorage.getItem('colombo00') || '{}'); } catch { /* storage may be blocked */ }
const S = { x: -8, z: 62, h: Math.PI, yaw: Math.PI + .25, pitch: .13, drive: false, step: saved.step || '', found: new Set(saved.found), phrases: new Set(saved.phrases), mark: null, route: null, tuk: { x: 0, z: 0, h: 0, v: 0, st: 0 }, save() { try { localStorage.setItem('colombo00', JSON.stringify({ step: S.step, found: [...S.found], phrases: [...S.phrases] })); } catch { /* fine */ } } };
[S.x, S.z] = findFree(S.x, S.z);
function toRoad(x, z) { const n = nearestRoad(x, z, r => r.nd, 400) || nearestRoad(S.x, S.z, r => r.nd, 45); if (!n) return null; const s = n.r.o === -1 ? -1 : 1, dx = n.dx * s, dz = n.dz * s, o = n.r.o ? n.r.w / 2 - 1.3 : n.r.w / 4; return { x: n.px + dz * o, z: n.pz - dx * o, h: Math.atan2(dx, dz) }; }
Object.assign(S.tuk, (() => { let b = null, bd = 1e9; for (const r of MAP.roads) if (r.nd && /^Galle (Road|Face Centre Road)$/.test(MAP.names[r.n] || '')) for (let i = 0; i < r.p.length; i += 2) { const d = Math.hypot(r.p[i] - S.x, r.p[i + 1] - S.z); if (d < bd) { bd = d; b = [r.p[i], r.p[i + 1]]; } } return b ? toRoad(...b) : { x: S.x + 6, z: S.z, h: 0 }; })());
S.enterTuk = guest => { S.drive = true; S.guest = guest || S.guest; me.visible = false; S.yaw = S.tuk.h; S.pitch = .2; snd.soft(); };
function leaveTuk() { if (Math.abs(S.tuk.v) > 2) return; const t = S.tuk; t.v = 0; [S.x, S.z] = findFree(t.x + Math.cos(t.h) * 1.7, t.z - Math.sin(t.h) * 1.7, .4); S.drive = false; S.h = t.h; me.visible = true; snd.soft(); }
for (let i = 0; i < 26; i++) { const [x, z] = findFree(-55 + Math.random() * 70, -120 + i * 13, .5); crowd.stand(x, z, Math.random() < .6 ? -1.5 + Math.random() : Math.random() * 6.28); }
const missions = new Missions(S, crowd); traffic.onHonk = snd.horn;

// --- input ---
const K = {}, busy = () => ui.talking() || ui.mapOpen() || ui.bookOpen() || !document.body.classList.contains('playing'); let lookT = 0, drag = null, dist = 1;
addEventListener('keydown', e => {
  const k = e.code; if (!document.body.classList.contains('playing')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); if (e.repeat) return;
  if (ui.talking()) { if (/^(Digit|Numpad)[1-4]$/.test(k)) ui.choose(+k.slice(-1) - 1); return; } if (k === 'KeyM' || (k === 'Escape' && ui.mapOpen())) return ui.bookOpen() || ui.toggleMap(S); if (k === 'KeyJ' || (k === 'Escape' && ui.bookOpen())) return ui.mapOpen() || ui.toggleBook(S); if (busy()) return; K[k] = true;
  if (k === 'KeyE') { const u = missions.use(); if (u) u.f(); else if (S.drive) leaveTuk(); else if (Math.hypot(S.tuk.x - S.x, S.tuk.z - S.z) < 4) S.enterTuk(); }
  if (k === 'KeyH' && S.drive) snd.horn(); if (k === 'KeyL') ui.toggleLabels(); if (k === 'KeyT') setLook(1 - lookI); if (k === 'KeyN') ui.toast(snd.toggleMute() ? 'Sound off' : 'Sound on', 'Press N to switch it back.', '', 1800); if (k === 'KeyF') missions.hunt();
  if (k === 'KeyR') { const p = toRoad(S.tuk.x, S.tuk.z); if (p && S.drive) { Object.assign(S.tuk, p, { v: 0, st: 0 }); S.yaw = p.h; } }
});
addEventListener('keyup', e => { K[e.code] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; });
const look = (dx, dy) => { S.yaw -= dx * .0026; S.pitch = clamp(S.pitch + dy * .0022, -.35, 1.1); lookT = 1.6; };
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } if (!busy()) { try { canvas.requestPointerLock()?.catch?.(() => { }); } catch { /* drag still works */ } } }); addEventListener('pointerup', () => drag = null);
addEventListener('pointermove', e => { if (busy()) return; if (document.pointerLockElement === canvas) look(e.movementX, e.movementY); else if (drag) { look((e.clientX - drag[0]) * 1.6, (e.clientY - drag[1]) * 1.6); drag = [e.clientX, e.clientY]; } }); canvas.addEventListener('wheel', e => { dist = clamp(dist * Math.exp(e.deltaY * .001), .55, 3); }, { passive: true });
if (S.step) { ui.$('#go').textContent = 'Continue'; ui.$('#again').hidden = false; }
ui.$('#again').onclick = () => { S.step = ''; S.found.clear(); S.phrases.clear(); S.save(); ui.$('#go').click(); };
ui.$('#go').onclick = () => { document.body.classList.add('playing'); snd.start(); missions.begin(); canvas.focus(); };
const size = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

// --- simulation ---
const free = (x, z, r) => !(cellAt(x + r, z) || cellAt(x - r, z) || cellAt(x, z + r) || cellAt(x, z - r)); let phase = 0, vy = 0, bumpT = 0, wrongT = 0, rightT = 0, coachT = 0;
function walk(dt) {
  const f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), l = (K.KeyA || K.ArrowLeft ? 1 : 0) - (K.KeyD || K.ArrowRight ? 1 : 0), run = K.ShiftLeft || K.ShiftRight, on = (f || l) && !busy(), v = on ? run ? 6.6 : 2.7 : 0;
  if (on) { const a = S.yaw + Math.atan2(l, f), dx = Math.sin(a) * v * dt, dz = Math.cos(a) * v * dt, stuck = !free(S.x, S.z, .3); if (stuck || free(S.x + dx, S.z, .3)) S.x += dx; if (stuck || free(S.x, S.z + dz, .3)) S.z += dz; S.h += wrapA(a - S.h) * (1 - Math.exp(-11 * dt)); phase += dt * (run ? 11.5 : 7.2); if (stuck && cellAt(S.x, S.z)) [S.x, S.z] = findFree(S.x, S.z, .4); }
  for (const c of traffic.v) { const dx = S.x - c.x, dz = S.z - c.z; if (Math.abs(dx) + Math.abs(dz) > 14) continue; const fz = dx * Math.sin(c.h) + dz * Math.cos(c.h), sx = dx * Math.cos(c.h) - dz * Math.sin(c.h), w = c.t.k === 'bus' ? 1.6 : 1.15; if (Math.abs(fz) < c.t.len / 2 + .3 && Math.abs(sx) < w) { const p = (sx < 0 ? -1 : 1) * (w - Math.abs(sx)), nx = S.x + Math.cos(c.h) * p, nz = S.z - Math.sin(c.h) * p; if (free(nx, nz, .25)) { S.x = nx; S.z = nz; } } }
  me.position.set(S.x, on ? Math.abs(Math.sin(phase)) * .035 : 0, S.z); me.rotation.y = S.h; swing(me, phase, on ? run ? .95 : .55 : 0);
}
function drive(dt) {
  const t = S.tuk, ok = !busy(), g = ok ? (K.KeyW || K.ArrowUp ? 1 : 0) : 0, b = ok ? (K.KeyS || K.ArrowDown ? 1 : 0) : 0, l = ok ? (K.KeyA || K.ArrowLeft ? 1 : 0) - (K.KeyD || K.ArrowRight ? 1 : 0) : 0;
  if (g) t.v += (t.v < 0 ? 12 : 4.6 * (1 - t.v / 14.5)) * dt; if (b) t.v -= (t.v > .2 ? 11 : 3.2) * dt; if (!g && !b) t.v -= Math.sign(t.v) * Math.min(Math.abs(t.v), 1.7 * dt); if (K.Space || !ok) t.v -= Math.sign(t.v) * Math.min(Math.abs(t.v), 15 * dt); t.v = clamp(t.v, -3.6, 14.4);
  t.st += (l * .56 / (1 + Math.abs(t.v) * .085) - t.st) * (1 - Math.exp(-7 * dt)); const h = t.h + t.v / 1.95 * Math.tan(t.st) * dt, dx = Math.sin(h) * t.v * dt, dz = Math.cos(h) * t.v * dt;
  const hits = (x, z, a) => { for (const [f, s] of [[1.25, .35], [1.25, -.35], [-1.2, .55], [-1.2, -.55], [0, 0]]) if (cellAt(x + Math.sin(a) * f + Math.cos(a) * s, z + Math.cos(a) * f - Math.sin(a) * s)) return true; return false; };
  const car = (x, z) => traffic.v.find(c => { if (c.ghost > 0) return false; const ex = x - c.x, ez = z - c.z; if (Math.abs(ex) + Math.abs(ez) > 16) return false; const f = ex * Math.sin(c.h) + ez * Math.cos(c.h), s = ex * Math.cos(c.h) - ez * Math.sin(c.h), side = Math.abs(Math.sin(c.h - h)); return Math.abs(f) < c.t.len / 2 + 1.35 - side * .7 && Math.abs(s) < (c.t.k === 'bus' ? 1.9 : 1.35) + side * .7; });
  const was = hits(t.x, t.z, t.h), c = car(t.x + dx, t.z + dz), into = c && Math.hypot(t.x + dx - c.x, t.z + dz - c.z) < Math.hypot(t.x - c.x, t.z - c.z); bumpT -= dt;
  if (into) { if (Math.abs(t.v) > 4 && bumpT < 0) { ui.toast('Careful!', 'Leave more space. Buses and tuk-tuks here stop with little warning.', '', 3500); bumpT = 6; snd.horn(); } t.v *= -.2; }
  else if (was || !hits(t.x + dx, t.z + dz, h)) { t.x += dx; t.z += dz; t.h = h; } else if (!hits(t.x + dx, t.z, t.h)) { t.x += dx; t.v *= 1 - 2.2 * dt; } else if (!hits(t.x, t.z + dz, t.h)) { t.z += dz; t.v *= 1 - 2.2 * dt; } else t.v *= -.22;
  S.x = t.x; S.z = t.z; S.h = t.h; if (lookT <= 0) { S.yaw += wrapA(t.h - S.yaw) * (1 - Math.exp(-2.6 * dt)); S.pitch += (.2 - S.pitch) * (1 - Math.exp(-2 * dt)); }
  // driving coach: one-way streets and keeping left, both checked against the real map
  const n = nearestRoad(t.x, t.z, r => r.nd, 3), fx = Math.sin(t.h), fz = Math.cos(t.h); let wrong = false, right = false;
  if (n && t.v > 2.5) { const along = fx * n.dx + fz * n.dz; if (n.r.o) wrong = along * n.r.o < -.75; else if (n.r.w > 5 && Math.abs(along) > .85) right = (t.x - n.px) * -fz + (t.z - n.pz) * fx > .9; } wrongT = wrong ? wrongT + dt : 0; rightT = right ? rightT + dt : 0;
  if (wrongT > 1.1) { ui.coach('One-way street: you are going against the traffic'); coachT = 1.6; } else if (rightT > 1.8) { ui.coach('Keep left'); coachT = 1.2; }
}
const tmp = new THREE.Vector3(), project = (x, y, z) => { tmp.set(x, y, z).project(cam); return tmp.z > 1 || Math.abs(tmp.x) > 1.02 || Math.abs(tmp.y) > 1.02 ? null : [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; };
let last = performance.now(), time = 0, frame = 0, slow = 0, uiT = 0; const P = { x: 0, z: 0, h: 0, len: 1 };
function step(dt) {
  time += dt; frame++; const play = document.body.classList.contains('playing'); lookT -= dt; coachT -= dt; if (coachT <= 0) ui.coach(''); if (S.drive) drive(dt); else walk(dt);
  Object.assign(P, { x: S.x, z: S.z, h: S.h, len: S.drive ? 2.9 : .6, fast: S.drive && Math.abs(S.tuk.v) > 2, scare: false }); traffic.update(dt, P); crowd.update(dt, P); if (P.scare && Math.abs(S.tuk.v) > 6 && coachT <= 0) { ui.coach('Slow down, people are walking here'); coachT = 1.5; } anim.forEach(f => f(time));
  const t = S.tuk; tuk.position.set(t.x, S.drive ? Math.sin(time * 31) * .006 * Math.min(1, Math.abs(t.v) + .4) : 0, t.z); tuk.rotation.set(0, t.h, -t.st * clamp(t.v, 0, 9) * .012); driver.visible = S.drive; rider.visible = S.drive && S.step === 'taxi';
  if (play) {
    missions.update(dt); const u = missions.use(), nt = !S.drive && Math.hypot(t.x - S.x, t.z - S.z) < 4; ui.prompt(busy() ? '' : u ? u.h : nt ? '<kbd>E</kbd> Drive your tuk-tuk' : S.drive && Math.abs(t.v) < .4 ? '<kbd>E</kbd> Get out' : '');
    if ((uiT -= dt) < 0) { uiT = .2; const n = nearestRoad(S.x, S.z, r => r.n >= 0, 26), a = areaAt(S.x, S.z); ui.where(n ? MAP.names[n.r.n] : a[0], a, compass(Math.sin(S.h), Math.cos(S.h))); ui.keys(S.drive); let sea = 1e9; for (let i = 0; i < MAP.coast.length; i += 2) sea = Math.min(sea, Math.hypot(MAP.coast[i] - S.x, MAP.coast[i + 1] - S.z)); snd.tick(sea, S.drive, t.v);
      for (const p of PLACES) if (!S.found.has(p.id) && !ui.talking() && Math.hypot(p.x - S.x, p.z - S.z) < p.r && !(S.step === 'snack' && p.id === 'green' && missions.t < 9) && !(S.step === 'find' && p.id === 'clock') && !(S.step === 'taxi' && p.id === 'ganga') && !(S.step === 'hunt' && p === missions.target)) { S.found.add(p.id); S.save(); ui.toast('Found: ' + p.n, p.f, p.t); if (S.step === 'free') missions.enter(); break; } }
    ui.speed(S.drive ? Math.round(Math.abs(t.v) * 3.6) : null); if (frame % 2) ui.drawMini(S); ui.drawLabels(S, cam, project, time); beacon.visible = !!S.mark; if (S.mark) { beacon.position.set(S.mark.x, 20, S.mark.z); beacon.material.opacity = .2 + Math.sin(time * 3) * .07; }
  }
}
function camera(dt) {
  if (!document.body.classList.contains('playing')) { const a = time * .03 + .4; cam.position.set(-150 + Math.sin(a) * 30, 46, 330 + Math.cos(a) * 20); cam.lookAt(190, 34, -330); sun.target.position.set(0, 0, 60); }
  else { const y = S.drive ? 1.75 : 1.5, d0 = (S.drive ? 7.2 : 4.3) * dist, cp = Math.cos(S.pitch), dx = -Math.sin(S.yaw) * cp, dz = -Math.cos(S.yaw) * cp; let d = .8; while (d < d0 && cellAt(S.x + dx * (d + .5), S.z + dz * (d + .5)) !== 2) d += .25; d = Math.min(d, d0); camera.d = camera.d === undefined || d < camera.d ? d : camera.d + (d - camera.d) * (1 - Math.exp(-4 * dt)); const side = S.drive ? 0 : -.35; cam.position.set(S.x + dx * camera.d + Math.cos(S.yaw) * side, Math.max(.35, y + Math.sin(S.pitch) * camera.d + .35), S.z + dz * camera.d - Math.sin(S.yaw) * side); cam.lookAt(S.x + Math.cos(S.yaw) * side, y + .25, S.z - Math.sin(S.yaw) * side); sun.target.position.set(S.x + Math.sin(S.yaw) * 42, 0, S.z + Math.cos(S.yaw) * 42); }
  const q = 190 / 2048, tp = sun.target.position; tp.x = Math.round(tp.x / q) * q; tp.z = Math.round(tp.z / q) * q; sun.position.copy(tp).addScaledVector(sunDir, 300); sky.position.copy(cam.position);
}
function loop(now) { const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw); step(dt); camera(dt); renderer.render(scene, cam); if (raw > .03 && raw < .5) slow++; else slow = Math.max(0, slow - 1); if (slow > 90 && ratio > .8) { ratio = Math.max(.8, ratio * .82); renderer.setPixelRatio(ratio); size(); slow = 0; } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
window.__c = { S, K, step, camera, renderer, scene, cam, missions, traffic, crowd, route, cellAt, graph, MAP, nearestRoad, PLACES, findFree, render: () => renderer.render(scene, cam), setLook };
