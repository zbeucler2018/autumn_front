/* Offline combined-arms crews. Uses existing soldiers, roads, Rapier and weapons. */
(function(root){
'use strict';
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let graph=[];const stats={assigned:0,shots:0,hits:0,routes:0,blocked:0};
function buildGraph(){graph=[];for(const road of AFMap.roads){let last=-1;for(const p of road.points){let i=graph.findIndex(n=>Math.hypot(n.x-p[0],n.z-p[1])<2);if(i<0){i=graph.length;graph.push({x:p[0],z:p[1],edges:[]});}if(last>=0){if(!graph[last].edges.includes(i))graph[last].edges.push(i);if(!graph[i].edges.includes(last))graph[i].edges.push(last);}last=i;}}}
function route(v,goal){const nearest=p=>graph.reduce((best,n,i)=>distance(n,p)<distance(graph[best],p)?i:best,0);let a=nearest(v),b=nearest(goal),cost=graph.map(()=>Infinity),prev=[],open=new Set(graph.map((_,i)=>i));cost[a]=0;while(open.size){let i=[...open].reduce((a,b)=>cost[a]<cost[b]?a:b);open.delete(i);if(i===b||!Number.isFinite(cost[i]))break;for(const j of graph[i].edges){let d=cost[i]+distance(graph[i],graph[j]);if(d<cost[j]){cost[j]=d;prev[j]=i;}}}let path=[];if(Number.isFinite(cost[b]))for(let i=b;i!==undefined;i=prev[i]){path.unshift({x:graph[i].x,z:graph[i].z});if(i===a)break;}if(!path.length)path=[{x:goal.x,z:goal.z}];if(distance(path.at(-1),goal)>12)path.push({x:goal.x,z:goal.z});stats.routes++;return path;}
function eligible(v){return v.type!=='jet'&&(v.team===1||v.type==='tank');}
function assign(v,G){if(!eligible(v)||!v.alive||v.occupant)return;const crew=G.entities.find(e=>!e.player&&e.alive&&!e.vehicle&&e.team===v.team);if(!crew)return;crew.vehicle=v;v.occupant=crew;AFPhysics.setEnabled(crew.id,false);v.ai={think:G.time+.1*(stats.assigned%5),repath:0,fire:G.time+1,path:[],waypoint:0,target:null,stuck:0,reverse:0,patrol:Math.atan2((v.z-160)/70,(v.x-470)/125)};v.aiControlled=true;stats.assigned++;sync(v);}
function sync(v){const e=v.occupant;if(e){e.x=v.x;e.y=v.y+v.seat;e.z=v.z;e.heading=v.heading;e.speed=Math.abs(v.speed);e.vehicle=v;}v.o=[v.x,v.y,v.z];}
function gunPivot(v){return v.weapon==='cannon'?local([v.x,v.y,v.z],axes(v.heading,v.pitch||0,v.roll||0),[0,1.95,.48]):[v.x,v.y+v.seat+.3,v.z];}
function acquire(v,G){let origin=gunPivot(v),range=v.type==='tank'?440:260;const targets=[...G.entities,...G.vehicles].filter(e=>e.alive&&e.team!==v.team&&!e.vehicle&&(e.type==='soldier'||e.occupant)&&distance(e,v)<range).sort((a,b)=>distance(a,v)-distance(b,v));for(const e of targets.slice(0,6)){let end=[e.x,e.y+(e.type==='soldier'?.25:e.seat*.6),e.z],dx=end[0]-origin[0],dy=end[1]-origin[1],dz=end[2]-origin[2],len=Math.hypot(dx,dy,dz);const hit=AFPhysics.raycast(origin,[dx,dy,dz],len+2,[v.id,v.occupant?.id]);if(hit?.entity===e)return e;}return null;}
function shoot(v,G){const a=v.ai,t=a.target;if(!t?.alive||G.time<a.fire)return;const p=gunPivot(v),dx=t.x-p[0],dz=t.z-p[2],dist=Math.hypot(dx,dz),speed=190;
let aimY=t.y+(t.type==='soldier'?.25:t.seat*.6),dy=aimY-p[1],length=Math.hypot(dx,dy,dz),dir=[dx/length,dy/length,dz/length];
const hit=AFPhysics.raycast(p,dir,length+2,[v.id,v.occupant?.id]);if(hit?.entity!==t)return;
v.aiYaw=Math.atan2(dx,dz)-v.heading;v.aiPitch=Math.atan2(dy,dist);stats.shots++;
if(v.weapon==='cannon'){a.fire=G.time+3.4;dy+=.5*9.81*(dist/speed)**2;length=Math.hypot(dx,dy,dz);dir=[dx/length,dy/length,dz/length];const body=axes(v.heading,v.pitch||0,v.roll||0),ld=body.map(axis=>dot(axis,dir));v.aiYaw=Math.atan2(ld[0],ld[2]);v.aiPitch=Math.atan2(ld[1],Math.hypot(ld[0],ld[2]));const muzzle=p.map((x,i)=>x+dir[i]*2.7);G.shells.push({p:muzzle,vel:dir.map(n=>n*speed),life:4,owner:v});sound.effect('launch');fx.puff(muzzle.slice(),[0,2,0],1.2,.15,0xffd992,1,1);}
else{a.fire=G.time+.18;const spread=.009+dist*.000025;dir=dir.map(n=>n+(Math.random()-.5)*spread);let h=AFPhysics.raycast(p,dir,400,[v.id,v.occupant?.id]),end=h?[h.point.x,h.point.y,h.point.z]:p.map((x,i)=>x+dir[i]*400);G.tracers.push({a:p,b:end,t:.09,team:v.team});sound.gun(distance(v,G.player),true);if(h?.entity?.alive&&h.entity.team!==v.team){damageEntity(h.entity,h.entity.type==='soldier'?18:7,v);stats.hits++;}fx.puff(p.slice(),[0,.5,0],.2,.06,0xffda94,0,1);}}
function move(v,dt,G){const a=v.ai;let target;
if(v.type==='boat'){target={x:470+Math.cos(a.patrol)*125,z:160+Math.sin(a.patrol)*70};if(distance(v,target)<10){a.patrol+=.45;target={x:470+Math.cos(a.patrol)*125,z:160+Math.sin(a.patrol)*70};}}
else{if(G.time>a.repath||!a.path.length){const candidates=G.objectives.slice().sort((x,y)=>(distance(v,x)+(x.owner===v.team?500:0))-(distance(v,y)+(y.owner===v.team?500:0)));const goal=candidates[0];if(!a.path.length||a.goal?.id!==goal.id){a.goal=goal;a.path=route(v,a.goal);a.waypoint=0;}a.repath=G.time+12;}target=a.path[Math.min(a.waypoint,a.path.length-1)];if(distance(v,target)<8&&a.waypoint<a.path.length-1)target=a.path[++a.waypoint];}
if(!target)return;const error=angle(Math.atan2(target.x-v.x,target.z-v.z)-v.heading),reverse=a.reverse>G.time;
v.heading+=Math.max(-1,Math.min(1,error))*dt*(v.type==='tank'?.8:1.25)*(reverse?-.7:1);
let desired=(v.type==='tank'?10:v.type==='boat'?12:16)*Math.max(.12,1-Math.abs(error)/2.3);if(a.goal&&distance(v,a.goal)<22)desired=0;if(reverse)desired=-4;
v.speed+=(desired-v.speed)*(1-Math.exp(-dt*2));v.throttle=Math.abs(v.speed)/(v.type==='tank'?17:32);
let nx=v.x+Math.sin(v.heading)*v.speed*dt,nz=v.z+Math.cos(v.heading)*v.speed*dt,h=ground(nx,nz);
if(v.type==='boat'?h>-.7:h<1){v.speed=0;a.stuck+=dt;if(v.type==='boat')a.patrol+=dt*.8;return;}
const y=v.type==='boat'?.2+Math.sin(G.time*2)*.06:h+.06,result=AFPhysics.moveVehicle(v.id,[nx-v.x,y-v.y,nz-v.z],v.heading);
if(result){const travel=Math.hypot(result.x-v.x,result.z-v.z);v.x=result.x;v.y=result.y-v.half[1];v.z=result.z;if(result.hit){v.speed*=.4;stats.blocked++;}a.stuck=travel<.002&&desired>1?a.stuck+dt:0;if(a.stuck>1.5){a.reverse=G.time+1.3;a.repath=G.time+1.5;a.path=[];a.stuck=0;v.heading+=.35;}}
if(v.type!=='boat'){let f=ground(v.x+Math.sin(v.heading)*2,v.z+Math.cos(v.heading)*2),b=ground(v.x-Math.sin(v.heading)*2,v.z-Math.cos(v.heading)*2);v.pitch+=(Math.max(-.35,Math.min(.35,Math.atan2(f-b,4)))-v.pitch)*dt*6;}
}
root.AFVehicleAI={stats,init(G){buildGraph();Object.keys(stats).forEach(k=>stats[k]=0);for(const v of G.vehicles)assign(v,G);},update(dt,G){for(const v of G.vehicles){if(!eligible(v)||v===G.vehicle||!v.alive)continue;if(!v.occupant){assign(v,G);continue;}if(v.occupant.player||!v.occupant.alive)continue;const a=v.ai;if(!a)continue;if(G.time>=a.think){a.think=G.time+.55;a.target=acquire(v,G);}move(v,dt,G);shoot(v,G);sync(v);}}};
})(globalThis);
