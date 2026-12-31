// Copy the production web build and the loopback server into the Electron desktop project.
// Run after `npm run build` (root base):  npm run desktop:prepare
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const desktopDir = process.env.LUMEN_DESKTOP_DIR
  ? path.resolve(process.env.LUMEN_DESKTOP_DIR)
  : path.resolve(appDir, '..', 'desktop');
const renderer = path.join(desktopDir, 'renderer');
const dist = path.join(appDir, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  throw new Error('dist belum ada. Jalankan "npm run build" terlebih dahulu.');
}
if (!fs.existsSync(desktopDir)) {
  throw new Error(`Folder desktop tidak ditemukan: ${desktopDir}`);
}
fs.rmSync(renderer, { recursive: true, force: true });
fs.mkdirSync(renderer, { recursive: true });
fs.cpSync(dist, renderer, { recursive: true });
fs.copyFileSync(path.join(appDir, 'server.mjs'), path.join(desktopDir, 'server.mjs'));
const files = fs.readdirSync(renderer).length;
console.log(`Renderer desktop siap: ${files} entri di ${renderer}`);
console.log('Jalankan "npm install" dan "npm run build" di folder desktop untuk membuat EXE.');
