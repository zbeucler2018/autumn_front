/* AUTUMN FRONT — Rapier collision adapter. Coordinates are metres, Y up.
 * Actor positions are collider centres. Gameplay supplies gravity/flight forces.
 */
(function(root){
'use strict';
let R,world,groundFn,controller,botController; const actors=new Map(), tags=new Map();
const vec=v=>Array.isArray(v)||ArrayBuffer.isView(v)?{x:v[0],y:v[1],z:v[2]}:{x:v.x,y:v.y,z:v.z};
const plus=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
const identity={x:0,y:0,z:0,w:1};
function ignored(exclude,c){ const tag=tags.get(c.handle);return !(Array.isArray(exclude)?exclude.includes(tag?.id):exclude!==undefined&&exclude!==null&&tag?.id===exclude); }
function tag(c,id,entity,kind){tags.set(c.handle,{id,entity,kind});return c;}
function result(hit,origin,direction,distance){if(!hit)return null;const info=tags.get(hit.collider.handle)||{};return {...info,collider:hit.collider,distance,point:plus(origin,{x:direction.x*distance,y:direction.y*distance,z:direction.z*distance}),normal:hit.normal||hit.normal1};}
const api={
 async init(options={}){
  if(world)world.free(); actors.clear();tags.clear();
  R=options.RAPIER||(await import(options.moduleURL||'/vendor/rapier.mjs')).default;await R.init();
  world=new R.World({x:0,y:-9.81,z:0});groundFn=options.ground||(()=>0);
  if(options.heights){
   const n=options.size||1024,spacing=options.spacing||16,source=options.heights;
   // Rapier heightfield rows are Z; column-major storage requires transposition.
   const heights=new Float32Array((n+1)*(n+1));
   for(let x=0;x<=n;x++)for(let z=0;z<=n;z++)heights[z+x*(n+1)]=source[(x%n)+(z%n)*n];
   tag(world.createCollider(R.ColliderDesc.heightfield(n,n,heights,{x:n*spacing,y:1,z:n*spacing})), 'terrain',null,'terrain');
  }else tag(world.createCollider(R.ColliderDesc.heightfield(32,32,new Float32Array(33*33),{x:16384,y:1,z:16384})),'terrain',null,'terrain');
  for(const [i,o] of (options.map?.obstacles||[]).entries()){
   const base=o.y??groundFn(o.x,o.z),q={x:0,y:Math.sin((o.heading||0)/2),z:0,w:Math.cos((o.heading||0)/2)};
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
 createVehicle(id,position,halfExtents,entity){
  api.remove(id);const e=vec(halfExtents),p=vec(position);const collider=world.createCollider(R.ColliderDesc.cuboid(e.x,e.y,e.z).setTranslation(p.x,p.y,p.z));const a={id,collider,entity,halfExtents:e,kind:'vehicle'};actors.set(id,a);tag(collider,id,entity,'vehicle');return a;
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
  const a=actors.get(id);if(!a)return null;const p=a.collider.translation(),d=vec(delta),q={x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)};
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
 setPosition(id,p,rotation){const a=actors.get(id);if(a){a.collider.setTranslation(vec(p));if(rotation)a.collider.setRotation(rotation);} },
 setEnabled(id,on){actors.get(id)?.collider.setEnabled(on);},
 position(id){return actors.get(id)?.collider.translation();},
 remove(id){const a=actors.get(id);if(a){tags.delete(a.collider.handle);world.removeCollider(a.collider,true);actors.delete(id);}},
 step(dt=1/60){world.timestep=Math.min(.05,Math.max(.001,dt));world.step();},
 raycast(origin,direction,max=1000,exclude){
  const p=vec(origin),d=vec(direction),len=Math.hypot(d.x,d.y,d.z);if(len<1e-9)return null;d.x/=len;d.y/=len;d.z/=len;
  const hit=world.castRayAndGetNormal(new R.Ray(p,d),max,true,undefined,undefined,undefined,undefined,c=>ignored(exclude,c));return result(hit,p,d,hit?.timeOfImpact);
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
 get world(){return world;},get actors(){return actors;},get RAPIER(){return R;}
};root.AFPhysics=api;
})(globalThis);
