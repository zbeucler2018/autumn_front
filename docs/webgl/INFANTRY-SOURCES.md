# Infantry sources, licenses, and integrated pipeline

Reviewed 2026-12-27. This document records the assets actually used by the infantry build, the build-time tools researched versus used, and the resulting browser runtime.

## Integrated result

The shipped third-person soldier is the exact Mint Low Poly Soldier visual, normalized to 1.8 m and exported as a skinned derivative. Blender 4.3 was used at build time for heat-based weights, manual weight cleanup, and fitting a 22-bone humanoid armature. Quaternius UAL clips were retargeted onto that armature, with a custom two-handed rifle upper-body layer authored for aim, fire, and reload.

The browser uses GPU skinning with three indexed LOD meshes (`near`, `mid`, and `far`). Runtime pose sampling uses in-place clips, quaternion interpolation and crossfades through the bundled `gl-matrix` 3.4.4 MIT library. The browser does not load Blender, Rigify, the Retarget add-on, or any other authoring tool.

The original Amber Skies environment, aircraft, flight mechanics, sky, water, and atmosphere remain unchanged by the infantry pipeline.

## Verified source assets

| Asset | Source and license | Verified staged file and SHA-256 | Integration status |
| --- | --- | --- | --- |
| Mint Low Poly Soldier | [Mint model page](https://mint.gg/free-3d-models/low-poly-soldier), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `assets/infantry-source/models/soldier-mint-static.glb` — `9e916e2811b7a634e0e137194e1c5cb356f49177b67daf881b157dae2a1737f9` | Exact visual source; rigged derivative is `assets/models/characters/infantry_soldier.glb` — `04a51b86efe9af799641c7f6aa1cfa813dd278faf56ce6bc463b12f4bb6a32e0`. |
| Universal Animation Library, Standard GLB | [Quaternius UAL page](https://quaternius.com/packs/universalanimationlibrary.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [staged GLB](https://github.com/WaviestSun/atelier-packs/releases/download/characters-1/UAL1_Standard.glb) | `assets/infantry-source/models/universal-animations.glb` — `69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997` | Retargeted source for locomotion, crouch, jump, hit, death, vehicle, and base weapon-ready actions. The staged file contains 43 verified actions; the page describes the complete library as 120+. |
| WRAD FPS arms | [wrad-arms repository](https://github.com/wwwriks/wrad-arms), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `assets/infantry-source/models/wrad-arms.glb` — `580efbb0852bf0b41f82dd3e17eafec86b3d2a48f4a7acaa7e64d60e850f565d` | Authored first-person arms used for the infantry viewmodel; their retro styling is kept coherent with the approved rifle treatment. |
| Quaternius Assault Rifle | [Poly Pizza source page](https://poly.pizza/m/Bgvuu4CUMV), [direct GLB](https://static.poly.pizza/9a0e478c-de82-4773-9b70-a0219bb0057c.glb), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `assets/infantry-source/models/rifle.glb` — `a6b90047927c65d0026bb19b5d4625b5ed3270e4ea5e39619cc50f0770aa6259`; refined runtime export `assets/models/weapons/quaternius_rifle.glb` — `91f7dc70dd007a2b51cb6e966eed82fba25a58356b98b1cc042851d2feb5acad` | Selected rifle source. Mesh/material refinement is ongoing; the source and license remain unchanged. |
| Quaternius alternative rifle | [Poly Pizza source page](https://poly.pizza/m/neEjwx9bBJ), [direct GLB](https://static.poly.pizza/da83f4f9-7a4e-4739-9033-79d688aa3b5e.glb), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `assets/infantry-source/models/rifle2.glb` — `44a923b9358ca07247f125521a85bce03654ae802984f6333b876c75ae2d0507` | Verified fallback; not the selected runtime rifle. |

Mint's source page describes the downloaded GLB as a static 19,280-triangle model with embedded textures and a delivered height of about 1.91 m. The derivative preserves the approved silhouette and materials while adding the fitted armature and cleaned heat weights. No cartoon replacement soldier is loaded by the browser.

## Actual authoring and animation pipeline

1. Blender 4.3 imported the static Mint GLB, applied a uniform scale to 1.8 m, and fitted 22 deform bones: pelvis, three spine bones, neck/head, paired clavicle/upper-arm/lower-arm/hand chains, and paired thigh/calf/foot/ball chains.
2. Heat-based automatic weights were generated, then manually cleaned around shoulders, elbows, wrists, hips, knees, ankles, neck, helmet, vest, pouches, backpack, and rifle grip. Pose checks covered standing, crouch, sprint, jump/land, hit, death, and vehicle seating.
3. UAL locomotion and reaction actions were retargeted to the fitted Mint armature. Locomotion stays in place so the gameplay controller owns horizontal movement. A custom upper-body layer supplies the two-handed rifle aim, firing, and reload posture instead of treating UAL pistol clips as rifle animation.
4. Actions were baked and exported into the runtime animation buffers. The runtime blends named clips with quaternion slerp and uses upper-body rifle sockets while preserving the full-body pose.
5. The GLB was reduced into three indexed LOD meshes and a shared atlas texture. `dist/infantry/soldier.json` records the 22 bones, source hash, clip mapping, and LOD triangle counts used by `dist/characters.js`.

## Research-only tools and license distinction

Rigify and the [Retarget Blender extension](https://extensions.blender.org/add-ons/retarget/) were researched as possible solutions, but they were **not used** to create the shipped Mint rig. They are not runtime dependencies and should not be listed as integrated game assets. The actual authoring step used Blender 4.3's built-in armature and heat-weight workflow plus project-specific cleanup and retarget/export scripts.

The browser uses [gl-matrix 3.4.4](https://github.com/toji/gl-matrix), distributed under MIT and recorded in `dist/vendor/GL-MATRIX-LICENSE`. It provides runtime quaternion interpolation; it is separate from Blender's build-time tooling.

## Weapon animation candidate that was not shipped

[BarcodeGames M4 FPS Weapon Animations Pack V1](https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef) was researched and is listed as Creative Commons Attribution. It was not downloaded or shipped. No Barcode asset is included in the runtime, and no attribution obligation from that pack is being carried into the build.

## Acceptance record

- Mint remains the visible soldier mesh at all three LODs; the staged Quaternius character is not loaded.
- The runtime manifest has 22 fitted bones, a 1.8 m character height, UAL-derived locomotion/reaction clips, and a custom two-handed rifle layer.
- GPU skinning, indexed LOD selection, quaternion blending, and rifle socket placement run in the browser without Blender or add-on dependencies.
- WRAD arms and the selected Quaternius rifle are credited as CC0 sources; rifle refinement does not change the source license.
- BarcodeGames content is absent from the shipped files.
- Source hashes and license links remain recorded here and in the root `CREDITS.md`.
