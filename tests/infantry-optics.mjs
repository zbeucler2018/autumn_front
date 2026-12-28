// Rendered optic alignment evidence across desktop and mobile aspect ratios.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const url = process.env.AF_URL || 'http://127.0.0.1:8793';
const media = resolve('dist/media'); await mkdir(media, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const cases = [['desktop', 1280, 800], ['mobile', 844, 390]]; const optics = ['iron', 'red', 'holo', 'scope']; const results=[];
for (const [layout, width, height] of cases) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: layout === 'mobile', hasTouch: layout === 'mobile' });
  await page.goto(url); await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 }); await page.click('#deployInfantry'); await page.waitForTimeout(500);
  for (const optic of optics) {
    await page.evaluate(id => { AFGame.optic = id; AFEquipment.select(AFGame, { optic: id }); }, optic);
    if (optic === 'iron') { await page.mouse.down({ button: 'right' }); await page.waitForTimeout(450); }
    else { await page.mouse.down({ button: 'right' }); await page.waitForTimeout(450); }
    const actual = await page.evaluate(() => ({ optic: AFGame.optic, ads: AFGame.ads, canvas: [glass.width, glass.height], center: [glass.width / 2, glass.height / 2] }));
    const path = resolve(media, `overnight-infantry-optic-${optic}-${layout}.png`); await page.screenshot({ path });
    results.push({ layout, optic, path, ...actual, centerAligned: Math.abs(actual.center[0] - actual.canvas[0] / 2) < .01 && Math.abs(actual.center[1] - actual.canvas[1] / 2) < .01 });
    await page.mouse.up({ button: 'right' }); await page.waitForTimeout(100);
  }
  await page.close();
}
await browser.close(); await writeFile('artifacts/infantry/optics.json', JSON.stringify({ results, pass: results.every(r => r.centerAligned) }, null, 2)); console.log(JSON.stringify({ pass: results.every(r => r.centerAligned), results }));
if (!results.every(r => r.centerAligned)) process.exitCode = 1;
