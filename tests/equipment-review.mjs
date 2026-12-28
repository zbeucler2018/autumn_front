import assert from 'node:assert/strict';

globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
globalThis.AFWeapons={rifle:{mag:30,reserve:180},lmg:{mag:70,reserve:210}};
globalThis.AFPhysics={raycast:()=>null};
await import('../dist/equipment.js');
const E=globalThis.AFEquipment;

const make=(id,team,extra={})=>({id,index:0,type:'soldier',team,alive:true,player:false,vehicle:null,x:0,y:.94,z:0,health:100,weapon:'rifle',reserve:0,rocketAmmo:0,...extra});
const entities=[];
const player=make('player',0,{player:true,health:40,index:0});
const ally=make('ally',0,{x:2,health:40});
const enemy=make('enemy',1,{x:2,health:40});
entities.push(player,ally,enemy);
const G={mode:'play',time:0,player,entities,vehicles:[],score:0,classId:'assault'};
E.init(G); E.onSpawn(player,G);

const results=[];
const check=(name,ok,data={})=>{assert.ok(ok,name);results.push({name,pass:true,...data});};

// P1: bot equipment is active only in the simulation modes, including observer deployment.
const bot=make('bot',0,{index:4,classId:'assault',x:3,health:40});
E.onSpawn(bot,{...G,entities:[bot]});
const modes=['menu','paused','ended'];
for(const mode of modes)check(`Bot equipment disabled in ${mode}`,!E.botUse(bot,{...G,mode,entities:[bot]}));
check('Bot equipment remains active during deployment',E.botUse(bot,{...G,mode:'deployment',entities:[bot],time:1})&&E.stations.some(s=>s.owner===bot));

// P2: station score is awarded for an ally helped by a player station only.
E.stations=[]; E.select(G,{classId:'assault'}); E.onSpawn(player,G); player.health=40; ally.health=40; enemy.health=40; G.score=0; G.time=10;
check('Player medical station deploys',E.use(G)); E.update(1,G);
check('Player station heals self and ally',player.health===52&&ally.health===52,{player:player.health,ally:ally.health});
check('Player station credits ally healing once',G.score===2,{score:G.score});
E.stations=[]; player.health=40; player.equipmentReady=0; ally.health=100; enemy.health=40; G.score=0; G.time=11;
check('Player station redeploys for self-only fixture',E.use(G)); E.update(.2,G); E.update(.2,G); E.update(.2,G); E.update(.2,G);
check('Self-only player healing has no score',player.health===52&&G.score===0,{player:player.health,score:G.score});
E.stations=[]; const npcOwner=make('npc-owner',0,{classId:'assault',index:2,x:3}); const npcAlly=make('npc-ally',0,{x:4,health:40}); const otherTeam=make('other-team',1,{x:4,health:40});
const botG={...G,mode:'play',time:20,score:0,entities:[npcOwner,npcAlly,otherTeam]}; E.onSpawn(npcOwner,botG); E.stations.push({x:npcOwner.x,y:npcOwner.y-.9,z:npcOwner.z,type:'medical',team:0,owner:npcOwner,expires:50,pulse:0}); E.update(1,botG);
check('NPC station heals same-team NPC without player score',npcAlly.health===52&&otherTeam.health===40&&botG.score===0,{ally:npcAlly.health,enemy:otherTeam.health,score:botG.score});
const hostileOwner=make('hostile-owner',1,{classId:'assault',x:4}); const hostileAlly=make('hostile-ally',1,{x:5,health:40}); botG.entities.push(hostileOwner,hostileAlly); E.stations=[]; E.stations.push({x:hostileOwner.x,y:hostileOwner.y-.9,z:hostileOwner.z,type:'medical',team:1,owner:hostileOwner,expires:50,pulse:0}); E.update(1,botG);
check('Hostile NPC station cannot heal friendly team',npcAlly.health===52&&hostileAlly.health===52,{friendly:npcAlly.health,hostile:hostileAlly.health});
const switching=make('switching',0,{health:40}); const switchG={...G,mode:'play',time:30,score:0,entities:[switching]}; E.stations=[{x:0,y:0,z:0,type:'medical',team:0,owner:player,expires:60,pulse:0}]; E.update(.5,switchG); const playHealth=switching.health; switching.health=40; E.stations[0].pulse=0; switchG.mode='deployment'; E.update(.5,switchG);
check('Station pulse behaves equivalently after play to deployment switch',switching.health===playHealth,{playHealth,deploymentHealth:switching.health});

// P2: one authoritative class-to-primary mapping for both teams and respawns.
for(const team of [0,1])for(const [i,classId] of ['assault','engineer','support','recon'].entries()){
 const e=make(`t${team}-${classId}`,team,{index:i*2,classId});
 const load=E.loadoutFor(e,G);
 check(`${classId} resolves ${E.classes[classId].primary} for team ${team}`,load.classId===classId&&load.primary===E.classes[classId].primary,load);
 E.onSpawn(e,{...G,entities:[e]});
 check(`${classId} respawn preserves resolved class for team ${team}`,e.classId===classId,{classId:e.classId});
}
G.classId='invalid'; G.loadout='lmg'; const fallback=E.loadoutFor(player,G);
check('Invalid player class falls back without losing selected primary',fallback.classId==='assault'&&fallback.primary==='lmg',fallback);

console.log(JSON.stringify({pass:true,checks:results.length,results}));
