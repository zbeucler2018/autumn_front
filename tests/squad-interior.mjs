// Production-path interior squad-order test. Each bot starts once at the lower
// stair landing, receives a real player squad order, and then traverses the
// live AFNavigation/Rapier route upstairs and back down. No goal, path, or
// actor position is changed after a traversal begins.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

await mkdir('artifacts/combined-arms',{recursive:true});
const browser=await chromium.launch({headless:process.env.QA_HEADLESS==='1',args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
let result;
try {
 await page.goto(process.env.AUTUMN_FRONT_URL||(process.env.AF_URL||'http://127.0.0.1:8787'));
 await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 result=await page.evaluate(()=>{
  const G=AFGame,dt=1/60,frames=1200;
  const disableOpposition=(player,bot)=>{
   for(const e of G.entities)if(e!==player&&e!==bot&&e.team!==player.team){e.alive=false;e.deadAt=G.time+1e9;AFPhysics.setEnabled(e.id,false);}
   for(const v of G.vehicles){v.alive=false;v.deadAt=G.time+1e9;v.occupant=null;AFPhysics.setEnabled(v.id,false);}
  };
  const place=(e,p,b,interior)=>{
   const q=[p[0],(interior?b.baseY:ground(p[0],p[2]))+.935,p[2]];
   Object.assign(e,{x:q[0],y:q[1],z:q[2],vx:0,vz:0,vy:0,heading:b.heading,goal:null,goalAt:0,path:[],pathAt:0,target:null,contact:null,awareness:null});
   AFPhysics.setPosition(e.id,q);AFPhysics.setEnabled(e.id,true);return q;
  };
  const step=(bot,log)=>{
   let maxStep=0,travel=0,previous={x:bot.x,y:bot.y,z:bot.z},maxY=bot.y,minY=bot.y;
   for(let i=0;i<frames;i++){
    G.time+=dt;G.elapsed+=dt;G.pendingShots=[];AFBuildings.update(dt,G);updateAI(dt);AFPhysics.step(dt);
    const dx=bot.x-previous.x,dy=bot.y-previous.y,dz=bot.z-previous.z;
    maxStep=Math.max(maxStep,Math.hypot(dx,dy,dz));travel+=Math.hypot(dx,dz);previous={x:bot.x,y:bot.y,z:bot.z};maxY=Math.max(maxY,bot.y);minY=Math.min(minY,bot.y);
    if(i%120===0)log.samples.push({time:G.time,x:bot.x,y:bot.y,z:bot.z,goalY:bot.goal?.y??null,waypoint:bot.waypoint,pathLength:bot.path?.length||0});
   }
   return {x:bot.x,y:bot.y,z:bot.z,goalY:bot.goal?.y??null,pointY:bot.squadPoint?.y??null,waypoint:bot.waypoint,pathLength:bot.path?.length||0,maxY,minY,maxStep,travel};
  };
  const cases=[];
  for(const id of ['inn','farmhouse']){
   G.gameMode='conquest';AFDebug.setupMatch(4);AFDebug.deploy();G.mode='paused';document.exitPointerLock?.();document.querySelector('#pausePanel').hidden=true;
   const b=AFBuildings.buildings.find(x=>x.id===id),player=G.player,bot=G.entities.find(e=>!e.player&&e.team===player.team);
   if(!b||!bot)throw Error(`Missing interior fixture ${id}`);
   bot.vehicle=null;bot.vehicleAssignment=null;bot.type='soldier';disableOpposition(player,bot);
   const entry=AFBuildings.point(b,[b.w/2-1.45,0,-3.5]),upper=AFBuildings.point(b,[0,3.2,3]);
   const start=place(bot,entry,b,true);place(player,AFBuildings.point(b,[0,0,-b.d/2-7]),b,false);
   const lower={x:entry[0],y:b.baseY,z:entry[2]},top={x:upper[0],y:upper[1],z:upper[2]};
   const ascentPlan=AFSquads.order(G,player.team,'hold',top);if(!ascentPlan)throw Error(`No squad plan for ${id} ascent`);
   const ascent={samples:[],initial:{x:bot.x,y:bot.y,z:bot.z},plannedRoute:AFNavigation.findPath({x:bot.x,y:bot.y-.935,z:bot.z},top)};
   ascent.result=step(bot,ascent);
   const descentPlan=AFSquads.order(G,player.team,'hold',lower);if(!descentPlan)throw Error(`No squad plan for ${id} descent`);
   const descent={samples:[],initial:{x:bot.x,y:bot.y,z:bot.z},plannedRoute:AFNavigation.findPath({x:bot.x,y:bot.y-.935,z:bot.z},lower)};
   descent.result=step(bot,descent);
   cases.push({building:id,center:{x:b.x,z:b.z,baseY:b.baseY,w:b.w,d:b.d},entry:start,lower,upperFloor:{x:top.x,floorY:top.y,centerY:top.y+.935,z:top.z},ascent,descent,manualUntil:{up:ascentPlan.manualUntil,down:descentPlan.manualUntil}});
  }
  return {cases,errors:[]};
 });
 result.errors=errors;result.pass=false;
 await writeFile('artifacts/combined-arms/squad-interior.json',JSON.stringify(result,null,2));
 for(const c of result.cases){
  const up=c.ascent.result,down=c.descent.result,top=c.upperFloor,lower=c.lower;
  assert(c.ascent.plannedRoute.length>1,`${c.building} ascent route exists`);
  assert(c.descent.plannedRoute.length>1,`${c.building} descent route exists`);
  assert(up.pathLength>0,`${c.building} ascent bot path exists`);
  assert(down.pathLength>0,`${c.building} descent bot path exists`);
  assert(up.maxY>c.ascent.initial.y+1.2,`${c.building} bot should physically climb`);
  assert(Math.abs(up.y-top.centerY)<.7,`${c.building} bot should finish upstairs`);
  assert(Math.hypot(up.x-top.x,up.z-top.z)<4,`${c.building} bot should reach upstairs hold`);
  assert(down.minY<up.y-1.2,`${c.building} bot should physically descend`);
  assert(Math.abs(down.y-(lower.y+.935))<.7,`${c.building} bot should finish downstairs`);
  assert(Math.hypot(down.x-lower.x,down.z-lower.z)<4,`${c.building} bot should return to lower landing`);
  assert(up.maxStep<.5&&down.maxStep<.5,`${c.building} movement must not teleport`);
  assert(Math.abs(c.ascent.result.pointY-top.floorY)<.001&&Math.abs(c.descent.result.pointY-lower.y)<.001,`${c.building} squad order must preserve floor y`);
 }
 result.pass=true;await writeFile('artifacts/combined-arms/squad-interior.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result,null,2));
 // This accelerated physics test does not claim rendered traversal evidence.
} finally { await browser.close(); }
