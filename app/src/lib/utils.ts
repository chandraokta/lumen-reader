import type { Book, BookFormat } from '../types';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** True when running inside the Capacitor Android/iOS shell rather than a normal browser/PWA. */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as any).Capacitor;
  return Boolean(cap && (cap.isNativePlatform?.() || cap.getPlatform?.() === 'android' || cap.getPlatform?.() === 'ios'));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function stripHtml(html: string): string {
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function countWords(text: string): number {
  const matches = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu);
  return matches ? matches.length : 0;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  if (minutes < 60) return `${minutes} mnt`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} j ${m} mnt` : `${h} jam`;
}

export function formatDuration(ms: number): string {
  return formatMinutes(ms / 60000);
}

export function formatRelative(timestamp?: number): string {
  if (!timestamp) return 'Belum dibaca';
  const diff = Date.now() - timestamp;
  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'Baru saja';
  if (diff < hour) return `${Math.floor(diff / minute)} menit lalu`;
  if (diff < day) return `${Math.floor(diff / hour)} jam lalu`;
  if (diff < 2 * day) return 'Kemarin';
  if (diff < 7 * day) return `${Math.floor(diff / day)} hari lalu`;
  return new Date(timestamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDate(timestamp: number, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  return new Date(timestamp).toLocaleDateString('id-ID', opts);
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

/** Local calendar date, not UTC, because reading days follow the reader's clock. */
export function dayKey(input: number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function startOfDay(input: number | Date): number {
  const d = input instanceof Date ? new Date(input) : new Date(input);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function readingEstimate(words: number, wpm = 230): string {
  const minutes = Math.max(1, Math.round(words / wpm));
  return formatMinutes(minutes);
}

export function formatLabel(format: BookFormat): string {
  const labels: Record<BookFormat, string> = {
    txt: 'Teks',
    md: 'Markdown',
    html: 'HTML',
    epub: 'EPUB',
    pdf: 'PDF',
    cbz: 'Komik CBZ',
    cbr: 'Komik CBR',
    docx: 'Word',
    odt: 'OpenDocument',
    rtf: 'RTF',
    fb2: 'FictionBook',
    chm: 'CHM Help',
    image: 'Gambar',
  };
  return labels[format] ?? format.toUpperCase();
}

export function formatExtension(ext: string): BookFormat | null {
  const map: Record<string, BookFormat> = {
    txt: 'txt',
    text: 'txt',
    md: 'md',
    markdown: 'md',
    html: 'html',
    htm: 'html',
    xhtml: 'html',
    epub: 'epub',
    pdf: 'pdf',
    cbz: 'cbz',
    cbr: 'cbr',
    rar: 'cbr',
    docx: 'docx',
    odt: 'odt',
    rtf: 'rtf',
    fb2: 'fb2',
    chm: 'chm',
    png: 'image',
    jpg: 'image',
    jpeg: 'image',
    webp: 'image',
    gif: 'image',
    avif: 'image',
    bmp: 'image',
  };
  return map[ext.toLowerCase()] ?? null;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca berkas'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  if (head.includes(';base64')) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function plainTextToParagraphs(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

export function getBookSnippet(book: Book): string {
  return book.description || `${book.author} • ${book.totalWords.toLocaleString('id-ID')} kata`;
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, wait: number): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/* ------------------------------------------------------------------ */
/*  Original cover art, generated as self-contained SVG data URLs.     */
/* ------------------------------------------------------------------ */

const COVER_PALETTES = [
  { a: '#1d4b3e', b: '#0b2624', glow: '#e6b45e', ink: '#f8ecd4', accent: '#79aa91', dark: false },
  { a: '#7a3f35', b: '#2a1719', glow: '#f3c58b', ink: '#fff0db', accent: '#d18d62', dark: false },
  { a: '#243a5e', b: '#0e182f', glow: '#e7c982', ink: '#f7edd7', accent: '#8ca6c9', dark: false },
  { a: '#d8c7a2', b: '#b7a27b', glow: '#8c4b35', ink: '#2b261f', accent: '#745f45', dark: true },
  { a: '#54435f', b: '#22182e', glow: '#efbf7a', ink: '#f9ebda', accent: '#b08ab9', dark: false },
  { a: '#d9a156', b: '#9b5c32', glow: '#fff0c4', ink: '#2b211a', accent: '#6e3e27', dark: true },
  { a: '#2a5c63', b: '#0f2b31', glow: '#f0ce8a', ink: '#f4ebd8', accent: '#86b7b1', dark: false },
  { a: '#344238', b: '#141d17', glow: '#d8aa61', ink: '#f4eee0', accent: '#7e9b7d', dark: false },
];

function wrapCoverTitle(title: string, maxChars: number): string[] {
  const words = title.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

export function generateCoverDataUrl(title: string, author: string, seed = title, paletteOverride?: number): string {
  const hash = hashString(`${seed}|${title}`);
  const palette = COVER_PALETTES[paletteOverride !== undefined ? Math.abs(paletteOverride) % COVER_PALETTES.length : hash % COVER_PALETTES.length];
  const motif = hash % 5;
  const W = 480;
  const H = 720;
  const safeTitle = title.trim() || 'Tanpa Judul';
  const fontSize = safeTitle.length > 34 ? 39 : safeTitle.length > 20 ? 46 : 54;
  const maxChars = Math.max(6, Math.floor(376 / (fontSize * 0.64)));
  const titleLines = wrapCoverTitle(safeTitle.toUpperCase(), maxChars);
  const titleY = 350 - Math.max(0, titleLines.length - 2) * 24;
  const titleSvg = titleLines
    .map((line, i) => `<text x="44" y="${titleY + i * (fontSize + 7)}" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="700" letter-spacing="1.5" fill="${palette.ink}">${escapeHtml(line)}</text>`)
    .join('');
  const safeAuthor = escapeHtml(author.trim() || 'Penulis');
  const starlight = Array.from({ length: 18 }, (_, i) => {
    const x = (hash * (i + 3) * 13) % W;
    const y = ((hash >> 3) * (i + 5) * 7) % 300 + 18;
    const r = ((hash >> (i % 5)) % 3) * 0.5 + 0.6;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${palette.ink}" opacity="${0.18 + (i % 4) * 0.12}"/>`;
  }).join('');

  let art = '';
  if (motif === 0) {
    art = `
      <circle cx="338" cy="168" r="88" fill="${palette.glow}" opacity="0.96"/>
      <circle cx="338" cy="168" r="66" fill="${palette.a}" opacity="0.2"/>
      <path d="M0 340 C95 286 150 338 238 296 C314 260 392 282 480 236 L480 420 L0 420 Z" fill="${palette.b}" opacity=".72"/>
      <path d="M0 370 C114 334 210 372 286 330 C370 284 416 300 480 282 L480 430 L0 430 Z" fill="${palette.glow}" opacity=".2"/>
      <g stroke="${palette.ink}" stroke-width="2" fill="none" opacity=".55"><path d="M68 327 C70 262 68 226 88 176"/><path d="M84 228 C57 218 48 200 45 181 C68 186 83 201 84 228Z"/><path d="M73 262 C95 250 106 229 106 213 C85 219 74 235 73 262Z"/></g>`;
  } else if (motif === 1) {
    art = `
      <circle cx="240" cy="170" r="116" fill="none" stroke="${palette.glow}" stroke-width="26" opacity=".92"/>
      <circle cx="240" cy="170" r="56" fill="${palette.glow}" opacity=".96"/>
      <g stroke="${palette.ink}" stroke-width="2.5" fill="none" opacity=".55">
        <path d="M64 394 C94 330 150 296 194 256"/><path d="M128 325 C94 312 76 288 74 262 C104 272 122 297 128 325Z"/>
        <path d="M168 278 C203 269 226 243 232 216 C199 227 176 247 168 278Z"/>
        <path d="M416 394 C392 344 344 312 304 262"/><path d="M352 342 C384 328 403 303 405 278 C377 288 358 313 352 342Z"/>
        <path d="M302 260 C270 247 252 225 246 201 C276 209 296 231 302 260Z"/>
      </g>
      <path d="M0 366 C112 330 174 396 254 354 C322 320 398 344 480 300 L480 430 L0 430Z" fill="${palette.b}" opacity=".74"/>`;
  } else if (motif === 2) {
    art = `
      <circle cx="116" cy="142" r="44" fill="${palette.glow}" opacity=".95"/>
      <path d="M0 328 L128 190 L198 270 L286 150 L390 286 L452 224 L480 252 L480 430 L0 430Z" fill="${palette.b}" opacity=".58"/>
      <path d="M0 366 L112 266 L208 338 L322 224 L412 334 L480 286 L480 430 L0 430Z" fill="${palette.accent}" opacity=".46"/>
      <path d="M0 398 L94 346 L188 384 L300 326 L406 388 L480 346 L480 430 L0 430Z" fill="${palette.b}" opacity=".86"/>`;
  } else if (motif === 3) {
    art = `
      <rect x="92" y="80" width="296" height="274" rx="148" fill="${palette.b}" opacity=".64"/>
      <rect x="110" y="98" width="260" height="238" rx="130" fill="none" stroke="${palette.glow}" stroke-width="2.5" opacity=".86"/>
      <circle cx="240" cy="202" r="74" fill="${palette.glow}" opacity=".86"/>
      <path d="M110 260 C160 228 190 250 240 232 C290 214 326 246 370 212 L370 280 L110 280Z" fill="${palette.b}" opacity=".72"/>
      <g stroke="${palette.glow}" stroke-width="2" opacity=".55"><line x1="240" y1="64" x2="240" y2="98"/><line x1="240" y1="336" x2="240" y2="376"/><line x1="76" y1="202" x2="110" y2="202"/><line x1="370" y1="202" x2="406" y2="202"/></g>`;
  } else {
    art = `
      <circle cx="240" cy="180" r="92" fill="${palette.glow}" opacity=".94"/>
      <g fill="none" stroke="${palette.a}" stroke-width="10" opacity=".55">
        <path d="M0 300 C80 262 150 338 240 300 C330 262 400 338 480 300"/>
        <path d="M0 330 C80 292 150 368 240 330 C330 292 400 368 480 330"/>
        <path d="M0 360 C80 322 150 398 240 360 C330 322 400 398 480 360"/>
      </g>
      <path d="M0 392 C110 360 176 410 254 378 C338 344 408 380 480 352 L480 430 L0 430Z" fill="${palette.b}" opacity=".78"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${palette.a}"/><stop offset="1" stop-color="${palette.b}"/></linearGradient>
    <radialGradient id="halo" cx=".72" cy=".22" r=".7"><stop offset="0" stop-color="${palette.glow}" stop-opacity=".25"/><stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/></radialGradient>
    <pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="${palette.ink}" opacity=".12"/></pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#halo)"/>
  ${starlight}
  ${art}
  <rect y="406" width="${W}" height="314" fill="${palette.b}" opacity=".28"/>
  <rect width="${W}" height="${H}" fill="url(#grain)" opacity=".34"/>
  <rect x="17" y="17" width="446" height="686" rx="3" fill="none" stroke="${palette.ink}" stroke-opacity=".3" stroke-width="1"/>
  <text x="44" y="64" font-family="Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="4" fill="${palette.ink}" opacity=".8">LUMEN EDITIONS</text>
  <line x1="44" y1="${titleY - fontSize - 22}" x2="104" y2="${titleY - fontSize - 22}" stroke="${palette.glow}" stroke-width="3"/>
  ${titleSvg}
  <text x="44" y="626" font-family="Arial, sans-serif" font-size="17" font-weight="700" letter-spacing=".6" fill="${palette.ink}">${safeAuthor}</text>
  <line x1="44" y1="650" x2="436" y2="650" stroke="${palette.ink}" stroke-opacity=".32"/>
  <text x="44" y="676" font-family="Georgia, serif" font-size="14" font-style="italic" fill="${palette.ink}" opacity=".76">Sebuah ruang untuk membaca perlahan.</text>
  <circle cx="421" cy="672" r="10" fill="none" stroke="${palette.glow}" stroke-width="2"/><circle cx="421" cy="672" r="4" fill="${palette.glow}"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function coverAccent(seed: string): string {
  const p = COVER_PALETTES[hashString(seed) % COVER_PALETTES.length];
  return p.glow;
}

export function titleFromFilename(name: string): string {
  return name
    .replace(/\.[^.]+$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Tanpa Judul';
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
