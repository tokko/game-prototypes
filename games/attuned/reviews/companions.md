# Companions review, first look (2027-01-01, 03:11 to 03:26)

Judge: first sight of the game. Target: `reference/sheets/*`, `reference/shots/overview.jpg`.
All pictures: software drawing, Low tier, 960x540, stills only. Folder `reviews/companions/`:
`a-avatars/sheet.png` (bodies, target-01, Constrict), `b/sheet.png` (15 companion spells),
`c/sheet.png` (6 reactions, wolf Stone), `d/sheet.png` (wolf Void, targets 03/05/07/08, revive), `e/` (target-06, two cataclysms).

## Score against the target: 44 / 100

| Part | Score | One line |
|---|---|---|
| Borran | 52 | Silhouette, horns, medallion, loincloth read; lava cracks while casting are good. Face never seen. |
| Ysra | 45 | Coil at rest reads; travelling tail is a thin 6 m string; torso small and dark. |
| Hernshaw | 38 | A black slab with a white blown pool of light; only the wings in casts carry him. |
| Companion magic | 48 | All 15 spells draw something, nothing missing. Half are flat slabs, black scribbles or too small. |
| Wolf Stone / Void | 35 | Stone is beige on beige; Void is black rulers and flat white rings. |
| Rituals | 58 | The inscribed circle is the best effect in the game. |
| Phone | 35 | The shot is buried under a birch and leaf speckle. |
| HUD | 60 | Portraits, wheel, bars are close to target; overlaps the ritual. |
| World | 40 | Orange untextured standing stones, grey noise ash ground. |

## Ranked changes (each within 15 minutes)

1. **Standing stones are flat orange slabs** (rest). `d/target-05.png`: every stone of the circle is one unlit orange colour, no texture, no shading; they fill half the frame. Give them the lit rock material of the Wether Gate blocks (grey violet about `#6f6a78`, warm rim from the sun) and check the Low tier fallback in the world layout for that prop. Largest single wrong area in any picture.
2. **Phone shot is occluded** (rest). `d/target-03.png`: a birch trunk and leaves cover about 35 % of the frame and dithered yellow speckle lies over the whole party. Hide or fade foliage instances within 2.5 m of the camera-to-wolf line (alpha to 0 over 0.3 s), or at least move the `target-03` camera 3 m east in `src/dev/scenes.js` line 371.
3. **No companion face is visible in any close-up** (bodies). `a-avatars/sheet.png`, all 9 cells and `d/avatar-heron-revive.png`: heads cut by the top edge. `src/dev/scenes.js` line 159-163 `closeUp`: camera is framed for the wolf (`distance 4.5 + height`, pitch -10 deg) and callers pass height 0. Pass 2.0 for minotaur, 1.4 heron, 1.0 naga and aim 0.6 m higher. Until then heads and the head sheets cannot be judged at all.
4. **Enemy aim line is a fat crimson loop** (other effects). `d/target-07.png` and `b/spell-bulwark.png`: a saturated red band about 0.3 m wide, doubled into a loop, crossing the frame and outshouting the spell. `src/vfx/recipes/tells.js` line 13: `width 0.05, bright 1.4, white 1.5` to `width 0.02, bright 1.0, white 0.6`, colour `#c8323c` at alpha 0.6, full brightness only in the last 0.2 s. Target shot 04 has a hairline.
5. **Slag Barrage is a black scribble; Horn Charge leaves a grey tongue** (companion effects). `b/spell-slag_barrage.png`: pure black brush strokes run off the top of the screen. `src/vfx/recipes/minotaur.js` near 397: smoke `#3a1c12` at alpha 0.55, additive core `#ff8a2a`, cap the column at 6 m. Near 501 (`b/spell-horn_charge.png`): trail from dark grey to scorched `#5a2a14` with ember edge `#ff7a2a`, fade over 0.5 s.
6. **Black ring under Hernshaw's ward** (other effects). `d/target-05.png` bottom centre: a thick pure black circle at his feet. Wrong blend or missing colour in `src/vfx/recipes/ward.js`: additive, `#f2dca0`, width 0.08.
7. **Riptide is an opaque teal rug** (companion effects). `b/spell-riptide.png`, `d/target-03.png`: flat slab with a hard white outline, hides the ground and the enemies' feet. `src/vfx/recipes/naga.js` 357-416: alpha 0.55, edge fade 0.6 m instead of the outline, foam streaks scrolling along the push at 6 m/s. Same for Pour (`d/target-07.png`): ribbon width 0.6 m to 0.25 m, alpha 0.7.
8. **Wolf Stone is beige on beige** (other effects). `c/sheet.png` boulder, spine_ridge, quakestep: rock and dust have the value of the straw field and vanish. `src/vfx/recipes/stone.js`: rock `#4a4652`, sunlit rim `#e0a060`, dust `#8a7560` at alpha 0.5, dark contact decal under each piece.
9. **Wolf Void reads as debug drawing** (other effects). `d/sheet.png` null_dart, eclipse, riftwalk: black line with white ladder ticks, flat pure white rings. `src/vfx/recipes/void.js`: core `#7a3cff`, rim `#ff5ad0` additive, drop the ticks, ring width 0.06 with a dark violet fill `#1a0a2a` at alpha 0.6. Gravity Well already does this and is fine.
10. **Moult (the heal) is unreadable** (companion effects). `b/spell-moult.png`: dull dark green feathers above Borran, no sign on the healed body. `src/vfx/recipes/heron.js` line 685: feathers `#f4e2a8` additive, plus a soft gold ground ring r 1.2 m under the healed ally for 0.6 s.
11. **Bulwark has no sun and stands at the enemy** (companion effects). `b/spell-bulwark.png` against shot 05: wall is raised behind the reaver, 8 m from Borran, tied to him by a thin rope; no emblem. `src/vfx/recipes/bulwark.js`: sun decal `#ffd36a`, 1.2 m, on the centre panel; check the spell scene aims 2 m ahead of him. The panels themselves are right.
12. **Ysra's travelling tail, Hernshaw's lantern** (bodies). `a-avatars/target-01.png`: tail is a thin straight string about 6 m long, the sheet shows a thick coil; widen 1.6x and keep two bends while moving. Heron cells: the lantern pool is near white and blown; intensity -40 %, colour `#ffb860`, radius 1.6 m.

## Keep

- Ritual circle with sigils and fire rim (`d/target-07.png`).
- Bulwark's glowing cream panels.
- Pinions and Crossing: gold wings and the feather fan.
- Borran's lava cracks while casting.
- Mire, Slag and Pyre reactions; Constrict's teal coil rings.
- Portraits, element wheel, sunset sky and heather palette.

## Not seen

- Any companion head or face (cropped, item 3); so nothing said about the head sheets.
- Motion: walking, cast timing, speed of effects. One still per scene; Borran's walk frame equals his idle frame at tick 30.
- Revival on a downed ally: only Hernshaw's `revive` clip alone, no effect on a target.
- Constrict stages other than tick 150; Bulwark stopping a projectile.
- Companions inside the reaction pictures: they stand below the frame in every `react:` scene. Floodplain showed feathers and rings but no water; may be timing.
- `ward:` scenes not taken (`ward:heron` is not a scene name; the capture stopped there).
- High and Medium tier, 1080p, a real phone, play by hand.

## Added at 03:22, after the last pictures

- **Hernshaw is absent from the roaming shot.** `a-avatars/target-01.png` shows wolf, Borran and Ysra; the target shot 01 has all four. His formation slot `[2, 2.8]` (`src/dev/scenes.js` line 13) puts him behind the camera. Move him to `[5.5, 0.6]`. Belongs with change 12.
- **Hernshaw's cloak is pure black** (`a-avatars/constrict-brute.png`): one flat black cape with a gold hem, where the sheet has charcoal feathers over cream. For a placeholder, lift the cloak colour to about `#3a3436` and the underside to `#cdbf9a`; that alone makes him fit.
- **Constrict** (`a-avatars/constrict-brute.png`): works, is in the right place and the right size. Ysra and the brute are both near black, so the hold reads only through the teal crescents. Keep the crescents and the ground ring.
- **Two cataclysms** (`e/cata-sunfall-field.png`, `e/cata-black_sun-pillar.png`): both are large, flashy and on target. One defect: Sunfall's debris is pure black cubes; tint them `#5a2a14` with an ember rim `#ff7a2a`.
- **Pause with orders** (`e/target-06.png`): the ash ground is light grey noise, far brighter than the target's dark ash, and the word SUNFALL is red on a red ring.

## Sequences, 03:23 (this moves Bulwark to rank 2)

- **Bulwark turns black while it still stands.** `g-borran/sheet.png`: at tick 45 the wall glows cream gold, at tick 60 it is half dark, at ticks 75 and 95 every panel is black with a thin gold outline. The glow is a flash that fades to zero and leaves an unlit panel. In `src/vfx/recipes/bulwark.js` hold the emission at 0.6 of the peak (`#ffe6a8`) for the whole hold, fade only in the last 0.3 s. This is the worst companion effect defect seen and replaces the emblem as the Bulwark change.
- **Horn Charge** (`g-borran/sheet.png`): the glowing horns at tick 45 are good and must stay; the grey tongue behind him (change 5) is there from tick 60 to 95.
- **Constrict** (`f-constrict/sheet.png`, ticks 95 to 230): strike, hold, squeeze and release all draw, nothing missing or misplaced.
- **Moult corrected** (`h-heal/sheet.png`): the single picture in `b/` was too early. At tick 60 cream wings and a gold ring land on Borran and at tick 90 they burst: the heal reads and must be kept. Change 10 shrinks to: the dark feathers at tick 40 and the thin pure black ring around Hernshaw at tick 90, the same black ring as change 6 (`d/target-05.png`). Colour it `#2a1a3a` with a cream inner edge `#f2dca0`, or make it additive.
- Mirrorpool, Reedbed and Pour hold their colour over ticks 40 to 90; only Bulwark goes black.
