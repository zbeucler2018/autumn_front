# Review 14 P2: crew reservations

## Reproduction

`AFVehicleAI.assign` filtered infantry by `vehicleAssignment` but did not
exclude pilots reserved by `AFAircraftAI` through `aircraftSlotId` and
`aircraft`. A pilot could therefore be selected for a nearby vacant tank while
the designated airframe still retained the same pilot record. The result was a
ground/air double assignment and, after a handoff, an empty or duplicated
airframe occupant.

## Policy

`dist/crew-reservations.js` is the shared policy. Ground recruitment requires a
live non-player soldier with no vehicle, ground assignment, or aircraft
reservation. Aircraft recruitment requires the matching slot reservation and
the same live/non-player/vehicle-free conditions. Boarding and reservation are
separate operations: a pending ground request reserves a soldier before the
soldier reaches the vehicle, and an aircraft slot is reserved before pilot
boarding.

Reservations are released only on an explicit lifecycle event. Ground requests
are released when their vehicle is destroyed or the reserved crew dies.
Aircraft reservations survive death and respawn so the designated pilot can
return to the same airframe. Player takeover and ejection also retain the reservation; a grounded nearby designated pilot can reboard, and ordinary death/respawn rules still apply. Ground recruitment cannot implicitly release an aircraft slot. Stale ground requests are cleared without clearing the air reservation. The pre-existing aircraft reattachment flow is retained.

## Verification

`node tests/crew-reservations.mjs` covers:

- a pilot reserved for an aircraft beside a vacant tank;
- nearby eligible infantry boarding the tank;
- death and respawn retaining the designated air slot;
- player takeover retaining the displaced pilot reservation and later reboarding; and
- unique airframe occupancy after each transition.

Existing focused checks also pass:

- `node tests/aircraft-ai.mjs`
- `node tests/vehicle-perception.mjs`
