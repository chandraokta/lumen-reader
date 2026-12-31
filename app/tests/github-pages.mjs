// Verifies the production build configured for GitHub Pages subpath hosting. Run:
//   $env:VITE_BASE_PATH='/lumen-reader/app/'; npm run build
//   npx vite preview --host 127.0.0.1 --port 4174 --strictPort
//   node tests/github-pages.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const BASE = process.env.PAGES_PREVIEW_URL || 'http://127.0.0.1:4174/lumen-reader/app/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'id-ID' });
const page = await ctx.newPage();
const failed = [];
page.on('response', (r) => { if (r.status() === 404) failed.push('404 ' + r.url()); });
page.on('pageerror', (e) => failed.push('pageerror ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(2800);
assert(await page.locator('h1').count() > 0, 'app did not render');
const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
assert(manifestHref.includes('/lumen-reader/app/'), 'manifest not scoped to subpath: ' + manifestHref);
const iconHref = await page.locator('link[rel="icon"]').getAttribute('href');
assert(iconHref.includes('icon.svg'), 'favicon missing');
const iconUrl = new URL(iconHref, BASE).href;
const iconRes = await page.request.get(iconUrl);
assert.equal(iconRes.status(), 200, 'favicon request failed: ' + iconUrl);
console.log('• subpath render OK; manifest', manifestHref, '; icon', iconHref);
// Built-in sample PDF is fetched from `${BASE}samples/...`, not from origin root.
const sampleUrl = new URL('samples/a-quiet-manifesto.pdf', BASE).href;
const sampleRes = await page.request.get(sampleUrl);
assert.equal(sampleRes.status(), 200, 'sample PDF not served from subpath: ' + sampleUrl);
assert((sampleRes.headers()['content-type'] || '').includes('pdf'), 'sample PDF content type missing');
await page.locator('.continue-actions .btn-cream').click();
await page.waitForSelector('.reflow-root');
console.log('• reader opened from subpath; sample PDF reachable at', sampleUrl);
await page.locator('.reader-top button[aria-label="Tutup buku"]').tap();
await page.waitForTimeout(400);
const sw = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  return { scope: reg.scope, controller: !!navigator.serviceWorker.controller, active: !!reg.active };
});
assert(sw.scope.includes('/lumen-reader/app/'), 'service worker scope is wrong: ' + sw.scope);
console.log('• service worker', sw);
// Offline reload: navigator.serviceWorker is only guaranteed after a reload in some browsers.
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(500);
assert(await page.evaluate(() => !!navigator.serviceWorker.controller), 'page not controlled by service worker');
await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForSelector('.app-shell', { timeout: 15000 });
assert(await page.locator('h1').count() > 0, 'offline reload did not render');
await ctx.setOffline(false);
assert.equal(failed.length, 0, 'page errors: ' + failed.join('\n'));
console.log('✓ GITHUB PAGES SUBPATH + PWA OFFLINE LULUS');
await browser.close();
