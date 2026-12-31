// SEO + visual smoke tests for the Lumen Reader landing page and web app link.
// Requires a static server of Lumen-Reader-Public/site at http://127.0.0.1:4175.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';

const BASE = process.env.SITE_PREVIEW_URL || 'http://127.0.0.1:4175/';
const out = path.resolve('..', 'analysis', 'screens');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'id-ID' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);

// Technical SEO checks
assert.equal(await page.locator('h1').count(), 1, 'exactly one H1');
const title = await page.title();
assert(title.includes('Lumen Reader') && title.includes('CHM'), 'title keyword-rich');
const desc = await page.locator('meta[name="description"]').getAttribute('content');
assert(desc && desc.length > 100 && desc.length <= 165, `meta description length ${desc?.length}`);
assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://chandraokta.github.io/lumen-reader/');
assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), 'https://chandraokta.github.io/lumen-reader/assets/og-cover.png');
assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image');
const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
let structured;
for (const b of blocks) structured = JSON.parse(b);
const graph = structured['@graph'];
const appLd = graph.find((n) => n['@type'] === 'SoftwareApplication');
assert(appLd && appLd.offers.price === '0' && appLd.softwareVersion === '1.2.0', 'SoftwareApplication JSON-LD');
const faqLd = graph.find((n) => n['@type'] === 'FAQPage');
assert(faqLd && faqLd.mainEntity.length === 7, 'FAQPage JSON-LD');
assert.equal(await page.locator('.faq-list details').count(), 7, 'visible FAQ count');
for (const id of ['fitur', 'tampilan', 'format', 'unduh', 'faq']) assert(await page.locator('#' + id).count() === 1, 'missing section ' + id);
const linksOut = await page.locator('a[target="_blank"]').evaluateAll((els) => els.map((e) => e.rel));
assert(linksOut.every((r) => r.includes('noopener')), 'external link missing noopener');
for (const asset of ['robots.txt', 'sitemap.xml', 'site.webmanifest', 'assets/og-cover.png']) {
  const r = await page.request.get(new URL(asset, BASE).href);
  assert.equal(r.status(), 200, asset + ' not reachable');
}
const sitemap = await (await page.request.get(new URL('sitemap.xml', BASE).href)).text();
assert(sitemap.includes('https://chandraokta.github.io/lumen-reader/'), 'sitemap URL');
console.log('• SEO: title', title.length, 'chars | description', desc.length, 'chars | JSON-LD OK | 7 FAQ');

// Overflow at desktop/tablet/mobile widths
for (const width of [1440, 1024, 768, 390, 360]) {
  await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
  await page.waitForTimeout(250);
  const o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
  assert(o.doc <= o.win + 1, `horizontal overflow at ${width}px: ${JSON.stringify(o)}`);
  console.log(`  ${width}px overflow OK (${o.doc}/${o.win})`);
}

// Mobile menu interaction
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
assert.equal(await page.locator('.nav-toggle').isVisible(), true);
assert.equal(await page.locator('#nav-menu').isVisible(), false);
await page.locator('.nav-toggle').click();
await page.waitForTimeout(250);
assert.equal(await page.locator('#nav-menu').isVisible(), true);
assert.equal(await page.locator('.nav-toggle').getAttribute('aria-expanded'), 'true');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
assert.equal(await page.locator('.nav-toggle').getAttribute('aria-expanded'), 'false');
console.log('• mobile navigation toggle OK');

// Screenshots: desktop hero, full page, mobile full page
await page.setViewportSize({ width: 1440, height: 1000 });
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(out, '80-landing-desktop.png') });
// Trigger reveals by scrolling through the page before full-page capture.
await page.evaluate(async () => {
  document.documentElement.style.scrollBehavior = 'auto';
  for (let y = 0; y < document.body.scrollHeight; y += 500) {
    window.scrollTo({ top: y, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 70));
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
});
await page.waitForTimeout(900);
// All local image assets loaded and have alt attributes (check after lazy images were scrolled into view).
const images = await page.locator('img').evaluateAll((els) => els.map((e) => ({ src: e.currentSrc || e.src, alt: e.getAttribute('alt'), ok: e.complete && e.naturalWidth > 0 })));
assert(images.every((i) => i.ok), 'broken images: ' + JSON.stringify(images.filter((i) => !i.ok)));
assert(images.filter((i) => i.alt === null).length === 0, 'img without alt attribute');
await page.screenshot({ path: path.join(out, '81-landing-full.png'), fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, '82-landing-mobile.png'), fullPage: true });

// Click through to the web app.
await page.locator('a[href="./app/"]').first().click();
await page.waitForSelector('.app-shell', { timeout: 30000 });
assert((await page.locator('body').innerText()).includes('Lumen'), 'web app did not render from landing link');
console.log('• web app opens from landing link');
assert.equal(errors.length, 0, 'page errors: ' + errors.join('\n'));
console.log('✓ LANDING PAGE SEO, RESPONSIF, DAN LINK WEB APP LULUS');
await browser.close();
