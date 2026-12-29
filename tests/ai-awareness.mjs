// Deterministic perception/squad checks with real Rapier raycasts and delayed observations.
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
await import('../dist/physics.js');
Object.assign(globalThis,{unit(a){const l=Math.hypot(...a)||1;return a.map(v=>v/l)},clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),AFMap:{obstacles:[]}});
vm.runInThisContext(await readFile('dist/vendor/yuka-memory.js','utf8'));
vm.runInThisContext(await readFile('dist/awareness.js','utf8'));
vm.runInThisContext(await readFile('dist/squads.js','utf8'));
const P=AFPhysics;await P.init({RAPIER:R});
const bot={id:'b',index:1,type:'soldier',team:0,alive:true,x:0,y:.935,z:0,heading:0,crouch:false,speed:0};
const front={id:'front',type:'soldier',team:1,alive:true,x:0,y:.935,z:40,heading:Math.PI,crouch:false};
const side={id:'side',type:'soldier',team:1,alive:true,x:40,y:.935,z:0,heading:Math.PI};
const back={id:'back',type:'soldier',team:1,alive:true,x:0,y:.935,z:-40,heading:Math.PI};
const far={id:'far',type:'soldier',team:1,alive:true,x:0,y:.935,z:120,heading:Math.PI};
const G=globalThis.AFGame={entities:[bot,front,side,back,far],time:0,aiEvents:[],objectives:[]};
for(const e of G.entities)P.createCharacter(e.id,[e.x,e.y,e.z],e);P.step();
assert.equal(AFAwareness.stepBot(bot,G),null,'first visual observation waits for reaction delay');G.time=.5;assert.equal(AFAwareness.stepBot(bot,G),front,'front target becomes recognizable after reaction delay');
const first=bot.awareness.memorySystem.records.find(r=>r.entity===front);assert(first&&first.confidence>=AFAwareness.RECOGNIZABLE_CONFIDENCE,'close target accumulates recognition confidence');assert(first.pixels>AFAwareness.RECOGNIZABLE_PIXELS,'close target has readable projected size');
// Subpixel camouflage is a hard rejection, not confidence accumulated forever.
front.x=0;front.z=107;bot.awareness=undefined;G.time=1;
for(let i=0;i<20;i++){G.time+=.2;assert.equal(AFAwareness.stepBot(bot,G),null,'under-floor infantry never recognized');assert.equal(AFAwareness.canFire(bot,front,G),false);}
assert.equal(bot.awareness.memorySystem?.records.find(r=>r.entity===front),undefined,'unreadable target creates no exact visual memory');
// Seven-pixel silhouette requires sustained attention rather than two quick scans.
front.z=AFAwareness.PROJECTED_HEIGHT/7;bot.awareness=undefined;G.time=6;
assert.equal(AFAwareness.stepBot(bot,G),null);G.time=6.5;assert.equal(AFAwareness.stepBot(bot,G),null);
G.time=7;assert.equal(AFAwareness.stepBot(bot,G),null);G.time=7.5;assert.equal(AFAwareness.stepBot(bot,G),null);
G.time=7.8;assert.equal(AFAwareness.stepBot(bot,G),front);assert.equal(AFAwareness.canFire(bot,front,G),true);
const lastZ=front.z;
// A moved target leaves an old last-known snapshot, never an omniscient live position.
front.x=0;front.z=-40;G.time=8;AFAwareness.stepBot(bot,G);assert.equal(bot.awareness.focus.targetId,front.id);assert.equal(bot.awareness.focus.entity,undefined);assert.equal(bot.awareness.focus.z,lastZ,'lost contact keeps the last sensed position');G.time=12;AFAwareness.stepBot(bot,G);assert.equal(bot.awareness.focus,null,'visual memory expires');
// FOV and range boundaries.
front.x=0;front.z=-40;G.time=7;assert.equal(AFAwareness.stepBot(bot,G),null,'behind target is outside FOV');front.x=40;front.z=0;G.time=8;assert.equal(AFAwareness.stepBot(bot,G),null,'side target is outside FOV');front.x=0;front.z=120;G.time=9;assert.equal(AFAwareness.stepBot(bot,G),null,'target beyond fair visual range is not acquired');
// Occlusion must not create visual memory, and sound is a bounded approximate location.
front.x=0;front.z=40;const wall=P.world.createCollider(R.ColliderDesc.cuboid(2,2,.25).setTranslation(0,1,20));P.step();G.time=10;assert.equal(AFAwareness.stepBot(bot,G),null,'Rapier obstacle blocks LOS');const unseen={id:'unseen',index:4,type:'soldier',team:1,alive:true,x:2,y:.935,z:40,heading:Math.PI};G.entities.push(unseen);P.createCharacter(unseen.id,[unseen.x,unseen.y,unseen.z],unseen);assert.equal(AFAwareness.stepBot(bot,G),null,'never-seen occluded target is not acquired');assert.equal(bot.awareness.memorySystem.records.find(r=>r.entity===unseen),undefined,'never-seen occluded enemy creates no visual memory');P.world.removeCollider(wall,true);P.step();
const listener={id:'l',index:2,type:'soldier',team:1,alive:true,x:3,y:.935,z:40,heading:Math.PI};G.entities.push(listener);P.createCharacter(listener.id,[listener.x,listener.y,listener.z],listener);AFAwareness.recordShot(front,G,'rifle');AFAwareness.stepBot(listener,G);assert.equal(listener.awareness.heard,null,'friendly fire is not treated as enemy contact');AFAwareness.recordShot(bot,G,'rifle');AFAwareness.stepBot(listener,G);const heard=listener.awareness.heard;assert(heard?.approximate,'enemy sound is marked approximate');assert(heard.error<=AFAwareness.SOUND_ERROR_BOUND,'heard position stays within bounded sound error');assert(Math.abs(heard.x%AFAwareness.SOUND_GRID)<1e-9,'heard x is quantized');assert(Math.abs(heard.z%AFAwareness.SOUND_GRID)<1e-9,'heard z is quantized');
const enemy={id:'e',index:3,type:'soldier',team:0,alive:true,x:4,y:.935,z:40,heading:0};G.entities.push(enemy);P.createCharacter(enemy.id,[enemy.x,enemy.y,enemy.z],enemy);AFSquads.init(G);AFSquads.update(G,1/60);assert(['leader','support','assault','scout'].includes(listener.squadRole));assert.match(listener.squadId,/^1-/);
// Recon intel is a timestamped observation, never a live through-wall tracker.
const scout={id:'scout',team:0,alive:true,x:0,y:1,z:0,heading:0};
const hidden={id:'hidden',team:1,alive:true,x:500,y:1,z:500,spottedBy:0,spottedPosition:{x:0,y:1,z:20,time:20}};
const intel={entities:[scout,hidden],time:20,aiEvents:[],objectives:[]};AFAwareness.stepBot(scout,intel);assert.equal(scout.awareness.focus.z,20);hidden.z=700;intel.time=21;AFAwareness.stepBot(scout,intel);assert.equal(scout.awareness.focus.z,20,'spot remains at observed position');intel.time=26;AFAwareness.stepBot(scout,intel);assert.equal(scout.awareness.focus,null,'spot intel expires');
console.log(JSON.stringify({pass:true,visionRange:AFAwareness.VISION_RANGE,projectedHeight:AFAwareness.PROJECTED_HEIGHT,recognizablePixels:AFAwareness.RECOGNIZABLE_PIXELS,memorySpan:AFAwareness.MEMORY_SPAN,hearingSpan:AFAwareness.HEARING_SPAN,squads:[...new Set(G.entities.map(e=>e.squadId))]}));
