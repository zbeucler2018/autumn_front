// Controlled input-state fixtures exercise production updatePlayer and Rapier.
// Physical stepping stays at the production 60 Hz; this is not a device/FPS test.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

// Render-rate transients use only the presentation adapter: they do not claim
// that changing Rapier's physical timestep yields identical contact behavior.
await import('../dist/infantry-handling.js')
const presentationRates = [30, 60, 120].map(hz => {
  const dt = 1 / hz, game = { mode: 'paused', time: 0, ads: 0, muzzle: 0, player: { alive: true, grounded: true, speed: 6.4 } }
  const input = { pad: {}, down: () => false, take: () => false }
  for (let i = 0; i < hz / 5; i++) { game.time += dt; AFInfantryHandling.frame(dt, input, game) }
  const accelerating = game.afInfantry.momentum
  game.player.speed = 0
  for (let i = 0; i < hz / 5; i++) { game.time += dt; AFInfantryHandling.frame(dt, input, game) }
  return { hz, accelerating, braking: game.afInfantry.momentum }
})
for (const key of ['accelerating', 'braking']) assert(Math.max(...presentationRates.map(r => r[key])) - Math.min(...presentationRates.map(r => r[key])) < 1e-6)

const url = process.env.AF_URL || 'http://127.0.0.1:8792'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
try {
  await page.goto(url)
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 })
  await page.evaluate(() => {
    AFGame.gameMode = 'sandbox'; setupMatch(1); AFGame.mode = 'paused'
    // Prevent the RAF from advancing gameplay between fixtures. Each tick below
    // uses the same handling -> updatePlayer -> physics -> camera order as play.
    globalThis.qaInfantry = {
      reset() {
        AFInput.clear(); AFInput.pad.x = AFInput.pad.y = AFInput.pad.lookX = AFInput.pad.lookY = 0
        const p = AFGame.player, y = ground(0, 0) + .935
        Object.assign(p, { x: 0, y, z: 0, vx: 0, vz: 0, vy: 0, grounded: true, speed: 0, walk: 0, heading: 0, pitch: 0, crouch: false, spawnProtection: Infinity })
        AFGame.ads = 0; AFPhysics.setCrouch(p.id, false); AFPhysics.setPosition(p.id, [0, y, 0]); AFPhysics.step()
      },
      step(count, render = false) {
        for (let i = 0; i < count; i++) {
          AFGame.time += 1 / 60
          AFInfantryHandling.frame(1 / 60, AFInput, AFGame)
          updatePlayer(1 / 60); AFPhysics.step(1 / 60)
          if (render) { syncFlightState(); cameraStep(1 / 60); renderer.drawWeapon(AFGame, cam) }
        }
      }
    }
  })
  const speeds = []
  for (const amount of [0, .25, .5, 1]) speeds.push(await page.evaluate(amount => {
    qaInfantry.reset(); AFInput.pad.y = amount; qaInfantry.step(90)
    const p = AFGame.player
    return { amount, speed: Math.hypot(p.vx, p.vz), actualSpeed: p.speed, distance: Math.hypot(p.x, p.z) }
  }, amount))
  assert(speeds[0].speed < .01)
  assert(Math.abs(speeds[3].speed - 4.5) < .02)
  assert(Math.abs(speeds[1].speed / speeds[3].speed - .25) < .01, 'quarter input must not be squared')
  assert(Math.abs(speeds[2].speed / speeds[3].speed - .5) < .01, 'half input must remain linear')
  for (const s of speeds) assert(Math.abs(s.actualSpeed - s.speed) < .12, 'intent speed must correspond to physical travel')
  const otherInputs = await page.evaluate(() => {
    const rows = []
    for (const [kind, x, y] of [['pad', .5, .5], ['pad', 1, 1], ['touch', 0, .5], ['touch', .5, .5]]) {
      qaInfantry.reset(); AFInput[kind].x = x; AFInput[kind].y = y; qaInfantry.step(90)
      const p = AFGame.player; rows.push({ kind, x, y, speed: Math.hypot(p.vx, p.vz), actualSpeed: p.speed })
    }
    return rows
  })
  for (const row of otherInputs) {
    const expected = Math.min(1, Math.hypot(row.x, row.y)) * 4.5
    assert(Math.abs(row.speed - expected) < .03, 'diagonal normalization and touch must preserve analog magnitude')
    assert(Math.abs(row.actualSpeed - expected) < .15)
  }
  const wall = await page.evaluate(() => {
    qaInfantry.reset()
    AFPhysics.createStaticBox('qa-wall', [2, ground(2, 0) + 1.5, 0], [.2, 1.5, 2], 0, { type: 'wall' })
    AFInput.pad.x = 1; qaInfantry.step(120)
    const p = AFGame.player, blockedSpeed = Math.hypot(p.vx, p.vz), blockedX = p.x, walk = p.walk
    qaInfantry.step(15); const blockedWalk = p.walk - walk
    AFInput.pad.x = 0; qaInfantry.step(30)
    const result = { blockedSpeed, blockedX, blockedWalk, stoppedSpeed: Math.hypot(p.vx, p.vz), position: [p.x, p.y, p.z] }
    AFPhysics.remove('qa-wall'); return result
  })
  assert(wall.blockedSpeed < .1, 'wall contact must clear stored velocity while input is still held')
  assert(wall.blockedX < 1.46 && wall.position[0] < 1.46, 'capsule center must stay before near face minus radius')
  assert(wall.blockedWalk < .1, 'blocked movement must not accumulate a walking animation')
  assert(wall.stoppedSpeed < .1)
  const jumpWall = await page.evaluate(() => {
    qaInfantry.reset()
    AFPhysics.createStaticBox('qa-jump-wall', [2, ground(2, 0) + 1.5, 0], [.2, 1.5, 2], 0, { type: 'wall' })
    AFInput.pad.x = 1; qaInfantry.step(18)
    const beforeJump = { x: AFGame.player.x, y: AFGame.player.y, grounded: AFGame.player.grounded }
    AFInput.pad.x = 1; AFInput.pressed.add('Space'); qaInfantry.step(1)
    qaInfantry.step(30)
    const airborne = { x: AFGame.player.x, y: AFGame.player.y, grounded: AFGame.player.grounded, speed: Math.hypot(AFGame.player.vx, AFGame.player.vz) }
    AFInput.pad.x = 0; qaInfantry.step(30)
    const result = { beforeJump, airborne, finalX: AFGame.player.x, finalGrounded: AFGame.player.grounded, finalSpeed: Math.hypot(AFGame.player.vx, AFGame.player.vz) }
    AFPhysics.remove('qa-jump-wall'); return result
  })
  assert(jumpWall.beforeJump.x > 1 && jumpWall.beforeJump.x < 1.46 && jumpWall.beforeJump.grounded)
  assert(!jumpWall.airborne.grounded && jumpWall.airborne.y > jumpWall.beforeJump.y + .4, 'jump input must actually produce airborne wall contact')
  assert(jumpWall.finalGrounded, 'post-landing velocity check must run after contact')
  assert(jumpWall.airborne.x < 1.46, 'jumping into a wall must remain collision bounded')
  assert(jumpWall.finalSpeed < .1, 'wall feedback must resume after landing')
  const lifecycle = await page.evaluate(() => {
    const G = AFGame, p = G.player
    qaInfantry.reset(); AFInput.pad.y = 1; AFInput.keys.ShiftLeft = true; qaInfantry.step(90, true)
    const sprint = { speed: p.speed, momentum: G.afInfantry.momentum, pose: renderer._afViewState.sprint }
    AFInput.pad.y = 0; AFInput.keys.ShiftLeft = false; AFInput.aim = true; qaInfantry.step(36, true)
    const ads = { aim: G.ads, speed: p.speed, momentum: G.afInfantry.momentum, pose: renderer._afViewState.sprint, muzzleFinite: G.weaponMuzzleScreen.every(Number.isFinite) }
    AFInput.aim = false; AFInput.pad.y = 1; AFInput.keys.ShiftLeft = true; qaInfantry.step(60, true)
    p.spawnProtection = 0; damageEntity(p, 1000, null)
    AFInfantryHandling.frame(1 / 60, AFInput, G)
    const dead = !p.alive
    AFInput.clear(); AFInput.pad.y = 0
    spawnSoldier(p, 'hq')
    const spawn = { alive: p.alive, vx: p.vx, vz: p.vz, speed: p.speed }
    qaInfantry.step(1, true)
    const respawnFirst = { momentum: G.afInfantry.momentum, pose: renderer._afViewState.sprint }
    qaInfantry.step(36, true)
    const respawnSettled = { momentum: G.afInfantry.momentum, pose: renderer._afViewState.sprint }
    qaInfantry.reset(); AFInput.pad.y = 1; AFInput.keys.ShiftLeft = true; qaInfantry.step(90, true)
    const preVehiclePose = renderer._afViewState.sprint
    const v = G.vehicles.find(v => v.type === 'jeep' && v.team === p.team)
    AFDebug.teleport(v.x + 3, v.z); const entered = enterVehicle(v)
    const pos = [p.x, p.y, p.z]; AFInput.pad.y = 1; qaInfantry.step(30)
    const seat = { entered, sameVehicle: G.vehicle === v && p.vehicle === v, displacement: Math.hypot(p.x - pos[0], p.y - pos[1], p.z - pos[2]) }
    AFInput.pad.y = 0; exitVehicle()
    const exit = { onFoot: !G.vehicle && !p.vehicle, vx: p.vx, vz: p.vz, alive: p.alive }
    const start = [p.x, p.z]; qaInfantry.step(1, true)
    const exitFirstPose = renderer._afViewState.sprint
    qaInfantry.step(29, true)
    const idleExitTravel = Math.hypot(p.x - start[0], p.z - start[1])
    AFInput.pad.y = 1; qaInfantry.step(45)
    const resumedTravel = Math.hypot(p.x - start[0], p.z - start[1])
    return { sprint, ads, dead, spawn, respawnFirst, respawnSettled, seat, exit, preVehiclePose, exitFirstPose, idleExitTravel, resumedTravel }
  })
  assert(lifecycle.sprint.speed > 6.5 && lifecycle.sprint.pose > .8)
  assert(lifecycle.ads.aim > .99 && lifecycle.ads.speed < .1 && lifecycle.ads.pose < .03 && lifecycle.ads.muzzleFinite, 'ADS must settle after sprint')
  assert(lifecycle.dead && lifecycle.spawn.alive && lifecycle.spawn.vx === 0 && lifecycle.spawn.vz === 0 && lifecycle.spawn.speed === 0)
  assert(lifecycle.respawnFirst.momentum < .02 && lifecycle.respawnFirst.pose < .001, 'first respawn frame must discard the previous life sprint pose')
  assert(lifecycle.respawnSettled.pose < .03)
  assert(lifecycle.seat.entered && lifecycle.seat.sameVehicle && lifecycle.seat.displacement < .001, 'infantry input must not move the seated actor')
  assert(lifecycle.preVehiclePose > .8 && lifecycle.exitFirstPose < .001, 'first exit frame must discard the previous seat sprint pose even when vehicle draws were skipped')
  assert(lifecycle.exit.onFoot && lifecycle.exit.alive && lifecycle.exit.vx === 0 && lifecycle.exit.vz === 0)
  assert(lifecycle.idleExitTravel < .25 && lifecycle.resumedTravel > 1, 'exit must clear momentum and restore on-foot movement')
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ pass: true, method: 'Production 60Hz updatePlayer/Rapier with explicit positioned input-state fixtures; real damage/spawnSoldier/enterVehicle/exitVehicle and rendered viewmodel states. Not hardware input, visual acceptance, or FPS evidence.', presentationRates, speeds, otherInputs, wall, jumpWall, lifecycle, errors }))
} finally { await browser.close() }
