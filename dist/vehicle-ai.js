/* Offline combined-arms crews. Uses existing soldiers, roads, Rapier and weapons. */
(function(root){
'use strict';
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const crew=root.AFCrewReservations;
let graph=[];const stats={assigned:0,shots:0,hits:0,routes:0,blocked:0,shorelineGuards:0,blockedKinds:{}};
function buildGraph(){graph=[];for(const road of AFMap.roads){let last=-1;for(const p of road.points){let i=graph.findIndex(n=>Math.hypot(n.x-p[0],n.z-p[1])<2);if(i<0){i=graph.length;graph.push({x:p[0],z:p[1],edges:[]});}if(last>=0){if(!graph[last].edges.includes(i))graph[last].edges.push(i);if(!graph[i].edges.includes(last))graph[i].edges.push(last);}last=i;}}}
function route(v,goal){const nearest=p=>graph.reduce((best,n,i)=>distance(n,p)<distance(graph[best],p)?i:best,0);let a=nearest(v),b=nearest(goal),cost=graph.map(()=>Infinity),prev=[],open=new Set(graph.map((_,i)=>i));cost[a]=0;while(open.size){let i=[...open].reduce((a,b)=>cost[a]<cost[b]?a:b);open.delete(i);if(i===b||!Number.isFinite(cost[i]))break;for(const j of graph[i].edges){let d=cost[i]+distance(graph[i],graph[j]);if(d<cost[j]){cost[j]=d;prev[j]=i;}}}let path=[];if(Number.isFinite(cost[b]))for(let i=b;i!==undefined;i=prev[i]){path.unshift({x:graph[i].x,z:graph[i].z});if(i===a)break;}if(!path.length)path=[{x:goal.x,z:goal.z}];if(distance(path.at(-1),goal)>12)path.push({x:goal.x,z:goal.z});stats.routes++;return path;}
// Ground AI uses the two vehicle types with the shared dynamic chassis. Boats
// remain player/takeover assets until a water-route policy exists; keeping them
// out for both factions avoids making faction balance depend on map-side boat
// spawns.
function eligible(v){return v.type==='jeep'||v.type==='tank';}
function assign(v,G){
 if(!eligible(v)||!v.alive||v.occupant)return;
 let pending=v.boardingRequest||null;
 if(pending&&!crew.groundEligible(pending,v,{boarding:true})){crew.releaseGround(pending,v);v.boardingRequest=null;pending=null;}
 const nearby=G.entities.filter(e=>crew.groundEligible(e,v)&&e!==pending).sort((a,b)=>distance(a,v)-distance(b,v));
 const crewman=G.time<3?nearby[0]:nearby.find(e=>distance(e,v)<=12)??(pending&&distance(pending,v)<=12?pending:null);
 if(!crewman){if(!pending){const request=nearby[0];if(request&&crew.reserveGround(request,v))v.boardingRequest=request;}return;}
 if(!crew.boardGround(crewman,v))return;
 if(pending&&pending!==crewman)crew.releaseGround(pending,v);
 globalThis.AFSeats?.beginEntry(v,crewman,G);v.occupant=crewman;v.boardingRequest=null;AFPhysics.setEnabled(crewman.id,false);
 v.ai={think:G.time+.1*(stats.assigned%5),repath:0,fire:G.time+1,path:[],waypoint:0,target:null,stuck:0,reverse:0,probeAt:0,blockedSince:0,blockedSeen:false,patrol:Math.atan2((v.z-160)/70,(v.x-470)/125),seen:{}};v.aiControlled=true;stats.assigned++;sync(v);
}
function releaseCrew(v){if(v.boardingRequest){crew.releaseGround(v.boardingRequest,v);v.boardingRequest=null;}if(v.occupant&&!v.occupant.alive){crew.releaseGround(v.occupant,v);v.occupant.vehicle=null;v.occupant=null;}}
function sync(v){const e=v.occupant;if(e){e.x=v.x;e.y=v.y+v.seat;e.z=v.z;e.heading=v.heading;e.speed=Math.abs(v.speed);e.vehicle=v;}v.o=[v.x,v.y,v.z];}
function gunPivot(v){if(globalThis.AFVehicleView){if(v.weapon==='cannon')return AFVehicleView.transforms(v,null).muzzle;if(v.type==='jeep'&&v.weapon==='mg')return AFVehicleView.jeepGun(v,null).muzzle;}return [v.x,v.y+v.seat+.3,v.z];}
function visibleMetric(v,t,G){return AFAwareness.exposure(v,t,G);}
function inView(v,t){const dx=t.x-v.x,dz=t.z-v.z,d=Math.hypot(dx,dz)||1;return (Math.sin(v.heading)*dx+Math.cos(v.heading)*dz)/d>=Math.cos(.85);}
function acquire(v,G){const origin=gunPivot(v),range=v.type==='tank'?110:90,fwd=axes(v.heading,0,0)[2],seen=v.ai.seen??(v.ai.seen={}),fov=Math.cos(.85),now=G.time;const targets=[...G.entities,...G.vehicles].filter(e=>e.alive&&e.team!==v.team&&!e.vehicle&&(e.type==='soldier'||e.occupant)&&distance(e,v)<range).sort((a,b)=>distance(a,v)-distance(b,v));for(const e of targets.slice(0,6)){const dx0=e.x-v.x,dz0=e.z-v.z,d0=Math.hypot(dx0,dz0)||1;if((fwd[0]*dx0+fwd[2]*dz0)/d0<fov){delete seen[e.id];continue;}const metric=visibleMetric(v,e,G);if(!metric.eligible){delete seen[e.id];continue;}let end=[e.x,e.y+(e.type==='soldier'?.25:e.seat*.6)],dx=end[0]-origin[0],dy=end[1]-origin[1],dz=e.z-origin[2],len=Math.hypot(dx,dy,dz);const hit=AFPhysics.raycast(origin,[dx,dy,dz],len+2,[v.id,v.occupant?.id]);if(hit?.entity===e){const contact=seen[e.id];if(!contact||now-(contact.last??-Infinity)>.8)seen[e.id]={first:now,last:now};else contact.last=now;const current=seen[e.id];if(now-current.first>=Math.max(1,metric.delay))return e;}else delete seen[e.id];}return null;}
function shoot(v,G){const a=v.ai,t=a.target;if(!t?.alive||G.time<a.fire||!visibleMetric(v,t,G).eligible||!inView(v,t)||distance(v,t)>=(v.type==='tank'?110:90))return;let p=gunPivot(v);const dx=t.x-p[0],dz=t.z-p[2],dist=Math.hypot(dx,dz),speed=190;
let aimY=t.y+(t.type==='soldier'?.25:t.seat*.6),dy=aimY-p[1],length=Math.hypot(dx,dy,dz),dir=[dx/length,dy/length,dz/length];
const hit=AFPhysics.raycast(p,dir,length+2,[v.id,v.occupant?.id]);if(hit?.entity!==t)return;
v.aiYaw=Math.atan2(dx,dz)-v.heading;v.aiPitch=Math.atan2(dy,dist);stats.shots++;
if(v.weapon==='cannon'){a.fire=G.time+3.4;const body=axes(v.heading,v.pitch||0,v.roll||0);let frame=AFVehicleView.transforms(v,null);for(let i=0;i<3;i++){const ox=t.x-frame.muzzle[0],oz=t.z-frame.muzzle[2],flat=Math.hypot(ox,oz)||1,drop=.5*9.81*(flat/speed)**2,oy=aimY-frame.muzzle[1]+drop,aimLen=Math.hypot(ox,oy,oz),aimDir=[ox/aimLen,oy/aimLen,oz/aimLen],ld=body.map(axis=>dot(axis,aimDir));v.aiYaw=Math.atan2(ld[0],ld[2]);v.aiPitch=Math.atan2(ld[1],Math.hypot(ld[0],ld[2]));frame=AFVehicleView.transforms(v,null);}const muzzle=frame.muzzle,barrelDir=frame.barrelBasis[2];G.shells.push({p:muzzle.slice(),vel:barrelDir.map(n=>n*speed),life:4,owner:combatSource(v)});v.recoil=1;sound.effect('launch',distance(v,G.player),muzzle);fx.puff(muzzle.slice(),barrelDir,1.2,.15,0xffd992,1,1);}
else{a.fire=G.time+.18;
 if(v.type==='jeep'&&globalThis.AFVehicleView?.jeepGun){
  const body=axes(v.heading,v.pitch||0,v.roll||0);let frame=AFVehicleView.jeepGun(v,null);
  for(let i=0;i<3;i++){const delta=[t.x-frame.muzzle[0],aimY-frame.muzzle[1],t.z-frame.muzzle[2]],len=Math.hypot(...delta)||1,localDir=body.map(axis=>dot(axis,delta.map(x=>x/len)));v.aiYaw=Math.atan2(localDir[0],localDir[2]);v.aiPitch=Math.atan2(localDir[1],Math.hypot(localDir[0],localDir[2]));frame=AFVehicleView.jeepGun(v,null);}
  p=frame.muzzle;dir=frame.dir;
 }
 const spread=.009+dist*.000025;dir=dir.map(n=>n+(Math.random()-.5)*spread);let h=AFPhysics.raycast(p,dir,400,[v.id,v.occupant?.id]),end=h?[h.point.x,h.point.y,h.point.z]:p.map((x,i)=>x+dir[i]*400);G.tracers.push({a:p,b:end,t:.09,team:v.team});sound.gun(distance(v,G.player),true,p);if(h?.entity?.alive&&h.entity.team!==v.team){damageEntity(h.entity,h.entity.type==='soldier'?18:7,v);stats.hits++;}fx.puff(p.slice(),[0,.5,0],.2,.06,0xffda94,0,1);}}
function routeProbe(v){const dir=axes(v.heading,0,0)[2],distance=Math.max(4,Math.min(8,Math.abs(v.speed||0)*.45+3));return AFPhysics.sweepSphere([v.x,v.y+v.half[1]+.35,v.z],dir.map(n=>n*distance),Math.max(.5,v.half[0]*.5),[v.id,v.occupant?.id]);}
function move(v,dt,G){const a=v.ai;let target;
if(v.type==='boat'){target={x:470+Math.cos(a.patrol)*125,z:160+Math.sin(a.patrol)*70};if(distance(v,target)<10){a.patrol+=.45;target={x:470+Math.cos(a.patrol)*125,z:160+Math.sin(a.patrol)*70};}}
else{if(G.time>a.repath||!a.path.length){const candidates=G.objectives.slice().sort((x,y)=>(distance(v,x)+(x.owner===v.team?500:0))-(distance(v,y)+(y.owner===v.team?500:0)));const goal=candidates[0];if(!a.path.length||a.goal?.id!==goal.id){a.goal=goal;a.path=route(v,a.goal);a.waypoint=0;}a.repath=G.time+12;}target=a.path[Math.min(a.waypoint,a.path.length-1)];if(distance(v,target)<8&&a.waypoint<a.path.length-1)target=a.path[++a.waypoint];}
if(!target)return;const error=angle(Math.atan2(target.x-v.x,target.z-v.z)-v.heading),reverse=a.reverse>G.time;
let desired=(v.type==='tank'?10:v.type==='boat'?12:16)*Math.max(.12,1-Math.abs(error)/2.3);if(a.goal&&distance(v,a.goal)<22)desired=0;if(reverse)desired=-4;
if((v.type==='jeep'||v.type==='tank')&&AFPhysics.actors.get(v.id)?.dynamic){
 const travel=a.lastDrive?distance(v,a.lastDrive):0;a.lastDrive={x:v.x,z:v.z};
 a.stuck=Math.abs(desired)>1&&travel<dt*.25?a.stuck+dt:0;
 const ahead=ground(v.x+Math.sin(v.heading)*7,v.z+Math.cos(v.heading)*7);
 let blocked=a.blockedSince>0;
 if(G.time>=(a.probeAt||0)){
  a.probeAt=G.time+.2;const probe=routeProbe(v);blocked=!!probe&&['obstacle','vehicle'].includes(probe.kind);
  if(blocked){a.blockedKind=probe.kind;a.blockedId=probe.id;a.lastBlockedKind=probe.kind;if(!a.blockedSeen){stats.blockedKinds[probe.kind]=(stats.blockedKinds[probe.kind]||0)+1;a.blockedSeen=true;}if(!a.blockedSince)a.blockedSince=G.time;}
  else {a.blockedSince=0;a.blockedSeen=false;a.blockedKind=null;a.blockedId=null;}
 }
 const shoreline=ahead<-.7;
 if(shoreline&&!a.shorelineGuard){stats.shorelineGuards++;a.shorelineGuard=true;}else if(!shoreline)a.shorelineGuard=false;
 const persistent=Math.abs(desired)>1&&blocked&&G.time-a.blockedSince>.7;
 if(!reverse&&((a.stuck>2.5)||shoreline||persistent)){a.reverse=G.time+1.4;a.stuck=0;a.escapeSide=(a.escapeSide||1)*-1;a.recoveryCount=(a.recoveryCount||0)+1;stats.blocked++;}
 const escaping=a.reverse>G.time;if(escaping)desired=-4;
 const speed=Number(v.speed)||0,steering=escaping?(a.escapeSide||1)*.8:Math.max(-1,Math.min(1,error*1.35));
 const throttle=Math.abs(desired)<.5?0:Math.max(-1,Math.min(1,(desired-speed)*.35+Math.sign(desired)*.16));
 AFPhysics.driveVehicle(v.id,{throttle,steer:steering,brake:Math.abs(desired)<.5},dt);v.throttle=Math.abs(throttle);return;}

v.heading+=Math.max(-1,Math.min(1,error))*dt*(v.type==='tank'?.8:1.25)*(reverse?-.7:1);
v.speed+=(desired-v.speed)*(1-Math.exp(-dt*2));v.throttle=Math.abs(v.speed)/(v.type==='tank'?17:32);
let nx=v.x+Math.sin(v.heading)*v.speed*dt,nz=v.z+Math.cos(v.heading)*v.speed*dt,h=ground(nx,nz);
if(v.type==='boat'?h>-.7:h<-1.0){v.speed=0;a.stuck+=dt;if(v.type==='boat')a.patrol+=dt*.8;return;}
const pose=v.type==='tank'||v.type==='jeep'?groundVehiclePose(v.type,nx,nz,v.heading):null;if(pose&&!pose.safe){v.speed*=.3;a.stuck+=dt;return;}const y=v.type==='boat'?.2+Math.sin(G.time*2)*.06:pose?pose.y:h+.06,result=AFPhysics.moveVehicle(v.id,[nx-v.x,y-v.y,nz-v.z],v.heading);
if(result){const travel=Math.hypot(result.x-v.x,result.z-v.z);v.x=result.x;v.y=result.y-v.half[1];v.z=result.z;if(result.hit){v.speed*=.4;stats.blocked++;}a.stuck=travel<.002&&desired>1?a.stuck+dt:0;if(a.stuck>1.5){a.reverse=G.time+1.3;a.repath=G.time+1.5;a.path=[];a.stuck=0;v.heading+=.35;}}
if(v.type==='tank'||v.type==='jeep'){const pose=groundVehiclePose(v.type,v.x,v.z,v.heading);v.pitch+=(pose.pitch-v.pitch)*(1-Math.exp(-dt*10));v.roll+=(pose.roll-v.roll)*(1-Math.exp(-dt*10));}else if(v.type!=='boat'){let f=ground(v.x+Math.sin(v.heading)*2,v.z+Math.cos(v.heading)*2),b=ground(v.x-Math.sin(v.heading)*2,v.z-Math.cos(v.heading)*2);v.pitch+=(Math.max(-.35,Math.min(.35,Math.atan2(f-b,4)))-v.pitch)*dt*6;}
}
root.AFVehicleAI={stats,init(G){buildGraph();for(const k of ['assigned','shots','hits','routes','blocked','shorelineGuards'])stats[k]=0;stats.blockedKinds={};for(const v of G.vehicles)assign(v,G);},update(dt,G){for(const v of G.vehicles){if(!eligible(v))continue;if(!v.alive){releaseCrew(v);continue;}if(v===G.vehicle){releaseCrew(v);continue;}if(!v.occupant){assign(v,G);continue;}if(v.occupant.player||!v.occupant.alive)continue;const a=v.ai;if(!a)continue;if(G.time>=a.think){a.think=G.time+.55;a.target=acquire(v,G);}move(v,dt,G);shoot(v,G);sync(v);}}};
})(globalThis);
