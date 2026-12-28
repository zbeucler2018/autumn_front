# Combined-arms release validation

Release 0.3.0 preserves the existing local `autumn-front-webgl-v0.2.0` infantry release tag. The public baseline is `ad95c356f42f1a2d38e066ef7c08fa9082c4acb4`; the first integrated feature milestone is `d7501b0`; subsequent source milestones are listed in the Git history and the machine-readable evidence. Final validation is performed after integration, not inferred from feature presence.

## Implemented and exercised

- **Tank:** Quaternius CC0 authored model, independent turret and barrel transforms, shared world muzzle for effects/projectiles, cannon recoil, four-contact terrain fit, Rapier obstacle sweep, gunner sight, damage effects and persistent wreck. Analytic geometry checks and actual moving/turning firing checks pass. AI cannon shots converge against the current muzzle position and launch along the shared barrel transform, with ballistic elevation and recoil applied after launch; two off-axis live shell fixtures verify target damage. The previous model has a real historical screenshot; the old detached-muzzle motion bug was not reproduced in a controlled pre-fix recording.
- **Jeep:** shared four-contact pose, stationary/spawn fitting, pitch/roll and slope restrictions. Plane fixtures verify axis/sign conventions; actual W+D driving and a building collision pass. The collision fixture stopped at sweep fraction 0.0395. Friendly crew takeover now places the displaced soldier at a collision-checked local exit, preserving health and ammunition; blocking every exit rejects the handover. This remains custom vehicle handling with collision sweeps, not a new full rigid-body suspension system. An authored graded causeway connects the Ember vehicle park to the road network through the shared visible/physics heightfield. A natural 90-second battle records both Ember ground vehicles reaching Crossroads, without altered slope limits or position overrides. Player driving on that road is checked separately; pose agreement is not a measurement of individual track clearance.
- **Equipment:** independent rifle attachments, ADS alignment, iron/red-dot/holographic/4× sights, actual full-camera magnification, sensitivity scaling, persistent class/loadout choices. Assault heal, Engineer repair/rocket, Support ammunition and Recon observation have distinct effects. Browser checks exercise class tools and deployment compatibility. Engineer NPCs use the same rocket ammunition, cooldown, projectile collision and damage, gated by ordinary visual recognition and fresh line of sight. Both factions and initial/lost wall occlusion are tested. Other class support tools currently require player operation.
- **Deployment:** live battle during death/redeployment and observation; friendly HQ/objective/squad options; blocked or unsafe locations rejected; exactly one ticket charged for a respawn and no extra cost for an observer joining. Actual touch input works in landscape Chromium and WebKit emulation. Controller return from observation and navigation pass.
- **Buildings:** two furnished archetypes with physical door leaves, window openings, structural collision, stairs and upper floors. Direct Rapier/Recast routes traverse both buildings up and down. Actual keyboard movement enters the inn continuously, climbs stairs and operates its door. Production squad traversal is checked separately from the direct route fixture.
- **Awareness:** Yuka memory subset, Rapier line of sight, pixel-size recognition, delayed identification, approximate sound and expiring last-known contacts. Vehicle recognition uses the same standing/crouched silhouette metric, separate first/last contact times and at least one second of observation, with LOS/FOV/range/gap reset tests. Every vehicle shot rechecks silhouette size and field of view, preventing a stale target from bypassing recognition. Five controlled perception cases check recognition, walls and loss of contact. A separate nine-case rendered matrix measures standing/crouched soldiers at 25, 50, 80 and 108 metres plus a marginal six-pixel silhouette. A hard 5.5-pixel geometric floor prevents confidence accumulation from identifying unreadably small targets; repeated same-time calls cannot advance recognition. The fixed 0.1s scan fixture recognizes standing targets at 25m in 0.5s, at 50m in 1.1s, and near six pixels in 1.7s. Ordinary infantry rejects standing targets at 80/108m and crouched targets at 50m. Production scan and aiming cadence adds delay. These are geometric/LOS metrics, not live color segmentation. Unit checks exercise memory, hearing and team/squad separation.
- **Conquest:** Raven/Ember objectives, contested capture, ticket bleeding, paid respawns, four-person strategic assignments, player advance/hold orders, vehicle crews, end statistics and restart. Cannon splash uses an eight-metre radius and bots receive the same two-second respawn protection as the player. Complete autonomous match pairs use normal rules and an idle player; fixed steps are batched to shorten wall time. These are simulation results, not rendering benchmarks.
- **Regression:** actual keyboard/mouse movement, jumping, gunfire/reload, death/redeployment, capture, jeep driving, fighter flight, terrain crash, persistent wreck and restart all pass with no browser console errors. The 29-case BF3 PS3/MCON mapping fixture passes. Flight/missile/cockpit evidence preserves the existing controller; it is not evidence of a new aircraft AI dogfight.

## Final autonomous match measurements

Gameplay source `08daa42a4e0421aedad6b2bc65e534352d746153`; runtime working tree clean at page load. Both matches passed, with no page or console errors. These are accelerated normal-rule simulation runs, not FPS samples. Traveler totals exclude respawn relocation and require more than 20m accumulated physical movement. The idle player is the remaining Raven slot.

| Match | Simulated duration | Raven : Ember tickets | Ownership changes | Respawns | Travelers R/E | Shooters R/E |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 423.4s | 229.9 : 0.0 | 3 | 255 | 31 / 32 | 27 / 25 |
| 2 | 430.6s | 234.2 : 0.0 | 3 | 242 | 31 / 32 | 27 / 25 |

Both final matches favored Raven. The retained preceding pair at `82d42a3` produced one Raven win and one Ember win (474.2s and 537.6s), including an Ember recapture. These small samples demonstrate autonomous play and changing control, not statistically established faction balance. Earlier failed pairs remain available in the aggregate data.

## Final rendering measurements

Source `08daa42a4e0421aedad6b2bc65e534352d746153` on the verified RTX 4070 Ti, headed Chromium, 1280×800 viewport and constant 340-pixel internal rendering height. Each scenario ran alone on the GPU with ordinary damage/respawns. No page or console errors.

| Scenario | Wall sample | FPS | p95 frame | p99 frame | Mean simulation CPU | Mean AI CPU | Precise JS heap |
|---|---:|---:|---:|---:|---:|---:|---:|
| natural-64 | 90s | 60.00 | 16.70ms | 16.80ms | 1.71ms | 1.24ms | 153.7–181.7 MiB |
| close-64 | 30s | 60.02 | 16.70ms | 16.80ms | 1.61ms | 1.16ms | 156.1–181.0 MiB |

Frame and CPU buffers retain the latest 3,600 frames, so the natural battle's frame distribution covers its final approximately 60 seconds. Heap samples cover the full wall interval. AI is included in simulation CPU time; these columns must not be added. Mean CPU draw submission was about 0.79ms in both scenes, not a GPU-duration measurement. The short heap ranges do not establish long-term leak freedom. Close-combat actors are explicitly repositioned for that stress fixture; natural-spawn results are separate.

## Repeatable commands

Run from the repository after `npm ci && npm run build`. The local server must be available; `./launch.sh` starts the existing private-network service. Install browser test runtimes into `.cache/playwright` when needed. GPU measurements require the existing desktop display and should run alone.

```bash
export PLAYWRIGHT_BROWSERS_PATH=.cache/playwright
export DISPLAY=:0
node tests/conquest-parity.mjs
node tests/engineer-ai.mjs
node tests/combat-balance.mjs
node tests/vehicle-perception.mjs
node tests/vehicle-los.mjs
node tests/vehicle-ai.mjs
node tests/vehicle-takeover.mjs
node tests/vehicle-cannon.mjs
QA_SECONDS=90 node tests/vehicle-navigation.mjs
node tests/causeway-player.mjs
node tests/sandbox.mjs
node tests/ai-awareness.mjs
node tests/recognition.mjs
node tests/recognition-render.mjs
node tests/squad-allocation.mjs
node tests/infantry-ai.mjs
node tests/equipment.mjs
node tests/tank-milestone-a.mjs
node tests/ground-contact.mjs
node tests/tank-release-evidence.mjs
node tests/buildings.mjs
node tests/squad-interior.mjs
node tests/ai-perception-browser.mjs
node tests/equipment-browser.mjs
node tests/deployment-lifecycle.mjs --webkit
node tests/conquest-observer-ui.mjs
node tests/bf3-mcon.mjs
QA_SKIP_STRESS=1 node tests/gameplay.mjs
node tests/conquest-release.mjs
node tests/combined-performance.mjs
```

The curated [field report](../../dist/field-report.html) and [machine-readable evidence](../../dist/media/combined-validation.json) include measured frame distributions, subsystem CPU timings, heap samples, complete match outcomes and actual game media. Raw iterative captures/logs remain ignored locally. The aggregate retains the failed two-match candidates at `f605991` and `4a874a8` separately from final release matches, so a successful diagnostic is not substituted for an unfavorable sample. The later 60b7964 and 82d42a3 match pairs are retained as intermediate observations; the final pair snapshots source provenance before page loading. Final pass criteria require completed winner conditions, both factions capturing, at least 24 travelers and five shooters per faction, paid respawns and restart. Accelerated simulation, positioned fixtures and emulated devices are explicitly labelled. Video endpoint displacement counts can include respawn relocation; physical travel evidence comes from per-step match measurements. Short precise-heap samples are not a long-term leak test.

## Remaining limits

Physical MCON and iPhone hardware were unavailable. Bluetooth pairing, real device latency, thermals and Safari GPU behavior therefore remain unverified. Browser emulation does not substitute for those tests.

Tank tracks are static. Ground contact fitting can leave some suspension clearance over irregular surfaces and does not model independent wheels, track links or rigid-body mass transfer. Cannon ammunition remains unlimited with a reload cooldown, accurately shown in the gunner display. No new helicopter/APC, multi-seat transport, human multiplayer or GIS map was added.

Only the inn and farmhouse have full interiors. Their local navigation meshes are static; bots automatically open nearby doors. Cover selection and squad tactics are compact heuristics, not human-level room clearing. Sight fairness is balanced with a representative pixel silhouette rather than a guarantee that every camouflaged target is recognizable in every view. Attachments currently target the approved rifle; other weapons retain existing sights. The 4× optic uses real camera FOV and a scope mask rather than render-to-texture.

No claim is made that every ambitious requirement is complete. The release delivers a coherent tested subset while preserving the approved aircraft and Amber Skies renderer.
