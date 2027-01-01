# Arcane Duel visual specification

The eight images in [the prototype reference](reference/prototype-spec.md) are the required visual goal. Astra High inspected every image on 2026-11-24. This document translates their visible design into criteria for the playable scene and subsequent screenshot reviews. Generated control glyphs are illustrative. Actual prompts must show the implemented controls.

## Composition and treatment

Use vibrant cel-shaded, semi-realistic anime proportions with readable faces, shaped bodies, articulated hands, and coherent fitted clothing. Preserve broad color areas, restrained dark silhouette accents, and distinct light and shadow shapes. Heroine, enemy, weapon, and contact point must remain readable together during play.

Frame the heroine from behind and above her left shoulder, usually on the left third, with her torso, both hands, sword, and most of her legs visible. Keep the enemy near the center-right and show the ground between them. Medium range opens room between the figures for aiming and projectile travel. Lock-on motion should retain that relationship while the fighters circle. At close range, the camera still needs to show the opposing attack line and the player's defense.

Use warm apricot sunlight, cool violet-blue ground shadows, a saturated cobalt sky, peach clouds, warm pale sandstone, and turquoise patinated bronze. Lighting separates skin, plum cloth, black armor, steel, and gold trim. Effects add local emphasis while retaining visible enemy poses and weapon paths.

## Arcane knight

The adult heroine has a chin-length midnight-black bob and a clear white forelock. Her silhouette combines bare shoulders and upper thighs, a fitted plum bodice, black plate with gold edging, articulated dark gauntlets, thigh-high armored boots, and two long split purple robe tails. Preserve the curved fitted silhouette and exposed areas that define the supplied design. The robe tails have readable gold ornament and move with turns and steps.

She carries a straight slender longsword in the right hand and an early black-powder pistol at the left hip. Casting and pistol use occupy the left hand. A two-handed guard places both hands on the sword hilt. The left hand visibly releases and returns to that grip as required. Held weapons must stay attached to their grasp throughout blends and reactions.

Her stance has bent knees, grounded feet, a visible lead foot, and weight behind attacks. Distinguish anticipation, committed travel, contact, recovery, and settled guard through body pose. A ward raised from recovery leaves the sword lowered while the left palm faces the incoming threat. Injuries alter the affected limb and stance visibly.

## Soldier

The adult soldier has a closed dark steel helmet, steel breastplate and limb plates, vermilion padded sleeves, a short red skirt or tabard, brown belts, a straight sword, and a small round iron buckler. His covered face and broader armored silhouette contrast with the heroine's exposed shoulders and flowing cloth.

Sword attacks visibly originate from the selected high, left, or right line. A parried sword moves off the threatening line while staying held. Blocks visibly brace the weapon or buckler. Amber casting effects have an observable preparation and release. Pain changes posture and choices, withdrawal creates distance, and surrender lowers the body and opens a remaining hand.

## Observatory arena

Stage the fight on an open octagonal ring of indigo slate with a gold astronomical floor pattern. Surround it with worn sandstone paving, a low balustrade, broken Gothic arches, restrained ivy and purple flowers, and open sky. A large bronze astrolabe with turquoise patina anchors the left background. A telescope and broken observatory dome frame the right. Distant blue mountains and a pale castle above clouds complete the horizon.

Keep the fighting floor broad and visually calm enough to read feet, a dropped sword, a detached limb, and spell travel. Background ornament supports the arena identity without cutting across the combatants' silhouettes at ordinary duel distances.

## Effects and HUD

| Event or information | Visible treatment |
| --- | --- |
| Directional guard | Three small hollow ivory chevrons around the enemy, with the relevant high, left, or right line clearly active. Distinguish the player's selected defense from the incoming threat through readable emphasis. |
| Parry contact | Two visibly contacting blades and a brief white-gold spark burst. Weapon deflection and enemy reaction carry the event. |
| Riposte or counterattack opening | A narrow gold opportunity ring, suspended or slowed particles, and a short contextual prompt using the real action binding. Remove the prompt when the opportunity expires. |
| Ward | One curved translucent violet force shield immediately ahead of the open left palm. Thin rune lines, impact ripples, and local violet flecks leave the opponent visible through it. |
| Mana | A small circular violet reservoir at lower left. Fill or intensity indicates spending and recovery. Hit absorption produces readable expenditure and exhaustion feedback. |
| Cantrip | A compact, quick cyan spark or pulse with a local interruption reaction. Its visual size remains substantially below a composed spell. |
| Held combo | A contained violet-blue projectile in the left palm, a short visible rune sequence beside mana, and a fine aim pip. The held spell stays attached until release. |
| Counterspell | A small cyan counterbolt meets an amber enemy bolt at a visible point between the fighters. Both trajectories and a compact collision burst remain distinct. |
| Pistol | A small warm muzzle flash, chalky white powder smoke, recoil in the firing arm, and a lower-right pistol glyph with a single loaded/spent indication. |
| Injury and blood loss | Wounded limb pose, weapon handling, gait, increasing weakness, restrained dark-red wound or ground marks, and coherent reactions. These communicate condition during the duel. |
| Surrender | A visibly living, kneeling or yielding soldier, lowered or dropped weapon, and offered open hand. Lower-center Accept surrender and Execute prompts use actual controls. |

Keep text limited to actionable prompts, control help, and necessary duel outcomes. The fighting area stays visible during normal play. Condition has no health bar or floating damage numbers.

## Reference comparisons

| Reference | Required comparison in a development frame |
| --- | --- |
| [01 matched-line parry](reference/01-matched-line-parry.png) | Two blades contact above the heroine, the soldier's threat is readable, and the selected direction agrees with the pose. |
| [02 riposte window](reference/02-riposte-window.png) | The deflected sword remains in the soldier's hand, his center is exposed, and the manual opportunity is visible. |
| [03 recovery ward](reference/03-recovery-ward.png) | Lowered sword, extended free palm, curved force shield, visible impact, and spent mana read together. |
| [04 cantrip interrupt](reference/04-cantrip-interrupt.png) | A small cyan cast reaches a readable enemy action and produces a local interrupted reaction. |
| [05 held combo](reference/05-held-spell-combo.png) | Sword and held spell occupy distinct hands, the rune sequence is legible, and the enemy is beyond sword reach. |
| [06 counterspell intercept](reference/06-counterspell-intercept.png) | Two opposing paths meet in open space ahead of the heroine, with both fighters readable behind the local effect. |
| [07 off-hand pistol](reference/07-off-hand-pistol.png) | The pistol is held in the left hand, the sword stays in the right, and flash, smoke, and spent charge read together. |
| [08 surrender after injury](reference/08-surrender-after-injury.png) | Lost limb function, detached part, dropped equipment, living yield posture, and both choices are visible. |

Astra High reviews actual captured gameplay against the corresponding references during development. Each review records concrete visible differences and the relevant frame path in a file, returning a brief summary. Static images establish appearance and staging. Ward cancellation timing, aimed interception, blood-loss attrition, delayed death, and double death require gameplay observation as part of coordinator validation.

## Asset use

Prefer free models, materials, and animations where they support the required silhouettes, poses, and treatment. Before adopting a download, retain its exact source, license, and required attribution. Imported motion must preserve weapon contact and hand occupancy in this duel. Any remaining mismatch in character fidelity, articulation, or rendering is recorded explicitly during review. The supplied images remain the visual target throughout implementation.
