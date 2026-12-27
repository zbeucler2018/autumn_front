# Near-field vegetation integration

`dist/vegetation.js` supplies faceted, GPU-instanced counterparts for the
deterministic Amber Skies grove. It keeps the original atlas forest for the
long view while making the exact central grove positions physical near the
player.

Load `vegetation.js` after `render.js` and before `game.js`. Once the worker
has produced the height and biome data and the renderer has been constructed,
call `AFVegetation.prepare(renderer)` before `AFScene.build()` and before
`AFPhysics.init()`. The call is idempotent and returns a summary like:

```js
const vegetation = AFVegetation.prepare(renderer)
// { total, groups: [deciduous, gold, plum, conifer], colliders, range }
const scene = AFScene.build(ground, renderer)
await AFPhysics.init({ heights: H, ground, map: AFMap })
```

Preparation asks `renderer.grove()` for the same deterministic records used by
the billboard forest, filters the road and building masks, creates four
instanced meshes, and appends narrow `tree-trunk` obstacles to
`AFMap.obstacles`. The navigation implementation must handle these obstacles
with its spatial bins; iterating every tree for every path sample defeats the
purpose of the instanced draw.

The renderer uploads one static mesh per species and updates small per-frame instance buffers. Trees are culled within 270 m and use complementary ordered coverage between 230–270 m, with an altitude transition back to the original atlas. Atlas species selection uses the same biome channel and random variation as the physical trees.

Grass and leaf litter use a deterministic 2.5 m world grid in a local patch, rebuilt only when the camera crosses a 10 m cell. Heights come from the actual terrain sampler; roads, water and buildings are excluded. This keeps cover available throughout the map without retaining millions of instances. Soft, mottled violet canopy patches conform to the heightfield and blend over the ground; they are an inexpensive approximation, not full shadow maps.

Run the review after the page has integrated the script and prepare call:

```sh
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/forest-review.mjs
```

The test writes `artifacts/webgl/forest-review.png` and a JSON report with
instance counts, visible near trees, draw calls, triangles, and page errors.
