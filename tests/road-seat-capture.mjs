// Actual RAF gameplay evidence. Only initial placement and observer camera are fixtures.
import {chromium} from 'playwright';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
const url=process.env.AF_URL||'http://127.0.0.1:8789',label=process.env.AF_CAPTURE_LABEL||'before';
const out=`artifacts/road-seat/${label}`;await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const report={label,url,method:'Initial actor/vehicle placement fixture; subsequent movement uses normal keyboard input and real-time RAF/Rapier. Camera-only observer follows chassis. No raised chassis, altered terrain, invulnerability or motion replacement.',clips:[]};
async function clip(name,type,x,z,h,run){
 if(process.env.AF_CAPTURE_ONLY&&!process.env.AF_CAPTURE_ONLY.split(',').includes(name))return;
 const c=await b.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out,size:{width:1280,height:800}}}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{await p.goto(url);await p.waitForFunction(()=>globalThis.AFGame?.ready,null,{timeout:90000});await p.selectOption('#gameMode','sandbox');await p.click('#deployInfantry');await p.evaluate(({type,x,z,h,label,name})=>{
 AFInput.wasLocked=false;document.exitPointerLock?.();AFInput.lock=()=>{};AFInput.mx=AFInput.my=0;AFInput.controller=true;
 const G=AFGame,v=G.vehicles.find(v=>v.type===(type==='infantry'?'jeep':type));globalThis.qaVehicle=v;
 const pose=groundVehiclePose(v.type,x,z,h);Object.assign(v,{x,z,y:pose.y,heading:h,pitch:0,roll:0});AFPhysics.setPosition(v.id,[x,pose.y+v.half[1],z],{x:0,y:Math.sin(h/2),z:0,w:Math.cos(h/2)});
 AFDebug.teleport(x-3*Math.cos(h),z+3*Math.sin(h));G.player.heading=h;G.player.pitch=0;
 if(type!=='infantry')enterVehicle(v);else AFDebug.teleport(x,z);
 globalThis.qaCamera={side:-1,range:type==='tank'?11:7,height:2.2,front:-.8};
 cameraStep=()=>{const q=qaCamera,v=type==='infantry'?G.player:qaVehicle,bas=axes(v.heading||0,0,0),o=local([v.x,v.y,v.z],bas,[q.side*q.range,q.height,q.front*q.range]),target=[v.x,v.y+(type==='tank'?1.2:.8),v.z],d=target.map((n,i)=>n-o[i]);cam={o,m:axes(Math.atan2(d[0],d[2]),Math.atan2(d[1],Math.hypot(d[0],d[2])),0),f:.9,show:false,ease:0};s.focal=glass.height*.9;};
 let banner=document.createElement('div');banner.textContent=label.toUpperCase()+' · '+name+' · LIVE PHYSICS / OBSERVER CAMERA';banner.style='position:fixed;bottom:10px;left:12px;background:#142031dd;color:#ffd28e;padding:6px;font:12px monospace;z-index:99';document.body.append(banner);
 },{type,x,z,h,label,name});await p.waitForTimeout(1600);
 const snap=async n=>p.screenshot({path:`${out}/${name}-${n}.png`});
 const state=await run(p,snap);report.clips.push({name,state,errors});
 }catch(e){report.clips.push({name,error:String(e),errors});}
 const video=p.video();await c.close();await copyFile(await video.path(),`${out}/${name}.webm`);
}
const slopeH=Math.atan2(100,-15);
for(const [name,x,z,h]of[['jeep-uphill',-550,228,slopeH],['jeep-downhill',-465,216,slopeH+Math.PI],['jeep-cross-road',-370,82,0]])await clip(name,'jeep',x,z,h,async(p,snap)=>{await snap('start');await p.keyboard.down('w');await p.waitForTimeout(2300);await snap('middle');await p.waitForTimeout(name==='jeep-cross-road'?5500:2300);await p.keyboard.up('w');await snap('end');return p.evaluate(()=>({x:qaVehicle.x,y:qaVehicle.y,z:qaVehicle.z,pitch:qaVehicle.pitch,roll:qaVehicle.roll,health:qaVehicle.health}));});
for(const type of ['tank','infantry'])await clip(type+'-road',type,-370,90,0,async(p,snap)=>{await snap('start');await p.keyboard.down('w');await p.waitForTimeout(type==='tank'?8000:6500);await p.keyboard.up('w');await snap('end');return p.evaluate(()=>({player:{x:AFGame.player.x,y:AFGame.player.y,z:AFGame.player.z},vehicle:{x:qaVehicle.x,y:qaVehicle.y,z:qaVehicle.z}}));});
await clip('jeep-occupant','jeep',-470,-210,.78,async(p,snap)=>{for(const [view,side,front]of[['left',-1,0],['right',1,0],['front',0,1],['rear',0,-1]]){await p.evaluate(({side,front})=>Object.assign(qaCamera,{side,front,range:5,height:1.3}),{side,front});await p.waitForTimeout(350);await snap(view);}await p.evaluate(()=>Object.assign(qaCamera,{side:-1,front:0,range:6,height:1.5}));await p.keyboard.press('e');await p.waitForTimeout(800);await snap('exit');await p.keyboard.press('e');await p.waitForTimeout(1400);await snap('reentry');return p.evaluate(()=>({playerInVehicle:AFGame.vehicle===qaVehicle,occupant:qaVehicle.occupant?.id}));});
await b.close();await writeFile(`${out}/manifest${process.env.AF_CAPTURE_ONLY?'-extra':''}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.clips.some(c=>c.error||c.errors.length))process.exitCode=1;
