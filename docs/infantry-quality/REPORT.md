# Infantry quality candidate

This branch improves the player ground controller and the shared first-person
handling adapter while leaving the aircraft, physics backend, vehicle code,
seat anchors, road material and optic attachment owner untouched.

## Implemented

- Added a short coyote window and jump input buffer so a jump pressed at the
  edge of a step is accepted by the same Rapier character controller used by
  normal play.
- Added forward-biased sprinting, analog-preserving movement targets, stronger
  reverse braking and reduced air steering. Collision feedback still replaces
  stored velocity when a wall blocks the capsule.
- Added weapon-defined recovery and sway values to the existing handling rig.
  The rifle, support LMG and sidearm now settle distinctly while sharing the
  same viewmodel and recoil path.
- Added landing impulse and weapon identity to the published infantry feel
  state for future camera and animation consumers.

## Evidence

`tests/infantry-movement-live.mjs` passed against a local WebGL server using
production 60 Hz `updatePlayer`, Rapier collision and the normal rendered
viewmodel path. It verified analog movement, wall blocking, jump/landing,
ADS settle, death/respawn and vehicle entry/exit. Those historical overnight recordings predate this candidate and are not new evidence. Current captures with actual game audio are in `dist/evidence/gameplay-quality/recordings/`.

The new `infantry-quality` unit test verifies the weapon handling contract.
No physical controller, iPhone Safari or GPU benchmark was claimed from this
worktree.

`tests/infantry-movement-quality-live.mjs` adds production Rapier coverage for
edge-jump coyote acceptance and expiry, buffered landing jumps, double-jump
rejection, forward-versus-backward sprint behavior, and stale jump-state reset
on vehicle transitions and respawn. It also captures live gameplay evidence at
`artifacts/gameplay-quality/infantry/sprint-live.png` and
`artifacts/gameplay-quality/infantry/landing-live.png`. The second screenshot samples the jump arc; landing contact is verified by the runtime assertions, not that still.

## Remaining scope

The authored optic socket fix, ground vehicle dynamics, AI, destruction and
audio work are owned by separate candidate worktrees. Integration consumes landing impulse in the existing ground camera and viewmodel layer. Aircraft camera behavior is unchanged.
