const AFWeapons={
 rifle:{name:'AR-27 Kestrel',model:'rifle',mag:30,reserve:180,damage:29,interval:.098,reloadTime:2.1,spread:.011,adsSpread:.0017,recoil:.65,range:620},
 lmg:{name:'MG-8 Harrier',model:'lmg',mag:70,reserve:210,damage:25,interval:.083,reloadTime:3.7,spread:.016,adsSpread:.003,recoil:.78,range:700},
 pistol:{name:'P-9 Finch',model:'pistol',mag:14,reserve:84,damage:35,interval:.24,reloadTime:1.5,spread:.012,adsSpread:.002,recoil:.92,range:250}
};
function equip(e,kind){e.weapon=kind;e.ammo=AFWeapons[kind].mag;e.reserve=AFWeapons[kind].reserve;e.reload=0;e.fireAt=0}
function reloadWeapon(e){if(e.reload||e.ammo===AFWeapons[e.weapon].mag||e.reserve<=0||!e.alive)return;e.reload=AFWeapons[e.weapon].reloadTime;if(e.player)sound.effect('reload')}
function tickWeapon(e,dt){if(e.reload>0){e.reload-=dt;if(e.reload<=0){let n=Math.min(AFWeapons[e.weapon].mag-e.ammo,Math.floor(e.reserve));e.ammo+=n;e.reserve-=n;e.reload=0;if(e.player)sound.click()}}}
function fireWeapon(e,target){const G=AFGame,w=AFWeapons[e.weapon];if(!e.alive||e.reload||G.time<e.fireAt)return;if(e.ammo<=0){reloadWeapon(e);return}e.ammo--;e.fireAt=G.time+w.interval;
 let origin=[e.x,e.y+(e.crouch?.37:.65),e.z],dir;
 if(e.player){origin=cam.o.slice();dir=cam.m[2].slice();const spread=mix(w.spread,w.adsSpread,G.ads)*(e.speed>4?1.7:1);dir=unit(add(add(dir,cam.m[0],(Math.random()-.5)*spread),cam.m[1],(Math.random()-.5)*spread));G.recoil=Math.min(2,G.recoil+w.recoil*.43);e.pitch=clamp(e.pitch+w.recoil*.002,-1.45,1.45);G.muzzle=.05}
 else{dir=unit(add([target.x,target.y+.30,target.z],origin,-1));let inaccuracy=.016+Math.hypot(target.x-e.x,target.z-e.z)*.00006;dir=unit(add(dir,[(Math.random()-.5)*inaccuracy,(Math.random()-.5)*inaccuracy,(Math.random()-.5)*inaccuracy]));}
 const hit=AFPhysics.raycast(origin,dir,w.range,e.id),dist=hit?.distance||w.range,end=add(origin,dir,dist);G.tracers.push({a:add(origin,dir,1),b:end,t:.055,team:e.team});
 sound.gun(e.player?0:Math.hypot(e.x-G.player.x,e.z-G.player.z),e.weapon==='lmg');
 fx.puff(add(origin,dir,.9),[0,.3,0],e.player?.09:.17,.045,0xffe3a0,0,1);
 if(hit){let targetEntity=hit.entity;if(targetEntity?.alive&&targetEntity.team!==e.team){const damage=targetEntity.type==='soldier'?w.damage*(hit.point.y>targetEntity.y+.43?1.6:1):w.damage*.12;damageEntity(targetEntity,damage,e);if(e.player){G.hitMarker=.14;G.hitKill=!targetEntity.alive}}
 const p=[hit.point.x,hit.point.y,hit.point.z];for(let i=0;i<4;i++)fx.puff(p.slice(),[(Math.random()-.5)*2,Math.random()*2,(Math.random()-.5)*2],.045,.25,hit.kind==='character'?0xb88b78:0xe6caa2,2,.8,3);
 }
}
function damageEntity(e,amount,source){if(!e?.alive)return;if(e.player&&AFGame.time<e.spawnProtection)return;e.health-=amount;e.lastHit=AFGame.time;e.attacker=source;if(e.player){AFGame.hurt=Math.min(1,AFGame.hurt+amount/70);AFGame.damageDirection=source?Math.atan2(source.x-e.x,source.z-e.z):e.heading}
 if(e.health<=0){e.health=0;e.alive=false;e.deadAt=AFGame.time;if(AFGame.gameMode!=='sandbox')AFGame.tickets[e.team]=Math.max(0,AFGame.tickets[e.team]-1);if(source?.player||source===AFGame.vehicle){AFGame.kills++;notice(e.type==='soldier'?'ELIMINATION  +100':'VEHICLE DESTROYED  +250',2);AFGame.score+=e.type==='soldier'?100:250}
 if(e.type==='soldier'){AFPhysics.setEnabled(e.id,false);AFGame.corpses.push({x:e.x,y:e.y-.9,z:e.z,heading:e.heading,time:AFGame.time});if(AFGame.corpses.length>24)AFGame.corpses.shift();if(e.player){AFGame.deaths++;AFGame.respawnAt=AFGame.time+4;notice('DOWNED • REDEPLOYING',4)}}
 else{fx.baseImpact(e.x,e.z,e.type==='jet'?.65:.24);blastDamage([e.x,e.y+1,e.z],e.type==='jet'?38:17,e.type==='jet'?300:150,source||e);e.speed*=.2;AFPhysics.setEnabled(e.id,true);if(e.occupant){let rider=e.occupant;e.occupant=null;rider.vehicle=null;rider.lastVehicleDeath=e.type;if(rider.player)AFGame.vehicle=null;damageEntity(rider,1000,source)}e.respawnAt=AFGame.time+35}
 }
}
function blastDamage(point,radius,damage,source){for(const e of [...AFGame.entities,...AFGame.vehicles]){if(!e.alive||e===source)continue;let d=Math.hypot(e.x-point[0],e.y-point[1],e.z-point[2]);if(d<radius){let hit=AFPhysics.raycast(add(point,[0,1,0]),unit(add([e.x,e.y,e.z],add(point,[0,1,0]),-1)),Math.max(0,d-.6),source?.id);if(!hit||hit.entity===e)damageEntity(e,damage*(1-d/radius),source)}}}
