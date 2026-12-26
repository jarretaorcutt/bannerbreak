// Tiny local server for development. Playing only needs index.html.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), files = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/game.js': ['game.js', 'text/javascript'] };
http.createServer((q, r) => { const f = files[q.url.split('?')[0]]; if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-store' }); fs.createReadStream(path.join(root, f[0])).pipe(r); }).listen(5188, '127.0.0.1', () => console.log('http://localhost:5188'));
