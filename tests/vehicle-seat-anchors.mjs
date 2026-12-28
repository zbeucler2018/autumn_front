import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { readFile as readBinary } from 'node:fs/promises'

const axes = (h, p = 0, r = 0) => {
  const sin = Math.sin, cos = Math.cos
  const R = [cos(h), 0, -sin(h)], U = [-sin(h) * sin(p), cos(p), -cos(h) * sin(p)]
  return [R.map((x, i) => x * cos(r) - U[i] * sin(r)), U.map((x, i) => x * cos(r) + R[i] * sin(r)), [sin(h) * cos(p), sin(p), cos(h) * cos(p)]]
}
const local = (origin, basis, point) => [
  origin[0] + basis[0][0] * point[0] + basis[2][0] * point[2] + basis[1][0] * point[1],
  origin[1] + basis[0][1] * point[0] + basis[2][1] * point[2] + basis[1][1] * point[1],
  origin[2] + basis[0][2] * point[0] + basis[2][2] * point[2] + basis[1][2] * point[1]
]
const context = { axes, local }
context.globalThis = context
vm.runInNewContext(await readFile(new URL('../dist/seats.js', import.meta.url), 'utf8'), context)
const manifest = JSON.parse(await readFile(new URL('../dist/infantry/soldier.json', import.meta.url), 'utf8'))
const animationBytes = await readBinary(new URL('../dist/infantry/animations.bin', import.meta.url))
const animation = new Float32Array(animationBytes.buffer, animationBytes.byteOffset, animationBytes.byteLength / 4)
const driving = manifest.clips.driving, stride = manifest.bones.length * 7
const feet = ['foot_l', 'foot_r'].map(name => manifest.bones.indexOf(name))
const hands = ['hand_l', 'hand_r'].map(name => manifest.bones.indexOf(name))
assert.deepEqual(manifest.bones.slice(0, 1), ['pelvis'])
for (let frame = 0; frame < driving.frames; frame++) {
  const base = driving.offset + frame * stride
  assert(Math.abs(animation[base + 1] - .587344) < .001, 'driving pelvis calibration changed')
  for (const bone of [...feet, ...hands]) for (let c = 0; c < 3; c++) assert(Number.isFinite(animation[base + bone * 7 + c]))
  for (const bone of feet) assert(animation[base + bone * 7 + 1] + .27 > .43, 'seat IK must lift each boot into the footwell')
}

const jeep = { type: 'jeep', x: 10, y: 2, z: -4, heading: .7, pitch: .18, roll: -.11 }
const driver = context.AFSeats.anchor(jeep, 'driver')
const passenger = context.AFSeats.anchor(jeep, 'passenger')
assert.equal(driver.slot, 'driver')
assert.equal(passenger.slot, 'passenger')
assert.notDeepEqual(driver.position, passenger.position)
assert.notDeepEqual(driver.basis, axes(jeep.heading, 0, 0), 'seat basis must include vehicle attitude')
assert(Math.abs(driver.position[1] - jeep.y) > .7, 'seat anchor must be above vehicle root')
assert.equal(driver.heading, jeep.heading)
const pelvis = [0, .587344, -.015]
const characterOrigin = context.AFSeats.characterOrigin(driver, pelvis)
const expectedOrigin = local(driver.position, driver.basis, pelvis.map(v => -v))
for (let i = 0; i < 3; i++) assert(Math.abs(characterOrigin[i] - expectedOrigin[i]) < 1e-9)
assert.deepEqual(context.AFSeats.definition(jeep, 'missing'), context.AFSeats.definition(jeep, 'driver'))
console.log(JSON.stringify({ pass: true, driver: driver.position, passenger: passenger.position, characterOrigin, heading: driver.heading }))
