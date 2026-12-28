# Infantry feel polish

This pass keeps the approved soldier, rifle, and optic geometry on the existing AmberSkies renderer path. It adds a presentation-only movement filter in `dist/infantry-handling.js`:

- `speed` eases toward the physics-owned player speed.
- `acceleration` reports the filtered change in speed for future presentation hooks.
- `momentum` gives viewmodel bob and sprint settling a stable 0–1 signal.

`dist/viewmodel.js` consumes `momentum` for bob amplitude and the sprint transition. It does not alter the camera ray, optic center, weapon muzzle projection, or gameplay recoil values. Existing reload poses, ADS blending, controller/touch input, and genuine optic meshes remain on their existing paths.

`tests/infantry-polish.mjs` verifies the acceleration, settle, braking, and reset behavior without replacing physics or input. Browser optic and controller checks remain the source of truth for sight alignment and device paths.

## Review limits

The filter is intentionally modest and presentation-only. It cannot improve collision response or change the movement speed curve because those are owned by the existing physics and game loop. A future movement hook could use `acceleration` for footstep timing or a small hip-only stop settle, while keeping ADS and firing alignment unchanged.
