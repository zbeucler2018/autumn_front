# Luna 5 sound and combat feedback pass

Branch: `overnight/luna-5-sound`  
Scope: issue #8, on top of the approved Autumn Front integration snapshot.

## Asset and library review

The runtime keeps the existing procedural Web Audio approach. It ships no
recordings or music, so there is no new third party audio attribution or
redistribution risk. I reviewed the available free options before extending
the mixer:

- [Kenney Digital Audio](https://kenney.nl/assets/digital-audio) is a useful
  CC0 reference library, but imported one-shot samples would make this focused
  pass less cohesive than the existing synthesized Amber Skies sound.
- [Freesound's license FAQ](https://freesound.org/help/faq/) confirms that
  individual uploads can have different Creative Commons terms. That makes a
  per-file provenance audit necessary before shipping any recording, so no
  Freesound file is added here.
- [OpenGameArt](https://opengameart.org/) remains a possible future source for
  clearly licensed ambience or foley, subject to the same per-file audit.

The result is original procedural synthesis only. This is consistent with the
project's existing sound and dependency notes.

## Runtime changes

`dist/battle-audio.js` still inherits the approved `JetSound` aircraft graph,
then adds a bounded ground-battle layer:

- Rifle, LMG and pistol reports have separate attack, body and tail profiles.
- Event sources can include a world position. A short stereo route derives
  pan from the listener heading and attenuation from 3D distance.
- A Rapier raycast marks a report as occluded. Occluded reports receive a
  lower gain and a low-pass filter. The same route is quieter and darker when
  the listener is inside a vehicle or an enterable building.
- Ground engines are differentiated for jeep, tank and boat by idle, drive,
  texture and tracked layers. Existing aircraft layers are unchanged.
- Footsteps infer earth, wood interior, metal vehicle and water surfaces while
  impact materials retain the existing material names and world position for
  the same route. Explosion, disabled-vehicle,
  suspension-clunk and intensity contracts are available to existing owners.
- Voice creation remains capped at 36, event classes are rate limited where a
  fast loop could spam them, and temporary panner/filter nodes are disconnected
  when each voice ends.

`dist/weapons.js` passes the actual shot/impact world position and emits
`disable` at 40% vehicle health and `explosion` on vehicle destruction. The
  call sites guard test and non-audio contexts, so combat remains independent
  of Web Audio availability.

The positional contract is intentionally small:

```js
sound.weaponReport(distance, weapon, ads, {x, y, z});
sound.impact(material, distance, {x, y, z});
sound.effect('explosion', distance, {x, y, z}, {scale: .7});
sound.setIntensity(0.0); // bounded presentation control
```

Other owners can pass the same position to `sound.gun` or `sound.effect`.
The existing two-argument calls remain valid.

## Validation

Static checks:

- `node --check dist/battle-audio.js`
- `node --check dist/weapons.js`
- `git diff --check`
- `node tests/combat-correctness.mjs`
- `node tests/effect-anchors.mjs`
- `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/combat-balance.mjs`
- `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/incoming-hit.mjs`
- `PLAYWRIGHT_BROWSERS_PATH=.cache/playwright node tests/vehicle-cannon.mjs`

`tests/battle-audio.mjs` launches the actual game at `AF_URL`, enables the
actual runtime `BattleSound`, connects its master to a
`MediaStreamDestination`, and records the generated Web Audio with
`MediaRecorder`. The latest run produced 35,072 bytes of
`audio/webm;codecs=opus`, had no page errors, and left three short voices in
the bounded graph after decay. The sequential capture exercises a production
close rifle shot, distant LMG report, indoor report after teleporting the live
listener into an authored building, and production vehicle destruction. It
also records the browser gameplay view. The committed review media is
[`overnight-battle-audio.webm`](../../dist/media/overnight-battle-audio.webm)
and [`overnight-battle-audio-video.webm`](../../dist/media/overnight-battle-audio-video.webm);
the JSON evidence is generated under `artifacts/overnight/battle-audio.json`.
The distant route measured 362.2m versus 4.5m for the close route and was
marked occluded by the real runtime raycast; the indoor route reports the
building acoustic state. The capture also observes a peak of 36 voices,
decay to three, and a zero-volume mute setting.

These are browser and controlled event captures. They demonstrate the actual
runtime graph and routing behavior; they are not a claim of physical-speaker
or mobile-device validation.

For synchronized audiovisual review, `tests/combat-audio-capture.mjs` records
10 seconds of the live `world` and `glass` canvases composited into a 1280×720
canvas, with the actual `sound.master` stream attached as the WebM audio
track. Against `http://127.0.0.1:8788`, the latest capture is
[`combat-audio-capture.webm`](../../dist/media/combat-audio-capture.webm),
2,099,018 bytes with one audio track. Its four on-screen labels mark normal
close rifle fire, a distant weapon report, inside-building fire, and nearby
vehicle destruction in sequence. This is a controlled integration capture,
not unscripted match footage.

## Coordination notes

The aircraft sound source (`dist/audio.js`), visual effects implementation
(`dist/fx.js`), physics, vehicle controller and game loop remain owned by the
other workstreams. Ground vehicle fire call sites may adopt the optional third
position argument on `sound.gun`; the existing call remains compatible.
