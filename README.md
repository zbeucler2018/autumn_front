> Gameplay-quality candidate: [field report](docs/gameplay-quality/REPORT.md), [component evaluation](docs/gameplay-quality/RESEARCH.md), and [draft PR19](https://github.com/zbeucler2018/autumn_front/pull/19). Main/8787 and the 38f7317 development baseline/8788 are preserved. Only Zack can approve a main-branch merge.

# Autumn Front — Meridian Coast

A playable, offline combined-arms conquest game built on the actual **Amber Skies WebGL2 renderer**. Infantry, patrol jeeps, light tanks, combat boats and the Kestrel fighter share one continuous autumn battlefield. Capture and hold sectors with Raven Company against the Ember Guard.

## Play the separate gameplay candidate on box

Use the candidate worktree, not the stable checkout:

```bash
cd ~/repos/autumn-front/preservation/gameplay-quality/integration
npm ci
./launch-candidate.sh
# Stop only the candidate service:
./stop-candidate.sh
```

The launcher prints the private Tailscale address. Candidate play is on port
8789; `/field-report.html` contains evidence and `/?testing=red` opens the
20-scenario testing menu. Start or reset replaces the current match. The menu
supports pointer, touch and controller navigation. Helicopter scenarios are
not included because that experiment was deferred.

The approved checkout remains `~/repos/autumn-front` on 8787. The previous
development worktree remains `preservation/overnight/integration` on 8788.
Do not run `launch.sh` or `launch-dev.sh` from this candidate worktree. Use
`launch-candidate.sh` / `stop-candidate.sh`; they protect the comparison ports.
A repeatable build is `npm ci && npm run build`. See the engineering report
for validation commands and known limitations.

The development server binds only loopback and the machine's existing Tailscale address. It does not publish the game or change firewall/Tailscale settings. Access requires an authorized device on the existing tailnet. Press any controller button to activate controller navigation, then select a deployment with A / ✕. Menu / Options opens the field manual. Browser audio restrictions may require one initial click or tap to enable sound. Chromium on box and desktop WebKit mobile emulation are tested; physical iPhone and MCON testing remain outstanding.

## Combined-arms update

An authored Quaternius tank replaces the rejected model, with one shared turret/barrel/muzzle transform, native Rapier dynamic tank/jeep suspension in this development branch and a magnified gunner view. Rifle attachments provide real ADS magnification. Four classes bring healing, repair/rockets, ammunition and observation; choices persist between sessions. Four-person squads receive advance/hold orders. NPC awareness combines field of view, visibility, recognition delay, remembered contacts and approximate sounds. Two furnished buildings connect directly to the battlefield.

Choose **Observe battle** to watch the live match, then deploy when ready. New release evidence and limitations are in the field report and [combined-arms validation](docs/release/COMBINED-ARMS-VALIDATION.md).

## Infantry overhaul

The approved Mint soldier now uses a fitted 22-bone skeleton, retargeted UAL locomotion, a rifle upper-body layer and GPU skinning with three distance LODs. Movement has acceleration and braking, ceiling-aware jumping, crouch clearance and actual-travel animation. Bots stop to aim between tactical moves. See [infantry pipeline](docs/webgl/INFANTRY-PIPELINE.md), [validation](docs/webgl/INFANTRY-VALIDATION.md), [credits](CREDITS.md) and the private field report for before/after media. The pre-overhaul checkpoint is `pre-infantry-overhaul-20261227`.

## Match

Default battles contain 32 active combatants (you plus 31 bots), split 16 versus 16. The deployment selector also offers 24 slots and 32 versus 32 (64 combatant slots). Conquest assigns four existing NPC roster slots to autonomous fighters; it does not add decorative pilot counts. Both teams start with 360 tickets. Capture by standing within a sector without hostile opposition. Holding more sectors drains enemy tickets; each respawn also consumes one ticket. The battle ends at zero tickets or after twelve minutes. Friendly sectors replenish reserve ammunition. Health regenerates after six seconds without damage. Death opens live tactical deployment while the battle continues. Select HQ, an uncontested friendly sector, or an eligible safe squadmate; unsafe selections fall back to HQ.

Choose Assault, Engineer, Support or Recon, select a compatible optic, then deploy on foot or directly into an available friendly vehicle. The fighter deployment starts airborne. Nearby unoccupied vehicles can be entered; friendly AI crews relinquish their vehicle when you take over. Destroyed vehicles leave wreckage and respawn after a delay. The same existing soldiers crew AI vehicles: crews are not extra decorative combatants.

## Solo sandbox

Select **Game mode → Solo sandbox** on the deployment screen. You start alone with exactly one friendly jeep, tank, boat and jet. Deploy on foot or directly into a vehicle. There is no match time limit, ticket loss or automatic enemy population. Destroyed vehicles and the player still respawn normally.

Press **D-pad right** while playing to spawn an enemy soldier on nearby navigable land (up to 16 active enemies). Enemies fight back but do not automatically respawn after death. **Menu / Options → Spawn enemy / Clear enemies** provides the same tools through the controller menu. Keyboard fallback: N spawns, Escape pauses. **Change mode / Deployment** returns to setup and resets the session; **Restart match** resets the current mode.

Sandbox training is available from the pause menu: the infantry course uses the farmhouse interior, and **Ground Vehicle Course** resets a selected jeep/tank at a five-checkpoint driving route. Stop the course from the same menu. Starting a new match removes its temporary geometry.

## Controller controls — BF3 PS3 default

The default mapping now follows Battlefield 3's PS3 layout for implemented actions, including its different infantry and vehicle shoulder controls. MCON uses the same physical positions in its default **X-Input** mode; leave the Nintendo face-button swap disabled. The game shows MCON labels alongside their PS3 equivalents when the device identifies as MCON. DS4 mode also works when the browser exposes a standard gamepad mapping. No physical MCON was available for validation.

| Action | PS3 | MCON (standard layout) |
| --- | --- | --- |
| Move / look | Left / right stick | Left / right stick |
| Sprint | Click L3 while moving forward | Click left stick |
| Crouch / stand | Click R3 | Click right stick |
| Jump | ✕ | A |
| Infantry aim / fire | L1 / R1 | LB / RB |
| Reload | □ | X |
| Primary / sidearm | △ | Y |
| Enter / exit / eject | ○ | B |
| Vehicle accelerate / brake-reverse | R2 / L2 | RT / LT |
| Vehicle steer / aim | Left / right stick | Left / right stick |
| Vehicle fire | L1 | LB |
| Vehicle camera | R3 | Click right stick |
| Jet pitch / bank | Right stick (pull back to climb) | Right stick |
| Jet yaw | Left stick horizontal | Left stick horizontal |
| Jet throttle up / down | R2 / L2 | RT / LT |
| Jet afterburner toggle | L3 | Click left stick |
| Pause / resume | Start | Menu |

Menus: D-pad or left stick navigates; left/right adjusts options and volume; ✕ / A selects; ○ / B resumes from pause. Disconnecting pauses play. **Sandbox extension:** D-pad right spawns an enemy; the pause menu provides Clear enemies. D-pad left uses class equipment; D-pad up fires the Engineer rocket. Select/View orders your squad to advance; D-pad down orders it to hold. These are original extensions to the implemented BF3-style layout.

Prone, vaulting, grenades, knife, alternate vehicle weapons and seat switching are not implemented; this is a mapping of available actions, not a complete reproduction of BF3 mechanics. Infantry L2/LT and R2/RT are reserved for grenade/melee rather than assigned unrelated actions. Vehicle R1/RB is reserved for future countermeasures. Browser autoplay restrictions may require an initial click or tap for audio.

References: [EA's PS3 manual, pages 3–5](https://eaassets-a.akamaihd.net/eahelp/manuals/battlefield-3-manuals_Sony%20Playstation%203.pdf), [official guide author's flight tutorial](https://primagames.com/news/battlefield-3-how-fly), [Ohsnap MCON input modes](https://ohsnap.com/pages/mcon-tutorial).

Keyboard/mouse remain available: WASD move, mouse aim, Shift sprint, Ctrl/Z crouch, Space jump/brake, left/right mouse fire/aim, R reload, 1–3 weapons, F use door/enter/exit, Q class equipment, X Engineer rocket, V squad advance, B hold, C camera, Escape pause, M mute, N sandbox enemy. Fighter: W/S pitch, A/D bank, Q/E yaw, T/G throttle, Shift afterburner. Touch uses the left thumb pad, world dragging to aim and labeled action buttons.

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
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/bf3-mcon.mjs
PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/sandbox.mjs
node tests/physics-probe.mjs
node tests/navigation-probe.mjs
```

The build copies pinned Rapier and bundles Recast/WASM. The ordinary build uses committed baked assets. Asset rebakes use separate source pipelines; follow [dependency notes](docs/webgl/DEPENDENCIES.md) and [building notes](docs/webgl/BUILDINGS.md). After the legacy general vehicle converter, reapply the new tank bake so it is not replaced by the historical model. Gameplay code uses classic browser scripts; navigation and physics load self-contained ESM modules. See [architecture](docs/webgl/ARCHITECTURE.md), [dependency evaluation](docs/webgl/DEPENDENCIES.md), [asset manifest](docs/webgl/ASSETS.md), and [release validation](docs/webgl/VALIDATION.md).

## Amber Skies and preservation

Source retrieval **succeeded** through authorized Sites Git access. The source was pinned to `c1ed9bf42ec465065436ba323ceb018fea298f2e`, read completely, run and captured before editing. The ten unmodified files are committed under `baseline/amber-skies/`; view them at `/baseline/`. The original published Amber Skies Site was never changed.

This is a true source fork: original heightfield worker, camera-centered terrain LOD, ordered dithering, tree atlas, clouds, water, aircraft geometry, aircraft cockpit and effects remain the foundation. The central battlefield terrain and gameplay are new.

The former Godot project is recoverable at Git tag `pre-webgl2-20261227`. A verified, complete Git bundle also exists locally at `preservation/autumn-front-godot.bundle`; its former working files are in `preservation/legacy-working-tree/`. These ignored backups are not required to run the browser game. Historical tags and the original full history are retained locally; see [publication record](docs/release/PUBLICATION.md) for the sanitized public history. Retained source models and older asset documentation support reproducible conversion; only `dist/` is served.

## Scope

This is an early playable game, not a finished commercial release. Jeep and tank movement uses native Rapier raycast suspension and dynamic chassis, with four wheels approximating the tank tracks. Ground AI recovery around traffic and extreme terrain still needs refinement. Approved custom aircraft handling remains intact; the four AI fighters use it too. Soldiers use the approved Mint mesh with retargeted skeletal animation; simplified hands and short vehicle boarding transitions still need further polish. The inn and farmhouse have furnished rooms, doors, windows and navigable upper floors; other buildings remain exterior scenery. Selected wall sections, windows, doors and cover are destructible with bounded physical rubble; full structural collapse and falling trees are not included. No multiplayer, helicopter, carriers, GIS map, campaign, or persistent progression is included. The map data API leaves room for future imported heightfields. See validation for the tested behavior and remaining limitations.
