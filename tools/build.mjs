// Bundles everything into index.html: one file, no server needed, just open it.
// It goes in the top folder because that is what GitHub Pages publishes for this repo.
import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, loader: { '.json': 'json' }, legalComments: 'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8').replace('<!--GAME-->', () => `<script>${js}</script>`);
fs.writeFileSync('index.html', html);
console.log('index.html', Math.round(html.length / 1024) + ' KB');
