const AFWeapons={
 rifle:{name:'AR-27 Kestrel',model:'rifle',mag:30,reserve:180,damage:29,interval:.098,reloadTime:2.1,spread:.011,adsSpread:.0017,recoil:.65,recovery:15,sway:1,range:620},
 lmg:{name:'MG-8 Harrier',model:'lmg',mag:70,reserve:210,damage:25,interval:.083,reloadTime:3.7,spread:.016,adsSpread:.003,recoil:.78,recovery:11,sway:1.28,range:700},
 pistol:{name:'P-9 Finch',model:'pistol',sights:{rear:[0,.1765359491,-.1011742949],front:[0,.1787597537,.1063755453]},mag:14,reserve:84,damage:35,interval:.24,reloadTime:1.5,spread:.012,adsSpread:.002,recoil:.92,recovery:21,sway:.72,range:250}
};
function equip(e,kind){e.weapon=kind;e.ammo=AFWeapons[kind].mag;e.reserve=AFWeapons[kind].reserve;e.reload=0;e.reloadStarted=0;e.fireAt=0;e.shotCount=0;e.tracerSequence=0;e.lastShot=-99;e.weaponHandling={model:kind,recovery:AFWeapons[kind].recovery,sway:AFWeapons[kind].sway}}
function switchWeapon(e,kind){
 if(!e?.alive||!AFWeapons[kind]||kind===e.weapon)return false;
 const inventory=e.inventory??={};inventory[e.weapon]={ammo:e.ammo,reserve:e.reserve};
 const saved=inventory[kind];equip(e,kind);if(saved)Object.assign(e,saved);
 e.fireAt=AFGame.time+(kind==='pistol'?.18:kind==='lmg'?.34:.25);e.weaponSwitchedAt=AFGame.time;
 if(e.player)sound.click();return true;
}
function reloadWeapon(e){if(e.reload||e.ammo===AFWeapons[e.weapon].mag||e.reserve<=0||!e.alive)return;e.reload=AFWeapons[e.weapon].reloadTime;e.reloadStarted=AFGame.time;if(e.player)sound.effect('reload')}
function tickWeapon(e,dt){if(e.reload>0){e.reload-=dt;if(e.reload<=0){let n=Math.min(AFWeapons[e.weapon].mag-e.ammo,Math.floor(e.reserve));e.ammo+=n;e.reserve-=n;e.reload=0;if(e.player)sound.click()}}}
function shotMaterial(hit){
 const k=String(hit?.kind||'').toLowerCase(),e=hit?.entity||{},ek=String(e.kind||e.material||e.type||'').toLowerCase();
 if(k==='character'||ek==='soldier'||ek==='infantry')return'flesh';
 if(k==='vehicle'||ek==='tank'||ek==='jeep'||ek==='boat'||ek==='jet'||ek==='vehicle')return'metal';
 if(/tree|wood|fence|crate|barrel|dock|gangway|pole/.test(ek))return'wood';
 if(/rock|building|manor|inn|workshop|chapel|house|barn|boathouse|guard|lamp/.test(ek))return'masonry';
 if(k==='terrain')return hit.point?.y<0?'water':'earth';
 return k==='obstacle'?'masonry':'earth';
}
function impactArt(hit,material,dist){
 const p=[hit.point.x,hit.point.y,hit.point.z],styles={
  flesh:{color:0xb97972,vel:[1.2,.7,1.2],size:.045,grow:.18},
  metal:{color:0xffd58a,vel:[2.5,1.7,2.5],size:.032,grow:.10},
  wood:{color:0xc69a6b,vel:[1.7,1.1,1.7],size:.08,grow:.20},
  masonry:{color:0xd6c09e,vel:[1.4,1.8,1.4],size:.10,grow:.32},
  water:{color:0xa9d9dc,vel:[1.1,1.7,1.1],size:.05,grow:.20},
  earth:{color:0xb48a70,vel:[1.3,1.3,1.3],size:.09,grow:.34}
 }[material]||null;
 if(!styles)return;
 sound.impact(material,dist,hit.point);
 const count=material==='metal'?5:material==='flesh'?3:4;
 for(let i=0;i<count;i++)fx.puff(p.slice(),[(Math.random()-.5)*styles.vel[0],Math.random()*styles.vel[1],(Math.random()-.5)*styles.vel[2]],styles.size,.18+Math.random()*.16,styles.color,styles.grow,.8,material==='earth'?3:0,1.2);
}
function fireWeapon(e,target){const G=AFGame,w=AFWeapons[e.weapon];if(!e.alive||e.reload||G.time<e.fireAt)return;if(!e.player&&target&&globalThis.AFAwareness?.canFire&&!AFAwareness.canFire(e,target,G))return;if(!e.player&&target&&target.type!=='soldier'){globalThis.AFEquipment?.botRocket(e,target,G);return;}if(e.ammo<=0){if(e.reserve>0)reloadWeapon(e);else{e.fireAt=G.time+.3;if(e.player)sound.click();}return}e.ammo--;e.fireAt=G.time+w.interval;
 const previousShot=e.lastShot??-99;e.lastShot=G.time;
 if(globalThis.AFAwareness?.recordShot)AFAwareness.recordShot(e,G,e.player?'rifle':e.weapon);
 let origin=[e.x,e.y+(e.crouch?.37:.65),e.z],dir;
 const burst=(G.time-previousShot<.36)?Math.min(6,e.shotCount||0):0;e.shotCount=burst+1;
 if(e.player){origin=cam.o.slice();dir=cam.m[2].slice();const movementSpread=e.crouch?.72:(e.speed>4?1.7:e.speed>1.5?1.25:1);const recoveryPenalty=1+burst*.045;const spread=mix(w.spread,w.adsSpread,G.ads)*movementSpread*recoveryPenalty;dir=unit(add(add(dir,cam.m[0],(Math.random()-.5)*spread),cam.m[1],(Math.random()-.5)*spread));G.recoil=Math.min(2,G.recoil+w.recoil*(.37+burst*.018));e.pitch=clamp(e.pitch+w.recoil*.002,-1.45,1.45);G.muzzle=.05;e.weaponHandling={model:e.weapon,recovery:w.recovery,sway:w.sway,burst};}
 else{dir=unit(add([target.x,target.y+.30,target.z],origin,-1));let inaccuracy=.016+Math.hypot(target.x-e.x,target.z-e.z)*.00006;const stance=e.crouch?.78:e.speed>2?1.22:1;const role=e.squadRole==='support'?.94:e.squadRole==='scout'?1.08:1;inaccuracy*=stance*role;dir=unit(add(dir,[(Math.random()-.5)*inaccuracy,(Math.random()-.5)*inaccuracy,(Math.random()-.5)*inaccuracy]));}
 const hit=AFPhysics.raycast(origin,dir,w.range,e.id),dist=hit?.distance||w.range,end=add(origin,dir,dist);// A brief, bounded streak reads at native resolution without a full-range laser.
 const streakEnd=Math.min(dist,e.player?28:38),streakStart=Math.max(1,streakEnd-14);
 e.tracerSequence=(e.tracerSequence||0)+1;
 if((e.weapon==='pistol'||e.tracerSequence%3===1)&&streakEnd>streakStart)G.tracers.push({a:add(origin,dir,streakStart),b:add(origin,dir,streakEnd),t:.07,team:e.team});
 globalThis.AFAwareness?.recordNearMiss?.(origin,end,e,G);
 sound.weaponReport(e.player?0:Math.hypot(e.x-G.player.x,e.z-G.player.z),e.weapon,!!G.ads,e.player?origin:e);
 fx.puff(add(origin,dir,.9),[0,.3,0],e.player?.09:.17,.045,0xffe3a0,0,1);
 if(hit){if(globalThis.AFDestruction)globalThis.AFDestruction.damage(hit,w.damage,e.player?'rifle':e.weapon);let targetEntity=hit.entity;if(targetEntity?.alive&&targetEntity.team!==e.team){const damage=targetEntity.type==='soldier'?w.damage*(hit.point.y>targetEntity.y+.43?1.6:1):w.damage*.12;damageEntity(targetEntity,damage,e);if(e.player){G.hitMarker=.14;G.hitKill=!targetEntity.alive}}
 const material=shotMaterial(hit);impactArt(hit,material,e.player?dist:Math.hypot(e.x-G.player.x,e.z-G.player.z));
 }
}
// A projectile keeps its firing crew and team even after dismount or capture.
function combatSource(source){
 if(!source)return null;if(source.combatSnapshot)return source;
 const actor=source.type==='soldier'?source:source.occupant||source;
 return {combatSnapshot:true,id:source.id,team:source.team,x:source.x,y:source.y,z:source.z,creditActor:actor,player:!!actor.player};
}
function damageEntity(e,amount,source){if(!e?.alive)return;if(AFGame.time<e.spawnProtection)return;source=combatSource(source);const previousHealth=e.health;e.health-=amount;e.lastHit=AFGame.time;e.hitAt=AFGame.time;e.attacker=source;if(e.player){AFGame.hurt=Math.min(1,AFGame.hurt+amount/70);AFGame.damageDirection=source?Math.atan2(source.x-e.x,source.z-e.z):e.heading}
 if(e.type!=='soldier'&&previousHealth>e.maxHealth*.4&&e.health<=e.maxHealth*.4){const lp=AFGame.player||e;if(typeof sound!=='undefined')sound.effect('disable',Math.hypot(e.x-lp.x,e.z-lp.z),e,{scale:1})}
 if(e.health<=0){e.health=0;e.alive=false;e.deadAt=AFGame.time;e.deaths=(e.deaths||0)+1;const hostile=source&&source.id!==e.id&&source.creditActor!==e&&Number.isInteger(source.team)&&source.team!==e.team;if(hostile)source.creditActor.kills=(source.creditActor.kills||0)+1;if(hostile&&source.player){AFGame.kills++;notice(e.type==='soldier'?'ELIMINATION  +100':'VEHICLE DESTROYED  +250',2);AFGame.score+=e.type==='soldier'?100:250}
 if(e.type==='soldier'){AFPhysics.setEnabled(e.id,false);globalThis.AFAwareness?.recordCasualty?.(e,AFGame);AFGame.corpses.push({type:'soldier',weapon:e.weapon,team:e.team,x:e.x,y:e.y,z:e.z,walk:e.walk,crouch:e.crouch,pitch:e.pitch,heading:e.heading,time:AFGame.time,deadAt:AFGame.time,alive:false,speed:0});if(AFGame.corpses.length>24)AFGame.corpses.shift();if(e.player){AFGame.deaths++;AFGame.respawnAt=AFGame.time+4;notice('DOWNED • REDEPLOYING',4)}}
 else{const blastPoint={x:e.x,y:e.y+1,z:e.z},lp=AFGame.player||e;if(typeof sound!=='undefined')sound.effect('explosion',Math.hypot(e.x-lp.x,e.z-lp.z),blastPoint,{scale:e.type==='jet'?.95:.7});fx.baseImpact(e.x,e.z,e.type==='jet'?.65:.24,e.y+1);blastDamage([e.x,e.y+1,e.z],e.type==='jet'?38:17,e.type==='jet'?300:150,source||e);e.speed*=.2;AFPhysics.setEnabled(e.id,true);if(e.occupant){let rider=e.occupant;e.occupant=null;rider.vehicle=null;rider.lastVehicleDeath=e.type;rider.spawnProtection=0;if(rider.player)AFGame.vehicle=null;damageEntity(rider,1000,source)}e.respawnAt=AFGame.time+35}
 }
}
// Blast visibility samples the exposed body, rather than letting the first
// soldier (or freshly spawned cosmetic fragment) shield an entire formation.
// Terrain, structures, doors and vehicle hulls still provide physical cover.
function blastDamage(point,radius,damage,source){
 const G=AFGame,origin=add(point,[0,.06,0]);
 globalThis.AFAwareness?.recordExplosion?.(point,radius,G);
 for(const e of [...G.entities,...G.vehicles]){
  if(!e.alive||e.id===source?.id)continue;
  const d=Math.hypot(e.x-point[0],e.y-point[1],e.z-point[2]);if(d>=radius)continue;
  const offsets=e.type==='soldier'?[-.45,0,.45]:[0];let exposed=0;
  for(const dy of offsets){
   const delta=add([e.x,e.y+dy,e.z],origin,-1),length=Math.hypot(...delta);
   const hit=length>1e-4?AFPhysics.raycast(origin,unit(delta),length,source?.id,{ignoreKinds:['character','debris']}):null;
   if(!hit||hit.entity===e)exposed++;
  }
  if(exposed)damageEntity(e,damage*(1-d/radius)*exposed/offsets.length,source);
 }
}
