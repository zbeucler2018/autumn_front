> Historical initial WebGL integration notes. For the current Mint soldier, WRAD arms, rifle and GPU skinning pipeline, see [INFANTRY-SOURCES.md](INFANTRY-SOURCES.md) and [INFANTRY-PIPELINE.md](INFANTRY-PIPELINE.md).

# WebGL dependencies and asset review

Research performed 2026-12-26 against official documentation and npm package metadata. No renderer or engine migration is required by any candidate.

| Component | Tested version | License | Decision |
| --- | --- | --- | --- |
| @dimforge/rapier3d-compat | 0.21.0 | Apache-2.0 | Use for terrain, obstacles, actor collision and projectile queries. Self-contained WASM compatibility module works with native browser dynamic imports. |
| recast-navigation | 0.44.0 | MIT (wrapper); retain upstream Recast/Detour notices | Used for AI pathfinding. Navmesh generation, path query and crowd movement integration probe passed. |
| @loaders.gl/core and @loaders.gl/gltf | both 4.5.5 | MIT | Evaluated for optional existing GLB import/build conversion; not shipped. Rifle, soldier and jeep parsed successfully. Preserve matching versions. |
| gl-matrix | 3.4.4 | MIT | Optional: established renderer already has its own vector/matrix API. Tested perspective matrix generation. |

Rapier's Apache-2.0 package license differs from old assumptions that all Rapier builds are Apache/MIT dual licensed. Retain the installed package's actual license. Current loaders.gl online docs now describe `@loaders.gl/scene/gltf` v5; they do not match the legacy `@loaders.gl/gltf` v4 package. Do not mix core v5 with gltf v4.

Official references: [Rapier startup](https://rapier.rs/docs/user_guides/javascript/getting_started_js/), [character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/), [vehicle controller](https://rapier.rs/docs/user_guides/javascript/vehicle_controller/), [Recast JS repository](https://github.com/isaac-mason/recast-navigation-js), [loaders.gl](https://loaders.gl/docs/modules/scene/gltf/api-reference/gltf-loader), [gl-matrix](https://glmatrix.net/).

## Physics integration

`await AFPhysics.init({heights:H,ground,map:AFMap})` loads `/vendor/rapier.mjs`. The full periodic 1024 elevation grid is extended to 1025 vertices and transposed for Rapier's column-major heightfield, covering -8192 through +8192 metres. Collider surfaces use triangle interpolation; the original gameplay ground helper uses bilinear interpolation, so small differences between samples are expected on steep terrain. The heightfield itself exactly matches source samples. Central terrain should remain gently graded.

Actor positions are **collider centres**, not feet or eyes. `createCharacter(id,pos,entity,{height:1.8,radius:.35})` creates a capsule; `moveCharacter(id,delta,dt)` accepts a desired displacement including game-owned gravity and returns `{x,y,z,grounded}`. `createVehicle(id,pos,{x:halfWidth,y:halfHeight,z:halfLength},entity)` creates a cuboid. `moveVehicle(id,delta,heading)` performs a continuous shape sweep against obstacles and actors, returns position and hit, and does not implement engine dynamics. Terrain is deliberately excluded from this ground-vehicle sweep: gameplay must set the desired Y from the sampled ground height plus chassis clearance, so an uphill terrain contact cannot block horizontal travel. Aircraft/missiles should call `sweepSphere(origin,delta,radius,excludeId)` across the whole frame's travel. For aircraft orientation, use `setPosition(id,pos,quaternion)` after a successful sweep.

`raycast(origin,direction,maxDistance,excludeId)` normalizes direction and returns `{distance,point,normal,id,entity,kind,collider}` or null. `sweepSphere` adds `fraction` in 0..1. An array of IDs can be excluded. `step(dt)` updates Rapier's spatial broad phase and should run after actor movement and before gameplay queries. `setEnabled` hides colliders while passengers occupy vehicles; `remove` destroys a collider; `setPosition` teleports it. Use unique IDs for every actor.

Verification: `node tests/physics-probe.mjs` tests wall sliding, capsule grounding, weapon ray attribution/exclusion, sphere sweeps, ground-vehicle slope travel and building/actor blocking, aircraft terrain crossing, collider disable and asymmetric terrain indexing. `preservation/research/probe.mjs` additionally exercises Recast, gl-matrix and GLB parsing. Scratch dependencies are isolated in `preservation/research` and are not a shipping dependency manifest.

## Existing asset audit

Preserved project assets are available without further downloading:

- `assets/models/weapons/quaternius_rifle.glb`, `quaternius_pistol.glb`, `quaternius_sniper.glb`: Quaternius Ultimate Guns, CC0. Source license under `assets/third_party/quaternius_ultimate_guns`.
- `assets/third_party/zsky/converted/{jeep,tank,helicopter}.glb`: Zsky, CC BY 4.0. Original `MilitaryBoat.obj` is in the source pack; attribution and source license retained alongside it.
- `assets/third_party/shuriken/armoured_personnel_carrier.glb`: Shuriken Studio Free Model License. Project distribution allowed, standalone asset redistribution forbidden. Full attribution under its source directory; not CC0.
- `assets/models/characters/infantry_soldier.glb`: original prior-project geometry, 40 mesh parts with named pivots, no baked animation tracks. Requires code-driven limb animations. Original Blender source retained. Distinct from `models/people/AutumnSoldier.glb`, which contains CC BY and CC BY-SA sources and is not recommended for this release.
- `assets/models/environment`, `assets/models/staging`, original weapon and vehicle batches: authored project geometry with retained Blender/Python sources; see preserved `docs/ASSET_ORIGINS.md`.
- `assets/audio/*.wav`: existing user-provided sound effects generated in the previous project, no music or voices. Provenance says provider terms apply and does not claim CC0. These files may be reused as user-provided audio; do not describe them as public-domain recordings.

## Navigation integration

`await AFNavigation.init({ground,map:AFMap})` generates the central battlefield's Recast mesh. Terrain is sampled at 4m, rasterized to 1m cells with slope/climb limits, and obstacle footprints (plus clearance) and water are excluded. `findPath(start,end)` returns `{x,y,z}` points; an empty array means no route. `nearest(position)` projects a location to walkable ground. This module supplies routes; game AI supplies cover selection, combat decisions and local character collision. `stats` exposes build duration, triangle count and path failures.

`node tools/build-navigation.mjs` bundles Recast and its embedded WASM into one browser ESM. Requires pinned `recast-navigation@0.44.0` plus esbuild in development dependencies. No CDN or network request occurs at runtime. The nav probe routes around a 15m x 30m building via two corner waypoints; its 160m-square test mesh built in approximately 34ms in Node on this host. This is not a full battlefield or browser timing claim.

Rapier 0.21 compatibility note: a horizontal sphere sweep across a sloped heightfield returned null in a repeatable probe while the corresponding ray hit the correct slope. `sweepSphere` therefore also checks a Rapier centre-line ray and conservatively backs its hit off by the sphere radius projected along the surface normal, choosing the earlier hit. Terrain remains enabled for aircraft and projectile queries. This is tested by an aircraft-sized sphere crossing a steep ridge.

Characters now have `setCrouch(id,on)`: it resizes the capsule while preserving foot height and returns `{x,y,z,crouched,height,blocked?}`. Standing up first queries the taller capsule and remains crouched if obstructed. Gameplay must adopt the returned Y and crouch state. Bots use a controller without automatic stair stepping; player autostep remains enabled. This avoids unnecessary contact probes in crowds without removing building/terrain/actor collision.

Integrated profiling found severe initial overlapping-bot spawn collisions (all teammates were placed at exactly their objective centre). With distributed spawn positions and the bot controller, sampled actual-map bot movement fell from roughly 2–3.8ms/call to 0.01–0.04ms/call. Avoid spawning multiple actors at the same point; low-level flat-terrain microbenchmarks do not reveal this failure.

The shipped model converter is a deliberately limited offline decoder for the retained, known GLB and OBJ sources, not a general-purpose runtime asset loader. loaders.gl successfully parsed representative sources during evaluation; runtime glTF loading was unnecessary after baking static meshes.
