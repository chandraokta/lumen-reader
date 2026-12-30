import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
const out = path.resolve('..', 'analysis', 'screens');
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 930 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta', colorScheme: 'light' });
const page = await context.newPage();
const logs = [];
page.on('console', (msg) => { if (['error'].includes(msg.type())) logs.push(`[console] ${msg.text()}`); });
page.on('pageerror', (err) => logs.push(`[pageerror] ${err.message}`));
const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(out, name) }); };
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await shot('01-home.png');

await page.locator('.side-nav .nav-item').filter({ hasText: 'Rak Buku' }).click();
await shot('02-shelf.png');

await page.locator('.side-nav .nav-item').filter({ hasText: 'Catatan & Markah' }).click();
await shot('03-notes.png');

await page.locator('.side-nav .nav-item').filter({ hasText: 'Statistik' }).click();
await shot('04-stats.png');

await page.locator('.sidebar-bottom .nav-item').filter({ hasText: 'Pengaturan' }).click();
await shot('05-settings.png');

await page.locator('.side-nav .nav-item').filter({ hasText: 'Jelajahi Katalog' }).click();
await page.waitForTimeout(4500);
await shot('06-discover.png');

await page.locator('.side-nav .nav-item').filter({ hasText: 'Beranda' }).click();
await page.locator('.continue-actions .btn-cream').click();
await page.waitForTimeout(1400);
await shot('07-reader.png');

await page.getByRole('button', { name: 'Tampilan dan tata letak' }).click();
await shot('08-reader-display.png');
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Cari dalam buku' }).click();
await page.locator('.reader-search-form input').fill('hujan');
await page.locator('.reader-search-form button[type=submit]').click();
await shot('09-reader-search.png');

console.log('LOGS', logs.length ? logs.join('\n') : '(none)');
console.log('BODY-END', (await page.locator('body').innerText()).slice(0, 500));
await browser.close();
