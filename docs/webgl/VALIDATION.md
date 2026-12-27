# Validation record

**Infantry update:** see [INFANTRY-VALIDATION.md](INFANTRY-VALIDATION.md) for the current rig, controller, physics, browser and performance results. The original release measurements and recordings below are retained as historical evidence; they are not substituted for the new measurements.

Tests ran on box's NVIDIA GeForce RTX 4070 Ti through headed Chromium, ANGLE OpenGL, using the actual WebGL2 game at its private server URL. GPU identity was queried from the browser. The internal render height is normally 340 pixels. These are measured browser frame times, not an extrapolated GPU benchmark.

## Frozen-build regression

The final gameplay/forest build (`0e0c504`) passed the complete functional regression. A 90-second 64-combatant run measured **60.00 FPS**, **16.7 ms p95**, and **16.8 ms maximum** over its latest 3,600 animation frames. The sampled JavaScript heap was **156.7 MB**. Navigation completed 2,141 queries with zero failures; 51 combatants moved during the observation window. This short sample is separate from the longer full-match measurement below.

All eight sampled physical grove trunks blocked repeated capsule movement without penetration. The final battlefield contains 4,681 physical grove trees and 4,763 trunk colliders including authored trees. The indexed obstacle lookup matched the linear implementation at all 12,000 sampled points and ran 73× faster in that specific microbenchmark; this is not a claim of a 73× game speedup.

Evidence: [gameplay regression](../../artifacts/webgl/qa-gameplay.json), [tree collision probes](../../artifacts/webgl/qa-forest-physics.json), [navigation comparison](../../artifacts/webgl/qa-navigation-map.json).

## Completed match and performance

The final forest/gameplay build completed a natural 64-combatant match in **510.28 simulation seconds (8m30s)**: Raven 195.70, Ember 0 (UI rounded to 196–0). The result panel displayed **COAST SECURED**, and the normal restart button created a fresh 64-combatant match with 360 tickets per side. Match time, capture rates and tickets were not accelerated. The player was a protected stationary observer; bots and vehicle crews continued real movement and combat. Friendly tank takeover was separately exercised.

Nine non-startup samples measured **59.986–60.003 FPS**, with 95th-percentile frame times at or below **16.8 ms** and a worst sampled frame of **33.3 ms**. JavaScript heap samples ranged **154.9–179.6 MB**, with repeated garbage collection rather than monotonic growth. There were no browser exceptions or navigation query failures. Vehicle AI fired 302 shots, recorded 64 machine-gun hits and made 12 crew assignments. The test loaded `b8d91d0`, whose gameplay/rendering files match the frozen build `0e0c504`. A subsequent visual-only fix (`a9657b4`) corrected baked grass chunks adding terrain elevation twice; it changes decoration vertices, not physics, navigation, combat or match rules. The corrected renderer passed a separate final 60-second, 64-combatant sample: **59.86 FPS**, **16.7 ms p95**, **100 ms worst frame**, and **161.4 MB JavaScript heap**. There were zero browser errors or navigation failures. See [final visual-build sample](../../artifacts/webgl/qa-release-performance.json) and [60-chunk ground-cover alignment](../../artifacts/webgl/groundcover-alignment.json). The isolated 100 ms hitch is retained in the reported result.

Evidence: [final full-match report](../../artifacts/webgl/qa-soak64.json), [result screenshot](../../dist/media/match-result.png), and `tests/soak64.mjs`. The successful run used a durable user service to avoid the command execution lifetime cutoff. An earlier pre-forest completed match is retained separately in [qa-soak64-preforest.json](../../artifacts/webgl/qa-soak64-preforest.json); it is not the final performance claim.

## Functional coverage

| Test | Coverage |
| --- | --- |
| `tests/gameplay.mjs` | Startup, keyboard movement, jump, real hitscan firing/reload, timed death/respawn, objective capture and ticket bleed, jeep entry/drive/exit, continuous flight, terrain crash and wreck, result/restart, 90-second 64-combatant stress |
| `tests/physics-probe.mjs` | Rapier capsule movement, ground and wall collision, crouch, vehicle sweeps against terrain/buildings/actors, aircraft ridge collision |
| `tests/navigation-probe.mjs` | Recast path routing around obstacles |
| `tests/vehicle-ai.mjs` | Existing soldiers crew vehicles; autonomous road/water movement and combat; real LOS damage; crew destruction, wreck and reassignment |
| `tests/input-layout.mjs` | 22 checks covering Chromium touch layouts, touch movement/fire/menu, battle-size selection, emulated gamepad actions/disconnect, persistent volume/mute, crouch and jet missiles |
| `tests/player-vehicles.mjs` | Actual keyboard boat/tank driving and camera switching, mouse-mounted weapon damage, exit, and boat shoreline stop |
| Pointer-lock regression | Deployment captures mouse, Escape pauses, Resume recaptures, external unlock pauses, automatic respawn retains capture |
| Damage attribution and turret alignment probes | AI collateral damage does not credit the player; tank muzzle and articulated barrel agree on sloped ground |

Functional tests explicitly label controlled fixtures: teleporting to a test position, positioning a target, injecting fatal damage or exhausting tickets is used to isolate behavior. Such fixture tests are not evidence of a naturally completed match. The separate full-match soak supplies that evidence. Render-review scripts position cameras/entities for inspection; their screenshots are actual game renders, not concept art.

## Recorded playthrough

A separate three-minute run drove the player only through emulated standard gamepad inputs. Its steering/aiming agent read game state but did not teleport, change health, grant ammunition, alter tickets or accelerate time. It finished with **3 eliminations, 5 deaths and 550 points**, with natural respawns and no browser exceptions. This is automated play, not a claim of a physical-controller test. The full silent recording remains locally at `artifacts/webgl/controller-playthrough.webm`; the private field report serves a continuous approximately one-minute excerpt. [Run report](../../artifacts/webgl/controller-playthrough.json).

The screenshot gallery uses explicitly positioned inspection fixtures. Its destruction GIF packages 35 actual rendered frames with captured simulation timing. No concept art or retouched imagery is presented as implemented graphics.

## Device limits

Chromium touch emulation passed at 844×390 and 390×844. The original release could not launch WebKit because of missing host libraries. The infantry update supplied those libraries locally inside the repository cache and now passes WebKit mobile startup and touch deployment. No system packages or network security settings were changed. **Actual iPhone/Safari and physical controller hardware remain untested.** Gamepad tests inject a standard mapped controller through the browser API.

## Known limitations

- Handling is custom force/kinematic simulation with Rapier collision queries, not full rigid-body suspension or a high-fidelity aerodynamic solver.
- The underlying heightfield has 16 m sample spacing. Ground props and grading improve local presentation; this is not sub-meter GIS terrain.
- The infantry update replaces procedural soldier parts with a skinned Mint mesh and retargeted animation. Buildings provide exterior cover, not traversable interiors or structural destruction.
- Shadows use projected geometry. Vegetation collisions approximate trunks, not individual branches.
- AI is designed for this map; crowded cover and road encounters can produce hesitation and reversing. There are no AI fighter pilots.
- Desktop Chromium was verified with keyboard/mouse and emulated standard gamepad input. Physical controller hardware remains untested; browser autoplay restrictions can require an initial click or tap for sound.
- No helicopter, carrier, multiplayer, campaign or persistent progression is included.
- The private URL was verified from box through its Tailscale address. A second physical tailnet device was not available for end-to-end testing.

## Private release verification

A clean `npm ci` and build succeeded. After restarting `autumn-front-web.service`, the startup/deployment smoke test passed through `http://127.0.0.1:8787`. Game, field report, credits, baseline and media returned HTTP 200 with correct media types; repository files and preservation backups returned 404. The server listens only on loopback and the existing Tailscale IPv4 address. The gallery video decoded and advanced normally in Chromium. Reports: [HTTP checks](../../artifacts/webgl/private-release-http.json), [media playback](../../artifacts/webgl/media-playback.json).

## Solo sandbox addition

`tests/sandbox.mjs` passed eight browser checks: one player/four distinct uncrewed vehicles; nearby enemy spawn via N; no enemy auto-respawn, ticket loss or timer expiry; pause-menu spawn/resume; clear enemies; sandbox restart; return to 32-combatant Conquest; and no browser exceptions. See [sandbox report](../../artifacts/webgl/sandbox.json).

## Controller-native menus and sandbox

`tests/controller-native.mjs` passed 19 checks using only injected standard gamepad input, with no mouse clicks or keyboard events. Coverage includes menu focus/navigation, sandbox selection, deployment without pointer lock, stick movement, toggle crouch, enemy spawning, pause/clear/resume, disconnect/reconnect, PlayStation labels, jeep deployment, camera switching, exit, mode changes and result restart. The result-screen fixture ends a match explicitly; this is not a natural-match test. Actual rendered menu focus was visually inspected. See [controller report](../../artifacts/webgl/controller-native.json).

## BF3 PS3 / MCON mapping

`tests/bf3-mcon.mjs` passed all 29 checks with an emulated standard-mapped OHSNAP MCON I: shoulder fire/aim, reload, primary/sidearm switching, click-to-sprint, R3 stance, Circle interaction, analog trigger acceleration/reverse, vehicle fire/camera, right-stick jet pitch/bank, left-stick yaw, throttle, toggled afterburner, missiles and ejection. Vehicle positioning and airborne deployment are controlled fixtures. The controller-native menu regression also passed all 19 checks with its updated mappings. The updated input/layout suite passed all 22 checks, including touch layouts, keyboard fallback and settings persistence. No browser exceptions occurred. The rendered MCON field manual was visually inspected. Physical MCON, Bluetooth mode compatibility and iPhone Safari remain unverified. The mapping covers implemented actions; unavailable BF3 actions are explicitly listed in the manual and README.

Evidence: [MCON mapping report](../../artifacts/webgl/bf3-mcon.json), [menu regression](../../artifacts/webgl/controller-native.json). The earlier playthrough recording used the earlier layout; the script has been updated for future runs, but no new natural-match performance claim is made for this input-only change.
