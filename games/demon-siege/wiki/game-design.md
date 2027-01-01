# Game design

An arcane knight survives a demon siege and eventually designs a settlement that can hold multiple fronts. The player controls her directly from an angled overhead camera. Her position matters when fighting, collecting, hauling, and shaping magic across the terrain.

## The daylight cycle

- In daylight, gather, haul, refine, build, and repair. At dawn, surviving demons burn, their remains disintegrate, loose souls burn away, and ice walls begin to melt slowly.
- At sunfall portals open. Horde beasts exert pressure in numbers. Elite humanoid demon knights give the player a reason to intervene when a line is holding against the horde.
- Early mana comes exclusively from recovered demon souls. The knight can earn her first mana with a sword kill. Loose souls need physical pickup or a later harvester. Stored mana survives daylight in a capacitor.

## Casting and terrain

Casting has two phases. First, hold RMB to open the element radial and sweep the cursor through elements. Water plus Cold readies Ice. After releasing RMB, choose a quick cast or paint the spell shape directly on the terrain. The cast uses the knight's position and range. A preview should make the terrain footprint, cliff contact, and open gaps legible.

| Spell | Quick cast | Shaping |
| --- | --- | --- |
| Ice | Ice bolts | A temporary wall that can seal a breach or leave a deliberate gap beside a cliff |
| Fire | Fireball | A strip of flame |
| Chain Lightning | A bolt that jumps between nearby enemies | A charged line that arcs into enemies crossing it, candidate behavior |
| Stone | Hurled stone, candidate behavior | A permanent wall. It costs substantial mana and takes at least a full day and night to grow. |

Enchanted explosive stones reward guiding demons into ground prepared during daylight. A common tactic is to let the cliff form one side of a funnel, paint ice along the other, and use the stones when demons crowd the opening.

## Resources, hauling, and automation

- Lumber, stone, iron, and silver have stations that the knight can operate herself or assign a golem to. Materials at outposts need hauling. A delivery to camp credits its shared stockpile for camp buildings.
- The workshop refines materials, makes silver–iron alloy, and enchants stones. The separate golem forge creates workers. A gathering golem can gather and haul as one assignment. A golem-pulled cart or wagon increases the payload. Enchanted self-propelled vehicles are a later candidate.
- Outposts, workers, wagons, and undelivered materials are worth protecting at night. A resource camp expands where the player can work and what she has to defend.
- A capacitor banks mana. Silver–iron alloy conducts mana from storage to powered structures, including a magitech turret. A later soul harvester near a killing ground or an upgraded golem can collect souls. Ley-line crossings eventually provide continuous mana.

## Player progression

1. **Survive.** Work and fight alone. Use terrain and spells to get through the night.
2. **Defend the camp.** Protect production, workers, and the road home.
3. **React.** Let prepared defenses handle routine pressure and intervene where something breaks.
4. **Architect.** Shape where and how the battles happen by designing defenses, supply routes, and their mana networks.

## Visual and combat direction

Stylized semi-realistic 3D uses clear contours, cel shading, and vibrant color. The adult arcane knight has a long-legged, slender, busty silhouette with a low-cut armored bodice, split robes, longsword, and strong casting poses. The horde beast is a low fast quadruped. The elite is a tall, horned, armored humanoid. The worker golem is a broad stone biped with a bright mana core and wagon harness. See [the visual specification](visual-spec.md) for reference links and priorities. Animated attacks and deaths, physics-driven bodies, and dismemberment are part of the broader combat direction. See [slices](slices.md) for when they enter the prototype.
