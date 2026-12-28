import {chromium} from 'playwright';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const dir='artifacts/combined-arms';await mkdir(dir,{recursive:true});await mkdir('preservation/research/buildings/door-frames',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const context=await browser.newContext({viewport:{width:1200,height:760},recordVideo:{dir:'preservation/research/buildings/video',size:{width:960,height:608}}});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto((process.env.AF_URL||'http://127.0.0.1:8787'));await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
await page.evaluate(()=>{AFGame.gameMode='sandbox';setupMatch(1);deploy();let l=document.createElement('div');l.id='qa-label';l.style='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99;background:#171e30dd;color:#fff0bc;padding:8px 16px;font:13px monospace;pointer-events:none';document.body.append(l)});
const label=t=>page.evaluate(t=>document.querySelector('#qa-label').textContent=t,t);
async function fixture(x,y,z,heading=0,pitch=0){await page.evaluate(({x,y,z,heading,pitch})=>{const b=AFBuildings.buildings[0],p=AFGame.player,q=AFBuildings.point(b,[x,y,z]);Object.assign(p,{x:q[0],y:q[1],z:q[2],heading:b.heading+heading,pitch,vx:0,vy:0,vz:0});AFPhysics.setPosition(p.id,q);AFPhysics.step();AFInput.mx=AFInput.my=0;}, {x,y,z,heading,pitch});await page.waitForTimeout(300)}
async function snap(name){await page.screenshot({path:`${dir}/building-${name}.png`});await copyFile(`${dir}/building-${name}.png`,`dist/media/combined-building-${name}.png`)}
const state=()=>page.evaluate(()=>({x:AFGame.player.x,y:AFGame.player.y,z:AFGame.player.z,mode:AFGame.mode,doors:AFBuildings.doors.map(d=>({id:d.id,open:d.open,angle:d.angle})),internal:[world.width,world.height]}));
await label('INN • positioned exterior start / normal W movement follows');await fixture(0,1.0,-10,0,.08);await snap('outside');const start=await state();
await label('INN • continuous entry using keyboard W / real terrain and steps');await page.keyboard.down('w');await page.waitForTimeout(1900);await page.keyboard.up('w');await page.waitForTimeout(400);const entered=await state();await snap('entry');
await label('INN • positioned furniture inspection / runtime 340px rendering');await fixture(1,.94,-4,-.9,-.12);await snap('furniture');
await label('INN • positioned doorway / normal F closes and opens physical door');await fixture(0,.94,-5.5,Math.PI,-.04);await page.keyboard.press('f');
for(let i=0;i<14;i++){await page.screenshot({path:`preservation/research/buildings/door-frames/${String(i).padStart(3,'0')}.png`});await page.waitForTimeout(70)}const closed=await state();await page.keyboard.press('f');
for(let i=14;i<28;i++){await page.screenshot({path:`preservation/research/buildings/door-frames/${String(i).padStart(3,'0')}.png`});await page.waitForTimeout(70)}const opened=await state();
await label('INN • positioned stair foot / normal W climbs to upper floor');await fixture(6.55,.94,-4,0,-.08);const stairStart=await state();await page.keyboard.down('w');await page.waitForTimeout(2300);await page.keyboard.up('w');await page.waitForTimeout(400);const upstairs=await state();await snap('stairs');
await label('INN • positioned upper-floor window and furniture inspection');await fixture(1,4.14,3,-1.6,-.08);await snap('upper');await page.waitForTimeout(800);
const report={method:'Positioned fixture chapter starts explicitly labelled. Entry/stair movement uses real keyboard W, doors use F. Continuous browser-recorded runtime; no synthetic frames.',errors,start,entered,closed,opened,stairStart,upstairs};await writeFile(`${dir}/building-capture.json`,JSON.stringify(report,null,2));const video=page.video();await context.close();await video.saveAs(`${dir}/building-walkthrough.webm`);await copyFile(`${dir}/building-walkthrough.webm`,'dist/media/combined-building-walkthrough.webm');await browser.close();console.log(JSON.stringify(report,null,2));assert.equal(errors.length,0);assert(entered.z-start.z>5,'normal keyboard enters');assert(upstairs.y-stairStart.y>2.7,'normal keyboard climbs');assert(!closed.doors[0].open&&opened.doors[0].open,'F closes and opens door');

execFileSync('python3',['-c',`from PIL import Image
from pathlib import Path
import shutil
frames=[Image.open(p).resize((720,456),Image.Resampling.NEAREST) for p in sorted(Path('preservation/research/buildings/door-frames').glob('*.png'))]
frames[0].save('artifacts/combined-arms/building-door.gif',save_all=True,append_images=frames[1:],duration=115,loop=0,optimize=True)
shutil.copyfile('artifacts/combined-arms/building-door.gif','dist/media/combined-building-door.gif')
`]);
