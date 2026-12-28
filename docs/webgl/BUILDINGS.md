# Enterable buildings

The inn and farmhouse are continuous two-floor interiors in the existing battlefield. Original structural meshes include doors, window openings, floor slabs, a stairwell, sixteen 20 cm stair risers, entry steps, beams and trim. `dist/buildings.js` creates the structural triangle meshes and corresponding Rapier boxes from the same dimensions. Openings are actual gaps; furniture has simplified blocking boxes. Swinging doors use moving static colliders and the normal F interaction. Nearby bots can request a closed door to open.

## Furniture provenance and rebuilding

Seven retained Furniture Kit 2.0 GLBs are by **Kenney**, licensed **CC0 1.0**: chair, table, bookcaseOpen, books, radio, bedSingle and lampRoundTable. Original source: [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit). The retained files were obtained from the [laanlabs/openPlan3D mirror](https://github.com/laanlabs/openPlan3D/tree/afd4f46c721e5ba97bf6ec88c4e8b61c5c9fd17e), pinned to revision `afd4f46c721e5ba97bf6ec88c4e8b61c5c9fd17e`.

`assets/buildings-source/provenance.json` records the original URL, mirror revision and SHA-256 of each GLB and the accompanying `furniture-kit-License.txt`. All eight retained file hashes were verified against that manifest during this release documentation pass. The manifest establishes which mirror bytes were used; it does not claim independent byte identity with a newly downloaded upstream archive.

`tools/bake-furniture.py` imports the GLBs with Blender's Python API, applies object transforms, converts axes, extracts flat triangle normals/material colors, and roots each mesh at its bottom center. The output is `dist/furniture.js`, in the existing position/normal/color format; dimensions and triangle counts are recorded in `assets/buildings-source/bake.json`. No runtime glTF loader is required.

With the repository's existing local Blender Python setup:

```sh
PYTHONPATH=.tools/bpy .tools/python-runtime/cpython-3.11.15-linux-x86_64-gnu/bin/python3.11 tools/bake-furniture.py
```

Alternatively run the script in a Python environment with a compatible `bpy` installation. Rebuilding uses retained files and needs no network access.

## Navigation and collision

The coarse outdoor Recast mesh excludes whole building footprints. Each enterable building receives a finer local Recast mesh containing terrain and structural box triangles; portal routes connect local and outdoor meshes. Runtime movement still uses the actual Rapier capsule, with 40 cm autostep and game-owned gravity. Recast points are guidance, not position teleports. Moving doors are handled by collision and interaction rather than rebuilding the navmesh every frame. Furniture collision can require local avoidance; local navigation currently rasterizes structural parts, not each furniture model.

`ground()` uses bilinear terrain interpolation while the Rapier heightfield is triangulated, so small sampled ground-height differences remain possible. Gravity must reset vertical velocity on grounded contact. Imposing a constant downward displacement of 0.05 m per 60 Hz step incorrectly applies 3 m/s downward motion and can defeat stair stepping.

## Evidence

Run `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/buildings.mjs`. The controlled test checks entry, solid wall and closed-door blocking, player stair ascent/descent, wall/window ray behavior, and complete bot capsule routes up and down both buildings at 60 Hz. All assertions passed in the recorded report `artifacts/combined-arms/buildings.json`; no browser exceptions were recorded. Bot routes travel approximately 24–26 m each without movement teleports.

`tests/building-capture.mjs` separately records normal keyboard W entry and stair climbing plus F door opening/closing. Chapter-start camera fixtures are visibly labelled. Evidence includes `building-capture.json`, five PNGs, `building-door.gif`, and `building-walkthrough.webm` under `artifacts/combined-arms/`, with curated copies under `dist/media/combined-building-*`. Inspected frames rendered internally at 537×340. This is functional/visual evidence, not a performance benchmark.

`tests/squad-interior.mjs` additionally issues actual squad hold orders to the upper floor and then the lower landing of both archetypes. Production `updateAI` follows the routes with Rapier collision, without position warps or direct goal/path overrides. Navigation endpoints use foot/floor coordinates; soldier state stores capsule centers. All four traversals pass, with maximum per-step movement below 0.34 m.
