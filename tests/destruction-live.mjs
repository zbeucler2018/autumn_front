import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const url = process.env.AF_URL || 'http://127.0.0.1:8792';
const capture = process.env.LIVE_CAPTURE === '1';
const dir = 'artifacts/destruction';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: process.env.QA_HEADLESS === '1',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
let frame = 0, recording=false, sequenceCount=0, sequenceTask;
if(capture)await mkdir(`${dir}/sequence`,{recursive:true});
const snap = async name => {
  if (capture) await page.screenshot({ path: `${dir}/live-${String(++frame).padStart(2, '0')}-${name}.png` });
};
try {
  await page.goto(url);
  await page.waitForFunction(() => globalThis.AFGame?.ready && globalThis.AFDestruction?.ready, { timeout: 90000 });
  const build = await page.evaluate(() => fetch('build.json').then(response => response.ok ? response.json() : { missing: true, status: response.status }));
  await page.evaluate(() => {
    AFGame.gameMode = 'sandbox';
    AFEquipment.select(AFGame, { classId: 'engineer' });
    setupMatch(1);
    deploy();
    const b = AFBuildings.buildings.find(item => item.id === 'inn') || AFBuildings.buildings[0];
    const part = b.destructibles.find(item => item.destructionId === 'wall-lower-a');
    const q = AFBuildings.point(b, [part.x, 1.0, part.z - 2.2]);
    const p = AFGame.player;
    Object.assign(p, { x: q[0], y: q[1], z: q[2], heading: b.heading, pitch: 0, vx: 0, vz: 0, vy: 0 });
    AFPhysics.setPosition(p.id, q);
    AFPhysics.step();
    globalThis.__destructionCourse = { building: b.id, part: part.destructionId, before: [p.x, p.y, p.z], beforeAmmo: p.ammo };
  });
  await page.waitForTimeout(160);
  await snap('before');
  if(capture){recording=true;sequenceTask=(async()=>{while(recording){await page.screenshot({path:`${dir}/sequence/frame-${String(sequenceCount++).padStart(4,'0')}.png`});await new Promise(r=>setTimeout(r,100));}})();}

  // The engineer's real secondary equipment input launches the authored
  // anti-armor projectile. Its collision and explosion then reach destruction.
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(240);
  await snap('rocket');
  await page.waitForTimeout(360);
  await snap('breach');
  const fired = await page.evaluate(() => {
    const course = globalThis.__destructionCourse;
    const b = AFBuildings.buildings.find(item => item.id === course.building);
    const part = b.destructibles.find(item => item.destructionId === course.part);
    return {
      destroyed: part.destroyed,
      health: part.health,
      ammo: AFGame.player.ammo,
      rocketAmmo: AFGame.player.rocketAmmo,
      explosionHits: AFDestruction.events.filter(event => event.reason === 'explosion').length,
      destroyEvents: AFDestruction.events.filter(event => event.type === 'destroy').length,
      position: [AFGame.player.x, AFGame.player.y, AFGame.player.z],
      local: { x: part.x, z: part.z }
    };
  });
  assert.equal(fired.destroyed, true, 'real rocket fire should destroy the authored wall');
  assert(fired.explosionHits >= 1, `expected explosion attribution, got ${fired.explosionHits}`);
  assert.equal(fired.rocketAmmo, 1, 'real engineer input should consume one rocket');

  // Keep the continuous player position. The authored bookcase sits beside the
  // breach, so use a real lateral sidestep first; this validates a physically
  // reachable route instead of treating collision with valid furniture as a
  // failed wall breach.
  await page.evaluate(() => {const b=AFBuildings.buildings.find(b=>b.id===__destructionCourse.building);AFGame.player.heading=b.heading;AFGame.player.pitch=0;AFInput.mx=AFInput.my=0;});
  const traversalStart = await page.evaluate(() => AFGame.time);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(180);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(start => globalThis.AFGame?.time >= start + .3, traversalStart, { timeout: 5000 });
  await page.keyboard.press('Space');
  await page.waitForFunction(start => globalThis.AFGame?.time >= start + 1.8, traversalStart, { timeout: 5000 });
  const traversalEnd = await page.evaluate(() => AFGame.time);
  await page.keyboard.up('KeyW');
  await snap('entered');recording=false;if(sequenceTask)await sequenceTask;
  const entered = await page.evaluate(() => {
    const course = globalThis.__destructionCourse;
    const b = AFBuildings.buildings.find(item => item.id === course.building);
    const part = b.destructibles.find(item => item.destructionId === course.part);
    const p = AFGame.player;
    const c = Math.cos(b.heading), s = Math.sin(b.heading);
    const dx = p.x - b.x, dz = p.z - b.z;
    return {
      playerAlive: p.alive,
      position: [p.x, p.y, p.z],
      localX: c * dx - s * dz,
      localZ: s * dx + c * dz,
      wallLocalZ: part.z,
      navRebuilds: AFNavigation.stats.destructionRebuilds,
      rubble: AFDestruction.active.length,
      events: AFDestruction.events.length
    };
  });
  entered.simElapsed = traversalEnd - traversalStart;
  await writeFile(`${dir}/debug.json`,JSON.stringify({fired,entered,details:await page.evaluate(()=>({parts:AFBuildings.buildings[0].destructibles.map(p=>({id:p.destructionId,destroyed:p.destroyed})),ray:(()=>{const h=AFPhysics.raycast(cam.o,cam.m[2],10,AFGame.player.id);return {kind:h?.kind,id:h?.id,part:h?.entity?.part?.destructionId,point:h?.point}})(),rubble:AFDestruction.active.map(r=>({id:r.id,origin:r.origin,half:r.half}))}))},null,2));
  assert.equal(entered.playerAlive, true, 'player should remain alive during breach entry');
  assert(entered.localX > -6.7, `player did not route around the authored bookcase (local x ${entered.localX})`);
  assert(entered.localZ > 3.5, `player did not cross the opened passage (local z ${entered.localZ})`);
  assert.equal(errors.length, 0, errors.join('\n'));
  const report = { sequenceCount, url: page.url(), build, source: 'dist/index.html + normal engineer rocket input + normal WASD movement', errors, fired, entered, traversal: { start: traversalStart, end: traversalEnd, elapsed: traversalEnd - traversalStart } };
  await writeFile(`${dir}/destruction-live.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  recording=false;if(sequenceTask)await sequenceTask.catch(()=>{});await browser.close();
}
