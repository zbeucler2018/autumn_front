import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

const url = process.env.AUTUMN_FRONT_URL || 'http://127.0.0.1:8787/'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] })
await mkdir('artifacts/webgl', { recursive: true })
const context = await browser.newContext({ viewport: { width: 1200, height: 760 }, recordVideo: { dir: 'artifacts/webgl/video', size: { width: 960, height: 608 } } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error') errors.push(`console: ${message.text()}`) })

const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0
}
const sample = async (seconds) => {
  await page.waitForTimeout(seconds * 1000)
  return page.evaluate(() => ({
    frameTimes: AFGame.frameTimes.slice(-1800),
    alive: AFGame.entities.filter((entity) => entity.alive).length,
    mode: AFGame.mode,
    three: AFDebug.threeProof(),
  }))
}

try {
  await page.goto(url)
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 })
  await page.click('#deployInfantry')
  const baselineRaw = await sample(4)
  await page.screenshot({ path: 'artifacts/webgl/three-proof-baseline-ground.png' })
  const proofButton = page.getByRole('button', { name: 'THREE.JS DEPTH PROOF' })
  await proofButton.evaluate((button) => button.click())
  const integratedRaw = await sample(4)
  await page.screenshot({ path: 'artifacts/webgl/three-proof-ground.png' })
  await page.evaluate(() => { AFGame.player.heading += Math.PI / 2 })
  await page.waitForTimeout(250)
  await page.screenshot({ path: 'artifacts/webgl/three-proof-ground-turned.png' })
  const normalize = (raw) => ({
    fps: 1000 / (raw.frameTimes.reduce((sum, value) => sum + value, 0) / raw.frameTimes.length),
    p50ms: percentile(raw.frameTimes, .5),
    p95ms: percentile(raw.frameTimes, .95),
    p99ms: percentile(raw.frameTimes, .99),
    maxms: percentile(raw.frameTimes, .999),
    alive: raw.alive,
    mode: raw.mode,
    three: raw.three,
  })
  const report = {
    url,
    viewport: [1200, 760],
    method: 'Headless Chromium live build; 4 s warmup/sample per state after normal infantry deployment. Frame time is browser RAF wall time, not GPU-only duration.',
    baseline: normalize(baselineRaw),
    integration: normalize(integratedRaw),
    errors,
    pass: !errors.length && integratedRaw.three?.enabled && integratedRaw.three?.ready && baselineRaw.alive > 0 && integratedRaw.alive > 0,
  }
  await writeFile('artifacts/webgl/three-proof.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  if (!report.pass) process.exitCode = 1
} finally {
  const video = page.video()
  await context.close()
  if (video) await video.saveAs('artifacts/webgl/three-proof.webm')
  await browser.close()
}
