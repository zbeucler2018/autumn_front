import assert from 'node:assert/strict';
import * as core from 'recast-navigation';import * as generators from 'recast-navigation/generators';import R from '@dimforge/rapier3d-compat';
await import('../dist/navigation.js');await import('../dist/physics.js');
const nav=AFNavigation,P=AFPhysics;
// Off-grid small footprint, grid-edge/corner placements and rotated thin solids.
for(const fixture of [{x:1.585,z:2.484,w:.877,d:.877,h:12,heading:0},{x:2,z:2,w:.4,d:5,h:4,heading:.7},{x:0,z:0,w:.6,d:4,h:4,heading:Math.PI/4},{x:2,z:0,w:.5,d:5,h:4,heading:1.2}]){
 const map={obstacles:[fixture]},ground=()=>10;
 await nav.init({module:{...core,...generators},ground,map,bounds:{minX:-40,maxX:40,minZ:-40,maxZ:40},spacing:4});
 await P.init({RAPIER:R,ground,map,heights:new Float32Array(32*32).fill(10),size:32,spacing:4});
 const start={x:fixture.x,y:10,z:fixture.z-12},end={x:fixture.x,y:10,z:fixture.z+12};
 const path=nav.findPath(start,end);assert(path.length>=3,'must detour around actual solid '+JSON.stringify({fixture,path}));
 const e={player:false};P.createCharacter('bot',[start.x,10.94,start.z],e);P.step();let pos=P.position('bot'),waypoint=1;
 for(let i=0;i<1800;i++){let next=path[waypoint];if(Math.hypot(pos.x-next.x,pos.z-next.z)<.35&&waypoint<path.length-1)next=path[++waypoint];let dx=next.x-pos.x,dz=next.z-pos.z,d=Math.hypot(dx,dz);pos=P.moveCharacter('bot',[dx/(d||1)*Math.min(.06,d),-.005,dz/(d||1)*Math.min(.06,d)],1/60);P.step();if(Math.hypot(pos.x-end.x,pos.z-end.z)<.5)break;}
 assert(Math.hypot(pos.x-end.x,pos.z-end.z)<.5,JSON.stringify({fixture,path,pos}));console.log('PASS physical thin obstacle detour',fixture.heading,path.length);
}
// Preserve a practical 10 m-wide passage between parallel walls.
await nav.init({module:{...core,...generators},ground:()=>10,map:{obstacles:[{x:-6,z:0,w:2,d:20,h:4},{x:6,z:0,w:2,d:20,h:4}]},bounds:{minX:-40,maxX:40,minZ:-40,maxZ:40},spacing:4});
const passage=nav.findPath({x:0,y:10,z:-14},{x:0,y:10,z:14});assert(passage.length&&passage.every(p=>Math.abs(p.x)<1),'open passage retained');nav.dispose();console.log('PASS 10m passage retained');
