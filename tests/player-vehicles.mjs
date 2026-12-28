/* Prepared player vehicle smoke test. Run only when the shared browser is
 * available: PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node
 * tests/player-vehicles.mjs. It deliberately exercises the public input path
 * instead of calling fireVehicle/driveVehicle directly. */
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

const URL = process.env.AF_URL || (process.env.AF_URL||'http://127.0.0.1:8787');
const VEHICLES = ['boat', 'tank'];
const browser = await chromium.launch({
  headless: false,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const report = { url: URL, vehicles: {}, errors, pass: false };

async function openMenu() {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
}

async function deploy(type) {
  await page.click(`button[data-vehicle="${type}"]`);
  await page.waitForFunction(t => AFGame.vehicle?.type === t, type, { timeout: 10000 });
  await page.waitForTimeout(250);
}

async function driveAndTurn() {
  const before = await page.evaluate(() => ({ x: AFGame.vehicle.x, z: AFGame.vehicle.z, heading: AFGame.vehicle.heading }));
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await page.waitForTimeout(850);
  await page.keyboard.up('d');
  await page.keyboard.up('w');
  return page.evaluate(b => {
    const v = AFGame.vehicle;
    return { before: b, after: { x: v.x, z: v.z, heading: v.heading, speed: v.speed },
      moved: Math.hypot(v.x - b.x, v.z - b.z) > .25,
      turned: Math.abs(v.heading - b.heading) > .01 };
  }, before);
}

async function toggleInterior() {
  await page.keyboard.press('c');
  await page.waitForTimeout(120);
  const inside = await page.evaluate(() => AFGame.cameraMode === 1);
  await page.keyboard.press('c');
  return inside;
}

async function aimAtFixture(kind) {
  return page.evaluate(type => {
    const G = AFGame, v = G.vehicle;
    v.heading = 0;
    G.lookYaw = 0;
    G.lookPitch = 0;
    const forward = axes(v.heading, 0, 0)[2];
    const target = [v.x + forward[0] * 34, v.y, v.z + forward[2] * 34];
    let victim;
    if (type === 'tank') {
      victim = G.vehicles.find(e => e.team === 1 && e.alive && e.type !== 'jet');
      victim.occupant = null;
      victim.x = target[0]; victim.z = target[2];
      victim.y = ground(victim.x, victim.z) + .06;
      victim.health = victim.maxHealth;
      AFPhysics.setPosition(victim.id, [victim.x, victim.y + victim.half[1], victim.z]);
    } else {
      victim = G.entities.find(e => e.team === 1 && e.alive && !e.vehicle);
      victim.vehicle = null;
      victim.x = target[0]; victim.z = target[2];
      victim.y = ground(victim.x, victim.z) + .95;
      victim.health = 100;
      AFPhysics.setPosition(victim.id, [victim.x, victim.y, victim.z]);
    }
    AFPhysics.step();
    const aim = playerVehicleAim(v);
    G.lookPitch = Math.atan2(victim.y - aim.origin[1], Math.hypot(victim.x - aim.origin[0], victim.z - aim.origin[2]));
    return { id: victim.id, before: victim.health, target: [victim.x, victim.y, victim.z] };
  }, kind);
}

async function fireAndMeasure(type, fixture) {
  const wait = type === 'tank' ? 3300 : 500;
  await page.mouse.down();
  await page.waitForTimeout(wait);
  await page.mouse.up();
  return page.evaluate(f => {
    const e = [...AFGame.entities, ...AFGame.vehicles].find(x => x.id === f.id);
    return { after: e?.health ?? 0, damaged: !!e && (!e.alive || e.health < f.before), shells: AFGame.shells.length, tracers: AFGame.tracers.length };
  }, fixture);
}

async function boatShoreCheck() {
  return page.evaluate(() => {
    const G = AFGame, v = G.vehicle, h = v.heading;
    let water = null, shore = null;
    for (let d = 8; d < 260; d += 2) {
      const x = v.x + Math.sin(h) * d, z = v.z + Math.cos(h) * d, y = ground(x, z);
      if (y < -.7) water = [x, z]; else if (water) { shore = [x, z]; break; }
    }
    if (!water || !shore) return { foundBoundary: false, stopped: false, damaged: false };
    v.x = water[0]; v.z = water[1]; v.y = .2; v.speed = 10;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z]);
    const before = v.health;
    return { foundBoundary: true, before, shoreline: shore };
  }).then(async start => {
    if (!start.foundBoundary) return start;
    await page.keyboard.down('w');
    await page.waitForTimeout(1100);
    await page.keyboard.up('w');
    return { ...start, ...(await page.evaluate(() => ({ speed: AFGame.vehicle.speed, health: AFGame.vehicle.health,
      stopped: Math.abs(AFGame.vehicle.speed) < 5, damaged: AFGame.vehicle.health < AFGame.vehicle.maxHealth })))};
  });
}

try {
  for (const type of VEHICLES) {
    await openMenu();
    await deploy(type);
    const initial = await page.evaluate(t => {
      const v = AFGame.vehicle;
      return { type: v.type, water: t === 'boat' ? ground(v.x, v.z) < -.7 : null, health: v.health };
    }, type);
    const driving = await driveAndTurn();
    const interior = await toggleInterior();
    const fixture = await aimAtFixture(type);
    const firing = await fireAndMeasure(type, fixture);
    const shore = type === 'boat' ? await boatShoreCheck() : null;
    await page.keyboard.press('f');
    await page.waitForFunction(() => !AFGame.vehicle, { timeout: 5000 });
    report.vehicles[type] = { initial, driving, interior, fixture, firing, shore,
      exited: await page.evaluate(() => !AFGame.vehicle) };
  }
  report.pass = VEHICLES.every(type => {
    const r = report.vehicles[type];
    return r.initial.type === type && r.driving.moved && r.driving.turned && r.interior &&
      r.firing.damaged && r.exited && (type !== 'boat' || (r.initial.water && r.shore?.stopped));
  });
} catch (e) {
  report.exception = e.stack || String(e);
}
report.errors = errors;
await writeFile('artifacts/webgl/player-vehicles.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.pass) process.exitCode = 1;
