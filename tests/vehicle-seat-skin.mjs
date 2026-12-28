// CPU mirror of the character shader. This intentionally exercises the real
// AFCharacters.pose()/seatIK() data and the authored near LOD, rather than only
// checking input bone translations.
import assert from 'node:assert/strict'
import { readFile, readFile as readBinary } from 'node:fs/promises'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const manifest = JSON.parse(await readFile(new URL('dist/infantry/soldier.json', root), 'utf8'))
const f32 = async path => { const b = await readBinary(new URL(path, root)); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4) }
const frames = await f32('dist/infantry/animations.bin'), sockets = await f32('dist/infantry/sockets.bin')
const inverse = manifest.bones.map((_, i) => new Float32Array(manifest.inverseBind.slice(i * 16, i * 16 + 16)))
const context = { console }; context.globalThis = context
vm.runInNewContext(await readFile(new URL('dist/vendor/gl-matrix-min.js', root), 'utf8'), context)
vm.runInNewContext(await readFile(new URL('dist/render.js', root), 'utf8'), context)
vm.runInNewContext(await readFile(new URL('dist/seats.js', root), 'utf8'), context)
const source = await readFile(new URL('dist/characters.js', root), 'utf8')
vm.runInNewContext(`${source}\n globalThis.__AFCharacters=AFCharacters`, context)
const C = context.__AFCharacters
C.stats={poses:0}; C.manifest = manifest; C.count = manifest.bones.length; C.frames = frames; C.sockets = sockets; C.inverse = inverse
const seat = context.AFSeats.anchor({ type: 'jeep', x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0 }, 'driver')
const actor = { alive: true, vehicle: {}, team: 0, weapon: 'rifle', x: 0, y: 0, z: 0, heading: 0, seatWorld: seat.position, seatBasis: seat.basis, seatPose:'jeepDriver',seatBlend:1 }

function skin(cache, vertices, origin, basis) {
  const { mat4, vec4 } = context.glMatrix, out=[]
  for (let i=0; i<vertices.length; i+=16) {
    const p=[vertices[i],vertices[i+1],vertices[i+2]], joints=[vertices[i+8],vertices[i+9],vertices[i+10],vertices[i+11]], weights=[vertices[i+12],vertices[i+13],vertices[i+14],vertices[i+15]], q=vec4.fromValues(p[0],p[1],p[2],1), sum=vec4.create()
    for(let k=0;k<4;k++){const m=cache.matrices.subarray(joints[k]*16,joints[k]*16+16), v=vec4.transformMat4(vec4.create(),q,m);vec4.scaleAndAdd(sum,sum,v,weights[k])}
    out.push([origin[0]+basis[0][0]*sum[0]+basis[1][0]*sum[1]+basis[2][0]*sum[2],origin[1]+basis[0][1]*sum[0]+basis[1][1]*sum[1]+basis[2][1]*sum[2],origin[2]+basis[0][2]*sum[0]+basis[1][2]*sum[1]+basis[2][2]*sum[2]])
  }
  return out
}
const raw=await f32('dist/infantry/near.vertices.bin');
const base=C.pose({...actor,seatPose:null,_character:null},0,10),basePoints=skin(base,raw,[0,0,0],[[1,0,0],[0,1,0],[0,0,1]]);
const buttIndices=basePoints.flatMap((p,i)=>{let weight=0;for(let k=0;k<4;k++)if(/pelvis|thigh/.test(manifest.bones[raw[i*16+8+k]]))weight+=raw[i*16+12+k];return weight>.7&&p[1]<.50?[i]:[];});
assert(buttIndices.length>100,'contact vertices identified from unmodified asset, not output heights');
let minimum=Infinity,contactMin=Infinity,contactMax=-Infinity,maxHandDistance=0;
for(let f=0;f<manifest.clips.driving.frames;f++){
 const cache=C.pose({...actor,_character:null},f/manifest.fps,10),pelvis=Array.from(cache.pose.slice(0,3)),origin=context.AFSeats.characterOrigin(seat,pelvis),points=skin(cache,raw,origin,seat.basis);
 const minY=Math.min(...points.map(p=>p[1])),buttY=Math.min(...buttIndices.map(i=>points[i][1]));
 assert(minY>=.7885,`frame${f} skinned sole below raised footwell: ${minY}`);
 assert(Math.abs(buttY-.9784)<.045,`frame${f} actual butt-contact vertices miss cushion: ${buttY}`);
 minimum=Math.min(minimum,minY);contactMin=Math.min(contactMin,buttY);contactMax=Math.max(contactMax,buttY);
 for(const n of ['hand_l','hand_r']){let i=manifest.bones.indexOf(n)*7,p=Array.from(cache.pose.slice(i,i+3)).map((v,j)=>v+origin[j]);let dist=Math.hypot(p[0]+.435,p[1]-1.38,p[2]-.39);assert(dist<.3,`${n} wrist misses wheel envelope`);assert(p[2]>.23&&p[2]<.56,'wrist reaches wheel depth '+JSON.stringify(p));maxHandDistance=Math.max(maxHandDistance,dist);}
 const original=new Float32Array(C.count*7);C.sample('driving',f/manifest.fps,original);
 for(const [a,b]of[['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r'],['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r']]){let x=manifest.bones.indexOf(a)*7,y=manifest.bones.indexOf(b)*7,length=q=>Math.hypot(...[0,1,2].map(j=>q[x+j]-q[y+j]));assert(Math.abs(length(original)-length(cache.pose))<1e-5,'IK must preserve 3D segment length');}
}
console.log(JSON.stringify({pass:true,frames:manifest.clips.driving.frames,minimum,contactMin,contactMax,maxHandDistance,contactVertices:buttIndices.length}));
// Exercise production draw upload, not just the anchor helper. Seated mesh must
// inherit chassis pitch/roll; ordinary infantry still uses its yaw-only basis.
const uniforms={},gl=new Proxy({uniform3fv:(k,v)=>uniforms[k]=Array.from(v),uniformMatrix3fv:(k,t,v)=>uniforms[k]=Array.from(v)}, {get:(o,k)=>o[k]??(()=>{})});
const renderer={gl,characterP:{origin:'origin',model:'model'},renderStats:{drawCalls:0,triangles:0}};
C.ready=true;C.meshes=[0,1,2].map(()=>({vao:null,count:3,triangles:1}));C.stats={draws:0,triangles:0,poses:0,lods:[0,0,0]};
const vehicle={type:'jeep',x:10,y:20,z:30,heading:.8,pitch:.25,roll:-.4},occupant={...actor,seatWorld:null,seatBasis:null,seatPose:null,animationOverride:'driving',_character:null};
const proxy=context.AFSeats.renderEntity(vehicle,occupant),frame=context.AFSeats.anchor(vehicle),camera={o:[10,20,20],m:[[1,0,0],[0,1,0],[0,0,1]]};
C.draw(renderer,proxy,4,camera,()=>{});
frame.basis.flat().forEach((v,i)=>assert(Math.abs(v-uniforms.model[i])<1e-7,'draw uploads full seat basis'));
const worldPelvis=context.local(uniforms.origin,frame.basis,Array.from(proxy._character.pose.slice(0,3)));
worldPelvis.forEach((v,i)=>assert(Math.abs(v-frame.position[i])<1e-6,'draw places actual pelvis at anchor'));
C.draw(renderer,{...occupant,x:10,y:20,z:30,heading:.8},4,camera,()=>{});
context.axes(.8,0,0).flat().forEach((v,i)=>assert(Math.abs(v-uniforms.model[i])<1e-7,'ordinary infantry yaw unchanged'));
console.log('PASS production character draw seat transforms and infantry isolation');
