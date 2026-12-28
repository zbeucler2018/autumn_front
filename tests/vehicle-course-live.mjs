import { chromium } from 'playwright';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const URL = process.env.AF_URL || 'http://127.0.0.1:8797';
const outDir = 'artifacts/vehicles/course';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: outDir },
});
const page = await context.newPage();
const errors = [];
const samples = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

const sample = async (label) => {
  const state = await page.evaluate((name) => {
    const v = AFGame.vehicle;
    return {
      label: name,
      x: v?.x,
      y: v?.y,
      z: v?.z,
      heading: v?.heading,
      speed: v?.speed,
      checkpoint: AFVehicleCourse.state.checkpoint,
      elapsed: AFVehicleCourse.state.elapsed,
      grounded: v?.grounded,
    };
  }, label);
  samples.push(state);
  return state;
};

const drive = async (keys, milliseconds) => {
  for (const key of keys) await page.keyboard.down(key);
  const started = Date.now();
  while (Date.now() - started < milliseconds) {
    await page.waitForTimeout(Math.min(500, milliseconds - (Date.now() - started)));
    await sample(`drive:${keys.join('+')}`);
  }
  for (const key of [...keys].reverse()) await page.keyboard.up(key);
  return sample(keys.join('+'));
};

let videoPath;
let report;
try {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
  if (!await page.evaluate(() => !!globalThis.AFVehicleCourse)) await page.addScriptTag({ path: resolve('dist/vehicle-course.js') });
  await page.selectOption('#gameMode', 'sandbox');
  await page.click('button[data-vehicle="jeep"]');
  await page.waitForFunction(() => AFGame.mode === 'play' && AFGame.vehicle?.type === 'jeep', { timeout: 10000 });

  const opened = await page.evaluate(() => AFVehicleCourse.open());
  if (!opened) throw new Error('vehicle course did not open in sandbox');
  const mounted = await page.evaluate(() => ({
    active: AFVehicleCourse.state.active,
    colliders: AFVehicleCourse.state.physicsIds.length,
    pieces: AFVehicleCourse.pieces.length,
  }));
  if (!mounted.active || mounted.colliders !== mounted.pieces) throw new Error('course collision mount incomplete');

  const start = await page.evaluate(() => AFVehicleCourse.visibleStart());
  if (!start) throw new Error('visible start could not reset the jeep');
  await sample('visible-start');
  await page.screenshot({ path: `${outDir}/start.png` });

  // Normal keyboard controls only.  The route deliberately crosses the
  // visible gate and bump run before the two steering legs and finish.
  await drive(['w'], 8000);
  await drive(['a', 'w'], 1800);
  await drive(['w'], 5000);
  await sample('west-leg');
  await drive(['d', 'w'], 2600);
  await drive(['w'], 5000);
  await sample('return-leg');
  await drive(['s'], 12000);
  await page.waitForTimeout(500);
  const finish = await sample('finish');
  await page.screenshot({ path: `${outDir}/finish.png` });

  const pathDistance = samples.reduce((sum, point, i) => {
    if (!i || point.x == null || samples[i - 1].x == null) return sum;
    return sum + Math.hypot(point.x - samples[i - 1].x, point.z - samples[i - 1].z);
  }, 0);
  const maxSampleStep = samples.reduce((max, point, i) => {
    if (!i || point.x == null || samples[i - 1].x == null) return max;
    return Math.max(max, Math.hypot(point.x - samples[i - 1].x, point.z - samples[i - 1].z));
  }, 0);

  const cleanup = await page.evaluate(() => {
    AFVehicleCourse.deactivate();
    return { active: AFVehicleCourse.state.active, colliders: AFVehicleCourse.state.physicsIds.length, panel: !!document.querySelector('#vehicleCoursePanel') };
  });
  report = {
    url: URL,
    sandboxOnly: true,
    mounted,
    start,
    finish,
    checkpointCount: mounted.pieces ? 5 : 0,
    pathDistance,
    maxSampleStep,
    samples,
    cleanup,
    errors,
    pass: finish.checkpoint === 5 && pathDistance > 80 && maxSampleStep < 30 && !cleanup.active && cleanup.colliders === 0 && !cleanup.panel && !errors.length,
  };
} catch (error) {
  report = { url: URL, samples, errors, exception: error.stack || String(error), pass: false };
} finally {
  videoPath = await page.video().path().catch(() => null);
  await context.close();
  await browser.close();
}

if (videoPath) await copyFile(videoPath, `${outDir}/vehicle-course-live.webm`);
await writeFile(`${outDir}/vehicle-course-live.json`, JSON.stringify({ ...report, video: videoPath ? `${outDir}/vehicle-course-live.webm` : null }, null, 2));
console.log(JSON.stringify({ ...report, video: videoPath ? `${outDir}/vehicle-course-live.webm` : null }, null, 2));
if (!report.pass) process.exitCode = 1;
