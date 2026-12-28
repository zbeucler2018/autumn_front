import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const out='artifacts/road-material';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8793');await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 const report=await page.evaluate(()=>{
  AFGame.gameMode='sandbox';setupMatch(1);AFGame.mode='paused';document.body.dataset.mode='play';document.querySelector('#deploy').hidden=true;document.querySelector('#pausePanel').hidden=true;
  const plan=AFRoads.build({roads:[{width:10,points:[[-30,0],[30,0]]},{width:10,points:[[0,-30],[0,30]]}]},{airstrip:false,maxSize:512}),canvas=AFRoads.rasterize(plan),c=canvas.getContext('2d');
  function pixel(x,z){const b=plan.bounds;return [...c.getImageData(Math.floor((x-b[0])/b[2]*canvas.width),Math.floor((z-b[1])/b[3]*canvas.height),1,1).data];}
  const gl=renderer.gl;return {mask:[renderer.roadMaterial.plan.width,renderer.roadMaterial.plan.height],uniforms:{mask:gl.getUniform(renderer.land.id,renderer.land.roadMask),bounds:[...gl.getUniform(renderer.land.id,renderer.land.roadBounds)]},raster:{intersection:pixel(0,0),shoulder:pixel(12,4.7),asphalt:pixel(12,2),dash:pixel(14,0),outside:pixel(25,25)},glError:gl.getError()};
 });
 assert.equal(report.uniforms.mask,5);assert.equal(report.glError,0);assert(report.raster.intersection[0]>250&&report.raster.intersection[1]>250&&report.raster.intersection[2]===0);assert(report.raster.shoulder[0]>200&&report.raster.shoulder[1]<20);assert(report.raster.asphalt[1]>250);assert(report.raster.dash[2]>30);assert.deepEqual(report.raster.outside,[0,0,0,255]);
 const views=[{name:'junction',x:0,z:60,height:36,heading:0,pitch:-.72},{name:'causeway',x:430,z:-200,height:24,heading:0,pitch:-.55},{name:'road-ground',x:-120,z:70,height:1.75,heading:1.55,pitch:-.1},{name:'lod-before',x:255.9,z:80,height:80,heading:0,pitch:-.7},{name:'lod-after',x:256.1,z:80,height:80,heading:0,pitch:-.7}];
 for(const v of views){await page.evaluate(v=>{cam={o:[v.x,ground(v.x,v.z)+v.height,v.z],m:axes(v.heading,v.pitch,0),f:.67,show:false,ease:0};draw();},v);await page.waitForTimeout(80);await page.screenshot({path:`${out}/${v.name}.png`});}
 assert.deepEqual(errors,[]);report.pass=true;report.errors=errors;report.method='Production renderer at 340 internal vertical pixels; positioned camera fixtures, no performance measurement. Raster assertions inspect actual Canvas mask. LOD boundary screenshots are visual evidence, not a pixel-equivalence assertion.';await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
