// Controlled WebGL2 perception evidence. Rapier remains live; only the
// simulation clock is paused between cases so the observations are reproducible.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

await mkdir('dist/media',{recursive:true});
const browser=await chromium.launch({headless:process.env.QA_HEADLESS!=='0',args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const report={started:new Date().toISOString(),method:'Chromium WebGL2 (headless by default; QA_HEADLESS=0 for headed) with live Rapier raycasts; controlled target placements and a real wall collider; simulation paused only between observations.',cases:[],screenshots:[],errors};
try{
 await page.goto(process.env.AUTUMN_FRONT_URL||(process.env.AF_URL||'http://127.0.0.1:8787'));
 await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 await page.click('#deployInfantry');
 await page.evaluate(()=>{
  AFDebug.setupMatch(4);AFDebug.deploy();const G=AFGame,p=G.player;
  G.mode='paused';
  for(const e of G.entities)if(e!==p&&!e.vehicle){e.alive=false;AFPhysics.setEnabled(e.id,false)}
  for(const v of G.vehicles){v.alive=false;AFPhysics.setEnabled(v.id,false)}
  const enemy=G.entities.find(e=>e!==p&&e.team!==p.team&&!e.vehicle)||G.entities.find(e=>e!==p);if(!enemy)throw Error('controlled fixture could not find an enemy soldier');enemy.alive=true;enemy.type='soldier';enemy.vehicle=null;enemy.team=p.team===0?1:0;enemy.health=100;AFPhysics.setEnabled(enemy.id,true);
  const base={x:-100,z:100};
  p.x=base.x;p.z=base.z;p.y=ground(base.x,base.z)+.935;p.heading=0;p.pitch=0;p.crouch=false;AFPhysics.setPosition(p.id,[p.x,p.y,p.z]);
  G.player.spawnProtection=Infinity;G.time=0;G.elapsed=0;
  globalThis.qaPerception={G,p,enemy,base,wall:null,move(z,x=base.x){enemy.x=x;enemy.z=z;enemy.y=ground(x,z)+.935;AFPhysics.setPosition(enemy.id,[enemy.x,enemy.y,enemy.z]);AFPhysics.step()},reset(){p.awareness=undefined;G.time+=.1;G.pendingShots=[]},observe(){const direct=AFAwareness.stepBot(p,G),a=p.awareness||{},r=a.memorySystem?.records?.find(x=>x.entity===enemy),focus=a.focus;return {direct:direct?.id||null,focus:focus?{x:focus.x,y:focus.y,z:focus.z,visible:!!focus.visible}:null,confidence:r?.confidence??null,pixels:r?.pixels??null,memory:!!r,heard:a.heard?{x:a.heard.x,z:a.heard.z,approximate:a.heard.approximate,error:a.heard.error}:null,time:G.time}},frame(){syncFlightState();cameraStep(0)}};
  qaPerception.frame();
 });
 async function capture(name,fn){const data=await page.evaluate(fn);const path=`dist/media/combined-perception-${name}.png`;await page.screenshot({path});report.screenshots.push(path);report.cases.push({...data,screenshot:path});return data}
 const near=await capture('near',()=>{qaPerception.reset();qaPerception.move(qaPerception.base.z+32);const first=qaPerception.observe();qaPerception.G.time+=.5;const r=qaPerception.observe();qaPerception.frame();return {first:{direct:first.direct,confidence:first.confidence},direct:r.direct,focus:r.focus,confidence:r.confidence,pixels:r.pixels,expected:'reaction-delayed-direct-recognition',pass:first.direct===null&&r.direct===qaPerception.enemy.id&&r.confidence>=AFAwareness.RECOGNIZABLE_CONFIDENCE}});
 const mid=await capture('mid',()=>{qaPerception.reset();qaPerception.move(qaPerception.base.z+70);let first=qaPerception.observe();let second;for(let i=0;i<5;i++){qaPerception.G.time+=.4;second=qaPerception.observe();}qaPerception.frame();return {first:{direct:first.direct,confidence:first.confidence,pixels:first.pixels},second:{direct:second.direct,confidence:second.confidence,pixels:second.pixels},expected:'delayed-recognition',pass:first.direct===null&&second.direct===qaPerception.enemy.id}});
 const invisible=await capture('invisible',()=>{qaPerception.reset();qaPerception.move(qaPerception.base.z+130);const r=qaPerception.observe();qaPerception.frame();return {...r,expected:'outside-108m-vision-range',pass:r.direct===null&&r.memory===false}});
 const wall=await capture('wall',()=>{qaPerception.reset();qaPerception.move(qaPerception.base.z+52);const y=ground(qaPerception.base.x,qaPerception.base.z)+1.5;qaPerception.wall=AFPhysics.createStaticBox('qa-perception-wall',[qaPerception.base.x,y,qaPerception.base.z+26],[2,1.5,.3],0,{kind:'qa-wall'});AFPhysics.step();const r=qaPerception.observe();qaPerception.frame();return {...r,expected:'rapier-wall-occlusion',pass:r.direct===null&&r.memory===false}});
 await page.evaluate(()=>{AFPhysics.remove('qa-perception-wall');qaPerception.wall=null});
 const lost=await capture('lost',()=>{qaPerception.reset();qaPerception.move(qaPerception.base.z+52);const first=qaPerception.observe();let seen;for(let i=0;i<5;i++){qaPerception.G.time+=.4;seen=qaPerception.observe();}qaPerception.move(qaPerception.base.z-35);qaPerception.G.time+=.4;const lostNow=qaPerception.observe();const snapshot=lostNow.focus?.z;qaPerception.G.time+=AFAwareness.MEMORY_SPAN+.2;const expired=qaPerception.observe();qaPerception.frame();return {seen:{direct:seen.direct,focus:seen.focus},afterMove:{direct:lostNow.direct,focus:lostNow.focus},expired:{direct:expired.direct,focus:expired.focus},expected:'last-known-snapshot-then-expiry',pass:seen.direct===qaPerception.enemy.id&&lostNow.direct===null&&Math.abs((snapshot??0)-(qaPerception.base.z+52))<.01&&expired.focus===null}});
 report.renderer=await page.evaluate(()=>({webgl2:!!document.querySelector('canvas')?.getContext('webgl2'),ready:AFGame.ready,entityCount:AFGame.entities.length,visionRange:AFAwareness.VISION_RANGE,soundErrorBound:AFAwareness.SOUND_ERROR_BOUND}));
 report.pass=report.cases.every(c=>c.pass)&&!errors.length;
}catch(e){report.exception=e.stack;report.pass=false}
report.finished=new Date().toISOString();await writeFile('dist/media/combined-perception.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();if(!report.pass)process.exitCode=1;
