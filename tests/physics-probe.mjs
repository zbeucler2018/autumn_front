import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
await import('../dist/physics.js');
const P=globalThis.AFPhysics;
await P.init({RAPIER:R,map:{obstacles:[{x:4,z:0,w:1,d:10,h:5}]}});
P.createCharacter('player',{x:0,y:.94,z:0},{team:0});P.step();
let moved;for(let i=0;i<120;i++){moved=P.moveCharacter('player',{x:.1,y:-.08,z:0},1/60);P.step();}
assert(moved.x<3.2 && moved.x>3,'capsule must stop at wall');assert(moved.grounded);
assert.equal(P.raycast({x:0,y:3,z:0},{x:1,y:0,z:0},20)?.kind,'obstacle');
assert.equal(P.raycast({x:0,y:.95,z:0},{x:1,y:0,z:0},20)?.id,'player');
assert.equal(P.raycast({x:0,y:.95,z:0},{x:1,y:0,z:0},20,'player')?.kind,'obstacle');
assert(P.sweepSphere({x:0,y:3,z:0},{x:10,y:0,z:0},.5).fraction<.31);
P.createVehicle('jeep',{x:0,y:1,z:8},{x:1,y:.8,z:2},{type:'kinematic-query-fixture'});P.step();
let v=P.moveVehicle('jeep',{x:5,y:-.2,z:0},0);assert.equal(v.x,5);assert(v.grounded);
P.setEnabled('player',false);P.step();assert.equal(P.raycast({x:0,y:.95,z:0},{x:1,y:0,z:0},20)?.kind,'obstacle');
const n=8,heights=Float32Array.from({length:n*n},(_,i)=>(i%n)*2+Math.floor(i/n)*3);
await P.init({RAPIER:R,heights,size:n,spacing:16});
for(const [x,z,y] of [[-48,-32,8],[-16,0,18],[0,-16,17]]){const hit=P.raycast({x,y:100,z},{x:0,y:-1,z:0},200);assert(Math.abs(hit.point.y-y)<.001,JSON.stringify(hit.point));}
const slope=(x,z)=>10+x*.25;
const sn=32,sh=Float32Array.from({length:sn*sn},(_,i)=>slope((i%sn-sn/2)*4,0));
await P.init({RAPIER:R,heights:sh,size:sn,spacing:4,ground:slope,map:{obstacles:[{x:20,z:0,w:4,d:15,h:5}]}});
P.createVehicle('car',{x:-20,y:slope(-20,0)+.8,z:0},{x:1,y:.8,z:2},{type:'kinematic-query-fixture'});P.step();
for(let i=0;i<200;i++){const p=P.position('car');v=P.moveVehicle('car',{x:.5,y:slope(p.x+.5,0)+.8-p.y,z:0});P.step();}
assert(v.x>16 && v.x<17,'ground vehicle must climb slope and stop before building');
assert(v.hit?.kind==='obstacle');
// A separate infantry actor must block the car even when terrain is ignored.
P.setPosition('car',{x:-20,y:slope(-20,0)+.8,z:0});P.createCharacter('enemy',{x:-10,y:slope(-10,0)+.9,z:0},{team:1});P.step();
v=P.moveVehicle('car',{x:20,y:5,z:0});assert(v.x < -11 && v.hit?.id==='enemy');
// Aircraft sweeps must retain terrain collision on a steep rising ridge.
const ridge=(x,z)=>Math.max(0,x*2+30);const rh=Float32Array.from({length:sn*sn},(_,i)=>ridge((i%sn-sn/2)*4,0));
await P.init({RAPIER:R,heights:rh,size:sn,spacing:4,ground:ridge});
const crash=P.sweepSphere({x:-20,y:40,z:0},{x:50,y:0,z:0},2);
assert.equal(crash.kind,'terrain');assert(crash.fraction>0 && crash.fraction<.5);
await P.init({RAPIER:R});P.createCharacter('crouch',{x:0,y:.94,z:0},{});P.step();
let crouch=P.setCrouch('crouch',true);assert(crouch.crouched);assert(Math.abs(crouch.y-crouch.height/2-.04)<.001);P.step();
const ceiling=P.world.createCollider(R.ColliderDesc.cuboid(2,.15,2).setTranslation(0,1.5,0));P.step();
let stand=P.setCrouch('crouch',false);assert(stand.blocked&&stand.crouched,'low ceiling prevents standing');
P.world.removeCollider(ceiling,true);P.step();stand=P.setCrouch('crouch',false);assert(!stand.crouched&&Math.abs(stand.y-.94)<.001);
console.log('PASS: wall slide, grounded capsule, ray attribution/exclusion, sphere sweep, legacy kinematic sweep slope/building/actor collision, aircraft terrain sweep, disabled actor, asymmetric heightfield indexing.');
