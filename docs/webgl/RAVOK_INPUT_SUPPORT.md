# Ravok-first input support

Branch: `development/ravok-input-support`  
Base checkpoint: `a835862` (`experimental/ravok-first`)  
Private preview: `http://100.116.127.18:8792/?map=amberFront&bot=4&autostart`

This milestone keeps Ravok's weapon, animation, camera, vehicle and Rapier
systems intact. It adds a thin input adapter and settings around the existing
`InputManager`.

## Controls

| Action | Keyboard / mouse | Mac trackpad preset | Standard gamepad |
| --- | --- | --- | --- |
| Move | WASD | WASD | Left stick (analog) |
| Look | Pointer-lock or HTTP fallback mouse movement | Trackpad movement | Right stick (analog) |
| Fire | Left click | Left click | RT (analog) |
| ADS | Right click or configurable U/N/B | Toggle by default | LT; toggle or hold according to ADS setting |
| Sprint | Shift | Shift | L3 |
| Jump / handbrake | Space | Space | A |
| Crouch | C | C | B |
| Reload / interact | R / F | R / F | Tap X / hold X |
| Equipment | G / X | G / X | LB / RB |
| Pause | Escape / pointer-lock release | Escape | Menu / Start |
| Menu navigation | Arrow keys, Enter, Escape | Touch remains available | D-pad or left stick, A, B |

The trackpad preset defaults to toggle ADS, so left-click firing does not need
to share a simultaneous right-button hold. Traditional mouse users can choose
Hold ADS in Input settings. The settings and sensitivity values are persisted
in local storage.

Vehicle input uses the same source of truth: left-stick steering, RT
acceleration, LT proportional braking/reverse, and Space/A handbrake. Entering
or leaving a vehicle clears transient gamepad actions so held infantry actions
do not carry over.

## Diagnostics and validation

Press `F3`, or choose Input → Show input diagnostics, to see the controller
name, standard-mapping status, live axes and button states. A browser-reported
standard mapping is not evidence that a physical MCON, iPhone Safari or 8BitDo
device has been tested.

Focused test:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node tests/ravok-input-support.mjs
```

The test runs real browser gameplay with a simulated standard Gamepad API and
covers analog movement, analog look, toggle ADS while firing, hold ADS while
firing, trackpad toggle/fire independence, and disconnect cleanup. It passed
with no page errors. The test does not claim physical hardware compatibility.

The browser proof video and screenshot are written under
`artifacts/webgl/ravok-input-support/` when the test runs.

## Performance

Headless Chromium + SwiftShader, 1000×650, five-second render sample after
loading, same machine and map:

| Build | Frames | Mean frame interval | Approx. FPS |
| --- | ---: | ---: | ---: |
| `8791` playable checkpoint | 97 | 51.73 ms | 19.2 |
| `8792` input candidate | 95 | 53.01 ms | 18.8 |

The ~2% difference is within the measurement noise of this software-rendered
headless run. The adapter adds one Gamepad API poll and no new render or
physics world.

## Limitations and owner checklist

- Physical MCON on iPhone Safari and 8BitDo on Mac still require owner testing;
  only simulated Gamepad API input was available here.
- Non-standard controller layouts are reported as custom mapping; this slice
  does not add a full rebinding editor.
- Aircraft-specific bindings are intentionally not added.
- Existing touch controls remain enabled and are not disabled when a controller
  is connected.

Manual checks: load the preview on Mac Chrome, choose Mac trackpad, toggle ADS,
fire sustained and reload; choose Gamepad, inspect F3 diagnostics, walk/aim,
enter the sedan, drive with RT/LT, exit with held X, pause/resume with Menu,
then repeat the connection test on iPhone Safari with the MCON and on Mac with
the 8BitDo controller.

## Launch and stop

The preview is managed as the user service
`autumn-front-ravok-input-8792.service`. Its working directory is
`prototype/ravok-first` on this worktree and it serves the built `dist` folder.

```sh
systemctl --user status autumn-front-ravok-input-8792
systemctl --user stop autumn-front-ravok-input-8792
```
