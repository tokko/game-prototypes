# Attuned (working title): game design

A party RPG in the manner of Dragon Age: Origins, in the browser. The player is a white werewolf mage who can change elemental affinity at will. A minotaur shield specialist, a naga who commands water, and a heron who keeps life and death travel with him. This file owns the rules. `VISUAL.md` owns the look, sound direction and HUD layout. `ARCHITECTURE.md` owns modules and contracts.

**[U]** marks a requirement from the user, 2026-12-31. It may not be changed. **[D]** marks a decision made on the user's behalf while they slept. It is reversible; keep it in data where possible.

## Requirements that decide acceptance

1. [U] The party is the wolf (player character), the minotaur and the naga, using the modelled characters.
2. [U] The wolf shifts attunement at will. Eye colour and fur colour follow the attunement. The companions have one locked element each.
3. [U] Magic is fast, flashy and dynamic.
4. [U] Personal force field: mana is committed into it like charge into a capacitor. **2 mana per point of health absorbed.**
5. [U] The minotaur can also project a directional shield. It is a skill shot. **0.25 mana per point of damage absorbed.**
6. [U] Space pauses. Q E R T F shift attunement. 1 2 3 4 select spells.
7. [U] Every character, the heron included, can shift between tactical and strategic casting. Tactical is normal move and cast. Strategic plants a ritual circle for slower, bigger, flashier, deadlier spells.
8. [U] In a ritual, up to five subspells go into the framework. Their combination decides the effect.
9. [U] The ritual is then aimed by drawing with the mouse. The drawn shape decides the shape of the spell.
10. [U] Rituals must be satisfying, feel cataclysmic and be visually profound.
11. [U] Changing stance is natural and seamless but not instant. It is a commitment.
12. [U] Each attunement of the wolf has its own spells with separate effects and cooldowns. Cooldowns keep ticking while another attunement is active.
13. [U] Shifting attunement has its own animation that does not stop movement, a sound effect and magical VFX.
14. [U] Three.js. An open world to roam with the companions, with enemies to fight, including enemy spellcasters.
15. [U] Stylised painterly look, matching the character sheets in `reference/sheets/`.
16. [U] Runs on PC and phone. The phone has its own HUD, designed by the visual lead.
17. [U] Spells of different attunements work together: frost then impact shatters, wet then lightning forks and hits harder, and so on for every pair, creatively.
18. [U] Every attunement has at least one mobility spell that makes sense for its element.
19. [U] The wolf can set up and pay off his own combinations by dancing between attunements.
20. [U] The naga has a physical constrict: her own body holds one enemy. She cannot move while she does it, the enemy is incapacitated, and it takes periodic crushing damage.
21. [U] The naga's affinity is water. Nagas are water creatures. There is no venom or poison in the game.
22. [U] A fourth animal companion rounds out the group, with a complementary attunement and spell set. Its avatar is a more primitive placeholder. [D] It is a heron.
23. [U] The heron's affinity is life and death, two sides of the same coin. She is the party's healer.

## Elements [D]

| Element | Key (wolf) | Holder | Status it applies |
|---|---|---|---|
| Frost | Q | wolf, resting attunement | Chill: slower, three stacks turn to Frozen for 1.6 s |
| Fire | E | wolf; minotaur, locked | Burn: damage over time |
| Storm | R | wolf | Charge: brief stutter, crackling |
| Stone | T | wolf | Cracked: armour split; stagger fills a poise bar, breaks casts and guards |
| Void | F | wolf | Hollow: drains mana and wards |
| Life and Death (id `lifedeath`) | none | heron, locked | On enemies **Wither**: stacking damage, up to eight stacks, reduces healing and poise. On allies **Mend**: healing over time |
| Tide (id `tide`) | none | naga, locked | On enemies **Soaked**, the prime that most reactions want. On allies **Flow**: mana returns faster |

Statuses last 4 to 6 s and are called **primes** when another element can use them. **Impact** is a tag, not an element: heavy physical spells have it whatever their element. The section on synergies says what primes turn into.

The two sections that follow describe the naga and the heron. The wolf and the minotaur are covered under synergies, resources and spells.

## The naga: Tide

The one who feeds **mana**, which every ward and ritual runs on, who decides **where** enemies stand, and who makes them **wet**. Water is her body's element as much as her magic: she swims through deep water at full speed, she glides rather than walks, and the bronze censer on her sheet pours cold mist instead of smoke. Her water is the green of deep rivers, not the blue of frost.

| Key | Spell | |
|---|---|---|
| 1 | **Tidehook** | A thrown line of water, a skill shot up to 14 m. It hooks the first enemy, soaks it and drags it 6 m towards her, into reach of her coils, or through whatever lies between: a Reedbed, a Gravity Well |
| 2 | **Riptide** | A wave 4 m wide rolls 12 m and carries enemies along, soaked. It leaves shallow water for 6 s. Hold the key and she rides it: this is her mobility |
| 3 | **Constrict** | Her own body around one enemy, see below |
| 4 | **Mirrorpool** | A still pool, 4 m across, 6 s, with mist from the censer hanging over it. Allies in it get mana back three times as fast, and the next spell each of them casts from it is cast again by the reflection at half strength, with the same element, so the echo can finish a reaction the first cast began. Enemies outside cannot aim at anyone in the mist. Storm electrifies the pool, Frost turns the mist to ice dust that chills, Fire burns it off as scalding steam; none of it harms allies |
| Q | **Pour** (signature) | Hold to stream her mana into the ally at the cursor, 40 per second, one to one. If that ally is charging a ward, the ward rule stays 2 mana per point, she simply pays for it |

**Constrict** [U, numbers D]. A physical move, not a conjured one.

- She strikes up to 5 m at one enemy. A miss leaves her exposed for 0.5 s. On a hit her tail winds around the victim's body in 0.4 s, lifts it off its feet and holds it there. The first coil soaks it.
- **The victim is incapacitated**: no moving, attacking, casting or shielding. A cast or a ritual in progress is broken.
- **She is immobile** until she lets go. She can bite the victim (basic attack), charge her ward and be healed. She cannot cast anything else, and she takes hits normally. This is a commitment that the party must cover.
- Every 0.5 s the coils tighten for crushing damage, each squeeze a little harder than the last. Squeezes carry the **impact** tag and need no element: on a frozen victim the next one causes Shatter, on a withered one Open Wound, and in Stasis they are stored up.
- She wrings the mana out of the victim: half of the crushing damage arrives as mana with whichever other party member has the least.
- It lasts up to 4 s, or until she presses the key again, runs out of mana (10 to start, 6 per second), is staggered, or the victim dies. Brutes tear free after 2.5 s, the Magister after 1.5 s. Cooldown 9 s from release.
- A held enemy is a gift to the wolf: it cannot dodge, and he can run a whole chain on it. Friendly spells do not hurt her.

Ritual: Tide alone is **Spring Tide**. A moon rises over the drawn shape, the ground fills with dark water, everything in it is lifted, and the tide goes out all at once. It leaves a lake in the shape you drew, everyone in it soaked: the best possible ground for the wolf's next ritual.

Under AI she keeps the wolf supplied (Pour below 30 % mana), puts a Mirrorpool under him when he stands to fight, soaks what he is about to hit with Storm or Frost, and drags stragglers in. She uses Constrict on casters, above all on a Ritualist in the middle of a ritual, and only when nobody is about to hit her hard.

## The heron: Life and Death

The party's healer, and its undertaker. An old grey heron, tall, narrow and very still, keeper of the graves in the reeds. Herons stand where the water ends and the land begins; she stands at the other border. Patient, dry and kind; she waits, and then she strikes once. Her wings hang closed like the sleeves of a robe, charcoal outside and bone white with a sheen of gold inside: closed she is death, open she is life. At her belt hang a coin, half gold and half black, and a small grave lantern. Her silhouette is a vertical line beside the hunched wolf, the broad minotaur and the coiled naga.

**One coin** [U, mechanics D]. She has one power with two sides. She never switches modes: whom it touches decides which side it shows.

| Key | Spell | On enemies | On allies |
|---|---|---|---|
| 1 | **Pinions**: a fan of feathers, 12 m | black feathers lodge in them: Wither | the same feathers pass through as white ones: Mend |
| 2 | **Reedbed**: a stand of pale reeds, 5 m across, 6 s | it grows on their strength: Wither while inside, slowed | it gives that strength away: Mend while inside |
| 3 | **Stillpoint**: she stands and waits for up to 1.5 s while the key is held, then strikes once, 12 m | the nearer they are to death, the harder it hits | the nearer they are to death, the more it heals |
| 4 | **Moult**: an ally sheds wounds and afflictions like old plumage | the shed feathers fly at the nearest enemy and carry the afflictions over | big heal, cleansed |
| Q | **Crossing** (signature, her mobility): wings open, a low glide of 9 m, over water too, cooldown 5 s | Wither for those she passes | Mend for those she passes. If she lands beside a fallen companion she brings them back at 30 % health, at most once every 40 s |

- An enemy that dies withered releases its life as a mote that heals the nearest ally for 8.
- **The coin turns.** Harming turns it to Life, healing turns it to Death. Her next effect on the side that shows is 40 % stronger, then the coin turns. Playing both sides in turn is how she is played well. The coin sits beside her portrait.
- Life and death must look like two states of the same thing, not like two elements: the same feathers, reeds and light, blooming or withering. Nothing about it is toxic: no slime, no sickly green, no bubbles.

Her ritual circle has the coin in its centre. Q turns it between sigils, so each sigil is inscribed as Life or as Death. More Death: **Last Autumn**, everything hostile inside the shape withers and falls like leaves. More Life: **Second Spring**, the party inside the shape is healed, wards are filled and fallen companions get up. Balanced, with at most one sigil of difference and at least two in all: **The Turning**, life is pulled out of every enemy in the shape and poured into the party.

Under AI she raises the fallen first, then heals whoever is lowest below 50 %, and otherwise alternates sides. She saves Stillpoint for an enemy or a friend near death.

**Placeholder avatar.** Simple shapes with a good silhouette: rigid parts in a hierarchy, no skinned mesh, animated in code, painted with the same painterly shader. It has the same sockets, events and animation names as the modelled characters, so a real model can replace it later without touching the game. `reference/sheets/heron-body.png` shows the intended final design.

## Synergies

A spell leaves its element on a target. A hit by a different element, or by impact, consumes that prime and causes a reaction. The order of two elements does not matter unless the table says so. Reactions are data: name, prime, trigger, effects, VFX recipe, sound.

**The wolf's own ten pairs** [D]

| Pair | Reaction | What happens |
|---|---|---|
| Frost + impact or Stone | **Shatter** | A frozen target bursts: triple damage, and its shards fly into neighbours and chill them. Only chilled, it cracks for half as much |
| Frost + Fire | **Thaw** | A burst of steam. Enemies inside lose sight of their target, and the victim is left **Soaked** |
| Frost + Storm | **Superconduct** | The lightning ignores wards |
| Frost + Void | **Stasis** | The target drops out of time for 1.5 s. Everything that hits it is stored and lands at once at 130 % |
| Fire + Storm | **Flashover** | The flame rides the arc: every target the lightning reaches is set alight and bursts |
| Fire + Stone | **Slag** | Molten rock cools on the target: slow and without armour. The next Frost hit quenches it straight to frozen |
| Fire + Void | **Backdraft** | All remaining burn lands at once, and the implosion drags neighbours in |
| Storm + Stone | **Magnetise** | For 4 s projectiles bend towards the target, and other enemies near it are yanked against it |
| Storm + Void | **Blackout** | Its ward discharges into its owner and its casting is silenced for 2 s |
| Stone + Void | **Deadfall** | Lifted, then dropped at many times its weight. A shock ring knocks others down |

**Soaked** is the prime of Tide. The naga applies it at will; the wolf gets it alone from Thaw, from the lake and from melted ice.

| Soaked + | Reaction | What happens |
|---|---|---|
| Storm | **Fork** | +50 % damage, and the lightning forks to everyone within 6 m. Every soaked enemy it reaches forks it again, once each |
| Frost | **Flash Freeze** | Frozen at once, no stacks needed |
| Stone | **Mire** | The ground under the target turns to mud: a slowing, rooting pool |
| Void | **Undertow** | Soaked enemies are pulled together |
| Fire | **Scald** | A burst of steam: light damage to all around, and they lose sight of their target. The victim is dry again |
| Life and Death | **Floodplain** | The water carries it: every enemy in the same water withers, every ally in it is mended, and reeds spring up |

**With the heron's Wither** (party combinations)

| Wither + | Reaction | What happens |
|---|---|---|
| Fire | **Pyre** | The withered body goes up like dry reed: all stacks burn off in one burst. If it dies, a small firebird rises from the ash and mends the party |
| Storm | **Galvanise** | Lightning through dying flesh: the stacks jump along the arc to every target hit |
| Frost | **Winterkill** | Stacks stop running out while it is cold; a Shatter then sprays them onto neighbours |
| Stone or impact | **Open Wound** | Stacks double, up to eight. The prime stays, but the same victim can be torn open only once every 3 s |
| Void | **Reap** | The withering is torn out and heals the party |

**On the ground.** Spells leave surfaces that react too: Fire melts an ice ribbon into a puddle, Storm electrifies puddles and shallows, Frost freezes water so that it can be walked on, Fire sets a Reedbed ablaze, Storm or Fire bursts an Obelisk into shards.

**Wards have an element.** A caster's ward carries its owner's attunement as a prime, so the right answer reacts with the ward and strips it twice as fast. Reading the enemy matters.

**The dance** [D]

- **Afterglow.** For 1.2 s after a shift the old element still clings to the wolf. The first spell cast in that time carries both elements: it primes with the old one and hits with the new one, so a single spell can cause the pair's reaction.
- **Cadence.** Every reaction between two of the wolf's own elements adds a step, up to five. Steps fade 6 s after the last one. Each step gives 6 mana back and makes shifts and casts 6 % quicker. At five steps his fur carries all five colours, and the next ritual starts with its first sigil already inscribed.
- A target can react again 0.4 s after its last reaction. No reaction can trigger itself.

Lines the player should discover, and the game should reward: Ice Lance, Comet, Arc (chill, thaw to soaked, fork). Comet, Boulder, Rime Fan, Quakestep (burn, slag, quench to frozen, shatter). Riftwalk behind a caster, Null Dart, Boltstep (hollow, blackout). Glissade through a pack, Phoenix Rush back over the ice, Boltstep home (chill all, soak all, fork all). With the party: Tidehook, Constrict, Ice Lance (dragged in, held and soaked, flash frozen, and the next squeeze shatters).

**Teaching it.** Each reaction shows its name once at the target, in the world. When the cursor is on a primed target, the attunement wheel marks the elements that would react and names the reaction. Companions under AI prefer spells that complete a prime, and call it out.

**Rituals** react as well: a cataclysm triggers reactions with every prime its victims carry, and leaves the primes of its own elements on the survivors.

## Controls

| Input | PC |
|---|---|
| Move | W A S D, relative to the camera |
| Aim | mouse cursor on the world; soft assist snaps to a target within 1.2 m of the cursor ray |
| Camera | hold right mouse to orbit, wheel to zoom from shoulder to overhead |
| Basic attack | left mouse, hold to repeat. Costs nothing, returns a little mana per hit |
| Spells | 1 2 3 4, cast at the cursor on press |
| Attunement | Q E R T F (wolf) |
| Signature | Q: Bulwark (minotaur), Pour (naga), Crossing (heron) |
| Ward | hold Left Shift to commit mana |
| Call Bulwark | middle mouse button or B: the minotaur raises Bulwark at the cursor, whoever you control |
| Stance | Tab: tactical to strategic and back |
| Party | Z X C V or click a portrait: control wolf, minotaur, naga, heron |
| Pause | Space |
| Interact, map, help | G, M, H |

The phone uses the same commands through the HUD in `VISUAL.md`. No rule may depend on having a mouse.

While paused the camera, party selection and orders still work, as in Origins: click ground to move, an enemy to attack, or a spell key and then a target. Each character holds up to three queued orders, shown in the world. They run on unpause.

## Resources

Values are starting points and live in one data file.

| | Health | Mana | Mana per s | Ward capacity (health) | Commit rate (mana per s) |
|---|---|---|---|---|---|
| Wolf | 100 | 140 | 8 | 40 | 70 |
| Minotaur | 170 | 110 | 6 | 60 | 60 |
| Naga | 95 | 190 | 12 | 35 | 80 |
| Heron | 75 | 150 | 9 | 30 | 70 |

- **Ward.** Holding the key moves mana into the ward at exactly 2 mana per point. It absorbs all damage before health. It keeps its charge and leaks slowly only out of combat. No refund. You may move while charging, not cast. When it breaks there is a visible burst and 1.2 s before it can take charge again. Enemy casters use the same rule and the same visual language.
- **Bulwark.** Aim, then raise: a curved wall 100° wide with a 2.6 m radius, up to 14 m away, facing the aim direction, for 1.2 s. It stops anything that crosses it from the front, for either ally behind it. It costs 0.25 mana per point absorbed and nothing if it catches nothing. Cooldown 2.2 s. Absorbing in the first 0.18 s is a perfect block: projectiles go back to the sender. It ends if his mana runs out.
- A fallen companion gets up at 30 % health when the fight ends. If the whole party falls, restart at the last waystone.

## Attunement shift

0.7 s, upper body only, movement continues at full speed. The new spells are available after 0.25 s. Fur, eyes, ward tint, hand light, HUD and footstep effects cross over during the shift, travelling from the chest outward. Every element has its own gesture, sound and VFX. 0.35 s minimum between shifts. Shifting is also allowed inside a ritual.

## Tactical spells

Cast points are 0.12 to 0.35 s. Cooldowns 1.5 to 12 s, mana 8 to 35. All can be cast while moving unless noted.

| | 1 | 2 | 3 | 4: mobility |
|---|---|---|---|---|
| Frost | **Ice Lance**: fast piercing shard | **Rime Fan**: wide freezing cone | **Hail Crown**: orbiting shards that fire themselves at enemies | **Glissade**: slide 10 m on a ribbon of ice. The ribbon stays 5 s: allies run faster on it, enemies slip and chill. Crosses water |
| Fire | **Cinder Trio**: three curving bolts | **Flame Lash**: whip arc in front | **Comet**: falling fireball | **Phoenix Rush**: burst forward in flight as a firebird, through enemies, leaving burning ground |
| Storm | **Arc**: instant chain lightning | **Thunderclap** (impact): ring that throws enemies back | **Ball Lightning**: slow orb that zaps what it passes | **Boltstep**: become lightning and strike where you aim, up to 14 m. Landing on a Soaked or Charged enemy, or on your Ball Lightning, lets you go again at once, three times at most |
| Stone | **Boulder** (impact): heavy throw, big stagger | **Spine Ridge** (impact): spikes running along the ground | **Obelisk**: pillar that blocks shots; cast again to launch it (impact) | **Quakestep** (impact): a slab of ground throws you in a high 9 m arc, over walls and heads; the landing staggers all around |
| Void | **Null Dart**: drains mana and wards into you | **Gravity Well**: pulls enemies in | **Eclipse**: sustained beam that ramps up | **Riftwalk**: teleport 9 m through anything, bursts at both ends. Cast again within 3 s to return |
| Minotaur | **Magma Maul** (impact): molten cleave | **Kiln Roar**: draws enemies to him, burning aura | **Slag Barrage**: arcing molten rocks | **Horn Charge** (impact): rush that carries enemies |
| Naga | **Tidehook**: line of water that soaks and drags in | **Riptide**: rolling wave, ride it to move | **Constrict** (impact): she coils her own body around an enemy and crushes it | **Mirrorpool**: pool under mist that restores mana and echoes spells |
| Heron | **Pinions**: fan of feathers that wither or mend | **Reedbed**: a stand of pale reeds that withers or mends | **Stillpoint**: wait, then one perfect strike | **Moult**: big heal and cleanse; the shed feathers strike an enemy |

Slot 4 is always the wolf's mobility spell, so the hand learns one key. Mobility cooldowns are 4 to 6 s and separate per attunement: five different dashes in a row are possible for someone who dances. Each moves differently (slide, flight, strike, leap, blink), passes attacks for its first 0.2 s, and can be used while a shift is playing.

## Strategic casting: rituals

1. **Plant** (Tab, 1.2 s). The caster drops into the ritual pose, a circle is carved outward, the camera rises to a high view of the battlefield. The caster is rooted. The ward can still be charged. Tab again leaves in 0.6 s and loses what was inscribed.
2. **Inscribe** (1 2 3 4, 0.45 s each, up to five). Every sigil takes the caster's current attunement, so the wolf can mix elements. Each costs 16 mana and visibly adds a ring, a light and a layer of sound.

   | Key | Sigil | Adds |
   |---|---|---|
   | 1 | **Strike** | impact damage |
   | 2 | **Bind** | hold: root, freeze, pull or stagger, by element |
   | 3 | **Dwell** | the effect stays on the ground and keeps working |
   | 4 | **Echo** | it happens again: more waves, wider reach |

3. **Draw.** With at least one sigil inscribed, drag on the ground. The stroke is the spell's real footprint in the world.

   | Stroke | Form |
   |---|---|
   | tap or tiny stroke | **Pillar**: everything lands on one point |
   | straight line | **Rift**: opens along the line |
   | open curve | **Wave**: a front that sweeps outward from the curve |
   | closed loop | **Field**: fills the shape you drew |
   | zigzag | **Chain**: strikes each corner in turn |
   | spiral | **Vortex**: drags everything to the centre |

   The recognised form is named and previewed while drawing. Stroke length is limited by the number of sigils. Damage is spread over the footprint, so a small shape hits harder.
4. **Release.** 1.2 to 2.5 s of gathering, the strike, then the aftermath. The caster is free to move once the strike lands. Ritual cooldown 14 s per character.

**Effect from the combination.** Count sigils per element. The most common element is dominant, ties go to the first inscribed. The second most common is the undertone. The pair names the cataclysm and picks its visual recipe; sigil counts set its behaviour; the stroke sets its footprint. All five elements at once is Confluence.

| | Frost | Fire | Storm | Stone | Void |
|---|---|---|---|---|---|
| **Frost** | Long Winter | Steamburst | Whiteout | Glacier's Teeth | Dead Star |
| **Fire** | | Sunfall | Firestorm | Caldera | Black Sun |
| **Storm** | | | Heaven's Verdict | Lodestone | Null Tempest |
| **Stone** | | | | Mountain's Wake | Gravemaw |
| **Void** | | | | | Event Horizon |

The naga's Spring Tide and the heron's Last Autumn, Second Spring and The Turning are described in their own sections. The minotaur's Fire ritual is Sunfall with his own molten dressing. Heavy damage that gets past the ward knocks out the last sigil, so a ritual needs protection. That is what the party is for.

## Enemies [D]

The Ashen: raiders and mages who are draining the valley.

| | Role |
|---|---|
| Reaver | melee, circles, lunges |
| Bowman | keeps distance, telegraphed arrows |
| Brute | slow, heavy blows that empty wards |
| Hexer | **spellcaster**: elemental bolts and hexes, charges a ward when threatened, repositions |
| Ritualist | **spellcaster**: plants a circle, draws a visible shape on the ground, releases a cataclysm unless interrupted |
| The Magister | boss: shifts attunement as the wolf does, uses both stances, three phases |

Every enemy attack has a readable tell. Projectiles are dodgeable and can be stopped by Bulwark.

## Companions

Under AI control they follow in formation, stay out of the player's aim line, focus what threatens the party, charge wards under fire and use their spells sensibly. The minotaur raises Bulwark against the biggest incoming threat with a human reaction time and some error. The naga feeds mana and holds casters, the heron heals below 50 % and otherwise plays both sides of her coin. They do not plant rituals by themselves. A companion left in a circle holds it.

## World and arc [D]

One continuous valley of about 500 by 500 m, without loading screens: heather moor (start), birch wood, drowned abbey at a lake, standing stones on a ridge, a burnt scar, a snowy pass. Four **anchors**, each held by an encounter with at least one caster, plus patrols and small camps between them. Breaking all four opens the keep, where the Magister waits. Waystones restore the party, save progress and become the restart point. Map, compass and a short quest line lead the way. The four talk to each other in short lines at places and moments. Twenty to thirty minutes from start to end, freely explorable afterwards.

## Out of scope for this prototype

Levels, loot, inventory, shops, dialogue trees, multiplayer, voice acting. Do not show controls for them.

## Performance targets [D]

PC with a mid-range GPU: 60 fps at 1080p. A recent mid-range phone: 30 fps or better in landscape at reduced quality, first load under 25 MB. Quality tiers are chosen automatically and can be changed.
