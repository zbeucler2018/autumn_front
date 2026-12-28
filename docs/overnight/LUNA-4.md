# Luna 4 — AI and Conquest workstream

This branch owns fair infantry awareness, squad planning, class support behavior and the isolated Conquest reinforcement contract. It leaves aircraft, Rapier vehicle dynamics and ground vehicle AI to their assigned workstreams.

The perception path keeps the existing bounded design. Rapier raycasts remain authoritative for line of sight, the measured framebuffer projection floor gates recognition, and the Yuka 0.7.8 memory adapter stores expiry and sensed positions. Contacts exported to squads are value snapshots. Approximate sound contacts carry no target identity and cannot authorize firing. A squad report may guide investigation, while `AFAwareness.canFire` still requires a fresh recognized target, visible LOS, FOV and range.

Squad planning now reserves a deterministic home defense force while preserving an offensive reserve. With four squads, three owned sectors leave two mobile squads. Threatened or contested owned sectors receive guard slots first. Every plan publishes `order`, `objective`, `squadPoint`, `squadApproach` and an optional value-only `squadContact` to the individual AI loop. `AFSquads.order()` remains the player order entry point and clears autonomous staging routes.

Class equipment is shared with bots through `AFEquipment.botUse(entity, game)`. Engineers repair a visible damaged friendly hull, recon soldiers mark only a currently fire-eligible contact, assault soldiers place a medical station when nearby allies need healing, and support soldiers place a supply cache when nearby reserves or rockets are low. The same station update, visibility checks, and cooldowns apply to NPCs and players; bot actions do not award player score.

`dist/economy.js` is a small, game-neutral contract for the root game coordinator:

- call `AFEconomy.init(game, tickets)` when a match starts;
- call `AFEconomy.chargeRespawn(game, team, entity.id + ':' + entity.deadAt)` once after a non-spectator respawn succeeds;
- call `AFEconomy.bleed(game, dt, objectives.map(o => o.owner))` from objective resolution;
- use `AFEconomy.outcome(game, elapsed, duration)` for a reasoned end state.

The charge API deduplicates a respawn token, so a deployment retry cannot spend two tickets for one death. Vehicle loss remains separate and does not spend an infantry ticket unless the game coordinator explicitly chooses a later rule.

Dependency review: the existing Yuka subset is MIT and retains `dist/vendor/YUKA-LICENSE`; Recast Navigation JS 0.44.0 and the upstream Recast notices are MIT-style and retained in `dist/vendor/RECAST-*`. Dive was reviewed through the pinned project notes in `docs/webgl/AI-ARCHITECTURE.md`; its Enemy/TargetSystem/HuntGoal separation informed the perception → memory → action boundary, but no Dive runtime, renderer, assets or old Yuka navigation were added. Recast remains the route provider and Rapier remains the collision provider.

Executable coverage added here is `tests/conquest-ai.mjs` (guard/mobile reserve and identity stripping) and `tests/conquest-economy.mjs` (single-charge respawns, ticket exhaustion, bleed and match outcome). Existing combat correctness, recognition, sandbox memory, squad allocation, equipment and autonomous conquest checks remain required. Natural match telemetry must be collected with `AF_URL` against the isolated port 8794 service; unit fixtures do not establish match balance.

Bounded integration hooks for root: load `dist/economy.js` before `game.js`, use its respawn and bleed functions at the existing coordinator sites, and call `AFEquipment.botUse` from the existing staggered `updateAI` think block. No changes here touch `physics.js`, `vehicles.js` or `vehicle-ai.js`.
