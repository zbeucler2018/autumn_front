# Gameplay quality candidate

Comparison baseline: `38f7317`; recoverable local tag `checkpoint/gameplay-quality-38f7317`.

Main/8787 and overnight/2026-12-28/8788 remain frozen. Candidate branch is development/gameplay-quality and uses private port 8789. No merge or gameplay acceptance is implied.

## Ownership and gates

1. Luna attachment sockets: viewmodel, asset socket metadata, optic metadata; production transform and visual checks. Mandatory rail contact before delivery.
2. Luna infantry: ground player movement, handling, characters and weapons; preserve seated poses and flight branches; real controller/contact tests.
3. Luna dynamics: physics, ground vehicles and running gear; preserve hazards, seats, roads, cannon; actual Rapier comparisons.
4. Astra: integration, testing menu/input routing, isolated deployment, review, later AI/teamplay/audio/destruction batches and evidence.

Separate worktrees and branches under preservation/gameplay-quality. Ordinary visual checks may overlap; performance measurements require exclusive GPU use. Shared interfaces and script loading are integrated by Astra. No map redesign, renderer migration, asset replacement or aircraft refactor.

## Release gates

Review diffs and evidence before integration. Run full existing suites plus new production tests, seven golden trajectories, real browser gameplay, controller/touch emulation, WebKit, seeded and natural matches. Record real audio/video and exclusive RTX frame-time distributions. Document failures and unsupported features. Helicopter work remains isolated/deferred until higher priorities meet quality gates. Automated success is not owner approval.

## Review outcomes so far

- Initial optic scale assumption rejected after tracing Renderer.object: its fourth argument is a color multiplier. Preserve original geometry; correct the measured mounting gap instead.
- Initial vehicle tuning rejected for world-axis steering, airborne tire damping and excessive brake impulses. Require production transform/contact and stopping tests.
- Initial infantry tests expanded to cover jump state lifecycle and actual Rapier movement. Integration adds switch timing, dry-fire bounds and stance camera smoothing. Landing and recoil remain grounded in the existing presentation pipeline.
- Testing menu scenarios exercise production systems and explicitly reset the match. They are development fixtures, not a new map or evidence of natural Conquest balance.

## Final integration decisions

- P0 attachment sockets, infantry handling and native dynamics are integrated. Geometry and runtime checks, not screenshots alone, gate the optic correction.
- P1 audio/material feedback and remembered-threat cover are integrated. Existing classes and squads remain available in direct trials.
- The broader `quality/team-support` experiment (89d805a, corrected report9d8b80f) is rejected for integration: its normal routing fixture demonstrated no station or repair benefit. Its manual station fallback is not accepted evidence of autonomous teamwork.
- Wheel/track visual animation, full-body animation/IK upgrades, new destructible archetypes, coordinated transport, revive expansion and helicopters remain deferred. Existing systems are preserved rather than presented as newly completed work.
- Root strengthened the vehicle test to check the production tank before replacing its physics world with an isolated rate diagnostic, corrected a furniture-blocked destruction route, and required an actual single buffered jump input.
- Independent review of8bcea43 confirmed copied-contact cover does not acquire a hidden live target or authorize shooting. e0fd5e9 adds genuine airborne telemetry validation.

- Final native review found that creation and respawn must share terrain-aware chassis orientation and that duplicate height offsets preloaded tank suspension. The correction includes 32 real Rapier creation/respawn fixtures, lower damping based on the controller’s full-mass spring equation, and sustained forward/reverse power-envelope tests. Collision tests retain the pinned-contact damage gate and add a legitimate separated second impact.
