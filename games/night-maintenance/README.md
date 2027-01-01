# Night Maintenance

The [walkable shift](round/README.md) runs at [round/](round/) on a static server. It uses two connected 3D landings, live threats, a real-time mirror and a saved shift. The standalone build and captures below document the original version.

## Original version

Open [the standalone build](dist/Night-Maintenance.html) in a WebGL 2 browser. It contains the game and its artwork in one file. The source folder can also be served directly.

[Gameplay screenshots](screenshots/index.html) · [Concept art](reference/index.html) · [Mirror monster studies](reference/mirror.md)

Nine work orders cover one night shift. Select any ticket at the desk. Each new job you close advances the clock from 22:00 toward 06:00. You can retry a call, change tools or return to the desk without losing the jobs you have closed. Reloading the page starts over.

To run the source as a static site, use `python -m http.server 8064 --directory games/night-maintenance` from the repository root. Open `http://localhost:8064` in a landscape browser. No network assets are required.

| Ticket | Work order |
| --- | --- |
| 406 | Stop the radiator leak while keeping the wardrobe shut. |
| 312 | Replace the bathroom tube and watch the mirror. |
| B1 | Track the ceiling leak from pail to pail and close the main. |
| L1 | Test the lift when a second passenger appears. |
| C4 | Check the security feeds during a two-stop patrol. |
| 409 | Verify a lockout request against the tenant register. |
| 512 | Trace a knock in the hot and cold supply pipes. |
| 617 | Refresh the ward in an extractor fan. |
| LB | Clear the cabinet and replace the lights in Laundry B. |

## Controls

Drag the scene to look. The left stick moves within reach of your current work position. Tap a marker to choose an action. Hold markers marked “Hold” until the bar fills. The hand activates the marker with a filled dot. Open the bag to pause and read the service history. Pack up to four items at the bench for 406 and 617. The other tickets have ready-packed bags. On desktop use the mouse, WASD, E to work, R to turn around in the bathroom and Tab for the bag. Escape pauses.

## Implementation boundary

- `shift.js` owns the shift, tool bench, radiator and mirror. `rounds.js` holds the ticket list, service records and seven other encounters. State advances at 60 ticks per second. A tick accepts movement, look deltas, action presses, release and a turn command. It yields a read-only snapshot and drains one-shot sound cues.
- `room.js` owns the Three.js camera and scenery. Work positions use 1672 by 941 design coordinates, x right and y down. The bathroom uses those units on the wall at z = -836 with positive yaw to the right. Targets on the rear wall face the opposite way.
- `game.js` owns pointer and key input, screen projection for controls, the fixed clock and restart. `sound.js` synthesizes the apartment soundscape locally.

## Art and scope

ImageGen supplied the pre-rendered scenery, character studies and tool atlas. See the [art for the seven additional calls](art/rounds.md). The camera, door, reflection, roller blind, tools, restraints and other props are rendered or switched in the browser. Character poses are authored stills. The bathroom allows a full turn. Other scenes use local movement at fixed work positions with travel via markers. The CCTV feeds use staged views, with the C4 follower responding to gaze and patrol state. The clock marks completed work. Individual encounters have their own timing.

The standalone build embeds the modules and WebP copies of the artwork. Source changes require a fresh export.

Three.js r170 is included under its [MIT license](vendor/LICENSE).
