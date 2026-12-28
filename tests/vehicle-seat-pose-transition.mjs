// Independent CPU regression of the production pose pipeline and real baked
// animations. AF_SOURCE_ROOT optionally selects an integration checkout.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
const root=process.env.AF_SOURCE_ROOT||new URL('../',import.meta.url).pathname;
const read=p=>readFile(resolve(root,p));
const context={console};context.globalThis=context;
for(const p of ['dist/vendor/gl-matrix-min.js','dist/render.js','dist/seats.js'])vm.runInNewContext((await read(p)).toString(),context);
vm.runInNewContext((await read('dist/characters.js')).toString()+'\nglobalThis.qaCharacters=AFCharacters;',context);
const C=context.qaCharacters,d=JSON.parse(await read('dist/infantry/soldier.json'));
async function floats(p){const b=await read(p);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4);}
Object.assign(C,{manifest:d,count:d.bones.length,frames:await floats('dist/infantry/animations.bin'),sockets:await floats('dist/infantry/sockets.bin'),inverse:d.bones.map((_,i)=>new Float32Array(d.inverseBind.slice(i*16,i*16+16))),stats:{poses:0}});
const {AFSeats,local}=context;
const vehicle={type:'jeep',x:10,y:2,z:-4,heading:.63,pitch:.18,roll:-.11,half:[1,.65,2]},actor={id:'test-driver',alive:true,x:8,y:2.95,z:-4,heading:.5},G={time:0,characterTransitions:[]};
function snapshot(proxy,t){
 const cache=C.pose(proxy,t,5),origin=AFSeats.characterOrigin({position:proxy.seatWorld,basis:proxy.seatBasis},cache.pose.subarray(0,3));
 assert([...cache.pose,...cache.matrices].every(Number.isFinite),'all composed joint and matrix components must remain finite');
 return{joints:d.bones.map((_,j)=>local(origin,proxy.seatBasis,cache.pose.subarray(j*7,j*7+3))),matrices:Array.from(cache.matrices),cache};
}
function transition(t){const record=G.characterTransitions[0],proxy=AFSeats.transitionEntity(record,t),result=snapshot(proxy,t);record._character=result.cache;return result;}
function jointDelta(a,b){return Math.max(...a.joints.map((p,i)=>Math.hypot(...p.map((v,j)=>v-b.joints[i][j]))));}
function assertContinuous(a,b,label){const joint=jointDelta(a,b),matrix=Math.max(...a.matrices.map((v,i)=>Math.abs(v-b.matrices[i])));assert(joint<1e-5,label+' world-joint jump '+joint);assert(matrix<1e-5,label+' composed skinning matrix jump '+matrix);return{label,joint,matrix};}
const reversals=[];
AFSeats.beginEntry(vehicle,actor,G);assert.equal(G.characterTransitions.length,1);
let previous=transition(.4);G.time=.4;AFSeats.beginExit(vehicle,actor,G);assert.equal(G.characterTransitions.length,1);
let current=transition(G.time);reversals.push(assertContinuous(previous,current,'entry to exit'));
let next=transition(G.time+1/60);const firstStep=jointDelta(current,next);assert(firstStep<.12,'first reversal frame must not reintroduce a large limb jump');
previous=transition(.7);G.time=.7;AFSeats.beginEntry(vehicle,actor,G);assert.equal(G.characterTransitions.length,1);
current=transition(G.time);reversals.push(assertContinuous(previous,current,'exit to entry'));
next=transition(G.time+1/60);const secondStep=jointDelta(current,next);assert(secondStep<.12,'reverse entry first step must stay bounded');
// A moving/mid-transition body must not linger when the next vehicle has no
// authored seat. Both entry and exit cleanup paths are exercised.
AFSeats.beginEntry({...vehicle,type:'jet'},actor,G);assert.equal(G.characterTransitions.length,0,'unsupported jet entry must remove previous jeep proxy');
AFSeats.beginEntry(vehicle,actor,G);AFSeats.beginExit({...vehicle,type:'tank'},actor,G);assert.equal(G.characterTransitions.length,0,'unsupported exit must remove previous proxy');
// Normal exit after a completed seated pose uses its cached, fully composed
// driving pose rather than jumping to the first frame of the exit asset.
G.time=3;const seated=AFSeats.renderEntity(vehicle,actor);previous=snapshot(seated,G.time);actor._seatedCharacter=previous.cache;
AFSeats.beginExit(vehicle,actor,G);current=transition(G.time);reversals.push(assertContinuous(previous,current,'seated to exit'));
next=transition(G.time+1/60);assert(jointDelta(current,next)<.12);
assert.equal(AFSeats.transitionEntity({...G.characterTransitions[0],actor:{alive:false}},G.time),null,'dead actor has no live transition proxy');
console.log(JSON.stringify({pass:true,bones:d.bones.length,reversals,nextFrameMaxWorldJointTravel:[firstStep,secondStep],unsupportedCleanup:true,method:'Production CPU pose, actual animation data, full nonzero chassis attitude; no browser/performance claim'}));
