// Golden trajectories from approved c0fe228, with deterministic input sequences.
// Collision response is additionally covered by real Rapier/browser tests.
import assert from 'node:assert/strict';import vm from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
const generate=process.argv.includes('--record-approved');
const source=generate?execFileSync('git',['show','c0fe228:dist/vehicles.js'],{encoding:'utf8'}):readFileSync('dist/vehicles.js','utf8');
const math=readFileSync('dist/render.js','utf8').split('const shaderHead=')[0];
const scenarios=['level','keyboard-bank-climb','controller-bank','mouse-pitch','afterburner','stall','terrain-crash'];
function run(name){const keys=new Set(),input={mx:0,my:0,pad:{x:0,y:0,lookX:0,lookY:0},touch:{x:0,y:0},down:k=>keys.has(k)};
 const c=vm.createContext({Math,AFGame:{},AFInput:input,ground:()=>0,notice(){},AFPhysics:{setPosition(){},sweepSphere:()=>null},damageEntity:e=>{e.alive=false;e.health=0}});vm.runInContext(math+'\n'+source,c);
 const v={id:'jet',type:'jet',alive:true,health:330,x:0,y:name==='terrain-crash'?30:800,z:0,heading:.3,pitch:name==='terrain-crash'?-1.2:0,roll:0,speed:name==='stall'?35:150,throttle:.78};
 const samples=[];
 for(let i=0;i<600&&v.alive;i++){
  keys.clear();input.pad={x:0,y:0,lookX:0,lookY:0};
  if(name==='keyboard-bank-climb'){if(i<240)keys.add('KeyD');if(i>=120&&i<240)keys.add('KeyW');}
  if(name==='controller-bank'){input.pad.x=i<180?-.65:0;input.pad.y=i>=60&&i<120?.3:0;input.pad.lookX=.1;}
  if(name==='mouse-pitch'&&i%60===0){input.mx=5;input.my=-3;}
  if(name==='afterburner')keys.add('ShiftLeft');
  c.flyVehicle(v,1/60);
  if(i%60===59||!v.alive)samples.push(Object.fromEntries(['x','y','z','heading','pitch','roll','speed','throttle','alive'].map(k=>[k,v[k]])));
 }return samples;
}
const results=Object.fromEntries(scenarios.map(n=>[n,run(n)]));
if(generate){writeFileSync('tests/fixtures/flight-v03.json',JSON.stringify({source:'c0fe228',method:'Approved flyVehicle; flat terrain, null sweep query; unmodified fixed-step equations.',results},null,2));console.log('Recorded approved flight reference');}
else{const expected=JSON.parse(readFileSync('tests/fixtures/flight-v03.json','utf8')).results;for(const n of scenarios){assert.equal(results[n].length,expected[n].length,n);results[n].forEach((row,i)=>{for(const[k,v]of Object.entries(row)){if(typeof v==='number')assert(Math.abs(v-expected[n][i][k])<1e-8,`${n} ${i} ${k}`);else assert.equal(v,expected[n][i][k]);}});}console.log('PASS seven approved flight trajectories, including controls, boost, stall and ground crash');}
