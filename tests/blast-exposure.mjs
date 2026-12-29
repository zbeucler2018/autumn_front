// Production splash damage and perception, backed by actual Rapier queries.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import R from '@dimforge/rapier3d-compat';
await import('../dist/physics.js');
const P=globalThis.AFPhysics,add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),unit=a=>{let n=Math.hypot(...a)||1;return a.map(x=>x/n)};
const c=vm.createContext({console,Math,AFPhysics:P,add,unit,AFGame:{time:10,entities:[],vehicles:[]}});
for(const name of ['awareness','weapons'])vm.runInContext(readFileSync(`dist/${name}.js`,'utf8'),c);
// Accumulate without disabling capsules, so order cannot hide occlusion bugs.
c.damageEntity=(e,n)=>{e.damage=(e.damage||0)+n};
const make=(id,x,z)=>({id,x,y:.94,z,type:'soldier',alive:true,team:1});
async function run({debris=false,wall=0}={}){
 await P.init({RAPIER:R,map:{obstacles:wall?[{x:2,z:0,w:.3,d:12,h:wall}]:[]}});
 const a=[make('near',3,0),make('behindSoldier',5,0),make('side',3,2),make('outside',12,0)];
 for(const e of a)P.createCharacter(e.id,[e.x,e.y,e.z],e);
 if(debris)P.createDynamicDebris('fragments',[0,1,0],[.6,1,.6],{},{});
 P.step();c.AFGame.entities=a;c.blastDamage([0,.2,0],8,380,{id:'tank',team:0});
 return a.map(e=>({id:e.id,damage:e.damage||0,suppressed:e.suppressedUntil>c.AFGame.time,approximate:e.dangerContact?.approximate===true}));
}
const bare=await run(),debris=await run({debris:true}),wall=await run({wall:4}),lowCover=await run({wall:.65});
assert(bare[1].damage>50,'A soldier must not shield the entire group from splash');
assert(debris.slice(0,3).every(e=>e.damage>50),'Fresh visual rubble must not swallow the explosion');
assert.equal(bare[3].damage,0,'Radius is finite');
assert(wall.slice(0,3).every(e=>e.damage===0),'Solid wall must protect targets');
assert(lowCover[0].damage>0&&lowCover[0].damage<bare[0].damage,'Partial cover reduces exposure');
assert(bare.slice(0,3).every(e=>e.suppressed&&e.approximate),'Nearby explosions cause approximate threat reactions');
// A near miss ends at its collision point and cannot suppress through a wall.
await P.init({RAPIER:R,map:{obstacles:[{x:2,z:0,w:.3,d:12,h:4}]}});
let e=make('listener',2.7,0);c.AFGame.entities=[e];P.createCharacter(e.id,[e.x,e.y,e.z],e);P.step();
c.AFAwareness.recordNearMiss([0,1.2,-2],[1.7,1.2,0],{id:'shooter',team:0},c.AFGame);
assert(!e.suppressedUntil,'Solid wall shields a nearby listener from the passing bullet');
P.remove('listener');e=make('exposed',1,1);c.AFGame.entities=[e];P.createCharacter(e.id,[e.x,e.y,e.z],e);P.step();
c.AFAwareness.recordNearMiss([0,1.2,-2],[1.7,1.2,0],{id:'shooter',team:0},c.AFGame);
assert(e.suppressedUntil>10);assert(e.dangerContact.approximate);assert.equal(e.dangerContact.entity,undefined);
const dead=make('casualty',1,2);dead.alive=false;c.AFGame.entities=[e,dead];e.suppressedUntil=0;c.AFAwareness.recordCasualty(dead,c.AFGame);assert(e.suppressedUntil>10);
console.log(JSON.stringify({pass:true,bare,debris,wall,lowCover,nearMissAndCasualty:true}));
