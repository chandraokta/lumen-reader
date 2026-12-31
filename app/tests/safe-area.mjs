// Verifies edge-to-edge safe-area layout in all reader formats. Browser env() insets are zero
// on desktop, so we feed realistic Android status-bar (38px) and gesture-bar (24px) insets via
// the same CSS custom properties used by the stylesheet.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
const out = path.resolve('..', 'analysis', 'screens');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta', colorScheme: 'light' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const SAFE_TOP = 38;
const SAFE_BOTTOM = 24;
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2600);
await page.evaluate(({ top, bottom }) => {
  document.documentElement.style.setProperty('--safe-top', `${top}px`);
  document.documentElement.style.setProperty('--safe-bottom', `${bottom}px`);
  document.documentElement.style.setProperty('--safe-left', '0px');
  document.documentElement.style.setProperty('--safe-right', '0px');
}, { top: SAFE_TOP, bottom: SAFE_BOTTOM });
await page.waitForTimeout(250);
const box = async (sel) => { const b = await page.locator(sel).first().boundingBox(); assert(b, `missing box for ${sel}`); return b; };
const bottomLimit = 844 - SAFE_BOTTOM;

console.log('• Layout aplikasi di area aman');
await page.screenshot({ path: path.join(out, '60-mobile-safe-home.png') });
const header = await box('.mobile-header');
assert(header.y >= SAFE_TOP - 1, `mobile header starts in status bar: y=${header.y}`);
const mobileNav = await box('.mobile-nav');
assert(Math.abs(mobileNav.y + mobileNav.height - bottomLimit) < 2, `mobile nav not above gesture area: bottom=${mobileNav.y + mobileNav.height}, limit=${bottomLimit}`);
const homeMain = await box('.app-main');
assert(homeMain.y >= SAFE_TOP - 1, 'main scroll view must begin below status bar');
console.log(`  header y=${header.y}, bottom-nav bottom=${mobileNav.y + mobileNav.height} (limit ${bottomLimit})`);

console.log('• Pembaca reflow (EPUB/TXT/CHM) di area aman');
await page.locator('.continue-actions .btn-cream').click();
await page.waitForSelector('.reflow-root.mode-pages');
await page.waitForTimeout(900);
let top = await box('.reader-top');
let bottom = await box('.reader-bottom');
let back = await box('.reader-top button[aria-label="Tutup buku"]');
let canvas = await box('.reflow-canvas');
let bottomBar = await box('.reader-bottom-bar');
assert(back.y >= SAFE_TOP, `back button inside status bar: y=${back.y} < ${SAFE_TOP}`);
assert(back.y + back.height <= top.y + top.height, 'back button must be inside toolbar');
assert(Math.abs(top.height - (56 + SAFE_TOP)) < 2, `toolbar height should include safe top: ${top.height}`);
assert(canvas.y >= top.y + top.height, `text starts under toolbar: canvas=${canvas.y}, toolbarBottom=${top.y + top.height}`);
assert(bottomBar.y + bottomBar.height <= bottomLimit + 1, `reflow bottom controls inside gesture bar: ${bottomBar.y + bottomBar.height} > ${bottomLimit}`);
const progress = await box('.reader-progress-wrap input');
assert(progress.y + progress.height <= bottomLimit + 1, 'progress slider must clear gesture area');
await page.screenshot({ path: path.join(out, '61-mobile-safe-reader.png') });
// The top-left back button is genuinely tappable in its shifted position.
await page.locator('.reader-top button[aria-label="Tutup buku"]').tap();
await page.waitForTimeout(500);
assert.equal(await page.locator('.reader').count(), 0);
console.log(`  top button y=${back.y}, toolbar bottom=${top.y + top.height}, text top=${canvas.y}, controls bottom=${bottomBar.y + bottomBar.height}`);

console.log('• PDF di area aman');
await page.locator('.mobile-nav-item').filter({ hasText: 'Rak' }).click();
await page.waitForTimeout(300);
await page.locator('.cover-open-btn[aria-label="Baca Manifesto Ketenangan"]').click();
await page.waitForSelector('.pdf-root');
await page.waitForFunction(() => { const c = document.querySelector('.pdf-paper canvas'); return c && c.width > 100; }, null, { timeout: 15000 });
await page.waitForTimeout(800);
top = await box('.reader-top'); bottom = await box('.reader-bottom'); back = await box('.reader-top button[aria-label="Tutup buku"]');
const pdfBar = await box('.pdf-fixed-toolbar'); bottomBar = await box('.reader-bottom-bar');
assert(back.y >= SAFE_TOP, 'PDF back button inside status bar');
assert(pdfBar.y > top.y + top.height, 'PDF fixed controls should sit below toolbar');
assert(pdfBar.y + pdfBar.height <= bottom.y, `PDF zoom bar overlaps bottom controls: ${pdfBar.y + pdfBar.height} > ${bottom.y}`);
assert(bottomBar.y + bottomBar.height <= bottomLimit + 1, 'PDF bottom controls inside gesture bar');
await page.screenshot({ path: path.join(out, '62-mobile-safe-pdf.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').tap();
await page.waitForTimeout(500);

console.log('• Komik CBZ di area aman');
await page.locator('.cover-open-btn[aria-label="Baca Taman Bintang"]').click();
await page.waitForSelector('.comic-root');
await page.waitForFunction(() => { const im = document.querySelector('.comic-image'); return im && im.naturalWidth > 0; }, null, { timeout: 10000 });
await page.waitForTimeout(650);
top = await box('.reader-top'); bottom = await box('.reader-bottom'); back = await box('.reader-top button[aria-label="Tutup buku"]');
const comicBar = await box('.comic-fixed-toolbar'); bottomBar = await box('.reader-bottom-bar'); const image = await box('.comic-image');
assert(back.y >= SAFE_TOP, 'Comic back button inside status bar');
assert(comicBar.y + comicBar.height <= bottom.y, `Comic zoom bar overlaps bottom controls: ${comicBar.y + comicBar.height} > ${bottom.y}`);
assert(bottomBar.y + bottomBar.height <= bottomLimit + 1, 'Comic bottom controls inside gesture bar');
assert(image.y >= top.y + top.height, `Comic page under toolbar: ${image.y} < ${top.y + top.height}`);
await page.screenshot({ path: path.join(out, '63-mobile-safe-comic.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').tap();
await page.waitForTimeout(500);

assert.equal(errors.length, 0, 'console errors: ' + errors.join('\n'));
console.log('✓ SAFE AREA SEMUA FORMAT LULUS');
await browser.close();
