/* Ground contact regression for the shared tank/Jeep four-corner pose.
 * The first three checks use analytic planes through the public pose helper;
 * the final checks use the real map, Rapier vehicle collider, and normal W/D
 * input against a deployed Jeep. */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const URL = process.env.AF_URL || (process.env.AF_URL||'http://127.0.0.1:8787');
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const report = { url: URL, analytic: {}, runtime: {}, errors, pass: false };

try {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });

  report.analytic = await page.evaluate(() => {
    const pose = (surface, heading = 0) => AFVehicleGround.pose('jeep', 0, 0, heading, surface);
    const flat = pose(() => 3.25);
    const pitchSlope = .12;
    const rollSlope = -.09;
    const pitched = pose((x, z) => 3.25 + pitchSlope * z);
    const rolled = pose((x, z) => 3.25 + rollSlope * x);
    return {
      flat: { y: flat.y, pitch: flat.pitch, roll: flat.roll, safe: flat.safe },
      pitched: { rawPitch: pitched.rawPitch, rawRoll: pitched.rawRoll, safe: pitched.safe },
      rolled: { rawPitch: rolled.rawPitch, rawRoll: rolled.rawRoll, safe: rolled.safe },
      pass: Math.abs(flat.pitch) < 1e-8 && Math.abs(flat.roll) < 1e-8 &&
        Math.abs(pitched.rawPitch - Math.atan(pitchSlope)) < .002 &&
        Math.abs(rolled.rawRoll - Math.atan(-rollSlope)) < .002 && pitched.safe && rolled.safe
    };
  });

  await page.click('button[data-vehicle="jeep"]');
  await page.waitForFunction(() => AFGame.vehicle?.type === 'jeep', { timeout: 10000 });
  await page.waitForTimeout(250);
  const before = await page.evaluate(() => {
    const v = AFGame.vehicle;
    return { x: v.x, y: v.y, z: v.z, heading: v.heading, pitch: v.pitch, roll: v.roll, health: v.health };
  });
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await page.waitForTimeout(900);
  await page.keyboard.up('d');
  await page.keyboard.up('w');
  const drive = await page.evaluate(b => {
    const v = AFGame.vehicle;
    const p = AFVehicleGround.pose('jeep', v.x, v.z, v.heading);
    return {
      before: b,
      after: { x: v.x, y: v.y, z: v.z, heading: v.heading, pitch: v.pitch, roll: v.roll, speed: v.speed },
      pose: { y: p.y, pitch: p.pitch, roll: p.roll, safe: p.safe },
      moved: Math.hypot(v.x - b.x, v.z - b.z) > .25,
      turned: Math.abs(v.heading - b.heading) > .01,
      grounded: Math.abs(v.y - p.y) < .2
    };
  }, before);

  const collision = await page.evaluate(() => {
    const v = AFGame.vehicle;
    const obstacle = AFMap.obstacles.find(q => q.kind === 'building' && q.w > 8 && q.d > 8);
    if (!obstacle) return { found: false, hit: false };
    v.heading = 0;
    v.x = obstacle.x;
    v.z = obstacle.z - obstacle.d / 2 - v.half[2] - 1;
    const pose = AFVehicleGround.pose('jeep', v.x, v.z, v.heading);
    v.y = pose.y; v.pitch = pose.pitch; v.roll = pose.roll; v.speed = 0;
    AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z]);
    const before = AFPhysics.position(v.id);
    const moved = AFPhysics.moveVehicle(v.id, [0, 0, 20], 0);
    return {
      found: true,
      obstacle: { x: obstacle.x, z: obstacle.z, w: obstacle.w, d: obstacle.d },
      before, after: moved && [moved.x, moved.y, moved.z],
      hit: !!moved?.hit,
      fraction: moved?.hit?.fraction ?? 1,
      stopped: !!moved?.hit && moved.hit.fraction < .75
    };
  });
  report.runtime = { before, drive, collision };
  report.pass = report.analytic.pass && drive.moved && drive.turned && drive.grounded &&
    collision.found && collision.hit && collision.stopped && !errors.length;
} catch (e) {
  report.exception = e.stack || String(e);
}
report.errors = errors;
await mkdir('artifacts/webgl', { recursive: true });
await writeFile('artifacts/webgl/ground-contact.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (!report.pass) process.exitCode = 1;
