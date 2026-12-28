# Gameplay quality candidate — owner playtest

This is a separate development candidate, not an approved release. Main and
`autumn-front-webgl-v0.3.0` remain untouched. Draft PR14 and frozen development
commit `38f73170f32a5c39bf5041eb13782696991ed135` remain available on port8788.
The candidate branch is `development/gameplay-quality`, in
`~/repos/autumn-front/preservation/gameplay-quality/integration`, served on
private port8789. Draft [PR19](https://github.com/zbeucler2018/autumn_front/pull/19)
targets the existing overnight branch, not main. No merge is authorized.

## What changed

### Optics — mandatory correction

The authored rifle receiver rail is at0.272863656 m; the old optic mounting
base was at0.317000002 m. The measured gap was44.136345 mm. A rifle socket now
aligns the decoded geometry and carries the optic through the same weapon
transform as recoil, reload, sprint and ADS. Approved rifle vertices, arm
meshes and magazine geometry are unchanged. Reflex, holographic and4× mounts
use the same contract. ADS alignment includes the mounted eye position;4×
retains real camera-FOV magnification and the existing scope presentation.

An independent test reads the actual WebGL vertex buffers and uniforms at
draw time. It fails against8788 and passes the candidate with a maximum
contact error below0.007 mm. This is stronger evidence than a selected camera
angle. The socket architecture currently has measured metadata for the
existing rifle family; future weapons still need their own measured sockets.

### Infantry

Forward-biased sprint, stronger reversal braking, limited air control,
0.10-second coyote time and0.14-second landing-jump buffering refine the
existing Rapier character movement. Movement state resets on respawn and
vehicle transitions. Crouch eye-height changes are smoothed while jumps and
teleports retain direct camera placement. Handling includes weapon-specific
settling, distinct switch readiness and bounded empty-trigger feedback.

The production jump fixture sends one buffered input while descending; it does
not repeatedly press until a jump succeeds. Existing collision, stairs,
optics and weapon-hit tests remain. Approved soldiers and weapons are retained.
This is not a new full-body animation, prone, vaulting or ragdoll system.

### Ground vehicles

Native Rapier suspension and rigid-body collision remain authoritative.
Suspension damping, wheel force limits, speed-sensitive steering and
chassis-relative contact-only lateral damping are tuned. Tank differential
traction and chassis-up yaw assistance retain physical momentum. Braking uses
the documented per-wheel impulse semantics. A near-ground vehicle no longer
reports grounded when every wheel ray misses.

The repeatable comparison and tradeoffs are in [VEHICLES.md](VEHICLES.md).
The jeep is more restrained and brakes sooner but accelerates more slowly;
the tank builds more momentum and takes longer to stop from its higher speed.
The candidate is not uniformly better by every numeric metric. Brief wheel
contact losses and diagnostic timestep sensitivity remain tuning limitations.
Production still runs the original fixed60 Hz simulation. Roads, seat anchors,
cannon/muzzle transforms and aircraft controller are unchanged.

### AI, sound and destruction

A recent copied threat report can now trigger a reachable cover search after
visual contact is lost. It does not grant a live target or firing permission.
The runtime regression moves the hidden actor, verifies memory remains fixed,
verifies zero shots, and verifies expiry prevents a new cover search. Existing
recognition limits, Rapier occlusion, Yuka memory and Recast remain.

Nearby occupied ground vehicles contribute up to four positional engine
voices. Distant shots have bounded propagation delay, attenuation and modest
variation; road footsteps use the existing road mask. Material break sounds
and bounded dust/shards improve feedback. Window shards no longer create
opaque ankle-high rubble. Existing authored destruction, collision removal,
Recast updates and persistent wreckage remain. Audio mute stops and disconnects
remote loops; no approved aircraft audio graph was replaced.

### Twenty direct trials

Open `/?testing=red` or use Field Trials in deployment/pause. Trials include
rifle, pistol, each optic, movement, close/medium combat, awareness, jeep, tank,
collisions, destruction, interiors, class equipment, squads, dogfight and64-slot
Conquest. Start and reset replace the current match. Pointer, touch and
controller navigation are supported. These are clearly separate development
fixtures, not new production maps or proof of natural match behavior.

## Parallel work and integration review

| Workstream | Contribution | Decision |
|---|---|---|
| Luna optics | Measured rail sockets, ADS alignment, draw checks and images | Integrated after rejecting an incorrect scale assumption; original geometry restored |
| Luna infantry | Movement/handling changes and lifecycle tests | Integrated; root strengthened one-shot jump, switch, dry-fire and camera checks |
| Luna vehicles | Rapier tuning, cardinal steering and diagnostic tests | Revised repeatedly; root added exact-spec comparison, genuine grounded state and corrected tank test-world ordering |
| Luna team support | Friendly aid/repair task experiment | Rejected; normal fixture showed no station or repair benefit. Preserved on local `quality/team-support`, corrected report9d8b80f |
| Independent Luna QA | Runtime preservation checks and final remembered-contact review | No blocker in accepted changes; grounded-state inconsistency was fixed |
| Astra integration | Trial menu, audio/material feedback, GPU contact regression, narrow cover integration, test corrections, media and isolated service | Candidate remains subject to owner playtest |

The larger support experiment did not pass acceptance. Its manual station
fallback is not evidence of autonomous aid. No claim is made that teammate
reviving, coordinated transport or expanded class cooperation was completed.
The existing class systems remain available and are measured in natural
matches. Helicopters were not begun.

## Final validation

Final suite, battle and performance measurements are recorded below after the
integrated run. All gameplay evidence distinguishes controlled fixtures from
uninterrupted simulation and from exclusive performance sampling.

## Evidence and reproducibility

Actual videos and JSON metadata live under
`dist/evidence/gameplay-quality/recordings/`; original before/after optics are
under `optics/`. Audio videos use the actual world and HUD canvases plus the
live game Web Audio mix. GIFs are sampled real video frames and are silent.
Close combat includes an enemy elimination and the player's subsequent death;
it is not invulnerable staged combat. The building clip uses an initial
fixture and normal door/movement/firing inputs. Vehicle comparison uses the
same proving-ground start and timed controls on the two separate builds.

Core commands, from the candidate worktree:

```sh
npm ci
npm run build
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright \
  AF_URL=http://127.0.0.1:8789 npm run test:all
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright \
  AF_URL=http://127.0.0.1:8789 npm run test:webkit
node tests/vehicle-quality-comparison.mjs
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright \
  AF_URL=http://127.0.0.1:8789 AF_COMBATANTS=64 \
  QA_REPORT=artifacts/gameplay-quality/natural.json node tests/conquest-live.mjs
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright \
  AF_URL=http://127.0.0.1:8789 AF_SEEDS=101,202,303,404 \
  QA_REPORT=artifacts/gameplay-quality/seeded.json node tests/conquest-seeded.mjs
# Only after all other browser/GPU work has stopped:
DISPLAY=:0 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright \
  AF_URL=http://127.0.0.1:8789 AF_EXCLUSIVE_GPU=1 AF_GROUND_VIEW=1 \
  QA_REPORT=artifacts/gameplay-quality/performance.json node tests/overnight-performance.mjs
./launch-candidate.sh
./stop-candidate.sh
```

The launcher binds the existing loopback/Tailscale interfaces using the current
server configuration. It does not expose a public service or change network
security. Its guard refuses8787 and8788. Build identity is served at
`/build.json`. This worktree's shared dependency/cache symlinks are local
conveniences; a fresh clone uses `npm ci` and the normal Playwright installation.

## Owner acceptance checklist

1. Compare hip-fire and ADS rail contact on all three optics, including reload,
   recoil, sprint and weapon switches.
2. Test MCON partial-stick movement, reversals, sprint, crouch, jump and ADS.
3. Complete close/medium firefights, use a building and listen for nearby
   vehicles, distant reports and directional impacts.
4. Drive jeep and tank over the same bumps, slopes and braking points on8788
   and8789. Inspect seats, contact, muzzle alignment and interiors.
5. Try class/squad trials and then play an entire Conquest match without
   depending on the fighter.
6. Fly and dogfight to confirm the approved jet remains enjoyable.

Automated pass results do not replace these subjective checks. Physical iPhone
Safari and Bluetooth MCON hardware were not available; browser/WebKit touch
and simulated-gamepad tests are reported separately. Wheel/track visual
animation, broader support routing, revival, full-body IK/ragdolls, unrestricted
fracture, additional transport and helicopters remain unfinished.

No new third-party runtime dependency or external asset was added. Original
procedural sounds contain no music or commercial recordings. Existing asset
credits and redistribution notices remain authoritative; see
[RESEARCH.md](RESEARCH.md), [asset manifest](../webgl/ASSETS.md) and
[dependencies](../webgl/DEPENDENCIES.md).
