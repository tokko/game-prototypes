# Character pipeline

Builds everything under `assets/chars` and `assets/enemies`. The contract is `ARCHITECTURE.md` 8.8, 9 and `TECH.md` 7 to 9; this file says how the scripts work and what the contract leaves open.

```
python tools/blender/build.py --kind wolf --steps model,clips       # party: wolf, minotaur, naga
python tools/blender/build.py --kind reaver --steps model,clips     # Ashen: reaver, bowman, hexer, brute, ritualist, magister
python tools/blender/build.py --kind ashen --steps clips            # the clips all Ashen share
python tools/blender/build.py --kind weapons --steps weapons        # weapons.glb
node tools/blender/check/run.mjs job.json                           # pictures and self-test, see below
```

Needs the system Python with numpy, scipy and Pillow, Blender 5.3 (`BLENDER`), Chrome (`CHROME`) and playwright-core (`PLAYWRIGHT_DIR` is the folder with its `node_modules`). Temporary files go to `ATTUNED_WORK`. The source files in `paths.py` are only read; Blender never saves.

A build repeats byte for byte, with one exception: Blender unwraps the Maul in one of two ways, so `brute.E*.glb` and `weapons.glb` have two outcomes with the same triangles.

## Files

| File | What |
| --- | --- |
| `party_kinds.py`, `party_model.py`, `party_pack.py`, `coat.py` | party: a row per character; levels, atlas and attributes; pictures; coat mask |
| `ashen_kinds.py`, `ashen_model.py`, `ashen_paint.py`, `gear/<kind>.py`, `palette.py` | Ashen: a row per type; body parts, gear, atlas, levels; painting; the modelled gear; material classes |
| `weapon_shapes.py`, `weapons_model.py` | weapons, also baked into the gear of E2 |
| `naga_tail.py` | measures `naga.tail.json`; part of the naga's `model` step |
| `lib/` | mesh tools, modelling kit (`forge.py`), unwrapping, level reduction, brushes, GLB files |
| `motion/keys.py`, `solve.py`, `gait.py`, `rig.py`, `pack.py` | poses in named channels (listed in `keys.py`), solver for any two-armed rig, feet of walk and run, skeletons, file writer |
| `motion/clips/` | the clip tables: `common.py` for every body, `ashen.py`, and one per character; `two_hands.py` for stances the shared tables would undo |
| `check/` | page, stand-in paint, reference sampler, self-test |

## Adding a character

- **Party**: a row in `party_kinds.py`, then `motion/clips/<kind>.py` with a `clips()` that returns `{name: clip}`; start from a stance and `common.reactions(stand, lie)` and `common.party(stand, lie)`. The solver skips legs a rig does not have; the tail is not its business. The row's `motion` says how thick sole, paw, claw and elbow are (`motion/solve.py`).
- **Ashen**: a row in `ashen_kinds.py`, `gear/<kind>.py` with `BONES` (extra chains) and `build(kit)`, weapons in `weapon_shapes.py`, clips in `motion/clips/<kind>.py`. For a weapon give `aim` (direction of the shaft) and, where the edge or the shield face matters, `palm`. Put its outermost points into `OUTLINE`. A type that plays the reactions of `ashen.clips` goes into `SHARED`; then build the clips of `ashen` again, so its weapon stays above the ground there too. A type with its own reactions calls `common.reactions(STAND, LIE, arms)` with its own version of `ARMED` (`clips/ashen.py`).
- **Other proportions** are the row's `shape`: it scales bones and becomes the rest pose, so the clips need nothing but their own `HEIGHT`. With thick hands say with `palm` how far out the grip is.
- **Levels.** `importance` decides which pieces survive in E1 and E2. `split` thins the pieces of a weapon one by one; without it a chain eats up the triangles of the block beside it. `without` names pieces a level leaves out: rings and studs cannot be thinned below a few dozen triangles each.
- **Both hands on a shaft**: the channel `haft` puts the left hand on the shaft in the right one, so many metres further up. The shared tables move the hands one by one: give them `loose(STAND)` and what comes out to `keep_hold` (`clips/two_hands.py`). A blow that throws the left hand off the shaft needs a way round the chest, or the hand goes through it: `keep_hold` adds one.
- **Keys for one channel**: a key with `part` only bends the way of the channels it names and leaves the others alone.
- **Gaits.** A leg that does not reach its foot snaps to its toes and back. Shorten the stride, lower the hips or raise `duty` until the build no longer says `out of reach`; the self-test limits how far a foot goes in a frame. `trail` lets a long robe stream out behind, clear of the heels.
- **Casters**: `hexer.casts(stand)` and `ritualist.rituals(stand)` are gestures for any stance.
- **The ground.** `full` clips are solved with a floor: soles, hands, elbows and held weapons are lifted out of it. It mends what goes wrong between keys; a pose that needs more than a few centimetres of it looks forced, so change the key. `clip(..., floor=False)` is for clips the game lifts off the ground, `floor=True` turns it on for another layer.
- **Wrists.** The forearm takes half of the hand's turn. Where that turn passes 180 degrees the forearm flips within a frame: point the elbow elsewhere (`el`), lead the palm with `wr`, or add a key on the way.
- Add the row to `check/kinds.json`, then look at the sheets of every level and at every clip.

## Clip files

As in `ARCHITECTURE.md` 9.3, and:

- `hipsRest` is the rest position of the hips in the space of their parent. Hips positions are in that space too. A set played on a rig of another size scales `position - hipsRest` by the ratio of the rest lengths.
- The sampler position is `t / dur * (frames - 1)`; the last frame of a loop equals the first. Most loops have 15 frames per second, everything else 30, so take `frames` and `dur`, not `rate`.
- A bone without a track is at rest in that clip. `upper` and `add` clips only have tracks from `Spine` upwards.
- `add` clips hold the difference to the first frame of `idle`: `q = q_below * slerp(1, q_clip, weight)`.
- `speed` is the ground speed at which the feet do not slide; play a gait at `actual / speed`.
- For the Ashen look into `<kind>.clips` first, then into `ashen.clips`.
- `check/sampler.js` is the reference reader.

## Models

- Attributes in three.js: `_chest`, `_manet`, `_maneh` (wolf); `_glow`, `_sash` (all Ashen and weapons: what shines in, or is dyed with, the caster's element: slit, hands, orb, sash; 0 on the others, except for the carvings on the Brute's maul). The Magister has `_chest` too, over body and robes together; `_manet` and `_maneh` are not there and read as 0.
- `_chest` is 0 at the sternum, 0.70 at elbows and knees, 1 at claws and toes, up to 0.92 at the tips of the mane. Mane is where `_manet` > 0; tufts on the limbs have 0 there.
- `wolf_coat.webp` fits the UVs of the body in L0, `wolf_coat_all.webp` the atlas of L1 and L2. R veins, G iris, B fur. The material `wolf_hair` is all fur.
- L2 and E2 have no pictures: use the materials of L1 and E1 with the same name.
- **The Magister's robes** carry `_sash` 1 and take the coat of his element; the lining has 0.7, so that some of its crimson stays. Mask, collar edge and staff do not change. His trousers reach up to a closed seat below the belt, for the moments he lies on the ground; the back of the robes hangs close behind them.
- **His orbs** are the nodes `Orb_frost`, `Orb_fire`, `Orb_storm`, `Orb_stone`, `Orb_void` under the bone `Head`, in every level: plain meshes with the material of the gear, each with its origin in its middle, 0.4 m around the head, some 0.12 m tall. The clips do not move them. The palm that waits for the active one is `Shield` (left hand).
- **The naga's sockets** `Censer` (middle of the bowl, on `CharmCenser2`) and `Tail_Tip` (end of `Tail_26`) are bones added by the build (`sockets` in `party_kinds.py`); they swing with their parents and carry no weight. `Foot_L` and `Foot_R` are not bones: the game takes the hem of her skirt (`Skirt_2_4`, `Skirt_6_4`).
- **`naga.tail.json`**: for each of the 26 bones its length, the radius of the mesh at its middle, and `bellyAngle`, the direction of the belly plates in the space of the bone: `atan2(z, x)` in degrees, about the bone's own +Y. `check/tail.js` lays the tail on a curve with it. The clips have no tracks for the tail.
- **In water** the surface is 1.05 m above the origin in the clip `swim`, for all three of the party.
- The snowflake on the wolf's kilt, which the glyph quad covers: centre (0.031, 0.927, 0.238) in the rest pose, radius 0.08 m. Its cloth follows `Skirt_0_2` and `Skirt_0_3` about equally; the head of `Skirt_0_3` lies just below the centre.

## The hold (Constrict)

- `constrict_hold` has her hips straight above her origin and 1.50 m up, as TECH.md 10.3 wants them: `R + 0.40` behind the victim's axis, both facing the same way. So it does not matter whether the game puts her origin or her hips there. One pose serves all six victims.
- She leans over the victim's right shoulder. Measured from her hips (left, up, ahead): head joint -0.40, 0.44, 0.44; left wrist on the far shoulder 0.24, 0.34, 0.53; right wrist at the near arm -0.46, 0.18, 0.74. The Brute's shoulder is out of reach: there the left hand lies on his back. To close the last centimetres move the hands by IK to the victim's upper arms.
- The tail has to leave her hips on the other side, towards the victim's left, the way she came. On the right it would go through her own chest.
- In any phase of the two loops, head, neck, hood and chest stay out of every victim; the head brushes fur, collar and the Ritualist's ring (up to 1 cm). The hands sink in by up to 4 cm, the jaws by up to 5 in the bite. The Magister's `bound` swings a third less than the others' for that reason.
- `constrict_squeeze` and `constrict_bite` are made for playing on top of `constrict_hold` only: the arms give way so that the hands stay where they lie. Change the hold, and both need new hands.

## The Ritualist's backlash

`backlash` drops him to one knee and ends standing, since the game also plays it for a circle he leaves in peace. Where the ring knocks him down, the status `knockdown` does it: it overrides the clip and runs through `knockdown`, `down` and `rise`.

## Weapons

Nodes of `weapons.glb` go under the socket bones without any transform. E2 has them in its gear already.

| Type | Sockets |
| --- | --- |
| Reaver | `Weapon`: Axe, `Shield`: Shield |
| Bowman | `Weapon` (left hand): Bow, `Focus` (string hand): Arrow; the quiver is part of the gear at every level |
| Hexer | `Weapon`: HexStaff |
| Brute | `Weapon`: Maul, both hands |
| Ritualist | `Weapon`: CarvingStaff, both hands |
| Magister | `Weapon`: SornStaff |

- Shafts run along +Y, up on the thumb side; +Z is where the edge or the target is. For the shield +Z is its face. `Focus` is the axe's edge, the face of the maul, the orb of a staff, or the nock of the arrow. The point the Ritualist writes with is 0.52 m further along +Y than his `Focus`.
- `Bow_String_Upper` and `Bow_String_Lower` are bars of length 1 along +Y from the two nocks. While the string hand is behind the bow, turn and stretch both towards it; at rest they meet at z = -0.165. `stringBow` in `check/page.js` does it.
- Cloaks and coat tails hang on `Cloak_1` to `Cloak_3`, on the chest of the Reaver and the hips of the others. The clips lean them on a bowed back; springs take that as their target.

## Checking

A job file is a list of `{ "call", "args", "out"? }`; `out` ends in `.png` or `.jpg`.

```json
[{ "call": "selftest", "args": { "kind": "wolf" } },
 { "call": "models", "args": { "kind": "wolf", "views": ["front", "side", "back"] }, "out": "C:/temp/wolf.png" },
 { "call": "coats", "args": { "kind": "wolf", "level": "L0", "views": ["quarter"], "rows": [["fire"], ["frost", "fire", 0.7]] }, "out": "C:/temp/coats.png" },
 { "call": "strips", "args": { "kind": "reaver", "views": ["quarter", "game"], "items": [{ "clip": "lunge" }, { "clip": "guard_circle", "over": "walk" }] }, "out": "C:/temp/lunge.png" },
 { "call": "ground", "args": { "kind": "reaver", "items": ["fall", "rise"] } }]
```

`strips` also takes `frames`, `from` and `to` (0 to 1) for a closer look at a moment; the view `low` is the one for the ground. `on` names a bone the camera stays with and `near` its distance. An item with `"beside": { "kind", "clip", "z", "y", "phase" }` shows a second character ahead of the first and lifted by `y`, such as the victim of a hold; `phase` (0 to 1) shifts its loop. `ground` lists what goes more than 3 cm below it, how deep and when.

In `check/kinds.json`, `element` is the colour the sheets give a caster, `robeCoat` puts the wolf's coats on what has `_sash`, `nodes` are meshes of their own that every level must have, and `robe` names bones that carry more cloth than limb: what hangs on them may go into the ground.

The self-test compares the skeletons of all levels, spans of the attributes, sockets, sizes, and names, lengths, layers and release times of the clips with `src/data/clips.js`, and measures how far a planted foot slips and how far a foot turns and jumps within a thirtieth of a second in `walk` and `run` (`SNAP` in `check/selftest.js`). `snapTurn` in `check/kinds.json` lets the Bowman and the Hexer turn theirs by 40 degrees: their walk still snaps at toe-off, take the number away once it is mended. Triangles may be 2 % over TECH.md 12. It refuses left-over vertex attributes and colours, and anything but loose cloth, mane and tail more than 0.08 m below the ground, except in the clips of `LIFTED` in `check/selftest.js`: there the game lifts the origin, or it is water.
