// Deterministic aircraft-course checks. These exercise the controller and its
// explicit weapon contract; browser footage remains the integration evidence.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const policy = readFileSync(new URL('../dist/crew-reservations.js', import.meta.url), 'utf8');
const source = readFileSync(new URL('../dist/aircraft-ai.js', import.meta.url), 'utf8');

function harness({ ground = () => 0, raycast = () => null, launch = null } = {}) {
  const c = { Math, console, ground, damageEntity() {} };
  c.globalThis = c;
  c.flyVehicle = (v, dt, controls) => {
    const bank = controls.pad.x, pitch = controls.pad.y;
    v.roll += (bank - v.roll) * .25;
    v.pitch = Math.max(-1.35, Math.min(1.35, v.pitch + pitch * dt * .65));
    v.heading += Math.sin(v.roll) * .08 * dt;
    v.speed = Math.min(360, v.speed + 2 * dt);
    const cp = Math.cos(v.pitch), f = [Math.sin(v.heading) * cp, Math.sin(v.pitch), Math.cos(v.heading) * cp];
    v.x += f[0] * v.speed * dt; v.y += f[1] * v.speed * dt; v.z += f[2] * v.speed * dt;
    if (v.y < ground(v.x, v.z) + 1.5) { v.alive = false; v.health = 0; }
  };
  c.AFPhysics = { createVehicle() {}, setPosition() {}, sweepSphere() { return null; }, raycast };
  if (launch) c.AFWeapons = { launchMissile: launch };
  vm.createContext(c);
  vm.runInContext(policy, c);
  vm.runInContext(source, c);
  return c;
}

function makeGame(c, vehicles) {
  const entities = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, type: 'soldier', team: i % 2, alive: true, player: false }));
  return { gameMode: 'conquest', time: 0, ground: c.ground, vehicles, entities };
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
  assert.ok(roster.every(v => v.aircraftPilotId === v.pilot.id && v.pilot.aircraftSlotId === v.id));
}

// A high ridge directly in the flight corridor must create a climb command.
{
  const c = harness({ ground: (x) => x > 40 ? 900 : 0 });
  const G = makeGame(c, []);
  const [v] = c.AFAircraftAI.init(G, { count: 1 });
  v.x = -100; v.z = 0; v.y = 500; v.heading = Math.PI / 2;
  const y0 = v.y;
  for (let i = 0; i < 50; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  assert.ok(c.AFAircraftAI.stats.terrainAvoidance > 0, 'ridge should trigger terrain avoidance');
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
  const target = { id: 'enemy-jet', type: 'jet', team: 1, alive: true, health: 330, x: a.x + 340 * Math.sin(a.heading), y: a.y, z: a.z + 340 * Math.cos(a.heading), heading: -Math.PI / 2, speed: 0 };
  G.vehicles.push(target);
  for (let i = 0; i < 120; i++) {
    target.x = a.x + 340 * Math.sin(a.heading); target.z = a.z + 340 * Math.cos(a.heading);
    G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G);
  }
  assert.ok(requestSeen, 'a fair lock should eventually request a missile');
  assert.equal(requestSeen.kind, 'aircraft-missile');
  assert.equal(requestSeen.source.combatSnapshot, true);
  assert.equal(requestSeen.source.creditActor, a.occupant);
  assert.ok(target.health < 330, 'the hooked projectile must apply damage');
  assert.equal(a.ammo, 3, 'AI ammo must mirror the three remaining ready hardpoints');
  assert.equal(a.ai.ammo, a.ammo, 'AI ammo mirror must stay in sync with ready slots');
  assert.ok(a.ammo <= 4, 'ready missile ammo cannot exceed four hardpoints');
}

// A live designated pilot far from the grounded airframe cannot be used as a
// remote handoff, and another active infantry soldier cannot fill that slot.
{
  const c = harness();
  const G = makeGame(c, []);
  const [v] = c.AFAircraftAI.init(G, { count: 1 });
  const designated = v.pilot;
  designated.vehicle = null;
  designated.aircraft = false;
  designated.x = v.x + 300;
  designated.y = v.y + 80;
  v.occupant = null;
  G.time = 1;
  c.AFAircraftAI.update(1 / 60, G);
  assert.equal(v.occupant, null, 'remote designated pilot must not be teleported');
  assert.ok(G.entities.every(e => !e.vehicle), 'active infantry must remain out of the airframe');
}

// A reserved pilot follows normal infantry delay plus the aircraft's 35s
// availability window, then may reattach on the same simulation tick it is
// redeployed. No arbitrary replacement is accepted.
{
  const c = harness();
  const G = makeGame(c, []);
  const [v] = c.AFAircraftAI.init(G, { count: 1 });
  const pilot = v.pilot;
  pilot.alive = false;
  pilot.vehicle = null;
  pilot.deadAt = 0;
  v.occupant = null;
  v.alive = false;
  v.aiRespawnPending = true;
  v.respawnAt = 35;
  G.time = 6;
  assert.equal(c.AFAircraftAI.canRespawnPilot(pilot, G), false);
  G.time = 35;
  pilot.alive = true;
  pilot.spawnedAt = 35;
  pilot.x = v.x; pilot.y = v.y; pilot.z = v.z;
  c.AFAircraftAI.update(1 / 60, G);
  assert.equal(v.alive, true);
  assert.equal(v.pilot, pilot);
  assert.equal(pilot.aircraftSlotId, v.id);
}

// A target remembered from a prior frame cannot be fired at after its LOS is
// blocked. This protects the lock from becoming omniscient target tracking.
{
  let blocked = false, launches = 0;
  const c = harness({ raycast: () => blocked ? ({ kind: 'terrain', entity: null }) : null, launch: () => { launches++; return true; } });
  const G = makeGame(c, []);
  const [a] = c.AFAircraftAI.init(G, { count: 1 });
  const target = { id: 'moving-enemy', type: 'jet', team: 1, alive: true, x: a.x + 300 * Math.sin(a.heading), y: a.y, z: a.z + 300 * Math.cos(a.heading), heading: -Math.PI / 2, speed: 0 };
  G.vehicles.push(target);
  for (let i = 0; i < 20; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  blocked = true;
  for (let i = 0; i < 100; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  assert.equal(launches, 0, 'hidden target must never receive a remembered lock shot');
}

// The controller delegates terrain collision to flyVehicle; a dive is allowed
// to destroy the aircraft rather than being clamped above the heightfield.
{
  const c = harness();
  c.flyVehicle = (v, dt) => { v.y -= 22 * dt; if (v.y < c.ground(v.x, v.z) + 1.5) { v.alive = false; v.health = 0; } };
  const G = makeGame(c, []);
  const [v] = c.AFAircraftAI.init(G, { count: 1 });
  v.y = 8;
  for (let i = 0; i < 40 && v.alive; i++) { G.time += 1 / 60; c.AFAircraftAI.update(1 / 60, G); }
  assert.equal(v.alive, false, 'terrain dive should destroy the aircraft');
  assert.ok(c.AFAircraftAI.stats.destroyed >= 1);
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

// A former pilot reassigned to a jeep must not lose that assignment when the
// airframe recruits a replacement. Taking over a damaged jet must not heal it.
{
 const c=harness(),G=makeGame(c,[]),[v]=c.AFAircraftAI.init(G,{count:1});
 const old=v.pilot,jeep={id:'ground-crew',type:'jeep'};old.vehicle=jeep;old.vehicleAssignment=jeep.id;
 v.occupant=null;v.health=90;const altitude=v.y;
 G.time=1;c.AFAircraftAI.update(1/60,G);
 assert.equal(old.vehicle,jeep);assert.equal(old.vehicleAssignment,jeep.id);
 assert.notEqual(v.pilot,old);assert.equal(v.health,90);
 assert(Math.abs(v.y-altitude)<2,'handoff preserves the flight position');
}
