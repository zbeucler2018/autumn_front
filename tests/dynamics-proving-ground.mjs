import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const URL = process.env.AF_URL || 'http://127.0.0.1:8791';
await mkdir('artifacts/vehicles', { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
await page.selectOption('#gameMode', 'sandbox');
await page.click('button[data-vehicle="jeep"]');
await page.waitForFunction(() => AFGame.vehicle?.type === 'jeep');
await page.evaluate(() => { AFGame.mode='paused'; document.querySelector('#pausePanel').hidden=false; });
await page.waitForSelector('#vehicleProvingGroundButton');
const discoverable = await page.isVisible('#vehicleProvingGroundButton');
// Capture the active chase view, then restore pause before opening the diagnostic panel.
await page.evaluate(() => { AFGame.mode='play'; AFGame.cameraMode=0; document.querySelector('#pausePanel').hidden=true; });
await page.waitForTimeout(150);
await page.screenshot({ path: 'artifacts/vehicles/dynamics-before.png' });
await page.evaluate(() => { AFGame.mode='paused'; document.querySelector('#pausePanel').hidden=false; });
await page.click('#vehicleProvingGroundButton', { force: true });
const report = await page.evaluate(() => {
  const v = AFGame.vehicle, a = AFPhysics.actors.get(v.id);
  if (!v || !a?.dynamic || !AFPhysics.vehicleControllers.has(v.id)) throw Error('native dynamic jeep unavailable');
  const step = (controls, n) => { for (let i = 0; i < n; i++) { AFPhysics.driveVehicle(v.id, controls, 1 / 60); AFPhysics.step(1 / 60); } return AFProvingGround.measure(v); };
  AFPhysics.setPosition(v.id, { x: v.x, y: ground(v.x, v.z) + a.halfExtents.y + .28, z: v.z });
  const settled = step({ throttle: 0, brake: 1 }, 90);
  const flat = step({ throttle: 1, steer: 0 }, 100);
  const reverseStart = { x: v.x, z: v.z };
  const reverse = step({ throttle: -1, steer: 0 }, 80);
  const braking = step({ throttle: 0, brake: 1 }, 70);
  const forward = [Math.sin(v.heading), 0, Math.cos(v.heading)];
  const obstacle = AFPhysics.createStaticBox('proving-obstacle', { x: v.x + forward[0] * 5, y: ground(v.x + forward[0] * 5, v.z + forward[2] * 5) + 1, z: v.z + forward[2] * 5 }, { x: 1.6, y: 1, z: .6 }, v.heading);
  const obstacleStart = { x: v.x, z: v.z };
  const obstacleDrive = step({ throttle: 1, steer: 0 }, 130);
  const rolledQ = { x: 0, y: 0, z: 1, w: 0 };
  AFPhysics.setPosition(v.id, { x: v.x, y: ground(v.x, v.z) + a.halfExtents.y + .5, z: v.z }, rolledQ);
  AFPhysics.step(1 / 60);
  const rolled = AFProvingGround.measure(v);
  const recovered = AFPhysics.recoverVehicle(v.id);
  AFPhysics.remove('proving-obstacle');
  return { url: location.href, dynamic: true, controller: true, settled, flat, reverse, braking,
    obstacle: { start: obstacleStart, after: obstacleDrive, blocked: Math.hypot(obstacleDrive.x - obstacleStart.x, obstacleDrive.z - obstacleStart.z) < 3 },
    rollover: { before: rolled, after: AFProvingGround.measure(v), recovered },
    checks: { grounded: settled.grounded && flat.grounded, moved: Math.hypot(flat.x - settled.x, flat.z - settled.z) > .25,
      reversed: Math.hypot(reverse.x - reverseStart.x, reverse.z - reverseStart.z) > .1,
      braked: Math.abs(braking.speed) < Math.abs(flat.speed), contacts: (settled.wheels || []).filter(w => w.contact).length >= 2,
      noPenetration: [settled, flat, braking, obstacleDrive].every(m => m.penetration < .05), recovered: recovered?.roll < .35 } };
});
await page.evaluate(() => AFProvingGround.close());
await page.evaluate(() => { AFGame.mode='menu'; AFGame.gameMode='sandbox'; setupMatch(1); deploy('tank'); });
await page.waitForFunction(() => AFGame.vehicle?.type === 'tank');
await page.evaluate(() => { AFGame.mode='play'; AFGame.cameraMode=0; document.querySelector('#pausePanel').hidden=true; });
await page.waitForTimeout(150);
report.tank = await page.evaluate(() => {
  const v = AFGame.vehicle, a = AFPhysics.actors.get(v.id);
  const start = { heading: v.heading, x: v.x, z: v.z };
  for (let i = 0; i < 180; i++) { AFPhysics.driveVehicle(v.id, { throttle: 0, steer: 1 }, 1 / 60); AFPhysics.step(1 / 60); }
  const after = AFProvingGround.measure(v), turn = Math.abs(after.heading - start.heading);
  return { start, after, pivotTurn: turn > .08, native: !!a?.vehicle };
});
await page.screenshot({ path: 'artifacts/vehicles/dynamics-after.png' });
report.discoverable = discoverable;
report.errors = errors;
report.pass = discoverable && report.dynamic && report.controller && report.tank?.pivotTurn && report.tank?.native && Object.values(report.checks).every(Boolean) && !errors.length;
await writeFile('artifacts/vehicles/dynamics-proving-ground.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.pass) process.exitCode = 1;
