// A parked crew should not reverse merely because another solid is ahead.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8793');await page.waitForFunction(()=>globalThis.AFGame?.ready,null,{timeout:90000});
 const result=await page.evaluate(()=>{
  AFGame.gameMode='conquest';setupMatch(32);openDeployment(true);AFGame.mode='paused';
  const G=AFGame,v=G.vehicles.find(v=>v.team===0&&v.type==='jeep');
  const x=-280,z=62,pose=groundVehiclePose('jeep',x,z,0);
  AFPhysics.setPosition(v.id,[x,pose.y+v.half[1],z],{x:0,y:0,z:0,w:1});
  Object.assign(v,{x,y:pose.y,z,heading:0,pitch:0,roll:0,speed:0});
  AFPhysics.createStaticBox('qa-parked-wall',[x,ground(x,z+4)+1.5,z+4],[3,1.5,.3],0,{type:'wall'});
  const goal={id:'qa-hold',x,z:80,owner:0};Object.assign(v.ai,{goal,path:[goal],waypoint:0,repath:Infinity,probeAt:0,reverse:0});
  for(let i=0;i<180;i++)simStep(1/60);
  const holding={x:v.x,z:v.z,distance:Math.hypot(v.x-x,v.z-z),recovery:v.ai.recoveryCount||0,blocked:v.ai.lastBlockedKind,throttle:v.throttle};
  const advance={id:'qa-advance',x,z:120,owner:-1};Object.assign(v.ai,{goal:advance,path:[advance],waypoint:0,repath:Infinity});
  for(let i=0;i<240;i++)simStep(1/60);
  return {holding,moving:{recovery:v.ai.recoveryCount||0,blocked:v.ai.lastBlockedKind,alive:v.alive,x:v.x,z:v.z}};
 });
 await mkdir('artifacts/conquest-cycle',{recursive:true});await writeFile('artifacts/conquest-cycle/vehicle-hold.json',JSON.stringify({result,errors},null,2));
 assert.equal(errors.length,0);assert.equal(result.holding.blocked,'obstacle');
 assert.equal(result.holding.recovery,0,'a crew holding an objective must not enter escape mode');
 assert(result.holding.distance<.7,'parked chassis must remain near its holding position');
 assert(result.moving.recovery>0,'a crew trying to advance must retain obstacle recovery');
 assert(result.moving.alive);console.log(JSON.stringify({pass:true,...result}));
}finally{await browser.close();}
