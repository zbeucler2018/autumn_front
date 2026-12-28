# Field equipment and optics

`equipment.js` owns class/loadout persistence, timed field stations, repair, spotting and infantry anti-armor rockets. `deployment.js` extends the existing native deployment controls. `deployment.css` supplies responsive presentation. The approved rifle mesh and authored hands remain unchanged in `viewmodel-assets.js`; `viewmodel.js` adds independent removable sight meshes.

## Optic provenance and trade-off

The existing CC0 Quaternius rifle sources and WRAD arms were evaluated first (sources and exact hashes in INFANTRY-SOURCES.md). They provide the approved weapon/arms, but no matching modular hollow-aperture optic. Instead of introducing another asset pack or copying a branded commercial optic, the three compact attachments are original project geometry: a tubular reflex, protective-hood holographic window, and 4× combat scope. Their meshes include rail clamps, screw heads, housing bevel rings and adjustment turrets. No downloaded optic or new third-party dependency is included. This small self-contained mesh is distinct from implementing a new renderer or animation system.

Metadata: mechanical sights preserve the existing 1.6× ADS projection, R-1 reflex uses 1.15×, H-2 holographic 1.25×, and S-4 uses 4× relative to hip projection. The world camera focal length, rather than merely the viewmodel scale, changes continuously with existing G.ads smoothing. Rifle optic height sets the physical mount-to-camera alignment; the scope has an opaque peripheral mask and centered ranging reticle. Secondary weapons retain mechanical sights.

## Actual equipment effects

- Assault: medical station, 12 m radius, heals 12 health each second for 24 seconds, 24-second deployment cooldown. Friendly infantry and player only; collision ray blocks healing through solid obstacles.
- Engineer: within 9 m and line of sight, repair up to 180 friendly vehicle health; five-second cooldown. Secondary action fires a physical sphere-swept rocket, two rounds carried, 85 m/s and 2.8-second cycle, 260 direct armor damage. Seven-metre splash uses obstruction queries. No change to aircraft or vehicle handling.
- Support: supply cache grants a weapon magazine's worth of reserve ammunition each second within 12 m, capped at normal reserve; replenishes rockets up to two. Station lasts 24 seconds, deployment cooldown 30 seconds. Obstacle queries block through-wall supply.
- Recon: marks visible enemies within a forward cone and 260 m for 12 seconds; observation is blocked by collision geometry. Fields `spottedUntil`, `spottedBy` and timestamped `spottedPosition` expose the result to squad/HUD systems. The marker is a last-observed position, not a live through-wall tracker.

Engineer bots can recognize occupied hostile vehicles through the same delayed awareness and LOS system, then launch their two normal rockets. They use the shared 85 m/s projectile, swept collision, damage and 2.8-second cycle, with modest aim error. Solid occlusion cancels subsequent launches; no hidden-target tracking is granted. Other bot class gadgets remain manual/player features.

The selected role and optic persist under localStorage key `autumn-field-kit-v1`. Gadget charges reset on spawning. Stations and rockets clear when match time resets. Neither action is allowed while dead, paused or occupying a vehicle.

## Integration contract

- Load equipment.js before viewmodel.js; deployment.js after hud.js; include deployment.css.
- Call `AFEquipment.init(G)` before initial setupMatch; `AFEquipment.onSpawn(e,G)` at end of spawnSoldier.
- Each simulation step call `AFEquipment.update(dt,G)`.
- On-foot primary/secondary action invokes `AFEquipment.use(G)` / `AFEquipment.use(G,'secondary')`; default labels Q/X. Controllers and touch must map the same actions.
- Ground infantry camera focal scalar is `AFEquipment.focal(G)`; multiply by canvas height where a pixel focal value is needed. Air/vehicle camera logic is unchanged.
- After normal HUD call `AFEquipment.drawHUD(ctx,width,height,G)`.
- After game ready call `AFDeployment.init(G)`; refresh with `AFDeployment.update(G)` after legacy refreshHUD, so safe spawn options are retained.
- For player spawning, `AFDeployment.resolveSpawn(G,choice)` returns a collision-checked `[x,y,z]` or null; fall back to safe HQ on null. It excludes enemy/contested objectives and squadmates in vehicles, recently hit, or with enemies within 35 m. Candidate feet require dry terrain and full capsule clearance.

Node real-Rapier probe: `node tests/equipment.mjs`. It validates healing, supply, cooldown, repair, rocket collision/damage, spotting, real 4× focal ratio, continuous ADS and persistence. Browser evidence is separately captured after integration.

## Verified browser evidence

`tests/equipment-browser.mjs` passed ten headless Chromium checks after integration: native controls, actual Q-key healing (40→64), 1.15×/1.25×/4× world projection at 340 internal pixels, scoped held-mouse rifle damage against a labelled stationary capsule, persisted optic selection, 844×390 responsive layout, and a real emulated-touch anti-armor launch. No runtime errors. `tests/deployment-browser.mjs` passed five checks including map click mapping through canvas letterboxing, contested-spawn rejection, clear HQ capsule placement, squad eligibility after damage, and an actual HUD center-pixel check for the holographic reticle. Reports and rendered screenshots are under `artifacts/equipment/`.

At full 4× ADS the physical tube transitions to the circular optical view, rather than incorrectly drawing the outside of the tube inside its own lens. HUD equipment labels follow keyboard or controller mode (Q/X or D-pad left/up). Touch KIT/AT buttons invoke the same production equipment actions. The map has friendly vehicle/squad markers and a selected-spawn ring. Mobile evidence is browser emulation; physical iPhone/MCON testing is not claimed.


## Distribution and reproduction

The three attachment meshes are authored directly in `dist/viewmodel.js`; no optic source download, bake step or separate asset license is required. Equipment and deployment logic are in `dist/equipment.js` and `dist/deployment.js`, with `dist/deployment.css` styling. Keep the rifle and arms source notices from CREDITS.md when distributing the combined viewmodel. Original project work is not automatically relicensed CC0 by sharing a renderer with CC0 assets.

Browser probes can be repeated with `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/equipment-browser.mjs` and `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/deployment-browser.mjs`. They use a locally running game and labelled controlled fixtures. Their recorded success is functional evidence from that run, not a full conquest-match or physical-device performance claim.

`tests/engineer-ai.mjs` exercises production recognition, AI weapon dispatch and physical rocket damage for both factions against positioned stationary armor. It verifies ammunition limits, launch delay/cooldown, an occluding wall and loss of contact after one shot. This is a controlled combat fixture, not a natural match benchmark.
