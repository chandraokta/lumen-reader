// PDF.js loads optional support files lazily (built-in CMaps for CJK text, standard font data,
// ICC profiles and WASM image decoders such as OpenJPEG/JPEG2000 and JBIG2). They are not bundled
// by Vite automatically, so copy them to public/pdfjs; the build then ships them under
// `${BASE_URL}pdfjs/` for the PWA, Android WebView, Electron and GitHub Pages subpath alike.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(appDir, 'node_modules', 'pdfjs-dist');
const target = path.join(appDir, 'public', 'pdfjs');
const dirs = ['cmaps', 'standard_fonts', 'wasm', 'iccs'];
let files = 0;
for (const dir of dirs) {
  const from = path.join(source, dir);
  if (!fs.existsSync(from)) throw new Error(`pdfjs-dist/${dir} tidak ditemukan. Jalankan npm install terlebih dahulu.`);
  const to = path.join(target, dir);
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  fs.cpSync(from, to, { recursive: true });
  files += fs.readdirSync(to).length;
}
console.log(`PDF.js support assets siap: ${files} berkas di public/pdfjs (cmaps, standard_fonts, wasm, iccs).`);
