# Autumn Front — Meridian Coast

A playable, offline combined-arms conquest game built on the actual **Amber Skies WebGL2 renderer**. Infantry, patrol jeeps, light tanks, combat boats and the Kestrel fighter share one continuous autumn battlefield. Capture and hold sectors with Raven Company against the Ember Guard.

## Play on box

**Private Tailscale URL:** http://127.0.0.1:8787  
**On box:** http://127.0.0.1:8787  
**Screenshots and gameplay:** http://127.0.0.1:8787/field-report.html

```bash
cd ~/repos/autumn-front
./launch.sh
# Stop the game server:
./stop.sh
```

The server binds only loopback and the machine's existing Tailscale address. It does not publish the game or change firewall/Tailscale settings. The private address is this machine's current address; `launch.sh` prints it again. Access requires an authorized device on the existing tailnet. A desktop Chromium browser with WebGL2 is the tested configuration. Press any controller button to activate controller navigation, then select a deployment with A / ✕. Menu / Options opens the field manual. Browser audio restrictions may require one initial click or tap to enable sound.

## Match

Default battles contain 32 active combatants (you plus 31 bots), split 16 versus 16. The deployment selector also offers 32 versus 32 (64 active combatants). Both teams start with 360 tickets. Capture by standing within a sector without hostile opposition. Holding more sectors drains enemy tickets; eliminations also consume tickets. The battle ends at zero tickets or after twelve minutes. Friendly sectors replenish reserve ammunition. Health regenerates after six seconds without damage. Death returns you to your selected friendly sector, falling back to HQ if it was lost.

Choose assault or support, then deploy on foot or directly into an available friendly vehicle. The fighter deployment starts airborne. Nearby unoccupied vehicles can be entered; friendly AI crews relinquish their vehicle when you take over. Destroyed vehicles leave wreckage and respawn after a delay. The same existing soldiers crew AI vehicles: crews are not extra decorative combatants.

## Solo sandbox

Select **Game mode → Solo sandbox** on the deployment screen. You start alone with exactly one friendly jeep, tank, boat and jet. Deploy on foot or directly into a vehicle. There is no match time limit, ticket loss or automatic enemy population. Destroyed vehicles and the player still respawn normally.

Press **D-pad right** while playing to spawn an enemy soldier on nearby navigable land (up to 16 active enemies). Enemies fight back but do not automatically respawn after death. **Menu / Options → Spawn enemy / Clear enemies** provides the same tools through the controller menu. Keyboard fallback: N spawns, Escape pauses. **Change mode / Deployment** returns to setup and resets the session; **Restart match** resets the current mode.

## Controller controls

The deployment screen, pause menu, sandbox tools and result screen all support controller navigation. Prompts switch automatically between Xbox and PlayStation labels. Disconnecting a controller pauses play.

| Context | Controls (Xbox / PlayStation) |
| --- | --- |
| Menus | D-pad or left stick navigate; left/right adjust options and volume; A / ✕ select; B / ○ resume from pause |
| Infantry | Left stick move, right stick aim, L3 sprint, A / ✕ jump, B / ○ toggle crouch |
| Weapons | RT / R2 fire, LT / L2 aim, X / □ reload |
| Weapon selection | D-pad up primary, down LMG, left pistol |
| Interaction | Y / △ enter/exit; in flight, eject with parachute |
| Vehicles | Left stick drive/steer, right stick aim, RT / R2 fire, RB / R1 brake |
| Cameras | View / Create switches chase/interior |
| Fighter | Left stick pitch/bank, right stick throttle/yaw, LB / L1 afterburner, RT / R2 missile |
| Sandbox | D-pad right spawns an enemy; pause menu also offers Clear enemies |
| General | Menu / Options pauses/resumes; volume and mute in the pause menu |

Controller-only menu and gameplay flows were verified using an emulated standard gamepad. Physical controller hardware and an actual iPhone/Safari device were not available for validation. Browser autoplay restrictions may require an initial click or tap for audio.

Keyboard/mouse remain available: WASD move, mouse aim, Shift sprint, Ctrl/Z crouch, Space jump/brake, left/right mouse fire/aim, R reload, 1–3 weapons, F enter/exit, C camera, Escape pause, M mute, N sandbox enemy. Fighter: W/S pitch, A/D bank, Q/E yaw, T/G throttle, Shift afterburner. Touch uses the left thumb pad, world dragging to aim and labeled action buttons.

## Development and verification

Node.js 22+ and npm are required for the build tools. Shipped `dist/` includes all runtime dependencies: no CDN, account, or network fetch is needed after page loading.

```bash
npm ci
npm run build
# Install the test browser once:
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright npx playwright install chromium
# On box's existing GPU desktop:
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/gameplay.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/vehicle-ai.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/controller-native.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/sandbox.mjs
node tests/physics-probe.mjs
node tests/navigation-probe.mjs
```

The build copies pinned Rapier and bundles Recast/WASM. `node tools/convert-models.mjs` rebuilds vehicle, weapon and soldier mesh data from retained source assets. Gameplay code uses classic browser scripts; navigation and physics load self-contained ESM modules. See [architecture](docs/webgl/ARCHITECTURE.md), [dependency evaluation](docs/webgl/DEPENDENCIES.md), [asset manifest](docs/webgl/ASSETS.md), and [release validation](docs/webgl/VALIDATION.md).

## Amber Skies and preservation

Source retrieval **succeeded** through authorized Sites Git access. The source was pinned to `c1ed9bf42ec465065436ba323ceb018fea298f2e`, read completely, run and captured before editing. The ten unmodified files are committed under `baseline/amber-skies/`; view them at `/baseline/`. The original published Amber Skies Site was never changed.

This is a true source fork: original heightfield worker, camera-centered terrain LOD, ordered dithering, tree atlas, clouds, water, aircraft geometry, aircraft cockpit and effects remain the foundation. The central battlefield terrain and gameplay are new.

The former Godot project is recoverable at Git tag `pre-webgl2-20261227`. A verified, complete Git bundle also exists locally at `preservation/autumn-front-godot.bundle`; its former working files are in `preservation/legacy-working-tree/`. These ignored backups are not required to run the browser game. Retained source models and older asset documentation support reproducible conversion; only `dist/` is served.

## Scope

This is an early playable game, not a finished commercial release. Vehicle movement uses custom handling with Rapier collision sweeps, rather than full suspension or aerodynamic rigid-body simulation. Soldier animations are articulated procedural poses. Buildings are exterior cover; they have no navigable interiors or structural destruction. No multiplayer, helicopter, carriers, GIS map, campaign, or persistent progression is included. The map data API leaves room for future imported heightfields. See validation for the tested behavior and remaining limitations.
