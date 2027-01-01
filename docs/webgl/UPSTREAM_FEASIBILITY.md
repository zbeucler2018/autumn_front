# Upstream feasibility and Three.js proof

Status: bounded Phase 1B / Phase 2 spike on `experimental/three-upstream-feasibility`.

## Pinned source and licenses

Revisions reviewed on 2026-12-30:

| Upstream | Revision | License | Modules worth adapting |
| --- | --- | --- | --- |
| [Sketchbook](https://github.com/swift502/Sketchbook) | `62f4b7986fd1ce1e4f91daba89ef032c20a6ce55` (v0.4.0) | MIT | `vehicles/{Vehicle,Car,Wheel,Helicopter,VehicleSeat}.ts`; `characters/VehicleEntryInstance.ts`; vehicle character states `EnteringVehicle`, `ExitingVehicle`, `Sitting`, `Driving`. |
| [Ravok](https://github.com/mshaheerz/ravok) | `26039949c79261288b7b9a07a222be7c986feaca` | Apache-2.0 | `Player.ts`, `PhysicsSystem.ts`; `weapon/{FirstPersonGun,WeaponData,WeaponRenderer,WeaponShooter,ScopeRaise,scopes,weaponHolds}.ts`; `character/{CharacterAnimator,HandGrip,Ragdoll,ragdollJoints}.ts`; `ai/{DamageSystem,Enemy,EnemyWeapon}.ts`; `vehicle/{Vehicle,Turret,Gunner,Garage}.ts`; `particle/{Streaks,ExplosionFx,HitFx}.ts`. |
| [Dive](https://github.com/Mugen87/dive) | `7176136cf6c29eddfd620df2bf0d09a532680763` | MIT | AI A/B candidate: `entities/Enemy.js`, `core/{TargetSystem,WeaponSystem}.js`, `evaluators/*.js`, `goals/*.js`, `etc/{PathPlanner,PathPlannerTask,NavMeshUtils}.js`. |
| [Yuka](https://github.com/Mugen87/yuka) | `10591304811222d6856020d5de129b39ef43b58d` (0.7.8) | MIT | `perception/memory/{MemorySystem,MemoryRecord}.js`, `goal/{Think,Goal,CompositeGoal,GoalEvaluator}.js`, `navigation/navmesh/{NavMesh,NavMeshLoader,Corridor}.js`, selected `steering/**`. |

The code licenses do not clear models, textures, sounds, maps, fonts or demo data. Sketchbook and Dive contain data outside the code license that needs per-file clearance. Ravok's Apache-2.0 source is not blanket permission for its `public/assets` or generated game data. This branch imports none of those upstream assets.

Relevant dependency and format checks: Sketchbook v0.4.0 is Three.js r113 plus Cannon-based vehicle code; Ravok is TypeScript using Three.js `^0.169.0`, Rapier `^0.21.0`, and GLB assets; Dive is Three.js r113 plus Yuka 0.7.0; Yuka 0.7.8 is a standalone JavaScript library. Autumn's approved soldier source is a CC0 GLB derivative, while its current runtime animation data is the existing JSON/Float32Array pipeline. The selected `assets/models/characters/infantry_soldier.glb` is a mesh/hierarchy proof asset with no animation clips, verified by GLB inspection; no upstream asset was copied into the proof.

## Reuse and adapter assessment

Sketchbook has the most directly reusable feel logic: Cannon `RaycastVehicle` wheel setup, `Wheel` steering/drive metadata, `Car` spring-smoothed steering and gear/engine logic, `Helicopter` lift/attitude stabilization, and explicit seat/door/entry/exit state transitions. Its controller assumes Three `Object3D`, Cannon bodies, `World`, animation clips and named GLTF metadata. Port behavior/configuration onto Autumn's Rapier bodies; do not run Cannon beside Rapier or let two worlds disagree about contact, damage or occupancy.

Ravok is the best technology fit for combat: it already uses Rapier 0.21, Three.js r169 and TypeScript. `FirstPersonGun`, `WeaponData`, `weaponHolds`, `WeaponRenderer`, `scopeModel` and `ScopeRaise` contain per-weapon holds, sight points, scope placement, reload/bolt motion and recoil. `HandGrip`, `CharacterAnimator` and `Ragdoll` cover animation/IK/ragdoll. `DamageSystem`, `Enemy`, `Vehicle`, `Garage`, `WeaponShooter` and `Streaks` cover combat, vehicle health/destruction and effects. They depend on Ravok-specific combatant/session types, model anchors, network modes and map conventions, so adapters are required; a wholesale copy is not low risk.

Dive is a cohesive showcase application rather than a drop-in AI module. Its goals/evaluators, target/weapon systems and path planning are useful references, but its world contracts and assets are separate. Yuka's memory, goal and navmesh/steering classes are modular and MIT, but Autumn should continue using one Recast/Rapier simulation and feed Yuka only observation/decision data. AI selection stays deferred to owner playtesting.

## Physics recommendation

Keep one authoritative Rapier world and fixed simulation step. Port Sketchbook's vehicle feel as a controller adapter over Autumn Rapier raycasts/contacts, preserving its tuned suspension/steering/seat state machine semantics. A disposable port should first prove wheel contact, steering response, entry/exit occupancy and damage handoff before production adoption.

## Three.js proof

`dist/vendor/three-bridge.js` is an opt-in Three.js `0.169.0` bundle from `tools/three-bridge-entry.mjs`. It loads the approved CC0 `assets/models/characters/infantry_soldier.glb`, adds a cyan child attachment at its existing `RifleMount` node, and renders cyan/magenta/gold diagnostics after the original Amber pass. Toggle it from the fixed proof button **THREE.JS DEPTH PROOF**.

The bridge receives the existing `cam`/`s` transform, mirrors Amber `(-x,y,z)`, installs the measured raw projection matrix, and uses `new THREE.WebGLRenderer({ canvas, context })` on the original WebGL2 context. All Three auto-clear flags are false and Three's state cache is reset before drawing, preserving the raw depth buffer. The slice is one model plus diagnostics, not an entity migration. The selected GLB has no animation clips, so skeletal animation is not claimed here; the original raw skinned soldier path remains unchanged.

Measured validation on the experimental build at `http://127.0.0.1:8790/` (headless Chromium, 1200x760, 4 s warmup/sample after infantry deployment): baseline was 60.25 FPS with p50/p95/p99 frame times of 16.7/16.8/16.8 ms; proof enabled was 57.92 FPS with p50/p95/p99 of 16.7/16.8/16.8 ms and one 166.7 ms startup/transition outlier. Three's own render timing was p50/p95/p99 1.3/1.9/2.5 ms over 222 frames. Both states had 32 live infantry, no browser errors, and preserved raw rendering. The automated proof is a rendering/performance check, not a claim of human-quality gameplay. Screenshots from baseline, enabled, and turned ground views plus a short WebM are under `artifacts/webgl/`.

Validation also passed `npm run build`, `tests/three-proof.mjs`, `tests/smoke.mjs`, `tests/infantry-assets.mjs`, `tests/infantry-physics.mjs`, and `tests/physics-probe.mjs`. The existing fighter-bank regression passed on the already-running stable deployment at port 8787 (roll 0.78 rad in the banked sample, player alive, no errors); it was not altered by this branch. The live proof was manually inspected from deployment, ground, vegetation-edge and flight views; the current bridge leaves the original terrain, vegetation, depth, weapon and flight presentation intact.

## Recommendation and effort

Preserve the original Amber renderer, fighter and aerial combat. Reuse Ravok's Rapier-compatible weapon/optic, damage, ragdoll and vehicle-destruction concepts through Autumn adapters; use Sketchbook as a behavior/configuration reference for a Rapier jeep/helicopter controller and seat state machine; defer Dive/Yuka AI selection until the owner's first-person combat playtest. Do not import Cannon or maintain a second authoritative world. A first production adapter slice is approximately 2–4 developer-days for one weapon/optic and one vehicle fixture, plus 1–2 days of regression/asset clearance; a full combined-arms migration remains multi-week and is not justified by this proof. Remaining risks are per-asset licensing, animation/anchor mismatches, Rapier vehicle feel tuning, and the cost of preserving raw WebGL state across additional Three passes.

## Next step

Owner playtest the toggle from ground, vegetation-edge and banked-fighter viewpoints on the development deployment. If accepted, port only one Ravok weapon/optic adapter and one Sketchbook-style Rapier jeep controller into a separate fixture; preserve the approved fighter.
