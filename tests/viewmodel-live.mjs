// Headed first-person viewmodel inspection. Requires the local server on :8787.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.AF_URL || (process.env.AF_URL||'http://127.0.0.1:8787');
const media = resolve(ROOT, 'dist/media');
await mkdir(media, { recursive: true });

const browser = await chromium.launch({
  headless: false,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', error => console.error('[pageerror]', error.message));
try {
  await page.goto(URL);
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
  await page.click('#deployInfantry');
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(media, 'infantry-hip.png') });

  // Hold the real aim input long enough for the game tick to reach ADS.
  await page.mouse.down({ button: 'right' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: resolve(media, 'infantry-ads.png') });
  await page.mouse.up({ button: 'right' });
} finally {
  await browser.close();
}
