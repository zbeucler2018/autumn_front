// Controlled downrange fixture; actual ADS/fire inputs, rendered optic transforms,
// physical ray hits and camera magnification. Does not claim physical device testing.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const url=process.env.AF_URL||'http://127.0.0.1:8788';await mkdir('artifacts/infantry',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const results=[],errors=[];
const drawError=async(page,id)=>page.evaluate(id=>{const a=__weaponDraws.filter(x=>x.id==='authoredRifleBody').at(-1),b=__weaponDraws.filter(x=>x.id==='optic-'+id).at(-1);if(!a||!b)return null;const s=AFViewmodel.attachmentSockets[id],actual=b.o.map((v,i)=>v-a.o[i]),expected=[0,0,0];for(let i=0;i<3;i++)for(let j=0;j<3;j++)expected[i]+=a.m[j][i]*s.position[j];return Math.hypot(...actual.map((v,i)=>v-expected[i]));},id);
try{for(const [layout,width,height] of [['desktop',1280,800],['mobile',844,390]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:layout==='mobile',hasTouch:layout==='mobile'});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{globalThis.qaPad={id:'MCON simulated standard gamepad',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[qaPad]});});await page.goto(url);await page.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});
 await page.selectOption('#gameMode','sandbox');await page.click('#deployInfantry');
 await page.evaluate(()=>{AFInput.mx=AFInput.my=0;const p=AFGame.player;p.heading=0;p.pitch=0;AFDebug.teleport(-350,145);globalThis.__opticDraws={};globalThis.__weaponDraws=[];const original=renderer.object;renderer.object=function(mesh,o,m,...rest){for(const id of ['red','holo'])if(mesh===this._afViewMeshes?.['optic-'+id]){const socket=AFViewmodel.attachmentSockets[id],sight=[0,AFEquipment.optics[id].height*socket.weaponScale[1],(id==='red'?-0.095:-.055)*socket.weaponScale[2]],c=local(o,m,sight),d=add(c,cam.o,-1),z=dot(d,cam.m[2]);__opticDraws[id]={x:glass.width/2+dot(d,cam.m[0])*.77*glass.height/z,y:glass.height/2-dot(d,cam.m[1])*.77*glass.height/z,socket};}const names=['authoredRifleBody','optic-red','optic-holo','optic-scope'];for(const id of names)if(mesh===this._afViewMeshes?.[id])__weaponDraws.push({id,o:o.slice(),m:m.map(v=>v.slice())});return original.call(this,mesh,o,m,...rest);};});
 await page.waitForTimeout(600);
 for(const optic of ['iron','red','holo','scope']){
  await page.evaluate(id=>{AFEquipment.select(AFGame,{optic:id});AFGame.optic=id;const p=AFGame.player;p.pitch=0;p.heading=0;AFInput.mx=AFInput.my=0;p.ammo=30;p.fireAt=0;AFGame.recoil=0;const previous=AFGame.entities.find(e=>e.id==='optic-target');if(previous){AFPhysics.remove(previous.id);AFGame.entities.splice(AFGame.entities.indexOf(previous),1);}const t={id:'optic-target',index:99,type:'soldier',team:1,alive:true,health:100,spawnProtection:0,x:p.x,y:p.y+.25,z:p.z+25,heading:Math.PI,pitch:0,speed:0,walk:0,weapon:'rifle',ammo:30,reserve:180,reload:0,player:false};AFGame.entities.push(t);AFPhysics.createCharacter(t.id,[t.x,t.y,t.z],t);globalThis.__opticTarget=t;globalThis.updateAI=()=>{};AFPhysics.step();},optic);
  await page.evaluate(()=>{qaPad.buttons[4]={pressed:true,value:1};AFInput.mx=AFInput.my=0;AFGame.player.pitch=0;AFGame.player.heading=0;});await page.waitForFunction(()=>AFGame.ads>.99,null,{timeout:10000});await page.waitForTimeout(300);
  const before=await page.evaluate(()=>({ads:AFGame.ads,canvas:[glass.width,glass.height],focal:AFEquipment.focal(AFGame),targetHeight:1.8*AFEquipment.focal(AFGame)*glass.height/25,aperture:__opticDraws[AFGame.optic]||null,pitch:AFGame.player.pitch,health:__opticTarget.health,ray:AFPhysics.raycast(cam.o,cam.m[2],30,AFGame.player.id)?.entity?.id}));
  const drawAlignment=await page.evaluate(id=>{const a=__weaponDraws.filter(x=>x.id==='authoredRifleBody').at(-1),b=__weaponDraws.filter(x=>x.id==='optic-'+id).at(-1);if(!a||!b)return null;const s=AFViewmodel.attachmentSockets[id],actual=b.o.map((v,i)=>v-a.o[i]),expected=[0,0,0];for(let i=0;i<3;i++)for(let j=0;j<3;j++)expected[i]+=a.m[j][i]*s.position[j];return{actual,expected,error:Math.hypot(...actual.map((v,i)=>v-expected[i])),draws:__weaponDraws.length};},optic);
  if(optic!=='iron'&&optic!=='scope')assert(drawAlignment&&drawAlignment.error<1e-5,`${layout} ${optic} draw transform alignment ${JSON.stringify(drawAlignment)}`);
  const stateErrors={};
  if(optic==='red'){
   for(const [state,patch] of [['sprint',{speed:8,afInfantry:{momentum:1,sway:[.01,0,0],recoilKick:0}}],['recoil',{speed:0,recoil:.7,afInfantry:{momentum:0,sway:[0,0,0],recoilKick:.2}}],['reload',{speed:0,recoil:0,reload:1,afInfantry:{momentum:0,sway:[0,0,0],recoilKick:0}}]]){
    await page.evaluate(p=>{AFGame.player.speed=p.speed;if(p.recoil!==undefined)AFGame.recoil=p.recoil;if(p.reload!==undefined)AFGame.player.reload=p.reload;if(p.afInfantry)AFGame.afInfantry=p.afInfantry;__weaponDraws.length=0;},patch);await page.waitForTimeout(90);stateErrors[state]=await drawError(page,optic);assert(stateErrors[state]!==null&&stateErrors[state]<1e-5,`${layout} ${state} draw transform alignment ${stateErrors[state]}`);
   }
   await page.evaluate(()=>{AFGame.player.reload=0;AFGame.recoil=0;equip(AFGame.player,'lmg');__weaponDraws.length=0;});await page.waitForTimeout(70);await page.evaluate(()=>{equip(AFGame.player,'rifle');__weaponDraws.length=0;});await page.waitForTimeout(90);stateErrors.switch=await drawError(page,optic);assert(stateErrors.switch!==null&&stateErrors.switch<1e-5,`${layout} switch draw transform alignment ${stateErrors.switch}`);
  }
  await page.screenshot({path:`dist/media/overnight-infantry-optic-${optic}-${layout}.png`});
  await page.evaluate(()=>qaPad.buttons[5]={pressed:true,value:1});await page.waitForFunction(()=>AFGame.player.ammo<30,null,{timeout:10000});await page.evaluate(()=>qaPad.buttons[5]={pressed:false,value:0});
  const after=await page.evaluate(()=>({health:__opticTarget.health,ammo:AFGame.player.ammo}));await page.evaluate(()=>qaPad.buttons[4]={pressed:false,value:0});
  const apertureError=before.aperture?Math.hypot(before.aperture.x-before.canvas[0]/2,before.aperture.y-before.canvas[1]/2):null;
  results.push({layout,optic,...before,after,apertureError,drawAlignment,stateErrors});assert(before.ads>.99);assert.equal(before.ray,'optic-target');assert(after.health<before.health,`${layout} ${optic} must hit physical target`);if(apertureError!==null)assert(apertureError<4,`optic housing center drift ${apertureError}`);
 }
 const r=results.filter(r=>r.layout===layout);assert(r.find(r=>r.optic==='scope').focal/.67>3.99,'scope must actually magnify');
 await page.evaluate(()=>{qaPad.buttons[4]={pressed:false,value:0};AFGame.ads=0;AFGame.optic='scope';AFEquipment.select(AFGame,{optic:'scope'});__weaponDraws.length=0;});await page.waitForTimeout(350);
 const scopeDraw=await page.evaluate(()=>{const a=__weaponDraws.filter(x=>x.id==='authoredRifleBody').at(-1),b=__weaponDraws.filter(x=>x.id==='optic-scope').at(-1),s=AFViewmodel.attachmentSockets.scope;if(!a||!b)return null;const actual=b.o.map((v,i)=>v-a.o[i]),expected=[0,0,0];for(let i=0;i<3;i++)for(let j=0;j<3;j++)expected[i]+=a.m[j][i]*s.position[j];return{error:Math.hypot(...actual.map((v,i)=>v-expected[i])),actual,expected};});
 assert(scopeDraw&&scopeDraw.error<1e-5,`${layout} scope draw transform alignment ${JSON.stringify(scopeDraw)}`);
 await page.close();
}assert.deepEqual(errors,[]);}finally{await browser.close();await writeFile('artifacts/infantry/optics.json',JSON.stringify({url,results,errors},null,2));}console.log(JSON.stringify({pass:true,results}));
