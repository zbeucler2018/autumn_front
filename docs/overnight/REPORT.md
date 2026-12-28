# Overnight development — December 28, 2026

This is an unmerged development build, not a replacement release. Approved `main`, `autumn-front-webgl-v0.3.0`, commit `c0fe228a9c27f234e41ab603a268c7f40b2da402`, and the port8787 service remain unchanged. Integration branch: `overnight/2026-12-28`; [draft PR #14](https://github.com/zbeucler2018/autumn_front/pull/14). Private development launch uses `./launch-dev.sh`, port8788, and the existing Tailnet address printed by the launcher. No public listener or network security change is required.

## What changed from v0.3.0

| Area | Approved release | Reviewed development implementation |
| --- | --- | --- |
| Jeep/tank contact | Manual terrain fitting and Rapier queries | Native dynamic chassis, four suspension rays, spring/damping, traction, braking and physical collision response |
| Buildings | Enterable, solid walls and working doors | Destructible wall sections, windows, doors and cover; bounded physical rubble; collision and local Recast rebuild |
| Infantry | Approved rigged soldier and modular rifle | Filtered recoil/sway, sprint/ADS transitions, reload handling and an interactive interior training route |
| NPC coordination | Fair recognition and basic squads | Snapshot-only shared observations, defensive reserves, class support and corrected respawn/economy rules |
| Aircraft | Excellent player fighter | Four autonomous fighters using existing roster pilots, flight equations and missile collision/effects |
| Sound | Original procedural battle audio | Weapon differentiation, position/distance/occlusion filtering, indoor response, ground engines and suspension events |
| Validation | Prior release scripts | Independent suites, approved flight trajectories, slow-renderer CI checks, WebKit browser checks and separate deployment tooling |

The Amber Skies renderer, terrain, water, fighter geometry and player flight equations are preserved. No engine migration, new commercial assets, protected music, multiplayer or Bear Island work was undertaken.

## Parallel contributions and integration review

Every Luna worked in an independent Git worktree with a dedicated branch and separate local server. Root owned integration. The additional proving-course task addresses a weak initial vehicle diagnostics implementation rather than claiming that timed inputs constitute a playable course.

| Workstream | Branch | Principal reviewed source commits | Integration notes |
| --- | --- | --- | --- |
| Luna1 dynamics | `overnight/luna-1-vehicles` | `ba4187`, `c02e3fb`, `e5dfdf5`, `30c22ec` | Root added independent native contact/grade/collision tests, signed speed, crew driving/reversing, upright respawn and explicit recovery |
| Luna2 destruction | `overnight/luna-2-destruction` | `635e18a`, `986dc06`, `d30d7fd` | Root fixed shader binding, lexical renderer hook, quaternion/mesh origin, debris lifecycle and actual breach traversal |
| Luna3 infantry | `overnight/luna-3-infantry` | `63fefd0`, `03eac60` | Root aligned the course to real building coordinates, verified stairs with normal input and recorded actual optic hits/reload |
| Luna4 intelligence/economy | `overnight/luna-4-ai-conquest` | `600cfc4`, `6c70331` | Root rejected omniscient threat selection, corrected own-team radio contacts and integrated single-charge reinforcement spending |
| Luna5 sound | `overnight/luna-5-sound` | `c9f5fcd`, `aa18954` | Original fighter audio retained; root corrected listener yaw, ground weapon positions and suspension triggers |
| Luna6 aircraft | `overnight/luna-6-aircraft` | `a36d3e8` through `b196012` | Duplicate flight/terrain clamping rejected; final controller uses shared flight, roster pilots and remembered observations. Root fixed damaged-airframe handoff and reassigned-pilot ownership |
| Luna7 proving course | `overnight/luna-7-proving` | `9603d79`, `fcea850` | Root connected normal simulation/reset hooks, fixed compass and mesh reuse, and drove the integrated five-checkpoint route |

Individual implementation/research notes are in `LUNA-1.md` through `LUNA-7.md` where delivered. The approved asset licenses remain in `CREDITS.md`; pinned runtime dependencies and source evaluations remain in `docs/webgl/DEPENDENCIES.md` and the workstream notes.

## Issue acceptance status

Issues remain open for review; this draft is not an approved release.

| Issue | Delivered acceptance evidence | Remaining scope |
| --- | --- | --- |
| [#2 correctness](https://github.com/zbeucler2018/autumn_front/issues/2) | Seven reproduced source-contract failures corrected; public sandbox spawn/occlusion test; crew shot ownership, deaths and respawn state | Owner review. Vehicle acquisition timing was already corrected in the approved source and was retained/tested |
| [#3 dynamics](https://github.com/zbeucler2018/autumn_front/issues/3) | Native chassis/suspension, grade/wall/vehicle contacts, differential tank steering and comparison footage | Track animation, extreme-terrain refinement and more driving playtests |
| [#4 regression](https://github.com/zbeucler2018/autumn_front/issues/4) | Separate suites/aggregate runner, pinned build, license checks, CI, real-time matches, hardware profiling and platform matrix | Physical MCON/iPhone and mobile performance |
| [#5 infantry](https://github.com/zbeucler2018/autumn_front/issues/5) | Handling/reload/ADS changes, functional optics hits, movement/combat footage and indoor course | Prone, vaulting and full animation/death overhaul |
| [#6 intelligence](https://github.com/zbeucler2018/autumn_front/issues/6) | Snapshot memory, own-team reports, fair recognition, reserves and shared class equipment | More advanced cover, coordinated transport and route recovery |
| [#7 Conquest](https://github.com/zbeucler2018/autumn_front/issues/7) | Consistent reinforcement attrition, independent full matches/restart, active vehicles/aircraft | Faction balance and broader tactical coordination |
| [#8 sound](https://github.com/zbeucler2018/autumn_front/issues/8) | Bounded original positional sound, interior filtering, ground engines, synchronized recording | Further listening/playtest refinement; no commercial recorded-audio claim |
| [#9 destruction](https://github.com/zbeucler2018/autumn_front/issues/9) | Walls/windows/doors/cover, physical rubble, traversable breach and rebuilt local navigation | Trees/full structural collapse; NPC breach traversal is not yet demonstrated end to end |

## Evidence and test interpretation

- **Vehicle comparison:** `dist/media/overnight-jeep-comparison.gif`, with separate approved/development WebM clips. Same normal driving sequence on the two builds, initial positioning explicitly arranged. Native fixtures separately measure suspension and collision; the GIF is not a performance measurement.
- **Destruction:** `dist/media/overnight-destruction-live.gif`. An Engineer rocket consumes ammunition, creates four damage events and16 native rubble bodies, then ordinary movement/jump crosses the new breach. No post-shot relocation. Before/after Recast route length changes from10.018m around the wall to4m through the opening and returns on reset.
- **Infantry:** `overnight-infantry-movement.webm`, `overnight-infantry-combat-reload.webm`, and `overnight-infantry-cover.webm`. Controlled targets and initial positions; normal mapped input thereafter. Seven rounds kill the positioned24m enemy and the real reload restores30 rounds. No invulnerability or fabricated combat animation.
- **Optics:** Eight desktop/mobile captures. Virtual MCON L1/R1 aim/fire at a25m target reduces health100→71. Physical optic aperture projection remains within0.05px of the aim center; scoped camera FOV provides genuine magnification.
- **Interior route:** Normal W/F/ADS input enters the farmhouse, opens its door, climbs stairs and finishes five checkpoints in7.17 simulated seconds. No intermediate teleport. `overnight-infantry-upper-floor.png` shows the actual destination.
- **Aircraft:** Controlled browser acceptance begins with natural Conquest startup, then arranges an opposing pair360m apart. Shared missiles produce5 launches,2 hits,2 deaths and2 respawns; the player joins a separate fighter, and an AI airframe can be taken over. An airborne exit leaves it uncrewed; a separate fresh-match dry-airfield fixture verifies nearby designated-pilot boarding. This fixture does not establish natural-match dogfight frequency. The replacement `autonomous-dogfight-spectator.webm` shows a labeled camera-only chase view, missile trail/impact, and return to normal player flight. The spectator capture hides the infantry viewmodel without changing the simulated aircraft.
- **Audio:** A controlled2.16s recording has measurable decoded signal (RMS0.069, peak0.995), positional near/far routes, interior filtering, vehicle destruction, a36-voice cap and decay to one voice. Some events invoke the production sound interface directly. It is not an unscripted battle or a listening-quality benchmark; the synchronized12s `combat-audio-capture.webm` adds actual world/HUD video and an audio track, with each controlled scenario labeled.

Native Rapier tests settle on four contacts, accelerate, brake, reverse, preserve rotated collider offsets, stop at walls and transfer momentum between vehicles. On a0.2 gradient (11.3°), the jeep reaches x20.12 and tank x19.09 before a wall at x22; maximum pitch is0.237/0.264rad. Minimum sampled root clearance is−0.019/−0.094m, with the tank retaining four contacts. A driven jeep transfers a peak2.52m/s to a stationary braked tank without passing through it. These deterministic fixtures do not claim arbitrary off-road stability.

The native vehicle course is available through **Solo sandbox → deploy jeep/tank → pause → Ground Vehicle Course**. Starting explicitly resets the selected vehicle at the course gate; all subsequent progress uses normal movement. Stop is in the same pause menu. The integrated jeep completed five checkpoints in16.20 simulated seconds, and stop removed all seven physical course pieces. `overnight-vehicle-course.webm` records the actual run, with the finish time frozen.

## Autonomous match results

All rows use normal tickets, capture and respawn rules. Real-time rows run uninterrupted with an observing player; no forced ownership, invulnerability, ticket reduction or direct stepping. Travel excludes respawn relocation.

| Build/method | Roster | Simulated duration | Raven:Ember final tickets | Ownership changes | Activity |
| --- | --- | --- | --- | --- | --- |
| Corrected baseline, real time |24 slots |450.32s |313.36:0 |5 |All23 NPCs traveled over20m |
| Corrected baseline, fixed-step scheduling |64 slots |451.75s |212.12:0 |3 |All63 NPCs active |
| Corrected baseline, fixed-step scheduling |64 slots |446.68s |214.54:0 |3 |All63 NPCs active |
| Ground integration `aefd531`, real time |64 slots |469.22s |215.21:0 |5 |All63 NPCs active;249 reinforcements,252 soldier deaths |
| Air/ground integration `e8935d1`, real time |64 slots |575.58s |96.19:0 |5 |All63 NPCs active;308 reinforcements,310 soldier deaths |
| Wider patrol `5a9cbe6`, real time |64 slots |434.10s |245:0 |1 |All63 NPCs active;236 reinforcements,240 soldier deaths; failed the both-teams-capture check |

The air/ground run lasted588.34 wall-clock seconds, recorded312 credited eliminations (including vehicles),24 ground-crew shots/21 hit events, and4 autonomous missile launches/1 hit/1 aircraft respawn. Ember held the centre from108.9s to273.2s before Raven retook it. The old aircraft `destroyed` counter counted only flight crashes; a later telemetry-only correction separates total losses and crashes. Both factions captured territory in completed runs, and restart passed without browser errors. The early samples favor Raven; they are insufficient to declare faction balance. Fixed-step scheduling is not an FPS benchmark. Ground integration predates subsequent crew-driving and aircraft improvements.

The wider-patrol run recorded17 autonomous launches,13 hits,7 destroyed AI aircraft,7 aircraft respawns and no flight crashes. It ended naturally and restarted without browser errors, but Ember never captured the centre: the harness correctly reports a failed bidirectional-capture acceptance check. Ground crews recorded no shots in that sample and183 blocked-route events. This exposes tactical/balance variability rather than a universally successful battle. A separate natural-start capture (`autonomous-dogfight-natural-spectator.webm`) records the opening autonomous missile encounter without arranging aircraft positions; only its spectator camera changes.

The subsequent crew-lifecycle correction reserves the original four pilot slots. A dead pilot waits for the airframe's availability before normal redeployment, and a live remote infantry soldier cannot be recruited into flight. Grounded nearby boarding remains possible. Missile HUD ammunition is derived from the four hardpoint cooldowns. The final browser check passes missile damage/respawn, stable pilot identities, ammunition bounds, player deployment, airborne exit without remote recruitment, and nearby grounded boarding. The grounded fixture starts a fresh match on dry land, isolating it from missiles still flying after the prior dogfight. The full-match check also records any remote crew recruitment or invalid ammunition.

## Validation and performance

Component, integrated gameplay, controller and browser checks are being finalized. Seven deterministic player flight trajectories exactly match approved c0fe228, including keyboard, virtual controller, mouse, boost, stall and terrain crash. Chromium software-WebGL gameplay passes after jump checks were corrected to observe the simulated trajectory rather than one late wall-clock sample.

WebKit26 on Ubuntu passes WebGL2 startup, touch-layout deployment, real scoped FOV, movement through the onscreen stick, pause and enemy spawn in an844×390 mobile context. World framebuffer is736×340. This is browser emulation, not physical iPhone Safari or Bluetooth MCON testing. Controller tests use virtual standard-gamepad input; physical devices remain untested.

Exclusive GPU frame-time results and the final CI run are pending. Concurrent functional browser runs are deliberately excluded from performance claims.

## Remaining limitations and recommendations

- This is a development build requiring owner review before any main merge or approved-service replacement.
- Native ground vehicles are arcade suspension prototypes, with four rays approximating tracks. Track mesh animation, drivetrain detail and unrestricted extreme-slope recovery remain incomplete. Explicit recovery is a sandbox/diagnostic tool.
- Destruction is authored partial damage, not structural simulation. Trees do not fall, buildings do not fully collapse, and rubble is capped/cleaned for performance. Other exterior-only buildings remain scenery.
- Prone, vaulting, ragdoll deaths and a complete animation overhaul are deferred. Approved soldier and weapon assets remain intact.
- Cover and squad decisions are compact; crowded intersections and ground vehicle route recovery still need longer playtesting. No multi-seat teammate transport or full tactical air/ground coordination.
- Aircraft use a bounded patrol/pursuit controller, not human-quality tactics. Natural engagement frequency and faction balance require more samples. Missiles retain the existing guided behavior.
- Audio remains original procedural synthesis; no claim of commercial recorded-audio quality. No music added.
- No physical MCON, Bluetooth or iPhone test occurred. Mobile performance is not established by desktop browser emulation.
- Final timing/capture results should be reviewed before treating a feature as production-ready. Preserved experimental branches remain available rather than forcing uncertain work into main.
