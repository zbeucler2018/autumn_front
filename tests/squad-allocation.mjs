// Deterministic squad-planning contract test. It exercises the production
// AFSquads module with a flat navigation projection fixture; real navigation,
// combat, and capture traversal are covered by squad-interior.mjs.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile} from 'node:fs/promises';

const source=await readFile(new URL('../dist/squads.js',import.meta.url),'utf8');
const context={console,globalThis:null,AFNavigation:{nearest:p=>({x:p.x,y:6.25,z:p.z})},ground:()=>6.25};
context.globalThis=context;
vm.runInNewContext(source,context,{filename:'dist/squads.js'});

const G={time:0,entities:[],objectives:[
 {id:'orchard',owner:0,x:-280,y:6.25,z:80},
 {id:'crossroads',owner:-1,x:0,y:6.25,z:0},
 {id:'harbour',owner:1,x:280,y:6.25,z:-80}
]};
for(let i=0;i<64;i++)G.entities.push({id:`s${i}`,type:'soldier',team:i<32?0:1,alive:true,x:i<32?-280:280,y:.935,z:i<32?80:-80,health:100});
context.AFSquads.init(G);
const plans=()=>Object.values(G.squadPlans).filter(p=>p.team===0).sort((a,b)=>a.slot-b.slot);
const advanceTo=t=>{for(let n=Math.ceil(G.time)+1;n<=t;n++){G.time=n;context.AFSquads.update(G,1);}};
advanceTo(8);

const initial=plans().map(p=>({id:p.id,objective:p.objective?.id,guard:p.guard,order:p.order,approach:p.approach&&{x:p.approach.x,y:p.approach.y,z:p.approach.z,nextY:p.approach.next?.y??null},pointY:p.members[0].squadPoint?.y??null}));
assert.deepEqual(initial.filter(p=>p.guard).map(p=>p.id),['0-0'],'one owned objective gets one guard squad');
const initialFlank=G.squadPlans['0-2'];
assert.equal(initialFlank.objective.id,'crossroads','non-guard squad advances to neutral objective');
assert.equal(initialFlank.approach.y,6.25,'first staging point keeps navigation floor y');
assert.equal(initialFlank.approach.next.y,6.25,'second staging point keeps navigation floor y');
assert.equal(initialFlank.members[0].squadPoint.y,6.25,'published squad point keeps floor y');

G.objectives.find(o=>o.id==='crossroads').owner=0;
advanceTo(20);
const twoOwned=plans().map(p=>({id:p.id,objective:p.objective?.id,guard:p.guard}));
assert.deepEqual(twoOwned.filter(p=>p.guard).map(p=>p.id),['0-0','0-1'],'each of two owned objectives gets one guard');
assert.deepEqual(new Set(twoOwned.filter(p=>p.guard).map(p=>p.objective)),new Set(['orchard','crossroads']),'guards cover each owned objective');

G.objectives.find(o=>o.id==='crossroads').owner=1;
advanceTo(32);
const retargeted=plans().map(p=>({id:p.id,objective:p.objective?.id,guard:p.guard}));
assert.deepEqual(retargeted.filter(p=>p.guard).map(p=>p.id),['0-0'],'ownership change releases the former guard squad');
const attacking=new Set(retargeted.filter(p=>!p.guard).map(p=>p.objective));
assert(attacking.has('crossroads')&&attacking.has('harbour'),'attackers redistribute across both enemy objectives');

const flank=G.squadPlans['0-2'];
G.player=flank.members[0];
assert(flank.approach,'flank plan has a staged approach before manual hold');
const holdPoint={x:12,y:9.75,z:14};
const held=context.AFSquads.order(G,0,'hold',holdPoint);
assert.equal(held,flank,'player order addresses the player squad');
assert.equal(flank.manualUntil,Infinity,'manual hold persists');
assert.equal(flank.approach,null,'manual hold clears autonomous approach');
assert.equal(flank.members[0].squadApproach,null,'members clear stale autonomous approach');
assert.equal(flank.members[0].squadPoint.x,holdPoint.x,'manual hold publishes requested x');
assert.equal(flank.members[0].squadPoint.y,holdPoint.y,'manual hold publishes requested floor y');
assert.equal(flank.members[0].squadPoint.z,holdPoint.z,'manual hold publishes requested z');
advanceTo(45);
assert.equal(flank.order,'hold','manual hold survives subsequent squad updates');
assert.equal(flank.members[0].squadPoint.x,holdPoint.x,'manual hold x remains stable');
assert.equal(flank.members[0].squadPoint.y,holdPoint.y,'manual hold floor y remains stable');
assert.equal(flank.members[0].squadPoint.z,holdPoint.z,'manual hold z remains stable');

// Vehicle occupants remain in their squad for deployment, but must not steer
// the ground squad's objective from a stale vehicle position.
for(const o of G.objectives)o.owner=1;
flank.members[0].vehicle={alive:true};flank.members[0].x=9999;flank.members[1].x=280;
flank.manualUntil=-Infinity;flank.point=null;flank.objective=null;flank.objectiveSignature='';flank.nextDecision=0;
advanceTo(52);
assert.equal(flank.objective.id,'harbour','ground member position drives a squad plan when its leader is mounted');

const report={pass:true,initial,twoOwned,retargeted,manual:{order:flank.order,manualUntil:flank.manualUntil,point:flank.members[0].squadPoint}};
await writeFile('artifacts/combined-arms/squad-allocation.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
