import assert from 'node:assert/strict';
import fs from 'node:fs';
import vmAssets from '../dist/viewmodel-assets.js';

const names=['pistol-hip','pistol-ads','pistol-reach','pistol-extract','pistol-low'];
assert.deepEqual(Object.keys(vmAssets.pistolArms), names, 'pistol pose bank is complete');
for (const side of ['left','right']) {
  const arrays=names.map(name=>vmAssets.pistolArms[name][side]);
  assert.ok(arrays.every(a=>a instanceof Float32Array && a.length>0), `${side} pistol poses decode`);
  assert.ok(arrays.every(a=>a.length===arrays[0].length), `${side} pistol poses preserve topology`);
  assert.ok(arrays.every(a=>Array.from(a).every(Number.isFinite)), `${side} pistol poses are finite`);
  assert.notDeepEqual(Array.from(arrays[0]), Array.from(arrays[1]), `${side} hip and ADS are distinct solved poses`);
  assert.notStrictEqual(arrays[0], vmAssets.arms.hip[side], `${side} pistol pose is not rifle pose alias`);
}

const source=fs.readFileSync(new URL('../dist/viewmodel.js', import.meta.url),'utf8');
assert.match(source, /authoredPistol=authored\?\.pistolArms&&weapon\.model==='pistol'/, 'pistol uses authored bank');
assert.match(source, /const authoredArms=authoredRifle\?authored\.arms:\(authoredPistol\?authored\.pistolArms:null\)/, 'pistol selects weapon-specific arms');
assert.match(source, /const pistolPrefix=authoredPistol\?'pistol-':''/, 'pistol uses dedicated pose names');
console.log(JSON.stringify({pass:true, poses:names, leftTriangles:vmAssets.pistolArms['pistol-hip'].left.length/27, rightTriangles:vmAssets.pistolArms['pistol-hip'].right.length/27}));
