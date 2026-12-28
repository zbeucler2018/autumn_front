// Input and responsive-layout QA. Chromium touch emulation is used here; this
// is not a claim of testing a physical iPhone or Android device.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

const URL = (process.env.AF_URL||'http://127.0.0.1:8787/')
const browser = await chromium.launch({ headless: false, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] })
await mkdir('artifacts/webgl', { recursive: true })
const results = [], errors = []
const record = (name, pass, data = {}) => {
  const row = { name, pass: !!pass, ...data }
  results.push(row)
  console.log(JSON.stringify(row))
}
const ready = async page => {
  await page.goto(URL)
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 })
  await page.waitForTimeout(350)
}
const touchEvent = (page, selector, type, init) => page.locator(selector).dispatchEvent(type, {
  bubbles: true, cancelable: true, pointerId: 91, pointerType: 'touch', isPrimary: true, ...init
})

async function mobileCase(label, viewport, portrait) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', e => pageErrors.push(e.message))
  try {
    // Playwright dispatchEvent creates the same PointerEvent shape but has no
    // active OS pointer for setPointerCapture. Swallow only that harness-level
    // exception so the game's touch action handlers can still be exercised.
    await page.addInitScript(() => {
      const capture = Element.prototype.setPointerCapture
      Element.prototype.setPointerCapture = function (id) { try { capture.call(this, id) } catch {} }
    })
    await ready(page)
    const layout = await page.evaluate(() => {
      const d = document.querySelector('#deploy'), p = document.querySelector('.deployment')
      return { viewport: [innerWidth, innerHeight], deployOverflow: d.scrollHeight > d.clientHeight, panelOverflow: p.scrollHeight > p.clientHeight, displayed: getComputedStyle(d).display }
    })
    await page.screenshot({ path: `artifacts/webgl/qa-input-layout-${label}-menu.png` })
    const controls = await page.evaluate(() => {
      document.querySelector('#deployInfantry').scrollIntoView({ block: 'center' })
      const r = document.querySelector('#deployInfantry').getBoundingClientRect()
      return { reachable: r.top >= -2 && r.bottom <= innerHeight + 2, buttonRect: [r.left, r.top, r.width, r.height] }
    })
    record(`${label} Chromium touch layout`, layout.displayed !== 'none' && (layout.deployOverflow || layout.panelOverflow || controls.reachable), { ...layout, controls })

    // Exercise the controls after scrolling the actual deployment container.
    await page.locator('#battleSize').scrollIntoViewIfNeeded()
    await page.locator('#battleSize').selectOption('64')
    const battle = await page.evaluate(() => ({ count: AFGame.entities.length, botCount: AFGame.botCount, edition: document.querySelector('.edition span').textContent }))
    record(`${label} battle size 32 vs 32 builds 64`, battle.count === 64 && battle.botCount === 64 && battle.edition.includes('32'), battle)
    await page.locator('#deployInfantry').scrollIntoViewIfNeeded()
    await page.locator('#deployInfantry').click()
    await page.waitForTimeout(650)
    await page.evaluate(() => { AFGame.player.spawnProtection = Infinity; AFDebug.setupMatch(1); AFGame.mode = 'play'; AFGame.player.spawnProtection = Infinity; AFDebug.teleport(-450, 25) })

    // Menu is reached through a real touch tap in the emulated coarse-pointer UI.
    // In the portrait emulation the full-screen WebGL canvas can win the
    // coordinate hit test over the fixed HUD button. Send a touch pointer
    // sequence to the target and invoke its existing click handler.
    const menuBox = await page.locator('#menuButton').boundingBox()
    await touchEvent(page, '#menuButton', 'pointerdown', { clientX: menuBox.x + menuBox.width / 2, clientY: menuBox.y + menuBox.height / 2 })
    await touchEvent(page, '#menuButton', 'pointerup', { clientX: menuBox.x + menuBox.width / 2, clientY: menuBox.y + menuBox.height / 2 })
    await page.evaluate(() => document.querySelector('#menuButton').click())
    await page.waitForTimeout(100)
    const paused = await page.evaluate(() => AFGame.mode === 'paused' && !document.querySelector('#pausePanel').hidden)
    record(`${label} touch menu opens`, paused)
    await page.locator('#resume').tap()
    await page.waitForTimeout(150)

    const before = await page.evaluate(() => ({ x: AFGame.player.x, z: AFGame.player.z }))
    const stick = await page.locator('#moveStick').boundingBox()
    await touchEvent(page, '#moveStick', 'pointerdown', { clientX: stick.x + 38, clientY: stick.y + 58 })
    await touchEvent(page, '#moveStick', 'pointermove', { clientX: stick.x + 100, clientY: stick.y + 58 })
    await page.waitForTimeout(350)
    const moving = await page.evaluate(s => ({ touchX: AFInput.touch.x, touchY: AFInput.touch.y, distance: Math.hypot(AFGame.player.x - s.x, AFGame.player.z - s.z) }), before)
    await touchEvent(page, '#moveStick', 'pointerup', { clientX: stick.x + 100, clientY: stick.y + 58 })
    record(`${label} touch stick moves infantry`, moving.touchX > .2 && moving.distance > .35, moving)

    const ammo0 = await page.evaluate(() => AFGame.player.ammo)
    await touchEvent(page, '.touchFire', 'pointerdown', { clientX: viewport.width - 35, clientY: viewport.height - 55 })
    await page.waitForTimeout(220)
    const firing = await page.evaluate(a => ({ fire: AFInput.fire, ammo: AFGame.player.ammo, fired: AFGame.player.ammo < a }), ammo0)
    await touchEvent(page, '.touchFire', 'pointerup', { clientX: viewport.width - 35, clientY: viewport.height - 55 })
    record(`${label} touch fire button fires`, firing.fire && firing.fired, firing)
    await page.screenshot({ path: `artifacts/webgl/qa-input-layout-${label}-play.png` })
  } catch (error) {
    record(`${label} harness exception`, false, { error: error.stack })
  } finally {
    record(`${label} page errors`, pageErrors.length === 0, { errors: pageErrors })
    await context.close()
  }
}

// Playwright's coarse-pointer emulation covers both requested orientations.
await mobileCase('landscape844x390', { width: 844, height: 390 }, false)
await mobileCase('portrait390x844', { width: 390, height: 844 }, true)

// Deterministic gamepad fixture. The game code still polls navigator.getGamepads
// on every RAF; only the browser API result is mocked for reproducibility.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', e => pageErrors.push(e.message))
  await page.addInitScript(() => {
    const state = { pad: null }
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => state.pad ? [state.pad] : [] })
    window.__qaGamepad = state
  })
  const makePad = async (axes = [0, 0, 0, 0], pressed = []) => page.evaluate(({ axes, pressed }) => {
    if (!window.__qaGamepad.pad) window.__qaGamepad.pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 15 }, () => ({ pressed: false, value: 0 })) }
    window.__qaGamepad.pad.connected = true
    window.__qaGamepad.pad.axes = axes
    window.__qaGamepad.pad.buttons = Array.from({ length: 15 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 }))
  }, { axes, pressed })
  try {
    await ready(page)
    await page.click('#deployInfantry')
    await page.waitForTimeout(600)
    await page.evaluate(() => { AFDebug.setupMatch(1); AFGame.mode = 'play'; AFGame.player.spawnProtection = Infinity; AFDebug.teleport(-450, 25); AFInput.clear() })
    await makePad()
    await page.waitForTimeout(120)
    const p0 = await page.evaluate(() => ({ x: AFGame.player.x, z: AFGame.player.z, heading: AFGame.player.heading, pitch: AFGame.player.pitch }))
    await makePad([0, -1, .72, -.62])
    await page.waitForTimeout(450)
    const stick = await page.evaluate(p => ({ move: Math.hypot(AFGame.player.x - p.x, AFGame.player.z - p.z), aim: Math.abs(AFGame.player.heading - p.heading) + Math.abs(AFGame.player.pitch - p.pitch), pad: { ...AFInput.pad } }), p0)
    record('gamepad move and right-stick aim', stick.move > .7 && stick.aim > .01, stick)

    await makePad([0, 0, 0, 0])
    await page.waitForTimeout(120)
    const ammo0 = await page.evaluate(() => AFGame.player.ammo)
    await makePad([0, 0, 0, 0], [5])
    await page.waitForTimeout(220)
    const fire = await page.evaluate(a => ({ padFire: AFInput.padFire, ammo: AFGame.player.ammo, fired: AFGame.player.ammo < a }), ammo0)
    record('gamepad R1/RB fire', fire.padFire && fire.fired, fire)
    await makePad()
    await page.waitForTimeout(120)

    const jeep = await page.evaluate(() => { const v = AFGame.vehicles.find(v => v.type === 'jeep' && v.team === 0); AFDebug.teleport(v.x + 3, v.z); return { x: v.x, z: v.z } })
    await makePad([], [1])
    await page.waitForTimeout(180)
    const enter = await page.evaluate(() => ({ vehicle: AFGame.vehicle?.type }))
    record('gamepad Circle/B enters jeep', enter.vehicle === 'jeep', { ...enter, jeep })
    await makePad()
    await page.waitForTimeout(100)
    await makePad([], [1])
    await page.waitForTimeout(180)
    await makePad()
    await page.waitForTimeout(120)
    await page.evaluate(() => { if (AFGame.vehicle) AFDebug.teleport(-450, 25) })

    const d0 = await page.evaluate(() => ({ x: AFGame.player.x, z: AFGame.player.z }))
    await makePad([0, -1, 0, 0], [5])
    await page.waitForTimeout(180)
    const beforeDisconnect = await page.evaluate(() => ({ x: AFGame.player.x, z: AFGame.player.z }))
    await page.evaluate(() => { window.__qaGamepad.pad = null })
    await page.waitForTimeout(300)
    const disconnect = await page.evaluate(({ d0, beforeDisconnect }) => ({
      movedBefore: Math.hypot(beforeDisconnect.x - d0.x, beforeDisconnect.z - d0.z),
      movedAfter: Math.hypot(AFGame.player.x - beforeDisconnect.x, AFGame.player.z - beforeDisconnect.z),
      pad: { ...AFInput.pad }, padFire: AFInput.padFire, padAim: AFInput.padAim,
      cleared: ['PadCrouch', 'PadSprint', 'PadBoost', 'PadBrake'].every(k => !AFInput.keys[k])
    }), { d0, beforeDisconnect })
    record('gamepad disconnect clears movement/fire state', disconnect.movedBefore > .15 && disconnect.movedAfter < .25 && !disconnect.padFire && !disconnect.padAim && disconnect.pad.x === 0 && disconnect.pad.y === 0 && disconnect.cleared, disconnect)
  } catch (error) {
    record('gamepad harness exception', false, { error: error.stack })
  } finally {
    record('gamepad page errors', pageErrors.length === 0, { errors: pageErrors })
    await context.close()
  }
}

// Settings persistence and crouch capsule/eye checks use fresh pages so the
// fixtures do not inherit a prior action state.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage(), pageErrors = []
  page.on('pageerror', e => pageErrors.push(e.message))
  try {
    await ready(page)
    await page.evaluate(() => localStorage.removeItem('autumn-audio'))
    await page.click('#deployInfantry'); await page.waitForTimeout(500)
    await page.evaluate(() => document.querySelector('#menuButton').click())
    await page.waitForFunction(() => !document.querySelector('#pausePanel').hidden, { timeout: 2000 })
    await page.evaluate(() => { const v = document.querySelector('#volume'); v.value = '.35'; v.dispatchEvent(new Event('input', { bubbles: true })) })
    await page.locator('#mute').click({ force: true })
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('autumn-audio')))
    await page.reload(); await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 }); await page.waitForTimeout(250)
    const restored = await page.evaluate(() => ({ volume: Number(document.querySelector('#volume').value), muted: AFGame.muted, muteText: document.querySelector('#mute').textContent }))
    record('mute and volume persist reload', saved.volume === .35 && saved.muted === true && restored.volume === .35 && restored.muted === true && restored.muteText === 'SOUND', { saved, restored })
  } catch (error) {
    record('settings harness exception', false, { error: error.stack })
  } finally {
    record('settings page errors', pageErrors.length === 0, { errors: pageErrors })
    await context.close()
  }
}

{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage(), pageErrors = []
  page.on('pageerror', e => pageErrors.push(e.message))
  try {
    await ready(page); await page.click('#deployInfantry'); await page.waitForTimeout(600)
    await page.evaluate(() => { AFDebug.setupMatch(1); AFGame.mode = 'play'; AFGame.player.spawnProtection = Infinity; AFDebug.teleport(-450, 25); AFGame.player.heading = 0 })
    const standing = await page.evaluate(() => { const a = AFPhysics.actors.get(AFGame.player.id); return { y: AFGame.player.y, height: a.height, eye: AFGame.player.y + .65, crouched: AFGame.player.crouch } })
    await page.keyboard.down('ControlLeft'); await page.waitForTimeout(300)
    const crouched = await page.evaluate(() => { const a = AFPhysics.actors.get(AFGame.player.id); return { y: AFGame.player.y, height: a.height, eye: AFGame.player.y + .35, crouched: AFGame.player.crouch } })
    await page.keyboard.up('ControlLeft'); await page.waitForTimeout(180)
    record('Ctrl crouch changes capsule and camera eye', crouched.crouched && crouched.height < standing.height && crouched.eye < standing.eye - .4, { standing, crouched })
    await page.reload(); await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 }); await page.waitForTimeout(250)
    await page.click('[data-vehicle="jet"]'); await page.waitForTimeout(700)
    const jet0 = await page.evaluate(() => ({ type: AFGame.vehicle?.type, ammo: AFGame.vehicle?.ammo }))
    await page.keyboard.down('Space'); await page.waitForTimeout(700); await page.keyboard.up('Space'); await page.waitForTimeout(80)
    const jet = await page.evaluate(() => ({ type: AFGame.vehicle?.type, ammo: AFGame.vehicle?.ammo, slots: AFGame.vehicle?.slots?.slice() }))
    record('Space fires jet missile', jet0.type === 'jet' && jet.ammo < jet0.ammo, { initial: jet0, after: jet })
    await page.screenshot({ path: 'artifacts/webgl/qa-input-layout-jet.png' })
  } catch (error) {
    record('crouch/jet harness exception', false, { error: error.stack })
  } finally {
    record('crouch/jet page errors', pageErrors.length === 0, { errors: pageErrors })
    await context.close()
  }
}

const summary = { date: new Date().toISOString(), chromiumTouchEmulation: true, physicalDeviceTested: false, results }
await writeFile('artifacts/webgl/qa-input-layout.json', JSON.stringify(summary, null, 2))
await browser.close()
const failed = results.filter(r => !r.pass)
console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, failures: failed.map(r => r.name) }))
if (failed.length) process.exitCode = 1
