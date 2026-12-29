
/* Shared tank transform: every visible barrel and every shell muzzle uses this frame. */
const AFVehicleView=globalThis.AFVehicleView??(()=>{
 const pivot=[0,1.62,1.19],muzzleLocal=[0,1.65,4.33];
 const jeepGunMount=[0,2.32,-.58]; let jeepGunMuzzle=[0,0,.49],jeepGunAnchor=[0,0,0];
 function configureJeepGun(mesh){
  if(!mesh?.length)return;
  let max=-Infinity,sx=0,sy=0,n=0;
  for(let i=0;i<mesh.length;i+=9){const z=mesh[i+2];if(z>max)max=z;}
  for(let i=0;i<mesh.length;i+=9)if(mesh[i+2]>max-.012){sx+=mesh[i];sy+=mesh[i+1];n++;}
  if(n)jeepGunMuzzle=[sx/n,sy/n,max+.018];
  let bottom=Infinity;for(let i=0;i<mesh.length;i+=9)if(Math.abs(mesh[i])<.025&&Math.abs(mesh[i+2])<.06)bottom=Math.min(bottom,mesh[i+1]);
  if(Number.isFinite(bottom))jeepGunAnchor=[0,bottom,0];
 }
 function transforms(v,aim){
  const basis=axes(v.heading,v.pitch||0,v.roll||0),root=[v.x,v.y,v.z];
  const localAim=aim?basis.map(a=>dot(a,aim)):null;
  const yaw=localAim?Math.atan2(localAim[0],localAim[2]):(v.aiYaw||0);
  const pitch=localAim?Math.atan2(localAim[1],Math.hypot(localAim[0],localAim[2])):(v.aiPitch||0);
  const pivotWorld=local(root,basis,pivot), turretBasis=axes(yaw,0,0).map(a=>local([0,0,0],basis,a));
  const barrelBasis=axes(yaw,pitch,0).map(a=>local([0,0,0],basis,a));
  const turretOrigin=add(pivotWorld,local([0,0,0],turretBasis,pivot),-1);
  const recoil=clamp(v.recoil||0,0,1)*.28;
  const barrelOrigin=add(add(pivotWorld,local([0,0,0],barrelBasis,pivot),-1),barrelBasis[2],-recoil);
  const muzzle=local(barrelOrigin,barrelBasis,muzzleLocal);
  return {basis,turretBasis,barrelBasis,turretOrigin,barrelOrigin,muzzle,pivotWorld,pivot,yaw,pitch};
 }
 function jeepGun(v,aim){
  const basis=axes(v.heading,v.pitch||0,v.roll||0),root=[v.x,v.y,v.z];
  const localAim=aim?basis.map(a=>dot(a,aim)):null;
  const yaw=localAim?Math.atan2(localAim[0],localAim[2]):(v.aiYaw||0);
  const pitch=localAim?Math.atan2(localAim[1],Math.hypot(localAim[0],localAim[2])):(v.aiPitch||0);
  const gunBasis=axes(yaw,pitch,0).map(a=>local([0,0,0],basis,a));
  const pivotWorld=local(root,basis,jeepGunMount),origin=add(pivotWorld,local([0,0,0],gunBasis,jeepGunAnchor),-1),muzzle=local(origin,gunBasis,jeepGunMuzzle);
  return {origin,muzzle,pivotWorld,dir:gunBasis[2],barrelDir:gunBasis[2],basis,gunBasis,yaw,pitch};
 }
 function jeepWheels(v){
  const body=axes(v.heading,v.pitch||0,v.roll||0),root=[v.x,v.y,v.z],rest=globalThis.AFPhysics?.actors?.get(v.id)?.rest??.48;
  return ['FL','FR','RL','RR'].map((name,i)=>{
   const key='jeepWheel'+name,center=globalThis.AFModels?.info[key]?.center;if(!center)return null;
   const state=v.suspension?.[i],steering=state?.steering||0,rotation=state?.rotation||0;
   const yaw=axes(steering,0,0).map(a=>local([0,0,0],body,a)),basis=axes(0,-rotation,0).map(a=>local([0,0,0],yaw,a));
   const hub=local(root,body,[center[0],center[1]+rest-(state?.length??rest),center[2]]),origin=add(hub,local([0,0,0],basis,center),-1);
   return {key,origin,basis,hub,steering,rotation};
  }).filter(Boolean);
 }
 return {pivot,muzzleLocal,jeepGunMount,jeepWheels,get jeepGunAnchor(){return jeepGunAnchor.slice()},get jeepGunMuzzle(){return jeepGunMuzzle.slice()},configureJeepGun,transforms,jeepGun,camera(v,G){const a=transforms(v,axes(v.heading+G.lookYaw,G.lookPitch,0)[2]);const origin=local(a.turretOrigin,a.turretBasis,[0,1.91,.66]);return {origin,dir:a.barrelBasis[2],muzzle:a.muzzle,barrelDir:a.barrelBasis[2],transform:a}}};
})();
globalThis.AFVehicleView=AFVehicleView;
function groundVehiclePose(type,x,z,heading,surface=ground){
 const spec=typeof type==='string'?VEHICLE_SPEC[type]:type;if(!spec)return null;
 const contact=spec.contact??.86,cx=spec.half[0]*contact,cz=spec.half[2]*contact,s=axes(heading,0,0),pts=[];
 const sample=typeof surface==='function'?surface:ground;
 for(const sx of [-1,1])for(const sz of [-1,1]){const q=local([x,0,z],s,[sx*cx,0,sz*cz]);pts.push({x:q[0],z:q[2],y:sample(q[0],q[2]),lx:sx*cx,lz:sz*cz})}
 const f=(pts[1].y+pts[3].y)/2,b=(pts[0].y+pts[2].y)/2,r=(pts[2].y+pts[3].y)/2,l=(pts[0].y+pts[1].y)/2;
 const rawPitch=Math.atan2(f-b,2*cz),rawRoll=Math.atan2(l-r,2*cx),limit=spec.slopeLimit??.42,pitch=clamp(rawPitch,-limit,limit),roll=clamp(rawRoll,-limit,limit),rb=axes(heading,pitch,roll),base=Math.max(...pts.map(q=>q.y-local([0,0,0],rb,[q.lx,0,q.lz])[1]))+.07;
 return {type:typeof type==='string'?type:spec.type,y:base,pitch,roll,rawPitch,rawRoll,safe:Math.abs(rawPitch)<(spec.safeSlope??.35)&&Math.abs(rawRoll)<(spec.safeSlope??.35),contacts:pts};
}
function tankGroundPose(x,z,heading){return groundVehiclePose('tank',x,z,heading)}

const VEHICLE_SPEC={jeep:{name:'Lynx patrol jeep',maxHealth:260,maxSpeed:32,accel:12,turn:1.1,half:[1,.65,2],seat:1.4,weapon:'mg',contact:.86,slopeLimit:.42,safeSlope:.42},tank:{name:'Bastion light tank',maxHealth:800,maxSpeed:17,accel:5,turn:.65,half:[2.2,1.1,3.2],seat:2.5,weapon:'cannon',contact:.86,slopeLimit:.42,safeSlope:.35},boat:{name:'Tern combat boat',maxHealth:400,maxSpeed:25,accel:7,turn:.7,half:[2.35,.75,6.2],seat:1.8,weapon:'mg'},jet:{name:'K-19 Kestrel',maxHealth:330,maxSpeed:310,accel:28,turn:1,half:[4,1.3,7],seat:1.47,weapon:'missile'}};
globalThis.AFVehicleGround={pose:groundVehiclePose,tank:tankGroundPose};
function createVehicles(){const G=AFGame;G.vehicles=[];for(const [i,q] of AFMap.vehicleSpawns.entries()){if(G.gameMode==='sandbox'&&(q.team!==0||G.vehicles.some(v=>v.type===q.type)))continue;let spec=VEHICLE_SPEC[q.type];if(!spec)continue;const e={...q,id:'v'+i,...spec,type:q.type,health:spec.maxHealth,alive:true,heading:q.heading||0,pitch:0,roll:0,speed:0,throttle:0,burn:false,slots:[0,0,0,0],ammo:4,fireAt:0,occupant:null,waterDisabled:false,spawn:{...q}};const spawnPose=q.type==='tank'||q.type==='jeep'?groundVehiclePose(q.type,e.x,e.z,e.heading):null;e.y=q.type==='boat'?.20:spawnPose?spawnPose.y:ground(e.x,e.z)+(q.type==='jet'?2:.05);if(spawnPose){e.pitch=spawnPose.pitch;e.roll=spawnPose.roll}G.vehicles.push(e);AFPhysics.createVehicle(e.id,[e.x,e.y+spec.half[1],e.z],spec.half,e)}}
function nearestVehicle(){const G=AFGame,p=G.player;return G.vehicles.filter(v=>v.alive&&(!v.occupant||v.team===0&&!v.occupant.player)&&Math.hypot(v.x-p.x,v.y-p.y,v.z-p.z)<(v.type==='jet'?14:7)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]}
function enterVehicle(v){const G=AFGame,p=G.player;if(!v||!v.alive||v.occupant?.player||!p.alive)return false;if(v.occupant){const crew=v.occupant,pt=vehicleExitPoint(v,crew);if(!pt){notice('CREW EXIT BLOCKED',1.2);return false;}globalThis.AFSeats?.beginExit(v,crew,G);crew.vehicle=null;crew.vehicleAssignment=null;[crew.x,crew.y,crew.z]=pt;Object.assign(crew,{vx:0,vz:0,vy:0,speed:0,heading:v.heading,pitch:0,transition:'exit',transitionAt:G.time,goal:null,goalAt:0,path:[],pathAt:0,target:null,thinkAt:G.time+.35});AFPhysics.setPosition(crew.id,pt);AFPhysics.setEnabled(crew.id,true);v.occupant=null;}globalThis.AFSeats?.beginEntry(v,p,G);v.occupant=p;p.vehicle=v;G.vehicle=v;G.cameraMode=0;G.lookYaw=0;G.lookPitch=0;AFPhysics.setEnabled(p.id,false);AFInput.clear();notice(v.name.toUpperCase(),2.5);return true}
function vehicleExitPoint(v,p){const m=axes(v.heading,0,0);let pt;for(const offset of [[-v.half[0]-1.8,0,0],[v.half[0]+1.8,0,0],[0,0,-v.half[2]-1.8]]){let a=local([v.x,v.y,v.z],m,offset);a[1]=Math.max(ground(a[0],a[2])+(p.crouch?.59:.95),v.type==='jet'?v.y:0);const obstruction=AFPhysics.raycast(add(a,[0,1,0]),[0,-1,0],1.8,v.id);if((!obstruction||obstruction.kind==='terrain')&&AFPhysics.canPlaceCharacter(p.id,a)){pt=a;break}}return pt;}
function exitVehicle(){const G=AFGame,v=G.vehicle,p=G.player;if(!v)return;const pt=vehicleExitPoint(v,p);
 if(!pt){notice('EXIT BLOCKED',1.2);return}globalThis.AFSeats?.beginExit(v,p,G);v.occupant=null;G.vehicle=null;p.vehicle=null;[p.x,p.y,p.z]=pt;p.heading=v.heading;p.pitch=0;p.vx=p.vz=0;p.transition='exit';p.transitionAt=G.time;p.vy=v.type==='jet'?-3:0;p.parachute=v.type==='jet'&&p.y-ground(p.x,p.z)>8;AFPhysics.setPosition(p.id,pt);AFPhysics.setEnabled(p.id,true);G.cameraMode=0;notice(p.parachute?'PARACHUTE DEPLOYED':'ON FOOT',1.5)}
function respawnVehicle(v){Object.assign(v,v.spawn,{health:v.maxHealth,alive:true,speed:0,pitch:0,roll:0,throttle:0,steer:0,brake:0,fireAt:0,occupant:null,creditActor:null,slots:[0,0,0,0],ammo:4,recoil:0,waterDisabled:false});const pose=v.type==='tank'||v.type==='jeep'?groundVehiclePose(v.type,v.x,v.z,v.heading):null;v.y=v.type==='boat'?.2:pose?pose.y:ground(v.x,v.z)+(v.type==='jet'?2:.05);if(pose){v.pitch=pose.pitch;v.roll=pose.roll};AFPhysics.setPosition(v.id,[v.x,v.y+v.half[1],v.z],pose?AFPhysics.groundVehicleRotation(v.heading,pose.pitch,pose.roll):{x:0,y:Math.sin(v.heading/2),z:0,w:Math.cos(v.heading/2)});AFPhysics.resetVehicleHazards?.(v.id);AFPhysics.setEnabled(v.id,true)}
function driveVehicle(v,dt){const G=AFGame,I=AFInput;let thrust=(I.down('KeyW')?1:0)-(I.down('KeyS')?1:0)+I.pad.y+I.touch.y,turn=(I.down('KeyD')?1:0)-(I.down('KeyA')?1:0)+I.pad.x+I.touch.x;v.throttle=clamp(thrust);v.steer=clamp(turn,-1,1);v.brake=I.down('Space')||I.down('PadBrake');
 if((v.type==='jeep'||v.type==='tank')&&AFPhysics.actors.get(v.id)?.dynamic){if(Math.abs(v.roll||0)>1.25&&Math.abs(v.speed||0)<4&&G.time>(v.recoveryNotice||0)){notice('ROLLED OVER • PAUSE → SUSPENSION DIAGNOSTICS → RECOVER',4);v.recoveryNotice=G.time+6;}AFPhysics.driveVehicle(v.id,{throttle:clamp(thrust,-1,1),steer:clamp(turn,-1,1),brake:v.brake},dt);if(v.waterDisabled)v.speed=0;G.lookYaw+=I.mx*.0024+I.pad.lookX*dt*1.8;G.lookPitch=clamp(G.lookPitch-I.my*.0024+I.pad.lookY*dt*1.4,-.55,.65);I.mx=I.my=0;return;}
 let speedTarget=clamp(thrust,-.45,1)*v.maxSpeed*(I.down('ShiftLeft')||I.down('PadBoost')?1.12:1);v.speed=mix(v.speed,speedTarget,1-Math.exp(-dt*(thrust?1.1:1.8)));if(I.down('Space')||I.down('PadBrake'))v.speed*=Math.exp(-dt*5);
 v.heading+=turn*v.turn*clamp(v.speed/5,-1,1)*dt;G.lookYaw+=I.mx*.0024+I.pad.lookX*dt*1.8;G.lookPitch=clamp(G.lookPitch-I.my*.0024+I.pad.lookY*dt*1.4,-.55,.65);I.mx=I.my=0;
 const nx=v.x+sin(v.heading)*v.speed*dt,nz=v.z+cos(v.heading)*v.speed*dt,h=ground(nx,nz);if(v.type==='boat'&&h>-.7||v.type!=='boat'&&h<-1.0){v.speed*=.6;return}
 const pose=v.type==='tank'||v.type==='jeep'?groundVehiclePose(v.type,nx,nz,v.heading):null;if(pose&&!pose.safe){v.speed*=.3;return}const y=v.type==='boat'?.2+sin(G.time*2)*.07:pose?pose.y: h+.06,delta=[nx-v.x,y-v.y,nz-v.z],r=AFPhysics.moveVehicle(v.id,delta,v.heading);if(r){v.x=r.x;v.y=r.y-v.half[1];v.z=r.z;if(r.hit){if(Math.abs(v.speed)>12)damageEntity(v,Math.abs(v.speed)*.22,null);v.speed*=.3}}
 const wheel=2.0,front=ground(v.x+sin(v.heading)*wheel,v.z+cos(v.heading)*wheel),back=ground(v.x-sin(v.heading)*wheel,v.z-cos(v.heading)*wheel);if(v.type==='tank'||v.type==='jeep'){const p=groundVehiclePose(v.type,v.x,v.z,v.heading);v.pitch=mix(v.pitch,p.pitch,1-Math.exp(-dt*10));v.roll=mix(v.roll,p.roll,1-Math.exp(-dt*10))}else{v.pitch=mix(v.pitch,clamp(Math.atan2(front-back,wheel*2),-.4,.4),dt*8);v.roll=mix(v.roll,-turn*v.speed*.002,dt*5)}
 if(v.type==='boat'&&Math.abs(v.speed)>2&&Math.random()<dt*28){for(let side of [-1,1]){let pos=local([v.x,.2,v.z],axes(v.heading,0,0),[side*1.2,0,-3]);fx.puff(pos,[side*cos(v.heading)*2,1.8,-side*sin(v.heading)*2],.3,.8,0xc9eddf,3,.8,4)}}
}
function flyVehicle(v,dt,controls=AFInput){const G=AFGame,I=controls;let x=clamp((+I.down('KeyD'))-(+I.down('KeyA'))+I.pad.x+I.touch.x,-1,1),y=clamp((+I.down('KeyW'))-(+I.down('KeyS'))+I.pad.y+I.touch.y,-1,1);if(I.mx||I.my){v.mouseX=clamp((v.mouseX||0)+I.mx*.003,-1,1);v.mouseY=clamp((v.mouseY||0)-I.my*.003,-1,1)}I.mx=I.my=0;x=clamp(x+(v.mouseX||0),-1,1);y=clamp(y+(v.mouseY||0),-1,1);v.mouseX=(v.mouseX||0)*Math.exp(-dt*3);v.mouseY=(v.mouseY||0)*Math.exp(-dt*3);
 v.throttle=clamp(v.throttle+dt*((+I.down('KeyT'))-(+I.down('KeyG'))+I.pad.lookY)*.4);v.burn=I.down('ShiftLeft')||I.down('PadBoost');const airspeed=Math.max(0,v.speed),lift=clamp((airspeed-45)/65);v.roll=mix(v.roll,x*1.15,1-Math.exp(-dt*3.4));v.heading+=(sin(v.roll)*9.81/Math.max(75,airspeed)*3.8+((+I.down('KeyE'))-(+I.down('KeyQ'))+I.pad.lookX)*.25)*dt;
 v.pitch=clamp(v.pitch+y*dt*.65*lift,-1.35,1.35);const force=(v.burn?38:5+v.throttle*25)-airspeed*airspeed*.00048-9.81*sin(v.pitch);v.speed=clamp(airspeed+force*dt,0,360);let floor=ground(v.x,v.z),onGround=v.y<=Math.max(0,floor)+2.2;
 if(onGround&&v.speed<65){v.pitch=0;v.y=Math.max(0,floor)+2.2}else if(lift<.65)v.pitch-=dt*(.65-lift)*.33;
 let m=axes(v.heading,v.pitch,v.roll),delta=m[2].map(n=>n*v.speed*dt);if(!onGround)delta[1]-=(1-lift)*9.81*dt;
 let collision=AFPhysics.sweepSphere([v.x,v.y,v.z],delta,1.5,v.id);if(collision&&(!onGround||collision.kind!=='terrain')){if(collision.point){v.x=collision.point.x;v.y=collision.point.y;v.z=collision.point.z}damageEntity(v,10000,null);return}
 v.x+=delta[0];v.y+=delta[1];v.z+=delta[2];if(onGround&&v.speed<65)v.y=Math.max(0,ground(v.x,v.z))+2.2;else if(v.y<Math.max(0,ground(v.x,v.z))+1.5){damageEntity(v,10000,null);return}
 if(v.y>4000){v.pitch=Math.min(0,v.pitch);v.y=4000}if(Math.abs(v.x)>7600||Math.abs(v.z)>7600){notice('RETURN TO THE BATTLEFIELD',1);v.heading=Math.atan2(-v.x,-v.z)}AFPhysics.setPosition(v.id,[v.x,v.y,v.z]);v.g=1+Math.abs(x)*3+y*3;
}
function playerVehicleAim(v){const G=AFGame,dir=axes(v.heading+G.lookYaw,G.lookPitch,0)[2];if(v.type==='tank'){const t=AFVehicleView.transforms(v,dir);return{dir,origin:t.muzzle,barrelDir:t.barrelBasis[2],transform:t}}if(v.type==='jeep'){const t=AFVehicleView.jeepGun(v,dir);return{dir:t.dir,origin:t.muzzle,barrelDir:t.barrelDir,transform:t}}const basis=axes(v.heading,v.pitch||0,v.roll||0);let origin=[v.x,v.y+v.seat+.3,v.z];return{dir,origin:add(origin,dir,v.half[2]+.4)}}
function fireVehicle(v){const G=AFGame;if(G.time<v.fireAt)return;if(v.type==='jet'){s.slots=v.slots;s.ammo=v.ammo;fx.fire();v.ammo=s.ammo;return}const {dir,origin}=playerVehicleAim(v);if(v.weapon==='cannon'){v.fireAt=G.time+2.5;G.shells.push({p:origin,vel:dir.map(n=>n*190),life:5,owner:combatSource(v)});sound.effect('launch',0,origin);G.recoil=1.2;v.recoil=1;fx.puff(origin.slice(),[0,2,0],1.7,.12,0xffd992,1,1)}else{v.fireAt=G.time+.10;const hit=AFPhysics.raycast(origin,dir,900,[v.id,v.occupant?.id]);const end=hit?[hit.point.x,hit.point.y,hit.point.z]:add(origin,dir,900);G.tracers.push({a:origin,b:end,t:.08,team:v.team});sound.gun(0,true,origin);G.recoil=.25;if(globalThis.AFDestruction)globalThis.AFDestruction.damage(hit,8,'vehicle-mg');if(hit?.entity?.team!==v.team)damageEntity(hit?.entity,hit?.entity?.type==='soldier'?38:8,v);if(hit)fx.puff(end,[0,1,0],.2,.4,0xd6bb96,3,1)}}
function updateVehicles(dt){const G=AFGame;for(const v of G.vehicles){v.recoil=mix(v.recoil||0,0,1-Math.exp(-dt*12));if(!v.alive){if(G.time>v.respawnAt)respawnVehicle(v);else if(Math.random()<dt*8)fx.puff([v.x,v.y+1.5,v.z],[1,3,0],1.5,4,0x4e465e,2.5,.9);continue}if(v===G.vehicle){if(v.type==='jet')flyVehicle(v,dt);else driveVehicle(v,dt);const p=G.player;p.x=v.x;p.y=v.y+v.seat;p.z=v.z;p.heading=v.heading;p.speed=Math.abs(v.speed)}if(!v.occupant&&!AFPhysics.actors.get(v.id)?.dynamic&&Math.abs(v.speed)>.1){
 if(v.type==='jet'){v.throttle=Math.max(0,v.throttle-dt*.06);v.speed=Math.max(0,v.speed+dt*(v.throttle*20-12));v.pitch=clamp(v.pitch-dt*(v.speed<85?.20:.015),-1.4,1.4);v.heading+=Math.sin(v.roll)*dt*.13;let d=axes(v.heading,v.pitch,v.roll)[2].map(n=>n*v.speed*dt);let hit=AFPhysics.sweepSphere([v.x,v.y,v.z],d,1.5,v.id);if(hit||v.y+d[1]<Math.max(0,ground(v.x+d[0],v.z+d[2]))+1.5){damageEntity(v,10000,null)}else{v.x+=d[0];v.y+=d[1];v.z+=d[2];AFPhysics.setPosition(v.id,[v.x,v.y,v.z])}}
 else{v.speed*=Math.exp(-dt*1.8);let nx=v.x+sin(v.heading)*v.speed*dt,nz=v.z+cos(v.heading)*v.speed*dt,pose=v.type==='tank'||v.type==='jeep'?groundVehiclePose(v.type,nx,nz,v.heading):null,ny=v.type==='boat'?.2:pose?pose.y:ground(nx,nz)+.06;if(v.type==='boat'?ground(nx,nz)<-.5:ny>0){let r=AFPhysics.moveVehicle(v.id,[nx-v.x,ny-v.y,nz-v.z],v.heading);if(r){v.x=r.x;v.y=r.y-v.half[1];v.z=r.z;if(r.hit)v.speed=0}}}
 }
 if(v.health<v.maxHealth*.4&&Math.random()<dt*6)fx.puff([v.x,v.y+1.5,v.z],[.4,2,0],.6,3,0x655466,2,.85);v.o=[v.x,v.y,v.z]}
 for(let i=G.shells.length-1;i>=0;i--){let q=G.shells[i];q.life-=dt;let d=q.vel.map(x=>x*dt),hit=AFPhysics.sweepSphere(q.p,d,.18,[q.owner.id,q.owner.creditActor?.id]);q.vel[1]-=9.81*dt;let old=q.p;q.p=add(q.p,d);G.tracers.push({a:old,b:q.p,t:.16,team:q.owner.team});if(hit||q.life<0){let p=hit?[hit.point.x,hit.point.y,hit.point.z]:q.p;fx.baseImpact(p[0],p[2],.20,p[1]);if(globalThis.AFDestruction)globalThis.AFDestruction.explode(p,8,380,q.owner);blastDamage(p,8,380,q.owner);G.shells.splice(i,1)}}
}
