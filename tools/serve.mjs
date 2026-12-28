// Tiny local server for development: http://localhost:5178
import http from 'node:http';
import fs from 'node:fs';
http.createServer((q, s) => {
  if (q.url.split('?')[0] !== '/') { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  fs.createReadStream('docs/index.html').pipe(s);
}).listen(5178, '127.0.0.1', () => console.log('http://localhost:5178'));
