# Changelog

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
