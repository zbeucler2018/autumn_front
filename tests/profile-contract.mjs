import assert from 'node:assert/strict';
import vm from 'node:vm';import {readFileSync} from 'node:fs';
let now=0;const c=vm.createContext({AFGame:{mode:'play'},performance:{now:()=>++now},updateAI(x){return x*2},AFPhysics:{step(){throw Error('fixture')}},console});
vm.runInContext(readFileSync('dist/profile.js','utf8'),c);
for(let i=0;i<4000;i++)assert.equal(c.updateAI(3),6);
assert.throws(()=>c.AFPhysics.step(),/fixture/);
const r=c.AFProfile.report();assert.equal(r.updateAI.count,4000);assert.equal(r.updateAI.sampled,3600);assert.equal(r.updateAI.total,4000);assert.equal(r['AFPhysics.step'].count,1);
c.AFGame.mode='paused';c.updateAI(2);assert.equal(c.AFProfile.report().updateAI.count,4000);c.AFProfile.reset();assert.equal(Object.keys(c.AFProfile.report()).length,0);console.log('PASS bounded CPU profiling and original behavior');
