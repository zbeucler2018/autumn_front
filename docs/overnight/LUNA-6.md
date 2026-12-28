# Luna 6 — autonomous aircraft course

Branch: `overnight/luna-6-aircraft`  
Baseline: integration `8d21e8e`  
Owner: Luna 6

`dist/aircraft-ai.js` adds an input-free controller for original K-19 Kestrel
airframes. It assigns pilots from the existing `AFGame.entities` soldier
roster, patrols at a safe altitude,
acquires enemy fighters only after a field-of-view and `AFPhysics.raycast`
check, holds a short lock before firing, pursues and disengages targets, and
records a permanent pilot slot per airframe. It only reattaches that pilot
after the normal infantry and vehicle respawn timing, or when that same pilot
is physically beside a grounded airframe. Terrain samples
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

Each assigned airframe exposes `v.aircraftPilotId`, and its reserved soldier
exposes `pilot.aircraftSlotId`. Root's infantry respawn loop should call
`AFAircraftAI.canRespawnPilot(e, AFGame)` before redeploying a dead reserved
pilot. It returns false while that pilot's destroyed airframe is inside its
35-second availability window and the normal six-second infantry delay has
elapsed; it returns true for an occupied/player-controlled or otherwise live
frame so a pilot is never stranded. The controller refuses remote live
infantry handoffs. A fresh pilot may reattach on the same simulation step as
`spawnedAt`, or within the real boarding radius of a grounded airframe.

`v.slots` is the canonical ready-missile state for AI and player handoff.
`v.ammo` and `v.ai.ammo` mirror the number of non-cooling slots and remain
capped at four, preserving the existing per-hardpoint regeneration.

The controller expects one shared projectile entry point:

```js
AFWeapons.launchMissile({
  shooter, source, target, origin, direction, speed,
  damage, blastRadius, ttl, team, kind: 'aircraft-missile'
}, AFGame) // -> boolean
```

The shared implementation in `fx.js` owns projectile movement, terrain/entity
collision, FX/audio and the normal `damageEntity(target, damage,
request.source)` call. The request includes a valid missile mount slot so the
existing fighter renderer can draw both player and AI rounds. Existing player
practice targets keep their proximity impact behavior.
`request.source` is already a combat snapshot, so a pilot keeps credit when a
missile is in flight or the aircraft later respawns. If the hook is absent the
controller records `missingMissileHook` and does not claim a launch or hit.

## Checks

```sh
node --check dist/aircraft-ai.js
node tests/aircraft-ai.mjs
node tests/flight-regression.mjs
# With the loopback server running and headed Chromium available:
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/aircraft-browser.mjs
# Camera-only spectator footage with the 360m arranged dogfight fixture:
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/aircraft-spectator-capture.mjs
```

The headless checks cover roster and pilot availability, a ridge climb,
blocked-line-of-sight acquisition, the actual damage callback contract and
respawn. A headed Playwright run on `http://127.0.0.1:8796` captured the
runtime course in `artifacts/overnight/`: four roster pilots were assigned,
three missiles launched, two real missile hits reduced aircraft health to
zero, both destroyed aircraft respawned with their roster pilots, and the
player joined the existing jet while all four AI pilots remained assigned.
The evidence JSON records `hits: 2`, `respawned: 2`, `missingMissileHook: 0`,
and no browser errors. The browser test records both natural Conquest startup
and an explicitly arranged 360m opposing pair. The arrangement makes the
missile and respawn assertions reproducible; it does not inject shots or call
damage directly. The curated capture is
`dist/media/autonomous-dogfight-spectator.webm`; the JSON and PNG are ignored
runtime artifacts.

The dedicated spectator capture is `dist/media/autonomous-dogfight-spectator.webm`,
with launch, missile, chase, and post-join stills beside it. Its overlay labels
the camera-only follow and states that flight, targets, and missiles are
unmodified after the initial 360m arrangement. The camera follows an AI
aircraft long enough to show a fighter, missile trail, impact, and explosion,
then restores the normal camera before the player joins the existing jet.

## Limits and review notes

The only shared edits are the optional `flyVehicle` controls parameter, the
minimal `game.js` call sites, and the `fx.js` missile entry point already
described above; the approved player flight equations remain unchanged. The
Kestrel roster uses the existing vehicle shape and render path. The controller
also does not infer targets from
the global player position; aircraft must pass the range, FOV and physics LOS
checks. No music or new external assets are included.

Root review: the original stationary infantry recording was removed from the final build because it did not visibly demonstrate aircraft combat. The replacement spectator recording is explicitly labeled, hides the infantry viewmodel and restores the normal camera before player deployment.
