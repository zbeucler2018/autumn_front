# PR14 reinforcement authorization and class loadouts

The reported one-ticket/two-dead-actors reproduction failed before the change: both actors became alive. `spawnSoldier` now charges the unique death token before changing actor fields, equipment or collider state. A refused request returns false without side effects. AI checks availability before requesting; player deployment handles refusal instead of entering play with an unauthorized actor. A fractional ticket cannot fund a whole reinforcement. Initial actors, sandbox and non-charging spectator returns retain their existing exceptions. Ended rounds cannot authorize reinforcements.

`AFEquipment.loadoutFor` resolves class and primary from the same class definition; the production spawn path uses it for both factions, including respawns. Player-selected primary remains unchanged.

`tests/respawn-authorization.mjs` loads the actual production spawn function and equipment/economy modules. It checks player-first and bot-first requests with one ticket, zero/fractional tickets, unchanged actor/collider state after refusal, replayed death tokens, initial/sandbox/spectator exceptions and ended rounds. It also checks all four class/primary pairs on both factions through initial deployment and respawn, plus a retained player selection. The original assertion failed against d82c48d before modification.

Independent review also found the frame at the match time limit could authorize an AI respawn before objective processing ended the round. Authorization now rejects elapsed duration and either depleted faction even before `mode` changes. Fractional reserves below one cannot buy a reinforcement; existing live soldiers can still contest territory until tickets reach zero or the normal timer expires.
