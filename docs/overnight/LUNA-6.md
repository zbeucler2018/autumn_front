# Luna 6 — autonomous aircraft course

Branch: `overnight/luna-6-aircraft`  
Baseline: integration `8d21e8e`  
Owner: Luna 6

`dist/aircraft-ai.js` adds an input-free controller for original K-19 Kestrel
airframes. It assigns pilots from the existing `AFGame.entities` soldier
roster, patrols at a safe altitude,
acquires enemy fighters only after a field-of-view and `AFPhysics.raycast`
check, holds a short lock before firing, pursues and disengages targets, and
reassigns a pilot after the existing vehicle respawn delay. Terrain samples
raise the flight path before a ridge rather than granting aircraft a terrain
exception. The controller never reads `AFInput`, changes `flyVehicle`, or
touches the approved player flight equations.

## Root integration contract

The root workstream owns the shared call sites. The intended order is:

```js
// after AFVehicleAI.init(G) in setupMatch(), before the first simulation step
AFAircraftAI.init(AFGame, { enabled: AFGame.gameMode === 'conquest', count: 4 });

// in simStep(), after updateVehicles(dt) so the generic no-occupant jet path
// does not move an AI airframe; AI pilots are attached as occupants.
AFAircraftAI.update(dt, AFGame);
```

The module creates up to four additional Kestrels in Conquest, split two per
team, consuming four existing non-player soldier pilots when available. The
existing player jet remains the player vehicle. Sandbox can opt into the
same course explicitly with `{ enabled: true, count: 2 }`; it is disabled by
default so the approved solo vehicle tests stay unchanged.

The controller expects one shared projectile entry point:

```js
AFWeapons.launchMissile({
  shooter, source, target, origin, direction, speed,
  damage, blastRadius, ttl, team, kind: 'aircraft-missile'
}, AFGame) // -> boolean
```

The shared implementation in `fx.js` owns projectile movement, terrain/entity
collision, FX/audio and the normal `damageEntity(target, damage,
request.source)` call.
`request.source` is already a combat snapshot, so a pilot keeps credit when a
missile is in flight or the aircraft later respawns. If the hook is absent the
controller records `missingMissileHook` and does not claim a launch or hit.

## Checks

```sh
node --check dist/aircraft-ai.js
node tests/aircraft-ai.mjs
```

The headless checks cover roster and pilot availability, a ridge climb,
blocked-line-of-sight acquisition, the actual damage callback contract and
respawn. They are deterministic controller checks rather than a substitute for
headed gameplay footage. A full browser dogfight needs the root projectile
hook and the two root call sites above.

## Limits and review notes

This branch intentionally does not edit `vehicles.js`, `game.js`, `fx.js`, the
map, or the approved fighter model/equations. The Kestrel roster uses the
existing vehicle shape and render path. Missile visuals, sound and damage
remain shared integration work. The controller also does not infer targets from
the global player position; aircraft must pass the range, FOV and physics LOS
checks. No music or new external assets are included.
