# Infantry source, license, and animation plan

Reviewed 2026-12-27. The files below are the provenance record for the infantry overhaul. The hashes are for the copies in `assets/infantry-source/models/`; a changed hash means the source must be re-verified before it is shipped.

## Approved visual target

The final third-person soldier is the **Mint Low Poly Soldier** mesh. It is the realistic, military-proportioned model approved for Autumn Front. The Quaternius character in the staging kit is useful as a rig and animation inspection fallback, but it is cartoon-proportioned and must not replace the Mint appearance.

| Asset | Source and license | Staged file and SHA-256 | Use |
| --- | --- | --- | --- |
| Mint Low Poly Soldier | [Mint model page](https://mint.gg/free-3d-models/low-poly-soldier), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `models/soldier-mint-static.glb` — `9e916e2811b7a634e0e137194e1c5cb356f49177b67daf881b157dae2a1737f9` | Exact target mesh and materials. |
| Quaternius Universal Animation Library, Standard GLB | [UAL page](https://quaternius.com/packs/universalanimationlibrary.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [staged direct GLB](https://github.com/WaviestSun/atelier-packs/releases/download/characters-1/UAL1_Standard.glb) | `models/universal-animations.glb` — `69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997` | Animation source only; retarget to Mint. |

Mint's page identifies the downloaded model as a static GLB. It has no usable skeleton or animation actions, so importing it and translating the object would not satisfy the infantry requirement. Preserve its geometry and textures, add the armature and weights in Blender, and export a new skinned derivative. The page reports approximately 1.91 m standing height; measure the imported bounds and apply one uniform scale to reach the game's approximately 1.8 m human height. Do not stretch individual axes or alter the approved proportions.

The UAL page describes a universal humanoid rig and 120+ animations in the complete library. The staged Standard GLB contains the verified subset used by this project (43 actions). The complete page/source kit and the staged release are separate distribution forms; the runtime should depend only on the checked-in, hashed GLB unless another download is separately verified.

Useful staged UAL actions include idle, walk, jog, sprint, crouch idle/forward, jump start/loop/land, hit reactions, death, driving/sitting, swimming, and pistol actions. The pistol actions are not a rifle animation set. Do not present a pistol reload or pistol firing pose as a finished rifle solution without checking the hands, stock, magazine, and muzzle alignment.

## Rigging and retargeting workflow

Use Blender as a build-time authoring step and keep its add-ons out of the browser build.

1. Import `soldier-mint-static.glb`, measure its bounds, apply the uniform height scale, and keep the mesh in a `MintTarget` collection. Apply object scale before binding.
2. Build a humanoid target armature. A Rigify human meta-rig is a good starting point, or duplicate the UAL skeleton and align it to the Mint mesh. In either case, fit bones in Edit Mode to the actual shoulders, elbows, wrists, hips, knees, ankles, neck, and helmet. Add non-deforming attachment bones such as `weapon_r`, `weapon_l`, `muzzle`, and `backpack` after the deform chain is stable.
3. For the UAL skeleton route, map the corresponding pelvis/root, spine chain, clavicles, upper/lower arms, hands, thighs, calves, feet/balls, neck, and head. Preserve a clear rest pose (T or relaxed A pose) on both source and target. Correct bone roll before retargeting; a wrong roll is a common cause of mirrored elbows and twisted wrists.
4. Bind the Mint mesh with Armature Deform / Automatic Weights as a first pass, then inspect and weight-paint the shoulders, elbows, wrists, hips, knees, ankles, neck, helmet, vest, pouches, and backpack. Automatic weights are a starting point, not a deformation review. Test a 90-degree elbow and knee, crouch, sprint stride, jump, and prone-like lower-body pose before exporting.
5. Retarget UAL actions with the open-source [Retarget Blender extension](https://extensions.blender.org/add-ons/retarget/) or a small project-local bone-map script. Bake the result onto the target armature and inspect the feet, hips, shoulders, and hands. If using Rokoko's optional [Blender retarget workflow](https://support.rokoko.com/hc/en-us/articles/4410463481489-Retarget-an-animation-in-Blender?page=1), use its normal documented setup only; do not bypass an account, download gate, or authentication requirement. A manual bone map is the reproducible fallback.
6. Put the baked actions into Blender's NLA editor. Use an in-place lower-body locomotion track (`idle`, `walk`, `jog`, `sprint`, `crouch`) and a masked upper-body track for aim, fire, reload, hit, and weapon-ready poses. Keep the root/hips under game movement control for locomotion; retain vertical motion for jump/land only when the controller expects it. Remove horizontal root translation from clips that would fight the existing character controller.
7. Export the skinned Mint mesh, armature, attachment bones, and baked actions as one GLB. Confirm that all intended actions survive export, materials remain linked, and there is no dependency on a Blender add-on at runtime.

### Tool references

- [Rigify manual](https://docs.blender.org/manual/en/latest/addons/rigify/index.html) — Blender's bundled procedural rigging add-on. Its human meta-rig expects roughly meter-scale characters; apply scale and align the meta-rig to the mesh before generating. Rigify itself is GPL-licensed build tooling; do not treat it as a game runtime dependency.
- [Rigify basics: fitting a meta-rig](https://docs.blender.org/manual/en/5.3/addons/rigify/basics.html) — documents bone placement, scale, and the need to inspect generated deformation.
- [Blender automatic weights](https://docs.blender.org/manual/en/5.4/animation/armatures/skinning/parenting.html) — documents Armature Deform with Automatic Weights and the need to correct the resulting vertex groups.
- [Retarget Blender Extension](https://extensions.blender.org/add-ons/retarget/) — GPLv3+ build-time retargeting add-on. Pin the tested version if it is used in an authoring script; do not bundle it in the web game.
- [Blender NLA overview](https://docs.blender.org/manual/th/5.3/editors/nla/introduction.html) — reusable Actions and layered tracks for lower-body locomotion plus upper-body weapon actions.

## Weapons and first-person arms

| Asset | Source and license | Staged file and SHA-256 | Notes |
| --- | --- | --- | --- |
| WRAD arms | [wrad-arms repository](https://github.com/wwwriks/wrad-arms), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `models/wrad-arms.glb` — `580efbb0852bf0b41f82dd3e17eafec86b3d2a48f4a7acaa7e64d60e850f565d` | Rigged low-poly first-person arms; test its stylized proportions against the Mint hands before pairing it with the rifle. |
| Quaternius Assault Rifle | [Poly Pizza source page](https://poly.pizza/m/Bgvuu4CUMV), [direct GLB](https://static.poly.pizza/9a0e478c-de82-4773-9b70-a0219bb0057c.glb), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `models/rifle.glb` — `a6b90047927c65d0026bb19b5d4625b5ed3270e4ea5e39619cc50f0770aa6259` | Static rifle mesh, 1,930 triangles in the staged file. |
| Quaternius alternative Rifle | [Poly Pizza source page](https://poly.pizza/m/neEjwx9bBJ), [direct GLB](https://static.poly.pizza/da83f4f9-7a4e-4739-9033-79d688aa3b5e.glb), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `models/rifle2.glb` — `44a923b9358ca07247f125521a85bce03654ae802984f6333b876c75ae2d0507` | Alternative static rifle mesh, 1,534 triangles in the staged file. |

Parent the selected rifle to `weapon_r` (or the target arm's hand socket) and author the final rifle upper-body poses against that exact weapon. Do not rely on the animated Quaternius cartoon soldier as the shipped character.

### Rifle animation candidate requiring attribution

[BarcodeGames M4 FPS Weapon Animations Pack V1](https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef) advertises draw, single fire, reload, empty reload, and holster actions under **Creative Commons Attribution**. It is not CC0. It can be considered only if the downloaded files and Sketchfab terms are rechecked at integration time and the release includes the creator attribution required by that license. It is not part of the verified CC0 staging kit and must not be silently bundled as CC0.

## Acceptance checks for the exported soldier

- The render still shows the exact Mint silhouette and proportions in a neutral pose; no Quaternius mesh has replaced it.
- Standing height is approximately 1.8 m after one uniform scale, with boots on the ground plane.
- Shoulder, elbow, wrist, hip, knee, ankle, neck, helmet, vest, and backpack deformation passes pose tests without visible collapse or twisting.
- Feet stay planted through walk, jog, sprint, crouch, jump, and land clips; locomotion clips are in place unless the controller explicitly requests root motion.
- Rifle hands, stock, magazine, and muzzle remain aligned for aim, fire, and reload; pistol actions are not accepted as rifle actions without a deliberate retarget and review.
- GLB inspection shows the skinned mesh, armature, attachment bones, materials, and intended actions with no Blender add-on required at runtime.
- Source hashes and license links remain recorded in this document and the root `CREDITS.md`.
