# Ground vehicle dynamics candidate

The existing Rapier `DynamicRayCastVehicleController`, authored vehicle meshes,
terrain, roads and seat anchors remain. Rapier owns chassis momentum, wheel
contacts and collision response. The game supplies controls and reads suspension
and body telemetry. Aircraft flight is outside this controller and unchanged.

## Corrections

- Creation and respawn inherit terrain pitch/roll using the renderer's rotation
  convention. A second type-specific height offset had preloaded tank springs
  and launched the chassis; the supplied terrain support pose is now used.
- Compression/rebound damping is 10/14 for the tank and 9/12 for the jeep, with
  existing 285/215 spring stiffness. Rapier multiplies each wheel's suspension
  and damper terms by the entire chassis mass. Excessive damping caused contact
  chatter at the production 60 Hz step. The final native fixtures have full
  contact duty after settling without relaxing the original support assertion.
- Steering speed is chassis-relative; tire-side damping requires real wheel
  contact. Anti-roll uses measured suspension travel. Grounded telemetry no
  longer pretends airborne wheel rays are grounded through a proximity fallback.
- Tank steering uses differential traction and chassis-up yaw assistance. Tank
  motor force is 1.1 times mass per wheel, avoiding excessive acceleration when
  traction improved. Torque fades near each authored top speed. Reversing applies
  opposing torque while preserving momentum; there is no velocity clamp.
- Brake input is converted to per-wheel impulse (`mass * deceleration * dt / 4`),
  using 5.5 m/s² for the jeep and 4.5 m/s² for the tank. The actual stopping result
  also includes drag, contact and terrain slope.

Reference: [Rapier's Bullet-derived controller implementation](https://github.com/dimforge/rapier/blob/master/src/control/ray_cast_vehicle_controller.rs).
No replacement physics library or asset was introduced.

## Measured native comparisons

`tests/vehicle-quality-comparison.mjs` runs the exact adapters and vehicle
specifications at 60 Hz on the same flat fixture: 2 s settle, 3 s throttle,
6 s braking, then a separate alternating-steering test. This is not an FPS test.

| Measurement | Frozen 38f7317 | Candidate |
|---|---:|---:|
| Jeep speed after 3 s | 7.87 m/s | 13.71 m/s |
| Jeep stopping distance from that speed | 7.67 m | 13.36 m |
| Jeep time below 0.5 m/s | 1.88 s | 2.00 s |
| Tank speed after 3 s | 6.72 m/s | 9.76 m/s |
| Tank stopping distance from that speed | 5.30 m | 8.70 m |
| Tank time below 0.5 m/s | 1.47 s | 1.80 s |

The stopping comparisons begin at different resulting speeds; they are not
constant-speed braking-efficiency claims. Both candidate vehicles retain four
contacts throughout this 300-frame slalom. Maximum root clearance is about
6.4 cm. Earlier candidate contact losses were corrected during integration;
these fixtures do not prove perfect contact over every production obstacle.

The separate 30-second forward/reverse envelope test uses a finer physical
heightfield. Jeep cruise is about ±24.7 m/s, tank ±14.39 m/s. Initial reversal
retains more than 90% of prior speed; normal opposing torque slows the chassis.
Differences between fixtures are reported rather than treated as universal
acceleration numbers.

## Spawn and collision regressions

The 32 create/respawn fixtures use actual `render.axes`, `groundVehiclePose`,
vehicle specifications and native Rapier heightfields: both vehicles, flat and
sloped terrain, four headings. Maximum upward speed is 0.134 m/s, root clearance
ranges from 0.059 to 0.068 m, and settled contact duty is 100%. The old flat tank
reached 3.626 m/s upward. The checks bound both rise and sinking; no input is
withheld and no forced settling is used. Root clearance is not an exhaustive
mesh/terrain intersection test.

Collision tests retain the same no-repeat-damage assertion while actually
verifying sustained wall contact. A rebounding tank previously traveled several
metres away before the test reapplied full throttle, causing a legitimate second
crash. The fixture now re-approaches gently before testing wall pressure and adds
an explicit separated high-speed collision that must cause one new damage event.
The impact implementation was not weakened to suppress real crashes.

The lake fixture starts at x=16 to avoid a Rapier heightfield cell-seam numerical
case encountered near x=-4e-7. Flooding, impact thresholds, persistent wrecks,
crew death, recovery restrictions and respawning remain covered.

## Runtime proving ground and limits

The browser checks production jeep/tank terrain contact, forward/reverse drive,
braking, collisions, rollover recovery, tank pivot turning, and steering at four
headings. Roads, seat skins, entry/exit and cannon transforms have separate gates.
The timed evidence route is a driving comparison, not a claim of completing
all course checkpoints.

Isolated 20 m/s braking uses equal 10-second windows. Time below 0.5 m/s is
5.00 s at 30 Hz, 2.75 s at 60 Hz, and 2.74 s at 120 Hz; distance is respectively
42.86, 25.83 and 25.86 m. The 30 Hz discrepancy remains a diagnostic limitation.
Production continues to use its original fixed 60 Hz step.

AI vehicles still mishandle some shorelines; guard activation does not establish
avoidance. Four rays approximate tank tracks. Visual wheel/track animation,
material-dependent traction and physical-device driving acceptance remain
unfinished. Existing flooding is active. Owner playtesting must assess feel.

Evidence: `dist/evidence/gameplay-quality/validation/` and `recordings/`.
Run `node tests/vehicle-spawn-settle.mjs`, `node tests/vehicle-drive-envelope.mjs`,
`node tests/dynamic-hazards.mjs`, and the browser integration suite.
