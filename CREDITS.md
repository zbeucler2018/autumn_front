# Autumn Front credits

This file records the infantry overhaul sources staged for the WebGL build. The complete pipeline and verification notes are in [`docs/webgl/INFANTRY-SOURCES.md`](docs/webgl/INFANTRY-SOURCES.md). Source files are retained under `assets/infantry-source/` with the hashes documented there.

## Infantry assets

- **Mint Low Poly Soldier** — Mint, [model page](https://mint.gg/free-3d-models/low-poly-soldier), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Staged as `assets/infantry-source/models/soldier-mint-static.glb`. This is the approved visual target; the staged file is static and will be rigged and animated as a derivative.
- **Universal Animation Library (Standard)** — Quaternius, [library page](https://quaternius.com/packs/universalanimationlibrary.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Staged as `assets/infantry-source/models/universal-animations.glb` for retargeting onto the Mint mesh.
- **WRAD Arms** — wriks, [repository](https://github.com/wwwriks/wrad-arms), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Staged as `assets/infantry-source/models/wrad-arms.glb`.
- **Assault Rifle** — Quaternius via [Poly Pizza](https://poly.pizza/m/Bgvuu4CUMV), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Staged as `assets/infantry-source/models/rifle.glb`.
- **Rifle** — Quaternius via [Poly Pizza](https://poly.pizza/m/neEjwx9bBJ), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Staged as `assets/infantry-source/models/rifle2.glb`.

The Quaternius character model in the staging directory is credited in [`assets/infantry-source/CREDITS.md`](assets/infantry-source/CREDITS.md), but it is a rejected cartoon visual and is not the final soldier.

## Build-time tools

- [Blender Rigify](https://docs.blender.org/manual/en/latest/addons/rigify/index.html) is Blender's GPL-licensed build-time rigging add-on.
- [Retarget Blender Extension](https://extensions.blender.org/add-ons/retarget/) is GPLv3+ build-time tooling. Neither tool is a runtime dependency of the game.

## Attribution-gated candidate

[BarcodeGames M4 FPS Weapon Animations Pack V1](https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef) is listed as Creative Commons Attribution. It is not part of the verified CC0 staging set. If it is integrated, preserve the creator attribution required by the source license and recheck the download terms before release.
