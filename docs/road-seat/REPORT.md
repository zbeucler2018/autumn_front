# Road alignment and jeep occupant corrections

Development only, draft PR #14. Baseline reproduction: `5915c17`. Approved main and the v0.3.0 release remain unchanged. This report supplements the earlier Conquest report; it does not supersede that report's balance and feature limitations.

## What changed

**Roads:** the old eight-subdivision, centerline-height ribbons could float up to 9.33 m above the physical terrain at a shoulder. Ordinary roads and the runway now use a bounded 2048 × 1440 material mask on the existing terrain triangles. The mask unions carriageways and shoulders, rounds polyline bends and suppresses paint at intersections. Terrain heights, normals, LOD geometry, collision and navigation remain unchanged. There is no road deck to drive through, no artificial vehicle elevation and no extra road colliders. Existing dithering, lighting, haze and vegetation are retained.

The map's causeway is graded terrain, not an elevated bridge. The road API rejects elevated/deck descriptors: a future bridge must supply separate structural geometry and explicit Rapier collision. This change does not introduce a bridge implementation. Near-camera terrain/physics agreement is tested; distant coarse terrain continues using the existing LOD approximation.

**Occupants:** `AFSeats` supplies vehicle-local pelvis positions and orientations, composed with the full chassis heading, pitch and roll. The renderer derives the mesh origin from the actual sampled pelvis. Seat-specific two-bone adjustments rotate skinning frames as well as moving joints; arm and leg lengths are preserved. No legs are hidden, character assets replaced or chassis raised.

The jeep driver and passenger anchors are defined; per-vehicle seat tables support additional mounts. Player and NPC drivers use the same rendering path. Passenger transport gameplay and other vehicle interiors are not newly implemented. Driver wrists reach the steering-wheel envelope; finger articulation and steering-wheel-following hand animation remain limited by the existing animation asset.

Entry/exit blends world position, orientation and the composed character pose. Rapid reversals replace the previous proxy instead of creating duplicates. Entering a vehicle without an authored visible seat clears the previous proxy. Dead actors do not leave a live transition ghost. Existing valid exit placement and collider enabling remain authoritative.

## Review and tests

Independent Luna work used separate `fix/road-material`, `fix/vehicle-seat-anchors` and `fix/road-terrain-alignment` worktrees. Integration rejected centerline-only road subdivision, translation-only limb fitting, copied-math tests and fixed machine paths. Independent review identified and verified fixes for duplicate proxies and a 28 cm rapid-reversal limb snap.

Key commits: `cb6d44d` seat fitting; `64c4eb8` terrain road material; `ccd3eac` real road/physics regression; `be93155` actual character draw uniforms; `8e6b7d4` composed-pose lifecycle; `8062e4f` independent pose continuity regression.

- Road regression: 2,961 actual Rapier rays across six roads and runway, sampled longitudinally at ≤8 m and at seven cross-width bands. Rendered heights use readback of the actual GPU terrain vertex/index buffers. Maximum disagreement: 0.0000153 m. No extra road colliders or ribbon meshes. Tests explicitly limit this comparison to the near 16 m terrain grid.
- Mask regression: actual Canvas raster channels, intersections, shoulders, paint, rounded bends and unsupported bridge rejection; real WebGL shader/texture initialization and LOD boundary captures.
- Character regression: CPU skinning of the actual authored mesh across all 41 driving frames. Lowest skinned point is 0.83266 m in jeep coordinates, above the raised footwell at 0.7885 m. The original 160 cushion-contact vertices reach 0.97744 m against the cushion at 0.9784 m. Arm/leg segment lengths are unchanged.
- Production draw uniforms: full chassis/seat matrix and pelvis alignment checked; ordinary infantry remains yaw-oriented.
- Pose reversal regression: all 22 actual animated joints and skinning matrices remain continuous at entry/exit reversal; maximum initial world-joint difference below 0.00000003 m. Following frames are finite and bounded.
- Live player/NPC recruitment, takeover and exit capture confirms correct occupancy and re-enabled NPC collider, without browser errors.

Frozen runtime for final validation: `ad919d9a84a700598feb3a87b65242531a2ddf25` (later commits add evidence and documentation only). Final local validation: **57/57 workflows pass** (35 component, 2 browser, 4 controller/layout and 16 integration), plus all four separate desktop WebKit touch checks. All seven golden flight trajectories match. The distribution check passes all 11 required notices. See [machine-readable results](evidence/validation.json), [road physics](evidence/road-physics.json) and [mask/WebGL results](evidence/road-report.json).

## Evidence and reproduction

The development `road-seat-report.html` contains before/after screenshots, GIFs and full WebM captures. Initial vehicle/actor placement and external observer cameras are fixtures. Subsequent road traversal uses ordinary keyboard input, RAF and real Rapier simulation; motion is not replayed or prescribed. NPC recruitment and player takeover use the actual gameplay APIs. Recordings are silent browser captures, not audio evidence or performance measurements. The uphill fixture demonstrates slow climbing on the existing suspension; this patch does not retune vehicle handling.

```sh
npm run build
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 npm run test:all
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 npm run test:webkit
AF_CAPTURE_LABEL=after AF_URL=http://127.0.0.1:8788 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/road-seat-capture.mjs
AF_CAPTURE_LABEL=after AF_URL=http://127.0.0.1:8788 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/road-seat-npc-capture.mjs
```

No new third-party runtime dependencies or assets. Existing Rapier, gl-matrix, soldier and jeep assets and their credits are retained. Research and architectural rationale are in [PLAN.md](PLAN.md). Browser controller/touch and desktop WebKit checks are not physical MCON/iPhone tests. No merge into main or resolution of review threads is authorized by these results.

## Owner playtest

1. In Solo, drive the jeep uphill and downhill, then cross the coast road from the meadow. Repeat the crossing on foot and in the tank.
2. Inspect the occupied jeep from both sides and on a slope. Both boots should stay inside the hull; the body should tilt with the chassis.
3. Exit, reenter quickly, and take over a friendly NPC jeep. Watch for duplicated actors, snapping limbs or blocked exits.
4. Fly the fighter and confirm the approved handling and world appearance. Leave acceptance feedback on PR #14; stable main remains the personal-playtest gate.

Media can be rebuilt with `python3 tools/road-seat-media.py` after captures. This offline curation tool requires Pillow and the Playwright-bundled ffmpeg executable; neither is a new game runtime dependency.

The tested gameplay source also passed [GitHub Game regression CI at 64089ee](https://github.com/zbeucler2018/autumn_front/actions/runs/52362848714). Later report-only commits do not change the runtime.

## Exclusive performance sample

Actual RTX 4070 Ti, headed Chromium, 1280 × 800 display and **544 × 340 internal**. A natural 64-slot Conquest battle runs for 90 seconds before a 55-second ground-frontline observer sample. No other task capture/test browser is active; audio is enabled.

- 3,301 frames: **p50 16.7 ms, p95 16.7 ms, p99 16.8 ms**, maximum 16.8 ms; zero frames over 20 ms.
- 52–62 living NPCs during sampling; roster size remains 64 combatants including the player.
- Inclusive simulation CPU p95 2.8 ms; Rapier step p95 0.7 ms; AI p95 1.9 ms; draw-submission CPU p95 1.3 ms. These are not GPU timer queries and inclusive costs must not be added together.
- No browser errors. Display-capped approximately 60 FPS; this short sample is not a long-term memory guarantee, physical-mobile benchmark or uncapped throughput claim.

[Raw performance report](evidence/performance.json). All seven golden aircraft trajectories also pass; flight equations and aircraft/cockpit assets are unchanged.
