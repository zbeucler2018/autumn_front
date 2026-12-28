// Uninterrupted real-time spectator match. No direct simulation stepping,
// ticket overrides, invulnerability or forced objectives. Not a GPU benchmark.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const count=Number(process.env.AF_COMBATANTS||24),out=process.env.QA_REPORT||`artifacts/overnight/live-${count}.json`;
await mkdir('artifacts/overnight',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const testedCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const started=Date.now(),samples=[];
try{
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8788');await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 await page.evaluate(n=>{
  AFGame.gameMode='conquest';setupMatch(n);deploy();openDeployment(true);
  globalThis.liveQA={travel:{},shots:{},previous:{},lastSample:0,remoteBoardings:[],ammoErrors:[],supportUses:[{},{},],medicalHealth:[0,0],medicalPlayerPoints:0};
  const botUse=AFEquipment.botUse;AFEquipment.botUse=function(e,G){const used=botUse.call(this,e,G);if(used){const team=liveQA.supportUses[e.team];team[e.classId]=(team[e.classId]||0)+1;}return used;};
  const equipmentUpdate=AFEquipment.update;AFEquipment.update=function(dt,G){const health=new Map(G.entities.map(e=>[e.id,e.health])),score=G.score;equipmentUpdate.call(this,dt,G);for(const e of G.entities)liveQA.medicalHealth[e.team]+=Math.max(0,e.health-(health.get(e.id)||0));liveQA.medicalPlayerPoints+=G.score-score;};
  const step=simStep;simStep=function(dt){step(dt);const q=liveQA;for(const e of AFGame.entities){const p=q.previous[e.id];if(p&&p.alive&&e.alive){const d=Math.hypot(e.x-p.x,e.z-p.z);if(e.vehicle?.aiControlled&&!p.vehicle&&e.spawnedAt!==AFGame.time&&d>20)q.remoteBoardings.push({time:AFGame.time,id:e.id,distance:d,vehicle:e.vehicle.id});if(d<3)q.travel[e.id]=(q.travel[e.id]||0)+d;if((e.lastShot??-1)>(p.shot??-1))q.shots[e.id]=(q.shots[e.id]||0)+1;}q.previous[e.id]={x:e.x,z:e.z,alive:e.alive,shot:e.lastShot,vehicle:e.vehicle?.id};}for(const v of AFGame.vehicles)if(v.aiControlled&&(!Number.isFinite(v.ammo)||v.ammo<0||v.ammo>4))q.ammoErrors.push({time:AFGame.time,id:v.id,ammo:v.ammo});};
 },count);
 let ended=false;
 while(Date.now()-started<1000*1000){
  await page.waitForTimeout(15000);
  const sample=await page.evaluate(()=>({mode:AFGame.mode,time:AFGame.elapsed,tickets:AFGame.tickets.slice(),owners:AFGame.objectives.map(o=>o.owner),contested:AFGame.objectives.map(o=>o.contested),alive:AFGame.entities.filter(e=>e.alive).length,respawns:AFGame.respawns,vehicles:AFGame.vehicles.filter(v=>v.alive&&v.occupant).map(v=>({id:v.id,type:v.type,team:v.team,x:v.x,y:v.y,z:v.z,speed:v.speed,goal:v.ai?.goal?.id,stuck:v.ai?.stuck,health:v.health})),squads:Object.values(AFGame.squadPlans).map(s=>({id:s.id,order:s.order,objective:s.objective?.id})),aircraftAI:{...globalThis.AFAircraftAI?.stats},resolution:world.height}));samples.push(sample);
  console.log(JSON.stringify({time:Math.round(sample.time),tickets:sample.tickets,owners:sample.owners,alive:sample.alive}));
  if(samples.length===1||samples.length%8===0||sample.mode==='ended')await page.screenshot({path:`artifacts/overnight/live-${count}-${samples.length}.png`});
  if(sample.mode==='ended'){ended=true;break;}
 }
 const result=await page.evaluate(()=>({supportUses:liveQA.supportUses,medicalHealth:liveQA.medicalHealth,medicalPlayerPoints:liveQA.medicalPlayerPoints,remoteBoardings:liveQA.remoteBoardings,ammoErrors:liveQA.ammoErrors,changes:AFGame.matchLog,travel:liveQA.travel,shots:liveQA.shots,roster:AFGame.entities.map(e=>({id:e.id,team:e.team,player:e.player,kills:e.kills||0,deaths:e.deaths||0})),aircraftAI:globalThis.AFAircraftAI?.stats,vehicleAI:AFVehicleAI.stats,nav:AFNavigation.stats}));
 const restart=await page.evaluate(n=>{setupMatch(n);deploy();return {mode:AFGame.mode,tickets:AFGame.tickets.slice(),elapsed:AFGame.elapsed,count:AFGame.entities.length}},count);
 const active=[0,1].map(team=>result.roster.filter(e=>!e.player&&e.team===team&&(result.travel[e.id]||0)>20).length);
 const pass=ended&&result.medicalPlayerPoints===0&&!errors.length&&!result.remoteBoardings.length&&!result.ammoErrors.length&&active.every(n=>n>=Math.floor(count/2)*.7)&&result.changes.some(e=>e.to===0)&&result.changes.some(e=>e.to===1)&&restart.tickets.every(t=>t===360);
 const report={commit:testedCommit,method:'Normal RAF simulation, player spectates without contributing. Concurrent functional development; no performance claim. Travel excludes respawn relocation.',count,wallSeconds:(Date.now()-started)/1000,ended,active,samples,result,restart,errors,pass};await writeFile(out,JSON.stringify(report,null,2));console.log(JSON.stringify({pass,ended,active,changes:result.changes.length,wallSeconds:report.wallSeconds}));if(!pass)process.exitCode=1;
}finally{await browser.close()}
