// Render the 1200×630 social preview from site/assets/og-source.html.
// Usage: SITE_DIR=".../Lumen-Reader-Public/site" node scripts/make-site-og.mjs
import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = process.env.SITE_DIR || [path.join(appDir, '..', 'site'), path.join(appDir, '..', 'Lumen-Reader-Public', 'site')].find((p) => fs.existsSync(p));
if (!site) throw new Error('SITE_DIR tidak ditemukan');
const source = path.join(site, 'assets', 'og-source.html');
const target = path.join(site, 'assets', 'og-cover.png');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(source).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
await page.screenshot({ path: target, type: 'png' });
await browser.close();
console.log('OG image:', target, fs.statSync(target).size, 'bytes');
