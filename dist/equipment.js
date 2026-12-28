/* Original field equipment and optic metadata. No third-party art is embedded. */
(function(root){
'use strict';
const CLASSES={assault:{name:'Assault',primary:'rifle',gadget:'Field dressing',description:'Deploy a medical station. Nearby allies recover health.',cooldown:24},engineer:{name:'Engineer',primary:'rifle',gadget:'Repair tool',description:'Repair friendly vehicles. Secondary equipment launches an anti-armor rocket.',cooldown:5},support:{name:'Support',primary:'lmg',gadget:'Supply cache',description:'Resupply nearby infantry with ammunition and rockets.',cooldown:30},recon:{name:'Recon',primary:'rifle',gadget:'Observation pulse',description:'Mark visible enemies for the squad for twelve seconds.',cooldown:12}};
const OPTICS={iron:{name:'Iron sights',magnification:1.6,height:.305,description:'Unobstructed mechanical sights'},red:{name:'R-1 reflex',magnification:1.15,height:.382,mount:'rifleReceiverRail',description:'Fast acquisition · red point'},holo:{name:'H-2 holographic',magnification:1.25,height:.391,mount:'rifleReceiverRail',description:'Wide window · circle and dot'},scope:{name:'S-4 combat optic',magnification:4,height:.397,mount:'rifleReceiverRail',description:'4× magnification · ranging crosshair'}};
let state={classId:'assault',optic:'red'},initialized=false;
const BOT_CLASSES=['assault','engineer','support','recon'];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const say=t=>{if(typeof notice==='function')notice(t,2.3)};
const origin=e=>[e.x,e.y+(e.crouch?.32:.55),e.z];
const direction=e=>[Math.sin(e.heading)*Math.cos(e.pitch||0),Math.sin(e.pitch||0),Math.cos(e.heading)*Math.cos(e.pitch||0)];
function visible(a,b){const o=origin(a),p=[b.x,b.y+(b.type==='soldier'?.15:.5),b.z],d=p.map((v,i)=>v-o[i]),len=Math.hypot(...d);const h=AFPhysics.raycast(o,d,len+.3,a.id);return !h||h.entity===b;}
function deployStation(owner,G,type){
 const existing=api.stations.find(s=>s.owner===owner&&s.type===type&&s.expires>G.time);
 if(existing&&dist(existing,owner)<12)return false;
 api.stations=api.stations.filter(s=>s.owner!==owner||s.type!==type);
 api.stations.push({x:owner.x,y:owner.y-(owner.crouch?.54:.9),z:owner.z,type,team:owner.team,owner,expires:G.time+24,pulse:0});
 return true;
}
function launchRocket(p,G,d){api.rockets.push({p:origin(p),vel:d.map(x=>x*85),life:5,owner:combatSource(p)});p.rocketAmmo--;p.rocketReady=G.time+2.8;if(typeof sound!=='undefined'&&(p.player||dist(p,G.player)<220))sound.effect('launch');}
function persist(){try{localStorage.setItem('autumn-field-kit-v1',JSON.stringify(state))}catch{}}
const api={classes:CLASSES,optics:OPTICS,get selection(){return {...state}},stations:[],rockets:[],
 loadoutFor(e,G){
  const classId=e?.player?(CLASSES[G?.classId]?G.classId:state.classId):(CLASSES[e?.classId]?e.classId:BOT_CLASSES[Math.floor((e?.index||0)/2)%BOT_CLASSES.length]);
  return {classId,primary:e?.player&&G?.loadout?G.loadout:CLASSES[classId].primary};
 },
 init(G){if(!initialized){initialized=true;try{const s=JSON.parse(localStorage.getItem('autumn-field-kit-v1'));if(CLASSES[s?.classId])state.classId=s.classId;if(OPTICS[s?.optic])state.optic=s.optic;}catch{}}G.classId=state.classId;G.optic=state.optic;G.loadout=CLASSES[state.classId].primary;if(typeof document!=='undefined'&&!document.getElementById('touchEquipment')){const host=document.getElementById('touchControls');if(host)for(const [id,label,slot] of [['touchEquipment','KIT','primary'],['touchRocket','AT','secondary']]){const b=document.createElement('button');b.id=id;b.textContent=label;b.className='touchKit';b.setAttribute('aria-label',slot==='primary'?'Use class equipment':'Fire anti-armor rocket');b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();api.use(G,slot)});host.append(b);}}},
 select(G,patch){if(CLASSES[patch.classId])state.classId=patch.classId;if(OPTICS[patch.optic])state.optic=patch.optic;G.classId=state.classId;G.optic=state.optic;G.loadout=CLASSES[state.classId].primary;persist();},
 onSpawn(e,G){if(api.entitySet!==G.entities){api.entitySet=G.entities;api.stations=[];api.rockets=[];api.lastTime=G.time;}const load=api.loadoutFor(e,G);e.classId=load.classId;e.equipmentReady=0;e.rocketAmmo=2;e.rocketReady=0;e.spottedUntil=0;e.spottedPosition=null;},
 optic(G){return OPTICS[(G.player?.weapon==='rifle'&&!G.vehicle)?(G.optic||state.optic):'iron']||OPTICS.iron;},
 focal(G){const a=Math.max(0,Math.min(1,G.ads||0));return .67*(1+(api.optic(G).magnification-1)*a);},
 use(G,slot='primary'){
  const p=G.player;if(G.mode!=='play'||!p?.alive||G.vehicle)return false;
  const c=CLASSES[p.classId||G.classId||state.classId];
  if(slot==='secondary'&&(p.classId||G.classId)==='engineer'){
   if((p.rocketReady||0)>G.time||p.rocketAmmo<=0){say(p.rocketAmmo<=0?'NO ROCKETS • FIND A SUPPLY CACHE':'LAUNCHER CYCLING');return false;}
   launchRocket(p,G,direction(p));say('ANTI-ARMOR ROCKET');return true;
  }
  if(G.time<(p.equipmentReady||0)){say('EQUIPMENT READY IN '+Math.ceil(p.equipmentReady-G.time)+'s');return false;}
  if(c===CLASSES.engineer){
   const v=G.vehicles.filter(v=>v.alive&&v.team===p.team&&v.health<v.maxHealth&&dist(p,v)<9&&visible(p,v)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
   if(!v){say('MOVE WITHIN 9m OF A DAMAGED FRIENDLY VEHICLE');return false;}const gain=Math.min(180,v.maxHealth-v.health);v.health+=gain;G.score+=Math.round(gain/10);say('VEHICLE REPAIRED +'+Math.round(gain));
  }else if(c===CLASSES.recon){
   const d=direction(p);let count=0;for(const e of [...G.entities,...G.vehicles]){if(!e.alive||e.team===p.team||e.vehicle)continue;const delta=[e.x-p.x,e.y-p.y,e.z-p.z],len=Math.hypot(...delta);if(len>260||len<1||delta.reduce((s,v,i)=>s+v*d[i],0)/len<.82||!visible(p,e))continue;e.spottedUntil=G.time+12;e.spottedBy=p.team;e.spottedPosition={x:e.x,y:e.y,z:e.z,time:G.time};count++;}if(!count){say('NO VISIBLE CONTACTS IN OBSERVATION CONE');return false;}say(count+' CONTACT'+(count===1?'':'S')+' MARKED');G.score+=count*5;
  }else{deployStation(p,G,c===CLASSES.assault?'medical':'supply');say(c===CLASSES.assault?'MEDICAL STATION • 12m HEALING RADIUS':'SUPPLY CACHE • 12m RESUPPLY RADIUS');}
  p.equipmentReady=G.time+c.cooldown;return true;
 },
 // Bots use the same authored class equipment, but only after a fair tactical
 // trigger. The cooldown and line-of-sight checks are shared with the player;
 // no class receives a hidden heal, resupply, repair, or observation pulse.
 botUse(e,G){
  if(!e||e.player||!e.alive||e.vehicle||!G||!['play','deployment'].includes(G.mode)||G.time<(e.equipmentReady||0))return false;
  const c=CLASSES[e.classId];if(!c)return false;
  if(c===CLASSES.engineer){
   const v=(G.vehicles||[]).filter(v=>v.alive&&v.team===e.team&&v.health<v.maxHealth&&dist(e,v)<9&&visible(e,v)).sort((a,b)=>dist(e,a)-dist(e,b))[0];
   if(!v)return false;const gain=Math.min(180,v.maxHealth-v.health);v.health+=gain;e.equipmentReady=G.time+c.cooldown;return gain>0;
  }
  if(c===CLASSES.recon){
   const t=e.target;if(!t?.alive||t.team===e.team||!globalThis.AFAwareness?.canFire?.(e,t,G))return false;
   t.spottedUntil=G.time+12;t.spottedBy=e.team;t.spottedPosition={x:t.x,y:t.y,z:t.z,time:G.time};e.equipmentReady=G.time+c.cooldown;return true;
  }
  const kind=c===CLASSES.assault?'medical':'supply',allies=(G.entities||[]).filter(a=>a.alive&&!a.vehicle&&a.team===e.team&&dist(a,e)<=12);
  const weaponSpec=a=>typeof AFWeapons!=='undefined'?AFWeapons[a.weapon]:null;
  const need=c===CLASSES.assault?allies.some(a=>a.health<72):allies.some(a=>{const w=weaponSpec(a);return (w&&a.reserve<w.reserve*.35)||(a.classId==='engineer'&&(a.rocketAmmo||0)<1)});
  if(!need||!deployStation(e,G,kind))return false;e.equipmentReady=G.time+c.cooldown;return true;
 },
 // Engineer bots use the same ammunition, cooldown, projectile and damage path.
 // Recognition and fresh LOS are required again at launch; no hidden-target aim.
 botRocket(e,t,G){
  if(e.player||e.classId!=='engineer'||!e.alive||e.vehicle||!t?.alive||t.type==='soldier'||!t.occupant||t.team===e.team||e.rocketAmmo<=0||G.time<(e.rocketReady||0)||!globalThis.AFAwareness?.canFire(e,t,G))return false;
  const o=origin(e),delta=[t.x-o[0],t.y+(t.half?.[1]||.8)-o[1],t.z-o[2]],range=Math.hypot(...delta);
  if(range<12||range>108)return false;
  delta[1]+=(range/85)**2;const spread=.004+range*.00004;
  const d=delta.map(v=>v/range+(Math.random()-.5)*spread),length=Math.hypot(...d);
  launchRocket(e,G,d.map(v=>v/length));e.fireAt=e.rocketReady;e.lastShot=G.time;e.botRocketShots=(e.botRocketShots||0)+1;
  AFAwareness.recordShot(e,G,'rocket');return true;
 },
 update(dt,G){
  if(api.lastTime!=null&&G.time<api.lastTime){api.stations=[];api.rockets=[];}api.lastTime=G.time;
  for(const s of api.stations){s.pulse-=dt;if(s.pulse>0)continue;s.pulse=1;for(const e of G.entities){if(!e.alive||e.vehicle||e.team!==s.team||dist(s,e)>12)continue;const h=AFPhysics.raycast([s.x,s.y+.5,s.z],[e.x-s.x,e.y-s.y-.5,e.z-s.z],dist(s,e),s.owner.id);if(h&&h.entity!==e)continue;if(s.type==='medical'){const n=Math.min(12,100-e.health);e.health+=n;if(n>0&&s.owner.player&&e!==s.owner)G.score+=2;}else{const w=AFWeapons[e.weapon];if(w)e.reserve=Math.min(w.reserve,e.reserve+w.mag);e.rocketAmmo=Math.min(2,(e.rocketAmmo||0)+1);}}}
  api.stations=api.stations.filter(s=>s.expires>G.time);
  for(let i=api.rockets.length-1;i>=0;i--){const q=api.rockets[i],delta=q.vel.map(v=>v*dt),h=AFPhysics.sweepSphere(q.p,delta,.12,q.owner.id);q.life-=dt;q.vel[1]-=2*dt;const old=q.p;q.p=q.p.map((v,j)=>v+delta[j]);G.tracers.push({a:old,b:q.p,t:.15,team:q.owner.team});if(typeof fx!=='undefined')fx.puff(old,[0,.3,0],.18,.6,0xb6b4be,.7,.6);if(h||q.life<=0){const at=h?[h.point.x,h.point.y,h.point.z]:q.p;if(typeof fx!=='undefined')fx.baseImpact(at[0],at[2],.13,at[1]);if(globalThis.AFDestruction)globalThis.AFDestruction.explode(at,7,260,q.owner);if(h?.entity?.team!==q.owner.team)damageEntity(h?.entity,h?.entity?.type==='soldier'?140:260,q.owner);for(const e of [...G.entities,...G.vehicles]){if(!e.alive||e.team===q.owner.team||e===h?.entity)continue;const r=Math.hypot(e.x-at[0],e.y-at[1],e.z-at[2]);if(r<7){const hit=AFPhysics.raycast(at,[e.x-at[0],e.y-at[1],e.z-at[2]],r+.1,q.owner.id);if(!hit||hit.entity===e)damageEntity(e,85*(1-r/7),q.owner);}}api.rockets.splice(i,1);}}
 },
 drawHUD(ctx,w,h,G){if(!G.player?.alive||G.vehicle||!['play','paused'].includes(G.mode))return;const a=G.ads||0,id=G.player.weapon==='rifle'?(G.optic||state.optic):'iron';ctx.save();if(typeof project==='function'){
   ctx.font='11px monospace';ctx.textAlign='center';for(const station of api.stations){const q=project([station.x,station.y+.6,station.z]);if(!q||q[2]>90)continue;ctx.fillStyle=station.type==='medical'?'#a2edca':'#f2d58b';ctx.fillRect(q[0]-10,q[1]-10,20,20);ctx.fillStyle='#182b35';ctx.fillText(station.type==='medical'?'+':'▤',q[0],q[1]+4);ctx.fillStyle='#dae4dc';ctx.fillText(Math.ceil(station.expires-G.time)+'s',q[0],q[1]+24);}
   for(const e of [...G.entities,...G.vehicles]){if(!e.alive||e.team===G.player.team||e.spottedBy!==G.player.team||e.spottedUntil<=G.time)continue;const mark=e.spottedPosition;if(!mark)continue;const q=project([mark.x,mark.y+1.2,mark.z]);if(!q)continue;ctx.strokeStyle='#f38d74';ctx.lineWidth=1.5;ctx.strokeRect(q[0]-5,q[1]-5,10,10);}
  }if(a>.7&&id!=='iron'&&G.player.reload<=0){ctx.globalAlpha=Math.min(1,(a-.7)/.2);const x=w/2,y=h/2;ctx.strokeStyle='#ff6960';ctx.fillStyle='#ff8070';ctx.lineWidth=1.5;if(id==='scope'){const r=h*.30;ctx.fillStyle='#101725';ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(x,y,r,0,Math.PI*2,true);ctx.fill('evenodd');ctx.strokeStyle='#292e34';ctx.lineWidth=8;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#20242a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x-5,y);ctx.moveTo(x+5,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y-5);ctx.moveTo(x,y+5);ctx.lineTo(x,y+r);for(let k=1;k<5;k++){ctx.moveTo(x-4,y+k*18);ctx.lineTo(x+4,y+k*18);}ctx.stroke();ctx.fillStyle='#e17b61';ctx.fillRect(x-1,y-1,2,2);}else{if(id==='holo'){ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.stroke();}ctx.fillRect(x-1.5,y-1.5,3,3);}}
  ctx.globalAlpha=.9;ctx.font='12px monospace';ctx.fillStyle='#d4dfd7';ctx.textAlign='left';const c=CLASSES[G.player.classId||G.classId||state.classId],ready=Math.max(0,Math.ceil((G.player.equipmentReady||0)-G.time));ctx.fillText(c.name.toUpperCase()+' · '+((typeof AFInput!=='undefined'&&AFInput.controller)?'D-PAD ← ':'Q ')+c.gadget.toUpperCase()+(ready?' '+ready+'s':' READY'),22,h-210);if(c===CLASSES.engineer)ctx.fillText(((typeof AFInput!=='undefined'&&AFInput.controller)?'D-PAD ↑':'X')+' ANTI-ARMOR · '+(G.player.rocketAmmo||0),22,h-193);ctx.restore();
 }
};root.AFEquipment=api;
})(globalThis);
