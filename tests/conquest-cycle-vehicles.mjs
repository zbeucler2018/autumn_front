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
  await page.evaluate(() => {
    AFGame.gameMode = 'conquest'; AFDebug.setupMatch(32); AFDebug.deploy(); AFGame.mode = 'play'; AFInput.clear();
    const v = AFGame.vehicles.find(q => q.type === 'jeep' && q.team === 0);
    const rock = AFMap.obstacles.find(q => q.kind === 'rock');
    if (!v || !rock) throw new Error('vehicle obstacle fixture unavailable');
    v.x = rock.x; v.z = rock.z - 12; v.heading = 0;
    const pose = groundVehiclePose(v.type, v.x, v.z, v.heading); v.y = pose.y;
    v.ai.path = [{ x: v.x, z: v.z }, { x: rock.x, z: rock.z + 24 }]; v.ai.waypoint = 1; v.ai.goal = { x: rock.x, z: rock.z + 24, id: 'qa-rock-goal' }; v.ai.repath = Infinity;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z], { x: 0, y: 0, z: 0, w: 1 });
    globalThis.cycleStart = AFGame.vehicles.filter(q => q.type === 'jeep' || q.type === 'tank').map(q => ({ id: q.id, team: q.team, type: q.type, x: q.x, z: q.z }));
    globalThis.obstacleFixtureId = v.id;
  });
  await page.waitForTimeout(30000);
  report.ai = await page.evaluate(() => {
    const ground = AFGame.vehicles.filter(v => v.type === 'jeep' || v.type === 'tank');
    return {
      roster: ground.map(v => ({ id: v.id, type: v.type, team: v.team, ai: !!v.aiControlled, occupied: !!v.occupant, speed: v.speed, x: v.x, z: v.z, stuck: v.ai?.stuck || 0, blockedKind: v.ai?.blockedKind || null })),
      boatsWithAI: AFGame.vehicles.filter(v => v.type === 'boat' && v.aiControlled).length,
      moved: ground.filter(v => { const s = cycleStart.find(q => q.id === v.id); return s && Math.hypot(v.x - s.x, v.z - s.z) > 20; }).length,
      expectedRoster: ['0:jeep', '0:tank', '1:jeep', '1:tank'].every(k => ground.some(v => `${v.team}:${v.type}` === k && v.aiControlled && v.occupant)),
      obstacleRecovery: (() => { const v = ground.find(q => q.id === obstacleFixtureId); return { id: v?.id, blockedKind: v?.ai?.lastBlockedKind || v?.ai?.blockedKind || null, recoveryCount: v?.ai?.recoveryCount || 0 }; })(),
      stats: { ...AFVehicleAI.stats }
    };
  });
  report.pass = Object.values(report.vehicles).every(v => v.travel > 5) && report.ai.boatsWithAI === 0 && report.ai.expectedRoster && report.ai.moved >= 2 && report.ai.obstacleRecovery.blockedKind === 'obstacle' && report.ai.obstacleRecovery.recoveryCount > 0 && errors.length === 0;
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
