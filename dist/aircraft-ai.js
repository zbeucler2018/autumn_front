/*
 * Autonomous aircraft course.
 *
 * This module never reads AFInput. It supplies explicit controls to the
 * established flyVehicle implementation, leaving the player input path and
 * equations unchanged. Root integration should call AFAircraftAI.init(G)
 * after AFVehicleAI.init and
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
    // A Kestrel at its normal cruise speed needs a broad loiter: the old
    // 430m ring was tighter than its established maximum-bank turn radius,
    // so patrol points were crossed before the opposing flight entered the
    // forward sensor cone. Keep the phase rate and flight equations shared;
    // this is only a bounded patrol-space adjustment.
    patrolRadius: 850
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
    crashes: 0,
    respawned: 0,
    missingMissileHook: 0
  };

  const resetStats = () => Object.keys(stats).forEach(k => { stats[k] = 0; });

  function syncReadyAmmo(v) {
    v.slots = Array.isArray(v.slots) && v.slots.length === 4 ? v.slots : [0, 0, 0, 0];
    const ready = v.slots.filter(n => n <= 0).length;
    v.ammo = ready;
    if (v.ai) v.ai.ammo = ready;
    return ready;
  }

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
    syncReadyAmmo(v);
    if (!target?.alive || v.slots.every(n => n > 0) || G.time < (v.ai.nextMissile || 0)) return false;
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
    const slot = v.slots.findIndex(n => n <= 0);
    if (slot < 0) return false;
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
      kind: 'aircraft-missile',
      slot
    };
    const result = launcher(request, G);
    if (result === false) return false;
    v.ai.nextMissile = G.time + CFG.missileInterval;
    v.slots[slot] = 5.5;
    syncReadyAmmo(v);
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
    // Pursuit memory is a value snapshot. Never read the live entity after
    // line of sight is gone: a hidden target may have moved or died.
    const o = a.observation;
    if (o && G.time - o.at <= CFG.memory) {
      const lead = clamp(Math.hypot(o.x - v.x, o.y - v.y, o.z - v.z) / CFG.missileSpeed, .15, 2.5);
      return {
        x: o.x + o.vx * lead,
        y: o.y + o.vy * lead,
        z: o.z + o.vz * lead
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

  function controlsFor(v, dt, G) {
    const p = aimPoint(v, G);
    const dx = p.x - v.x, dz = p.z - v.z, flatRange = Math.hypot(dx, dz) || 1;
    const desiredHeading = Math.atan2(dx, dz);
    const headingError = angle(desiredHeading - v.heading);
    const desiredBank = clamp(headingError * 1.35, -.72, .72);
    let desiredPitch = clamp(Math.atan2(p.y - v.y, flatRange) * 1.4, -.42, .52);
    desiredPitch = avoidTerrain(v, desiredPitch, dt, G);
    const observation = v.ai.observation;
    const boost = !!(v.ai.currentVisible && observation && Math.hypot(observation.x - v.x, observation.z - v.z) > 650 && Math.abs(headingError) < .4);
    const targetThrottle = boost ? .92 : .75;
    const lift = clamp(((v.speed || 0) - 45) / 65, 0, 1);
    const pitchInput = clamp((desiredPitch - (v.pitch || 0)) / Math.max(dt * .65 * Math.max(.2, lift), .01), -1, 1);
    return {
      pad: { x: clamp(desiredBank / 1.15, -1, 1), y: pitchInput, lookX: 0, lookY: clamp((targetThrottle - (v.throttle || 0)) / Math.max(dt * .4, .01), -1, 1) },
      touch: { x: 0, y: 0 }, mx: 0, my: 0,
      down: key => key === 'ShiftLeft' ? boost : false
    };
  }

  function move(v, dt, G) {
    const flight = typeof root.flyVehicle === 'function' ? root.flyVehicle : (typeof flyVehicle === 'function' ? flyVehicle : null);
    if (!flight) return false;
    const aliveBefore = v.alive;
    flight(v, dt, controlsFor(v, dt, G));
    return aliveBefore && v.alive;
  }

  function canBoard(v, e, G) {
    const floor = terrainFloor(v.x, v.z, G);
    const grounded = v.grounded || v.y <= floor + 6;
    return grounded && Math.hypot(e.x - v.x, e.z - v.z) <= 18 && Math.abs((e.y || 0) - (v.y || 0)) <= 8;
  }

  function pilotEligible(v, e, G) {
    if (!e || e.type !== 'soldier' || !e.alive || e.player || e.vehicle || e.vehicleAssignment || e.team !== v.team) return false;
    if (e.aircraftSlotId !== v.id) return false;
    return e.spawnedAt === G.time || canBoard(v, e, G);
  }

  function createPilot(v, G) {
    const designated = v.aircraftPilotId && (G.entities || []).find(e => e.id === v.aircraftPilotId);
    let pilot = pilotEligible(v, designated, G) ? designated : null;
    // Match setup is the only point where a new aircraft slot may recruit an
    // existing infantry roster member. Every later handoff uses the recorded
    // slot owner, so an active ground soldier cannot be teleported into flight.
    if (!pilot && !v.aircraftPilotId && G.time === 0) {
      pilot = (G.entities || []).find(e => e.type === 'soldier' && e.alive && !e.player && !e.vehicle && !e.vehicleAssignment && !e.aircraft && e.team === v.team);
      if (pilot) { v.aircraftPilotId = pilot.id; pilot.aircraftSlotId = v.id; }
    }
    if (!pilot) return null;
    v.occupant = pilot;
    v.pilot = pilot;
    pilot.vehicle = v;
    pilot.aircraft = true;
    pilot.roster = true;
    pilot.availability = 'assigned';
    pilot.aircraftSlotId = v.id;
    root.AFPhysics?.setEnabled?.(pilot.id, false);
    const pilots = G.aircraftPilots || (G.aircraftPilots = []);
    if (!pilots.includes(pilot)) pilots.push(pilot);
    stats.assigned++;
    return pilot;
  }

  function aircraftSpawn(G, q, index) {
    const spec = root.VEHICLE_SPEC?.jet || { name: 'K-19 Kestrel', maxHealth: 330, maxSpeed: 310, accel: 28, turn: 1, half: [4, 1.3, 7], seat: 1.47, weapon: 'missile' };
    const id = q.id || `aircraft-${q.team}-${index}`;
    if ((G.vehicles || []).some(v => v.id === id)) return G.vehicles.find(v => v.id === id);
    const v = { ...q, ...spec, id, type: 'jet', health: spec.maxHealth, alive: true,
      pitch: 0, roll: 0, speed: 155, throttle: .78, burn: false,
      slots: [0, 0, 0, 0], ammo: 4, fireAt: 0, occupant: null,
      aircraftPilotId: null,
      spawn: { ...q }, ai: { patrolPhase: (index + q.team * 2) * 1.7, target: null, seenAt: 0, lastSeen: 0, nextMissile: 0, ammo: 4 } };
    v.y = Math.max(terrainFloor(v.x, v.z, G) + 220, q.y || 0);
    if (typeof root.AFPhysics?.createVehicle === 'function') root.AFPhysics.createVehicle(v.id, [v.x, v.y + spec.half[1], v.z], spec.half, v);
    G.vehicles.push(v);
    if (!createPilot(v, G)) {
      G.vehicles.pop();
      root.AFPhysics?.remove?.(v.id);
      return null;
    }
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
    const fresh = v.aiRespawnPending || !v.alive;
    // A destroyed aircraft's pilot is respawned by the normal soldier roster.
    // Release that live, vehicle-less roster slot before selecting a replacement;
    // otherwise the generic respawn path leaves an aircraft permanently empty.
    for (const p of G.aircraftPilots || []) {
      if (p.alive && !p.vehicle && p.aircraft && p.roster && !p.vehicleAssignment) {
        p.aircraft = false;
        p.availability = 'reserve';
      }
    }
    if (v.pilot && !v.pilot.vehicle && !v.pilot.vehicleAssignment) {
      v.pilot.aircraft = false;
      v.pilot.availability = 'reserve';
    }
    if (!v.pilot?.alive || v.pilot.vehicle !== v) {
      v.pilot = null;
      v.occupant = null;
      if (!createPilot(v, G)) return false;
    }
    v.occupant = v.pilot;
    v.pilot.vehicle = v;
    v.pilot.availability = 'assigned';
    v.ai = { patrolPhase: (v.ai?.patrolPhase || 0) + .37, target: null, seenAt: 0, lastSeen: 0, nextMissile: G.time + 1.5, ammo: 4 };
    if (fresh) {
    v.speed = 155; v.throttle = .78; v.pitch = 0; v.roll = 0; v.burn = false;
    v.health = v.maxHealth; v.alive = true; v.y = Math.max(terrainFloor(v.x, v.z, G) + 220, v.y || 0);
    v.slots = [0, 0, 0, 0]; syncReadyAmmo(v);
    stats.respawned++;
    v.aiRespawnPending = false;
    v.aiDeathCounted = false;
    root.AFPhysics?.setPosition?.(v.id, [v.x, v.y, v.z]);
    }
    return true;
  }

  function updateOne(v, dt, G) {
    if (v.type !== 'jet' || v === G.vehicle || !v.aiControlled) return;
    if (!v.alive) {
      v.aiRespawnPending = true;
      if(!v.aiDeathCounted){stats.destroyed++;v.aiDeathCounted=true;}
      if (G.time >= (v.respawnAt || Infinity)) reattach(v, G);
      return;
    }
    if (!v.occupant || !v.pilot?.alive) if (!reattach(v, G)) return;
    const a = v.ai;
    for (let i = 0; i < v.slots.length; i++) if (v.slots[i] > 0) v.slots[i] = Math.max(0, v.slots[i] - dt);
    syncReadyAmmo(v);
    const seen = targetFor(v, G);
    a.currentVisible = !!seen;
    if (seen) {
      if (a.target !== seen) { a.target = seen; a.seenAt = G.time; stats.acquisitions++; }
      const heading = Number(seen.heading) || 0, pitch = Number(seen.pitch) || 0, speed = Number(seen.speed) || 0;
      a.observation = { x: Number(seen.x) || 0, y: Number(seen.y) || 0, z: Number(seen.z) || 0,
        vx: speed * Math.sin(heading), vy: speed * Math.sin(pitch), vz: speed * Math.cos(heading), at: G.time };
      a.lastSeen = G.time;
      a.mode = 'pursuit';
      stats.pursuits++;
    } else if (a.target && G.time - a.lastSeen > CFG.memory) {
      a.target = null; a.observation = null; a.mode = 'patrol'; a.patrolPhase += .23; stats.disengages++;
    }
    if (!a.target) { a.mode = 'patrol'; a.patrolPhase += dt * .055; stats.patrol++; }
    const moved = move(v, dt, G);
    if (!moved) { stats.crashes++; if(!v.aiDeathCounted){stats.destroyed++;v.aiDeathCounted=true;} return; }
    const pilot = v.pilot;
    if (pilot?.alive) {
      pilot.x = v.x; pilot.y = v.y + (v.seat || 0); pilot.z = v.z;
      pilot.heading = v.heading; pilot.pitch = v.pitch; pilot.speed = v.speed;
      pilot.vehicle = v; pilot.aircraft = true;
    }
    if (a.currentVisible && a.target && G.time - a.seenAt >= CFG.lockTime && flat(v, a.target) <= CFG.lockRange && launchMissile(v, a.target, G)) {
      a.seenAt = G.time + .35;
    }
  }

  const api = {
    config: CFG,
    stats,
    resetStats,
    launchMissile,
    canRespawnPilot(e, G) {
      if (!e?.aircraftSlotId || !G) return true;
      const frame = (G.vehicles || []).find(v => v.id === e.aircraftSlotId);
      if (!frame || frame.occupant?.player) return true;
      // A dead reserved pilot waits only while the designated airframe is in
      // its destruction respawn window. A live abandoned frame is available
      // for normal infantry redeployment and must not strand the pilot.
      if (!frame.aiRespawnPending && frame.alive) return true;
      return G.time - (e.deadAt ?? -Infinity) >= 6 && G.time >= (frame.respawnAt || Infinity);
    },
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
