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

The server binds only loopback and the machine's existing Tailscale address. It does not publish the game or change firewall/Tailscale settings. The private address is this machine's current address; `launch.sh` prints it again. Access requires an authorized device on the existing tailnet. A desktop Chromium browser with WebGL2 is the tested configuration. Click Deploy to activate audio and mouse capture. Escape opens the field manual.

## Match

Default battles contain 32 active combatants (you plus 31 bots), split 16 versus 16. The deployment selector also offers 32 versus 32 (64 active combatants). Both teams start with 360 tickets. Capture by standing within a sector without hostile opposition. Holding more sectors drains enemy tickets; eliminations also consume tickets. The battle ends at zero tickets or after twelve minutes. Friendly sectors replenish reserve ammunition. Health regenerates after six seconds without damage. Death returns you to your selected friendly sector, falling back to HQ if it was lost.

Choose assault or support, then deploy on foot or directly into an available friendly vehicle. The fighter deployment starts airborne. Nearby unoccupied vehicles can be entered; friendly AI crews relinquish their vehicle when you take over. Destroyed vehicles leave wreckage and respawn after a delay. The same existing soldiers crew AI vehicles: crews are not extra decorative combatants.

## Solo sandbox

Select **Game mode → Solo sandbox** on the deployment screen. You start alone with exactly one friendly jeep, tank, boat and jet. Deploy on foot or directly into a vehicle. There is no match time limit, ticket loss or automatic enemy population. Destroyed vehicles and the player still respawn normally.

Press **N** while playing to spawn an enemy soldier on nearby navigable land (up to 16 active enemies). Enemies fight back but do not automatically respawn after death. **Escape → Spawn enemy / Clear enemies** provides the same tools without a keyboard shortcut. **Change mode / Deployment** returns to setup and resets the session; **Restart match** resets the current mode.

## Controls

| Context | Controls |
| --- | --- |
| Infantry | WASD move, mouse aim, Shift sprint, Ctrl or Z crouch, Space jump |
| Weapons | Left mouse fire, right mouse aim, R reload; 1 selected primary, 2 LMG, 3 pistol |
| Interaction | F enter/exit; F in flight deploys parachute |
| Vehicles | W/S throttle/reverse, A/D steer, Space brake, mouse aim mounted weapon, left mouse fire |
| Cameras | C switches chase/interior while in a vehicle |
| Fighter | W/S pitch up/down, A/D bank, Q/E yaw, T/G throttle, Shift afterburner, left mouse or Space missile |
| General | Escape or P pause/resume, M mute |
| Controller | Left stick move/steer/fly, right stick aim, RT fire, LT aim, A jump, B crouch, X reload, Y enter/exit, View camera, Menu pause, LB boost/afterburner, RB brake, D-pad weapon selection |
| Touch | Left thumb pad moves/steers, drag world to aim, labeled action buttons; best in landscape |

Controller and touch mappings are implemented, but physical controller hardware and an actual iPhone/Safari device were not available for full validation. Jet throttle is initially set for flight; keyboard T/G or vertical right stick adjusts throttle, while horizontal right stick controls yaw.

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
