# Overnight development — 2026-12-28

Approved reference: c0fe228 / autumn-front-webgl-v0.3.0. Main and port 8787 remain unchanged. Integration branch: overnight/2026-12-28, independent worktree. Development service uses port 8788 only after validation; temporary agent servers use loopback ports.

## Ownership and interfaces

- Astra: integration, game.js coordination, weapons.js attribution, testing/CI, publication. Reviews every merge; never merges this development build into main.
- Luna 1: physics.js, vehicles.js ground controller, vehicle-ai.js ground movement, new dynamics/proving-ground files. Preserve aircraft path. Owns shared physics adapter extensions requested by other workstreams.
- Luna 2: buildings.js, navigation.js destruction route updates, new destruction/render modules. Requests small hooks in game/weapons/render from Astra rather than independently rewriting shared code.
- Luna 3: characters.js, viewmodel.js, input.js infantry controls, new infantry handling/course files. Coordinates posture physics with Luna 1 and player-loop hooks with Astra.
- Luna 4: awareness.js, squads.js, ai.js, equipment.js support behavior, match-economy module. Runs after the initial correctness fixes are available.
- Luna 5: battle-audio.js and original effect/audio modules; hooks coordinated through Astra. Preserves approved aircraft effects/audio.
- Luna 6: autonomous aircraft controller and isolated aerial course, with explicit aircraft/weapon integration hooks. Preserves player flight equations and controls.

Each workstream has a separate worktree/branch, tests, notes and actual visual evidence. Unique ports: integration 8788; agents 8791–8796. Use AF_URL for browser tests. Temporary servers: AF_LOCAL_ONLY=1 PORT=<port> node tools/serve-web.mjs. Runtime resources are shared only through ignored symlinks. Do not edit the approved root checkout.

Headed browser input tests require a reserved testing window. Final performance runs require all other browsers closed. Parallel functional tests make no performance claims. No new assets without provenance and redistribution permission. Keep raw captures in ignored artifacts/; curate small final media only.

## Milestones

1. Preserve baseline and reproduce audit findings.
2. Independently prove dynamics, destruction and infantry changes.
3. Review/integrate bounded work, then AI/economy, sound and aircraft batches.
4. Full gameplay/controller/touch/flight regressions and uninterrupted autonomous matches.
5. Exclusive frame-time measurement, private development deployment, reviewed-source PRs and consolidated report.

Incomplete experiments remain on their branches. Approval is deferred for merging into main, replacing the approved server, paid/nonredistributable assets or any change to the approved visual/flight direction.

## Final integration decisions

- Baseline, independent worktrees and the approved service/tag are preserved.
- Reviewed dynamics, destruction, infantry, AI/economy, audio, aircraft and training changes are integrated on the development branch.
- Component, gameplay, integration, controller, WebKit and complete real-time64-slot battle checks pass. Physical device testing remains outstanding.
- A later traffic-avoidance experiment remains on `overnight/luna-route-audit`: repeated fixed-step outcomes were inconsistent, so no experimental driver change was accepted into the playable build.
- Final exclusive comparison, private8788 deployment and consolidated measurement report complete the handoff. Main merge and approved-service replacement remain deferred for owner review.
