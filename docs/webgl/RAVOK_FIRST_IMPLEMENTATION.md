# Autumn Front — Ravok-first implementation proof

Date: 2026-12-31  
Branch: `experimental/ravok-first`  
Private proof: `http://100.116.127.18:8791/?map=amberFront&bot=4&autostart`

## Result

P0, P1 and the bounded P2 vertical slice are implemented in `prototype/ravok-first`.
Ravok owns the Three.js renderer, camera, input, simulation and Rapier world. Amber
Skies is rendered through an explicit shared-context pass on the same WebGL2
context. There is no Cannon dependency and no second authoritative physics world.

The proof contains:

- Amber Skies terrain, sky, water, pixel-art vegetation and original palette.
- Ravok infantry movement, animation, first-person rifle/pistol viewmodels,
  attached hands, toggle ADS on `U`, and the existing magnified optic.
- Four Ravok NPCs with combat behavior and damage reactions/ragdolls.
- A deterministic native Ravok sedan with Rapier terrain contact, collisions,
  visible vehicle model and native boarding/chase camera. `E` boards when nearby;
  `F` exits. The `autodrive` query is an isolated capture aid only.
- Amber raw and Three rendering sharing one canvas/context, default framebuffer,
  depth buffer and stencil-enabled renderer. Amber sampler textures are rebound
  before every raw pass after detecting Three state invalidation.
- Chrome/private HTTP input fallback: WASD/Space engages the session without
  Pointer Lock, and ordinary trackpad mouse movement is accepted after a canvas
  click when Pointer Lock is unavailable.

## Reuse and provenance

- Ravok source pinned at `26039949c79261288b7b9a07a222be7c986feaca`, Apache-2.0
  code, with asset attribution retained in `prototype/ravok-first/CREDITS.md`.
- Amber raw renderer/world sources are copied from Autumn Front approved reference
  commit `c0fe228a9c27f234e41ab603a268c7f40b2da402`; `PROVENANCE.md` records the
  source files and licensing notes.
- Three.js and Rapier versions are inherited from Ravok's lockfile. No paid
  assets, external CDN packages, Cannon or new map package was added.

## Integration proof

`AmberWorld` uses the exact piecewise triangle interpolation and the same LOD0
16 m grid winding as the raw Amber terrain pass. `AmberRenderPass` uploads the
authoritative `CameraRig.three` projection matrix, reflects local X coordinates,
binds the shared context, clears once, and renders the raw pass before Ravok's
Three scene. Scene fog/sky/flat-ground drawing is suppressed only for
`amberFront`.

Captured evidence is in [ravok-first-evidence](./ravok-first-evidence/):

- [baseline-meridian.png](./ravok-first-evidence/baseline-meridian.png)
- [amber-fpp.png](./ravok-first-evidence/amber-fpp.png)
- [amber-ads.png](./ravok-first-evidence/amber-ads.png)
- [amber-optic.png](./ravok-first-evidence/amber-optic.png)
- [amber-tpp.png](./ravok-first-evidence/amber-tpp.png)
- [amber-sedan.png](./ravok-first-evidence/amber-sedan.png)
- [ravok-first-playtest.webm](./ravok-first-evidence/ravok-first-playtest.webm)

## Performance and validation

The performance sample is [performance.json](./ravok-first-evidence/performance.json).
It used Box Chromium at 1280×720 on an Intel i9-13900KF, after a 5 s warm-up,
with 20 s per window:

| Window | p50 | p95 | p99 | median FPS | page errors |
|---|---:|---:|---:|---:|---|
| Existing Meridian baseline :8790 | 33.4 ms | 50.1 ms | 50.1 ms | 29.9 | 0 |
| Ravok + Amber :8791 | 66.6 ms | 83.3 ms | 83.4 ms | 15.0 | 0 |

`npm run build` passes (`tsc --noEmit` plus Vite production build). No separate
golden flight suite exists in the Ravok source tree; the archived Autumn Front
fighter build was not modified or migrated. The performance result is a proof
measurement, not a claim of human-quality playability or mobile readiness.

## Known limits

- This is a foundation spike, not a Conquest implementation. No fighter
  migration, progression, multiplayer, new map, helicopter migration or full
  cover/building pass was attempted.
- The playable Amber patch uses the approved heightfield and a small authored
  shelf adapter so Ravok's existing nav and sedan contracts have a dry test area.
  The wide Amber vista remains visual scenery; the bounded Rapier terrain patch
  is the only guaranteed walkable/collidable area.
- Cross-render shadows and full vegetation collision are deferred. The raw
  vegetation pass is visual; Ravok characters, weapons and vehicle geometry are
  native Three objects on the shared depth buffer.
- The 15 FPS median proof window is the largest remaining integration risk. The
  next phase should profile Amber raw forest/terrain draw cost and Three entity
  passes before adding more entities.

## Owner playtest checklist

1. Open the private URL. If Pointer Lock is unavailable, press `WASD` to engage
   keyboard movement or click the canvas once for ordinary trackpad mouse-look.
2. Walk with `WASD`, look with the mouse, fire with left click, reload with `R`.
3. Press `U` to toggle ADS; select `2`, then `U`, to inspect the 8× optic.
4. Select `3` to inspect the pistol and `V` to inspect third-person animation,
   attached equipment and hands.
5. Walk to the blue sedan marker, press `E`, drive with `WASD`, observe the
   chase camera and collisions, then press `F` to exit.
6. Shoot NPCs and the vehicle, observe damage/ragdoll/destruction behavior.
7. Compare the Amber palette, occlusion and responsiveness against the archived
   stable build on port 8790. Do not authorize expansion until this foundation
   has been personally playtested.

Recommended next small task: profile the shared pass and reduce the p95 frame
time before adding cover geometry or integrating the preserved fighter.
