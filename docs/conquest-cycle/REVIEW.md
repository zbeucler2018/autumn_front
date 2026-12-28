# Integration review notes

Base: f19d4aa. Main/tag c0fe228 remains untouched. New feature drafts target the overnight branch, never main.

## Infantry (PR15)

Initial implementation was returned for analog-input squaring and tests that covered only the presentation helper. Corrected proportional analog input was independently measured in production updatePlayer: 0.25/0.5/1 stick produces 1.125/2.25/4.5m/s. Ground acceleration values remain 28/38/7. Actual Rapier behavior is fixed-step 60Hz; presentation smoothing tests at other rates are not evidence of identical variable-timestep collision behavior. A second independent reviewer found missing wall assertions and a retained first-frame sprint pose after respawn; follow-up is required before integration.

## Tactics (PR16)

Returned unbounded candidate path queries, actor-as-cover acceptance, mismatched ray endpoints, incorrect floor coordinates and unverified path endpoints. Integration owner hardened the search: shortlist six, at most three Recast queries, actor cooldown, capsule placement, persistent-world ray obstruction, floor-space path endpoints and metric route length. Soldiers crouch at shelter. Suppression is tied to recent damage, rather than endlessly renewed solely because health is low. Mounted members no longer prevent on-foot flank arrival. No changes to perception recognition ranges or direct firing authority.

## Vehicles (PR17)

Found faction-specific eligibility: Raven only tanks, Ember jeep/tank/boat. Shared jeep/tank policy removes this code asymmetry; boat AI is deferred equally while player boating remains. Returned a patch that accidentally removed shoreline avoidance. Restored that guard, lifted local probes clear of terrain, and bounded them to five per second per vehicle. Reversing after detecting an obstacle is distinct from successfully finding a route around it; evidence must distinguish those outcomes. No suspension parameter or player aircraft change is proposed by this small AI patch.

## Balance experiment

Frozen baseline four whole-game seeded matches (101/202, normal/swapped) ended naturally with the western faction winning all four. Raven/Ember win totals alone would hide the starting-side problem. Mean initial on-foot routes were about 29m longer from the east. A neutral-objective relocation is being tested only in an isolated diagnostic page; it is not an accepted map change. No health, damage, reinforcement cost or ticket changes are used to conceal imbalance.
