import {chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('artifacts/gameplay-quality',{recursive:true});
const b=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']}),p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto((process.env.AF_URL||'http://127.0.0.1:8789')+'/?testing=rifle');await p.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});await p.click('#startPlaytest');await p.waitForTimeout(500);
 const result=await p.evaluate(async()=>{
  await sound.ctx.resume();const G=AFGame;G.mode='paused';sound.paused=false;
  const foot={...s,paused:false,isJet:false};sound.update(foot);
  const onFoot={rumble:sound.rumble.gain.value,exhaust:sound.exhaust.gain.value};
  const original=G.vehicles,base=G.player;G.vehicles=Array.from({length:8},(_,i)=>({id:'audio-test-'+i,type:i%2?'jeep':'tank',alive:true,occupant:{},x:base.x+(i+1)*8,y:base.y,z:base.z+10,speed:8,throttle:.5}));sound.remoteEngineAt=0;sound._remoteVehicles(G,foot);
  const count=sound.remoteEngines.size,ids=[...sound.remoteEngines.keys()];sound.enable(false);const disabled=sound.remoteEngines.size;sound.enable(true);await sound.ctx.resume();sound.remoteEngineAt=0;sound._remoteVehicles(G,foot);const reenabled=sound.remoteEngines.size;
  const before=sound.voices;for(let i=0;i<30;i++)sound.weaponReport(0,'rifle',false,{x:base.x+70,y:base.y,z:base.z});const cap=sound.voices;
  await new Promise(r=>setTimeout(r,1800));const after=sound.voices;
  G.vehicles=[];sound.remoteEngineAt=0;sound._remoteVehicles(G,foot);const cleared=sound.remoteEngines.size;G.vehicles=original;
  const reports=[];const shot=sound.shot;sound.shot=function(...args){reports.push({amp:args[3],delay:args[6],route:args[8]});};
  sound.paused=false;sound.weaponReport(0,'rifle',false,[base.x+Math.cos(base.heading)*70,base.y,base.z-Math.sin(base.heading)*70]);sound.shot=shot;
  const road=AFRoads.build(AFMap).roads[0],pt=road.points[0],old={x:base.x,z:base.z};base.x=pt[0];base.z=pt[1];sound.interior=false;const surface=sound._surface(G);Object.assign(base,old);
  return {onFoot,count,ids,disabled,reenabled,cap,before,after,cleared,reports,surface,ctx:sound.ctx.state};
 });
 assert.equal(result.count,4);assert.equal(result.disabled,0);assert.equal(result.reenabled,4);assert.equal(result.cleared,0);assert.ok(result.cap<=36);assert.equal(result.after,0);assert.equal(result.ctx,'running');assert.equal(result.surface,'asphalt');assert.ok(result.reports[0].delay>.19&&result.reports[0].delay<.22);assert.ok(result.reports[0].route.pan>.9);assert.deepEqual(errors,[]);
 await writeFile('artifacts/gameplay-quality/audio-results.json',JSON.stringify({result,errors},null,2));console.log('PASS native Web Audio: four remote engines, 36 transient cap, cleanup, directional delay and road Foley');
}finally{await b.close();}
