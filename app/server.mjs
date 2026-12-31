// Zero-dependency production server for Lumen Reader.
// Serves the built PWA from ./dist and adds a same-origin proxy for public OPDS catalogues,
// downloads, and dictionary lookups whose origins do not allow browser CORS.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const port = Number(argValue('--port', process.env.PORT || 4173));
const noOpen = args.includes('--no-open');
const host = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.cbz': 'application/vnd.comicbook+zip', '.zip': 'application/zip', '.wasm': 'application/wasm',
};

function isPrivateHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host === '0.0.0.0' || host === '::1' || host === '::') return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  const match = /^172\.(\d+)\./.exec(host);
  if (match && Number(match[1]) >= 16 && Number(match[1]) <= 31) return true;
  if (/^(fc|fd|fe80|ff00)/i.test(host) && host.includes(':')) return true;
  return false;
}

function safeRemoteUrl(raw) {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    if (isPrivateHost(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

async function proxyFetch(url, res, { download = false } = {}) {
  const target = safeRemoteUrl(url);
  if (!target) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Alamat tidak diizinkan. Hanya alamat publik http/https yang bisa dijangkau.' }));
    return;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), download ? 120000 : 25000);
  try {
    const upstream = await fetch(target, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36',
        'Accept': download ? 'application/epub+zip,application/pdf,text/html,text/plain,application/octet-stream,*/*;q=0.7' : 'application/atom+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.6',
        'Accept-Language': 'id,en;q=0.8',
      },
    });
    clearTimeout(timeout);
    if (!upstream.ok) {
      res.writeHead(upstream.status === 404 ? 404 : 502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: `Sumber menolak permintaan (HTTP ${upstream.status}).` }));
      return;
    }
    const limit = download ? 180 * 1024 * 1024 : 5 * 1024 * 1024;
    const declared = Number(upstream.headers.get('content-length') || 0);
    if (declared > limit) {
      res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Berkas dari sumber ini terlalu besar untuk Lumen.' }));
      return;
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.byteLength > limit) {
      res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Berkas dari sumber ini terlalu besar untuk Lumen.' }));
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Length': buffer.byteLength });
    res.end(buffer);
  } catch (error) {
    clearTimeout(timeout);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: error?.name === 'AbortError' ? 'Sumber tidak merespons tepat waktu.' : 'Tidak dapat menjangkau sumber di internet.' }));
    } else {
      res.end();
    }
  }
}

/**
 * Create (but do not start) the zero-dependency static + proxy server. The Electron desktop
 * wrapper imports this same function so OPDS downloads and the dictionary proxy work there too.
 * @param {{ distDir?: string, host?: string, port?: number }} [options]
 */
export function createLumenServer({ distDir = dist, host: bindHost = '127.0.0.1', port: listenPort = 4173 } = {}) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (url.pathname === '/api/proxy' || url.pathname === '/api/download') {
        if (req.method !== 'GET') {
          res.writeHead(405, { Allow: 'GET' });
          res.end();
          return;
        }
        await proxyFetch(url.searchParams.get('url') || '', res, { download: url.pathname === '/api/download' });
        return;
      }
      if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
        res.writeHead(405, { Allow: 'GET, HEAD' });
        res.end();
        return;
      }
      if (!fs.existsSync(distDir)) {
        res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html><body style="font-family:system-ui;padding:40px"><h1>Lumen belum dibangun</h1><p>Jalankan <code>npm install</code> lalu <code>npm run build</code> di folder app terlebih dahulu.</p></body></html>');
        return;
      }
      let pathname = decodeURIComponent(url.pathname);
      if (pathname === '/') pathname = '/index.html';
      const normalized = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
      let file = path.join(distDir, normalized);
      if (!file.startsWith(distDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      try {
        const stat = await fsp.stat(file);
        if (stat.isDirectory()) file = path.join(file, 'index.html');
      } catch {
        // The app has no client-side routes, but serve index.html for an extension-less path.
        if (!path.extname(pathname)) file = path.join(distDir, 'index.html');
        else {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Berkas tidak ditemukan.');
          return;
        }
      }
      const ext = path.extname(file).toLowerCase();
      const stat = await fsp.stat(file);
      const cache = ext === '.html' || path.basename(file) === 'sw.js' || path.basename(file) === 'manifest.webmanifest' || /workbox-/.test(file) ? 'no-cache' : 'public, max-age=600';
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(file).pipe(res);
    } catch (error) {
      console.error('Permintaan gagal:', error?.message || error);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Kesalahan server.');
    }
  });
}

// Only start automatically when executed as a script (node server.mjs), not when imported by
// the Electron wrapper. `host`/`port`/`noOpen` come from CLI flags parsed above.
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const server = createLumenServer({ distDir: dist, host, port });
  server.listen(port, host, () => {
    const appUrl = `http://${host}:${port}`;
    console.log(`\n  Lumen Reader siap di ${appUrl}\n  Tekan Ctrl+C untuk menghentikan server. Data tersimpan di browser perangkat ini.\n`);
    if (!noOpen) {
      try {
        if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', appUrl], { detached: true, stdio: 'ignore' }).unref();
        else if (process.platform === 'darwin') spawn('open', [appUrl], { detached: true, stdio: 'ignore' }).unref();
        else spawn('xdg-open', [appUrl], { detached: true, stdio: 'ignore' }).unref();
      } catch {
        // The URL is printed above; the user can open it manually.
      }
    }
  });
}
