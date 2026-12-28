/* Bounded selective environment destruction.
 *
 * Destruction is stateful and authored: a hit removes one registered building
 * part, removes its Rapier collider, and exposes a handful of pre-fractured
 * rubble boxes.  The fallback rubble boxes are intentionally static until the
 * shared dynamic-debris adapter is available; this keeps the cap and reset
 * semantics deterministic while preserving real collision geometry.
 */
(function(root){
 'use strict';
 const D=root.AFDestruction={limit:24,debrisCap:32,active:[],events:[],ready:false,eventCap:128,navPending:new Map()};
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 const worldPart=(b,p)=>AFBuildings.point(b,[p.x,p.y,p.z]);
 const physicsId=(p)=>{
  if(!p?.obstacle||!AFPhysics?.actors)return null;
  for(const [id,a] of AFPhysics.actors)if(a.entity===p.obstacle)return id;
  return null;
 };
 const removePartCollider=(p)=>{
  const id=p._physicsId||physicsId(p);if(id){p._physicsId=id;AFPhysics.remove(id);return id;}
  return null;
 };
 const boxMesh=(p,color)=>{const a=[];AFScene.helpers.box(a,0,0,0,p.w,p.h,p.d,color||p.color);return new Float32Array(a);};
 function spawnRubble(b,p){
  const room=Math.max(0,D.debrisCap-D.active.length),count=Math.min(4,room);if(!count)return;
  const shades=[.68,.82,.58,1.02];
  for(let i=0;i<count;i++){
   const f=.72+i*.10, sx=Math.max(.16,p.w*.22), sy=Math.min(.34,Math.max(.12,p.h*.12)), sz=Math.max(.14,p.d*.72);
   // Keep the four settled fragments at the breach shoulders. The centerline
   // remains wide enough for the player capsule to pass through immediately.
   const local={x:p.x+(i%2?.64:-.64)*p.w,y:p.y+sy,z:p.z+(i<2?.55:-.55)*Math.max(p.d,.7)};
   const q=worldPart(b,local), id=`debris-${b.id}-${p.destructionId}-${D.events.length}-${i}`;
   const half={x:Math.max(.06,sx*f),y:Math.max(.06,sy),z:Math.max(.06,sz*f)},entity={kind:'rubble',building:b.id,part:p};
   const dynamic=typeof AFPhysics.createDynamicBody==='function' ? AFPhysics.createDynamicBody(id,[q[0],q[1]+half.y,q[2]],half,entity,{kind:'rubble',mass:Math.max(2,half.x*half.y*half.z*40),ccd:true}) : null;
   if(!dynamic)AFPhysics.createStaticBox(id,[q[0],q[1]+half.y,q[2]],half,b.heading,entity);
   else dynamic.body?.setLinvel?.({x:(i%2?.7:-.7),y:1.6+i*.25,z:(i<2?.35:-.35)},true);
   D.active.push({id,b,p,mesh:boxMesh({w:half.x*2,h:half.y*2,d:half.z*2},p.color),origin:[q[0],q[1]+half.y,q[2]],heading:b.heading,half,dynamic:!!dynamic,age:0,sleeping:!dynamic});
  }
 }
 function rebuildNav(b){
  if(!b)return Promise.resolve(null);
  if(D.navPending.has(b.id))return D.navPending.get(b.id);
  if(root.AFNavigation?.rebuildBuilding){
   const r=Promise.resolve(root.AFNavigation.rebuildBuilding(b)).catch(e=>{console.warn('destruction nav rebuild',e);return false;}).finally(()=>D.navPending.delete(b.id));D.navPending.set(b.id,r);return r;
  } else if(root.AFNavigation) root.AFNavigation.stats.destructionDirty=true;
  return Promise.resolve(null);
 }
 function event(e){D.events.push(e);if(D.events.length>D.eventCap)D.events.splice(0,D.events.length-D.eventCap);}
 function healthFor(p){return p.destructionKind==='glazing'?35:p.destructionKind==='cover'?65:p.destructionKind==='door'?70:100;}
 function destroyPart(b,p,reason='impact',amount=Infinity){
  if(!p||p.destroyed)return false;
  p.health=(p.health??healthFor(p))-amount;if(p.health>0){event({type:'hit',building:b.id,part:p.destructionId,kind:p.destructionKind,reason,health:p.health,time:performance.now()});return false;}
  p.destroyed=true;removePartCollider(p);spawnRubble(b,p);rebuildNav(b);
  b._meshRevision=(b._meshRevision||0)+1;event({type:'destroy',building:b.id,part:p.destructionId,kind:p.destructionKind,reason,time:performance.now()});
  return true;
 }
 D.init=function(){
  if(D.ready)return D;
  for(const b of AFBuildings.buildings||[])for(const p of b.destructibles||[]){p._physicsId=physicsId(p)||`destruction-${b.id}-${p.destructionId}`;if(!physicsId(p)&&!p.destroyed){const q=worldPart(b,p);AFPhysics.createStaticBox(p._physicsId,[q[0],q[1]+p.h*.5,q[2]],[p.w*.5,p.h*.5,p.d*.5],b.heading,p.obstacle);}}
  D.ready=true;return D;
 };
 D.targets=function(){return (AFBuildings.buildings||[]).flatMap(b=>(b.destructibles||[]).filter(p=>!p.destroyed).map(p=>({building:b,part:p})));};
 D.nearest=function(point,radius=4){
  const q=Array.isArray(point)?{x:point[0],y:point[1],z:point[2]}:point;let best=null,bestD=radius;
  for(const b of AFBuildings.buildings||[])for(const p of b.destructibles||[])if(!p.destroyed){const w=worldPart(b,{x:p.x,y:p.y+p.h*.5,z:p.z}),d=dist(q,{x:w[0],y:w[1],z:w[2]});if(d<bestD){best={building:b,part:p,point:w};bestD=d;}}
  for(const door of AFBuildings.doors||[])if(!door.destroyed){const w=AFBuildings.doorPose(door).p,d=dist(q,{x:w[0],y:w[1],z:w[2]});if(d<bestD){best={door,point:w};bestD=d;}}
  return best;
 };
 D.damage=function(point,amount=100,reason='impact'){
  const entityPart=point?.entity?.part?.destructible?point.entity.part:null;
  const entityBuilding=entityPart&&((AFBuildings.buildings||[]).find(b=>(b.destructibles||[]).includes(entityPart)));
  const hit=point?.part||point?.door?point:(entityPart?{part:entityPart,building:entityBuilding}: {part:null});
  const target=hit.part||hit.door?hit:null;
  const found=target||(point?.building&&point?.part?point:null);
  if(!found)return false;
  if(found.door){found.door.health=(found.door.health??70)-amount;if(found.door.health>0){event({type:'hit',building:found.door.b.id,part:found.door.id,kind:'door',reason,health:found.door.health,time:performance.now()});return false;}found.door.destroyed=true;AFPhysics.remove(found.door.id);event({type:'destroy',building:found.door.b.id,part:found.door.id,kind:'door',reason,time:performance.now()});rebuildNav(found.door.b);return true;}
  return destroyPart(found.building,found.part,reason,amount);
 };
 D.explode=function(point,radius,amount,source){const q=Array.isArray(point)?{x:point[0],y:point[1],z:point[2]}:point;let count=0;for(const b of AFBuildings.buildings||[])for(const p of b.destructibles||[])if(!p.destroyed){const w=worldPart(b,{x:p.x,y:p.y+p.h*.5,z:p.z}),d=dist(q,{x:w[0],y:w[1],z:w[2]});if(d>radius)continue;const ray=[w[0]-q.x,w[1]-q.y,w[2]-q.z],h=AFPhysics.raycast(q,ray,d,source?.id);if(h&&h.entity?.part!==p)continue;if(D.damage({entity:p.obstacle,point:w},amount*(1-d/radius),'explosion'))count++;}return count;};
 D.destroy=function(building,destructionId,reason='script'){const b=typeof building==='string'?(AFBuildings.buildings||[]).find(x=>x.id===building):building;const p=b?.destructibles?.find(x=>x.destructionId===destructionId);return b&&p?destroyPart(b,p,reason):false;};
 D.reset=function(){
  for(const r of D.active.splice(0)){AFPhysics.remove(r.id);}
  for(const b of AFBuildings.buildings||[]){for(const p of b.destructibles||[])if(p.destroyed){p.destroyed=false;p._physicsId=p._physicsId||`destruction-${b.id}-${p.destructionId}`;const q=worldPart(b,p);AFPhysics.createStaticBox(p._physicsId,[q[0],q[1]+p.h*.5,q[2]],[p.w*.5,p.h*.5,p.d*.5],b.heading,p.obstacle);}
   for(const d of AFBuildings.doors||[])if(d.b===b&&d.destroyed){d.destroyed=false;d.health=70;const q=AFBuildings.doorPose(d);AFPhysics.createStaticBox(d.id,q.p,[d.w/2,d.h/2,.07],q.h,{kind:'wood-door',door:d});}}
  for(const b of AFBuildings.buildings||[]){for(const p of b.destructibles||[])p.health=healthFor(p);b._meshRevision=(b._meshRevision||0)+1;rebuildNav(b);}
  event({type:'reset',time:performance.now()});return true;
 };
 D.awaitNav=()=>Promise.all([...D.navPending.values()]);
 D.update=function(dt){for(const r of D.active){r.age+=dt;if(r.dynamic){const s=AFPhysics.dynamicSnapshot?.(r.id);if(s){r.origin=[s.x,s.y+r.half.y,s.z];r.heading=s.heading;if(!r.sleeping&&r.age>.8&&Math.hypot(s.linvel?.x||0,s.linvel?.y||0,s.linvel?.z||0)<.5){AFPhysics.sleep?.(r.id);r.sleeping=true;}}}}return D.active.length;};
 D.cleanup=function(options={}){
  const camera=options.camera,maxDistance=options.maxDistance||900;let removed=0;
  if(!camera)return 0;
  for(let i=D.active.length-1;i>=0;i--){const r=D.active[i];if(Math.hypot(r.origin[0]-camera[0],r.origin[2]-camera[2])>maxDistance){AFPhysics.remove(r.id);D.active.splice(i,1);removed++;}}
  return removed;
 };
 function drawBuildings(renderer,camera){
  if(!renderer.battleP)return;for(const b of AFBuildings.buildings||[]){if(Math.hypot(b.x-camera.o[0],b.z-camera.o[2])>1550)continue;renderer.object(AFBuildings.mesh(b),[b.x,b.baseY,b.z],axes(b.heading,0,0));}
 }
 function drawRubble(renderer,camera){
  if(!renderer.battleP)return;for(const r of D.active)if(Math.hypot(r.origin[0]-camera.o[0],r.origin[2]-camera.o[2])<450)renderer.object(r.mesh,r.origin,axes(r.heading,0,0));
 }
 if(root.Renderer?.prototype?.setupBattle){
  const setup=root.Renderer.prototype.setupBattle;
  root.Renderer.prototype.setupBattle=function(scene,models){const filtered={...scene,staticObjects:(scene.staticObjects||[]).filter(o=>!o.buildingId)};setup.call(this,filtered,models);};
  const draw=root.Renderer.prototype.drawBattle;
  root.Renderer.prototype.drawBattle=function(state,camera,use){drawBuildings(this,camera);draw.call(this,state,camera,use);drawRubble(this,camera);};
 }
 if(root.AFBuildings?.init){const init=root.AFBuildings.init;root.AFBuildings.init=function(){const r=init.apply(this,arguments);D.init();return r;};}
 root.addEventListener?.('af-destruction-damage',e=>D.damage(e.detail?.point,e.detail?.amount,e.detail?.reason));
})(globalThis);
