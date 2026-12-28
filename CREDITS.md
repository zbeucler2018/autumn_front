# Autumn Front credits

This file records the sources and licenses for the current WebGL build. Detailed infantry provenance and hashes are in [`docs/webgl/INFANTRY-SOURCES.md`](docs/webgl/INFANTRY-SOURCES.md).

## Infantry

- **Mint Low Poly Soldier** — Mint, [model page](https://mint.gg/free-3d-models/low-poly-soldier), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The exact Mint mesh is the visible soldier source. It was rigged in Blender 4.3 with heat weights, manual cleanup, and 22 fitted bones, then exported as `assets/models/characters/infantry_soldier.glb`.
- **Universal Animation Library** — Quaternius, [library page](https://quaternius.com/packs/universalanimationlibrary.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). UAL actions were retargeted to the Mint armature; the shipped animation set includes in-place locomotion/reactions and a custom two-handed rifle upper-body layer.
- **WRAD FPS arms** — wriks, [repository](https://github.com/wwwriks/wrad-arms), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Authored first-person arms used by the infantry viewmodel.
- **Assault Rifle** — Quaternius via [Poly Pizza](https://poly.pizza/m/Bgvuu4CUMV), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Selected authored rifle source, adapted for the approved first-person rig.
- **Alternative Rifle** — Quaternius via [Poly Pizza](https://poly.pizza/m/neEjwx9bBJ), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Verified fallback source.

The browser renders the Mint derivative with GPU skinning and three indexed LODs. Runtime quaternion blending uses the bundled `gl-matrix` 3.4.4 MIT library. Blender, Rigify, and the Retarget extension are build-time research or authoring references only; they are not runtime dependencies.

The retained Quaternius **Ultimate Gun Pack** rifle/pistol OBJ sources are also CC0; [source notes and license](assets/third_party/quaternius_ultimate_guns/README.md) cover the static weapon bank. The LMG geometry is original project work. These buffers are distinct from the approved first-person rifle source above.

## Original project work

The environment, aircraft, flight mechanics, sky, water, atmosphere, procedural tree atlas, and aircraft presentation are preserved and adapted from the project owner's Amber Skies source. Original site and flight systems remain unchanged by the infantry overhaul.

## Sound

Sound effects and ambience are original procedural Web Audio synthesis extending the Amber Skies audio approach. No music or commercial game recordings are shipped.

## Attribution-gated content not shipped

[BarcodeGames M4 FPS Weapon Animations Pack V1](https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef) was researched as a Creative Commons Attribution candidate. It was not downloaded or included in the build, so it creates no shipped asset or attribution obligation.

## Software

- Rapier 0.21.0: [Apache-2.0](dist/vendor/RAPIER-LICENSE), terrain and gameplay collision.
- Recast Navigation JS 0.44.0: [MIT wrapper](dist/vendor/RECAST-JS-LICENSE), [WASM wrapper notice](dist/vendor/RECAST-WASM-LICENSE), and [upstream license](dist/vendor/RECAST-UPSTREAM-LICENSE).
- gl-matrix 3.4.4: [MIT](dist/vendor/GL-MATRIX-LICENSE), runtime quaternion interpolation for skinned infantry.
- Yuka 0.7.8: [MIT](dist/vendor/YUKA-LICENSE), adapted MemorySystem and MemoryRecord only, pinned upstream revision `10591304811222d6856020d5de129b39ef43b58d`. No Yuka steering/navigation engine is included.
- Development: Playwright and esbuild. Runtime files are self-contained; no CDN requests.

## Ground vehicles

Jeep and MilitaryBoat: Zsky, Low Poly Military Vehicles, CC BY 4.0. The retained historical Light Tank is from the same pack; the current tank uses Quaternius instead. Source and attribution: [asset notice](assets/third_party/zsky/ATTRIBUTION.md).

**Animated Tank 3** — Quaternius via [Poly Pizza](https://poly.pizza/m/FA5daiyZQq), CC0 1.0. Retained GLB is baked into separate hull, turret and barrel buffers with adapted palette and scale. [Source and rebuild notes](assets/infantry-source/models/tank-animated-README.md); exact download metadata and hashes are in `assets/infantry-source/download-verification.json`.

## Interiors and equipment

**Furniture Kit 2.0** — Kenney, [original pack](https://kenney.nl/assets/furniture-kit), CC0 1.0. Seven furniture GLBs and the original license are retained under `assets/buildings-source`. They were retrieved from the laanlabs/openPlan3D mirror pinned to `afd4f46c721e5ba97bf6ec88c4e8b61c5c9fd17e`; [provenance manifest](assets/buildings-source/provenance.json) records every file hash. [Building and bake documentation](docs/webgl/BUILDINGS.md).

Building structural geometry, removable reflex/holographic/4× optic meshes, field-equipment visuals and gameplay are original project work. The optics preserve the existing CC0 rifle and WRAD hands; no commercial optic model or branded design was extracted. [Equipment documentation](docs/webgl/EQUIPMENT.md).

## Overnight development build

The suspension adapter, pre-fractured building pieces, infantry handling layers, training routes, squad/economy changes, aircraft controller and procedural combat sounds are original Autumn Front code/art. Existing approved soldier, weapon, tank, jeep, boat, animation and Amber Skies assets retain the provenance and licenses above. No new downloaded vehicle, weapon, music or commercial recording is used in this iteration. Gameplay media labeled `overnight-*` is captured from the running game; test arrangements and camera overrides are disclosed in the development report.
