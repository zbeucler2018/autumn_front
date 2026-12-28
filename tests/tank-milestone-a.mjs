/* Milestone A static contract checks for the Quaternius tank and shared muzzle frame. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import modelsApi from '../dist/models.js';

const source='assets/infantry-source/models/tank-animated-3.glb';
const expected='d46acaeb563f401bfb389bd7708342f97d0cd62f9b2c6dc88f8537be8c85ed80';
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),expected,'tank source hash');
const models=await modelsApi.load();
for(const key of ['tank','tankHull','tankTurret','tankBarrel']) {
  assert.ok(models[key] instanceof Float32Array && models[key].length>0,`${key} payload`);
  assert.equal(models[key].length%9,0,`${key} interleaved stride`);
}
const info=modelsApi.info;
assert.deepEqual(info.tankHull.pivot,[0,1.62,1.19]);
assert.deepEqual(info.tankHull.muzzleLocal,[0,1.65,4.33]);
assert.ok(info.tankHull.triangles>5000 && info.tankTurret.triangles>1000,'authored detail retained');
const bounds=(raw)=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],raw[i+j]);hi[j]=Math.max(hi[j],raw[i+j]);}return hi.map((v,j)=>v-lo[j]);};
const hb=bounds(models.tankHull),tb=bounds(models.tankTurret),bb=bounds(models.tankBarrel);
assert.ok(hb[0]>4&&hb[2]>6&&hb[1]>1.6,'hull scale');
assert.ok(tb[1]>.6&&bb[2]>3,'turret and barrel scale');
assert.ok(bb[2] < 4.0,'barrel bounds are metres, not the old 1.915m claim');
console.log(JSON.stringify({source,triangles:Object.fromEntries(['tank','tankHull','tankTurret','tankBarrel'].map(k=>[k,models[k].length/27])),bounds:{hull:hb,turret:tb,barrel:bb},pivot:info.tankHull.pivot,muzzleLocal:info.tankHull.muzzleLocal},null,2));
