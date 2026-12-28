# Equipment review 14

Source: `overnight/2026-12-28` at `d82c48d`.

The review reproduced three equipment regressions in the native harness:

- `botUse` rejected deployment while the match continued simulating, so observer battles lost NPC class support. It also accepted a missing mode. It now accepts only the two active modes, play and deployment; menu, pause, ended and missing states are rejected.
- Medical pulses added player score for any healed non-owner, including NPC-owned stations healing NPCs. Score now credits only ally healing from a player-owned station, once per eligible pulse; self healing and opposing teams remain excluded.
- Bot spawn equipment was selected by a two-weapon rotation in game integration, while authored classes define assault/engineer/recon as rifle and support as LMG. `AFEquipment.loadoutFor(entity, G)` is now the authoritative class/primary resolver for both teams and respawns; the player path still follows the selected loadout.
- The review also covers mode switching during a live station, equivalent play/deployment pulses, hostile NPC stations, self-only healing, and repeated sub-second updates. A pulse is one-second gated, so repeated updates cannot duplicate its score credit.

Validation:

```text
node tests/equipment-review.mjs
```

Browser and GPU validation were intentionally deferred to the coordinated integration pass. Existing models, optics, flight, and rendering paths were not changed.
