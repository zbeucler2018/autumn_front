/* CPU-only Rapier contracts for dynamic ground-vehicle hazards. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import R from '@dimforge/rapier3d-compat';

let context, P, damages;
async function fresh(ground = () => 0) {
  context = vm.createContext({ console, Math, RAPIER: R });
  vm.runInContext(await readFile('dist/physics.js', 'utf8'), context);
  P = context.AFPhysics; damages = [];
  context.damageEntity = (entity, amount) => { damages.push({ entity, amount }); entity.health -= amount; if (entity.health <= 0) entity.alive = false; };
  await P.init({ RAPIER: R, ground, waterLevel: 0, map: { obstacles: [] } });
}
function vehicle(id, type = 'jeep', z = 0) {
  const tank = type === 'tank';
  return { id, type, x: 0, y: .1, z, heading: 0, alive: true, health: tank ? 800 : 260,
    maxHealth: tank ? 800 : 260, occupant: { alive: true }, half: tank ? [2.2, 1.1, 3.2] : [1, .65, 2] };
}
function run(v, controls, n = 1) {
  for (let i = 0; i < n; i++) { P.driveVehicle(v.id, controls, 1 / 60); P.step(1 / 60); }
}
async function lakeCase(type) {
  // A sloped shore reaches a two metre deep lake at z=5. Both player and AI
  // style occupants use the same dynamic path and flooding policy.
  await fresh((x, z) => z < 5 ? Math.min(0, -.2 * Math.max(0, z - 2)) : -2);
  const v = vehicle(`lake-${type}`, type); P.createVehicle(v.id, [0, type === 'tank' ? 1.2 : .75, 0], v.half, v);
  run(v, { throttle: 1, steer: 0, brake: 0 }, 600);
  assert.equal(v.waterDisabled, true, `${type} loses propulsion in immersed lake`);
  assert(v.health < v.maxHealth && v.health > 0, `${type} takes bounded flooding damage`);
  const before = v.z; run(v, { throttle: 1, steer: 0, brake: 0 }, 60);
  assert(Math.abs(v.z - before) < .4, `${type} cannot propel itself underwater`);
  return { z: v.z, health: v.health, floodingEvents: damages.length };
}
const jeepLake = await lakeCase('jeep');
const tankLake = await lakeCase('tank');

async function wallCase(type, speed, ai = false) {
  await fresh();
  const v = vehicle(`${type}-${speed}`, type); if (ai) v.occupant = null;
  P.createVehicle(v.id, [0, type === 'tank' ? 1.2 : .75, 0], v.half, v);
  P.createStaticBox(`${v.id}-wall`, [0, 1.5, 4.5], [3, 1.5, .2], 0, { kind: 'wall' });
  P.actors.get(v.id).body.setLinvel({ x: 0, y: 0, z: speed }, true);
  for (let i = 0; i < 40; i++) { P.actors.get(v.id).body.setLinvel({ x: 0, y: 0, z: speed }, true); P.step(1 / 60); }
  return v;
}
for (const type of ['jeep', 'tank']) {
  const low = await wallCase(type, 4);
  assert.equal(low.health, low.maxHealth, `${type} low wall contact is harmless`);
  const high = await wallCase(type, 18, true);
  assert(high.health < high.maxHealth, `${type} high wall impact damages an AI chassis`);
}

await fresh();
const suspension = vehicle('suspension'); P.createVehicle(suspension.id, [0, .75, 0], suspension.half, suspension);
run(suspension, { throttle: 0, steer: 0, brake: 0 }, 120);
assert.equal(suspension.health, suspension.maxHealth, 'suspension contact causes no damage');

await fresh();
const scrape = vehicle('tangential-scrape'); P.createVehicle(scrape.id, [0, .75, 0], scrape.half, scrape);
P.createStaticBox('parallel-wall', [1.15, 1.5, 2], [.2, 1.5, 8], 0, { kind: 'wall' });
for (let i = 0; i < 30; i++) { P.actors.get(scrape.id).body.setLinvel({ x: 0, y: 0, z: 10 }, true); P.step(1 / 60); }
assert.equal(scrape.health, scrape.maxHealth, 'tangential wall scraping causes no damage');

await fresh();
const convoyA = vehicle('convoy-a'), convoyB = vehicle('convoy-b');
P.createVehicle(convoyA.id, [0, .75, 0], convoyA.half, convoyA); P.createVehicle(convoyB.id, [1.3, .75, 0], convoyB.half, convoyB);
for (let i = 0; i < 30; i++) { for (const id of [convoyA.id, convoyB.id]) P.actors.get(id).body.setLinvel({ x: 0, y: 0, z: 10 }, true); P.step(1 / 60); }
assert.equal(convoyA.health, convoyA.maxHealth, 'co-moving vehicle contact causes no damage');

await fresh();
const rolled = vehicle('rolled-tank', 'tank'); P.createVehicle(rolled.id, [0, 1.2, 0], rolled.half, rolled);
P.setPosition(rolled.id, [0, 1.2, 0], { x: 1, y: 0, z: 0, w: 0 }); P.step();
const beforeRoll = Math.abs(rolled.roll); assert(beforeRoll > .35);
assert(P.recoverVehicle(rolled.id), 'dry rollover has an explicit recovery'); P.step();
assert(Math.abs(rolled.roll) < .35, 'rolled tank recovers upright');

console.log(JSON.stringify({ pass: true, jeepLake, tankLake,
  rollover: { before: beforeRoll, after: Math.abs(rolled.roll) } }));
