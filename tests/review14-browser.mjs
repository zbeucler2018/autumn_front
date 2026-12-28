// Controlled production spawn/collider and active observer support checks.
import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,writeFile} from 'node:fs/promises';
const b=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']}),p=await b.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
try{await p.goto(process.env.AF_URL||'http://127.0.0.1:8788');await p.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});
 const result=await p.evaluate(()=>{
  const checks=[],check=(name,value)=>checks.push({name,pass:!!value});const G=AFGame;G.gameMode='conquest';setupMatch(64);G.mode='play';
  check('both faction class primaries match definitions',G.entities.filter(e=>!e.player).every(e=>e.weapon===AFEquipment.classes[e.classId].primary));
  for(const firstPlayer of [true,false])for(const tickets of [0,1]){
   setupMatch(64);G.mode='play';const player=G.player,bot=G.entities.find(e=>!e.player&&e.team===0&&!e.vehicle&&!e.aircraftSlotId),actors=firstPlayer?[player,bot]:[bot,player];G.tickets[0]=tickets;
   for(const e of actors){e.alive=false;e.health=0;e.deadAt=G.time+42;AFPhysics.setEnabled(e.id,false);}
   const before=actors.map(e=>({x:e.x,y:e.y,z:e.z,health:e.health}));const results=actors.map(e=>!!spawnSoldier(e));
   check(`atomic ${tickets} tickets ${firstPlayer?'player':'bot'} first`,results[0]===(tickets===1)&&!results[1]&&G.respawns===tickets);
   actors.forEach((e,i)=>{check(`collider state ${tickets}/${firstPlayer}/${i}`,AFPhysics.actors.get(e.id).collider.isEnabled()===results[i]);if(!results[i])check(`unchanged rejected actor ${tickets}/${firstPlayer}/${i}`,e.x===before[i].x&&e.y===before[i].y&&e.z===before[i].z&&e.health===before[i].health&&!e.alive);});
  }
  setupMatch(64);G.mode='play';const b=G.entities.find(e=>!e.player&&!e.vehicle&&!e.aircraftSlotId);b.alive=false;b.deadAt=-10;AFPhysics.setEnabled(b.id,false);G.tickets[b.team]=0;updateAI(0);check('AI due respawn cannot bypass zero tickets',!b.alive&&!AFPhysics.actors.get(b.id).collider.isEnabled());
  // Run the shared equipment interface on a real, unobstructed roster actor.
  const medic=G.entities.find(e=>!e.player&&!e.vehicle&&e.classId==='assault');medic.health=40;medic.equipmentReady=0;G.mode='deployment';const score=G.score;check('observer activates real NPC medical station',AFEquipment.botUse(medic,G));AFEquipment.update(.1,G);check('observer medical pulse heals actor',medic.health===52);check('NPC medical pulse grants no personal score',G.score===score);
  G.mode='play';check('mode switch preserves support cooldown',!AFEquipment.botUse(medic,G));AFEquipment.update(1,G);check('existing support continues after observer to play switch',medic.health===64);
  G.mode='paused';return {checks};
 });assert(result.checks.every(c=>c.pass),JSON.stringify(result));assert.equal(errors.length,0);await mkdir('artifacts/review14',{recursive:true});await writeFile('artifacts/review14/browser.json',JSON.stringify({...result,errors},null,2));console.log({checks:result.checks.length,errors});
}finally{await b.close()}
