# Skyship Duel

A real-time Three.js prototype about maneuvering an armed airship into a broadside. Follow the river through the low canyon or climb toward the mountain shoulder to pick up its rougher, rising wind.

From the repository root, run `python -m http.server 8137 --directory games/skyship-duel` and open [the quarterdeck](http://localhost:8137/). Use a desktop browser with WebGL 2 and internet access for the pinned Three.js import.

- Set the engine telegraph, then order a heading on the compass and a height on the altimeter. The ship carries momentum while it turns, climbs, or reverses. The white markers show where you are and the turquoise markers show your orders.
- Read the current wind and the wind at the ordered altitude before committing to a pass. The gold line shows where the guns point and the cone shows their likely dispersion. Bring the line across the rival, match their height and close the distance for a cleaner shot. **FIRE** or **Space** fires whenever the battery is loaded. **Auto** chooses the side facing a visible rival. Select **Port** or **Stbd** to choose it yourself.
- Order **Scout** for a gyrocopter, **Attack** or **Defend** for biplanes, and **Recall** to bring the flight back.

Hold **A/D** to turn, or use **Left/Right** for a 90° port or starboard order. **W/S** order a climb or descent and **1–5** select engine speed. **Q/X/E/R** command Scout, Attack, Defend, and Recall.

The wind card shows where the air is blowing and previews two heights you can order directly. The world arrows show wind at your current level. The amber **TRACK** marker shows the direction the ship is actually moving. Try **Drift** to let the wind carry you while you turn the bow. The guns show **RELOADING** until a double bell signals that they are loaded. **FIRE** lights up when a loaded battery has a shot.

The hull cards identify the latest damage and the condition of the port and starboard anti-aircraft guns. Deck guns automatically engage aircraft on their side. Strafing and broadsides can knock out those mounts. A ship that loses lift falls and strikes the terrain before the result appears. A heavily damaged gun deck can cook off during the fall.

Drag the scene to orbit the ship, right-drag or Shift-drag to pan, and scroll to zoom. Double-click the scene or press **F** to return to the automatic combat view.

[Visual specification](VISUAL-SPEC.md) · [Runtime contracts](CONTRACTS.md)
