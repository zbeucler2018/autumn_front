// Natural 64-slot navigation check. This records route progress only; it is
// deliberately separate from performance runs so frame timing is not claimed.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const seconds = Number(process.env.QA_SECONDS || 180);
const browser = await chromium.launch({
  headless: process.env.QA_HEADLESS === '1',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
const report = {
  method: `Natural ${seconds}s 64-slot conquest simulation; no timer, health, ticket, bot position, or route state overrides. Tracks Ember ground crews v4/v5 through death if combat destroys them.`,
  samples: [],
  errors
};

try {
  await page.goto((process.env.AF_URL||'http://127.0.0.1:8787'));
  await page.waitForFunction(() => AFGame.ready, { timeout: 90000 });
  await page.evaluate(() => {
    AFGame.gameMode = 'conquest';
    AFDebug.setupMatch(64);
    AFDebug.deploy();
    document.exitPointerLock?.();
    AFInput.controller = true;
    AFGame.mode = 'play';
    AFInput.clear();
    globalThis.qaNavigation = {
      crossroads: { x: 0, z: 60 },
      tracked: Object.fromEntries(AFGame.vehicles.filter(v => v.id === 'v4' || v.id === 'v5').map(v => [v.id, {
        start: { x: v.x, z: v.z }, minCrossroads: Infinity, maxTravel: 0,
        reachedBeforeDeath: false, firstDeath: null
      }]))
    };
  });
  const started = Date.now();
  let nextSample = 0;
  while (Date.now() - started < seconds * 1000) {
    const sample = await page.evaluate(() => {
      const q = qaNavigation;
      const vehicles = {};
      for (const id of Object.keys(q.tracked)) {
        const v = AFGame.vehicles.find(item => item.id === id);
        const t = q.tracked[id];
        if (!v) continue;
        const cross = Math.hypot(v.x - q.crossroads.x, v.z - q.crossroads.z);
        const travel = Math.hypot(v.x - t.start.x, v.z - t.start.z);
        t.minCrossroads = Math.min(t.minCrossroads, cross);
        t.maxTravel = Math.max(t.maxTravel, travel);
        if (v.alive && t.firstDeath == null && cross < 330) t.reachedBeforeDeath = true;
        if (!v.alive && t.firstDeath == null) t.firstDeath = AFGame.elapsed;
        vehicles[id] = {
          type: v.type, team: v.team, alive: v.alive, x: +v.x.toFixed(2), z: +v.z.toFixed(2),
          speed: +v.speed.toFixed(2), cross: +cross.toFixed(1), stuck: +(v.ai?.stuck || 0).toFixed(2),
          reverse: +(v.ai?.reverse || 0).toFixed(2), detourAt: +(v.ai?.detourAt || 0).toFixed(2),
          target: v.ai?.target?.id || null
        };
      }
      return { elapsed: +AFGame.elapsed.toFixed(1), mode: AFGame.mode, vehicles };
    });
    report.samples.push(sample);
    console.log('NAV', JSON.stringify(sample));
    nextSample += 5000;
    const wait = Math.max(100, nextSample - (Date.now() - started));
    await page.waitForTimeout(wait);
    if (sample.mode === 'ended') break;
  }
  report.summary = await page.evaluate(() => Object.fromEntries(Object.entries(qaNavigation.tracked).map(([id, t]) => [id, {
    minCrossroads: +t.minCrossroads.toFixed(1), maxTravel: +t.maxTravel.toFixed(1),
    reachedBeforeDeath: t.reachedBeforeDeath, firstDeath: t.firstDeath
  }])));
  const crewsAdvanced = Object.values(report.summary).every(t => t.reachedBeforeDeath);
  report.pass = crewsAdvanced && errors.length === 0;
} catch (error) {
  report.exception = error.stack;
  report.pass = false;
} finally {
  await mkdir('artifacts/combined-arms', { recursive: true });
  await writeFile('artifacts/combined-arms/vehicle-navigation.json', JSON.stringify(report, null, 2));
  await browser.close();
  console.log(JSON.stringify({ pass: report.pass, summary: report.summary, errors }));
  if (!report.pass) process.exitCode = 1;
}
