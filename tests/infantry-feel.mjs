import assert from 'node:assert/strict'

await import('../dist/infantry-handling.js')
await import('../dist/infantry-course.js')
const handling = globalThis.AFInfantryHandling
const course = globalThis.AFInfantryCourse
assert.equal(handling.version, 'infantry-feel-1')

const input = { mx: 18, my: -9, aim: false, padAim: false, down: key => key === 'ShiftLeft' }
const game = { mode: 'play', time: 0, ads: 0, muzzle: 0, weapon: { recoil: .7 }, player: { alive: true, grounded: true, crouch: false, speed: 6, walk: 1, reload: 0, x: 0, y: 1, z: 0 } }
const first = handling.frame(1 / 60, input, game)
assert.equal(first.locomotion, 'sprint')
assert.ok(first.sway[0] > 0)
game.time = 1 / 60; game.muzzle = .05
const fired = handling.frame(1 / 60, input, game)
assert.ok(fired.recoilKick > 0, 'shot creates a filtered recoil impulse')
game.player.crouch = true; game.player.speed = 0; game.time += .1
const crouched = handling.frame(.1, input, game)
assert.equal(crouched.locomotion, 'crouchIdle')
assert.ok(crouched.transition < 1, 'stance transition is blended')

const courseGame = { mode: 'play', time: 0, player: { alive: true, x: 0, y: 1, z: 0, speed: 1, crouch: false } }
assert.equal(course.start(courseGame), true)
for (const task of course.route) {
  courseGame.time += 1
  courseGame.player.x = task.x
  courseGame.player.z = task.z
  courseGame.player.speed = 1
  courseGame.player.y = task.requirement === 'stairs' ? 1 : 0
  handling.frame(1 / 60, { ...input, aim: task.requirement === 'aim' }, courseGame)
}
assert.equal(course.complete, true)
assert.equal(course.teleports, 0)
console.log(JSON.stringify({ pass: true, recoil: fired.recoilKick, course: course.status(courseGame) }))
