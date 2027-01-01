# Demon Siege visual specification

First-night target, authored from all twelve reference PNGs on 2026-11-27. Runtime art is procedural Three.js geometry, materials and effects. This document specifies observable shape, composition and readability; the illustrations' drawn HUDs are not gameplay requirements. [Architecture](architecture.md) defines the runtime interfaces and ownership.

## Reference hierarchy

| Reference | Use in this slice |
| --- | --- |
| [04: Ice-wall funnel](../reference/04-ice-wall-funnel.png) | Primary gameplay composition: knight on the near side, diagonal road, massive blue cliffs, irregular cyan ice and a visibly deliberate gap |
| [03: Element radial](../reference/03-element-radial.png) | Water/Cold visual distinction and connected selection feedback; gold-rimmed dark UI. Only the two implemented nodes appear |
| [05: Sunfall portal](../reference/05-sunfall-portal.png) | Orange fissure/portal framed by jagged rock, beasts advancing down a cool mountain pass, warm light at the near end |
| [07: Dawn](../reference/07-soul-harvest-at-dawn.png) | Strong golden light, disappearing demons as warm sparks, cool cyan souls distinct from the fire |
| [09: Arcane knight](../reference/09-arcane-knight.png) | Character silhouette, proportions, purple braid, fitted charcoal armour, gold trim, burgundy split cloth, cyan sword |
| [11: Horde beast](../reference/11-horde-beast.png) | Low predatory quadruped, long muzzle, horns, angular shoulder plates, red hide, orange eyes/fissures |
| [01: Daylight gathering](../reference/01-daylight-gathering.png) | Meadow/stone colour variation, conifer layering, clear sunlit silhouettes. Resource stations are deferred |
| [02: Golem wagon](../reference/02-golem-wagon.png) | Consistent navy/gold/cyan material language and timber warmth. Golem, workshop and wagon are deferred |
| [06: Chain lightning](../reference/06-chain-lightning.png) | Night readability, separation between large cliff masses and actors, angular ice. Lightning and elites are deferred |
| [08: Mana grid](../reference/08-mana-grid.png) | Strong cyan ice facets against dark teal forest; stone/wood materials. Grid, turret and storage are deferred |
| [10: Elite knight](../reference/10-elite-demon-knight.png) | Records later enemy identity only; do not substitute this upright humanoid for the horde beast |
| [12: Worker golem](../reference/12-worker-golem.png) | Records later worker identity only; no worker mesh is required in slice one |

The target is stylized semi-realistic fantasy with vibrant colour and clear cel-shaded planes. Geometry must carry the character and landscape. Numerous unshaped primitives, a uniformly lit flat arena, or generic neon effects do not meet that target merely by sharing its colours. This slice can simplify surface detail while retaining distinctive whole-object silhouettes.

## Camera and composition (`src/main.js`, `src/render/world.js`)

- Fixed orthographic camera, 45-degree elevation and azimuth, from +X/+Z. Adopt the compact 10 by 9 unit pass and exact anchors in [architecture](architecture.md), with camera target `(0,1.13,0)` and 8.5-unit vertical span at 16:9. The first broad overview was rejected: its tiny knight and parallel slab cliffs did not resemble reference 04. That reference gives the knight roughly a quarter of the image height. The revised gameplay target at 1600×900 is approximately **180 pixels tall for the knight**, with a practical band of **170–200 pixels**, beasts approximately **150–220 pixels long** depending on orientation, and the portal approximately **300–380 pixels tall**. These are projected framing checks, not permission to change collision scale arbitrarily. The previous 65–90-pixel knight target is superseded.
- Arrange the road from lower-left toward upper-right on screen. Put the portal in the upper-right third and the initial knight below/left of centre. Give the middle of the pass enough open ground for sword manoeuvres and a painted ice line. Avoid a symmetric toy arena or a centred portal floating on empty grass.
- Build three depth layers: cropped **low** near-edge rock/grass/lantern dressing, unobstructed road and actors, then fractured cliff faces and tall forest silhouettes at the rear edge. No tall foreground pines. The compact layout's four cliff rectangles form two shorter stepped masses with seamless joins, not four separate boxes. Preserve the `front-right-low` height of 1.0 so it cannot hide the gap. The road and its visible side gaps remain the strongest non-emissive shapes.
- As camera fitting changes with aspect ratio, protect the player/portal and useful pass first. Reachable actor feet and sword/cast poses remain visible; outer scenery and solid map corners may crop. Extend decorative terrain beyond the gameplay bounds and initialize a matching atmospheric background so the frame reads as continuous landscape. Do not zoom out to fit decorative map borders. HUD goes over near-edge negative space, not over the usable gap or portal mouth.
- Full camp buildings are outside the slice. A few blue-and-gold banners or warm lanterns can establish the defended end. Do not add production-looking scenery that implies usable systems.

## Landscape and materials (`src/render/world.js`)

Use slate-blue/purple rocks with large angular faces, fractured vertical planes, stepped tops, and a darker foot. Each authoritative cliff footprint can be dressed by a small number of custom extruded polygonal masses or deformed boxes, with bevel-like offsets confined to the approved footprint tolerance. Large repeating cubes and rounded boulder piles cannot replace a cliff face. Keep the collision base readable under overhanging-looking decorative tops.

The path is dusty muted mauve/brown, with broad irregular edges, sparse flat stones and a few cracks. The surrounding ground is moss green/olive with patches of darker grass, tiny blue flowers, and occasional soil. Make variation at three scales: large material patches, stone/grass clusters, then limited small scatter. The immediate combat lane stays quiet enough to see feet, loose souls and wall previews. A seeded procedural ground texture is acceptable; its resolution is less important than coherent colour and scale.

Conifers use dark trunks and several unequal, serrated layered crowns. A few offset tapered layers can work if their bases are irregular and their branches overlap; evenly stacked perfect cones look like Christmas toys. Heights and crown widths vary. **Projected canopy clearance is mandatory:** no tree canopy or tall foreground pine may cover the playable lane, knight, beasts, souls, wall footprint, funnel opening or portal mouth from the actual fixed camera. Checking trunk coordinates alone is insufficient because height and crown width project over other ground. Build the tall forest silhouette at the rear edge and suitable rear cliff tops, with low vegetation near the camera. Omit or move obstructing decorative trees; do not hide this composition failure with transparent foliage or a zoomed-out camera. Judge clearance in the actual browser frame, including the approach to and exit from the funnel.

Suggested palette, adjusted under lighting: cliff lit `#596582`, cliff shade `#303a59`, grass `#526345`, dirt `#756967`, pine light `#234e4b`, pine dark `#142e36`, gold `#c79a4a`, cyan `#48ddf4`, burgundy `#7c234b`, enemy hide `#a13337`. Preserve material distinctions through a three-to-four-band toon response or equivalent broad lit/shadow planes. Small bright edge faces and selective outlines can clarify silhouettes; uniformly thick black edges on every polygon create noise.

At night use a cool blue-violet directional key, restrained blue ambient/hemisphere fill, and strong contact shadows. The knight's exposed skin, gold edges and robe remain distinguishable, as do the beasts' red hide and graphite plates. Warm lanterns and orange portal light punctuate the cool scene. Avoid using darkness to conceal absent geometry or cyan overexposure to erase ice facets. Dawn shifts the main light to warm gold and increases readable ground illumination across several seconds; it must be a visible scene change, not just a HUD label.

## Arcane knight (`src/render/actors.js`)

Build a recognizable articulated adult woman, approximately 2.4 units tall, with a long-legged slender silhouette, narrow waist, bust, and athletic upright posture. Aim for about seven to seven-and-a-half heads in total height; hips and chest are shaped volumes with a tapered waist between them. A single cone for the dress or broad cylinder for the torso erases the reference identity. Bare skin at the face, upper chest and upper arms contrasts with dark armour. Assess the complete silhouette against the revised 170–200-pixel target at 900p before adding smaller decoration.

Essential silhouette layers, in order:

1. Small shaped head with dark-purple swept hair, elevated ponytail origin, and a long segmented braid reaching behind the waist. Braid sections taper and sway, rather than forming a rigid pipe.
2. Fitted charcoal low-cut armoured bodice with gold neckline/waist edging, one prominent gold-trimmed shoulder plate, fitted bracers, belt and cyan diamond accents. Model the neckline shape with armour panels over the underlying torso; avoid a full block chest plate.
3. Two separate burgundy robe/skirt panels with gold edging and teal inner panels, split high enough that the legs visibly separate during strides. Unequal front/side/back lengths add silhouette. Use custom flat/slightly curved cloth geometry on a few animated pivots, never a closed cone skirt.
4. Long articulated legs with dark fitted boots, angular kneeguards and gold edges. Feet contact the ground. The stance, sword reach and action animation should be clear from the gameplay camera.
5. A longsword with a tapered broad blade, pointed tip, gold crossguard, dark hilt and thin cyan central runic/glowing strip. Blade length about 1.1–1.3 units; it must read as a sword, not a cylindrical light stick. Hold it in one hand while the other casts.

Rig locally with named groups for hips/chest/head, upper/lower arms and legs, sword hand, braid and cloth panels. Running includes opposed arms/legs, knee bend, small body bob, braid lag and cloth separation. Sword attack has a short wind-up, readable cross-body sweep, then recovery; the cyan arc follows the actual blade plane. Casting extends the free arm toward aim and turns the torso. Getting hit produces a brief flinch; death collapses and settles before fading or remaining under the overlay. No general ragdoll or dismemberment system is required.

Prioritize the silhouette at gameplay size before face microdetail, armour engraving or extra particles. The whole character must remain legible against the path under both night and dawn lighting.

## Horde beast (`src/render/actors.js`)

Use a low forward-leaning quadruped approximately 1.9–2.2 units nose-to-rump, shoulder height 0.9–1.1 units, plus tail. The shoulder mass is broad/high, belly tucks upward toward the hips, and the head juts forward below the spine. Give it an angular long muzzle, an open dark jaw with a few pale fangs, glowing orange eyes, two backward-sweeping horns, and a narrow pointed tail. Red hide remains visible between graphite overlapping shoulder plates and a few dorsal spines. Thin orange fissures accent the flank; they do not turn the whole animal into a glowing blob.

The four limbs must be visibly separate with two segments and substantial front claws. A low asymmetric gallop, body pitch, head thrust and tail lag distinguish it from a skating box. Attack compresses the rear legs then lunges/bites with the forequarters. Hit reactions briefly recoil; killed beasts visibly buckle or roll before their body disappears into dark embers and a separate cyan soul. Dawn destruction uses gold sparks instead of the normal kill's red/dark tones. The body animation is cosmetic and must never move the simulation's gameplay position.

## Magic, portal and readable consequences

| Element | Concrete procedural target | Owner |
| --- | --- | --- |
| Portal | Upright irregular dark rock/obsidian arch rooted at ground level, 4–5 units high; orange-red inner ellipse, layered rotating curved streaks and embers, brightest at its mouth. Face toward the pass. Spawning beasts emerge from its base | World |
| Soul | Small cyan teardrop/flame with bright core, curling translucent tail and a dark-ground-visible halo; hover about 0.5 units above its exact pickup location. Bob is cosmetic. Pickup draws a short cyan streak toward the knight and visibly raises mana | Actors |
| Ice bolt | Directional tapered shard, bright tip, short thin trail; clear travel and brief impact shards. Distinct from a stationary soul | Actors |
| Ice wall | Continuous frosted base along the canonical footprint, with irregular interlocking tall crystalline shards. Main heights about 1.8–2.4 units, varied tips, wide angled facets, darker blue interiors, bright cyan edges and small frost chips. Use the snapshot baseline height where supplied. It must read as a barrier with thickness, not a row of identical fence posts | World |
| Wall preview | Ground-bound footprint and restrained translucent raised ghost, cyan when valid, amber/red when invalid. Show endpoints and cost, preserve a visible gap, and never disguise invalid overlap as valid cliff contact | World/UI |
| Dawn melt | Wall height/opacity gradually diminish with `melt`; small pooled/frosted remnants may stay briefly. No instant vanish at the dawn announcement | World |

Keep emissive effects local. Thin additive planes, a procedural radial gradient, bright inner geometry and a modest handful of particles are sufficient. Particle clouds must not hide the beast body, player's casting arm, gap, or collision footprint. Use object pools or finite effects only if straightforward; no general effects framework is required.

## HUD and input feedback (`style.css`, `src/ui.js`)

Use dark navy/charcoal panels with restrained gold borders, cyan mana, warm health, and a small sun/moon night-progress motif. Prefer one compact bottom-centre status bar plus a short first-use instruction area. The field remains dominant. Label the current action mode and show the real mana amount, including the initial zero. Do not present unavailable spell slots, a harvester, or a capacitor as if implemented.

The RMB radial has two visibly different procedurally drawn glyphs: a water droplet and a snowflake. Distinct node labels, hover highlighting, a bright connecting line, and a completed Ice indication make the sweep understandable. Keep the radial centred near the press point but wholly onscreen. The selected chain must survive moving between the two nodes and remain visibly selected until release. It does not pause combat. Wall painting shows cost and a short reason when invalid. Death and success use different titles/colour accents, concise results and a clear Restart button while leaving the world and dawn melt visible.

## Same-author screenshot review

Review actual local browser output against the linked references at matched viewport size. The author of this specification returns for the review. Prioritize observations in this order: (1) whole-scene framing, projected actor scale and unobstructed playable lane; (2) knight/beast silhouette identity; (3) terrain/ice geometry and visible gap; (4) phase lighting/material separation; (5) motion/effects and interface polish. A tree-obscured compact frame fails the first check even when camera scale is correct. Tiny colour tweaks cannot compensate for missing silhouette or composition.

Use ordinary gameplay to supply these bounded views: initial dusk with knight and portal; radial with both nodes selected; night with a sword engagement and loose soul; painted ice against a cliff with beasts approaching its open end; dawn burn/melt with survival; and the distinct death outcome. A brief normal-speed observation establishes running, sword swing, casting and beast attack readability; still images alone cannot establish those motions. Do not add a special screenshot harness or public cheat API to produce the shots.

For each material mismatch, report severity, visible evidence, responsible runtime file, and a concrete geometric/framing/light correction. Separate functional success from visual fidelity. The visual target is reached when the primary silhouettes, pass composition and crystalline ice/gap read defensibly against the references at gameplay scale. Marginal gains from repeated small tweaks require a change of method while a viable bounded structural revision remains; they do not establish acceptance or authorize stopping. Closure below the target requires a concrete constraint or a human instruction to stop, supported by honest screenshot evidence and explicit remaining gaps. Never call colour resemblance or a readable placeholder a reference match.
