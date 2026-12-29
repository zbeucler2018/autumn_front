import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('artifacts/gameplay-quality',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto((process.env.AF_URL||'http://127.0.0.1:8789')+'/?testing=red');await page.waitForFunction(()=>AFGame?.ready&&!document.querySelector('#playtestPanel').hidden,null,{timeout:90000});
 await page.screenshot({path:'artifacts/gameplay-quality/testing-menu.png'});
 assert.equal(await page.evaluate(()=>AFPlaytests.selected),'red');
 await page.evaluate(()=>AFInput.controller=true);await page.click('#startPlaytest');await page.waitForFunction(()=>!AFPlaytests.busy&&AFGame.mode==='play');
 assert.equal(await page.evaluate(()=>AFGame.optic),'red');
 const ids=await page.evaluate(()=>AFPlaytests.scenarios.map(s=>s.id));
 for(const id of ids){
  assert.equal(await page.evaluate(id=>AFPlaytests.start(id),id),true,id+' starts');await page.waitForTimeout(300);
  const r=await page.evaluate(()=>({id:AFPlaytests.active,mode:AFGame.mode,entities:AFGame.entities.length,vehicle:AFGame.vehicle?.type,weapon:AFGame.player.weapon,optic:AFGame.optic,alive:AFGame.player.alive,actors:AFPhysics.actors.size,finite:[AFGame.player.x,AFGame.player.y,AFGame.player.z].every(Number.isFinite)}));
  assert.equal(r.mode,'play',id);assert.ok(r.alive&&r.finite,id);if(['conquest','dogfight'].includes(id))assert.equal(r.entities,64);if(['jeep','collision'].includes(id))assert.equal(r.vehicle,'jeep');if(id==='tank')assert.equal(r.vehicle,'tank');if(id==='pistol')assert.equal(r.weapon,'pistol');results.push(r);
 }
 for(let i=0;i<3;i++){await page.evaluate(()=>AFPlaytests.start('jeep'));results.push(await page.evaluate(()=>({reset:AFPhysics.actors.size})));}
 assert.equal(results.at(-1).reset,results.at(-2).reset,'reset does not leak physics actors');
 await page.evaluate(()=>AFPlaytests.open());assert.equal(await page.evaluate(()=>AFGame.mode),'paused');
 // Actual input polling with a browser gamepad fixture, not direct menu calls.
 await page.evaluate(()=>{window.testPad={id:'MCON simulated',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[testPad];testPad.buttons[13]={pressed:true,value:1};});await page.waitForTimeout(100);await page.evaluate(()=>testPad.buttons[13]={pressed:false,value:0});
 assert.equal(await page.evaluate(()=>document.activeElement.closest('#playtestPanel')?.id),'playtestPanel');
 await page.evaluate(()=>testPad.buttons[1]={pressed:true,value:1});await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.querySelector('#playtestPanel').hidden),true);
 assert.equal(await page.evaluate(()=>AFGame.mode),'play');assert.deepEqual(errors,[]);
 await writeFile('artifacts/gameplay-quality/menu-results.json',JSON.stringify({results,errors},null,2));console.log('PASS: all 20 live scenarios, repeated reset, controller modal navigation and return');
}finally{await browser.close();}
