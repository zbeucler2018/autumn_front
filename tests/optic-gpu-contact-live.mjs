// Independent production draw check: read the uploaded vertex buffers and GL
// uniforms, rather than trusting socket metadata or an imitation of drawWeapon.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8789');await page.waitForFunction(()=>globalThis.AFGame?.ready,null,{timeout:90000});await page.selectOption('#gameMode','sandbox');await page.click('#deployInfantry');
 await page.evaluate(()=>{
  const gl=renderer.gl,original=renderer.object,cache=new Map();globalThis.gpuContacts=[];globalThis.contactPhase='hip';let gun;
  function raw(mesh){if(cache.has(mesh))return cache.get(mesh);const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);gl.bindVertexArray(mesh.id);gl.bindBuffer(gl.ARRAY_BUFFER,gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING));const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4);gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindVertexArray(vao);cache.set(mesh,data);return data;}
  function capture(mesh){return{raw:raw(mesh),o:Array.from(gl.getUniform(renderer.battleP.id,renderer.battleP.origin)),m:Array.from(gl.getUniform(renderer.battleP.id,renderer.battleP.model))};}
  renderer.object=function(mesh,...args){const result=original.call(this,mesh,...args);if(mesh===this._afViewMeshes?.authoredRifleBody)gun=capture(mesh);for(const id of ['red','holo','scope'])if(mesh===this._afViewMeshes?.['optic-'+id]&&gun){const optic=capture(mesh),rail=[];for(let i=0;i<gun.raw.length;i+=9)if(Math.abs(gun.raw[i])<=.0225&&gun.raw[i+2]>=-.102&&gun.raw[i+2]<=.026&&gun.raw[i+1]>.255)rail.push(gun.raw[i+1]);const top=Math.max(...rail);let bottom=Infinity;for(let i=1;i<optic.raw.length;i+=9)bottom=Math.min(bottom,optic.raw[i]);const dy=optic.o.map((v,i)=>v-gun.o[i]),localY=dy.reduce((n,v,i)=>n+v*gun.m[3+i],0);let meshError=0;for(let i=0;i<gun.raw.length;i++)meshError=Math.max(meshError,Math.abs(gun.raw[i]-AFViewAssets.rifleBody[i]));gpuContacts.push({id,phase:contactPhase,gap:localY+bottom-top,meshError,basisError:Math.max(...optic.m.map((v,i)=>Math.abs(v-gun.m[i]))),reload:AFGame.player.reload,ads:AFGame.ads});if(gpuContacts.length>3000)gpuContacts.shift();}return result;};
 });
 for(const optic of ['red','holo','scope']){
  await page.evaluate(id=>{AFEquipment.select(AFGame,{optic:id});AFGame.optic=id;contactPhase='hip';},optic);await page.waitForTimeout(350);
  await page.evaluate(()=>{contactPhase='ads';AFInput.aim=true;});await page.waitForTimeout(450);
  await page.evaluate(()=>{contactPhase='fire';AFInput.fire=true;});await page.waitForTimeout(180);await page.evaluate(()=>{AFInput.fire=false;AFInput.aim=false;contactPhase='reload';});await page.keyboard.press('KeyR');await page.waitForTimeout(2500);
  await page.evaluate(()=>contactPhase='sprint');await page.keyboard.down('KeyW');await page.keyboard.down('ShiftLeft');await page.waitForTimeout(450);await page.keyboard.up('ShiftLeft');await page.keyboard.up('KeyW');
 }
 const contacts=await page.evaluate(()=>gpuContacts);assert(contacts.length>100);for(const id of ['red','holo','scope']){const rows=contacts.filter(r=>r.id===id);assert(rows.length>20);for(const phase of ['hip','reload','sprint'])assert(rows.some(r=>r.phase===phase),`${id} missing ${phase}`);assert(rows.some(r=>r.reload>0),`${id} actual reload not exercised`);}
 const maximumGap=Math.max(...contacts.map(r=>Math.abs(r.gap))),maximumMeshError=Math.max(...contacts.map(r=>r.meshError));assert.equal(maximumMeshError,0,'approved rifle GPU vertices changed');assert(contacts.every(r=>r.basisError<1e-6),'optic rotated separately from gun');assert.deepEqual(errors,[]);
 const report={pass:maximumGap<.0001,samples:contacts.length,maximumGap,maximumMeshError,phases:[...new Set(contacts.map(r=>r.phase))],errors,method:'Actual uploaded WebGL vertex buffers and shader draw uniforms during normal game inputs; scope tube intentionally hidden at full magnification.'};await mkdir('artifacts/gameplay-quality',{recursive:true});await writeFile(process.env.QA_REPORT||'artifacts/gameplay-quality/optic-gpu-contact.json',JSON.stringify(report,null,2));console.log(report);assert(maximumGap<.0001,`GPU rail contact gap ${maximumGap} m`);
}finally{await browser.close();}
