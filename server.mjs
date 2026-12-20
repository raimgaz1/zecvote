// Tiny static file server (no dependencies) so the app can run as a web service.
// The app itself is fully client-side: this server only sends files.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };
const allowed = /^\/(index\.html|app\.js|style\.css|src\/[a-z0-9-]+\.js|vendor\/qrcode\.mjs|LICENSE|README\.md)?$/;

http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/healthz') { res.end('ok'); return; }
  if (!allowed.test(path)) { res.writeHead(404); res.end('not found'); return; }
  const file = join(root, normalize(path === '/' ? '/index.html' : path));
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(process.env.PORT || 8080, () => console.log('ZecVote on port', process.env.PORT || 8080));
