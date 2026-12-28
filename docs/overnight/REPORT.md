# Overnight development report — in progress

The approved v0.3.0 release remains at c0fe228 on main and its original service. Development is isolated on `overnight/2026-12-28`; draft review: [PR #14](https://github.com/zbeucler2018/autumn_front/pull/14). This document will be finalized after the independent workstreams are reviewed and integrated.

## Shared correctness and validation checkpoint

- Corrected environmental, self and friendly kill credit; projectile sources snapshot firing team/crew.
- Removed live player goals from public sandbox spawning and exact shared contacts for unrecognized silhouettes. Lost targets retain value snapshots. Recognition follows the adaptive world framebuffer.
- Respawn clears stale cover/boarding/aim state.
- Aircraft missile damage and explosions now use actual impact height, rather than ground beneath an aerial hit. A normal Space-launch test against a positioned airborne target reduced its health from330 to38.74 with an explosion at235.64m; player aircraft remained alive. This is a controlled target fixture, not an autonomous dogfight.
- Added deterministic component suites, browser URL isolation, clean-checkout CI, bounded CPU profiling, fixed approved flight trajectories, and separate private development launch/stop commands.
- Local hardware and software-WebGL gameplay regressions pass. Remote CI exposed unsupported ubuntu-latest/Playwright combinations and wall-clock timing assumptions; the runner is pinned to Ubuntu24.04 and gameplay checks wait on simulation progress. Final remote result remains to be recorded.

## Pre-integration match observations

These establish the corrected baseline, not the final integrated build's performance or balance.

| Method | Roster | Duration | Final tickets Raven:Ember | Objective changes | Reinforcements | Activity |
| --- | --- | --- | --- | --- | --- | --- |
| Uninterrupted real-time spectator |24 slots,23 NPCs |450.32s |313.36:0 |5 |Recorded in local report |All23 NPCs traveled over20m |
| Fixed-step scheduling, normal rules |64 slots,63 NPCs |451.75s |212.12:0 |3 |249 |All63 NPCs traveled over20m |
| Fixed-step scheduling, normal rules |64 slots,63 NPCs |446.68s |214.54:0 |3 |261 |All63 NPCs traveled over20m |

Both factions captured the central objective. The real-time match recorded51 soldier deaths and four assigned vehicle crews;10 infantry actors fired recorded primary shots. Crew weapon and rocket activity are separate. Raven won all three samples, so balance is still a concern. Travel excludes respawn relocation. Fixed-step scheduling accelerates execution without modifying rules; it is not an FPS benchmark. Browser errors were absent and restart passed.

## Independent workstreams

Dynamic vehicles, destruction and infantry handling are under active review. NPC/economy, sound and autonomous aircraft will follow as agent slots become available. No prototype is accepted solely because an API or debug command exists. Physical controller/iPhone testing is unavailable; browser input emulation will be labeled separately.

Final frame-time percentiles, integrated match results, playable development URL, curated footage, contribution commits and remaining limitations are pending.
