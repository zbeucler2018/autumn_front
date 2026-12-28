// Read-only simulation instrumentation; no AI/physics parameter changes or performance claims.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn,execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
const server=process.env.AF_URL?null:spawn('python3',['-m','http.server','8795','--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const url=process.env.AF_URL||'http://127.0.0.1:8795',out=process.env.QA_REPORT||'artifacts/conquest-cycle/route-diagnostics.json';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl']});const errors=[];
try{
 const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>globalThis.AFGame?.ready,null,{timeout:90000});await page.addScriptTag({path:'tests/helpers/conquest-probe.js'});
 await page.evaluate(()=>{
  AFMatchProbe.setup({seed:202,swapped:true});AFGame.mode='paused';globalThis.routeQA={moves:[],last:{}};
  const original=AFPhysics.moveCharacter.bind(AFPhysics);
  AFPhysics.moveCharacter=function(id,delta,dt){
   const a=this.actors.get(id),e=a?.entity,p=a?.collider.translation();
   const inspect=e&&!e.player&&!e.vehicle&&Math.hypot(e.x+212.5,e.z+22.7)<12&&AFGame.time-(routeQA.last[id]??-10)>=2;
   let info;
   if(inspect){
    routeQA.last[id]=AFGame.time;const map=new Map([...this.actors].map(([id,a])=>[a.collider.handle,{id,kind:a.kind}]));
    const nearby=[];this.world.colliders.forEach(c=>{const q=c.translation();if(c.handle!==a.collider.handle&&Math.hypot(q.x-p.x,q.z-p.z)<8)nearby.push({...(map.get(c.handle)||{}),handle:c.handle,p:q,shape:c.shape.type,halfExtents:c.shape.halfExtents,enabled:c.isEnabled()});});
    const tag=c=>{const q=c.translation(),i=AFMap.obstacles.findIndex(o=>Math.hypot(o.x-q.x,o.z-q.z)<.001);return map.get(c.handle)||{id:i>=0?'obstacle-'+i:undefined,kind:i>=0?AFMap.obstacles[i].kind:undefined,obstacle:i>=0?AFMap.obstacles[i]:undefined,handle:c.handle,shape:c.shape.type,p:q};};
    const intersections=[];this.world.intersectionsWithShape(p,{x:0,y:0,z:0,w:1},new this.RAPIER.Ball(1.4),c=>{if(c.handle!==a.collider.handle)intersections.push(tag(c));return true;});
    const hit=this.world.castShape(p,{x:0,y:0,z:0,w:1},{x:delta[0],y:delta[1],z:delta[2]},a.collider.shape,0,1,true,undefined,undefined,a.collider);
    const ray=this.raycast([p.x,p.y+5,p.z],[0,-1,0],15,id);
    const grad={x:(ground(p.x+.2,p.z)-ground(p.x-.2,p.z))/.4,z:(ground(p.x,p.z+.2)-ground(p.x,p.z-.2))/.4};
    info={time:AFGame.time,id,p,delta:delta.slice(),dt,ground:ground(p.x,p.z),grad,nearby,intersections,cast:hit?{...tag(hit.collider),toi:hit.time_of_impact,normal:hit.normal1}:null,down:ray?{id:ray.id,kind:ray.kind,point:ray.point,normal:ray.normal}:null,goal:e.goal,path:e.path,waypoint:e.waypoint,pathTarget:e.pathTarget,pathAt:e.pathAt,stuck:e.stuck,grounded:e.grounded,vy:e.vy,target:!!e.target,contact:e.contact,squad:e.squadId,squadPoint:e.squadPoint};
   }
   const r=original(id,delta,dt);if(info){info.result=r;routeQA.moves.push(info);}return r;
  };
 });
 const limit=Number(process.env.AF_SECONDS||240);while(await page.evaluate(limit=>{AFGame.mode='deployment';for(let i=0;i<300&&AFGame.elapsed<limit&&AFGame.mode!=='ended';i++)simStep(1/60);const more=AFGame.elapsed<limit&&AFGame.mode!=='ended';if(more)AFGame.mode='paused';return more;},limit)){}
 const data=await page.evaluate(()=>{const obstacle=AFMap.obstacles.find(o=>Math.hypot(o.x+212.4153,o.z+23.5163)<.01),index=AFNavigation.createObstacleIndex([obstacle]);return {moves:routeQA.moves,result:matchProbe.result(),grid:{obstacle,corners:[[-214,-26],[-210,-26],[-214,-22],[-210,-22]].map(([x,z])=>({x,z,blocked:index.blockedAt(x,z,ground(x,z))})),centerBlocked:index.blockedAt(obstacle.x,obstacle.z,ground(obstacle.x,obstacle.z))}};});await mkdir('artifacts/conquest-cycle',{recursive:true});await writeFile(out,JSON.stringify({commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),method:'Seed202 swapped whole-step seeded production simulation, fixed1/60. Read-only collision queries and movement wrapper around real controller. No movement/health/AI overrides. Not FPS evidence.',errors,...data},null,2));console.log(JSON.stringify({out,errors,moves:data.moves.length,time:data.result.duration}));if(process.env.QA_EXPECT_CLEAR==='1'){const sample=data.result.samples.find(s=>s.time>=60),members=sample?.squads.find(s=>s.id==='1-2')?.members||[];for(const id of ['s17','s19'])assert(members.find(e=>e.id===id)?.z < -70,id+' must physically clear former tree blockage by60s');assert.equal(errors.length,0);}
}finally{await browser.close();server?.kill();}
