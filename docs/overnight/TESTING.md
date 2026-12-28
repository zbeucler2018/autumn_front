# Repeatable validation

`npm ci --no-audit --no-fund && npm run build` reconstructs the self-contained browser build from checked-in authored assets and pinned packages. `npm test` runs deterministic component suites, each in its own Node process. `npm run test:licenses` checks required notices and rejects obvious credentials, backup bundles, generated/private directories and oversized tracked artifacts; it does not replace provenance review.

Start an isolated server with `AF_LOCAL_ONLY=1 PORT=8788 node tools/serve-web.mjs`. Then run:

```
AF_URL=http://127.0.0.1:8788 QA_HEADLESS=1 QA_SKIP_STRESS=1 npm run test:browser
AF_URL=http://127.0.0.1:8788 DISPLAY=:0 npm run test:controls
```

Install browsers with `npx playwright install chromium webkit` if absent. This workstation uses `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright`. CI uses Chromium software WebGL through `QA_SOFTWARE_RENDERING=1`. CI results are correctness checks, never representative GPU benchmarks. Control checks use browser emulation; physical MCON and iPhone testing remain outstanding.

The browser suite executes the public sandbox memory regression and normal keyboard/mouse gameplay, with explicitly labelled combat/collision fixtures. Reports and screenshots are local under `artifacts/`; the runner exits nonzero if any child fails. Full matches, media recording and exclusive hardware frame-time measurements remain separate from the fast CI checks.

Existing browser harnesses now accept `AF_URL`, preventing an isolated worktree from accidentally testing the approved server. Do not infer that an unsupported environment variable redirects a test: check the script and recorded server/build identity.

`launch-dev.sh` and `stop-dev.sh` use a separate `autumn-front-dev` service and default to port 8788. The launcher rejects port 8787. The server binds only loopback and an existing Tailscale address; it does not open a public listener or alter firewall settings. Root's approved `launch.sh` remains for the approved release.

Additional integration and platform checks:

```sh
AF_URL=http://127.0.0.1:8788 npm run test:integration
AF_URL=http://127.0.0.1:8788 npm run test:webkit
AF_URL=http://127.0.0.1:8788 node tests/aircraft-browser.mjs
AF_URL=http://127.0.0.1:8788 node tests/audio-lifecycle-browser.mjs
AF_URL=http://127.0.0.1:8788 AF_COMBATANTS=64 node tests/conquest-live.mjs
```

The aircraft browser test uses an explicitly arranged opposing pair after checking natural startup. The uninterrupted Conquest test does not arrange combat. Capture scripts disclose fixtures and observer camera overrides. `tests/server-media.mjs` verifies range requests and video seeking independently of gameplay.

For hardware timings, close all other game browsers, reserve the GPU, and run `AF_EXCLUSIVE_GPU=1 AF_URL=<approved-or-development> node tests/overnight-performance.mjs` with headed Chromium. With audio enabled, it samples90 seconds of Conquest warmup (10 seconds for flight), then 55 seconds in 24/32/64-slot spectator battles and player flight. The warmup allows the opposing infantry to reach each other. The same bounded CPU profiler response is supplied to both browser pages through the test harness; no approved files are edited and the old baseline profiler is not double-wrapped. CPU timings are inclusive and must not be summed. Desktop streaming services remain running equally for both builds. Physical mobile performance requires a later device test.

Set `AF_GROUND_VIEW=1` for a separate64-slot ground-level sample using the same warmup and measurement period. Only the observer camera is fixed at infantry eye height beside the central objective; actors remain in the normal match. This is a controlled rendering vantage, not physical-device or human playtesting.

The approved reference has a known transient-audio accounting bug under duplicate native `ended` events. Its negative counter samples are invalid voice counts; the final development benchmark rejects counters outside 0–36. Preserve the approved reference when reproducing this comparison rather than patching it in place.
