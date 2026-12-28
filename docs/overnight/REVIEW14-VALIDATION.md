# PR #14 review corrections — 28 December 2026

This follow-up addresses all six inline findings against `d82c48d`. It remains on `overnight/2026-12-28`; the approved main branch and `autumn-front-webgl-v0.3.0` release are unchanged. Review threads remain unresolved for independent review. No renderer, terrain material, fighter geometry or player flight equation was changed.

## Findings and fixing commits

| Finding | Final implementation | Regression evidence |
| --- | --- | --- |
| P1 dynamic vehicle hazards | `cf3818b`, `1592dad`, hardened in `2620684`: shared post-Rapier water and contact-normal impact policy for player and NPC jeep/tank; production wreck/respawn reset | `dynamic-hazards.mjs`: real matching heightfields, actual shore entry, low/high wall contact, continuous-contact debounce, suspension, dry rollover, bridge, tangential/co-moving contacts, crew death and 35-second respawn |
| P1 observer class equipment | `12d9420`, expanded in `ea19c83` and `092222f`: equipment active in play/deployment, inactive in menu/pause/end | `equipment-review.mjs`, `review14-browser.mjs`: mode switches preserve cooldown and healing; full natural matches below |
| P2 reserved pilots | `1ee8d77`, hardened in `924071c`: shared recruitment/boarding contract, persistent designated air slot, stale ground request cleanup | `crew-reservations.mjs`: live on-foot pilot beside tank/jeep, death/respawn, takeover, reboarding and unique occupancy; `aircraft-browser.mjs` exercises actual game lifecycle |
| P2 personal healing score | `12d9420`, expanded in `ea19c83` and `092222f`: only player-owned station healing another friendly actor credits personal points | `equipment-review.mjs`: both NPC factions, player ally, self-only, pulse cadence; browser observer healing gives no personal points |
| P2 atomic reinforcement | `092222f`: authorize/charge before actor or collider mutation; reject exhausted, duplicate and completed-round requests | `respawn-authorization.mjs` and `review14-browser.mjs`: player/bot both orders, one/zero/fractional tickets, no mutation or collider activation on rejection, duplicate tokens, timeout/depletion, initial/sandbox/spectator exceptions |
| P2 class loadouts | `12d9420` and `092222f`: class definition resolves primary before equip; selected player weapon retained | All four classes, both factions, initial deployment and respawn; actual 64-slot browser roster validation |

`842c66c` adds these checks to the standard suite and records observer support telemetry. The original failures were reproduced before fixing: unauthorized second reinforcement, reserved on-foot pilot recruited by ground AI, and dynamic lake entry failing to disable propulsion. Initial agent physics fixtures were rejected because their terrain callback disagreed with the collider and fixtures overlapped; the accepted tests use isolated real Rapier worlds and production damage/respawn.

## Review and validation

Luna agents independently implemented equipment, vehicle-hazard and reservation work in separate branches/worktrees. The integration owner reviewed and hardened the changes. A separate Luna read-only review of the integration worktree found no remaining blocker in atomic reinforcement or dynamic hazards; the reservation agent reviewed the final integration policy and reran its focused tests. This internal review does not replace the requested independent PR review, and no thread was resolved.

The complete `npm run test:all` passed: license checks, 27 component tests, 2 browser workflows, 4 controller/layout workflows and 8 integration workflows. The browser gameplay workflow includes a 90-second 64-slot stress run. All 25 new real-browser review assertions passed. Seven deterministic player flight trajectories continue to match the approved release exactly.

Separate actual-browser aircraft lifecycle, desktop WebKit touch-context and vehicle proving-course checks passed and are recorded in the [curated evidence](../../dist/reports/review14-validation.json). The aircraft fixture recorded five launches, two hits and two losses/respawns, with stable designated pilots through player takeover, airborne exit and nearby grounded reboarding. The jeep completed all five course checkpoints using normal keyboard input in 16.32 simulated seconds, then cleaned up all course colliders. Browser gamepad and touchscreen emulation do not constitute physical MCON or iPhone testing.

## Natural Conquest and performance

Two uninterrupted real-time observer matches ran at source `842c66c`, with no forced ticket drain, invulnerability, objective ownership overrides or accelerated simulation. They ran concurrently for functional validation, so their wall times are not performance measurements.

| Run | Simulated duration | Final Raven:Ember tickets | NPCs traveling >20m, Raven/Ember | Reinforcements | Medical uses, Raven/Ember | Health restored, Raven/Ember | Personal healing points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 437.85s | 237:0 | 31/32 | 244 | 24/26 | 595.4/826.2 | 0 |
| 2 | 437.88s | 244:0 | 31/31 | 236 | 22/26 | 502.0/1178.8 | 0 |

**Both natural-match acceptance runs failed the unchanged bidirectional-capture requirement.** Raven took the central objective once and held it; Ember never captured an objective. Both matches ended naturally, restored 360:360 tickets on restart, and reported no browser errors, remote boarding or invalid ammunition. Class support is demonstrably active while observing, but these results do not establish fair faction balance. They reinforce the need to review faction deployment, routes and class/loadout balance before merging. No assertion was weakened to turn these failures green.

Recon uses were 24/26 and 31/30 by faction; the second run also recorded one Raven engineer action. No supply-cache activation was observed. Each match recorded 17 autonomous missile launches, 15 hits, 11 aircraft losses and 10 aircraft respawns. Ground crews recorded 8/16 shots across the runs, with 29/67 blocked-route events. This is bounded telemetry, not a claim of sophisticated tactics or solved congestion.

The exclusive RTX 4070 Ti ground-frontline sample used a 64-slot battle at 544×340 internal resolution and a 1280×800 viewport, with 90 seconds of warmup and 55 seconds of measurement after other game browsers closed. Across 3,301 frames, p50/p95/p99 were **16.7/16.7/16.8ms**, with zero frames over 20ms and no browser errors. There were 49–62 live NPCs across sampled seconds. Simulation CPU p95 was 2.0ms, physics 0.5ms and infantry AI 1.4ms. These inclusive CPU costs must not be added together; display-capped frame timing is not maximum throughput or a mobile benchmark. The prior overnight ground sample reported 16.7/16.8/16.8ms; this bounded run shows no observed frame-time regression, not a statistically significant speedup.

## Limitations

- Water follows this map's sea-level surface; this is not a general enclosed-water-volume system.
- Ground recovery is an explicit dry rollover action, not underwater rescue or health restoration.
- Two natural matches are a regression sample, not statistical evidence of faction balance. Existing route congestion and tactical limitations remain outside these six corrections.
- Physical controller/iPhone testing remains unavailable. No new asset or dependency was introduced.

GitHub CI for the tested source passed build, licenses, all component tests and software-WebGL browser gameplay: [run 52317956835](https://github.com/zbeucler2018/autumn_front/actions/runs/52317956835).
