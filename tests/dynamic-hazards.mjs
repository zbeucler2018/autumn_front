// Fresh real Rapier worlds, matching sampled terrain, production damage/wreck/respawn.
import assert from 'node:assert/strict';import {readFile,writeFile,mkdir} from 'node:fs/promises';import vm from 'node:vm';import R from '@dimforge/rapier3d-compat';
const files=Object.fromEntries(await Promise.all(['physics','weapons','vehicles','render'].map(async n=>[n,await readFile(n==='physics'&&process.env.AF_PHYSICS_MODULE?process.env.AF_PHYSICS_MODULE:`dist/${n}.js`,'utf8')])));
let c,P,events;const results=[];
async function fresh(ground=()=>2){
 P?.world.free();events=[];c=vm.createContext({console,Math,ground,notice(){},fx:{baseImpact(){},puff(){}},sound:{effect(){}},AFGame:{time:0,entities:[],vehicles:[],corpses:[],shells:[],tracers:[],player:{x:100,y:2,z:0},score:0,kills:0}});
 vm.runInContext(files.render.slice(0,files.render.indexOf('const shaderHead')),c);for(const n of ['physics','weapons','vehicles'])vm.runInContext(files[n],c);
 const actual=c.damageEntity;c.damageEntity=(e,amount,source)=>{events.push({id:e?.id,amount});actual(e,amount,source);};P=c.AFPhysics;
 const n=128,spacing=1,heights=Float32Array.from({length:n*n},(_,i)=>ground(i%n-n/2,Math.floor(i/n)-n/2));
 await P.init({RAPIER:R,ground,heights,size:n,spacing,map:{obstacles:[]}});
}
function car(type='jeep',z=0,player=false,id=type,x=0){const spec=vm.runInContext(`VEHICLE_SPEC.${type}`,c),v={...spec,id,type,team:0,x,y:c.ground(x,z)+.07,z,heading:0,alive:true,health:spec.maxHealth,spawn:{x,z,heading:0},slots:[0,0,0,0],ammo:4};const rider={id:id+'-crew',type:'soldier',team:0,alive:true,health:100,player,vehicle:v,x,y:v.y+2,z,spawnProtection:0};v.occupant=rider;c.AFGame.entities.push(rider);c.AFGame.vehicles.push(v);P.createCharacter(rider.id,[x,v.y+2,z],rider);P.setEnabled(rider.id,false);P.createVehicle(v.id,[x,v.y+v.half[1],z],v.half,v);return v;}
function step(v,controls={throttle:0,steer:0,brake:0},n=1){for(let i=0;i<n;i++){c.AFGame.time+=1/60;P.driveVehicle(v.id,controls);P.step();}}
for(const type of ['jeep','tank']){
 const ground=(x,z)=>2-Math.max(0,Math.min(20,z-5))*.3;await fresh(ground);const v=car(type,-10,type==='jeep',type,16);step(v,undefined,120);
 // Drive from dry ground down the actual heightfield. No position overrides.
 let entered=false;for(let i=0;i<2400&&v.alive;i++){step(v,{throttle:1,steer:0,brake:0});if(v.waterDisabled){entered=true;break;}}
 assert(entered,`${type} must disable propulsion after driving into deep water`);assert(v.z>10&&v.y<0,'physical hull must reach lake');const terrainRay=P.raycast([v.x,10,v.z],[0,-1,0],30,[v.id,v.occupant.id]);assert(terrainRay&&Math.abs(terrainRay.point.y-ground(v.x,v.z))<.05,'collision heightfield matches lake ground');
 const atEntry={z:v.z,y:v.y};step(v,{throttle:1,steer:1,brake:0},180);assert(v.health<v.maxHealth&&v.alive);assert.equal(P.actors.get(v.id).controls.throttle,0);assert.equal(P.recoverVehicle(v.id),null,'underwater recovery cannot teleport onto shore');
 while(v.alive)step(v,{throttle:1,steer:0,brake:0});assert.equal(v.health,0);assert(P.actors.get(v.id).collider.isEnabled(),'wreck collision persists');assert.equal(v.occupant,null);assert.equal(c.AFGame.entities[0].alive,false,'production death kills occupant');
 const deadAt=v.deadAt;c.AFGame.time=deadAt+34;c.updateVehicles(1/60);assert.equal(v.alive,false,'wreck remains until timer');c.AFGame.time=deadAt+35.01;c.updateVehicles(1/60);assert(v.alive&&v.health===v.maxHealth&&!v.waterDisabled&&v.occupant===null);assert(v.z===-10&&v.x===16);assert.equal(P.actors.get(v.id).controls.throttle,0);assert.equal(P.actors.get(v.id).impactContacts.size,0);assert.equal(c.AFGame.score,0);
 results.push({case:'lake '+type,atEntry,deathTime:deadAt,respawn:true,damageEvents:events.length});
}
for(const type of ['jeep','tank'])for(const speed of [4,22]){
 await fresh();const v=car(type);step(v,undefined,120);P.createStaticBox('wall',[0,4,9],[10,4,.25],0,{});P.body(v.id).setLinvel({x:0,y:0,z:speed},true);
 let touched=false;for(let i=0;i<360;i++){step(v,{throttle:speed===4?.1:0,steer:0,brake:0});P.world.contactPair(P.actors.get(v.id).collider,P.actors.get('wall').collider,m=>{if(m.numSolverContacts())touched=true;});}
 assert(touched,`${type}/${speed} actually touches wall`);assert(v.z<9-v.half[2]*.7,'wall prevents tunneling');const hits=events.filter(e=>e.id===v.id);assert(speed===4?v.health===v.maxHealth:v.health<v.maxHealth,`${type}/${speed} threshold`);assert(hits.length<=1,'one impact charge through sustained contact');
 // A real low-restitution collision can rebound several metres. Re-approach
 // gently before testing sustained wall pressure; a second high-speed crash
 // is correctly a new damage event, not persistent-contact double charging.
 let pressing=false;for(let i=0;i<900&&!pressing;i++){step(v,{throttle:.08,steer:0,brake:0});P.world.contactPair(P.actors.get(v.id).collider,P.actors.get('wall').collider,m=>{if(m.numSolverContacts())pressing=true;});}
 assert(pressing,'persistent-contact fixture must actually touch the wall');assert.equal(events.filter(e=>e.id===v.id).length,hits.length,'gentle re-approach cannot add impact damage');step(v,{throttle:1,steer:0,brake:0},240);assert.equal(events.filter(e=>e.id===v.id).length,hits.length,'pressing against wall cannot repeat damage');
 if(speed===22){const previousHits=events.filter(e=>e.id===v.id).length;P.setPosition(v.id,[0,2+v.half[1]+.07,0],{x:0,y:0,z:0,w:1});step(v,undefined,60);P.body(v.id).setLinvel({x:0,y:0,z:22},true);step(v,undefined,180);assert.equal(events.filter(e=>e.id===v.id).length,previousHits+1,'a genuinely separated second collision must still cause damage');}
 results.push({case:'wall '+type,speed,health:v.health,hits:hits.length});
}
for(const type of ['jeep','tank']){
 await fresh();const v=car(type);step(v,undefined,300);assert.equal(v.health,v.maxHealth,'resting suspension safe');P.setPosition(v.id,[0,4,0],{x:1,y:0,z:0,w:0});step(v,undefined,120);assert(Math.abs(v.roll)>1,'rollover fixture actually inverted');assert(P.recoverVehicle(v.id));step(v,undefined,120);assert(Math.abs(v.roll)<.35&&v.health===v.maxHealth,'dry recovery upright and no suspension damage');results.push({case:'suspension/recovery '+type,health:v.health});
}
await fresh();const scrape=car();step(scrape,undefined,120);P.createStaticBox('side',[1.2,4,0],[.25,4,60],0,{});P.body(scrape.id).setLinvel({x:0,y:0,z:22},true);step(scrape,undefined,180);assert.equal(scrape.health,scrape.maxHealth,'high tangential speed is not normal impact');
await fresh();const a=car('jeep',0,false,'a'),b=car('jeep',4.1,false,'b');step(a,undefined,120);P.body(a.id).setLinvel({x:0,y:0,z:22},true);P.body(b.id).setLinvel({x:0,y:0,z:22},true);step(a,undefined,60);assert.equal(a.health,a.maxHealth);assert.equal(b.health,b.maxHealth);
// A real bridge above a lakebed does not flood the vehicle.
await fresh(()=>-4);P.createStaticBox('bridge',[0,1,0],[8,.5,25],0,{});const bridge=car();P.setPosition(bridge.id,[0,2.4,0]);step(bridge,undefined,180);assert(!bridge.waterDisabled&&bridge.health===bridge.maxHealth);
await mkdir('artifacts/review14',{recursive:true});await writeFile('artifacts/review14/dynamic-hazards.json',JSON.stringify({pass:true,results},null,2));console.log(JSON.stringify({pass:true,results}));P.world.free();
