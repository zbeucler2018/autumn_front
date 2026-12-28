import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

try {
  await page.goto(process.env.AF_URL || 'http://127.0.0.1:8798');
  await page.waitForFunction(() => AFGame?.ready, { timeout: 90000 });
  const report = await page.evaluate(() => {
    AFGame.gameMode = 'conquest';
    setupMatch(64);
    AFGame.mode = 'paused';
    const watched = ['v4', 'v5'];
    const cases = watched.map(id => {
      const v = AFGame.vehicles.find(q => q.id === id);
      const pos = id === 'v4' ? [249.46, -58.03] : [201.0, -29.0];
      const heading = id === 'v4' ? 2.187 : -0.918;
      v.x = pos[0]; v.z = pos[1]; v.heading = heading;
      v.y = ground(v.x, v.z) + .05;
      AFPhysics.setPosition(v.id, [v.x, v.y + v.half[1], v.z], { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) });
      return { id, type: v.type, start: { x: v.x, y: v.y, z: v.z, heading }, goal: v.ai?.goal?.id ?? null };
    });
    for (const v of AFGame.vehicles) {
      if (!watched.includes(v.id)) { v.occupant = null; v.alive = false; AFPhysics.setEnabled(v.id, false); }
    }
    const originalDrive = AFPhysics.driveVehicle;
    const originalStep = AFPhysics.step;
    const drives = [];
    const steps = [];
    AFPhysics.driveVehicle = (id, controls, dt) => {
      const r = originalDrive(id, controls, dt);
      const a = AFPhysics.actors.get(id), p = a?.body?.translation(), q = a?.body?.linvel();
      drives.push({ id, controls: { ...controls }, pose: r && { x: r.x, y: r.y, z: r.z, heading: r.heading, grounded: r.grounded, wheels: r.wheels }, body: p && { x: p.x, y: p.y, z: p.z }, linvel: q && { x: q.x, y: q.y, z: q.z } });
      return r;
    };
    AFPhysics.step = dt => {
      const r = originalStep(dt);
      for (const id of watched) {
        const a = AFPhysics.actors.get(id), p = a?.body?.translation(), q = a?.body?.linvel(), pose = a && AFPhysics.dynamicSnapshot(id);
        steps.push({ id, body: p && { x: p.x, y: p.y, z: p.z }, linvel: q && { x: q.x, y: q.y, z: q.z }, pose: pose && { heading: pose.heading, grounded: pose.grounded, wheels: pose.wheels } });
      }
      return r;
    };
    const start = AFGame.time;
    for (let i = 0; i < 600; i++) { AFGame.time = start + (i + 1) / 60; AFVehicleAI.update(1 / 60, AFGame); AFPhysics.step(1 / 60); }
    const focused = { cases, drives, steps, stats: { ...AFVehicleAI.stats }, vehicles: watched.map(id => { const v = AFGame.vehicles.find(q => q.id === id); return { id, x: v.x, y: v.y, z: v.z, heading: v.heading, speed: v.speed, stuck: v.ai?.stuck, reverse: v.ai?.reverse, waypoint: v.ai?.waypoint, path: v.ai?.path }; }) };
    // Re-run the unmodified 64-slot deployment to capture the naturally occurring
    // stalls. This is diagnostic only; no game source is changed.
    setupMatch(64); AFGame.mode = 'paused';
    const natural = { samples: [], start: watched.map(id => { const v = AFGame.vehicles.find(q => q.id === id); return { id, x: v.x, y: v.y, z: v.z, heading: v.heading }; }) };
    for (let i = 0; i < 6000; i++) {
      AFGame.time += 1 / 60; AFVehicleAI.update(1 / 60, AFGame); AFPhysics.step(1 / 60);
      if (i % 30 === 0) for (const id of watched) { const v = AFGame.vehicles.find(q => q.id === id), a = AFPhysics.actors.get(id), pose = AFPhysics.dynamicSnapshot(id); let sweep; if (Math.abs(v.speed) < .1 && a?.body) { const h = AFPhysics.moveVehicle(id, [Math.sin(v.heading), 0, Math.cos(v.heading)], v.heading); sweep = h?.hit && { id: h.hit.id, kind: h.hit.kind, entity: h.hit.entity?.id ?? null, fraction: h.hit.fraction, normal: h.hit.normal }; } natural.samples.push({ t: AFGame.time, id, x: v.x, y: v.y, z: v.z, heading: v.heading, speed: v.speed, stuck: v.ai?.stuck, reverse: v.ai?.reverse, waypoint: v.ai?.waypoint, body: pose && { x: pose.x, y: pose.y, z: pose.z, linvel: pose.linvel }, wheels: pose?.wheels, sweep }); }
    }
    natural.end = watched.map(id => { const v = AFGame.vehicles.find(q => q.id === id); return { id, x: v.x, y: v.y, z: v.z, heading: v.heading, speed: v.speed, stuck: v.ai?.stuck, reverse: v.ai?.reverse, waypoint: v.ai?.waypoint }; });
    return { focused, natural };
  });
  await mkdir('artifacts/overnight', { recursive: true });
  await page.screenshot({ path: 'artifacts/overnight/vehicle-route-diagnose.png' });
  await writeFile('artifacts/overnight/vehicle-route-diagnose.json', JSON.stringify({ report, errors }, null, 2));
  console.log(JSON.stringify({ stats: report.stats, vehicles: report.vehicles, errors }, null, 2));
} finally { await browser.close(); }
