// Controlled AI cannon fixture. It checks the live Rapier shell path and
// shared tank transform on two headings over the uneven Ember approach.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto((process.env.AF_URL||'http://127.0.0.1:8787'));
  await page.waitForFunction(() => AFGame.ready, { timeout: 90000 });
  const result = await page.evaluate(() => {
    const scenarios = [[372, -104, -.964, -.18], [365, -98, -.62, .24]];
    const shots = [];
    for (const [x, z, heading, targetOffset] of scenarios) {
      AFGame.gameMode = 'conquest';
      AFDebug.setupMatch(32);
      AFGame.mode = 'paused';
      AFGame.time = 5;
      const v = AFGame.vehicles.find(item => item.type === 'tank' && item.team === 1);
      const target = AFGame.player;
      for (const e of AFGame.entities) if (e !== target && e !== v.occupant) { e.alive = false; AFPhysics.setEnabled(e.id, false); }
      for (const q of AFGame.vehicles) if (q !== v) { q.alive = false; AFPhysics.setEnabled(q.id, false); }
      const pose = groundVehiclePose('tank', x, z, heading);
      Object.assign(v, { x, z, y: pose.y, heading, pitch: pose.pitch, roll: pose.roll, speed: 0, recoil: 0 });
      AFPhysics.setPosition(v.id, [x, v.y + v.half[1], z]);
      const targetDistance = 34;
      const targetHeading = heading + targetOffset;
      target.x = x + Math.sin(targetHeading) * targetDistance;
      target.z = z + Math.cos(targetHeading) * targetDistance;
      target.y = ground(target.x, target.z) + .95;
      target.health = 1000;
      target.spawnProtection = 0;
      target.vehicle = null;
      AFPhysics.setPosition(target.id, [target.x, target.y, target.z]);
      AFPhysics.step();
      const a = v.ai;
      a.path = [{ x, z }]; a.waypoint = 0; a.goal = { x, z }; a.repath = Infinity;
      a.think = Infinity; a.target = target; a.fire = 0; a.seen = {};
      const body = axes(v.heading, v.pitch, v.roll), aim = unit([target.x - v.x, target.y + .25 - (v.y + v.seat + .3), target.z - v.z]), localAim = body.map(axis => dot(axis, aim));
      v.aiYaw = Math.atan2(localAim[0], localAim[2]);
      v.aiPitch = Math.atan2(localAim[1], Math.hypot(localAim[0], localAim[2]));
      AFGame.shells = [];
      AFVehicleAI.update(1 / 60, AFGame);
      const shell = AFGame.shells.find(item => item.owner?.id === v.id);
      const recoil = v.recoil;
      v.recoil = 0;
      const frame = AFVehicleView.transforms(v, null);
      v.recoil = recoil;
      const shellDir = shell && unit(shell.vel);
      const originError = shell ? Math.hypot(...add(shell.p, frame.muzzle, -1)) : Infinity;
      const directionAgreement = shell ? dot(shellDir, frame.barrelBasis[2]) : -1;
      const origin = shell?.p?.slice();
      const direction = shellDir?.slice();
      const initialHealth = target.health;
      for (let i = 0; i < 240 && AFGame.shells.length; i++) {
        AFGame.time += 1 / 60;
        updateVehicles(1 / 60);
        AFPhysics.step(1 / 60);
      }
      shots.push({ heading, rawPitch: pose.rawPitch, rawRoll: pose.rawRoll, origin, direction, originError, directionAgreement, initialHealth, finalHealth: target.health, shellResolved: !AFGame.shells.length });
    }
    return { shots, pass: shots.every(s => s.originError < 1e-6 && s.directionAgreement > .99999 && s.finalHealth < s.initialHealth && s.shellResolved) };
  });
  const output = { ...result, errors };
  await mkdir('artifacts/combined-arms', { recursive: true });
  await writeFile('artifacts/combined-arms/vehicle-cannon.json', JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output));
  if (!result.pass || errors.length) process.exitCode = 1;
} catch (error) {
  const output = { pass: false, error: error.stack, errors };
  await mkdir('artifacts/combined-arms', { recursive: true });
  await writeFile('artifacts/combined-arms/vehicle-cannon.json', JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output));
  process.exitCode = 1;
} finally {
  await browser.close();
}
