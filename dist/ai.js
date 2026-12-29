/* Recast routes, fair staggered perception, squad memory, cover, and ticket-driven respawns. */
function lineOfSight(e,t){
 if(!e||!t)return false;
 if(globalThis.AFAwareness?.hasLOS)return AFAwareness.hasLOS(e,t,AFAwareness.VISION_RANGE||108);
 let a=[e.x,e.y+(e.crouch?.32:.55),e.z],b=[t.x,t.y+.35,t.z],dist=Math.hypot(...add(b,a,-1));let hit=AFPhysics.raycast(a,unit(add(b,a,-1)),dist+.5,e.id);return hit?.entity===t||(!hit&&dist<108);
}
function botGoal(e){const G=AFGame;const assigned=e.vehicleAssignment;if(assigned?.alive&&!assigned.occupant)return {x:assigned.x,y:assigned.y,z:assigned.z,owner:e.team,vehicleGoal:true};if(G.gameMode==='sandbox'){const c=e.awareness?.focus;return c?{x:c.x,y:c.y,z:c.z,owner:-1}:{x:e.x,y:e.y,z:e.z,owner:e.team};}if(e.reserve<5){const supply=G.objectives.filter(o=>o.owner===e.team).sort((a,b)=>Math.hypot(e.x-a.x,e.z-a.z)-Math.hypot(e.x-b.x,e.z-b.z));if(supply.length)return supply[0];}if(e.squadPoint)return G.objectives.find(o=>Math.hypot(o.x-e.squadPoint.x,o.z-e.squadPoint.z)<1)||{x:e.squadPoint.x,y:e.squadPoint.y,z:e.squadPoint.z,owner:-1};let scored=G.objectives.map((o,i)=>{let d=Math.hypot(e.x-o.x,e.z-o.z),friendly=G.entities.filter(a=>a.alive&&a.team===e.team&&a.goal?.id===o.id).length;return {o,c:d+(o.owner===e.team?135:0)+friendly*19,i}}).sort((a,b)=>a.c-b.c||a.i-b.i);return scored[0]?.o||G.objectives[0]}
// Navigation vertices and explicit squad orders use floor coordinates; bodies use capsule centres.
function botPath(e,x,z,y){const end={x,y:y??ground(x,z),z};let path=AFNavigation.findPath({x:e.x,y:e.y-(e.crouch?.54:.935),z:e.z},end);e.path=path;e.waypoint=1;const inside=globalThis.AFBuildings?.buildings?.some(b=>globalThis.AFBuildings.contains(b,end,.5));e.pathAt=AFGame.time+(inside?16:2+Math.random()*2);e.pathTarget={x,z};}
// Candidate discovery is cheap; physical visibility and path queries have a
// strict per-search budget. Existing Recast/Rapier remain the authorities.
function coverPoint(e,target,G){
 if(!target||!globalThis.AFMap?.obstacles)return null;
 if(G.time<(e.coverSearchAt??-Infinity))return e.coverUntil>G.time?e.cover:null;
 e.coverSearchAt=G.time+1.8+((e.index||0)%5)*.11;
 const nearby=AFMap.obstacles.filter(o=>(o.h||0)>=1.1&&Math.hypot(o.x-e.x,o.z-e.z)<36)
  .sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z)).slice(0,6);
 const candidates=[];let pathQueries=0;
 for(const o of nearby){
  const dx=o.x-target.x,dz=o.z-target.z,len=Math.hypot(dx,dz)||1;
  const reach=Math.hypot(o.w||0,o.d||0)*.5+1.1;
  const p={x:o.x+dx/len*reach,z:o.z+dz/len*reach};
  const floorY=ground(p.x,p.z),bodyHeight=e.crouch?.54:.935;
  p.y=floorY+.935;
  if(floorY<1.5||!AFPhysics.canPlaceCharacter(e.id,[p.x,floorY+bodyHeight+.04,p.z]))continue;
  if(globalThis.AFBuildings?.buildings?.some(b=>AFBuildings.contains(b,p,.45)))continue;
  // A crouched eye must be screened by persistent world geometry. Soldiers,
  // moving vehicles and debris cannot stand in for a useful cover surface.
  const eye=[p.x,floorY+.85,p.z],targetEye=[target.x,target.y+(target.crouch?.32:.55),target.z],delta=add(targetEye,eye,-1);
  const ray=AFPhysics.raycast(eye,delta,Math.hypot(...delta),e.id);
  if(!ray||!['obstacle','terrain'].includes(ray.kind)||ray.entity?.alive)continue;
  if(pathQueries++>=3)break;
  const floor={x:p.x,y:floorY,z:p.z};
  const route=AFNavigation.findPath({x:e.x,y:e.y-bodyHeight,z:e.z},floor);
  const end=route?.at(-1);
  if(!end||Math.hypot(end.x-p.x,end.z-p.z)>1.8||Math.abs(end.y-floorY)>1.2)continue;
  const cost=route.reduce((sum,q,i)=>sum+(i?Math.hypot(q.x-route[i-1].x,q.z-route[i-1].z):0),0);
  candidates.push({p,cost});
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 return candidates[0]?.p||null;
}
function updateAI(dt){const G=AFGame;globalThis.AFAwareness?.init?.(G);globalThis.AFSquads?.init?.(G);globalThis.AFSquads?.update?.(G,dt);
 for(let i=1;i<G.entities.length;i++){
  const e=G.entities[i];
  if(!e.alive){if(G.gameMode!=='sandbox'&&AFEconomy.canRespawn(G,e.team)&&G.time-e.deadAt>6&&globalThis.AFAircraftAI?.canRespawnPilot?.(e,G)!==false)spawnSoldier(e);continue}
  if(e.vehicle)continue;
  if(e.vehicleAssignment&&(!e.vehicleAssignment.alive||e.vehicleAssignment.occupant))e.vehicleAssignment=null;
  tickWeapon(e,dt);
  // A direct target is valid only for the short perception interval that produced it.
  if(e.target&&globalThis.AFAwareness&&!AFAwareness.canFire(e,e.target,G))e.target=null;
  if(G.time>e.thinkAt){
   e.thinkAt=G.time+.35+(i%5)*.04;
   if(!e.goal||G.time>e.goalAt){e.goal=botGoal(e);e.goalAt=G.time+7+(i%6)*.4}
   const previousTarget=e.target;
   if(globalThis.AFAwareness?.stepBot)e.target=AFAwareness.stepBot(e,G);
   else {const legacy=G.entities.filter(t=>t.alive&&t.team!==e.team&&!t.vehicle&&Math.hypot(t.x-e.x,t.z-e.z)<108).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z));e.target=legacy.slice(0,4).find(t=>lineOfSight(e,t))||null;}
   e.contact=globalThis.AFSquads?.contactFor?.(e,G)||e.awareness?.focus||null;
   if(e.target!==previousTarget){e.aimReadyAt=G.time+.18+(i%4)*.035;e.combatMode='aim';e.tacticAt=G.time+1.3+(i%5)*.23;}
   globalThis.AFEquipment?.botUse?.(e,G);
   const recentlyHit=G.time-(e.lastHit??-Infinity)<1.35;
   // A recent copied contact can justify taking cover after LOS is lost. It
   // never grants firing permission or follows the hidden actor's live state.
   const recentContact=e.contact&&G.time-(e.contact.time??-Infinity)<4.6;
   const danger=e.dangerContact&&G.time-e.dangerContact.time<2.5?e.dangerContact:null;
   const threat=e.target||(recentContact?e.contact:null)||danger;
   const underFire=threat&&(recentlyHit||e.health<70||e.suppressedUntil>G.time);
   if(underFire){
    const cover=coverPoint(e,threat,G);
    if(cover){e.cover=cover;e.coverUntil=G.time+3.2;if(recentlyHit)e.suppressedUntil=e.lastHit+1.35;}
    else if(G.time>=(e.repositionUntil||0)){const side=i%2?1:-1;e.repositionPoint={x:e.x+Math.cos(e.heading||0)*side*7,y:e.y,z:e.z-Math.sin(e.heading||0)*side*7};e.repositionUntil=G.time+2.5;if(recentlyHit)e.suppressedUntil=e.lastHit+1.35;}
   }
  }
  const buildings=globalThis.AFBuildings;
  const goalInside=!!e.goal&&!!buildings?.buildings?.some(b=>buildings.contains(b,e,0)||buildings.contains(b,e.goal,0.5));
  const upperFloor=!!e.goal&&e.goal.y!=null&&Math.abs(e.goal.y-(ground(e.goal.x,e.goal.z)+1))>.55;
  const holding=e.squadOrder==='defend'||e.squadOrder==='reinforce';
  const assaultMove=e.squadOrder==='engage'&&e.squadObjective&&e.squadObjective.owner!==e.team&&e.squadRole!=='support';
  const assaultPoint=assaultMove?(e.squadApproach||e.squadObjective):null;
  const formationOffset=e.goal?.vehicleGoal||goalInside||upperFloor||holding?0:4;
  let tx=(e.goal?.x??0)+Math.sin(i*2.4)*formationOffset,tz=(e.goal?.z??0)+Math.cos(i*2.4)*formationOffset,velocity=3.6,wantsCrouch=false;
  if(goalInside)velocity=2.1;
  const seekingCover=e.cover&&e.coverUntil>G.time;
  const suppressed=e.suppressedUntil>G.time;
  if(seekingCover){tx=e.cover.x;tz=e.cover.z;const sheltered=Math.hypot(e.x-tx,e.z-tz)<1.6;velocity=sheltered?0:4.2;wantsCrouch=sheltered;}
  else if(e.target){
   const range=Math.hypot(e.target.x-e.x,e.target.z-e.z);
   e.heading=Math.atan2(e.target.x-e.x,e.target.z-e.z);e.pitch=Math.atan2(e.target.y-e.y,range||1);
   if(range<110){
    if(suppressed)e.combatMode='move';
    else if(!e.combatMode||G.time>=(e.tacticAt||0)){e.combatMode=e.combatMode==='aim'?'move':'aim';e.tacticAt=G.time+(e.combatMode==='aim'?1.25+(i%5)*.22:.55+(i%3)*.12);if(e.combatMode==='aim')e.aimReadyAt=G.time+.15;}
    if(e.combatMode==='aim'){
     // Assault/scout elements keep a measured forward crawl while aiming so
     // a prolonged contact cannot pin the whole objective push in place.
     if(assaultMove){tx=assaultPoint.x;tz=assaultPoint.z;velocity=.72;}
     else{tx=e.x;tz=e.z;velocity=0;}
     wantsCrouch=range<95;
    }
    else if(assaultMove){tx=assaultPoint.x;tz=assaultPoint.z;velocity=e.squadRole==='scout'?2.25:1.9;}
   else if(e.repositionPoint&&e.repositionUntil>G.time){tx=e.repositionPoint.x;tz=e.repositionPoint.z;velocity=1.75;}
   else{const side=(e.squadRole==='support'||i%2)?1:-1;tx=e.x+cos(e.heading)*side*4;tz=e.z-sin(e.heading)*side*4;velocity=1.55;}
   }else if(assaultMove){tx=assaultPoint.x;tz=assaultPoint.z;velocity=2.4;}
   else{tx=e.target.x;tz=e.target.z;velocity=3;}
   const fireReady=globalThis.AFAwareness?.canFire?AFAwareness.canFire(e,e.target,G):lineOfSight(e,e.target);if(e.combatMode==='aim'&&fireReady&&G.time>=(e.aimReadyAt||0)&&G.time>=e.fireAt)G.pendingShots.push([e,e.target]);
  }else if(e.contact&&G.time-(e.contact.time??G.time)<4.6){
   // Assault squads keep advancing their strategic objective while contact is
   // stale; support can investigate the last known point without hijacking
   // the whole squad's route. A contact never grants firing authority by itself.
   if(assaultMove){tx=assaultPoint.x;tz=assaultPoint.z;velocity=2.8;}
   else{tx=e.contact.x;tz=e.contact.z;velocity=2.8;}
   e.combatMode=null;
  }else{e.combatMode=null;e.pitch=0;}
  if(e.goal&&e.goal.owner===e.team&&Math.hypot(e.x-tx,e.z-tz)<18&&!e.target&&!e.contact){velocity=.3;tx+=sin(i*2.4)*15;tz+=cos(i*2.4)*15;}
  if(!e.target||seekingCover||assaultMove){if(G.time>e.pathAt){const py=assaultMove?assaultPoint?.y:seekingCover?e.cover.y-.935:e.contact?e.contact.y-.935:e.goal?.y;botPath(e,tx,tz,py);}if(e.path?.length){let p=e.path[Math.min(e.waypoint,e.path.length-1)];const waypointTolerance=goalInside?.4:2;if(Math.hypot(e.x-p.x,e.z-p.z)<waypointTolerance&&e.waypoint<e.path.length-1)p=e.path[++e.waypoint];tx=p.x;tz=p.z;}}
  const stance=AFPhysics.setCrouch(e.id,wantsCrouch);if(stance){e.y=stance.y;e.crouch=stance.crouched;}
  if(e.crouch)velocity=Math.min(velocity,1.55);
  const dx=tx-e.x,dz=tz-e.z,d=Math.hypot(dx,dz);if(d<.35)velocity=0;else if(!e.target)e.heading=Math.atan2(dx,dz);
  const wasGrounded=e.grounded;e.vy-=18*dt;const r=AFPhysics.moveCharacter(e.id,[dx/(d||1)*velocity*dt,e.vy*dt,dz/(d||1)*velocity*dt],dt);
  if(r){const travelled=Math.hypot(r.x-e.x,r.z-e.z);e.speed=travelled/dt;e.walk+=travelled*2.6;e.stuck=velocity>.1&&travelled<.002?(e.stuck||0)+dt:0;if(!wasGrounded&&r.grounded)e.landedAt=G.time;if(wasGrounded&&!r.grounded)e.jumpedAt=G.time;Object.assign(e,r);if(r.hitCeiling&&e.vy>0)e.vy=0;if(r.grounded)e.vy=0;if(e.stuck>1.2){e.pathAt=0;e.goalAt=0;e.stuck=0;if(e.grounded&&!e.crouch&&!e.target&&G.time>=(e.nextUnstickJump||0)){e.vy=4.5;e.grounded=false;e.jumpedAt=G.time;e.nextUnstickJump=G.time+2.5;}}}
  if(e.y<-4)damageEntity(e,1000,null);if(G.time-e.lastHit>9)e.health=Math.min(100,e.health+dt*6);
 }
}
