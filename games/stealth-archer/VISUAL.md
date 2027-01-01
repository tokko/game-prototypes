# Blackwater Mill

A flour mill at high tide. In the first seconds a lantern crosses the gap between two wet paddles. Keep that moving light the brightest thing in the yard.

## Compose the encounter

- **South loft.** A dark beam and flour-dusted sill frame the bridge 28 m away. Place the wheel hub right of centre. Its outer boards sweep across the courier, silhouetted against pale mist. At the screened stop, flanking walls hide the courier from patrols. Keep head and chest visible through the gap from both standing and crouched positions.
- **Exposed lip.** Stepping left clears the rim. Lose the overhead beam and let patrol light rake the boards.
- **West and east.** Warm step edges lead to a midway landing overlooking the spillway patrol. Frame a second shot between posts, with cover a step back. A broken salt line follows the shaded eastern path under the eaves.
- **Beyond the bridge.** Hang the bell in an old grain scale frame against a sliver of sky, pull rope visible from the yard. The open spillway cuts a pale wedge into black rock.

Use the shared layout and wheel poses in [ARCHITECTURE.md](ARCHITECTURE.md). Keep decoration within solid surfaces. Shots through daylight must clear wood. Show shade where the stealth rules grant it.

### High perches

- From the bank, look for a salt-worn timber edge against dark rafters. Recess iron straps at the ends. Repeat this detail on the loft ledges, stair canopy and inward eaves of both pitched mills. Match shingles to the walkable slopes. Keep the tops moonlit and the paths underneath in shade.
- Frame a shot down the west bank from the stair roof and across the courier bridge from the east canopy. Keep the lip clear even when crouched. On the mill roofs, use the chimney and ridge to break sight. Show worn trim above a clear landing where the player can step off without spending a cinder.
- On a phone, open Cinders, step clear of the overhang and aim at its rim. If the lip hides a valid landing, show an ivory upward chevron over a short line just above the edge. Outline it in ink, about 16 screen pixels across. Anchor it to the resolved landing and respect intervening walls. Use the usual crescent and diamond when the landing is visible. Clear both cues on invalid aim.

## Light and surface

Broad painterly facets, bevels catching moonlight. One cool shadow key from beyond the bridge separates shoulders, timber and spray. Pool amber light near lanterns. Preserve enough sky bounce to read faces and footing. Starting surface colours for ACES and sRGB follow.

| Surface | Colour | Detail at play distance |
| --- | --- | --- |
| Tarred oak | `#49382F` | Split ends, broad grain, dark wet feet |
| Shell limestone | `#999A8C` | Salt crust, flood mark crossing a bricked door |
| Verdigris / iron | `#47756D` / `#303A42` | Rubbed bronze lips, iron dogs pinning cracked beams |
| Tidal water | `#102C35` | Broken sky streaks and a narrow lantern reflection |

Mist drifts behind the far bank. Each emerging paddle sheds a few bright drops. Keep the aiming lane transparent.

## People and contact

Reuse one guard rig. Give the courier an ochre oilskin cape over a dark sash, a palm-sized brass seal at the belt and a swinging lantern clear of the hip. Sentries wear blue-grey coats and peaked iron helmets. Signal suspicion with a head turn, then a shoulder turn. A runner leans toward the bell. Keep the seal visible at arm's length on a standing or fallen courier.

The Blender bow and gloves carry the close-up. Pale sapwood follows a dark yew belly into horn tips. Oxblood gloves close around a cord grip. Carry worn brass fittings and slate sleeves through the hand crossbow and knife.

- Start with vertical fields of view of 65° in the world, 46° aiming, 55° for hands and 54° in replay. Preserve the central target lane on wide and narrow windows.
- At full draw, cant the upper limb 10° left. In hand-camera metres try shelf `(.011,-.026,-.747)` and pinch `(.056,-.066,-.125)`. Seat the shaft on the shelf, tip just below aim. Fingers hold the serving, both limbs flex, then the string snaps back and vibrates.
- Show the lever turning under the hand, bolt seating and stock kicking back. Give a knife strike a short lunge, contact and withdrawal.
- In slow motion ride beside the actual shaft through the spray. Preserve flight direction. Show impact, knees buckling and the embedded shaft following the struck part. Keep clear of boards and return to the original sightline.

### Arrow and bolt impacts

Show the outcome in the guard's silhouette. Keep the shaft attached through every pose. Use brief hit ticks only on a confirmed guard strike. Keep damage numbers and shot labels off the screen.

- **Wound.** Flinch at contact, regain balance and keep moving with a dropped arm, guarded side or uneven step.
- **Lung.** Fold toward the struck side, stagger and sink as breathing fails. Both lungs shorten the struggle. Follow the simulation's collapse time.
- **Head, neck or heart.** Lose support immediately. Let the body fall with its existing momentum.

## Quiet HUD

Ivory Segoe UI with a dark hairline shadow, Georgia for the title. One short objective at upper left changes from taking the seal to reaching the spillway. Keep ammo and both cinders together in a corner. Show a verb in reach, a faint crescent at valid blink landings and only a skip hint in replay.

The exposure icon changes shape between “In light” and “In shade” even if nobody is watching. Reserve the amber sight arc for growing suspicion. Pair a camera-relative arrow with one short cause or action beside the upper edge, clear of the sight and phone controls. Up points ahead, down behind. Use the same guard for bearing and cause.

- Distinguish a watching eye from sound ripples and a discovered body. A guard turns toward the stimulus. Only track the player's movements while visible.
- On pursuit show “Break sight”. After contact breaks, soften the warning to “Searching” while the guard checks the last known position. Clear it when the search ends.
- Prioritise a bell runner with a bell, bearing and “Stop runner”. Show pull progress at the rope. Only a completed pull earns “Bell rung”. The player can still hide and escape.

Check at 1280 × 720 in play. Can you pick out the courier, see an opening between boards and find both flanks without labels? At full draw, can you see fingers, string and target together? After the shot, can you tell who saw it and where to go?

## Phone controls

Fit the visible viewport at 667 × 320 with browser bars present. Inset controls 8 px inside the safe area. Use 44 px minimum touch targets, 6 px gaps, ivory glyphs on translucent ink and fine brass rims. Pressing brightens the rim and fills the centre. Leave a second ring on active toggles.

- **Left thumb.** Move with the 96 px stick, push to its rim to sprint and tap Crouch beside it.
- **Right thumb.** Drag open space to look. Tap Aim to toggle focus. Hold Draw, drag to refine aim and lift to fire. An amber ring shows draw progress. While drawing, Cancel appears diagonally above and left of Draw in the right-hand controls. Tap Cancel or slide onto it and lift to lower the bow without firing. This leaves stick input and the Aim setting unchanged. The same 64 px button shows Fire for the crossbow, then Reload when empty. Fill its rim during loading.
- **Gear and ammo.** Offer Bow and Crossbow. Start with 18 arrows and 9 bolts including the loaded bolt. Briefly brighten the count when nearby ammunition returns automatically.
- **Close actions.** With either weapon ready, show a knife glyph and Takedown when a rear strike is possible. Keep the seal action separate so the player can steal without striking. Keep both reachable while Cinders is open.
- **Cinders.** Light the rim while open. Keep Hush (1), Blink (1) and Flash (2) available through movement, looking, aiming and casts, including failed attempts. Tap Cinders again to close. Mark Blink's nearest reachable landing with a pale ground crescent and small hollow diamond. Show the exact destination as aim shifts. Hide the marker when no landing is available.

Keep the centre third clear around the sight and shaft. Use a single objective line, an eye for shade and Pause in the top corner. Show touch hints on start and pause, only Skip in replay. In portrait stack secondary actions up the edges. On rotation, pause or system interruption, clear held gestures without firing.
