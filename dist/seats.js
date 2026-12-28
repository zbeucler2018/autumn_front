/* Vehicle-local pelvis contacts. Ordinary infantry capsule coordinates never
   double as render origins. Anchors compose their local frame with the chassis. */
(function(root){
'use strict';
const anchors={jeep:{
 driver:{position:[-.38,1.06,-.16],orientation:[0,0,0],pose:'jeepDriver',visible:true},
 passenger:{position:[.38,1.06,-.16],orientation:[0,0,0],pose:'jeepPassenger',visible:true}
}};
function definition(v,slot='driver'){return (v.seats||anchors[v.type]||{})[slot]||null;}
function anchor(v,slot='driver'){
 const d=definition(v,slot);if(!d)return null;
 const parent=axes(v.heading||0,v.pitch||0,v.roll||0),basis=axes(...(d.orientation||[0,0,0])).map(a=>local([0,0,0],parent,a));
 return{position:local([v.x,v.y,v.z],parent,d.position),basis,slot,definition:d};
}
function characterOrigin(seat,pelvis){return local(seat.position,seat.basis,[-pelvis[0],-pelvis[1],-pelvis[2]]);}
function replaceTransition(G,e){
 const previous=(G.characterTransitions||[]).find(t=>t.actor===e);
 const current=previous?transitionEntity(previous,G.time):null;
 G.characterTransitions=(G.characterTransitions||[]).filter(t=>t.actor!==e);return current;
}
function beginEntry(v,e,G){
 const previous=replaceTransition(G,e),seat=anchor(v,e.seatSlot||'driver');if(!seat)return;
 let p=previous?.seatWorld||[e.x,e.y+.01,e.z];if(!previous&&Math.hypot(e.x-v.x,e.z-v.z)>4){p=local([v.x,v.y,v.z],axes(v.heading,0,0),[-v.half[0]-1,0,-.1]);p[1]=ground(p[0],p[2])+.91;}
 (G.characterTransitions??=[]).push({...e,actor:e,vehicle:null,anchor:v,seatSlot:e.seatSlot||'driver',startPelvis:p,startBasis:previous?.seatBasis||axes(e.heading||0,0,0),startBlend:previous?.seatBlend??0,transitionPose:previous?._character?.pose?.slice()||null,transition:'enter',transitionAt:G.time,duration:AFCharacters.manifest.clips.enter.duration,_character:null});
}
function beginExit(v,e,G){
 const previous=replaceTransition(G,e),seat=anchor(v,e.seatSlot||'driver');if(!seat)return;

 (G.characterTransitions??=[]).push({...e,actor:e,vehicle:null,anchor:v,seatSlot:e.seatSlot||'driver',startPelvis:previous?.seatWorld||seat.position.slice(),startBasis:previous?.seatBasis||seat.basis,startBlend:previous?.seatBlend??1,transitionPose:(previous?._character||e._seatedCharacter)?.pose?.slice()||null,transition:'exit',transitionAt:G.time,duration:AFCharacters.manifest.clips.exit.duration,_character:null});
}
function renderEntity(v,e){const seat=anchor(v,e.seatSlot||'driver');if(!seat?.definition.visible)return null;return{...e,x:seat.position[0],y:seat.position[1],z:seat.position[2],seatWorld:seat.position,seatBasis:seat.basis,seatPose:seat.definition.pose,seatBlend:1,animationOverride:'driving',crouch:false,transition:null,_character:e._seatedCharacter};}
function transitionEntity(e,t){
 const seat=anchor(e.anchor,e.seatSlot);if(!seat||e.actor?.alive===false)return null;
 const u=clamp((t-e.transitionAt)/e.duration),ease=u*u*(3-2*u),enter=e.transition==='enter';
 const end=enter?seat.position:[e.actor.x,e.actor.y+.01,e.actor.z],position=e.startPelvis.map((a,i)=>mix(a,end[i],ease));
 const {quat,mat3}=glMatrix,a=quat.create(),b=quat.create(),q=quat.create(),matrix=mat3.create();
 quat.fromMat3(a,e.startBasis.flat());quat.fromMat3(b,(enter?seat.basis:axes(e.actor.heading||0,0,0)).flat());quat.slerp(q,a,b,ease);mat3.fromQuat(matrix,q);
 return{...e,x:position[0],y:position[1],z:position[2],seatWorld:position,seatBasis:[Array.from(matrix.slice(0,3)),Array.from(matrix.slice(3,6)),Array.from(matrix.slice(6,9))],seatPose:seat.definition.pose,seatBlend:mix(e.startBlend,enter?1:0,ease),animationOverride:e.transition,animationTime:t-e.transitionAt};
}
root.AFSeats={anchors,definition,anchor,characterOrigin,beginEntry,beginExit,renderEntity,transitionEntity};
})(globalThis);
