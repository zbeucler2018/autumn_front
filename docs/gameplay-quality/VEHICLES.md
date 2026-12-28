# Ground vehicle dynamics candidate

This workstream keeps the existing Rapier `DynamicRayCastVehicleController`
and the authored jeep/tank meshes. Each vehicle remains a dynamic rigid body;
Rapier owns suspension contacts, chassis collisions, momentum and terrain
response. The game layer supplies wheel controls and reads the controller's
contact, suspension length and force telemetry.

The controller follows Rapier's documented update order: wheel controls and
`updateVehicle` run immediately before `World.step`. `setWheelBrake` accepts a
maximum wheel braking impulse. The game computes the per-wheel impulse as
`mass * desiredDeceleration * dt / 4`, keeping the requested braking force
dimensionally tied to the active timestep.
The added lateral tire damping is a small rigid-body impulse derived from the
chassis-relative side velocity and only runs while at least one wheel is in
contact. Tank yaw control uses the chassis up axis and progressive differential
track force; it does not teleport or overwrite the body heading.

Reference: <https://rapier.rs/docs/user_guides/javascript/vehicle_controller/>

## Validation

```text
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright \
AF_URL=http://127.0.0.1:8789 \
node tests/dynamics-proving-ground.mjs
```

The production browser path checks four-wheel contact, acceleration, reverse,
braking, static obstacle collision, rollover recovery and tank pivot turning.
It also runs the same jeep throttle input at headings 0, 90, 180 and 270
degrees and checks forward displacement in chassis coordinates. It also tests
steered turns at all four headings, checks that airborne side velocity is not
artificially damped, and measures a 20 m/s stop at 30, 60 and 120 Hz. The
latest production run passes with zero browser errors and zero measured
penetration. On the isolated flat production fixture, all rates run for the
same 10-second simulated duration and reach less than 0.5 m/s. The measured
time-to-stop is 4.40 s at 30 Hz, 3.50 s at 60 Hz and 1.96 s at 120 Hz; the
30/60/120 distances are 38.98, 32.25 and 19.20 m. These measurements are
reported as a multi-rate diagnostic rather than treated as equivalent vehicle
behavior; the 60 Hz result is the production baseline because the game loop
already supplies a 1/60 simulation step. The timed
vehicle-course recording is retained as evidence, but its fixed keyboard route
currently stops at checkpoint 2 after the handling changes and is not claimed
as a pass.

Evidence is in `dist/evidence/gameplay-quality/vehicles/`.

The lake regression fixture starts at x=16. Direct Rapier downward-ray probes
at x=-16, -0.001, 0, 0.001 and 16 all hit the heightfield; the original moving
fixture reached x=-4e-7 and its post-motion ray missed at that cell seam. The
offset keeps the test away from that numerical seam without changing the
terrain or vehicle route.

## Integration review and comparable results

Root independently re-ran the production adapter with the actual vehicle
specifications in `tests/vehicle-quality-comparison.mjs`. Both revisions use
native Rapier, the same flat fixture, 60 Hz, two seconds settling, three seconds
throttle and six seconds braking. This is a physics comparison, not an FPS test.

| Measurement | 38f7317 | Candidate |
|---|---:|---:|
| Jeep speed after 3 s | 7.87 m/s | 6.78 m/s |
| Jeep stopping distance from that speed | 7.67 m | 4.69 m |
| Jeep time to below 0.5 m/s | 1.88 s | 1.30 s |
| Tank speed after 3 s | 6.72 m/s | 8.42 m/s |
| Tank stopping distance from that speed | 5.30 m | 9.09 m |
| Tank time to below 0.5 m/s | 1.47 s | 2.10 s |

The stopping comparisons start at the resulting different speeds; they are not
constant-speed braking-efficiency claims. The jeep trades acceleration for a
more restrained response; the tank gains momentum and takes longer to stop.
Owner feel acceptance remains outstanding. There is no new surface-dependent
traction model or visual wheel/track animation in this candidate.

The 300-frame alternating-steer fixture reports one zero-contact frame for the
jeep and eight for the tank, with maximum chassis-root clearance about 7.4 cm.
The baseline has no zero-contact frames in that fixture. These brief contact
losses remain a tuning limitation. Root removed the old proximity fallback
that could report grounded while every suspension ray missed. A native Rapier
regression now checks an airborne chassis less than 0.5 m above the terrain.
No contact state is fabricated to conceal the measured losses.

Integration also corrected the proving-ground test order: production tank
contact is tested before the isolated diagnostic world replaces the physics
world. A new tank penetration/contact assertion prevents a false pass against
the wrong heightfield. Native slope tests retain measured root-clearance
excursions of approximately -4.6 cm for jeep and -8.5 cm for tank on the sampled
incline; this is not a claim of mathematically zero contact error everywhere.

Current gameplay recordings are under `evidence/gameplay-quality/recordings/`.
The earlier agent route stalled at checkpoint 2 and remains on its experiment
branch; it is not used as successful course evidence. No aircraft controller,
renderer, road material, seat socket or tank muzzle transform was changed.
