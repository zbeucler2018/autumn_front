import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = '/home/service/repos/autumn-front/preservation/overnight/integration/dist/'
const context = { console }
context.globalThis = context
vm.runInNewContext(await readFile(`${source}vendor/gl-matrix-min.js`, 'utf8'), context)
vm.runInNewContext(await readFile(`${source}render.js`, 'utf8'), context)
vm.runInNewContext(await readFile(`${source}seats.js`, 'utf8'), context)
context.AFCharacters = { manifest: { clips: { enter: { duration: 1.29 }, exit: { duration: 1.04 } } } }
const { AFSeats, axes, local, glMatrix } = context
const vehicle = { type: 'jeep', x: 10, y: 2, z: -4, heading: .63, pitch: .18, roll: -.11, half: [1, .65, 2] }
const seat = AFSeats.anchor(vehicle, 'driver')
assert(seat)
const parent = axes(vehicle.heading, vehicle.pitch, vehicle.roll)
const expectedBasis = axes(0, 0, 0).map(a => local([0, 0, 0], parent, a))
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert(Math.abs(seat.basis[i][j] - expectedBasis[i][j]) < 1e-9, 'seat basis must compose local orientation with chassis')
const pelvis = [0, .587344, -.015], origin = AFSeats.characterOrigin(seat, pelvis)
assert.deepEqual(origin, local(seat.position, seat.basis, pelvis.map(v => -v)))

const player = { id: 'player', player: true, alive: true, x: 10.1, y: 2.01, z: -4.1, heading: .5 }
const npc = { id: 'npc', player: false, alive: true, x: 10.1, y: 2.01, z: -4.1, heading: .5 }
assert.deepEqual(AFSeats.renderEntity(vehicle, player).seatWorld, AFSeats.renderEntity(vehicle, npc).seatWorld, 'player/NPC anchors must match')
assert.equal(AFSeats.anchor({ ...vehicle, type: 'unknown' }, 'driver'), null)
assert.equal(AFSeats.transitionEntity({ actor: { alive: false }, anchor: vehicle, seatSlot: 'driver', transitionAt: 0, duration: 1, startPelvis: [0, 0, 0], startBasis: axes(0, 0, 0), startBlend: 0 }, .5), null)

const G = { characterTransitions: [], time: 0 }
AFSeats.beginEntry(vehicle, player, G)
assert.equal(G.characterTransitions.length, 1)
let tr = G.characterTransitions[0]
const midEntry = AFSeats.transitionEntity(tr, .4)
assert(midEntry && midEntry.seatWorld.some((v, i) => Math.abs(v - tr.startPelvis[i]) > 1e-5), 'entry should advance from its start pelvis')
G.time = .4; AFSeats.beginExit(vehicle, player, G)
assert.equal(G.characterTransitions.length, 1, 'rapid exit must replace entry transition')
tr = G.characterTransitions[0]
assert.equal(tr.transition, 'exit')
const midExit = AFSeats.transitionEntity(tr, .7)
assert(midExit && midExit.seatWorld.every(Number.isFinite))
G.time = .7; AFSeats.beginEntry(vehicle, player, G)
assert.equal(G.characterTransitions.length, 1, 'reentry must replace exit transition')
tr = G.characterTransitions[0]
assert.equal(tr.transition, 'enter')
const ended = AFSeats.transitionEntity(tr, tr.transitionAt + tr.duration + .01)
assert.deepEqual(ended.seatWorld, seat.position, 'completed entry must align to the anchor')
assert.equal(ended.seatBlend, 1)
console.log(JSON.stringify({ pass: true, seat: seat.position, entryBlend: midEntry.seatBlend, exitBlend: midExit.seatBlend, final: ended.seatWorld }))
