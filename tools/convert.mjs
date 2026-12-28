// Turns raw OpenStreetMap (Overpass JSON) into the compact map the game loads.
// x = metres east, z = metres SOUTH of the origin (three.js convention), so north is -z.
import fs from 'node:fs';
const [,, IN, COAST, OUT] = process.argv;
const els = JSON.parse(fs.readFileSync(IN, 'utf8')).elements;
const BB = { s: 6.9140, w: 79.8360, n: 6.9360, e: 79.8620 };
const O = { lat: 6.9245, lon: 79.8447 };           // flagpole end of Galle Face Green
const KX = 111320 * Math.cos(O.lat * Math.PI / 180), KZ = 110590;
const r1 = v => Math.round(v * 10) / 10;
const X = lon => r1((lon - O.lon) * KX), Z = lat => r1(-(lat - O.lat) * KZ);
const flat = g => { const a = []; for (const p of g) if (p) { const x = X(p.lon), z = Z(p.lat); if (a.length < 2 || a.at(-2) !== x || a.at(-1) !== z) a.push(x, z); } return a; };
const ringOf = g => { const a = flat(g); if (a.length > 4 && a[0] === a.at(-2) && a[1] === a.at(-1)) a.length -= 2; return a; };
const area = a => { let s = 0; for (let i = 0, n = a.length; i < n; i += 2) { const j = (i + 2) % n; s += a[i] * a[j + 1] - a[j] * a[i + 1]; } return Math.abs(s / 2); };
const cen = a => { let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; } const n = a.length / 2; return [r1(x / n), r1(z / n)]; };
const inside = (x, z, a) => { let c = false; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) if ((a[i + 1] > z) !== (a[j + 1] > z) && x < (a[j] - a[i]) * (z - a[i + 1]) / (a[j + 1] - a[i + 1]) + a[i]) c = !c; return c; };
const T = e => e.tags || {};
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : undefined; };
const bounds = [X(BB.w), Z(BB.n), X(BB.e), Z(BB.s)];
const near = (a, m = 60) => { for (let i = 0; i < a.length; i += 2) if (a[i] > bounds[0] - m && a[i] < bounds[2] + m && a[i + 1] > bounds[1] - m && a[i + 1] < bounds[3] + m) return true; return false; };

// Join relation member ways end-to-end into closed rings.
function rings(members, role) {
  const open = members.filter(m => m.type === 'way' && m.geometry && (m.role || 'outer') === role).map(m => m.geometry.filter(Boolean).slice());
  const same = (p, q) => p.lat === q.lat && p.lon === q.lon, out = [];
  while (open.length) {
    let c = open.shift();
    for (let hit = true; hit && !same(c[0], c.at(-1));) {
      hit = false;
      for (let i = 0; i < open.length; i++) {
        let o = open[i];
        if (same(o.at(-1), c.at(-1))) o = o.slice().reverse();
        if (same(o[0], c.at(-1))) { c = c.concat(o.slice(1)); open.splice(i, 1); hit = true; break; }
      }
    }
    const f = ringOf(c); if (f.length >= 6) out.push(f);
  }
  return out;
}
const polys = e => {
  if (e.type === 'way') { if (!e.geometry || e.nodes[0] !== e.nodes.at(-1)) return []; const o = ringOf(e.geometry); return o.length >= 6 ? [{ o, h: [] }] : []; }
  if (e.type === 'relation') { const inn = rings(e.members, 'inner'); return rings(e.members, 'outer').map(o => ({ o, h: inn.filter(i => inside(i[0], i[1], o)) })); }
  return [];
};

// --- coastline: comes from a wider download than the streets, so Port City and the harbour keep
// their real shape. Chain the open ways north -> south, trim them, then close the land in the east.
const coast = JSON.parse(fs.readFileSync(COAST, 'utf8')).elements.filter(e => T(e).natural === 'coastline');
const open = coast.filter(e => e.nodes[0] !== e.nodes.at(-1));
let cur = open.find(e => !open.some(o => o !== e && o.nodes.at(-1) === e.nodes[0])), chain = [];
while (cur) { chain = chain.concat(cur.geometry); const end = cur.nodes.at(-1); cur = open.find(e => e.nodes[0] === end); }
const N = 6.975, S = 6.885, from = chain.findIndex(p => p.lat < N), to = chain.findIndex(p => p.lat < S);
if (from < 1 || to < 0) throw new Error('The coastline does not cross the whole area: check data/coast.overpassql');
const coastLine = flat(chain.slice(from, to));
const land = [coastLine.concat([coastLine.at(-2), Z(S), X(79.8995), Z(S), X(79.8995), Z(N), coastLine[0], Z(N)])];
const rocks = coast.filter(e => e.nodes[0] === e.nodes.at(-1)).map(e => ringOf(e.geometry));

// --- areas
const water = [], green = [], beach = [], piers = [], plazas = [];
for (const e of els) {
  const t = T(e);
  if (t.natural === 'water') for (const p of polys(e)) near(p.o) && water.push(p);
  else if (t.natural === 'beach') for (const p of polys(e)) near(p.o) && beach.push(p.o);
  else if (t.man_made === 'pier' || t.place === 'islet') { for (const p of polys(e)) near(p.o) && piers.push(p.o); }
  else if (t.highway === 'pedestrian' && t.area === 'yes') { for (const p of polys(e)) near(p.o) && plazas.push(p.o); }
  else if (['park', 'garden', 'pitch', 'playground'].includes(t.leisure) || ['grass', 'greenery', 'recreation_ground', 'meadow'].includes(t.landuse) || ['grassland', 'scrub'].includes(t.natural))
    for (const p of polys(e)) near(p.o) && !t.building && green.push({ o: p.o, k: t.leisure === 'pitch' ? 1 : 0, a: area(p.o) });
}
green.sort((a, b) => b.a - a.a); green.forEach(g => delete g.a);

// --- roads
const W = { trunk: 10.5, primary: 9.5, secondary: 8.5, tertiary: 7.5, trunk_link: 6, primary_link: 6, secondary_link: 5.5, tertiary_link: 5.5, unclassified: 6, residential: 5.2, living_street: 4.5, busway: 6, service: 4, pedestrian: 5, footway: 2.2, steps: 2.4, path: 1.8, cycleway: 2.2 };
const DRIVE = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'unclassified', 'residential', 'living_street']);
const names = [], nameIx = new Map(), nameId = n => { if (!n) return -1; if (!nameIx.has(n)) { nameIx.set(n, names.length); names.push(n); } return nameIx.get(n); };
const nid = new Map(), nodeId = n => { if (!nid.has(n)) nid.set(n, nid.size); return nid.get(n); };
const roads = [], onRoad = new Map();
for (const e of els) {
  const t = T(e); if (e.type !== 'way' || !W[t.highway] || t.area === 'yes' || !e.geometry) continue;
  const pts = [], nd = [];
  e.geometry.forEach((p, i) => { const x = X(p.lon), z = Z(p.lat); if (pts.length && pts.at(-2) === x && pts.at(-1) === z) return; pts.push(x, z); nd.push(e.nodes[i]); });
  if (pts.length < 4 || !near(pts, 0)) continue;
  const lanes = num(t.lanes), one = t.oneway === 'yes' || t.junction === 'roundabout' ? 1 : t.oneway === '-1' ? -1 : 0;
  const w = num(t.width) || (lanes && DRIVE.has(t.highway) ? Math.max(4.5, lanes * 3.3) : one && !/link/.test(t.highway) && DRIVE.has(t.highway) ? W[t.highway] * 0.8 : W[t.highway]);
  const r = { p: pts, w: r1(Math.min(w, 22)), c: t.highway, n: nameId(t.name) };
  if (one) r.o = one; if (lanes) r.l = lanes;
  if (t.bridge && t.bridge !== 'no') r.b = 1;
  if (t.tunnel || t.covered === 'yes') r.t = 1;
  if (DRIVE.has(t.highway)) { r.nd = nd.map(nodeId); nd.forEach((n, i) => { if (!onRoad.has(n)) onRoad.set(n, [r, i]); }); }
  roads.push(r);
}
const zebra = [];
for (const e of els) if (e.type === 'node' && T(e).highway === 'crossing' && onRoad.has(e.id)) {
  const [r, i] = onRoad.get(e.id), a = Math.max(0, i - 1), b = Math.min(r.p.length / 2 - 1, i + 1);
  const dx = r.p[b * 2] - r.p[a * 2], dz = r.p[b * 2 + 1] - r.p[a * 2 + 1], L = Math.hypot(dx, dz) || 1;
  zebra.push([X(e.lon), Z(e.lat), +(dx / L).toFixed(3), +(dz / L).toFixed(3), r.w]);
}
const rail = els.filter(e => e.type === 'way' && T(e).railway === 'rail').map(e => flat(e.geometry)).filter(a => near(a, 0));
const platforms = els.filter(e => e.type === 'way' && T(e).railway === 'platform').flatMap(polys).map(p => p.o);

// --- buildings
const hash = n => { let h = (n ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const SKIP = new Set([728831229, 728831226, 1037347938, 1037347939, 1037347940, 1465741240]); // Lotus Tower and the clock tower are modelled by hand
let tagged = 0, guessed = 0;
const raw = [];
for (const e of els) {
  const t = T(e), part = t['building:part']; if ((!t.building && !part) || t.building === 'no' || e.type === 'node' || SKIP.has(e.id) || t.location === 'underground') continue;
  for (const p of polys(e)) {
    if (!near(p.o, 0)) continue;
    const A = area(p.o); if (A < 3) continue;
    const L = num(t['building:levels']) ?? num(t.level), H = num(t.height), kind = t.building && t.building !== 'yes' ? t.building : t.amenity || (t.tourism === 'hotel' ? 'hotel' : t.shop ? 'shop' : t.office ? 'office' : 'yes');
    let h = H ?? (L ? L * 3.3 + 0.6 : undefined), est = false;
    if (h === undefined) {
      est = true; const q = hash(e.id);
      if (part) h = 12;
      else if (A < 25) h = 2.8; else if (A < 90) h = q < .55 ? 3.6 : 6.6; else if (A < 350) h = q < .35 ? 4.2 : q < .8 ? 7.2 : 10.5; else if (A < 1200) h = 7 + q * 9; else h = 9 + q * 9;
      if (/house|hut|garage|kiosk/.test(kind)) h = Math.min(h, 7); if (/church|mosque|temple|place_of_worship/.test(kind)) h = 9;
    }
    let m = num(t.min_height) ?? (num(t['building:min_level']) ? num(t['building:min_level']) * (L ? h / L : 3.3) : 0);
    if (kind === 'roof' || t.building === 'roof') { h = H ?? 5; m = h - .4; }
    if (h <= m) m = Math.max(0, h - 3);
    raw.push({ id: e.id, p: p.o, i: p.h, h: r1(h), m: r1(m), k: kind, n: t.name, part: !!part && !t.building, A, est, H: !!H });
  }
}
const parts = raw.filter(b => b.part), drop = new Set();
for (const b of raw) if (!b.part) {
  const mine = parts.filter(q => { const [x, z] = cen(q.p); return inside(x, z, b.p); }); if (!mine.length) continue;
  const top = Math.max(...mine.map(q => q.h)), cover = mine.filter(q => q.m < 1).reduce((s, q) => s + q.A, 0) / b.A;
  if (cover > .6 || (b.H && b.h >= top * .9 && b.h > 40)) drop.add(b); else if (b.est) b.h = Math.min(b.h, 14);
}
const buildings = raw.filter(b => !drop.has(b)).map(b => { b.est ? guessed++ : tagged++; const o = { p: b.p, h: b.h, k: b.k, id: b.id }; if (b.m) o.m = b.m; if (b.i.length) o.i = b.i; if (b.n) o.n = b.n; return o; });

// --- trees, places, bus stops
const trees = [];
for (const e of els) {
  if (e.type === 'node' && T(e).natural === 'tree') trees.push(X(e.lon), Z(e.lat));
  if (e.type === 'way' && T(e).natural === 'tree_row') { const a = flat(e.geometry); let d = 0; for (let i = 0; i + 3 < a.length; i += 2) { const L = Math.hypot(a[i + 2] - a[i], a[i + 3] - a[i + 1]); while (d < L) { trees.push(r1(a[i] + (a[i + 2] - a[i]) * d / L), r1(a[i + 1] + (a[i + 3] - a[i + 1]) * d / L)); d += 8; } d -= L; } }
}
const poi = [], stops = [];
for (const e of els) {
  const t = T(e); if (!t.name) continue;
  const g = e.type === 'node' ? [X(e.lon), Z(e.lat)] : e.geometry ? cen(flat(e.geometry)) : (polys(e)[0] ? cen(polys(e)[0].o) : null);
  if (!g || g[0] < bounds[0] || g[0] > bounds[2] || g[1] < bounds[1] || g[1] > bounds[3]) continue;
  if (t.highway === 'bus_stop') { stops.push([g[0], g[1], t.name]); continue; }
  if (t.highway || t.waterway || t.natural || t.place) continue;
  const k = t.railway === 'station' || t.public_transport === 'station' ? 'station' : t.amenity || t.tourism || t.historic || t.shop && 'shop' || t.leisure || t.office && 'office' || t.building && 'building'; if (!k || k === 'yes' || /elephant/i.test(t.name)) continue; // the elephant label is one mapper's note and may be out of date
  poi.push([g[0], g[1], t.name.split(';')[0], k]);
}
const map = { origin: O, bounds, coast: coastLine, land, rocks, water, green, beach, piers, plazas, platforms, names, roads, zebra, rail, buildings, trees, poi, stops };
fs.writeFileSync(OUT, JSON.stringify(map));
console.log({ bounds, coastPts: coastLine.length / 2, water: water.length, green: green.length, beach: beach.length, piers: piers.length, plazas: plazas.length, roads: roads.length, zebra: zebra.length, rail: rail.length, buildings: buildings.length, dropped: drop.size, heightFromMap: tagged, heightGuessed: guessed, trees: trees.length / 2, poi: poi.length, stops: stops.length, kB: Math.round(fs.statSync(OUT).size / 1024) });
