// Recorded range encounter using virtual MCON inputs. Fixture positioning only;
// enemy awareness, movement, fire, damage and player reload use the live game.
import {chromium} from 'playwright';import {mkdir,writeFile} from 'node:fs/promises';import {spawnSync} from 'node:child_process';
const url=process.env.AF_URL||'http://127.0.0.1:8788';await mkdir('artifacts/infantry/footage-raw',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const reports=[];
for(const name of ['movement','combat-reload','cover']){
 const c=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:'artifacts/infantry/footage-raw',size:{width:1280,height:800}}}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{globalThis.qaPad={id:'MCON simulated',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]});});
 await p.goto(url);await p.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});await p.selectOption('#gameMode','sandbox');await p.evaluate(()=>{AFInput.controller=true;});await p.click('#deployInfantry');
 await p.evaluate(()=>{AFInput.mx=AFInput.my=0;AFGame.player.heading=0;AFGame.player.pitch=0;AFDebug.teleport(-350,145);AFEquipment.select(AFGame,{optic:'red'});});await p.waitForTimeout(500);
 const start=await p.evaluate(()=>performance.now()/1000);
 const button=async(i,on=true)=>p.evaluate(([i,on])=>qaPad.buttons[i]={value:on?1:0,pressed:on},[i,on]);
 const axis=async(i,v)=>p.evaluate(([i,v])=>qaPad.axes[i]=v,[i,v]);
 const wait=async(t)=>{const until=await p.evaluate(t=>AFGame.time+t,t);await p.waitForFunction(t=>AFGame.time>=t,until,{timeout:30000});};
 if(name==='movement'){await axis(1,-1);await wait(1.5);await button(10);await wait(.1);await button(10,false);await wait(1.5);await axis(1,0);await button(11);await wait(.1);await button(11,false);await wait(1.5);}
 if(name==='combat-reload'){
  await p.evaluate(()=>{spawnSandboxEnemy();const e=AFGame.entities.at(-1),s=AFGame.player;Object.assign(e,{x:s.x,y:ground(s.x,s.z+24)+1,z:s.z+24,heading:Math.PI,spawnProtection:0,goal:{x:s.x,y:s.y,z:s.z+24},goalAt:0});AFPhysics.setPosition(e.id,[e.x,e.y,e.z]);s.pitch=Math.atan2(e.y+.25-(s.y+.65),24);AFPhysics.step();});
  await button(4);await wait(.35);await button(5);await wait(.65);await button(5,false);await button(4,false);await button(2);await wait(.1);await button(2,false);await wait(2.5);
 }
 if(name==='cover'){await axis(1,-1);await wait(1);await axis(1,0);await button(11);await wait(.1);await button(11,false);await button(4);await wait(1.8);await button(4,false);await wait(.5);}
 const state=await p.evaluate(()=>({player:{alive:AFGame.player.alive,health:AFGame.player.health,ammo:AFGame.player.ammo,reload:AFGame.player.reload,x:AFGame.player.x,z:AFGame.player.z,pitch:AFGame.player.pitch},kills:AFGame.kills,entities:AFGame.entities.map(e=>({id:e.id,alive:e.alive,health:e.health,shots:e.shotCount,awareness:e.awareness?.state}))}));await p.screenshot({path:`dist/media/overnight-infantry-${name}.png`});
 const end=await p.evaluate(()=>performance.now()/1000),video=p.video();await c.close();const raw=await video.path();
 const output=`dist/media/overnight-infantry-${name}.webm`;const ff=spawnSync('.cache/playwright/ffmpeg-1011/ffmpeg-linux',['-y','-ss',String(start),'-i',raw,'-t',String(end-start),'-an','-c:v','libvpx','-b:v','1200k',output],{encoding:'utf8'});if(ff.status!==0)throw Error(ff.stderr);reports.push({name,url,errors,state,duration:end-start,output});
}
await browser.close();await writeFile('artifacts/infantry/footage.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));if(reports.some(r=>r.errors.length||Math.abs(r.state.player.pitch)>.5))process.exitCode=1;
