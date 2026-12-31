import { mkdir, writeFile } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')

const base = process.env.INPUT_TEST_URL ?? 'http://127.0.0.1:8792/?map=amberFront&bot=0&autostart&noenemies'
const out = 'artifacts/webgl/ravok-input-support'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 1100, height: 700 }, recordVideo: { dir: out, size: { width: 1100, height: 700 } } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
await page.addInitScript(() => {
  globalThis.testPad = {
    connected: true,
    id: 'Simulated Xbox-style controller',
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  }
  navigator.getGamepads = () => globalThis.testPad.connected ? [globalThis.testPad] : []
})
await page.goto(base)
await page.waitForFunction(() => globalThis.__game && (document.querySelector('#loading')?.style.display === 'none' || document.querySelector('#loading')?.classList.contains('fade-out')), { timeout: 90000 })
await page.waitForTimeout(1200)

const checks = []
const check = async (name, pass, details = {}) => {
  checks.push({ name, pass, ...details })
  if (!pass) throw new Error(`${name}: ${JSON.stringify(details)}`)
}
const state = () => page.evaluate(() => ({
  connected: __game.input.controllerConnected,
  standard: __game.input.controllerStandardMapping,
  lmb: __game.input.lmb,
  ads: __game.input.adsToggle,
  yaw: __game.cam.yaw,
  position: { x: __game.player.position.x, z: __game.player.position.z },
}))

try {
  await check('standard controller detected', (await state()).connected && (await state()).standard)
  const beforeMove = await state()
  await page.evaluate(() => { testPad.axes[1] = -1 })
  await page.waitForTimeout(900)
  await page.evaluate(() => { testPad.axes[1] = 0 })
  const afterMove = await state()
  await check('analog movement', Math.hypot(afterMove.position.x - beforeMove.position.x, afterMove.position.z - beforeMove.position.z) > 1)

  await page.evaluate(() => { testPad.buttons[6].pressed = true; testPad.buttons[6].value = 1 })
  await page.waitForTimeout(100)
  await page.evaluate(() => { testPad.buttons[6].pressed = false; testPad.buttons[6].value = 0 })
  await check('toggle ADS stays on after LT release', (await state()).ads)

  await page.evaluate(() => { testPad.buttons[7].pressed = true; testPad.buttons[7].value = 1 })
  await page.waitForTimeout(200)
  await check('fire remains active while ADS is toggled', (await state()).lmb && (await state()).ads)
  await page.evaluate(() => { testPad.buttons[7].pressed = false; testPad.buttons[7].value = 0 })

  const beforeLook = (await state()).yaw
  await page.evaluate(() => { testPad.axes[2] = 0.65 })
  await page.waitForTimeout(500)
  await page.evaluate(() => { testPad.axes[2] = 0 })
  const afterLook = (await state()).yaw
  await check('frame-rate-independent analog look input', Math.abs(afterLook - beforeLook) > 0.1)

  await page.evaluate(() => { testPad.connected = false })
  await page.waitForTimeout(150)
  const disconnected = await state()
  await check('controller disconnect releases fire', !disconnected.connected && !disconnected.lmb)
  await page.mouse.click(550, 350, { button: 'right' })
  await page.mouse.down({ button: 'left' })
  await page.waitForTimeout(100)
  await check('trackpad toggle ADS and fire are independent', (await state()).ads && (await state()).lmb)
  await page.mouse.up({ button: 'left' })

  await page.evaluate(() => {
    localStorage.setItem('fppandtpp:settings', JSON.stringify({ adsMode: 'hold', inputPreset: 'gamepad' }))
    testPad.connected = true
    testPad.buttons.forEach((button) => { button.pressed = false; button.value = 0 })
  })
  await page.reload()
  await page.bringToFront()
  await page.waitForFunction(() => globalThis.__game && (document.querySelector('#loading')?.style.display === 'none' || document.querySelector('#loading')?.classList.contains('fade-out')), { timeout: 90000 })
  await page.waitForTimeout(800)
  await page.evaluate(() => { testPad.buttons[6].pressed = true; testPad.buttons[6].value = 1; testPad.buttons[7].pressed = true; testPad.buttons[7].value = 1 })
  await page.waitForTimeout(500)
  const holdState = await page.evaluate(() => ({ ads: __game.input.rmb || __game.cam.ads, fire: __game.input.lmb, connected: __game.input.controllerConnected, toggle: __game.input.adsToggle }))
  await check('hold ADS and fire are simultaneous', holdState.ads && holdState.fire, holdState)
  await page.evaluate(() => { testPad.buttons[6].pressed = false; testPad.buttons[6].value = 0 })
  await page.waitForTimeout(300)
  await check('hold ADS releases without stopping fire', !(await page.evaluate(() => __game.input.rmb)) && (await page.evaluate(() => __game.input.lmb)))
  await page.screenshot({ path: `${out}/input-proof.png` })
} finally {
  const video = page.video()
  await context.close()
  if (video) await video.path()
  await browser.close()
}

await writeFile(`${out}/results.json`, JSON.stringify({ base, simulatedController: true, checks, errors }, null, 2))
console.log(JSON.stringify({ checks, errors }))
if (errors.length) process.exitCode = 1
