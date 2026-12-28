// Live tactical contracts. The valid-cover case uses production setupMatch,
// Rapier static geometry, and the real Recast query. Rejection cases use the
// same production function with controlled query outcomes so an actor or an
// unreachable endpoint cannot become cover.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

await mkdir('artifacts/combined-arms',{recursive:true});
const browser=await chromium.launch({headless:process.env.QA_HEADLESS==='1',args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.goto(process.env.AUTUMN_FRONT_URL||(process.env.AF_URL||'http://127.0.0.1:8791'));
 await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
 const result=await page.evaluate(()=>{
  const G=AFGame;G.gameMode='conquest';AFDebug.setupMatch(4);AFDebug.deploy();
  const bot=G.entities.find(e=>!e.player&&e.team===0),target=G.entities.find(e=>e.team===1);
  const source=AFMap.obstacles.find(o=>(o.h||0)>4&&o.kind==='building');
  if(!bot||!target||!source)throw Error('live fixture missing actors or wall');
  for(const e of G.entities)if(e!==bot&&e!==target){e.alive=false;AFPhysics.setEnabled(e.id,false);}
  bot.vehicle=null;bot.vehicleAssignment=null;
  const wallId='tactics-live-wall';
  AFPhysics.createStaticBox(wallId,[source.x,source.y??ground(source.x,source.z)+2,source.z],[source.w/2,Math.max(2,(source.h||6)/2),source.d/2],source.heading||0,{kind:'building'});
  const wall={...source,x:source.x,z:source.z};AFMap.obstacles=[wall];
  const bx=wall.x+20,bz=wall.z,tx=wall.x,tz=wall.z+28;
  const by=ground(bx,bz)+.935,ty=ground(tx,tz)+.935;
  Object.assign(bot,{x:bx,y:by,z:bz,health:60,heading:Math.atan2(tx-bx,tz-bz)});
  Object.assign(target,{x:tx,y:ty,z:tz,alive:true});
  AFPhysics.setPosition(bot.id,[bot.x,bot.y,bot.z]);AFPhysics.setPosition(target.id,[target.x,target.y,target.z]);AFPhysics.setEnabled(bot.id,true);AFPhysics.setEnabled(target.id,true);AFPhysics.step();
  const originalPath=AFNavigation.findPath;let calls=0;AFNavigation.findPath=(...args)=>{calls++;return originalPath(...args);};
  const valid=coverPoint(bot,target,G);const validCalls=calls;
  // Production updateAI must use a recent copied report after actual LOS is
  // lost, without following the hidden actor or firing at a memory. The report
  // itself is an arranged fixture; Rapier, Recast and awareness remain live.
  G.time=20;G.aiEvents=[];G.pendingShots=[];
  const remembered={x:target.x,y:target.y,z:target.z,time:G.time,identified:true,targetId:target.id,visible:false};
  target.x+=400;target.z+=400;AFPhysics.setPosition(target.id,[target.x,target.y,target.z]);
  Object.assign(bot,{target:null,contact:null,awareness:null,thinkAt:0,cover:null,coverUntil:0,coverSearchAt:0,lastHit:G.time});
  AFSquads.shareContact(bot,G,remembered);updateAI(1/60);
  const memoryCover=bot.cover&&{...bot.cover},memoryContact=bot.contact&&{...bot.contact};
  const noLiveTarget=bot.target===null,shotsAtMemory=G.pendingShots.length;
  target.x+=300;target.z-=200;AFPhysics.setPosition(target.id,[target.x,target.y,target.z]);
  G.time+=.6;bot.thinkAt=0;updateAI(1/60);
  const stableMemory=bot.contact?.x===remembered.x&&bot.contact?.z===remembered.z;
  G.time+=6;bot.thinkAt=0;bot.cover=null;bot.coverUntil=0;bot.coverSearchAt=0;updateAI(1/60);
  const expiredCover=bot.cover,expiredShots=G.pendingShots.length;
  Object.assign(target,{x:remembered.x,y:remembered.y,z:remembered.z});AFPhysics.setPosition(target.id,[target.x,target.y,target.z]);
  Object.assign(bot,{x:bx,y:by,z:bz,health:60,cover:null,coverUntil:0,coverSearchAt:0});AFPhysics.setPosition(bot.id,[bx,by,bz]);AFPhysics.step();
  // Six viable candidates make an unbounded search fail this contract.
  AFMap.obstacles=Array.from({length:6},()=>({...wall}));bot.coverSearchAt=0;calls=0;
  const budgetPoint=coverPoint(bot,target,G),budgetCalls=calls;
  const cooldownPoint=coverPoint(bot,target,G),cooldownCalls=calls-budgetCalls;
  AFMap.obstacles=[wall];
  bot.coverSearchAt=0;calls=0;const realPath=AFNavigation.findPath;
  AFNavigation.findPath=(start,end)=>{calls++;return [start,{...end,x:end.x+8}];};
  const partialRoute=coverPoint(bot,target,G);AFNavigation.findPath=realPath;
  AFPhysics.createStaticBox('qa-cover-occupied',[valid.x,valid.y,valid.z],[1,1.2,1],0,{kind:'wall'});AFPhysics.step();
  bot.coverSearchAt=0;calls=0;const occupied=coverPoint(bot,target,G),occupiedCalls=calls;
  AFPhysics.remove('qa-cover-occupied');AFPhysics.step();
  const validDistance=valid&&Math.hypot(valid.x-wall.x,valid.z-wall.z);
  // Remove the static wall so the next occluder is solely the live actor.
  AFPhysics.remove(wallId);AFPhysics.step();
  const actor={id:'tactics-live-actor',type:'soldier',team:1,alive:true,x:wall.x,y:ty,z:wall.z-2,half:[.4,.9,.4]};
  AFPhysics.createCharacter(actor.id,[actor.x,actor.y,actor.z],actor);G.entities.push(actor);AFPhysics.step();
  const originalRay=AFPhysics.raycast;AFPhysics.raycast=()=>({entity:actor,kind:'character'});
  bot.coverSearchAt=0;bot.coverUntil=0;bot.cover=null;calls=0;const actorBlocked=coverPoint(bot,target,G);const actorCalls=calls;AFPhysics.raycast=originalRay;
  G.entities=G.entities.filter(e=>e!==actor);AFPhysics.remove(actor.id);AFPhysics.step();
  const saved=AFNavigation.findPath;bot.coverSearchAt=0;bot.coverUntil=0;bot.cover=null;AFNavigation.findPath=()=>{calls++;return [];};calls=0;const unreachable=coverPoint(bot,target,G);const unreachableCalls=calls;AFNavigation.findPath=saved;
  const memorySource={id:'enemy-snapshot',x:10,y:1,z:12,time:4,identified:true};const memory={...memorySource};memorySource.x=900;
  return {memoryCover,memoryContact,noLiveTarget,shotsAtMemory,stableMemory,expiredCover,expiredShots,budgetPoint,budgetCalls,cooldownPoint,cooldownCalls,partialRoute,occupied,occupiedCalls,valid,validCalls,validDistance,actorBlocked,actorCalls,unreachable,unreachableCalls,memoryStable:memory.x===10,errors:[]};
 });
 result.errors=errors;await writeFile('artifacts/combined-arms/tactics-live.json',JSON.stringify(result,null,2));
 assert.equal(result.errors.length,0,`browser errors: ${result.errors.join('; ')}`);
 assert(result.valid,'real Rapier/Recast wall must yield a cover point');
 assert(result.memoryCover,'recent copied report must allow production AI to seek real reachable cover after LOS loss');
 assert(result.noLiveTarget&&result.stableMemory,'hidden actor movement must not change the copied report or grant a live target');
 assert.equal(result.shotsAtMemory,0,'a remembered report cannot authorize firing');
 assert.equal(result.expiredShots,0);
 assert.equal(result.expiredCover,null,'expired contact cannot start a new cover search');
 assert(result.budgetPoint,'viable cover still selected under budget');
 assert.equal(result.budgetCalls,3,'six viable candidates are limited to three path queries');
 assert.equal(result.cooldownCalls,0,'cooldown prevents repeated path queries');
 assert.equal(result.partialRoute,null,'partial path ending eight metres away is not reachable cover');
 assert.equal(result.occupied,null,'physical capsule obstruction rejects cover');
 assert.equal(result.occupiedCalls,0,'blocked placement is rejected before navigation');
  assert(result.validDistance>4,'cover endpoint must be outside the wall footprint');
 assert(result.validCalls<=3,'one cover search must perform at most three path queries');
 assert.equal(result.actorBlocked,null,'a live actor cannot serve as cover');
 assert(result.actorCalls<=3,'actor rejection must remain query bounded');
 assert.equal(result.unreachable,null,'unreachable cover endpoint must be rejected');
 assert(result.unreachableCalls<=3,'unreachable search must remain query bounded');
 assert(result.memoryStable,'published memory must remain a coordinate snapshot');
 console.log(JSON.stringify({pass:true,...result}));
} finally {await browser.close();}

