# Conquest development integration — owner playtest

Development branch: `overnight/2026-12-28`, [draft PR14](https://github.com/zbeucler2018/autumn_front/pull/14). Stable main remains `c0fe228a9c27f234e41ab603a268c7f40b2da402`. The annotated v0.3.0 tag and stable service are preserved. Nothing in this report grants gameplay acceptance: only Zack's explicit personal playtest approval can authorize merging main.

Development runs on8788, stable on8787 on the existing private Tailscale host. Development `/field-report.html` contains current media and measurements. Use `launch-dev.sh` / `stop-dev.sh` only from the integration worktree. Repeatable install/build: `npm ci` then `npm run build`. No public listener, firewall or tailnet policy was added.

## What changed this cycle

Compared with frozen cycle baseline `f19d4aa`:

- Infantry presentation smooths actual movement and sprint settling. Viewmodel state resets on spawn and vehicle transitions. Proportional quarter/half/full stick input remains1.125/2.25/4.5m/s. Grounded wall feedback clears blocked velocity while preserving airborne jump travel; the arbitrary1.8-second exemption was rejected. Corrected live tests prove an actual airborne wall contact and physical breach traversal within the original1.8-second window.
- Cover selection uses six local candidates, at most three Recast queries, cooldowns, capsule placement, persistent-world occlusion and complete floor-space paths. Actors cannot masquerade as cover. Suppression follows recent hits instead of indefinitely renewing solely because health is low. Newer local/squad observations remain coordinate snapshots; mounted members no longer anchor on-foot formation arrival. Respawn clears new tactical state.
- Repeated jeep/boat cockpit drawing now restores the caller canvas state. The missing restore previously accumulated a viewport offset until dashboard and HUD disappeared. Authored artwork is unchanged; repeated real Canvas2D raster/state tests cover all three ground interiors.
- Both factions recruit jeeps/tanks under the same policy. The previous Raven-only tank restriction was removed; AI boats are deferred equally. Raised short obstacle probes retain shoreline guards. A crew intentionally holding an objective does not reverse merely because cover is ahead. Existing flooding, impact damage and shared air/ground crew reservations remain.
- Recast rasterizes physical solid boxes, closing a confirmed gap where a4m terrain sample grid missed an actual tree trunk. Rendering, tree collision and map layout are unchanged. Four off-grid/rotated thin-solid paths are traversed by real Rapier capsules. The formerly blocked squad advances beyond the obstruction by60s.

The cycle does **not** retune player ground suspension, replace approved assets or change the aircraft controller. `dist/jet.js`, `dist/render.js`, `dist/world.js`, and `dist/cockpit.js` remain identical to approved main. Existing overnight dynamic suspension, partial destruction, procedural audio and aircraft AI are preserved, not claimed as new work in this cycle.

## Balance investigation

Baseline101/202 normal/swapped cases all favored the western start. Mean initial eastern infantry routes were about29m longer. A center-objective relocation experiment was rejected: it introduced different congestion and did not establish fairer results. Production map, health, damage, ticket costs and bleed rules were not altered to manufacture outcomes.

Final AI/navigation runtime `d657441` was tested in eight full fixed60Hz whole-simulation cases. Later player-only grounded feedback does not run for the inactive observer; final browser/player validation uses runtime `03166c2`. Seed101/202 data were recorded through documentation/test-only head `cb193b1`; holdouts explicitly label the common AI runtime. All eight ended naturally under normal match rules, with no console errors. Raven/Ember wins4/4; western/eastern wins4/4. Six cases have captures by both factions. This is a small diagnostic study, **not** a population balance estimate; seed404 still produces one-sided objective control from either start.

| Seed | Initial sides | Duration | Raven–Ember tickets | Winner | Captures | Both captured |
|---|---|---:|---:|---|---:|---|
| 101 | Normal | 498.98s | 170.45–0.00 | Raven | 3 | yes |
| 101 | Swapped | 587.40s | 0.00–93.39 | Ember | 4 | yes |
| 202 | Normal | 449.43s | 0.00–212.56 | Ember | 2 | yes |
| 202 | Swapped | 585.32s | 98.40–0.00 | Raven | 4 | yes |
| 303 | Normal | 510.60s | 0.00–172.45 | Ember | 4 | yes |
| 303 | Swapped | 495.20s | 192.91–0.00 | Raven | 2 | yes |
| 404 | Normal | 430.62s | 228.00–0.00 | Raven | 1 | no |
| 404 | Swapped | 457.00s | 0.00–212.00 | Ember | 1 | no |

Every case has all63 NPCs travel over20m (64 slots include one inactive player). Between26 and30 infantry actors per faction fired in each case; vehicle weapons are counted separately. All four faction/ground-vehicle combinations participate in the focused natural30-second fixture. Final full matches record7–143 ground weapon shots and meaningful aircraft combat. Support resupply and Engineer activity remain sparse (often zero); Assault healing and Recon observations are common. Class usage is measured, not assumed to be well balanced.

For the paired101/202 cases, aggregate detected stalled-actor time falls from1597.2 to343.7 soldier-seconds. This detector excludes intended aiming/cover/vehicle behavior; it is a congestion indicator rather than proof of flawless navigation. All route queries returned paths, yet physical traffic still can stall: one final case records225 obstacle-recovery attempts. Recovery activation is not successful escape. Advanced vehicle routing and congestion are unfinished.

Methods: scoped seeded RNG around setup/full simulation, all infantry/vehicles/weapons/physics/objectives advance, rendering does not consume that RNG. Side swap exchanges initial HQ/objective ownership/vehicle parks/aircraft positions, retains faction rules and roster. Changing logic changes random consumption; paired seeds are reproducible fixtures, not identical shots across builds. Baseline vehicle eligibility itself was asymmetric. No performance claims derive from accelerated or concurrent matches.

Compact timelines and telemetry: [baseline](../../dist/reports/conquest-cycle/baseline.json), [paired final](../../dist/reports/conquest-cycle/final-seeded.json), [holdouts](../../dist/reports/conquest-cycle/final-holdout.json), [rejected center experiment](../../dist/reports/conquest-cycle/centre-experiment.json), [intermediate](../../dist/reports/conquest-cycle/integrated.json), [intermediate holdouts](../../dist/reports/conquest-cycle/integrated-holdout.json), [tactics-only ablation](../../dist/reports/conquest-cycle/tactics-only.json).

## Review and ownership

Luna implementation/review work used separate branches/worktrees. Integration owner reviewed and returned weak patches before acceptance:

- [PR15](https://github.com/zbeucler2018/autumn_front/pull/15), infantry: presentation and lifecycle handling; separate QA corrected retained first-frame sprint state. Ground-contact follow-up `f4dd317`; integration test correction `73ce775` ensures the jump event is actually consumed and height increases.
- [PR16](https://github.com/zbeucler2018/autumn_front/pull/16), tactics: shared contacts and cover; root hardened query budgets, geometry validation and respawn reset. Tests strengthened in `626d8ab`.
- [PR17](https://github.com/zbeucler2018/autumn_front/pull/17), vehicles: symmetric eligibility/probes; root holding-crew guard `461a446`, independently reviewed. Its test fails before the guard and passes afterward.
- [PR18](https://github.com/zbeucler2018/autumn_front/pull/18), navigation: source diagnosis and real-solid rasterization `3b785c4`; physical building fixtures corrected in `c7bc1be`. Old building tests expected entry through reset-closed doors and skipped bot door updates. Corrected tests use real interaction/animation and preserve closed-door collision and all floor/route assertions.
- Capture agent: actual browser footage and camera-only observer recordings; initial arrangements and accelerated setup disclosed in evidence metadata.

Feature branches target development only. PR14 remains draft/unmerged. All six earlier inline review threads retain their fixing replies and remain unresolved for independent external review. None was silently closed as acceptance.

## Dependencies and limits

Existing Rapier0.21, Recast0.44, Yuka and gl-matrix are retained. The navigation fix uses the existing Recast geometry pipeline; movement uses the existing Rapier controller. No new framework, asset pack or audio/music source was added. [Credits](../../CREDITS.md) and existing license notices remain authoritative.

This is a development playtest, not a commercial-quality completion claim. Tracks remain static; suspension uses four rays to approximate a tracked chassis. Ground crews can oscillate or congest. Partial authored destruction has bounded rubble, not structural collapse. Prone, vaulting, ragdoll death, falling trees, multi-seat transport and advanced air/ground coordination remain deferred. No new map, multiplayer or progression system was added. MCON/iPhone checks are browser emulation; physical device feel/performance requires owner testing.

[Short owner playtest checklist](PLAYTEST.md). Measured validation and media are recorded below.

## Uninterrupted observer matches

All three ran ordinary RAF simulation with64 slots, one inactive observer, no fixed-step acceleration or forced outcome. Each passed the unchanged bidirectional-capture,70%-participation, clean restart, no remote boarding, valid ammo and zero personal NPC-healing-credit checks. All63 NPCs exceeded20m travel. All three favor Raven; this is explicitly weaker balance evidence than the side-swapped seed study.

| Run | Recorded source head | Simulation | Wall time | Raven–Ember | Soldier deaths |
|---|---|---:|---:|---:|---:|
| natural-1 | `aa63b08` | 648.23s | 663.47s | 8.38–0.00 | 370 |
| natural-2 | `626d8ab` | 616.18s | 633.53s | 0.30–0.00 | 380 |
| final-natural | `2351380` | 488.97s | 498.67s | 180.78–0.00 | 289 |

The final observer uses final AI/navigation runtime d657441, before the later player-only airborne feedback and ground-cockpit state fixes. Those do not execute for the inactive on-foot observer. The final whole validation suite tests those player/presentation changes. Natural observation is not an FPS benchmark because other functional browsers were running. Full tickets, captures, crews, squad assignments, class usage and restart records are in natural.json.

## Repeatable validation commands

From the integration checkout, with the development server running:

```sh
npm ci --no-audit --no-fund
npm run build
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 npm run test:all
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 npm run test:webkit
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 node tests/aircraft-browser.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 AF_COMBATANTS=64 QA_REPORT=artifacts/conquest-cycle/live-repeat.json node tests/conquest-live.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 AF_SEEDS=101,202 QA_REPORT=artifacts/conquest-cycle/seed-repeat.json node tests/conquest-seeded.mjs
```

Repeat303/404 via `AF_SEEDS`. Run performance only after all other capture/game browsers close:

```sh
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright AF_URL=http://127.0.0.1:8788 AF_EXCLUSIVE_GPU=1 AF_GROUND_VIEW=1 QA_REPORT=artifacts/conquest-cycle/performance-repeat.json node tests/overnight-performance.mjs
```

Raw artifacts remain ignored locally. Compact machine-readable evidence and curated recordings are committed. Current videos are silent browser captures. The infantry GIF is a still slideshow; the jeep comparison GIF is sequential video-derived paired frames. Capture fixtures and pointer-lock accommodation are documented in `dist/media/conquest-cycle/manifest.json`. No physical input hardware or synchronized new audio recording is claimed.

## Final regression validation

Frozen gameplay runtime **03166c2ccde9e360486329c04046be821e31f74f** passed the complete local suite: **31 component workflows, 2 browser workflows, 4 controller/layout workflows and 14 integration workflows**, plus all 11 distribution/license notices. The seven golden player-flight trajectories match approved c0fe228. Separate desktop WebKit touch emulation and aircraft lifecycle/takeover checks passed without browser errors. Source [GitHub CI](https://github.com/zbeucler2018/autumn_front/actions/runs/52342782087) passed build, licenses, component tests and software-WebGL gameplay.

Actual Rapier checks include vehicle flooding/impact/wreck/respawn, stationary holding crews, thin-obstacle traversal, infantry wall contact, airborne contact and a destroyed-wall passage. Browser tests cover optics, door/stair traversal, navigation rebuilds, cover, class support, reinforcement authorization, vehicle cannon origins and aerial impact. Assertions were retained or strengthened. The first integrated breach failure was fixed by limiting velocity feedback to grounded contact; the original 1.8-second traversal deadline remains.

[Machine-readable validation](../../dist/reports/conquest-cycle/validation.json) records every workflow result and duration. Controller tests inject browser gamepad input; WebKit runs on desktop Linux. Neither is physical MCON, Bluetooth or iPhone acceptance.

## Current gameplay media

[Infantry firefight](../../dist/media/conquest-cycle/integrated-infantry-firefight.webm), [jeep drive/interior](../../dist/media/conquest-cycle/integrated-jeep.webm), [tank drive/gunner](../../dist/media/conquest-cycle/integrated-tank.webm), [combined-arms observer](../../dist/media/conquest-cycle/combinedarms-64-observer.webm) and [jeep comparison GIF](../../dist/media/conquest-cycle/jeep-before-after-dashboard.gif) are actual browser captures. Runtime is 03166c2, verified against the served build metadata before capture; the baseline is f19d4aa. Videos are silent. The comparison GIF uses sequential paired video frames; the infantry GIF is a still slideshow. The observer clip has accelerated setup followed by ordinary RAF observation and is not a full-match recording.

[Capture manifest](../../dist/media/conquest-cycle/manifest.json) records fixture positions, input accommodations and limitations. Prior destruction, dogfight and sound evidence remains available in the historical overnight field report and is not relabeled as new cycle footage.

## Exclusive desktop performance

Runtime03166c2, actual NVIDIA RTX4070Ti via headed Chromium ANGLE/OpenGL. All other game browser/capture sessions were closed. A normal 64-slot observer battle used a ground-level camera at the central front, with audio enabled: 90-second warmup followed by 55 seconds of ordinary RAF simulation, 3,300 measured frames, 1280×800 viewport and **544×340 internal rendering**.

- Frame time p50/p95/p99: **16.7 / 16.8 / 16.8ms**; mean16.666ms, maximum16.8ms. Zero frames over20/33.334/50ms. This is display-capped approximately60FPS, not uncapped throughput.
- Inclusive simulation CPU p95: **2.8ms**; AI2.0ms, Rapier world step0.7ms, draw submission1.3ms. These nested timings must not be summed and do not measure GPU execution.
- Alive NPCs51–63, occupied vehicles3–6, procedural voices0–23 against a36-voice cap. Sampled JS heap162,928,282–197,702,729 bytes (~155–189MiB); this short sample does not prove leak-free overnight operation.
- Zero browser errors. Navigation recorded zero failed queries; initial/rebuild stats include a795.7ms mesh build outside the steady-state frame sample. Loading and rebuild stalls require separate budgets.

[Full performance data](../../dist/reports/conquest-cycle/performance.json) includes subsystem distributions and per-second samples. The prior f19 sample was16.7/16.7/16.8ms and simulation p95 2.0ms, but separate unseeded battles are not an isolated causal benchmark. Rendering stayed within the sampled display interval; simulation cost increased. Wider maps, prolonged destruction, physical mobile and subjective controller feel remain unverified.
