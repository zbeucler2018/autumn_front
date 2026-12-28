import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const url = process.env.AF_URL || 'http://127.0.0.1:8792';
const browser = await chromium.launch({
  headless: process.env.QA_HEADLESS === '1',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.goto(url);
await page.waitForFunction(() => globalThis.AFGame?.ready && globalThis.AFDestruction?.ready, { timeout: 90000 });
const build = await page.evaluate(() => fetch('build.json').then(response => response.json()));

const result = await page.evaluate(async () => {
  const building = AFBuildings.buildings.find(item => item.id === 'inn') || AFBuildings.buildings[0];
  const wall = building.destructibles.find(item => item.destructionKind === 'wall');
  const glazing = building.destructibles.find(item => item.destructionKind === 'glazing');
  const beforeMesh = AFBuildings.mesh(building).length;
  const wallId = wall._physicsId;
  const wallDestroyed = AFDestruction.destroy(building, wall.destructionId, 'course');
  await new Promise(resolve => setTimeout(resolve, 80));
  const afterMesh = AFBuildings.mesh(building).length;
  const wallState = {
    destroyed: wall.destroyed,
    colliderRemoved: !AFPhysics.actors.has(wallId),
    visibleChanged: afterMesh < beforeMesh,
    rubble: AFDestruction.active.length,
    navRebuilds: AFNavigation.stats.destructionRebuilds
  };
  const glazingId = glazing._physicsId;
  const glazingDestroyed = AFDestruction.damage({ building, part: glazing }, 100, 'course-glazing');
  const glazingState = { destroyed: glazing.destroyed, colliderRemoved: !AFPhysics.actors.has(glazingId) };
  const door = AFBuildings.doors.find(item => item.b === building);
  const doorPose = AFBuildings.doorPose(door);
  const doorDestroyed = AFDestruction.damage({ entity: door.obstacle, point: doorPose.p }, 100, 'course-door');
  const doorState = { destroyed: door.destroyed, colliderRemoved: !AFPhysics.actors.has(door.id) };
  const cover = building.destructibles.find(item => item.destructionKind === 'cover');
  const coverWorld = AFBuildings.point(building, [cover.x, cover.y + cover.h * .5, cover.z]);
  const explosionDestroyed = AFDestruction.explode(coverWorld, 1, 100, null) > 0;
  const rubbleBounded = AFDestruction.active.length <= AFDestruction.debrisCap;
  AFDestruction.reset();
  await new Promise(resolve => setTimeout(resolve, 80));
  return {
    building: building.id,
    destructibles: building.destructibles.length,
    wallDestroyed,
    glazingDestroyed,
    doorDestroyed,
    doorState,
    explosionDestroyed,
    wallState,
    glazingState,
    rubbleBounded,
    reset: {
      wallRestored: !wall.destroyed && AFPhysics.actors.has(wallId),
      glazingRestored: !glazing.destroyed && AFPhysics.actors.has(glazingId),
      doorRestored: !door.destroyed && AFPhysics.actors.has(door.id),
      coverRestored: !cover.destroyed,
      rubbleCleared: AFDestruction.active.length === 0,
      meshRestored: AFBuildings.mesh(building).length === beforeMesh
    },
    nav: AFNavigation.stats,
    events: AFDestruction.events.length
  };
});

console.log(JSON.stringify({ url: page.url(), build, source: 'dist/index.html + dist/destruction.js', errors, result }, null, 2));
await browser.close();
assert.deepEqual(errors, []);
assert.match(build.version, /^0\.3\./);
assert.equal(result.wallDestroyed, true);
assert.equal(result.glazingDestroyed, true);
assert.equal(result.wallState.destroyed, true);
assert.equal(result.wallState.colliderRemoved, true);
assert.equal(result.wallState.visibleChanged, true);
assert.equal(result.glazingState.colliderRemoved, true);
assert.equal(result.doorDestroyed, true);
assert.equal(result.doorState.colliderRemoved, true);
assert.equal(result.explosionDestroyed, true);
assert.equal(result.rubbleBounded, true);
assert.equal(result.reset.wallRestored, true);
assert.equal(result.reset.glazingRestored, true);
assert.equal(result.reset.doorRestored, true);
assert.equal(result.reset.coverRestored, true);
assert.equal(result.reset.rubbleCleared, true);
assert.equal(result.reset.meshRestored, true);
