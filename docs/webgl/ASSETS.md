# Current WebGL assets

[CREDITS.md](../../CREDITS.md) is the current attribution index. This document distinguishes the shipped render paths from retained conversion inputs; older source files do not imply that their models are active in the game.

## Runtime models

| Rendered asset | Source and runtime path |
| --- | --- |
| Jeep and combat boat | Zsky **Low Poly Military Vehicles**, CC BY 4.0. Retained OBJ/MTL sources are baked into the `jeep` and `boat` buffers in `dist/models.js`. |
| Tank | Quaternius **Animated Tank 3**, CC0. The source GLB is baked into `tankHull`, `tankTurret`, `tankBarrel`, and a combined `tank` shadow/fallback buffer. The old Zsky Light Tank is no longer the active tank. |
| Third-person soldiers | Mint **Low Poly Soldier**, CC0, fitted with a 22-bone rig and retargeted Quaternius UAL animation. `dist/characters.js` loads indexed LOD meshes, texture and animation buffers from `dist/infantry/`. |
| First-person rifle and arms | Quaternius rifle and WRAD arms, CC0. Approved baked geometry is in `dist/viewmodel-assets.js`; the soldier's rifle socket uses the same approved rifle geometry. |
| Other weapon buffers | Quaternius Ultimate Gun Pack rifle/pistol sources, CC0, and the original project LMG. Static buffers remain in `dist/models.js`. |
| Optic attachments | Original modular reflex, holographic and 4× scope geometry in `dist/viewmodel.js`. |
| Furnished interiors | Original building structure plus seven Kenney Furniture Kit meshes, CC0, baked into `dist/furniture.js`. |
| Aircraft, vegetation atlas and environment | Preserved/adapted project-owner Amber Skies source, with original battlefield additions. No extracted commercial-game assets. |

`await AFModels.load()` returns thirteen unindexed `Float32Array` buffers. The four legacy `soldierTorso`, `soldierHead`, `soldierArm` and `soldierLeg` entries remain in that static bank but are not the active skinned infantry path. Their old pivot/height conventions must not be used to describe the current Mint rig.

Static model vertices use `position.xyz, normal.xyz, color.rgb`. Coordinates are metres, +Y up and +Z forward. Material factors are baked into the display-color convention expected by the renderer. The current skinned soldier has a separate indexed position/normal/UV/joint/weight layout and an atlas texture.

## Rebuilding and metadata

`tools/convert-models.mjs` is a limited offline decoder for the retained OBJ/MTL and GLB inputs, not a general-purpose runtime importer. It writes the general static bank and `dist/assets/models-manifest.json`. The tank-specific converter must run afterward; follow [the tank source notes](../../assets/infantry-source/models/tank-animated-README.md). The normal `npm run build` uses the committed baked assets.

The tank override updates both `AFModels.info` in `dist/models.js` and the tank entries in `dist/assets/models-manifest.json`. The manifest records the Quaternius source, CC0 license, baked axis transform, part bounds, shared pivot and muzzle; Jeep and boat metadata remain owned by the general converter.

The new tank's visible buffers share one hull/turret/barrel/muzzle transform. Runtime articulates the static rest-pose parts; it does not play the source GLB animation tracks. Track tread animation is not implemented.

For the current infantry rig, exact source hashes and rebaking instructions, see [INFANTRY-SOURCES.md](INFANTRY-SOURCES.md) and [INFANTRY-PIPELINE.md](INFANTRY-PIPELINE.md). For furniture provenance and baking, see [BUILDINGS.md](BUILDINGS.md). For optics, actual magnification and class effects, see [EQUIPMENT.md](EQUIPMENT.md).

## Interiors and viewmodels

`dist/interiors.js` exports `drawGroundCockpit(ctx,w,h,state)`, a Canvas 2D overlay for ground vehicles. It draws windshield framing, instrument bezels, fasteners, controls and functional telemetry over the WebGL world. The framing is painted in the cockpit canvas, not physical 3D cabin geometry. The tank also has a magnified gunner view.

`dist/viewmodel.js` supplies `Renderer.prototype.drawWeapon`, animating the approved weapon/arms assembly for movement, recoil, ADS and reload. Independent optic meshes preserve the rifle and hands. `AFViewmodel.opticMeshes` exposes the attachment geometry; the removed procedural-hand `AFViewmodel.meshes` API is not a current interface.

## Retained notices

- [Zsky attribution and modifications](../../assets/third_party/zsky/ATTRIBUTION.md), CC BY 4.0; [original author notice](../../dist/licenses/ZSKY-LICENSE.txt).
- [Quaternius Ultimate Guns source notes](../../assets/third_party/quaternius_ultimate_guns/README.md), CC0; [retained license](../../assets/third_party/quaternius_ultimate_guns/License.txt).
- [Tank source](../../assets/infantry-source/models/tank-animated-README.md), CC0.
- [Kenney provenance and file hashes](../../assets/buildings-source/provenance.json), CC0.

Original project code and geometry are not automatically relicensed CC0 because they use CC0 source assets. Sound effects are procedural Web Audio; no music or external recordings are shipped.
