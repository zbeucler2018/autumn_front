import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const base=process.env.AF_URL||'http://127.0.0.1:8795';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl']});
const page=await browser.newPage({viewport:{width:1100,height:700}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(base,{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
await page.click('#deployInfantry');
await page.waitForFunction(()=>globalThis.AFGame?.mode==='play',{timeout:10000});
const capture=await page.evaluate(async()=>{
  await sound.enable(true);await sound.ctx.resume();
  const destination=sound.ctx.createMediaStreamDestination();sound.master.connect(destination);
  const mime=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
  const chunks=[];const recorder=new MediaRecorder(destination.stream,mime?{mimeType:mime}:undefined);
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.start();
  const p=AFGame.player;
  const near={x:p.x+4,y:p.y,z:p.z+2},far={x:p.x+360,y:p.y,z:p.z+40},inside=AFGame.cameraMode;
  sound.weaponReport(0,'rifle',false,near);
  sound.weaponReport(360,'lmg',false,far);
  sound.effect('explosion',40,near,{scale:.8});
  sound.effect('disable',60,far,{scale:1});
  sound.impact('metal',12,near);
  await new Promise(r=>setTimeout(r,700));recorder.stop();await new Promise(r=>recorder.onstop=r);
  return {bytes:chunks.reduce((n,c)=>n+c.size,0),mime:mime||'default',state:sound.ctx.state,voices:sound.voices,
    near:sound._route(near),far:sound._route(far),inside};
});
await mkdir('artifacts/overnight',{recursive:true});
await writeFile('artifacts/overnight/battle-audio.json',JSON.stringify({base,errors,capture},null,2));
await browser.close();
if(errors.length)throw new Error(`page errors: ${errors.join('; ')}`);
if(capture.bytes<=0)throw new Error('MediaRecorder produced no audio bytes');
if(!(capture.far.distance>capture.near.distance))throw new Error('close/distant distance fixture did not separate');
console.log(JSON.stringify({bytes:capture.bytes,mime:capture.mime,nearPan:capture.near.pan,farPan:capture.far.pan,voices:capture.voices}));
