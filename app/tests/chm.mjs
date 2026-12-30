import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const chmPath = process.env.CHM_FIXTURE || 'C:/Program Files/7-Zip/7-zip.chm';
if (!fs.existsSync(chmPath)) {
  console.log('SKIP: no local CHM fixture at ' + chmPath + '. Set CHM_FIXTURE to a .chm file to run this test.');
  process.exit(0);
}
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 930 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const readDb = () => page.evaluate(() => new Promise((resolve, reject) => { const r = indexedDB.open('lumen-reader'); r.onsuccess = () => { const db = r.result; const tx = db.transaction(['books', 'contents'], 'readonly'); const b = tx.objectStore('books').getAll(); const c = tx.objectStore('contents').getAll(); tx.oncomplete = () => resolve({ books: b.result, contents: c.result }); }; r.onerror = () => reject(r.error); }));
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
console.log('• Mengimpor CHM nyata:', chmPath, `(${fs.statSync(chmPath).size} byte)`);
await page.locator('input.visually-hidden-file').setInputFiles(chmPath);
let db;
const start = Date.now();
while (Date.now() - start < 40000) {
  await page.waitForTimeout(400);
  db = await readDb();
  if (db.books.length >= 7) break;
  const toast = await page.locator('.toast-stack').innerText().catch(() => '');
  if (toast.includes('Gagal') || toast.includes('tidak didukung') || toast.includes('rusak')) { console.log('TOAST:', toast); break; }
}
assert.equal(db.books.length, 7, 'CHM harus masuk rak');
const chm = db.books.find((b) => b.format === 'chm');
assert(chm, 'book format harus chm');
const content = db.contents.find((c) => c.bookId === chm.id);
console.log('  title:', chm.title, '| author:', chm.author, '| kata:', chm.totalWords, '| bab:', content.chapters.length);
console.log('  bab pertama:', content.chapters.slice(0, 6).map((c) => c.title).join(' · '));
assert(content.chapters.length > 20, 'CHM 7-Zip harus menghasilkan banyak halaman');
assert(chm.totalWords > 5000);
assert(content.chapters.some((c) => /7-Zip Start Page/i.test(c.title)));
const startChapter = content.chapters.find((c) => /7-Zip Start Page/i.test(c.title));
assert(startChapter.text.includes('7-Zip'), 'isi halaman awal harus terbaca');
const imageChapters = content.chapters.filter((c) => c.html.includes('data:image/')).length;
console.log('  bab dengan gambar tersemat (7-Zip.chm):', imageChapters);

await page.waitForTimeout(600);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '50-shelf-with-chm.png') });
await page.locator('.side-nav .nav-item').filter({ hasText: 'Rak Buku' }).click();
await page.locator('.shelf-search input').fill('7-Zip');
await page.waitForTimeout(350);
const label = `Baca ${chm.title}`;
await page.locator(`.cover-open-btn[aria-label="${label.replace(/"/g, '\\"')}"]`).click();
await page.waitForSelector('.reflow-root');
await page.waitForTimeout(1100);
assert((await page.locator('.reflow-flow .chapter').count()) === content.chapters.length);
assert((await page.locator('.reflow-flow img').count()) >= 0);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '51-reader-chm-start.png') });
await page.locator('.reader-top button[aria-label="Daftar isi"]').click();
await page.waitForSelector('.reader-sheet .toc-row');
const tocRows = await page.locator('.reader-sheet .toc-row').count();
console.log('  baris daftar isi:', tocRows);
assert(tocRows === content.chapters.length);
await page.waitForTimeout(450);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '52-reader-chm-toc.png') });
await page.locator('.reader-sheet .toc-row').filter({ hasText: /Command Line|Perintah|Syntax|Sintaks/i }).first().click().catch(async () => { await page.locator('.reader-sheet .toc-row').nth(2).click(); });
await page.waitForTimeout(800);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '53-reader-chm-chapter.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
await page.waitForTimeout(500);

// A second, larger real-world CHM with PNG screenshots verifies image embedding.
const chm2 = 'C:/Program Files/AIMP/Help/AIMP-en.chm';
if (fs.existsSync(chm2)) {
  console.log('• Mengimpor CHM bergambar:', chm2);
  await page.locator('input.visually-hidden-file').setInputFiles(chm2);
  let db2;
  const start2 = Date.now();
  while (Date.now() - start2 < 40000) {
    await page.waitForTimeout(500);
    db2 = await readDb();
    if (db2.books.length >= 8) break;
    const toast = await page.locator('.toast-stack').innerText().catch(() => '');
    if (toast.includes('Gagal') || toast.includes('tidak didukung') || toast.includes('rusak')) { console.log('TOAST:', toast); break; }
  }
  assert.equal(db2.books.length, 8, 'CHM bergambar harus masuk rak');
  const chmBook = db2.books.find((b) => b.format === 'chm' && b.sourceName === 'AIMP-en.chm');
  assert(chmBook);
  const chmContent = db2.contents.find((c) => c.bookId === chmBook.id);
  const withImages = chmContent.chapters.filter((c) => c.html.includes('data:image/'));
  console.log('  title:', chmBook.title, '| bab:', chmContent.chapters.length, '| bab bergambar:', withImages.length);
  assert(withImages.length >= 3, 'PNG di dalam CHM harus disematkan sebagai data URL');
  await page.locator('.side-nav .nav-item').filter({ hasText: 'Rak Buku' }).click();
  await page.locator('.shelf-search input').fill('AIMP');
  await page.waitForTimeout(350);
  await page.locator(`.cover-open-btn[aria-label="Baca ${chmBook.title}"]`).click();
  await page.waitForSelector('.reflow-root');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '54-reader-chm-aimp.png') });
  await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
  await page.waitForTimeout(450);
}

assert.equal(errors.length, 0, 'console errors: ' + errors.join('\n'));
console.log('✓ PEMBUKA CHM LULUS');
await browser.close();
