# Convoy rescue prototype

## Scope and player experience

One continuous third-person sortie through a forested mountain valley. Fly close to the canopy to keep terrain between the craft and the ridge radar. Climb through clouds to intercept two fighters, brake into hover, then deploy as a walker above the convoy and hit the ground hard. Cover friendly infantry and armor, clear the road, and relaunch or escort the convoy to extraction.

The flight model is arcade with weight. The jet wins at travel and pursuit, VTOL holds an air position and can reverse across the ground, and the walker provides a planted firing position and can secure the blocked convoy. The player starts on the ground with working weapons in all forms. Missiles, rotary guns and the centerline cannon use cooldowns.

## Controls and outcomes

Use 1 for jet, 2 for VTOL, and 3 for walker. The mouse steers and aims in every mode. In jet mode, A/D roll and W/S change throttle. In VTOL and walker mode, W/S move forward or back and A/D strafe. Space/C change VTOL altitude. Hold Shift for afterburners. The jet takes longer to turn as it accelerates and keeps its forward momentum while braking. Choosing walker from jet queues deployment until airspeed is safe for hover. Hard landings can damage the hull.

Left click or J fires rotary guns, right click launches a missile after the lock cue fills, pressing the mouse wheel fires the cannon, and R restarts. A target cue distinguishes enemy fighters, tanks, infantry, and the convoy. The radar exposure meter indicates detection.

Click the view to capture the mouse and press Escape to release it. With an unlocked cursor, move away from the screen center to steer and back to the center to hold your heading. The arrow keys also steer and aim.

Clear both enemy fighters and the road blockade, then touch down as a walker within 260 m of the convoy to get it moving. The blockade contains two tanks and four infantry. Fighters and tanks require two missile or cannon hits, and infantry take one rotary hit. Rotary and cannon fire follow the reticle. Missiles require sustained aim to acquire and take time to reach the target. The mission succeeds at extraction. Hull loss, convoy loss, or leaving the flight area fails the sortie. Early visual passes should prove scale and motion at the chase camera before further asset work.

## Runtime contracts

- `simulation.js` owns the 60 Hz simulation, terrain and road heights, transform phase, position in meters, motion in meters per second, radar, targets, weapons and mission outcomes. Forward at heading zero is negative Z. Y is up.
- `mech.js` poses the same visible parts in all modes from player state. `world.js` builds the environment against the terrain function.
- `main.js` connects the renderer, keyboard, camera, fixed-step loop, audio, HUD and one-shot events. HUD and effects read snapshots and events.
