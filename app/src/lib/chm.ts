// CHM (Microsoft Compiled HTML Help) reader.
// A CHM is an ITSS container: 7-Zip's official codebase, compiled to WebAssembly, extracts
// its HTML, images and help contents; this module then turns those legacy pages into clean,
// themeable reader chapters. Everything happens locally in the browser.
import SevenZip from '7z-wasm';
import sevenZipWasmUrl from '7z-wasm/7zz.wasm?url';
import DOMPurify from 'dompurify';
import { naturalCompare } from './utils';

export interface ChmPage {
  title: string;
  html: string;
  text: string;
  sourcePath: string;
}

export interface ChmBook {
  title: string;
  pages: ChmPage[];
  pageCount: number;
  imageCount: number;
}

const HTML_RE = /\.(?:html?|xhtml)$/i;
const IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  ico: 'image/x-icon',
  avif: 'image/avif',
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + chunk)));
  }
  return btoa(binary);
}

function decodeText(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  // Legacy HTML Help pages are often Windows-1252 even when they declare no charset.
  const head = new TextDecoder('windows-1252').decode(bytes.subarray(0, Math.min(bytes.length, 2048)));
  const declared = /charset\s*=\s*["']?\s*([a-z0-9_\-]+)/i.exec(head)?.[1]?.toLowerCase();
  if (declared && /^(utf-16|utf-16le|utf-16be)$/.test(declared)) {
    try {
      return new TextDecoder(declared === 'utf-16' ? 'utf-16le' : declared).decode(bytes);
    } catch {
      // fall through
    }
  }
  if (declared && /^(gb2312|gbk|shift_jis|euc-kr|big5|iso-8859|windows-125)/.test(declared)) {
    try {
      return new TextDecoder(declared).decode(bytes);
    } catch {
      // fall through
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function normalizeZipPath(path: string): string {
  const stack: string[] = [];
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function dirName(path: string): string {
  const i = path.lastIndexOf('/');
  return i >= 0 ? path.slice(0, i) : '';
}

function resolvePath(baseDir: string, href: string): string {
  let clean = href.split('#')[0].split('?')[0].trim();
  try {
    clean = decodeURIComponent(clean);
  } catch {
    // Use the raw text if it was not percent-encoded.
  }
  clean = clean.replace(/\\/g, '/');
  if (clean.startsWith('/')) return normalizeZipPath(clean);
  return normalizeZipPath(`${baseDir}/${clean}`);
}

function normalizeLabel(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

async function extractWithSevenZip(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const wasmBinary = await (await fetch(sevenZipWasmUrl)).arrayBuffer();
  const zip = await SevenZip({
    wasmBinary,
    locateFile: () => sevenZipWasmUrl,
    noFSInit: false,
    print: () => undefined,
    printErr: () => undefined,
    stdin: () => 0,
  });
  const archiveName = '/lumen-input.chm';
  const outputDir = '/lumen-out';
  const data = new Uint8Array(buffer);
  const stream = zip.FS.open(archiveName, 'w+');
  try {
    zip.FS.write(stream, data, 0, data.length);
  } finally {
    zip.FS.close(stream);
  }
  try {
    zip.callMain(['x', archiveName, `-o${outputDir}`, '-y', '-bb0']);
  } catch (error: any) {
    // Emscripten's callMain sometimes surfaces the program's exit status as an exception.
    if (error && typeof error === 'object' && 'status' in error && error.status === 0) {
      // success
    } else {
      throw error;
    }
  }
  const files = new Map<string, Uint8Array>();
  const walk = (dir: string) => {
    let names: string[] = [];
    try {
      names = zip.FS.readdir(dir);
    } catch {
      return;
    }
    for (const name of names) {
      if (name === '.' || name === '..') continue;
      const full = `${dir}/${name}`;
      const stat = zip.FS.stat(full);
      if (zip.FS.isDir(stat.mode)) {
        walk(full);
      } else if (zip.FS.isFile(stat.mode)) {
        const rel = full.startsWith(`${outputDir}/`) ? full.slice(outputDir.length + 1) : full;
        // Copy out of Emscripten's heap so the module can be garbage collected.
        files.set(rel, new Uint8Array(zip.FS.readFile(full)));
      }
    }
  };
  walk(outputDir);
  return files;
}

function cleanPageHtml(rawHtml: string, title: string, baseDir: string, files: Map<string, Uint8Array>, lowerLookup: Map<string, string>): { html: string; imageCount: number } {
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script, style, link, iframe, frame, frameset, object, embed, applet, form, input, button, textarea, select, audio, video').forEach((el) => el.remove());
  let imageCount = 0;
  for (const el of Array.from(doc.querySelectorAll('img'))) {
    const rawSrc = el.getAttribute('src') ?? '';
    if (!rawSrc || /^(data:|https?:|blob:)/i.test(rawSrc)) continue;
    const wanted = resolvePath(baseDir, rawSrc).toLowerCase();
    const actual = lowerLookup.get(wanted) ?? lowerLookup.get(normalizeZipPath(rawSrc).toLowerCase());
    const bytes = actual ? files.get(actual) : undefined;
    if (!bytes) {
      el.remove();
      continue;
    }
    const ext = actual!.split('.').pop()?.toLowerCase() ?? '';
    const mime = IMAGE_MIME[ext];
    if (!mime) {
      el.remove();
      continue;
    }
    el.setAttribute('src', `data:${mime};base64,${bytesToBase64(bytes)}`);
    el.removeAttribute('srcset');
    el.removeAttribute('loading');
    imageCount += 1;
  }
  // Legacy Help pages bring their own tiny style sheets. Reading themes remain in charge of
  // typography instead of letting 1990s inline fonts override the user's choices.
  doc.querySelectorAll('[style]').forEach((el) => el.removeAttribute('style'));
  doc.querySelectorAll('body *').forEach((el) => {
    // Keep semantic tags and tables; strip presentational legacy attributes.
    for (const attr of ['bgcolor', 'text', 'link', 'vlink', 'alink', 'background', 'face', 'size', 'color', 'width', 'height', 'border', 'cellpadding', 'cellspacing', 'align', 'valign']) {
      if (el.hasAttribute(attr)) {
        if (['width', 'height'].includes(attr) && ['IMG', 'TABLE', 'TD', 'TH'].includes(el.tagName)) continue;
        el.removeAttribute(attr);
      }
    }
  });
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    const href = a.getAttribute('href') ?? '';
    if (/^https?:/i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    } else if (!href.startsWith('#')) {
      // Cross-page CHM links point to pages that are now separate chapters. Readers can use
      // the generated Contents panel; keep anchor-only links inside the current page.
      const target = resolvePath(baseDir, href).toLowerCase();
      const targetPage = target.endsWith('.htm') || target.endsWith('.html') || target.endsWith('.xhtml');
      if (targetPage) {
        a.removeAttribute('href');
      } else {
        a.setAttribute('href', '#');
      }
    }
  }
  // Avoid showing the same heading twice: the reader prints the chapter title itself.
  const firstHeading = doc.body.querySelector('h1, h2, h3');
  if (firstHeading && normalizeLabel(firstHeading.textContent ?? '') === normalizeLabel(title)) firstHeading.remove();
  doc.querySelectorAll('h1').forEach((h) => {
    if (!h.textContent?.trim()) h.remove();
  });
  const html = DOMPurify.sanitize(doc.body.innerHTML, {
    USE_PROFILES: { html: true },
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ['target', 'rel'],
  });
  return { html, imageCount };
}

function parseToc(hhcText: string, hhcPath: string, lowerLookup: Map<string, string>): { order: string[]; labels: Map<string, string> } {
  const order: string[] = [];
  const labels = new Map<string, string>();
  const doc = new DOMParser().parseFromString(hhcText, 'text/html');
  const objects = Array.from(doc.querySelectorAll('object')).filter((o) => (o.getAttribute('type') ?? '').toLowerCase().includes('text/sitemap'));
  for (const obj of objects) {
    let name = '';
    let local = '';
    for (const param of Array.from(obj.querySelectorAll('param'))) {
      const key = (param.getAttribute('name') ?? '').toLowerCase();
      if (key === 'name') name = (param.getAttribute('value') ?? '').replace(/\s+/g, ' ').trim();
      if (key === 'local') local = (param.getAttribute('value') ?? '').trim();
    }
    if (!local) continue;
    const clean = local.split('#')[0].split('?')[0];
    if (!HTML_RE.test(clean)) continue;
    const resolved = resolvePath(dirName(hhcPath), clean).toLowerCase();
    const actual = lowerLookup.get(resolved) ?? lowerLookup.get(normalizeZipPath(clean).toLowerCase());
    if (!actual) continue;
    if (!labels.has(actual)) {
      labels.set(actual, name || actual.split('/').pop() || actual);
      order.push(actual);
    }
  }
  return { order, labels };
}

export async function extractChmBook(buffer: ArrayBuffer): Promise<ChmBook> {
  if (buffer.byteLength < 4) throw new Error('Berkas CHM kosong.');
  const signature = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (signature !== 'ITSF') throw new Error('Berkas ini bukan arsip CHM yang valid.');
  let files: Map<string, Uint8Array>;
  try {
    files = await extractWithSevenZip(buffer);
  } catch (error: any) {
    console.error('Ekstraksi CHM gagal:', error?.message ?? error);
    throw new Error('CHM rusak, terenkripsi, atau strukturnya tidak dikenali.');
  }
  if (files.size === 0) throw new Error('CHM tidak berisi berkas yang bisa diekstrak.');
  const lowerLookup = new Map<string, string>();
  for (const name of files.keys()) lowerLookup.set(name.toLowerCase(), name);

  // Read table of contents from the first usable .hhc (sitemap) file.
  const hhcFiles = Array.from(files.keys()).filter((n) => /\.hhc$/i.test(n)).sort((a, b) => (files.get(b)!.length ?? 0) - (files.get(a)!.length ?? 0));
  let tocOrder: string[] = [];
  const tocLabels = new Map<string, string>();
  for (const hhc of hhcFiles) {
    const parsed = parseToc(decodeText(files.get(hhc)!), hhc, lowerLookup);
    if (parsed.order.length) {
      tocOrder = parsed.order;
      for (const [key, value] of parsed.labels) tocLabels.set(key, value);
      break;
    }
  }

  const htmlFiles = Array.from(files.keys())
    .filter((n) => HTML_RE.test(n) && !/(^|\/)[#$]/.test(n))
    .sort((a, b) => {
      const depthA = a.split('/').length;
      const depthB = b.split('/').length;
      return depthA - depthB || naturalCompare(a, b);
    });
  const ordered = Array.from(new Set([...tocOrder, ...htmlFiles.filter((p) => !tocOrder.includes(p))]));
  const pages: ChmPage[] = [];
  let imageCount = 0;
  let firstContentTitle = '';
  let firstContentPath = '';
  for (const filePath of ordered) {
    const bytes = files.get(filePath);
    if (!bytes) continue;
    const raw = decodeText(bytes);
    if (!/<html|<body|<h[1-3]|<p[ >]/i.test(raw)) continue;
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc.querySelectorAll('script, style, frameset, frame, title').forEach((el) => el.remove());
    const visibleText = (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
    const hasImage = Boolean(doc.querySelector('img'));
    if (visibleText.length < 20 && !hasImage) continue;
    const pageHeading = (doc.querySelector('h1, h2, h3')?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const rawDoc = new DOMParser().parseFromString(raw, 'text/html');
    const documentTitle = (rawDoc.querySelector('title')?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const tocLabel = toclabels_get(tocLabels, filePath);
    const title = tocLabel || pageHeading || documentTitle || filePath.split('/').pop()!.replace(HTML_RE, '') || 'Halaman';
    const cleaned = cleanPageHtml(raw, title, dirName(filePath), files, lowerLookup);
    if (!cleaned.html.trim()) continue;
    const textDoc = new DOMParser().parseFromString(cleaned.html, 'text/html');
    const text = (textDoc.body.textContent ?? '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!text && !cleaned.html.includes('<img')) continue;
    if (!firstContentTitle && !filePath.toLowerCase().endsWith('start.htm') && text.length > 40) {
      firstContentTitle = documentTitle || pageHeading || tocLabel;
      firstContentPath = filePath;
    }
    pages.push({ title, html: cleaned.html, text, sourcePath: filePath });
    imageCount += cleaned.imageCount;
  }
  if (pages.length === 0) throw new Error('CHM ini tidak memiliki halaman HTML yang dapat ditampilkan.');
  const startPage = pages.find((p) => p.sourcePath.toLowerCase() === 'start.htm' || p.sourcePath.toLowerCase() === 'start.html');
  const title = (startPage ? firstContentTitle || 'Panduan' : firstContentTitle) || pages[0].title.replace(/\s+(start|home|index)(\s+page)?$/i, '').trim() || 'Dokumen CHM';
  // If the start page title is much more specific than the content title, prefer it.
  const startTitle = startPage?.title ?? '';
  const finalTitle = startTitle && !/^start(\s+page)?$/i.test(startTitle) && startTitle !== 'Halaman' ? startTitle.replace(/\s+start\s+page$/i, '').trim() || startTitle : title;
  return { title: finalTitle || title || 'Dokumen CHM', pages, pageCount: pages.length, imageCount };
}

function toclabels_get(labels: Map<string, string>, path: string): string {
  return labels.get(path) ?? '';
}
