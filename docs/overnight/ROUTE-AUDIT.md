# Ground route audit

This bounded diagnostic used the frozen integration build through loopback port 8798. It ran one focused replay around the two recorded patrol coordinates and one 100-second normal 64-slot simulation. It changed no gameplay source and did not alter flight code.

The focused replay confirmed that both coordinate/heading pairs are physically traversable when unrelated actors are disabled. The jeep moved from `(249.46,-58.03)` to `(261.48,-77.83)` and advanced to waypoint 1. The tank moved from `(201,-29)` to `(188.61,-18.84)`. This rules out a deterministic terrain or route-graph dead spot by itself.

The normal replay produced a reproducible stall for the tank at approximately `(305,-81)`. Its forward one metre sweep reported `s19`, `kind: character`, at fraction `0` on 41 sampled frames from t=40.0 through t=92.0. The vehicle had all or most wheels in contact, but near-zero linear velocity while the AI continued commanding throttle and steering. A later sample reported `s11` once. The collision is therefore an infantry actor blocking the vehicle hull, combined with the lack of actor avoidance in the ground vehicle controller. The current `vehicle-ai.js` route follows road waypoints and `physics.js` dynamic driving lets Rapier resolve the collision; there is no route replan or actor separation for a character hit.

The observed result explains the blocked counter without requiring a navigation failure. The 183 blocked events in `integrated-patrol-64.json` should be treated as repeated recovery attempts against dynamic actor collisions. The diagnostic does not prove that every one of the 183 events has the same blocker, and the older v4/v5 coordinates were not accompanied by heading or per-event collision telemetry.

The smallest defensible gameplay change is to add a dynamic-character blocker branch to the existing recovery path: when a forward sweep reports a `character` hit at fraction zero or near zero, clear the current path and replan with a short lateral escape, while preserving the existing obstacle and terrain handling. A broad change to wheel friction, mass, suspension, or route graph is not justified by this run. If a behavior patch is deferred, retain the diagnostic fields (hit id/kind/fraction, wheel contacts, body velocity) in the next match artifact so the remaining v4 cases can be classified.

Evidence is in `artifacts/overnight/vehicle-route-diagnose.json` and `artifacts/overnight/vehicle-route-diagnose.png`; the harness is `tests/vehicle-route-diagnose.mjs`.
