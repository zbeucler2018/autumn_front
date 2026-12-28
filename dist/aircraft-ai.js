/*
 * Autonomous aircraft course.
 *
 * This module never reads AFInput and never changes flyVehicle.  The player
 * aircraft therefore remains on the approved flight path.  Root integration
 * should call AFAircraftAI.init(G) after createVehicles and
 * AFAircraftAI.update(dt, G) after updateVehicles.
 */
(function (root) {
  'use strict';

  const pi2 = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
  const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const unit = (v) => {
    const n = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / n, v[1] / n, v[2] / n];
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const add = (a, b, scale = 1) => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];

  const CFG = {
    minAltitude: 115,
    maxAltitude: 920,
    sensorRange: 1850,
    lockRange: 920,
    lockTime: .82,
    memory: 1.35,
    missileInterval: 3.8,
    missileSpeed: 520,
    missileDamage: 115,
    missileBlast: 15,
    respawnDelay: 28,
    patrolRadius: 430
  };

  const stats = {
    spawned: 0,
    assigned: 0,
    patrol: 0,
    pursuits: 0,
    disengages: 0,
    terrainAvoidance: 0,
    acquisitions: 0,
    launches: 0,
    hits: 0,
    destroyed: 0,
    respawned: 0,
    missingMissileHook: 0
  };

  const resetStats = () => Object.keys(stats).forEach(k => { stats[k] = 0; });

  function forward(v) {
    const cp = Math.cos(v.pitch || 0);
    return [Math.sin(v.heading || 0) * cp, Math.sin(v.pitch || 0), Math.cos(v.heading || 0) * cp];
  }

  function terrainAt(x, z, G) {
    return typeof G?.ground === 'function' ? G.ground(x, z) : (typeof root.ground === 'function' ? root.ground(x, z) : 0);
  }

  function terrainFloor(x, z, G) {
    return Math.max(0, terrainAt(x, z, G));
  }

  function sampleTerrain(v, dt, G) {
    const f = forward(v);
    let climb = -1.25;
    for (let i = 1; i <= 12; i++) {
      const range = Math.max(30, v.speed * dt * 2.4) * i;
      const x = v.x + f[0] * range, z = v.z + f[2] * range;
      const rise = terrainFloor(x, z, G) + CFG.minAltitude - v.y;
      climb = Math.max(climb, Math.atan2(rise, range));
    }
    return climb;
  }

  function hasLOS(a, b, G) {
    const physics = root.AFPhysics;
    if (!physics || typeof physics.raycast !== 'function') return false;
    const origin = [a.x, a.y, a.z];
    const delta = [b.x - a.x, b.y - a.y, b.z - a.z];
    const length = Math.hypot(...delta);
    if (!length) return false;
    const hit = physics.raycast(origin, unit(delta), length + 1, [a.id, b.id]);
    return !hit || hit.entity === b;
  }

  function candidateVisible(v, t, G) {
    if (!t?.alive || t === v || t.team === v.team || t.type !== 'jet') return false;
    const range = dist3(v, t);
    if (range > CFG.sensorRange || range < 30) return false;
    const delta = [t.x - v.x, t.y - v.y, t.z - v.z];
    if (dot(forward(v), unit(delta)) < Math.cos(.92)) return false;
    return hasLOS(v, t, G);
  }

  function targetFor(v, G) {
    const candidates = (G.vehicles || [])
      .filter(t => candidateVisible(v, t, G))
      .sort((a, b) => dist3(v, a) - dist3(v, b));
    return candidates[0] || null;
  }

  function combatSnapshot(v) {
    if (typeof root.combatSource === 'function') {
      const source = root.combatSource(v);
      if (source) return source;
    }
    const pilot = v.occupant || v.pilot || v;
    return {
      combatSnapshot: true,
      id: v.id,
      team: v.team,
      x: v.x,
      y: v.y,
      z: v.z,
      creditActor: pilot,
      player: !!pilot.player
    };
  }

  /*
   * Root weapon contract:
   *   AFWeapons.launchMissile({ shooter, source, target, origin, direction,
   *     speed, damage, blastRadius, ttl, team, kind }, AFGame) -> boolean
   *
   * The root implementation owns projectile movement, collision, effects and
   * damageEntity(target, damage, request.source).  This controller does not
   * invent a hit when the hook is absent, so a missing hook cannot become a
   * false combat result.
   */
  function launchMissile(v, target, G) {
    if (!target?.alive || v.slots?.every(n => n > 0) || G.time < (v.ai.nextMissile || 0)) return false;
    // AFWeapons is a classic-script lexical binding in the current build, so
    // check it directly as well as the public property used by test harnesses.
    let sharedWeapons = root.AFWeapons;
    try { if (typeof AFWeapons !== 'undefined') sharedWeapons = AFWeapons; } catch { /* optional integration */ }
    const launcher = sharedWeapons?.launchMissile || root.AFWeaponProjectiles?.launchMissile;
    if (typeof launcher !== 'function') {
      stats.missingMissileHook++;
      return false;
    }
    const origin = [v.x, v.y, v.z];
    const direction = unit([target.x - v.x, target.y - v.y, target.z - v.z]);
    const request = {
      shooter: v,
      source: combatSnapshot(v),
      target,
      origin,
      direction,
      speed: CFG.missileSpeed,
      damage: CFG.missileDamage,
      blastRadius: CFG.missileBlast,
      ttl: 4.2,
      team: v.team,
      kind: 'aircraft-missile'
    };
    const result = launcher(request, G);
    if (result === false) return false;
    v.ai.nextMissile = G.time + CFG.missileInterval;
    v.ai.ammo = Math.max(0, (v.ai.ammo ?? 4) - 1);
    v.slots = v.slots || [0, 0, 0, 0];
    const slot = v.slots.findIndex(n => n <= 0);
    if (slot >= 0) v.slots[slot] = 5.5;
    stats.launches++;
    return true;
  }

  function patrolPoint(v, G) {
    const phase = v.ai.patrolPhase || 0;
    const centre = v.team === 0 ? { x: -120, z: -160 } : { x: 180, z: -80 };
    const x = centre.x + Math.cos(phase) * CFG.patrolRadius;
    const z = centre.z + Math.sin(phase) * CFG.patrolRadius * .72;
    const y = clamp(320 + Math.sin(phase * .7) * 95, CFG.minAltitude + 80, CFG.maxAltitude - 80);
    return { x, y, z };
  }

  function aimPoint(v, G) {
    const a = v.ai;
    if (a.target?.alive) {
      const lead = clamp(dist3(v, a.target) / CFG.missileSpeed, .15, 2.5);
      return {
        x: a.target.x + (a.target.speed || 0) * Math.sin(a.target.heading || 0) * lead,
        y: a.target.y + (a.target.speed || 0) * Math.sin(a.target.pitch || 0) * lead,
        z: a.target.z + (a.target.speed || 0) * Math.cos(a.target.heading || 0) * lead
      };
    }
    return patrolPoint(v, G);
  }

  function avoidTerrain(v, desiredPitch, dt, G) {
    const threat = sampleTerrain(v, dt, G);
    if (threat > desiredPitch) {
      stats.terrainAvoidance++;
      return Math.min(.66, threat + .16);
    }
    const floor = terrainFloor(v.x, v.z, G);
    if (v.y < floor + CFG.minAltitude) return .58;
    return desiredPitch;
  }

  function steer(v, dt, G) {
    const p = aimPoint(v, G);
    const dx = p.x - v.x, dz = p.z - v.z, flatRange = Math.hypot(dx, dz) || 1;
    const desiredHeading = Math.atan2(dx, dz);
    const headingError = angle(desiredHeading - v.heading);
    const desiredBank = clamp(headingError * 1.35, -.72, .72);
    v.roll = mix(v.roll || 0, desiredBank, 1 - Math.exp(-dt * 3.6));
    v.heading += Math.sin(v.roll) * 9.81 / Math.max(75, v.speed || 0) * 3.8 * dt;
    let desiredPitch = clamp(Math.atan2(p.y - v.y, flatRange) * 1.4, -.42, .52);
    desiredPitch = avoidTerrain(v, desiredPitch, dt, G);
    desiredPitch = clamp(desiredPitch, -.62, .68);
    v.pitch = mix(v.pitch || 0, desiredPitch, 1 - Math.exp(-dt * 2.8));

    const boost = !!(v.ai.target && flat(v, v.ai.target) > 650 && Math.abs(headingError) < .4);
    const targetThrottle = boost ? .92 : .75;
    v.throttle = mix(v.throttle || .75, targetThrottle, 1 - Math.exp(-dt * 1.8));
    v.burn = boost;
    const airspeed = Math.max(0, v.speed || 0);
    const force = (v.burn ? 38 : 5 + v.throttle * 25) - airspeed * airspeed * .00048 - 9.81 * Math.sin(v.pitch);
    v.speed = clamp(airspeed + force * dt, 0, 360);
    const f = forward(v);
    const next = { x: v.x + f[0] * v.speed * dt, y: v.y + f[1] * v.speed * dt, z: v.z + f[2] * v.speed * dt };
    next.y = clamp(next.y, terrainFloor(next.x, next.z, G) + 2.5, 4000);
    return next;
  }

  function move(v, dt, G) {
    const next = steer(v, dt, G);
    const delta = [next.x - v.x, next.y - v.y, next.z - v.z];
    const collision = root.AFPhysics?.sweepSphere?.([v.x, v.y, v.z], delta, 1.5, v.id);
    if (collision && collision.kind !== 'terrain') {
      if (typeof root.damageEntity === 'function') root.damageEntity(v, 10000, null);
      return false;
    }
    const floor = terrainFloor(next.x, next.z, G);
    if (next.y < floor + 1.5) {
      if (typeof root.damageEntity === 'function') root.damageEntity(v, 10000, null);
      return false;
    }
    Object.assign(v, next);
    if (typeof root.AFPhysics?.setPosition === 'function') root.AFPhysics.setPosition(v.id, [v.x, v.y, v.z]);
    v.o = [v.x, v.y, v.z];
    return true;
  }

  function createPilot(v, G) {
    const pilot = {
      id: `${v.id}-pilot`,
      type: 'soldier',
      team: v.team,
      player: false,
      alive: true,
      vehicle: v,
      aircraft: true,
      roster: true,
      kills: 0,
      availability: 'assigned'
    };
    v.occupant = pilot;
    v.pilot = pilot;
    (G.aircraftPilots || (G.aircraftPilots = [])).push(pilot);
    stats.assigned++;
  }

  function aircraftSpawn(G, q, index) {
    const spec = root.VEHICLE_SPEC?.jet || { name: 'K-19 Kestrel', maxHealth: 330, maxSpeed: 310, accel: 28, turn: 1, half: [4, 1.3, 7], seat: 1.47, weapon: 'missile' };
    const id = q.id || `aircraft-${q.team}-${index}`;
    if ((G.vehicles || []).some(v => v.id === id)) return G.vehicles.find(v => v.id === id);
    const v = { ...q, ...spec, id, type: 'jet', health: spec.maxHealth, alive: true,
      pitch: 0, roll: 0, speed: 155, throttle: .78, burn: false,
      slots: [0, 0, 0, 0], ammo: 4, fireAt: 0, occupant: null,
      spawn: { ...q }, ai: { patrolPhase: (index + q.team * 2) * 1.7, target: null, seenAt: 0, lastSeen: 0, nextMissile: 0, ammo: 4 } };
    v.y = Math.max(terrainFloor(v.x, v.z, G) + 220, q.y || 0);
    if (typeof root.AFPhysics?.createVehicle === 'function') root.AFPhysics.createVehicle(v.id, [v.x, v.y + spec.half[1], v.z], spec.half, v);
    G.vehicles.push(v);
    createPilot(v, G);
    stats.spawned++;
    return v;
  }

  function ensureRoster(G, options = {}) {
    const enabled = options.enabled ?? G.gameMode === 'conquest';
    if (!enabled) return [];
    const wanted = options.count ?? 4;
    const roster = [];
    for (let i = 0; i < wanted; i++) {
      const team = i % 2;
      const ordinal = i >> 1;
      const id = `aircraft-${team}-${ordinal}`;
      const existingAI = (G.vehicles || []).find(v => v.id === id && v.type === 'jet');
      if (existingAI) { roster.push(existingAI); continue; }
      const x = team === 0 ? -440 - ordinal * 28 : 430 + ordinal * 28;
      const z = -350 + ordinal * 80;
      const q = { id, team, x, z, heading: team === 0 ? .74 : -2.38, aiControlled: true };
      const v = aircraftSpawn(G, q, i);
      if (v) roster.push(v);
    }
    return roster;
  }

  function reattach(v, G) {
    if (!v.pilot) createPilot(v, G);
    v.occupant = v.pilot;
    v.pilot.vehicle = v;
    v.pilot.alive = true;
    v.pilot.availability = 'assigned';
    v.ai = { patrolPhase: (v.ai?.patrolPhase || 0) + .37, target: null, seenAt: 0, lastSeen: 0, nextMissile: G.time + 1.5, ammo: 4 };
    v.speed = 155; v.throttle = .78; v.pitch = 0; v.roll = 0; v.burn = false;
    v.health = v.maxHealth; v.alive = true; v.y = Math.max(terrainFloor(v.x, v.z, G) + 220, v.y || 0);
    v.slots = [0, 0, 0, 0]; v.ammo = 4;
    stats.respawned++;
  }

  function updateOne(v, dt, G) {
    if (v.type !== 'jet' || v === G.vehicle || !v.aiControlled) return;
    if (!v.alive) {
      if (G.time >= (v.respawnAt || Infinity)) reattach(v, G);
      return;
    }
    if (!v.occupant || !v.pilot?.alive) reattach(v, G);
    const a = v.ai;
    for (let i = 0; i < v.slots.length; i++) if (v.slots[i] > 0) v.slots[i] = Math.max(0, v.slots[i] - dt);
    const seen = targetFor(v, G);
    if (seen) {
      if (a.target !== seen) { a.target = seen; a.seenAt = G.time; stats.acquisitions++; }
      a.lastSeen = G.time;
      a.mode = 'pursuit';
      stats.pursuits++;
    } else if (a.target && G.time - a.lastSeen > CFG.memory) {
      a.target = null; a.mode = 'patrol'; a.patrolPhase += .23; stats.disengages++;
    }
    if (!a.target) { a.mode = 'patrol'; a.patrolPhase += dt * .055; stats.patrol++; }
    const moved = move(v, dt, G);
    if (!moved) { stats.destroyed++; return; }
    if (a.target && G.time - a.seenAt >= CFG.lockTime && flat(v, a.target) <= CFG.lockRange && launchMissile(v, a.target, G)) {
      a.seenAt = G.time + .35;
    }
  }

  const api = {
    config: CFG,
    stats,
    resetStats,
    launchMissile,
    ensureRoster,
    init(G, options = {}) {
      resetStats();
      // setupMatch recreates the vehicle list; discard pilot records from the
      // previous match before assigning the new roster.
      G.aircraftPilots = [];
      const roster = ensureRoster(G, options);
      for (const v of roster) if (!v.aiControlled) v.aiControlled = true;
      return roster;
    },
    update(dt, G) {
      if (!G || !Array.isArray(G.vehicles)) return;
      for (const v of [...G.vehicles]) updateOne(v, dt, G);
    }
  };
  root.AFAircraftAI = api;
})(globalThis);
