import assert from 'node:assert/strict';
import vmAssets from '../dist/viewmodel-assets.js';

const names=['pistol-hip','pistol-ads','pistol-reach','pistol-extract','pistol-low'];
assert.deepEqual(Object.keys(vmAssets.pistolArms), names, 'pistol pose bank is complete');
const infos=names.map(name=>vmAssets.info.pistolArms[name]);
assert.ok(infos.every(info=>info && info.grip && info.supportGrip), 'bake records weapon-local contacts');
assert.deepEqual(infos.map(info=>info.grip), names.map(()=>[.015,.065,-.045]), 'pistol grip contact is fixed across poses');
assert.deepEqual(infos.slice(0,2).map(info=>info.supportGrip), [[-.055,.035,-.018],[-.055,.035,-.018]], 'hip and ADS support contacts are fixed');
for (const side of ['left','right']) {
  const arrays=names.map(name=>vmAssets.pistolArms[name][side]);
  assert.ok(arrays.every(a=>a instanceof Float32Array && a.length>0), `${side} pistol poses decode`);
  assert.ok(arrays.every(a=>a.length===arrays[0].length), `${side} pistol poses preserve topology`);
  assert.ok(arrays.every(a=>Array.from(a).every(Number.isFinite)), `${side} pistol poses are finite`);
  assert.notDeepEqual(Array.from(arrays[0]), Array.from(arrays[1]), `${side} hip and ADS are distinct solved poses`);
  assert.notStrictEqual(arrays[0], vmAssets.arms.hip[side], `${side} pistol pose is not rifle pose alias`);
}

console.log(JSON.stringify({pass:true, poses:names, leftTriangles:vmAssets.pistolArms['pistol-hip'].left.length/27, rightTriangles:vmAssets.pistolArms['pistol-hip'].right.length/27}));
