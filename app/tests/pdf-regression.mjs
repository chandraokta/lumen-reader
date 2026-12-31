// Regression: PDF pages that use optional PDF.js support assets must not stay blank.
//  - jpx-interior.pdf: page 2 is a JPEG2000 image, decoded with openjpeg.wasm.
//  - nonembedded-helvetica.pdf: 3 pages of text using standard (non-embedded) fonts.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
const page = await ctx.newPage();
const badLogs = [];
page.on('console', (m) => {
  const t = m.text();
  if (m.type() === 'error') badLogs.push('console error: ' + t.slice(0, 300));
  if (/wasmUrl|Unable to decode image|cMapUrl|CMap parameters|standard font data/i.test(t)) badLogs.push('pdf warning: ' + t.slice(0, 300));
});
page.on('pageerror', (e) => badLogs.push('pageerror: ' + e.message));
const APP_URL = (process.env.PDF_TEST_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
await page.goto(APP_URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const fixtures = [path.resolve('tests', 'pdf-fixtures', 'jpx-interior.pdf'), path.resolve('tests', 'pdf-fixtures', 'nonembedded-helvetica.pdf')];
await page.locator('input.visually-hidden-file').setInputFiles(fixtures);
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /^Rak/ }).first().click();
await page.waitForSelector('.cover-open-btn[aria-label="Baca jpx-interior"]', { timeout: 30000 });
await page.waitForSelector('.cover-open-btn[aria-label="Baca nonembedded-helvetica"]', { timeout: 30000 });

async function openAndCheck(stem, pageOneMin, pageTwoMin) {
  console.log(`• PDF ${stem}`);
  await page.locator(`.cover-open-btn[aria-label="Baca ${stem}"]`).click();
  await page.waitForSelector('.pdf-root');
  const waitRendered = (want) => page.waitForFunction((wantPage) => {
    const paper = document.querySelector('.pdf-paper');
    const c = paper?.querySelector('canvas');
    const inp = document.querySelector('.pdf-page-jump input');
    return paper && c && c.width > 100 && !paper.classList.contains('is-rendering') && inp && inp.value === String(wantPage);
  }, want, { timeout: 20000 });
  const inkRatio = () => page.locator('.pdf-paper canvas').evaluate((canvas) => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 32) {
      if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) ink++;
    }
    return ink / (data.length / 32);
  });
  await waitRendered(1);
  await page.waitForTimeout(500);
  const r1 = await inkRatio();
  console.log(`  page1 ink=${(r1 * 100).toFixed(1)}%`);
  assert(r1 > pageOneMin, `page 1 looks blank (${r1})`);
  await page.locator('.pdf-page-jump input').fill('2');
  await page.locator('.pdf-page-jump input').press('Enter');
  await waitRendered(2);
  await page.waitForTimeout(900);
  const r2 = await inkRatio();
  console.log(`  page2 ink=${(r2 * 100).toFixed(1)}%`);
  assert(r2 > pageTwoMin, `page 2 is blank/white (ink ratio ${r2}) — PDF.js support assets failed to load`);
  if (stem === 'jpx-interior') await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '93-pdf-jpx-page2-fixed.png') });
  await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
  await page.waitForTimeout(400);
}

await openAndCheck('jpx-interior', 0.004, 0.05);
await openAndCheck('nonembedded-helvetica', 0.003, 0.003);
// Support assets must be served from the app's own asset directory.
for (const asset of ['pdfjs/wasm/openjpeg.wasm', 'pdfjs/wasm/jbig2.wasm', 'pdfjs/cmaps/UniGB-UCS2-H.bcmap', 'pdfjs/standard_fonts/FoxitSerif.pfb', 'pdfjs/iccs/CGATS001Compat-v2-micro.icc']) {
  const query = await page.request.get(new URL(asset, APP_URL).href);
  assert.equal(query.status(), 200, `missing PDF.js asset ${asset}`);
}
assert.equal(badLogs.length, 0, 'PDF warnings/errors: ' + badLogs.join('\n'));
console.log('✓ PDF SUPPORT ASSETS / HALAMAN JPEG2000 & FONT STANDAR LULUS');
await browser.close();
