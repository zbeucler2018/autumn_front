# Overnight development — December 28, 2026

This is an unmerged development build, not a replacement release. Approved `main`, `autumn-front-webgl-v0.3.0`, commit `c0fe228a9c27f234e41ab603a268c7f40b2da402`, and the port 8787 service remain unchanged. Integration branch: `overnight/2026-12-28`; [draft PR #14](https://github.com/zbeucler2018/autumn_front/pull/14). Private development launch uses `./launch-dev.sh`, port 8788, and the existing Tailnet address printed by the launcher. No public listener or network security change is required.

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
| Luna 1 dynamics | `overnight/luna-1-vehicles` | `ba4187`, `c02e3fb`, `e5dfdf5`, `30c22ec` | Root added independent native contact/grade/collision tests, signed speed, crew driving/reversing, upright respawn and explicit recovery |
| Luna 2 destruction | `overnight/luna-2-destruction` | `635e18a`, `986dc06`, `d30d7fd` | Root fixed shader binding, lexical renderer hook, quaternion/mesh origin, debris lifecycle and actual breach traversal |
| Luna 3 infantry | `overnight/luna-3-infantry` | `63fefd0`, `03eac60` | Root aligned the course to real building coordinates, verified stairs with normal input and recorded actual optic hits/reload |
| Luna 4 intelligence/economy | `overnight/luna-4-ai-conquest` | `600cfc4`, `6c70331` | Root rejected omniscient threat selection, corrected own-team radio contacts and integrated single-charge reinforcement spending |
| Luna 5 sound | `overnight/luna-5-sound` | `c9f5fcd`, `aa18954` | Original fighter audio retained; root corrected listener yaw, ground weapon positions and suspension triggers |
| Luna 6 aircraft | `overnight/luna-6-aircraft` | `a 36d3e8` through `b196012` | Duplicate flight/terrain clamping rejected; final controller uses shared flight, roster pilots and remembered observations. Root fixed damaged-airframe handoff and reassigned-pilot ownership |
| Luna 7 proving course | `overnight/luna-7-proving` | `9603d79`, `fcea850` | Root connected normal simulation/reset hooks, fixed compass and mesh reuse, and drove the integrated five-checkpoint route |

A subsequent Luna route audit uses [`overnight/luna-route-audit`](https://github.com/zbeucler2018/autumn_front/tree/overnight/luna-route-audit), final notes `9cb2d52`. Its character-probe recovery experiment is **not integrated**: one corrected full-simulation fixed-step replay improved while another still stalled. The initial vehicle-only diagnostic froze infantry and cannot establish natural-match causality; corrected branch notes disclose that limitation. Preserve the branch for further investigation rather than changing suspension constants without evidence.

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
- **Destruction:** `dist/media/overnight-destruction-live.gif`. An Engineer rocket consumes ammunition, creates four damage events and 16 native rubble bodies, then ordinary movement/jump crosses the new breach. No post-shot relocation. Before/after Recast route length changes from 10.018m around the wall to 4m through the opening and returns on reset.
- **Infantry:** `overnight-infantry-movement.webm`, `overnight-infantry-combat-reload.webm`, and `overnight-infantry-cover.webm`. Controlled targets and initial positions; normal mapped input thereafter. Seven rounds kill the positioned24m enemy and the real reload restores30 rounds. No invulnerability or fabricated combat animation.
- **Optics:** Eight desktop/mobile captures. Virtual MCON L1/R1 aim/fire at a 25m target reduces health100→71. Physical optic aperture projection remains within 0.05px of the aim center; scoped camera FOV provides genuine magnification.
- **Interior route:** Normal W/F/ADS input enters the farmhouse, opens its door, climbs stairs and finishes five checkpoints in 7.17 simulated seconds. No intermediate teleport. `overnight-infantry-upper-floor.png` shows the actual destination.
- **Aircraft:** Controlled browser acceptance begins with natural Conquest startup, then arranges an opposing pair360m apart. Shared missiles produce5 launches,2 hits,2 deaths and 2 respawns; the player joins a separate fighter, and an AI airframe can be taken over. An airborne exit leaves it uncrewed; a separate fresh-match dry-airfield fixture verifies nearby designated-pilot boarding. This fixture does not establish natural-match dogfight frequency. The replacement `autonomous-dogfight-spectator.webm` shows a labeled camera-only chase view, missile trail/impact, and return to normal player flight. The spectator capture hides the infantry viewmodel without changing the simulated aircraft.
- **Audio:** A controlled2.16s recording has measurable decoded signal (RMS0.069, peak 0.995), positional near/far routes, interior filtering, vehicle destruction, a 36-voice cap and decay to one voice. Some events invoke the production sound interface directly. It is not an unscripted battle or a listening-quality benchmark; the synchronized12s `combat-audio-capture.webm` adds actual world/HUD video and an audio track, with each controlled scenario labeled.

Native Rapier tests settle on four contacts, accelerate, brake, reverse, preserve rotated collider offsets, stop at walls and transfer momentum between vehicles. On a 0.2 gradient (11.3°), the jeep reaches x20.12 and tank x19.09 before a wall at x22; maximum pitch is 0.237/0.264rad. Minimum sampled root clearance is −0.019/−0.094m, with the tank retaining four contacts. A driven jeep transfers a peak 2.52m/s to a stationary braked tank without passing through it. These deterministic fixtures do not claim arbitrary off-road stability.

The native vehicle course is available through **Solo sandbox → deploy jeep/tank → pause → Ground Vehicle Course**. Starting explicitly resets the selected vehicle at the course gate; all subsequent progress uses normal movement. Stop is in the same pause menu. The integrated jeep completed five checkpoints in 16.20 simulated seconds, and stop removed all seven physical course pieces. `overnight-vehicle-course.webm` records the actual run, with the finish time frozen.

## Autonomous match results

All rows use normal tickets, capture and respawn rules. Real-time rows run uninterrupted with an observing player; no forced ownership, invulnerability, ticket reduction or direct stepping. Travel excludes respawn relocation.

| Build/method | Roster | Simulated duration | Raven:Ember final tickets | Ownership changes | Activity |
| --- | --- | --- | --- | --- | --- |
| Corrected baseline, real time |24 slots |450.32s |313.36:0 |5 |All 23 NPCs traveled over 20m |
| Corrected baseline, fixed-step scheduling |64 slots |451.75s |212.12:0 |3 |All 63 NPCs active |
| Corrected baseline, fixed-step scheduling |64 slots |446.68s |214.54:0 |3 |All 63 NPCs active |
| Ground integration `aefd531`, real time |64 slots |469.22s |215.21:0 |5 |All 63 NPCs active;249 reinforcements,252 soldier deaths |
| Air/ground integration `e8935d1`, real time |64 slots |575.58s |96.19:0 |5 |All 63 NPCs active;308 reinforcements,310 soldier deaths |
| Wider patrol `5a9cbe6`, real time |64 slots |434.10s |245:0 |1 |All 63 NPCs active;236 reinforcements,240 soldier deaths; failed the both-teams-capture check |
| Designated crews `d90c1c3`, real time |64 slots |496.30s |188.57:0 |5 |All 63 NPCs active;262 reinforcements,266 soldier deaths; acceptance passes |

The air/ground run lasted 588.34 wall-clock seconds, recorded 312 credited eliminations (including vehicles),24 ground-crew shots/21 hit events, and 4 autonomous missile launches/1 hit/1 aircraft respawn. Ember held the centre from 108.9s to 273.2s before Raven retook it. The old aircraft `destroyed` counter counted only flight crashes; a later telemetry-only correction separates total losses and crashes. Both factions captured territory in completed runs, and restart passed without browser errors. The early samples favor Raven; they are insufficient to declare faction balance. Fixed-step scheduling is not an FPS benchmark. Ground integration predates subsequent crew-driving and aircraft improvements.

The wider-patrol run recorded 17 autonomous launches,13 hits,7 destroyed AI aircraft,7 aircraft respawns and no flight crashes. It ended naturally and restarted without browser errors, but Ember never captured the centre: the harness correctly reports a failed bidirectional-capture acceptance check. Ground crews recorded no shots in that sample and 183 blocked-route events. This exposes tactical/balance variability rather than a universally successful battle. A separate natural-start capture (`autonomous-dogfight-natural-spectator.webm`) records the opening autonomous missile encounter without arranging aircraft positions; only its spectator camera changes.

The subsequent crew-lifecycle correction reserves the original four pilot slots. A dead pilot waits for the airframe's availability before normal redeployment, and a live remote infantry soldier cannot be recruited into flight. Grounded nearby boarding remains possible. Missile HUD ammunition is derived from the four hardpoint cooldowns. The final browser check passes missile damage/respawn, stable pilot identities, ammunition bounds, player deployment, airborne exit without remote recruitment, and nearby grounded boarding. The grounded fixture starts a fresh match on dry land, isolating it from missiles still flying after the prior dogfight. The full-match check also records any remote crew recruitment or invalid ammunition.

The final designated-crew match ran 513.44 wall seconds with 20 missile launches,17 hits,12 aircraft losses/respawns (including 2 flight crashes),7 ground-crew shots/6 hit events and 36 blocked-route events. No remote live-pilot recruitment, invalid missile ammunition or browser errors were recorded. Both factions captured the central objective, all 31 Raven NPCs and 32 Ember NPCs traveled over 20m, and restart restored 360:360 tickets. Raven again won; this remains evidence of a functioning match, not balanced factions.

## Validation and performance

Final local suites pass:23 component checks,2 browser workflows (including 15 gameplay assertions and a 90-second64-slot stress run),7 integration checks and 4 controller/layout workflows. The separate vehicle course, aircraft lifecycle and WebKit checks also pass. Concurrent functional runs are not used as performance measurements. Seven deterministic player flight trajectories exactly match approved c0fe228, including keyboard, virtual controller, mouse, boost, stall and terrain crash. Chromium software-WebGL gameplay passes after jump checks were corrected to observe the simulated trajectory rather than one late wall-clock sample.

WebKit26 on Ubuntu passes WebGL2 startup, touch-layout deployment, real scoped FOV, movement through the onscreen stick, pause and enemy spawn in an 844×390 mobile context. World framebuffer is 736×340. This is browser emulation, not physical iPhone Safari or Bluetooth MCON testing. Controller tests use virtual standard-gamepad input; physical devices remain untested.

The GitHub regression run for `dc35bc7` passes build,11 required license notices, component checks and Chromium software-WebGL gameplay ([run 52247185175](https://github.com/zbeucler2018/autumn_front/actions/runs/52247185175)). Exclusive comparative measurements follow below. A scan of 334 new text blobs across the workstream branches found no credential-pattern matches or new blobs above 10MB; this supplements source/license review rather than proving the absence of every possible secret.

The long audio-enabled benchmark also exposed a pre-existing voice-budget bug: Chromium delivered duplicate `ended` events for one source. A controlled native Web Audio replay recorded 100 allocations but101 releases and a final counter of −1. Root added idempotent cleanup to both inherited fighter and positional battle transient sources, preserving their envelopes and routing. A regression explicitly delivers duplicate events and verifies one budget release/disconnection, the 36-transient-source cap and reuse. A30-second native replay then delivered two extra end events but released exactly 100 allocations once each, returned to zero and never went negative. Final development measurements are repeated after this correction; negative approved-build counters are retained as invalid accounting values, not literal active voice counts.

### Exclusive hardware comparison

Measured on RTX4070Ti through headed Chromium/ANGLE OpenGL, at 1280×800 viewport and 544×340 world framebuffer. Both builds use the same bounded profiler, enabled audio,90-second Conquest warmup (10 seconds for flight), and 55-second samples. Only one game browser runs at a time; existing desktop streaming services remain in both runs. RAF is display-capped near 60FPS, so these results do not measure maximum uncapped throughput. Ground-frontline is a camera-only observer at infantry eye height beside the central objective; all actors continue the normal64-slot battle.

| Scenario | Approved p50/p95/p99 ms | Development p50/p95/p99 ms | Development simulation p95 ms | Live NPC range |
| --- | --- | --- | --- | --- |
| conquest-24 | 16.7/16.8/16.8 | 16.7/16.8/16.8 | 1.10 | 19–23 |
| conquest-32 | 16.7/16.8/16.8 | 16.7/16.8/16.8 | 1.20 | 25–31 |
| conquest-64 | 16.7/16.7/16.8 | 16.7/16.7/16.8 | 2.30 | 49–63 |
| fighter | 16.7/16.8/16.8 | 16.7/16.7/16.8 | 1.30 | 22–23 |
| ground-frontline-64 | 16.7/16.7/16.8 | 16.7/16.8/16.8 | 2.00 | 47–63 |

Development64-slot CPU p95: `updateAI` 1.70ms, `AFVehicleAI.update` 0.10ms, `AFAircraftAI.update` 0.10ms, `AFPhysics.step` 0.60ms, `audio.update` 0.10ms, `effects.update` 0.00ms, `draw` 0.80ms. These are inclusive CPU times; draw measures command submission, not GPU execution. They must not be added together.

Across the five development samples, 0 of 16,501 recorded frames exceed 20ms. The64-slot sample's JavaScript heap ranges from 155.4 to 181.0MiB; this is a bounded observation, not proof of an hours-long leak-free session. The corrected transient-audio budget remains 0–33 across sampled seconds; controlled tests separately hit its36-source cap. All benchmark pages report zero browser errors. The earlier approved audio counter can go negative and is not a valid active-source count. Final development gameplay source is `dc35bc7`; later commits add tests, reports and delivery metadata.

The [curated measurements](../../dist/reports/overnight-validation.json) include CPU distributions, slow-frame counts, memory ranges, complete objective changes and the final match's squad/vehicle timeline.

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

## Recommended next pass

1. Instrument collision identities during complete natural ground-crew matches, then add tested traffic avoidance. Do not tune suspension constants from the rejected partial-simulation diagnosis.
2. Address faction balance using repeated seeded scenarios and objective-pressure measurements. Every completed overnight sample favored Raven despite meaningful Ember counterattacks.
3. Playtest the controller layout, aiming latency, audio mix and mobile frame times on the owner's physical MCON/iPhone before claiming those devices are validated.

All eight workstream/experiment branches are pushed for review. Only the reviewed integration branch is intended for the development service; older standalone workstream branches do not include every root integration correction. The draft PR remains unmerged.
