import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const axes = (heading, pitch = 0, roll = 0) => {
  const cy = Math.cos(heading), sy = Math.sin(heading)
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  const cr = Math.cos(roll), sr = Math.sin(roll)
  return [
    [cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr],
    [-cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr],
    [sy * cp, -sp, cy * cp]
  ]
}
const local = (origin, basis, point) => [
  origin[0] + basis[0][0] * point[0] + basis[2][0] * point[2] + basis[1][0] * point[1],
  origin[1] + basis[0][1] * point[0] + basis[2][1] * point[2] + basis[1][1] * point[1],
  origin[2] + basis[0][2] * point[0] + basis[2][2] * point[2] + basis[1][2] * point[1]
]
const context = { axes, local }
context.globalThis = context
vm.runInNewContext(await readFile(new URL('../dist/seats.js', import.meta.url), 'utf8'), context)

const jeep = { type: 'jeep', x: 10, y: 2, z: -4, heading: .7, pitch: .18, roll: -.11 }
const driver = context.AFSeats.anchor(jeep, 'driver')
const passenger = context.AFSeats.anchor(jeep, 'passenger')
assert.equal(driver.slot, 'driver')
assert.equal(passenger.slot, 'passenger')
assert.notDeepEqual(driver.position, passenger.position)
assert.notDeepEqual(driver.basis, axes(jeep.heading, 0, 0), 'seat basis must include vehicle attitude')
assert(Math.abs(driver.position[1] - jeep.y) > .7, 'seat anchor must be above vehicle root')
assert.equal(driver.heading, jeep.heading)
assert.deepEqual(context.AFSeats.definition(jeep, 'missing'), context.AFSeats.definition(jeep, 'driver'))
console.log(JSON.stringify({ pass: true, driver: driver.position, passenger: passenger.position, heading: driver.heading }))
