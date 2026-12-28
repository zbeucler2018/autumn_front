# Shared combat correctness

Issue #2 reviewed against approved c0fe228, not the older audit reference. Controlled production-source tests reproduced seven failures before changes: null/environment, self and friendly deaths could grant player score; projectile ownership was mutable; unrecognized silhouettes were shared as precise contacts; recognition ignored adaptive resolution; last-known contacts retained live entity references.

The damage path now snapshots team and firing crew. Delayed hits retain credit after dismount/handover. Only hostile, non-self kills grant eliminations. Aircraft missile collision exclusion and damage use the launch source, rather than the player's current vehicle. The flight equations and visual effects are unchanged. Ground shell call sites are coordinated with the dynamics workstream.

Recognized contacts share position values and identity labels, never live entity objects. Unidentified silhouettes do not enter exact squad intelligence. A lost target stops live steering immediately when the current visibility gate fails. Recognition uses the active world framebuffer height, independent of player optic zoom. Respawning clears prior cover, vehicle assignments and aim timers.

`tests/combat-correctness.mjs` exercises these attribution and memory contracts. `tests/sandbox-memory.mjs` calls the public sandbox spawn input, places a real Rapier wall, moves the hidden player and verifies no tracking goal follows. This is a controlled occlusion fixture, not a natural-match claim. Existing perception, recognition, equipment, collision and squad suites also pass. Raw before/after observations are retained locally under artifacts/overnight.

The approved vehicle acquisition code already kept separate first-seen and last-seen timestamps; the overnight pass retained it and ran the acquisition/occlusion regression rather than repeating that earlier fix. Controller deployment, exit, vehicle camera switching and restart are exercised through the public menus with virtual standard-gamepad input.
