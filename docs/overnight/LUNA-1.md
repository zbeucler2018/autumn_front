# Luna 1 — ground vehicle dynamics

## Native controller research

The bundled `dist/vendor/rapier.mjs` exports `DynamicRayCastVehicleController` and `World.createVehicleController`. The controller uses one dynamic rigid chassis and raycast wheels. Each wheel has a local connection point, suspension direction, axle, rest length and radius; wheel suspension stiffness, compression/relaxation damping, friction slip, engine force, brake and steering are configurable. `updateVehicle(dt, ...)` must run before `World.step()` and directly updates the chassis velocity.

Primary references:

- Rapier JavaScript vehicle controller documentation: https://rapier.rs/docs/user_guides/javascript/vehicle_controller/
- Rapier JavaScript API: https://rapier.rs/javascript3d/classes/DynamicRayCastVehicleController.html
- Upstream implementation, including suspension and traction equations: https://github.com/dimforge/rapier/blob/master/src/control/ray_cast_vehicle_controller.rs

Rapier is already shipped in this repository under `dist/vendor/rapier.mjs`; its attribution and redistribution notice remain in `dist/vendor/RAPIER-LICENSE`.

## Implementation milestone

`AFPhysics.createVehicle` creates dynamic CCD chassis bodies for jeeps and tanks, attaches four native raycast wheels, and tags the chassis for filtering. `AFPhysics.driveVehicle` applies throttle, steering and brake controls. `AFPhysics.step` updates each controller before the shared Rapier step, then copies the body transform, momentum and wheel contact/suspension measurements into the gameplay vehicle. Boats and aircraft retain their existing collider/flight paths. Ground AI and player driving call the same dynamic controller.

The body has explicit mass, linear/angular damping, friction, and CCD. Terrain and static obstacles are included in wheel raycasts; the chassis is filtered out. Normal movement never sets a dynamic body's transform. `setPosition` remains available for spawn, redeploy and test fixtures. `recoverVehicle` is an explicit rollover recovery that preserves yaw, clears momentum, and lifts the chassis above the measured terrain surface.

## Current evidence and limits

`tests/ground-contact.mjs` passes on port 8791 with dynamic jeep movement, steering, wheel contact and a Rapier obstacle sweep. The existing pose helper remains available for analytic slope checks. The controller's wheel rays are a compact suspension model: wheels are not separate rigid bodies, and tracked vehicles use four suspension contacts rather than independent track links. This is intentional for browser cost and keeps all ground vehicles on Rapier.

Further proving-ground work should record flat, bump, slope/crest, ditch, obstacle, vehicle contact and rollover/recovery runs with before/after captures and measured body/wheel state. GPU performance claims require the reserved exclusive headed window; parallel browser checks are functional evidence only.

## Executable proving-ground evidence

`tests/dynamics-proving-ground.mjs` runs against `AF_URL=http://127.0.0.1:8791` and writes `artifacts/vehicles/dynamics-before.png`, `dynamics-after.png`, and `dynamics-proving-ground.json`. The test opens the sandbox pause tools, verifies the native controller and body lookup, settles a jeep on four contacts, records suspension compression and force, accelerates, reverses, brakes, drives into a rigid obstacle, and performs an explicit rollover recovery. It then runs a tank differential-traction turn. The latest run passes with four jeep wheel contacts, zero measured terrain penetration, a blocked obstacle lane, and a tank heading change under native rigid-body simulation.

The shipped jeep uses a 650 kg dynamic chassis and the tank uses a 1200 kg light-tank chassis. Tank turning combines left/right wheel-force differential with a bounded grounded Rapier torque impulse because ray-wheel lateral friction otherwise makes skid steering too slow. Braking uses a per-step mass-scaled impulse (`mass * 6 m/s² * dt / 4` per wheel) rather than deleting velocity. The ride-height connection offset is matched to the decoded model bounds (both vehicle meshes have minY=0); the flat proving lane renders the chassis root within a few centimetres of the terrain.

`createDynamicBody` is also the shared tagged debris primitive. It accepts mass, CCD, friction/restitution, rotation, linear and angular velocity, and is paired with `removeDynamicBody`, `body`, `sleep`, and center-based `dynamicSnapshot` APIs for destruction integration.

## Steering and ownership follow-up

The tank turn assist now targets a bounded grounded angular rate (1.8 rad/s at full steering) through a torque impulse derived from chassis inertia. It only runs with at least two wheel contacts and near-zero throttle, so ordinary driving remains wheel-force driven and body pitch/roll are preserved. The latest port 8791 proving run measured 1.44 rad of tank heading change in three seconds, with native wheel contacts and no page errors. Dynamic player and AI cannon shells now carry the immutable `combatSource` snapshot as both owner and source; shell filtering accepts the snapshot's `creditActor` id. Dynamic unoccupied vehicles are excluded from the legacy kinematic coast path, so their bodies continue to coast and brake under Rapier.

## Incline collision correction

The dynamic chassis collider uses a wheel-supported footprint (`0.96 * halfX`, `0.88 * halfZ`) and a small local lift (`0.22 m` jeep, `0.28 m` tank) while render pose and model bounds continue to use the full mesh half extents. This keeps the hull above the wheel contact line so the front corner does not catch a moderate incline before the suspension can climb it. The independent Rapier heightfield contract now reaches x=12.04 on a 0.2 gradient, reaches 0.202 rad maximum pitch, remains above the sampled surface within 0.02 m, but did not reach the wall in that short test. Flat acceleration, reverse, braking, rotated-offset and wall-stop checks remain passing.

The proving capture test now records active chase-camera frames rather than a paused menu. `artifacts/vehicles/dynamics-before.png` visibly shows the jeep on the lane and `dynamics-after.png` visibly shows the tank after the native turn run; both were inspected after the port 8791 run. The JSON remains the executable measurement record; the captures are local ignored evidence.

## Grade traction tuning

The 0.2-gradient heightfield exposed a force balance issue: the initial jeep momentum reached the incline, then the chassis rolled backward because the original `1.45 * mass` engine force was below the grade load. Jeep engine force is now `3.0 * mass`, distributed across front and rear wheel pairs. Tank differential force remains `1.1 * mass` per ray at full straight throttle; both use native wheel-controller forces. The 40-second jeep fixture reaches the wall lane at x=20.12 (wall center x=22 with 0.2 m half width), max pitch 0.237 rad, and remains within 0.019 m of the sampled surface. A tank run on the same grade retains four wheel contacts while climbing.

## Integration scope correction

The menu is labeled Suspension Diagnostics. It shows native wheel/chassis state,
permits explicit recovery, and supports controller focus/back/resume. The prior
Run Course button only applied timed inputs at the current location and could
not run while paused; it has been removed. An authored interactive proving map
was not delivered by this workstream. Controlled native Rapier fixtures cover bumps/grade/wall contact;
these must not be described as an authored in-game proving ground.

The subsequent Luna7 workstream adds a separate interactive five-checkpoint
course with physical bumps, ramp and obstacles, integrated and driven by root.
See LUNA-7.md and the consolidated report for that evidence.

## Root independent expansion

The actual tank bounds also climb the 0.2 grade and stop at x=19.09 before the wall: four contacts, maximum pitch0.264rad, minimum sampled root clearance−0.094m. A driven jeep colliding with a stationary braked tank transfers momentum (peak tank speed2.52m/s) and remains behind the tank. These are deterministic real Rapier fixtures, not rendered FPS measurements.
