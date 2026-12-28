# Quaternius Ultimate Guns

Current public inputs are the retained `source/AssaultRifle_1.obj`, `source/Pistol_1.obj` and their MTL files. The WebGL converter bakes these into the static model bank. The approved first-person rifle uses the separately credited Quaternius GLB described in `docs/webgl/INFANTRY-SOURCES.md` from the repository root.

Selected and converted from Quaternius's **Ultimate Gun Pack by Quaternius**.

- Source pack page: https://quaternius.com/packs/ultimategun.html
- Free download mirror used: https://quaternius.itch.io/50-lowpoly-guns
- License: CC0 1.0 Universal (public domain dedication), see `License.txt`.
- Source archive: `assets/third_party/.tmp/ultimate_guns.zip` (kept out of the
  shipped asset set); downloaded 2026-12-26.

The following notes describe historical Godot conversions, not the current WebGL coordinate system or a list of currently distributed GLBs. Those imported GLBs used Godot's weapon convention: muzzle toward Godot `-Z`,
Godot `+Y` up, with a `WeaponRoot` node and markers named `GripOrigin`,
`SightAim`, and `ScopeEye`. Dimensions are normalized to practical firearm
lengths while preserving the pack's low-poly geometry and flat material colors.

| Asset | Source FBX | Length | Approx. triangles | Markers |
| --- | --- | ---: | ---: | --- |
| `res://assets/models/weapons/quaternius_pistol.glb` | `Pistol_1.fbx` | 0.28 m target | 1,040 | GripOrigin, SightAim, ScopeEye |
| `res://assets/models/weapons/quaternius_rifle.glb` | `AssaultRifle_1.fbx` | 0.92 m target | 1,256 | GripOrigin, SightAim, ScopeEye |
| `res://assets/models/weapons/quaternius_sniper.glb` | `SniperRifle_1.fbx` | 1.15 m target | 1,382 | GripOrigin, SightAim, ScopeEye |

The pack's source meshes are single low-poly meshes with colored FBX material
slots; no external texture files are required by these GLBs.
