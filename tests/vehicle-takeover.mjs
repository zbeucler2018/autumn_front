// Positioned occupied tank: production handover must keep its crew physically
// beside it and preserve health/ammunition. Fully blocked exits reject takeover.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto((process.env.AF_URL||'http://127.0.0.1:8787'));await p.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
const cases=[];
for(const blocked of [false,true])cases.push(await p.evaluate(blocked=>{
 AFGame.gameMode='conquest';setupMatch(16);deploy();AFGame.mode='pause';AFInput.clear();
 const G=AFGame,v=G.vehicles.find(v=>v.team===0&&v.type==='tank'),crew=v.occupant,player=G.player;
 if(!crew)throw Error('Expected real assigned tank crew');
 const pose=groundVehiclePose('tank',-450,25,0);Object.assign(v,{x:-450,y:pose.y,z:25,heading:0,pitch:pose.pitch,roll:pose.roll,speed:0});AFPhysics.setPosition(v.id,[v.x,v.y+v.half[1],v.z]);
 Object.assign(crew,{x:v.x,y:v.y+v.seat,z:v.z,health:47,ammo:9,reserve:88});
 AFDebug.teleport(-456,25);AFPhysics.step();
 const walls=[];if(blocked)for(const [i,offset] of [[-v.half[0]-1.8,0,0],[v.half[0]+1.8,0,0],[0,0,-v.half[2]-1.8]].entries()){
  const q=local([v.x,v.y,v.z],axes(v.heading,0,0),offset);q[1]=ground(q[0],q[2])+1.8;const id='qa-exit-block-'+i;walls.push(id);AFPhysics.createStaticBox(id,q,[1.1,1.8,1.1],0,{kind:'wall'});
 }AFPhysics.step();const before={tickets:G.tickets.slice(),respawns:G.respawns||0},accepted=enterVehicle(v);AFPhysics.step();
 const result={blocked,accepted,crew:{health:crew.health,ammo:crew.ammo,reserve:crew.reserve,distance:Math.hypot(crew.x-v.x,crew.z-v.z),vehicle:crew.vehicle?.id||null,enabled:AFPhysics.actors.get(crew.id).collider.isEnabled()},playerInVehicle:G.vehicle===v,tickets:G.tickets.slice(),respawns:G.respawns||0};
 result.pass=blocked
  ? accepted===false&&v.occupant===crew&&!G.vehicle&&crew.health===47&&crew.ammo===9
  : accepted===true&&result.playerInVehicle&&!crew.vehicle&&result.crew.enabled&&result.crew.distance<8&&result.crew.distance>3&&crew.health===47&&crew.ammo===9&&crew.reserve===88&&(G.respawns||0)===before.respawns&&G.tickets.every((n,i)=>n===before.tickets[i]);
 for(const id of walls)AFPhysics.remove(id);return result;
},blocked));
await browser.close();await mkdir('artifacts/combined-arms',{recursive:true});const report={method:'Positioned occupied tank and actual Rapier exit occupancy checks; production enterVehicle handover. Wall fixtures block all three candidate exits. No mocked collision or respawn behavior.',cases,errors,pass:cases.every(c=>c.pass)&&!errors.length};await writeFile('artifacts/combined-arms/vehicle-takeover.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(!report.pass)process.exitCode=1;
