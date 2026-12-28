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
const inverse = manifest.inverseBind.map((_, i) => new Float32Array(manifest.inverseBind.slice(i * 16, i * 16 + 16)))
const context = { console }; context.globalThis = context
vm.runInNewContext(await readFile(new URL('dist/vendor/gl-matrix-min.js', root), 'utf8'), context)
vm.runInNewContext(await readFile(new URL('dist/render.js', root), 'utf8'), context)
vm.runInNewContext(await readFile(new URL('dist/seats.js', root), 'utf8'), context)
const source = await readFile(new URL('dist/characters.js', root), 'utf8')
vm.runInNewContext(`${source}\n globalThis.__AFCharacters=AFCharacters`, context)
const C = context.__AFCharacters
C.stats={poses:0}; C.manifest = manifest; C.count = manifest.bones.length; C.frames = frames; C.sockets = sockets; C.inverse = inverse
const seat = context.AFSeats.anchor({ type: 'jeep', x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0 }, 'driver')
const actor = { alive: true, vehicle: {}, team: 0, weapon: 'rifle', x: 0, y: 0, z: 0, heading: 0, seatWorld: seat.position, characterBasis: seat.basis }

function skin(cache, vertices, origin, basis) {
  const { mat4, vec4 } = context.glMatrix, out=[]
  for (let i=0; i<vertices.length; i+=16) {
    const p=[vertices[i],vertices[i+1],vertices[i+2]], joints=[vertices[i+8],vertices[i+9],vertices[i+10],vertices[i+11]], weights=[vertices[i+12],vertices[i+13],vertices[i+14],vertices[i+15]], q=vec4.fromValues(p[0],p[1],p[2],1), sum=vec4.create()
    for(let k=0;k<4;k++){const m=cache.matrices.subarray(joints[k]*16,joints[k]*16+16), v=vec4.transformMat4(vec4.create(),q,m);vec4.scaleAndAdd(sum,sum,v,weights[k])}
    out.push([origin[0]+basis[0][0]*sum[0]+basis[1][0]*sum[1]+basis[2][0]*sum[2],origin[1]+basis[0][1]*sum[0]+basis[1][1]*sum[1]+basis[2][1]*sum[2],origin[2]+basis[0][2]*sum[0]+basis[1][2]*sum[1]+basis[2][2]*sum[2]])
  }
  return out
}
const raw = await f32('dist/infantry/near.vertices.bin'), cache = C.pose(actor, 0, 10)
const pelvis=[cache.pose[0],cache.pose[1],cache.pose[2]], origin=context.AFSeats.characterOrigin(seat,pelvis), points=skin(cache,raw,origin,seat.basis)
const minY=Math.min(...points.map(p=>p[1])), butt=points.filter(p=>p[1]>.85&&p[1]<1.1), buttY=butt.length?Math.min(...butt.map(p=>p[1])):NaN
assert(minY >= .742, `skinned boot/leg penetrates Jeep floor: ${minY}`)
assert(Number.isFinite(buttY) && Math.abs(buttY-.9784)<.08, `skinned butt misses cushion: ${buttY}`)
const hands=['hand_l','hand_r'].map(n=>manifest.bones.indexOf(n)), handPoints=hands.map(i=>[origin[0]+seat.basis[0][0]*cache.pose[i*7]+seat.basis[1][0]*cache.pose[i*7+1]+seat.basis[2][0]*cache.pose[i*7+2],origin[1]+seat.basis[0][1]*cache.pose[i*7]+seat.basis[1][1]*cache.pose[i*7+1]+seat.basis[2][1]*cache.pose[i*7+2],origin[2]+seat.basis[0][2]*cache.pose[i*7]+seat.basis[1][2]*cache.pose[i*7+1]+seat.basis[2][2]*cache.pose[i*7+2]])
const wheel=[-.435,1.38,.39]; assert(Math.min(...handPoints.map(p=>Math.hypot(p[0]-wheel[0],p[1]-wheel[1],p[2]-wheel[2])))<.3, 'driving hands miss steering wheel')
console.log(JSON.stringify({pass:true,minY,buttY,handPoints}))
