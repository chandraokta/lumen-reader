// Minimal static server that mimics GitHub project Pages: a site folder mounted at
// http://127.0.0.1:4176/lumen-reader/ (landing + ./app/ subpath build).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = [path.resolve('..', 'site'), path.resolve('..', 'Lumen-Reader-Public', 'site')].find((p) => fs.existsSync(p));
if (!root) throw new Error('Folder site tidak ditemukan');
const prefix = '/lumen-reader/';
const port = Number(process.env.PAGES_PREVIEW_PORT || 4176);
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.pdf': 'application/pdf', '.cbz': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.ico': 'image/x-icon' };
http.createServer((req, res) => {
  try {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    if (!u.pathname.startsWith(prefix)) { res.writeHead(404); res.end('not under ' + prefix); return; }
    let rel = decodeURIComponent(u.pathname.slice(prefix.length));
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found ' + rel); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': fs.statSync(file).size, 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(port, '127.0.0.1', () => console.log(`Pages preview: http://127.0.0.1:${port}${prefix}`));
