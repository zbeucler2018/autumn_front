# Changelog

## Cost-controlled stabilization — candidate only

- Correct blast exposure queries so soldiers and loose debris do not shield groups from tank splash; solid cover still attenuates damage. Add approximate explosion, near-miss and casualty reactions.
- Raise the native-resolution recognition floor to 6.5 pixels without granting higher-resolution AI an advantage; separate repeated sandbox spawns and shorten intermittent infantry tracers.
- Refit original WRAD pistol hands around the measured grip and align its measured iron-sight line. Preserve approved rifle geometry and verified optic sockets.
- Articulate the original jeep wheel islands from native Rapier steering, rotation and compression; add a geometry-anchored mounted gun with shared player/NPC firing transforms.
- Replace the disconnected stair handrail with joined posts and a sloped rail using matching render, navigation and collision geometry.
- No new dependencies/assets, flight changes, map redesign or stable deployment changes. Driving retuning, tank material contrast and unreproduced road-shadow jitter remain for owner follow-up.

## Gameplay-quality candidate — owner approval pending

- Mount rifle optics against the decoded receiver rail with shared weapon transforms; verify GPU-uploaded geometry through ADS, recoil, sprint and reload.
- Refine grounded movement, forward sprint, reversal braking, buffered/coyote jumps, stance camera transitions, weapon readiness and dry-fire feedback.
- Tune native Rapier suspension, chassis-relative steering/traction and tank momentum; report actual wheel contact instead of a terrain-distance fallback.
- Allow recent copied enemy reports to inform cover selection without authorizing fire or tracking concealed actors.
- Add bounded nearby vehicle audio, delayed distant reports, surface footsteps and material-specific destruction feedback.
- Add 20 resettable development trials, real audiovisual captures, independent production regressions and side-by-side vehicle evidence.
- Serve candidate on private 8789; preserve stable8787, frozen development8788, main, PR14 and existing tags. Broader squad-support routing failed acceptance and remains isolated.

## Road and occupant playtest corrections — development only

- Replace raised road/runway ribbons with full-width terrain material coverage, rounded joins, shoulders and junction-aware paint; preserve terrain geometry, Rapier collision and navigation.
- Add reusable full-attitude vehicle seat anchors, actual skinned seated limb fitting, and continuous player/NPC entry/exit poses without hiding limbs.
- Cover 2,961 road/terrain samples, all 41 driving animation frames, draw transforms and rapid transition reversals with regressions.
- Publish actual before/after road and occupant footage in `road-seat-report.html`; keep approved flight handling, main and port 8787 unchanged.

## Conquest integration cycle — owner playtest pending

- Proportional analog movement, collision-derived velocity feedback and smoothed movement presentation; reset first-person presentation on respawn and vehicle transitions.
- Bounded, physically validated cover searches; recent-hit suppression, newer remembered contacts and on-foot squad leadership independent of mounted members.
- Both factions use the same jeep/tank crew eligibility. Raised obstacle probes retain shoreline avoidance; objective-holding crews no longer reverse simply because cover is nearby.
- Jeep and boat dashboards retain their canvas state across repeated frames; real raster checks cover all ground interiors and three sizes.
- Recast now rasterizes physical thin solids missed between terrain samples. Real Rapier traversal tests cover off-grid and rotated obstacles.
- Seeded whole-game starting-side comparisons and uninterrupted matches expose remaining balance and congestion limits without changing faction health, damage or ticket rules.
- No change to approved flight equations, aircraft mesh, renderer or terrain art. No new dependency or asset license.

## 0.3.1-dev.20261228 — Overnight development (unmerged)

- Native Rapier dynamic jeep and tank chassis, spring/damper suspension, differential traction, physical contact and explicit rollover recovery.
- Pre-fractured walls, windows, doors and cover with bounded physical rubble and local navigation rebuilds.
- Refined weapon sway, recoil, sprint/ADS and reload presentation; functional optic alignment retained.
- Fair remembered contacts, squad defense reserves, shared class equipment and deduplicated reinforcement ticket charges.
- Four autonomous Kestrels use roster pilots, the approved flight equations and shared missile collision/effects.
- Positional combat reports, indoor filtering, distinct weapon/ground-engine layers and bounded procedural audio.
- Idempotent transient-audio cleanup prevents duplicate browser end events from corrupting the36-voice budget, without changing fighter sound envelopes.
- Interactive sandbox infantry and vehicle courses, including controller menu start/stop.
- Designated aircraft pilot slots with normal attrition/respawn and no remote recruitment of living infantry.
- Expanded isolated component/browser/flight/controls/WebKit tests, software-WebGL CI and separate private development launch scripts.

This branch does not replace the approved v0.3.0 tag, main branch, or port8787 service. See the overnight report for evidence and unfinished work.

## 0.3.0 — Combined Arms

The existing local `autumn-front-webgl-v0.2.0` tag belongs to the prior infantry release and is preserved. This release advances the version rather than moving that historical tag.

- Replaced the rejected tank with a CC0 authored Quaternius model and shared turret/barrel/muzzle transforms; added multi-point terrain fitting and magnified gunner view.
- Connected the Ember depot with a graded causeway shared by rendering, physics and route planning; both ground crews now reach combat naturally.
- Aligned AI cannon launch direction with its current barrel and ballistic aim, and applied shared standing/crouched recognition limits to vehicle crews.
- Unified jeep/tank ground contact and verified vehicle recognition against live collision queries; reduced cannon splash and gave bots the same respawn protection as players.
- Friendly vehicle takeover places the crew beside the vehicle without respawning them elsewhere or resetting health and ammunition; blocked exits reject takeover.
- Added camera-relative incoming-fire feedback.
- Equalized faction weapon/class distribution and respawn timing; contested objectives no longer accept bot redeployment.
- Engineer bots recognize occupied enemy armor and use the same finite rocket ammunition, cooldown, collision and damage as the player.
- Added modular rifle optics with real ADS magnification and class/loadout persistence.
- Added Assault healing, Engineer repair/rockets, Support resupply and Recon observation.
- Added live tactical redeployment, safe squad spawn choices, four-person squad assignments and advance/hold orders.
- Added Yuka-backed contact memory, bounded recognition, field of view, LOS, approximate sound investigation and shot-time visibility checks.
- Added two continuous furnished building interiors, doors, windows, stairs and fine local Recast routes.
- Preserved the Amber Skies renderer, environment and aircraft control systems; retained controller-first BF3-style mappings with class/squad extensions.
- Published a sanitized WebGL baseline while preserving the complete original history locally. See `docs/release/PUBLICATION.md`.

Validation and known limitations are recorded in the release report. Features described here do not imply physical MCON/iPhone testing, full rigid-body suspension, airborne AI, multiplayer or unrestricted building destruction.
