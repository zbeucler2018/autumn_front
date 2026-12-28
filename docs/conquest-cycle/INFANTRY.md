# Infantry feel polish and QA follow-up

The approved soldier, rifle and optic geometry remain on the existing Amber Skies renderer path. `dist/infantry-handling.js` adds a presentation filter: speed eases toward physics-owned travel speed, acceleration reports its rate of change, and momentum drives viewmodel bob and sprint settling.

The pass also changes `updatePlayer` collision feedback: when actual horizontal travel is less than 75% of the attempted travel, stored horizontal velocity adopts the resolved movement only when grounded before and after the sweep. Airborne contact remains physically collision-bounded without erasing jump momentum. A player pushing into a wall therefore sheds blocked momentum. Input magnitude is applied once, preserving quarter/half-stick movement and normalized diagonals. Physics still advances at the production fixed 1/60-second step. Scaling acceleration by dt does not guarantee identical collision/contact behavior at other physical step sizes.

`dist/viewmodel.js` consumes momentum for bob and sprint transitions. These change the visible weapon pose and its projected visual muzzle. The camera aim ray and gameplay recoil parameters are unchanged. Existing reload, ADS, controller/touch paths and authored optic meshes remain in use.

Independent QA reproduced retained sprint pose on the first respawn frame: the handling momentum had reset to zero, but the renderer's separate cache still held a sprint value of approximately 0.846. The cache now belongs to a specific player, spawn, vehicle and boarding transition. The first respawn and exit frames reset it even when no weapon draw occurred during the vehicle interval. This is a presentation-state correction, not a change to vehicle handling or weapon damage.

## Repeatable checks

Run against this worktree's running server:

```sh
node tests/infantry-polish.mjs
PLAYWRIGHT_BROWSERS_PATH=/path/to/playwright-cache AF_URL=http://127.0.0.1:8792 node tests/infantry-movement-live.mjs
```

The live harness pauses autonomous gameplay between explicitly positioned fixtures and advances production `updatePlayer`, the real Rapier controller, and presentation updates at 60 Hz. It directly supplies pad/touch input state; it does not emulate physical controller hardware or touch gestures. It checks:

- Quarter/half/full input ratios, physical travel speed, diagonal clamping and touch magnitudes.
- Held-input wall velocity below 0.1 m/s, capsule center before the near wall face, and negligible blocked walk-animation travel.
- Real `damageEntity` and `spawnSoldier` transitions, with zero stored movement and zero first-frame sprint pose after respawn.
- Real vehicle entry/exit, no on-foot update displacement while seated, cleared exit velocity, restored walking, and zero first-exit sprint pose after skipped vehicle draws.
- Production viewmodel sprint state and ADS settling, including finite visual muzzle projection.
- Browser page exceptions and console errors.

Separate 30/60/120 Hz transient checks exercise only the presentation filter's acceleration and braking. They do not substitute for physical movement tests. The older `infantry-polish.mjs` is also a helper-level presentation test; it never invokes physics.

## Scope of the evidence

The strengthened harness passed on the reviewed branch: quarter/half/full speeds were 1.125/2.25/4.5 m/s; held-wall stored speed was about 0.023 m/s with capsule center x≈1.415 against a wall whose near face is x=1.8. First respawn and exit sprint poses were zero; ADS sprint pose settled below 0.007 after 0.6 seconds. These are controlled functional observations, not performance measurements or owner visual acceptance.

Actual jump/ceiling/crouch-clearance, stair and slope behavior remain covered by their separate physics/integration probes. This harness does not establish every optic's pixel alignment, native Gamepad polling, physical iPhone/MCON behavior, or appearance during a full live match. Existing optic/controller tests and visual review remain necessary for those claims.

Integration follow-up: initial unrestricted feedback stalled the live rubble course. Grounded-contact gating passes the original1.8-second traverse, alongside frozen baseline. The jump-wall fixture now emits `pressed.add('Space')`, asserts height gain and airborne contact, then grounded zero velocity; merely setting the held key was rejected as an ineffective test.
