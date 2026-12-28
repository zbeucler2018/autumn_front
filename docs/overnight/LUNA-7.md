# LUNA-7 · ground vehicle proving course

This bounded change adds an opt-in proving loop for the existing Rapier jeep and tank. It is mounted only while `AFGame.gameMode === 'sandbox'`; Conquest never receives course geometry, checkpoint state, or rendering hooks while the course is inactive.

The route is a short local loop beside the west vehicle park. From the sandbox pause menu, `GROUND VEHICLE COURSE` mounts the course, performs the one explicit reset at the start marker, and resumes play. The passive HUD reports the current checkpoint, direction, distance, speed, and elapsed time. `STOP VEHICLE COURSE` removes the course while leaving the pause menu open. From there, normal W/A/D/S driving advances five ordered checkpoints:

1. Gate between two physical posts.
2. Low stepped bump run.
3. West steering turn.
4. Return gate.
5. Finish marker.

Every physical course piece is described once in `dist/vehicle-course.js`. The same dimensions and terrain bases feed `AFPhysics.createStaticBox` and the WebGL route mesh, so the gate posts and bumps share their collision definition. Checkpoint beacons use the same ground samples as visual markers and do not obstruct the route. Course colliders use the `vehicle-course-` prefix and are removed by the root game lifecycle hooks or the stop action. The timer freezes at the finish checkpoint, and the active checkpoint beacon is highlighted in amber.

The live route is driven in Chromium WebGL with a jeep using the pause-menu start action followed by ordinary keyboard input. The recorded run advances all five checkpoints and finishes in about 16 simulated seconds; the vehicle travels through the gate and bump run before the steering legs. No checkpoint transition teleports the vehicle. `tests/vehicle-course-live.mjs` captures `start.png`, `finish.png`, a WebM run, JSON telemetry, and validates pause-menu start, movement distance, bounded sample displacement, ordered completion, and stop cleanup.

Run the live check with the local web server:

```sh
AF_LOCAL_ONLY=1 PORT=8797 node tools/serve-web.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/vehicle-course-live.mjs
```

The course is intentionally small and sandbox-only. Its obstacles are static Rapier boxes, and the bump run is a low stepped surface that the existing vehicle controller can cross. It does not claim full suspension articulation, deformable terrain, tank-specific timing, multiplayer behavior, or a new production battlefield. The existing aircraft and continuous renderer remain unchanged by this module; the root integration supplies the script hook/menu placement.

## Integrated validation

Root wires update after the normal Rapier step and deactivation into normal match reset, rather than relying on debug wrappers or a separate timer. The root live run completed all checkpoints at16.20 simulated seconds and stopped the capture after completion; its final timer stayed frozen. All seven course colliders were removed on stop. The pass used ordinary keyboard input, without calling the course update from the test. Root also corrected compass east/west, moved the HUD below match status and cached a fixed set of checkpoint meshes to avoid growing GPU buffers on repeated runs. `tests/controller-native.mjs` covers controller start/stop separately.
