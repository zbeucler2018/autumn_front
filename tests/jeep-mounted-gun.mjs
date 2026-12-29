import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Production transform contract: the mounted gun, its muzzle and the player
// and AI fire paths must all come from the same vehicle-local frame.
const context = { console, globalThis: null };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('dist/render.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('dist/vehicles.js', 'utf8'), context);
context.AFVehicleView.configureJeepGun(new Float32Array([
  0, .02, -.45, 0, 1, 0, 1, 1, 1,
  0, .10, .46, 0, 1, 0, 1, 1, 1,
  .02, .10, .475, 0, 1, 0, 1, 1, 1,
]));
const v = { x: 12, y: 3, z: -8, heading: .72, pitch: .18, roll: -.11 };
const aim = context.axes(v.heading + .31, -.14, 0)[2];
const frame = context.AFVehicleView.jeepGun(v, aim);
assert.ok(frame.origin.every(Number.isFinite));
assert.ok(frame.muzzle.every(Number.isFinite));
assert.ok(Math.hypot(frame.muzzle[0] - frame.origin[0], frame.muzzle[1] - frame.origin[1], frame.muzzle[2] - frame.origin[2]) > .4);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const expected = context.local(frame.origin, frame.gunBasis, context.AFVehicleView.jeepGunMuzzle);
assert.ok(distance(frame.muzzle, expected) < 1e-9, 'muzzle must be the rendered gun muzzle');
assert.ok(distance(frame.dir, frame.barrelDir) < 1e-9, 'fire direction must be the rendered barrel direction');
assert.ok(Math.abs(context.AFVehicleView.jeepGunMuzzle[2] - .493) < 1e-6, 'muzzle is derived from the actual weapon tip');
console.log('PASS jeep-mounted-gun');
