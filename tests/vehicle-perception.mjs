/* Focused component test for AFVehicleAI vehicle recognition timing. */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import vm from 'node:vm';

const awarenessSource = await readFile(new URL('../dist/awareness.js', import.meta.url), 'utf8');
const policySource = await readFile(new URL('../dist/crew-reservations.js', import.meta.url), 'utf8');
const source = await readFile(new URL('../dist/vehicle-ai.js', import.meta.url), 'utf8');

function scenario() {
  let visible = true;
  const target = { id: 'enemy-1', type: 'soldier', team: 0, alive: true, vehicle: null, x: 0, y: .94, z: 40, seat: 1 };
  const vehicle = {
    id: 'tank-1', type: 'tank', team: 1, alive: true, occupant: { id: 'crew-1', player: false, alive: true },
    x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, half: [2.2, 1.1, 3.2], weapon: 'mg', speed: 0
  };
  const G = { time: 0, entities: [target], vehicles: [vehicle], objectives: [{ id: 'objective', x: 90, z: 90, owner: 0 }], player: { x: 0, z: 0 }, shells: [], tracers: [] };
  const sandbox = {
    console,
    AFMap: { roads: [{ points: [[0, 0], [100, 0]] }] },
    AFPhysics: {
      actors: new Map(),
      raycast: () => visible ? { entity: target, point: { x: target.x, y: target.y, z: target.z } } : null,
      moveVehicle: () => ({ x: vehicle.x, y: vehicle.y, z: vehicle.z, hit: null }),
      setEnabled() {}
    },
    ground: () => 0,
    groundVehiclePose: () => ({ y: 0, pitch: 0, roll: 0, safe: true }),
    axes: () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)),
    sound: { gun() {}, effect() {} },
    fx: { puff() {} },
    damageEntity() {},
    globalThis: null
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(policySource, sandbox, { filename: 'dist/crew-reservations.js' });
  vm.runInNewContext(awarenessSource, sandbox, { filename: 'dist/awareness.js' });
  vm.runInNewContext(source, sandbox, { filename: 'dist/vehicle-ai.js' });
  sandbox.AFVehicleAI.init(G);
  // init leaves an occupied vehicle alone; give it a deterministic AI clock.
  vehicle.ai = { think: 0, repath: 0, path: [], waypoint: 0, target: null, stuck: 0, reverse: 0, patrol: 0, seen: {} };
  vehicle.aiControlled = true;
  return {
    G, target,
    setVisible(value) { visible = value; },
    tick(time) { G.time = time; sandbox.AFVehicleAI.update(.01, G); return vehicle.ai.target === target; },
    state() { return { think: vehicle.ai.think, target: vehicle.ai.target?.id ?? null, seen: vehicle.ai.seen, shots:sandbox.AFVehicleAI.stats.shots }; }
  };
}

const report = { cases: {}, pass: false };
for (const [name,z,crouch] of [['standing50',50,false],['standing80',80,false],['crouched50',50,true]]) { const s=scenario();s.target.z=z;s.target.crouch=crouch;const acquired=[];for(let i=0;i<8;i++)acquired.push(s.tick(i*.56));report.cases[name]=acquired;}
const marginal=scenario();marginal.target.z=57;report.cases.marginal=[0,.56,1.12,1.68,2.24].map(t=>marginal.tick(t));
const delayed = scenario();
report.cases.delayed = [delayed.tick(0), delayed.tick(.55), delayed.tick(1.10)];

const los = scenario();
los.tick(0); los.tick(.55); los.setVisible(false); const losDrop = los.tick(1.10); los.setVisible(true);
const losRestart = [los.tick(1.66), los.tick(2.22), los.tick(2.78)];
report.cases.losReset = { lost: losDrop, restart: losRestart, state: los.state() };

const fov = scenario();
fov.tick(0); fov.tick(.55); fov.target.z = -40; const fovDrop = fov.tick(1.10); fov.target.z = 40;
const fovRestart = [fov.tick(1.66), fov.tick(2.22), fov.tick(2.78)];
report.cases.fovReset = { lost: fovDrop, restart: fovRestart, state: fov.state() };

const range = scenario();
range.tick(0); range.tick(.55); range.target.z = 125; const rangeDrop = range.tick(1.10); range.target.z = 40;
const rangeRestart = [range.tick(1.66), range.tick(2.22), range.tick(2.78)];
report.cases.rangeReset = { lost: rangeDrop, restart: rangeRestart, state: range.state() };

const gap = scenario();
gap.tick(0); gap.tick(.55); gap.setVisible(false); const gapDrop = gap.tick(1.40); gap.setVisible(true);
const gapRestart = [gap.tick(1.96), gap.tick(2.52), gap.tick(3.08)];
report.cases.expiryAfterGap = { lost: gapDrop, restart: gapRestart };

const stale=scenario();stale.tick(0);stale.tick(.55);stale.tick(1.1);const shotsBefore=stale.state().shots;stale.target.z=80;stale.tick(1.3);report.cases.freshSizeGate={shotsBefore,shotsAfter:stale.state().shots};

report.pass = report.cases.freshSizeGate.shotsBefore>0 && report.cases.freshSizeGate.shotsBefore===report.cases.freshSizeGate.shotsAfter && report.cases.standing50.some(Boolean) && !report.cases.standing80.some(Boolean) && !report.cases.crouched50.some(Boolean) && report.cases.marginal.join(',') === 'false,false,false,true,true' && report.cases.delayed.join(',') === 'false,false,true' &&
  !report.cases.losReset.lost && report.cases.losReset.restart.join(',') === 'false,false,true' &&
  !report.cases.fovReset.lost && report.cases.fovReset.restart.join(',') === 'false,false,true' &&
  !report.cases.rangeReset.lost && report.cases.rangeReset.restart.join(',') === 'false,false,true' &&
  !report.cases.expiryAfterGap.lost && report.cases.expiryAfterGap.restart.join(',') === 'false,false,true';

await mkdir('artifacts/webgl', { recursive: true });
await writeFile('artifacts/webgl/vehicle-perception.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.pass) process.exitCode = 1;
