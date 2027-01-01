# Ocean Farming visual targets

The player should want to stay on this beach after dinner. Make the water clear enough to invite a dive, let the bottom fall away for one unnerving glimpse, then bring the same headland back into view from camp.

These are visual targets for the [opening and first aquaculture slice](prototype-spec.md). The [original concept sheet](reference/contact-sheet.jpg) guides the coast and reef. Weapons and Understone caves belong to later slices.

## Frames to capture from play

| Moment | Composition and material cues |
| --- | --- |
| Beach spawn | From standing eye height, lead from pale, grainy sand across a darker wet crescent into turquoise shallows. Cluster weathered rocks and foliage down one side. Leave a clear swimming lane and a gap between hazy ridges for the setting sun. |
| First dive | Borrow the coral and silver school from [06, left window](reference/06-automated-processing-in-the-reef-base.png) and the diagonal drop from [07](reference/07-spotting-a-swordfish-for-the-commission.png). Frame one edge with broad olive kelp, branching pink fans and low rock shelves. Fish cross the sunlit gap below a rippling ceiling. Leave a third of the frame open to deep blue. |
| Passing whale | High in the sunlit water, a calm whale glides past the reef. Let soft bands of light travel over its rounded back as its broad flukes rise and fall. |
| Predator beyond the reef | Deeper offshore, a separate leviathan passes broadside behind the silver school. Use [09](reference/09-swimming-through-a-tight-fissure-beside-a-leviathan.png) for mass alone. Trace its long, dark ridge with faint light and silhouette the jutting jaw against open blue. Aim for a third of the landscape frame width or more. Leave clear water between both outlines. No chase, attack or combat marker. |
| Shore cast | Follow [02](reference/02-rod-fishing-at-sunset.png) from land. A cork grip and metal reel enter low right. The curved rod leads to a contrasting float near centre, clear of the glare. A dip and expanding rings signal the bite. Reserve the lowest sun for dinner. |
| Camp close-ups | Use [04](reference/04-dressing-the-catch-with-salt-and-ice-on-hand.png) for scale and surface finish. Show the catch changing from wet silver skin to exposed flesh, then browning over live coals. Keep the fire's amber light close to the food and stones. |
| Solar still | Provisional starter supplies include clear plastic. Show sunlight catching the sloped sheet over a seawater tray, droplets gathering at the low point and a separate cup filling beneath it. Show the cup empty after collection. |
| Sunset meal | Let the food sit low, with the sun just above the gap and a broken gold path down the water. Retain blue in the bay and detail in the shaded headland. Keep the view open through the last bite and completion message. |
| Wild kelp | Use [14](reference/14-wild-kelp-bed-at-the-reef.png) for the amber stipes, rooted holdfasts and narrow ribbons bending together in the current. Leave the drop-off clear beside the harvest stand. |
| Shallow planting bed | Use [15](reference/15-underwater-kelp-planting-bed.png) for the low timber frame, stone ballast, blue corner lashings and tan seed ropes. Keep water and sand visible between seedlings and distinguish mature growth by its taller ribbons. |
| Shore drying rack | Use [16](reference/16-shore-kelp-drying-rack.png) for the lashed A-frame, open hanging loops and woven shelf. Fresh hanging kelp is darker and glossier. Cured kelp is smaller, curled and matte. |

## Lighting on mobile

- **Unify daylight.** [Sucker Punch's Ghost of Tsushima talk](https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html) links sky, indirect light and atmosphere. Drive the disc, directional light and water glints from one sun direction. Blend cool hemisphere fill and distant haze with the sky through sunset. Ground rocks and props with soft contact shadows.
- **Keep colour consistent.** Apply [Frostbite's linear lighting guidance](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/course-notes-moving-frostbite-to-pbr-v2.pdf#page=21) across Three.js materials and custom shaders. Tone map once, then convert to sRGB. Hold exposure steady while turning past the sun or fire.
- **Show water depth.** Adapt [Eidos-Montréal's HITMAN water techniques](https://media.gdcvault.com/gdc2017/Presentations/Longchamps_Nicolas_ShoreToHorizon_NOTES.pdf#page=57). Use two gentle ripple scales, stronger sky reflection at grazing angles and a warped caustic pattern anchored to shallow surfaces. Fade it with depth. Reuse the shoreline contour for wet sand and sparse foam.
- **Control visibility.** [Giant Squid's ABZÛ art direction](https://blog.playstation.com/2016/08/02/abzu-delves-into-the-ocean-depths-on-ps4-today/) uses viewing distance to change mood. Lose warm colours and fine detail offshore first. Tune haze from the reef until the distant back still separates from the blue.

## Review in order

1. Capture the frames with normal touch controls on both Pixel 9 Pro Fold layouts. Label emulated captures. At phone size, check for zero overlap of prompts or thumb zones with the float, catch, cup and sun during their actions.
2. At thumbnail size, distinguish the whale from the predator by silhouette alone. Check that the reef, offshore pass and meal each retain three distinct depth layers.
3. Watch a slow pan and a surface crossing. Check for flickering highlights, a visible water edge, abrupt exposure changes and drifting shadows. Record device performance separately from screenshot review.

## Wildlife pass

Keep the middle of the reef open for the whale and the two separate predators. Concentrate silver bait balls and hunting fish in the crossing, turtles and feeding shoals over the banks, small invertebrates along the sand and rock edges, and nesting birds and land animals above the tide. Check silhouettes in motion at beach, skiff, swimmer and seabed height.

`reef.js` owns the wildlife update. `wildlife.js` exports `createWildlife`, which reads the existing player position, elapsed time, boat and farm layout. `wildlife-models.js` supplies the oriented meshes, facing +X with +Y up, in metres. Use the existing terrain and water lighting. These animals are ambient and have no save data, collision, drops or new survey requirements.
