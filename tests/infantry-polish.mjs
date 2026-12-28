import assert from 'node:assert/strict'

await import('../dist/infantry-handling.js')
const handling = globalThis.AFInfantryHandling
const input = { mx: 0, my: 0, pad: { lookX: 0, lookY: 0 }, down: () => false, take: () => false }
const game = { mode: 'play', time: 0, ads: 0, muzzle: 0, weapon: { recoil: .7 }, player: { alive: true, grounded: true, crouch: false, speed: 0, walk: 0, x: 0, y: 1, z: 0 } }

const idle = handling.frame(1 / 60, input, game)
assert.equal(idle.momentum, 0)
game.time += 1 / 60
game.player.speed = 6.4
const accelerating = handling.frame(1 / 60, input, game)
assert(accelerating.momentum > 0 && accelerating.momentum < 1, 'movement presentation should ease into sprint speed')
assert(accelerating.acceleration > 0, 'movement presentation should expose positive acceleration')

for (let i = 0; i < 30; i++) {
  game.time += 1 / 60
  handling.frame(1 / 60, input, game)
}
const settled = game.afInfantry
assert(settled.momentum > .98, 'movement presentation should settle at full momentum')
game.player.speed = 0
game.time += 1 / 60
const braking = handling.frame(1 / 60, input, game)
assert(braking.acceleration < 0, 'stopping should produce negative acceleration')
assert(braking.momentum < settled.momentum, 'stopping should decay momentum')

handling.reset(game.player)
assert.equal(game.player._afFeel, undefined)
console.log(JSON.stringify({ pass: true, accelerating: accelerating.momentum, settled: settled.momentum, braking: braking.momentum }))
