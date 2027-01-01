# Arcane Duel v1 reference

## Prototype scope

Build a Three.js battle and duel prototype around one playable duel between an adult arcane knight and a generic armored soldier. The setting blends martial, magical, and early black-powder combat in a deliberately semi-anachronistic world. The knight wears skimpy armor and split robes. Use free assets and animations whose licenses permit the intended use, and record their source and attribution requirements before adoption.

## Combat

- Use a third-person lock-on camera with three attack and defense lines. Matching a defensive line to the incoming offensive line automatically parries during an eligible guard. A block provides protection without opening the parry's riposte opportunity. A riposte takes a deliberate player action.
- Briefly slow time when a riposte or counterattack is available. Give the player a visible cue for the actionable window.
- Let the fighter flow between melee, physical defense, magic, and ranged attacks. The off hand can cast or use an early black-powder pistol alongside a one-handed weapon or while briefly freeing that hand from a two-handed grip.
- A temporary conjured force shield absorbs physical and magical attacks. Each absorbed hit drains mana in proportion to the impact absorbed. A ward can cancel weapon recovery. Committed swings must resolve before the ward can take over.
- Tap quick cantrips to create melee openings or interrupt enemy actions. Use a short, Magicka-inspired input combination to compose a more complex spell, hold it, and release it deliberately. A counterspell is simple to cast. It requires aim and timing to intercept an incoming enemy projectile.

## Injury and duel outcomes

- Show combat condition through stance, gait, weapon handling, reactions, and sound. Keep health bars off the HUD.
- Resolve damage by hit location and damage type. An injured limb can lose function immediately. Dismemberment is possible when the weapon and hit warrant it. A decisive throat stab is fatal after a delay. An already committed attack can still land, so both fighters can die in the same exchange.
- Track bleeding and accumulated blood loss separately from immediate injury and pain. Blood loss progressively weakens fighting ability and can end the duel through incapacitation. A serious wound must let a fighter win by staying alive and defending or maintaining distance until the opponent can no longer fight effectively. This can happen without another damaging hit and applies to both fighters.
- Simulate the enemy's pain and willingness to keep fighting. An enemy can retreat, hesitate, or surrender while conscious. A surrender offers the player the choice to accept it or execute the opponent.

## Visual goal and review references

**Astra High uses the eight screenshots below as the visual goal when writing the visual spec and reviewing development screenshots.** Match the vibrant, cel-shaded, semi-realistic anime treatment, readable third-person framing, distinct silhouettes, knight and soldier wardrobe, observatory arena, and legible martial and magical effects. Use the matching image to judge a development frame's staging and readability. Use the combat requirements above to judge behavior. The screenshots are generated reference frames, and their control glyphs are illustrative.

| Screenshot | What to compare |
| --- | --- |
| [01 · Matched-line parry](01-matched-line-parry.png) | Readable blade contact and three directional cues |
| [02 · Riposte window](02-riposte-window.png) | Exposed line and visible slow-motion opportunity |
| [03 · Recovery into ward](03-recovery-ward.png) | Off-hand force shield, impact, and mana feedback |
| [04 · Cantrip interrupt](04-cantrip-interrupt.png) | Small, fast effect and a readable interrupted cast |
| [05 · Held spell combo](05-held-spell-combo.png) | Distinct held projectile and visible rune sequence |
| [06 · Counterspell intercept](06-counterspell-intercept.png) | Two readable trajectories and a clear point of interception |
| [07 · Off-hand pistol](07-off-hand-pistol.png) | Separate weapon-hand poses, powder flash and smoke |
| [08 · Surrender after injury](08-surrender-after-injury.png) | Clear yield posture, dismemberment, and both choices |

Blood-loss progression, delayed fatalities, and double kills need their own gameplay checks. The set ends on the surrender choice. [Image generation prompts](prompts.md) record the source of the visual references.
