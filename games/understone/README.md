# Understone

A first-person expedition through a branching fictional limestone cave. Explore side passages, sketch connections, and choose between dry crawls and submerged shortcuts on the way to the Sunwell.

## Play

From the repository root, run `python -m http.server 8731 --directory games/understone` and open [Understone](http://localhost:8731/). A phone on the same Wi-Fi can use the computer's LAN IP and port 8731. The browser needs WebGL 2 and internet access to load the pinned Three.js module.

| Desktop | Touch |
| --- | --- |
| WASD to move | Left thumbstick to move |
| Mouse to look, or drag if the pointer is unlocked | Drag the cave view to look |
| E for the displayed action | Tap the displayed action |
| M to open the field map | Tap Map |
| L for the headlamp | Tap the headlamp button |

Use the action at a junction to turn into a side passage, or keep walking straight. Turn around to backtrack through a passage. The notebook starts blank. Use Pencil for dry passages, Flooded for dashed water routes, and Survey notes for landmarks. It pauses the expedition and saves drawings and notes in the current browser.

Forward and back control progress on the rope and ladder. At either flooded shortcut, tap Dive or swim forward while looking down. Look up or down as you move underwater. Follow the line and surface to recover air. Running out of air returns you to the pool entrance for that passage when you select Retry.

## Polished visual targets

[View the ten-image ImageGen reference set and prompts](reference/README.md).

## Original prototype captures

[View the contact sheet](screenshots/contact-sheet.jpg). The ten frames were rendered in the browser with the viewport and player pose selected for each beat.

| Frame | Traversal beat |
| --- | --- |
| [01](screenshots/01-the-mouth.jpg) | The headlamp picks out the way into the cave |
| [02](screenshots/02-the-fold.jpg) | Crouching through a passage with a low ceiling |
| [03](screenshots/03-clip-in.jpg) | Clipping to a fixed rope at the drop |
| [04](screenshots/04-rappel.jpg) | Looking down during a controlled descent |
| [05](screenshots/05-living-vault.jpg) | The cave opens into a chamber of luminous colonies |
| [06](screenshots/06-packed-ladder.jpg) | The folded ladder at the bottom of the shelf |
| [07](screenshots/07-climbing.jpg) | Climbing the deployed ladder |
| [08](screenshots/08-pool-edge.jpg) | Approaching the flooded passage |
| [09](screenshots/09-the-sump.jpg) | Following the guide line underwater with limited air |
| [10](screenshots/10-sunwell.jpg) | Daylight through the roof after surfacing |

## Visual references

- Guerrilla stages the approach to points of interest using occlusion, parallax, and deliberate openings in foreground scenery. The Fold and the drop obscure the Living Vault until the player reaches the chamber, where formations frame the next opening. [Guerrilla's GDC talk on environmental puzzles, slide 24](https://media.gdcvault.com/gdc2024/Slides/GDC%2Bslide%2Bpresentations/Wewerinke_Daniel_CreatingEnvironmentalPuzzles.pdf#page=25)
- Naughty Dog used overhead openings to let natural light into the cave descent in *Uncharted 4*. Understone's Sunwell has an opening in the cave mesh, warm shaft geometry, and a light pool at the foot of the shaft. [Matt Morgan's cave lighting breakdown](https://mattmorgan.artstation.com/projects/9eXEER)
- Epic's *Lumen in the Land of Nanite* demonstrates the role of indirect lighting in a cave. Understone approximates the effect with authored color falloff and distance haze, plus procedural rock shading and a moving headlamp. Batched rocks, gear, and points keep these effects within the prototype's draw-call budget, and the touch layout caps render resolution. [Epic's demo notes](https://www.unrealengine.com/blog/a-first-look-at-unreal-engine-5)
