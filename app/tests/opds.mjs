import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 930 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const readBooks = () => page.evaluate(() => new Promise((resolve, reject) => { const r = indexedDB.open('lumen-reader'); r.onsuccess = () => { const tx = r.result.transaction('books', 'readonly'); const g = tx.objectStore('books').getAll(); tx.oncomplete = () => resolve(g.result.map((b) => ({ id: b.id, title: b.title, format: b.format, chapters: b.hasContent, author: b.author, words: b.totalWords }))); }; r.onerror = () => reject(r.error); }));
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.locator('.side-nav .nav-item').filter({ hasText: 'Jelajahi Katalog' }).click();
await page.waitForSelector('.catalog-card', { timeout: 15000 });
await page.waitForTimeout(500);
const cards = await page.locator('.catalog-card').count();
console.log('Catalog cards:', cards, '| first:', (await page.locator('.catalog-card h3').first().innerText()));
assert(cards >= 10);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '23-discover-live.png') });

console.log('Mengunduh buku pertama lewat server proxy…');
await page.locator('.catalog-download').first().click();
let books = [];
const start = Date.now();
let sawError = '';
while (Date.now() - start < 90000) {
  await page.waitForTimeout(500);
  const cardsNow = await readBooks();
  if (cardsNow.length >= 7) { books = cardsNow; break; }
  const toast = await page.locator('.toast-stack').innerText().catch(() => '');
  if (toast.includes('gagal') || toast.includes('CORS') || toast.includes('ditolak') || toast.includes('tidak dapat')) { sawError = toast; break; }
}
if (books.length < 7) {
  console.log('TOAST:', await page.locator('.toast-stack').innerText().catch(() => ''));
  console.log('BUTTON:', await page.locator('.catalog-download').first().innerText().catch(() => ''));
  throw new Error('OPDS download failed: ' + sawError);
}
await page.waitForTimeout(500);
const imported = books.find((b) => !b.id.startsWith('seed-'));
console.log('Imported from OPDS:', imported);
assert(imported && imported.format === 'epub' && imported.chapters);
assert(imported.words > 10000, 'downloaded EPUB should contain the whole book');
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '24-discover-downloaded.png') });

// Open the downloaded book from My Shelf.
await page.locator('.side-nav .nav-item').filter({ hasText: 'Rak Buku' }).click();
await page.locator('.shelf-search input').fill(imported.title.slice(0, 16));
await page.waitForTimeout(400);
await page.locator(`.cover-open-btn[aria-label="Baca ${imported.title}"]`).click();
await page.waitForSelector('.reflow-root');
await page.waitForTimeout(1200);
assert((await page.locator('.reflow-flow .chapter').count()) > 20, 'Gutenberg EPUB should parse many chapters');
assert((await page.locator('.reader-title-block').innerText()).includes(imported.title.slice(0, 8)));
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '25-reader-gutenberg.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
await page.waitForTimeout(500);

// Add and remove a custom OPDS catalog through the UI.
await page.locator('.side-nav .nav-item').filter({ hasText: 'Jelajahi Katalog' }).click();
await page.getByRole('button', { name: 'Tambah katalog' }).click();
await page.locator('.modal input').nth(0).fill('Koleksi Uji Fiksi');
await page.locator('.modal input').nth(1).fill('https://www.gutenberg.org/ebooks/search.opds/?sort_order=downloads&query=subject%3A%22Adventure%22');
await page.getByRole('button', { name: 'Simpan katalog' }).click();
await page.waitForTimeout(4500);
assert((await page.locator('.catalog-item').count()) >= 4);
assert((await page.locator('.catalog-item').filter({ hasText: 'Koleksi Uji Fiksi' }).count()) === 1);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '26-discover-custom-catalog.png') });

console.log('ERRORS:', errors.length ? errors.join('\n') : '(none)');
assert.equal(errors.length, 0);
console.log('✓ OPDS BROWSE, DOWNLOAD, EPUB READ, CUSTOM CATALOG LULUS');
await browser.close();
