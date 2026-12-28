# Manual playtest corrections — PR14

Baseline development: 5915c17. Stable/main/tag c0fe228 remains untouched. Integration is overnight/2026-12-28; no main merge is authorized.

## Reproductions

Actual Rapier down-rays against baseline road vertices find up to 9.33m of shoulder float on the east depot causeway, 6.16m on the eastern coast road and both buried and floating surfaces elsewhere. Root's before footage uses ordinary RAF and vehicle inputs after initial placement. The left jeep view clearly shows a boot below the hull.

Road root cause: eight longitudinal intervals and one centerline height per cross-section, plus material lifts. Heightfield physics and nearby rendered terrain use planar triangles; bilinear ground sampling alone is not an adequate replacement. Acceptance must cover triangle interiors, width, curves/junctions and terrain LOD changes. Ordinary roads should not add a collision deck. Elevated structures need their own structural collision.

Seat root cause: vehicle occupant proxy uses a hardcoded heading-only point; character draw subtracts a generic .9m world-Y origin. Actual driving animation is floor-normalized. Independent CPU skinning found that simply anchoring its pelvis above the actual cushion still leaves boot soles about .23–.27m below the footwell. Translation-only and hiding limbs are rejected. Seated-only pose adaptation must preserve ordinary infantry and aircraft behavior.

## Ownership and gates

- Road agent: reusable road material/geometry, narrow renderer integration, alignment tests; branch fix/road-terrain-alignment.
- Seat agent: seat definitions, seated pose, full chassis transform, entry/exit, pose/transform tests; branch fix/vehicle-seat-anchors.
- Independent QA: asset measurements and code review, no shared edits.
- Integration owner: reproduction captures, integration, full validation, evidence/report, deployment and PR14.

Each implementation is reviewed before development integration. Final checks include real Rapier traversal (jeep/tank/infantry), actual skinned seat contact, player/NPC transition occupancy/collision, all seven flight trajectories, existing suites, desktop WebKit and performance. Media fixtures are disclosed and are not substitutes for executable assertions. Physical MCON/iPhone testing is unavailable.

## Existing components evaluated

[Three.js DecalGeometry](https://threejs.org/docs/pages/DecalGeometry.html) creates a mesh projected against a recipient mesh. It is an established option, but adopting Three's mesh representation solely for roads would duplicate the working camera-centered terrain renderer, and a static decal would need regeneration for changing LOD geometry. A road material mask on the existing terrain avoids that geometry mismatch without a new engine dependency. Polygon depth bias only resolves coincident surfaces; it cannot repair road elevations that differ by metres.

For limb orientation and matrix composition, retain the already licensed gl-matrix dependency: [quaternion rotation/composition](https://glmatrix.net/docs/module-quat.html) and [matrix transforms](https://glmatrix.net/docs/module-mat4.html). Reuse actual baked soldier poses/skin weights and existing Rapier collision rather than importing a second animation or physics framework for these two corrections.
