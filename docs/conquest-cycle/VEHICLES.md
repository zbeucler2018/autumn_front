# Conquest cycle vehicle quality

The ground AI roster uses the shared dynamic jeep and tank chassis for both
factions. Boat AI remains disabled for both sides because its patrol path still
uses the older water movement branch; boats remain available for player control
and takeover. This removes the previous faction-side allocation difference,
where one faction received a boat and jeep while the other received only a
tank.

The vehicle controller keeps Rapier as the movement authority. AI route travel
uses the road graph and ordinary wheel or track forces. When a dynamic chassis
fails to make progress, the controller records the obstacle kind when a local
elevated sweep identifies one, reverses briefly, alternates its escape side, and
lets the normal route request run again. The probe is staggered per vehicle and
requires persistent contact before recovery; shoreline avoidance still uses the
existing terrain-height guard. No position relocation or hidden route state is
used.

The initial full simulation showed both tracked ground crews reaching the
central objective within 60 simulated seconds. The jeep then held near the
objective as intended; the tank slowed during an approach and recovered. The
new browser check records actual player jeep/tank travel, symmetric AI vehicle
occupancy, boat exclusion, 30 seconds of natural ground movement, and recovery
against a real map rock collider placed on terrain. A separate shoreline fixture
activates the water-height guard before a jeep reaches lake depth. It writes
`artifacts/conquest-cycle/vehicles.json` and a headed Chromium WebM under the
same directory. The existing overnight jeep comparison remains the before
reference; this cycle capture is the after evidence.

Validation:

```text
node tests/dynamics-contract.mjs
AF_URL=http://127.0.0.1:8793 PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0 node tests/conquest-cycle-vehicles.mjs
```

These are controlled functional checks. They do not establish long-session
performance, faction balance, or unrestricted off-road stability.
