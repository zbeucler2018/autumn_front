# Luna 2 — selective destruction

This branch adds authored, bounded destruction for the existing enterable `inn`
and `farmhouse`. Each building has split dividing-wall sections per floor,
glazing panes, doors, and a waist-high cover crate. `AFDestruction.damage()`
accepts only the registered Rapier hit entity/part, applies material health
(glazing 35, cover 65, doors 70, masonry 100), removes the matching collider at
zero health, and renders four pre-fractured rubble boxes at the breach
shoulders. `AFBuildings.mesh()` omits the piece, while
`AFNavigation.rebuildBuilding()` regenerates local Recast from remaining
pieces. `AFDestruction.reset()` restores render, collision, navigation, and
rubble state.

The renderer filters enterable buildings out of immutable static cells and
uses the cached authored mesh until a damage/reset revision. Rubble is capped
at 32 active boxes, event history is capped at 128 records, and distance
cleanup removes only rubble. The opened structure remains destroyed until
reset. There is one Rapier world and no runtime fracture solver.

When Luna 1's dynamic adapter is present, rubble is created through
`AFPhysics.createDynamicBody(id, position, halfExtents, entity, options)` and
updated through `dynamicSnapshot`, then put to sleep with `sleep` after its
velocity settles. The bounded static-box path remains a deterministic fallback
for this isolated branch; it is not presented as the final dynamic-debris
implementation.

## Provenance and reuse

The implementation reuses the repository's existing Rapier 0.21 and Recast
0.44 modules, existing `AFScene.helpers.box` geometry, and the battle renderer.
The enterable building mesh and furniture are existing authored repository
geometry; no new external art or fracture/runtime dependency was introduced.
The approach is authored pieces plus bounded rigid boxes, rather than a
reusable generic destruction framework. Existing vendor license files remain
authoritative.

## Executable checks and course

Start the isolated server and run the direct state/collider check:

```sh
AF_LOCAL_ONLY=1 PORT=8792 node tools/serve-web.mjs
AF_URL=http://127.0.0.1:8792 \
  PLAYWRIGHT_BROWSERS_PATH=/home/service/repos/autumn-front/.cache/playwright \
  node tests/destruction.mjs
```

The live-input course selects the production engineer class, launches its
anti-armor rocket with the real `X` input, and then uses production WASD
movement. Teleporting only places the inspection player at the authored wall;
no destruction call is made by the course. It verifies explosion attribution,
health depletion, rocket ammunition use, player survival, and crossing the new
passage. Rifle hits are intentionally reduced against masonry so small arms
chip walls without erasing a structural panel. `LIVE_CAPTURE=1` also writes the four browser frames and
`artifacts/destruction/overnight-destruction-live.gif`.

```sh
AF_URL=http://127.0.0.1:8792 \
  PLAYWRIGHT_BROWSERS_PATH=/home/service/repos/autumn-front/.cache/playwright \
  QA_HEADLESS=1 LIVE_CAPTURE=1 node tests/destruction-live.mjs
python3 - <<'PY'
from PIL import Image
from pathlib import Path
frames = [Image.open(p).convert('RGB') for p in sorted(Path('artifacts/destruction').glob('live-*.png'))]
frames[0].save('artifacts/destruction/overnight-destruction-live.gif', save_all=True,
               append_images=frames[1:], duration=260, loop=0)
PY
```

The captured evidence reports page URL `http://127.0.0.1:8792/`, build
`0.3.0`, no page errors, an explosion-attributed breach, wall health below
zero, and
local player Z `5.14` after crossing from `-2.2` through `wall-lower-a`.
The GIF and JSON report are under `artifacts/destruction/`.

The production integration is deliberately small: `weapons.js` sends each
hitscan result to `AFDestruction.damage`, `vehicles.js` sends cannon splash to
`explode`, `equipment.js` sends rocket splash to `explode`, and `game.js`
updates/reset the bounded system. Explosion damage uses range falloff and a
Rapier ray occlusion check. No nearest-piece fallback is used for hitscan, so a
bullet striking ordinary ground or furniture cannot destroy a nearby wall.

## Limits

Wall, glazing, cover, and door removal support persistent render/collision
state and local Recast rebuild. NPC route adaptation depends on the async local
Recast rebuild completing before its next route query; this branch does not
claim a dedicated NPC-route demonstration. Trees and full structural collapse
are not enabled. Dynamic rubble requires Luna 1's tagged adapter when the
branches are combined; until then the local fallback is static but capped,
sleep-safe, and traversability-tested.

## Integration corrections

Root corrected the mutable-building draw order to bind the battle shader before
using its uniforms. Rubble uses a centered mesh and the body's quaternion basis
directly, avoiding the previous axis-swapped Euler conversion and doubled height
offset. Native Rapier sleep is respected; low linear velocity alone no longer
freezes airborne fragments. Retired mesh buffers are deleted after revisions or
cleanup, door state resets on match restart, and debris IDs use a monotonic
counter. `tests/destruction-transforms.mjs` covers these transform/program rules.

A second browser integration check found that `Renderer` is a classic-script
lexical class, not `window.Renderer`. The original optional wrapper never ran,
leaving destroyed walls visibly baked into static geometry. The integration now
resolves the actual lexical class; the transform contract includes this browser
binding case. Dynamic rubble may require stepping/jumping over fragments; the
live course keeps continuous player position after firing, without its previous
post-explosion teleport reset.

Integrated live test: engineer rocket consumed one round, generated four
destruction events and16 native dynamic rubble bodies; ordinary W + jump input
crossed the breached interior wall to localZ4.95. No post-shot teleport and no
page errors. Tree falling and structural collapse remain deferred.
