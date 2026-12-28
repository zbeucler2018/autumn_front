import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const url=process.env.AF_URL||'http://127.0.0.1:8788';
const durationMs=Math.max(10000,Math.min(20000,Number(process.env.AF_CAPTURE_MS||12000)));
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(url,{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
await page.click('#deployInfantry');
await page.waitForFunction(()=>globalThis.AFGame?.mode==='play',{timeout:10000});
const capture=await page.evaluate(async(durationMs)=>{
  await sound.enable(true);await sound.ctx.resume();
  const world=document.querySelector('#world'),glass=document.querySelector('#glass'),canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=720;const paint=canvas.getContext('2d');
  const videoStream=canvas.captureStream(30),audioDestination=sound.ctx.createMediaStreamDestination();
  sound.master.connect(audioDestination);
  const stream=new MediaStream([...videoStream.getVideoTracks(),...audioDestination.stream.getAudioTracks()]);
  const mime=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  const chunks=[],recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:2_500_000}:undefined);
  const labels=[];let label='SETUP / LIVE GAME CANVAS';let started=performance.now();
  const draw=()=>{paint.fillStyle='#101827';paint.fillRect(0,0,canvas.width,canvas.height);paint.drawImage(world,0,0,canvas.width,canvas.height);paint.drawImage(glass,0,0,canvas.width,canvas.height);paint.fillStyle='#ffe0a3';paint.font='bold 20px monospace';paint.fillText(label,24,34);paint.fillStyle='#d5dfd8';paint.font='13px monospace';paint.fillText('CONTROLLED AUDIO EVIDENCE · '+Math.round((performance.now()-started)/1000)+'s',24,57);requestAnimationFrame(draw)};
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.start(250);draw();
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const mark=async(name,fn,ms)=>{label=name;labels.push({name,start:sound.ctx.currentTime});await fn();await wait(ms);labels.at(-1).end=sound.ctx.currentTime};
  const p=AFGame.player;
  const slice=durationMs/4;
  await mark('1 / NORMAL CLOSE RIFLE FIRE',()=>{p.fireAt=0;fireWeapon(p);},slice);
  await mark('2 / DISTANT REPORT · SOUND INTERFACE FIXTURE',()=>{
    sound.weaponReport(270,'lmg',false,{x:p.x+260,y:p.y,z:p.z+70});
  },slice);
  const building=AFBuildings.buildings[0],old={x:p.x,y:p.y,z:p.z};
  await mark('3 / INSIDE BUILDING FIRE',()=>{
    if(building){AFDebug.teleport(building.x,building.z,building.baseY+1);cameraStep(0);sound.update({paused:false,isJet:false});}
    p.fireAt=0;fireWeapon(p);
  },slice);
  if(building)AFDebug.teleport(old.x,old.z,old.y);
  const vehicle=AFGame.vehicles.find(v=>v.alive&&v!==AFGame.vehicle&&v.type==='jeep');
  await mark('4 / VEHICLE DESTRUCTION · POSITIONED OBSERVER',()=>{if(vehicle){
    const x=vehicle.x-12,z=vehicle.z-10;AFDebug.teleport(x,z,ground(x,z)+.95);p.heading=Math.atan2(vehicle.x-p.x,vehicle.z-p.z);p.pitch=.04;cameraStep(0);sound.update({paused:false,isJet:false});damageEntity(vehicle,vehicle.health+1,p);
  }},slice);
  recorder.stop();await new Promise(resolve=>recorder.onstop=resolve);
  const blob=new Blob(chunks,{type:mime||'video/webm'}),binary=[...new Uint8Array(await blob.arrayBuffer())];
  videoStream.getTracks().forEach(t=>t.stop());audioDestination.stream.getTracks().forEach(t=>t.stop());
  return {bytes:binary.length,mime:mime||'default',durationMs,labels,videoSize:[canvas.width,canvas.height],audioTracks:audioDestination.stream.getAudioTracks().length,binary};
},durationMs);
await mkdir('dist/media',{recursive:true});
const bytes=Buffer.from(capture.binary);delete capture.binary;
await writeFile('dist/media/combat-audio-capture.webm',bytes);
await mkdir('artifacts/overnight',{recursive:true});
await writeFile('artifacts/overnight/combat-audio-capture.json',JSON.stringify({url,errors,capture},null,2));
await browser.close();
if(errors.length)throw new Error(`page errors: ${errors.join('; ')}`);
if(capture.bytes<10000)throw new Error(`capture is too small: ${capture.bytes} bytes`);
if(capture.audioTracks!==1)throw new Error(`expected one audio track, got ${capture.audioTracks}`);
if(capture.labels.length!==4||capture.labels.some(x=>!(x.end>x.start)))throw new Error('scenario labels are incomplete or not sequential');
console.log(JSON.stringify({url,bytes:capture.bytes,mime:capture.mime,durationMs:capture.durationMs,videoSize:capture.videoSize,audioTracks:capture.audioTracks,labels:capture.labels}));
