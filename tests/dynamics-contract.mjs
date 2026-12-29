// Real Rapier dynamic chassis contract. Flat proving fixture, not a game FPS test.
import assert from 'node:assert/strict';import R from '@dimforge/rapier3d-compat';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const modulePath=process.env.AF_PHYSICS_MODULE||'dist/physics.js';await import(pathToFileURL(resolve(modulePath)));
const P=globalThis.AFPhysics;await P.init({RAPIER:R,ground:()=>0});
assert.equal(typeof P.driveVehicle,'function','dynamic controller adapter must exist');
const v={id:'qa-jeep',type:'jeep',x:0,y:.08,z:0,heading:0,alive:true,occupant:{alive:true},half:[1,.65,2]};P.createVehicle(v.id,[0,.73,0],v.half,v);
const a=P.actors.get(v.id);assert(a.body?.isDynamic(),'chassis must be a dynamic rigid body');
for(let i=0;i<180;i++)P.step(1/60);
const settled={position:a.body.translation(),velocity:a.body.linvel(),contacts:v.suspension?.filter(w=>w.contact).length};
assert(settled.contacts>=3,'suspension must bear chassis on flat ground');assert(Math.abs(settled.velocity.y)<.2,'stationary chassis must settle');
for(let i=0;i<180;i++){P.driveVehicle(v.id,{throttle:1,steer:0,brake:0},1/60);P.step(1/60);}
const driven={position:a.body.translation(),velocity:a.body.linvel()};console.log(JSON.stringify({settled,driven,controls:a.controls}));assert(driven.position.z>5,'engine force must move chassis forward');assert(driven.velocity.z>2,'body momentum must be present');
for(let i=0;i<120;i++){P.driveVehicle(v.id,{throttle:0,steer:0,brake:1},1/60);P.step(1/60);}
const stopped={position:a.body.translation(),velocity:a.body.linvel()};assert(Math.hypot(stopped.velocity.x,stopped.velocity.z)<1,'braking must stop chassis');
console.log(JSON.stringify({pass:true,settled,driven,stopped}));
const reverseStart=a.body.translation().z;
for(let i=0;i<180;i++){P.driveVehicle(v.id,{throttle:-1,steer:0,brake:0},1/60);P.step(1/60);}
assert(a.body.translation().z<reverseStart-4,'reverse must apply opposite physical traction');
P.setPosition(v.id,[0,.9,0],{x:0,y:0,z:Math.sin(.15),w:Math.cos(.15)});P.step(1/60);
const q=a.body.rotation(),center=a.body.translation(),up={x:2*(q.x*q.y-q.w*q.z),y:1-2*(q.x*q.x+q.z*q.z),z:2*(q.y*q.z+q.w*q.x)};
assert(Math.hypot(v.x+up.x*.65-center.x,v.y+up.y*.65-center.y,v.z+up.z*.65-center.z)<.01,'render root must preserve rotated collider offset');
await P.init({RAPIER:R,ground:()=>0});const car={...v,id:'collision-car',x:0,y:.08,z:0,heading:0,pitch:0,roll:0};P.createVehicle(car.id,[0,.73,0],car.half,car);P.createStaticBox('wall',[0,2,14],[8,2,.2],0,{kind:'wall'});
for(let i=0;i<720;i++){P.driveVehicle(car.id,{throttle:1,steer:0,brake:0},1/60);P.step(1/60);}
assert(car.z<12.1,'solid barrier must stop chassis without tunneling');assert(car.z>7,'vehicle must actually reach barrier');console.log(JSON.stringify({pass:true,reverse:true,rotatedOffset:true,wallStop:car.z}));
// Actual raycast suspension crossing a sampled slope, then striking a wall.
const n=128,spacing=1,ground=(x,z)=>Math.max(0,x)*.2,heights=Float32Array.from({length:n*n},(_,i)=>ground(i%n-n/2,Math.floor(i/n)-n/2));
await P.init({RAPIER:R,ground,heights,size:n,spacing});
const slopeCar={id:'slope-car',type:'jeep',x:-8,y:.1,z:0,heading:Math.PI/2,alive:true,occupant:{alive:true},half:[1,.65,2]};P.createVehicle(slopeCar.id,[-8,.75,0],slopeCar.half,slopeCar);P.createStaticBox('slope-wall',[22,ground(22,0)+2,0],[.2,2,8],0,{kind:'wall'});
let maxPitch=0,minClearance=Infinity,maxHeight=0;for(let i=0;i<2400;i++){P.driveVehicle(slopeCar.id,{throttle:1,steer:0,brake:0},1/60);P.step(1/60);maxPitch=Math.max(maxPitch,Math.abs(slopeCar.pitch));minClearance=Math.min(minClearance,slopeCar.y-ground(slopeCar.x,slopeCar.z));maxHeight=Math.max(maxHeight,slopeCar.y);}
console.log(JSON.stringify({slope:{x:slopeCar.x,y:slopeCar.y,maxPitch,minClearance,maxHeight,speed:slopeCar.speed}}));assert(slopeCar.x>19&&slopeCar.x<21,'dynamic suspension must climb incline and stop at wall');assert(maxPitch>.1&&maxPitch<.8,'body must physically pitch on incline');assert(minClearance>-.2,'slope chassis must remain above sampled ground');
// The tracked chassis uses the same heightfield and obstacle, at its actual bounds.
await P.init({RAPIER:R,ground,heights,size:n,spacing});
const tank={id:'slope-tank',type:'tank',x:-8,y:.1,z:0,heading:Math.PI/2,alive:true,occupant:{alive:true},half:[2.2,1.1,3.2]};P.createVehicle(tank.id,[-8,1.2,0],tank.half,tank);P.createStaticBox('tank-wall',[22,ground(22,0)+2,0],[.2,2,8],0,{kind:'wall'});
let tankPitch=0,tankClearance=Infinity;for(let i=0;i<2400;i++){P.driveVehicle(tank.id,{throttle:1,steer:0,brake:0},1/60);P.step(1/60);tankPitch=Math.max(tankPitch,Math.abs(tank.pitch));tankClearance=Math.min(tankClearance,tank.y-ground(tank.x,tank.z));}
console.log(JSON.stringify({tankSlope:{x:tank.x,y:tank.y,pitch:tankPitch,clearance:tankClearance,contacts:tank.suspension.filter(w=>w.contact).length}}));
assert(tank.x>17&&tank.x<20,'tank must climb the grade and stop before the wall');assert(tankPitch>.1&&tankPitch<.8);assert(tankClearance>-.2);
await P.init({RAPIER:R,ground:()=>0});
const ram={id:'ram-jeep',occupant:{alive:true},type:'jeep',x:0,y:.1,z:0,heading:0,alive:true,half:[1,.65,2]},parked={id:'parked-tank',type:'tank',x:0,y:.1,z:14,heading:0,alive:true,half:[2.2,1.1,3.2]};
P.createVehicle(ram.id,[0,.75,0],ram.half,ram);P.createVehicle(parked.id,[0,1.2,14],parked.half,parked);
let transferred=0;for(let i=0;i<480;i++){P.driveVehicle(ram.id,{throttle:1,steer:0,brake:0},1/60);P.step(1/60);transferred=Math.max(transferred,Math.abs(P.actors.get(parked.id).body.linvel().z));}
assert(transferred>.5,'collision transfers momentum to a second dynamic chassis');assert(ram.z<parked.z-3,'vehicles do not pass through each other');console.log(JSON.stringify({vehicleCollision:{jeepZ:ram.z,tankZ:parked.z,peakTankSpeed:transferred}}));

// A chassis close to the surface is still airborne when all suspension rays miss.
await P.init({RAPIER:R,ground:()=>0});
const airborne={id:'near-ground-airborne',type:'jeep',alive:true,occupant:{alive:true},half:[1,.65,2]};
P.createVehicle(airborne.id,[16,.9,16],airborne.half,airborne);P.step(1/60);
assert(airborne.y>0&&airborne.y<.5,'fixture remains within the former proximity fallback');
assert.equal(airborne.suspension.filter(w=>w.contact).length,0,'fixture wheels are actually airborne');
assert.equal(airborne.grounded,false,'grounded follows real wheel contact, not distance to terrain');
console.log(JSON.stringify({nearGroundAirborne:{rootY:airborne.y,grounded:airborne.grounded}}));
