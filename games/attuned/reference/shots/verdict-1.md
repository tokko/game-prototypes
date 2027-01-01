# Concept shots: verdict 1

Judged 2026-12-31 against the seven sheets in `reference/sheets/` and `DESIGN.md`. Scores were formed before reading the prompts or `VISUAL.md`; the prompts were read afterwards only to word the fixes.

Gate: accept at 80 or above with no identity error.

**Result: 1 accepted, 7 rejected, 2 not on disk.** Five of the rejections score 82 to 86 and fail on one identity point each. Only 02 and 04 fail on score.

| Shot | Style | Identity | Camera | Clarity | Spectacle | Score | Verdict |
|---|---|---|---|---|---|---|---|
| 01 roaming Lingmoor | 84 | 76 | 82 | 86 | 80 | **82** | reject: minotaur horns |
| 02 shift frost to fire | 80 | 84 | 55 | 88 | 90 | **79** | reject: not a game camera |
| 03 fork on phone | 86 | 74 | 88 | 92 | 90 | **86** | reject: two portraits off model |
| 04 phoenix rush | 84 | 66 | 66 | 84 | 93 | **79** | reject: wolf is charcoal grey |
| 05 wards and bulwark | 85 | 78 | 86 | 82 | 86 | **83** | reject: minotaur horns |
| 06 pause with orders | 82 | 83 | 93 | 78 | 70 | **81** | **accept** |
| 07 ritual inscribing | 86 | 80 | 84 | 84 | 88 | **84** | reject: minotaur horns |
| 08 ritual drawing | 84 | 76 | 93 | 93 | 80 | **85** | reject: minotaur horns |
| 09 black sun | | | | | | n/a | not judged: `09-black-sun.png` does not exist |
| 10 spring tide | | | | | | n/a | not judged: `10-spring-tide.png` does not exist |

Only the prompts exist for 09 and 10. No generation job was running at 18:51.

## The one fix that clears four shots

On the sheets the minotaur's horns are not a pair. His right horn curls up into a tall crescent. His left horn sweeps straight out sideways, almost level, with only the tip turned up. Both sheets show this in all twelve views. Every shot gives him two crescents instead: mirror-symmetric in 05, 07 and 08, unequal in 01 and 06. The cause is in the prompts: all of them say "long pale horns sweeping up and outwards", which describes a matching pair, and only 05 attaches `minotaur-head.png`.

**Shared horn wording** (01, 05, 07, 08 now; 06 and 09 whenever they are next generated):

- In Borran's description replace `long pale horns sweeping up and outwards` with:
  `long pale horns that are not a matching pair, exactly as on the sheet: his right horn curls up and inwards into a tall crescent; his left horn sweeps straight out sideways, almost level, as long as his head is wide, with only its tip turned up. He is seen from behind, so the level horn is on the left of the picture and the crescent on the right`
- Add to ATTACHED SHEETS (05 has the file already; point it at the back view):
  `- minotaur-head.png: Borran's horns. Copy the back view (bottom row, middle).`
- Add to AVOID: `a matching pair of horns; two crescent horns`

## Shot by shot

### 01 roaming Lingmoor: 82, reject
All four are recognisable from behind, the valley reads at once (birch wood, abbey and lake, stones, keep, smoke), and the wolf's rime prints and breath are a nice touch. No tail on wolf or minotaur, which is right.

- **What:** Borran's horns are two upturned crescents. He is the largest figure in the frame, so it shows.
- **How:** apply the shared horn wording above.
- **Why:** it is the only thing between this shot and acceptance. Smaller points that do not block: the heron's coin sits on her back (sheet: front only), the naga's back is bare scales (sheet: dark high-collared bodice), the wolf's eye is amber, and the figures are about twice the size the prompt asked for, which makes it a line-up more than a follow camera.

### 02 shift frost to fire: 79, reject
The transformation itself is exactly right: fire from the chest outward, hands and shins still frost, rime prints behind and an ember print in front, the telegraph wedge on the ground.

- **What:** the camera. The picture is key art: a low angle looking up at a wolf who faces the viewer and fills nine tenths of the frame's height.
- **How:** replace the CAMERA paragraph with:
  `The game's follow camera, exactly as the player sees it while running: 8 m behind the wolf and to his right, 3 m above the ground, pitched down 20 degrees, vertical field of view 55 degrees. A three-quarter view from behind his right shoulder: his back, his right flank, the right side of his chest and his muzzle in profile. His whole body is in frame, with ground showing under both feet and ahead of him. He stands at 40 percent of the picture's width and is no taller than 45 percent of its height. Trunks cross the whole frame as verticals.`
  Change the first Reaver from `On the right, 3 m from him` to `Ahead of him and a little to the right, 4 m further from the camera than he is, facing the camera`.
  Add to AVOID: `a hero portrait or poster; a low camera looking up at the wolf; the wolf facing the camera; the wolf taller than half the picture`.
- **Why:** it is the one frame in the set nobody would take for gameplay, and the prompt's own 55 percent limit was ignored. From behind the shoulder the flame column and the coat border still read in profile.

### 03 fork on phone: 86, reject
The best picture in the set for clarity: the wave, the soaked enemies, the forking bolt with its reflections, the word FORK, and a believable thumb layout. Wolf and naga are on model.

- **What:** two of the four portraits are different animals. The minotaur is a tan bull with short matching horns (sheet: black-brown hide, black mane, orange eyes, long pale unmatched horns). The heron is an all-white egret with a white crest (sheet: grey, with a black eye stripe and black crest plumes).
- **How:** add to ATTACHED SHEETS: `- minotaur-head.png and heron-body.png: only for the second and fourth portrait in the interface.`
  Replace the first PHONE INTERFACE bullet with:
  `Top left: four round portraits in a row at y 8, x 9, 16, 23 and 30, each a small painted head copied from its sheet, with three tiny bars under it. First, Varn in his Storm coat, with a gold ring. Second, Borran: a black-brown bull head with a shaggy black mane, small glowing orange eyes and long pale horns that do not match (one tall crescent, one sweeping out level). Third, Ysra: a jade cobra head with an open pale hood and a bronze earring. Fourth, Hernshaw: a grey heron, grey-white head and neck, a black stripe over the amber eye running back into long thin black crest plumes, a horn-yellow beak.`
  Add to AVOID: `a brown or tan bull; a white egret; a white crest`.
  Better still, run it as an edit: attach the current picture and ask for the same image with only those two portraits repainted.
- **Why:** the party frame is on screen in every real screenshot, and here it contradicts 06 and 08. Everything else should be kept. Minor: the bottom bars cover the wolf's feet.

### 04 phoenix rush: 79, reject
The most spectacular frame: the firebird, the steam wall where it crosses the ice, the frozen Reaver waiting at the end of the ribbon.

- **What:** the wolf inside the bird is charcoal grey with red veins. He matches neither the white sheet nor the ember orange-brown Fire coat of 02, 07 and 08, and reads as a different wolf.
- **How:** in ATTACHED SHEETS replace `which show as a dark profile inside the fire` with `which stay fully readable inside the fire`.
  In THE WOLF AND THE FIREBIRD replace `He is a dark shape with ember-lit edges inside a bird made of flame feathers` with:
  `He wears his Fire coat and is plainly the wolf from the sheet: ember orange-brown fur (#C4551F, shadows #6A2412, highlights #EBB26A), veins glowing orange (#FF6A1A), amber eyes (#FFB02E), mane tips burning. He is one tone darker than the flames around him, never grey, charcoal or black. Around him is a bird made of flame feathers`
  Add to AVOID: `a grey, charcoal or black wolf; a silhouette`.
- **Why:** he is the only party member in the picture, and the prompt itself asked for a dark shape. Second weakness, not to be fixed in the same round: the side-on orbit makes it a side-scroller frame.

### 05 wards and bulwark: 83, reject
Three wards with three element looks (feather shell, orbiting slabs, the enemy's ice lattice), arrows visibly turned back at their senders, the heron's feathers changing from white to black as they pass the wall. Heron and Stone-coat wolf are on model.

- **What:** Borran's horns are a matching pair of upright crescents, large in the frame and lit by the wall.
- **How:** apply the shared horn wording above.
- **Why:** it is the only identity error. Minor: the spark line from his hoof and the gold shimmer across his waist read as stray lightning.

### 06 pause with orders: 81, accept
The most believable frame as a running game. Paused state, four colour-coded order chains, the enemy Ritualist's loop and its name all read. All four are on model at this size, and the portraits are the best in the set.

- **What:** no change required.
- **How:** if it is ever re-rolled, name the wheel's five glyphs (`snowflake, flame, lightning bolt, standing stone, void ring`) and use the shared horn wording.
- **Why:** the wheel shows a wind swirl for Storm and a water wave for Void. A wave on the wolf's wheel says he can attune to water, which is now the naga's alone. Also: the heron's reed order hangs off the wolf's flag, and the wolf's veins are crimson here but ice blue in 01 and 02.

### 07 ritual inscribing: 84, reject
The naga and the heron are the most faithful renderings in the set. The circle, three filled seats, the Pour stream and the camp coming awake all read.

- **What:** Borran's horns are a mirror-symmetric pair of crescents.
- **How:** apply the shared horn wording above.
- **Why:** it is the only identity error. Minor: the naga's tail reads violet rather than jade.

### 08 ritual drawing: 85, reject
The clearest explanation of the ritual system: four sigils in the circle and in the panel, the hand-drawn loop almost closed, FIELD at the cursor, BLACK SUN with its two colour chips, the six stroke forms. Camera and interface are fully believable.

- **What:** Borran's horns are a mirror-symmetric pair of crescents, in the scene and in his portrait.
- **How:** apply the shared horn wording above. In the same edit add to the portraits bullet: `Each portrait is copied from its sheet. The wolf's shows the ember orange-brown Fire coat he wears in the scene, the minotaur's shows his unmatched horns, and the heron's has a black eye stripe and black crest plumes.`
- **Why:** he stands in the middle of the frame. The portraits disagree with the scene as well: the wolf's is dark grey while he kneels in orange fur, and the heron's crest is pale.

### 09 black sun, 10 spring tide: not judged
The files are missing. Generate them from their prompts. `09-black-sun.md` carries the same horn phrase, so change it first.

## Where the set disagrees with itself

1. **Minotaur horns.** Never as on the sheet; see above.
2. **Fire coat.** Ember orange-brown in 02, 07 and the scene of 08. Charcoal with red veins in 04 and in 08's portrait.
3. **Frost veins.** Ice blue in 01 and 02, crimson (as on the sheet) in 06.
4. **Coats too close together.** Storm (03) and Stone (05) both come out as pale grey fur, barely different from Frost white; only the vein colour changes. The slate blue-grey asked for in 03 did not land. "Fur colour follows the attunement" is hard to see for three of five coats.
5. **Portraits.** Three different minotaurs and three different herons across 03, 06 and 08. Only 06 is right.
6. **Interface.** The third party bar is pale blue in 03 and 06, green in 08. The attunement wheel is five glyph petals in 06, a bladed wheel with one glyph in 08. Storm is a lightning bolt in 03 and a wind swirl in 06. The Strike sigil points down in 07 and up in 08.
7. **Camera.** 01, 03, 05 and 07 share one follow camera and 06 and 08 one overhead camera. 02 (low front hero angle) and 04 (side-on profile) are illustrations. Five of eight shots show no interface at all.
8. **Enemies.** Reavers are helmed, fur-collared knights in 02 and 04, hooded ragged figures in 03 and 06, and bare-headed grey bruisers in 08. The crimson wheel on the shields is what holds them together.
9. **Small things.** The wolf's belt charms hang at the back in 01, 03, 05 and 07 (sheet: front left hip). The kilt's front tabard with the snowflake never appears, not even in 02 and 04 where his front shows. The heron's coin is on her back in 01 and plain gold in 08. The Pour stream is green with a blue-white core in 07 and plain green in 08.
10. **Style.** 01, 03, 05, 07 and 08 are clearly one hand. 02 and 04 are flatter and more graphic. 06 is smoother. All are more saturated and more heavily brushed than the sheets, which are smooth and muted. It still reads as one game.

## Advice for the next round

03, 05, 07 and 08 are strong compositions that fail on one detail. `tools/imagegen.sh` takes reference images: attach the current picture and ask for the same image with the one correction, instead of rolling a new composition.
