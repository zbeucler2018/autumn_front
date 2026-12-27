# Infantry physics audit — 2026-12-27

Retain the existing `@dimforge/rapier3d-compat` 0.21.0 backend (Apache-2.0). It already supplies actual terrain, capsule, scene-query and vehicle-hull collision independently of the approved raw WebGL renderer. No aircraft, vehicle handling, environment heightfield, visual palette or renderer was replaced.

## Backend comparison

Rapier's [character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) provides swept movement, obstacle sliding, slope limits, autostep, ground snap and collision normals. Its [compatibility distribution](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) embeds WASM in the JavaScript bundle, which matches the existing no-bundler browser delivery. Current integration and regression tests are stronger evidence than changing backends speculatively.

[Jolt Physics JS](https://github.com/jrouwe/JoltPhysics.js) is MIT licensed, renderer-independent and offers character, terrain, rigid-body and vehicle facilities through Emscripten bindings. It has embedded-WASM, separate-WASM and multithreaded builds. Its documented manual object destruction/reference counting would add integration/lifetime work. SIMD builds require Safari 16.4 or later. No comparative benchmark was run and no performance advantage is claimed. A second engine is not warranted for this iteration.

## Adapter changes

- Player climb limit 45°, slide threshold 50°, autostep height 0.40m with 0.25m landing width. Bots retain their established controller settings and disabled autostep to avoid crowded-controller costs.
- Ascending movement cannot report grounded. Player collision normals expose `hitCeiling`, allowing gameplay to cancel upward velocity immediately after roof contact.
- `moveCharacter` returns actual `movement` and optional `groundNormal`, useful for animation speed and landing presentation. The position remains the capsule center.
- Zero requested vertical movement supplies a tiny downward contact request. Jump ascent is never snapped down.
- `canPlaceCharacter(id, position)` checks a full current-stance capsule for safe spawn/vehicle-exit candidate selection, excluding only the actor itself. Tests reject an exit inside a jeep and accept a clear ground position.
- Existing crouch resizing preserves the feet and uses a full standing capsule intersection query before allowing uncrouch.
- Fixed a separate no-heightfield fallback precision defect: the enormous single cuboid floor allowed a centered capsule to sink despite reporting grounded. A 32×32 flat heightfield spans the same 16.384km instead. The real battlefield heightfield path is unchanged.

## Gameplay integration recommendation

Keep gravity 18m/s² and jump impulse 6.2m/s. Cancel positive `vy` when `r.hitCeiling`; set zero when grounded. Maintain world-space `vx/vz`; move toward desired movement at approximately 28m/s² ground acceleration, 38m/s² braking, 7m/s² air control. Clamp the vector velocity change to acceleration×dt to avoid faster diagonal acceleration. Set visible walk speed from `hypot(r.movement.x,r.movement.z)/dt`, rather than intended speed, to prevent walking animation against a wall. Reset velocity on spawn/vehicle exit. Optional 80ms coyote time and 100ms input buffering belong to gameplay, not collision geometry.

## Automated evidence

`node tests/infantry-physics.mjs` writes `artifacts/infantry/physics.json`. It exercises idle floor contact, three 30cm steps, a tall wall, low-roof jump contact, ballistic jump/landing, a 20m single-step thin-wall sweep, crouch/uncrouch clearance, vehicle-hull collision/occupant exclusion, 30° climb/downhill and 60° rejection. The 30° descent remains grounded for 60/60 frames. The jump apex is 1.952m capsule-center height. Standing height is 1.8m, radius 0.35m.

The unchanged `node tests/physics-probe.mjs` also passes, including vehicle slope driving/building/actor blocking and aircraft ridge sweeps. These are deterministic physics fixtures, not claims of subjective game feel or iPhone hardware performance.

## WebKit, iPhone and MCON delivery

Playwright WebKit 26 starts the actual game, initializes Rapier/Recast WASM and enters play through a real touch tap at 844×390. Both localhost and `http://127.0.0.1:8787` passed with no page exceptions. Reports/screenshots are in `artifacts/infantry/webkit*`. This is desktop WebKit with mobile emulation, **not an actual iPhone or MCON hardware test**.

WebKit initially lacked libevent/libwoff. Ubuntu packages were downloaded and extracted only inside `preservation/research/webkit-libs`; libraries were symlinked into the repository's `.cache/playwright/webkit-2248/minibrowser-{gtk,wpe}/sys/lib`. No OS packages, global libraries or system security settings changed. The package copyright files remain beside the extracted libraries. Existing JS-embedded WASM avoids a separate WASM response MIME dependency; future streaming WASM requires [`application/wasm`](https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static).

The earlier claim that Gamepad always requires HTTPS was outdated. [WebKit explicitly dropped that restriction](https://bugs.webkit.org/show_bug.cgi?id=215020) after the 2024 specification change; [Firefox 125 did likewise](https://groups.google.com/a/mozilla.org/g/dev-platform/c/RFiv1oCsAvY). Our WebKit and Chromium probes successfully call `getGamepads()` on the insecure Tailscale HTTP origin as well as localhost. `artifacts/infantry/gamepad-origin.json` records actual results. No physical controller was connected to these test contexts; empty/null slots do not verify MCON mapping. Actual iPhone Bluetooth pairing, a user button press to expose the pad, standard/nonstandard mapping, touch audio unlock and sustained memory/frame behavior still need hardware validation.

## Optional private HTTPS status

Read-only inspection found existing HTTPS Tailscale Serve routes on 443, 8443 and 9443. Tailnet certificates are enabled for `box.tail71340c.ts.net`. An additional tailnet-only route could use `sudo tailscale serve --bg --https=8788 http://127.0.0.1:8787`, preserving existing HTTP and other routes. The authorized attempt was denied by the existing Tailscale permissions, and noninteractive sudo requires a password. **No route was added.** Before/after configuration snapshots in `preservation/research/tailscale-serve-{before,after}.json` are equivalent. No Funnel, ACL, firewall, operator or sudo policy changes were made. HTTPS is optional here, not a demonstrated blocker for modern Safari Gamepad.

## Integrated input validation

`PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/infantry-integration.mjs` passes after the root gameplay acceleration integration. Keyboard samples measured 1.87m/s early acceleration, 4.51m/s cruising, 2.61m/s braking and effectively zero at rest. Walking against the thin-wall fixture ends at 0.02m/s actual speed despite requested 4.5m/s. Normal jump/landing, low-ceiling contact, held crouch/blocked standing, jeep entry/drive/exit, 253m of jet flight, a real missile launch, and a standard-layout controller API fixture all pass with no page exceptions.

The controller fixture is explicitly synthetic; it verifies polling/actions, not Bluetooth or the physical MCON. The first run lost focus and paused during middle assertions; an instrumented exclusive rerun passed with mode/focus/lock state recorded. Use an exclusive desktop browser slot to avoid mistaking pointer-lock pause for a gameplay failure.

Add `--performance` only during an exclusive GPU slot to collect 90 seconds of 64 active combatants. Add `--mobile` for the repo-local WebKit mobile startup/touch-deployment probe. `QA_URL` selects the deployment and `QA_PROTECTION` changes the fixture observer's protection duration (default Infinity). No performance result for the new animated character integration is claimed until that run completes.
