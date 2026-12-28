/* Conquest reinforcement economy. Pure state transitions for game.js hooks. */
(function(root){
'use strict';
const DEFAULT_TICKETS=360,MAX_TICKETS=999;
const teamOf=t=>t===0||t===1?t:null;
function init(G,tickets=DEFAULT_TICKETS){
 if(!G)return null;
 G.tickets=[Math.max(0,Number(tickets)||0),Math.max(0,Number(tickets)||0)];
 G.respawns=0;G.reinforcementLog=[];G._economyCharges=new Set();return G;
}
function canRespawn(G,team){const t=teamOf(team);return !!G&&t!==null&&Array.isArray(G.tickets)&&G.tickets[t]>=1&&G.tickets.every(n=>n>0)&&G.mode!=='ended'&&!(Number.isFinite(G.matchDuration)&&G.elapsed>=G.matchDuration);}
function chargeRespawn(G,team,token='anonymous'){
 const t=teamOf(team);if(!canRespawn(G,t))return false;
 const key=`${t}:${String(token)}`;if(G._economyCharges?.has(key))return false;
 (G._economyCharges??=new Set()).add(key);G.tickets[t]=Math.max(0,Math.min(MAX_TICKETS,G.tickets[t]-1));G.respawns=(G.respawns||0)+1;
 (G.reinforcementLog??=[]).push({time:Number.isFinite(G.elapsed)?G.elapsed:(G.time||0),team:t,token:String(token),cost:1,tickets:G.tickets[t]});return true;
}
function bleed(G,dt,owners){
 if(!G||!Array.isArray(G.tickets)||!Number.isFinite(dt)||dt<=0)return G?.tickets||[];
 const held=[0,0];for(const owner of owners||[])if(teamOf(owner) !== null)held[owner]++;
 if(held[0]===held[1])return G.tickets;
 const advantaged=held[0]>held[1]?0:1,loser=1-advantaged,rate=held[advantaged]>=3?1.4:.65;
 G.tickets[loser]=Math.max(0,G.tickets[loser]-dt*rate);return G.tickets;
}
function winner(G){if(!G?.tickets)return null;if(G.tickets[0]===G.tickets[1])return null;return G.tickets[0]>G.tickets[1]?0:1;}
function outcome(G,elapsed,duration){const ended=G?.tickets?.some(x=>x<=0)||elapsed>=duration;return {ended:!!ended,winner:ended?winner(G):null,reason:G?.tickets?.some(x=>x<=0)?'reinforcements':elapsed>=duration?'time':null};}
root.AFEconomy={DEFAULT_TICKETS,init,canRespawn,chargeRespawn,bleed,winner,outcome};
})(globalThis);
