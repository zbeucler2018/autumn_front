> Historical initial WebGL integration notes. For the current Mint soldier, WRAD arms, rifle and GPU skinning pipeline, see [INFANTRY-SOURCES.md](INFANTRY-SOURCES.md) and [INFANTRY-PIPELINE.md](INFANTRY-PIPELINE.md).

# Autumn Front WebGL assets

`dist/models.js` exports `globalThis.AFModels`. `await AFModels.load()` returns
thirteen `Float32Array` meshes:

| Key | Source and baked dimensions (m) | Baked scale / root offset |
| --- | --- | --- |
| `jeep` | Zsky Jeep; 2.039 W × 2.330 H × 4.556 L | 1.00; source X/Z centered, source Y minimum at ground |
| `tank` | Zsky Light_Tank; 2.776 W × 3.241 H × 6.224 L | 1.35; source X/Z centered, source Y minimum at ground |
| `tankHull` | Zsky Light_Tank lower/body subset | 1.35; same ground origin as `tank`, safe fallback for articulated rendering |
| `tankTurret` | Zsky Light_Tank upper central shell subset | 1.35; same vehicle origin, suggested local pivot `[0,1.95,.48]` |
| `tankBarrel` | Zsky Light_Tank cannon and muzzle sleeve | 1.35; same vehicle origin, suggested local pivot `[0,1.95,.48]`, +Z forward |
| `boat` | Zsky MilitaryBoat; 4.804 W × 3.019 H × 12.701 L | 0.48; source X/Z centered, source Y minimum at ground |
| `rifle` | Quaternius AssaultRifle_1; 0.058 W × 0.373 H × 0.920 L | 0.296; source +X remapped to +Z |
| `pistol` | Quaternius Pistol_1; 0.050 W × 0.179 H × 0.280 L | 0.154; source +X remapped to +Z |
| `lmg` | Authored Autumn Front LMG GLB; 0.155 W × 0.313 H × 0.950 L | 0.496; authored node transform baked, muzzle remapped to +Z |
| `soldierTorso` | `infantry_soldier.glb` torso kit; local pivot 0.95 m | 1.00; X/Z centered, mesh translated down 0.95 m from the common boot root |
| `soldierHead` | same GLB head/helmet/neck kit; local pivot 1.55 m | 1.00; mesh translated down 1.55 m from the common boot root |
| `soldierArm` | same GLB left arm kit, placed twice by the renderer; local pivot 1.25 m | 1.00; canonical left arm centered at x=0 and translated down 1.25 m |
| `soldierLeg` | same GLB left leg kit, placed twice by the renderer; local pivot 0.78 m | 1.00; canonical left leg centered at x=0 and translated down 0.78 m |

Each mesh is interleaved as `position.xyz, normal.xyz, color.rgb` per vertex,
with unindexed triangles. Source linear material factors are baked through the
sRGB display curve expected by the renderer, so dark metal and olive surfaces
retain readable highlights; there are no texture or engine dependencies. Coordinates are metres,
`+Y` up, `+Z` forward, and vehicle origins are ground-plane centers. The source
soldier is split by its authored names before baking, so a caller can render
arms and legs as independent objects and rotate their roots for walk, recoil,
and aim poses. The torso/head/arm/leg arrays are pre-centered around the pivots
used by `Renderer.prototype.drawSoldier`; the canonical arm and leg are
left-side meshes so the renderer can place one at each side without drawing
both sides twice. The complete soldier remains approximately 1.85 m tall.

`tools/convert-models.mjs` is the reproducible offline converter. It decodes
GLB accessors and node transforms and triangulates OBJ/MTL files, then emits
`dist/models.js` and `dist/assets/models-manifest.json`.

## Licenses and attribution

- Jeep, Light_Tank, and MilitaryBoat: **Low Poly Military Vehicles** by Zsky
  (`assets/third_party/zsky/ATTRIBUTION.md`), CC BY 4.0. The attribution file
  includes the source URL and author credit.
- Rifle and pistol: **Ultimate Gun Pack** by Quaternius
  (`assets/third_party/quaternius_ultimate_guns/README.md` and `License.txt`),
  CC0 1.0 Universal.
- Infantry: original Autumn Front `assets/models/characters/infantry_soldier.glb`.
- LMG: original Autumn Front `assets/models/weapons/lmg.glb`.

The converter bakes geometry and material colors into raw arrays; it does not
ship a source texture dependency or a runtime glTF loader.

## Ground cockpit

`dist/interiors.js` exports `globalThis.drawGroundCockpit(ctx,w,h,state)`.
`state` accepts `{type, speed, heading, health, time, throttle, steer, brake}`. `heading` is
radians; speed is in metres per second (converted to km/h for display); health and throttle
are normalized `0..1`. The function draws the armored three-pane windshield,
windshield wipers, steering wheel, throttle/brake levers, screw fasteners, and
live speed/heading/temperature/hull gauges for Jeep, tank, and boat interiors.
The windshield tint and glare are translucent because this canvas is composited
over the WebGL world; the armored mullions and lower instrument bench remain
opaque geometry.

## First-person viewmodel

`dist/viewmodel.js` is loaded after `battle-render.js` and replaces
`Renderer.prototype.drawWeapon`. It keeps the supplied weapon mesh at its
physical scale, adds independent procedural left/right glove and sleeve meshes,
and adds a receiver sight to the rifle. The view offset and sight alignment are weapon-specific, expressed in metres relative to the camera's right/up/forward basis. Walk bob, recoil, ADS, and
reload all drive the same assembly; reload pulls the support hand away before
returning it to the fore-end. `globalThis.AFViewmodel.meshes` exposes the raw
interleaved hand, sleeve, and sight arrays for diagnostics.
