// Pure deterministic geometry regression. It evaluates the controller with
// the repository's actual flyVehicle function extracted from vehicles.js, so
// patrol tuning cannot quietly introduce a second flight model.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const aircraftSource = readFileSync(new URL('../dist/aircraft-ai.js', import.meta.url), 'utf8');
const vehicleSource = readFileSync(new URL('../dist/vehicles.js', import.meta.url), 'utf8');
const renderSource = readFileSync(new URL('../dist/render.js', import.meta.url), 'utf8');
const flyVehicle = vehicleSource.slice(vehicleSource.indexOf('function flyVehicle'), vehicleSource.indexOf('function playerVehicleAim'));
const axes = renderSource.slice(renderSource.indexOf('function axes'), renderSource.indexOf('function local'));

function run(radius, duration = 180) {
  const c = {
    Math,
    console,
    globalThis: null,
    sin: Math.sin,
    cos: Math.cos,
    clamp: (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    mix: (a, b, t) => a + (b - a) * t,
    ground: () => 0,
    damageEntity(v) { v.alive = false; v.health = 0; },
    notice() {},
    AFPhysics: {
      sweepSphere() { return null; },
      raycast() { return null; },
      createVehicle() {},
      setEnabled() {},
      setPosition() {}
    }
  };
  c.globalThis = c;
  vm.createContext(c);
  vm.runInContext(axes, c);
  vm.runInContext(flyVehicle, c);
  let launches = 0;
  c.AFWeapons = { launchMissile() { launches++; return true; } };
  vm.runInContext(readFileSync(new URL('../dist/crew-reservations.js', import.meta.url), 'utf8'), c);
  vm.runInContext(aircraftSource, c);
  c.AFAircraftAI.config.patrolRadius = radius;

  const G = {
    gameMode: 'conquest',
    time: 0,
    ground: () => 0,
    vehicles: [],
    entities: Array.from({ length: 8 }, (_, i) => ({
      id: `s${i}`, type: 'soldier', team: i % 2, alive: true, player: false
    }))
  };
  c.AFGame = G;
  const roster = c.AFAircraftAI.init(G, { count: 4 });
  let visible = 0;
  for (let i = 0; i < duration * 60; i++) {
    G.time += 1 / 60;
    c.AFAircraftAI.update(1 / 60, G);
    visible += roster.reduce((n, v) => n + (v.ai.currentVisible ? 1 : 0), 0);
  }
  const stats = c.AFAircraftAI.stats;
  return {
    radius,
    duration,
    launches,
    acquisitions: stats.acquisitions,
    pursuits: stats.pursuits,
    patrol: stats.patrol,
    visiblePct: visible / (duration * 60 * roster.length) * 100,
    alive: roster.filter(v => v.alive).length
  };
}

// The old ring is retained as a control. The widened ring is the current
// bounded tuning and should create sustained fair lock windows without a
// terrain bypass, target override, or controller-side hit.
const baseline = run(430);
const widened = run(850);
assert.equal(baseline.alive, 4);
assert.equal(widened.alive, 4);
assert.ok(widened.pursuits > baseline.pursuits * 3,
  `wide patrol should hold more pursuits (${baseline.pursuits} -> ${widened.pursuits})`);
assert.ok(widened.launches >= baseline.launches + 10,
  `wide patrol should create repeated fair lock windows (${baseline.launches} -> ${widened.launches})`);
assert.ok(widened.visiblePct > baseline.visiblePct * 3,
  `wide patrol should improve visible time (${baseline.visiblePct} -> ${widened.visiblePct})`);

console.log(JSON.stringify({ baseline, widened }));
console.log('PASS patrol geometry simulation uses shared flyVehicle equations');
