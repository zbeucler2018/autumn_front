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
      finished: AFVehicleCourse.state.finished,
      grounded: v?.grounded,
    };
  }, label);
  samples.push(state);
  return state;
};

const drive = async (keys, milliseconds) => {
  if(await page.evaluate(()=>AFVehicleCourse.state.finished))return sample('already-finished');
  for (const key of keys) await page.keyboard.down(key);
  const started = Date.now();
  while (Date.now() - started < milliseconds) {
    await page.waitForTimeout(Math.min(500, milliseconds - (Date.now() - started)));
    if((await sample(`drive:${keys.join('+')}`)).finished)break;
  }
  for (const key of [...keys].reverse()) await page.keyboard.up(key);
  return sample(keys.join('+'));
};

let videoPath;
let report;
try {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
  if (!await page.evaluate(() => !!document.querySelector('#vehicleCourseStart'))) await page.addScriptTag({ path: resolve('dist/vehicle-course.js') });
  await page.selectOption('#gameMode', 'sandbox');
  await page.click('button[data-vehicle="jeep"]');
  await page.waitForFunction(() => AFGame.mode === 'play' && AFGame.vehicle?.type === 'jeep', { timeout: 10000 });

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => AFGame.mode === 'paused');
  await page.click('button[data-vehicle-course]');
  await page.waitForFunction(() => AFGame.mode === 'play' && AFVehicleCourse.state.active && AFVehicleCourse.state.started);
  const mounted = await page.evaluate(() => ({
    active: AFVehicleCourse.state.active,
    colliders: AFVehicleCourse.state.physicsIds.length,
    pieces: AFVehicleCourse.pieces.length,
    hud: !!document.querySelector('#vehicleCourseHud'),
    panel: !!document.querySelector('#vehicleCoursePanel'),
  }));
  if (!mounted.active || mounted.colliders !== mounted.pieces || !mounted.hud || mounted.panel) throw new Error('course menu start incomplete');

  const start = await page.evaluate(() => ({ ok: AFVehicleCourse.state.started, x: AFGame.vehicle?.x, z: AFGame.vehicle?.z, expectedX: AFVehicleCourse.start.x, expectedZ: AFVehicleCourse.start.z }));
  if (!start.ok || Math.hypot(start.x-start.expectedX,start.z-start.expectedZ)>.1) throw new Error('pause menu start did not reset the jeep');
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

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => AFGame.mode === 'paused');
  await page.click('button[data-vehicle-course-stop]');
  const cleanup = await page.evaluate(() => ({
    active: AFVehicleCourse.state.active,
    colliders: AFVehicleCourse.state.physicsIds.length,
    hud: document.querySelector('#vehicleCourseHud')?.style.display || '',
    panel: !!document.querySelector('#vehicleCoursePanel'),
  }));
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
    pass: finish.checkpoint === 5 && finish.finished && pathDistance > 80 && maxSampleStep < 30 && !cleanup.active && cleanup.colliders === 0 && cleanup.hud === 'none' && !cleanup.panel && !errors.length,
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
