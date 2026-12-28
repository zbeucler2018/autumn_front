# Terrain road material

Ordinary roads and the airstrip are painted on the existing terrain triangles. `dist/roads.js` derives a bounded world-XZ mask from `AFMap.roads`; the runway retains its existing authored centre, heading, length and width. There are no road ribbon meshes, height offsets, extra terrain samples or extra colliders. The world heightfield, terrain vertex shader, LOD topology, physics and vehicle handling are unchanged. The graded east-depot causeway remains actual terrain, not an unsupported bridge.

The mask unions all rounded shoulders before all rounded asphalt strokes. Each road's dashed centre marking is erased within other carriageways, including a one-metre margin at junctions. Red, green and blue store shoulder, asphalt and paint coverage. The current map uses a 2048 × 1440 RGBA texture (about 11.25 MiB); texture unit 5 is separate from the existing terrain, vegetation and soldier textures. Upload explicitly preserves the pixel-unpack flip state. Bounds prevent texture-edge repetition outside the battlefield.

The land fragment blends road albedo before the existing stepped sunlight, violet shadows, haze and dithering. Outside the mask the original albedo/shading is retained. Roads therefore cannot float independently above the rendered terrain, including across LOD transitions. This does not change the pre-existing difference between coarse terrain LODs and the physics heightfield.

`AFRoads.build(map, options)` returns serializable descriptors, texture extent and resolution. `sample(plan, x, z)` is an analytic binary geometry reference; canvas edge antialiasing and subpixel paint coverage are intentionally not represented by that function. `rasterize(plan)` produces the actual mask. `install(gl, landProgram, map)` uploads it and sets the two land uniforms. Runtime access is `renderer.roadMaterial = { plan, texture }`.

Elevated/bridge/deck descriptors are rejected with an explicit error. A future physical deck requires a separate mesh and collider implementation; declaring a deck object does not bypass this check. No dependencies or assets were added.

## Validation

- `node tests/road-material.mjs`: crossing union, shoulder bands, rounded turn, dash/gap, junction paint suppression, map bounds, graded causeway acceptance and unsupported elevation rejection.
- `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/road-material-live.mjs`: actual game startup, WebGL uniform/upload state, actual canvas mask pixel checks, no browser/GL errors, and screenshots at ground level, the causeway and either side of the camera's 256 m LOD snap boundary. Set `AF_URL` to the local test server when needed.

The browser capture uses positioned cameras at the normal 340-pixel internal vertical resolution. It is functional/visual evidence, not a performance benchmark or an assertion that terrain LOD switching itself is invisible. Reports and screenshots are generated under ignored `artifacts/road-material/`.
