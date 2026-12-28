// Actual production terrain pose, renderer axes, specifications and native Rapier.
import assert from 'node:assert/strict';import vm from 'node:vm';import{readFile,writeFile,mkdir}from'node:fs/promises';import R from'@dimforge/rapier3d-compat';
const files=Object.fromEntries(await Promise.all(['render','vehicles','physics'].map(async n=>[n,await readFile(n==='physics'&&process.env.AF_PHYSICS_MODULE?process.env.AF_PHYSICS_MODULE:`dist/${n}.js`,'utf8')]))),results=[];
for(const slope of[0,.18])for(const heading of[0,.63,Math.PI/2,Math.PI])for(const type of['jeep','tank']){
 const ground=(x,z)=>2+slope*(z-8)+slope*.6*(x-8),c=vm.createContext({console,Math,ground});for(const n of['render','vehicles','physics'])vm.runInContext(files[n],c);
 const P=c.AFPhysics,n=128,heights=Float32Array.from({length:n*n},(_,i)=>ground(i%n-n/2,Math.floor(i/n)-n/2));await P.init({RAPIER:R,ground,heights,size:n,spacing:1,waterLevel:-100});
 const spec=vm.runInContext(`VEHICLE_SPEC.${type}`,c),pose=c.groundVehiclePose(type,8,8,heading),v={...spec,...pose,id:type,type,x:8,z:8,heading,alive:true,occupant:{}};P.createVehicle(type,[v.x,v.y+spec.half[1],v.z],spec.half,v);
 const body=P.body(type),q=body.rotation(),axes=c.axes(heading,pose.pitch,pose.roll);
 // Rotate the three unit vectors with Rapier's quaternion, compare renderer's
 // real basis. This catches roll-sign and multiplication-order disagreement.
 const {x,y,z,w}=q,basis=[[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
 const error=Math.max(...basis.flatMap((a,i)=>a.map((value,j)=>Math.abs(value-axes[i][j]))));assert(error<1e-5,'spawn must use actual render attitude');
 let maxUp=0,maxRise=0,noContact=0;const recentContacts=[];for(let i=0;i<120;i++){P.driveVehicle(type,{throttle:0,steer:0,brake:0});P.step();maxUp=Math.max(maxUp,body.linvel().y);maxRise=Math.max(maxRise,v.y-ground(v.x,v.z));const count=v.suspension.filter(s=>s.contact).length;if(!count)noContact++;if(i>=90)recentContacts.push(count);}
 const velocity=body.linvel(),finalVy=velocity.y,normalVelocity=(velocity.y-slope*velocity.z-slope*.6*velocity.x)/Math.hypot(1,slope,slope*.6),contactDuty=recentContacts.filter(n=>n>0).length/recentContacts.length,contacts=v.suspension.filter(s=>s.contact).length;
 assert(maxUp<.8,`${type} ${slope}/${heading}: uncommanded spawn launch ${maxUp}m/s`);assert(maxRise<.25,`${type} must not bounce half a metre above terrain`);assert(Math.abs(normalVelocity)<.5,'settled velocity normal to terrain');assert(contactDuty>=.75,'suspension must support the vehicle across the final half-second');
 results.push({type,slope,heading,pose:{y:pose.y,pitch:pose.pitch,roll:pose.roll},error,maxUp,maxRise,finalVy,normalVelocity,contacts,contactDuty,recentContacts,noContactFrames:noContact});P.world.free();
}
await mkdir('artifacts/gameplay-quality',{recursive:true});await writeFile('artifacts/gameplay-quality/spawn-settle.json',JSON.stringify({pass:true,method:'Production render.axes, groundVehiclePose and vehicle specifications; native Rapier physical flat/sloped heightfields, 120 normal steps at 60Hz, four headings. No input deferral or forced settling.',results},null,2));console.log(JSON.stringify({pass:true,cases:results.length,maxUp:Math.max(...results.map(r=>r.maxUp)),maxRise:Math.max(...results.map(r=>r.maxRise))}));
