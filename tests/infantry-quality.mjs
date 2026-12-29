import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'

await import('../dist/infantry-handling.js')
vm.runInThisContext(`${await readFile('dist/weapons.js', 'utf8')}\nglobalThis.__AFWeapons = AFWeapons`)

const handling = globalThis.AFInfantryHandling
const weapons = globalThis.__AFWeapons
assert.equal(handling.version, 'infantry-feel-1')
assert.ok(weapons.rifle.recovery > weapons.lmg.recovery, 'rifle should recover faster than the support weapon')
assert.ok(weapons.pistol.recovery > weapons.rifle.recovery, 'sidearm should settle fastest')
assert.ok(weapons.lmg.sway > weapons.rifle.sway, 'support weapon should carry heavier locomotion sway')

const input = { mx: 20, my: 0, pad: { lookX: 0, lookY: 0 }, down: () => false, take: () => false }
function sample(kind, fired = false) {
  const game = { mode: 'play', time: 0, ads: 0, muzzle: fired ? .05 : 0, weapon: weapons[kind], player: { alive: true, grounded: true, crouch: false, speed: 5.2, walk: 3, weapon: kind } }
  const first = handling.frame(1 / 60, input, game)
  game.time += 1 / 60
  game.muzzle = 0
  const settled = handling.frame(1 / 60, input, game)
  return { first, settled }
}
const rifle = sample('rifle', true)
const lmg = sample('lmg', true)
const pistol = sample('pistol', true)
assert.equal(rifle.first.weapon, 'rifle')
assert.equal(lmg.first.weapon, 'lmg')
assert.equal(pistol.first.weapon, 'pistol')
assert.ok(lmg.first.sway[0] > rifle.first.sway[0], 'LMG sway scale must reach the first-person rig')
assert.ok(pistol.settled.recoilKick / pistol.first.recoilKick < rifle.settled.recoilKick / rifle.first.recoilKick, 'recoil recovery must be weapon-specific')
assert.ok(Number.isFinite(rifle.settled.landing) && rifle.settled.landing === 0)
console.log(JSON.stringify({ pass: true, weaponHandling: Object.fromEntries(Object.entries(weapons).map(([k, v]) => [k, { recovery: v.recovery, sway: v.sway }])) }))
