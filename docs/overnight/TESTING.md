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
