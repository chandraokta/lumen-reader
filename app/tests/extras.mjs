import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 930 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const read = (stores) => page.evaluate((names) => new Promise((resolve, reject) => { const r = indexedDB.open('lumen-reader'); r.onsuccess = () => { const db = r.result; const tx = db.transaction(names, 'readonly'); const out = {}; for (const n of names) { const q = tx.objectStore(n).getAll(); q.onsuccess = () => { out[n] = q.result; }; } tx.oncomplete = () => resolve(out); }; r.onerror = () => reject(r.error); }), stores);
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

console.log('• Pencarian perpustakaan & filter');
await page.getByRole('button', { name: 'Cari di rak' }).click();
await page.waitForTimeout(400);
assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Cari di rak buku');
await page.locator('.shelf-search input').fill('hujan');
await page.waitForTimeout(300);
let cards = await page.locator('.book-card').count();
assert.equal(cards, 1);
assert((await page.locator('.book-card-title').innerText()).includes('Resep untuk Hujan'));
await page.locator('.clear-input').click();
await page.locator('.filter-pill').filter({ hasText: 'Favorit' }).click();
await page.waitForTimeout(250);
assert.equal(await page.locator('.book-card').count(), 3);
await page.locator('.filter-pill').filter({ hasText: 'Semua' }).click();

console.log('• Edit detail buku: label, sinopsis, rating');
await page.locator('.book-card-title').filter({ hasText: 'Jendela di Ujung Musim' }).click();
await page.waitForSelector('.modal');
const tagInput = page.locator('.modal .field').filter({ hasText: 'Label & koleksi' }).locator('input');
await tagInput.fill('Fiksi sastra, Pilihan editor, Uji Koleksi');
const area = page.locator('.modal .field').filter({ hasText: 'Sinopsis' }).locator('textarea');
await area.fill((await area.inputValue()) + ' Catatan uji.');
await page.locator('.modal .star-btn').nth(3).click();
await page.getByRole('button', { name: 'Simpan perubahan' }).click();
await page.waitForTimeout(500);
assert.equal(await page.locator('.modal').count(), 0);
let db = await read(['books']);
let edited = db.books.find((b) => b.id === 'seed-jendela');
assert(edited.tags.includes('Uji Koleksi'));
assert(edited.description.endsWith('Catatan uji.'));
assert.equal(edited.rating, 4);
assert(await page.locator('.collection-link').filter({ hasText: 'Uji Koleksi' }).count() === 1);
await page.locator('.collection-link').filter({ hasText: 'Uji Koleksi' }).click();
await page.waitForTimeout(350);
assert.equal(await page.locator('.book-card').count(), 1);
await page.locator('.active-filter-row .tag-chip').click();
await page.waitForTimeout(250);

console.log('• Kamus daring dari teks terpilih');
await page.locator('.cover-open-btn[aria-label="Baca Jendela di Ujung Musim"]').click();
await page.waitForSelector('.reflow-root.mode-pages');
await page.waitForTimeout(800);
const selectWord = async (word) => {
  await page.evaluate((target) => {
    const p = document.querySelector('.chapter[data-chapter="0"] .chapter-body p');
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let node; let found = false;
    while ((node = walker.nextNode())) {
      const idx = node.data.indexOf(target);
      if (idx >= 0) {
        const range = document.createRange(); range.setStart(node, idx); range.setEnd(node, idx + target.length);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        found = true; break;
      }
    }
    if (!found) throw new Error('word not found: ' + target);
    document.querySelector('.reflow-root').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }, word);
  await page.waitForSelector('.selection-toolbar', { timeout: 3000 });
};
await selectWord('Hujan');
await page.locator('.selection-actions button').filter({ hasText: 'Kamus' }).click();
await page.waitForSelector('.dict-card');
await page.waitForFunction(() => document.querySelector('.dict-card') && !document.querySelector('.dict-card .dict-loading'), null, { timeout: 15000 });
const dictText = await page.locator('.dict-card').innerText();
console.log('  dictionary:', dictText.replace(/\n/g, ' | ').slice(0, 170));
assert(/air|hujan|tidak ditemukan/i.test(dictText));
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '40-dictionary.png') });
await page.locator('.dict-card-head button').click();

console.log('• Membuat catatan dari teks terpilih, mengeditnya di halaman Catatan');
await selectWord('Hujan turun miring');
await page.locator('.selection-actions button').filter({ hasText: 'Catat' }).click();
await page.waitForSelector('.note-composer');
await page.locator('.note-composer textarea').fill('Catatan uji dari pembaca.');
await page.locator('.note-composer-foot .btn-primary').click();
await page.waitForTimeout(500);
db = await read(['annotations']);
let newNote = db.annotations.find((a) => a.type === 'note' && a.note === 'Catatan uji dari pembaca.');
assert(newNote, 'new note must be stored');
await page.waitForTimeout(2200);
await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
await page.waitForTimeout(600);
await page.locator('.side-nav .nav-item').filter({ hasText: 'Catatan & Markah' }).click();
await page.waitForTimeout(350);
const card = page.locator('.note-card').filter({ hasText: 'Catatan uji dari pembaca.' });
assert.equal(await card.count(), 1);
await card.locator('button[aria-label="Edit catatan"]').click();
await page.waitForSelector('.modal');
await page.locator('.modal textarea').fill('Catatan uji yang sudah diperbarui.');
await page.getByRole('button', { name: 'Simpan catatan' }).click();
await page.waitForTimeout(400);
assert.equal(await page.locator('.note-card').filter({ hasText: 'Catatan uji yang sudah diperbarui.' }).count(), 1);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '41-notes-after-edit.png') });

console.log('• Impor duplikat dilewati');
await page.locator('input.visually-hidden-file').setInputFiles(path.resolve('tests', 'fixtures', 'uji-teks.txt'));
await page.waitForTimeout(1000);
db = await read(['books']);
assert.equal(db.books.length, 7);
await page.locator('input.visually-hidden-file').setInputFiles(path.resolve('tests', 'fixtures', 'uji-teks.txt'));
await page.waitForTimeout(900);
db = await read(['books']);
assert.equal(db.books.length, 7);
assert((await page.locator('.toast-stack').innerText()).includes('sudah ada di rak'));
// The English dictionary endpoint returns 404 for an Indonesian word before we fall back to
// Wiktionary; Chrome logs that expected network 404 as a console error, so ignore only that.
const unexpected = errors.filter((e) => !/Failed to load resource: the server responded with a status of 404/.test(e));
console.log('ERRORS:', unexpected.length ? unexpected.join('\n') : '(none)');
assert.equal(unexpected.length, 0);
console.log('✓ CARI, FILTER, DETAIL, KAMUS, CATATAN, DUPLIKAT LULUS');
await browser.close();
