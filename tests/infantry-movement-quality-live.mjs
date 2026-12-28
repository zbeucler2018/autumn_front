import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const url = process.env.AF_URL || 'http://127.0.0.1:8791'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
try {
  await mkdir('artifacts/gameplay-quality/infantry', { recursive: true })
  await page.goto(url)
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 })
  await page.evaluate(() => {
    AFGame.gameMode = 'sandbox'; setupMatch(1); AFGame.mode = 'paused'
    globalThis.qaMovementQuality = {
      reset() {
        const p = AFGame.player
        AFInput.clear(); AFInput.pad.x = AFInput.pad.y = AFInput.pad.lookX = AFInput.pad.lookY = 0
        Object.assign(p, { x: 0, y: ground(0, 0) + .935, z: 0, vx: 0, vz: 0, vy: 0, grounded: true, speed: 0, walk: 0, heading: 0, pitch: 0, crouch: false, alive: true, spawnProtection: Infinity })
        delete p.jumpedAt; p._afMove = null
        AFPhysics.setCrouch(p.id, false); AFPhysics.setPosition(p.id, [p.x, p.y, p.z]); AFPhysics.step()
      },
      tick(count = 1) {
        for (let i = 0; i < count; i++) {
          AFGame.time += 1 / 60; AFInfantryHandling.frame(1 / 60, AFInput, AFGame)
          updatePlayer(1 / 60); AFPhysics.step(1 / 60)
        }
      }
    }
  })
  const result = await page.evaluate(() => {
    const q = qaMovementQuality, p = AFGame.player
    const out = {}
    q.reset(); AFInput.pad.y = 1; AFInput.keys.PadSprint = true; q.tick(90)
    out.forwardSprint = { speed: Math.hypot(p.vx, p.vz), distance: Math.hypot(p.x, p.z) }
    q.reset(); AFInput.pad.y = -1; AFInput.keys.PadSprint = true; q.tick(90)
    out.backwardSprint = { speed: Math.hypot(p.vx, p.vz), distance: Math.hypot(p.x, p.z) }
    q.reset(); q.tick(1); const start = p.y; p.y += .4; p.grounded = false; AFPhysics.setPosition(p.id, [p.x, p.y, p.z]); AFInput.pressed.add('Space'); q.tick(1)
    out.coyote = { jumped: p.jumpedAt != null, rise: p.y - start, coyote: p._afMove?.coyote }
    q.reset(); q.tick(1); p.y += 2; p.grounded = false; AFPhysics.setPosition(p.id, [p.x, p.y, p.z]); q.tick(12); AFInput.pressed.add('Space'); q.tick(1)
    out.expired = { jumped: p.jumpedAt != null, coyote: p._afMove?.coyote }
    q.reset(); AFInput.pressed.add('Space'); q.tick(1); const firstJump = p.jumpedAt; AFInput.pressed.add('Space'); q.tick(1)
    out.doubleJump = { firstJump, jumpedAt: p.jumpedAt, vy: p.vy }
    q.reset(); AFInput.pressed.add('Space'); q.tick(1); const bufferedFirst = p.jumpedAt
    let buffered = false, press = null
    for (let i = 0; i < 90; i++) {
      const clearance = p.y - ground(p.x, p.z) - .935
      if (!press && !p.grounded && p.vy < -1 && clearance > 0 && clearance < .3) {
        press = { time: AFGame.time, clearance, grounded: p.grounded }
        AFInput.pressed.add('Space')
      }
      q.tick(1)
      if (p.jumpedAt != null && p.jumpedAt > bufferedFirst) { buffered = true; break }
    }
    out.bufferedLanding = { buffered, press, firstJump: bufferedFirst, jumpedAt: p.jumpedAt }
    p._afMove = { coyote: .1, jumpBuffer: .14, landingImpulse: .9, vehicle: true, alive: true }; p.vehicle = false; p.grounded = true; q.tick(1)
    out.vehicleTransitionReset = { coyote: p._afMove.coyote, jumpBuffer: p._afMove.jumpBuffer, landingImpulse: p._afMove.landingImpulse }
    p._afMove.jumpBuffer = .14; p.alive = false; spawnSoldier(p); out.respawnReset = { jumpBuffer: p._afMove?.jumpBuffer ?? 0, alive: p.alive }
    return out
  })
  assert(result.forwardSprint.speed > 6.8, 'forward sprint should reach its authored speed')
  assert(result.backwardSprint.speed < 4.7, 'backward sprint must not retain forward sprint speed')
  assert(result.coyote.jumped && result.coyote.rise > 0, 'edge jump must be accepted during coyote time')
  assert(!result.expired.jumped, 'jump after coyote expiry must be rejected')
  assert.equal(result.doubleJump.firstJump, result.doubleJump.jumpedAt, 'airborne jump must not reset jump origin')
  assert(result.bufferedLanding.buffered && result.bufferedLanding.press?.grounded === false, 'one airborne press before landing must trigger on contact')
  assert(result.bufferedLanding.jumpedAt - result.bufferedLanding.press.time < .15, 'buffer must fire within the authored window')
  assert.equal(result.vehicleTransitionReset.jumpBuffer, 0, 'vehicle transition must clear stale jump input')
  assert.equal(result.respawnReset.jumpBuffer, 0, 'respawn must clear stale jump input')
  assert.deepEqual(errors, [])
  // Curated evidence is captured from the live WebGL page after the production
  // assertions above; this is not a synthetic render or a concept mockup.
  await page.evaluate(() => { deploy(); AFInput.pad.y = 1; AFInput.keys.PadSprint = true })
  await page.waitForTimeout(650)
  await page.screenshot({ path: 'artifacts/gameplay-quality/infantry/sprint-live.png' })
  await page.evaluate(() => { AFInput.pad.y = 0; AFInput.keys.PadSprint = false; AFInput.pressed.add('Space') })
  await page.waitForTimeout(250)
  await page.screenshot({ path: 'artifacts/gameplay-quality/infantry/landing-live.png' })
  console.log(JSON.stringify({ pass: true, method: 'Production updatePlayer + Rapier character controller at 60 Hz', result, errors }))
} finally { await browser.close() }
