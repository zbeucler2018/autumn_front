import assert from 'node:assert/strict';
import R from '../preservation/research/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs';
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
P.createVehicle('jeep',{x:0,y:1,z:8},{x:1,y:.8,z:2},{type:'jeep'});P.step();
let v=P.moveVehicle('jeep',{x:0,y:-5,z:0},0);assert(v.y>.8 && v.y<.9);
P.setEnabled('player',false);P.step();assert.equal(P.raycast({x:0,y:.95,z:0},{x:1,y:0,z:0},20)?.kind,'obstacle');
const n=8,heights=Float32Array.from({length:n*n},(_,i)=>(i%n)*2+Math.floor(i/n)*3);
await P.init({RAPIER:R,heights,size:n,spacing:16});
for(const [x,z,y] of [[-48,-32,8],[-16,0,18],[0,-16,17]]){const hit=P.raycast({x,y:100,z},{x:0,y:-1,z:0},200);assert(Math.abs(hit.point.y-y)<.001,JSON.stringify(hit.point));}
console.log('PASS: wall slide, grounded capsule, ray attribution/exclusion, sphere sweep, vehicle ground sweep, disabled actor, asymmetric heightfield indexing.');
