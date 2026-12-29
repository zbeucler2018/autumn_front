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
await page.screenshot({ path: 'artifacts/vehicles/dynamics-before.png' });
await page.click('#vehicleProvingGroundButton', { force: true });
const report = await page.evaluate(async () => {
  const v = AFGame.vehicle, a = AFPhysics.actors.get(v.id);
  if (!v || !a?.dynamic || !AFPhysics.vehicleControllers.has(v.id)) throw Error('native dynamic jeep unavailable');
  const step = (controls, n) => { for (let i = 0; i < n; i++) { AFPhysics.driveVehicle(v.id, controls, 1 / 60); AFPhysics.step(1 / 60); } return AFProvingGround.measure(v); };
  AFPhysics.setPosition(v.id, { x: v.x, y: ground(v.x, v.z) + a.halfExtents.y + .28, z: v.z });
  const settled = step({ throttle: 0, brake: 0 }, 90);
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
  const recovered = AFPhysics.recoverVehicle(v.id), recoveredPose=AFProvingGround.measure(v);
  AFPhysics.remove('proving-obstacle');
  const cardinal = [];
  // Heading-relative regression: the same throttle input must accelerate
  // along the chassis forward axis at all four cardinal headings. This catches
  // world-Z steering/speed assumptions that only pass the spawn orientation.
  for (const heading of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const start = { x: v.x, z: v.z };
    AFPhysics.setPosition(v.id, { x: -500, y: ground(-500, -220) + a.halfExtents.y + .4, z: -220 }, { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) });
    Object.assign(v, { x: -500, y: ground(-500, -220) + .4, z: -220, heading, speed: 0 });
    for (let i = 0; i < 90; i++) { AFPhysics.driveVehicle(v.id, { throttle: 1, steer: 0, brake: 0 }, 1 / 60); AFPhysics.step(1 / 60); }
    const dx = v.x + 500, dz = v.z + 220;
    cardinal.push({ heading, forward: dx * Math.sin(heading) + dz * Math.cos(heading), lateral: Math.abs(dx * Math.cos(heading) - dz * Math.sin(heading)) });
  }
  const turnTests = [];
  for (const heading of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    AFPhysics.setPosition(v.id, { x: -500, y: ground(-500, -220) + a.halfExtents.y + .4, z: -220 }, { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) });
    Object.assign(v, { x: -500, y: ground(-500, -220) + .4, z: -220, heading, speed: 0 });
    const startHeading = heading;
    const forward = { x: Math.sin(heading) * 8, y: 0, z: Math.cos(heading) * 8 };
    AFPhysics.body(v.id).setLinvel(forward, true);
    for (let i = 0; i < 120; i++) { AFPhysics.driveVehicle(v.id, { throttle: .25, steer: 1, brake: 0 }, 1 / 60); AFPhysics.step(1 / 60); }
    let delta = v.heading - startHeading; while (delta > Math.PI) delta -= Math.PI * 2; while (delta < -Math.PI) delta += Math.PI * 2;
    turnTests.push({ heading, turn: delta, speed: v.speed });
  }
  const stopping = [];
  for (const stepDt of [1 / 30, 1 / 60, 1 / 120]) {
    const heading = 0;
    AFPhysics.setPosition(v.id, { x: -500, y: ground(-500, -220) + a.halfExtents.y + .4, z: -220 }, { x: 0, y: 0, z: 0, w: 1 });
    Object.assign(v, { x: -500, y: ground(-500, -220) + .4, z: -220, heading, speed: 20 });
    AFPhysics.body(v.id).setLinvel({ x: 0, y: 0, z: 20 }, true);
    let elapsed = 0, distance = 0, previous = { x: -500, z: -220 }, speed = 20;
    for (let i = 0; i < 240 && speed > .5; i++) {
      AFPhysics.driveVehicle(v.id, { throttle: 0, steer: 0, brake: 1 }, stepDt); AFPhysics.step(stepDt); elapsed += stepDt;
      distance += Math.hypot(v.x - previous.x, v.z - previous.z); previous = { x: v.x, z: v.z };
      const vel = AFPhysics.body(v.id).linvel(); speed = Math.hypot(vel.x, vel.z);
    }
    stopping.push({ stepDt, elapsed, distance, deceleration: 20 / Math.max(stepDt, elapsed) });
  }
  const airborneHeading = .7;
  AFPhysics.setPosition(v.id, { x: -500, y: ground(-500, -220) + 9, z: -220 }, { x: 0, y: Math.sin(airborneHeading / 2), z: 0, w: Math.cos(airborneHeading / 2) });
  const airBasis = axes(airborneHeading, 0, 0), airSide = { x: airBasis[0][0] * 8, y: 0, z: airBasis[0][2] * 8 };
  AFPhysics.body(v.id).setLinvel(airSide, true); AFPhysics.step(1 / 60);
  const airVel = AFPhysics.body(v.id).linvel(), airborneSideSpeed = airVel.x * airBasis[0][0] + airVel.z * airBasis[0][2];
  return { url: location.href, dynamic: true, controller: true, settled, flat, reverse, braking, cardinal, turnTests, stopping, airborneSideSpeed,
    obstacle: { start: obstacleStart, after: obstacleDrive, blocked: Math.hypot(obstacleDrive.x - obstacleStart.x, obstacleDrive.z - obstacleStart.z) < 3 },
    rollover: { before: rolled, after: recoveredPose, recovered },
    checks: { grounded: settled.grounded && flat.grounded, moved: Math.hypot(flat.x - settled.x, flat.z - settled.z) > .25,
      reversed: Math.hypot(reverse.x - reverseStart.x, reverse.z - reverseStart.z) > .1,
      braked: Math.abs(braking.speed) < Math.abs(flat.speed), contacts: (settled.wheels || []).filter(w => w.contact).length >= 2,
      suspensionFinite: [settled, flat, reverse, braking, obstacleDrive].every(m => (m.wheels || []).every(w => Number.isFinite(w.length) && Number.isFinite(w.force) && Number.isFinite(w.rotation) && Number.isFinite(w.steering) && w.length >= 0)),
      suspensionBounded: [settled, flat, reverse, braking, obstacleDrive].every(m => (m.wheels || []).every(w => w.compression < .35)),
      cardinalAcceleration: cardinal.every(m => m.forward > .25 && m.lateral < 2.5),
      steerAllHeadings: turnTests.every(m => Math.abs(m.turn) > .15),
      reasonableBraking: stopping.every(m => m.deceleration > 3 && m.deceleration < 14 && m.distance > 20 && m.distance < 45),
      noAirborneTireDamping: airborneSideSpeed > 6,
      noPenetration: [settled, flat, braking, obstacleDrive].every(m => m.penetration < .05), recovered: recovered?.roll < .35 } };
});
await page.evaluate(() => AFProvingGround.close());
await page.evaluate(() => { AFGame.mode='menu'; AFGame.gameMode='sandbox'; setupMatch(1); deploy('tank'); });
await page.waitForFunction(() => AFGame.vehicle?.type === 'tank');
await page.keyboard.press('Escape');
report.tank = await page.evaluate(() => {
  const v = AFGame.vehicle, a = AFPhysics.actors.get(v.id);
  const start = { heading: v.heading, x: v.x, z: v.z };
  for (let i = 0; i < 180; i++) { AFPhysics.driveVehicle(v.id, { throttle: 0, steer: 1 }, 1 / 60); AFPhysics.step(1 / 60); }
  const after = AFProvingGround.measure(v), turn = Math.abs(after.heading - start.heading);
  return { start, after, pivotTurn: turn > .08, native: !!a?.vehicle };
});
await page.screenshot({ path: 'artifacts/vehicles/dynamics-after.png' });
// Do not replace the production terrain until jeep AND tank runtime checks
// finish. Isolated rate diagnostics own the physics world only after that.
report.isolatedStopping=await page.evaluate(async()=>{
  // Isolated flat-world production fixture: reinitialize the same AFPhysics
  // adapter and createVehicle path for each fixed step. This removes map slope,
  // spawn settling and obstacle contacts from the timestep comparison.
  const isolatedStopping = [];
  for (const stepDt of [1 / 30, 1 / 60, 1 / 120]) {
    await AFPhysics.init({ RAPIER: AFPhysics.RAPIER, ground: () => 0, waterLevel: -100, map: { obstacles: [] } });
    const isolated = { id: 'isolated-jeep', type: 'jeep', alive: true, occupant: {}, maxHealth: 260, health: 260 };
    const ia = AFPhysics.createVehicle(isolated.id, [0, .87, 0], [1, .65, 2], isolated);
    for (let i = 0; i < Math.round(2 / stepDt); i++) { AFPhysics.driveVehicle(isolated.id, { throttle: 0, steer: 0, brake: 0 }, stepDt); AFPhysics.step(stepDt); }
    AFPhysics.body(isolated.id).setLinvel({ x: 0, y: 0, z: 20 }, true);
    let elapsed = 0, distance = 0, lastZ = 0, speed = 20, timeToStop = null;
    const initialSpeed = Math.hypot(AFPhysics.body(isolated.id).linvel().x, AFPhysics.body(isolated.id).linvel().z);
    for (let i = 0; i < Math.round(10 / stepDt); i++) {
      AFPhysics.driveVehicle(isolated.id, { throttle: 0, steer: 0, brake: 1 }, stepDt); AFPhysics.step(stepDt); elapsed += stepDt;
      const p = AFPhysics.body(isolated.id).translation(); distance += Math.abs(p.z - lastZ); lastZ = p.z;
      const vel = AFPhysics.body(isolated.id).linvel(); speed = Math.hypot(vel.x, vel.z);
      if (timeToStop === null && speed < .5) timeToStop = elapsed;
    }
    isolatedStopping.push({ stepDt, elapsed, distance, initialSpeed, finalSpeed: speed, timeToStop, deceleration: initialSpeed / Math.max(stepDt, timeToStop ?? elapsed), contacts: [0, 1, 2, 3].filter(i => ia.vehicle.wheelIsInContact(i)).length });
  }
  const isolatedDecels = isolatedStopping.map(m => m.deceleration);
  const baseline60 = isolatedStopping.find(m => Math.abs(m.stepDt - 1 / 60) < 1e-9);
  return isolatedStopping;
});
const baseline60=report.isolatedStopping.find(m=>Math.abs(m.stepDt-1/60)<1e-9);
report.checks.brakingStepBounded=report.isolatedStopping.every(m=>m.timeToStop!==null&&m.finalSpeed<.5)&&baseline60.deceleration>4&&baseline60.deceleration<8;
report.checks.tankGroundContact=report.tank.after.penetration<.05&&report.tank.after.wheels.some(w=>w.contact);
report.discoverable = discoverable;
report.errors = errors;
report.pass = discoverable && report.dynamic && report.controller && report.tank?.pivotTurn && report.tank?.native && Object.values(report.checks).every(Boolean) && !errors.length;
await writeFile('artifacts/vehicles/dynamics-proving-ground.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.pass) process.exitCode = 1;
