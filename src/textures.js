import * as THREE from 'three';
import { rng } from './util.js';
export function tex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const speckle = (g, w, h, n, a, seed = 1) => { const r = rng(seed); for (let i = 0; i < n; i++) { const v = r() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${r() * a})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); } };
const stains = (g, w, h, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 70, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(50,45,35,${.05 + r() * .09})`); q.addColorStop(1, 'rgba(50,45,35,0)'); g.fillStyle = q; g.fillRect(x, y, 2 + r() * 9, l); } };
// Rows of goods that actually stand on their shelves.
function shelves(g, r, x, w, ys, tall) { for (const y of ys) { let px = x + 2; while (px < x + w - 10) { const run = 2 + Math.floor(r() * 5), iw = 7 + r() * 9, ih = tall * (.45 + r() * .45), c = `hsl(${[8, 28, 42, 130, 205, 355][Math.floor(r() * 6)]},${26 + r() * 24}%,${46 + r() * 20}%)`; for (let i = 0; i < run && px + iw < x + w; i++) { g.fillStyle = c; g.fillRect(px, y - ih, iw - 1.5, ih); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(px, y - ih * .62, iw - 1.5, ih * .24); px += iw; } px += 3 + r() * 6; } g.fillStyle = '#b79f7c'; g.fillRect(x - 3, y, w + 6, 4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 3, y + 4, w + 6, 4); } }
// Each facade tile is `cols` window bays by `rows` floors; cw / fh are their real sizes in metres.
export const FACADES = {
  glass: { cols: 4, rows: 4, cw: 3, fh: 3.4, draw(g, w, h) {
    const r = rng(3), cw = w / 4, fh = h / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 118 + r() * 62, q = g.createLinearGradient(0, y * fh, cw, y * fh + fh); q.addColorStop(0, `rgb(${v * .62},${v * .86},${v})`); q.addColorStop(1, `rgb(${v * .86},${v * 1.08},${v * 1.2})`); g.fillStyle = q; g.fillRect(x * cw, y * fh, cw, fh); g.fillStyle = 'rgba(28,44,56,.55)'; g.fillRect(x * cw, y * fh + fh * .8, cw, fh * .2); }
    g.fillStyle = '#cfd8dc'; for (let x = 0; x < 4; x++) g.fillRect(x * cw, 0, 3, h); for (let y = 0; y < 4; y++) g.fillRect(0, y * fh, w, 3); } },
  tower: { cols: 4, rows: 4, cw: 3.4, fh: 3.2, draw(g, w, h) {
    g.fillStyle = '#f1eee7'; g.fillRect(0, 0, w, h); const r = rng(5), cw = w / 4, fh = h / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const bx = x * cw, by = y * fh, bal = x % 2 === 0, v = r() * 34; g.fillStyle = `rgb(${58 + v},${78 + v},${90 + v})`; g.fillRect(bx + cw * .13, by + fh * .16, cw * .74, fh * .66); g.fillStyle = 'rgba(255,255,255,.65)'; g.fillRect(bx + cw * .49, by + fh * .16, 2, fh * .66); if (r() < .4) { g.fillStyle = 'rgba(240,228,200,.55)'; g.fillRect(bx + cw * .13, by + fh * .16, cw * .3, fh * .66); } if (bal) { g.fillStyle = '#d9d5cb'; g.fillRect(bx + 3, by + fh * .66, cw - 6, fh * .24); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(bx + 3, by + fh * .9, cw - 6, 4); } }
    stains(g, w, h, 12, 8); } },
  office: { cols: 4, rows: 4, cw: 3.2, fh: 3.4, draw(g, w, h) {
    g.fillStyle = '#e6e1d6'; g.fillRect(0, 0, w, h); const r = rng(9), cw = w / 4, fh = h / 4;
    for (let y = 0; y < 4; y++) { g.fillStyle = '#3f5560'; g.fillRect(0, y * fh + fh * .22, w, fh * .46); for (let x = 0; x < 4; x++) { g.fillStyle = `rgba(${150 + r() * 80},${190 + r() * 50},210,${.12 + r() * .3})`; g.fillRect(x * cw, y * fh + fh * .22, cw, fh * .46); g.fillStyle = '#cbc5b8'; g.fillRect(x * cw - 3, y * fh, 7, fh); if (r() < .4) { g.fillStyle = '#c2c4c1'; g.fillRect(x * cw + cw * .5, y * fh + fh * .74, cw * .27, fh * .18); g.fillStyle = '#6d7271'; g.fillRect(x * cw + cw * .54, y * fh + fh * .77, cw * .14, fh * .12); } } g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, y * fh + fh * .68, w, 3); }
    stains(g, w, h, 34, 4); } },
  shop: { cols: 4, rows: 2, cw: 2.9, fh: 3.3, draw(g, w, h) {
    g.fillStyle = '#efe9db'; g.fillRect(0, 0, w, h); const r = rng(12), cw = w / 4, fh = h / 2;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { const bx = x * cw + cw * .22, by = y * fh + fh * .24, ww = cw * .56, hh = fh * .46; g.fillStyle = '#fbf8ef'; g.fillRect(bx - 5, by - 5, ww + 10, hh + 10); g.fillStyle = r() < .5 ? '#43545a' : '#5a4a3b'; g.fillRect(bx, by, ww, hh); g.strokeStyle = 'rgba(245,240,225,.75)'; g.lineWidth = 3; g.strokeRect(bx + 1, by + 1, ww / 2, hh); g.fillStyle = 'rgba(80,70,55,.45)'; g.fillRect(bx - 8, by - 11, ww + 16, 6); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, fh - 5, w, 5); g.fillRect(0, h - 5, w, 5); stains(g, w, h, 40, 6); speckle(g, w, h, 900, .05); } },
  colonial: { cols: 2, rows: 1, cw: 3.4, fh: 4.4, draw(g, w, h) {
    g.fillStyle = '#f5efdf'; g.fillRect(0, 0, w, h); const cw = w / 2;
    for (let x = 0; x < 2; x++) { const cx = x * cw + cw / 2, ww = cw * .42, top = h * .34; g.fillStyle = '#fffbef'; g.beginPath(); g.arc(cx, top, ww / 2 + 9, Math.PI, 0); g.fill(); g.fillRect(cx - ww / 2 - 9, top, ww + 18, h * .42); g.fillStyle = '#47585a'; g.beginPath(); g.arc(cx, top, ww / 2, Math.PI, 0); g.fill(); g.fillRect(cx - ww / 2, top, ww, h * .4); g.strokeStyle = '#efe8d5'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, top - ww / 2); g.lineTo(cx, top + h * .4); g.moveTo(cx - ww / 2, top); g.lineTo(cx + ww / 2, top); g.stroke(); g.fillStyle = 'rgba(120,105,80,.18)'; g.fillRect(x * cw, 0, 9, h); }
    g.fillStyle = '#e2d8c0'; g.fillRect(0, 0, w, h * .055); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, h * .055, w, 3); stains(g, w, h, 12, 2); } },
  hut: { cols: 2, rows: 1, cw: 3, fh: 2.9, draw(g, w, h) {
    g.fillStyle = '#ebe5d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#55473a'; g.fillRect(w * .1, h * .32, w * .15, h * .68); g.fillStyle = '#46565c'; g.fillRect(w * .62, h * .36, w * .2, h * .28); g.strokeStyle = '#d8cfbb'; g.lineWidth = 4; g.strokeRect(w * .62, h * .36, w * .2, h * .28); stains(g, w, h, 26, 9); speckle(g, w, h, 700, .06, 3); } },
  front: { cols: 4, rows: 1, cw: 3.1, fh: 3.6, px: 1024, draw(g, w, h) {
    const r = rng(21), cw = w / 4, sign = ['#b8322a', '#1f5fa8', '#e0a21b', '#1f7d4c']; g.fillStyle = '#ded6c5'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < 4; x++) { const bx = x * cw + 6, ww = cw - 12, open = x !== 2; g.fillStyle = sign[x]; g.fillRect(bx, h * .05, ww, h * .2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(bx + ww * .12, h * .12, ww * (.4 + r() * .35), h * .055); if (open) { g.fillStyle = '#2b2a2a'; g.fillRect(bx, h * .28, ww, h * .72); shelves(g, r, bx + 8, ww * .64 - 8, [.46, .62, .78, .94].map(y => y * h), h * .125); const dx = bx + ww * .68, q = g.createLinearGradient(0, h * .34, 0, h); q.addColorStop(0, '#6b5a45'); q.addColorStop(1, '#a8977c'); g.fillStyle = q; g.fillRect(dx, h * .34, ww * .28, h * .66); g.fillStyle = 'rgba(255,225,165,.13)'; g.fillRect(bx, h * .28, ww, h * .72); } else { for (let y = h * .28; y < h; y += 7) { g.fillStyle = '#a7adad'; g.fillRect(bx, y, ww, 4); g.fillStyle = '#7f8686'; g.fillRect(bx, y + 4, ww, 3); } } } } },
};
// Galle Face food stalls: a painted counter, a glass case of food, and jars on a shelf behind.
FACADES.stall = { cols: 4, rows: 1, cw: 3.1, fh: 2.8, px: 1024, draw(g, w, h) {
  const r = rng(33), cw = w / 4, bays = [['ISSO VADAI', '#b8322a'], ['KOTTU ROTI', '#1f5fa8'], ['KING COCONUT', '#c77d12'], ['SHORT EATS', '#1f7d4c']];
  bays.forEach(([name, col], x) => {
    const bx = x * cw, dot = (px, py, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(px, py, rx, ry, 0, 0, 7); g.fill(); };
    const back = g.createLinearGradient(0, h * .2, 0, h * .66); back.addColorStop(0, '#7d5f41'); back.addColorStop(1, '#4a3727'); g.fillStyle = back; g.fillRect(bx, 0, cw, h);
    shelves(g, r, bx + 18, cw - 36, [h * .4], h * .12); const glow = g.createRadialGradient(bx + cw / 2, h * .23, 2, bx + cw / 2, h * .23, cw * .5); glow.addColorStop(0, 'rgba(255,224,150,.85)'); glow.addColorStop(1, 'rgba(255,224,150,0)'); g.fillStyle = glow; g.fillRect(bx, h * .2, cw, h * .4);
    const y0 = h * .665; // counter top: everything for sale rests on this line
    if (x === 2) for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) dot(bx + cw * .17 + (i + row / 2) * cw * .132, y0 - 17 - row * 25, 17, 18, ['#e08a1e', '#d67a14', '#eb9a2f'][Math.floor(r() * 3)]);
    else { g.fillStyle = 'rgba(214,232,235,.3)'; g.fillRect(bx + 16, h * .47, cw - 32, y0 - h * .47); for (let row = 0; row < 3; row++) for (let i = 0; i < 8 - row; i++) { const px = bx + 38 + (i + row / 2) * (cw - 76) / 7, py = y0 - 9 - row * 17; if (x === 1) dot(px, py, 13, 8, ['#f0dcae', '#e6c98e'][i % 2]); else { dot(px, py, 13, 9, ['#b8742c', '#a86524', '#c58338'][Math.floor(r() * 3)]); if (x === 0) dot(px + 2, py - 5, 6, 3.4, '#e8825c'); } } g.strokeStyle = '#dfe7e8'; g.lineWidth = 4; g.strokeRect(bx + 16, h * .47, cw - 32, y0 - h * .47); }
    g.fillStyle = '#e9dfc8'; g.fillRect(bx, y0, cw, h * .03); g.fillStyle = col; g.fillRect(bx, y0 + h * .03, cw, h); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 4; i++) g.fillRect(bx + 14 + i * (cw - 20) / 4, h * .74, (cw - 20) / 4 - 9, h * .2);
    g.fillStyle = col; g.fillRect(bx, 0, cw, h * .19); g.fillStyle = '#fff8e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 30px "Segoe UI",Arial,sans-serif'; g.fillText(name, bx + cw / 2, h * .1, cw - 34); g.fillStyle = '#d9cfba'; g.fillRect(bx - 5, 0, 10, h);
  }); g.fillRect(w - 5, 0, 5, h);
} };
export const asphaltTex = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5200, .05, 4); const r = rng(8); for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(0,0,0,${.03 + r() * .05})`; g.fillRect(r() * w, r() * h, 20 + r() * 60, 14 + r() * 40); } });
export const grassTex = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#dfe6d2'; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 6500; i++) { const v = 130 + r() * 125; g.fillStyle = `rgba(${v * .92},${v},${v * .72},.35)`; g.fillRect(r() * w, r() * h, 1.4, 2 + r() * 4); } });
export const pavingTex = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#efece6'; g.fillRect(0, 0, w, h); const r = rng(6); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(90,80,70,${r() * .13})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } g.strokeStyle = 'rgba(80,75,70,.3)'; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { g.strokeRect(i * 32, -1, 0, h + 2); g.strokeRect(-1, i * 32, w + 2, 0); } speckle(g, w, h, 1400, .06, 5); });
export const waterNormals = () => { // tileable ripples built from summed sines
  const N = 256, waves = [[3, 1, .9], [1, 4, .8], [5, -3, .55], [-4, 6, .45], [9, 5, .28], [-7, 11, .24], [13, -8, .16]];
  return tex(N, N, g => { const im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let dx = 0, dy = 0; waves.forEach(([a, b, m], i) => { const c = Math.cos((a * x + b * y) / N * Math.PI * 2 + i * 1.7) * m; dx += c * a * .06; dy += c * b * .06; }); const l = Math.hypot(dx, dy, 1), k = (y * N + x) * 4; im.data[k] = (dx / l * .5 + .5) * 255; im.data[k + 1] = (dy / l * .5 + .5) * 255; im.data[k + 2] = (1 / l * .5 + .5) * 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); }, { srgb: false });
};
