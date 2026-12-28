import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const reservations = readFileSync(new URL('../dist/crew-reservations.js', import.meta.url), 'utf8');
const aircraft = readFileSync(new URL('../dist/aircraft-ai.js', import.meta.url), 'utf8');
const ground = readFileSync(process.env.AF_GROUND_AI_SOURCE||new URL('../dist/vehicle-ai.js', import.meta.url), 'utf8');

const c = { Math, console, AFMap: { roads: [{ points: [[0, 0], [100, 0]] }] }, ground: () => 0, AFPhysics: {
  createVehicle() {}, setEnabled() {}, setPosition() {}, remove() {}, moveVehicle() { return { x: 0, y: 0, z: 0, hit: null }; }, actors: new Map()
}, VEHICLE_SPEC: { jet: { name: 'Kestrel', maxHealth: 330, maxSpeed: 310, accel: 28, turn: 1, half: [4, 1.3, 7], seat: 1.47, weapon: 'missile' } },
  flyVehicle() {}, groundVehiclePose() { return { y: 0, pitch: 0, roll: 0, safe: true }; }, axes() { return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; }, dot() {},
  AFAwareness: { exposure: () => ({ eligible: false }) }, sound: { effect() {}, gun() {} }, fx: { puff() {} },
  damageEntity() {}, combatSource() {}
};
c.globalThis = c;
vm.createContext(c);
vm.runInContext(reservations, c);
vm.runInContext(aircraft, c);
vm.runInContext(ground, c);

const soldier = (id, team, x = 0) => ({ id, type: 'soldier', team, alive: true, player: false, x, y: 0, z: 0 });
const pilot = soldier('pilot', 0, 300);
const nearby = soldier('nearby', 0, 2);
const other = soldier('other', 1, 30);
const walker = soldier('walker', 0, 100);
const player = { id: 'player', type: 'soldier', team: 0, player: true, alive: true };
const G = { gameMode: 'conquest', time: 0, entities: [pilot, nearby, other, walker, player], vehicles: [], player, objectives: [{ id: 'o', x: 0, z: 0, owner: 1 }] };

// An aircraft pilot is explicitly reserved before the ground controller sees
// the roster. A nearby vacant tank must recruit the eligible infantry member.
const [jet] = c.AFAircraftAI.init(G, { count: 1 });
const tank = { id: 'tank-1', type: 'tank', team: 0, alive: true, x: 0, y: 0, z: 0, seat: 1, speed: 0, heading: 0, half: [1, 1, 2], occupant: null };
const enemyJeep = { id: 'enemy-jeep', type: 'jeep', team: 1, alive: true, x: 40, y: 0, z: 0, seat: 1, speed: 0, heading: 0, half: [1, 1, 2], occupant: null };
G.vehicles.push(tank);
c.AFVehicleAI.init(G);
assert.equal(jet.pilot, pilot, 'aircraft retains its designated pilot');
assert.equal(tank.occupant, nearby, 'ground recruitment chooses eligible nearby infantry');
assert.equal(nearby.vehicle, tank, 'ground board creates one vehicle link');
assert.equal(pilot.vehicle, jet, 'reserved pilot is not recruited into ground vehicle');
assert.equal(pilot.vehicleAssignment, undefined, 'reserved pilot has no ground boarding request');

// A soldier reserved for this tank can walk to it and board once within the
// boarding radius; the candidate filter must not steal it while distant.
const tank2 = { id: 'tank-2', type: 'tank', team: 0, alive: true, x: 0, y: 0, z: 0, seat: 1, speed: 0, heading: 0, half: [1, 1, 2], occupant: null };
G.vehicles.push(tank2);
assert.equal(c.AFCrewReservations.reserveGround(walker, tank2), true);
tank2.boardingRequest = walker;
G.time = 40;
c.AFVehicleAI.update(1 / 60, G);
assert.equal(tank2.occupant, null, 'distant reserved soldier waits for the assigned tank');
walker.x = 5;
c.AFVehicleAI.update(1 / 60, G);
assert.equal(tank2.occupant, walker, 'assigned soldier boards after walking within 12m');

// A stale request cannot bypass the same eligibility gate at time 40, and an
// opposing jeep remains outside this faction's ground recruitment pool.
nearby.vehicle = null;
tank.occupant = null;
tank.boardingRequest = pilot;
pilot.vehicleAssignment = tank;
G.vehicles.push(enemyJeep);
G.time = 40;
c.AFVehicleAI.update(1 / 60, G);
assert.notEqual(tank.occupant, pilot, 'stale pending request cannot board reserved pilot');
assert.notEqual(enemyJeep.occupant, pilot, 'enemy jeep does not recruit the reserved pilot');
pilot.vehicleAssignment = null;
tank.boardingRequest = null;

// Death does not release the air slot into ground recruitment. Respawn at the
// designated airframe reattaches that same pilot without a duplicate occupant.
pilot.alive = false;
pilot.vehicle = null;
jet.occupant = null;
G.time = 5;
assert.equal(tank.occupant, nearby, 'existing ground occupancy remains stable');
assert.equal(c.AFCrewReservations.groundEligible(pilot, tank), false, 'dead reserved pilot cannot be recruited');
pilot.alive = true;
pilot.spawnedAt = G.time;
pilot.x = jet.x; pilot.y = jet.y; pilot.z = jet.z;
c.AFAircraftAI.update(1 / 60, G);
assert.equal(jet.occupant, pilot, 'pilot respawns into designated airframe');
assert.equal(jet.occupant, jet.pilot, 'airframe has no duplicate pilot links');

// Player takeover retains the displaced pilot reservation for later reboarding.
pilot.vehicle = null;
jet.occupant = player;
G.vehicle = jet;
pilot.x = tank.x; pilot.z = tank.z;
c.AFAircraftAI.update(1 / 60, G);
assert.equal(jet.pilot, pilot, 'player takeover preserves the designated pilot');
assert.equal(pilot.aircraftSlotId, jet.id, 'player takeover preserves air reservation');
assert.equal(jet.occupant, player, 'player remains the sole airframe occupant');

// Once the player leaves and the designated pilot is beside a grounded empty
// frame, the same pilot can reboard; the reservation remains unique.
G.vehicle = null;
jet.occupant = null;
jet.grounded = true;
pilot.vehicle = null;
pilot.spawnedAt = G.time;
pilot.x = jet.x; pilot.y = jet.y; pilot.z = jet.z;
c.AFAircraftAI.update(1 / 60, G);
assert.equal(jet.occupant, pilot, 'designated pilot returns to grounded empty airframe');
assert.equal(jet.occupant, jet.pilot, 'grounded reboarding has one occupant');

console.log('PASS crew reservations: ground/air exclusion, death/respawn retention, takeover retention, and unique occupancy');

// Reproduce the reported gap with a LIVING, ON-FOOT reserved pilot. An occupied
// pilot was already excluded before this fix and would not exercise the bug.
for(const [type,team] of [['tank',0],['jeep',1]]){
 const reserved=soldier('reserved-'+type,team,1);reserved.aircraftSlotId='air-'+type;reserved.aircraft=false;reserved.vehicle=null;
 const v={id:'vacant-'+type,type,team,alive:true,x:0,y:0,z:0,seat:1,speed:0,heading:0,half:[1,1,2],occupant:null};
 const scene={time:40,gameMode:'conquest',entities:[reserved],vehicles:[v],player,objectives:[]};
 c.AFVehicleAI.init(scene);assert.equal(v.occupant,null);assert.equal(v.boardingRequest,undefined);assert.equal(reserved.vehicle,null);
 v.boardingRequest=reserved;reserved.vehicleAssignment=v;c.AFVehicleAI.update(1/60,scene);assert.equal(v.occupant,null);assert.equal(reserved.vehicle,null,'stale request cannot steal live foot pilot');assert.equal(reserved.vehicleAssignment,null,'stale ground request cannot block air reacquisition');
 assert.equal(c.AFCrewReservations.boardGround(reserved,v),false);assert.equal(reserved.aircraftSlotId,'air-'+type);
}
console.log('PASS reported live foot-pilot reservation reproduction for friendly tank and enemy-faction jeep');
