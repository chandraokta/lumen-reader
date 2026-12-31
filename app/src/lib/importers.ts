import JSZip, { type JSZipObject } from 'jszip';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import mammoth from 'mammoth';
import type { Book, BookContent, BookFile, BookFormat, Chapter } from '../types';
import {
  blobToDataUrl,
  countWords,
  escapeHtml,
  formatExtension,
  generateCoverDataUrl,
  naturalCompare,
  plainTextToParagraphs,
  titleFromFilename,
  uid,
} from './utils';
import { extractChmBook } from './chm';
import { pdfDocumentOptions } from './pdfjsOptions';

export interface ImportResult {
  book: Book;
  content?: BookContent;
  file?: BookFile;
  warning?: string;
}

const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  bmp: 'image/bmp',
};
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|svg|avif|bmp)$/i;

function mimeForFile(name: string, fallback = 'application/octet-stream'): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_TYPES[ext] ?? fallback;
}

function sanitize(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ['target', 'rel'],
  });
}

function sanitizeReaderHtml(html: string): string {
  // Remove scripts, frames and embedded objects outright, then sanitize. External links open
  // safely; any leftover tracking attributes disappear with DOMPurify's html profile.
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, link, iframe, frame, object, embed, form, input, button, textarea, select, audio, video').forEach((el) => el.remove());
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') ?? '';
    if (/^https?:/i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    } else if (!href.startsWith('#')) {
      a.removeAttribute('href');
    }
  });
  return sanitize(doc.body.innerHTML);
}

function makeChapter(bookId: string, index: number, title: string, html: string): Chapter {
  const clean = sanitizeReaderHtml(html);
  return {
    id: `${bookId}_c${index + 1}`,
    title: title.trim() || `Bagian ${index + 1}`,
    html: clean,
    text: new DOMParser().parseFromString(clean, 'text/html').body.textContent?.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() ?? '',
  };
}

function firstHeadingText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const heading = doc.querySelector('h1, h2, h3, title');
  return heading?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

function titleFromHtmlOrFallback(html: string, fallback: string): string {
  return firstHeadingText(html) || fallback;
}

function splitHtmlIntoChapters(rawHtml: string, fallbackTitle: string, bookId: string): Chapter[] {
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  const nodes = Array.from(doc.body.children);
  const headingNodes = nodes.filter((n) => /^H[1-3]$/.test(n.tagName));
  // A lone leading H1 followed by H2 sections is the document's title, not chapter one.
  // This is the usual shape produced by Markdown, Word headings and HTML articles.
  const hasLeadingTitle = headingNodes.length > 1 && headingNodes[0].tagName === 'H1' && headingNodes.slice(1).some((n) => n.tagName === 'H2') && nodes[0] === headingNodes[0];
  const chapterHeadingLevel = Math.min(...headingNodes.slice(hasLeadingTitle ? 1 : 0).map((n) => Number(n.tagName[1])));
  const sections: Array<{ title: string; parts: string[] }> = [];
  let current: { title: string; parts: string[] } | null = null;
  let pendingIntro: string[] = [];
  for (const node of nodes) {
    if (hasLeadingTitle && node === headingNodes[0]) continue;
    const isHeading = /^H[1-3]$/.test(node.tagName);
    if (isHeading && Number(node.tagName[1]) <= chapterHeadingLevel) {
      if (current && current.parts.join('').trim()) sections.push(current);
      current = { title: node.textContent?.replace(/\s+/g, ' ').trim() || `Bab ${sections.length + 1}`, parts: pendingIntro };
      pendingIntro = [];
      continue;
    }
    if (!current) {
      // Intro paragraphs between the document title and the first chapter belong to that
      // chapter, so they aren't lost and don't create a stray extra one.
      pendingIntro.push(node.outerHTML);
      continue;
    }
    current.parts.push(node.outerHTML);
  }
  if (current && current.parts.join('').trim()) sections.push(current);
  else if (pendingIntro.length) sections.push({ title: fallbackTitle, parts: pendingIntro });
  if (sections.length === 0) {
    const body = doc.body.innerHTML.trim() || '<p></p>';
    return [makeChapter(bookId, 0, fallbackTitle, body)];
  }
  return sections.map((s, i) => makeChapter(bookId, i, s.title, s.parts.join('\n')));
}

function resolveZipPath(baseDir: string, href: string): string {
  let clean = href.split('#')[0].split('?')[0];
  try {
    clean = decodeURIComponent(clean);
  } catch {
    // keep the original path when it is not percent-encoded
  }
  if (/^[a-z]+:/i.test(clean)) return clean;
  const parts = (clean.startsWith('/') ? clean.slice(1) : `${baseDir ? `${baseDir}/` : ''}${clean}`).split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function dirName(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx >= 0 ? path.slice(0, idx) : '';
}

class ZipIndex {
  private map = new Map<string, JSZipObject>();

  constructor(private zip: JSZip) {
    for (const [name, obj] of Object.entries(zip.files)) {
      this.map.set(name.replace(/^\/+/, '').toLowerCase(), obj);
    }
  }

  find(path: string): JSZipObject | undefined {
    const noLead = path.replace(/^\/+/, '');
    return this.map.get(noLead.toLowerCase());
  }

  findImage(path: string): JSZipObject | undefined {
    const obj = this.find(path);
    return obj && IMAGE_EXT_RE.test(obj.name) ? obj : undefined;
  }

  async text(path: string): Promise<string | null> {
    const obj = this.find(path);
    if (!obj) return null;
    return obj.async('string');
  }
}

async function imageObjectToDataUrl(obj: JSZipObject): Promise<string> {
  const base64 = await obj.async('base64');
  return `data:${mimeForFile(obj.name, 'image/png')};base64,${base64}`;
}

function decodeBuffer(buffer: ArrayBuffer): { text: string; encoding: string } {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'UTF-16LE' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'UTF-16BE' };
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'Windows-1252' };
  }
}

function plainTextToChapters(text: string, baseTitle: string, bookId: string): Chapter[] {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n');
  if (!normalized.trim()) throw new Error('Berkas teks kosong.');
  const headingRe = /^(?:(?:chapter|bab|bagian|part|book|prologue|epilogue|prolog|epilog)\b[^\n]{0,80}|#{1,3}\s+\S[^\n]{0,78}|[IVXLCDM]{1,7}[.)]\s+\S[^\n]{0,70}|\d{1,3}[.)]\s+\S[^\n]{0,60})$/i;
  const lines = normalized.split('\n');
  const sections: Array<{ title: string; text: string }> = [];
  let curTitle = baseTitle;
  let curLines: string[] = [];
  let foundHeading = false;

  const push = () => {
    const body = curLines.join('\n').trim();
    if (body) sections.push({ title: curTitle, text: body });
    curLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length > 0 && trimmed.length <= 88 && headingRe.test(trimmed)) {
      if (curLines.join('\n').trim()) push();
      curTitle = trimmed.replace(/^#{1,3}\s*/, '').replace(/^\*+|\*+$/g, '').trim();
      foundHeading = true;
    } else {
      curLines.push(line);
    }
  }
  if (curLines.join('\n').trim()) {
    if (foundHeading || curTitle !== baseTitle) push();
    else sections.push({ title: baseTitle, text: curLines.join('\n').trim() });
  } else if (sections.length === 0) {
    push();
  }
  if (sections.length === 0) sections.push({ title: baseTitle, text: normalized.trim() });

  // Large text files are gently divided at paragraph boundaries so pagination stays fast.
  const expanded: Array<{ title: string; text: string }> = [];
  for (const section of sections) {
    if (section.text.length <= 12000) {
      expanded.push(section);
      continue;
    }
    const paragraphs = section.text.split(/\n\s*\n/);
    let bucket = '';
    let part = 1;
    const flush = () => {
      if (bucket.trim()) {
        expanded.push({ title: part === 1 ? section.title : `${section.title} · lanjutan ${part}`, text: bucket.trim() });
        part += 1;
        bucket = '';
      }
    };
    for (const paragraph of paragraphs) {
      if (bucket.length + paragraph.length > 8000 && bucket) flush();
      bucket += `${paragraph}\n\n`;
    }
    flush();
  }
  return expanded.map((s, i) => makeChapter(bookId, i, s.title, plainTextToParagraphs(s.text)));
}

function baseBook(file: File, format: BookFormat, partial: Partial<Book> = {}): Book {
  const title = partial.title?.trim() || titleFromFilename(file.name);
  const author = partial.author?.trim() || 'Penulis tidak diketahui';
  const now = Date.now();
  return {
    id: uid('book'),
    title,
    author,
    format,
    addedAt: now,
    updatedAt: now,
    favorite: false,
    rating: 0,
    tags: [],
    description: '',
    cover: generateCoverDataUrl(title, author, file.name),
    totalWords: 0,
    totalChars: 0,
    sourceName: file.name,
    fileSize: file.size,
    fingerprint: `${file.name}:${file.size}:${file.lastModified}`,
    language: 'id',
    ...partial,
  };
}

function finalizeContent(book: Book, chapters: Chapter[]): ImportResult {
  const clean = chapters.filter((c) => c.text.trim().length > 0 || /<img\b/i.test(c.html));
  if (clean.length === 0) throw new Error('Tidak ada teks yang bisa ditampilkan dari berkas ini.');
  clean.forEach((c, i) => {
    c.id = `${book.id}_c${i + 1}`;
  });
  const totalWords = clean.reduce((sum, c) => sum + countWords(c.text), 0);
  const totalChars = clean.reduce((sum, c) => sum + c.text.length, 0);
  book.totalWords = totalWords;
  book.totalChars = totalChars;
  book.hasContent = true;
  if (!book.description) book.description = `${clean.length} bagian • ${totalWords.toLocaleString('id-ID')} kata. Diimpor dari ${book.sourceName ?? 'berkas lokal'}.`;
  if (!book.tags.length) book.tags = [book.format.toUpperCase()];
  return { book, content: { bookId: book.id, chapters: clean } };
}

async function parseTextFile(file: File): Promise<ImportResult> {
  const { text, encoding } = decodeBuffer(await file.arrayBuffer());
  const base = baseBook(file, 'txt');
  const chapters = plainTextToChapters(text, base.title, base.id);
  base.language = encoding === 'UTF-8' ? 'id' : `id (${encoding})`;
  return finalizeContent(base, chapters);
}

async function parseMarkdown(file: File): Promise<ImportResult> {
  const { text } = decodeBuffer(await file.arrayBuffer());
  const base = baseBook(file, 'md');
  const firstLine = text.split(/\r?\n/).find((line) => line.trim());
  if (firstLine && /^#\s+/.test(firstLine)) base.title = firstLine.replace(/^#\s+/, '').trim();
  const rawHtml = await marked.parse(text, { gfm: true, breaks: false });
  const chapters = splitHtmlIntoChapters(String(rawHtml), base.title, base.id);
  return finalizeContent(base, chapters);
}

async function parseHtmlString(file: File, text: string, format: BookFormat = 'html'): Promise<ImportResult> {
  const base = baseBook(file, format);
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const title = doc.querySelector('title')?.textContent?.trim();
  const h1 = doc.querySelector('h1')?.textContent?.trim();
  if (title && title.length < 140) base.title = title;
  else if (h1 && h1.length < 140) base.title = h1;
  const rawHtml = doc.body.innerHTML;
  const chapters = splitHtmlIntoChapters(rawHtml, base.title, base.id);
  return finalizeContent(base, chapters);
}

async function parseFb2Buffer(buffer: ArrayBuffer, file: File): Promise<ImportResult> {
  const { text } = decodeBuffer(buffer);
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Berkas FB2 tidak dapat dibaca.');
  const base = baseBook(file, 'fb2');
  const pick = (tag: string) => xml.getElementsByTagName(tag)[0]?.textContent?.trim() ?? '';
  const first = xml.getElementsByTagName('first-name')[0]?.textContent?.trim() ?? '';
  const last = xml.getElementsByTagName('last-name')[0]?.textContent?.trim() ?? '';
  const middle = xml.getElementsByTagName('middle-name')[0]?.textContent?.trim() ?? '';
  const title = xml.getElementsByTagName('book-title')[0]?.textContent?.trim();
  if (title) base.title = title;
  base.author = [first, middle, last].filter(Boolean).join(' ') || base.author;
  const annotation = xml.getElementsByTagName('annotation')[0];
  if (annotation) base.description = (annotation.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
  const bodies = Array.from(xml.getElementsByTagName('body'));
  const chapters: Chapter[] = [];
  let n = 0;
  for (const body of bodies) {
    const sections = Array.from(body.children).filter((el) => el.tagName.toLowerCase() === 'section');
    if (sections.length === 0) {
      const html = sanitizeReaderHtml(body.innerHTML);
      if (html.trim()) chapters.push(makeChapter(base.id, n++, base.title, html));
      continue;
    }
    for (const section of sections) {
      const titleEl = Array.from(section.children).find((el) => el.tagName.toLowerCase() === 'title');
      const sectionTitle = titleEl?.textContent?.replace(/\s+/g, ' ').trim() || `Bagian ${n + 1}`;
      titleEl?.remove();
      section.querySelectorAll('empty-line').forEach((el) => el.replaceWith(el.ownerDocument.createElement('br')));
      section.querySelectorAll('image').forEach((el) => el.remove());
      const html = section.innerHTML;
      if ((section.textContent ?? '').trim()) chapters.push(makeChapter(base.id, n++, sectionTitle, html));
    }
  }
  if (chapters.length === 0) chapters.push(...splitHtmlIntoChapters(xml.documentElement.textContent ?? '', base.title, base.id));
  return finalizeContent(base, chapters);
}

async function parseEpub(file: File): Promise<ImportResult> {
  const buffer = await file.arrayBuffer();
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Berkas EPUB rusak atau tidak dapat dibuka.');
  }
  const index = new ZipIndex(zip);
  const containerXml = await index.text('META-INF/container.xml');
  if (!containerXml) throw new Error('EPUB tidak memiliki META-INF/container.xml.');
  const containerDoc = new DOMParser().parseFromString(containerXml, 'application/xml');
  const rootfile = containerDoc.querySelector('rootfile')?.getAttribute('full-path') ?? Object.keys(zip.files).find((n) => n.toLowerCase().endsWith('.opf'));
  if (!rootfile) throw new Error('EPUB tidak memiliki berkas OPF.');
  const opfText = await index.text(rootfile);
  if (!opfText) throw new Error('Berkas OPF EPUB tidak ditemukan.');
  const opf = new DOMParser().parseFromString(opfText, 'application/xml');
  const opfDir = dirName(rootfile);
  const getDc = (tag: string) => Array.from(opf.getElementsByTagNameNS('*', tag)).map((n) => (n.textContent ?? '').trim()).filter(Boolean);
  const title = getDc('title')[0] || titleFromFilename(file.name);
  const creators = getDc('creator');
  const description = getDc('description')[0]?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ?? '';
  const language = getDc('language')[0];
  const publisher = getDc('publisher')[0];
  const subjects = getDc('subject').slice(0, 4);

  const manifestEl = opf.getElementsByTagName('manifest')[0];
  const manifest = new Map<string, { href: string; mediaType: string; properties: string; path: string }>();
  if (manifestEl) {
    for (const item of Array.from(manifestEl.children)) {
      const id = item.getAttribute('id') ?? '';
      const href = item.getAttribute('href') ?? '';
      const path = resolveZipPath(opfDir, href);
      manifest.set(id, {
        href,
        mediaType: item.getAttribute('media-type') ?? '',
        properties: item.getAttribute('properties') ?? '',
        path,
      });
    }
  }
  const spineEl = opf.getElementsByTagName('spine')[0];
  const spineIds = spineEl ? Array.from(spineEl.children).map((el) => el.getAttribute('idref') ?? '').filter(Boolean) : [];

  // Table of contents: EPUB3 nav first, EPUB2 NCX as a fallback.
  const tocMap = new Map<string, string>();
  const collectNav = async (navItem: { path: string }) => {
    const navText = await index.text(navItem.path);
    if (!navText) return;
    const navDoc = new DOMParser().parseFromString(navText, 'text/html');
    navDoc.querySelectorAll('nav a[href]').forEach((a) => {
      const href = a.getAttribute('href') ?? '';
      const path = resolveZipPath(dirName(navItem.path), href);
      const label = (a.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (label && !tocMap.has(path.toLowerCase())) tocMap.set(path.toLowerCase(), label);
    });
  };
  const navItem = Array.from(manifest.values()).find((item) => item.properties.split(/\s+/).includes('nav'));
  if (navItem) await collectNav(navItem);
  if (tocMap.size === 0) {
    const ncxItem = Array.from(manifest.values()).find((item) => item.mediaType.includes('dtbncx'));
    if (ncxItem) {
      const ncxText = await index.text(ncxItem.path);
      if (ncxText) {
        const ncx = new DOMParser().parseFromString(ncxText, 'application/xml');
        Array.from(ncx.getElementsByTagName('navPoint')).forEach((point) => {
          const src = point.getElementsByTagName('content')[0]?.getAttribute('src');
          const label = point.getElementsByTagName('navLabel')[0]?.textContent?.trim();
          if (src && label) tocMap.set(resolveZipPath(dirName(ncxItem.path), src).toLowerCase(), label);
        });
      }
    }
  }

  let coverDataUrl = '';
  const coverMeta = Array.from(opf.getElementsByTagName('meta')).find((m) => m.getAttribute('name') === 'cover');
  const coverId = coverMeta?.getAttribute('content');
  let coverItem = (coverId ? manifest.get(coverId) : undefined) ?? Array.from(manifest.values()).find((item) => item.properties.split(/\s+/).includes('cover-image'));
  if (coverItem) {
    const coverObj = index.findImage(coverItem.path);
    if (coverObj) {
      try {
        coverDataUrl = await imageObjectToDataUrl(coverObj);
      } catch {
        coverDataUrl = '';
      }
    }
  }

  const chapters: Chapter[] = [];
  let ordinal = 0;
  for (const idref of spineIds) {
    const item = manifest.get(idref);
    if (!item) continue;
    if (!/html|xml/i.test(item.mediaType) && !/\.x?html?$/i.test(item.path)) continue;
    const raw = await index.text(item.path);
    if (!raw) continue;
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc.querySelectorAll('script, style, link, iframe, object, embed').forEach((el) => el.remove());

    // Embed referenced images as data URLs so the normalized chapter survives reloads.
    const chapterDir = dirName(item.path);
    for (const el of Array.from(doc.querySelectorAll('img, source'))) {
      const src = el.getAttribute('src') ?? '';
      if (!src || /^(data:|https?:|blob:)/i.test(src)) continue;
      const imgObj = index.findImage(resolveZipPath(chapterDir, src));
      if (imgObj) {
        try {
          el.setAttribute('src', await imageObjectToDataUrl(imgObj));
        } catch {
          el.remove();
        }
      } else {
        el.remove();
      }
    }
    for (const el of Array.from(doc.querySelectorAll('image'))) {
      const href = el.getAttribute('xlink:href') ?? el.getAttribute('href') ?? '';
      if (!href) {
        el.remove();
        continue;
      }
      const imgObj = index.findImage(resolveZipPath(chapterDir, href));
      if (imgObj) {
        try {
          const img = doc.createElement('img');
          img.setAttribute('src', await imageObjectToDataUrl(imgObj));
          img.setAttribute('alt', doc.querySelector('title')?.textContent ?? '');
          el.replaceWith(img);
        } catch {
          el.remove();
        }
      } else {
        el.remove();
      }
    }
    for (const el of Array.from(doc.querySelectorAll('a[href]'))) {
      const href = el.getAttribute('href') ?? '';
      if (!href.startsWith('#') && !/^[a-z]+:/i.test(href)) {
        el.setAttribute('href', '#');
      }
    }
    const bodyHtml = sanitizeReaderHtml(doc.body.innerHTML);
    const plainLength = (doc.body.textContent ?? '').trim().length;
    if (!bodyHtml.trim() || (plainLength < 12 && !/<img\b/i.test(bodyHtml))) continue;
    const key = item.path.toLowerCase();
    const heading = firstHeadingText(bodyHtml);
    const title = tocMap.get(key) || heading || `Bab ${ordinal + 1}`;
    // Some publishers, including older Project Gutenberg files, ship the entire book in one
    // XHTML spine item. Honour the internal headings instead of turning it into one giant chapter.
    const internalHeadings = doc.querySelectorAll('h1, h2, h3').length;
    if (internalHeadings >= 3 && bodyHtml.length > 12000) {
      const split = splitHtmlIntoChapters(bodyHtml, title, basePlaceholder());
      if (split.length > 1) {
        for (const piece of split) {
          chapters.push(piece);
          ordinal += 1;
        }
        continue;
      }
    }
    // When the first heading is exactly the chapter label (already shown as the chapter
    // title), avoid printing it twice in the reading view.
    let chapterHtml = bodyHtml;
    const firstHeadingEl = doc.body.querySelector('h1, h2, h3');
    const firstHeadingLabel = firstHeadingEl?.textContent?.replace(/\s+/g, ' ').trim();
    if (firstHeadingEl && firstHeadingLabel && (firstHeadingLabel === heading || firstHeadingLabel === title)) {
      firstHeadingEl.remove();
      chapterHtml = sanitizeReaderHtml(doc.body.innerHTML);
    }
    const chapter = makeChapter(basePlaceholder(), ordinal, title, chapterHtml);
    chapters.push(chapter);
    ordinal += 1;
  }

  // base id must exist before chapter ids; rebuild ids after choosing it.
  const base = baseBook(file, 'epub', {
    title,
    author: creators.join(', ') || 'Penulis tidak diketahui',
    description: description || undefined,
    language: language || 'id',
    publisher: publisher || undefined,
    tags: subjects.length ? subjects : ['EPUB'],
    cover: coverDataUrl || undefined,
  });
  chapters.forEach((c, i) => {
    c.id = `${base.id}_c${i + 1}`;
  });
  if (!base.cover) base.cover = generateCoverDataUrl(base.title, base.author, file.name);
  return finalizeContent(base, chapters);
}

// During EPUB chapter construction the book id is not yet known; a temporary prefix is fine.
function basePlaceholder(): string {
  return 'epub-temp';
}

async function parsePdf(file: File): Promise<ImportResult> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const buffer = await file.arrayBuffer();
  let pdf;
  try {
    // PDF.js may transfer the input typed array to its worker. Give it a private copy so the
    // original buffer is still available to keep as the book's file blob.
    pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)), ...pdfDocumentOptions() }).promise;
  } catch (error: any) {
    if (error?.name === 'PasswordException') throw new Error('PDF ini terkunci dengan kata sandi dan belum didukung.');
    throw new Error('PDF rusak atau tidak dapat dibaca.');
  }
  const info = (await pdf.getMetadata().catch(() => ({ info: {} as Record<string, string> }))).info as Record<string, unknown>;
  const base = baseBook(file, 'pdf', {
    title: typeof info?.Title === 'string' && info.Title.trim() ? info.Title.trim() : titleFromFilename(file.name),
    author: typeof info?.Author === 'string' && info.Author.trim() ? info.Author.trim() : 'Penulis tidak diketahui',
    description: `Dokumen PDF • ${pdf.numPages} halaman.`,
    totalPages: pdf.numPages,
    hasFile: true,
    tags: ['PDF'],
  });
  let cover = '';
  try {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const scale = 360 / viewport.width;
    const target = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(target.width));
    canvas.height = Math.max(1, Math.round(target.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport: target, canvas }).promise;
      cover = canvas.toDataURL('image/jpeg', 0.86);
    }
  } catch {
    cover = '';
  }
  if (cover) base.cover = cover;
  const blob = new Blob([buffer], { type: 'application/pdf' });
  try {
    await pdf.loadingTask?.destroy?.();
  } catch {
    // Releasing the rendering worker is best-effort; the bytes are already saved.
  }
  return { book: base, file: { bookId: base.id, pdfData: blob } };
}

async function parseImageBook(file: File): Promise<ImportResult> {
  const base = baseBook(file, 'image', {
    title: titleFromFilename(file.name),
    author: 'Koleksi gambar',
    description: 'Gambar tunggal • dapat diperbesar dan diputar.',
    totalPages: 1,
    hasFile: true,
    tags: ['Gambar'],
    cover: URL.createObjectURL(file),
  });
  // A persisted object URL dies with the page, so store a durable data URL for the cover.
  base.cover = await blobToDataUrl(file);
  const type = file.type || mimeForFile(file.name, 'image/png');
  return {
    book: base,
    file: { bookId: base.id, comicPages: [{ name: file.name, type, blob: file }] },
  };
}

async function parseZipArchive(file: File, forced: 'cbz' | 'fb2' | null = null): Promise<ImportResult> {
  const buffer = await file.arrayBuffer();
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Arsip ZIP rusak atau tidak dapat dibuka.');
  }
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir && !n.startsWith('__MACOSX/') && !/(^|\/)\.[^/]+/.test(n));
  const fb2Name = names.find((n) => /\.fb2$/i.test(n));
  if ((forced === 'fb2' || !forced) && fb2Name) {
    const bytes = await zip.files[fb2Name].async('uint8array');
    const renamed = new File([bytes as unknown as BlobPart], file.name.replace(/\.zip$/i, ''), { type: 'application/x-fictionbook+xml' });
    return parseFb2Buffer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, renamed);
  }
  const images = names.filter((n) => IMAGE_EXT_RE.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n)).sort(naturalCompare);
  if (images.length === 0) throw new Error('ZIP tidak berisi gambar komik atau berkas FB2.');
  const pages = [];
  for (const name of images) {
    const obj = zip.files[name];
    const bytes = await obj.async('uint8array');
    const type = mimeForFile(name, 'image/png');
    pages.push({ name, type, blob: new Blob([bytes as unknown as BlobPart], { type }) });
  }
  const cover = await blobToDataUrl(pages[0].blob);
  const base = baseBook(file, 'cbz', {
    title: titleFromFilename(file.name.replace(/\.[^.]+$/i, '')),
    author: 'Komik lokal',
    description: `Komik ${pages.length} halaman, diurutkan berdasarkan nama berkas.`,
    totalPages: pages.length,
    hasFile: true,
    tags: ['Komik'],
    cover,
  });
  return { book: base, file: { bookId: base.id, comicPages: pages } };
}

async function parseCbr(file: File): Promise<ImportResult> {
  const buffer = await file.arrayBuffer();
  let pages: Array<{ name: string; type: string; bytes: Uint8Array }> = [];
  try {
    const unrar: any = await import('node-unrar-js/esm/index.esm.js');
    const wasmUrl = (await import('node-unrar-js/esm/js/unrar.wasm?url')).default;
    const wasmBinary = await (await fetch(wasmUrl)).arrayBuffer();
    const extractor = await unrar.createExtractorFromData({ wasmBinary, data: buffer });
    const list = extractor.getFileList();
    const headers = [...list.fileHeaders];
    const names = headers
      .filter((h) => !h.flags?.directory && IMAGE_EXT_RE.test(h.name) && !h.name.startsWith('__MACOSX'))
      .map((h) => h.name)
      .sort(naturalCompare);
    if (names.length === 0) throw new Error('Arsip RAR tidak berisi gambar.');
    const extracted = extractor.extract({ files: names });
    pages = [...extracted.files]
      .filter((f) => f.extraction && f.extraction.byteLength > 0)
      .map((f) => ({ name: f.fileHeader.name, type: mimeForFile(f.fileHeader.name, 'image/jpeg'), bytes: f.extraction as Uint8Array }))
      .sort((a, b) => naturalCompare(a.name, b.name));
  } catch (error: any) {
    if (error instanceof Error && /tidak berisi gambar/.test(error.message)) throw error;
    throw new Error('Arsip CBR/RAR tidak dapat dibuka. Coba konversi ke CBZ.');
  }
  if (pages.length === 0) throw new Error('Arsip CBR kosong.');
  const comicPages = pages.map((p) => ({ name: p.name, type: p.type, blob: new Blob([p.bytes as unknown as BlobPart], { type: p.type }) }));
  const base = baseBook(file, 'cbr', {
    title: titleFromFilename(file.name.replace(/\.[^.]+$/i, '')),
    author: 'Komik lokal',
    description: `Komik ${comicPages.length} halaman dari arsip RAR.`,
    totalPages: comicPages.length,
    hasFile: true,
    tags: ['Komik'],
    cover: await blobToDataUrl(comicPages[0].blob),
  });
  return { book: base, file: { bookId: base.id, comicPages } };
}

async function parseDocx(file: File): Promise<ImportResult> {
  const base = baseBook(file, 'docx');
  const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const firstHeading = firstHeadingText(result.value);
  if (firstHeading && firstHeading.length < 140 && /^<h1\b/i.test(result.value.trim())) base.title = firstHeading;
  const chapters = splitHtmlIntoChapters(result.value, base.title, base.id);
  return finalizeContent(base, chapters);
}

async function parseOdt(file: File): Promise<ImportResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const contentXml = await zip.file('content.xml')?.async('string');
  if (!contentXml) throw new Error('Berkas ODT tidak memiliki content.xml.');
  const xml = new DOMParser().parseFromString(contentXml, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Berkas ODT rusak.');
  const officeText = Array.from(xml.getElementsByTagName('office:text'))[0] ?? xml.documentElement;
  const sections: Array<{ title: string; html: string }> = [];
  let currentParts: string[] = [];
  let currentTitle = '';
  const esc = escapeHtml;
  const inlineText = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return esc(node.textContent ?? '');
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as Element;
    const local = el.localName;
    if (local === 's') return ' '.repeat(Number(el.getAttribute('text:c') || el.getAttributeNS('urn:oasis:names:tc:opendocument:xmlns:text:1.0', 'c') || 1));
    if (local === 'tab') return '\t';
    if (local === 'line-break') return '<br/>';
    if (local === 'a') {
      const href = el.getAttribute('xlink:href') ?? el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? '';
      return `<a href="${esc(href)}">${Array.from(el.childNodes).map(inlineText).join('')}</a>`;
    }
    const inner = Array.from(el.childNodes).map(inlineText).join('');
    if (local === 'strong' || local === 'b') return `<strong>${inner}</strong>`;
    if (local === 'emphasis' || local === 'i') return `<em>${inner}</em>`;
    if (local === 'span') return inner;
    return inner;
  };
  const flush = () => {
    if (currentParts.length) {
      sections.push({ title: currentTitle || `Bagian ${sections.length + 1}`, html: currentParts.join('\n') });
      currentParts = [];
    }
  };
  const walk = (parent: Element) => {
    for (const el of Array.from(parent.children)) {
      const local = el.localName;
      if (local === 'h' || local === 'title') {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text && local === 'h') {
          flush();
          currentTitle = text;
        }
      } else if (local === 'p') {
        currentParts.push(`<p>${Array.from(el.childNodes).map(inlineText).join('')}</p>`);
      } else if (local === 'list') {
        const items = Array.from(el.children).filter((c) => c.localName === 'list-item').map((li) => `<li>${Array.from(li.childNodes).map(inlineText).join('')}</li>`).join('');
        currentParts.push(`<ul>${items}</ul>`);
      } else if (local === 'section' || local === 'table') {
        walk(el);
      }
    }
  };
  walk(officeText);
  flush();
  const base = baseBook(file, 'odt');
  return finalizeContent(base, sections.map((s, i) => makeChapter(base.id, i, s.title, s.html)));
}

async function parseRtf(file: File): Promise<ImportResult> {
  const { text } = decodeBuffer(await file.arrayBuffer());
  let body = text.replace(/^\{\\rtf[^{]*/, '').replace(/\}$/, '');
  body = body.replace(/\{\\\*\\[^{}]*\}/g, '').replace(/\{\\\\[^{}]*\}/g, '');
  body = body.replace(/\\u(-?\d+)\??/g, (_m, n) => String.fromCharCode(Number(n) < 0 ? Number(n) + 65536 : Number(n)));
  body = body.replace(/\\'([0-9a-fA-F]{2})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
  body = body.replace(/\\par[d]?\b/g, '\n\n').replace(/\\line\b/g, '\n').replace(/\\tab\b/g, '\t');
  body = body.replace(/\\[a-zA-Z]+-?\d* ?/g, '').replace(/[{}]/g, '').replace(/\r/g, '');
  body = body.replace(/\n{3,}/g, '\n\n').trim();
  const base = baseBook(file, 'rtf');
  return finalizeContent(base, plainTextToChapters(body, base.title, base.id));
}

async function parseFb2(file: File): Promise<ImportResult> {
  return parseFb2Buffer(await file.arrayBuffer(), file);
}

async function parseChm(file: File): Promise<ImportResult> {
  const extracted = await extractChmBook(await file.arrayBuffer());
  const generic = /^(about|home|index|welcome|start|contents|overview)(\s+page)?$/i.test(extracted.title.trim());
  const fromName = titleFromFilename(file.name).replace(/[-_ ](en|id|eng|english|indonesian)$/i, '').replace(/[-_]+/g, ' ').trim();
  const chmTitle = generic ? `${fromName || 'Dokumen'} Help` : extracted.title;
  const base = baseBook(file, 'chm', {
    title: chmTitle || titleFromFilename(file.name),
    author: 'Bantuan terkompilasi',
    description: `Dokumen CHM • ${extracted.pageCount} halaman HTML${extracted.imageCount ? ` • ${extracted.imageCount} gambar disematkan` : ''}. Diimpor dari ${file.name}.`,
    tags: ['CHM', 'Bantuan'],
    language: 'id',
  });
  let chapters: Chapter[];
  if (extracted.pages.length === 1) {
    chapters = splitHtmlIntoChapters(extracted.pages[0].html, extracted.pages[0].title, base.id);
  } else {
    chapters = extracted.pages.map((page, index) => makeChapter(base.id, index, page.title, page.html));
    chapters.forEach((chapter, index) => {
      chapter.id = `${base.id}_c${index + 1}`;
    });
  }
  return finalizeContent(base, chapters);
}

export async function importFile(file: File): Promise<ImportResult> {
  if (!file || file.size === 0) throw new Error('Berkas kosong.');
  if (file.size > 180 * 1024 * 1024) throw new Error('Berkas lebih dari 180 MB. Pecah atau kompres terlebih dahulu.');
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.fb2.zip')) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const fb2Name = Object.keys(zip.files).find((n) => /\.fb2$/i.test(n));
    if (!fb2Name) throw new Error('Arsip tidak berisi berkas FB2.');
    const bytes = await zip.files[fb2Name].async('uint8array');
    return parseFb2Buffer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, new File([bytes as unknown as BlobPart], file.name.replace(/\.zip$/i, ''), { type: 'application/x-fictionbook+xml' }));
  }
  if (ext === 'zip') return parseZipArchive(file);
  // Comic extensions win over MIME hints: some systems label .cbr as an image type, which
  // would otherwise bypass the RAR reader and try to show the archive itself as one picture.
  if (ext === 'cbz') return parseZipArchive(file, 'cbz');
  if (ext === 'cbr' || ext === 'rar') return parseCbr(file);
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp'].includes(ext)) return parseImageBook(file);
  if (file.type.startsWith('image/') && !/rar|zip|comic/i.test(file.type)) return parseImageBook(file);

  const format: BookFormat | null = formatExtension(ext);
  if (format === 'pdf') return parsePdf(file);
  if (format === 'epub') return parseEpub(file);
  if (format === 'md') return parseMarkdown(file);
  if (format === 'html') return parseHtmlString(file, decodeBuffer(await file.arrayBuffer()).text);
  if (format === 'txt') return parseTextFile(file);
  if (format === 'docx') return parseDocx(file);
  if (format === 'odt') return parseOdt(file);
  if (format === 'rtf') return parseRtf(file);
  if (format === 'fb2') return parseFb2(file);
  if (format === 'chm') return parseChm(file);
  if (format === 'image') return parseImageBook(file);

  // Unknown extension: inspect magic bytes before offering a text-mode fallback.
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const magic = Array.from(head).map((b) => String.fromCharCode(b)).join('');
  if (magic.startsWith('%PDF')) return parsePdf(file);
  if (magic.startsWith('PK')) return parseZipArchive(file);
  if (magic.startsWith('Rar!')) return parseCbr(file);
  if (magic.startsWith('ITSF')) return parseChm(file);
  const { text } = decodeBuffer(await file.slice(0, Math.min(file.size, 200000)).arrayBuffer());
  if (/[\x00-\x08\x0e-\x1f]/.test(text.slice(0, 400))) {
    throw new Error('Format berkas ini belum didukung di Lumen. Format yang didukung: EPUB, PDF, TXT, MD, HTML, RTF, FB2, CHM, DOCX, ODT, CBZ, CBR, dan gambar.');
  }
  const txtFile = new File([await file.arrayBuffer()], `${file.name}.txt`, { type: 'text/plain', lastModified: file.lastModified });
  return parseTextFile(txtFile);
}

/** Fetch helper used for the built-in starter PDF and CBZ. */
export async function fetchAsFile(url: string, filename: string): Promise<File> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Gagal memuat ${filename}`);
  const blob = await response.blob();
  return new File([blob], filename, { type: blob.type || 'application/octet-stream' });
}

/** Used by the OPDS downloader once a response has been fetched. */
export function fileFromDownload(blob: Blob, name: string, url: string): File {
  const clean = name || decodeURIComponent(url.split('/').pop()?.split('?')[0] || 'buku');
  const finalName = /\.[a-z0-9]{2,5}$/i.test(clean) ? clean : `${clean}.epub`;
  return new File([blob], finalName, { type: blob.type || 'application/octet-stream' });
}
