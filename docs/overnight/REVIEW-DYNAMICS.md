# PR14 dynamic ground vehicle review

The dynamic Rapier path now applies the ground vehicle policy after every
physics step. Jeeps and tanks that reach terrain below the lake line are
braked and restored to their last dry pose. Vehicle to wall or vehicle contact
uses the pre-step chassis speed, has separate jeep/tank thresholds, and is
debounced per contact so suspension contact with the terrain never damages a
vehicle. The rule uses the vehicle entity rather than player state, so AI and
player chassis share it. `recoverVehicle` clears the water disable and leaves
the body upright.

Validation is CPU-only and uses real Rapier 0.21: `node
tests/dynamic-hazards.mjs` covers jeep/tank lake entry, low and high wall
impacts (including an unoccupied AI tank), flat suspension contact, rollover
recovery, and a reset wreck; `node tests/dynamics-contract.mjs` preserves the
existing slope, wall stop, and vehicle collision contract.
