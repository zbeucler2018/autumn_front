# Luna 2 — selective destruction

This branch adds authored, bounded destruction for the existing enterable `inn`
and `farmhouse`. Each building has split dividing-wall sections per floor,
glazing panes, and a waist-high cover crate. `AFDestruction.destroy(building,
destructionId)` marks a piece destroyed, removes its Rapier box, and renders
four pre-fractured rubble boxes. `AFBuildings.mesh()` omits the piece, while
`AFNavigation.rebuildBuilding()` regenerates local Recast from remaining
pieces. `AFDestruction.reset()` restores render, collision, navigation, and
rubble state.

The renderer filters enterable buildings out of immutable static cells and
draws their current mesh each frame. Rubble is capped at 32 active boxes and
has explicit sleep and distance cleanup APIs. There is one Rapier world and no
runtime fracture solver. Cleanup removes only rubble; the opened structure
remains destroyed until reset.

## Provenance and reuse

The implementation reuses the repository's existing Rapier 0.21 and Recast
0.44 modules, existing `AFScene.helpers.box` geometry, and the battle renderer.
Their existing vendor license files remain authoritative. No new assets or
fracture/runtime dependency was introduced. The approach is authored pieces
plus bounded rigid boxes, rather than a generic framework.

## Executable checks and course

```sh
AF_LOCAL_ONLY=1 PORT=8792 node tools/serve-web.mjs
AF_URL=http://127.0.0.1:8792 \
  PLAYWRIGHT_BROWSERS_PATH=/home/service/repos/autumn-front/.cache/playwright \
  node tests/destruction.mjs
```

The browser course verifies visible wall/glazing changes, removed Rapier
actors, capped rubble, a Recast rebuild, and reset restoration. The curated
close interior view is `artifacts/destruction/breach-close.png`; `course.json`
records the target and rubble count.

The approved weapon-loop integration is intentionally small:

```js
AFDestruction.damage({ entity: hit.entity, point: hit.point }, weapon.damage, 'rifle');
```

Call it only for a ray hit on a registered piece (or for an explosion target),
then call `AFDestruction.update(dt)` from the simulation loop. After that hook,
the headed course is: fire at `wall-lower-a`, walk through the cleared opening
with normal WASD input, and continue to the stairs. This branch does not rewrite
`game.js` or `weapons.js`; Astra owns that hook and the final GIF capture.

## Limits

Wall, glazing, cover, and door removal are supported, including persistent
render/collision state and local Recast rebuild. Fallback rubble is static until
Luna 1 supplies its tagged dynamic-debris create/remove/sleep API. Trees and
full structural collapse are not enabled. NPC route adaptation depends on the
async local Recast rebuild completing before the next route query; no live AI
route claim is made here. A final damage-and-entry GIF still needs the Astra
weapon hook and reserved headed-window capture.
