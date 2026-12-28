// Three short browser recordings driven by ordinary player inputs.
// Clips are visual evidence only; no performance claim is inferred.
import { chromium } from 'playwright';
import { mkdir, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const url = process.env.AF_URL || 'http://127.0.0.1:8793';
const raw = resolve('artifacts/infantry/footage-raw');
const media = resolve('dist/media');
await mkdir(raw, { recursive: true }); await mkdir(media, { recursive: true });
const clips = [
  ['overnight-infantry-movement.webm', async page => {
    await page.keyboard.down('w'); await page.waitForTimeout(1400);
    await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(900);
    await page.keyboard.up('ShiftLeft'); await page.keyboard.down('ControlLeft'); await page.waitForTimeout(800);
    await page.keyboard.up('ControlLeft'); await page.keyboard.up('w');
  }],
  ['overnight-infantry-combat-reload.webm', async page => {
    await page.mouse.down({ button: 'left' }); await page.waitForTimeout(520); await page.mouse.up({ button: 'left' });
    await page.keyboard.press('r'); await page.waitForTimeout(2400);
  }],
  ['overnight-infantry-cover.webm', async page => {
    await page.keyboard.down('w'); await page.waitForTimeout(900); await page.keyboard.down('ControlLeft');
    await page.waitForTimeout(900); await page.mouse.down({ button: 'right' }); await page.waitForTimeout(650);
    await page.mouse.up({ button: 'right' }); await page.keyboard.up('ControlLeft'); await page.keyboard.up('w');
  }]
];
for (const [name, action] of clips) {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: raw, size: { width: 1280, height: 800 } } });
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 }); await page.click('#deployInfantry'); await page.waitForTimeout(700);
  await action(page); await page.waitForTimeout(300);
  const video = page.video(); await context.close();
  if (!video) throw new Error(`No video for ${name}`);
  await copyFile(await video.path(), resolve(media, name));
  console.log(JSON.stringify({ name, path: resolve(media, name), errors }));
  await browser.close();
}
