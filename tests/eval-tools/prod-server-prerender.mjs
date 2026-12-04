// Copy of ~/experiment-runs/tools/prod-server.mjs that also serves prerendered routes (post-hoc SSR check).
// Serves a production build like a plain web host: static files with gzip, the SPA fallback to
// index.html, and /api proxied to the product's backend (optionally without the /api prefix).
// Usage: node prod-server.mjs <dist-browser-dir> <port> <api-origin> <strip-api-prefix: yes|no>
import { createServer, request } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';

const [root, port, apiOrigin, strip] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' };
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);
const api = new URL(apiOrigin);

function proxy(req, res) {
  const path = strip === 'yes' ? req.url.replace(/^\/api/, '') || '/' : req.url;
  const upstream = request({ hostname: api.hostname, port: api.port, path, method: req.method,
    headers: { ...req.headers, host: api.host } }, (answer) => { res.writeHead(answer.statusCode, answer.headers); answer.pipe(res); });
  upstream.on('error', () => { res.writeHead(502); res.end('backend unreachable'); });
  req.pipe(upstream);
}

function serveFile(req, res, file) {
  const ext = extname(file);
  const headers = { 'content-type': TYPES[ext] ?? 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable' };
  if (COMPRESSIBLE.has(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip', vary: 'accept-encoding' });
    createReadStream(file).pipe(createGzip()).pipe(res);
  } else {
    res.writeHead(200, { ...headers, 'content-length': statSync(file).size });
    createReadStream(file).pipe(res);
  }
}

createServer((req, res) => {
  if (req.url.startsWith('/api')) return proxy(req, res);
  const clean = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  const file = join(root, clean);
  if (file.startsWith(root) && existsSync(file) && statSync(file).isFile()) return serveFile(req, res, file);
  // A prerendered route has its own <route>/index.html; other routes get the client shell
  // (index.csr.html of Angular's "static" output, or index.html of a plain build).
  const prerendered = join(file, 'index.html');
  if (file.startsWith(root) && existsSync(prerendered)) return serveFile(req, res, prerendered);
  serveFile(req, res, join(root, existsSync(join(root, 'index.csr.html')) ? 'index.csr.html' : 'index.html'));
}).listen(Number(port), () => console.log(`serving ${root} on ${port}, /api → ${apiOrigin}${strip === 'yes' ? ' (prefix stripped)' : ''}`));
