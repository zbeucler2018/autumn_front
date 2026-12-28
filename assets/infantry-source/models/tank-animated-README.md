Quaternius Animated Tank 3 (CC0-1.0)

Source page: https://poly.pizza/m/FA5daiyZQq
Download URL and SHA-256 are recorded in `../download-verification.json`.
The runtime uses a baked static rest pose from `tank-animated-3.glb`, preserving
the authored body, tracks, turret and gun as separate raw WebGL buffers. The
source is 0.42x after converting Blender `(x length, y width, z up)` to game
`(x width, y up, z forward)` with `game = (source.y, source.z, -source.x)`.
The combined model is ground centered at x=0,z=0 and y=0 at the track contact.

The shared local cannon pivot is `[0, 1.62, 1.19]` m and the muzzle endpoint is
`[0, 1.65, 4.33]` m. `AFVehicleView.transforms(v, aimDirection)` returns

The source is named “Animated Tank”, but this release intentionally bakes its
rest geometry as static raw WebGL buffers. Track tread animation is not claimed
or implemented; movement is conveyed by the physics, steering, recoil, and
terrain-following pose while preserving the authored track and road-wheel
detail.
`basis`, `turretBasis`, `barrelBasis`, `turretOrigin`, `barrelOrigin`, and
`muzzle`; `playerVehicleAim` and battle rendering use the same result, so a
shell starts at the visible muzzle. Recoil translates the barrel along its
local +Z axis by up to 0.28 m and decays without changing jet control.

Rebuild the asset with:

```
PYTHONPATH=.tools/bpy .tools/python-runtime/cpython-3.11.15-linux-x86_64-gnu/bin/python3.11 tools/convert-quaternius-tank.py assets/infantry-source/models/tank-animated-3.glb preservation/research/tank/tank3.json .42 --apply
```

The release bake is injected into `dist/models.js` after the general model
converter. Run `node tests/tank-milestone-a.mjs` to verify the source hash,
stride, metre bounds, pivot and detail counts.
