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
 const D=root.AFDestruction={limit:24,debrisCap:32,active:[],events:[],ready:false};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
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
   const f=.5+i*.19, sx=p.w*.42, sy=p.h*.24, sz=p.d*.42;
   const local={x:p.x+(i%2?.24:-.24)*p.w,y:p.y+sy,z:p.z+(i<2?.22:-.22)*p.d};
   const q=worldPart(b,local), id=`debris-${b.id}-${p.destructionId}-${D.events.length}-${i}`;
   const half={x:Math.max(.06,sx*f),y:Math.max(.06,sy),z:Math.max(.06,sz*f)};
   AFPhysics.createStaticBox(id,[q[0],q[1]+half.y,q[2]],half,b.heading,{kind:'rubble',building:b.id,part:p});
   D.active.push({id,b,p,mesh:boxMesh({w:half.x*2,h:half.y*2,d:half.z*2},p.color),origin:[q[0],q[1]+half.y,q[2]],heading:b.heading,age:0,sleeping:true});
  }
 }
 function rebuildNav(b){
  if(root.AFNavigation?.rebuildBuilding){
   const r=root.AFNavigation.rebuildBuilding(b);if(r?.catch)r.catch(e=>console.warn('destruction nav rebuild',e));
  } else if(root.AFNavigation) root.AFNavigation.stats.destructionDirty=true;
 }
 function destroyPart(b,p,reason='impact'){
  if(!p||p.destroyed)return false;
  p.destroyed=true;removePartCollider(p);spawnRubble(b,p);rebuildNav(b);
  D.events.push({type:'destroy',building:b.id,part:p.destructionId,kind:p.destructionKind,reason,time:performance.now()});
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
  const entityPart=point?.entity?.part;
  const entityBuilding=entityPart&&((AFBuildings.buildings||[]).find(b=>(b.destructibles||[]).includes(entityPart)));
  const hit=point?.part||point?.door?point:(entityPart?{part:entityPart,building:entityBuilding}: {part:null});
  const target=hit.part||hit.door?hit:null;
  const raw=point?.point??point;
  const found=target||(point?.building&&point?.part?point:D.nearest(raw,Math.max(2.2,Math.min(6,amount*.025))));
  if(!found)return false;
  if(found.door){found.door.destroyed=true;AFPhysics.remove(found.door.id);D.events.push({type:'destroy',building:found.door.b.id,part:found.door.id,kind:'door',reason,time:performance.now()});rebuildNav(found.door.b);return true;}
  return destroyPart(found.building,found.part,reason);
 };
 D.destroy=function(building,destructionId,reason='script'){const b=typeof building==='string'?(AFBuildings.buildings||[]).find(x=>x.id===building):building;const p=b?.destructibles?.find(x=>x.destructionId===destructionId);return b&&p?destroyPart(b,p,reason):false;};
 D.reset=function(){
  for(const r of D.active.splice(0)){AFPhysics.remove(r.id);}
  for(const b of AFBuildings.buildings||[]){for(const p of b.destructibles||[])if(p.destroyed){p.destroyed=false;p._physicsId=p._physicsId||`destruction-${b.id}-${p.destructionId}`;const q=worldPart(b,p);AFPhysics.createStaticBox(p._physicsId,[q[0],q[1]+p.h*.5,q[2]],[p.w*.5,p.h*.5,p.d*.5],b.heading,p.obstacle);}
   for(const d of AFBuildings.doors||[])if(d.b===b&&d.destroyed){d.destroyed=false;const q=AFBuildings.doorPose(d);AFPhysics.createStaticBox(d.id,q.p,[d.w/2,d.h/2,.07],q.h,{kind:'wood-door',door:d});}}
  for(const b of AFBuildings.buildings||[])rebuildNav(b);
  D.events.push({type:'reset',time:performance.now()});return true;
 };
 D.update=function(dt){for(const r of D.active){r.age+=dt;if(!r.sleeping&&r.age>2)r.sleeping=true;}return D.active.length;};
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
