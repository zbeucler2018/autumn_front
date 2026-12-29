/* AUTUMN FRONT — Rapier collision adapter. Coordinates are metres, Y up.
 * Actor positions are collider centres. Gameplay supplies gravity/flight forces.
 */
(function(root){
'use strict';
let R,world,groundFn,controller,botController,waterLevel=0; const actors=new Map(), tags=new Map(), vehicleControllers=new Map();
const vec=v=>Array.isArray(v)||ArrayBuffer.isView(v)?{x:v[0],y:v[1],z:v[2]}:{x:v.x,y:v.y,z:v.z};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const plus=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
const identity={x:0,y:0,z:0,w:1};
function ignored(exclude,c){ const tag=tags.get(c.handle);return !(Array.isArray(exclude)?exclude.includes(tag?.id):exclude!==undefined&&exclude!==null&&tag?.id===exclude); }
function tag(c,id,entity,kind){tags.set(c.handle,{id,entity,kind});return c;}
function result(hit,origin,direction,distance){if(!hit)return null;const info=tags.get(hit.collider.handle)||{};return {...info,collider:hit.collider,distance,point:plus(origin,{x:direction.x*distance,y:direction.y*distance,z:direction.z*distance}),normal:hit.normal||hit.normal1};}
function quatAxes(q){const x=q.x||0,y=q.y||0,z=q.z||0,w=q.w??1;return {forward:{x:2*(x*z+w*y),y:2*(y*z-w*x),z:1-2*(x*x+y*y)},right:{x:1-2*(y*y+z*z),y:2*(x*y+w*z),z:2*(x*z-w*y)},up:{x:2*(x*y-w*z),y:1-2*(x*x+z*z),z:2*(y*z+w*x)}};}
function quatMul(a,b){return {x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};}
function vehicleRotation(heading,pitch=0,roll=0){const yaw={x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)},tilt={x:-Math.sin(pitch/2),y:0,z:0,w:Math.cos(pitch/2)},bank={x:0,y:0,z:-Math.sin(roll/2),w:Math.cos(roll/2)};return quatMul(quatMul(yaw,tilt),bank);}
function vehiclePose(a){const p=a.body.translation(),q=a.body.rotation(),b=quatAxes(q),f=b.forward,r=b.right,u=b.up,grounded=a.vehicle?[0,1,2,3].some(i=>a.vehicle.wheelIsInContact(i)):false;const root={x:p.x-u.x*a.halfExtents.y,y:p.y-u.y*a.halfExtents.y,z:p.z-u.z*a.halfExtents.y};return {x:root.x,y:root.y,z:root.z,heading:Math.atan2(f.x,f.z),pitch:Math.atan2(f.y,Math.hypot(f.x,f.z)),roll:Math.atan2(-r.y,u.y),bodyY:p.y,rotation:q,linvel:a.body.linvel(),angvel:a.body.angvel(),grounded,wheels:a.vehicle?[0,1,2,3].map(i=>{const length=a.vehicle.wheelSuspensionLength(i);return {contact:a.vehicle.wheelIsInContact(i),compression:Math.max(0,a.rest-length),length,force:a.vehicle.wheelSuspensionForce(i),rotation:a.vehicle.wheelRotation(i)??0,steering:a.vehicle.wheelSteering(i)??0};}):[]};}
function syncVehicle(a){const p=vehiclePose(a);a.lastHeading=p.heading;if(a.entity){a.entity.x=p.x;a.entity.y=p.y;a.entity.z=p.z;a.entity.heading=p.heading;a.entity.pitch=p.pitch;a.entity.roll=p.roll;a.entity.groundSpeed=Math.hypot(p.linvel.x,p.linvel.z);a.entity.speed=p.linvel.x*Math.sin(p.heading)+p.linvel.z*Math.cos(p.heading);a.entity.vx=p.linvel.x;a.entity.vz=p.linvel.z;a.entity.grounded=p.grounded;a.entity.suspension=p.wheels;}return p;}
function dynamicHazards(a,dt){
 const e=a.entity;if(!e||!a.body||!a.dynamic)return;
 a.hazardClock=(a.hazardClock||0)+dt;
 const p=a.body.translation(),terrain=groundFn(p.x,p.z),rootY=vehiclePose(a).y;
 // Water is at sea level. The intake must actually be submerged; the lakebed
 // beneath a bridge or an airborne chassis alone is not a reason to disable it.
 const immersed=terrain<waterLevel-.7&&rootY+(e.type==='tank'?.9:.65)<waterLevel;
 e.waterDisabled=immersed;
 if(immersed){
  Object.assign(a.controls,{throttle:0,steer:0,brake:1});
  a.flooding=(a.flooding||0)+dt;
  if(e.alive&&a.flooding>.5&&Number.isFinite(e.maxHealth))root.damageEntity?.(e,e.maxHealth*.06*dt,null);
 }else a.flooding=0;
 // Rapier's actual contact manifolds, not collider centres, define the impact
 // direction. Both chassis velocities are sampled BEFORE the solver responds.
 const threshold=e.type==='tank'?8:10,seen=new Set();
 world.contactPairsWith(a.collider,other=>{
  const info=tags.get(other.handle);if(!info||info.kind==='terrain'||info.kind==='character')return;
  let touching=false,closing=0;
  const otherActor=actors.get(info.id),av=a.preStepVelocity||a.body.linvel(),bv=otherActor?.preStepVelocity||otherActor?.body?.linvel()||{x:0,y:0,z:0};
  world.contactPair(a.collider,other,(manifold,flipped)=>{
   if(!manifold.numSolverContacts())return;
   touching=true;const n=manifold.normal(),sign=flipped?-1:1;
   closing=Math.max(closing,sign*((av.x-bv.x)*n.x+(av.y-bv.y)*n.y+(av.z-bv.z)*n.z));
  });
  if(!touching)return;
  seen.add(other.handle);
  if(a.impactContacts?.has(other.handle))return;
  if(e.alive&&closing>threshold&&a.hazardClock-(a.lastImpactAt??-Infinity)>=.35&&Number.isFinite(e.maxHealth)){
   const amount=Math.min(e.maxHealth*.35,(closing-threshold)*(e.type==='tank'?12:7));
   root.damageEntity?.(e,amount,null);a.lastImpactAt=a.hazardClock;
  }
 });
 a.impactContacts=seen;
}
const api={
 groundVehicleRotation:vehicleRotation,
 async init(options={}){
  if(world)world.free(); actors.clear();tags.clear();vehicleControllers.clear();
  R=options.RAPIER||(await import(options.moduleURL||'/vendor/rapier.mjs')).default;await R.init();waterLevel=options.waterLevel??0;
  world=new R.World({x:0,y:-9.81,z:0});groundFn=options.ground||(()=>0);
  if(options.heights){
   const n=options.size||1024,spacing=options.spacing||16,source=options.heights;
   // Rapier heightfield rows are Z; column-major storage requires transposition.
   const heights=new Float32Array((n+1)*(n+1));
   for(let x=0;x<=n;x++)for(let z=0;z<=n;z++)heights[z+x*(n+1)]=source[(x%n)+(z%n)*n];
   tag(world.createCollider(R.ColliderDesc.heightfield(n,n,heights,{x:n*spacing,y:1,z:n*spacing})), 'terrain',null,'terrain');
  }else tag(world.createCollider(R.ColliderDesc.heightfield(32,32,new Float32Array(33*33),{x:16384,y:1,z:16384})),'terrain',null,'terrain');
  for(const [i,o] of (options.map?.obstacles||[]).entries()){
   const base=o.y??groundFn(o.x,o.z),q=o.rotation||{x:0,y:Math.sin((o.heading||0)/2),z:0,w:Math.cos((o.heading||0)/2)};
   const c=world.createCollider(R.ColliderDesc.cuboid(o.w/2,o.h/2,o.d/2).setTranslation(o.x,base+o.h/2,o.z).setRotation(q));tag(c,'obstacle-'+i,o,'obstacle');
  }
  controller=world.createCharacterController(.035);controller.enableAutostep(.4,.25,false);controller.enableSnapToGround(.35);controller.setMaxSlopeClimbAngle(Math.PI/4);controller.setMinSlopeSlideAngle(Math.PI*5/18);
  botController=world.createCharacterController(.035);botController.enableAutostep(.4,.25,false);botController.enableSnapToGround(.35);botController.setMaxSlopeClimbAngle(Math.PI*.28);botController.setMinSlopeSlideAngle(Math.PI*.32);
  world.step();api.ready=true;return api;
 },
 createStaticBox(id,position,halfExtents,heading,entity){
  api.remove(id);const p=vec(position),e=vec(halfExtents),q={x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)};
  const collider=world.createCollider(R.ColliderDesc.cuboid(e.x,e.y,e.z).setTranslation(p.x,p.y,p.z).setRotation(q));actors.set(id,{id,collider,entity,kind:"obstacle"});tag(collider,id,entity,"obstacle");return collider;
 },
 createCharacter(id,position,entity,options={}){
  api.remove(id);const radius=options.radius||.35,height=options.height||1.8;
  const collider=world.createCollider(R.ColliderDesc.capsule(Math.max(.01,height/2-radius),radius).setTranslation(...Object.values(vec(position))));
  const a={id,collider,entity,height,standingHeight:height,radius,crouched:false,kind:'character'};actors.set(id,a);tag(collider,id,entity,'character');return a;
 },
 createVehicle(id,position,halfExtents,entity,options={}){
  api.remove(id);const e=vec(halfExtents),p=vec(position),dynamic=options.dynamic!==false&&(entity?.type==='jeep'||entity?.type==='tank');
  if(!dynamic){const collider=world.createCollider(R.ColliderDesc.cuboid(e.x,e.y,e.z).setTranslation(p.x,p.y,p.z));const a={id,collider,entity,halfExtents:e,kind:'vehicle',dynamic:false};actors.set(id,a);tag(collider,id,entity,'vehicle');return a;}
  const mass=options.mass??(entity?.type==='tank'?1200:650),rest=options.suspensionRest??(entity?.type==='tank' ? .62 : .48),radius=options.wheelRadius??(entity?.type==='tank' ? .48 : .34),heading=entity?.heading||0;
  const q=vehicleRotation(heading,entity?.pitch||0,entity?.roll||0);
  const desc=R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setAdditionalMass(mass).setLinearDamping(options.linearDamping??.18).setAngularDamping(options.angularDamping??1.8).setCcdEnabled(true);
  desc.canSleep=false;
  // groundVehiclePose already places the authored root at the wheel-mount
  // clearance (.07 m). A second type-specific offset preloaded the tank's
  // springs and launched it; start at the supplied support pose instead.
  const body=world.createRigidBody(desc),hull=R.ColliderDesc.cuboid(e.x*.96,e.y,e.z*.88).setFriction(entity?.type==='tank'?.82:.95).setRestitution(.05).setTranslation(0,entity?.type==='tank' ? .28 : .22,0),collider=world.createCollider(hull,body);
  const a={id,collider,body,entity,halfExtents:e,kind:'vehicle',dynamic:true,controls:{throttle:0,steer:0,brake:0},mass,rest,radius,lastHeading:heading,traction:entity?.type==='tank'?.86:.96,steeringAngle:0,antiRoll:entity?.type==='tank'?1.15:1.0};
  const vc=world.createVehicleController(body);vc.indexUpAxis=1;vc.setIndexForwardAxis=2;
  // The ray origin is the upper suspension mount. Keep a small chassis
  // clearance above the terrain so the spring carries the vehicle's weight.
  const wx=e.x*.82,wz=e.z*.74,wy=rest+radius-e.y-.07;
  for(const [x,z] of [[-wx,wz],[wx,wz],[-wx,-wz],[wx,-wz]])vc.addWheel({x,y:wy,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},rest,radius);
  for(let i=0;i<vc.numWheels();i++){
   vc.setWheelSuspensionStiffness(i,entity?.type==='tank'?285:215);
   // Rapier multiplies each wheel's damper by the full chassis mass.
   // These coefficients avoid alternating zero-force/contact frames at 60 Hz.
   vc.setWheelSuspensionCompression(i,entity?.type==='tank'?10:9);
   vc.setWheelSuspensionRelaxation(i,entity?.type==='tank'?14:12);
   vc.setWheelMaxSuspensionForce?.(i,mass*9.81*.78);
   vc.setWheelFrictionSlip(i,entity?.type==='tank'?2.45:2.05);
   vc.setWheelSideFrictionStiffness(i,entity?.type==='tank'?1.7:1.9);
  }
  a.vehicle=vc;vehicleControllers.set(id,vc);actors.set(id,a);tag(collider,id,entity,'vehicle');return a;
 },
 applyVehicleControls(a){
  const c=a.controls,vc=a.vehicle,throttle=Math.max(-1,Math.min(1,c.throttle||0)),steer=Math.max(-1,Math.min(1,c.steer||0));
  // Rapier accepts a maximum braking impulse, not a force. Convert the
  // requested deceleration to mass * acceleration * dt per wheel. Production
  // uses the existing 60 Hz simulation; other rates are diagnostic only.
  const basis=quatAxes(a.body.rotation()),velocity=a.body.linvel(),forwardSpeed=velocity.x*basis.forward.x+velocity.y*basis.forward.y+velocity.z*basis.forward.z;
  const maxSpeed=a.entity?.maxSpeed||(a.entity?.type==='tank'?17:32);
  // Fade motor torque near the authored top speed; keep momentum, downhill
  // overspeed and full opposing torque when the driver asks to reverse.
  const driveScale=throttle*forwardSpeed>0?clamp((maxSpeed-Math.abs(forwardSpeed))/(maxSpeed*.25),0,1):1;
  const desiredBrakeDecel=a.entity?.type==='tank'?4.5:5.5;
  const brake=c.brake?a.mass*desiredBrakeDecel*(world?.timestep||1/60)/4:0;
  if(a.entity?.type==='tank'){
   // Tracked vehicles turn by differential traction. Keeping all four rays
   // driven makes a pivot turn possible without inventing a heading teleport.
   const trackForce=a.mass*1.1;
   // Differential traction: a gentle arc at speed, but enough counter-force
   // at zero throttle to pivot without rotating the body by hand.
   const differential=steer*(Math.abs(throttle)*.72+.92),left=trackForce*(throttle*driveScale-differential),right=trackForce*(throttle*driveScale+differential);
   for(let i=0;i<vc.numWheels();i++){vc.setWheelEngineForce(i,i%2?right:left);vc.setWheelBrake(i,brake);vc.setWheelSteering(i,0);}
  }else {
   const engine=throttle*a.mass*3.0*driveScale;
   const chassis=quatAxes(a.body.rotation()),forwardSpeed=Math.abs(a.body.linvel().x*chassis.forward.x+a.body.linvel().y*chassis.forward.y+a.body.linvel().z*chassis.forward.z);
   a.steeringAngle=steer*.58*(1-Math.min(1,forwardSpeed/34)*.38);
   for(let i=0;i<vc.numWheels();i++){vc.setWheelEngineForce(i,engine*(i<2?.46:.54));vc.setWheelBrake(i,brake);vc.setWheelSteering(i,i<2?a.steeringAngle:0);}
  }
  a.trackInput={throttle,steer,brake};
 },
 driveVehicle(id,controls={},dt=1/60){
  const a=actors.get(id);if(!a?.dynamic||!a.vehicle)return null;if(a.entity?.waterDisabled)controls={...controls,throttle:0,steer:0,brake:1};Object.assign(a.controls,controls);api.applyVehicleControls(a);a.lastDriveDt=dt;a.body.wakeUp();return vehiclePose(a);
 },
 moveCharacter(id,delta,dt){
  const a=actors.get(id);if(!a)return null;const bot=a.entity?.player===false,control=bot?botController:controller,d=vec(delta);
  // A tiny downward request maintains contact when callers provide zero Y.
  // Never snap an ascending jump back onto the floor.
  if(!bot&&d.y===0)d.y=-.001;
  control.computeColliderMovement(a.collider,d,undefined,undefined,c=>ignored(id,c));
  const movement=control.computedMovement(),p=plus(a.collider.translation(),movement);a.collider.setTranslation(p);
  let hitCeiling=false,groundNormal=null;
  if(!bot||d.y>0)for(let i=0;i<control.numComputedCollisions();i++){const hit=control.computedCollision(i);if(hit.normal1.y<-.5&&d.y>0)hitCeiling=true;if(hit.normal1.y>Math.cos(Math.PI/4)&&(!groundNormal||hit.normal1.y>groundNormal.y))groundNormal={...hit.normal1};}
  const grounded=d.y<=0&&control.computedGrounded();a.grounded=grounded;
  return {...p,grounded,hitCeiling,groundNormal,movement:{x:movement.x,y:movement.y,z:movement.z}};
 },
 moveVehicle(id,delta,heading=0){
  const a=actors.get(id);if(!a)return null;const d=vec(delta),q={x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)},p=a.body?a.body.translation():a.collider.translation();
  if(a.body){const hit=world.castShape(p,q,d,a.collider.shape,.035,1,true,undefined,undefined,undefined,undefined,c=>tags.get(c.handle)?.kind!=='terrain'&&ignored(id,c));const pose=vehiclePose(a);return {...pose,hit:hit?{...tags.get(hit.collider.handle),normal:hit.normal1,fraction:hit.time_of_impact}:null};}
  // Ground vehicles receive terrain-following Y from gameplay. Sweeping their
  // level chassis against an uphill heightfield would block ordinary driving.
  // Buildings, vegetation and actors still block the entire frame's travel.
  const hit=world.castShape(p,q,d,a.collider.shape,.035,1,true,undefined,undefined,a.collider,undefined,c=>tags.get(c.handle)?.kind!=='terrain'&&ignored(id,c));
  const fraction=hit?Math.max(0,hit.time_of_impact-.002):1;const end=plus(p,{x:d.x*fraction,y:d.y*fraction,z:d.z*fraction});a.collider.setTranslation(end);a.collider.setRotation(q);return {...end,grounded:Math.abs(end.y-a.halfExtents.y-groundFn(end.x,end.z))<.6,hit:hit?{...tags.get(hit.collider.handle),normal:hit.normal1,fraction}:null};
 },
 setCrouch(id,on){
  const a=actors.get(id);if(!a||a.kind!=='character')return null;
  if(a.crouched===!!on)return {...a.collider.translation(),crouched:a.crouched,height:a.height};
  const height=on?Math.max(a.radius*2+.1,a.standingHeight*.60):a.standingHeight;
  const p=a.collider.translation(),next={x:p.x,y:p.y+(height-a.height)/2,z:p.z},shape=new R.Capsule(Math.max(.01,height/2-a.radius),a.radius);
  if(!on&&world.intersectionWithShape(next,identity,shape,undefined,undefined,a.collider,undefined,c=>ignored(id,c)))return {...p,crouched:true,height:a.height,blocked:true};
  a.collider.setShape(shape);a.collider.setTranslation(next);a.height=height;a.crouched=!!on;return {...next,crouched:a.crouched,height};
 },
 // Useful for spawn/vehicle-exit candidates: test the current stance's full
 // capsule, not a centre ray. The caller selects terrain-following positions.
 canPlaceCharacter(id,position){const a=actors.get(id);if(!a||a.kind!=='character')return false;return !world.intersectionWithShape(vec(position),identity,a.collider.shape,undefined,undefined,a.collider,undefined,c=>ignored(id,c));},
  setPosition(id,p,rotation){const a=actors.get(id);if(a){const q=rotation||null;if(a.body){a.body.setTranslation(vec(p),true);if(q)a.body.setRotation(q,true);a.body.setLinvel({x:0,y:0,z:0},true);a.body.setAngvel({x:0,y:0,z:0},true);if(a.controls)Object.assign(a.controls,{throttle:0,steer:0,brake:0});a.body.wakeUp();}else{a.collider.setTranslation(vec(p));if(q)a.collider.setRotation(q);}} },
 setHeading(id,heading){const a=actors.get(id);if(!a?.body)return null;const q=a.body.rotation(),yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));let d=heading-yaw;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;if(Math.abs(d)>.025)a.body.setRotation({x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)},true);return vehiclePose(a);},
 setEnabled(id,on){actors.get(id)?.collider.setEnabled(on);},
 position(id){return actors.get(id)?.collider.translation();},
 remove(id){const a=actors.get(id);if(a){tags.delete(a.collider.handle);if(a.vehicle){vehicleControllers.delete(id);world.removeVehicleController(a.vehicle);}if(a.body)world.removeRigidBody(a.body);else world.removeCollider(a.collider,true);actors.delete(id);}},
  step(dt=1/60){
   world.timestep=Math.min(.05,Math.max(.001,dt));for(const a of actors.values())if(a.dynamic&&a.vehicle){a.preStepVelocity=a.body.linvel();if(a.entity&&a.lastHeading!=null){let d=(a.entity.heading??a.lastHeading)-a.lastHeading;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;if(Math.abs(d)>.05)api.setHeading(a.id,a.entity.heading);}if(a.entity&&(!a.entity.alive||a.entity.occupant==null)){Object.assign(a.controls,{throttle:0,steer:0,brake:1});}api.applyVehicleControls(a);a.vehicle.updateVehicle(world.timestep,R.QueryFilterFlags?.EXCLUDE_SENSORS??undefined,undefined,c=>c.handle!==a.collider.handle);
   // Apply modest lateral tire damping in the chassis frame. Rapier's ray
   // controller supplies normal force and longitudinal drive; this closes the
   // arcade gap where a jeep slides sideways across slopes while retaining
   // momentum and collision response from the rigid body.
   const b=quatAxes(a.body.rotation()),vel=a.body.linvel(),side=vel.x*b.right.x+vel.y*b.right.y+vel.z*b.right.z,contactCount=[0,1,2,3].filter(i=>a.vehicle.wheelIsInContact(i)).length;
   const grip=contactCount?Math.min(1.0,a.traction*(contactCount/4+.25)):0;
   if(Math.abs(side)>.03&&grip){const damping=1-Math.exp(-grip*3.0*world.timestep),impulse=-side*a.mass*damping;a.body.applyImpulse({x:b.right.x*impulse,y:b.right.y*impulse,z:b.right.z*impulse},true);}
  }world.step();for(const a of actors.values())if(a.dynamic&&a.vehicle){
   const contacts=[0,1,2,3].map(i=>a.vehicle.wheelIsInContact(i));
   // Anti-roll torque is driven only by measured left/right suspension travel.
   // It keeps the authored hull from hanging in the air on one side while
   // allowing genuine roll on impacts and airborne jumps.
   if(contacts.filter(Boolean).length>=2){const l=(a.vehicle.wheelSuspensionLength(0)+a.vehicle.wheelSuspensionLength(2))*.5,r=(a.vehicle.wheelSuspensionLength(1)+a.vehicle.wheelSuspensionLength(3))*.5;const rollError=(l-r)/Math.max(.1,a.rest);const torque=clamp(rollError,-.5,.5)*a.mass*9.81*a.antiRoll*.015*60*world.timestep;const b=quatAxes(a.body.rotation());a.body.applyTorqueImpulse({x:b.forward.x*torque,y:b.forward.y*torque,z:b.forward.z*torque},true);}
   if(a.entity?.type==='tank'&&contacts.filter(Boolean).length>=2){
    const b=quatAxes(a.body.rotation()),input=a.controls.steer||0,desired=input*((Math.abs(a.controls.throttle||0)>.08)?.78:1.45),current=a.body.angvel().x*b.up.x+a.body.angvel().y*b.up.y+a.body.angvel().z*b.up.z;
    const inertia=a.mass*(a.halfExtents.x*a.halfExtents.x+a.halfExtents.z*a.halfExtents.z)/3;
    const yawImpulse=clamp((desired-current)*inertia*.55*60*world.timestep,-inertia*.42*60*world.timestep,inertia*.42*60*world.timestep);
    a.body.applyTorqueImpulse({x:b.up.x*yawImpulse,y:b.up.y*yawImpulse,z:b.up.z*yawImpulse},true);
   }
   syncVehicle(a);a.entity&&(a.entity.wheelContacts=contacts);dynamicHazards(a,world.timestep);}},
 raycast(origin,direction,max=1000,exclude,options){
  const p=vec(origin),d=vec(direction),len=Math.hypot(d.x,d.y,d.z);if(len<1e-9)return null;d.x/=len;d.y/=len;d.z/=len;
  const hit=world.castRayAndGetNormal(new R.Ray(p,d),max,true,undefined,undefined,undefined,undefined,c=>ignored(exclude,c)&&!options?.ignoreKinds?.includes(tags.get(c.handle)?.kind));return result(hit,p,d,hit?.timeOfImpact);
 },
 sweepSphere(origin,delta,radius=.1,exclude){
  const p=vec(origin),d=vec(delta),length=Math.hypot(d.x,d.y,d.z);if(length<1e-9)return null;
  const hit=world.castShape(p,identity,d,new R.Ball(radius),0,1,true,undefined,undefined,undefined,undefined,c=>ignored(exclude,c));
  const direction={x:d.x/length,y:d.y/length,z:d.z/length};
  let answer=hit?{...result(hit,p,direction,hit.time_of_impact*length),fraction:hit.time_of_impact}:null;
  // Rapier 0.21 can miss horizontal sphere sweeps against heightfield slopes.
  // A centre-line ray supplies an independently tested terrain crossing check;
  // back the hit off by the sphere's radius projected onto the surface normal.
  const ray=api.raycast(p,direction,length,exclude);
  if(ray){const facing=-(ray.normal.x*direction.x+ray.normal.y*direction.y+ray.normal.z*direction.z),distance=Math.max(0,ray.distance-radius/Math.max(.05,facing));if(!answer||distance<answer.distance)answer={...ray,distance,point:plus(p,{x:direction.x*distance,y:direction.y*distance,z:direction.z*distance}),fraction:distance/length};}
  return answer;
 },
 get world(){return world;},get actors(){return actors;},get RAPIER(){return R;},get vehicleControllers(){return vehicleControllers;},
 createDynamicBody(id,position,shape,entity,options={}){api.remove(id);const p=vec(position),e=vec(shape),d=R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setAdditionalMass(options.mass??10).setCcdEnabled(!!options.ccd);if(options.rotation)d.setRotation(options.rotation);if(options.linearDamping!=null)d.setLinearDamping(options.linearDamping);if(options.angularDamping!=null)d.setAngularDamping(options.angularDamping);const body=world.createRigidBody(d);if(options.linvel)body.setLinvel(vec(options.linvel),true);if(options.angvel)body.setAngvel(vec(options.angvel),true);const collider=world.createCollider(R.ColliderDesc.cuboid(e.x,e.y,e.z).setFriction(options.friction??.6).setRestitution(options.restitution??.05),body);const a={id,body,collider,entity,halfExtents:e,kind:options.kind||'debris',dynamicBody:true,center:true};actors.set(id,a);tag(collider,id,entity,a.kind);return a;},
 createDynamicDebris(id,position,shape,entity,options={}){return api.createDynamicBody(id,position,shape,entity,{...options,kind:options.kind||'debris'});},
 removeDynamicBody(id){api.remove(id);},
 resetVehicleHazards(id){const a=actors.get(id);if(!a?.dynamic)return;a.flooding=0;a.impactContacts=new Set();a.lastImpactAt=-Infinity;a.preStepVelocity={x:0,y:0,z:0};Object.assign(a.controls,{throttle:0,steer:0,brake:1});if(a.entity)a.entity.waterDisabled=false;},
 body(id){return actors.get(id)?.body||null;},
 sleep(id){actors.get(id)?.body?.sleep();},
 dynamicSnapshot(id){const a=actors.get(id);if(!a?.body)return null;if(a.dynamicBody){const p=a.body.translation(),q=a.body.rotation();return {id:a.id,x:p.x,y:p.y,z:p.z,bodyY:p.y,rotation:q,linvel:a.body.linvel(),angvel:a.body.angvel(),sleeping:a.body.isSleeping?.()??false,kind:a.kind};}return vehiclePose(a);},
 recoverVehicle(id){const a=actors.get(id);if(!a?.body)return null;const p=a.body.translation(),q=a.body.rotation(),b=quatAxes(q);if(groundFn(p.x,p.z)<-.7)return null;if(b.up.y>.35)return vehiclePose(a);const yaw=Math.atan2(b.forward.x,b.forward.z),h=groundFn(p.x,p.z)+a.halfExtents.y+.18;a.body.setTranslation({x:p.x,y:h,z:p.z},true);a.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);a.body.setLinvel({x:0,y:1.5,z:0},true);a.body.setAngvel({x:0,y:0,z:0},true);a.body.wakeUp();if(a.entity)a.entity.waterDisabled=false;return vehiclePose(a);}
};root.AFPhysics=api;
})(globalThis);
