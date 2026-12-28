# Luna 3 infantry feel pass

Branch: `overnight/luna-3-infantry`  
Scope: issue #5, on top of approved `root/main/v0.3.0/8787`.

## Research and asset decision

The current Mint mesh, fitted 22-bone rig, Quaternius Universal Animation
Library (UAL) retarget, WRAD first-person arms, and authored rifle/optics remain
the runtime sources. Their existing provenance is recorded in `CREDITS.md` and
`docs/webgl/INFANTRY-SOURCES.md`; this pass adds no replacement meshes or
animation files.

I checked the retained-source options before implementing the feel changes:

- Quaternius' [Ultimate Animated Character Pack](https://quaternius.com/packs/ultimatedanimatedcharacter)
  is listed as CC0 and contains many animated characters, while the current
  project already has a fitted Mint/UAL pipeline. Retargeting another rig would
  risk silhouette and socket drift, so it was not imported.
- Quaternius' current [asset license](https://quaternius.com/license) permits
  use in games but prohibits redistributing the source assets as a standalone
  pack. That is compatible with the retained, baked project assets and is a
  reason to avoid adding a new animation pack for this focused pass.
- Kenney's [animated character pack](https://kenney.nl/assets/animated-characters)
  is CC0, but it uses a different character style and skeleton. It was retained
  as a research reference only; no source files were copied.

## Design

`dist/infantry-handling.js` is a small adapter called by `AFInput.poll`. It
filters mouse impulses into deterministic hand sway, smooths ADS, produces a
short recoil kick/yaw recovery channel, and records stand/crouch locomotion
transitions. The adapter is presentation state only: physics, damage, aircraft
input, and weapon timing remain in their existing owners.

`dist/viewmodel.js` consumes that state so the authored arms and rifle move as
one. Reload now has an observable magazine extraction/insertion window, and an
empty weapon keeps the magazine absent until a reload restores it. `dist/input.js`
is the only player-loop hook: the existing keyboard, touch, controller, and
aircraft mappings are preserved.

`dist/infantry-course.js` exposes `AFDebug.startInfantryCourse()` and a visible
pause-panel start button. It tracks a normal-control route through farmhouse
cover, the enterable building's visible entry steps, its upper-floor stair
target, and a firing-from-cover position. It records any >3 m position jump as
an invalid run and never moves the player itself. The existing Rapier character
controller does not step over the farmhouse's 20 cm stair risers, so the upper
floor target remains an explicit integration limitation until the shared
controller gains a step-height contract; the course does not fake completion.

Root coordination hooks:

- `AFGame.afInfantry` is a read-only presentation channel for future
  `game.js` camera integration. It contains `sway`, `recoilKick`, `recoilYaw`,
  `aim`, `transition`, and `locomotion`.
- `AFGame.player._afLocomotion` contains the current transition label and phase
  for `characters.js` third-person blending. Root can consume this in the
  player camera or character state without rewriting the simulation loop.
- `weapons.js` can optionally set a weapon-specific recovery coefficient on the
  weapon record; the current adapter falls back to the existing `recoil` value.

## Tests and evidence

Static checks run with `node --check` on the new modules and viewmodel. Existing
headless infantry, reload, input-layout, controller, optics, and hit-registration
fixtures remain the regression set. A headed GPU/input run is intentionally
left to the reserved window owner; this branch makes no performance claim.

Root integration review replaced the original optic test because its center
assertion was tautological and headless pointer-lock warping pointed captures
at the sky. The replacement `tests/infantry-optics.mjs` uses an explicitly
positioned stationary target and virtual standard MCON gamepad input. All eight
optic/layout cases fire a real raycast round and reduce target health from100
to71. Red/holo mounted geometry projects within0.05 internal pixels of center;
scope camera focal length is4x the hip-fire focal length. These are controlled
fixtures, not autonomous combat or physical-device tests. Refreshed captures
are under `dist/media/overnight-infantry-optic-*`.

Root replaced the three clips with virtual MCON-controlled live captures and
inspected video frames. The controlled encounter starts a normal enemy24m ahead;
seven player rounds eliminate it and a real reload restores30rounds. Movement
and crouch/ADS clips use ordinary mapped inputs. These short fixtures demonstrate
handling, not an unscripted full battlefield play session. Initial standalone
hip/reload still images are superseded by the clips and new screenshots.
The route now derives its checkpoints from the farmhouse transform and uses the
actual upper floor elevation. The live traversal test starts outside, opens the
closed door through normal interaction, walks upstairs and aims in the upper
room. It completes all five checkpoints in7.17simulated seconds with zero
post-start teleports and zero browser errors. Earlier waypoints were misplaced;
Rapier autostep was already present and required no change. A persistent course
label and waypoint make the route discoverable during play.

## Limits

The course route depends on the existing Meridian Coast cover and enterable
building geometry. Prone and vaulting are not added because there is no complete
pose, collider, and input contract in this branch. Weapon damage, reload timing,
and actual hit registration stay under the shared weapons/game owners.
