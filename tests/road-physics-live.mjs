// Real initialized Rapier world versus the production renderer's uploaded
// near-grid triangles. No bilinear ground() substitute and no simulated FPS.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const out=process.env.QA_REPORT||'artifacts/road-material/physics.json';
const provenance={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),status:execFileSync('git',['status','--short'],{encoding:'utf8'}).trim()};
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
// Observational hook retains only object-kind counts from the actual boot
// scene. It neither modifies geometry nor calls the scene builder a second time.
await page.route('**/scene.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:await r.text()+`\n{const original=AFScene.build;AFScene.build=function(...args){const scene=original.apply(this,args);globalThis.qaRoadSceneKinds=scene.staticObjects.reduce((o,s)=>(o[s.kind]=(o[s.kind]||0)+1,o),{});return scene;};}`});});
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8793');await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 const report=await page.evaluate(()=>{
  AFGame.mode='paused';
  const gl=renderer.gl,previousVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),previousArray=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  gl.bindVertexArray(renderer.grid.id);const vb=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  const vertices=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4);gl.getBufferSubData(gl.ARRAY_BUFFER,0,vertices);
  const indices=new Uint16Array(gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)/2);gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices);
  gl.bindVertexArray(previousVAO);gl.bindBuffer(gl.ARRAY_BUFFER,previousArray);
  const cells=new Map();let triangleCount=0;
  for(let i=0;i<indices.length;i+=3){const v=[...indices.slice(i,i+3)].map(j=>Array.from(vertices.slice(j*3,j*3+3)));if(!v.every(p=>p[2]===16))continue;const key=Math.min(...v.map(p=>p[0]))+','+Math.min(...v.map(p=>p[1]));if(!cells.has(key))cells.set(key,[]);cells.get(key).push(v);triangleCount++;}
  function rendered(x,z){
   // Place the near-grid camera at the sample; this is far inside its seam
   // ring. Origin snap matches the renderer; connectivity comes from its EBO.
   const ox=Math.floor(x/256)*256,oz=Math.floor(z/256)*256,lx=(x-ox)/16,lz=(z-oz)/16;
   const cell=cells.get(Math.floor(lx)+','+Math.floor(lz));if(!cell)throw Error('Missing uploaded near cell');
   for(const tri of cell){const [a,b,c]=tri,den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]),wa=((b[1]-c[1])*(lx-c[0])+(c[0]-b[0])*(lz-c[1]))/den,wb=((c[1]-a[1])*(lx-c[0])+(a[0]-c[0])*(lz-c[1]))/den,wc=1-wa-wb;if(Math.min(wa,wb,wc)<-1e-9)continue;
    const height=p=>H[((p[0]+ox/16+512)&1023)+((p[1]+oz/16+512)&1023)*1024];
    return wa*height(a)+wb*height(b)+wc*height(c);
   }throw Error('No uploaded triangle covers sample');
  }
  const R=AFPhysics.RAPIER,world=AFPhysics.world,terrain=[],unregistered=[],actors=new Set([...AFPhysics.actors.values()].map(a=>a.collider?.handle));
  world.forEachCollider(c=>{if(c.shape.type===R.ShapeType.HeightField)terrain.push(c);else if(!actors.has(c.handle))unregistered.push(c.handle)});
  if(terrain.length!==1)throw Error('Expected one production heightfield, got '+terrain.length);
  const roads=[],all=[];
  for(const road of renderer.roadMaterial.plan.roads){const rows=[];
   for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),steps=Math.ceil(len/8),offsets=[['center',0],['quarterLeft',-.25],['quarterRight',.25],['edgeLeft',-.43],['edgeRight',.43],['shoulderLeft',-.5],['shoulderRight',.5]];
    for(let j=0;j<=steps;j++)for(const [band,f]of offsets){const t=j/steps,x=a[0]+dx*t+dz/len*road.width*f,z=a[1]+dz*t-dx/len*road.width*f,y=rendered(x,z),originY=y+80;
     const hit=world.castRay(new R.Ray({x,y:originY,z},{x:0,y:-1,z:0}),160,true,undefined,undefined,undefined,undefined,c=>c.handle===terrain[0].handle);
     if(!hit)throw Error('Missing Rapier terrain hit');const physical=originY-hit.timeOfImpact,error=Math.abs(y-physical),row={road:road.name,segment:i-1,band,x,z,rendered:y,physical,error};rows.push(row);all.push(row);
    }
   }
   const worst=rows.reduce((a,b)=>a.error>b.error?a:b);roads.push({name:road.name,samples:rows.length,maxError:worst.error,worst});
  }
  const worst=all.reduce((a,b)=>a.error>b.error?a:b);return{samples:all.length,roads,maxError:worst.error,worst,nearGridTriangles:triangleCount,terrainColliders:terrain.length,staticMapColliders:unregistered.length,expectedMapColliders:AFMap.obstacles.length,sceneKinds:qaRoadSceneKinds,roadActors:[...AFPhysics.actors.values()].filter(a=>/road|bridge|deck/i.test(a.kind||a.entity?.kind||'')).map(a=>a.id),glError:gl.getError()};
 });
 report.provenance=provenance;report.errors=errors;report.method='Real boot scene and Rapier heightfield. GPU-readback terrain VBO/EBO determines near-grid triangles; H supplies their integer-grid vertex heights. Down-rays filter only the existing heightfield so buildings/vehicles do not hide the terrain. Each sample assumes camera-local 16m grid, away from LOD seam; no claim about coarse terrain versus physics. Scene wrapper only records actual boot object kinds.';
 assert(report.samples>1000);assert(report.nearGridTriangles>10000);assert(report.maxError<.002,`terrain/physics disagreement ${report.maxError}m`);assert.equal(report.terrainColliders,1);assert.equal(report.staticMapColliders,report.expectedMapColliders,'extra unregistered static collider');assert.deepEqual(report.roadActors,[]);for(const kind of ['road','airstrip','bridge','deck'])assert.equal(report.sceneKinds[kind]||0,0,`unexpected ${kind} mesh`);assert.equal(report.glError,0);assert.deepEqual(errors,[]);report.pass=true;
 await mkdir(new URL('.',new URL(out,'file://'+process.cwd()+'/')),{recursive:true});await writeFile(out,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
