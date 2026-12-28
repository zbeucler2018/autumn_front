/* Deterministic four-person squad plans with staggered strategic decisions. */
(function(root){
'use strict';
const SQUAD_SIZE=4;
const dist=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.z||0)-(b.z||0));
const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;};
function makePlan(id,team,slot,members){return {id,team,slot,members,contact:null,order:'advance',point:null,objective:null,manualUntil:-Infinity,nextDecision:-Infinity,updated:-Infinity};}
function assign(G){const groups=[0,0],plans={};for(const e of G.entities||[]){if(e.type!=='soldier')continue;const k=groups[e.team]++,id=`${e.team}-${Math.floor(k/SQUAD_SIZE)}`;e.squadId=id;e.squadRole=k%SQUAD_SIZE===0?'leader':k%SQUAD_SIZE===1?'support':k%SQUAD_SIZE===2?'assault':'scout';e.squadOrder='advance';e.squadSlot=k%SQUAD_SIZE;(plans[id]??=makePlan(id,e.team,Math.floor(k/SQUAD_SIZE),[])).members.push(e);}
 for(const p of Object.values(plans))p.nextDecision=(hash(p.id)%5)*.22;G.squadPlans=plans;G.squadBoards=[{team:0,contact:null,order:'advance',point:null,objective:null},{team:1,contact:null,order:'advance',point:null,objective:null}];}
function init(G=AFGame){if(G.squadsReady&&G.squadEntitySet===G.entities)return G;G.squadsReady=true;G.squadEntitySet=G.entities;assign(G);return G;}
function ensure(G){init(G);for(const e of G.entities||[])if(e.type==='soldier'&&!G.squadPlans[e.squadId]){assign(G);break;}}
function objectiveFor(plan,G){
 const leader=plan.members.find(e=>e.squadRole==='leader')||plan.members[0];if(!leader)return G.objectives[0];
 const teamPlans=Object.values(G.squadPlans).filter(p=>p!==plan&&p.team===plan.team&&p.objective);
 const load=new Map();for(const p of teamPlans)load.set(p.objective.id,(load.get(p.objective.id)||0)+1);
 const owned=G.objectives.filter(o=>o.owner===plan.team),neutral=G.objectives.filter(o=>o.owner==null||o.owner<0),enemy=G.objectives.filter(o=>o.owner!=null&&o.owner>=0&&o.owner!==plan.team);
 // Keep one squad home, send one toward the neutral centre, and let the next
 // squad pressure enemy ground. Extra squads reinforce whichever route is least loaded.
 let pool=plan.slot%3===0?owned:plan.slot%3===1?neutral:enemy;
 // A non-defender must keep pressure on neutral or enemy territory when the
 // preferred pool is empty. Falling back to every pool by distance could send
 // most squads back to their own nearest objective and freeze the front.
 if(!pool.length)pool=neutral.length?neutral:enemy.length?enemy:owned;
 const ranked=pool.map((o,i)=>({o,i,c:dist(leader,o)+(load.get(o.id)||0)*115+(o.contested? -55:0)})).sort((a,b)=>a.c-b.c||a.i-b.i);
 return ranked[0]?.o||G.objectives[0];
}
function decide(plan,G){const members=plan.members.filter(e=>e.alive&&e.type==='soldier');const contact=members.map(e=>e.awareness?.focus).filter(c=>c&&G.time-(c.time||-Infinity)<3.8).sort((a,b)=>(b.time||0)-(a.time||0))[0];if(contact)plan.contact=contact;else if(plan.contact&&G.time-(plan.contact.time||-Infinity)>4.5)plan.contact=null;
 if(G.time>=plan.nextDecision){if(!plan.manualUntil||G.time>=plan.manualUntil){if(plan.manualUntil!==-Infinity){plan.manualUntil=-Infinity;plan.point=null;}if(!plan.objective||plan.objective.owner===plan.team)plan.objective=objectiveFor(plan,G);if(plan.contact)plan.order='engage';else if(plan.objective?.owner===plan.team)plan.order=plan.slot%3===0?'defend':'reinforce';else plan.order=plan.slot%3===0?'advance':'reinforce';}plan.nextDecision=G.time+1.05+(hash(plan.id)%4)*.2;plan.updated=G.time;}
 const point=plan.point||plan.objective&&{x:plan.objective.x,y:plan.objective.y,z:plan.objective.z};for(const e of plan.members){e.squadOrder=plan.order;e.squadPoint=point;e.squadObjective=plan.objective;e.squadContact=plan.contact;}}
function update(G=AFGame,dt=1/60){ensure(G);for(const plan of Object.values(G.squadPlans||{}))if(G.time>=plan.nextDecision)decide(plan,G);G.squadAt=(G.squadAt||0)+dt;}
function shareContact(e,G,contact){if(!contact||!e.squadId)return;ensure(G);const p=G.squadPlans[e.squadId];if(p&&(!p.contact||contact.time>=p.contact.time))p.contact={x:contact.x,y:contact.y,z:contact.z,time:contact.time,entity:contact.entity,visible:contact.visible};}
function order(G,team,kind,point=null){ensure(G);const player=G.player?.team===team?G.player:null;const p=G.squadPlans[player?.squadId]||Object.values(G.squadPlans).find(x=>x.team===team);if(!p)return null;p.order=kind==='attack'?'advance':kind;p.point=point&&{x:point.x,y:point.y,z:point.z};p.manualUntil=Infinity;p.updated=G.time;for(const e of p.members){e.squadOrder=p.order;e.squadPoint=p.point;e.goal=null;e.goalAt=-Infinity;e.thinkAt=-Infinity;e.pathAt=-Infinity;}return p;}
function board(G,team){ensure(G);const p=Object.values(G.squadPlans).find(x=>x.team===team);return G.squadBoards[team]||p;}
function contactFor(e,G){ensure(G);return e.awareness?.focus||G.squadPlans[e.squadId]?.contact||null;}
root.AFSquads={SQUAD_SIZE,init,update,shareContact,order,contactFor,board};
})(globalThis);
