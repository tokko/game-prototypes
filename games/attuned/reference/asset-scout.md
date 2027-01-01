# Asset scout

2026-12-31. Read-only scan: no asset was copied or changed. **[D]** marks a reversible choice made here. Companion file: `retarget-map.json`.

Path roots used below:

| Root | Folder |
|---|---|
| `GP` | `L:/Work/ai_projects/game-prototypes/games` |
| `STAGE` | `L:/Work/ai_projects/game-prototypes-staging` |
| `AP` | `L:/Work/ai_projects/asset-pipeline/candidates` |

## Summary

- Motion: UAL1 + UAL2 (CC0), 86 clips on one 65-bone skeleton. All three party models retarget onto it.
- Enemy bodies: Quaternius base bodies and fantasy outfits (CC0), same 65 bones. No retarget needed.
- Stone, walls, ruins: KayKit Dungeon (CC0), Tevy chapel, wall and tree (CC0), our own mossy rocks.
- Gaps: strafe, backpedal, bow, two-handed cast, natural trees, reeds, heather, snow, heron model, party-sized weapons.
- Browser: headless Chrome renders WebGL 2 on the RTX 3090.

## Traps to fix in the build

1. **Character Mask maps are not glTF ORM.** Stored RGBA is metal, AO, 0, smoothness. Blender's glTF export hands this file to `metallicRoughnessTexture`, so metalness reads 0 and roughness reads AO. Repack to R = AO, G = 1 - smoothness, B = metal before export.
2. **Character hair exports as `alphaMode: BLEND`, single sided.** Set `alphaTest = 0.5`, `transparent = false`. Keep single sided (each card is two shells).
3. **Party size.** A straight GLB export with 2K PNG is 33.1 / 34.9 / 32.4 MB (wolf / minotaur / naga). The phone budget is 25 MB in total. Measured on temp copies:

   | Export | Wolf | Minotaur | Naga | Sum |
   |---|---|---|---|---|
   | 1K WebP q85 | 6.03 MB | 7.38 MB | 4.78 MB | 18.2 MB |
   | 1K WebP q85 + Draco | 1.51 MB | 1.76 MB | 1.65 MB | **4.9 MB** |

   [D] Ship 1K WebP + Draco. Needs `DRACOLoader` and the decoder files (`GP/necromancer/node_modules/three/examples/jsm/libs/draco/`). Loading these in three.js is untested.
4. **UAL clips carry translation and scale tracks for every bone.** On any body but the mannequin, keep rotation tracks plus `pelvis` translation only, or the body is stretched to male mannequin proportions. Female base: rest translations differ from UAL by up to 83 mm.
5. **Party triangles:** 91,720 / 101,662 / 98,888, about 292k before enemies. No LODs exist.

## 1. Humanoid motion

Files: `GP/necromancer/asset-sources/animations/quaternius/UAL1_Standard.glb` (7,618,436 B) and `UAL2_Standard.glb` (8,091,444 B). Licence: CC0 1.0, `LICENSE-UAL1.txt` and `LICENSE-UAL2.txt` beside them. Identical copies are in `GP/arcane-duel/assets/hero/motion/` (same SHA-256). Each holds a 13,744-triangle mannequin. Clips are in place: `root` and horizontal travel do not move the character. 30 fps. All lengths in seconds.

### UAL1, 43 clips

A_TPose 2.500, Crouch_Fwd_Loop 2.000, Crouch_Idle_Loop 2.933, Dance_Loop 1.000, Death01 2.400, Driving_Loop 1.667, Fixing_Kneeling 5.200, Hit_Chest 0.333, Hit_Head 0.433, Idle_Loop 2.500, Idle_Talking_Loop 2.933, Idle_Torch_Loop 1.267, Interact 2.000, Jog_Fwd_Loop 0.933, Jump_Land 1.267, Jump_Loop 2.500, Jump_Start 1.333, PickUp_Table 0.833, Pistol_Aim_Down 0.167, Pistol_Aim_Neutral 0.167, Pistol_Aim_Up 0.167, Pistol_Idle_Loop 1.667, Pistol_Reload 1.667, Pistol_Shoot 0.633, Punch_Cross 1.000, Punch_Jab 0.867, Push_Loop 2.667, Roll 1.467, Sitting_Enter 1.300, Sitting_Exit 1.033, Sitting_Idle_Loop 1.667, Sitting_Talking_Loop 2.933, Spell_Simple_Enter 0.533, Spell_Simple_Exit 0.433, Spell_Simple_Idle_Loop 2.100, Spell_Simple_Shoot 0.500, Sprint_Loop 0.667, Swim_Fwd_Loop 1.333, Swim_Idle_Loop 3.333, Sword_Attack 1.533, Sword_Idle 1.667, Walk_Formal_Loop 1.333, Walk_Loop 1.333.

### UAL2, 43 clips

A_TPose 2.500, Chest_Open 1.367, ClimbUp_1m 0.667, Consume 1.333, Farm_Harvest 2.500, Farm_PlantSeed 2.767, Farm_Watering 3.800, Hit_Knockback 0.833, Idle_FoldArms_Loop 2.500, Idle_Lantern_Loop 2.500, Idle_No_Loop 2.500, Idle_Rail_Call 2.500, Idle_Rail_Loop 2.500, Idle_Shield_Break 1.067, Idle_Shield_Loop 2.500, Idle_TalkingPhone_Loop 2.933, LayToIdle 1.533, Melee_Hook 0.467, Melee_Hook_Rec 0.600, NinjaJump_Idle_Loop 2.000, NinjaJump_Land 1.267, NinjaJump_Start 0.967, OverhandThrow 1.333, Shield_Dash 1.100, Shield_OneShot 0.833, Slide_Exit 0.500, Slide_Loop 2.000, Slide_Start 0.833, Sword_Block 1.233, Sword_Dash 1.567, Sword_Heavy_Combo 4.333, Sword_Regular_A 0.433, Sword_Regular_A_Rec 0.967, Sword_Regular_B 0.533, Sword_Regular_B_Rec 1.033, Sword_Regular_C 2.000, Sword_Regular_Combo 3.000, TreeChopping_Loop 0.967, Walk_Carry_Loop 2.000, Yes 2.500, Zombie_Idle_Loop 1.333, Zombie_Scratch 1.800, Zombie_Walk_Fwd_Loop 1.333.

### Which clip for what

Checked on rendered frames of the mannequin.

| Need | Clips | Note |
|---|---|---|
| Idle | Idle_Loop, Sword_Idle, Idle_Shield_Loop (minotaur guard), Idle_Lantern_Loop (right hand up) | |
| Walk | Walk_Loop (0.98 m/s), Walk_Formal_Loop (0.98), Crouch_Fwd_Loop (0.72) | |
| Run | Jog_Fwd_Loop (about 5.9 m/s), Sprint_Loop (about 8.9 m/s) | few stance frames, tune speed by eye |
| Strafe, backpedal | **none** | [D] turn hips toward movement, counter-rotate `spine_01` to `spine_03` toward aim; play Walk in reverse to back up |
| One-handed cast | Spell_Simple_Enter, Idle_Loop, Shoot, Exit; OverhandThrow | Spell_Simple uses the **left** hand; OverhandThrow the right |
| Two-handed cast | **none made for it** | [D] upper body of Pistol_Idle_Loop / Pistol_Shoot (both hands at chest) for channels; upper body of Push_Loop for big shoves |
| Planting a ritual | Fixing_Kneeling (kneel), Farm_PlantSeed | |
| Hit | Hit_Chest, Hit_Head | |
| Stagger | Idle_Shield_Break; Hit_Knockback then LayToIdle | Hit_Knockback ends lying down |
| Death | Death01; Hit_Knockback as second | |
| Melee | Sword_Regular_A + A_Rec, B + B_Rec, C, Combo; Sword_Heavy_Combo (brute); Sword_Attack; Melee_Hook + Rec; Punch_Jab, Punch_Cross; Zombie_Scratch (claws) | |
| Dashes and leaps | Sword_Dash, Shield_Dash (Horn Charge), Roll, NinjaJump_Start / Idle / Land (Quakestep), Slide_Start / Loop / Exit (Glissade; seated slide) | |
| Shield | Idle_Shield_Loop, Shield_OneShot, Sword_Block | left arm |
| Bow | **none** | [D] bow arm: left arm from Spell_Simple_Idle_Loop; draw arm posed in code; string and limbs driven from `bow.glb` (section 3) |

Untested alternative for strafe and backpedal: KayKit characters (CC0, in `STAGE`) have Running_Strafe_Left/Right 0.8 s, Walking_Backwards 1.067 s, Spellcasting, Spellcast_Raise/Shoot/Long and 2H crossbow clips. Their 41-bone chibi skeleton needs its own retarget map.

### Skeleton and rest pose

65 bones. Rest is a T-pose, palms down, facing +Z, character's left at +X, metres, mannequin about 1.82 m. Bind pose equals the node default pose. Every bone's local rotation and translation is in `retarget-map.json` under `source.bones`.

| Bone(s) | Parent | World head at rest (x, y, z) |
|---|---|---|
| root | Armature | 0, 0, 0 |
| pelvis | root | 0, 0.917, -0.050 |
| spine_01, spine_02, spine_03 | pelvis, chain | y 1.051, 1.174, 1.315 |
| neck_01, Head | spine_03, chain | y 1.488, 1.569 |
| clavicle_l/r | spine_03 | ±0.019, 1.458, 0.071 |
| upperarm_l/r, lowerarm_l/r, hand_l/r | chain | x ±0.192, ±0.466, ±0.739 at y 1.441 |
| thumb_01..03, index_01..03, middle_01..03, ring_01..03, pinky_01..03, each + `_04_leaf`, `_l`/`_r` | hand | 40 bones |
| thigh_l/r, calf_l/r, foot_l/r | pelvis, chain | x ±0.089 at y 0.932, 0.532, 0.104 |
| ball_l/r, ball_leaf_l/r | foot, ball | y 0.015, z 0.113, 0.192 |

## 2. Humanoid bodies and outfits for enemies

### Usable

All CC0 1.0 by Quaternius and on the UAL bone names (65) unless noted.

| Asset | Path | Triangles | Bones | Textures | Size | Licence text |
|---|---|---|---|---|---|---|
| Male base | `GP/necromancer/asset-sources/characters/quaternius/Superhero_Male_FullBody.gltf` | 14,318 | 65 | 2048 x5, 256 x2 | 15.5 MB | `LICENSE-BASE.txt` beside it |
| Female base | `GP/arcane-duel/assets/hero/base/Superhero_Female_FullBody.gltf` | 15,060 | 65 | 2048 x2, 256 x1 | 4.1 MB | `../LICENSE-base.txt` |
| Female Ranger parts (Arms, Body, Legs, Feet) | `GP/arcane-duel/assets/hero/outfit/` | 23,454 | 65 | 4096 and 2048, base colour only | about 6.6 MB per part with shared maps | `../LICENSE-outfit.txt` |
| Hair_Long | `GP/arcane-duel/assets/hero/hair/` | 2,906 | 65 | 2048 | 1.9 MB | `../LICENSE-base.txt` |
| Male_Ranger (hood, pauldron) | `STAGE/arcane-duel-motion-downloads/modular-character-outfits-fantasy/Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/` | 26,982 | 65 | 4096 x3, 2048 x3 | 40 MB | `License_Standard.txt` at pack root |
| Male_Peasant | same folder | 12,894 | 65 | 4096 x3, 2048 x3 | 38 MB | same |
| Female_Ranger, Female_Peasant | same folder | 26,966 / 13,568 | 65 | 4096 | 41 / 30 MB | same |
| Hair, beard, eyebrows (rigged to Head) | `STAGE/.../universal-base-characters/Universal Base Characters[Standard]/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/` | 830 to 3,284 | 65 | 2048 | 6 to 7 MB | `License_Standard.txt` |
| Uniformed male (our repaint of the base) | `GP/necromancer/public/assets/soldier.glb` | 14,318 | 65 | 1024, 256 | 0.57 MB | `credits.html` beside it (CC0 source) |
| Arcane heroine (our derivative of the female base) | `GP/arcane-duel/assets/visual-hero/arcane-heroine.glb` | 97,420 | 71 = 65 + 6 `robe_*` | 2048 x3, 256 | 7.9 MB | our work; base licence in `assets/hero/` |
| Trench coat (Kasper Olesen, CC0) | `GP/necromancer/asset-sources/clothing/character-creator/clothing_trenchcoat.glb` | 4,480 | 53 (51 UAL names; adds `Root`, `head`) | 1024x800 | 1.0 MB | source link in `asset-sources/README.md` |

The outfits have no face. Take the head from the base body (keep triangles weighted to `Head` / `neck_01`). Resize outfit textures to 1024.

[D] Enemy recipes:

| Enemy | Build | Weapon (KayKit, CC0) |
|---|---|---|
| Reaver | male base head + Male_Peasant | sword_1handed or axe_1handed |
| Bowman | Male_Ranger | our `bow.glb` |
| Brute | Male_Peasant scaled 1.25 | axe_2handed |
| Hexer | female base + Female_Ranger + Hair_Long | wand |
| Ritualist | Male_Ranger with hood + trench coat | staff, spellbook_open |
| Magister | arcane heroine, recoloured, scaled 1.15 | staff |

### Not used

| Asset | Why |
|---|---|
| `GP/arcane-duel/assets/roster/*` fighters (arcane-knight, barbarian, aristocratic-fencer, swashbuckler, dark-elf) | Origin is known: our ImageGen sheets, TRELLIS.2 meshes, our Blender work (`AP/arcane-duel-fighters-20261203/`, `AP/trellis-studio-trial-20261203/`). Legally ours, but the user's playtest rejected them and no repair was accepted (`POSTMORTEM-HANDOFF.md`). Generator model licence terms were not checked here. arcane-knight: 38,704 tri, 71 bones (UAL + robe), 19.9 MB. The other four: 27k to 265k tri, 42 bones, not UAL, 10 to 16 MB |
| `roster/enemy-knight.glb`, `visual-soldier/soldier.glb` | Our own work (`visual-soldier/SOURCE.txt`), clean, 29,098 / 24,994 tri, but 42 bones, only idle and walk |
| `arcane-duel/assets/unirig-characters`, `fidelity` | Unaccepted candidates, not UAL (player.glb is 71-bone but rejected) |
| `fullplate-knight.glb` | 446 tri, 14 bones. CC0 is claimed in `reference/soldier-asset.md` but no creator licence text is stored; `fullplate-knight-source.txt` covers only a photo texture. Treated as unclear |
| vinish.dev musket, sabres | CC BY 4.0, outside "CC0 or our own" |
| Quaternius Horse | clean, not needed |

## 3. Props and environment

| Asset | Path | Content | Triangles | Size | Licence |
|---|---|---|---|---|---|
| KayKit Dungeon Remastered | `STAGE/arcane-duel-prop-downloads/dungeon-pack/KayKit-Dungeon-Remastered-1.0-b0ca.../addons/kaykit_dungeon_remastered/Assets/gltf/` | 203 GLBs: about 35 wall and wall-stair pieces (broken, cracked, arched, arched window, doorway), pillar 1.5x4x1.5 m, column, rubble_half 4x3.5x3 m, rubble_large 8x3.5x3 m, barrier, stairs, floors, banners, barrels, candles, chests | 44 to 800 each | 20 to 80 KB each, 9 MB all; one shared 1024 atlas | CC0, `LICENSE.txt` one level up |
| KayKit Adventurers accessories | `.../character-pack/.../Assets/gltf/` | sword, axe, dagger, staff, wand, spellbook, shields, crossbow, arrow, quiver | 52 to 800 | about 30 to 55 KB | CC0, `LICENSE.txt` |
| Tevy chapel | `GP/necromancer/public/assets/chapel-ruin.glb`; intact LODs in `asset-sources/environment/tevy/` | ruined chapel (drowned abbey anchor) | 9,734 (LOD2 3,722) | 763 KB / 189 KB | CC0, `credits.html` |
| Tevy dry-stone wall | same folders, `stone-wall-lod0/lod2.glb` | low mossy wall | 14,900 / 288 | 753 / 52 KB | CC0 |
| Tevy leafless tree | `spooky-tree-lod1/lod2.glb` | dead tree (burnt scar) | 17,361 / 408 | 561 / 67 KB | CC0 |
| Tevy brazier, crate, cannon | `asset-sources/props/tevy/` | camp dressing | 1,580 to 7,844 | 88 to 942 KB | CC0 |
| Our rocks | `GP/halcyon-drift/explorer/assets/models/verdant/rocks.glb` | `rock_a` boulder 3.0x1.7x2.3 m, `rock_b` slab 4.6x1.1x3.0 m, `rock_c` standing stone 1.9x2.0x1.7 m, each LOD0 720 / LOD1 170 tri, mossy, fits the look | 2,670 all | 774 KB | our work, no licence file |
| Our ground plants | `.../verdant/flora_ground.glb` | `grass_clump` 56/12, `tuft_clump` 60/8, `fern_curl` 500/48, `shrub_berry` 796/80 tri (LOD0/LOD1). `bloom_lantern` looks alien | 2,202 all | 753 KB | our work |
| Kenney pine | `GP/transforming-mech/assets/pine.glb` | very low-poly pine, far distance only | 78 | 7 KB | CC0, `kenney-nature-license.txt` |
| Poly Haven maps | `GP/necromancer/asset-sources/environment/poly-haven/` | grass_ground, mossy_stone_wall, red_dirt_mud_01 (1K diff, normal, ARM); overcast sky 1K EXR (5 MB; `public/assets/overcast.webp` is 8 KB) | | 0.4 to 1.3 MB per map | CC0, see `asset-sources/README.md` |
| Our bow | `GP/stealth-archer/assets/bow.glb` | rigid hierarchy with limb pivots and string anchors, span 1.48 m | 14,084 | 449 KB | our work |

KayKit weapons are sized for its chibi characters (3.3 to 3.4 units tall): rescale to the hand.

Tevy GLBs need `MeshoptDecoder` and `KTX2Loader` with the Basis transcoder (both under `GP/necromancer/node_modules/three/examples/jsm/libs/`). Halcyon GLBs use `EXT_texture_webp`.

Rejected: Halcyon `flora_trees.glb` and `flora_fungi.glb` (alien shapes), checked by render.

Secondary, not inspected: `L:/Work/ai_projects/arcanor/Saved/ImportSource/` holds barrel, crate, lantern, cart and stall FBX plus stone and brick maps, stated CC0 (Quaternius, Poly Haven) in `arcanor/README.md`.

VFX and sound (all CC0): Kenney smoke `GP/transforming-mech/assets/puff.png`; Kenney `.ogg` files in the same folder.

## 4. Our characters

Sources: `AP/elemental-sorcerers-20261231/{werewolf/Werewolf,minotaur/Minotaur,naga/Naga}.blend`. Inspected with `--disable-autoexec`; SHA-256 unchanged afterwards. No animation clips. Maps are external PNG in `tex/`.

| | Wolf | Minotaur | Naga |
|---|---|---|---|
| Triangles (body, hair, outfit, tail) | 51,174 / 18,240 / 22,306 | 46,266 / 25,552 / 29,844 | 47,336 / none / 43,388 / 8,164 |
| Bones | 99 | 98 | 207 (tail 26, crest 89, skirt 32) |
| Height | 2.30 m | 2.75 m | 2.27 m |
| Hips height, scale vs UAL | 1.20 m, 1.309 | 1.36 m, 1.484 | 1.30 m, 1.418 |
| Mapped bones | 53 | 53 | 45 (no legs) |
| Walk speed at rate 1 | 0.99 m/s | 1.16 m/s | n/a |
| Sockets | `Cast_L`, `Cast_R`, `Cast_Chest` | same | same |
| Emission map | no | skin and outfit | no |

All use names `Root, Hips, Spine, Chest, UpperChest, Neck, Head, Shoulder_L, UpperArm_L, LowerArm_L, Hand_L, Index1..3_L, Middle, Ring, Little, Thumb, UpperLeg_L, LowerLeg_L, Foot_L, Toes_L`. None match UAL names, so every clip goes through the map. Sockets survive glTF export with `export_def_bones=False`.

Retarget result on rendered frames (idle, walk, jog, cast, sword, death): arms, hands, spine and digitigrade legs read correctly on wolf and minotaur.

Naga limits: the tail hangs from `Hips`, so full-body clips drag the coil. Hold `Tail_1` at its rest world rotation (tested). Death01 and Hit_Knockback drop the hips about 0.8 m on the mannequin (about 1.2 m at her scale) and push the coil under the floor. [D] Scale her pelvis translation to 0.25 (untested) and animate her death, swim, constrict and movement in code.

Known from the model notes: thighs cut through the wolf's kilt in high-knee poses; skirts, mane, charms and crest need spring chains.

No party clip exists for Constrict, ritual stance, Bulwark raise or attunement shift. Layer them in code over the retargeted clips.

## 5. Testing

- `playwright-core` 1.66.1 installed into a temp folder from the npm cache (`npm install --offline playwright-core@1.66.1`, 3 s). Node 24.12.0.
- Chrome 159.0.8154.112: `%LOCALAPPDATA%/Google/Chrome/Application/chrome.exe`.
- Flags, headless: `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.
- Unmasked renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090 (0x00002204) Direct3D11 vs_5_0 ps_5_0, D3D11)`, vendor `Google Inc. (NVIDIA)`. Driver 32.0.16.1742.
- Max texture 16384, 8x MSAA, float render targets, anisotropy, S3TC, BPTC and GPU timer queries all present.
- Phone context (844x390, DPR 3, `isMobile`, `hasTouch`): coarse pointer true, 1 touch point, WebGL 2 true.
- With no extra flags Chrome also picked the RTX 3090 on D3D11.

**GPU contention.** Other jobs share this GPU under `L:\ai-tools\gpu-lease\gpulease.cmd`. While a ComfyUI video render held the lease, creating a WebGL context took 16 to 57 s or passed a 90 s limit, `requestAnimationFrame` stalled, and Edge timed out. After the lease moved on, context creation took under 1 s and rAF ran at 60 fps.

- Check `L:/ai-tools/gpu-lease/state/lease.json` before judging frame rate; numbers taken during a render are meaningless.
- Give context creation a 90 s limit, and run every probe under a hard timeout.
- `browser.close()` took 0.3 to over 20 s. After a timeout, look for leftover `chrome.exe` with `playwright_chromiumdev_profile` in the command line and stop only your own.

Not tested: a three.js scene, frame rate under load, a real phone.
