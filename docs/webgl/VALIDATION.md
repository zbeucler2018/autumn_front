# Validation record

Tests ran on box's NVIDIA GeForce RTX 4070 Ti through headed Chromium, ANGLE OpenGL, using the actual WebGL2 game at its private server URL. GPU identity was queried from the browser. The internal render height is normally 340 pixels. These are measured browser frame times, not an extrapolated GPU benchmark.

## Completed match and performance

A 64-combatant match ran to its natural ticket-based conclusion in **454.8 simulation seconds**: Raven 252, Ember 0. The result panel displayed **COAST SECURED**, and the restart button created a fresh 64-combatant match with 360 tickets per side. The test did not accelerate match time, capture rates or tickets. The player was a protected stationary observer; bots and vehicle crews continued real movement and combat. Friendly tank takeover was separately exercised.

Eight non-startup samples measured **56.92–59.75 FPS**, with 95th-percentile frame times at or below **16.8 ms**. The worst sampled frame was **150.1 ms**, during concurrent development/capture activity. JavaScript heap samples ranged **142.5–169.1 MB** and showed garbage collection rather than monotonic growth. There were no browser exceptions or navigation query failures. Vehicle AI fired 346 shots, recorded 114 machine-gun hits and made 11 crew assignments. This full-match soak loaded development commit `a82cc6c` plus the exact working-tree changes recorded in its report; it preceded the final physical-forest revision.

Evidence: [full-match report](../../artifacts/webgl/qa-soak64.json), [result screenshot](../../artifacts/webgl/qa-soak64-455.png), and `tests/soak64.mjs`. An earlier run was interrupted by the command execution lifetime at 300 seconds; it is retained as an interrupted run, not counted as a completed match. The successful run used a durable user service.

## Functional coverage

| Test | Coverage |
| --- | --- |
| `tests/gameplay.mjs` | Startup, keyboard movement, jump, real hitscan firing/reload, timed death/respawn, objective capture and ticket bleed, jeep entry/drive/exit, continuous flight, terrain crash and wreck, result/restart, 90-second 64-combatant stress |
| `tests/physics-probe.mjs` | Rapier capsule movement, ground and wall collision, crouch, vehicle sweeps against terrain/buildings/actors, aircraft ridge collision |
| `tests/navigation-probe.mjs` | Recast path routing around obstacles |
| `tests/vehicle-ai.mjs` | Existing soldiers crew vehicles; autonomous road/water movement and combat; real LOS damage; crew destruction, wreck and reassignment |
| `tests/input-layout.mjs` | 22 checks covering Chromium touch layouts, touch movement/fire/menu, battle-size selection, emulated gamepad actions/disconnect, persistent volume/mute, crouch and jet missiles |
| Damage attribution and turret alignment probes | AI collateral damage does not credit the player; tank muzzle and articulated barrel agree on sloped ground |

Functional tests explicitly label controlled fixtures: teleporting to a test position, positioning a target, injecting fatal damage or exhausting tickets is used to isolate behavior. Such fixture tests are not evidence of a naturally completed match. The separate full-match soak supplies that evidence. Render-review scripts position cameras/entities for inspection; their screenshots are actual game renders, not concept art.

## Device limits

Chromium touch emulation passed at 844×390 and 390×844. A WebKit browser was downloaded into the repository cache, but could not launch because the host lacks its `libevent-2.1-7t64` and `libwoff1` runtime dependencies. No system packages or network security settings were changed. **Actual iPhone/Safari and physical controller hardware remain untested.** Gamepad tests inject a standard mapped controller through the browser API.

## Known limitations

- Handling is custom force/kinematic simulation with Rapier collision queries, not full rigid-body suspension or a high-fidelity aerodynamic solver.
- The underlying heightfield has 16 m sample spacing. Ground props and grading improve local presentation; this is not sub-meter GIS terrain.
- Soldier poses are procedural articulated animation. Buildings provide exterior cover, not traversable interiors or structural destruction.
- Shadows use projected geometry. Vegetation collisions approximate trunks, not individual branches.
- AI is designed for this map; crowded cover and road encounters can produce hesitation and reversing. There are no AI fighter pilots.
- Touch/controller support exists, but desktop keyboard and mouse is the primary verified play configuration.
- No helicopter, carrier, multiplayer, campaign or persistent progression is included.
- The private URL was verified from box through its Tailscale address. A second physical tailnet device was not available for end-to-end testing.
