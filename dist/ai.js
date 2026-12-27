/* Recast routes, staggered perception, tactical cover and ticket-driven respawns. */
function botGoal(e){const G=AFGame;if(G.gameMode==='sandbox')return G.player;if(e.reserve<5){const supply=G.objectives.filter(o=>o.owner===e.team).sort((a,b)=>Math.hypot(e.x-a.x,e.z-a.z)-Math.hypot(e.x-b.x,e.z-b.z));if(supply.length)return supply[0];}let scored=G.objectives.map(o=>{let d=Math.hypot(e.x-o.x,e.z-o.z);let friendly=G.entities.filter(a=>a.alive&&a.team===e.team&&a.goal===o).length;return {o,c:d+(o.owner===e.team?180:0)+friendly*23+(Math.random()*60)}}).sort((a,b)=>a.c-b.c);return scored[0].o}
function lineOfSight(e,t){let a=[e.x,e.y+(e.crouch?.32:.55),e.z],b=[t.x,t.y+.35,t.z],dist=Math.hypot(...add(b,a,-1));let hit=AFPhysics.raycast(a,unit(add(b,a,-1)),dist+.5,e.id);return hit?.entity===t||(!hit&&dist<180)}
function botPath(e,x,z){const end={x,y:ground(x,z)+1,z};let path=AFNavigation.findPath({x:e.x,y:e.y,z:e.z},end);e.path=path;e.waypoint=1;e.pathAt=AFGame.time+2+Math.random()*2;e.pathTarget={x,z};}
function updateAI(dt){const G=AFGame;for(let i=1;i<G.entities.length;i++){const e=G.entities[i];if(!e.alive){if(G.gameMode!=='sandbox'&&G.time-e.deadAt>6+e.team*.5)spawnSoldier(e);continue}if(e.vehicle)continue;tickWeapon(e,dt);if(G.time>e.thinkAt){e.thinkAt=G.time+.35+Math.random()*.2;if(!e.goal||G.time>e.goalAt){e.goal=botGoal(e);e.goalAt=G.time+7+Math.random()*5}
 let candidates=G.entities.filter(t=>t.alive&&t.team!==e.team&&!t.vehicle&&Math.hypot(t.x-e.x,t.z-e.z)<165).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z));const previousTarget=e.target;e.target=null;for(let t of candidates.slice(0,4))if(lineOfSight(e,t)){e.target=t;break}
 if(e.attacker?.alive&&e.attacker.team!==e.team&&G.time-e.lastHit<4&&lineOfSight(e,e.attacker))e.target=e.attacker;
 if(e.target!==previousTarget){e.aimReadyAt=G.time+.18+(i%4)*.035;e.combatMode='aim';e.tacticAt=G.time+1.3+(i%5)*.23;}
 if(e.health<45&&e.target){let nearest=AFMap.obstacles.filter(o=>o.h>1&&Math.hypot(o.x-e.x,o.z-e.z)<28).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z))[0];if(nearest){const d=unit([nearest.x-e.target.x,0,nearest.z-e.target.z]);e.cover={x:nearest.x+d[0]*(Math.max(nearest.w,nearest.d)*.5+2),z:nearest.z+d[2]*(Math.max(nearest.w,nearest.d)*.5+2)};e.coverUntil=G.time+3}}
 }
 let tx=(e.goal?.x??0)+Math.sin(i*2.4)*20,tz=(e.goal?.z??0)+Math.cos(i*2.4)*20,velocity=3.6,wantsCrouch=false;
 const seekingCover=e.cover&&e.coverUntil>G.time;
 if(seekingCover){tx=e.cover.x;tz=e.cover.z;velocity=4.2;}
 else if(e.target){
  const range=Math.hypot(e.target.x-e.x,e.target.z-e.z);
  e.heading=Math.atan2(e.target.x-e.x,e.target.z-e.z);e.pitch=Math.atan2(e.target.y-e.y,range||1);
  if(range<110){
   // Deliberate firing stances alternate with short lateral relocations.
   // Phase offsets keep a squad from stepping and firing in lockstep.
   if(!e.combatMode||G.time>=(e.tacticAt||0)){e.combatMode=e.combatMode==='aim'?'move':'aim';e.tacticAt=G.time+(e.combatMode==='aim'?1.25+(i%5)*.22:.55+(i%3)*.12);if(e.combatMode==='aim')e.aimReadyAt=G.time+.15;}
   if(e.combatMode==='aim'){tx=e.x;tz=e.z;velocity=0;wantsCrouch=range<95;}
   else{const side=i%2?1:-1;tx=e.x+cos(e.heading)*side*4;tz=e.z-sin(e.heading)*side*4;velocity=1.55;}
  }else{tx=e.target.x;tz=e.target.z;velocity=3;}
  if((range>=110||e.combatMode==='aim')&&G.time>=(e.aimReadyAt||0)&&G.time>=e.fireAt){G.pendingShots.push([e,e.target]);e.fireAt=Math.max(e.fireAt,G.time);}
 }else{e.combatMode=null;e.pitch=0;}
 if(e.goal&&e.goal.owner===e.team&&Math.hypot(e.x-tx,e.z-tz)<18&&!e.target){velocity=.3;tx+=sin(i*2.4)*15;tz+=cos(i*2.4)*15;}
 if(!e.target||seekingCover){if(G.time>e.pathAt)botPath(e,tx,tz);if(e.path?.length){let p=e.path[Math.min(e.waypoint,e.path.length-1)];if(Math.hypot(e.x-p.x,e.z-p.z)<2&&e.waypoint<e.path.length-1)p=e.path[++e.waypoint];tx=p.x;tz=p.z;}}
 const stance=AFPhysics.setCrouch(e.id,wantsCrouch);
 if(stance){e.y=stance.y;e.crouch=stance.crouched;}
 if(e.crouch)velocity=Math.min(velocity,1.55);
 const dx=tx-e.x,dz=tz-e.z,d=Math.hypot(dx,dz);if(d<1)velocity=0;else if(!e.target)e.heading=Math.atan2(dx,dz);
 const wasGrounded=e.grounded;e.vy-=18*dt;
 const r=AFPhysics.moveCharacter(e.id,[dx/(d||1)*velocity*dt,e.vy*dt,dz/(d||1)*velocity*dt],dt);
 if(r){
  const travelled=Math.hypot(r.x-e.x,r.z-e.z);e.speed=travelled/dt;e.walk+=travelled*2.6;
  e.stuck=velocity>.1&&travelled<.002?(e.stuck||0)+dt:0;
  if(!wasGrounded&&r.grounded)e.landedAt=G.time;
  if(wasGrounded&&!r.grounded)e.jumpedAt=G.time;
  Object.assign(e,r);if(r.hitCeiling&&e.vy>0)e.vy=0;if(r.grounded)e.vy=0;
  if(e.stuck>1.2){e.pathAt=0;e.goalAt=0;e.stuck=0;if(e.grounded&&!e.crouch&&!e.target&&G.time>=(e.nextUnstickJump||0)){e.vy=4.5;e.grounded=false;e.jumpedAt=G.time;e.nextUnstickJump=G.time+2.5;}}
 }
 if(e.y<-4)damageEntity(e,1000,null);if(G.time-e.lastHit>9)e.health=Math.min(100,e.health+dt*6)
 }}
