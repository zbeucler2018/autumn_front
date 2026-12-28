/* CPU-only Rapier contract for the ground vehicle hazard policy. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import R from '@dimforge/rapier3d-compat';

const context = vm.createContext({ console, Math, RAPIER: R });
vm.runInContext(await readFile('dist/physics.js', 'utf8'), context);
const P = context.AFPhysics;
const damages = [];
context.damageEntity = (entity, amount) => { damages.push({ entity, amount }); entity.health -= amount; };
const ground = (x, z) => z > 5 ? -2 : 0;
await P.init({ RAPIER: R, ground, map: { obstacles: [] } });

function vehicle(id, type = 'jeep', z = 0) {
  return { id, type, x: 0, y: .1, z, heading: 0, alive: true, health: type === 'tank' ? 800 : 260,
    maxHealth: type === 'tank' ? 800 : 260, occupant: { alive: true }, half: type === 'tank' ? [2.2, 1.1, 3.2] : [1, .65, 2] };
}
function run(v, controls, n = 1) {
  for (let i = 0; i < n; i++) { P.driveVehicle(v.id, controls, 1 / 60); P.step(1 / 60); }
}

// Entering the lake disables both player and AI style dynamic controls and
// returns the chassis to its last dry pose.
const lake = vehicle('lake-jeep'); P.createVehicle(lake.id, [0, .75, 0], lake.half, lake);
run(lake, { throttle: 1, steer: 0, brake: 0 }, 180);
assert.equal(lake.waterDisabled, true, 'jeep lake entry is explicitly disabled');
assert(lake.z <= 5.1, 'jeep does not continue into water');
const lakeTank = vehicle('lake-tank', 'tank'); P.createVehicle(lakeTank.id, [0, 1.2, 0], lakeTank.half, lakeTank);
run(lakeTank, { throttle: 1, steer: 0, brake: 0 }, 30);
P.setPosition(lakeTank.id, [0, 1.2, 6]); P.step();
assert.equal(lakeTank.waterDisabled, true, 'tank lake entry is explicitly disabled');
assert(lakeTank.z <= 5.1, 'tank does not continue into water');

// Suspension contact on a flat terrain heightfield is not an impact.
const suspension = vehicle('suspension'); P.createVehicle(suspension.id, [0, .75, 0], suspension.half, suspension);
run(suspension, { throttle: 0, steer: 0, brake: 0 }, 90);
assert.equal(suspension.health, suspension.maxHealth, 'suspension contact causes no damage');

function wallCase(id, speed, ai = false) {
  const v = vehicle(id); if (ai) v.occupant = null; P.createVehicle(v.id, [0, .75, 0], v.half, v);
  P.createStaticBox(`${id}-wall`, [0, 1.5, 4.5], [3, 1.5, .2], 0, { kind: 'wall' });
  P.actors.get(v.id).body.setLinvel({ x: 0, y: 0, z: speed }, true);
  P.step(1 / 60); return v;
}
const low = wallCase('low-impact', 4); assert.equal(low.health, low.maxHealth, 'low wall impact stays below damage threshold');
const high = wallCase('high-impact', 18, true); assert(high.health < high.maxHealth, 'high wall impact damages an AI chassis too');

// Recovery is explicit and keeps the chassis on the dry surface.
const rolled = vehicle('rolled-tank', 'tank'); P.createVehicle(rolled.id, [0, 1.2, 0], rolled.half, rolled);
P.setPosition(rolled.id, [0, 1.2, 0], { x: 1, y: 0, z: 0, w: 0 }); P.step();
const before = Math.abs(rolled.roll); P.recoverVehicle(rolled.id); P.step();
assert(before > .35 && Math.abs(rolled.roll) < .35, 'rolled tank recovers upright');

// A wreck remains a valid physics actor for the normal respawn path to reset.
rolled.alive = false; P.setEnabled(rolled.id, true); rolled.alive = true; rolled.health = rolled.maxHealth;
P.setPosition(rolled.id, [0, 1.2, 0], { x: 0, y: 0, z: 0, w: 1 }); P.step();
assert(rolled.alive && rolled.health === rolled.maxHealth, 'wreck can be reset and respawned');

console.log(JSON.stringify({ pass: true, lowImpact: low.health, highImpact: high.health,
  water: { disabled: lake.waterDisabled, z: lake.z }, rollover: { before, after: Math.abs(rolled.roll) }, damageEvents: damages.length }));
