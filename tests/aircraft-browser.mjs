// Headed runtime acceptance course. Start the local server first:
//   AF_LOCAL_ONLY=1 PORT=8796 node tools/serve-web.mjs
// Then run with the supplied Chromium cache and display:
//   PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/aircraft-browser.mjs
// The first sample is natural Conquest traffic. The second course arranges one
// opposing pair at 360m so missile hits and the normal respawn path are
// reproducible; it never injects a projectile or calls damageEntity directly.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.AF_URL || 'http://127.0.0.1:8796';
const browser = await chromium.launch({
  headless: false,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.stack || String(error)));
await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.AFGame?.ready, { timeout: 90000 });
await page.evaluate(() => { AFGame.gameMode = 'conquest'; setupMatch(32); deploy(); });
await page.waitForTimeout(1200);
const natural = await page.evaluate(() => ({
  time: AFGame.time,
  pilots: AFGame.aircraftPilots?.length || 0,
  aircraft: AFGame.vehicles.filter(v => v.id.startsWith('aircraft-')).length,
  stats: { ...AFAircraftAI.stats }
}));
assert.equal(natural.pilots, 4, 'natural Conquest must use four roster pilots');
assert.equal(natural.aircraft, 4, 'natural Conquest must spawn four aircraft');

await page.evaluate(() => {
  const jets = AFGame.vehicles.filter(v => v.aiControlled && v.id.startsWith('aircraft-') && v.alive);
  const pair = [jets.find(v => v.team === 0), jets.find(v => v.team === 1)];
  for (const [v, x, heading] of [[pair[0], -180, Math.PI / 2], [pair[1], 180, -Math.PI / 2]]) {
    v.x = x; v.y = 360; v.z = -160; v.heading = heading; v.pitch = 0; v.speed = 155;
    AFPhysics.setPosition(v.id, [v.x, v.y, v.z]);
  }
});

const samples = [];
for (let i = 0; i < 180; i++) {
  await page.waitForTimeout(250);
  samples.push(await page.evaluate(() => ({
    time: AFGame.time,
    stats: { ...AFAircraftAI.stats },
    aircraft: AFGame.vehicles.filter(v => v.id.startsWith('aircraft-')).map(v => ({
      id: v.id, alive: v.alive, health: v.health, pilot: v.pilot?.id,
      aircraftPilotId: v.aircraftPilotId, ammo: v.ammo, aiAmmo: v.ai?.ammo,
      slots: [...(v.slots || [])],
      x: v.x, y: v.y, z: v.z, respawnAt: v.respawnAt || 0,
      pilotX: v.pilot?.x, pilotY: v.pilot?.y, pilotZ: v.pilot?.z
    }))
  })));
}

const joinedBefore = await page.evaluate(() => ({
  mode: AFGame.mode,
  vehicle: AFGame.vehicle?.id || null,
  stats: { ...AFAircraftAI.stats },
  pilots: AFGame.aircraftPilots?.map(p => ({ id: p.id, alive: p.alive, vehicle: p.vehicle?.id, availability: p.availability }))
}));
assert.ok(joinedBefore.stats.launches > 0, 'autonomous aircraft must launch through shared weapons');
assert.ok(joinedBefore.stats.hits > 0, 'at least one shared missile must damage an aircraft');
assert.ok(joinedBefore.stats.respawned > 0, 'destroyed aircraft must respawn with a roster pilot');
assert.equal(joinedBefore.pilots.length, 4, 'the same four roster slots remain registered despite combat losses');
assert.ok(samples.every(s => s.aircraft.every(v => v.ammo <= 4 && v.aiAmmo <= 4)), 'aircraft ammo must never exceed four ready slots');
assert.ok(samples.every(s => s.aircraft.every(v => !v.pilot || v.aircraftPilotId === v.pilot)), 'airframes must retain designated pilot slots');
assert.ok(samples.some(s => s.aircraft.some(v => v.alive && v.pilot &&
  Math.hypot(v.pilotX - v.x, v.pilotZ - v.z) < .01 && Math.abs(v.pilotY - v.y) < 3)),
  'aircraft pilots must follow their assigned aircraft coordinates');

await page.evaluate(() => deploy('jet'));
await page.waitForTimeout(1200);
const joined = await page.evaluate(() => ({
  mode: AFGame.mode, vehicle: AFGame.vehicle?.id || null, vehicleType: AFGame.vehicle?.type || null,
  aiPilots: AFGame.aircraftPilots?.map(p => ({ id: p.id, vehicle: p.vehicle?.id, alive: p.alive }))
}));
assert.equal(joined.mode, 'play');
assert.equal(joined.vehicleType, 'jet', 'player must be able to join the existing fighter path');
assert.deepEqual(joined.aiPilots.map(p=>p.id).sort(),joinedBefore.pilots.map(p=>p.id).sort(),'player deployment does not replace the four AI roster slots');

// Exercise the handoff path explicitly: a player can temporarily take an AI
// airframe, then leave it without orphaning the roster pilot or stealing a
// ground vehicle assignment.
const takeover = await page.evaluate(() => {
  const ai = AFGame.vehicles.find(v => v.id.startsWith('aircraft-') && v.alive);
  const designated = ai.pilot?.id;
  exitVehicle();
  AFGame.player.x = ai.x; AFGame.player.y = ai.y; AFGame.player.z = ai.z;
  AFPhysics.setPosition(AFGame.player.id, [ai.x, ai.y, ai.z]);
  const entered = enterVehicle(ai);
  exitVehicle();
  return { entered, ai: ai.id, designated, occupantAfterExit: ai.occupant?.id || null, altitude: ai.y - ground(ai.x, ai.z) };
});
assert.equal(takeover.entered, true, 'player takeover should enter an AI aircraft');
await page.waitForTimeout(1000);
const restored = await page.evaluate(id => {
  const ai = AFGame.vehicles.find(v => v.id === id);
  return { occupant: ai?.occupant?.id || null, pilot: ai?.pilot?.id || null, designated: ai?.aircraftPilotId || null, player: ai?.occupant?.player || false };
}, takeover.ai);
assert.equal(restored.occupant, null, 'an airborne handoff must not recruit a remote infantry soldier');
assert.equal(restored.pilot, null, 'an airborne handoff must wait for grounded boarding');
assert.equal(restored.player, false, 'AI reattach must not steal the player vehicle');

// Once the same designated pilot is physically beside a grounded airframe,
// normal boarding-radius handoff is allowed.
const grounded = await page.evaluate(() => {
  // Independent fresh-match boarding fixture: no incoming missile from the
  // preceding live dogfight may destroy the test airframe during setup.
  setupMatch(32);deploy();
  const ai = AFGame.vehicles.find(v => v.id.startsWith('aircraft-') && v.alive);
  AFGame.player.x=ai.x;AFGame.player.y=ai.y;AFGame.player.z=ai.z;
  AFPhysics.setPosition(AFGame.player.id,[ai.x,ai.y,ai.z]);
  if(!enterVehicle(ai))throw Error('Grounded handoff fixture takeover failed');
  exitVehicle();
  const pilot = AFGame.aircraftPilots.find(p => p.id === ai.aircraftPilotId);
  // Move this isolated boarding fixture onto the known dry west airfield.
  // The preceding dogfight may finish above deep water; its seabed is not a runway.
  ai.x=-560;ai.z=-275;ai.y = ground(ai.x, ai.z) + 2.2;ai.speed=0;ai.throttle=0;ai.pitch=0;ai.roll=0;
  if(ground(ai.x,ai.z)<1)throw Error('Grounded boarding fixture requires dry land');
  pilot.x = ai.x + 4; pilot.y = ai.y; pilot.z = ai.z;
  AFPhysics.setPosition(ai.id, [ai.x, ai.y, ai.z]);
  AFPhysics.setPosition(pilot.id, [pilot.x, pilot.y, pilot.z]);
  return { id: ai.id, pilot: pilot.id };
});
try{await page.waitForFunction(id=>{const v=AFGame.vehicles.find(v=>v.id===id);return v?.occupant?.id===v?.aircraftPilotId;},grounded.id,{timeout:2000});}catch(error){console.error(await page.evaluate(id=>{const v=AFGame.vehicles.find(v=>v.id===id),p=AFGame.entities.find(e=>e.id===v.aircraftPilotId);return {vehicle:{alive:v.alive,x:v.x,y:v.y,z:v.z,ground:ground(v.x,v.z),pilot:v.pilot?.id},pilot:{alive:p.alive,x:p.x,y:p.y,z:p.z,vehicle:p.vehicle?.id,assignment:p.vehicleAssignment,slot:p.aircraftSlotId},time:AFGame.time};},grounded.id));throw error;}
const groundedRestored = await page.evaluate(id => {
  const ai = AFGame.vehicles.find(v => v.id === id);
  return { occupant: ai?.occupant?.id || null, pilot: ai?.pilot?.id || null, designated: ai?.aircraftPilotId || null };
}, grounded.id);
assert.equal(groundedRestored.pilot, grounded.pilot, 'grounded handoff must reuse the designated roster pilot');
assert.equal(groundedRestored.designated, grounded.pilot);
assert.deepEqual(errors, []);

mkdirSync('artifacts/overnight', { recursive: true });
writeFileSync('artifacts/overnight/autonomous-dogfight-evidence.json', JSON.stringify({ natural, samples, joinedBefore, joined, takeover, restored, grounded, groundedRestored, errors }, null, 2));
await browser.close();
console.log(JSON.stringify({ natural, joinedBefore, joined, errors }));
