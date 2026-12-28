// Matched ordinary gamepad inputs against approved and development servers.
import {chromium} from 'playwright';import {mkdir,writeFile}from'node:fs/promises';import{spawnSync}from'node:child_process';
const reports=[];await mkdir('artifacts/vehicles/comparison/raw',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
for(const [name,url]of[['approved','http://127.0.0.1:8787'],['development',process.env.AF_URL||'http://127.0.0.1:8788']]){
 await mkdir(`artifacts/vehicles/comparison/${name}`,{recursive:true});const c=await browser.newContext({viewport:{width:1024,height:640},recordVideo:{dir:'artifacts/vehicles/comparison/raw',size:{width:1024,height:640}}}),p=await c.newPage(),errors=[],states=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{globalThis.qaPad={id:'MCON simulated',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]});});
 await p.goto(url);await p.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});await p.selectOption('#gameMode','sandbox');await p.evaluate(()=>AFInput.controller=true);await p.click('[data-vehicle="jeep"]');await p.waitForTimeout(600);const start=await p.evaluate(()=>performance.now()/1000);
 for(let i=0;i<50;i++){
  await p.evaluate(i=>{qaPad.buttons[7]={value:i<30?1:0,pressed:i<30};qaPad.buttons[6]={value:i>=30?1:0,pressed:i>=30};qaPad.axes[0]=i>=15&&i<28?.35:0;},i);
  const until=await p.evaluate(()=>AFGame.time+.2);await p.waitForFunction(t=>AFGame.time>=t,until);states.push(await p.evaluate(()=>{const v=AFGame.vehicle;return {time:AFGame.time,x:v?.x,y:v?.y,z:v?.z,speed:v?.speed,pitch:v?.pitch,roll:v?.roll,alive:v?.alive,dynamic:!!AFPhysics.actors.get(v?.id)?.dynamic}}));await p.screenshot({path:`artifacts/vehicles/comparison/${name}/${String(i).padStart(3,'0')}.png`});
 }
 const end=await p.evaluate(()=>performance.now()/1000),video=p.video();await c.close();const raw=await video.path(),output=`dist/media/overnight-jeep-${name}.webm`;const ff=spawnSync('.cache/playwright/ffmpeg-1011/ffmpeg-linux',['-y','-ss',String(start),'-i',raw,'-t',String(end-start),'-an','-c:v','libvpx','-b:v','1200k',output],{encoding:'utf8'});if(ff.status)throw Error(ff.stderr);reports.push({name,url,errors,states,output});
}
await browser.close();await writeFile('artifacts/vehicles/comparison/report.json',JSON.stringify(reports,null,2));console.log(reports.map(r=>({name:r.name,errors:r.errors,first:r.states[0],last:r.states.at(-1)})));if(reports.some(r=>r.errors.length||r.states.some(s=>!s.alive)))process.exitCode=1;
