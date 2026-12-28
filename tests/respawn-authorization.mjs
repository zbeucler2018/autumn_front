import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync('dist/game.js','utf8');
const spawn=src.slice(src.indexOf('function spawnSoldier('),src.indexOf('function setupMatch('));
const c=vm.createContext({Math,AFGame:null,AFMap:{spawns:[{x:0,z:0},{x:100,z:0}]},equip(e,w){e.weapon=w},safeSpawn:(x,z)=>[x,2,z],AFPhysics:{setEnabled(id,v){c.calls.push(['enabled',id,v])},setPosition(id,p){c.calls.push(['position',id,p])},setCrouch(){}},calls:[]});
vm.runInContext(readFileSync('dist/equipment.js','utf8'),c);vm.runInContext(readFileSync('dist/economy.js','utf8'),c);vm.runInContext(spawn,c);
function state(tickets=1,mode='play',gameMode='conquest'){c.calls=[];c.AFGame={mode,gameMode,time:20,elapsed:20,objectives:[],entities:[],loadout:'rifle'};c.AFEconomy.init(c.AFGame,tickets);return c.AFGame;}
const actor=(id,player=false,extra={})=>({id,index:player?0:2,team:0,player,alive:false,hasSpawned:true,deadAt:10,health:0,x:9,y:3,z:4,...extra});
for(const playerFirst of [true,false]){const G=state(),first=actor('first',playerFirst),second=actor('second',!playerFirst);assert.equal(c.spawnSoldier(first),first);const before=JSON.stringify(second),calls=c.calls.length;assert.equal(c.spawnSoldier(second),false,'second reinforcement rejected');assert.equal(JSON.stringify(second),before,'rejection must not mutate actor');assert.equal(c.calls.length,calls,'rejection must not touch collider');assert.equal(G.respawns,1);assert.equal(G.tickets[0],0);}
for(const tickets of [0,.5])for(const player of [false,true]){state(tickets);const e=actor('zero',player),before=JSON.stringify(e);assert.equal(c.spawnSoldier(e),false);assert.equal(JSON.stringify(e),before);assert.equal(c.calls.length,0);}
{const G=state(3),e=actor('repeat');c.spawnSoldier(e);e.alive=false;const before=JSON.stringify(e),calls=c.calls.length;assert.equal(c.spawnSoldier(e),false);assert.equal(JSON.stringify(e),before);assert.equal(c.calls.length,calls);assert.equal(G.respawns,1);assert.equal(G.tickets[0],2);}
for(const mode of ['play','deployment']){const G=state(0,mode);for(const e of [actor('initial',false,{hasSpawned:false}),actor('spectator',true,{spectating:true})])assert.equal(c.spawnSoldier(e),e);assert.equal(G.respawns,0);}
{const G=state(0,'play','sandbox'),e=actor('sandbox');assert.equal(c.spawnSoldier(e),e);assert.equal(G.respawns,0);}
{state(3,'ended');const e=actor('ended');assert.equal(c.spawnSoldier(e),false);assert.equal(c.calls.length,0);}
console.log('PASS atomic player/bot reinforcement authorization, zero/fractional tickets, token replay, initial/sandbox/spectator and end states');

for(const team of [0,1])for(const [i,classId] of ['assault','engineer','support','recon'].entries()){state(10);const e=actor('class-'+team+'-'+i,false,{team,index:i*2+team,hasSpawned:false});c.spawnSoldier(e);assert.equal(e.classId,classId);assert.equal(e.weapon,c.AFEquipment.classes[classId].primary);e.alive=false;e.deadAt=30;c.spawnSoldier(e);assert.equal(e.classId,classId);assert.equal(e.weapon,c.AFEquipment.classes[classId].primary);}
{const G=state();G.loadout='pistol';G.classId='recon';const e=actor('custom',true,{hasSpawned:false});c.spawnSoldier(e);assert.equal(e.classId,'recon');assert.equal(e.weapon,'pistol');}
console.log('PASS production spawn class primary for both factions and respawns; player selection retained');

for(const reason of ['duration','opponent-depleted']){const G=state(3);if(reason==='duration'){G.matchDuration=720;G.elapsed=720;}else G.tickets[1]=0;const e=actor('finished');assert.equal(c.spawnSoldier(e),false,reason);assert.equal(e.alive,false);assert.equal(c.calls.length,0);assert.equal(G.respawns,0);}
console.log('PASS pre-end-frame duration and opponent ticket depletion authorization');
