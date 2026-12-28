// Bundles everything into docs/index.html: one file, no server needed, just open it.
// The folder is called docs because GitHub Pages can publish that folder directly.
import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, loader: { '.json': 'json' }, legalComments: 'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8').replace('<!--GAME-->', () => `<script>${js}</script>`);
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/index.html', html);
console.log('docs/index.html', Math.round(html.length / 1024) + ' KB');
