// Deterministic aircraft-course checks. These exercise the controller and its
// explicit weapon contract; browser footage remains the integration evidence.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../dist/aircraft-ai.js', import.meta.url), 'utf8');

function harness({ ground = () => 0, raycast = () => null, launch = null } = {}) {
  const c = { Math, console, ground, damageEntity() {} };
  c.globalThis = c;
  c.AFPhysics = { createVehicle() {}, setPosition() {}, sweepSphere() { return null; }, raycast };
  if (launch) c.AFWeapons = { launchMissile: launch };
  vm.createContext(c);
  vm.runInContext(source, c);
  return c;
}

function makeGame(c, vehicles) {
  return { gameMode: 'conquest', time: 0, ground: c.ground, vehicles };
}

// The roster uses the original Kestrel type and gives every AI airframe a
// pilot availability record without consuming the infantry roster.
{
  const c = harness();
  const G = makeGame(c, []);
  const roster = c.AFAircraftAI.init(G, { count: 4 });
  assert.equal(roster.length, 4);
  assert.deepEqual([...roster.map(v => v.type)], ['jet', 'jet', 'jet', 'jet']);
  assert.deepEqual([...roster.map(v => v.team).sort()], [0, 0, 1, 1]);
  assert.ok(roster.every(v => v.occupant?.aircraft && v.occupant.availability === 'assigned'));
}

// A high ridge directly in the flight corridor must create a climb command.
{
  const c = harness({ ground: (x) => x > 40 ? 220 : 0 });
  const G = makeGame(c, []);
  const [v] = c.AFAircraftAI.init(G, { count: 1 });
  v.x = -100; v.z = 0; v.heading = Math.PI / 2;
  const y0 = v.y;
  for (let i = 0; i < 50; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  assert.ok(c.AFAircraftAI.stats.terrainAvoidance > 0, 'ridge should trigger terrain avoidance');
  assert.ok(v.y >= y0, 'aircraft should climb toward the ridge');
  assert.equal(v.alive, true);
}

// A blocked ray prevents a target lock even when the aircraft is in range.
{
  const c = harness({ raycast: () => ({ kind: 'terrain', entity: null }) });
  const G = makeGame(c, []);
  const [a] = c.AFAircraftAI.init(G, { count: 1 });
  const target = { id: 'enemy-jet', type: 'jet', team: 1, alive: true, x: a.x + 300, y: a.y, z: a.z, heading: -Math.PI / 2, speed: 150 };
  G.vehicles.push(target);
  for (let i = 0; i < 80; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  assert.equal(c.AFAircraftAI.stats.acquisitions, 0, 'aircraft may not acquire through terrain');
}

// The missile hook receives a source snapshot and applies real damage through
// the normal damage callback. No controller-side hit is invented here.
{
  let requestSeen;
  const c = harness({ launch: (request) => {
    requestSeen = request;
    request.target.health -= request.damage;
    return true;
  }});
  const G = makeGame(c, []);
  const [a] = c.AFAircraftAI.init(G, { count: 1 });
  const target = { id: 'enemy-jet', type: 'jet', team: 1, alive: true, health: 330, x: a.x + 340, y: a.y, z: a.z, heading: -Math.PI / 2, speed: 150 };
  G.vehicles.push(target);
  for (let i = 0; i < 120; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  assert.ok(requestSeen, 'a fair lock should eventually request a missile');
  assert.equal(requestSeen.kind, 'aircraft-missile');
  assert.equal(requestSeen.source.combatSnapshot, true);
  assert.equal(requestSeen.source.creditActor, a.occupant);
  assert.ok(target.health < 330, 'the hooked projectile must apply damage');
}

// A destroyed airframe is unavailable until its delay, then returns with the
// pilot assigned and a fresh missile inventory.
{
  const c = harness();
  const G = makeGame(c, []);
  const [v] = c.AFAircraftAI.init(G, { count: 1 });
  v.alive = false;
  v.respawnAt = 2;
  G.time = 1;
  c.AFAircraftAI.update(1 / 60, G);
  assert.equal(v.alive, false);
  G.time = 2;
  c.AFAircraftAI.update(1 / 60, G);
  assert.equal(v.alive, true);
  assert.equal(v.occupant.availability, 'assigned');
  assert.equal(v.ammo, 4);
  assert.ok(c.AFAircraftAI.stats.respawned >= 1);
}

console.log('PASS aircraft AI roster, terrain avoidance, fair LOS, damage contract and respawn checks');
