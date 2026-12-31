# Retina viewport correction — 2026-12-31

The missing first-person AK and apparently airborne car were reproduced on the
owner's exact URL, with Chromium at deviceScaleFactor=2:
`http://100.116.127.18:8791/?map=amberFront&bot=4&autostart`.

## Cause and correction

`Renderer.render()` passed the physical canvas dimensions to Three.js
`setViewport()`. That API multiplies its input by the renderer's pixel ratio.
Amber's raw GL pass correctly used physical dimensions directly. At Retina 2×,
Amber drew into 2880×1508 while Three drew into 5760×3016 on the same 2880×1508
framebuffer. Entities were enlarged, displaced and clipped relative to terrain;
the rifle was beyond the visible right edge. The earlier 1× browser captures
missed this bug. Waiting longer could not fix it.

The Three pass now uses logical dimensions from `getSize()`, applying display
scaling exactly once. No weapon transforms, physics heights or native vehicle
handling were changed. The speculative loading warm-up and vehicle-attached
shadow from 12809c8 were removed; they did not address this defect.

## Evidence and limits

- Before: [missing rifle at 2×](ravok-first-evidence/retina-before-2/first-person.png),
  [oversized third-person character](ravok-first-evidence/retina-before-2/third-person.png),
  [viewport calls](ravok-first-evidence/retina-before-2/results.json).
- After: [rifle at spawn](ravok-first-evidence/retina-regression/first-person.png),
  [rifle after 30 seconds](ravok-first-evidence/retina-regression/after-30-seconds.png),
  [third-person sedan](ravok-first-evidence/retina-regression/sedan.png),
  [viewport calls and browser errors](ravok-first-evidence/retina-regression/results.json).
- Tested at 1×, 1.5× and 2× against the same URL. The full-size viewports now
  match their framebuffers: 1440×754, 2160×1131 and 2880×1508 respectively.
- `tests/ravok-retina.mjs` captures spawn, 30-second persistence, U toggle ADS,
  third-person view, keyboard walking toward the sedan, and resize. It asserts
  no uncaught browser exceptions and no full-size viewport exceeding its buffer,
  including after resize to 1000×700 logical pixels.
- Browser: Linux Chrome for Testing 145, headless, SwiftShader, emulated display
  density. These are actual deployed-game screenshots, not generated images.
  This reproduces the owner's visual symptoms but is not a test on their Mac GPU.
  No performance or comprehensive gameplay acceptance claim follows from this fix.
- Production TypeScript/Vite build passes. The existing private 8791 preview
  service serves the rebuilt assets. Main and other deployments are unchanged.

Run with an existing Playwright install (optional `PLAYWRIGHT_MODULE` absolute
module path), from the repository root:

```sh
DPR=2 node tests/ravok-retina.mjs
```

The test observes WebGL viewport calls and sends keyboard/mouse events; it does
not reposition characters, move the camera through debug state, or bypass loading.

## Follow-up cleanup

After the owner confirmed playability, the remaining speculative changes from
the earlier debugging were reviewed. The 160 ms movement-key extension was
removed, restoring immediate key release. Player and NPC spawn clearances were
restored to their original Ravok implementation; normal gravity settles them.
The loading warm-up and attached shadow had already been removed in ae0916d.
Automatic enemy suppression had already been removed in 752ef23.

The Retina viewport correction remains. HTTP mouse-look fallback, keyboard
capture/scroll prevention, and the explicitly requested `noenemies` diagnostic
option remain separate input/testing features. Combat is enabled by default.
