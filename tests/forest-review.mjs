import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

const base = process.env.AF_URL || (process.env.AF_URL||'http://127.0.0.1:8787')
const out = 'artifacts/webgl/forest-review.json'
const browser = await chromium.launch({
  headless: process.env.HEADFUL !== '1',
  args: ['--use-angle=default', '--enable-webgl']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', error => errors.push(String(error)))

try {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 30000 })
  const report = await page.evaluate(() => {
    const v = globalThis.AFVegetation
    const s = v?.stats
    const groups = s?.groups || []
    return {
      ready: !!v?.ready,
      total: s?.total || 0,
      groups,
      colliders: s?.colliders || 0,
      range: s?.range || 0,
      render: globalThis.AFDebug.stats().render
    }
  })
  await page.evaluate(() => {
    const vegetation = globalThis.AFVegetation
    if (!vegetation?.instances?.length) return
    const target = vegetation.instances[Math.floor(vegetation.instances.length * .37)]
    AFGame.player.spawnProtection = 1e9
    AFDebug.teleport(target.x + 8, target.z + 4)
    AFGame.player.heading = Math.atan2(target.x - (target.x + 8), target.z - (target.z + 4))
    AFGame.player.pitch = -.12
  })
  await page.waitForTimeout(900)
  const runtime = await page.evaluate(() => ({
    fps: AFDebug.stats().fps,
    visible: AFVegetation.stats.visible,
    drawCalls: AFDebug.stats().render?.drawCalls || 0,
    triangles: AFDebug.stats().render?.triangles || 0
  }))
  await mkdir('artifacts/webgl', { recursive: true })
  await page.screenshot({ path: 'artifacts/webgl/forest-review.png' })
  const result = { ...report, runtime, pageErrors: errors }
  await writeFile(out, JSON.stringify(result, null, 2) + '\n')
  const failures = []
  if (!report.ready) failures.push('AFVegetation.prepare() did not run before the review')
  if (report.total < 4000) failures.push(`expected at least 4000 central grove instances, got ${report.total}`)
  if (report.groups.length !== 4) failures.push(`expected four species groups, got ${report.groups.length}`)
  if (report.colliders < report.total - 20) failures.push(`tree colliders are missing (${report.colliders}/${report.total})`)
  if (report.range < 240 || report.range > 300) failures.push(`unexpected physical cull range ${report.range}`)
  if (runtime.visible < 20) failures.push(`near grove drew only ${runtime.visible} physical trees`)
  if (errors.length) failures.push(`${errors.length} page errors`)
  if (failures.length) {
    console.error(failures.join('\n'))
    process.exitCode = 1
  } else {
    console.log(JSON.stringify(result, null, 2))
  }
} finally {
  await browser.close()
}
