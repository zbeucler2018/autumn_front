# Vehicle seat anchors

`dist/seats.js` is the shared seat transform table for visible infantry in
vehicles. Each anchor stores a local position and heading relative to the
vehicle root. `AFSeats.anchor(vehicle, slot)` applies the vehicle's complete
heading, suspension pitch, and roll, so the character follows the chassis on
slopes and during suspension motion.

The jeep currently defines `driver` and `passenger` anchors. Rendering and
entry transitions use the same resolver, which keeps the pelvis, feet, and
hands on one stable seat transform instead of maintaining separate offsets.
Additional vehicle seats can be added to the table without changing the
character renderer. The root page must load `dist/seats.js` before
`dist/battle-render.js`.

Validation:

```sh
node tests/vehicle-seat-anchors.mjs
```
