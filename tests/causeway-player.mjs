// Isolated player-tank causeway check. The fixture uses one combatant, places
// the actual player tank on the newly graded east road, and drives it through
// normal W/Space input while Rapier and the live vehicle update remain active.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

const URL=process.env.AF_URL||(process.env.AF_URL||'http://127.0.0.1:8787'),MEDIA='dist/media';
await mkdir(MEDIA,{recursive:true});
const browser=await chromium.launch({headless:process.env.QA_HEADLESS!=='0',args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(`console: ${m.text()}`)});
const snap=async name=>{const path=`${MEDIA}/${name}.png`;await page.screenshot({path});return path};
const setPose=async pose=>page.evaluate(({x,z,heading})=>{
 const v=AFGame.vehicle;if(!v||v.type!=='tank')throw Error('player tank was not deployed');
 const p=tankGroundPose(x,z,heading);if(!p?.safe)throw Error(`causeway start has unsafe pose: ${JSON.stringify(p)}`);
 Object.assign(v,{x,z,heading,y:p.y,pitch:p.pitch,roll:p.roll,speed:0,throttle:0,steer:0});
 AFPhysics.setPosition(v.id,[v.x,v.y+v.half[1],v.z],{x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)});AFPhysics.step();
 return {x:v.x,y:v.y,z:v.z,heading:v.heading,pose:{y:p.y,pitch:p.pitch,roll:p.roll,safe:p.safe}};
},pose);

const report={method:'Isolated setupMatch(1) player tank on east causeway; normal keyboard W target 2.5s, then Space brake; records actual simulation time',errors,pass:false,checks:{}};
try {
 await page.goto(URL,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 const start=await page.evaluate(()=>{AFGame.gameMode='conquest';AFDebug.setupMatch(1);AFDebug.deploy('tank');AFGame.mode='play';AFInput.clear();document.exitPointerLock?.();
   for(const v of AFGame.vehicles)if(v!==AFGame.vehicle){v.alive=false;AFPhysics.setEnabled(v.id,false)}
   const h=Math.atan2(60,-45);return {x:390,z:-117.5,heading:h};});
 const placed=await setPose(start);report.checks.start=placed;
 await snap('combined-causeway-before');
 await page.mouse.click(640,360);
 const elapsedStart=await page.evaluate(()=>AFGame.elapsed),driveSamples=[];
 await page.keyboard.down('w');
 for(let i=0;i<25;i++){await page.waitForTimeout(100);driveSamples.push(await page.evaluate(()=>{const v=AFGame.vehicle,p=tankGroundPose(v.x,v.z,v.heading);return {elapsed:AFGame.elapsed,x:v.x,y:v.y,z:v.z,safe:!!p?.safe,poseOffset:v.y-(p?.y??v.y)}}));}
 await page.keyboard.up('w');
 const driven=await page.evaluate(()=>{const v=AFGame.vehicle;return {x:v.x,y:v.y,z:v.z,heading:v.heading,speed:v.speed,elapsed:AFGame.elapsed}});
 await page.keyboard.down('Space');await page.waitForTimeout(450);await page.keyboard.up('Space');
 const stopped=await page.evaluate(()=>{const v=AFGame.vehicle,p=tankGroundPose(v.x,v.z,v.heading);return {x:v.x,y:v.y,z:v.z,heading:v.heading,speed:v.speed,poseY:p?.y??null,safe:p?.safe??false,poseOffset:(v.y-(p?.y??v.y)),elapsed:AFGame.elapsed}});
 await snap('combined-causeway-player');
 await page.evaluate(()=>{AFGame.cameraMode=0;AFGame.lookPitch=-.55;AFGame.lookYaw=0});await page.waitForTimeout(180);await snap('combined-causeway-overview');
 report.checks.drive={start,placed,elapsedStart,driven,stopped,simElapsed:driven.elapsed-elapsedStart,samples:driveSamples,distance:Math.hypot(driven.x-start.x,driven.z-start.z),progress:(driven.x-start.x)*Math.sin(start.heading)+(driven.z-start.z)*Math.cos(start.heading),lateral:Math.abs((driven.x-start.x)*Math.cos(start.heading)-(driven.z-start.z)*Math.sin(start.heading))};
 assert(report.checks.drive.distance>8,'tank should travel through the causeway fixture');
 assert(report.checks.drive.progress>8,'tank should move forward along the causeway');
 assert(driveSamples.length===25&&driveSamples.every(s=>s.safe),'tank must remain on a safe graded pose throughout W drive');
 assert(driveSamples.every(s=>s.poseOffset>-.35),'tank base pose must not fall below the graded terrain pose');
 assert(report.checks.drive.stopped.safe&&report.checks.drive.stopped.poseOffset>-.35,'tank must finish on the graded terrain pose');
 assert(errors.length===0,`browser errors: ${errors.join('; ')}`);
 report.pass=true;
}catch(error){report.exception=error.stack||String(error)}
report.errors=errors;
await writeFile(`${MEDIA}/combined-causeway-player.json`,JSON.stringify(report,null,2));
await browser.close();
console.log(JSON.stringify({pass:report.pass,checks:report.checks,errors:report.errors,exception:report.exception||null},null,2));
if(!report.pass)process.exitCode=1;
