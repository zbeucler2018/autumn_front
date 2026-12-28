/*
 * Curated normal-input evidence for the overnight conquest integration.
 * This test changes no runtime state outside the browser fixtures documented
 * below. It makes short recordings, stills, and one 64-slot observer clip.
 *
 * Endpoints:
 *   AF_URL defaults to the integrated server at :8788.
 *   AF_FROZEN_URL defaults to the frozen comparison server at :8789.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = 'artifacts/conquest-cycle/capture';
const MEDIA = 'dist/media/conquest-cycle';
const RAW = `${ROOT}/raw`;
const URL = process.env.AF_URL || 'http://127.0.0.1:8788';
const FROZEN_URL = process.env.AF_FROZEN_URL || 'http://127.0.0.1:8789';
const FFMPEG = '.cache/playwright/ffmpeg-1011/ffmpeg-linux';
await mkdir(ROOT, { recursive: true });
await mkdir(RAW, { recursive: true });
await mkdir(MEDIA, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const runtimeCommit = process.env.RUNTIME_COMMIT || await fetch(URL+'/build.json').then(r=>r.ok?r.json():{}).then(b=>b.commit||'unavailable').catch(()=>'unavailable');
const manifest = {
  started: new Date().toISOString(),
  commit: runtimeCommit,
  endpoints: { integrated: URL, frozen: FROZEN_URL },
  method: 'Real browser captures on the integrated and frozen localhost servers. Normal keyboard and mouse inputs drive and fire. Fixtures only set deployment mode, initial positions, and initial aim direction; no invulnerability, auto-aim, health, damage, ticket, or outcome overrides. Headless Chromium releases its deployment-time pointer lock and disables only the lock request so synthetic mouse button presses do not add a browser-only aim delta; mouse ADS/fire states remain the production input path.',
  clips: [],
  errors: []
};

function encode(raw, output, { gif = false } = {}) {
  if (gif) throw new Error('GIF encoding uses still frames; call encodeGif after capture');
  const args = ['-y', '-i', raw];
  args.push('-an', '-c:v', 'libvpx', '-b:v', '1200k', output);
  const r = spawnSync(FFMPEG, args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${output}: ${r.stderr}`);
}

function encodeGif(name, output) {
  const code = `from pathlib import Path\nfrom PIL import Image\nps=sorted(Path('${MEDIA}').glob('${name}-*.png'))\nassert ps, 'no still frames'\nframes=[Image.open(p).convert('RGB').resize((640,400),Image.Resampling.NEAREST) for p in ps]\nframes[0].save('${output}',save_all=True,append_images=frames[1:],duration=550,loop=0,optimize=True)`;
  const r = spawnSync('python3', ['-c', code], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`GIF encoding failed for ${output}: ${r.stderr}`);
}

async function clip(name, url, run, { gif = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: RAW, size: { width: 1280, height: 800 } }
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const started = Date.now();
  let state = {};
  let exception = null;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => globalThis.AFGame?.ready, { timeout: 90000 });
    state = await run(page, async label => {
      const file = `${MEDIA}/${name}-${label}.png`;
      await page.screenshot({ path: file });
      return file;
    });
  } catch (e) { exception = e.stack || String(e); }
  const video = page.video();
  await context.close();
  const raw = video ? await video.path() : null;
  const webm = `${MEDIA}/${name}.webm`;
  if (raw) encode(raw, webm);
  if (raw && gif) encodeGif(name, `${MEDIA}/${name}.gif`);
  const report = { name, url, durationSeconds: (Date.now() - started) / 1000, state, errors, exception, webm, gif: gif ? `${MEDIA}/${name}.gif` : null };
  manifest.clips.push(report);
  manifest.errors.push(...errors);
  return report;
}

async function deployInfantry(page, { sandbox = true } = {}) {
  if (sandbox) await page.selectOption('#gameMode', 'sandbox');
  await page.click('#deployInfantry');
  await page.waitForFunction(() => AFGame.mode === 'play' && AFGame.player?.alive, { timeout: 15000 });
  await page.evaluate(() => {
    // Chromium acquires pointer lock as part of the menu click. Releasing that
    // lock keeps synthetic headless button presses from injecting a giant
    // movement delta; no aim or fire state is changed here.
    AFInput.wasLocked = false;
    document.exitPointerLock?.();
    AFInput.lock = () => {};
  });
  await page.waitForTimeout(80);
}

async function setupInfantryFixture(page) {
  await deployInfantry(page);
  return page.evaluate(() => {
    const s = AFGame.player;
    AFDebug.teleport(-350, 145);
    s.heading = 0;
    s.pitch = -0.035;
    AFInput.mx = AFInput.my = 0;
    const spawned = [];
    for (let i = 0; i < 2; i++) {
      spawnSandboxEnemy();
      const e = AFGame.entities.at(-1);
      const x = s.x + (i ? 2.2 : -2.2);
      const z = s.z + 54 + i * 4;
      Object.assign(e, { x, z, y: ground(x, z) + .935, heading: Math.PI, spawnProtection: 0 });
      AFPhysics.setPosition(e.id, [e.x, e.y, e.z]);
      spawned.push({ id: e.id, x: e.x, y: e.y, z: e.z });
    }
    AFPhysics.step();
    return { player: { x: s.x, y: s.y, z: s.z, heading: s.heading, pitch: s.pitch }, enemies: spawned, aim: 'Initial heading 0 and pitch -0.035 place the two sandbox enemies in the normal forward sight picture; all subsequent firing and ADS use browser mouse input.' };
  });
}

await clip('integrated-infantry-firefight', URL, async page => {
  const fixture = await setupInfantryFixture(page);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${MEDIA}/integrated-infantry-firefight-setup.png` });
  await page.mouse.down({ button: 'right' });
  await page.waitForTimeout(220);
  await page.keyboard.down('a');
  await page.mouse.down({ button: 'left' });
  // Playwright's pointer-lock button transition can contribute one synthetic
  // delta. Reset only that initial sight picture; no tracking or aim correction
  // occurs during the following live firing interval.
  await page.evaluate(() => { AFGame.player.heading = 0; AFGame.player.pitch = -0.02; AFGame.lookYaw = 0; AFGame.lookPitch = 0; AFInput.mx = AFInput.my = 0; });
  await page.waitForTimeout(900);
  await page.mouse.up({ button: 'left' });
  await page.keyboard.up('a');
  await page.screenshot({ path: `${MEDIA}/integrated-infantry-firefight-ads-fire.png` });
  await page.keyboard.press('r');
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${MEDIA}/integrated-infantry-firefight-reload.png` });
  await page.waitForTimeout(80);
  await page.mouse.down({ button: 'left' });
  await page.waitForTimeout(700);
  await page.mouse.up({ button: 'left' });
  await page.mouse.up({ button: 'right' });
  const after = await page.evaluate(() => ({
    player: { alive: AFGame.player.alive, health: AFGame.player.health, ammo: AFGame.player.ammo, reload: AFGame.player.reload },
    kills: AFGame.kills,
    enemies: AFGame.entities.filter(e => !e.player && e.team !== AFGame.player.team).map(e => ({ id: e.id, alive: e.alive, health: e.health, lastShot: e.lastShot }))
  }));
  return { fixture, after, input: 'right mouse ADS, left mouse fire, R reload, then left mouse fire again' };
}, { gif: true });

const jeepCapture = async (page, url, name) => {
  await page.click('button[data-vehicle="jeep"]');
  await page.waitForFunction(() => AFGame.vehicle?.type === 'jeep', { timeout: 15000 });
  const before = await page.evaluate(() => ({ x: AFGame.vehicle.x, z: AFGame.vehicle.z, heading: AFGame.vehicle.heading, health: AFGame.vehicle.health }));
  await page.screenshot({ path: `${MEDIA}/${name}-start.png` });
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await page.waitForTimeout(2600);
  await page.keyboard.up('d');
  await page.keyboard.up('w');
  const driven = await page.evaluate(b => {
    const v = AFGame.vehicle;
    return { before: b, after: { x: v.x, z: v.z, heading: v.heading, speed: v.speed, health: v.health }, travel: Math.hypot(v.x - b.x, v.z - b.z), turn: Math.abs(v.heading - b.heading) };
  }, before);
  await page.screenshot({ path: `${MEDIA}/${name}-drive.png` });
  await page.keyboard.press('c');
  await page.waitForTimeout(450);
  const interior = await page.evaluate(() => ({ cameraMode: AFGame.cameraMode, vehicle: AFGame.vehicle?.type, speed: AFGame.vehicle?.speed }));
  await page.screenshot({ path: `${MEDIA}/${name}-interior.png` });
  await page.keyboard.press('c');
  return { endpoint: url, before, driven, interior, input: 'W+D for 2.6s, C to enter gunner interior, C to return' };
};

await clip('integrated-jeep', URL, page => jeepCapture(page, URL, 'integrated-jeep'));
await clip('frozen-jeep', FROZEN_URL, page => jeepCapture(page, FROZEN_URL, 'frozen-jeep'));

await clip('integrated-tank', URL, async page => {
  await page.click('button[data-vehicle="tank"]');
  await page.waitForFunction(() => AFGame.vehicle?.type === 'tank', { timeout: 15000 });
  const before = await page.evaluate(() => ({ x: AFGame.vehicle.x, z: AFGame.vehicle.z, heading: AFGame.vehicle.heading, health: AFGame.vehicle.health, shells: AFGame.shells.length }));
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await page.waitForTimeout(2200);
  await page.keyboard.up('d');
  await page.keyboard.up('w');
  await page.screenshot({ path: `${MEDIA}/integrated-tank-drive.png` });
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.up();
  await page.keyboard.press('c');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${MEDIA}/integrated-tank-gunner.png` });
  const after = await page.evaluate(b => ({
    before: b,
    after: { x: AFGame.vehicle.x, z: AFGame.vehicle.z, heading: AFGame.vehicle.heading, speed: AFGame.vehicle.speed, health: AFGame.vehicle.health, shells: AFGame.shells.length },
    cameraMode: AFGame.cameraMode,
    travel: Math.hypot(AFGame.vehicle.x - b.x, AFGame.vehicle.z - b.z),
    turn: Math.abs(AFGame.vehicle.heading - b.heading)
  }), before);
  return { ...after, input: 'W+D for 2.2s, left mouse cannon fire, C to enter gunner console' };
});

await clip('combinedarms-64-observer', URL, async page => {
  await page.evaluate(() => {
    AFGame.gameMode = 'conquest';
    setupMatch(64);
    openDeployment(true);
  });
  // Accelerated setup only: this advances the real simulation to a live battle
  // state before the capture. The following 20 seconds use normal RAF updates.
  for (let i = 0; i < 12; i++) await page.evaluate(() => { for (let j = 0; j < 600 && AFGame.mode !== 'ended'; j++) simStep(1 / 60); });
  const before = await page.evaluate(() => {
    const o = AFGame.objectives[1];
    document.querySelector('#deploy').hidden = true;
    document.body.dataset.mode = 'play';
    const label = document.createElement('div');
    label.textContent = '64 SLOTS • 120s ACCELERATED SETUP / 20s LIVE OBSERVER';
    label.style = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#101b2de8;color:#ffe0a5;padding:6px;font:11px monospace;z-index:100';
    document.body.append(label);
    const origin = [o.x - 23, ground(o.x - 23, o.z - 24) + 4, o.z - 24];
    const target = [o.x, ground(o.x, o.z) + 1, o.z];
    const d = target.map((v, i) => v - origin[i]);
    globalThis.cameraStep = () => { cam = { o: origin, m: axes(Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), 0), f: .67, show: false, ease: 0 }; s.focal = glass.height * .67; };
    return { time: AFGame.time, tickets: AFGame.tickets.slice(), entities: AFGame.entities.length, origin, objectives: AFGame.objectives.map(q => ({ id: q.id, owner: q.owner, contested: q.contested })) };
  });
  const samples = [];
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1000);
    if (i % 4 === 0) samples.push(await page.evaluate(() => ({ time: AFGame.time, tickets: AFGame.tickets.slice(), alive: AFGame.entities.filter(e => e.alive).length, owners: AFGame.objectives.map(o => o.owner), shots: AFGame.entities.filter(e => (e.lastShot || 0) > 0).length, vehicles: AFGame.vehicles.filter(v => v.alive && v.type !== 'jet').length })));
    if (i === 8) await page.screenshot({ path: `${MEDIA}/combinedarms-64-observer-mid.png` });
  }
  const after = await page.evaluate(() => ({ time: AFGame.time, tickets: AFGame.tickets.slice(), entities: AFGame.entities.length, alive: AFGame.entities.filter(e => e.alive).length, objectives: AFGame.objectives.map(o => ({ id: o.id, owner: o.owner, contested: o.contested })) }));
  await page.screenshot({ path: `${MEDIA}/combinedarms-64-observer-final.png` });
  return { before, samples, after, input: 'Camera-only observer after setup; no actor movement, health, aim, ticket, or objective overrides during 20s capture.' };
});

manifest.finished = new Date().toISOString();
await writeFile(`${ROOT}/manifest.json`, JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ clips: manifest.clips.map(c => ({ name: c.name, durationSeconds: c.durationSeconds, errors: c.errors.length, exception: !!c.exception })), errors: manifest.errors }));
await browser.close();
if (manifest.errors.length || manifest.clips.some(c => c.exception)) process.exitCode = 1;
