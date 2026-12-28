// Capture a visible autonomous dogfight. The only post-fixture override is a
// labeled camera follow; it does not alter aircraft physics, target selection,
// missile movement, damage, or the player vehicle. Start the server first:
//   AF_LOCAL_ONLY=1 PORT=8796 node tools/serve-web.mjs
// Run headed with:
//   PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/aircraft-spectator-capture.mjs
import assert from 'node:assert/strict';
import { cp, mkdir, readdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = process.env.AF_URL || 'http://127.0.0.1:8796';
const media = process.env.AF_MEDIA_DIR || 'dist/media';
const natural=process.env.AF_NATURAL==='1';
const prefix=natural?'autonomous-dogfight-natural':'autonomous-dogfight';
const work = 'artifacts/overnight/spectator-capture';
await mkdir(media, { recursive: true });
await mkdir(work, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
});
const context = await browser.newContext({
  recordVideo: { dir: work, size: { width: 1280, height: 720 } },
  viewport: { width: 1280, height: 720 }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.stack || String(e)));
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.AFGame?.ready, { timeout: 90000 });
await page.evaluate(natural => { AFGame.gameMode = 'conquest'; setupMatch(natural?64:32); deploy();if(natural)openDeployment(true); },natural);
await page.waitForTimeout(1200);

// This is the sole arranged fixture: opposing AI aircraft start 360m apart,
// within the existing sensor/lock envelope. There are no later state writes.
if(!natural)await page.evaluate(() => {
  const jets = AFGame.vehicles.filter(v => v.aiControlled && v.id.startsWith('aircraft-') && v.alive);
  const a = jets.find(v => v.team === 0), b = jets.find(v => v.team === 1);
  for (const [v, x, heading] of [[a, -180, Math.PI / 2], [b, 180, -Math.PI / 2]]) {
    v.x = x; v.y = 360; v.z = -160; v.heading = heading; v.pitch = 0; v.speed = 155;
    AFPhysics.setPosition(v.id, [v.x, v.y, v.z]);
  }
});

// Camera-only spectator override. The overlay makes the override explicit in
// the footage. Flight and combat continue through the normal animation loop.
await page.evaluate(natural => {
  const label = document.createElement('div');
  label.id = 'aircraftSpectatorLabel';
  label.textContent = natural?'NATURAL CONQUEST AIRCRAFT  •  SPECTATOR CAMERA':'AUTONOMOUS DOGFIGHT  •  SPECTATOR CAMERA';
  Object.assign(label.style, {
    position: 'fixed', left: '24px', top: '20px', zIndex: 20, color: '#ffe7a3',
    background: '#111a', border: '1px solid #ffe7a388', padding: '8px 12px',
    font: '600 14px system-ui, sans-serif', letterSpacing: '.08em'
  });
  document.body.append(label);
  const note = document.createElement('div');note.id='aircraftSpectatorNote';
  note.textContent = natural?'CAMERA ONLY • NO ARRANGED TARGETS OR AIRCRAFT POSITIONS':'CAMERA ONLY  •  FLIGHT / TARGETS / MISSILES UNMODIFIED';
  Object.assign(note.style, {
    position: 'fixed', left: '24px', top: '54px', zIndex: 20, color: '#d5e2ef',
    background: '#111a', padding: '5px 9px', font: '11px system-ui, sans-serif'
  });
  document.body.append(note);
  const nativeDraw = draw;
  window.__aircraftNativeDraw = nativeDraw;
  window.__aircraftSpectator = true;
  function setObserverCamera() {
    const v = AFGame.vehicles.find(x => x.id === 'aircraft-0-0' && x.alive) ||
      AFGame.vehicles.find(x => x.aiControlled && x.id.startsWith('aircraft-') && x.alive);
    if (!v) return;
    const fwd = [Math.sin(v.heading), Math.sin(v.pitch || 0), Math.cos(v.heading)];
    const right = [Math.cos(v.heading), 0, -Math.sin(v.heading)];
    const eye = [v.x - fwd[0] * 92 + right[0] * 34, v.y + 24, v.z - fwd[2] * 92 + right[2] * 34];
    const focus = [v.x + fwd[0] * 110, v.y + fwd[1] * 70, v.z + fwd[2] * 110];
    const d = [focus[0] - eye[0], focus[1] - eye[1], focus[2] - eye[2]];
    cam.o = eye;
    cam.m = axes(Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), 0);
    cam.f = .76;
    window.__aircraftObserverCamera = { id: v.id, eye: eye.slice(), focus: focus.slice() };
  }
  draw = function spectatorDraw() { setObserverCamera(); renderer.draw(s,cam,fx);ctx.clearRect(0,0,glass.width,glass.height); };
},natural);

if(natural)await page.waitForFunction(()=>AFAircraftAI.stats.launches>0,null,{timeout:60000});
await page.waitForTimeout(1000);
await page.screenshot({ path: `${media}/${prefix}-launch.png` });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${media}/${prefix}-missile.png` });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${media}/${prefix}-chase.png` });
await page.waitForTimeout(natural?16000:1600);
const dogfight = await page.evaluate(() => ({
  time: AFGame.time,
  stats: { ...AFAircraftAI.stats },
  shots: fx.shots.length,
  aircraft: AFGame.vehicles.filter(v => v.id.startsWith('aircraft-')).map(v => ({ id: v.id, alive: v.alive, health: v.health })),
  observerCamera: window.__aircraftObserverCamera || null,
  camera: cam.o.slice()
}));
await page.screenshot({ path: `${media}/${prefix}-spectator.png` });
assert.ok(dogfight.stats.launches > 0, 'spectator course must show autonomous launches');
assert.ok(dogfight.stats.hits > 0, 'spectator course must show a real missile hit');

// End the observer segment and return to the unmodified player camera before
// the player joins the existing fighter path.
await page.evaluate(() => { draw = window.__aircraftNativeDraw; window.__aircraftSpectator = false;document.querySelector('#aircraftSpectatorLabel')?.remove();document.querySelector('#aircraftSpectatorNote')?.remove(); deploy('jet'); });
await page.waitForTimeout(2200);
const joined = await page.evaluate(() => ({ mode: AFGame.mode, vehicle: AFGame.vehicle?.id, type: AFGame.vehicle?.type }));
assert.equal(joined.mode, 'play');
assert.equal(joined.type, 'jet');
assert.deepEqual(errors, []);
await writeFile(`${work}/${natural?'natural':'spectator'}-evidence.json`, JSON.stringify({ method:natural?'Natural 64-slot Conquest; camera-only spectator override, no actor setup':'Arranged opposing pair; camera-only spectator override',dogfight, joined, errors }, null, 2));

await context.close();
const videoPath=await page.video().path();
assert.ok(videoPath, 'Playwright must produce a WebM capture');
await cp(videoPath, `${media}/${prefix}-spectator.webm`);
await browser.close();
console.log(JSON.stringify({ dogfight, joined, video: `${media}/${prefix}-spectator.webm`, errors }));
