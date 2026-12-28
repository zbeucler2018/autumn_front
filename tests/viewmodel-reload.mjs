// Normal-input reload capture for the authored first-person rifle.
// Requires the local server on :8787. Raw frames are intentionally ignored
// review artifacts under artifacts/infantry/reload-frames.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.AF_URL || (process.env.AF_URL||'http://127.0.0.1:8787');
const media = resolve(ROOT, 'dist/media');
const frames = resolve(ROOT, 'artifacts/infantry/reload-frames');
const report = resolve(ROOT, 'artifacts/infantry/reload-capture.json');
await mkdir(media, { recursive: true });
await mkdir(frames, { recursive: true });

const browser = await chromium.launch({
  headless: false,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', error => { errors.push(error.message); console.error('[pageerror]', error.message); });
const timeline = [];
let startingAmmo = null;
let preReloadAmmo = null;
let finalAmmo = null;
let reloadTime = null;
try {
  await page.goto(URL);
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
  await page.click('#deployInfantry');
  await page.waitForTimeout(500);

  // Keep this visual fixture alive while retaining ordinary fire and reload
  // input paths. This does not mutate ammo or invoke reloadWeapon directly.
  await page.evaluate(() => { AFGame.player.spawnProtection = Infinity; });
  startingAmmo = await page.evaluate(() => AFGame.player.ammo);

  // Spend rounds with ordinary mouse input, then request reload with R. This
  // keeps the fixture on the same path as a player-triggered reload.
  await page.mouse.down({ button: 'left' });
  await page.waitForTimeout(420);
  await page.mouse.up({ button: 'left' });
  await page.waitForFunction(() => globalThis.AFGame?.player?.ammo < AFWeapons[AFGame.player.weapon].mag, { timeout: 3000 });
  preReloadAmmo = await page.evaluate(() => AFGame.player.ammo);
  await page.keyboard.press('r');
  await page.waitForFunction(() => globalThis.AFGame?.player?.reload > 0, { timeout: 3000 });

  reloadTime = await page.evaluate(() => Number(AFGame.weapon?.reloadTime || AFWeapons[AFGame.player.weapon].reloadTime) || 1);
  const count = 30;
  const startedAt = Date.now();
  const deadline = i => startedAt + (reloadTime * 1000 * i / (count - 1));
  for (let i = 0; i < count; i++) {
    const wait = deadline(i) - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    await page.screenshot({ path: resolve(frames, `f${String(i).padStart(2, '0')}.png`) });
    timeline.push(await page.evaluate(elapsed => ({
      elapsed,
      reload: Number(AFGame.player.reload) || 0,
      ammo: AFGame.player.ammo,
      reserve: AFGame.player.reserve
    }), Date.now() - startedAt));
    if (i === Math.floor(count / 2)) await page.screenshot({ path: resolve(media, 'infantry-reload.png') });
  }
  await page.waitForFunction(() => globalThis.AFGame?.player?.reload === 0, { timeout: 3000 });
  await page.screenshot({ path: resolve(media, 'infantry-reload-complete.png') });
  finalAmmo = await page.evaluate(() => ({ ammo: AFGame.player.ammo, reserve: AFGame.player.reserve, reload: AFGame.player.reload }));
} catch (error) {
  errors.push(error.stack || error.message);
} finally {
  await browser.close();
}
await writeFile(report, JSON.stringify({
  fixture: 'normal fire + R reload with spawnProtection',
  startingAmmo,
  preReloadAmmo,
  reloadTime,
  timeline,
  finalAmmo,
  errors
}, null, 2));
