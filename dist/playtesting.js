/* Opt-in owner playtesting. Fixtures use the production simulation and assets. */
(function(root){
'use strict';
const scenarios=[
 ['rifle','Rifle handling','Infantry','Iron sights, recoil, reload and switching.','rifle','iron'],
 ['pistol','Sidearm handling','Infantry','Pistol recoil, dry fire and reload.','pistol','iron'],
 ['red','Reflex optic','Optics','Inspect rail contact; aim, move, sprint and reload.','rifle','red'],
 ['holo','Holographic optic','Optics','Inspect mounting and window alignment during movement.','rifle','holo'],
 ['scope','4× optic','Optics','Genuine magnification and controller aim sensitivity.','rifle','scope'],
 ['traversal','Movement & stairs','Infantry','Open the farmhouse door, climb stairs and aim from upstairs.'],
 ['close','Close combat','Combat','Three active enemies near the farmhouse. They fight back.'],
 ['medium','Medium combat','Combat','Active enemies around 65 metres ahead; compare optics.'],
 ['awareness','Awareness & cover','Combat','One active enemy; break sight behind the farmhouse.'],
 ['jeep','Jeep suspension','Vehicles','Bumps, steering, braking, collisions and recovery.'],
 ['tank','Tank handling','Vehicles','Heavy chassis, independent turret and firing on the move.'],
 ['collision','Vehicle impacts','Vehicles','Jeep beside the proving-ground gate and bump course.'],
 ['destruction','Destructible cover','Environment','Engineer rockets: breach selected farmhouse walls and enter.'],
 ['interior','Interior combat','Environment','Open doors and fight an active enemy in the same building.'],
 ['assault','Medical support','Teamwork','Three injured allies. Use the field dressing to heal nearby teammates.'],
 ['support','Ammunition support','Teamwork','Three allies with low reserves. Deploy your supply cache.'],
 ['engineer','Vehicle repair','Teamwork','A damaged friendly jeep. Use your repair tool nearby.'],
 ['squad','Squad orders','Teamwork','Three friendly squadmates. Give advance or hold orders in the pause menu.'],
 ['dogfight','Fighter dogfight','Aircraft','Production fighter and autonomous pilots in a live battle.'],
 ['conquest','64-combatant Conquest','Battle','Full natural match. Join on foot or observe from deployment.']
].map(([id,name,group,description,weapon='rifle',optic='red'])=>({id,name,group,description,weapon,optic}));
let panel,previousMode,selected='rifle',active=null,busy=false;
function place(e,x,z,y){const q=y==null?safeSpawn(x,z,5):[x,y,z];Object.assign(e,{x:q[0],y:q[1],z:q[2],vx:0,vz:0,vy:0,speed:0});AFPhysics.setPosition(e.id,q);return q;}
function actor(team,x,z,patch={}){const G=AFGame,index=G.entities.length,e={id:'s'+index,index,type:'soldier',team,player:false,alive:false,...patch};G.entities.push(e);AFPhysics.createCharacter(e.id,[x,ground(x,z)+1,z],e);spawnSoldier(e);place(e,x,z);Object.assign(e,patch);e.heading=Math.atan2(G.player.x-e.x,G.player.z-e.z);return e;}
function buildingStart(){const b=AFBuildings.buildings.find(b=>b.id==='farmhouse'),q=AFBuildings.point(b,[0,0,-13]);place(AFGame.player,q[0],q[2]);AFGame.player.heading=b.heading;AFGame.player.pitch=0;return b;}
function team(){AFGame.squadsReady=false;AFSquads.init(AFGame);AFSquads.order(AFGame,0,'hold',{x:AFGame.player.x,y:AFGame.player.y,z:AFGame.player.z});}
async function start(id=selected){
 const spec=scenarios.find(s=>s.id===id);if(!spec||!AFGame.ready||busy)return false;
 busy=true;
 try{
  selected=id;active=id;const G=AFGame;close(false);AFProvingGround.close();AFInput.clear();
  G.gameMode=['conquest','dogfight'].includes(id)?'conquest':'sandbox';G.mode='menu';G.ads=G.recoil=G.muzzle=G.hurt=0;
  const classId=['assault','support','engineer'].includes(id)?id:id==='destruction'?'engineer':'assault';
  AFEquipment.select(G,{classId,optic:spec.optic});G.loadout=spec.weapon;
  document.getElementById('gameMode').value=G.gameMode;document.getElementById('sandboxTools').hidden=G.gameMode!=='sandbox';
  setupMatch(G.gameMode==='conquest'?64:1);deploy(id==='dogfight'?'jet':['jeep','tank','collision'].includes(id)?id==='tank'?'tank':'jeep':undefined);
  if(G.gameMode==='sandbox'){
   const p=G.player;
   if(['jeep','tank','collision'].includes(id)){AFVehicleCourse.activate();AFVehicleCourse.visibleStart();}
   else if(id==='engineer'){const v=G.vehicles.find(v=>v.type==='jeep'&&v.team===0);v.health=v.maxHealth*.4;place(p,v.x+3,v.z);p.heading=Math.atan2(v.x-p.x,v.z-p.z);}
   else {
    const b=buildingStart();
    if(id==='traversal')AFInfantryCourse.start(G);
    if(['close','awareness','interior','destruction'].includes(id)){
     if(id==='interior'){const q=AFBuildings.point(b,[2,0,1]);const enemy=actor(1,q[0],q[2]);place(enemy,q[0],q[2],b.baseY+1.05);}
     if(id==='close'||id==='awareness')for(let i=0;i<(id==='close'?3:1);i++){const q=AFBuildings.point(b,[b.w/2+4+i*3,0,-6+i*5]);actor(1,q[0],q[2]);}
     if(id==='destruction'){p.rocketAmmo=2;const part=b.destructibles.find(x=>x.destructionKind==='wall');if(part){const q=AFBuildings.point(b,[part.x,part.y+1,part.z]);p.heading=Math.atan2(q[0]-p.x,q[2]-p.z);}}
    }
    if(id==='medium')for(let i=0;i<3;i++)actor(1,p.x+Math.sin(p.heading)*65+Math.cos(p.heading)*(i-1)*6,p.z+Math.cos(p.heading)*65-Math.sin(p.heading)*(i-1)*6);
    if(['assault','support','squad'].includes(id)){for(let i=0;i<3;i++)actor(0,p.x+3+i*1.5,p.z-2,{health:id==='assault'?40:100,reserve:id==='support'?0:120});team();}
   }
  }
  await AFDestruction.awaitNav();AFPhysics.step();AFInput.clear();notice(spec.name.toUpperCase()+' • TEST SCENARIO',3);updateRibbon();return true;
 }catch(e){console.error('Playtest scenario',e);notice('SCENARIO COULD NOT START • OPEN TEST MENU',4);return false;}finally{busy=false;}
}
function updateRibbon(){const r=document.getElementById('testRibbon');r.hidden=!active;if(active)r.querySelector('span').textContent=scenarios.find(s=>s.id===active)?.name||active;}
function close(restore=true){if(!panel||panel.hidden)return;panel.hidden=true;if(restore){AFGame.mode=previousMode;if(previousMode==='play')AFInput.lock();}AFInput.clear();AFInput.menuFocus=null;}
function open(){if(!AFGame.ready||!panel||!panel.hidden)return;previousMode=AFGame.mode;AFGame.mode='paused';AFInput.clear();document.exitPointerLock?.();panel.hidden=false;panel.querySelector(`[data-scenario="${selected}"]`)?.focus();AFInput.menuFocus=null;}
function install(){
 const style=document.createElement('link');style.rel='stylesheet';style.href='playtesting.css';document.head.append(style);
 panel=document.createElement('section');panel.id='playtestPanel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Gameplay testing');
 panel.innerHTML='<header><div><small>DEVELOPMENT / OWNER PLAYTEST</small><h2>Field trials</h2><p>Choose a live scenario. Starting or resetting replaces the current match.</p></div><button id="closePlaytests">BACK</button></header><div class="trialGrid"></div><footer><span id="trialDescription"></span><button id="startPlaytest" class="primary">START SELECTED TRIAL</button></footer>';
 const grid=panel.querySelector('.trialGrid');for(const spec of scenarios){const b=document.createElement('button');b.dataset.scenario=spec.id;b.innerHTML=`<small>${spec.group}</small><strong>${spec.name}</strong>`;b.onclick=()=>select(spec.id);grid.append(b);}
 document.body.append(panel);panel.querySelector('#closePlaytests').onclick=()=>close();panel.querySelector('#startPlaytest').onclick=()=>start();
 for(const host of [document.querySelector('#deploy .deployment'),document.querySelector('#pausePanel .panelButtons')]){const b=document.createElement('button');b.className='openPlaytests';b.textContent='GAMEPLAY TESTING';b.onclick=open;host.append(b);}
 const ribbon=document.createElement('div');ribbon.id='testRibbon';ribbon.hidden=true;ribbon.innerHTML='<span></span><button id="resetTrial">RESET</button><button id="switchTrial">TRIALS</button>';document.body.append(ribbon);ribbon.querySelector('#resetTrial').onclick=()=>start(active);ribbon.querySelector('#switchTrial').onclick=open;
 select(new URLSearchParams(location.search).get('testing'));const timer=setInterval(()=>{if(AFGame.ready){clearInterval(timer);if(new URLSearchParams(location.search).has('testing'))open();}},100);
}
function select(id){if(scenarios.some(s=>s.id===id))selected=id;const spec=scenarios.find(s=>s.id===selected);for(const b of panel.querySelectorAll('[data-scenario]')){const yes=b.dataset.scenario===selected;b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',String(yes));}panel.querySelector('#trialDescription').textContent=spec.description;}
root.AFPlaytests={scenarios,start,open,close,select,get active(){return active},get selected(){return selected},get busy(){return busy}};install();
})(globalThis);
