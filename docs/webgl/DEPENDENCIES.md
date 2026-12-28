> Current runtime dependencies with retained evaluation notes. For the Mint soldier, WRAD arms, rifle and GPU skinning pipeline, see [INFANTRY-SOURCES.md](INFANTRY-SOURCES.md) and [INFANTRY-PIPELINE.md](INFANTRY-PIPELINE.md).

# WebGL dependencies and asset review

Initial research performed 2026-12-26 against official documentation and npm package metadata; combined-arms additions are documented below. No renderer or engine migration is required by any candidate.

| Component | Tested version | License | Decision |
| --- | --- | --- | --- |
| @dimforge/rapier3d-compat | 0.21.0 | Apache-2.0 | Use for terrain, obstacles, actor collision and projectile queries. Self-contained WASM compatibility module works with native browser dynamic imports. |
| recast-navigation | 0.44.0 | MIT (wrapper); retain upstream Recast/Detour notices | Used for AI pathfinding. Navmesh generation, path query and crowd movement integration probe passed. |
| @loaders.gl/core and @loaders.gl/gltf | both 4.5.5 | MIT | Evaluated for optional existing GLB import/build conversion; not shipped. Rifle, soldier and jeep parsed successfully. Preserve matching versions. |
| gl-matrix | 3.4.4 | MIT | Shipped for skinned-infantry quaternion interpolation; the world renderer retains its existing matrix API. |
| Yuka memory classes | 0.7.8 / pinned revision below | MIT | Vendored adapted MemorySystem and MemoryRecord; no steering, navigation or entity manager. |

Rapier's Apache-2.0 package license differs from old assumptions that all Rapier builds are Apache/MIT dual licensed. Retain the installed package's actual license. Current loaders.gl online docs now describe `@loaders.gl/scene/gltf` v5; they do not match the legacy `@loaders.gl/gltf` v4 package. Do not mix core v5 with gltf v4.

Official references: [Rapier startup](https://rapier.rs/docs/user_guides/javascript/getting_started_js/), [character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/), [vehicle controller](https://rapier.rs/docs/user_guides/javascript/vehicle_controller/), [Recast JS repository](https://github.com/isaac-mason/recast-navigation-js), [loaders.gl](https://loaders.gl/docs/modules/scene/gltf/api-reference/gltf-loader), [gl-matrix](https://glmatrix.net/).

## Physics integration

`await AFPhysics.init({heights:H,ground,map:AFMap})` loads `/vendor/rapier.mjs`. The full periodic 1024 elevation grid is extended to 1025 vertices and transposed for Rapier's column-major heightfield, covering -8192 through +8192 metres. Collider surfaces use triangle interpolation; the original gameplay ground helper uses bilinear interpolation, so small differences between samples are expected on steep terrain. The heightfield itself exactly matches source samples. Central terrain should remain gently graded.

Actor positions are **collider centres**, not feet or eyes. `createCharacter(id,pos,entity,{height:1.8,radius:.35})` creates a capsule; `moveCharacter(id,delta,dt)` accepts a desired displacement including game-owned gravity and returns `{x,y,z,grounded}`. `createVehicle(id,pos,{x:halfWidth,y:halfHeight,z:halfLength},entity)` creates a cuboid. `moveVehicle(id,delta,heading)` performs a continuous shape sweep against obstacles and actors, returns position and hit, and does not implement engine dynamics. Terrain is deliberately excluded from this ground-vehicle sweep: gameplay must set the desired Y from the sampled ground height plus chassis clearance, so an uphill terrain contact cannot block horizontal travel. Aircraft/missiles should call `sweepSphere(origin,delta,radius,excludeId)` across the whole frame's travel. For aircraft orientation, use `setPosition(id,pos,quaternion)` after a successful sweep.

`raycast(origin,direction,maxDistance,excludeId)` normalizes direction and returns `{distance,point,normal,id,entity,kind,collider}` or null. `sweepSphere` adds `fraction` in 0..1. An array of IDs can be excluded. `step(dt)` updates Rapier's spatial broad phase and should run after actor movement and before gameplay queries. `setEnabled` hides colliders while passengers occupy vehicles; `remove` destroys a collider; `setPosition` teleports it. Use unique IDs for every actor.

Verification: `node tests/physics-probe.mjs` tests wall sliding, capsule grounding, weapon ray attribution/exclusion, sphere sweeps, ground-vehicle slope travel and building/actor blocking, aircraft terrain crossing, collider disable and asymmetric terrain indexing. A historical local scratch probe additionally exercised Recast, gl-matrix and GLB parsing; it is not distributed. Public repeatable probes are in `tests/`; scratch dependencies are not a shipping dependency manifest.

## Existing asset audit

Current public source and baked runtime assets are available without further downloading:

- Quaternius Ultimate Guns OBJ sources for the rifle/pistol, CC0, with their original license under `assets/third_party/quaternius_ultimate_guns`.
- Zsky Jeep and MilitaryBoat OBJ/MTL sources, CC BY 4.0, under `assets/third_party/zsky`; attribution retained. The historical Light Tank source remains for comparison; the current tank uses Quaternius Animated Tank 3 below.
- `assets/models/characters/infantry_soldier.glb`: current Mint CC0 derivative with a fitted rig and retargeted Quaternius UAL CC0 animation. See INFANTRY-SOURCES.md for authoritative hashes, WRAD arms and the approved rifle.
- The authored LMG source, baked models, original geometry/conversion tools and Kenney furniture sources are retained. See CREDITS.md and BUILDINGS.md.
- The unused Shuriken APC, mixed-license prototype soldier, obsolete converted vehicle files and unused generated audio were excluded from the public history. They are not dependencies of this build. Sound effects are procedural Web Audio; no music or external recordings are shipped.

## Navigation integration

`await AFNavigation.init({ground,map:AFMap})` generates the central battlefield's Recast mesh. Terrain is sampled at 4m, rasterized to 1m cells with slope/climb limits, and obstacle footprints (plus clearance) and water are excluded. `findPath(start,end)` returns `{x,y,z}` points; an empty array means no route. `nearest(position)` projects a location to walkable ground. This module supplies routes; game AI supplies cover selection, combat decisions and local character collision. `stats` exposes build duration, triangle count and path failures.

`node tools/build-navigation.mjs` bundles Recast and its embedded WASM into one browser ESM. Requires pinned `recast-navigation@0.44.0` plus esbuild in development dependencies. No CDN or network request occurs at runtime. The nav probe routes around a 15m x 30m building via two corner waypoints; its 160m-square test mesh built in approximately 34ms in Node on this host. This is not a full battlefield or browser timing claim.

Rapier 0.21 compatibility note: a horizontal sphere sweep across a sloped heightfield returned null in a repeatable probe while the corresponding ray hit the correct slope. `sweepSphere` therefore also checks a Rapier centre-line ray and conservatively backs its hit off by the sphere radius projected along the surface normal, choosing the earlier hit. Terrain remains enabled for aircraft and projectile queries. This is tested by an aircraft-sized sphere crossing a steep ridge.

Characters now have `setCrouch(id,on)`: it resizes the capsule while preserving foot height and returns `{x,y,z,crouched,height,blocked?}`. Standing up first queries the taller capsule and remains crouched if obstructed. Gameplay must adopt the returned Y and crouch state. Both player and bot controllers now enable 40 cm autostep so physical building stairs are traversable. Earlier profiling used bot autostep disabled; those historical timings do not establish the current combined-arms build performance.

Integrated profiling found severe initial overlapping-bot spawn collisions (all teammates were placed at exactly their objective centre). With distributed spawn positions and the bot controller, sampled actual-map bot movement fell from roughly 2–3.8ms/call to 0.01–0.04ms/call in that historical profiling run. These are not final release measurements. Avoid spawning multiple actors at the same point; low-level flat-terrain microbenchmarks do not reveal this failure.

The shipped model converter is a deliberately limited offline decoder for the retained, known GLB and OBJ sources, not a general-purpose runtime asset loader. loaders.gl successfully parsed representative sources during evaluation; runtime glTF loading was unnecessary after baking static meshes.


## Combined-arms additions

`dist/vendor/yuka-memory.js` adapts Yuka 0.7.8 `MemorySystem` and `MemoryRecord` from audited revision `10591304811222d6856020d5de129b39ef43b58d` of [Mugen87/yuka](https://github.com/Mugen87/yuka). The retained MIT notice is `dist/vendor/YUKA-LICENSE`. These classes manage per-actor memory records, sensed positions/timestamps and record expiry; `dist/awareness.js` supplies game-specific field of view, recognition, ray queries and sound handling. `dist/squads.js` supplies project-authored squad coordination. No full Yuka runtime, Yuka navigation, steering, or external behavior-tree engine is claimed. Recast remains the route provider and Rapier remains the collision provider.

Enterable structures add local fine-resolution Recast meshes around each building, connected to the coarse outside mesh through portals. Structural geometry and collider boxes share dimensions. See [BUILDINGS.md](BUILDINGS.md) for navigation limitations, actual movement tests, Kenney CC0 provenance and furniture baking.

The current tank is **Quaternius Animated Tank 3**, CC0, from [Poly Pizza](https://poly.pizza/m/FA5daiyZQq). Retained source: `assets/infantry-source/models/tank-animated-3.glb`; download URL and SHA-256: `assets/infantry-source/download-verification.json`. `tools/convert-quaternius-tank.py` bakes the rest-pose authored hull/tracks/turret/barrel, converts axes and applies scale 0.42 and a restrained palette. Runtime articulates those buffers; it does not play the source GLB animation tracks.

Rebuild the tank after any general `tools/convert-models.mjs` bake, so the old Zsky tank is not restored:

```sh
mkdir -p preservation/research/tank
PYTHONPATH=.tools/bpy .tools/python-runtime/cpython-3.11.15-linux-x86_64-gnu/bin/python3.11 tools/convert-quaternius-tank.py assets/infantry-source/models/tank-animated-3.glb preservation/research/tank/tank3.json .42 --apply
```

This uses the existing repo-local Blender Python setup. A compatible `bpy` environment can be substituted. Source-derived pivot and muzzle information and the tank test command are documented in `assets/infantry-source/models/tank-animated-README.md`. No new runtime dependency is required by the tank converter.

The modular sight meshes and equipment systems are original project code/geometry, with no additional asset package or runtime dependency. [EQUIPMENT.md](EQUIPMENT.md) records exact effects, optics, integration and the limits of the browser evidence. Build-time Blender/Python conversion is separate from browser runtime licensing. Retain the source licenses and notices when redistributing baked derivatives; CC0 for an asset does not apply to unrelated project files.

## Overnight development integration (December 28)

The development branch continues using pinned Rapier 0.21.0, Recast Navigation JS 0.44.0, gl-matrix 3.4.4, and the existing MIT Yuka memory subset. No second physics, navigation, animation, or AI framework was introduced. Native Rapier `DynamicRayCastVehicleController` now drives ground chassis; the same world owns bounded destruction rubble. Recast local meshes rebuild when destructible collision changes. Aircraft AI supplies controls to the established flight implementation. Original procedural Web Audio effects add no external audio license obligations. See the individual `docs/overnight/LUNA-*.md` notes for source evaluations and integration limits.
