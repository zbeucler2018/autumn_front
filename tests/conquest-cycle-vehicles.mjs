/* Actual-browser vehicle quality pass: player control plus symmetric AI roster. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const out = 'artifacts/conquest-cycle';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: false, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: out } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const report = { method: 'Headed Chromium production simulation on localhost:8793; normal keyboard input and natural AI update; no position overrides.', vehicles: {}, errors };
try {
  await page.goto(process.env.AF_URL || 'http://127.0.0.1:8793');
  await page.waitForFunction(() => AFGame.ready, { timeout: 90000 });
  for (const type of ['jeep', 'tank']) {
    if (type !== 'jeep') {
      await page.goto(process.env.AF_URL || 'http://127.0.0.1:8793');
      await page.waitForFunction(() => AFGame.ready, { timeout: 90000 });
    }
    await page.click(`button[data-vehicle="${type}"]`);
    await page.waitForFunction(t => AFGame.vehicle?.type === t, type);
    const before = await page.evaluate(() => ({ x: AFGame.vehicle.x, z: AFGame.vehicle.z, health: AFGame.vehicle.health }));
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(3500);
    await page.keyboard.up('KeyW');
    const after = await page.evaluate(() => ({ x: AFGame.vehicle.x, z: AFGame.vehicle.z, speed: AFGame.vehicle.speed, health: AFGame.vehicle.health, pitch: AFGame.vehicle.pitch, roll: AFGame.vehicle.roll }));
    report.vehicles[type] = { before, after, travel: Math.hypot(after.x - before.x, after.z - before.z) };
    await page.screenshot({ path: `${out}/${type}-after.png` });
  }
  await page.evaluate(() => { AFGame.gameMode = 'conquest'; AFDebug.setupMatch(32); AFDebug.deploy(); AFGame.mode = 'play'; AFInput.clear(); globalThis.cycleStart = AFGame.vehicles.filter(v => v.type === 'jeep' || v.type === 'tank').map(v => ({ id: v.id, team: v.team, type: v.type, x: v.x, z: v.z })); });
  await page.waitForTimeout(30000);
  report.ai = await page.evaluate(() => {
    const ground = AFGame.vehicles.filter(v => v.type === 'jeep' || v.type === 'tank');
    return {
      roster: ground.map(v => ({ id: v.id, type: v.type, team: v.team, ai: !!v.aiControlled, occupied: !!v.occupant, speed: v.speed, x: v.x, z: v.z, stuck: v.ai?.stuck || 0, blockedKind: v.ai?.blockedKind || null })),
      boatsWithAI: AFGame.vehicles.filter(v => v.type === 'boat' && v.aiControlled).length,
      moved: ground.filter(v => { const s = cycleStart.find(q => q.id === v.id); return s && Math.hypot(v.x - s.x, v.z - s.z) > 20; }).length,
      stats: { ...AFVehicleAI.stats }
    };
  });
  report.pass = Object.values(report.vehicles).every(v => v.travel > 5) && report.ai.boatsWithAI === 0 && report.ai.roster.filter(v => v.ai).every(v => v.occupied) && report.ai.moved >= 2 && errors.length === 0;
} catch (error) {
  report.exception = error.stack;
  report.pass = false;
} finally {
  await context.close();
  await browser.close();
  await writeFile(`${out}/vehicles.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
  if (!report.pass) process.exitCode = 1;
}
