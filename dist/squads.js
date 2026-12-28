/* Deterministic four-person squad plans with staggered strategic decisions. */
(function(root){
'use strict';
const SQUAD_SIZE=4;
const dist=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.z||0)-(b.z||0));
const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;};
function makePlan(id,team,slot,members){return {id,team,slot,members,contact:null,order:'advance',point:null,objective:null,objectiveSignature:'',approach:null,guard:false,manualUntil:-Infinity,nextDecision:-Infinity,updated:-Infinity};}
function assign(G){const groups=[0,0],plans={};for(const e of G.entities||[]){if(e.type!=='soldier')continue;const k=groups[e.team]++,id=`${e.team}-${Math.floor(k/SQUAD_SIZE)}`;e.squadId=id;e.squadRole=k%SQUAD_SIZE===0?'leader':k%SQUAD_SIZE===1?'support':k%SQUAD_SIZE===2?'assault':'scout';e.squadOrder='advance';e.squadSlot=k%SQUAD_SIZE;(plans[id]??=makePlan(id,e.team,Math.floor(k/SQUAD_SIZE),[])).members.push(e);}
 for(const p of Object.values(plans))p.nextDecision=(hash(p.id)%5)*.22;G.squadPlans=plans;G.squadBoards=[{team:0,contact:null,order:'advance',point:null,objective:null},{team:1,contact:null,order:'advance',point:null,objective:null}];}
function init(G=AFGame){if(G.squadsReady&&G.squadEntitySet===G.entities)return G;G.squadsReady=true;G.squadEntitySet=G.entities;assign(G);return G;}
function ensure(G){init(G);for(const e of G.entities||[])if(e.type==='soldier'&&!G.squadPlans[e.squadId]){assign(G);break;}}
function groundMembers(plan){return plan.members.filter(e=>e.alive&&e.type==='soldier'&&!e.vehicle);}
function objectiveFor(plan,G){
 const active=groundMembers(plan),leader=active.find(e=>e.squadRole==='leader')||active[0]||plan.members[0];if(!leader)return G.objectives[0];
 const teamPlans=Object.values(G.squadPlans).filter(p=>p!==plan&&p.team===plan.team&&p.objective);
 const load=new Map();for(const p of teamPlans)load.set(p.objective.id,(load.get(p.objective.id)||0)+1);
 const owned=G.objectives.filter(o=>o.owner===plan.team),neutral=G.objectives.filter(o=>o.owner==null||o.owner<0),enemy=G.objectives.filter(o=>o.owner!=null&&o.owner>=0&&o.owner!==plan.team);
 // Reserve one squad for each friendly sector that needs a local guard. The
 // previous slot%3 rule left slots 0, 3, and 6 at home even when only one
 // sector was owned, so three squads could never join the attack. Assignment
 // is deterministic and symmetric: the first N plans guard the N owned
 // sectors, while every remaining plan advances toward neutral or enemy land.
 // Strategic planning may only use objective contest state and contacts that
 // another squad has already published. Reading every hostile entity here
 // would turn the planner into an omniscient map-wide sensor.
 const reported=Object.values(G.squadPlans).filter(p=>p.team===plan.team&&p.contact&&G.time-(p.contact.time??-Infinity)<=4.5).map(p=>p.contact);
 const threatScore=o=>(o.contested?100:0)+reported.reduce((n,c)=>n+(dist(c,o)<Math.max(o.radius||42,80)?1:0),0);
 // Keep a local reserve for home sectors, but cap the reserve so a successful
 // push still leaves enough squads to take the next sector. With four squads,
 // three owned sectors therefore leave two attackers; with eight squads, at
 // least three remain mobile. Contested or recently threatened sectors win the
 // deterministic guard slots first.
 const reserve=Math.min(owned.length,Math.max(1,Object.keys(G.squadPlans).filter(id=>G.squadPlans[id].team===plan.team).length-Math.max(2,Math.ceil(Object.keys(G.squadPlans).filter(id=>G.squadPlans[id].team===plan.team).length*.4))));
 const defenders=owned.slice().sort((a,b)=>threatScore(b)-threatScore(a)||(b.contested?1:0)-(a.contested?1:0)||a.id.localeCompare(b.id)).slice(0,reserve);
 const defending=plan.slot<defenders.length;
 plan.guard=defending;
 let pool=defending?[defenders[plan.slot]]:(neutral.length?neutral:enemy.length?enemy:owned);
 // A non-defender must keep pressure on neutral or enemy territory when the
 // preferred pool is empty. Falling back to every pool by distance could send
 // most squads back to their own nearest objective and freeze the front.
 if(!pool.length)pool=neutral.length?neutral:enemy.length?enemy:owned;
 const ranked=pool.map((o,i)=>({o,i,c:dist(leader,o)+(load.get(o.id)||0)*115+(o.contested? -55:0)})).sort((a,b)=>a.c-b.c||a.i-b.i);
 return ranked[0]?.o||G.objectives[0];
}
function approachFor(plan,target,G){
 if(!target||plan.slot!==2)return null;
 const owned=G.objectives.filter(o=>o.owner===plan.team&&o.id!==target.id);
 if(!owned.length)return null;
 // Use the farthest owned sector as the strategic origin. This keeps the
 // flank choice symmetric after either faction captures the middle sector.
 const source=owned.slice().sort((a,b)=>dist(b,target)-dist(a,target))[0];
 const dx=target.x-source.x,dz=target.z-source.z,len=Math.hypot(dx,dz)||1;
 const side=plan.slot%2?1:-1;
 // Stay beyond rifle recognition range from the centre lane while the squad
 // reaches the objective's north/south approach. The offset is symmetric for
 // the two factions and still leaves Recast a broad terrain route.
 const ratio=.68,offset=180;
 const px=-dz/len*side,pz=dx/len*side;
 const snap=(t)=>{const x=source.x+dx*t+px*offset,z=source.z+dz*t+pz*offset;const nav=globalThis.AFNavigation?.nearest?.({x,y:globalThis.ground?.(x,z)??18,z});return nav?{x:nav.x,y:nav.y,z:nav.z}:null;};
 const first=snap(.28),second=snap(ratio);
 return first&&second?{...first,next:second,reached:false}:null;
}
function decide(plan,G){const members=groundMembers(plan);const contact=members.map(e=>e.awareness?.focus).filter(c=>c&&G.time-(c.time??-Infinity)<3.8).sort((a,b)=>(b.time||0)-(a.time||0))[0];if(contact)plan.contact=contact;else if(plan.contact&&G.time-(plan.contact.time??-Infinity)>4.5)plan.contact=null;
 if(plan.approach&&!plan.approach.reached){const close=members.filter(e=>dist(e,plan.approach)<28).length;if(close>=Math.max(1,Math.ceil(members.length*.5))){if(plan.approach.next){Object.assign(plan.approach,plan.approach.next);plan.approach.next=null;}else plan.approach.reached=true;}}
 if(G.time>=plan.nextDecision){if(!plan.manualUntil||G.time>=plan.manualUntil){if(plan.manualUntil!==-Infinity){plan.manualUntil=-Infinity;plan.point=null;}const previous=plan.objective;const signature=G.objectives.map(o=>`${o.id}:${o.owner}`).join('|');if(!plan.objective||plan.objective.owner===plan.team||plan.objectiveSignature!==signature){plan.objective=objectiveFor(plan,G);plan.objectiveSignature=signature;if(plan.objective!==previous)plan.approach=approachFor(plan,plan.objective,G);}if(plan.objective?.owner===plan.team)plan.approach=null;if(plan.contact)plan.order='engage';else if(plan.objective?.owner===plan.team)plan.order=plan.guard?'defend':'reinforce';else plan.order=plan.guard?'advance':'reinforce';}plan.nextDecision=G.time+1.05+(hash(plan.id)%4)*.2;plan.updated=G.time;}
 const routePoint=plan.point||(plan.approach&&!plan.approach.reached?plan.approach:plan.objective&&{x:plan.objective.x,y:plan.objective.y,z:plan.objective.z});for(const e of plan.members){e.squadOrder=plan.order;e.squadPoint=routePoint;e.squadObjective=plan.objective;e.squadApproach=plan.approach&&!plan.approach.reached?plan.approach:null;e.squadContact=plan.contact;}}
function update(G=AFGame,dt=1/60){ensure(G);for(const plan of Object.values(G.squadPlans||{}))if(G.time>=plan.nextDecision)decide(plan,G);G.squadAt=(G.squadAt||0)+dt;}
function shareContact(e,G,contact){if(!contact||!e.squadId||!Number.isFinite(contact.x)||!Number.isFinite(contact.z))return;ensure(G);const p=G.squadPlans[e.squadId];if(p&&(!p.contact||contact.time>=p.contact.time))p.contact={x:contact.x,y:contact.y,z:contact.z,time:contact.time,targetId:contact.identified===true?contact.targetId:undefined,identified:contact.identified===true,approximate:contact.approximate===true,visible:false};}
function order(G,team,kind,point=null){ensure(G);const player=G.player?.team===team?G.player:null;const p=G.squadPlans[player?.squadId]||Object.values(G.squadPlans).find(x=>x.team===team);if(!p)return null;p.order=kind==='attack'?'advance':kind;p.point=point&&{x:point.x,y:point.y,z:point.z};p.approach=null;p.manualUntil=Infinity;p.updated=G.time;for(const e of p.members){e.squadOrder=p.order;e.squadPoint=p.point;e.squadApproach=null;e.goal=null;e.goalAt=-Infinity;e.thinkAt=-Infinity;e.pathAt=-Infinity;}return p;}
function board(G,team){ensure(G);const p=Object.values(G.squadPlans).find(x=>x.team===team);return G.squadBoards[team]||p;}
function contactFor(e,G){
 ensure(G);
 const own=e.awareness?.focus, shared=G.squadPlans[e.squadId]?.contact;
 // A squad report is a snapshot. Prefer whichever report is newer so one
 // member's expired memory cannot hide a fresh contact another member just
 // observed. Neither branch exposes the hostile entity object.
 if(!own)return shared||null;
 if(!shared)return own;
 return (shared.time??-Infinity)>(own.time??-Infinity)?shared:own;
}
root.AFSquads={SQUAD_SIZE,init,update,shareContact,order,contactFor,board};
})(globalThis);
