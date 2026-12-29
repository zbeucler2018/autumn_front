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
const report = { method: 'Headed Chromium production simulation at AF_URL; normal keyboard input and natural AI update, followed by explicit terrain fixtures for obstacle and shoreline regression.', vehicles: {}, errors };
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
    await page.bringToFront();
    const before = await page.evaluate(() => {const previous=simStep;window.vehicleInputProbe={seconds:0,held:0,blur:0,previous};window.vehicleProbeBlur=()=>vehicleInputProbe.blur++;window.addEventListener('blur',vehicleProbeBlur);simStep=function(dt){vehicleInputProbe.seconds+=dt;if(AFInput.down('KeyW'))vehicleInputProbe.held+=dt;previous(dt);};return {x:AFGame.vehicle.x,z:AFGame.vehicle.z,health:AFGame.vehicle.health};});
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(3500);
    await page.keyboard.up('KeyW');
    const after = await page.evaluate(() => {const q=vehicleInputProbe;simStep=q.previous;window.removeEventListener('blur',vehicleProbeBlur);return {x:AFGame.vehicle.x,z:AFGame.vehicle.z,speed:AFGame.vehicle.speed,health:AFGame.vehicle.health,pitch:AFGame.vehicle.pitch,roll:AFGame.vehicle.roll,input:{seconds:q.seconds,held:q.held,blur:q.blur}};});
    report.vehicles[type] = { before, after, travel: Math.hypot(after.x - before.x, after.z - before.z) };
    assert(after.input.seconds>=3.2&&after.input.held/after.input.seconds>.95&&after.input.blur===0,'interactive vehicle test needs uninterrupted held input; serialize headed captures');
    await page.screenshot({ path: `${out}/${type}-after.png` });
  }
  await page.evaluate(() => {
    AFGame.gameMode = 'conquest'; AFDebug.setupMatch(32); AFDebug.deploy(); AFGame.mode = 'play'; AFInput.clear();
    globalThis.cycleStart = AFGame.vehicles.filter(q => q.type === 'jeep' || q.type === 'tank').map(q => ({ id: q.id, team: q.team, type: q.type, x: q.x, z: q.z }));
  });
  await page.waitForTimeout(30000);
  report.aiNatural = await page.evaluate(() => {
    const ground = AFGame.vehicles.filter(v => v.type === 'jeep' || v.type === 'tank');
    return {
      roster: ground.map(v => ({ id: v.id, type: v.type, team: v.team, ai: !!v.aiControlled, occupied: !!v.occupant, speed: v.speed, x: v.x, z: v.z })),
      boatsWithAI: AFGame.vehicles.filter(v => v.type === 'boat' && v.aiControlled).length,
      moved: ground.map(v => { const s = cycleStart.find(q => q.id === v.id); return s ? Math.hypot(v.x - s.x, v.z - s.z) : 0; }),
      expectedRoster: ['0:jeep', '0:tank', '1:jeep', '1:tank'].every(k => ground.some(v => `${v.team}:${v.type}` === k && v.aiControlled && v.occupant)),
      stats: { ...AFVehicleAI.stats }
    };
  });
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
  await page.waitForTimeout(10000);
  report.aiObstacle = await page.evaluate(() => {
    const ground = AFGame.vehicles.filter(v => v.type === 'jeep' || v.type === 'tank');
    return {
      roster: ground.map(v => ({ id: v.id, type: v.type, team: v.team, ai: !!v.aiControlled, occupied: !!v.occupant, speed: v.speed, x: v.x, z: v.z, stuck: v.ai?.stuck || 0, blockedKind: v.ai?.blockedKind || null })),
      boatsWithAI: AFGame.vehicles.filter(v => v.type === 'boat' && v.aiControlled).length,
      obstacleRecovery: (() => { const v = ground.find(q => q.id === obstacleFixtureId); return { id: v?.id, blockedKind: v?.ai?.lastBlockedKind || v?.ai?.blockedKind || null, recoveryCount: v?.ai?.recoveryCount || 0 }; })(),
      stats: { ...AFVehicleAI.stats }
    };
  });
  await page.evaluate(() => {
    AFGame.gameMode = 'conquest'; AFDebug.setupMatch(32); AFDebug.deploy(); AFGame.mode = 'play'; AFInput.clear();
    const v = AFGame.vehicles.find(q => q.type === 'jeep' && q.team === 0);
    if (!v) throw new Error('shoreline vehicle fixture unavailable');
    v.x = AFMap.lake.x; v.z = AFMap.lake.z - AFMap.lake.rz - 8; v.heading = 0;
    const pose = groundVehiclePose(v.type, v.x, v.z, v.heading); v.y = pose.y;
    v.ai.path = [{ x: v.x, z: v.z }, { x: AFMap.lake.x, z: AFMap.lake.z + 40 }]; v.ai.waypoint = 1; v.ai.goal = { x: AFMap.lake.x, z: AFMap.lake.z + 40, id: 'qa-shore-goal' }; v.ai.repath = Infinity;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z], { x: 0, y: 0, z: 0, w: 1 });
    globalThis.shorelineFixtureId = v.id;
  });
  await page.waitForTimeout(5000);
  report.aiShoreline = await page.evaluate(() => {
    const v = AFGame.vehicles.find(q => q.id === shorelineFixtureId);
    return { id: v?.id, x: v?.x, z: v?.z, ground: v ? ground(v.x, v.z) : null, guardCount: AFVehicleAI.stats.shorelineGuards, recoveryCount: v?.ai?.recoveryCount || 0 };
  });
  report.pass = Object.values(report.vehicles).every(v => v.travel > 5) && report.aiNatural.boatsWithAI === 0 && report.aiNatural.expectedRoster && report.aiNatural.moved.every(n => n > 20) && report.aiObstacle.obstacleRecovery.blockedKind === 'obstacle' && report.aiObstacle.obstacleRecovery.recoveryCount > 0 && report.aiShoreline.guardCount > 0 && errors.length === 0;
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
