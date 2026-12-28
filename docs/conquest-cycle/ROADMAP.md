# Conquest owner-playtest cycle

Stable main is owner-approved and may only be updated after Zack explicitly approves his own playtest. Automated validation is technical evidence, not gameplay acceptance. Stable 8787 and development 8788 remain independent; PR14 stays draft/unmerged and existing review threads remain intact.

Baseline: f19d4aa. Integration: overnight/2026-12-28.

1. Diagnose faction balance with seeded whole-simulation fixtures and starting-side swaps. Record initial route lengths, objective arrival, squad allocation, casualties, equipment and congestion. Preserve failed outcomes.
2. Review isolated Luna improvements: tactics/cover, infantry handling, ground vehicle AI/dynamics. Integrate only compatible tested changes; use draft PRs targeting development.
3. Run natural 64-slot matches, seeded comparisons, the complete regression suite, seven golden player flight paths and controller/touch browser checks.
4. Reserve exclusive GPU testing for the final build. Capture actual infantry, ground vehicles and Conquest gameplay; refresh the field report and owner checklist.

Ownership: integration owner game/map/deployment/navigation and balance harness; tactics agent ai/squads/awareness; infantry agent handling/viewmodel/characters; vehicle agent physics/vehicle-ai/models/interiors. Shared hooks require coordination. Effects/QA follow in a later batch. No engine migration, new maps or artificial faction advantages.

Current integration: independent features reviewed and merged into development; physical thin-solid navigation and cockpit canvas-state corrections added during QA. Final validation/evidence are recorded in REPORT.md. Remaining work is owner playtesting, vehicle route recovery, sparse support-class usage and larger balance sampling; main remains unchanged.
