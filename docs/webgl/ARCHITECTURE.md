# Browser architecture

The game preserves Amber Skies' own WebGL2 renderer rather than replacing its engine. The render canvas is 340 pixels high, upscaled with nearest-neighbor sampling; cockpit/HUD canvas is 680 pixels high. GLSL retains ordered Bayer dithering, stepped shading, atmospheric haze, water shallows/reflections and procedural clouds. Actual 3D triangle geometry and depth testing are used throughout.

| Module | Responsibility |
| --- | --- |
| `world.js`, `map.js` | Worker-generated 1024², 16.384 km heightfield; battlefield grading, roads, objectives, obstacles and spawns |
| `render.js` | Original terrain LOD, sky, water, atlas trees, aircraft and shader infrastructure |
| `scene.js`, `battle-render.js`, `flags.js`, `vegetation.js` | Ground geometry, spatially batched cells, instanced physical forest, animated soldiers, vehicles, projected shadows, objective flags |
| `models.js`, `viewmodel.js`, `interiors.js` | Baked licensed meshes, first-person weapon poses, vehicle instrument panels |
| `physics.js` | Rapier terrain, obstacle and entity colliders; capsule motion, crouch, raycasts and swept projectile collision |
| `navigation.js` | Recast navmesh generation, spatially indexed obstacle rasterization and obstacle-aware paths |
| `game.js` | Fixed-step simulation, deployment, camera, objectives, tickets, respawn and match lifecycle |
| `ai.js`, `vehicle-ai.js` | Active infantry combat/pathing, crew assignment, road routing, patrols and mounted weapons |
| `vehicles.js`, `weapons.js` | Handling, entry/exit, damage, destruction, ammunition and projectiles |
| `input.js`, `hud.js` | Keyboard/mouse, controller/touch, deployment, minimap and combat feedback |
| `jet.js`, `cockpit.js`, `fx.js` | Preserved aircraft mesh/interior and adapted Amber Skies particle effects |
| `audio.js`, `battle-audio.js` | Original aircraft synthesis and new procedural battle Foley; no music |

Coordinates are metres, +Y up and +Z forward. Character coordinates are capsule centers. Vehicle visual origins are their ground-plane centers; their collision centers add half-height. The simulation updates character/vehicle positions before stepping Rapier and querying weapons. Rendering reads entity state and never advances gameplay.

The central navmesh samples terrain at 4 m and rasterizes at 1 m; the original entire-world heightfield remains 16 m between samples. Terrain grading improves local traversability but is not a new sub-meter terrain mesh. Imported geographic data can later provide `H`, a compatible `ground(x,z)` sampler and map metadata without changing entity systems. Terrain rendering and collision must be updated together.

Static ground meshes are transformed and batched into spatial cells; distant terrain uses the original LOD rings and vegetation atlas. Actors, nearby physical vegetation and vehicle meshes use genuine geometry. Collision proxies match obstacle footprints; they do not resolve every decorative branch or leaf. Shadows are projected geometry, not full shadow maps or global illumination.

Physical woodland uses deterministic positions from the original atlas grove. `AFVegetation.prepare(renderer)` runs before scene, collision and navigation setup, adding trunk proxies to shared map data. Species geometry is instanced and culled near the camera; the atlas still supplies the distant forest. See [vegetation integration](VEGETATION.md). The render height adapts between 240 and 340 pixels if sustained frame times exceed the target; the tested GPU normally stays at 340.
