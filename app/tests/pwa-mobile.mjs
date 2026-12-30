import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const out = path.resolve('..', 'analysis', 'screens');
const errors = [];
function watch(page) { page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); }

console.log('• PWA offline');
const ctxOffline = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
const page = await ctxOffline.newPage(); watch(page);
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.evaluate(async () => { await navigator.serviceWorker.ready; });
await page.waitForTimeout(1200);
if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
}
assert.equal(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), true, 'service worker should control the page');
const cached = await page.evaluate(async () => { const keys = await caches.keys(); let count = 0; for (const k of keys) count += (await (await caches.open(k)).keys()).length; return { keys, count }; });
console.log('  cache:', cached);
assert(cached.count > 20, 'precache should contain app shell and samples');
await ctxOffline.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.home-view', { timeout: 15000 });
await page.waitForTimeout(1000);
assert((await page.locator('.home-book').count()) === 5);
assert((await page.locator('.continue-card h2').innerText()).includes('Jendela di Ujung Musim'));
await page.screenshot({ path: path.join(out, '27-pwa-offline-home.png') });
await page.locator('.continue-actions .btn-cream').click();
await page.waitForSelector('.reflow-root.mode-pages', { timeout: 10000 });
await page.waitForTimeout(700);
assert((await page.locator('.reflow-flow .chapter').count()) === 4, 'offline reader should load book content from IndexedDB');
await page.screenshot({ path: path.join(out, '28-pwa-offline-reader.png') });
await ctxOffline.close();
console.log('  offline reload + open book OK');

console.log('• Mobile & dark mode');
const ctxMobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta', colorScheme: 'light' });
const m = await ctxMobile.newPage(); watch(m);
await m.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await m.waitForTimeout(2600);
const noOverflow = async (label) => {
  const sizes = await m.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth, main: document.querySelector('.app-main')?.scrollWidth, mainW: document.querySelector('.app-main')?.clientWidth }));
  console.log('  overflow', label, sizes);
  assert(sizes.doc <= sizes.win + 1, `document overflow on ${label}: ${sizes.doc} > ${sizes.win}`);
  assert(sizes.main <= sizes.mainW + 1, `main overflow on ${label}: ${sizes.main} > ${sizes.mainW}`);
};
assert.equal(await m.locator('.sidebar').evaluate((el) => getComputedStyle(el).display), 'none');
assert.equal(await m.locator('.mobile-nav').evaluate((el) => getComputedStyle(el).display), 'flex');
await noOverflow('home');
await m.screenshot({ path: path.join(out, '30-mobile-home.png') });

await m.locator('.mobile-nav-item').filter({ hasText: 'Rak' }).click();
await m.waitForTimeout(400);
await noOverflow('shelf');
await m.screenshot({ path: path.join(out, '31-mobile-shelf.png') });

await m.locator('.mobile-nav-item').filter({ hasText: 'Beranda' }).click();
await m.waitForTimeout(300);
await m.locator('.continue-actions .btn-cream').click();
await m.waitForSelector('.reflow-root');
await m.waitForTimeout(800);
await noOverflow('reader');
assert.equal(await m.locator('.reader').count(), 1);
await m.screenshot({ path: path.join(out, '32-mobile-reader.png') });
await m.locator('.reader-top button[aria-label="Tutup buku"]').click();
await m.waitForTimeout(500);

await m.locator('.mobile-nav-item').filter({ hasText: 'Atur' }).click();
await m.waitForTimeout(350);
await m.locator('.theme-mode-btn').filter({ hasText: 'Gelap' }).click();
await m.waitForTimeout(400);
assert.equal(await m.evaluate(() => document.documentElement.dataset.theme), 'dark');
await m.screenshot({ path: path.join(out, '33-mobile-settings-dark.png') });
await m.locator('.mobile-nav-item').filter({ hasText: 'Beranda' }).click();
await m.waitForTimeout(450);
await noOverflow('home-dark');
await m.screenshot({ path: path.join(out, '34-mobile-home-dark.png') });
await m.locator('.mobile-nav-item').filter({ hasText: 'Rak' }).click();
await m.waitForTimeout(350);
await noOverflow('shelf-dark');
await m.screenshot({ path: path.join(out, '35-mobile-shelf-dark.png') });
await ctxMobile.close();
console.log('ERRORS:', errors.length ? errors.join('\n') : '(none)');
assert.equal(errors.length, 0);
console.log('✓ PWA OFFLINE & MOBILE/DARK LULUS');
await browser.close();
