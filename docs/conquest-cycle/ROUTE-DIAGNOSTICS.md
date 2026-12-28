# Reproduced tree-route obstruction

Read-only diagnosis on runtime `626d8ab`, seed202 with swapped initial deployment. No runtime changes, parameter overrides, or performance measurements.

Run from repository root:

```sh
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/route-diagnostics.mjs
```

The harness starts a loopback-only temporary server on8795, closes it and Chromium afterward, and writes ignored JSON under `artifacts/conquest-cycle/`. `AF_URL` can instead select an existing server; `AF_SECONDS` and `QA_REPORT` customize the observation. Default240 simulation seconds use ordinary fixed1/60 whole-simulation seeded steps. Movement wrappers call the original controller unchanged; queries only observe geometry. No screenshots or frame-rate claim.

## Evidence

The240-second replay recorded299 movement samples without browser exceptions. The65-second corroboration recorded37 samples and identifies the static collider through the map obstacle list.

At51.233s, soldier `s19` was at(-212.0068,18.2542,-22.6927). Its requested movement was approximately(0.0000555,-0.005,-0.0600)m. Rapier returned approximately(0.0000956,0.0001000,-0.00000018)m with grounded=true. Its next route point was(-212,17.3008,-30), about7.3m ahead: this is not final-waypoint overshoot or intentional stopping.

The capsule cast identifies `obstacle-1996`, a physical `tree-trunk` at(-212.4153,-23.5163), width/depth0.87699m, height12.7562m. Its collision normal points north (+Z), opposing the requested southward movement. Fellow soldiers s17/s21 subsequently crowd the same obstacle. Replanning and unstick jumps retain the crossing route; s17/s19 remain there through the240-second observation.

Terrain gradients are only approximately0.01988 X and0.00949 Z. Downward ray terrain normal Y=0.999888; the bilinear versus physical surface difference is approximately2.4cm. These do not explain the horizontal stop. No building change is implicated.

## Root cause and narrow recommendation

The central nav source uses a4m grid and removes a cell only when one of its vertices falls inside a padded obstacle. For this trunk, all four enclosing vertices(-214,-26),(-210,-26),(-214,-22),(-210,-22) are unblocked, even though its center is blocked. The padded halfwidth is1.4385m; the nearest grid X is1.5847m away. Both terrain triangles survive and Recast creates a corridor through a real solid.

Correct the source geometry's footprint representation, rather than changing collider size, soldier stats, objective position or jumping. Candidate implementation: conservatively reject triangles/cells whose footprint intersects a padded solid, using the existing spatial index and an explicit overlap test; alternatively rasterize actual obstacle geometry. A global padding increase risks unnecessarily closing passages and is not proposed as an untested fix.

Acceptance requires this exact replay to physically pass the trunk and continue toward the squad approach, with route segments clear of solids, plus existing building/door and narrow-passage regressions. The diagnostic has not implemented or validated a correction; integrated match validation remains necessary after any runtime change.

## Bounded prototype (separate review branch)

The subsequent prototype adds12 triangles per in-bounds non-interior solid to the central Recast input. Geometry uses the same dimensions, heading and base height as Rapier; existing terrain masking, obstacle index semantics and local interior generation remain unchanged. Recast now rasterizes solids between terrain samples, then applies its existing radius erosion. Visible trees and collision are unchanged.

Validation:

- `node tests/navigation-thin-obstacles.mjs`: four off-grid/edge/corner/rotated thin-solid fixtures generate detours that real Rapier bot capsules physically complete. A10m-wide corridor remains open. The existing coarse source mask already loses some narrower exterior passages; this prototype does not claim to repair that separate limitation.
- `node tests/navigation-probe.mjs`: building detour and12,006-point equivalence against the old linear obstacle index pass.
- `QA_EXPECT_CLEAR=1 AF_SECONDS=65 node tests/route-diagnostics.mjs`: asserts both s17/s19 physically travel beyond Z=-70 by60s; passes. A separate180s run has no browser exceptions or failed navigation queries. At60s s17 is(-213.0,-97.1), s19(-215.4,-101.1); by90s both have advanced toward the second flank. No soldier enters the former12m hotspot because the new route avoids it. This is functional simulation evidence, not FPS or a complete match.
- Existing `tests/buildings.mjs` cannot serialize its circular diagnostic part/obstacle references. `tests/navigation-buildings.mjs` runs its assertions unchanged while omitting those fields from JSON. The test fails entry-path and has incomplete farmhouse routes on BOTH baseline626d8ab navigation and prototype, with exactly identical positions, waypoint counts and travel. Inn upper/lower bot routes complete on both. Thus building regression is not green, but these failures are demonstrably pre-existing. `QA_BASELINE_NAV=1` intercepts only navigation.js with baseline source for this comparison.

All browser/server processes started by the completed harnesses are closed. Prototype requires review and complete integrated validation; no balance outcome or release-readiness claim.

## Building fixture correction

The earlier failures were traced to door lifecycle, not terrain or nav geometry. `setupMatch` now resets all doors closed; the older fixture assumed open doors and omitted building updates during bot movement. The corrected original `tests/buildings.mjs` awaits navigation reset, uses real interaction and animation to open/close the inn door, and ticks `AFBuildings.update` while bot capsules traverse routes. Circular metadata is reduced to scalar snapshots at report construction; no global JSON override is used. Browser cleanup runs even on failure.

Corrected tests pass with both baseline626d8ab navigation and this prototype: entry localZ=-1.593, closed-door stop=-6.455; inn ascent/descent10/10 waypoints, farmhouse ascent/descent14/14. Farmhouse movement uses normal automatic bot door opening. All existing collision, stair-height, window and full-route assertions remain. No runtime change was required for this correction.
