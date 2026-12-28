// Focused 64-slot faction parity check. This exercises the real setup/spawn
// path and records the class, weapon, and respawn symmetry used by conquest.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

await mkdir('artifacts/combined-arms', { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = []
page.on('pageerror', e => errors.push(e.message))
await page.goto(process.env.AUTUMN_FRONT_URL || (process.env.AF_URL||'http://127.0.0.1:8787'))
await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 })

const report = await page.evaluate(() => {
  AFGame.gameMode = 'conquest'
  setupMatch(64)
  const countBy = (team, key) => Object.fromEntries([...new Set(AFGame.entities.map(e => e[key]).filter(Boolean))].map(value => [value, AFGame.entities.filter(e => e.team === team && e[key] === value).length]))
  const roster = [0, 1].map(team => ({
    team,
    slots: AFGame.entities.filter(e => e.team === team).length,
    weapons: countBy(team, 'weapon'),
    classes: countBy(team, 'classId')
  }))
  const victim = AFGame.entities.find(e => !e.player && e.team === 0)
  const other = AFGame.entities.find(e => !e.player && e.team === 1)
  AFGame.mode = 'play'
  for (const e of [victim, other]) { e.alive = false; e.deadAt = 10; e.spawnProtection = 0; AFPhysics.setEnabled(e.id, false) }
  AFGame.time = 15.99
  updateAI(0)
  const protectedDelay = !victim.alive && !other.alive
  AFGame.time = 16.01
  updateAI(0)
  const respawn = { team0: victim.alive, team1: other.alive, elapsed: AFGame.time - 10 }
  for(const o of AFGame.objectives)o.contested=true
  const contestedFallback=[victim,other].map(e=>{e.alive=false;spawnSoldier(e);const hq=AFMap.spawns[e.team];return {team:e.team,hqDistance:Math.hypot(e.x-hq.x,e.z-hq.z)}})
  return { roster, respawn, protectedDelay, contestedFallback, pass: roster.every(r => r.slots === 32 && Object.values(r.classes).every(n=>n===8)) && Math.abs(roster[0].weapons.lmg - roster[1].weapons.lmg) <= 1 && respawn.team0 && respawn.team1 && protectedDelay && contestedFallback.every(r=>r.hqDistance<80) }
})
report.errors = errors
report.pass = report.pass && !errors.length
await writeFile('artifacts/combined-arms/conquest-parity.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report))
await browser.close()
if (!report.pass) process.exitCode = 1
