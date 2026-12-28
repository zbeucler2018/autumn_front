# Combined-arms release roadmap

Integration owner: primary developer. Approved flight/renderer/infantry assets are regression boundaries.

- [x] Baseline: recoverable original bundle, full-history publication scan, license audit, sanitized commit sequence, verified startup, public main push.
- [ ] A: replacement tank, coherent weapon transforms, terrain contact, collision, gunner view, destruction.
- [x] B: independent attachments, functional ADS and magnification, persistent controller-friendly loadouts.
- [ ] C: Yuka/Dive evaluation, bounded perception and memory, squads, autonomous Conquest validation.
- [x] D: complete enterable building archetypes, shared collision/geometry, doors and interior routes.
- [x] E: classes, deployment safety, squad orders and integrated match lifecycle.
- [ ] F: actual rendered evidence, flight/input regressions, 64-combatant frame-time measurements, private deployment, public stable release.

Release naming: local v0.2.0 already identifies the prior infantry release. Preserve it; next release v0.3.0. No existing tag will be moved.

Each milestone is integrated and tested before its commit/push. Shared files have one owner; agents provide explicit hooks. Physical MCON/iPhone validation depends on access to those devices and is not implied by browser emulation.

Integration checkpoint: tank replacement/transform checks, optics/classes, building collision/routes, controller/touch deployment and two complete autonomous matches pass. Remaining ground-vehicle work: reuse contact fitting for the jeep. Production squad-to-upper-floor traversal is under an additional integration check. Final exclusive GPU measurements and release publication remain pending.
