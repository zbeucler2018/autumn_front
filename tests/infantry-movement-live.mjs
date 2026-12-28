import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.AF_URL || 'http://127.0.0.1:8792'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
try {
  await page.goto(url)
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 })
  await page.evaluate(() => { setupMatch(1); AFGame.mode = 'play'; AFGame.player.heading = 0; AFGame.player.pitch = 0; AFInput.clear(); AFInput.controller = true })
  const speeds = []
  for (const amount of [0, .25, .5, 1]) {
    speeds.push(await page.evaluate(amount => {
      const p = AFGame.player
      AFPhysics.setPosition(p.id, [0, ground(0, 0) + .935, 0]); Object.assign(p, { x: 0, y: ground(0, 0) + .935, z: 0, vx: 0, vz: 0, vy: 0, grounded: true, speed: 0 })
      AFInput.pad.x = 0; AFInput.pad.y = amount; AFInput.touch.x = AFInput.touch.y = 0
      for (let i = 0; i < 90; i++) { AFGame.time += 1 / 60; updatePlayer(1 / 60); AFPhysics.step(1 / 60) }
      return { amount, speed: Math.hypot(p.vx, p.vz), distance: Math.hypot(p.x, p.z) }
    }, amount))
  }
  assert(Math.abs(speeds[0].speed) < .01)
  assert(speeds[1].speed > 1 && speeds[1].speed < speeds[2].speed)
  assert(speeds[2].speed < speeds[3].speed && speeds[3].speed <= 4.6)
  const wall = await page.evaluate(() => {
    const p = AFGame.player
    AFPhysics.createStaticBox('qa-wall', [2, ground(2, 0) + 1.5, 0], [.2, 1.5, 2], 0, { type: 'wall' })
    AFPhysics.setPosition(p.id, [0, ground(0, 0) + .935, 0]); Object.assign(p, { x: 0, y: ground(0, 0) + .935, z: 0, vx: 0, vz: 0, vy: 0, grounded: true, speed: 0 })
    AFInput.pad.x = 1; AFInput.pad.y = 0
    for (let i = 0; i < 120; i++) { AFGame.time += 1 / 60; updatePlayer(1 / 60); AFPhysics.step(1 / 60) }
    const blockedSpeed = Math.hypot(p.vx, p.vz)
    AFInput.pad.x = 0
    for (let i = 0; i < 30; i++) { AFGame.time += 1 / 60; updatePlayer(1 / 60); AFPhysics.step(1 / 60) }
    return { blockedSpeed, stoppedSpeed: Math.hypot(p.vx, p.vz), position: [p.x, p.y, p.z] }
  })
  assert(wall.position[0] < 2.5, 'character should remain on the near side of the wall')
  assert(wall.stoppedSpeed < .2)
  console.log(JSON.stringify({ pass: true, speeds, wall }))
} finally { await browser.close() }
