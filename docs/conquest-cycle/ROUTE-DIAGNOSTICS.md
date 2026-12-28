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
