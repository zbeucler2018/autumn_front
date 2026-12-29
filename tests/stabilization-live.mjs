// Small production-runtime fixture for stabilization defects, not a new harness.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const out='artifacts/stabilization';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8789');await page.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});
 const result=await page.evaluate(async()=>{
  AFGame.gameMode='sandbox';setupMatch(1);await AFDestruction.awaitNav();deploy();AFGame.mode='paused';document.exitPointerLock?.();document.querySelector('#pausePanel').hidden=true;
  const spawned=[];for(let i=0;i<12;i++){const e=spawnSandboxEnemy();if(e)spawned.push([e.x,e.y,e.z]);}
  let spacing=Infinity;for(let i=0;i<spawned.length;i++)for(let j=0;j<i;j++)spacing=Math.min(spacing,Math.hypot(spawned[i][0]-spawned[j][0],spawned[i][2]-spawned[j][2]));
  // Inspect the same transformed handrail vertices sent to the renderer,
  // and raycast its actual Rapier collider at several points along its span.
  const rails=AFBuildings.buildings.map(b=>{
   const p=b.parts.find(p=>p.railing&&p.pitch),mesh=AFBuildings.partMesh(p),hits=[];
   for(const t of [-.4,0,.4]){
    const y=p.y+p.h/2-Math.sin(p.pitch)*p.d*t,z=p.z+Math.cos(p.pitch)*p.d*t,q=AFBuildings.point(b,[p.x,y,z]),side=axes(b.heading,0,0)[0];
    const from=add(q,side,-.4),hit=AFPhysics.raycast(from,side,.8,AFGame.player.id);
    hits.push(hit?.entity?.part===p);
   }
   return{id:b.id,hits,vertices:mesh.length/9,parts:b.parts.filter(p=>p.railing).length};
  });
  clearSandboxEnemies();
  // Ground-impact shell, then normal production updateVehicles sweep/explosion.
  // A real tank origin/weapon is covered independently by vehicle-cannon.mjs.
  const x=-180,z=80,impactY=ground(x,z),targets=[];
  for(let i=0;i<3;i++){
   const e={id:'splash-'+i,index:100+i,type:'soldier',team:1,alive:true,health:1000,maxHealth:1000,spawnProtection:0,x:x+2+i*1.3,z,y:ground(x+2+i*1.3,z)+.94,heading:0,weapon:'rifle'};
   AFGame.entities.push(e);AFPhysics.createCharacter(e.id,[e.x,e.y,e.z],e);targets.push(e);
  }
  AFGame.time=10;AFPhysics.step();AFGame.shells=[{p:[x,impactY+4,z],vel:[0,-50,0],life:5,owner:{id:'test-tank',team:0,type:'tank',x,y:impactY,z}}];
  let steps=0;while(AFGame.shells.length&&steps++<60){AFGame.time+=1/60;updateVehicles(1/60);AFPhysics.step(1/60);}
  const splash=targets.map(e=>({damage:1000-e.health,suppressed:e.suppressedUntil>AFGame.time,approximate:e.dangerContact?.approximate===true}));
  const b=AFBuildings.buildings[0],p=AFGame.player,q=AFBuildings.point(b,[-1,.94,-3]);Object.assign(p,{x:q[0],y:q[1],z:q[2],heading:b.heading+1.1,pitch:.18,alive:true});AFPhysics.setPosition(p.id,q);AFGame.ads=0;syncFlightState();cameraStep(0);draw();
  return{spawned:spawned.length,spacing,rails,splash,shellResolved:!AFGame.shells.length};
 });
 await page.screenshot({path:out+'/stair-rail.png'});
 assert.equal(result.spawned,12);assert(result.spacing>=7);
 assert(result.rails.every(r=>r.hits.every(Boolean)&&r.parts===11));
 assert(result.shellResolved);assert(result.splash.every(e=>e.damage>0&&e.suppressed&&e.approximate),'Shell impact damages/reactions across nearby group');
 assert.deepEqual(errors,[]);await writeFile(out+'/runtime.json',JSON.stringify({...result,errors,pass:true},null,2));console.log(result);
}finally{await browser.close();}
