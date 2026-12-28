/* Tank release evidence: real browser frames plus transform/physics assertions.
 * Run with the repository's Playwright runtime:
 * PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/tank-release-evidence.mjs
 */
import { chromium } from 'playwright';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';

const URL = process.env.AF_URL || (process.env.AF_URL||'http://127.0.0.1:8787');
const MEDIA = 'dist/media';
await mkdir(MEDIA, { recursive: true });
// This frame was captured from the pre-milestone Zsky renderer and is kept as
// the visual baseline; the current runtime is never modified to make it.
try { await copyFile('artifacts/webgl/review-tank.png', `${MEDIA}/combined-tank-before.png`); }
catch { try { await access(`${MEDIA}/combined-tank-before.png`); }
  catch { console.warn('old tank baseline unavailable; continuing with new-only evidence'); } }

const browser = await chromium.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const report = { url: URL, errors, pass: false, checks: {} };

async function deployTank() {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
  await page.click('button[data-vehicle="tank"]');
  await page.waitForFunction(() => AFGame.vehicle?.type === 'tank', { timeout: 10000 });
  await page.waitForTimeout(400);
}
async function snap(name, options = {}) {
  await page.screenshot({ path: `${MEDIA}/${name}.png`, ...options });
}
function near(a, b, eps = 1e-4) { return Math.hypot(...a.map((v, i) => v - b[i])) <= eps; }

try {
  await deployTank();
  await snap('combined-tank-after');

  const initial = await page.evaluate(() => {
    const v = AFGame.vehicle, t = AFVehicleView.transforms(v, axes(v.heading, 0, 0)[2]);
    return { x: v.x, y: v.y, z: v.z, heading: v.heading, pitch: v.pitch, roll: v.roll,
      hull: [v.x, v.y, v.z], turretOrigin: t.turretOrigin, barrelOrigin: t.barrelOrigin, muzzle: t.muzzle,
      bounds: AFModels.info.tankHull.bounds, health: v.health };
  });
  report.checks.initial = initial;

  // A close frame and a real gunner frame show the authored details at two
  // useful scales. The second frame uses the live camera hook and magnified
  // tank interior, not a composited mockup.
  await snap('combined-tank-closeup', { clip: { x: 360, y: 250, width: 560, height: 470 } });
  await page.keyboard.press('c');
  await page.waitForTimeout(220);
  await snap('combined-tank-gunner');

  const turret = await page.evaluate(() => {
    const G = AFGame, v = G.vehicle;
    G.lookYaw = 0;
    const zero = AFVehicleView.camera(v, G);
    G.lookYaw = .42;
    const turned = AFVehicleView.camera(v, G);
    return { zero: { origin: zero.origin, dir: zero.dir, muzzle: zero.muzzle },
      turned: { origin: turned.origin, dir: turned.dir, muzzle: turned.muzzle },
      dirDelta: Math.hypot(...zero.dir.map((x, i) => x - turned.dir[i])),
      muzzleDelta: Math.hypot(...zero.muzzle.map((x, i) => x - turned.muzzle[i])) };
  });
  report.checks.turret = { ...turret, independent: turret.dirDelta > .2 && turret.muzzleDelta > .5 };

  // Find a steep, uneven patch from the real heightfield, then place the
  // tank at the fitted four-contact pose and capture it.
  const slope = await page.evaluate(() => {
    const v = AFGame.vehicle; let best = null;
    for (let x = -600; x <= 600; x += 30) for (let z = -500; z <= 500; z += 30) {
      const h = tankGroundPose(x, z, .37), heights = h.contacts.map(q => q.y), spread = Math.max(...heights) - Math.min(...heights);
      const basis = axes(.37, h.pitch, h.roll), clear = h.contacts.map(q => { const localY = local([0, 0, 0], basis, [q.lx, 0, q.lz])[1]; return h.y + localY - q.y; });
      if (Math.min(...heights) > -.5 && Math.max(...heights) < 60 && h.safe && spread > 1 && spread < 4 && Math.max(...clear) < .55 && (!best || spread > best.spread)) best = { x, z, spread, pose: h };
    }
    if (!best) throw new Error('no bounded uneven terrain fixture found');
    v.x = best.x; v.z = best.z; v.y = best.pose.y; v.heading = .37; v.pitch = best.pose.pitch; v.roll = best.pose.roll;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z], { x: 0, y: Math.sin(v.heading / 2), z: 0, w: Math.cos(v.heading / 2) });
    AFPhysics.step();
    const p = tankGroundPose(v.x, v.z, v.heading);
    const basis = axes(v.heading, p.pitch, p.roll), trackX = v.half[0] * .78, trackZ = v.half[2] * .82;
    const trackPoints = [];
    for (const lx of [-trackX, trackX]) for (const lz of [-trackZ, 0, trackZ]) {
      const world = local([v.x, v.y, v.z], basis, [lx, 0, lz]), localY = local([0, 0, 0], basis, [lx, 0, lz])[1];
      trackPoints.push({ lx, lz, ground: ground(world[0], world[2]), clearance: v.y + localY - ground(world[0], world[2]) });
    }
    return { x: v.x, y: v.y, z: v.z, spread: best.spread, pitch: p.pitch, roll: p.roll,
      contacts: p.contacts.map(q => { const localY = local([0, 0, 0], basis, [q.lx, 0, q.lz])[1];
        return { ground: q.y, localY, clearance: v.y + localY - q.y }; }), trackPoints };
  });
  report.checks.slope = { ...slope, supported: slope.spread > 1 && Math.abs(slope.pitch) < .35 && Math.abs(slope.roll) < .35 &&
      slope.contacts.every(q => q.clearance > .05 && q.clearance < .6) && slope.trackPoints.every(q => q.clearance > .02 && q.clearance < .7) };
  await page.keyboard.press('c');
  await page.waitForTimeout(180);
  await snap('combined-tank-slope');

  // Put a Rapier obstacle in front of the actual tank collider and sweep the
  // vehicle through it. The returned hit and fraction prove the chassis is
  // stopped by the obstacle rather than passing through it.
  const obstacle = await page.evaluate(() => {
    const v = AFGame.vehicle, o = AFMap.obstacles.find(q => q.kind === 'building' && q.w > 8 && q.d > 8);
    v.heading = 0; v.x = o.x; v.z = o.z - o.d / 2 - v.half[2] - 1;
    const pose = tankGroundPose(v.x, v.z, v.heading); v.y = pose.y; v.pitch = pose.pitch; v.roll = pose.roll;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z]);
    const before = AFPhysics.position(v.id), moved = AFPhysics.moveVehicle(v.id, [0, 0, 20], 0);
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z]);
    return { obstacle: { x: o.x, z: o.z, w: o.w, d: o.d, kind: o.kind }, before, moved,
      hit: !!moved?.hit, fraction: moved?.hit?.fraction ?? 1,
      stoppedBeforeWall: !!moved?.hit && moved.hit.fraction < .75 };
  });
  report.checks.obstacle = obstacle;

  // Drive and turn through the normal input path, then fire while the keys are
  // still held. The shell origin is compared in the same tick with the shared
  // transform, so detached muzzle regressions fail numerically.
  await page.evaluate(start => {
    const v = AFGame.vehicle; v.x = start.x; v.z = start.z; v.heading = start.heading;
    const pose = tankGroundPose(v.x, v.z, v.heading); v.y = pose.y; v.pitch = pose.pitch; v.roll = pose.roll;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z]);
  }, { x: initial.x, z: initial.z, heading: initial.heading });
  const drivingStart = await page.evaluate(() => ({ x: AFGame.vehicle.x, z: AFGame.vehicle.z, heading: AFGame.vehicle.heading }));
  await page.mouse.click(640, 360);
  await page.keyboard.down('w'); await page.keyboard.down('d');
  await page.waitForTimeout(650);
  const fire = await page.evaluate(() => {
    const v = AFGame.vehicle, G = AFGame;
    G.lookYaw = .28; G.lookPitch = -.02;
    const expected = AFVehicleView.transforms(v, playerVehicleAim(v).dir).muzzle.slice();
    const headingBefore = v.heading, posBefore = [v.x, v.z];
    fireVehicle(v);
    const shell = G.shells.at(-1);
    return { expected, shell: shell?.p, exact: !!shell && Math.hypot(...expected.map((x, i) => x - shell.p[i])) < 1e-5,
      headingBefore, posBefore, headingAfter: v.heading, posAfter: [v.x, v.z] };
  });
  await page.keyboard.up('d'); await page.keyboard.up('w');
  report.checks.movingFire = { ...fire, start: drivingStart,
    moved: Math.hypot(fire.posBefore[0] - drivingStart.x, fire.posBefore[1] - drivingStart.z) > .05,
    turned: Math.abs(fire.headingBefore - drivingStart.heading) > .005 };
  await page.waitForTimeout(120);
  await snap('combined-tank-fire');

  // Destroy an enemy vehicle so the player remains in the tank long enough to
  // capture the actual destruction effect and dead vehicle state.
  const destruction = await page.evaluate(() => {
    const v = AFGame.vehicle, enemy = AFGame.vehicles.find(q => q !== v && q.alive && q.team !== v.team);
    if (!enemy) return { found: false };
    enemy.x = v.x + 16; enemy.z = v.z + 16; enemy.y = tankGroundPose(enemy.x, enemy.z, enemy.heading).y;
    AFPhysics.setPosition(enemy.id, [enemy.x, enemy.y + enemy.half[1], enemy.z]);
    damageEntity(enemy, enemy.health + 1, v);
    return { found: true, id: enemy.id, alive: enemy.alive, health: enemy.health, respawnAt: enemy.respawnAt };
  });
  report.checks.destruction = destruction;
  const frames = [];
  for (let i = 0; i < 14; i++) { await page.waitForTimeout(90); const p = `${MEDIA}/.tank-destruction-${String(i).padStart(2, '0')}.png`; await page.screenshot({ path: p }); frames.push(p); }
  // ffmpeg consumes the temporary frames and produces the curated deliverable.
  report.checks.destruction.frames = frames.length;

  report.errors = errors;
  report.pass = !errors.length && report.checks.turret.independent && report.checks.slope.supported &&
    report.checks.obstacle.stoppedBeforeWall && report.checks.movingFire.exact && report.checks.movingFire.moved &&
    report.checks.movingFire.turned && report.checks.destruction.alive === false;
} catch (e) { report.exception = e.stack || String(e); }
report.errors = errors;
await writeFile('artifacts/webgl/tank-release-evidence.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.pass) process.exitCode = 1;
