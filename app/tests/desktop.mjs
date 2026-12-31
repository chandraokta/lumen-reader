// Smoke-test the Electron Windows wrapper with the real Electron runtime.
import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

const desktopDir = [path.resolve('..', 'desktop'), path.resolve('..', 'Lumen-Reader-Public', 'desktop')].find((p) => fs.existsSync(p));
assert(desktopDir, 'Folder desktop tidak ditemukan');
const exe = path.join(desktopDir, 'node_modules', 'electron', 'dist', 'electron.exe');
assert(fs.existsSync(exe), 'Electron runtime not installed');
// When this test is launched from an Electron-based host (e.g. the DSH GUI), these variables
// make a child Electron behave as plain Node or inherit a foreign crashpad pipe. A user's
// double-click on the EXE never has them.
delete process.env.ELECTRON_RUN_AS_NODE;
delete process.env.CHROME_CRASHPAD_PIPE_NAME;
const app = await electron.launch({ executablePath: exe, args: [desktopDir], cwd: desktopDir, env: { ...process.env, ELECTRON_ENABLE_LOGGING: '0' } });
const page = await app.firstWindow();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.waitForSelector('.app-shell', { timeout: 30000 });
await page.waitForTimeout(2500);
assert.equal(await page.title(), 'Lumen Reader');
assert((await page.locator('body').innerText()).includes('Lumen'), 'landing title missing');
const api = await page.evaluate(async () => {
  const r = await fetch('/api/proxy?url=' + encodeURIComponent('https://example.com'));
  return { status: r.status, text: (await r.text()).slice(0, 60) };
});
assert.equal(api.status, 200, 'desktop loopback proxy failed: ' + JSON.stringify(api));
console.log('• electron window title:', await page.title(), '| proxy status:', api.status);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '70-desktop-windows.png') });
// Open the built-in reading experience and close it again.
const continueBtn = page.locator('.continue-actions .btn-cream').first();
await continueBtn.click();
await page.waitForSelector('.reader');
await page.waitForTimeout(700);
await page.screenshot({ path: path.resolve('..', 'analysis', 'screens', '71-desktop-reader.png') });
await page.locator('.reader-top button[aria-label="Tutup buku"]').click();
await page.waitForTimeout(400);
assert.equal(errors.length, 0, 'electron page errors: ' + errors.join('\n'));
console.log('✓ ELECTRON DESKTOP SMOKE LULUS');
await app.close();
