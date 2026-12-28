import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const failures=[];let passes=0;
function check(name,fn){try{fn();passes++;console.log('PASS',name)}catch(e){failures.push(name);console.error('FAIL',name,e.message)}}
const c=vm.createContext({console,Math,AFPhysics:{setEnabled(){}},notice(){},fx:{baseImpact(){}},AFGame:{time:10,entities:[],vehicles:[],corpses:[],kills:0,score:0,vehicle:null},sound:{}});
vm.runInContext(readFileSync('dist/weapons.js','utf8'),c);
const soldier=(id,team,extra={})=>({id,team,type:'soldier',alive:true,health:100,spawnProtection:0,x:0,y:1,z:0,...extra});
for(const kind of ['environment','self','friendly'])check(`${kind} death grants no player credit`,()=>{const p=soldier('p',0,{player:true});c.AFGame.player=p;c.AFGame.kills=0;c.AFGame.score=0;const victim=kind==='self'?p:soldier('v',0);c.damageEntity(victim,1000,kind==='environment'?null:p);assert.equal(c.AFGame.kills,0);assert.equal(c.AFGame.score,0);assert.equal(p.kills||0,0)});
check('enemy kill grants one personal and team credit',()=>{const p=soldier('p',0,{player:true});c.AFGame.kills=0;c.AFGame.score=0;c.damageEntity(soldier('enemy',1),1000,p);assert.equal(c.AFGame.kills,1);assert.equal(c.AFGame.score,100);assert.equal(p.kills,1)});
check('shell credit belongs to launch crew after handover',()=>{const p=soldier('p',0,{player:true}),other=soldier('other',1),v={id:'tank',type:'tank',team:0,occupant:p,x:0,y:1,z:0};c.AFGame.kills=0;c.AFGame.score=0;assert.equal(typeof c.combatSource,'function');const shot=c.combatSource(v);v.occupant=other;v.team=1;c.AFGame.vehicle=null;c.damageEntity(soldier('enemy',1),1000,shot);assert.equal(c.AFGame.kills,1);assert.equal(p.kills,1);assert.equal(other.kills||0,0)});
const a=vm.createContext({console,Math,unit:v=>v,AFPhysics:{raycast:()=>null}});
vm.runInContext(readFileSync('dist/awareness.js','utf8'),a);
const bot=soldier('b',0,{heading:0}),enemy=soldier('e',1,{z:60}),G={time:0,entities:[bot,enemy],objectives:[]};
check('unidentified silhouette is not precise shared intelligence',()=>{a.AFAwareness.stepBot(bot,G);assert.equal(bot.awareness.focus,null)});
check('adaptive resolution changes recognition floor',()=>{assert.equal(a.AFAwareness.exposure(bot,enemy,{time:0,renderHeight:340}).eligible,true);assert.equal(a.AFAwareness.exposure(bot,enemy,{time:0,renderHeight:240}).eligible,false)});
check('lost target memory is a value snapshot without live entity',()=>{for(let i=1;i<=8;i++){G.time=i*.3;a.AFAwareness.stepBot(bot,G)}enemy.z=-50;G.time+=.3;a.AFAwareness.stepBot(bot,G);assert.equal(bot.awareness.focus.z,60);assert.equal(bot.awareness.focus.entity,undefined);enemy.z=-100;assert.equal(bot.awareness.focus.z,60)});
console.log(JSON.stringify({passes,failures}));if(failures.length)process.exitCode=1;
