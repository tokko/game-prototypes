# Psychic-Time Breachers

The mission runs from the opening breach through the hall, relay room, loading room, and vault. The breach or first shot alerts defenders. They move behind cover, wait until a breacher enters their area, and step out to attack when they have a clear sightline. Point can see the flanker when it emerges from the lit right alcove. Second can use remembered silhouettes to save Point, and Point can return to ground the first trip anchor. Third carries a single psychic pulse. Fourth and Fifth are fresh reserves who arrive on distinct later losses. Groundable anchors have a dim indicator until armed, and their interaction prompt appears on close inspection or with foresight.

The full squad is present. Operators behind the player follow in order and call out visible defenders. Earlier operators replay as echoes. An echo that survives its canonical death takes over under AI and can cover forward within the player's current room. This never ends the attempt. If the player falls, rollback selects the rearmost saved echo, clears that slot and later canon, and retains earlier deaths and learned threats. Without a saved echo, the next operator takes over. A clear with the whole squad alive completes the mission in that run.

Each echo replays input at the original 60 Hz simulation tick. Movement, shots, and interactions use current world state. A blocked move or action falls through without rescheduling, and an echo holds position at the end of its tape. The run clock starts with the first move or action, so the player can survey the entrance first. Shots and psychic pulses penetrate doors, walls and props. The same geometry blocks movement and ordinary sight.

The prototype uses a stylized single-building greybox with an adult armored thrower and fictional hazards. A single head hit kills and a single torso hit incapacitates. The current operator going down ends the attempt immediately. The collapse and rewind effects run after the outcome on presentation time.

- `simulation.js` owns collision, timelines, attempt outcomes and roster eligibility. Coordinates are in meters, north is −Z, and positive yaw turns right. `step` accepts movement axes, look deltas in radians and fire, use and pulse edges. It returns copied actor, threat and roster state plus events for the current tick.
- `world.js` draws snapshots and plays event effects. Door motion, traces and collapse continue on presentation time when the simulation freezes.
- `main.js` maps desktop input, runs the fixed-step clock and handles the rewind menu. Rewinds reuse the scene and clear transient effects.

Acceptance is that preserving an earlier death leaves its operator locked, preventing a later death clears that operator and all later records, and the next run preserves knowledge and replays the remaining earlier canon.
