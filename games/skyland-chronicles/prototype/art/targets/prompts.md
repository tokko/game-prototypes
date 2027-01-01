# The Skyland Chronicles | Game targets

These are generated visual targets for third-person gameplay. They have not been captured from a running game. The built-in image_gen tool used a separate reference-guided generation for each scene.

Use the matching file in this folder for visual comparison. The counterpart in `../north-star/` records the original art direction. Match framing, relative scale, silhouettes, lighting and legible action before incidental surface detail. The labels below describe what to look for within each image.

## Prompts

For each frame, join the shared prompt, the style instruction (02 through 10 only), and the scene prompt in that order, separated by a newline. Input paths below are relative to this directory.

### Shared prompt

Style transfer and simplification. Rebuild the scene in IMAGE 1 as a deliberately economical, beautiful real-time THREE.JS WebGL fantasy game for an indie team. It must look unmistakably like an actual screenshot of a FINISHED STYLIZED LOW-POLY 3D GAME. Completely rerender every surface from scratch in this very different visual medium. Use the original only as a layout sketch. Preserve its landscape 16:9 camera, distribution of light and dark, story, dominant silhouettes, scale, indigo/violet crystal world, warm amber globes and sense of wonder. 
Art direction: bold graphic shapes, designed low-poly geometry, sculpted silhouettes, faceted bevels, flat shaded planes catching directional light, limited paletted gradients, a few broad hand-painted color bands. Matte opaque indigo stone-crystal with lighter violet facets and just one crisp highlight along an edge. Occasional broad gold trim. Simple untextured color-blocked cloth. Clear shadow shapes, contact shadows, depth from colored distance fog, one key light, restrained emissive accents. Design for ordinary geometry, sky planes and inexpensive light effects. Reduce the amount of surface detail by at least 85 percent. Use modular shapes with intentional repetition. No ornate filigree, no etched detailing, no material noise, no shimmering marble, no cinematic reflections, no complex raytracing, no painterly textures. No flat vector illustration, outlines, poster, concept painting, photorealism, wireframes, voxel blocks, placeholder primitives, chibi proportions, modern city, text, UI, logos, borders or comparison panels. Output ONE edge-to-edge widescreen game frame.
Keep believable human proportions with strong readable poses. Adult Kyra is a stylish game avatar with thick purple hair sculpted in large clumps, one segmented magenta-violet braid to shoulder blades, two simple navy shoulder plates, indigo fitted bodice, plum split knee coat with bright raspberry lining, belt, dark trousers, gauntlets and high boots unless explicitly disguised. Simplify her to large smooth sections, chunky readable accessories and tiny warm gold accents. Never simulate hair strands or leather grain.

### Style instruction for 02 through 10

IMAGE 2 shows the desired SIMPLIFIED GAME STYLE and character model, use only its style. Keep the scene and viewpoint of image 1. Do not copy the setting from image 2.

## 01 · Skyway breakout

A blue rail sweeps from the observation window under the monolith. The tram, tunnel and satellite should read in one glance.

Output `01-skyway-breakout.png`

Inputs in order `../north-star/01-skyway-breakout.png`

Scene 01. From inside the front of a moving tram, Kyra is on the left looking out, hand on sill. Match the first image closely in position of avatar, horizon and tunnel. Window frame is a single low polygon beveled arch, one amber lamp, no other ornament. Keep the gravity-defying sweep of twin blue-white rails across open sky into a right-hand tunnel with a handsome 3-car faceted indigo tram, a simple lit amber band of windows on each car. No supports, just two clear curved bands of light. Faceted violet underside of overhanging city at top right with two simple stacked arcades and a few rectangles of warm window light. A detached inverted crystal satellite with a cluster of just 12 little block buildings, a few spires in silhouette, hangs over a faraway teal ocean. Deep blue to apricot sky gradient. Deliberately model clouds as a few layers of angular low-poly peach-tinted banks, ocean as a simple aqua plane with a handful of flat slivers of light. Exhilarating scale through negative space. Absolutely no real cloud photography. The contrast with the ornate input should be dramatic and obvious.

## 02 · The Great Geyser

Follow the power from the ocean to the underside. The low rim, central skyline and smaller satellites establish the scale.

Output `02-satellite-overlook.png`

Inputs in order `../north-star/02-satellite-overlook.png`, `01-skyway-breakout.png`

Scene 02: distant satellite promenade, building the same full **METROPOLIS** as the first image using the simple mesh vocabulary of the second image. Crucial: this is a single massive city of MILLIONS, so the scale of its architecture must be tiny relative to the vast crystalline island. Preserve the island silhouette, reduce the scale of its individual houses and windows at least 8 times. A packed dense stepped skyline of hundreds of very small instanced low-poly extruded blue-violet buildings, with shadowed gaps, amber pin windows, a dramatically taller central bouquet of slender occupied angular spires peaking toward the very top. NO giant bare quartz spikes, no village. A THICK, deep inhabited conical underside: large clean angular violet crystal cliff planes, interspersed with five or six stacked receding tiers of very narrow populated arcades inset in its sides, with rows of tiny simple glowing yellow rectangles for windows. The scale difference between the foreground and distant buildings is VITAL. Deep transparent blue crescent of the Great Barrier at the limit of the city. Dramatically miniature tram running out on a single curving double ribbon of light. Two or three smaller floating satellites. The hero element is a thick cyan-white brilliant column of upward energy rising from a broad ring of angular white splash wedges on a calm flat sea to hit the city's dark point; a clean luminous mass with pale cyan filaments whipping around it and dissolving upward into the underside, not a regular helix. Separate the city from sea by a clear gap of atmosphere. Distant layered polygonal peach clouds. Preserve first reference's wide composition with Kyra full body walking across the foreground at left, beside two affluent people on their airy promenade with a golden-edged balustrade of chunky violet crystal posts, one small arrangement of distinctly angular carved amethyst flowers, single lantern and flat deck in partial shadow. Replace any trees with an angular canopy of purple crystal. The horizon should feel far far below, with the most beautiful sense of scale, airy distance, early sunset sidelight. A highly economical scene of many REPEATED forms, clean faceted low-poly stylized 3D assets, no ornate details.

## 03 · Chute interchange

Look for a clear approach to both shafts. Left brakes a fall in cyan rings. Right launches upward in amber. The stairs share the landing.

Output `03-chute-interchange.png`

Inputs in order `../north-star/03-chute-interchange.png`, `01-skyway-breakout.png`

Scene 03. Paired chutes at an underground Skyway stop. Use the exact simple avatar from image 2 walking toward image 1's central pair. Strong geometric functional layout for 3D navigation. No central hole or chasm in foreground: clean continuous broad walkable violet floor between Kyra’s feet and the two side-by-side round indigo well mouths. Keep exactly two open vertical shafts through floor and ceiling, aligned luminous trims at both ceiling openings. A turquoise DOWN arrow on the left collar only, an amber UP arrow on the right collar only. One male traveler with fluttering coat braking low above the LEFT opening with two clear cyan horizontal ring effects. One female traveler rising much higher over the RIGHT opening on three simple amber streaks. No glass elevator cabins. Clear walk-out gaps on the collars at the sides. One broad stairway climbs to a balcony at the right, a short indigo tram with amber windows at left. Matte mushroom-like supporting columns, one repeated arch shape, dim cave and amber lanterns. Two or three extra travelers max. Clear contrast and pleasing baked lighting, no detailed decorations. No lettering other than the two simple arrow symbols.

## 04 · The fungus farms

The warm tavern and terraced beds flank an open path. Turquoise lichen separates the layers of the cavern overhead.

Output `04-fungus-thoroughfare.png`

Inputs in order `../north-star/04-fungus-thoroughfare.png`, `01-skyway-breakout.png`

Scene 04. Underground fungus-farm thoroughfare with a real feeling of depth. Follow the original camera: small full-body Kyra seen behind in center about half frame height, following a wide clear road into a cavern curving out of sight. A single amber-lit low-poly tavern on the left with an open door and simple luminous drinking goblet symbol, one stout sleeveless bouncer, one table. On the right two or three shallow terraced beds of cultivated cream and terracotta mushrooms, in readable low-poly clusters, a few woven crates. Five or six visibly varied working-class farmers in loose aprons, scarves and rolled sleeves carrying baskets and tending beds, no crowds. One high span crossing in middle distance. Huge angular violet and deep ultramarine facets curve overhead, carpeted by irregular broad foliose patches of soft glowing turquoise LICHEN modeled as a few overlapping low-poly lobed fans with tiny cyan accents. Lichen must be clearly organic, attached to walls and ceiling, not a row of crystal spikes. Let those islands of light on the walls alternate with little suspended orange glow globes. Deep unlit pockets, sculpted pools of colored light, strong warm-cool contrast on an otherwise matte, dry faceted road. No skylight, train or ocean. Use image 2 only for the simplified art style and Kyra.

## 05 · The second crossing

Read the crossed blades against a dark gap, then Greg and Ghost under the lamp. The bend leads back into shadow.

Output `05-crossing-of-the-caves.png`

Inputs in order `../north-star/05-crossing-of-the-caves.png`, `01-skyway-breakout.png`

Scene 05. A close third-person sword duel inside the branching Undercity caves. Preserve the active game camera and diagonal sightlines of input 1. In left foreground, low braced stance of the adult heroine in image 2 with purple braid swinging to the left, coat tails flared. Center-right a distinctly different dark-haired adult male bandit with plain sleeveless brown tunic, rough boots, grim face. Two sculpted low poly figures with clean stances in opposition. The single slim violet blade in her right hand and the single grey blade in his hands visibly cross in a clear X in the empty dark space between the two heads. Just 4 tiny orange impact sparks, no blood. Keep the two separate legible figures in the background under one amber lantern: big blond braided man Greg in indigo chest plates and sleeveless vest, nervous smaller Ghost in turquoise town coat. Hint of a fork in the cave at right. A dropped simple brown satchel in the corner. Use broad dark violet rock planes with just a handful of flat cyan glowing foliose lichen patches and warm key light, clear limb silhouettes, shadowed floor. No crowd or daylight.

## 06 · Stardust mansion

The shield edge should stand out without hiding the stairs. Both upper routes lead onto the same overlooking gallery.

Output `06-stardust-mansion.png`

Inputs in order `../north-star/06-stardust-mansion.png`, `01-skyway-breakout.png`

Scene 06. Star of this shot: one luminous, translucent, convex shield of magic between the heroine and the upper floor. Looking over Kyra from behind as she runs, full figure near lower RIGHT, left arm thrust ahead, one slim blade low in her other hand, two bright little sparks on the blue-violet floating shield edge. The shield is a single transparent pale blue curved surface with a luminous rim, easy to read against the darker steps. At the same mansion as input 1, use simple low-poly level architecture: one very prominent broad straight run of steps rises from front center, stops at a wide landing, and forks symmetrically into TWO visible stair flights up left and right toward a single wrap-around upper gallery. Simple chunky beveled balustrades, an arc of five violet polygon fanlights, a cluster of storage crates, two or three solid warm amber globe lamps. Three opposing dark figures on the gantry. No other characters, no ornament filling the space. Aim for dramatic warm and cool shading through a few big color blocks and large, legible clear space. Matte amethyst surfaces, clean stair treads, no reflective polished floor or intricate stonework. Keep the composition of image 1 and the economy of image 2.

## 07 · The stakeout

The café table frames a clear view of two men and the door across the street. Kyra’s bonnet hides most of her purple hair.

Output `07-the-stakeout.png`

Inputs in order `../north-star/07-the-stakeout.png`, `01-skyway-breakout.png`

Scene 07. An undercover mission. Unconditional wardrobe override: NO braid, no armour, no sword, no coat. Kyra is the woman incognito in the near LEFT foreground of image 1, profile turned away, seated, leaning lightly on a gloved hand. Reproduce the large, plain dusty mauve cloth bonnet with a ribbon covering all her hair except a single purple curl at her cheek, high-neck plain matching mauve long-sleeve dress. One amber cocktail on a small geometric round café table. Across a calm street on the right, two sharply readable figures in tailored teal and navy three-piece suits with gold-headed walking canes stride toward one amber-lit front door. One waist-high amethyst fence, a few distinctly artificial carved pink crystal flowers. Give the men a clear uncluttered outline against the paving. Streetscape of repeated, modular dark indigo two-storey townhouses with one distinctive sunburst lintel above each amber door, three distant pedestrians in long skirts or coats, a distant tier of tall geometric spires, simple orange sky gradient. Retain the depth of a rising street and the sense of an affluent district but rigorously simplify. Beautiful slanted apricot sunset lighting and legible shadows. No natural trees, no foliage, no crowds. Image 2 supplies ONLY the low-poly material and shape vocabulary. No tram.

## 08 · Rain on the Barrier

The rain stops overhead. Low flat roofs and warm windows frame the blue impacts, leaving the street below dry.

Output `08-rain-on-the-barrier.png`

Inputs in order `../north-star/08-rain-on-the-barrier.png`, `01-skyway-breakout.png`

Scene 08. Awe on a narrow residential street. Keep image 1's beautifully framed view upwards over Kyra and the crowd at the blue Great Barrier in a dark storm sky. The key visual is the rain visibly STOPPING up in the sky and vaporising against a single curved translucent blue canopy. Create the effect as a single large smooth blue transparent plane, a dozen or so bright flat elliptical splash ripple decals seen from below, few simple flickers and short thin angled streaks of rain ABOVE that surface only. No heavy particles. Everything below is absolutely DRY. The ground is matte, no puddles or mirror reflections. Tilt up slightly with a sky-dominant frame. Adult Kyra stands full length just right of center, with braid down her back. Around seven townspeople in rolled sleeves, long skirts and blue uniform tunics look up, standing on opposite sides of the clear street in pools of amber enchanted globe light. Make each a clean low poly 3D figure like the avatar in image 2. One- and two-storey modest FLAT-ROOFED working-class indigo crystal houses on either side, with a handful of rising unfinished ribs on one roof. Same repeated modular doors and lit amber window panels, a slightly taller distant tier of simple skyline spires in the center. Deep saturated blues, warm windows, an awe-inspiring calm. No clock tower yet, no enemies.

## 09 · The edge square

The dragon and its riders dominate the sightline. Rain reaches the ground. Find the arcade, clock and compass again in the next view.

Output `09-the-edge-square.png`

Inputs in order `../north-star/09-the-edge-square.png`, `01-skyway-breakout.png`

Scene 09. The square in the storm after the Barrier fails, a close over-shoulder game frame. Reduce imagery to the essential readable game shapes. Foreground-left adult Kyra's head, upper back and raised arm, matching the large faceted violet braid in image 2. One small hand-held dark fantasy sidearm with violet light flash isolated in front of her against open darker negative space, as in input 1. Center: one massive dark sea-green polygonal winged dragon in clear side profile, head at right. Elegant and powerful, big silhouette with angular swept horns and faceted membranes, folded limbs planted firmly on dark indigo plaza, simple large planes instead of hundreds of scales. Several small distinct ochre-lit robed mages stand on a plain broad harness on its back. A few clean arcs of thin golden energy light up the mages. Keep two or three blue-coated adult city musketeers and one much smaller winged dragonkin in the middle distance, no crowd, no bodies. Use simple flat shadow shapes, a few thin diagonal streaks of rain, deep slate storm sky with low-poly clouds. For spatial continuity, KEEP image 1's dark violet octagonal tower on the far RIGHT with one luminous gold clock circle and paired upswept fins, simple amber-windowed repeating arcade on the LEFT, and gold eight-point compass rose inlaid in matte slate blue foreground paving. These are three very clear individual props. No pier, airship or sky dome. Action readable from silhouettes alone. No hyper-detailed imagery or photographic water, no gore.

## 10 · The Pioneer

Keep the square recognisable in daylight. A clear path across the compass leads to the new pier and the ship beyond the crowd.

Output `10-the-pioneer.png`

Inputs in order `../north-star/10-the-pioneer.png`, `01-skyway-breakout.png`, `09-the-edge-square.png`

Scene 10. The Pioneer’s departure in morning sunshine. IMAGE 3 supplies the EXACT LOW-POLY SET TO REUSE, a spot spatially matched to the previous nighttime scene. Preserve that very same size and silhouette of the octagonal clocktower at right with the gold face, paired dark fins and little lamps. Same left arcade, same large golden eight-point compass ring in the foreground floor. Remove every combatant, all monsters, gun and rain. Widen out to image 1's full-body framing. The amber-lit arcade flanks a clear path to the brilliant sunny sky beyond. A straight walkable pier extends from the far rim of the plaza through an ethereal blue circular aperture in the restored barrier. Moored to the pier is ONE memorable faceted airship from input 1, its long oval pearl-lavender envelope, a few strong curved gold ribs, indigo angled tailfins and short underslung indigo gondola with golden windows and two side propellers all very readable in silhouette. Minimal trim and NO fine etched line work. Under the ship a small loading ramp. Full-body Kyra seen behind in mid-step walking down the center aisle to the ship. On the left Kendall, a young blond man with glasses in a sapphire suit, stands beside a little dark-haired girl in a neat blue coat and Kyra's older grey-haired mother, warmly lit. A small audience of a dozen low-poly, distinct but simple cheering characters mostly on the two sides. No dense sea of heads. Keep the emotions clear with silhouettes, head angles and lifted arms. Blue sky, peach polygon cloud banks far below. Heroic sunny colors, clean shadows, matte chunky modeled shapes, match the avatar in image 2. A joyful crowd and quiet parting.
