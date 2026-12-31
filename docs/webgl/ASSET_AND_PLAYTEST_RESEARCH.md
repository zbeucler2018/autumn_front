# Autumn Front — authored asset and playtest research

**Decision brief / 2026-12-30** | Companion to [OVERHAUL_PLAN.md](OVERHAUL_PLAN.md). This is a research-only handoff, not a request to start new implementation. The separate Luna task owns upstream gameplay-system compatibility and the Three.js integration spike. No assets were downloaded, evaluated in-engine, or imported for this report. Free/redistributable candidate status below is based on creator or listing terms observed today; retain and verify the actual downloaded license, origin, and bytes before use.

## TL;DR

1. **Buildings:** test Elegant Crow's Retro Modular House Pack for the visual style; use Kenney Building Kit as an independent clean structural baseline. Keep the existing Kenney furniture. Use a data-driven authored house prefab and the current Rapier/Recast stack rather than rebuilding physics, navmesh, or a level editor.
2. **Vehicles:** keep the existing jeep/boat asset sources until the controller swap is proven. For a civilian vehicle vertical slice, a free scailman small car has interior, separable wheels, working-part geometry and doors according to its creator. For helicopter, compare the existing Zsky pack's helicopter with a very low-poly authored model with rigged rotors. Replace the current tank only if an alternate passes a silhouette/pivot/contact comparison.
3. **Cockpits:** original and role-specific: textured 3D jeep interior with moving wheel and functional gauges; tank gunner view with an uncluttered central sight and independent hull/turret feedback; open helicopter cockpit with physical framing and core flight instruments. No commercial game assets copied.
4. **AI:** owner will compare Ravok vs Dive. Use a matched short human test, then reproduce the same scenarios inside Autumn Front. Do not pick based on a spectator demo or unit test alone.
5. **No new runtime dependencies for building authoring unless a measured gap is shown.** Rapier 0.21 and Recast Navigation JS 0.44 are already dependencies on main; Yuka memory classes are already adapted in the project. Preserve the approved jet and existing Conquest.

## 1. What already exists (read from main)

- [package.json](../../package.json): Rapier, gl-matrix, Recast Navigation; do not add a competing engine or second navigation solution by default.
- [CREDITS.md](../../CREDITS.md): existing Zsky jeep and boat (CC BY 4.0), Quaternius Animated Tank 3 (CC0), Kenney Furniture Kit (CC0), Mint soldier (CC0), Quaternius animation library and rifle, WRAD arms.
- [BUILDINGS.md](BUILDINGS.md): inn and farmhouse currently have hand-generated shell geometry, dimension-based Rapier boxes, moving door colliders, sixteen stair risers, furniture boxes, a finer local Recast navmesh and outdoor/local portal routes. Existing tests cover entry, walls, doors, stair ascent/descent and AI routes. The observed floating stair rails and awkward interiors are visual/authoring quality defects despite the reported functional checks.
- Main is not necessarily the latest development head. The implementer must inspect current branch and existing imports before adding duplicates.

## 2. Shortlist — buildings and environment

| Priority | Source / visual preview | Listing license & cost | Why / caveat |
| --- | --- | --- | --- |
| A1 | [Elegant Crow — Retro Modular House Pack](https://elegantcrow.itch.io/retro-modular-house-pack) | Free / name your own price; creator declares CC0 models; discloses no generative AI | 170+ retro modules, differing texture resolutions, FBX with shared atlas. Strong visual candidate for pixel-era textured houses; convert selected FBX to GLB. Textures from ambientCG; supplementary images from Pexels (separate terms). Audit every included image and replace unverified ones with CC0 textures. Creator-page comments report a seam above one window; inspect rather than assuming perfect fit. Verify stair, railing, thickness, pivot and door-leaf availability in archive. |
| A2 | [Kenney Building Kit](https://kenney-assets.itch.io/building-kit) / [GLTF part gallery](https://poly.pizza/bundle/Building-Kit-HMVCsp80XU) | CC0, free, no generative AI declared | 80+ walls, floors, doors, windows; gallery includes stairs and individual GLTF pieces. Best clean modular fallback. More stylized/flat than Elegant Crow; add subtle low-resolution texture/material detail. Verify exact stair dimensions and connection points. |
| A3 | [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) | CC0; already used | Retain existing approved furniture GLBs and provenance. No duplicate asset download. |
| B1 | [Quaternius Ultimate House Interior](https://quaternius.com/packs/ultimatehomeinterior.html) / [GLB subset gallery](https://poly.pizza/bundle/Ultimate-House-Interior-Pack-2SXnFbwFzm) | CC0, free | Creator lists 123 models: useful storage, kitchen, bathroom, door/window and props. Original FBX/OBJ/Blend; gallery lists an 80+ subset. Pick additions only if current Kenney kit cannot meet a need. |
| B2 | [ModKit — Heartbeat Observatory](https://github.com/JaronKBragg7337/asset-pack-ue-threejs-blender-unity) | Creator declares CC0, free | 38 modular assets; stairs, railing, floors, door leaf, structural parts, industrial demo scene, GLB/Blender. Procedurally authored according to listing; provenance/human playtesting not independently established, so fallback or fixture only. |
| B3 | [Military Outpost Kit 1.0 — britdawgmasterfunk](https://sketchfab.com/3d-models/military-outpost-kit-10-cc0-010dc4f0a73a48e7a53598c6f24fe9cf) | Downloadable; author says CC0 but Sketchfab indicates CC Attribution | 229.8k tris across pack. Useful as scenery source after per-part decimation, not automatic complete fortifications or collision. Treat as CC BY and retain attribution unless independent CC0 original verified. No need now. |
| C | [Quaternius Medieval Village MegaKit](https://quaternius.com/packs/medievalvillagemegakit.html) and [Downtown City MegaKit](https://quaternius.com/packs/downtowncitymegakit.html) | CC0, only portion free; complete/source editions not assumed free | Attractive structural approach, but medieval look differs and downtown examples include fake interiors. Do not buy or import full editions. |
| Texture sources | [ambientCG](https://ambientcg.com/) / [Poly Haven license](https://polyhaven.com/en/license) | CC0, free | Downsample a few brick, weathered wood, concrete, ground and painted-metal maps to low-res atlas; preserve pixel-style filtering. Poly Haven explicitly describes human-authored assets. Avoid importing high-res photo scans wholesale. |

**Recommended first experiment:** one two-floor house replacing only a single current inn/farmhouse shell. Keep same geographic placement, door interaction, furniture layout and AI portal semantics to compare apples-to-apples. Start with authored structural kit, not a random generated "building-looking" mesh. Elegant Crow is the closest visual candidate; Kenney is the fallback when seam/pivot/license problems appear. No new map design now.

### Reusable authoring tools (not game runtime dependencies)

- [OpenPlan3D editor](https://openplan3d.com/) / [source](https://github.com/laanlabs/openPlan3D) / [MIT license](https://github.com/laanlabs/openPlan3D/blob/main/LICENSE): browser floor-plan editor with measured walls, doors, windows, snapping, 3D preview, GLB/glTF furniture import and JSON export. Useful for authoring coherent interior layout data; the repository already used it as a mirror for Kenney GLBs. **Do not assume it exports a ready-to-play GLB or handles collisions.** If its JSON simplifies layout authoring, convert the authored plan into existing building descriptors offline; keep editor outside runtime. Check actual schema and per-asset permissions. It is not necessary for the first house if Blender is sufficient.
- Blender + glTF export: familiar existing tool; author a single prefabricated house, separate moveable door nodes, collision nodes and navigation input, explicit pivots. Use Blender to inspect axles/rotor/hand/seat positions.
- [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator): pre-import schema and resource validation, not gameplay tests. Retain existing bake workflow where beneficial.
- [Rapier snap-to-ground docs](https://www.rapier.rs/docs/user_guides/javascript/character_controller_snap_to_ground/): already installed physics supports stair contact behavior; preserve the current character-controller regression tests. [Recast Navigation JS](https://github.com/isaac-mason/recast-navigation-js): already installed navigation supports navmesh generation, tiled navigation and temporary obstacles; reuse current outdoor/local process. Avoid adding another physics/nav system.
- Do not import a proprietary game editor, ripped maps, assets from an existing commercial title, or paid runtime tools.

### One source of truth for visible and physical structure

A building prefab manifest should record unit scale and axis convention, world placement, static mesh, simplified collider nodes, moveable door pivot + leaf collider, floor/landing regions, authored navigation/portal anchors and furniture obstruction. Generate/render/debug those from the same local transform tree. Keep the external and internal mesh present in one world. No loading screen, invisible second shell, detached rails or fake closed windows. Avoid duplicating visual dimensions in a separate hand-maintained collision table. Keep collider and navmesh data stable enough to load without runtime spikes.

Stairs: authored tread/rail structure with coherent joins. Use simple step/ramp collision appropriate to the existing capsule controller and preserve floor openings. Test ascent/descent while sprinting and crouched where appropriate. Doors: closed leaf blocks character, projectile game ray and vehicle as applicable; open leaf updates its collider and path traversal. Render the same door hinge transform in all camera modes. Navmesh input includes actual floor heights/openings; use explicit portal links between outdoor and indoor meshes; check upper floor route, blocked door behavior and furniture avoidance. Selective destruction is a later state-based render/collider/nav update, not a reason to rewrite the prefab system.

## 3. Shortlist — vehicle art (not controllers)

| Priority | Source / 3D preview | Listing license / cost | Observations and fit |
| --- | --- | --- | --- |
| A1 | [scailman — Low Poly Small car](https://sketchfab.com/3d-models/low-poly-small-car-ebe7c5e98a7448b5abb2eaf0cb22b766) | CC Attribution, downloadable | 7.3k tris, creator explicitly describes interior, separate wheels, steering wheel, doors and lights. Best candidate for demonstrating approved Sketchbook-style car controller and camera; verify pivots and download license. |
| A2 | [scailman — Generic Lowpoly Sedan](https://sketchfab.com/3d-models/generic-lowpoly-sedan-35f6ef7fc08c451eb714c3fc70f6a6e5) | CC Attribution, downloadable | 2.2k tris, basic interior, FBX/OBJ. Lower detail fallback, verify wheel separation. |
| A3 | [Kenney Car Kit](https://kenney-assets.itch.io/car-kit) | CC0, free | 40+ cars/trucks/vans useful for role variety and scenery; verify each movable part/interior before selecting. Do not create dozens of playable vehicles until one feels good. |
| A4 | [Zsky Low Poly Military Vehicles](https://poly.pizza/bundle/Low-Poly-Military-Vehicles-lSgBuYh48X) | CC Attribution, free, game already credits selected members | 9 assets incl. helicopter/truck/jeep/boat. Reuse existing assets/attribution first if sufficient; inspect same-pack helicopter before importing a separate model. Existing jeep's seating/physics issues are not necessarily mesh issues. |
| A5 | [Srijan Basu — Helicopter Low-Poly](https://sketchfab.com/3d-models/helicopter-low-poly-f92215936dcf4618a9d5d5ce86b7e2f4) | CC Attribution, downloadable | 1.7k tris, creator says rotors rigged via empties, FBX/Blend. Good alternative exterior, cockpit not promised. Inspect proper pivot axes, seat and scale. |
| B1 | [Quaternius Animated Tanks](https://quaternius.com/packs/animatedtanks.html) / [GLB gallery](https://poly.pizza/bundle/Animated-Tank-Pack-0tfvbeAJkU) | CC0, free | Four animated tanks; our current tank is already Animated Tank 3, so don't mistake this for a replacement. Compare alternatives side-by-side with current tank before picking. |
| B2 | [Mr. The Rich — low-poly game-ready tank](https://sketchfab.com/3d-models/low-poly-t-72-tank-game-ready-8c9d0d6640a244e39082cd9fdf565cef) | CC Attribution, downloadable | 1.5k tris; creator says turret/barrel rigged, PBR; described as background prop, so hero quality/interior not assured. Useful silhouette reference or candidate only. Adapt to fictional factions and original styling. |
| B3 | [corymdx — PSX Jeep](https://sketchfab.com/3d-models/psx-wwii-jeep-befea268431e4aeeac7da5d265798f5d) | CC Attribution, downloadable | 1.4k tris, 128px texture work, tested by creator for VR driving. Great retro-art candidate but different era; no working-parts/interior promise. |
| B4 | [Rashad Ibrahimli — Abandoned Generic Sedan](https://sketchfab.com/3d-models/abandoned-generic-sedan-1-game-ready-6a2169dafc254f399387a679305bb1bf) | CC Attribution, downloadable | 9.6k tris, interior and separated parts, doors/trunk/hood; already rusty and missing wheel. Wreck/scenery only unless reauthored. |
| Deferred | [Military Landvehicle Kit 1.2](https://sketchfab.com/3d-models/military-landvehicle-kit-12-cc0-91f495435f624d8b97a768f692aa6ce9) | Author says CC0, listing CC Attribution | 3.5M tris kit, not runtime-ready. Only use a tiny selected/decimated subset if necessary; not worth authoring effort before core tests. |

Exclude paid/store-only scailman 4x4 and other vehicle listings without downloadable free status. No purchased content. Avoid AI-generated mesh catalogs for this human-authored asset wave; existing approved Mint soldier stays. CC BY: preserve author, source URL, license URL/version, and description of modifications, and archive the supplied notice. Exact license version and credits must be checked per downloaded source. A model title saying CC0 does not override a contradictory listing license. No brand insignia, license plate or proprietary texture should carry into the original game's fictional vehicles.

### Vehicle model acceptance before integration

- Player-facing geometry and separately inspectable pivot/mesh nodes for moving parts, door hinge, wheel steering and rotation, suspension contact, seat anchors and cockpit eye origin. Model scale measured in meters; axes normalized to existing game. No disconnected parts or invisible weapon firing.
- Verify vehicle motion behavior using imported controller separately from art; model transforms should follow the physics authority, not hand-follow terrain graphical hacks.
- Keep physics shape simplified, not material mesh triangles everywhere. Select separate high/low LODs and compact texture atlases; profile actual draw calls and CPU/GPU on owner hardware.
- For tank silhouette: contrasting shaded hull planes, distinct tracks/wheels, dark undercarriage, small markings, correct world scale, clear turret silhouette; check stationary and moving at internal pixel resolutions, against amber terrain and shade. Aesthetic contrast rather than an all-yellow tank.
- For occupants: fitted pose and footwell, visual check from both sides/behind, slopes and turning. Interior camera must follow the physical cabin, not floating separate overlay.

## 4. Cockpit visual comparison and original direction

These linked editorial/developer pages are **view-only visual references**, not redistribution sources. No screenshots/assets have been copied or downloaded. Inspect the actual reference views directly; compare the function, framing and readability, not exact graphics or instrument artwork.

| View | Reference you can open | Current Autumn Front issue | Original direction |
| --- | --- | --- | --- |
| Jeep driver | [Arma Reforger hands-on — jeep windshield screenshot](https://www.wargamer.com/arma-4/reforger-hands-on) | Owner reported bare/unconvincing cabin and static wheel behavior | Visible windshield supports, bonnet, sunlit dash with depth, steering wheel+hands turning, functional speed/fuel/damage state. Seat camera tied to chassis, small suspension movement and clean outward view. |
| Tank gunner | [BF3 vs Red Orchestra 2 tank perspective comparison](https://armchairgeneral.com/tanking-in-battlefield-3-and-red-orchestra-2.htm) | Existing tank cockpit too rudimentary, hull direction and aim unclear | Original low-glare electronic sight, central aiming marker and zoom, separate hull/turret heading indicators, actual game ammo/reload/health values. Framed screen and bezel with material texture, not a flat full-screen decorative overlay. |
| Tank driver/crew | [Red Orchestra 2 review — crew interior reference](https://armchairgeneral.com/red-orchestra-2-heroes-of-stalingrad.htm) | No convincing vehicle-specific interior depth | Optional driver periscope or viewport with chunky armored frame; clear direction and speed feedback. No simulation of real vehicle procedures; prioritize accessibility and visibility. |
| Helicopter | [DCS Huey cockpit visual reference](https://www.digitalcombatsimulator.com/en/products/huey/?SHOWALL_1=1) | Helicopter not yet implemented | Original utility-helicopter cockpit: broad glazing, narrow structural pillars, lower panel containing game speed, altitude, heading, attitude and engine state; animated generic controls. Maintain large outside-world area to enjoy Amber Skies. |

Original composition sketches (not screenshots or copied layouts; relative placement only):

```text
JEEP / driver                 TANK / gunner              HELICOPTER / pilot
╭─ windshield / bonnet ─╮     ╭─ armored display ─╮      ╭─ canopy / skyline ─╮
│    WORLD / road        │     │    WORLD image    │      │      WORLD         │
│                         │     │        +          │      │                     │
├── textured dashboard ─┤     │ heading / zoom    │      ├─ instrument panel ┤
│ wheel ↻  speed  fuel   │     ╰─ hull / ammo ─────╯      │ attitude altitude │
│ hands + seat geometry  │       vehicle status           │ speed engine state │
╰─────────────────────────╯                                ╰─────────────────────╯
```

Art direction: use existing low internal resolution and nearest upscale; baked bevel/wear, visible material boundaries, dark blue-gray/copper/amber palette, subdued mint/amber illuminated instrument lines. Render needle/control motion with actual simulation values and verify text/reticles still readable on iPhone and Mac. Shared cockpit schema defines camera anchors, occlusion mask, HUD safe area and instrument bindings, not identical art per vehicle. Leave approved fighter cockpit untouched. There is no verified turnkey free cockpit bundle in this shortlist that provides the requested game-ready role-specific views plus working instruments. Author a small original reusable component set after the controller is approved.

## 5. AI A/B human evaluation (candidate selection, not a benchmark today)

[Ravok](https://github.com/mshaheerz/ravok) was personally played and approved for infantry combat. [Dive/Yuka](https://raw.githack.com/Mugen87/dive/master/app/index.html) starts in spectator mode; choose **Enable FPS Controls**. Dive is an AI showcase, not a complete conquest game. Do not punish it for lacking cars, attachments or full combined arms; don't compare AI solely by visuals. Assess native demo separately and compare matched scenarios in an Autumn Front integration branch if both code licenses and adapter feasibility are proven.

Use same input device and as close to same render resolution/FOV/difficulty/opponent count as practical. Note mismatches, no forced FPS on the owner. Rate each 1–5 for subjective feel (5=strong) and record actual measurements separately; avoid misleading precision. Where native demos cannot reproduce a scenario, mark N/A, not 0. Gray out scores until human tested.

| Test | Ravok | Dive | In Autumn Front |
| --- | --- | --- | --- |
| First encounter: do I see/recognize the bot before or as it responds? | pending | pending | Record projected target size, visibility and time to first AI shot at close/mid/far. |
| Pass behind solid barrier: does it stop aiming at unavailable exact position? | pending | pending | Confirm no impossible line-of-sight knowledge; remember last seen position instead. |
| Move out of sight and reappear | pending | pending | Compare reacquisition and fairness. |
| Multiple opponents: natural movable spacing rather than clumping | pending | pending | Use seeded sandbox and objective mode; test narrow doorway separately. |
| Nearby game events: bots visibly respond appropriately | pending | pending | Compare behavior around nearby impacts, ally damage and other simulated events. |
| Combat rhythm: believable aim timing, reloads, counterplay; avoid constant perfect tracking | pending | pending | Inspect reaction data and human-rated playability, not difficulty alone. |
| Objective behavior: coordinated movement, fair team participation | N/A if unsupported | N/A if unsupported | Measure contested sectors, paths, active squad decisions and match outcome balance. |

Human test notes: record setup + symptoms + screenshots/short clips instead of only numeric scores. Keep existing approved input bindings and include toggle ADS option for Mac trackpads; note both native demos lacked working controller support in owner's browser session. Do not commit to either AI architecture until winner is supported by source/license/adapter review and owner experience. A hybrid can reuse Ravok combat behavior and Yuka perception/nav logic if justified without maintaining duplicate state machines.

## 6. Human-first regression scorecard

~20 minute owner session per milestone. Mark each Pass / Fail / Not Tested. Automated evidence should accompany but never replace the judgments. Prioritize recurring defects; keep failing items open.

| ID | Human check | Pass condition / evidence |
| --- | --- | --- |
| H1 optics | Inspect rifle in hip, ADS, recoil, reload, sprint, swap; all optic types; side angle screenshot. | Solid mount stays attached/reticle aligned, magnification useful, no floating parts. |
| H2 pistol | Equip pistol and move/fire/reload; view both hands. | Supporting hand actually contacts appropriate grip, no dangling hand. |
| H3 ground movement | Walk/sprint/crouch/jump and reverse on uneven terrain, through doors and stairs. | Predictable momentum, no penetrations, ceiling clipping or abrupt camera jumps. |
| H4 building | Complete same house outdoor -> door -> both floors -> exit; inspect railing joints from 3 angles. | Continuous world, full stairs/landing clearance, door collision toggles, visible solid guardrails, no floating mesh/duplicate shell. |
| H5 jeep | Accelerate, steer, brake, reverse, cross road and bump, hit obstacle, park on slope. | Vehicle-like momentum and contact, visible front wheel steering/spin, road collision matches terrain, no pass-through. |
| H6 seats | Enter/exit under several headings; circle external camera on flat/sloped ground. | Limbs not visible through vehicle floor or exterior; wheel and dashboard stay attached. |
| H7 tank | Turn hull and turret independently, inspect muzzle/cannon in motion, drive course. | All parts remain connected; tracks contact ground and recognizable silhouette. |
| H8 in-game combat interaction | Verify shell area damage/feedback, vehicle impact on test dummy and reversible sandbox ragdoll, destruction and respawn. | Damage, motion, health and effects agree; no lingering invisible state or silent kills. |
| H9 shadows | Stationary then drive near road; record same view with dynamic and diagnostic shadows separately. | No ghost streaks, z-fight, flickering static tracks or accumulating shadow trails. |
| H10 AI fairness | Spawn a small group; watch encounters, concealment, reactions and spacing. | Target recognition consistent with pixel visibility; no omniscient focus or tightly stacked spawn. |
| H11 controls | Mac trackpad + mouse, physical MCON, iPhone touch/Safari, keyboard. | Toggle/hold ADS option and fire independent; controller mapping works in each role and menus; touch UI not intrusive. |
| H12 flight | Dogfight, near terrain, cockpit/chase, afterburner/landing/crash. | No regressions in owner-approved handling, look or performance. |
| H13 match | Finish a Conquest round without fighter; restart. | Meaningful objective flow, stable HUD, readable feedback, spawn fairness, balanced play. |

Capture images in actual game, at same internal resolution and similar camera FOV/lighting; record client GPU/browser, frame-time p95/p99 and simulation workload. Human owner judges feel. A failing optics screenshot is a failure even if all transform unit tests are green. No automated report should claim physical controller or mobile testing that did not occur.

## 7. Next handoff after Luna's spike

- Do not start more coding in parallel. Review Luna branch and asset/source compatibility proof first.
- Select only one vehicle + one building prefab; prioritize a car whose author explicitly provides separate moving parts and a continuous interior. User-approved visual/pivot checks come before vehicle roster expansion.
- Build tiny bounded before/after fixture using the existing test map, not a new map. Keep existing stable release and draft PRs untouched.
- Pin selected source ZIP/GLB/FBX hashes and licenses and inventory in repository credits. If license unclear, skip candidate. Do not pay.
- Reference [#4 regression](https://github.com/zbeucler2018/autumn_front/issues/4), [#6 AI](https://github.com/zbeucler2018/autumn_front/issues/6), [#9 interiors](https://github.com/zbeucler2018/autumn_front/issues/9), [#10 vehicles](https://github.com/zbeucler2018/autumn_front/issues/10). Existing issues remain authoritative; do not open redundant issues.

**Research limitations:** creator/catalog claims and published reference pages were reviewed; no direct asset ZIP import, file-level license audit, rendered comparison, performance test or human playtest was performed in this research pass. Actual game data and licensing decisions remain gated on inspection. Proposed cockpit sketches are original conceptual layout notes, not assets or finished artwork.
