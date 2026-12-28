# LUNA-7 · ground vehicle proving course

This bounded change adds an opt-in proving loop for the existing Rapier jeep and tank. It is mounted only while `AFGame.gameMode === 'sandbox'`; Conquest never receives course geometry, checkpoint state, or rendering hooks while the course is inactive.

The route is a short local loop beside the west vehicle park. A visible `GROUND VEHICLE COURSE` action opens the panel, and `VISIBLE START` performs the one explicit initial reset at the start marker. From there, normal W/A/D/S driving advances five ordered checkpoints:

1. Gate between two physical posts.
2. Low stepped bump run.
3. West steering turn.
4. Return gate.
5. Finish marker.

Every physical course piece is described once in `dist/vehicle-course.js`. The same dimensions and terrain bases feed `AFPhysics.createStaticBox` and the WebGL route mesh, so the gate posts and bumps share their collision definition. Checkpoint beacons use the same ground samples as visual markers and do not obstruct the route. Course colliders use the `vehicle-course-` prefix and are removed on mode change, vehicle loss, or reset detection. The panel reports speed, contact, pitch, roll, elapsed time, and ordered progress.

The live route was driven in Chromium WebGL with a jeep using ordinary keyboard input after the visible start. The recorded run advanced all five checkpoints and finished in about 34.9 seconds; the vehicle travelled through the gate and bump run before the steering legs. No checkpoint transition teleports the vehicle. `tests/vehicle-course-live.mjs` captures `start.png`, `finish.png`, a WebM run, JSON telemetry, and validates movement distance, bounded sample displacement, ordered completion, and collider cleanup.

Run the live check with the local web server:

```sh
AF_LOCAL_ONLY=1 PORT=8797 node tools/serve-web.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/vehicle-course-live.mjs
```

The course is intentionally small and sandbox-only. Its obstacles are static Rapier boxes, and the bump run is a low stepped surface that the existing vehicle controller can cross. It does not claim full suspension articulation, deformable terrain, tank-specific timing, multiplayer behavior, or a new production battlefield. The existing aircraft and continuous renderer remain unchanged by this module; the root integration supplies the script hook/menu placement.
