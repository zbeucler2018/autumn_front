import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import M from '../dist/models.js';import R from '@dimforge/rapier3d-compat';
const models=await M.load(),c=vm.createContext({console,Math,AFModels:M,ground:()=>2});
for(const name of ['render','vehicles','physics'])vm.runInContext(fs.readFileSync(`dist/${name}.js`,'utf8'),c);
c.AFVehicleView.configureJeepGun(models.lmg);
const triangles=a=>{const m=new Map();for(let i=0;i<a.length;i+=27){const k=Array.from(a.subarray(i,i+27)).join(',');m.set(k,(m.get(k)||0)+1)}return m};
const names=['jeepBody','jeepWheelFL','jeepWheelFR','jeepWheelRL','jeepWheelRR'],joined=new Float32Array(names.reduce((n,k)=>n+models[k].length,0));let offset=0;for(const name of names){joined.set(models[name],offset);offset+=models[name].length;}
assert.deepEqual(triangles(joined),triangles(models.jeep),'Articulated parts exactly partition the original authored mesh');
const v={id:'jeep',type:'jeep',x:12,y:3,z:-8,heading:.72,pitch:.18,roll:-.11},aim=c.axes(v.heading+.31,-.14,0)[2],frame=c.AFVehicleView.jeepGun(v,aim),distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const muzzle=c.AFVehicleView.jeepGunMuzzle;let maxZ=-Infinity;for(let i=2;i<models.lmg.length;i+=9)maxZ=Math.max(maxZ,models.lmg[i]);assert(Math.abs(muzzle[2]-maxZ-.018)<1e-6);
assert(distance(frame.muzzle,c.local(frame.origin,frame.gunBasis,muzzle))<1e-9);
assert(distance(frame.pivotWorld,c.local(frame.origin,frame.gunBasis,c.AFVehicleView.jeepGunAnchor))<1e-9,'Receiver contact stays on pedestal as weapon rotates');
assert(distance(frame.dir,aim)<1e-9,'Barrel follows player aim with chassis pitch and roll');
const P=c.AFPhysics;await P.init({RAPIER:R,ground:()=>2,heights:new Float32Array(128*128).fill(2),size:128,spacing:2});
const spec=vm.runInContext('VEHICLE_SPEC.jeep',c),pose=c.groundVehiclePose('jeep',0,0,0);Object.assign(v,spec,pose,{x:0,z:0,heading:0,alive:true,occupant:{}});P.createVehicle(v.id,[0,v.y+v.half[1],0],v.half,v);
for(let i=0;i<120;i++){P.driveVehicle(v.id,{throttle:0,steer:0,brake:0});P.step();}
for(let i=0;i<100;i++){P.driveVehicle(v.id,{throttle:1,steer:.35,brake:0});P.step();}
const frames=c.AFVehicleView.jeepWheels(v);assert.equal(frames.length,4);
for(const [i,w] of frames.entries()){
 assert.equal(w.steering,v.suspension[i].steering);assert.equal(w.rotation,v.suspension[i].rotation);
 assert(Math.abs(w.rotation)>.5,'wheel roll comes from the native controller');
 const center=M.info[w.key].center;assert(distance(c.local(w.origin,w.basis,center),w.hub)<1e-6,'Wheel rotates around its authored hub');
}
assert(Math.abs(frames[0].steering)>.1);assert.equal(frames[2].steering,0);P.world.free();console.log(JSON.stringify({pass:true,partitionTriangles:joined.length/27,nativeWheels:frames.map(w=>({steering:w.steering,rotation:w.rotation}))}));
