# Combined-arms intelligence decisions

Source inspection, December 2026:

| Component | Inspected revision | Decision |
|---|---|---|
| [Yuka](https://github.com/Mugen87/yuka) | `10591304811222d6856020d5de129b39ef43b58d`, 0.7.8, MIT | Adapt MemorySystem/MemoryRecord only; retain MIT notice. |
| [Dive](https://github.com/Mugen87/dive) | `7176136cf6c29eddfd620df2bf0d09a532680763`, MIT | Study Enemy, TargetSystem, AttackGoal, HuntGoal and PathPlanner. Adopt perception → remembered contact → action separation; do not import its Three.js renderer, assets or old Yuka navigation. |
| [Recast Navigation JS](https://github.com/isaac-mason/recast-navigation-js) | installed 0.44.0, MIT wrapper and upstream notices | Retain existing route authority; add fine local building meshes connected to outdoor routes through doorway portals. |

Yuka Vision performs range/FOV checks and delegates obstacle occlusion. Autumn Front already has authoritative Rapier ray queries, so awareness uses those directly. Yuka memory retains sensed positions and expiry; project code supplies pixel-size recognition and hearing. Dive's last-sensed-position pursuit is preferable to reading a hidden target's continuously changing position. Its Yuka navmesh and steering would duplicate Recast paths and Rapier character movement. A second behavior-tree framework (including optional Mistreevous) was not added: the bounded squad plans and action selection do not justify another scheduler/state representation.

Perception decisions are staggered roughly every 0.35–0.51 seconds; strategy decisions run roughly every 1–1.7 seconds per four-person squad. Physics and weapons remain authoritative. Squad contacts can guide investigation but cannot authorize shooting through walls. Firing revalidates visual eligibility and collision. Infantry recognition uses a representative standing silhouette of `340 × .67 × 1.8 / distance` internal pixels; ordinary infantry vision is capped at 108m. This is a balancing metric, not proof that every target is visible against every background.

Building routes use fine local Recast meshes rather than forcing stairs into the coarse outdoor grid. Door leaves remain physical raycast/collision obstacles and open for nearby bots; the navmesh is not rebuilt for each swing. This is a small authored-building solution, not a general streamed city navigation system.

Limitations: squad tactics and cover selection remain compact project logic. AI does not provide human-like tactics, airborne dogfighting, or multi-seat transport. Boat crews use patrol routes. Yuka memory integration does not imply that all Yuka features are included. Performance and autonomous match results are reported separately from controlled perception fixtures.
