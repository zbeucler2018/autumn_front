import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile,mkdir} from 'node:fs/promises';

const context={console,globalThis:null,AFNavigation:{nearest:p=>({x:p.x,y:6.25,z:p.z})},ground:()=>6.25};context.globalThis=context;
vm.runInNewContext(await readFile(new URL('../dist/squads.js',import.meta.url),'utf8'),context,{filename:'dist/squads.js'});
vm.runInNewContext(await readFile(new URL('../dist/awareness.js',import.meta.url),'utf8'),context,{filename:'dist/awareness.js'});
const G={time:0,entities:[],objectives:[
 {id:'west',owner:0,x:-280,y:6.25,z:80,radius:42},
 {id:'middle',owner:0,x:0,y:6.25,z:0,radius:42},
 {id:'east',owner:0,x:280,y:6.25,z:-80,radius:42}
]};
for(let i=0;i<64;i++)G.entities.push({id:`s${i}`,type:'soldier',team:i<32?0:1,alive:true,x:i<32?-280:280,y:.935,z:i<32?80:-80,health:100});
context.AFSquads.init(G);
for(let t=1;t<=8;t++){G.time=t;context.AFSquads.update(G,1);}
const plans=Object.values(G.squadPlans).filter(p=>p.team===0);
assert.equal(plans.filter(p=>p.guard).length,3,'each owned sector gets one guard while remaining squads stay mobile');
assert(plans.filter(p=>!p.guard).every(p=>['middle','east','west'].includes(p.objective?.id)));
const baselineGuards=plans.filter(p=>p.guard).map(p=>p.id).join(',');
for(const e of G.entities)if(e.team===1)e.x=-280,e.z=80;
G.time=20;context.AFSquads.update(G,1);
assert.equal(plans.filter(p=>p.guard).map(p=>p.id).join(','),baselineGuards,'unseen enemy movement cannot retarget strategic guards');
G.objectives[0].contested=true;G.time=22;context.AFSquads.update(G,1);
assert.equal(plans.find(p=>p.guard)?.objective?.id,'west','explicit contest state may prioritize a guard sector');

G.objectives[0].contested=false;
for(const p of Object.values(G.squadPlans))p.contact=null;
G.time=24;const hostile=Object.values(G.squadPlans).find(p=>p.team===1);hostile.contact={x:-280,y:6.25,z:80,time:24};context.AFSquads.update(G,1);
assert.equal(plans.find(p=>p.guard)?.objective?.id,'east','enemy radio contacts cannot inform friendly strategic orders');
G.time=26;plans.at(-1).contact={x:-280,y:6.25,z:80,time:26};context.AFSquads.update(G,1);
assert.equal(plans.find(p=>p.guard)?.objective?.id,'west','friendly observed contact can reinforce the threatened sector');

const copied=context.AFAwareness.snapshotContact({x:4,y:2,z:9,time:3,targetId:'enemy',identified:true,visible:true,confidence:.8});
assert.deepEqual(JSON.parse(JSON.stringify(copied)),{x:4,y:2,z:9,time:3,targetId:'enemy',identified:true,approximate:false,visible:true,confidence:.8});
const approximate=context.AFAwareness.snapshotContact({x:4,z:9,time:3,targetId:'enemy',identified:false,approximate:true});
assert.equal(approximate.targetId,undefined,'approximate sound contacts never publish an identity');
const scout=plans[0].members[0];
context.AFSquads.shareContact(scout,G,{x:4,y:2,z:9,time:4,targetId:'enemy',identified:false,approximate:true});
assert.equal(G.squadPlans[scout.squadId].contact.targetId,undefined,'squad board strips identity from approximate reports');

await mkdir('artifacts/overnight',{recursive:true});
await writeFile('artifacts/overnight/conquest-ai.json',JSON.stringify({pass:true,guards:plans.filter(p=>p.guard).map(p=>p.id),mobile:plans.filter(p=>!p.guard).map(p=>({id:p.id,objective:p.objective?.id})),copied,approximate},null,2));
console.log(JSON.stringify({pass:true,guards:plans.filter(p=>p.guard).map(p=>p.id),mobile:plans.filter(p=>!p.guard).length}));
