// Public sandbox spawn path, then a controlled solid occluder and player motion.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle',...(process.env.QA_SOFTWARE_RENDERING==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-angle=gl']),'--ignore-gpu-blocklist']});
const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8788');await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 await page.selectOption('#gameMode','sandbox');await page.click('#deployInfantry');await page.keyboard.press('n');
 await page.waitForFunction(()=>AFGame.entities.length===2);
 const result=await page.evaluate(()=>{
  const G=AFGame,p=G.player,e=G.entities[1];G.mode='paused';const originalGoal=e.goal,wasLive=originalGoal===p;
  // Same continuous physical world; fixture erects a solid screen, not a mocked LOS.
  e.x=-450;e.z=25;e.y=ground(e.x,e.z)+.94;e.heading=0;e.awareness=null;e.target=null;e.goal=null;e.goalAt=0;e.path=[];e.pathAt=0;
  p.x=e.x;p.z=e.z+30;p.y=ground(p.x,p.z)+.94;
  AFPhysics.setPosition(e.id,[e.x,e.y,e.z]);AFPhysics.setPosition(p.id,[p.x,p.y,p.z]);
  AFPhysics.createStaticBox('memory-screen',[e.x,e.y+2,e.z+15],[30,8,.5],0,{kind:'wall'});AFPhysics.step();
  const los=AFAwareness.hasLOS(e,p);G.time+=3;updateAI(1/60);const before={x:e.goal?.x,z:e.goal?.z};
  p.x+=20;AFPhysics.setPosition(p.id,[p.x,p.y,p.z]);AFPhysics.step();G.time+=.5;updateAI(1/60);
  return {wasLive,occluded:!los,focus:e.awareness?.focus,goalBefore:before,goalAfter:{x:e.goal?.x,z:e.goal?.z},player:{x:p.x,z:p.z},target:e.target?.id};
 });
 await mkdir('artifacts/overnight',{recursive:true});await writeFile(process.env.QA_REPORT||'artifacts/overnight/sandbox-memory-observation.json',JSON.stringify({result,errors},null,2));
 assert.equal(result.wasLive,false,'public sandbox spawn must not store live player goal');assert(result.occluded);assert.equal(result.focus,null);assert.equal(result.target,undefined);assert.deepEqual(result.goalAfter,result.goalBefore);
 assert.deepEqual(errors,[]);await mkdir('artifacts/overnight',{recursive:true});await writeFile('artifacts/overnight/sandbox-memory.json',JSON.stringify({pass:true,result},null,2));console.log(JSON.stringify({pass:true,result}));
}finally{await browser.close()}
