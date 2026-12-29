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
reports grounded when every wheel ray misses. The final spawn correction
preserves terrain attitude and removes a second height offset that preloaded
the suspension and briefly launched the tank.

The repeatable comparison and tradeoffs are in [VEHICLES.md](VEHICLES.md).
Improved wheel contact gives both vehicles more consistent acceleration. The
jeep and tank retain distinct power and braking responses, with motor torque
fading near their intended top speeds. Native fixtures show stable contact;
variable-timestep behavior remains a diagnostic limitation.
AI shoreline recovery can still drive into water; guard activation is not
proof of avoidance. Existing flooding remains active. Production still runs
the original fixed60 Hz simulation. Roads, seat anchors,
cannon/muzzle transforms and aircraft controller are unchanged. Only the ground
respawn section of vehicles.js changed; the flight function is byte-identical.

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

### Completed validation

Gameplay runtime: `274fee0895c93696d0de15e1bd7897b7f3af9f29`. 67/67 suite workflows pass, plus distribution/license checks, desktop WebKit touch, native Rapier comparison, aircraft lifecycle and natural dogfight capture. Seven golden flight trajectories pass. Physical MCON/iPhone hardware was not tested.

### Uninterrupted matches

- Run 1: 471.70 simulated seconds, Raven–Ember 177.38–0.00 tickets, 3 ownership changes, Raven/Ember 31/32 NPC slots traveled over 20 m, 279 reinforcements. Restart passed.
- Run 2: 476.15 simulated seconds, Raven–Ember 0.00–179.81 tickets, 7 ownership changes, Raven/Ember 31/32 NPC slots traveled over 20 m, 291 reinforcements. Restart passed.

Full timelines, squad/vehicle snapshots and equipment use are retained in the JSON evidence. No player intervention, ticket injection or health/damage bonuses were used.

### Seeded starting-side comparison

Four seeds × normal/swapped starts: candidate Raven/Ember wins 3/5; frozen baseline 4/4. This small sample exposes balance concerns rather than establishing a population win rate. Both versions use identical faction rules. Changing physics, AI or effects can change subsequent random consumption. Sparse Support/Engineer cooperation remains unfinished.

### Exclusive RTX performance

| Build / scene | p50 ms | p95 ms | p99 ms | Frames >20/>33/>50 ms | Active NPC range |
|---|---:|---:|---:|---:|---:|
| baseline / ground | 16.70 | 16.70 | 16.80 | 0/0/0 | 50–62 |
| baseline / fighter | 16.70 | 16.70 | 16.80 | 0/0/0 | 22–23 |
| candidate / ground | 16.70 | 16.80 | 16.80 | 0/0/0 | 51–63 |
| candidate / fighter | 16.70 | 16.70 | 16.80 | 0/0/0 | 21–23 |

Same headed Chromium, 1280×800 viewport, native RTX 4070 Ti, 544×340 internal resolution and audio enabled. Ground scene uses 90 s warmup plus 55 s sampling; fighter uses 10 s plus 55 s after an initial 1600 m altitude fixture, then unmodified flight. The test requires a live occupied jet throughout sampling. CPU timings are inclusive; draw submission is not GPU execution time. JS heap telemetry is not total graphics memory. Dedicated large destruction-load and physical mobile benchmarks remain unverified.

| Build / scene | Sim p95 ms | AI p95 ms | Rapier step p95 ms | Draw submission p95 ms | JS heap MiB |
|---|---:|---:|---:|---:|---:|
| baseline / ground | 2.50 | 1.70 | 0.60 | 1.00 | 155.05–180.05 |
| baseline / fighter | 1.00 | 0.50 | 0.50 | 0.50 | 157.32–186.55 |
| candidate / ground | 2.60 | 1.70 | 0.70 | 1.10 | 155.01–181.31 |
| candidate / fighter | 1.30 | 0.50 | 0.60 | 0.60 | 157.74–187.30 |

## Conquest diagnostic findings

The paired study used seeds101,202,303,404 with both starting-side
assignments on frozen38f7317 and final gameplay274fee0. Baseline Raven/Ember
wins were4/4; candidate wins were3/5. West/east starts were4/4 on the baseline
and5/3 on the candidate. This small sample does not establish a general faction
win rate. No faction health, weapon damage, ticket or spawn-rule bonus was
introduced to manufacture parity.

Across the eight candidate cases, 63 of63 NPC slots traveled over20 m in seven
cases; one Raven slot in seed303 normal traveled only2.17 m and never fired.
That is a remaining participation failure, not an inactive decorative actor
counted as successful. Recast reported zero failed path queries, but that does
not establish useful movement for every actor. There were13 captures versus21
on the baseline. Both factions captured in three of eight candidate cases,
versus six of eight baseline cases. The stalled-actor detector accumulated
441.57 soldier-seconds versus619.45 on the baseline, over different match
durations. These mixed results do not establish improved Conquest balance or
eliminate congestion.

Earlier component ablations on seed101 used intermediate gameplay8bcea43,
before the final suspension correction. With new dynamics and the baseline AI
file, Ember won both starts; with new cover logic and baseline physics, Ember
won normal and Raven won swapped. These test-page source substitutions are
retained as diagnostic evidence only; they do not characterize the final build.
Changed simulation changes random consumption and subsequent engagements.
Larger scenario/seed coverage and owner gameplay are needed before accepting
faction balance. The final close result in seed404 swapped (Ember0.77 tickets)
also illustrates sensitivity rather than reliable parity.

Assault/Recon equipment use is common; Support/Engineer use is still sparse.
The failed support-routing experiment was excluded. Existing vehicle crews
participate in both factions, but route congestion and shoreline escape remain
unfinished. The map was not redesigned to conceal these results.

## Evidence and reproducibility

Actual videos and JSON metadata live under
`dist/evidence/gameplay-quality/recordings/`; original before/after optics are
under `optics/`. Audio videos use the actual world and HUD canvases plus the
live game Web Audio mix. GIFs are sampled real video frames and are silent.
The close-combat clip includes the player's death against three active enemies;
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
