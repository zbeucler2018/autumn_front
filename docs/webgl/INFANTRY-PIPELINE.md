# Infantry asset pipeline

The approved Mint static source is preserved byte-for-byte in `assets/infantry-source/models/`. `mint-rigged.blend` contains the normalized 1.8 m mesh, fitted 22-bone humanoid, automatic heat weights with localized helmet/backpack/leg/hand corrections, and the baked AF actions. The original texture and body proportions are retained. The rejected UAL mannequin is removed; only its CC0 motion data is used.

`tools/infantry/build_soldier.py` imports both GLBs with Blender's maintained importer. It fits the target skeleton, applies heat weighting, normalizes four influences per vertex and retargets UAL rotations at the target's segment lengths. Gameplay owns root translation. A separate two-hand rifle IK pose replaces the library's arm swing for armed locomotion; reload uses an authored support-hand trajectory. This is not a complete motion-captured rifle animation pack. The original Mint hands have simplified geometry, so detailed finger articulation is limited.

The checked-in output is self-contained. Normal release builds require only `npm ci && npm run build`; Blender is not a runtime dependency and heavy asset baking is not needed to launch the game.

## Rebuild the soldier

Use Python 3.11 and the pinned PyPI `bpy==4.3.0` package (Blender) with `numpy==1.26.4` and `Pillow==13.0.0` (pinned in `tools/infantry/requirements.txt`). A repository-local environment was used on box, without modifying system Python:

```sh
PYTHONPATH=.tools/bpy .tools/python-runtime/cpython-3.11.15-linux-x86_64-gnu/bin/python3.11 tools/infantry/build_soldier.py
```

On another machine, install those packages in a local Python 3.11 virtual environment and run the same script with that environment's Python. Blender's native dependencies must be present. The baked mesh is deterministic in content under the same Blender version; `.blend` metadata can vary. Rebuild the WRAD viewmodel separately with `tools/viewmodel-bake.py` using the same environment.

The script writes `dist/infantry/`, `assets/infantry-source/mint-rigged.blend` and `artifacts/infantry/rig-build.json`. Source hashes and licenses are in `INFANTRY-SOURCES.md` and the root `CREDITS.md`.

## Runtime

`characters.js` loads shared indexed vertex buffers, one camouflage texture, inverse bind matrices, compact joint translation/quaternion samples, and weapon sockets. gl-matrix supplies quaternion interpolation and matrix composition. The original WebGL renderer provides the same sun, atmosphere, quantized lighting and dithering as the environment. Skinning runs in the vertex shader. Near/mid/far meshes contain 19,280 / 5,398 / 1,253 triangles; distances are 32 / 110 / 420 metres. Poses update at 60 / 20 / 8 Hz by distance with 160 ms transitions. Behind-camera and range culling avoid distant invisible submissions. This implementation shares buffers but does not instance the skeletal draw calls.

Locomotion time follows actual Rapier displacement, including collisions. Reload, hit, death, jump, landing and vehicle-transition timestamps select non-looping actions. Physics capsules shrink for crouching and cannot stand through ceilings. Vehicle boarding uses a short external animation; controls transfer immediately so existing vehicle handling stays responsive. It is not a hand-to-door interaction or a detailed climbing animation.

## Review

`tests/infantry-review.mjs` is an inspection fixture with positioned actors, frozen AI and high internal resolution for joint review. Release media uses the normal 340 px internal resolution and is labelled separately from ordinary-input gameplay. Functional physics, bot, controller and integration tests are under `tests/infantry-*`. Performance must run without another GPU browser competing for focus or resources.

## First-person rifle

The CC0 WRAD mesh keeps its authored arm and finger topology. Blender fits its bicep, forearm and wrist chains to the rifle grips and bakes five distinct poses. The viewmodel interpolates those poses into two reused dynamic GPU buffers; it does not allocate meshes every frame. The authored 124-triangle magazine is extracted by connected geometry from the 1,930-triangle rifle, leaving an 1,806-triangle body. Reload moves that original magazine and the support hand through matching extraction/insertion keys. ADS uses the model's actual iron sights, calibrated to the camera. Sprint and weapon switching lower the complete assembly. The less-refined secondary weapons retain their previous presentation.
