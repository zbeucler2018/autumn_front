# Geometry-aligned rifle optics

The first-person rifle uses a reusable receiver-rail socket for its three authored procedural optics. The socket is computed from the decoded production meshes in `AFViewAssets.rifleBody` and the optic mesh, rather than from a camera-only correction.

## Measured production geometry

Values are rifle-local metres. The apparent `[1.08, 1.04, 1.01]` argument in the rifle draw call is the renderer's color multiplier, not geometry scale; the production weapon and attachments therefore use unity model scale.

| measurement | value |
| --- | ---: |
| receiver rail top | `0.272863656` |
| red/holo/scope base bottom | `0.317000002` |
| required vertical correction | `-0.044136345` |

The rail footprint is restricted to `abs(x) <= 0.0225`, `-0.102 <= z <= 0.026`, and receiver vertices above `y=.255`; the rear sight outside this footprint is excluded. The socket stores explicit orientation `[0,0,0]` and unity model scale. The vertical mount correction is `-0.044136345`, with optic-specific z alignment retained in `AFViewmodel.attachmentSockets`.

## Runtime validation

`tests/viewmodel-attachments.mjs` checks the decoded authored meshes and the raw rail/base contact. `tests/infantry-optics.mjs` wraps the live `Renderer.prototype.object` call, captures the actual rifle and optic draw origins and uploaded mesh identities, and compares transformed rail/base vertices under the production draw matrix. Desktop and landscape mobile browser runs pass for red dot and holographic ADS; the 4x scope is also checked in its physical hip-fire draw path because the existing scope presentation hides the tube at full ADS. All four optics hit a live Rapier target in the same run. The earlier scaled-mesh experiment was rejected because the draw argument is tint, not scale, and it could alter approved gun/hand alignment; the integrated version preserves the original weapon geometry.

Evidence captured from the running game is stored in `dist/evidence/gameplay-quality/optics/`, including the pre-socket baseline, corrected hip/ADS views, and corrected red, holographic and 4x views. The baseline was captured against the frozen 8788 development server; the corrected views were captured from the candidate 8790 server.

The socket is currently aligned to the rifle's local X/Y/Z axes. Future weapons should provide a receiver rail footprint and an attachment orientation in the same metadata contract rather than inheriting the rifle's numbers.
