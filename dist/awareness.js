/* Fair infantry perception: projected-size recognition, Rapier LOS, memory, and sound. */
(function(root){
'use strict';
const VISION_RANGE=108, HALF_FOV_COS=Math.cos(Math.PI/3), MEMORY_SPAN=3.6, HEARING_SPAN=4.5;
// Gunfire gives a useful direction and rough area, never an exact enemy location.
// The estimate is deterministic so replays/tests remain stable, and its error is bounded.
const SOUND_ERROR_BOUND=12, SOUND_GRID=4;
// Heights measured from the approved CPU-skinned mesh, not the capsule.
// Recognition follows the active world framebuffer, never sniper zoom.
const STANDING_HEIGHT=1.765, CROUCH_HEIGHT=1.118, PIXEL_FOCAL=340*.67;
const PROJECTED_HEIGHT=PIXEL_FOCAL*STANDING_HEIGHT, RECOGNIZABLE_PIXELS=6.5, RECOGNIZABLE_CONFIDENCE=.55, REACTION_DELAY=.42;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.z||0)-(b.z||0));
const headingDot=(e,t)=>{const dx=t.x-e.x,dz=t.z-e.z,d=Math.hypot(dx,dz)||1;return (dx*Math.sin(e.heading||0)+dz*Math.cos(e.heading||0))/d};
function hasLOS(e,t,range=VISION_RANGE){
 const dx=t.x-e.x,dy=(t.y+(t.type==='soldier'?.35:(t.half?.[1]||.8)))-(e.y+(e.crouch?.32:.55)),dz=t.z-e.z,d=Math.hypot(dx,dy,dz);
 if(d>range)return false;const hit=AFPhysics.raycast([e.x,e.y+(e.crouch?.32:.55),e.z],unit([dx,dy,dz]),d+.5,e.id);return hit?.entity===t||!hit;
}
function exposure(e,t,G){
 const d=Math.max(1,Math.hypot(t.x-e.x,t.y-e.y,t.z-e.z));
 const infantry=t.type==='soldier'||!t.type;
 const height=infantry?(t.crouch?CROUCH_HEIGHT:STANDING_HEIGHT):Math.max(1.8,2*(t.half?.[1]||1));
 const pixels=clamp(G?.renderHeight||340,120,340)*.67*height/d;
 const eligible=pixels>=RECOGNIZABLE_PIXELS;
 const score=eligible?clamp((pixels-RECOGNIZABLE_PIXELS)/(10-RECOGNIZABLE_PIXELS),0,1):0;
 // Motion and a visible muzzle report help interpret a silhouette, but cannot
 // turn an unreadably small target into a recognized combatant.
 const targetMotion=clamp((t.speed||0)/4,0,1), observerMotion=clamp((e.speed||0)/5,0,1);
 const firing=G&&G.time-(t.lastShot??-Infinity)<.35;
 const delay=Math.max(REACTION_DELAY,(1.8-1.38*score)*(1-.18*targetMotion-(firing?.12:0))*(1+.25*observerMotion));
 return {pixels,score,eligible,delay,height};
}
function init(G){if(G._aiLastTime!=null&&G.time<G._aiLastTime){G.aiEvents=[];G.aiAwarenessReady=false;}if(!G.aiEvents)G.aiEvents=[];if(!G.aiNoiseSeq)G.aiNoiseSeq=0;G._aiLastTime=G.time;G.aiAwarenessReady=true;return G;}
function recordShot(source,G=AFGame,kind='rifle'){if(!source||!G)return null;init(G);const event={id:++G.aiNoiseSeq,sourceId:source.id,team:source.team,x:source.x,y:source.y,z:source.z,time:G.time,radius:source.player?82:(kind==='vehicle'?125:105),kind};G.aiEvents.push(event);if(G.aiEvents.length>64)G.aiEvents.splice(0,G.aiEvents.length-64);return event;}
// Threat reactions convey a local event, never a hidden attacker's live position.
function localThreat(e,point,G,duration=1.8){
 if(!e.alive||e.player||e.vehicle)return;
 const event={id:++G.aiNoiseSeq,x:point[0],y:point[1],z:point[2],time:G.time,kind:'danger'};
 e.dangerContact=soundEstimate(e,event);e.suppressedUntil=Math.max(e.suppressedUntil||0,G.time+duration);e.thinkAt=Math.min(e.thinkAt||0,G.time);
}
function recordExplosion(point,radius,G){
 init(G);const event={id:++G.aiNoiseSeq,sourceId:null,team:null,x:point[0],y:point[1],z:point[2],time:G.time,radius:Math.min(140,Math.max(45,radius*4)),kind:'explosion'};
 G.aiEvents.push(event);if(G.aiEvents.length>64)G.aiEvents.shift();
 for(const e of G.entities)if(e.alive&&Math.hypot(e.x-point[0],e.y-point[1],e.z-point[2])<Math.max(12,radius*1.8))localThreat(e,point,G,2.2);
}
function recordNearMiss(a,b,source,G){
 init(G);const delta=b.map((v,i)=>v-a[i]),length2=delta.reduce((n,v)=>n+v*v,0);if(length2<1)return;
 for(const e of G.entities){if(!e.alive||e.team===source.team||e.player||e.vehicle)continue;
  const p=[e.x,e.y+.35,e.z],t=clamp(p.reduce((n,v,i)=>n+(v-a[i])*delta[i],0)/length2,0,1),q=a.map((v,i)=>v+delta[i]*t);
  if(Math.hypot(...p.map((v,i)=>v-q[i]))>2.2)continue;
  const v=p.map((x,i)=>x-q[i]),d=Math.hypot(...v),hit=d>1e-4?AFPhysics.raycast(q,v,d,source.id,{ignoreKinds:['character','debris']}):null;
  if(!hit)localThreat(e,q,G,1.4);
 }
}
function recordCasualty(casualty,G){
 init(G);for(const e of G.entities){if(!e.alive||e===casualty||e.team!==casualty.team||distance(e,casualty)>14)continue;
  if(hasLOS(e,casualty,16))localThreat(e,[casualty.x,casualty.y,casualty.z],G,1.6);
 }
}
function soundEstimate(listener,event){
 let seed=2166136261>>>0;for(const c of `${event.id}:${listener.id}`){seed^=c.charCodeAt(0);seed=Math.imul(seed,16777619)>>>0;}
 const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const dx=event.x-listener.x,dz=event.z-listener.z,actual=Math.hypot(dx,dz)||1;
 const angle=Math.atan2(dx,dz)+(next()-.5)*.10;
 const radius=Math.max(0,actual+(next()-.5)*6);
 const rawX=listener.x+Math.sin(angle)*radius,rawZ=listener.z+Math.cos(angle)*radius;
 const x=Math.round(rawX/SOUND_GRID)*SOUND_GRID,z=Math.round(rawZ/SOUND_GRID)*SOUND_GRID;
 return {x,y:event.y,z,time:event.time,kind:event.kind,approximate:true,error:Math.hypot(x-event.x,z-event.z),errorBound:SOUND_ERROR_BOUND};
}
function remember(e,t,G,heard=false){
 const a=e.awareness||(e.awareness={memory:new Map(),heard:null,lastContactAt:-Infinity});
 if(!a.memorySystem&&globalThis.AFYukaMemory){a.memorySystem=new AFYukaMemory.MemorySystem(e);a.memorySystem.memorySpan=MEMORY_SPAN;}
 let r=a.memorySystem?.getRecord(t)||a.memory?.get(t.id);
 if(!r){r={id:t.id,entity:t,entityId:t.id,entityType:t.type,team:t.team,lastSeenTime:-Infinity,lastSensedPosition:{x:t.x,y:t.y,z:t.z},visible:false,confidence:0};if(a.memorySystem){a.memorySystem.createRecord(t);r=a.memorySystem.getRecord(t);r.id=t.id;r.entityId=t.id;r.entityType=t.type;r.team=t.team;r.confidence=0;}else a.memory.set(t.id,r);}
 const metric=exposure(e,t,G), previous=r.lastSeenTime??-Infinity;
 const staleVision=G.time-previous>.8||!r.visible;
 if(staleVision){r.firstVisibleAt=G.time;r.exposureTime=0;}
 // Time, not number of perception calls, determines recognition. A staggered
 // bot can accumulate only the continuously visible interval since its last scan.
 const elapsed=staleVision?0:clamp(G.time-previous,0,.8);
 r.exposureTime=metric.eligible?(r.exposureTime||0)+elapsed/metric.delay:0;
 // Keep the live entity only as an internal lookup key. Anything published to
 // a squad is copied from this value snapshot, so a later move or respawn
 // cannot rewrite a contact that was already shared.
 r.entity=t;r.entityId=t.id;r.entityType=t.type;r.team=t.team;r.lastSensedPosition={x:t.x,y:t.y,z:t.z};r.lastSensedHeading=t.heading||0;r.lastSensedHealth=t.health;r.visible=!heard;r.lastSeenTime=G.time;r.timeLastSensed=G.time;
 r.pixels=metric.pixels;r.recognitionScore=metric.score;r.recognitionDelay=metric.delay;
 r.confidence=heard?.18:clamp(r.exposureTime*RECOGNIZABLE_CONFIDENCE,0,1);
 r.recognizable=!heard&&metric.eligible&&r.exposureTime>=1;r.source=heard?'sound':'vision';if(r.recognizable){r.identified=true;r.identifiedAt=G.time;r.identifiedPosition={x:t.x,y:t.y,z:t.z};a.lastContactAt=G.time;}return r;
}
function purge(e,G){const a=e.awareness;if(!a)return;if(a.memorySystem){for(const r of [...a.memorySystem.records])if(G.time-(r.lastSeenTime??r.timeLastSensed)>MEMORY_SPAN)a.memorySystem.deleteRecord(r.entity);}else for(const [id,r] of a.memory)if(G.time-r.lastSeenTime>MEMORY_SPAN)a.memory.delete(id);if(a.heard&&G.time-a.heard.time>HEARING_SPAN)a.heard=null;}
function records(a){return a.memorySystem?.records||[...a.memory.values()];}
function snapshotContact(c){if(!c||!Number.isFinite(c.x)||!Number.isFinite(c.z))return null;return {x:c.x,y:Number.isFinite(c.y)?c.y:0,z:c.z,time:Number.isFinite(c.time)?c.time:-Infinity,targetId:c.identified===true?c.targetId:undefined,identified:c.identified===true,approximate:c.approximate===true,visible:c.visible===true,confidence:Number.isFinite(c.confidence)?c.confidence:0};}
function canFire(e,t,G=AFGame){const r=e.awareness&&records(e.awareness).find(x=>x.entity===t);return !!t?.alive&&!!r?.recognizable&&exposure(e,t,G).eligible&&headingDot(e,t)>=HALF_FOV_COS&&hasLOS(e,t,VISION_RANGE)&&G.time-(r.lastSeenTime??-Infinity)<=.6;}
function stepBot(e,G=AFGame){init(G);const a=e.awareness||(e.awareness={memory:new Map(),heard:null,lastContactAt:-Infinity});purge(e,G);const scanned=new Set();const targets=e.classId==='engineer'&&e.rocketAmmo>0?[...G.entities,...(G.vehicles||[]).filter(v=>v.occupant)]:G.entities;const candidates=targets.filter(t=>t.alive&&t.team!==e.team&&!t.vehicle&&t!==e&&distance(e,t)<=VISION_RANGE&&headingDot(e,t)>=HALF_FOV_COS).sort((x,y)=>distance(e,x)-distance(e,y));let visible=null;for(const t of candidates.slice(0,6)){if(!exposure(e,t,G).eligible||!hasLOS(e,t))continue;scanned.add(t);const r=remember(e,t,G,false);if(r.recognizable){visible=t;break;}}
 for(const r of records(a))if(!scanned.has(r.entity)){r.visible=false;r.recognizable=false;r.exposureTime=0;}
 if(!visible){const t=G.entities.find(t=>t.alive&&t.team!==e.team&&t.spottedBy===e.team&&t.spottedPosition&&G.time-t.spottedPosition.time<=HEARING_SPAN&&distance(e,t.spottedPosition)<=VISION_RANGE);if(t)a.heard={...t.spottedPosition,kind:'spot'};}
 const recentNoise=(G.aiEvents||[]).filter(n=>n.sourceId!==e.id&&n.team!==e.team&&G.time-n.time<=HEARING_SPAN&&distance(e,n)<=n.radius).sort((x,y)=>y.time-x.time)[0];if(recentNoise)a.heard=soundEstimate(e,recentNoise);
 a.visible=visible;a.target=visible;a.focus=visible?{x:visible.x,y:visible.y,z:visible.z,targetId:visible.id,identified:true,visible:true,time:G.time}:null;
 if(!visible){const own=records(a).filter(r=>r.identified&&G.time-r.identifiedAt<=MEMORY_SPAN).sort((x,y)=>y.identifiedAt-x.identifiedAt)[0];if(own)a.focus={...own.identifiedPosition,targetId:own.id,identified:true,visible:false,time:own.identifiedAt,confidence:own.confidence};else if(a.heard)a.focus={x:a.heard.x,y:a.heard.y,z:a.heard.z,approximate:true,visible:false,time:a.heard.time,confidence:.18};}
 if(root.AFSquads?.shareContact)root.AFSquads.shareContact(e,G,a.focus);return visible;}
function contact(e){return e.awareness?.focus||null;}
root.AFAwareness={VISION_RANGE,HALF_FOV_COS,MEMORY_SPAN,HEARING_SPAN,REACTION_DELAY,SOUND_ERROR_BOUND,SOUND_GRID,PROJECTED_HEIGHT,STANDING_HEIGHT,CROUCH_HEIGHT,exposure,RECOGNIZABLE_PIXELS,RECOGNIZABLE_CONFIDENCE,init,recordShot,recordExplosion,recordNearMiss,recordCasualty,hasLOS,canFire,stepBot,contact,snapshotContact};
})(globalThis);
