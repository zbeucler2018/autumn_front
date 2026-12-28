# Conquest tactics

This branch keeps infantry decisions bounded by the same snapshot perception
used by the rest of the game. A squad contact contains coordinates, age,
confidence, and an optional identification bit; it never carries a live enemy
entity. A member uses the newest of its local memory and its squad's report, so
an older local memory cannot suppress a fresh report from another member.

When a visible target is under fire or the soldier is below 70 health, the
soldier searches nearby authored obstacles. A candidate is accepted only when
the current Rapier ray is blocked by that obstacle and a Recast route reaches
the candidate. This makes cover a tactical action with a physical line of fire
and a traversable destination. If no such point exists, the soldier performs a
short lateral reposition and resumes the squad route after the suppression
window.

Evidence from the 28 December validation work:

- `npm run test:unit` passes all existing component contracts.
- `tests/tactics-contract.mjs` verifies newest-report selection, snapshot
  stability after the hostile moves, and absence of a live hostile reference.
- `tests/tactics-live.mjs` runs the production `coverPoint` against a real
  Rapier wall and Recast route, checks the query budget, rejects an actor
  masquerading as an occluder, rejects an unreachable route, and verifies
  snapshot memory remains stable.
- `tests/squad-allocation.mjs` still verifies symmetric guard and attack
  allocation, staged approaches, and manual hold orders.
- A real 64-slot browser soak on port 8791 produced captures in both
  directions during the first four minutes (Ember captured the centre by about
  60 s; Raven had recaptured it by about 120 s and still held it at 240 s).

The soak is functional evidence, not a balance benchmark. It does not replace
the seeded side-swap harness or establish statistical faction balance.
