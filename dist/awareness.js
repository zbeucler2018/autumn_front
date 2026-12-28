/* Fair infantry perception: projected-size recognition, Rapier LOS, memory, and sound. */
(function(root){
'use strict';
const VISION_RANGE=108, HALF_FOV_COS=Math.cos(Math.PI/3), MEMORY_SPAN=3.6, HEARING_SPAN=4.5;
// Gunfire gives a useful direction and rough area, never an exact enemy location.
// The estimate is deterministic so replays/tests remain stable, and its error is bounded.
const SOUND_ERROR_BOUND=12, SOUND_GRID=4;
const PROJECTED_HEIGHT=340*.67*1.8, RECOGNIZABLE_PIXELS=4.5, RECOGNIZABLE_CONFIDENCE=.55, REACTION_DELAY=.42;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.z||0)-(b.z||0));
const headingDot=(e,t)=>{const dx=t.x-e.x,dz=t.z-e.z,d=Math.hypot(dx,dz)||1;return (dx*Math.sin(e.heading||0)+dz*Math.cos(e.heading||0))/d};
function hasLOS(e,t,range=VISION_RANGE){
 const dx=t.x-e.x,dy=(t.y+(t.type==='soldier'?.35:(t.half?.[1]||.8)))-(e.y+(e.crouch?.32:.55)),dz=t.z-e.z,d=Math.hypot(dx,dy,dz);
 if(d>range)return false;const hit=AFPhysics.raycast([e.x,e.y+(e.crouch?.32:.55),e.z],unit([dx,dy,dz]),d+.5,e.id);return hit?.entity===t||!hit;
}
function exposure(e,t){const d=Math.max(1,distance(e,t));const pixels=PROJECTED_HEIGHT/d*(e.crouch?.88:1)*(e.speed>2?.86:1)*(t.crouch?.82:1);const score=clamp((pixels-1.7)/(RECOGNIZABLE_PIXELS-1.7),0,1);return {pixels,score};}
function init(G){if(G._aiLastTime!=null&&G.time<G._aiLastTime){G.aiEvents=[];G.aiAwarenessReady=false;}if(!G.aiEvents)G.aiEvents=[];if(!G.aiNoiseSeq)G.aiNoiseSeq=0;G._aiLastTime=G.time;G.aiAwarenessReady=true;return G;}
function recordShot(source,G=AFGame,kind='rifle'){if(!source||!G)return null;init(G);const event={id:++G.aiNoiseSeq,sourceId:source.id,team:source.team,x:source.x,y:source.y,z:source.z,time:G.time,radius:source.player?82:(kind==='vehicle'?125:105),kind};G.aiEvents.push(event);if(G.aiEvents.length>64)G.aiEvents.splice(0,G.aiEvents.length-64);return event;}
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
function remember(e,t,G,heard=false){const a=e.awareness||(e.awareness={memory:new Map(),heard:null,lastContactAt:-Infinity});if(!a.memorySystem&&globalThis.AFYukaMemory){a.memorySystem=new AFYukaMemory.MemorySystem(e);a.memorySystem.memorySpan=MEMORY_SPAN;}let r=a.memorySystem?.getRecord(t);if(!r){r={id:t.id,entity:t,lastSeenTime:-Infinity,lastSensedPosition:{x:t.x,y:t.y,z:t.z},lastSensedHeading:t.heading||0,lastSensedHealth:t.health,visible:false,confidence:0};if(a.memorySystem){a.memorySystem.createRecord(t);r=a.memorySystem.getRecord(t);r.id=t.id;r.confidence=0;}}if(a.memory&&!a.memorySystem)a.memory.set(t.id,r);const metric=heard?{pixels:0,score:.18}:exposure(e,t);const staleVision=!heard&&G.time-(r.lastSeenTime??-Infinity)>.8;if(!heard&&(r.firstVisibleAt==null||staleVision))r.firstVisibleAt=G.time;r.entity=t;r.lastSensedPosition={x:t.x,y:t.y,z:t.z};r.lastSensedHeading=t.heading||0;r.lastSensedHealth=t.health;r.visible=!heard;r.lastSeenTime=G.time;r.timeLastSensed=G.time;r.pixels=metric.pixels;r.recognitionScore=metric.score;r.confidence=heard?Math.max((r.confidence||0)*.72,.18):Math.min(1,(r.confidence||0)*.48+metric.score*.62);r.recognizable=heard?false:(r.confidence>=RECOGNIZABLE_CONFIDENCE&&G.time-r.firstVisibleAt>=REACTION_DELAY);r.source=heard?'sound':'vision';a.lastContactAt=G.time;return r;}
function purge(e,G){const a=e.awareness;if(!a)return;if(a.memorySystem){for(const r of [...a.memorySystem.records])if(G.time-(r.lastSeenTime??r.timeLastSensed)>MEMORY_SPAN)a.memorySystem.deleteRecord(r.entity);}else for(const [id,r] of a.memory)if(G.time-r.lastSeenTime>MEMORY_SPAN)a.memory.delete(id);if(a.heard&&G.time-a.heard.time>HEARING_SPAN)a.heard=null;}
function records(a){return a.memorySystem?.records||[...a.memory.values()];}
function canFire(e,t,G=AFGame){const r=e.awareness&&records(e.awareness).find(x=>x.entity===t);return !!t?.alive&&!!r?.recognizable&&headingDot(e,t)>=HALF_FOV_COS&&hasLOS(e,t,VISION_RANGE)&&G.time-(r.lastSeenTime??-Infinity)<=.6;}
function stepBot(e,G=AFGame){init(G);const a=e.awareness||(e.awareness={memory:new Map(),heard:null,lastContactAt:-Infinity});purge(e,G);const targets=e.classId==='engineer'&&e.rocketAmmo>0?[...G.entities,...(G.vehicles||[]).filter(v=>v.occupant)]:G.entities;const candidates=targets.filter(t=>t.alive&&t.team!==e.team&&!t.vehicle&&t!==e&&distance(e,t)<=VISION_RANGE&&headingDot(e,t)>=HALF_FOV_COS).sort((x,y)=>distance(e,x)-distance(e,y));let visible=null;for(const t of candidates.slice(0,6)){if(!hasLOS(e,t))continue;const r=remember(e,t,G,false);if(r.recognizable){visible=t;break;}}
 if(!visible){const t=G.entities.find(t=>t.alive&&t.team!==e.team&&t.spottedBy===e.team&&t.spottedPosition&&G.time-t.spottedPosition.time<=HEARING_SPAN&&distance(e,t.spottedPosition)<=VISION_RANGE);if(t)a.heard={...t.spottedPosition,kind:'spot'};}
 const recentNoise=(G.aiEvents||[]).filter(n=>n.sourceId!==e.id&&n.team!==e.team&&G.time-n.time<=HEARING_SPAN&&distance(e,n)<=n.radius).sort((x,y)=>y.time-x.time)[0];if(recentNoise)a.heard=soundEstimate(e,recentNoise);
 a.visible=visible;a.target=visible;a.focus=visible?{x:visible.x,y:visible.y,z:visible.z,entity:visible,visible:true,time:G.time}:null;
 if(!visible){const own=records(a).filter(r=>r.entity?.alive&&r.entity.team!==e.team&&G.time-(r.lastSeenTime??r.timeLastSensed)<=MEMORY_SPAN).sort((x,y)=>(y.lastSeenTime??y.timeLastSensed)-(x.lastSeenTime??x.timeLastSensed))[0];if(own)a.focus={x:own.lastSensedPosition.x,y:own.lastSensedPosition.y,z:own.lastSensedPosition.z,entity:own.entity,visible:false,time:own.lastSeenTime,confidence:own.confidence};else if(a.heard)a.focus={x:a.heard.x,y:a.heard.y,z:a.heard.z,entity:null,visible:false,time:a.heard.time,confidence:.18};}
 if(root.AFSquads?.shareContact)root.AFSquads.shareContact(e,G,a.focus);return visible;}
function contact(e){return e.awareness?.focus||null;}
root.AFAwareness={VISION_RANGE,HALF_FOV_COS,MEMORY_SPAN,HEARING_SPAN,REACTION_DELAY,SOUND_ERROR_BOUND,SOUND_GRID,PROJECTED_HEIGHT,RECOGNIZABLE_PIXELS,RECOGNIZABLE_CONFIDENCE,init,recordShot,hasLOS,canFire,stepBot,contact};
})(globalThis);
