import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve('.');
const fixturesDir = path.join(root, 'tests', 'fixtures');
const files = (await fs.readdir(fixturesDir)).sort().map((f) => path.join(fixturesDir, f));
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const errors = [];
async function newPage(context) {
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return page;
}
const readDb = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('lumen-reader');
  req.onsuccess = () => {
    const db = req.result; const tx = db.transaction(['books', 'contents', 'files', 'annotations', 'sessions'], 'readonly');
    const b = tx.objectStore('books').getAll(); const c = tx.objectStore('contents').getAll(); const f = tx.objectStore('files').getAll(); const a = tx.objectStore('annotations').getAll(); const s = tx.objectStore('sessions').getAll();
    tx.oncomplete = () => resolve({
      books: b.result,
      contents: c.result,
      files: f.result.map((x) => ({ bookId: x.bookId, pdfSize: x.pdfData?.size ?? 0, pageSizes: (x.comicPages ?? []).map((p) => p.blob?.size ?? 0) })),
      annotations: a.result,
      sessions: s.result,
    });
  }; req.onerror = () => reject(req.error);
}));
async function waitBooks(page, count, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const db = await readDb(page);
    if (db.books.length >= count) return db;
    await page.waitForTimeout(250);
  }
  throw new Error(`book count never reached ${count}; now ${(await readDb(page)).books.length}`);
}

console.log('Fixtures:', files.map((f) => path.basename(f)).join(', '));
const ctxA = await browser.newContext({ viewport: { width: 1440, height: 930 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta', acceptDownloads: true });
const page = await newPage(ctxA);
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2600);
await page.locator('input.visually-hidden-file').setInputFiles(files);
let db;
try {
  db = await waitBooks(page, 16, 45000);
} catch (e) {
  console.log('TOASTS:', await page.locator('.toast-stack').innerText());
  console.log('DB:', (await readDb(page)).books.map((b) => `${b.title} [${b.format}]`));
  throw e;
}
await page.waitForTimeout(600);
console.log('Imported titles:');
for (const b of db.books.filter((b) => !b.id.startsWith('seed-'))) console.log(`  ${b.format.padEnd(5)} | ${b.title} | ${b.author} | ${b.totalWords} kata`);
const byFormat = Object.fromEntries(db.books.filter((b) => !b.id.startsWith('seed-')).map((b) => [b.format + (b.format === 'html' ? '' : ''), b]));
const findTitle = (title) => db.books.find((b) => b.title === title);
const epub = findTitle('Rumah di Antara Dua Halaman');
assert(epub, 'EPUB metadata title must be read');
assert.equal(epub.author, 'Maya Aksara');
const epubContent = db.contents.find((c) => c.bookId === epub.id);
assert.equal(epubContent.chapters.length, 2);
assert.deepEqual(epubContent.chapters.map((c) => c.title), ['Bab 1: Halaman Pertama', 'Bab 2: Halaman Kedua']);
assert(epubContent.chapters[0].html.includes('data:image/svg+xml'), 'EPUB embedded SVG must be converted to data URL');
const fb2 = findTitle('Lentera di Tepi Sawah');
assert(fb2, 'FB2 metadata title');
assert.equal(fb2.author, 'Raka Pradana');
assert.equal(db.contents.find((c) => c.bookId === fb2.id).chapters.length, 2);
const txt = db.books.find((b) => b.format === 'txt' && b.sourceName === 'uji-teks.txt');
assert(txt && db.contents.find((c) => c.bookId === txt.id).chapters.length === 2);
const md = findTitle('Catatan dari Balik Jendela');
assert(md && db.contents.find((c) => c.bookId === md.id).chapters.length === 2);
const html = findTitle('Surat untuk Pembaca');
assert(html && db.contents.find((c) => c.bookId === html.id).chapters.length === 2);
const docx = db.books.find((b) => b.format === 'docx' && b.sourceName === 'uji-docx.docx');
assert(docx && docx.totalWords > 20, 'DOCX imported');
const odt = db.books.find((b) => b.format === 'odt' && b.sourceName === 'uji-odt.odt');
assert(odt && odt.totalWords > 20, 'ODT imported');
const rtf = db.books.find((b) => b.format === 'rtf' && b.sourceName === 'uji-rtf.rtf');
assert(rtf && rtf.totalWords > 15, 'RTF imported');
const image = db.books.find((b) => b.format === 'image' && b.sourceName === 'uji-gambar.png');
assert(image && db.files.find((f) => f.bookId === image.id)?.pageSizes?.length === 1);
const cbr = db.books.find((b) => b.format === 'cbr' && b.sourceName === 'uji-komik.cbr');
assert(cbr, 'RAR5 comic should import as CBR');
assert.equal(db.files.find((f) => f.bookId === cbr.id)?.pageSizes?.length, 5);
assert.equal(db.books.length, 16);
assert(db.annotations.some((a) => a.id === 'seed-highlight-1'), 'existing annotations untouched');

await page.waitForTimeout(500);
await page.locator('.side-nav .nav-item').filter({ hasText: 'Rak Buku' }).click();
await page.waitForTimeout(300);
assert((await page.locator('.book-card').count()) === 16);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '20-shelf-imported.png') });

// Open the imported EPUB from its cover; it should paginate and render the embedded illustration.
await page.locator('.cover-open-btn[aria-label="Baca Rumah di Antara Dua Halaman"]').click();
await page.waitForSelector('.reflow-root');
await page.waitForTimeout(700);
assert((await page.locator('.reader-title-block').innerText()).includes('Rumah di Antara Dua Halaman'));
assert((await page.locator('.reflow-flow .chapter').count()) === 2);
assert((await page.locator('.reflow-flow img').count()) >= 1, 'embedded illustration should render');
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '21-reader-imported-epub.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
await page.waitForTimeout(500);

// Open the CBR fixture, which exercises the bundled libunrar WASM path.
await page.locator('.cover-open-btn[aria-label="Baca uji-komik"]').click();
await page.waitForSelector('.comic-root');
await page.waitForSelector('.comic-image');
await page.waitForFunction(() => { const im = document.querySelector('.comic-image'); return im && im.naturalWidth > 0; }, null, { timeout: 15000 });
assert((await page.locator('.comic-image').getAttribute('alt')).includes('halaman 1'));
await page.locator('.reader-bottom button[aria-label="Halaman berikutnya"]').click();
await page.waitForTimeout(650);
assert((await page.locator('.comic-image').getAttribute('alt')).includes('halaman 2'));
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '21b-reader-imported-cbr.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
await page.waitForTimeout(500);

console.log('Import assertions passed');

// Export a full backup (now including binary books) and restore it in a completely fresh profile.
await page.locator('.sidebar-bottom .nav-item').filter({ hasText: 'Pengaturan' }).click();
const dlPromise = page.waitForEvent('download');
await page.getByRole('button', { name: 'Buat cadangan' }).click();
const dl = await dlPromise;
const backupPath = path.resolve('..', 'analysis', 'lumen-backup-imports.zip');
await dl.saveAs(backupPath);
console.log('Backup size:', (await fs.stat(backupPath)).size);
await ctxA.close();

const ctxB = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
const pageB = await newPage(ctxB);
await pageB.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await pageB.waitForTimeout(2600);
let dbB = await waitBooks(pageB, 6);
assert.equal(dbB.books.length, 6);
await pageB.locator('.sidebar-bottom .nav-item').filter({ hasText: 'Pengaturan' }).click();
await pageB.locator('.settings-view input[accept=".zip,application/zip"]').setInputFiles(backupPath);
await pageB.waitForFunction(() => document.querySelector('.toast-stack') && document.querySelector('.toast-stack').innerText.includes('Cadangan dipulihkan'), null, { timeout: 30000 });
dbB = await readDb(pageB);
console.log('Restored book count:', dbB.books.length);
assert.equal(dbB.books.length, 16);
assert(dbB.books.some((b) => b.title === 'Rumah di Antara Dua Halaman'));
const restoredPdfFile = dbB.files.find((f) => f.bookId === 'seed-manifesto');
assert(restoredPdfFile?.pdfSize > 10000, 'PDF bytes must survive backup/restore');
const restoredImage = dbB.books.find((b) => b.sourceName === 'uji-gambar.png');
const restoredImageFile = dbB.files.find((f) => f.bookId === restoredImage.id);
assert(restoredImageFile?.pageSizes?.[0] > 1000, 'comic/image binary must survive backup/restore');
await pageB.screenshot({ path: path.resolve('..', 'analysis', 'screens', '22-restored-settings.png') });

console.log('ERRORS:', errors.length ? errors.join('\n') : '(none)');
assert.equal(errors.length, 0);
console.log('✓ SEMUA FORMAT & RESTORE CADANGAN LULUS');
await browser.close();
