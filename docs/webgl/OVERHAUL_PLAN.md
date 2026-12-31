# Autumn Front — reuse-first gameplay overhaul

**Status:** architectural direction agreed; gameplay module adoption is gated by licenses, integration proofs and human playtesting. Updated 2026-12-30. This document is the handoff for Codex/Astra. It refines, not replaces, [roadmap #1](https://github.com/zbeucler2018/autumn_front/issues/1).

## Goal

Build an original, offline-first combined-arms Conquest game with the Amber Skies pixel-art aesthetic and the feel, readability and polish of a commercial shooter. Battlefield 3 is a quality benchmark, not a source of assets, levels, UI or exact mechanics. The founder has repeatedly approved the existing Kestrel fighter and dogfighting: preserve these and the Amber Skies world.

The strategic change is **reuse human-developed gameplay systems that have already been playtested, instead of repeatedly generating custom approximations**. Expensive autonomous runs have passed automated checks yet missed floating optics, wrong pistol grips, seat clipping, vehicle contact, steering, and unfair AI. Browser automation is valuable for correctness, not a substitute for human feel.

## Decisions and evidence

| Area | Direction | Evidence/status |
| --- | --- | --- |
| Rendering, terrain, water, sky, visual palette | Keep original Amber Skies WebGL2 | Owner-approved. |
| Fighter flight, camera, weapons, HUD and effects | Keep existing Autumn Front | Owner considers flight/combat excellent. Existing golden flight trajectories are regression gates. |
| Entity rendering, rigs, hierarchical attachments, animation | Three.js integrated into the Amber Skies renderer | Separate live Depth Lab passed the shared-context/depth/camera test; not integrated into game yet. |
| Wheeled vehicles, entry/exit and helicopter | [Sketchbook](https://github.com/swift502/Sketchbook) v0.4, reuse reviewed compatible code | Owner played [demo](https://jblaha.art/sketchbook/0.4/) on Mac; strongly approved sedan behavior, helicopter, prop plane and transitions. No controller support observed there. Sketchbook is archived and uses older Three.js/Cannon; adapter/port compatibility not proven. |
| Infantry firearm feel, animation, hit/damage, ragdoll, vehicle damage and variety | [Ravok](https://github.com/mshaheerz/ravok) as leading candidate | Owner personally enjoyed firearms, iron sights/8x, combat, vehicles, ragdoll and explosions; liked Pine Valley. Trackpad hold-ADS and controller support were problematic in demo. Ravok is built with Three.js, Rapier, TypeScript. Do not assume right to redistribute every asset or source file; verify license first. |
| Bot AI | [Dive](https://github.com/Mugen87/dive)/[Yuka](https://github.com/Mugen87/yuka) vs Ravok | Decision deferred until human A/B playtest. Dive is a shooter AI showcase, not a comprehensive combat engine. [Live demo](https://raw.githack.com/Mugen87/dive/master/app/index.html) starts in spectator mode; choose Enable FPS Controls. |
| Conquest, classes, map and input | Preserve/extend Autumn Front | New gameplay systems must serve the existing original match loop and controller/touch bindings. |
| Maps and multiplayer | Deferred | Current Meridian Coast is adequate for system testing. Bear Island GIS work remains separate. No new map, networking, progression or feature explosion during overhaul. |

All dependencies/assets must be free of charge **and** licensed for the intended use and redistribution, including derivative works and commercial use if applicable. Verify each upstream code license, asset origin, attribution and dependency license; record pinned commit/tag and license/text in a provenance manifest. Do not import third-party game assets just because a game is public or free to play. If license is missing/incompatible, stop that adoption and report; use permitted reusable libraries and original assets. Do not reproduce other games' protected content.

## Phase 1 — evidence and architecture (partly complete)

### 1A. Three.js/raw WebGL2 rendering proof — PASS in separate Sites experiment

Original source reference: `baseline/amber-skies/{render.js,world.js,jet.js,fx.js}` at Autumn Front commit `c0fe228a9c27f234e41ab603a268c7f40b2da402`. A private stand-alone Site, **Amber Skies — Depth Lab**, was built outside the game and published. Source commit in its separate Site repository: `53a9d4ca15db220088714875a464f063e4c83243`. No game code was changed by the experiment.

- Three.js r169 and original raw WebGL2 renderer share one context, default framebuffer, canvas size and depth buffer. Draw raw world first; retain depth, reset Three state cache, disable autoClear, draw Three scene. Before the following raw pass, restore framebuffer, masks, depth/cull/blend/scissor/stencil states and original raw texture unit bindings.
- Amber coordinates are +X right/+Y up/+Z forward. Map an Amber point to Three as (-x,y,z); construct camera matrix from mirrored right/up and negative mirrored forward, and mirrored camera position. Preserve the original projection: for original camera focal coefficient f and framebuffer dimensions w,h, matrix rows are (2*f*h/w,0,0,0), (0,2*f,0,0), (0,0,-1.000023,-0.4), (0,0,-1,0). Set projection inverse too. Keep a single authoritative camera transform.
- Rendered original terrain and trees plus Three diagnostic vehicle, soldier, visible cyan marker, buried magenta marker and partly buried column. Measured GPU framebuffer pixels in identical camera poses: depth on 136 cyan / 0 magenta; depth off 169 magenta. Matching projection error ~6.3e-15 NDC. Visually verified the toggle. This proves occlusion and camera alignment, not performance, collision or a full game integration.
- Probe was low-resolution (544×374 internal); stationary view paused and animated preview throttled. Do NOT present this as a 60 FPS or real gameplay benchmark. Retest in actual current game at normal internal resolution. Verify color/pixel matching, transparency ordering, shadows, fog, effects, context loss, resize, touch and mobile capabilities. Raw terrain is a visual source and separately needs physics colliders.

### 1B. Upstream source/licensing feasibility — next technical task

Read actual pinned upstream source rather than inventing systems based on descriptions. Identify Ravok modules for weapons/grip poses/optics, character movement, ragdolls, damage, vehicles, effects, bot decision-making and tool/editor data. Identify Sketchbook vehicle controllers, seat/door state machine, animation, raycast wheel model and helicopter controls. Confirm code/asset license scope and dependencies; inspect Dive's goal-driven reasoning, perception, navmesh and weapon choice.

Produce a short module mapping (upstream path, license, dependencies, expected adapter, migration risk and test). Compare sharing the existing Rapier physics world with a narrowly isolated Sketchbook controller port vs alternatives. Sketchbook uses Cannon; blindly running Cannon and Rapier as independent competing authorities or porting the entire engine is not acceptable. Prefer established code with thin adapters over homegrown implementations; if a port will substantially change feel, prove it before committing. Choose one authoritative physics world/time step/contact system where possible.

## Phase 2 — integration vertical slice (small, disposable development branch)

Start from the newest reviewed integration commit; inspect active PRs, especially #14 and successors, and coordinate with existing work. Preserve known-good main/release and the stable deployment. Do not do a wholesale rewrite, remove approved code, add paid packages, or merge to main without owner approval. Implement only a small repeatable playtest field: one soldier, rifle+optic, pistol, one drivable vehicle and a moving collision target.

1. Add Three rendering bridge using the Phase 1A proof; real GLB with rig/animation and child transforms; check raw/Three depth and camera through moving/banked viewpoints.
2. Integrate one approved/free rifle and pistol using licensed Ravok code/data where feasible. Mount optics on actual attachment nodes or weapon-local transforms; per-weapon grip and reload pose; functioning ADS, recoil, reticle, tracers, muzzle flash and hit feedback. No floating parts, including on reload, swap, sprint or ADS.
3. Integrate one Sketchbook-style car/jeep with coherent dynamic contact, suspension, steering wheel/wheel meshes, momentum, collisions and entry/exit animations; use original models or licensed assets with verified attribution. Keep collision ground and road geometry consistent. Fit occupied seats without clipping feet through chassis; visible mounted weapon if vehicle can fire.
4. Prove interaction across systems: character hit by vehicle in-game, ragdoll state, vehicle health and destruction, respawn and no duplicate collision/ownership; protect player transitions. Ensure simulated damage and VFX agree. Use existing approved jet unchanged.
5. Give owner a playable build with isolated sandbox UI, one-click test scenarios, input bindings and actual gameplay clips from fixed camera paths; route to a new development port, not stable. Stop for human playtesting and approval before expanding.

## Phase 3 — combat and vehicle depth

Only after vertical slice is approved:
- Expand firearm category roster and attachments (red-dot, holo, irons, magnified scopes), meaningful in-game loadouts and physical aiming alignment; tune visibility at pixel resolution, camera and hit feedback. Scope rendering should aid long-range recognition without globally removing the pixel-art look.
- Add more appropriate civilian/military vehicle types, separate tuned configs, seats and weapons. Add helicopter with the approved Sketchbook feel; optional prop airplane later, not a replacement for the Kestrel jet. Tank needs track/contact/turning behavior and coherent original model and readable sight/interior. Implement believable game damage, blast area effects, visual wreckage and consistent occupant ejection/death logic. No real-world equipment specs needed.
- Improve first-person vehicle views with original instrument designs appropriate to each role; real functional data and unobstructed sight. Build modular, collision-accurate enterable buildings with doors, working stairs/railings, seamless transitions and navigation. Diagnose persistent jittering shadow/track streaks (capture movement and stationary frames, distinguish decals from shadow maps).

## Phase 4 — AI A/B, then Conquest integration

Owner will play Dive later; do not lock in the AI provider before comparison. Ravok was already fun for the owner. Compare both under the same test scenarios: detection/recognition, occlusion, lost contact, nearby events, movement, aim, fairness, cover, group spacing, hit reaction and objective participation. Yuka is MIT-licensed and provides reusable AI primitives, but Dive's application logic and asset permissions still need review. AI selection is independent of the rendering and vehicle decisions.

For Autumn Front, require bot recognition limits tied to target projected size, line of sight, orientation, contrast/visibility and observation time; difficulty must not give enemies omniscience. Nearby impacts or losses should produce reasonable game reactions. Spawn dispersed on navigable locations, not clumped; maintain objective-focused squad coordination, team balance, reinforcement/respawn and fair gameplay. Keep AI processing budget measured and use the existing match tests. Integrate 24/32 combatants first, then 64 where performance supports it.

## Acceptance and operating constraints

- **Human-first gates:** owner plays each development slice on Mac; physical MCON/iPhone test before declaring controller/mobile support. Owner likes normal response/feel, not only numbers. Test Mac trackpad with toggle ADS and independent fire, mouse/keyboard, touch, Gamepad API input, and remappable controls. Keep existing controller mappings wherever feasible.
- **Automated tests:** keep all golden flight trajectories and existing CI; assert transform attachment invariants and projected alignment, no clipped vehicle occupants, wheel angles and contact, scope aim ray/reticle consistency, terrain/road collisions, damage radius and damage/visual agreement. Reproducible fixed seeds and scripted camera captures at several angles; verify live screenshots/video, not merely internal values. Include shadow jitter repro, railings, doors and stairs.
- **Performance:** target but do not promise 60 FPS desktop and stable 30 FPS mobile; measure frame-time p50/p95/p99, collision/simulation, rendering and memory separately on actual hardware. Box may be off. Do not require it for static source review; preserve the existing deployment when available.
- **Token/cost discipline:** one bounded spike per PR; reuse code, inspect before editing, avoid broad repeated rewrites and redundant expensive agents. Report blockers early. No overnight autonomous run or expensive extra work without owner authorization. At checkpoints state what's proven vs not, and provide a concise human playtest checklist.
- **Release:** never silently replace or merge the approved build. Keep original art/jet, preserve stable 8787 and existing releases; use a separate dev deployment when box is available. Update relevant existing issues rather than creating duplicates. No automatic close based on screenshot counts.

Related issues: [#2 correctness](https://github.com/zbeucler2018/autumn_front/issues/2), [#3 physics](https://github.com/zbeucler2018/autumn_front/issues/3), [#4 regression](https://github.com/zbeucler2018/autumn_front/issues/4), [#5 infantry](https://github.com/zbeucler2018/autumn_front/issues/5), [#6 AI](https://github.com/zbeucler2018/autumn_front/issues/6), [#7 Conquest](https://github.com/zbeucler2018/autumn_front/issues/7), [#8 feedback](https://github.com/zbeucler2018/autumn_front/issues/8), [#9 interiors](https://github.com/zbeucler2018/autumn_front/issues/9), [#10 vehicles](https://github.com/zbeucler2018/autumn_front/issues/10), [#11 architecture](https://github.com/zbeucler2018/autumn_front/issues/11), [#12 Bear Island (deferred)](https://github.com/zbeucler2018/autumn_front/issues/12), [#13 multiplayer (deferred)](https://github.com/zbeucler2018/autumn_front/issues/13).

**Immediate handoff:** Phase 1A proof is done. Phase 1B is the next bounded task when the owner authorizes development. Do not start Phase 2 implementation before licensing/source compatibility and a limited integration plan are established. Dive comparison is pending the owner's playtest; it must not block unrelated rendering/vehicle/firearm research.
