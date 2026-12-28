// Focused tactical contracts: squad reports are snapshots and fresh reports
// must reach every member without exposing a live hostile entity reference.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../dist/squads.js',import.meta.url),'utf8');
const context={console,globalThis:null,AFNavigation:{nearest:p=>p},ground:()=>0};
context.globalThis=context;vm.runInNewContext(source,context,{filename:'dist/squads.js'});
const lead={id:'a',type:'soldier',team:0,alive:true,x:0,y:.935,z:0};
const wing={id:'b',type:'soldier',team:0,alive:true,x:2,y:.935,z:0};
const hostile={id:'enemy-live',type:'soldier',team:1,alive:true,x:50,y:.935,z:0};
const G={time:10,entities:[lead,wing,hostile],objectives:[{id:'o',owner:-1,x:0,y:0,z:0}]};
context.AFSquads.init(G);
const plan=G.squadPlans['0-0'];
plan.contact={x:41,y:.935,z:3,time:10,identified:false,visible:false};
wing.awareness={focus:{x:20,y:.935,z:1,time:4,identified:true}};
const shared=context.AFSquads.contactFor(wing,G);
assert.equal(shared.x,41,'newer squad snapshot wins over stale local memory');
assert.equal(shared.targetId,undefined,'approximate squad snapshot has no target identity');
assert.notEqual(shared,hostile,'contact is not a live hostile entity');
hostile.x=900;
assert.equal(shared.x,41,'published contact remains stable when hostile moves');
console.log(JSON.stringify({pass:true,contact:shared,hostileAfterMove:hostile.x}));
