# Owner playtest: Conquest integration

Main is the stable, personally approved game. This cycle is development work on PR14; passing tests is not permission to merge. The stable service remains on8787, development on8788. Use the same private tailnet host. The current field report is `/field-report.html` on development.

## Try these in order

1. Start Solo sandbox as infantry. Sprint, stop, aim, crouch and reload with your MCON. Compare quarter-stick and full-stick walking; push against a wall, release the stick, and step sideways. Aim through each optic. Die/respawn and enter/exit a vehicle: the first-person weapon should not retain a previous sprint pose.
2. Start the infantry course. Open the door, enter, use stairs and fire from cover. In Engineer, breach the marked destructible wall and jump through the rubble. Tell us where collision feels sticky or the sight picture is obscured.
3. Drive the jeep and tank in the ground vehicle course. Test braking, reverse, slope contact and collision. Rotate/fire the turret while moving, then switch to the gunner sight. This cycle preserves the existing dynamic suspension; it does not claim a new suspension tuning pass.
4. Observe a32-versus32 battle for several minutes. Watch both factions' objective progress and ground crews. Then deploy at a safe friendly location and play a complete match on foot or in armor. Note unfair recognition, stuck squads, repetitive cover behavior and crew congestion.
5. Fly a fighter and dogfight. Its approved model, rendering and flight equations are unchanged. Any subjective regression is grounds to reject the integration.

Use the pause menu for controls, training courses, audio and deployment. Existing keyboard/mouse and touchscreen alternatives remain. Browser tests emulate controller/touch input; Zack's physical MCON and iPhone remain essential acceptance checks.

## Useful feedback

Include mode, class, optic, vehicle, location, approximate match time, input device and whether it also happens in the stable game. Prioritize whether infantry/armor combat makes you want to finish a match; technical correctness alone does not settle feel.
