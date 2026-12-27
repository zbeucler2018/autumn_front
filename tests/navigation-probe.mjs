import assert from 'node:assert/strict';
import * as core from 'recast-navigation';
import * as generators from 'recast-navigation/generators';
await import('../dist/navigation.js');
const nav=globalThis.AFNavigation;
await nav.init({module:{...core,...generators},ground:()=>10,map:{obstacles:[{x:0,z:0,w:15,d:30,h:8}]},bounds:{minX:-80,maxX:80,minZ:-80,maxZ:80},spacing:2});
const path=nav.findPath({x:-35,y:10,z:0},{x:35,y:10,z:0});
assert(path.length>2,'path must route around obstacle');assert(path.some(p=>Math.abs(p.z)>15),'path must clear obstacle');
console.log('PASS: Recast path routes around building.',nav.stats,path);
nav.dispose();
// Exact membership equivalence versus the former linear scan, including rotated
// rectangles, cell boundaries, negative coordinates and water.
let seed=81273;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const obs=Array.from({length:5000},()=>({x:random()*16000-8000,z:random()*16000-8000,w:.7+random()*20,d:.7+random()*30,heading:random()*Math.PI*2}));
obs.push({x:0,z:0,w:80,d:7,heading:.7},{x:-32,z:32,w:20,d:40,heading:-.4});
const points=Array.from({length:12000},()=>({x:random()*1700-850,z:random()*1300-650,y:random()<.1?0:10}));
for(const o of obs.slice(-2))for(const d of [-32,0,32])points.push({x:o.x+d,z:o.z,y:10});
const linear=(p)=>p.y<1.5||obs.some(o=>{const c=Math.cos(o.heading||0),s=Math.sin(o.heading||0),dx=p.x-o.x,dz=p.z-o.z;return Math.abs(c*dx-s*dz)<o.w/2+1&&Math.abs(s*dx+c*dz)<o.d/2+1;});
let started=performance.now();const expected=points.map(linear),linearMs=performance.now()-started;started=performance.now();const index=nav.createObstacleIndex(obs);const actual=points.map(p=>index.blockedAt(p.x,p.z,p.y)),gridMs=performance.now()-started;assert.deepEqual(actual,expected);console.log('PASS: 5002-obstacle exact grid equivalence',{points:points.length,linearMs,gridMs,buckets:index.bucketCount,checks:index.checks});
