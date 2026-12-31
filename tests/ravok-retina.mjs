// Run against the production deployment. PLAYWRIGHT_MODULE may point to an
// existing Playwright install; no gameplay state or camera transforms are edited.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dpr = Number(process.env.DPR || 2);
const folder = process.env.EVIDENCE_DIR || 'docs/webgl/ravok-first-evidence/retina-regression';
const url = process.env.AUTUMN_FRONT_URL || 'http://100.116.127.18:8791/?map=amberFront&bot=4&autostart';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ headless: true, args: [
  '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 754 }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.__viewports = [];
    const original = WebGL2RenderingContext.prototype.viewport;
    WebGL2RenderingContext.prototype.viewport = function(x, y, width, height) {
      const record = [x, y, width, height, this.drawingBufferWidth, this.drawingBufferHeight];
      if (!window.__viewports.some(v => v.join() === record.join())) window.__viewports.push(record);
      return original.call(this, x, y, width, height);
    };
  });
  await page.goto(url);
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${folder}/first-person.png` });
  await page.waitForTimeout(30000);
  await page.screenshot({ path: `${folder}/after-30-seconds.png` });
  await page.keyboard.press('KeyU');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${folder}/aim.png` });
  await page.keyboard.press('KeyU');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(1000);
  await page.mouse.click(20, 377);
  await page.mouse.move(1420, 377, { steps: 5 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${folder}/sedan.png` });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${folder}/walk.png` });
  await page.keyboard.press('KeyV');
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${folder}/resized.png` });
  const viewports = await page.evaluate(() => window.__viewports);
  const result = { url: page.url(), dpr, errors, viewports };
  await writeFile(`${folder}/results.json`, JSON.stringify(result, null, 2));
  assert.deepEqual(errors, [], 'No uncaught browser errors');
  // Ignore tiny shader-prewarm/offscreen buffers. No full-size viewport may
  // exceed its framebuffer: the previous DPR=2 bug requested twice its extent.
  assert.ok(viewports.some(v => v[2] === 1440 * dpr && v[3] === 754 * dpr));
  assert.ok(viewports.some(v => v[2] === 1000 * dpr && v[3] === 700 * dpr));
  assert.ok(viewports.filter(v => v[4] > 100 && v[5] > 100)
    .every(v => v[2] <= v[4] && v[3] <= v[5]), 'Viewport fits drawing buffer');
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
