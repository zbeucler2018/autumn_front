# AUTUMN FRONT

An original single-player combined-arms conquest game on the Meridian coast, built with Godot 4.8 through WASD Engine.

## Launch on box

```bash
cd ~/repos/autumn-front
./launch.sh
```

The launcher uses the already-installed WASD native Godot runtime. No editor interaction is needed; a fresh checkout imports its assets automatically in the background. Runtime logs are written to `logs/native.log`, saves/settings to `.userdata`, and temporary data to `.tmp`. Set `WASD_GODOT_RUNTIME` only if the managed runtime has moved. The project does not start a web server or publish anything.

Use the existing Sunshine/Moonlight desktop session to stream the native game. A connected gamepad uses standard Godot joypad inputs, including controllers presented by Moonlight. MCON hardware-specific behavior must be verified on the operator's device.

## Play

Choose **Deploy to battlefield**. Meridian and Cinder contest sectors across the coast. Stay near a sector and eliminate defenders to capture it. Press **E** beside the jeep ahead of the starting position, or use **Tab** to select a role and friendly deployment point. The allied airstrip and aircraft are west of base; **M** opens the map. Holding more sectors drains opposing reinforcement tickets. A match ends when an army exhausts its tickets.

The in-game field manual and pause menu provide controls and settings. See [release scope and limitations](docs/FEATURES.md), [controls](docs/CONTROLS.md), and [validation results](docs/TEST_RESULTS.md).

## Development

- [Plan and subsystem contracts](docs/PLAN.md)
- [Development and budget record](docs/DEVELOPMENT.md)
- [WASD capabilities and add-ons](docs/WASD_CAPABILITIES.md)
- [Asset origins](docs/ASSET_ORIGINS.md) — includes Zsky vehicle credits and CC BY 4.0 attribution
- [Third-party notices](THIRD_PARTY_NOTICES.md)

[Actual gameplay video](artifacts/recordings/combined-arms.mp4), [village screenshot](artifacts/release/release-village.png), [coast screenshot](artifacts/release/release-coast.png), and [tactical map](artifacts/release/release-map.png) are included. Curated release evidence is under `artifacts/release`; additional test responses are under `artifacts` and `.wasdengine/screenshots`. Blender source files and generated model exports accompany the game assets. Preview images of individual assets are not represented as gameplay screenshots.

Play remotely through the existing Sunshine host: [Moonlight setup](docs/STREAMING.md).
