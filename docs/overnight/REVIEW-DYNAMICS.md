# PR14 dynamic ground vehicle review

The dynamic Rapier path now applies the ground vehicle policy after every
physics step. Jeeps and tanks that immerse their lower hull below the lake
surface lose propulsion and take bounded flooding damage until they reach dry
terrain or wreck; airborne bodies over a lake are not treated as immersed.
Vehicle contact uses relative closing speed along the geometric contact normal,
has separate jeep/tank thresholds, and is debounced per actual contact so
suspension contact with terrain and tangential/co-moving contact never damages
a vehicle. The rule uses the vehicle entity rather than player state, so AI and
player chassis share it. `recoverVehicle` is an explicit dry-terrain action.

Validation is CPU-only and uses real Rapier 0.21: `node
tests/dynamic-hazards.mjs` runs each scenario in a fresh world and covers both
jeep/tank lake entry on a sloped shore, low/high wall impacts (including AI
vehicles), flat suspension contact, and rollover recovery; `node
tests/dynamics-contract.mjs` preserves the existing slope, wall stop, and
vehicle collision contract.
