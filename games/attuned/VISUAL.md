# Attuned: visual specification

This file owns the look, the sound direction and the HUD layout. `DESIGN.md` owns the rules; where a number here (a range, a speed, a duration) differs from the data file, the data file wins and the effect scales to it. **[U]** marks a requirement from the user. **[D]** marks a decision made on the user's behalf on 2026-12-31; it is reversible.

Conventions: metres, seconds, sRGB hex colours. Desktop reference frame 1920 x 1080. Phone reference viewport 844 x 390 CSS px, landscape. Angles on screen are measured counter-clockwise from the positive x axis. World positions are (E, N) in metres from the south-west corner of the 500 x 500 m valley; heights are above the lake surface. World bearings are compass bearings, clockwise from north. Camera pitch is negative when the camera looks down.

Revised 2026-12-31 against the concept shots in `reference/shots/` and `verdict-1.md`. Where a picture and this file disagreed, one of the two was corrected here: section 16 says for every shot what the game must match and what it must not copy. Eight pictures exist (01 to 08); 09 and 10 exist only as prompts.

Measured from the source models (Blender, 2026-12-31), so that everything else can be sized against them:

| Character | Height | Eye height | Width in A-pose | Sockets and special bones |
|---|---|---|---|---|
| Werewolf | 2.30 m to the ear tips | 2.09 m | 1.61 m | `Cast_L`, `Cast_R`, `Cast_Chest`; `ManeBack1-3`, `ManeSide_L/R_1-2`; `Skirt_0-7_1-3`; `CharmCrystal`, `CharmMedal`, `CharmFang` |
| Minotaur | 2.75 m to the horn tips | 2.34 m | 2.07 m | same sockets; `CharmSun`, `CharmLantern`, `CharmRune` |
| Naga | 2.27 m as posed | 2.05 m | 1.54 m | same sockets; `Hood_L/R`; `Tail_1` to `Tail_26`, each 0.25 m, 6.54 m in all; tail diameter 0.30 m in the resting coil; `CharmCenser1-2` |

The mask textures are packed R metal, G occlusion, B empty, A smoothness. The werewolf's veins and irises are painted into the base colour only. Section 5 uses the empty B channel for them.

Contents: 1 Names. 2 Painterly rendering. 3 World. 4 The seven elements. 5 The wolf in five attunements. 6 Wards and Bulwark. 7 Tactical spells. 7b Synergies. 8 Rituals. 9 Enemies. 10 The heron's placeholder avatar. 10b Character motion. 11 Desktop HUD. 12 Phone HUD. 13 Sound. 14 Runtime art to generate. 15 Performance. 16 Concept shots and their targets. 17 Decisions that touch other documents.

## 1. Names [D]

| Thing | Name | Note |
|---|---|---|
| Title | **Attuned** | The working title stays. Title screen line under it: "Wolf of Carrow Vale" |
| The valley | **Carrow Vale** | |
| Wolf | **Varn** | white werewolf mage, player character |
| Minotaur | **Borran** | shield specialist, Fire |
| Naga | **Ysra** | Tide. The name borrows from Ys, the drowned city |
| Heron | **Hernshaw**, called the Sexton | Life and Death. "Hernshaw" is an old word for a heron |
| Enemy faction | **The Ashen** | kept from `DESIGN.md`, with Reaver, Bowman, Brute, Hexer, Ritualist |
| Boss | **Magister Sorn** | "the Magister" in rules text |
| Heather moor, start | **Lingmoor** | ling is heather |
| Birch wood | **Silverholt** | |
| Lake and drowned abbey | **Vespermere**, **Vesper Abbey** | |
| Ridge and standing stones | **Hark Ridge**, **the Harkstones** | |
| Burnt scar | **The Sear** | |
| Snowy pass | **Keening Pass** | |
| Keep | **Marrowhold** | |
| Anchor, waystone | kept | An anchor is an Ashen siphon spike, see section 9 |

Identity colours, used for order lines, portrait rings and map markers: Varn `#E8EEF6`, Borran `#E0703A`, Ysra `#3FA98A`, Hernshaw `#D9B25A`. Friend ground rings `#E8D9A8`. Foe ground rings and every enemy tell `#C0283A`.

## 2. Painterly rendering

### 2.1 Target

`reference/shots/00-style-probe.png` is the target. What it does, and what the game must do:

- Every surface is built from three or four flat values with visible brush strokes at the borders between them. No smooth gradients on forms.
- Shadows are violet, lights are warm. Shadow areas keep colour; nothing goes black except Void.
- The world is low in saturation and sits in the middle values. Magic is the only fully saturated, fully bright thing on screen.
- Depth is told in three flat layers: dark detailed foreground, mid-value middle ground, pale warm distance.
- Edges are lost and found: sharp on the light side of a form, soft or missing on the shadow side.

### 2.2 Quality tiers

| Tier | Where | Render scale | Post |
|---|---|---|---|
| High | desktop, mid-range GPU and up | 1.0 at 1080p, MSAA 4x on the scene target | full chain, 2.8 |
| Medium | weak desktop, tablet | 0.85 | filter radius 2, no contour pass, half-resolution bloom |
| Low | phone | device pixel ratio capped at 1.5, long side at most 1280 px | none in WebGL; CSS overlays, 2.9 |

The look must hold on Low with materials alone. The post filter is polish, not the source of the style.

### 2.3 Surface shading: one material for everything

One shader, `PaintMaterial` (a patched `MeshStandardMaterial` or an own lit `ShaderMaterial`), is used for terrain, props, the three models, the heron and enemies.

1. Light term: `s = (dot(N, L) * 0.5 + 0.5) * shadow`, with the model normal maps at strength 0.6.
2. Brush offset: `t = s + (brush - 0.5) * 0.14`. `brush` is the R channel of `brush-strokes.png`, sampled in UV space on characters (3 tiles across the UV square) and triplanar in world space on terrain and props (one tile per 2.5 m, plus a second octave at one tile per 9 m, weight 0.5).
3. Three bands with soft borders of width 0.035: shadow below 0.30, half-tone to 0.62, light above.
4. Band tints multiply the albedo. A tint is its hex colour normalised to its brightest channel and then scaled: shadow `#4B3F6B` at 62 % gives the multiplier (0.43, 0.37, 0.62); half-tone `#B79AA0` at 86 % gives (0.86, 0.72, 0.75); light `#FFE0B8` at 115 % gives (1.15, 1.01, 0.83). The hex colours are never used as multipliers themselves: that would turn every shadow black, against 2.1. Occlusion from the mask's G channel darkens the shadow band only.
5. Ambient: a hemisphere term, sky `#6A5A9A`, ground `#5A4636`, strength 0.35, not banded.
6. Rim: `pow(1 - dot(N, V), 3) * 0.5`, colour `#9A86C8` on the shadow side and the sun colour on the lit side. Characters use 0.6, enemies 0.5, world 0.25.
7. Highlights only on wet, ice, metal and scales: one hard-edged highlight, `step(0.9, pow(dot(N, H), 64))`, broken up by the brush texture.
8. Albedo value is varied by plus or minus 8 % with the brush texture's G channel so that flat areas still show strokes.

Sun: it stands at bearing 285° (west-north-west), elevation 7°, colour `#FFB978`, intensity 2.2. It does not move [D]: the game is one long dusk. Level ground therefore has `s` = 0.56 and sits in the half-tone band, with single brush strokes crossing into the light band; upright forms that face west are in the light band. Figures are lit from the side, as in every concept shot.

### 2.4 Brush textures

- `brush-strokes.png`, 1024, tileable, greyscale in three channels: R long directional strokes, G short dabs, B dry-brush breakup. Used by the shading above, by fog banding, by every effect's alpha erosion and by the post filter.
- `canvas-grain.png`, 1024, tileable, mid-grey canvas weave with paint ridges. Used only as a 6 % multiply overlay in screen space, fixed to the screen, not animated.

Both are generated, section 14.

### 2.5 Edges

- World: no outline.
- Party and enemies on High: a contour pass. Sobel on depth, drawn only where the nearer pixel belongs to a character (id buffer). Width 1.5 px at 1080p, colour `#1B1526`, multiply at 75 %, masked by `brush-strokes.png` B channel in screen space so that about 40 % of the line is missing. Strongest on the shadow side: multiply by `1 - s`.
- Medium and Low: no pass. The same material darkens the silhouette on the shadow side: `pow(1 - dot(N, V), 4) * 0.5 * (1 - s)` towards `#1B1526`.
- Effects have no outline. Their edges are eroded with the brush texture instead of being soft: `alpha = step(threshold, brush + fade)`, so a fading flame breaks into strokes rather than going transparent.

### 2.6 Fog and depth layers

One fog function replaces Three's, in every material:

```
f     = 1 - exp(-pow(dist * 0.0052, 1.6))
low   = (1 - smoothstep(8, 16, height)) * (1 - exp(-dist * 0.012)) * 0.35     // valley mist
f     = clamp(f * (0.55 + 0.45 * exp(-max(height - 8, 0) * 0.06)) + low, 0, 1)
f     = mix(f, floor(f * 5 + brushScreen * 0.9) / 5, 0.55)                     // painted bands
color = mix(#6E5A7E, #B4808A, smoothstep(0.2, 0.9, f))
color += sunColor * pow(max(dot(viewDir, sunDir), 0), 6) * 0.35 * f            // glow towards the sun
```

Resulting layers: 0 to 25 m full contrast and saturation; 25 to 90 m about 30 % less saturation, values pulled to the middle; beyond 90 m two or three flat values in the horizon colour. Regions override the two fog colours and the density, section 3. Everything blends over 40 m at a region border.

### 2.7 Shadows

- The sun is fixed, so the long shadows of hills, ruins, stones and trunks are baked once at load into a 1024 x 1024 light map of the valley (march the height field and the big props along the sun direction). All tiers.
- High and Medium: one 2048 shadow map covering 60 m around the camera target for characters, enemies and conjured geometry (Obelisk, Bulwark, cataclysm rock).
- Low: one 1024 map covering 30 m for the party and enemies only. Beyond it, soft blob shadows stretched 2.5:1 along the sun direction.
- The shadow map is cast from a raised direction [D]: the sun's bearing, but elevation 22°, so a figure's shadow is 2.5 times its height (5.8 m for the wolf) and falls east-south-east. At the true 7° it would be 8 times the height and would cover the ground markers. Shots 01, 05, 07 and 08 all show shadows of 1.5 to 2.5 body heights. Shading (2.3) and the baked terrain shadows keep the true 7°.
- Shadow colour comes from the shadow band, never from black.

### 2.8 Post chain, High

1. Scene (opaque, then water and other alpha-blended world surfaces) to a half-float target with depth and a character id.
2. Painterly filter: 4-sector Kuwahara. Radius 3 px on the world, 1 px where the id buffer marks a character, so faces stay readable; radius grows to 4 px beyond 60 m.
3. Contour pass, 2.5.
4. Effects layer drawn on top, depth-tested against the scene, **after** the filter: magic stays sharp and bright against the softened world.
5. Bloom on values above 1.0 only: strength 0.9, radius 0.6, half resolution.
6. Grade: lift shadows towards `#2A2140` by 6 %, gain towards `#FFE2B8` by 4 %, saturation 1.08, vignette 22 % at the corners.
7. `canvas-grain.png` multiply at 6 %.
8. Neutral tone mapping (it keeps saturated effect colours; filmic curves wash them out), exposure 1.0, sRGB out.

Effect textures step at 12 frames per second while positions update every frame. This gives hand-painted effects without stutter in the motion.

### 2.9 Low tier, the cheap equivalent

- No render targets beyond the canvas. Materials carry the bands, the brush variation, the painted fog and the silhouette darkening.
- Bloom is replaced by one additive soft disc per emitter ("glow card"), sized 2.5 times the emitter, drawn with the effect.
- Vignette: a CSS `radial-gradient` on a full-screen `div`, 0 to 22 % of `#1B1526`.
- No canvas grain: a blended `div` over the canvas costs a phone more than the 6 % are worth (`TECH.md` 5).
- Grade: baked into the band colours and fog colours (they are already the graded values).
- Distortion effects (heat shimmer, lensing, shock refraction) are replaced by a dark disc with a bright rim, or by a ring sprite.

### 2.10 Global palette

| Role | Hex |
|---|---|
| Sky zenith, upper, mid | `#4B3B5C`, `#5F4868`, `#865973` |
| Horizon band, sun glow, sun disc, sun core | `#EC8C74`, `#FFB978`, `#FFC27A`, `#FFE9B8` |
| Cloud shadow, cloud body, cloud lit from below | `#684868`, `#A25A6A`, `#D76865` |
| Fog near, fog far | `#6E5A7E`, `#B4808A` |
| Shadow tint, half-tone tint, light tint | `#4B3F6B`, `#B79AA0`, `#FFE0B8` |
| Rock light, mid, shadow | `#8A8590`, `#5E5A66`, `#2F2C3A` |
| Lichen, moss | `#A8A070`, `#5E6A3A` |
| Ashen crimson, dark crimson | `#8E1F2B`, `#4A0F1A` |
| Mana, mana core | `#8FA2FF`, `#E6EAFF` |
| Health | `#D2495A` |
| HUD ink, parchment, bronze | `#1B1526`, `#E8DCC0`, `#B08A4A` |

Value rule: the ground under the party stays between 30 % and 55 % value everywhere, so that the white wolf and the near-black minotaur both stand out.

Corrected from the pictures: the sky and cloud stops above are the plum and rose that the style probe and shots 01, 02, 03 and 05 share (sky top measured `#5A4164` to `#4B3B5C`, lit cloud `#D76865`, far haze `#A57280` to `#B4788B`). The first draft of this file had them bluer (`#3F3566` at the zenith). Kept against the pictures: mana is periwinkle `#8FA2FF`, not the sky blue (`#4382CA` to `#5B96CC`) of the bars in shots 06 and 08, which would be read as Frost.

How colours are checked against a shot: take the median of a 40 x 40 px patch in the frame from the running game and compare it with the value named in section 16. A difference of up to 24 in any channel passes.

### 2.11 Time of day and sky

- Long dusk everywhere, with a local sky per region (section 3). No day and night cycle [D].
- Sky dome: a four-stop vertical gradient (zenith, upper, mid, horizon band of 6° height), a sun disc of 2.2° with a 14° glow, and one painted cloud panorama (`sky-clouds.png`, mirrored once to close the circle) sampled twice: a far layer scrolling 0.15° per second and a near layer at 0.4° per second. Cloud colour is `mix(shadow, body, tex)`, and the lit-from-below colour is added where the cloud faces the sun.
- Stars, moons, second suns and holes in the sky belong to rituals, section 8. The sky must accept: a global tint and darkening, a rotating warp around a point, up to two extra bodies, and a circular night window.
- Four **siphon threads** [D]: thin pale lines (`#D8D2C8`, 0.6 m wide, slightly wavering) rise from the four anchors, arc 180 m high and meet at Marrowhold's tower. They are visible from everywhere and are the player's compass. Breaking an anchor snaps its thread: it whips away in 1.5 s. As drawn in shots 01 and 04: unlit, additive at 70 %, never thinner than 1.5 px on screen (the width is clamped in the vertex shader), tinted `#F2DDB0` on the third of their length nearest the sun, each one a single smooth arc without kinks. Where they meet at the tower's top there is a four-point glint 3 m across that turns once in 8 s. The sun's disc is drawn 7° above the level horizon; where a far ridge hides its lower half, as in shots 02 and 03, that is the terrain and not a lower sun.

### 2.12 The drained look [D]

Within 60 m of an unbroken anchor the world loses 60 % of its saturation and 10 % of its value, with a soft border 15 m wide; grass stops swaying and ash rises slowly from the ground. This is one sphere test in the material (four spheres as uniforms). When the anchor breaks, colour returns as a ring that expands at 30 m/s, and the grass moves again. The party and all magic are exempt and therefore glow against the grey.

## 3. World

Carrow Vale is a bowl. The lake is the lowest point and the centre, every region slopes towards it, and the abbey tower can be seen from almost everywhere. The sun stands in the west-north-west, so views to the west give silhouettes and rims, and views to the east give warm lit forms against the darkest sky.

Regions holding anchors [D]: Silverholt, Vesper Abbey, the Harkstones, the Sear. Lingmoor is the start. Keening Pass leads to Marrowhold.

### 3.1 Regions

**Lingmoor** (south-west; E 20 to 230, N 20 to 200; height 18 to 42 m)

- Silhouette: long low swells, 60 to 90 m from crest to crest and 6 m high. Lone granite boulders of 1 to 3 m on the crests. Three wind-bent thorn trees and nothing else that stands up.
- Ground: `ground-heath.png`. Dry russet-ochre grass strokes; heather on crests and south slopes; dark peat `#3A2E2C` with small puddles in the hollows.
- Plants: grass tufts 0.5 m (tip `#BE9A6A`, root `#6A5040`); heather cushions 0.3 m high and 0.8 to 1.5 m across in drifts of 5 to 12; white cotton-grass dots in the hollows.
- Landmark: **Wether Gate**, a ruined gatehouse arch 9 m tall on a knoll at (170, 150) with two Ashen banners of 6 m. It is the first camp and the place in the style probe. Start waystone at (70, 60).
- Palette (albedo): grass light `#B08C62`, grass mid `#8E6E50`, grass shadow `#4A3B38`, heather `#9A4A8A`, heather light `#C878B8`, peat `#3A2E2C`. Global sky and fog. These are less yellow than the first draft (`#B48A4A`, `#8A6A3A`): on screen, in the half-tone band, the moor must read russet, `#744C43` to `#865953`, as in the style probe and shots 01 and 07, and `#925E4A` to `#A36F42` where strokes catch the light.

**Silverholt** (west; E 20 to 190, N 220 to 400; height 12 to 30 m)

- Silhouette: vertical white strokes. Birch trunks of 12 to 18 m stand 4 to 7 m apart, bare to 5 m. The canopy is one thin layer of leaf cards that lets the sky through. A few fallen trunks.
- Ground: `ground-leaflitter.png`. Yellow and rust leaves over dark soil, mossy roots.
- Plants: birch (trunk `#E6E0D6`, bark marks `#2A2628`, leaves `#C9B24A` and `#D98A3A`), bracken 0.8 m `#7A6A3A`. Leaves fall all the time, 40 on screen.
- Light: the low sun comes through the trunks. Long parallel trunk shadows on the ground (baked) and eight light-shaft cards aligned with the sun in the haze.
- Landmark: the **Mother Birch** at (95, 310), 26 m tall, trunk 2.2 m across. The anchor is driven through its roots and its crown is grey.
- Palette: trunk `#E6E0D6`, bark mark `#2A2628`, leaf gold `#C9B24A`, leaf rust `#D98A3A`, litter shadow `#4A3A30`, bracken `#7A6A3A`. Fog near `#7A6A70`, far `#D9A878`, density x 1.3.

**Vespermere and Vesper Abbey** (centre; lake ellipse centred on (265, 255), 150 m east to west, 120 m north to south; surface height 0)

- Silhouette: a flat mirror broken by the abbey on the north-east shore at (300, 290): roofless nave 40 x 14 m, walls 11 m with empty pointed windows, bell tower 28 m leaning 8° to the west [D: raised from 4°, which cannot be seen from Lingmoor; shot 01 shows why the lean must read at 300 m]. Reed beds as soft vertical hatching along the shores. A causeway of stepping stones from the south shore at (240, 200) to the abbey door. One drowned dead tree.
- Ground: `ground-shore.png`, dark wet mud and shingle. Shallows up to 0.5 m deep are walkable for 12 m out from the shore. Half the nave floor lies under 0.4 m of water.
- Water: one flat plane. Colour is the sky gradient sampled with a vertical smear of 40 px (painted reflection), over a body colour of `#12332F`; a streak of sun strokes towards the west; foam strokes `#DCE6DC` at the shoreline. No real reflection pass, except the party's silhouettes mirrored as flat dark shapes within 6 m (High and Medium).
- Plants: reeds 1.5 to 2.2 m `#B8A070` with dark plumes `#6A5238`, lily pads `#4A5A3A`.
- Landmark: the leaning tower. Its bell tolls. The anchor stands in the flooded nave and shows as a pale light in the windows.
- Palette: water body `#12332F`, water reflecting sky `#7A5A86`, water reflecting horizon `#E89468`, reed `#B8A070`, mud `#3A3230`, abbey stone light `#9A9088`, abbey stone shadow `#3E3848`. Low mist x 2.

**Hark Ridge and the Harkstones** (east; crest from (410, 120) to (430, 380); height 70 to 88 m)

- Silhouette: a long whale-back with a broken rock spine. At the top, at (420, 250), nine standing stones of 5 to 8 m in a ring 26 m across, one fallen: teeth on the skyline. The west face slopes at 25° to the lake; the east face is a cliff and the edge of the map.
- Ground: `ground-scree.png`. Short wind-cropped turf `#7A7048`, grey scree, bare slabs.
- Plants: cushion moss, grass pressed 30° to the east by the wind, grey and orange lichen on the stones.
- Landmark: the Harkstones. They catch the last light (`#E8A06A`) against the darkest sky (`#4B3B5C`), carry carved spirals, and hum. The anchor stands in the centre of the ring.
- Wind is strongest here: banners fly level, clouds move at double speed.
- Palette: turf `#7A7048`, scree `#8A8590`, rock shadow `#2F2C3A`, sunlit stone `#E8A06A`, orange lichen `#C8823A`, east sky `#4B3B5C`.

**The Sear** (south-east; a strip 70 m wide from (300, 40) to (460, 130); height 30 to 55 m)

- Silhouette: black vertical spars (burnt pines of 6 to 14 m without branches), the nine arched roof ribs of **Cinder Hall** (a burnt longhall, ribs 8 m high) at (380, 80), and a smoke column 60 m tall that leans east.
- Ground: `ground-ash.png`. Black char and pale ash drifts. Cracks still glow `#E2451B` in places (emissive mask, pulse 0.2 Hz). Feet leave prints in the ash for 20 s.
- Plants: none alive, except a few magenta fireweed spikes `#C8508A` at the edges.
- Landmark: Cinder Hall with the anchor inside. Embers rise everywhere (200 on High, 60 on Low).
- Palette: char `#1E1A1C`, ash `#8A8680`, ember crack `#E2451B`, smoke `#4A3E44`, fireweed `#C8508A`. Fog near `#5A4A52`, far `#B8644A`, density x 1.5. The sun shows as a red disc `#FF6A3A` through the smoke.

**Keening Pass and Marrowhold** (north; E 200 to 330, N 400 to 500; from 40 m up to 125 m; snow above 60 m)

- Silhouette: a V between two peaks. The Left Tooth at (190, 470), 210 m, is in shadow with a bright rim. The Right Tooth at (345, 470), 190 m, catches pink light. The path climbs in three switchbacks past snow cornices and a row of Ashen iron poles whose chains keen in the wind.
- Ground: `ground-snow.png`. Blue-shadowed snow with wind ridges, dark rock breaking through, sparse sparkle points.
- Landmark: **Marrowhold** at (265, 485), height 125 m: a squat keep of dark stone with one siphon tower of 40 m. The four threads meet at its top in a slow grey whirl. A curtain of pale drained light seals the gate until four anchors are broken.
- Palette: snow light `#E6E4EE`, snow shadow `#7A86B8`, rock `#3A3848`, alpenglow `#F2A090`, keep stone `#2A2630`, thread grey `#D8D2C8`. Local sky: zenith `#3A3B69`, horizon `#C87A8A`. Fog near `#5A6088`, far `#B8A0B8`. Light snowfall.

### 3.2 How one region is seen from the next

| Standing in | Looking | What must be in view |
|---|---|---|
| Lingmoor, start waystone | north-east | the lake as a pale strip; the leaning tower; the Harkstones as nine orange teeth on the east skyline; the two Teeth with Marrowhold's tower as a dark needle between them; the Sear's smoke column in the east-south-east; Silverholt as a pale gold band at the left edge; all four threads |
| Lingmoor, north edge | north | a wall of white trunks in gold haze; the grey crown of the Mother Birch above the canopy |
| Silverholt | east | the lake as bright horizontal strokes behind the vertical trunks; the tower framed between two trunks |
| Vespermere, west shore | east | Hark Ridge filling the east, sunlit, stones on top against violet sky, mirrored in the lake |
| Vespermere, south shore | north | the abbey, and above it the pass, the snow line and the keep |
| Hark Ridge | west | the whole valley: the sun's reflection as a path of orange strokes across the lake, Silverholt backlit as a glowing band, Lingmoor in purple, the Sear's smoke with a red glow at its foot |
| Hark Ridge, south end | south | the ridge's foot running into black ground; the hall ribs; the smoke column lit orange on its west side |
| The Sear | west | purple heath and the sun through black spars: the strongest silhouette view in the game |
| Keening Pass | south | the valley as a bowl of mist with the landmarks standing out of it: tower, stones, smoke, birch gold |

### 3.3 Camera presets and composition rules

| Preset | Distance | Pitch | Vertical FOV | Notes |
|---|---|---|---|---|
| Roam | 7.5 m from the pivot; the pivot is at the wolf's chest height (1.5 m), 1 m ahead of him | -12° | 55° | wolf at 34 to 40 % of frame width and about 32 % of frame height (head at y 446, feet at y 794 of 1080); shoulder offset 0.9 m; the camera is 3.1 m above the ground |
| Fight (enemies engaged within 25 m) | 10 m from the pivot; the pivot is at chest height on the wolf | -20° | 50° | no shoulder offset; blends in over 0.8 s; wolf about 23 % of frame height (head at y 450, feet at y 695); the camera is 4.9 m above the ground |
| Wheel | a curve through (3.5 m, -8°), (7.5 m, -12°), (10 m, -20°), (16 m, -38°) and (24 m, -62°), linear between; FOV 55° up to 7.5 m, 50° from 10 m on | | | Roam and Fight are points on this curve. Holding the right mouse button orbits at any point of it |
| Ritual draw | 20 m from a pivot on the ground 2.5 m ahead of the caster | -38° | 42° | the camera rises here during the 1.2 s of planting, looking along the caster's facing. It is 12.3 m above the ground and shows the ground up to 22 m ahead of the caster; the caster's feet are at y 660 of 1080 and he is 13 % of the frame tall; the back of his outer trench is at y 858, clear of the bottom block (y 896). Wheel while planted: 12 m (-30°, FOV 46°) through 20 m to 34 m (-62°), linear between, FOV 42° from 20 m on; pan 30 m. Starting a stroke never moves the camera |
| Witness (ritual release) | 10 m behind the caster, 4.5 m up, on the line from the footprint through the caster | looks at the footprint centre raised by 0.35 x its distance | 62° | sky fills the upper 55 % of the frame, section 8.6 |
| Phone | all distances x 0.85, FOV +7° | | | the wolf's chest at 46 % of the width and 52 % of the height, clear of both thumbs; in a fight he is about 23 % of the frame's height and his feet are at about y 260 of 390, above the feet line at y 296 |

Changed after the pictures [D]: Fight was 11 m at -30°, which puts the top of the frame 5° below the horizon and shows no sky and no distance at all; shots 03 and 05 show a fight with a strip of sky and far landmarks, and they were drawn at about -18°. Ritual draw was 24 m at -66° around a point 6 m ahead of the caster: figures a twentieth of the frame tall, and the caster and the back of his circle under the bottom block. Shot 08 was drawn at about -35°, with the party readable and the battlefield in view, and the new preset is that camera. A circle drawn on the ground appears 62 % as tall as it is wide (sin 38°); forms are read in ground coordinates (8.5), so the squash does not change what is recognised.

1. Skyline. On level ground the horizon lies 30 % from the top in Roam and 11 % from the top in Fight; hills and landmarks stand above it. Accepted range: 26 to 34 % in Roam, 8 to 16 % in Fight. From 12 m outwards on the wheel no sky is in frame, and that is accepted: the far end of the wheel is for reading the ground.
2. The wolf is left of centre, the companions fill the right half, and nobody overlaps the wolf's head.
3. Landmark pull: after 2 s without camera input while roaming, the yaw eases by at most 8° towards the nearest landmark within 25° of the view centre, at 3° per second. Never in a fight.
4. One dark foreground shape (boulder, tuft, trunk) may enter a lower corner. Grass within 1.2 m of the camera fades out. A trunk between camera and wolf fades to 30 % through a brush-shaped dither.
5. The camera stays 1.2 m above the ground. The wolf is never smaller than 9 % of the frame height in Roam and 6 % in Fight.
6. In Fight the camera frames all party members and all engaged enemies within 18 m inside the central 80 % of the frame.
7. Looking within 30° of the sun: exposure drops 12 % and the rim light rises to 0.8, so figures become rimmed silhouettes.
8. Spring arm with 0.25 s smoothing against terrain and props.

## 4. The seven elements

Each element has a shape, a way of moving and a kind of light. Test: in a greyscale screenshot, and in a silent 0.5 s clip, each of the seven must still be named correctly.

| Element | Shape | Line | Motion | Starts and stops | Light |
|---|---|---|---|---|---|
| Frost | needle, hexagon, facet | straight, angles of 60° | snaps out, then holds perfectly still | instant start, dead stop | cold, steady |
| Fire | teardrop, tongue, feather of flame | S-curves that climb | licks, climbs, flickers at 9 to 14 Hz | accelerates, never stops | warm, flickering |
| Storm | zigzag with forks | kinks of 90° to 140° | jumps: appears full length in one frame, strobes for 2 or 3 frames | no travel at all | white flash, hard |
| Stone | block, slab, wedge | thick, chamfered, heavy | heaves, hangs, drops | slow wind-up, then a slam | none: opaque and matt, seams glow faintly |
| Void | sphere, ring, perfect circle | smooth, exact | everything moves inwards; plays backwards | a pause of silence, then collapse | removes light; one thin bright ring |
| Tide | ribbon, sheet, crest, droplet | long curves | surges and withdraws, sloshes, clings | swells in, drains away, never abrupt | dark and glossy with white foam |
| Life and Death | feather, reed blade, petal, coin | fine, slightly bent | drifts; blooms on allies, withers on enemies | eases in and out | lantern glow on one side, loss of colour on the other |

**Signal colours.** One colour per element for everything that is a sign and not a substance: HUD glyphs and petals, ward cells, prime pips, the rings and names of reactions, Cadence, ritual lines, seat glyphs, colour chips. The pale tone is for the player's own ground markers and aim previews (section 7.11). The dark tone is the inactive or spent state.

| Element | Signal | Pale | Dark |
|---|---|---|---|
| Frost | `#9AD4FF` | `#CFEAFF` | `#233E78` |
| Fire | `#FF9A2E` | `#FFD09A` | `#7A1A12` |
| Storm | `#FFE94A` | `#FFF7B0` | `#2A2466` |
| Stone | `#E9C57C` | `#F1DDB0` | `#5E564E` |
| Void | `#D14BE6` | `#E9B4F2` | `#3B1E5C` |
| Tide | `#3FA98A` | `#A9DCCB` | `#0F4A3E` |
| Life and Death | Life `#F2C76A`, Death `#7A746C` | `#FFF6DC` | `#2A2622` |
| Impact (a tag, not an element) | `#E8DCC0` | | |
| Mana | `#8FA2FF` | `#E6EAFF` | `#3A4270` |

Stone and Life are both warm gold. They never share a widget (Stone is on the wolf's wheel and on Ashen casters, Life on the heron's coin and on allies), and every sign also carries its glyph (11.4).

### 4.1 Frost

- Palette: core `#F2FAFF`, body `#9AD4FF`, deep `#4A86D8`, shadow `#233E78`, accent `#CFC8FF`.
- Shapes: six-fold stars, needles 4 to 12 times longer than wide, faceted shards with one bright facet.
- Motion: ease-out exponential, 80 % of the distance in the first 30 % of the time, then nothing moves. Fragments hang in the air for 0.2 to 0.4 s before they fall. No wobble, no trails that curl.
- Light: point light `#9AD4FF`, no flicker, full strength at birth, off in 0.3 s.
- Residue: rime-fern decal (ferns radiating from the hit), standing needles of 0.2 to 0.6 m that ring and vanish after 4 to 5 s, ground mist 0.2 m high that lies still.

### 4.2 Fire

- Palette: core `#FFF3C4`, body `#FF9A2E`, deep `#E2451B`, shadow `#7A1A12`, smoke `#2B2024`.
- Shapes: teardrops with the point upwards, tongues, wing and feather shapes for the wolf, thick dripping blobs for the minotaur.
- Motion: accelerating, always rising after impact, curling to one side. Every flame flickers between two or three shapes at 12 frames per second. Sparks overshoot and drift.
- Light: point light `#FF9A2E`, noise at 12 Hz of plus or minus 25 %, warm bounce on the ground.
- Residue: scorch decal, black with orange cracks that cool in 4 s; burning tufts for 1.5 to 3 s; embers rising; thin smoke.
- The minotaur's fire is molten: darker (`#E2451B` body, `#2B2024` crust), thick, falling instead of rising, and it cools to black slag. The wolf's fire is airy and climbs. The two must not be confused.

### 4.3 Storm

- Palette: core `#FFFFFF`, body `#FFE94A`, pale `#FFF7B0`, after-image `#6A5CFF`, shadow `#2A2466`.
- Shapes: polylines of 8 to 12 segments with forks at 30 % of the kinks; Lichtenberg trees on the ground.
- Motion: no travel. A bolt exists at full length for 1 frame, is redrawn with new kinks for 2 more, and leaves an indigo after-image for 0.2 s. Small arcs crawl in steps, never smoothly.
- Light: a white flash on the whole scene for 1 frame for big bolts (light intensity x 3), hard-edged yellow point lights for 2 frames for small ones.
- Residue: branching scorch trees of 1 to 2 m that glow yellow and fade in 3 to 4 s; sparks dancing on metal and on wet ground.

### 4.4 Stone

- Palette: rock `#8A8076`, dark rock `#5E564E`, earth `#5A4A3C`, shadow `#2F2A2C`, dust `#C2AE8C`, seam glow `#E9C57C`.
- Shapes: slabs, wedges, pentagonal plates, real geometry with turf still on top. Nothing transparent.
- Motion: a visible wind-up (the ground bulges, pebbles hop) of at least 0.15 s, then a fast rise with a slight overshoot and a settle. Everything thrown obeys gravity and bounces once. Dust lags behind and hangs.
- Light: none of its own. Seams glow at low strength (0.5) and steadily. Impacts are told by dust rings and camera shake, not by flashes.
- Residue: rubble that stays 3 to 6 s, crack decals, pits where rock was pulled out, dust drifting with the wind.

### 4.5 Void

- Palette: black `#0E0816`, deep `#3B1E5C`, rim `#D14BE6`, ring `#FFFFFF`, star `#E9DCFF`.
- Shapes: perfect spheres and discs with a thin bright ring; straight hairlines; vertical almond-shaped tears with stars inside.
- Motion: inwards. Particles are born at the edge and die in the centre. Rings contract. Many effects are ordinary bursts played in reverse. Before a release there is a held beat of 0.06 to 0.25 s in which nothing moves.
- Light: negative. A Void effect darkens its surroundings by 15 to 30 % within its radius and desaturates them; the only bright thing is the ring. On High, a radial pinch of the screen around it.
- Residue: absences. A circle where the grass lies flat and grey and recovers in 2 s; a line of black glass; motes that fall upwards. Never debris.

### 4.6 Tide

- Palette: river deep `#0F4A3E`, jade `#2F8F74`, foam `#E4F2E6`, shadow `#0A2A2C`, censer mist `#B9CFC6`, violet in the shadows `#4A3A6E`, bronze glints `#B08A4A`.
- Shapes: ropes and ribbons of water with a standing wave along them, curling crests, sheets that spread flat, fat droplets, rings that widen.
- Motion: sine-shaped. It swells in, carries what it touches, overshoots, sloshes back and drains away. Nothing stops abruptly and nothing hangs still in the air. Mist rolls along the ground and pours downhill.
- Light: none emitted. Water is dark and glossy with one hard highlight and white foam at every edge; mist is pale and soft and catches the sky colour.
- Residue: wet ground (darker by 30 %, glossy), puddles and shallow sheets that count as water for reactions, foam lines that mark how far the water reached, low mist.
- Not Frost: Frost is pale blue, straight, dry and motionless. Tide is dark green, curved, wet and never still. Foam is warm white `#E4F2E6`, rime is blue white `#F2FAFF`. Mist rolls; frost mist lies flat.

### 4.7 Life and Death

One power. The same feather, the same reed and the same light, shown in bloom or in decay. There is no venom or poison in this game: nothing green and sickly, nothing that bubbles, oozes or drips.

- Palette, shared: bone white `#EDE3CC`, reed straw `#B8A070`, lantern gold `#F2C76A`, charcoal feather `#2A2622`.
- Life side: glow `#FFF6DC`, gold `#F2C76A`, marigold `#E8B04A`.
- Death side: ash `#7A746C`, umber `#5A4632`, and the loss of colour in whatever it touches.
- Shapes: feathers (0.3 to 0.5 m, with a visible shaft), reed blades and plumes, marigold petals, falling leaves, motes like seeds, and the coin split by an S-curve.
- Motion: slow and weightless, on its own air. Bloom: unfurls upwards and outwards in 0.4 to 0.6 s, ease in and out. Wither: curls, droops, lets go, falls and crumbles to ash flakes that sink.
- Every feather has two faces, black and white with a gold edge. On the way to an ally it shows the white face, on the way to an enemy the black one, and it turns over in flight when its target changes.
- Light: the grave lantern's light, `#F2C76A`, soft, breathing at 0.5 Hz. The Death side takes light away: a grey halo of 1 to 2 m in which saturation drops by 60 % and value by 15 %.
- Residue: on the Life side pale reeds and small marigolds that stand 3 to 6 s; on the Death side grey grass, fallen leaves and ash. Feathers stuck in the ground for 3 s.
- Not Fire and not Stone, which are also warm: Fire is saturated orange, fast and flickering. Stone is opaque and heavy. Life is pale, soft-edged, slow and feather-shaped.

### 4.8 Mana

Mana is not an element and has its own look so that Pour, ward charging and drains read at once: thin continuous **threads** of `#8FA2FF` with a `#E6EAFF` core, 2 to 3 cm thick, flowing in bundles of 3 to 7 like spun silk. No element uses threads.

## 5. The wolf in five attunements

### 5.1 How the coat changes

The model has two fur materials, `Werewolf_Skin` and `Werewolf_Hair` (mane cards), and `Werewolf_Outfit`. The sheet shows him almost white with crimson veins and rose eyes. That neutral coat is never shown at rest: it flashes through for 0.1 s inside every shift, see 5.3.

- Fur colour: the painted value of the base colour (it is near white with grey shading) indexes a three-stop ramp per attunement: shadow, body, highlight. The painted fibre detail survives because only the hue and the range change.
- Two baked vertex attributes steer the gradients: `_chest` (rest-pose distance from the `UpperChest` bone, 0 at the chest, 1 at claws and toes) and `_manet` (0 at the root of a mane card, 1 at its tip; on the body it is 0).
- Veins and eyes: a one-off bake writes the empty B channel of `Werewolf_Skin_Mask.png`: 0.5 where the base colour is vein red (`R - max(G, B) > 0.06`), 1.0 on the irises. Veins and irises are emissive in the attunement's colours. Check the bake by eye.
- Kilt and charms: the snowflake on the kilt's front tab is covered by an emissive glyph quad (the attunement's glyph from section 11.4), and `CharmCrystal` glows in the attunement colour. Both sit at the front, the charms on the front left hip, as on the sheet: they show from the front and the side only. From behind, where the Roam and Fight cameras stand, the attunement is read from the coat, the mane, the veins across the back and shoulders, the hands and the footprints. Shots 01, 03, 05 and 07 hang the charms on the back of the belt; that is wrong and is not copied.
- Uniforms: `uFrom`, `uTo`, `uFront` (0 to 1), `uAfterglow` (0 to 1), `uCadence` (0 to 5).

### 5.2 The five coats

| | Frost (Q, resting) | Fire (E) | Storm (R) | Stone (T) | Void (F) |
|---|---|---|---|---|---|
| Fur shadow, body, highlight | `#BFD0E6`, `#EEF1F5`, `#FFFFFF` | `#6A2412`, `#C4551F`, `#EBB26A` | `#1F2444`, `#3F4A7A`, `#8E9BD0` | `#4A4038`, `#8E7E6A`, `#C8B694` | `#0E0816`, `#17101F`, `#34264C` |
| Extremities (`_chest` above 0.6: forearms, hands, shins, feet) | rime `#D8F0FF` with glitter points | charred `#2B1A16` with ember edges `#FF8A2A` | `#2A3158`, arcs crawling in steps | rock plates `#5E564E` with seams `#E9C57C` | fading to `#0E0816`, edge lit `#D14BE6` |
| Mane, root to tip | `#DCE4EE` to `#BFE6FF`, stiff, tips frosted | `#5A1E12` to `#E2451B` to `#FFC24A`, tips are small flames | `#1F2444` to `#FFF48A`, standing on end, jitter 4 cm | `#4A4038` to `#A89880`, clumped and heavy, sway x 0.3 | `#0E0816`, tips dissolve into motes that rise |
| Eyes | `#8FD8FF`, glow 1.5 | `#FFB02E`, glow 1.6 | `#FFF04A` with white core, flicker | `#E9B44A`, glow 0.8, steady | `#F3ECFF` with halo `#B58CFF`, no pupil, short trail on fast turns |
| Veins | `#A8E4FF`, glow 0.8, steady | `#FF6A1A`, glow 1.6, slow pulse 1 Hz | `#FFF7B0`, light runs along them in jumps every 0.3 s | `#E9C57C`, glow 0.5, like gold-filled cracks | `#D9B8FF`, pulse runs inwards to the heart |
| Hands (at `Cast_L`, `Cast_R`) | cold mist sinking, six-point glint | flame tongues 0.25 m, heat shimmer | arcs jumping between the claws | dust trickling, two orbiting pebbles | a 6 cm black sphere with a white ring in each palm |
| Breath | white plume, every breath | heat shimmer and 3 sparks | a spark at the teeth, faint crackle | a puff of dust | none; one mote drifts into the mouth |
| Footsteps | rime print 0.4 m that creaks, 1.5 s | ember print glowing 1.2 s, a lick of flame on grass | spark web 0.4 m for 2 frames | cracked-earth print 0.5 m, pebbles hop, camera shake 0.02 | a print of darkness that the grass leans into, 0.8 s, step sound muffled |
| Ward pattern (section 6) | hex lattice | rising tongues | crawling arcs | orbiting slab plates | dark lens with bright rim |

Veins: the sheet paints them crimson. In the game they are never crimson, which is the enemy's colour: they are emissive in the attunement's colour from the table above (ice blue in Frost, as in shots 01 and 02; shot 06 shows the sheet's crimson and is not copied).

**Five coats that cannot be confused** [U: fur colour follows the attunement]. In the concept shots only Fire reads as a different animal: Storm (shot 03) and Stone (shot 05) came out as pale grey fur close to Frost white, and shot 04 painted the Fire coat charcoal. The game does not copy that. The Storm coat is a thundercloud blue and the Stone coat a warm sandstone grey, both changed here from the first draft (`#59617C` and `#7C7268`, two greys of the same value).

| Coat | Body | Hue | Saturation | Value | Told apart at 15 m by |
|---|---|---|---|---|---|
| Frost | `#EEF1F5` | 214° | 0.03 | 0.96 | the only white figure on screen |
| Fire | `#C4551F` | 20° | 0.84 | 0.77 | the only saturated coat; flame mane |
| Storm | `#3F4A7A` | 229° | 0.48 | 0.48 | dark blue body with a yellow mane and yellow veins |
| Stone | `#8E7E6A` | 33° | 0.25 | 0.56 | matt warm grey, dark plated forearms and shins, gold seams |
| Void | `#17101F` | 268° | 0.48 | 0.12 | the only black figure; magenta edge |

Test for the build: any two body colours differ by at least 0.20 in value, or by 0.30 in saturation, or by 90° in hue with both saturations above 0.2. The table passes. Check in the build with an albedo-only debug view from the Fight camera: the median of a 24 x 24 px patch on his back must be within 16 per channel of the body colour, for each of the five coats. Then check the lit frame by eye in greyscale: Frost lightest, Void darkest, and Storm clearly darker than Stone.

### 5.3 The shift, 0.7 s [U]

Upper body only: an additive clip on spine, shoulders, arms and head. Legs keep their locomotion. The gesture, the sound and the effect are different for every element, and each gesture has its own silhouette: Frost opens wide and low, Fire rips upwards, Storm points at the sky, Stone closes in, Void catches something in front of the face.

Common timeline:

| Time | What happens |
|---|---|
| 0.00 to 0.10 | **Drain.** The old element's hand effects are pulled up the arms into the chest. For these 0.1 s the fur under the returning light is the sheet's coat: white, with crimson veins `#C8304A` and rose eyes `#F0B9BD` |
| 0.10 to 0.25 | **Ignite.** The gesture reaches its peak. The new element lights at `Cast_Chest` |
| 0.25 | **Ready.** The new spells can be cast. A ring of 0.6 m pulses at both hands, the HUD slots finish their flip, a click sounds |
| 0.25 to 0.55 | **Front.** `uFront` runs from 0 to 1 against `_chest`: the new coat spreads from the chest over shoulders, head, hips, to the elbows and knees. The front has a 5 cm emissive edge in the new element's manner (table below) |
| 0.55 to 0.70 | **Settle.** The gesture recovers into the run. Footstep effects, ward tint and breath switch. Forearms, hands and mane tips keep the old coat: that is Afterglow, section 7b.4 |

Per element (the one being shifted **to**):

| | 0.00 to 0.10 | 0.10 to 0.25 | 0.25 to 0.55 | 0.55 to 0.70 | Sound |
|---|---|---|---|---|---|
| **Frost** | arms cross over the chest | arms snap down and apart, claws spread at hip height, and **hold still** for 0.1 s | a flat hexagonal ring of rime bursts out at chest height to 1.6 m; six needles shoot 0.8 m and hang; the front is a hard sparkling line that leaves frost behind it | needles fall as glitter; one breath plume | a fast inhale, ice crackle rising in pitch, one glass note at 0.25 (A6, 1760 Hz) that rings 0.6 s |
| **Fire** | right fist drops to the hip | the fist rips upwards past the face, head thrown back in a short roar | the fist opens above the head and the head stays back until 0.55; a column of flame twists up from the chest to 2.2 m; the front is an orange line with black char running ahead of it; the mane flares into tongues for 0.3 s, crown first, so the tips behind are still white | heat shimmer, sparks drift up | a low whoomph (noise burst, filter opening, 70 Hz body), crackle, a growl |
| **Storm** | one arm shoots straight up, one claw to the sky | at 0.12 a thin bolt from 12 m above strikes the claw, one white frame; the arm slashes down | the front does not slide: it jumps in four steps of 0.07 s (chest, shoulders and head, elbows and hips, the rest); arcs race along the veins; fur stands up | arcs between the claws settle | a hard crack with a 5 ms attack, a zap sweeping 200 to 2000 Hz, a 100 Hz buzz for 0.3 s |
| **Stone** | shoulders hunch, head lowers | both fists slam together in front of the chest | eight rock shards lift 0.5 m from the ground in a ring of 1 m and smash inwards onto forearms and shoulders as plates; the front moves in angular patches that flip one by one, not as a line; a dust ring at the feet | arms spread low, palms down; dust falls from the fur | a 55 Hz thump, a crunch of gravel, a slab grinding for 0.3 s |
| **Void** | one hand rises in front of the face, palm open; the other arm drifts back | the hand closes as if catching the light. At 0.22 a black disc of 0.9 m with a thin white ring shows for one frame | before the fist closes, everything within 3 m dims by 30 % and 12 light motes fly into the fist; then the dark coat spreads like ink in water and stars appear behind the front | motes rise from the mane | a reversed swell, then 80 ms in which the whole mix drops by 60 %, then a 40 Hz drop and a thin falling chime |

- The frame at 0.50 to 0.55 s is the one shot 02 shows (its file name says 0.4 s; the picture is later): new coat on chest, head, upper arms and thighs, old coat on forearms, hands, shins and feet, the 5 cm edge lying exactly on elbows and knees, the old element's footprints behind him and the first new one under the leading foot. The edge is emissive 2.0 and must be at least 3 px wide in the Fight camera.
- Minimum 0.35 s between shifts: a second shift cuts the first at "Ready" and blends the gestures over 0.1 s.
- With Cadence the whole timeline runs up to 30 % faster (6 % per step).
- During a mobility spell the gesture still plays on the upper body, on top of the mobility pose.

## 6. Wards and Bulwark

### 6.1 Anatomy of a ward

A ward is a capacitor and looks like one that fills. Three parts, the same for friend and foe:

1. **Shell**: an ellipsoid 15 % larger than the character's capsule (wolf 0.9 m radius by 2.7 m, minotaur 1.2 by 3.2, naga 1.1 by 2.6, heron 0.7 by 2.9). It is drawn in the element's pattern (6.2) and split into horizontal **bands of 5 ward points each**: wolf 8 bands, minotaur 12, naga 7, heron 6. A band is the same unit as a HUD cell, section 11.3.
2. **Fill line**: a bright horizontal rim on the shell at the height of the current charge. Below it the bands are lit, above it they are not drawn. The shell fills from the feet to the crown.
3. **Ground ring**: a ring on the ground of the shell's radius. The lit arc of the ring is the charge as a fraction of capacity, starting at the character's back and running clockwise. Pale gold `#E8D9A8` for the party, crimson `#C0283A` with a broken, toothed outer edge for enemies. This is what is read from the fight camera.

### 6.2 Patterns

| Element | Shell pattern | Fragments when it breaks |
|---|---|---|
| Frost | hexagonal lattice, cells 0.25 m, still | flat hexagons |
| Fire | tongues scrolling upwards at 0.8 m/s | curling flame shreds |
| Storm | 3 arcs crawling over the shell in steps | zigzag slivers |
| Stone | 8 real slab plates orbiting at 0.3 turns per second | the plates themselves |
| Void | a dark lens: the background inside the shell is 20 % darker, bright thin rim | none: it folds to a point |
| Tide | a film of water running downwards, ripples widening from every hit | sheets of water that fall as rain |
| Life and Death | overlapping feathers like a folded wing, white inside | feathers, white for the party's heron |
| Ashen casters | the pattern of their element, with the crimson ground ring and a crimson fill line | as their element |

### 6.3 States

| State | Look | Timing and sound |
|---|---|---|
| Empty | nothing but a faint ground ring outline at 15 % | |
| Committing (key held) | mana threads spiral from the chest down to the feet and feed the fill line, which rises band by band. The character's free hand is held open at the hip. No casting pose is possible | one band per 10 mana: wolf 7 bands per second, full in 1.14 s. A click per band and a whine that rises from 220 Hz at empty to 880 Hz at full |
| Sealed (full) | the fill line reaches the crown and closes into a small cap; a flash runs once down the shell | a short two-note chime |
| Charged, idle, no enemy within 25 m | shell at 6 % opacity, fill line and silhouette edge at 25 %, ground arc at 80 % | silent |
| Charged, in a fight (an enemy within 25 m) | shell bands at 18 % (22 % on Low, where the pattern does not animate), fill line at 60 % and at least 2 px wide, ground arc at 100 %. The change takes 0.3 s. This is the state in shot 05: every ward in the fight can be read from the Fight camera without a hit landing on it | silent |
| Absorbing a hit | a ripple in the shell pattern spreads 0.8 m from the hit point; bands near it flare to 100 %; fragments of the pattern spray along the reflected direction; the fill line drops, and a ghost line stays at the old level for 0.4 s | a "thunk" with a ring, pitched by what is left: 660 Hz nearly full, 220 Hz nearly empty |
| Stripped by the reacting element | long vertical strips peel off the shell instead of ripples; loss is twice as fast and looks it | a tearing sizzle |
| Breaking | two white frames; the shell bursts into 14 to 20 fragments (6.2) that fly 2 m and are gone in 0.5 s; a ring expands on the ground to 3 m; the character flinches | glass and a 60 Hz thud, then a whine falling from 880 to 110 Hz in 0.4 s |
| Locked, 1.2 s | the ground ring is grey and dashed, with a sweep that closes in 1.2 s | a soft tick when it reopens |
| Leaking, out of combat | the fill line sinks slowly; a drop of light falls from it every second | silent |

The wolf's ward takes the pattern of his attunement and changes with the shift front. A ward under Pour shows the naga's green stream entering at the fill line.

Colours: the lit bands of a shell use the element's signal colour (section 4), the fill line the pale tone. The party's ground ring is pale gold `#E8D9A8` (on screen about `#ECBF83` in dusk light, shot 05) and is a smooth line 6 cm wide; an enemy's is crimson `#C0283A`, 10 cm wide, with teeth 8 cm long every 20 cm on its outer edge. The two are never the same shape, so they can be told apart without colour.

### 6.4 Bulwark [U]

Borran's shield is forge light, not rock: seven tall plates of translucent amber, like panes of horn in a lantern, edged in molten bronze. The centre plate carries the sun disc from his belt. Enemies can be seen through it.

- Geometry: an arc of 100° on a circle of 2.6 m radius around the aimed point, bulging in the aim direction. Arc length 4.5 m, seven plates of 0.65 m, height 3.0 m, top edge stepped like a crown.
- **Aim**: a ground decal of the arc with three chevrons on its outer side, a 14 m range ring around Borran, and a thin ember line on the ground from his hoof to the arc.
- **Raise**, 0.08 s: he plants a hoof and thrusts his wrapped forearm forward as if it carried a shield. His belt disc flashes. A line of sparks runs along the ground to the spot in 0.1 s, so everyone sees whose wall it is. The line is straight, lies on the ground and is made of ember dots `#FF9A2E` 0.15 m apart that fade in 0.4 s. It is never a zigzag and never leaves the ground: shot 05 draws it as a jagged bolt, which reads as Storm. The plates slam up from the ground, centre first.
- **Perfect window**, first 0.18 s: the plates are white gold `#FFF3C4`, opaque, with a bright molten rim `#FF9A2E` 4 cm wide. A projectile that hits now rings like an anvil and flies back to its sender with a gold trail. On screen in dusk light the plates read `#F9D89F` and the rim `#E19A60` (shot 05).
- **Holding**, to 1.2 s: amber `#FF9A2E` at 55 % opacity. A dark crust `#2B2024` creeps in from the outer plates towards the centre and covers the wall exactly at 1.2 s: the wall is its own timer.
- **Absorbing**: the struck plate flares, a splash of sparks leaves the outer side, and a ripple runs to the neighbouring plates. Borran's mana cells tick down in the HUD.
- **End**: the plates crumble into cinders and sink in 0.2 s. **Out of mana**: the wall flickers twice and drops at once.
- Sound: raise is a hammer on an anvil with a low bell under it (F2, the note of Fire); a hit is a dull gong; a perfect block is a clear high anvil ring; the end is cinders trickling.
- For an enemy's point of view, and for the Magister's own version, the same wall in crimson-edged ash grey.

## 7. Tactical spells

Rules for all of them:

- Each spell has four parts: **tell** (what the body and the hands do before release, equal to the cast point), **travel**, **impact**, **residue**.
- The release frame has a one-frame flash at the casting hand. Hit stop: 40 ms on a normal hit, 60 to 80 ms on a hit with the impact tag. Only the target and the caster's arm freeze.
- Camera shake is a rotation: small 0.15°, medium 0.3°, large 0.6°, lasting 0.15 to 0.4 s.
- The player's ground markers are thin and in the pale tone of the element. Enemy markers are crimson and fill, section 9.
- Distances and speeds are the visual defaults. Every effect scales to the data file.
- Residue that counts as a surface for reactions (ice ribbon, water, burning ground, reeds, obelisk) keeps a clear outline for as long as it is active and fades in its last 0.5 s.

### 7.1 Frost (Varn)

- **Ice Lance.** *Tell 0.12 s:* the right arm draws back and a shard of 1.2 m grows along the forearm in four frames. *Travel:* 55 m/s, dead straight, a 1.6 m shard with one bright facet; a line of ice needles is left hanging in the air for 0.3 s and then drops. It pierces up to three targets. *Impact:* a six-point star of needles, 0.8 m, in 0.15 s, on each target pierced; the target flashes blue white. *Residue:* where it ends, the shard stays stuck for 3 s with a rime fern of 1.2 m around it.
- **Rime Fan.** *Tell 0.18 s:* both arms sweep from crossed to wide open, low; a breath plume. *Travel:* an 80° cone, 8 m long, filled in 0.2 s by nine radial rows of needles that snap outwards in three pulses of 0.06 s, white mist between the rows. *Impact:* rime climbs the legs of everyone in the cone (section 7b.1). *Residue:* a fan-shaped rime decal with standing needles of 0.2 m, 4 s; frozen grass stands stiff and white.
- **Hail Crown.** *Tell 0.20 s:* one hand circles once above the head. *Travel:* six shards of 0.5 m form a hexagon above the head, radius 0.9 m, 0.8 turns per second, for 8 s. A shard that picks an enemy within 9 m stops dead, turns its point to it in 0.08 s and flies at 45 m/s. *Impact:* a star of 0.5 m. *Residue:* none. The number of shards left is readable at a glance.
- **Glissade** (mobility). *Tell 0.12 s:* he drops into a skater's crouch, side on, one hand trailing on the ground. *Travel:* 10 m in 0.35 s. The ribbon, 1.2 m wide, lays itself 1.5 m **ahead** of him as hexagonal plates snapping into place. His body is rigid and low, no run cycle; the trailing claws cut a spray of ice shavings. *Impact:* a hockey stop: he spins half a turn and throws a fan of ice 1.5 m wide. Enemies passed get rime. *Residue:* the ribbon, 10 x 1.2 m, glossy pale blue with white edges, 5 s. Allies on it leave speed streaks; enemies on it play a slip. Over water it is a bridge of plates.

### 7.2 Fire (Varn)

- **Cinder Trio.** *Tell 0.12 s:* a backhand flick of three claws. *Travel:* three bolts of 0.35 m leave at -25°, 0° and +25° and curve in on S-paths 1.5 m wide, 26 m/s, 0.06 s apart, each with a 1.2 m ribbon of flame. *Impact:* three pops of 0.6 m within 0.15 s. *Residue:* three scorch marks of 0.5 m, tufts burning for 1.5 s.
- **Flame Lash.** *Tell 0.15 s:* the arm rears back and a whip of fire, 3 m, uncoils behind him. *Travel:* the whip sweeps 140° in front at a radius of 6 m in 0.18 s, right to left; a crescent of fire hangs for 0.25 s. *Impact:* the tip cracks: a burst of 1 m and a burning slash across each body it crossed. *Residue:* an arc of scorch with low flames, 2 s.
- **Comet.** *Tell 0.35 s:* he points at the sky and drags the arm down. A ring of 3.5 m radius appears at the target with flame ticks running inwards; the sky above flashes orange. *Travel:* a fireball of 1.2 m falls from 30 m at 70° in 0.6 s with a tail of 8 m and black smoke. *Impact:* a two-frame flash, a dome of fire of 3.5 m, a shock ring to 5 m, clods of earth; shake medium for 0.3 s. *Residue:* a scorch of 4 m with glowing cracks for 5 s, burning ground for 3 s, a smoke column of 6 m for 4 s.
- **Phoenix Rush** (mobility). *Tell 0.12 s:* he crouches and throws both arms back like folded wings; the fur catches fire. *Travel:* 11 m in 0.4 s, 1.2 m above the ground in a shallow swoop. A firebird of flame feathers, wingspan 4 m, surrounds him. The bird has a head and a beak 0.8 m ahead of his muzzle and a tail of five flame feathers streaming 3 m behind his feet. It is built from three flame tones: core `#FFE9B0` along its leading edges, body `#FF9A2E`, deep `#E2451B` at the feather ends (on screen in shot 04: `#FCDB96`, `#F99D51`, `#D15148`). He stays a readable wolf in his Fire coat inside it, body level, arms swept back: fur `#C4551F` with the mane as flame, one tone darker than the flames around him and drawn in front of the bird's body layer. He is never grey, charcoal or a silhouette: shot 04 paints him so and is wrong there. One wingbeat. He passes through enemies and sets them alight. *Impact:* the wings flare forwards to brake in a burst of flame feathers of 2 m; he lands running. *Residue:* a lane of burning ground 11 x 1.5 m for 3 s; flame feathers drift up from it and burn out.

### 7.3 Storm (Varn)

- **Arc.** *Tell 0.12 s:* two claws snap forwards; the mane stands up. *Travel:* none. A bolt to the target exists for three frames with new kinks in each, then jumps to up to four more targets within 6 m, 0.05 s per jump. *Impact:* a spark ball of 0.4 m on each; for two frames each victim is a dark shape with a yellow rim. *Residue:* a scorch tree of 1 m under each victim, 3 s.
- **Thunderclap** (impact). *Tell 0.20 s:* he claps both hands above his head. *Travel:* a ring from his body to 6 m in 0.15 s: a white edge, a band of bent air behind it, twelve lightning spokes that flicker. *Impact:* enemies fly back 4 m in a low arc; shake medium. *Residue:* grass bent outwards in a ring for 3 s.
- **Ball Lightning.** *Tell 0.25 s:* he cups both hands and pushes. *Travel:* an orb of 0.8 m, 1.2 m above the ground, 3.5 m/s for 18 m, with three arcs circling a white core. Every 0.4 s a thin arc jumps to the nearest enemy within 4 m. *Impact:* at the end it pops with a ring of 3 m and a crack. *Residue:* a faint scorched line under its path, a glowing trail for 0.5 s.
- **Boltstep** (mobility). *Tell 0.12 s:* he coils, the eyes flash, and a dotted zigzag runs over the ground to the target point in 0.05 s. *Travel:* 0.06 s. His body is gone; a thick bolt arches from where he stood, 5 m up and down to the target, for three frames. A yellow outline of him stays at the start for 0.2 s. *Impact:* he is there in a three-point crouch, one fist on the ground; eight forks run 2.5 m over the ground; a thunder crack; shake small. *Residue:* scorch trees of 2 m at both ends, 4 s. If he may go again, his outline keeps glowing yellow for 0.6 s and a ring pulses at his feet; three steps draw three arches across the field.

### 7.4 Stone (Varn)

- **Boulder** (impact). *Tell 0.30 s:* both hands drive into the ground and tear out a boulder of 1.1 m with turf on top. *Travel:* an overarm throw, 20 m/s, a low arc peaking at 2 m, tumbling and shedding dirt. *Impact:* it breaks into 8 to 10 chunks that bounce once; a dust ring of 2.5 m; shake small; hit stop 70 ms. *Residue:* chunks for 4 s, a crack decal at the hit, and a pit of 1.2 m where it was pulled out.
- **Spine Ridge** (impact). *Tell 0.25 s:* a stomp, and one arm rakes upwards along the aim line. *Travel:* nine spikes of 0.8 to 1.8 m erupt one after another along 12 m, 0.04 s apart, leaning left and right by 15° in turn, throwing dirt sideways. *Impact:* enemies are tossed up 1 m. *Residue:* the spikes stand for 2.5 s, then crumble and sink in 0.4 s; a furrow of 12 m stays for 6 s.
- **Obelisk.** *Tell 0.30 s:* an open palm lifts. *Travel:* a four-sided tapering pillar, 3.2 m tall and 0.9 m wide, rises at the target in 0.25 s with a slight overshoot and a skirt of dust; one sand-gold rune on each face. It stands 10 s and chips when shots hit it. *Second cast:* he shoves the air; the pillar tips 20°, snaps at the base and flies 14 m at 24 m/s, turning lengthwise. *Impact:* it shatters into slabs with a dust burst of 3 m; hit stop 80 ms. *Residue:* a stump and rubble for 6 s.
- **Quakestep** (mobility, impact). *Tell 0.15 s:* a deep squat, both fists on the ground; gold cracks outline a slab of 2 x 2 m under him. *Travel:* the slab tips up to 50° in 0.1 s and throws him: an arc 9 m long and 4.5 m high, 0.75 s in the air, one slow forward somersault, then feet first. Turf and stones fly with him. The camera pulls back 10 %. *Impact:* feet and one fist; a ring of twelve wedges of 0.5 m thrusts up at 3 m; a dust ring; shake large. *Residue:* the tipped slab settles back after 3 s; the wedge ring stands 3 s.

### 7.5 Void (Varn)

- **Null Dart.** *Tell 0.12 s:* two fingers flick; a black point appears. *Travel:* a black needle of 0.2 m with a thin white ring, 40 m/s, straight; colours along its path invert for 0.1 s. *Impact:* the target loses its colour for 0.2 s; mana threads and bits of ward pattern flow **back** along the path into his hand over 0.4 s. *Residue:* a 0.5 m circle of flat grey grass for 2 s.
- **Gravity Well.** *Tell 0.25 s:* an outstretched fist closes and pulls towards him. *Travel:* none: a black sphere of 0.6 m appears at the target, 1.2 m above the ground, with a bright ring of 1.5 m. For 3 s grass tips, dust, embers, droplets and rubble within 4 m spiral into it; enemies are dragged, leaning back, heels sliding. *Impact:* it closes with a one-frame white ring, and everything hops 0.3 m inwards. *Residue:* a pinwheel of flattened grass, 4 m, 5 s.
- **Eclipse.** *Tell 0.20 s:* both hands form a circle in front of the chest and a dark disc forms between them. *Travel:* a beam of up to 16 m with a black core and a blazing thin edge; it widens from 0.15 to 0.6 m over 3 s; rings run along it **towards** him. The scene darkens by 10 to 25 % as it ramps. *Impact:* a black disc of 1 m with a corona on the target; flakes of the target's colour stream back along the beam. *Residue:* a line of black glass under the beam for 3 s.
- **Riftwalk** (mobility). *Tell 0.12 s:* he folds his arms in and is pinched into a vertical line. *Travel:* none. For 0.1 s he does not exist. At the start a ring contracts from 2 m to nothing in 0.1 s; at the target a ring bursts to 2.5 m in 0.12 s and he unfolds from a line. *Impact:* both rings hurt. *Residue:* a standing tear at the start, 1.8 m tall, dark with stars inside and a magenta edge, and a hairline seam on the ground to where he is, both for 3 s. The second cast pulls him backwards along the seam; the tear then zips shut.

### 7.6 The five mobility spells as one movement

Each moves the body in a different way, and each ends in the pose the next one starts from.

| Spell | Path | Body | Ends in |
|---|---|---|---|
| Glissade | flat on the ground, straight | rigid, side on, low | a low spin |
| Phoenix Rush | a shallow swoop 1.2 m up | level, arms swept back, inside a bird, Fire coat readable | a run |
| Boltstep | an arch overhead, no time | absent | a three-point crouch, fist down |
| Quakestep | a high parabola, slow | tucked, one somersault | feet and one fist down |
| Riftwalk | no path | folded to a line | standing, unfolding |

- From 60 % of its travel a mobility spell can be cut by another attunement's mobility spell. Speed and direction carry over.
- Link poses: the spin of Glissade is the crouch of Phoenix Rush; the landing of Boltstep is the squat of Quakestep; the landing of Quakestep folds straight into Riftwalk.
- The residues join into one line on the ground: ice ribbon, fire lane, two scorch trees, slab and wedge ring, seam and tear. A player who chains all five has drawn a path in five materials.
- The camera does not cut. It widens the FOV by up to 6° while a chain runs and returns over 0.5 s.

### 7.7 Borran (Fire, molten)

He carries no weapon on his sheet. What he swings, he makes.

- **Magma Maul** (impact). *Tell 0.30 s:* hands together overhead; a maul head of glowing rock, 0.7 m, forms on a black slag haft of 1.6 m. *Travel:* a level cleave of 160° at 3.2 m in 0.18 s, trailing an arc of molten drops. *Impact:* hit stop 60 ms; molten gobbets splash; enemies are knocked sideways. *Residue:* an arc of spatter that cools from orange to black in 3 s. The maul falls apart into slag after the swing.
- **Kiln Roar.** *Tell 0.25 s:* the head rears back, the chest glows from inside between the ribs like a furnace door, then he bellows and stamps. *Travel:* a ring of bent hot air with an orange leading edge, to 9 m in 0.3 s. *Impact:* each enemy caught gets a small burning horn mark above the head and snaps its head towards him. *Residue:* for 6 s a 4 m circle of cracked glowing earth, heat shimmer and embers around him.
- **Slag Barrage.** *Tell 0.30 s:* he scoops from the ground with both hands and heaves. *Travel:* five rocks of 0.4 m in high arcs (7 m at the top) into a 4 m circle, 0.12 s apart, black smoke with an orange core; a small glowing circle marks each landing 0.4 s ahead. *Impact:* each bursts into a splash of 1.5 m. *Residue:* slag puddles of 1 m that glow 3 s and then stay as black glass for 8 s.
- **Horn Charge** (impact). *Tell 0.25 s:* a hoof paws the ground twice and strikes sparks; the horns drop and their tips heat to white. *Travel:* 12 m in 0.6 s, head down, a wedge of heat and sparks in front; enemies are caught on horns and shoulders and carried. *Impact:* a toss: the carried fly 3 m on and fall; shake medium. *Residue:* a scorched furrow of 12 x 1 m with glowing hoofprints, 3 s.
- **Bulwark** (signature): section 6.4.

### 7.8 Ysra (Tide)

Her water comes out of the bronze censer on her belt and out of the ground. The censer pours cold mist, never smoke.

- **Tidehook.** *Tell 0.20 s:* she rears to her full height and swings the censer forwards on its chain. *Travel:* a rope of dark green water, 0.25 m thick, with a standing wave along it and a curled crest of foam as the hook; 40 m/s, up to 14 m. On a hit the hook closes in one loop around the target's waist. The rope then shortens and drags the target 6 m in 0.35 s, skidding, with a bow wave of spray, through whatever lies between. *Impact:* a splash of 1.5 m where it comes to rest; the target stumbles. *Residue:* a wet streak 14 x 0.6 m for 6 s.
- **Riptide.** *Tell 0.25 s:* both arms sweep from behind to the front, low; the tail lashes; water wells up behind her. *Travel:* a wave 4 m wide and 1.6 m high with a curling foam crest rolls 12 m in 1.0 s; enemies tumble inside it as dark shapes. *Held:* she rides it, torso leaning forwards on the crest, the tail a dark S inside the wave, crest tendrils streaming. *Impact:* the wave breaks and collapses into a wash of foam 5 m wide; what it carried is dropped, soaked, on the ground. *Residue:* a sheet of shallow water, 4 x 12 m, 6 s; in its last 0.5 s it drains into the soil in small swirls.
- **Constrict** (impact): section 10b.3.
- **Mirrorpool.** *Tell 0.30 s:* she lowers the censer to the ground and tips it. *Travel:* none. Mist pours out, and under it a still pool of 4 m forms in 0.3 s: a dark mirror with a thin foam rim. Mist stands 1.2 m high over it and turns slowly. 6 s. Allies inside: mana threads rise out of the water into them. *Echo:* when an ally casts from the pool, its reflection, pale green and upside down, rises out of the water for 0.4 s, repeats the gesture and casts the same spell at 60 % opacity with a green-silver tint. To the player, allies in the mist stay visible as soft silhouettes with their rings. *Variants:* Storm puts yellow arcs skating over the surface; Frost turns the mist to glittering ice dust and frosts the rim; Fire burns the mist off in white steam columns that rise fast. *Residue:* a dark damp circle for 4 s.
- **Pour** (signature). *Tell 0.15 s:* one palm rises. *Travel:* while held, an arc of water as thick as a wrist with a braided core of mana threads leaves her palm, peaks 1.5 m above the straight line and lands on the ally's chest; drops fall from the arc. The water is Tide green (`#3FA98A` body, `#0F4A3E` in shadow) and the braided core is mana (`#8FA2FF` with `#E6EAFF` highlights), a third of the stream's width: this is the stream of shot 07. Shot 08 draws it plain green, without the core; the core is what says "mana" and it is always there. If the ally is committing mana to a ward, the arc lands on the ward's fill line instead. *Impact:* the ally's hands and veins glow `#8FA2FF`. *Residue:* on release the arc falls as a short line of rain.

### 7.9 Hernshaw (Life and Death)

- **Pinions.** *Tell 0.20 s:* one wing snaps open from sleeve to wing and shows its pale inside. *Travel:* nine feathers of 0.5 m in a 50° fan, 30 m/s, 12 m, turning slowly on their long axis. A feather turns its white face out as it passes through an ally and its black face out before it hits an enemy. *Impact:* enemy: a soft thud, the feather stays lodged, grey spreads 0.3 m around it. Ally: a clear note, and a gold shimmer runs up the body. *Residue:* feathers that hit nothing stand in the ground for 3 s and crumble to ash.
- **Reedbed.** *Tell 0.30 s:* one slow stalking step, the beak dips. *Travel:* about 120 pale reeds of 0.8 to 1.6 m grow from the centre outwards in 0.4 s over a circle of 5 m and sway. Within 1 m of an ally the reeds open their plumes, light up and send motes to the ally. Within 1 m of an enemy they turn grey and brittle, lean away, wind around its ankles, and thin grey threads run from the enemy down into the roots. *Impact:* none. *Residue:* at 6 s all reeds dry, bow and fall as chaff in 0.5 s; a flattened straw circle stays 4 s.
- **Stillpoint.** *Tell, up to 1.5 s while held:* she stops completely. No sway, no breath; only crest, hem and lantern move. The neck draws back into a tight S. A hairline of lantern light joins her beak to the target, and a ring closes on the target as the wait fills. Sound around her drops by 6 dB. *Travel:* the neck uncoils in 0.05 s. A stroke like a single line of ink with a white-gold edge crosses up to 12 m in one frame. *Impact:* enemy: a vertical black and gold slash, all colour leaves it for 0.3 s, black feathers burst out; the size grows with its missing health; if it dies it comes apart into feathers. Ally: the stroke ends in two wings of white light that open behind the ally for 0.4 s; brighter the closer to death it was. *Residue:* one feather drifting down where she stood.
- **Moult.** *Tell 0.25 s:* both wings open towards the ally and shake once. *Travel:* a coat of dark grey feathers covers the ally and bursts off in 0.25 s; a gold wash rises from its feet to its head in 0.4 s. The shed feathers circle the ally once in 0.3 s and stream to the nearest enemy at 20 m/s, each carrying the look of an affliction it took (embers, rime, sparks). *Impact:* they pepper the enemy in a quick rattle. *Residue:* a few feathers on the ground for 3 s.
- **Crossing** (signature, mobility). *Tell 0.10 s:* both wings snap open to 3.6 m. This is the largest showing of the pale gold inside. *Travel:* 9 m in 0.6 s, 1 m above ground or water, neck folded, legs trailing straight, one slow wingbeat. The wing that passes over an enemy sheds black feathers, the wing over an ally white ones; the wing tips draw two lines of lantern light. *Impact:* a back-beat, two steps, wings fold to sleeves in 0.3 s. *Revive:* landing beside a fallen companion she sets the lantern down; the coin spins up gold; a column of warm light 4 m tall; the companion rises through a burst of white feathers in 0.8 s. *Residue:* a drifting line of feathers along the path, 2 s.

### 7.10 Basic attacks

Left mouse, or the A button on the phone. Two swings in turn (`basic_1`, `basic_2`, 0.35 s each). They cost nothing and each hit returns a little mana: one mana thread (4.8) runs from the hit point back into the attacker's chest in 0.25 s, with a soft tick. Hit stop 30 ms. No ground marker; the target shows the bracket of 7.11. A basic attack never has a tell longer than 0.1 s, never shakes the camera and never leaves a surface.

| Character | Swing | What flies | Impact | Residue |
|---|---|---|---|---|
| Varn, Frost | claw swipe, right then left | a shard of 0.3 m, 40 m/s, straight, up to 16 m [D] | a six-point star of 0.3 m | two needles on the ground, 1 s |
| Varn, Fire | the same swipe | a teardrop of flame, 0.25 m, 30 m/s, with a 0.5 m tail | a pop of 0.3 m | one spark that drifts up |
| Varn, Storm | the same swipe | nothing travels: a thin arc exists for two frames from claw to target | a spark ball of 0.2 m | none |
| Varn, Stone | the same swipe, heavier (the shoulder drops) | a fist-sized rock, 22 m/s, in a low arc | a dust puff of 0.4 m; the rock bounces once | the rock lies 2 s |
| Varn, Void | the same swipe | a black bead of 0.1 m with a white ring, 35 m/s | the target loses colour for 0.1 s; a second mana thread returns | none |
| Borran | backhand with the wrapped forearm, then a hoof stamp; reach 3 m | nothing: he strikes | orange sparks and three molten drops, 0.3 m | drops cool to black in 1 s |
| Ysra | bite (a lunge of 2.5 m with the upper body), then a tail slap with the last metre of the tail; plain teeth | nothing | a splash of eight white drops | a wet mark of 0.4 m, 2 s |
| Hernshaw | the neck strike of 10.2; reach 2.5 m, and the effect carries it to 8 m [D] as a hairline of lantern light for one frame | one feather, 0.3 m: black face to an enemy | a soft thud; grey spreads 0.15 m. If the data file lets a basic attack turn the coin, the turn of 7.12 plays | the feather drops after 1 s |

Reaches and ranges in this table are visual defaults [D]. During Afterglow (7b.4) the wolf throws the new element's shard from a hand that still wears the old coat; the shard has no sheath, because only a spell carries both elements. With Cadence at five steps the shard takes all five colours in turn, one per swing.

### 7.11 Aim previews and footprints

One language for desktop hover, the phone's drag-aim (12.2) and paused orders (11.8). A preview is drawn on the ground in the **pale** tone of the caster's element (section 4, signal colours): a line of 4 cm at 70 %, with a fill of 12 % inside closed shapes. It is never crimson and never filled above 12 %: fills belong to enemy tells (9.2). The range limit is a ring of dashes (0.3 m on, 0.3 m off) around the caster, shown only while aiming. A target that would be hit gets four corner brackets in the same tone; an ally that would be mended, fed or covered gets a full thin ring instead. On desktop the preview shows while the spell key is held (quick cast on press shows it for the 0.12 to 0.35 s of the tell); on the phone while the button is dragged; while paused it stays until the order has run.

Sizes are those of the effects above. Ranges marked [D] are not in `DESIGN.md` and are visual defaults until the data file sets them.

| Spell | Shape of the preview | Size and range |
|---|---|---|
| Ice Lance | straight lane with an arrow head | 0.4 m wide, 30 m [D] |
| Rime Fan | sector with nine radial ticks | 80°, 8 m |
| Hail Crown | ring around the wolf (the reach of the shards) | radius 9 m; no aim needed |
| Glissade | lane with hexagon ticks, landing mark at the end | 1.2 x 10 m |
| Cinder Trio | three curved lines meeting on the target | 1.5 m wide in all, range 22 m [D] |
| Flame Lash | sector, with the sweep direction as an arrow along its edge | 140°, 6 m |
| Comet | ring at the cursor with inward ticks | radius 3.5 m, range 24 m [D] |
| Phoenix Rush | lane with a wing-shaped head, landing mark | 1.5 x 11 m |
| Arc | brackets on the first target and thin links to the next four | jumps of 6 m, range 18 m [D] |
| Thunderclap | ring around the wolf | radius 6 m |
| Ball Lightning | centre line with a corridor around it | corridor 8 m wide (4 m each side), 18 m long |
| Boltstep | dotted zigzag to a landing ring; the ring doubles when the target allows another step | ring 2.5 m, range 14 m |
| Boulder | low arc line to an impact ring | ring 2.5 m, range 18 m [D] |
| Spine Ridge | lane with nine cross ticks | 1.2 x 12 m |
| Obelisk | square at the cursor; for the second cast a lane from the pillar | 0.9 m square, range 16 m [D]; lane 0.9 x 14 m |
| Quakestep | high arc line to a landing ring with twelve ticks | arc 9 m long, ring radius 3 m |
| Null Dart | hairline | 0.2 m wide, 30 m [D] |
| Gravity Well | ring at the cursor with inward spiral ticks | radius 4 m, range 18 m [D] |
| Eclipse | lane that widens towards its end | 0.15 to 0.6 m wide, 16 m |
| Riftwalk | a ring at his feet, a ring at the target and a hairline between | rings 2 m and 2.5 m, range 9 m |
| Magma Maul | sector | 160°, 3.2 m |
| Kiln Roar | ring around Borran, inner ring for the aura | radius 9 m; aura 4 m across |
| Slag Barrage | ring at the cursor with five small circles | 4 m across, range 16 m [D] |
| Horn Charge | lane with a horn-shaped head | 1.6 x 12 m |
| Bulwark | the arc with three chevrons (6.4), ember line from his hoof | arc 4.5 m, range 14 m |
| Tidehook | lane with a hook at the end, and a dashed line from the target 6 m back towards her | 0.6 x 14 m |
| Riptide | lane with a wave line as its head | 4 x 12 m |
| Constrict | brackets on one enemy and a ring of two turns around its feet; the ring is drawn broken when the target is out of reach | reach 5 m |
| Mirrorpool | ring at the cursor with a mist tick at each quarter | 4 m across, range 10 m [D] |
| Pour | thin arc line to an ally, ring on the ally | range 16 m [D] |
| Pinions | sector with nine ticks; enemies in it get brackets, allies get rings | 50°, 12 m |
| Reedbed | ring at the cursor with short upright ticks | 5 m across, range 14 m [D] |
| Stillpoint | hairline to one target; the closing ring of 7.9 | 12 m |
| Moult | ring on an ally and a dashed line from it to the nearest enemy | range 14 m [D] |
| Crossing | lane as wide as the open wings, landing mark; a fallen companion within 1.5 m of the landing mark gets a gold ring | 3.6 x 9 m |

### 7.12 The heron's coin on her five moves [U]

The rule (`DESIGN.md`): harming turns the coin to Life, healing turns it to Death, and her next effect on the side that shows is 40 % stronger. The player must see three things: which side shows, that the next effect on that side is the strong one, and that the strong one has just happened.

**The coin in the world.** The disc on her belt (10.1) is hidden at rest and a larger copy floats 0.25 m in front of the belt: 0.20 m across, upright, facing the camera, the S-curve dividing it. The half that shows is lit (Life: gold `#F2C76A`, emissive 1.5; Death: bone white rim around black `#1C1A1C`, emissive 0.6 on the rim only), the other half is dark. Around it turns one thin ring of 0.30 m in the lit side's colour: the ring is the sign that the next effect on that side is stronger. At the start Life shows, so that her first heal is the strong one [D] (`coin.start` in the data file).

**The turn**, 0.2 s: the coin spins once about its vertical axis, edge on at 0.1 s, with one ring of 0.4 m in the new side's colour that expands and fades; a short ring of metal (13.2). Her lantern flares when it turns to Life and dips by 40 % for 0.3 s when it turns to Death. The HUD coin beside her portrait turns in the same 0.2 s (11.6).

**The strong effect**, on either side: the effect is drawn 20 % larger, the coin's ring leaves the coin and travels with the effect, and the impact has one extra ring of 1.2 m (gold for Life, ash grey `#7A746C` with a black inner line for Death). Sound: the impact one octave doubled. When one cast touches both enemies and allies, only the side that showed at the cast is drawn strong. The turn is drawn once per cast, never once per target; which way it turns is decided by the rules, not here.

| Move | Death side, plain | Death side, strong | Life side, plain | Life side, strong |
|---|---|---|---|---|
| **Pinions** | black face out; a feather lodges, grey spreads 0.3 m | feathers 0.6 m long with a grey halo of 0.3 m in flight; two feathers lodge per enemy; grey spreads 0.5 m | white face out; a clear note, a gold shimmer runs up the body | feathers 0.6 m, gold-edged and trailing motes; the shimmer runs up twice and leaves two circling feathers at once |
| **Reedbed** | near enemies the reeds grey, lean away, wind around ankles; grey threads run into the roots | the grey reaches 1.5 m from each enemy instead of 1 m; the reeds stand 2 m tall there and their plumes shed ash; the threads are doubled | near allies plumes open, light up, send motes | the open plumes reach 1.5 m; marigolds open at the allies' feet; the motes come twice as often |
| **Stillpoint** | black and gold slash, colour leaves the target for 0.3 s, black feathers burst | the stroke is 6 cm wide instead of 3; the slash is 20 % taller; colour leaves for 0.5 s and a 2 m grey halo holds for 0.5 s | two wings of white light open behind the ally for 0.4 s | the wings are 3 m instead of 2.4 m, hold 0.6 s, and a ring of gold runs out over the ground to 2 m |
| **Moult** | the shed feathers fly to the nearest enemy and pepper it | the shed feathers take a black edge and each lodges (a Wither stack's feather); the rattle is lower | grey coat bursts off, a gold wash rises feet to head in 0.4 s | the wash rises twice; small marigolds open in the ally's last three footprints |
| **Crossing** | the wing over an enemy sheds black feathers | that wing leaves a grey wake 1 m wide on the ground for 2 s | the wing over an ally sheds white feathers | that wing's line of lantern light widens to 0.3 m and falls as motes on the ally |

Moult's two halves follow the coin like any other move: the heal is strong if Life shows when she casts, the shed feathers are strong if Death shows.

**The mote** (an enemy dies withered): the grey body comes apart into leaves, and from the place of its chest one gold mote of 0.12 m with a comet tail of 0.5 m rises 1 m in 0.2 s, then flies to the nearest ally at 12 m/s on a curve and sinks into the chest; a small gold ring of 0.6 m and a soft chime; the ally's health cells tick up by 8. Pyre's firebird and Reap's stream (7b.2) are separate effects and are drawn as well when both apply.

Nothing in any of this is green, wet or bubbling. Death is the absence of colour, not a substance.

## 7b. Synergies

### 7b.1 Primes: how a marked body reads in a crowd

Every prime shows in three places at once: a treatment of the **body**, a mark on the **ground** that follows it, and a 16 px glyph **pip** over its health bar (at most three, newest on the left). The body treatment alone must be enough at 15 m.

| Prime | On the body | On the ground | Motion of the victim |
|---|---|---|---|
| **Chilled** (Frost, 1 or 2 stacks) | a rime crust climbs from the feet: to the knees at one stack, to the hips at two; breath plumes; shadows tinted `#9AD4FF` | a rime ring of 0.6 m | animation speed x 0.85 and x 0.7 |
| **Frozen** (3 stacks, 1.6 s) | a faceted shell of pale ice over the whole body with three spikes standing out of it; a white glint sweeps over it every 0.8 s | a rime star of 1.5 m | pose frozen |
| **Burning** (Fire) | flame tongues from shoulders and head, body darkened with an orange rim, embers shed, a smoke trail | a scorch trail | flinches every second |
| **Charged** (Storm) | two or three small arcs crawl over it in steps; hair and cloth stand out | sparks at the feet | a two-frame freeze with a yellow rim every 0.6 s |
| **Cracked** (Stone) | sand-gold crack lines across the torso, armour pieces missing, dust falling | pebbles and chips | poise bar shown under the health bar |
| **Slagged** (after Slag) | a crust of dull red-black rock with orange seams, slow drips that harden | glowing drops | animation speed x 0.6, heavy steps |
| **Hollow** (Void) | a black disc of 0.3 m with a bright rim in the chest; 40 % less colour; mana threads leak upwards out of the disc and vanish; its ward flickers | its shadow is larger and leans the wrong way | shoulders sag |
| **Soaked** (Tide) | 30 % darker and glossy, one hard highlight, cloth clinging, white drops falling from elbows and chin at a steady rate | a puddle of 0.8 m that follows, with a ripple ring at every step | none |
| **Withered** (Life and Death, 1 to 8 stacks) | one lodged black feather per stack; grey spreads from each feather until the body is ash-coloured at eight; ash flakes fall | grass turns grey in a 0.5 m circle; a few fallen leaves | droops a little more per stack |
| **Mended** (ally) | gold motes rising, two small white feathers circling slowly | a soft glow, tiny reed shoots in the footprints | none |
| **Flow** (ally) | mana threads rising from the feet through the body; a wet sheen without darkening | a ripple ring every 0.5 s | none |
| **Magnetised** (after Magnetise) | six curved field lines around it, chips of stone and metal in orbit | iron dust in rays | pulled upright |
| **In Stasis** | grey and motionless inside a dark faceted sphere of 2 m with a white ring; stored hits hang on the sphere as glowing marks | nothing moves, grass frozen | none at all |
| **Mired** (after Mire) | sunk to the knees in mud, thick splashes | a glossy brown pool of 2.5 m with slow ripples | wading |
| **Silenced** (after Blackout) | all its glows are out: eyes, hands, focus; a broken circle over the mouth | none | casting gestures fizzle |
| **Blinded by steam** (Thaw, Scald) | head swivels, free hand in front of the face | inside a white cloud | staggers on the spot |

Soaked is the prime most reactions want, so it is the loudest: the steady white drip and the following puddle are visible from the overhead camera.

**Pips.** A pip is a 16 px disc of HUD ink `#1B1526` with a 1 px rim and a 12 px glyph, both in the prime's signal colour (section 4). The rim is the timer: it drains clockwise from the top over the prime's life (4 to 6 s) and blinks at 4 Hz in the last second. Stacks are a 9 px numeral at the lower right in parchment. A prime that is consumed by a reaction ends with its pip flying 20 px towards the reaction's name; one that runs out simply fades in 0.2 s, and the body treatment fades with it. Pips sit in one row centred over the health bar of an enemy (9.1) and at the lower edge of a portrait (11.6), and they are the same picture in both places.

| Prime | Pip glyph | Colour |
|---|---|---|
| Chilled, with stack numeral 1 or 2 | the Frost glyph of 11.4 | `#9AD4FF` |
| Frozen | the Frost glyph inside a hexagon outline | `#F2FAFF` |
| Burning | the Fire glyph | `#FF9A2E` |
| Charged | the Storm glyph | `#FFE94A` |
| Cracked | the Stone glyph with a crack across it | `#E9C57C` |
| Slagged | a drop with a flat crust on top | `#E2451B` |
| Hollow | the Void glyph: a ring with a dark centre | `#D14BE6` |
| Soaked | the Tide glyph (a wave with one drop above it) | `#3FA98A` |
| Withered, with stack numeral 1 to 8 | a feather pointing down | `#7A746C` on a bone white `#EDE3CC` rim |
| Mended | a feather pointing up | `#F2C76A` |
| Flow | three rising threads | `#8FA2FF` |
| Magnetised | a horseshoe of two field lines | `#FFE94A` with a `#E9C57C` rim |
| In Stasis | a twelve-tick ring | `#D14BE6` with a `#9AD4FF` rim |
| Mired | a wave under a wedge | `#E9C57C` with a `#3FA98A` rim |
| Silenced | a broken circle | `#7A746C` |
| Blinded by steam | a closed eye | `#E8DCC0` |

When more than three primes are present the three newest show and a 9 px "+" stands to their right.

### 7b.2 Reactions

Common frame, so that every reaction is recognised as "a reaction" before it is recognised as which one:

- 50 ms hit stop on the victim.
- A two-colour ring, inner colour of the prime, outer colour of the trigger, from 0 to 2 m in 0.12 s. The colours are the signal colours of section 4; impact as a trigger is parchment `#E8DCC0`, Wither as a prime is ash `#7A746C`. Each band is 6 cm wide with a 2 cm dark line between them, so the pair reads on any ground.
- The name, once, at the target: small caps in parchment with an underline in the two colours, rising 0.4 m. The first time in a session it is 28 px and holds 1.5 s; later 18 px and 0.7 s. It has a 1 px ink outline and no panel behind it (shot 03 shows it at about 18 px, 1.6 m above the victim's feet). On the phone the sizes are 16 and 12 px.
- When several victims react in the same 0.3 s (Fork, Shatter in a pack), the name shows once, at the first victim; every victim still gets its ring.
- A dyad: the notes of the two elements sound together (section 13.1) under the reaction's own sound.
- Size limits: peak radius 2 to 8 m, peak length 0.3 to 1.0 s, shake small to medium, at most one white frame. No change to the sky or to the world's light: that belongs to rituals.

**The wolf's ten pairs**

| Reaction | Signature | Timing | Sound |
|---|---|---|---|
| **Shatter** (Frozen + impact or Stone) | the ice shell goes white and cracks race from the hit point; it bursts into 24 shards that fly out flat, 4 to 6 m, each with a white streak, and stick in neighbours and ground; neighbours get rime. Only chilled: 8 shards, half size, no burst of the body | hit stop 80 ms, cracks 3 frames, burst at 0.08 s, shards land by 0.5 s; shake medium; 2 % zoom punch | a great pane of glass breaking (noise through resonators at 2 to 6 kHz), an 80 Hz knock, tinkling for 0.8 s |
| **Thaw** (Frost + Fire) | rime turns orange at its edges and flashes to steam: a soft white cloud with warm light from below swells to 4 m and stays; those inside are blinded; the victim comes out dripping | cloud to 4 m in 0.3 s, stays 2.5 s | a long hiss with a falling high-pass, a faint kettle note |
| **Superconduct** (Frost + Storm) | the bolt turns blue white and **perfectly straight**: no kinks. It passes through the ward, leaving a clean round hole with a rime edge, and stands 3 m out of the victim's back; current runs through the victim's rime in hexagons | 0.15 s | one pure tone, 1.8 kHz, with a fast decay and a sub thump. A tone, not a crack |
| **Stasis** (Frost + Void) | a dark faceted sphere of 2 m closes around the victim; inside everything is grey and still; twelve ticks on a white ring count 1.5 s down; every hit that lands hangs on the sphere as a mark in its element's colour; at the end all marks slam inwards at once and their effects play together | closes in 0.1 s, holds 1.5 s, release 0.1 s, one white frame | sound around it is low-passed; a tick per mark; release is a reversed cymbal into one big combined hit |
| **Flashover** (Fire + Storm) | the bolt turns orange white, and a ribbon of fire runs along every segment of it from source to targets; a fireball of 1.5 m pops on each; the zigzag stays burning in the air | fire front 0.12 s, pops 0.05 s apart, burning line 0.3 s | crack, then whoomph, whoomph, whoomph |
| **Slag** (Fire + Stone) | the rock on and around the victim glows and runs: a molten glaze coats it and drips, then crusts over dark with glowing seams; armour pieces slide off as glowing lumps. **Quench** (next Frost hit): the crust goes to black glass in one frame, a jet of steam, and ice closes over it | glaze 0.2 s, crust by 0.6 s; quench 0.1 s | a thick sizzle, then clinker crackle as it cools; quench is a hard hiss |
| **Backdraft** (Fire + Void) | all flames on the victim and nearby bend into its chest and are gone; nothing for 60 ms; then a fireball with a **black core** and a ring of fire of 3 m; neighbours slide 2 m inwards | pull 0.15 s, gap 0.06 s, burst 0.2 s; shake medium | a rising suck, a gap, a hollow boom |
| **Magnetise** (Storm + Stone) | six field lines curve around the victim to 2.5 m; stone chips and sparks orbit it; enemies within 4 m slide in and clang against it; projectiles visibly bend towards it | field up in 0.1 s, lasts 4 s, lines snap at the end | a hum rising from 60 to 120 Hz, metal clanks, a snap |
| **Blackout** (Storm + Void) | the victim's ward shell collapses inwards as lightning and strikes its owner; then every glow on it goes out, and lights within 5 m dip twice like a failing lamp | collapse 0.2 s, two dips of 0.08 s, dark 2 s | a saw tone falling from 800 to 40 Hz in 0.4 s, a relay clack |
| **Deadfall** (Stone + Void) | the victim rises 3 m, slowly, turning, small stones floating with it, a dark sphere beneath; it hangs; it comes down in 0.08 s as a vertical streak; a crater decal of 3 m, a ring of wedges, a shock ring to 5 m that knocks others down | lift 0.35 s, hang 0.1 s, drop 0.08 s; shake large | a low reversed swell, a gap, then the heaviest thud of the tactical game (35 Hz) and cracking rock |

**Soaked plus**

| Reaction | Signature | Timing | Sound |
|---|---|---|---|
| **Fork** (Storm) | the water on the victim flashes white green and the bolt splits into three to six branches to everyone within 6 m; every soaked victim forks again 0.06 s later: a tree of light grows through the pack in three generations. Where there is water on the ground the branches skate over its surface as bright crawling lines. Each soaked victim's water is blown off its shoulders as jets of white spray. Afterwards a scorch tree on the ground joins all victims | whole tree in 0.25 s; scorch 4 s; shake small per generation | a cascade of cracks, each generation higher, with wet sizzle, and a roll of thunder for 0.8 s |
| **Flash Freeze** (Frost) | the water freezes in one frame: drops stop in the air as icicles, the puddle becomes an ice disc with a frozen splash crown of 1.2 m, and the body is inside clear dark glass ice, clearer than ordinary Frozen | 1 frame, creak for 0.3 s | a sharp rising "kshink", then a creak |
| **Mire** (Stone) | the ground within 2.5 m turns to glossy brown mud with slow thick ripples; the victim sinks 0.35 m to the knees; fat drops of mud fly | sink 0.3 s, lasts 5 s | a wet thud and a deep suck, no high frequencies |
| **Undertow** (Void) | the water is pulled off every soaked enemy within 8 m in ribbons towards one point, and the bodies are dragged along with it, heels trailing; where they meet a dark whirlpool of 2 m turns on the ground | 0.4 s pull, whirlpool 1 s | a drain sucking, then a thump as they collide |
| **Scald** (Fire) | the water turns to steam at once: a hard white jet 3 m straight up with an orange core, and a ring cloud to 3.5 m. Faster and angrier than Thaw. The victim is dry and bare of its sheen | jet 0.15 s, cloud 1.5 s | a violent hiss with a whistle |
| **Floodplain** (Life and Death) | pale gold light runs through all joined water like dye, and reeds spring up along it; for 2 s the water is a milky gold mirror. Around enemies in it the reeds grey and bow, and black feathers rise out of the water into them. Around allies the reeds open, and white feathers drift up | light spreads at 10 m/s; reeds stand 4 s | reeds in wind, and two bells an octave apart |

**Wither plus**

| Reaction | Signature | Timing | Sound |
|---|---|---|---|
| **Pyre** (Fire) | the lodged feathers catch one after another, then a tall narrow flame of straw gold and orange, 3 m, wraps the body, with burning chaff rising 8 m. If it dies: the body is a heap of ash, and a firebird with a wingspan of 1.2 m rises from it, circles the party once at 3 m and drops warm motes on each member | feathers 0.15 s, flame 0.6 s, firebird 1.5 s | kindling catching, a rush; the bird is four rising notes and a soft chord |
| **Galvanise** (Storm) | the bolt strips the black feathers from the victim and they ride the arc, yellow at the edges, to every target it reaches, and lodge there | 0.2 s | a crack and a dry rattle like a card in spokes |
| **Winterkill** (Frost) | the feathers and the grey body frost over like dead leaves in hoar frost; a ring of frozen fallen leaves, 1.5 m; ash flakes stop falling and hang. A later Shatter throws shards with a black feather inside each | 0.2 s, hangs while cold | brittle frost crackle and one hollow wind note |
| **Open Wound** (Stone or impact) | beside every lodged feather a second one bursts out; a black and gold slash opens across the body along the blow, with a spray of ash and dry petals; no blood. A thin stitched gold line lies over the mark for 3 s and fades when it can be opened again | 0.15 s, stitch 3 s | canvas tearing, a thud |
| **Reap** (Void) | one thin black curved stroke, 3 m, passes through the victim like a brush line (no blade is shown); feathers and grey are torn out as a stream that turns from black to gold on its way and splits to each party member, who blooms on arrival. The victim keeps its colour and loses its eyes' light | stroke 0.08 s, stream 0.5 s | a breath in, a clean high ring, then one soft chime per party member |

### 7b.3 Surfaces

| What meets what | Look | Sound |
|---|---|---|
| Fire on an ice ribbon | plates sag, turn glossy and break into a puddle strip in 0.4 s; a line of steam wisps | a soft hiss |
| Storm on a puddle, a water sheet or the shallows | yellow arcs skate over the whole surface for 3 s and are mirrored in it; the edge of the water flickers as a warning | a buzz at 100 Hz |
| Frost on water | ice spreads from the hit at 8 m/s as hexagonal cells with a white leading edge; matt, pale, with trapped bubbles; walkable | long creaks |
| Fire on a Reedbed | fire runs through from the side it was hit in 0.5 s; straw-gold flames of 2.5 m; burning chaff floats up for 3 s; a black circle remains | kindling |
| Storm on an Obelisk | a bolt runs up it and it bursts into 12 long splinters that fly 6 m | crack and rock |
| Fire on an Obelisk | it glows from inside for 0.2 s and bursts into hot shards that drip slag | a dull bang |
| Anything in a Gravity Well | embers, droplets, feathers, ice needles and rubble already in the air spiral in and colour the well | the well's hum takes the element's note |

What counts as which surface, and for how long. Lifetimes are those of the spells in section 7; nothing here is a new rule.

| Surface | Made by | Outline while active | Life |
|---|---|---|---|
| Ice ribbon | Glissade | white edge 4 cm | 5 s |
| Ice sheet | Frost on water; Flash Freeze's disc | white leading edge, then a pale rim | as long as the water it covers would have lasted; on the lake and the shallows 8 s [D] |
| Puddle or puddle strip | a melted ice ribbon, Thaw, Tidehook's wet streak | a foam line 3 cm, `#E4F2E6` | 6 s |
| Water sheet | Riptide (4 x 12 m), Mirrorpool (4 m, under mist) | foam line | 6 s |
| Lake and shallows | Vespermere; the lake that Spring Tide leaves (8.8, number 16) | the shoreline foam | permanent; Spring Tide's lake as given there |
| Burning ground | Comet, Phoenix Rush, a burning Reedbed | low flames along the edge | 3 s |
| Reedbed | Reedbed | the outer reeds | 6 s |
| Obelisk | Obelisk | none: it is a solid | 10 s |

- Water of any kind that touches other water is one body for Storm, Frost and Floodplain: the arcs, the ice and the gold light cross from one to the other without a seam.
- Electrified water shows its edge flickering yellow (`#FFE94A`) for 0.3 s before the arcs spread, in every tier: this is the warning, and it looks the same whoever electrified the water.
- An ice ribbon over water (Glissade across the lake) melts back into the lake without leaving a puddle strip.
- Low tier: surfaces are flat decals with the outline and no animated interior; arcs on water are six redrawn polylines instead of a field; burning ground is the scorch decal with eight flame cards.

### 7b.4 Afterglow

The new coat spreads from the chest (section 5.3) and stops at the elbows and at the base of the mane tips. For 1.2 s the forearms, hands and mane tips still wear the old coat and the old hand effects. The border creeps from the elbows to the claws over those 1.2 s; when it reaches the claw tips there is a small puff of the old element and Afterglow is over.

A spell cast in that time is visibly two things: a core in the new element and a sheath of the old one spiralling around it (a comet with frost needles around it, a bolt with a flame ribbon, a boulder glowing red). The HUD shows the old element as a second arc on the wheel that runs out. The old element's hand sound keeps playing quietly under the new one.

Only the first spell cast in those 1.2 s carries both (`DESIGN.md`). When it leaves the hand, the forearms, hands and mane tips switch to the new coat at once, in 0.1 s, with the same small puff of the old element, and the wheel's second arc is gone. Basic attacks do not use it up.

The sheath, by the old element. It is always thinner than the core (a third of its width), winds around it at two turns per second, and arrives at the target 0.04 s before the core, so that the prime is seen to land first.

| Old element | Sheath on a projectile or beam | On a ground or ring effect | On a mobility spell |
|---|---|---|---|
| Frost | six ice needles that orbit the core and point forwards; a line of cold mist | a rime edge 0.2 m wide that runs ahead of the effect's border | rime needles stream off the forearms; the first metre of the residue is frosted |
| Fire | a ribbon of flame in a spiral; embers shed | a line of low flame on the border | the forearms trail two flame ribbons of 1.5 m |
| Storm | one thin arc that jumps along the core in steps | sparks along the border, redrawn every second frame | a yellow outline on the forearms; two forks at the landing |
| Stone | four chips of rock that orbit and fall away at the impact | a ring of pebbles pushed ahead of the border | the forearm plates break off at the landing as eight chips |
| Void | a dark thread with a bright rim on the core's shadow side; the core's own light is dimmed 20 % near it | the border is preceded by a hairline that sucks dust inwards | the forearms are black up to the elbow and leave motes that rise |

Shot 04 is this state: Fire coat, rimed forearms, and the ice ribbon he made a moment ago under the firebird.

### 7b.5 Cadence

Five steps, shown on the mane, which the roam and fight cameras see from behind.

- The mane is split into five tiers by rest-pose height, from the nape (1.75 m) to the crown (2.25 m). Step n lights tier n. Tier colours are fixed from the bottom up [D]: Frost `#9AD4FF`, Fire `#FF9A2E`, Storm `#FFE94A`, Stone `#E9C57C`, Void `#D14BE6`. A lit tier is that colour at its tips, emissive 1.2, over whatever coat he wears.
- Each step also adds one thin streak of its colour down the spine and along both forearms.
- At five steps: all tiers lit, a slow sheen of the five colours runs over the whole coat every 1.5 s, footsteps throw sparks in five colours, and a pentagon of light, 1.2 m, turns slowly under his feet. His next ritual circle shows its first seat already filled.
- Gaining a step: the tier lights from root to tip in 0.15 s with a rising note (step n plays the n-th note of the scale in 13.1).
- Fading: 6 s after the last step the tiers go out from the top down, 0.2 s apart; in the last second they flicker.
- Mana back: on each step a bundle of three mana threads (4.8) rises from the ground through his feet to the chest in 0.3 s, and six mana (three half cells) light in the HUD with a white flash, section 11.3.
- Quicker: each step shortens shift and cast clips by 6 % (5.3). From three steps on, his casting hand leaves a short streak in the tier's colour, 0.3 m, on every tell; at five the streak is 0.6 m and five-coloured.
- The tiers are part of the coat shader (`uCadence`, 5.1) and must be visible on all five coats: on the white Frost coat a lit tier is drawn with a 2 cm dark root line under it, on the black Void coat without one.
- HUD: five pips around the wheel, section 11.4.

### 7b.6 The wheel's hint and teaching

- When the cursor, or on the phone the aim, rests on a primed target, every petal of the attunement wheel whose element would react gets a bright notch on its outer edge and a label with the reaction's name beside it. If the current element reacts, the name also sits beside the cursor in 14 px.
- If two primes are on the target, the label shows the reaction that will happen first.
- Companions under AI call a reaction they are about to complete with a short line and a thin line of their identity colour from them to the target for 0.5 s.

### 7b.7 A four-step dance, as one sequence

Fire, Stone, Frost, Stone: Comet, Boulder, Rime Fan, Quakestep. Six Ashen in a group, 12 m away. Total 3.2 s. He never stops running.

| Time | Hands and body | Coat | World | Sound |
|---|---|---|---|---|
| 0.00 | Comet's tell: points up, drags down | fire coat | target ring appears; sky flashes orange | rising whistle |
| 0.40 | Stone shift begins while the comet is still falling: fists slam | chest turns to rock, plates fly onto shoulders; forearms keep burning (Afterglow) | | thump, gravel |
| 0.65 | spells ready | | | click |
| 0.95 | | | the comet lands: dome of fire, six enemies burning | boom |
| 1.00 | Boulder's tell: tears rock from the ground, with burning hands | | the boulder comes out glowing red | grind |
| 1.30 to 1.70 | throws | fire reaches the claws and puffs out at 1.60 | the boulder lands: **Slag**. Molten glaze on three enemies, crusting over; first mane tier lights | crunch, sizzle, a note |
| 1.40 | Frost shift on the follow-through: arms cross and snap apart | chest goes white; forearms keep their rock plates | rime ring at chest height | crackle, glass note |
| 1.75 to 1.93 | Rime Fan, low sweep | | **Quench**: three jets of steam, black glass, three statues in ice; the others chilled | hard hiss, kshink |
| 2.00 | Stone shift again: fists slam | chest to rock; forearms keep rime and needles | | thump |
| 2.25 to 2.40 | Quakestep's tell, then the slab throws him | | camera widens 4° | slab crack |
| 2.40 to 3.15 | in the air, one somersault | rime on the forearms, rock on the chest | he hangs over the pack | wind |
| 3.15 | lands, feet and fist | | **Shatter** three times within 0.1 s: shards fly flat into the chilled neighbours; wedge ring; shake large; hit stop 80 ms; the second mane tier lights | thud, three panes of glass, tinkling |

What makes it one movement: every shift happens on the follow-through of the spell before it, every spell is cast with hands that still carry the last element, and the residues (scorch, pit, rime fan, slab, wedge ring) stay on the ground as a record of the line he took.

## 8. Rituals

The ritual is the largest thing the game shows. Three rules hold for all of them: the **sky** takes part, the **light of the whole world** changes, and the **ground keeps the mark** afterwards.

### 8.1 Planting, 1.2 s

| Time | What happens |
|---|---|
| 0.00 to 0.30 | The caster drops into the ritual pose (below). A low drum. |
| 0.20 to 0.80 | **Carving.** Two points of light start at the caster's front on the outer circle and run around it in opposite directions, throwing dirt and sparks, and meet behind the caster. A scraping sound circles in stereo with them. |
| 0.60 to 1.00 | The inner rings etch from the outside in: binding ring, seat ring with five empty sockets, spokes, core. |
| 0.80 to 1.20 | Grass inside the circle lies down radially. The glyph of the caster's element lights in the core. |
| 0.00 to 1.20 | The camera rises to the ritual draw preset, section 3.3: 20 m, -38°, FOV 42°, looking along the caster's facing. |

Ritual poses:

- **Varn**: one knee down, the claws of the left hand driven into the core. The right hand stays free and draws every sigil in the air.
- **Borran**: both fists planted knuckles down, head low, horns forwards. He inscribes with a stamp of a hoof.
- **Ysra**: she lays one turn of her tail along the edge of the core, so her own body is a ring inside the rings, and sets the censer down in front of her. She inscribes by pouring from it.
- **Hernshaw**: she stands on one leg, the lantern on the ground before her, wings half open. The coin floats 0.4 m above the core. She inscribes by dropping one feather on a seat.

Leaving (0.6 s): the light runs back along the lines into the caster. The carved grooves stay as dead marks for 10 s.

### 8.2 Anatomy of the circle

| Part | Radius | Look | What it tells |
|---|---|---|---|
| Core | 0.9 m | the caster's footing; the glyph of the current attunement, 1.2 m across; the heron's coin floats here | whose circle, which element the next sigil will take. It changes when the wolf shifts |
| Seat ring | 1.6 m | five sockets of 0.7 m at 72° [D: 0.5 m in the first draft, 0.9 m in shot 07; 0.7 m is 29 px at the far end of the draw wheel and leaves 0.35 m to the core]. The first is in front of the caster; they fill clockwise. An empty socket is a dark ring with a 2 cm rim; a filled one holds its glyph, 0.5 m, made as 8.3 says | how many sigils, which type and element each is |
| Spokes | 0.9 to 1.6 m | a line from each filled seat to the core | |
| Binding ring | 2.2 m | a double line with 60 ticks | the stroke budget: ticks go dark as the line is drawn |
| Outer trench | 3.2 m | a real groove, 0.12 m wide, dark, with light standing in it | a wall of light rises from it, 0.3 m per sigil |
| Echo rings | 4.0 m, 4.8 m, ... | one faint copy of the outer ring per Echo sigil, pulsing outwards | how often it will repeat |

All lines are drawn with the brush texture along their length, so they look carved and chalked by hand, not printed. Line colour is the element of the last sigil; each seat keeps its own colour.

**The heron's coin in her circle.** A disc of 0.5 m floats 0.4 m above the core, upright and turned to the camera, with the S-curve of 7.12. The side that shows is the side the next sigil will take: gold lit for Life, black with a bone white rim for Death. Q (the ATT position on the phone) turns it in 0.2 s with the ring and the sound of 7.12; the core's glyph, the line colour and her lantern follow (bright for Life, dimmed 40 % for Death). A seat keeps the side it was inscribed with: white feathers and a marigold, or black feathers and a dry reed (8.3). The balance decides the cataclysm, and the circle shows it before the name does: with more Death seats the grass inside the trench is grey, with more Life seats reeds stand along it, and when the two differ by at most one (with at least two sigils) the floor of the circle is divided along an S-curve, half ash and half bloom.

Shot 07 is the reference for a circle with three sigils (Strike, Bind and Dwell in Fire, Void and Fire): fire standing in the trench, coals on the floor from Dwell, the needle of light on the Strike seat, a magenta-rimmed hole for the Void glyph, pebbles and leaves hanging.

### 8.3 What each sigil adds [U]

By type (the glyph's form and what appears in the circle):

| Key | Sigil | Glyph | Adds to the circle | Adds to the sound |
|---|---|---|---|---|
| 1 | **Strike** | a wedge pointing down, towards the core as seen from the caster, in the circle and in every HUD (shot 08 turns it upwards in the circle: wrong) | a needle of light 6 m tall on its seat; a ring of teeth pointing inwards on the binding ring | a drum pulse at 100 beats per minute |
| 2 | **Bind** | two linked rings | an arc of light from its seat to both neighbouring seats, 1 m high; the binding ring becomes a braid | a held low note (the element's note, two octaves down) |
| 3 | **Dwell** | a bar with a dot under it | the floor of the circle fills with the element's residue (rime, coals, puddle, rubble, dark) and a ground mist | a slow pad a fifth above, with a 0.3 Hz swell |
| 4 | **Echo** | three nested arcs | an echo ring outside the trench | every layer repeats 0.33 s later, plus a high shimmer |

By element (how the glyph is made and what it does to the place):

| Element | The glyph is | Around the circle |
|---|---|---|
| Frost | crystallised: needles grow along its lines in 0.3 s | slow glitter in the air; rime ferns creep outwards from the trench; breath shows |
| Fire | burnt in: glowing coals in the groove | flames lick along the rings; a column of embers rises; grass at the trench chars |
| Storm | traced by a spark that runs its lines three times | arcs jump from seat to seat; fur and hair stand up; a small spiral of cloud starts above |
| Stone | raised: the seat lifts as a plinth of 0.4 m with the glyph in relief | pebbles hang in the air; the trench deepens; dust falls upwards a little |
| Void | cut out: a hole in the ground with stars in it | light in the circle dims; motes fall upwards; the lines turn thin and white |
| Tide | filled: dark water in the groove with a foam edge | water runs along the rings as in channels; mist spreads from the censer over the rim |
| Life side | laid in white feathers, with a marigold on the seat | pale reeds shoot up along the trench; the lantern brightens |
| Death side | laid in black feathers, with a dry reed on the seat | grass greys outwards from the trench; leaves fall |

Inscribing one sigil takes 0.45 s: 0.00 the gesture, 0.10 the glyph starts to draw itself on the seat, 0.35 it is complete and flashes, 0.45 the spoke lights and the new layer of sound enters on the beat.

### 8.4 The build-up, by number of sigils

| Sigils | Wall of light | World light | Above the circle | Loose things | Predicted name |
|---|---|---|---|---|---|
| 1 | 0.3 m | -6 % | nothing | grass tips lean inwards | shown from the first sigil |
| 2 | 0.6 m | -12 % | the clouds begin to turn, one turn in 20 s | dust and leaves orbit at 4 m | updates |
| 3 | 0.9 m | -18 % | a clear disc opens in the cloud | pebbles lift 0.3 m | updates |
| 4 | 1.2 m | -24 % | the disc takes the dominant element's colour | the caster's fur, crest or cloth lifts | updates |
| 5 | 1.5 m | -30 % | beams from the five seats meet in a knot 12 m above the caster | wind blows inwards; everything within 10 m is rim-lit by the circle | final |

The party inside the circle is lit from below by it. If heavy damage knocks out the last sigil, its seat cracks, its glyph bursts upwards as fragments, its sound layer cuts out mid-note and every other line flickers for 0.3 s.

### 8.5 The drawing line and the six forms [U]

- The cursor is a claw-tip. While dragging, a line of light lies on the ground under it: 0.35 m wide, white core, edges in the dominant element, its texture flowing in the drawing direction, its edges brushed.
- Reach: 40 m from the caster. Budget [D]: 10 m of line per sigil. The binding ring's ticks go dark as the line grows. The line thins over its last 15 % and stops.
- The form is recognised while drawing. At that moment a ripple runs along the line, a click sounds, the form's name appears at the line's head in small caps, and the preview below fades in at 40 % opacity.

| Form | Stroke | Preview on the ground |
|---|---|---|
| **Pillar** | tap, or a stroke shorter than 1.5 m | a ring of 3 m radius and a thin vertical ghost column to the top of the view |
| **Rift** | straight line | the line gains short cross-hatches to 3 m either side |
| **Wave** | open curve | fins on the outer side of the curve show the direction; a ghost of the front where it will end, 12 m out and 4 m more per Echo |
| **Field** | closed loop (the end within 1.5 m of the start snaps shut) | the inside fills with diagonal hatching |
| **Chain** | zigzag | each corner gets a node with one to n pips, joined by ghost arcs |
| **Vortex** | spiral | a turning spiral arrow to the centre and a circle at the spiral's widest radius |

Smaller footprints glow more strongly in the preview, since the damage is the same and the area smaller.

The line on screen (shot 08): the white core is a third of its width, the edges are the dominant element's signal colour (for Fire `#FF9A2E`; measured in the shot `#FDD98C` core and `#E57F48` edge), and it lights the ground 1 m to either side. The form's name stands at the line's head in parchment small caps, 18 px, with a 1 px ink outline, and moves with it. The hatching inside a Field is 45°, lines 1.2 m apart, at 40 %.

**How a stroke is read** [D]. The stroke is sampled every 0.5 m on the ground. L is its length, D the distance from its start to its end, T the sum of its signed changes of heading, and a corner is a change of heading of 60° or more within 1.5 m. The first rule that holds, in this order, names the form:

| Order | Form | Rule |
|---|---|---|
| 1 | Pillar | a tap, or L below 1.5 m |
| 2 | Field | the end comes within 1.5 m of the start, L is at least 6 m, and T is between 270° and 450° either way |
| 3 | Vortex | T is 540° or more either way (one and a half turns) and the distance from the stroke's centroid shrinks or grows steadily |
| 4 | Chain | two or more corners that turn in alternating directions |
| 5 | Rift | D is at least 95 % of L |
| 6 | Wave | everything else: an open curve |

The reading runs while the line is drawn and may change (a Rift that bends becomes a Wave, a Wave that closes becomes a Field). A form is announced when it has held for 0.15 s. Releasing fixes it. The HUD's six form icons (11.9) are the six strokes drawn small: a dot, a straight line, an arc, a circle, a zigzag of three corners, a spiral of one and a half turns.

### 8.6 Release: the common shape of a cataclysm

Every cataclysm has three beats, and a held breath between the first and the second.

1. **Gathering.** 1.2 s with one sigil, 0.325 s more for each further sigil, 2.5 s with five. The sound layers speed up from 100 to 160 beats per minute under a rising tone. The camera moves from the draw view to the **witness** view (section 3.3): low and wide behind the caster, the footprint in the middle distance, the sky over more than half the frame. The HUD fades to 30 %.
   **The held breath:** in the last 120 ms of the gathering everything stops. Sound drops by 40 dB, particles freeze, the camera is still.
2. **Strike.** 0.4 to 1.0 s. The first 0.25 s run at 0.3 x speed. One to four flash frames. Shake large.
3. **Aftermath.** The ground keeps its mark for 20 to 60 s. The sky and the world's light return over 3 to 10 s. The camera goes back to the fight preset over 1.5 s. The caster is free when the strike lands.

How the inputs change it:

- **Dominant and undertone.** In a pair, the dominant element owns the main body of the strike, the undertone owns the dressing and the aftermath. The entries in 8.8 describe an even mix.
- **Strike sigils:** each one adds 20 % to the size of the main module, one flash frame and more debris.
- **Bind sigils:** add the holding dressing: an ice casing (Frost), a wall of fire around the footprint (Fire), arcs pinning victims to the ground (Storm), half-burial (Stone), a pull to the centre in slowed time (Void), standing water that holds (Tide), reeds around the ankles (Life and Death).
- **Dwell sigils:** the footprint stays active for 8 s per sigil, with a living border in the element's manner.
- **Echo sigils:** each repeats the strike 0.8 s later at 60 % size and reaches 4 m further.
- **Form:** Pillar puts everything on one point (pillar radius 4 m plus 1 m per sigil, the tallest version). Rift runs it along the line. Wave sends a front out from the curve. Field fills the loop. Chain strikes each corner in turn, 0.15 s apart, joined by an arc. Vortex turns every module about the centre and draws debris inwards in a spiral.
- **Reactions:** victims that carry primes show their reactions (7b.2) at half size, all within 0.3 s after the strike.
- **What it leaves on the living** (`DESIGN.md`): everyone who survives inside the footprint carries the primes of the cataclysm's elements, shown with the body treatments, ground marks and pips of 7b.1 from the first frame of the aftermath. After Spring Tide every survivor drips; after Black Sun they burn and are hollow.

### 8.7 Shared modules

All twenty cataclysms are built from these. Each is one piece of code with parameters.

| Module | What it is | Low tier |
|---|---|---|
| **SkyDarken** | multiplies sun, ambient and sky gradient by a curve and tints them | same |
| **CloudVortex** | a spiral warp of the cloud layer around a sky point, plus a dark cloud disc 80 to 150 m across at 120 m with an eye; can be lit from below | disc only |
| **SkyBody** | a billboard on the dome with glow and optional corona: second sun, moon, black disc, star, coin; apparent size 2° to 12°, with a path | same |
| **NightWindow** | a circular hole in the dusk sky that shows stars | same |
| **Pillar** | a vertical column: core, scrolling sheath, ground flare, fading top; radius 1 to 14 m, height 20 to 200 m; falls or rises; can twist | two crossed quads and a flare |
| **Front** | a wall that travels: a ribbon extruded along the stroke or a ring, with a crest and a ground trail; height 2 to 14 m | half the segments |
| **Shockwave** | a ring over the ground: decal ring, band of bent air, dust skirt, grass bending | ring and dust |
| **Debris** | instanced chunks on ballistic or spiral paths: rock, ice, ember, slag, turf, feather, leaf; 50 to 600 | 30 % of the count |
| **Decal** | a large ground decal with an emissive channel and a lifetime: scorch, glass, rime, snow, crack, crater, bowl, mud, ash, bloom, fulgurite, coin | 512 px |
| **Fissure** | a crack along a polyline that opens, dark inside with a glowing floor; 0.5 to 4 m wide | flat decal strip |
| **Growth** | instanced geometry rising out of the footprint: ice teeth, rock ridges, a monolith, reeds, flowers | half the count |
| **Bolts** | lightning from the sky: thick polylines with forks, a scheduler for many, straight or kinked, normal or inverted | fewer forks |
| **Precip** | particles over an area: snow, hail, ash, embers, hot rain, leaves, feathers, petals; motes that rise | 30 % of the rate |
| **Flood** | a water plane that rises and falls inside the footprint with a foam edge | no foam animation |
| **FogBank** | thick local fog, steam or snow: a density volume in the fog function plus soft cards | density only |
| **Lens** | a radial pinch of the screen with colour split around a point | dark disc and ring |
| **LightRig** | a temporary light that overrides the sun: colour, direction (also from below), intensity curve | same |
| **Flash** | whole-screen frames: white, inverted colours, or the **woodcut frame** (the world in pure black and white) | white only |
| **CamRig** | witness view, shake, punch-in, slow motion, roll | same |
| **Hush** | audio: the 120 ms drop before the strike; low-pass and pitch curves on the ambience; the valley echo (taps at 0.35, 0.8 and 1.4 s) | same |
| **Footprint** | turns form and stroke into placements: a point, points along a line, a front path, an area fill, corners in order, a spiral | same |

### 8.8 The twenty cataclysms

Times are for five sigils (gathering 2.5 s). With fewer sigils the gathering is compressed in proportion and the sizes shrink by 12 % per missing sigil. "Footprint" means the drawn form. Sizes are for a Field of about 20 m across unless the entry says otherwise. All use Footprint, CamRig and Hush; the module lines name the rest.

**1. Long Winter** (Frost alone). Modules: SkyDarken, Precip, Front, Growth, Decal, FogBank, Flash.

- *Gathering:* 0.0 the wind dies and the sound of the valley fades. 0.5 a grey-white lid closes over the sky from the horizon inwards. 1.0 the first large flakes fall across the whole view; everyone's breath shows. 1.8 grass in the footprint turns white from the tips down.
- *Strike, 0.4 s:* a wall of white, 8 m tall, crosses the footprint at 40 m/s. Behind it ice teeth of 2 to 6 m stand up in one frame along the footprint's edge, and every enemy inside is a statue in ice. One white frame. Then 0.5 s in which nothing moves but falling glitter.
- *Aftermath, 30 s:* snow lies in the footprint and falls only there; statues, icicles on anything upright, blue ground mist. Water it touched is frozen.
- *Scale:* snowfall over a radius of 80 m. *Light:* sun x 0.6, tinted `#BFD8FF`; back over 3 s. *Sky:* the lid, with a pale cold opening above the footprint. *Camera:* a slow push-in of 4 % through the still half second. *Sound:* a deep ice groan (sines sliding 60 to 40 Hz), a colossal crack with a chord of glass notes, then tinkling and almost nothing.

**2. Steamburst** (Frost and Fire). Modules: Decal, Pillar, Shockwave, Debris, FogBank, Flood, Precip, LightRig.

- *Gathering:* 0.0 rime ferns race over the footprint. 0.8 the ground under the ice glows red through it. 1.5 the ice bulges and creaks; a kettle note climbs.
- *Strike, 0.5 s:* the ice field blows up. White steam pillars with orange bases rise 80 m; ice shrapnel flies 30 m; a shock ring runs to 40 m. Two white frames.
- *Aftermath, 12 s:* scalding fog rolls out to 50 m and covers the field; inside it only silhouettes, the party's with their rings. Everything in the footprint is soaked; puddles everywhere; hot rain falls back for 5 s. A pale piece of rainbow stands in the low sun.
- *Scale:* pillars 80 m, fog 50 m. *Light:* red from below during the gathering, then flat white inside the fog. *Sky:* unchanged, hidden by steam. *Camera:* knocked back 1 m by the blast. *Sound:* the whistle, a wet explosion, a long hiss, rain.

**3. Whiteout** (Frost and Storm). Modules: SkyDarken, Precip, FogBank, Front, Bolts, Flash, Decal.

- *Gathering:* 0.0 the wind rises to a scream. 0.6 snow streams level across the view. 1.4 sight falls to 15 m; the sky is one grey.
- *Strike, 0.6 s:* a blizzard wall, 12 m tall, sweeps the footprint, lit from inside by blue-white flashes. In each flash the enemies in it show as black shapes. Ruler-straight white bolts spear down through the white onto each of them.
- *Aftermath, 12 s:* snow drifted against the windward side of everything; rime spikes that all point one way; survivors chilled and charged; small snow devils as it clears.
- *Scale:* wall 12 m tall, 40 m wide. *Light:* sun x 0.4, grey blue; each bolt lights the fog for one frame. *Sky:* gone. *Camera:* shake small throughout, pushed sideways by the wind. *Sound:* wind howl, muffled thunder inside snow, pure high tones for the straight bolts.

**4. Glacier's Teeth** (Frost and Stone). Modules: Fissure, FogBank, Growth, Debris, Shockwave, Decal.

- *Gathering:* 0.0 a grinding below. 0.8 cracks open along the footprint and breathe frost fog. 1.6 the ground bulges in two lines.
- *Strike, 0.7 s:* two rows of fangs, 8 to 18 m tall, blue ice with bands of rock and dirt in it, come up leaning towards each other and **close** over the footprint like a jaw. Ice chips and boulders fly; a shock ring to 35 m.
- *Aftermath, 30 s:* the jaw stands as terrain. Frost breath pours from between the fangs; with Dwell it creeps forwards at 0.2 m/s; meltwater pools at its base. It sinks back with a long grind.
- *Scale:* fangs to 18 m, the jaw as long as the stroke. *Light:* cold bounce on undersides. *Sky:* a low cold haze. *Camera:* tilts up 5° to follow the fangs. *Sound:* a glacier calving: a slow tearing roar, then a bite like two cliffs meeting.

**5. Dead Star** (Frost and Void). Modules: SkyDarken, NightWindow, SkyBody, Bolts (one, straight), Lens, Flash, Growth, Decal, Precip.

- *Gathering:* 0.0 the sun dims. 0.6 a round window of true night opens above the footprint and one star brightens in it, blue white with four long spikes. 1.5 the whole palette drains to blue grey; hoar frost grows on everything on the side that faces the star.
- *Strike, 0.6 s:* without a sound, one perfectly straight line of cold light joins star and ground for a single frame. A sphere of 15 to 30 m expands from the point: inside it everything is grey and stopped, particles hanging. It holds 1.5 s, storing what hits, and folds shut; all of it lands at once.
- *Aftermath, 25 s:* statues in black ice; a ring of frost needles that all point to the centre; snow falling upwards; the star stays as a faint point for 20 s.
- *Scale:* sphere up to 30 m. *Light:* sun x 0.35, no warmth at all; one star-white key from above. *Sky:* night window of 25°, the star 2° with spikes of 10°. *Camera:* looks up 10° at the star during the gathering. *Sound:* everything pitched down and fading to silence; the strike is silent; the release is one reversed cymbal into a deep hit.

**6. Sunfall** (Fire alone). Modules: SkyBody, LightRig, Pillar, Flash, Shockwave, Debris, Decal, Precip.

- *Gathering:* 0.0 the dusk sun brightens. 0.5 a second sun opens at the zenith over the footprint and grows from 2° to 12°. 1.2 all shadows swing round to point away from the footprint and shorten; the world goes gold and overexposed; grass begins to smoke.
- *Strike, 0.5 s:* the sun comes down. A column of white-gold fire as wide as the footprint and 200 m tall hits the ground. Four white frames. A dome of fire, a shock ring to 40 m; birches bend and catch.
- *Aftermath, 30 s:* a plume of flame and black smoke 60 m tall; the footprint is glowing glass with orange cracks that cool over 30 s; embers rain over 60 m for 10 s; the sky stays red for 8 s.
- *Scale:* pillar 200 m, plume 60 m. *Light:* overhead key `#FFE9B8` x 3, then red x 0.8. *Sky:* the second sun, then a red stain. *Camera:* looks up 12° at the second sun, snaps down with the fall. *Sound:* a rising roar like a furnace door opening, a flat huge impact, the valley echo three times.
- *Borran's version:* the column is a pour of molten metal from a tipped crucible, thick, orange and black, falling in ropes; the aftermath is a lake of slag under a cracking crust.

**7. Firestorm** (Fire and Storm). Modules: SkyDarken, CloudVortex, Pillar (twisted), Bolts, Debris, Decal, Precip.

- *Gathering:* 0.0 thunderheads lit orange from below turn above the footprint. 1.0 a hot wind; streams of embers spiral up into the eye.
- *Strike, 0.8 s and on:* a fire tornado, 6 m wide and 90 m tall, touches down and walks the footprint. Bolts strike through and around it; each one sets off a fireball; orange-white lightning crawls up the funnel.
- *Aftermath, 15 s:* burning lanes, flaming debris falling in a spiral over 60 m, a smoke anvil above with flashes inside it.
- *Scale:* funnel 90 m. *Light:* sun x 0.5 with a flickering orange key from the funnel. *Sky:* the vortex, red underneath. *Camera:* shake small throughout; tracks the funnel. *Sound:* a roar with a rotating pitch, cracks and whoomphs in pairs.

**8. Caldera** (Fire and Stone). Modules: LightRig (from below), Fissure, Growth, Pillar (fountains), Debris, Decal, Precip, SkyDarken.

- *Gathering:* 0.0 the footprint domes up by 2 m; cracks glow orange. 1.0 vents hiss, stones pop. 1.8 red light from below paints every underside: chins, branches, the bellies of clouds.
- *Strike, 0.8 s:* the dome falls in and the rim erupts: lava fountains 40 m tall along the footprint's edge, lava bombs arcing out to 60 m with smoke trails, an ash column rising 150 m.
- *Aftermath, 40 s:* a lava lake in the footprint under a black crust that cracks and reseals; everything in it slagged and burning; grey ash falls like snow over the whole area for 20 s; later the lake is black basalt in columns.
- *Scale:* fountains 40 m, ash column 150 m. *Light:* lit from below in red, the sun x 0.6 behind ash. *Sky:* turns brown red. *Camera:* a vertical jolt at the collapse. *Sound:* a groan from the ground, a tearing eruption, thick splashes, a steady low rumble.

**9. Black Sun** (Fire and Void). Modules: SkyBody (black disc), SkyDarken, LightRig, Pillar (black flame), Lens, Shockwave, Decal, Flash.

- *Gathering:* 0.0 a black disc slides over the dusk sun and covers it by 1.5. The world falls to deep indigo; the only light is the thin corona, so every figure, stone and tree is black with a hard orange rim on the sun's side. 1.5 every flame in view bends towards the footprint.
- *Strike, 0.7 s:* a black sphere with a corona of fire, 8 to 15 m across, lights 20 m above the footprint and drinks all fire in the area: burning ground streams up into it. It pours a cone of black flame, dark in the core and bright at the edges, onto the footprint. The fire folds inwards, then a ring of flame runs out to 50 m. One inverted frame.
- *Aftermath, 30 s:* the ground is white ash, and on it the shadows of those who stood there are printed as dark shapes that stay. The eclipse ends over 4 s with a single bright bead of light on the disc's edge.
- *Scale:* sphere to 15 m, ring 50 m. *Light:* sun x 0.15, corona rim only. *Sky:* indigo `#1E1838`, the eclipsed sun 3° with a corona of 9°. *Camera:* the witness view is turned to keep the eclipsed sun in frame when it is within 60° of the line to the footprint. *Sound:* a falling drone as the light goes, a suck, a gap, a hollow boom with no high end; then crackle.

**10. Heaven's Verdict** (Storm alone). Modules: SkyDarken, CloudVortex, Bolts, Flash (woodcut), Decal, LightRig.

- *Gathering:* 0.0 clouds race in from every side and wind into an anvil with an eye over the footprint. 0.8 the world dims to 35 % in grey green; grass lies flat towards the centre. 1.5 thin faint leaders reach down and trace the drawn footprint in the air; a whine climbs.
- *Strike, 0.6 s:* the bolts. For a Pillar one bolt 3 m thick; otherwise 5 to 40 across the footprint in 0.5 s. Each bolt gives one woodcut frame: the whole valley in pure black and white.
- *Aftermath, 15 s:* glassy branching scars 20 to 40 m across that glow yellow and dull; small blue-yellow flames on every upright tip in the footprint (stones, horns, spear points); survivors charged; the eye unwinds over 10 s.
- *Scale:* bolts from 150 m. *Light:* sun x 0.35 tinted `#5A6470`; white x 3 for each bolt frame. *Sky:* the anvil, 150 m across. *Camera:* still; the flashes do the work. *Sound:* the whine, then cracks that overlap into one tearing sheet, then thunder rolling round the valley for 4 s in three echoes.

**11. Lodestone** (Storm and Stone). Modules: Debris, Bolts (as field lines), Growth (monolith), Shockwave, Decal.

- *Gathering:* 0.0 every loose stone within 60 m lifts off the ground; enemy weapons tug upwards in their hands. 1.0 great field lines, 40 m tall, arch over the footprint; the compass in the HUD spins. A hum climbs.
- *Strike, 0.7 s:* a monolith of black magnetite, 20 m tall, slams up at the footprint's centre (one per corner for a Chain). Everything lifted, and every enemy in range, is snatched against it in 0.2 s and pinned. Five bolts then strike the monolith and run through whatever hangs on it.
- *Aftermath, 20 s:* the monolith stands and crackles; Storm spells cast nearby bend to it and chain from it; a ring of debris orbits it slowly; at the end it drops everything and sinks.
- *Scale:* monolith 20 m, pull radius 30 m. *Light:* yellow strobes from the bolts; a steady indigo glow from the stone. *Sky:* a small eye over the monolith. *Camera:* tilts up along the monolith as it rises. *Sound:* the hum, a clang like a struck girder, five cracks, a ringing that fades.

**12. Null Tempest** (Storm and Void). Modules: SkyDarken, CloudVortex (black, with stars), Bolts (inverted), Flash (inverted), FogBank (dim dome), Precip (rising motes).

- *Gathering:* 0.0 clouds that are truly black, with stars in them, wind above the footprint. 1.0 lightning inside them is dark with white edges and makes no sound; every enemy ward in view starts to flicker.
- *Strike, 0.7 s:* inverted bolts fall on the footprint: dark jagged lines with a bright halo that leave white after-images. No thunder, only a dull pulse and a ring of silence for each. Every ward in the footprint collapses into its owner as lightning; every enemy glow goes out; colours in the footprint are inverted for three frames.
- *Aftermath, 8 s:* a dome of dimness and quiet over the footprint for 6 s; casters inside stand silenced; black motes rise. Two seconds after the strike the withheld thunder arrives in one roll across the valley.
- *Scale:* dome as the footprint, 10 m high. *Light:* sun x 0.5, colourless. *Sky:* black vortex with stars. *Camera:* still. *Sound:* all sound ducked by 18 dB from the start; pulses at 40 Hz; then the late thunder at full level.

**13. Mountain's Wake** (Stone alone). Modules: Fissure, Growth, Debris, Shockwave, FogBank (dust), Decal.

- *Gathering:* 0.0 the ground hums; pebbles hop, then float. 0.8 the camera rolls 1.5°: the world tilts. Dust falls from every stone and tree; birds leave the birches. 1.6 cracks run along the footprint.
- *Strike, 0.7 s:* a range of rock comes up: slabs and ridges 10 to 25 m tall, thrust up at angles one after another, 0.05 s apart, throwing turf, boulders (400) and whole trees. Enemies are launched. A wave runs out through the ground to 60 m: props hop, grass whips.
- *Aftermath, 45 s:* the range stays as a new landmark and blocks sight and shots; a dust cloud 80 m wide drifts on the wind, lit orange by the sun; boulders keep landing for 2 s. Then it sinks back with a grind.
- *Scale:* ridges to 25 m, as long as the stroke. *Light:* the dust dims the sun x 0.7 and glows orange. *Sky:* unchanged. *Camera:* the roll, then a vertical jolt, then a tilt up. *Sound:* a hum below hearing rising to a groan, then a roar of rock that goes on for the whole strike, stones raining.

**14. Gravemaw** (Stone and Void). Modules: Debris, Fissure, Growth (teeth), Lens, Shockwave, Decal.

- *Gathering:* 0.0 the footprint sags and cracks spiral in it. 0.8 everything in it rises slowly, 6 m, with islands of turf and rock; under them the ground opens: a pit with star-dark inside it and a rim of rock teeth that point inwards.
- *Strike, 0.6 s:* weight returns twentyfold. Everything streaks down into the pit, and the teeth grind shut over it. A shock ring to 60 m, dust.
- *Aftermath, 30 s:* a mound of interlocked stone teeth like a cairn; rings of sunken ground around it; rocks settling for 5 s; survivors half buried.
- *Scale:* pit as the footprint, teeth 6 m. *Light:* a dark patch over the pit, 25 % dimmer. *Sky:* unchanged. *Camera:* follows the lift up by 4°, then slams down. *Sound:* a reversed swell on the lift, a gap, the heaviest impact in the game (30 Hz), stone jaws closing.

**15. Event Horizon** (Void alone). Modules: SkyDarken, NightWindow, Lens, Flash (inverted), Decal (bowl), Precip (rising motes).

- *Gathering:* 0.0 sound sinks in pitch and volume. 0.6 colour drains out of the world towards the footprint; leaves, dust, embers and grass tips lean and drift to it; shadows point at it. 1.4 a window of night with stars opens in the sky above.
- *Strike, 0.8 s:* a black sphere of 6 to 20 m opens on the footprint (a black wall along a Rift) with a blazing white-magenta ring; the whole screen bends around it; what is inside is stretched towards the centre. 0.25 s of complete silence and one inverted frame. It closes, and a thin ring of light runs out to the horizon.
- *Aftermath, 30 s:* a smooth bowl of black glass cut out of the ground, exactly the footprint, with nothing in it: cleanly cut trunks, half stones, no debris. Motes rise for 10 s; the window closes over 8 s; sound comes back with a pop.
- *Scale:* sphere to 20 m, lensing across the whole screen. *Light:* sun x 0.5, saturation x 0.4. *Sky:* night window of 30°. *Camera:* drawn 2 m towards the sphere, then released. *Sound:* the fall into silence is the sound; one sub drop; the pop.

**16. Spring Tide** (Tide, Ysra). Modules: SkyBody (moon), SkyDarken, Flood, FogBank (mist), Front, Decal, LightRig.

- *Gathering:* 0.0 a moon, 10° across, pale jade white with violet shadows, climbs from the horizon behind the footprint in 2 s. The dusk turns to blue-green night. 0.6 the ground in the footprint darkens and gleams: water wells up through the grass to 1.2 m. Mist pours from the censer across it. 1.5 everything in the footprint floats, cloth and hair drifting; the moon lies on the dark water in long strokes.
- *Strike, 0.6 s:* the tide goes out at once. The whole body of water is pulled towards the moon as one wall, 6 m tall, green with a white crest, and what it carried is thrown down on the bared ground.
- *Aftermath, 60 s:* a still lake, 10 cm deep, in exactly the drawn shape, a mirror for the moon; everyone in it soaked; foam lines where the wall passed; mist. The moon stays 30 s and sets.
- *Scale:* flood 1.2 m deep, wall 6 m, moon 10°. *Light:* sun x 0.3; moon key `#CFE6DC` from behind the footprint. *Sky:* `#1C2E44` with the moon. *Camera:* placed so the moon stands over the footprint. *Sound:* a bronze bowl tone under rising water, a held hush, one enormous breaking wave, then drips and the bowl.

**17. Last Autumn** (Life and Death, more Death). Modules: SkyDarken, Precip (leaves), Front (leaves), Decal (ash), LightRig.

- *Gathering:* 0.0 the light goes amber grey and the wind stops. 0.5 grass and trees within 80 m turn rust `#A8642E` and straw `#C8A45A` in a wave outwards from the circle. 1.2 leaves fall everywhere. The lantern is the brightest thing in view. One bell.
- *Strike, 0.8 s:* inside the footprint everything hostile loses its colour from the feet up, and its edges come apart into leaves and feathers. One great wind then crosses the footprint and carries all leaves away in a wall 10 m tall.
- *Aftermath, 30 s:* a grey field of bare reed stalks and ash. A mote of gold rises from every enemy that died and floats to the party. Colour returns to the land around over 10 s; the footprint stays grey.
- *Scale:* colour change 80 m, wall of leaves 10 m. *Light:* sun x 0.6, saturation x 0.5 outside the party. *Sky:* a high even grey. *Camera:* still. *Sound:* the bell, a long breath out, leaves; no impact at all. The quietest cataclysm.

**18. Second Spring** (Life and Death, more Life). Modules: LightRig, Pillar (soft shaft), Growth (reeds, flowers), Precip (petals, white feathers), Decal (bloom).

- *Gathering:* 0.0 the lantern flares. 0.5 the clouds break above the footprint and a soft shaft of warm light comes down on it. 1.2 pale shoots pierce the ground; birdsong.
- *Strike, 0.6 s:* bloom runs from the centre outwards: reeds, marigolds and white blossom unfurl, 0.3 to 1.5 m. White feathers rise in a column. Each party member inside is lifted 0.3 m; their wards fill to the crown, each with its chime; the fallen stand up through bursts of white feathers.
- *Aftermath, 30 s:* a meadow in the footprint with drifting petals and warm light; the cloud break closes slowly.
- *Scale:* shaft as the footprint, 150 m tall. *Light:* warm key `#FFF6DC` x 1.6 inside the footprint only. *Sky:* a round break of pale gold. *Camera:* a slow rise of 1 m. *Sound:* the life bell, a full major chord that opens upwards, birds.

**19. The Turning** (Life and Death, balanced). Modules: SkyBody (coin), LightRig (two), Precip (feathers), Decal (coin).

- *Gathering:* 0.0 the coin lifts from her belt, rises above the circle and grows in the sky to 8°: half gold, half black, split by an S-curve, edge on and turning slowly. 1.0 the light divides: gold on the party's side of the footprint, ash grey on the other.
- *Strike, 0.8 s:* the coin turns over. From every enemy in the footprint a stream of gold light is drawn upwards, and the enemy greys and sags; the streams pass through the coin and pour down on the party as white-gold feathers. Black feathers fall on the enemies.
- *Aftermath, 20 s:* the ground of the footprint is half ash and half bloom, divided by the same S-curve at full size. The coin shrinks back to her belt.
- *Scale:* coin 8° in the sky, the S-curve as the footprint. *Light:* two keys, `#F2C76A` and `#7A746C`, split along the footprint. *Sky:* dusk, dimmed 20 %. *Camera:* looks up 8° at the coin as it turns. *Sound:* a coin spinning on stone, slowed to a deep wobble; both bells an octave apart; a breath in and a breath out.

**20. Confluence** (all five). Modules: Pillar (five thin), CloudVortex, SkyDarken, Fissure, Growth, Pillar, Bolts, Lens, Flash, Decal.

- *Gathering:* 0.0 five thin pillars of light, one in each element's colour, rise from the five seats and lean together into a braid 60 m above the circle. 1.0 the sky divides into five sectors, each with its own weather: snow lid, red glow, storm spiral, dust, starry night. The wolf's coat runs through all five colours. The five elements' notes sound as one chord.
- *Strike, 1.0 s:* the braid comes down on the footprint in five stages, 0.18 s apart. Stone: the ground heaves up. Frost: it freezes in mid-heave. Fire: it bursts from inside. Storm: a bolt strikes every fragment in the air. Void: everything folds to a point and is gone. A white ring runs to the horizon.
- *Aftermath, 30 s:* the footprint is a disc of five sectors of residue: rime, glass, fulgurite, rubble, smooth black. The sky sectors turn once and merge back to dusk over 10 s. A five-sided aurora hangs for 20 s.
- *Scale:* braid 60 m, final ring to the horizon. *Light:* the key light cycles the five colours at 0.18 s each. *Sky:* five sectors. *Camera:* a punch-in of 3 % on each stage, then pulled back. *Sound:* the five notes as a chord, then five hits in the rhythm of the stages, then a single clear tone.

Ashen Ritualists cast the same recipes at 60 % size, with crimson edges on every line and flash, and only from the wolf's five elements.

## 9. Enemies: the Ashen

### 9.1 Shared look

- Drained people in soot and iron. Palette: ash `#8A8680`, soot `#1F1B1E`, rust iron `#6B4A3A`, bone `#CFC6B0`, crimson `#8E1F2B` on banners, sashes and shield emblems (a spoked wheel with eight spokes). Faces are always hidden: helm, hood or mask, one fixed kind per type (9.2). No Ashen is ever bare-headed: the grey bare heads of shot 08 are wrong.
- All of them shed a little ash that rises instead of falling (6 flakes per second each). It marks them at a distance and links them to the anchors.
- They are painted with the same material as everything else, at 80 % of the world's saturation, so the party and its magic are always the most coloured things on screen.
- Every one of them has a thin health bar above the head (48 x 4 px, crimson) with prime pips, shown within 30 m or when damaged; a ward row above it for casters; a poise bar below it when cracked.

### 9.2 Types

| Type | Height | Silhouette | Tells |
|---|---|---|---|
| **Reaver** | 1.8 m | a circle and a hook: round shield of 0.8 m with the crimson wheel, a bearded axe, a round iron helm with a slit visor, a fur collar and a short crimson cloak, hunched forwards (as in the style probe and shots 02 and 04; the hooded Reavers of shots 03 and 06 are not copied) | **Lunge:** the axe goes back over the shoulder for 0.45 s, a crimson glint runs along its edge, a wedge of 3 m fills on the ground. While circling the shield is up |
| **Bowman** | 1.75 m | a tall thin vertical: bow of 1.6 m, peaked hood, quiver | **Shot:** a draw of 0.8 s; a thin crimson line from bow to target that brightens and narrows; the arrow flies at 35 m/s with a pale ash trail |
| **Brute** | 2.5 m, 1.1 m wide | an inverted triangle: one huge pauldron, a small helm sunk between the shoulders, a two-handed maul made of a grave slab on a chain-wrapped haft | **Overhead:** 0.9 s, the slab glows crimson, a circle of 3 m fills. **Sweep:** 0.7 s, an arc of 4 m fills. A hit on a ward pulls its fragments towards the Brute as a spark stream: his blows empty wards |
| **Hexer** | 1.8 m, slim | a long coat with a high collar, a blank iron mask with one vertical slit, an iron staff with a caged orb | **Bolt:** 0.6 s, the orb brightens and a line shows. **Hex:** 0.9 s, a rune under the target closes like an iris. Charges a ward when threatened; relocates with a short ash-coloured dash |
| **Ritualist** | 1.9 m | heavy robes and an iron ring of 0.9 m fixed behind the head like a halo; a long carving staff | plants a circle and draws, 9.4 |
| **Magister Sorn** | 2.3 m | 9.5 | |

Tell language, the same for all: a **crimson shape on the ground that fills** from the attacker outwards. When it is full, the blow lands. The fill time is the tell time. A rising note accompanies it (220 to 440 Hz). Unblockable or ward-emptying attacks have a double outline.

- Colours: outline `#C0283A`, 3 px on screen at 100 %, drawn the moment the tell starts. Fill `#C0283A` at 35 % at the attacker's end, rising to 60 % where it is full. The moving front of the fill is a brighter line, `#E8485A`, 2 px. Over Lingmoor grass the fill reads `#97404A` and the edge `#CE504C` (shot 02).
- The Bowman's aim line is 2 px, 50 % at the start of the draw, and narrows to 1 px at 100 % in the last 0.2 s (shots 04 and 07).
- No tell is ever drawn in a party colour, and no party marker is ever filled above 12 % (7.11).

### 9.3 How casters show their element

Hexers and Ritualists each have one of the wolf's five elements [D]. It is shown five ways at once, so that the player can choose the answering attunement before the first bolt:

1. The caged orb on the staff has the element's colour and its **shape**: a hexagonal crystal, a flame, a spark ball, a floating pebble, a black bead with a ring.
2. The mask's slit and both hands glow in the element's colour.
3. A sash across the coat in the element's body colour.
4. The ward: the element's pattern (6.2), with the crimson ring and fill line.
5. Their bolts are small versions of the wolf's own spells in that element, with a crimson core: a short ice lance, a single cinder, a thin arc, a thrown rock, a null dart. Same shape language, so nothing new has to be learnt.

When the cursor is on a caster, the wheel marks the attunement that strips its ward twice as fast (7b.6).

### 9.4 The Ritualist's circle

- The same anatomy as the party's (8.2), at the same size, but every line has a crimson edge and is broken into dashes, and ash rises from the trench instead of light.
- Planting takes 2.0 s. Each sigil takes 0.9 s and is visible on its seat exactly as the party's are: the player can count them and read the elements.
- Drawing: the staff points and a crimson-edged line draws itself on the ground at 8 m/s. When the form closes, its footprint starts to **fill** with crimson hatching from the edge inwards over 3.0 s. This is the warning. The predicted name stands over the footprint in crimson small caps, 22 px, `#C0283A` with a 1 px ink outline (on screen about `#C1565C`, shot 06). The outline of the footprint is a dashed crimson line (0.4 m on, 0.3 m off), the hatching runs at 45° with lines 1.2 m apart: the same hatching as the party's Field preview (8.5), in the enemy's colour and filling instead of standing.
- A rising drone and a drum at 80 beats per minute, speeding up, play while it fills.
- Interrupted (stagger, Constrict, Blackout, death): the circle cracks across, the sigils burst upwards one after another, and a backlash ring of 4 m knocks the Ritualist down. The footprint's hatching drains away in 0.5 s.

### 9.5 Magister Sorn

A mirror of the wolf: where Varn's fur changes, Sorn's robes do.

- Silhouette: tall and gaunt; layered robes of ash white over black with a crimson lining; an iron circlet with two upright prongs like horns; an orrery of five small orbs circling his head at 0.4 m, one per element.
- Shift: the active orb drops into his palm, and his robes, eyes and the lining take that element's coat colours from the chest outwards in 0.7 s, with a gesture borrowed from the wolf's and done one-handed around the staff. The player reads his element exactly as his own.
- Phase 1, to 66 % health: tactical, two elements, wards.
- Phase 2, to 33 %: plants rituals behind a Bulwark-like wall of crimson-edged ash plates and behind Brutes. The four threads, or those left, feed his ward as visible streams.
- Phase 3: shifts every few seconds, the robes carry all five colours at once, and he tries for Confluence.
- Arena: Marrowhold's round courtyard, 40 m across, open to the sky so that cataclysms have room, with the siphon tower behind him.

### 9.6 Anchors

An iron spike 9 m tall with three chain stays and a cage at its top holding a pale light. Ash rises around it. A thread climbs from the cage into the sky. The drained look (2.12) surrounds it. Breaking it: the cage bursts, the thread whips away, colour runs outwards.

## 10. The heron's placeholder avatar

She is built as a **jointed figure of carved wood and stiff painted paper**: faceted solids for body, neck, beak and legs, flat creased blades for feathers and cloth. It must look chosen, like a rod puppet beside three sculptures, not like something unfinished. `reference/sheets/heron-body.png` is the design it stands in for.

### 10.1 Build sheet

Height 2.50 m to the crown: between the wolf (2.30) and the minotaur (2.75), and half as wide as either. Y is up, Z is forwards, positions are the joint's place in the standing pose. All parts use `PaintMaterial` with vertex colours and flat normals; no textures except the shared brush texture. Under 3,000 triangles.

| Part | Parent | Shape and size | Joint at (x, y, z) | Colour |
|---|---|---|---|---|
| Hips | root | none (pivot) | (0, 1.15, 0) | |
| Body | hips | an egg, 0.95 m long, 0.24 m at its widest, 10 sides, leaning 8° forwards | (0, 1.15, 0) | back `#6E6A70`, breast `#D8D2C4` |
| Breast plumes | body | 5 thin blades of 0.30 to 0.45 m hanging from the base of the neck | (0, 2.02, 0.12) | `#D8D2C4` with dark shafts |
| Mantle | body | a 12-sided cone frustum from radius 0.10 at y 2.12 to radius 0.34 at y 1.82, lower edge in points 0.07 deep | (0, 2.12, 0) | `#2B282B`, a gold line `#B8975A` 0.04 above the edge, three gold leaf marks front and back |
| Under-robe | hips | a 10-sided frustum, radius 0.20 at y 1.70 to 0.27 at y 0.50, ragged lower edge | (0, 1.70, 0) | linen `#CDBF9E` |
| Skirt panels x 6 | hips | tapered strips in three hinged pieces, 1.14 m long, 0.16 m wide at the top and 0.24 m at the bottom, zigzag hem at y 0.56 | on a ring of radius 0.22 at y 1.70 | outer `#2A2729`, gold edge lines |
| Belt | hips | a rope torus, radius 0.22, thickness 0.05, two hanging ends of 0.25 m | (0, 1.70, 0) | `#8A6E48` |
| Coin | belt | a disc of 0.17 m, 0.02 thick, two halves split by an S-curve | (0.06, 1.68, 0.23) | gold `#D9B25A`, black `#1C1A1C`, bronze rim |
| Marigold, reeds | belt | an 8-petal rosette of 0.09 m; three cones of 0.35 m | (-0.10, 1.72, 0.20) | `#E8C07A`; `#B8A070` |
| Lantern | belt, on a cord of 0.30 m | a box frame 0.10 x 0.17 x 0.10 with a pyramid cap; glowing panes | cord tied at (0.24, 1.70, 0.05) on her left hip; the lantern hangs at y 1.30 | bronze `#7A5A32`; panes `#FFD98A`, emissive 2; a point light `#F2C76A`, 4 m (High and Medium) |
| Neck x 5 | body, then each other | tapered 8-sided cylinders of 0.11 m, radius 0.05 down to 0.035 | base at (0, 2.08, 0.05) | `#BEB8B0`, dark streaks at the front |
| Head | neck 5 | an ellipsoid 0.17 x 0.11 x 0.11 | (0, 2.40, 0.10) | `#C9C4BC`; a black wedge over each eye running back |
| Eyes | head | two spheres, radius 0.012 | | `#F2B53A`, emissive |
| Beak | head | a four-sided pyramid, 0.34 m long, 0.045 x 0.04 at the base | (0, 2.42, 0.18) | `#C9A24A` to `#8A6A2E` at the tip |
| Crest x 5 | head | 3 black blades of 0.35, 0.45 and 0.55 m and 2 white ones of 0.30 m, 0.02 m wide | back of the head | `#1C1A1C`, `#EDE3CC` |
| Upper arm, forearm, hand (each side) | body, then each other | thin 6-sided prisms: 0.32, 0.32 and 0.16 m | shoulder (±0.22, 2.00, 0) | `#3A3536` |
| Fingers x 4 (each side) | hand | cones of 0.12 m | at the wrist | `#B9AE9E`, dark tips |
| Primaries x 7 (each side) | hand | blades 0.75 to 0.85 m long, 0.09 wide, round tip, one crease along the shaft | along the hand | outer face `#2A2622` to `#3A3536`; inner face `#EDE3CC` with gold `#D9B25A` over the last 30 % |
| Secondaries x 6 (each side) | forearm | blades 0.60 to 0.70 m | along the forearm | as primaries |
| Tertials x 5 (each side) | upper arm | blades 0.40 to 0.45 m | along the upper arm | as primaries |
| Coverts x 12 (each side) | arm segments | short blades of 0.25 m covering the joints | | outer face only, `#2A2622` |
| Thigh, shin, tarsus (each side) | hips, then each other | 6-sided cylinders: 0.25 m (hidden), 0.45 m radius 0.022, 0.47 m radius 0.018 | hip (±0.10, 1.15, 0); knee y 0.95; ankle y 0.50, bends backwards | `#8A8070` with three darker rings |
| Toes x 4 (each side) | tarsus | three front toes of 0.17 m spread at -35°, 0°, +35°, one back toe of 0.09 m | y 0.03 | `#8A8070`, dark claws |

- Blades are two-sided with different colours per side (`gl_FrontFacing`), so the same wing is dark from outside and pale gold from inside without two meshes.
- Sockets with the same names as the models: `Cast_L` and `Cast_R` at the wrists, `Cast_Chest` at (0, 1.85, 0.25); plus `Beak_Tip`, `Lantern`, `Coin`. Same event names and clip names as in 10b.1.
- She gets the same contour or silhouette darkening, a real shadow, and the 0.6 rim light. Her lantern lights the ground at her feet, which no one else has, and that anchors her in the scene.
- The lantern's pool: a soft disc of 3 m on the ground under the lantern, `#F2C76A` at 45 % in its centre, fading to nothing at the edge. On Lingmoor grass its centre reads `#F5AA5A` (shot 01). On Low, where she has no point light, the pool is a ground decal and stays.
- The coin: the disc on the belt, and the floating copy of 7.12 at the `Coin` socket, which is what the camera reads.
- **The concept shots show her as the finished design of the sheet, a painted heron in cloth. The game shows this placeholder** [U]. A frame from the game matches a shot when her height (2.50 m), her narrow upright silhouette, her colours (charcoal outside, bone white and gold inside, grey neck, black crest, horn-yellow beak), the lantern's pool and her stillness match. Feather detail, cloth folds and a modelled face are not expected. Her facets and creases must stay visible at the Roam distance: no smoothing of normals, no texture.

### 10.2 How she moves

All motion is code on the joints: no clips, no skinning.

- **Wings as sleeves** (default). Arms hang, elbows slightly bent, wrists at y 1.42. All blades hinge to hang straight down and overlap, reaching y 0.58. From the front the dark outer faces show, with a pale strip of 0.15 m along each inner edge, as on the sheet. The hands show at the wrists; one holds the lantern cord when she stands.
- **Wings as wings.** Opening takes 0.12 s: the arm extends and the blades fan out one after another, 8 ms apart, tip first, so the pale gold appears as a ripple. Span 3.6 m. Closing takes 0.3 s. Opening is the sign of the Life side; she never opens them for nothing.
- **Stalking walk**, 1.0 m/s, 1.4 steps per second, step 0.7 m. A leg lifts high, the toes close together, it reaches forwards, the toes spread, it sets down. The **head stays fixed in the world** for 60 % of each step and then slides forwards to its new place in the remaining 40 %, the neck taking up the difference. The body does not bob.
- **Keeping up**, to 5.5 m/s: a long lope of 2.6 steps per second with the wings half open for balance, and every fourth step a skimming glide of 3 m with the legs trailing.
- **Absolute stillness** (idle). Nothing moves for 3 to 7 s at a time except crest, hem, cord and lantern in the wind, and one blink (eye emissive off for 0.08 s) every 4 to 6 s. Then one slow turn of the head, 0.6 s, towards the nearest enemy or the wolf. After 10 s she draws one leg up into the skirt and stands on the other. She does not breathe visibly and does not shift her weight. Beside the wolf's restless idle this is her whole character.
- **The strike** (basic attack and Stillpoint). The neck coils back into a tight S in 0.25 s (or holds, for Stillpoint), then straightens in 0.05 s: the head travels 0.45 m in two or three frames. The body leans 15° with it, one wing lifts 20° behind as a counterweight. Recovery 0.2 s. The effect carries the reach.
- **Secondary motion:** crest blades, skirt panels, rope ends and the lantern are damped pendulums (stiffness 30, damping 6); the breast plumes lag the neck by 0.1 s.

### 10.3 Her poses for the shared clips

She has no clips, so every clip name of 10b.1 is a function on her joints with the same length and the same events. The tells of her five moves are in 7.9; the rest are here.

| Clip | Length | Pose in code |
|---|---|---|
| `idle` | loop | absolute stillness, 10.2 |
| `walk`, `run` | loops | stalking walk; keeping up, 10.2 |
| `basic_1`, `basic_2` | 0.35 s | the strike, leaning left and then right |
| `ward_hold` | loop 1.0 s, upper body | one wing is drawn across the chest like the edge of a cloak, the free hand is open at the hip, the head is lowered and drawn in. The feather shell of 6.2 grows out of that wing |
| `hit` | 0.25 s, additive | the neck jerks back 0.15 m, the body tips 8° away from the blow, the crest flares, two feathers fall |
| `stagger` | 0.8 s | two quick steps back, both wings half open (30°) for balance, the neck whips forwards and back, the lantern swings wide |
| `fall` | 1.0 s | the legs fold at the ankles, the body sinks onto the skirt, the neck lies back along the body, both wings close over her like a cloak. The lantern comes to rest beside her and dims to 30 % |
| `down` | loop | a low mound, 0.6 m high: the head is tucked under one wing, the crest lies flat, the lantern breathes at 30 %, the coin lies flat and dark. One covert lifts in the wind |
| `rise` | 1.2 s | the head comes out first; the neck straightens joint by joint from its base, 0.1 s each; the legs unfold; the wings shake once and hang |
| `revived` | 0.8 s | she is drawn up by the chest through a burst of white feathers; the wings snap to full span and close; the lantern flares to 150 % and settles in 0.5 s |
| `ritual_plant` | 1.2 s | she sets the lantern on the ground in front of her, draws one leg up and opens the wings halfway; the coin rises over the core |
| `ritual_idle` | loop 2.0 s | still, on one leg; only the wing tips move |
| `ritual_inscribe` | 0.45 s | she plucks one feather from the inside of a wing with her beak and drops it on the seat; it turns its white or black face up as it lands |
| `ritual_gather` | loop | the wings rise slowly to full span as against a weight; the neck stretches up |
| `ritual_strike` | 0.6 s | the beak strikes down at the core and the wings snap shut |
| `ritual_leave` | 0.6 s | she sets the raised foot down and takes up the lantern |

## 10b. Character motion

The three models hold no clips. The lists below are what must exist, by name, intent and length. Lengths include tell and recovery. Shared names let the heron's code animation and a later model stand in for each other. Where one motion has two names here (`die` and `fall`, `getup` and `rise`, `glide` and `walk`), the table in `ARCHITECTURE.md` 8.8 holds.

### 10b.1 Clips every party member has

| Clip | Length | Intent |
|---|---|---|
| `idle` | loop 4 s | wolf: hunched, weight shifting, ears turning. Minotaur: planted, slow breath, a snort. Naga: resting on her coil, the tail tip moving. Heron: stillness |
| `walk`, `run` | loops 1.0 s, 0.6 s | wolf: a forward-leaning lope on the toes, arms loose, claws open. Minotaur: heavy hooves, head carried low. Naga and heron below |
| `basic_1`, `basic_2` | 0.35 s each | wolf: claw swipes that throw a small shard of the current element. Minotaur: backhand, hoof stamp. Naga: bite, tail slap. Heron: strike |
| `cast_1` to `cast_4`, `signature` | 0.5 to 0.9 s | the tells of section 7 |
| `ward_hold` | loop 1.0 s, upper body | free hand open at the hip, head lowered |
| `hit`, `stagger`, `fall`, `down`, `rise`, `revived` | 0.25, 0.8, 1.0, loop, 1.2, 0.8 s | `hit` is additive |
| `ritual_plant`, `ritual_idle`, `ritual_inscribe`, `ritual_gather`, `ritual_strike`, `ritual_leave` | 1.2, loop 2.0, 0.45, loop, 0.6, 0.6 s | section 8.1. In `ritual_gather` the caster rises against a weight; in `ritual_strike` the free arm comes down |

### 10b.2 Per character

| Character | Clip | Length | Intent |
|---|---|---|---|
| Varn | `shift_frost`, `shift_fire`, `shift_storm`, `shift_stone`, `shift_void` | 0.7 s, additive, upper body | section 5.3 |
| | `mob_glissade` | 0.12 + 0.35 + 0.2 s | crouch, slide, spin stop |
| | `mob_phoenix` | 0.12 + 0.4 + 0.15 s | arms back, level flight, brake |
| | `mob_bolt_out`, `mob_bolt_land` | 0.12 s, 0.25 s | coil; three-point landing |
| | `mob_quake` | 0.15 + 0.75 + 0.3 s | squat, somersault, landing on feet and fist |
| | `mob_rift_fold`, `mob_rift_unfold` | 0.12 s, 0.15 s | pinched to a line and back |
| | cast archetypes: `throw_overarm` (Boulder, Comet), `flick` (Cinder Trio, Null Dart, Arc), `sweep_low` (Rime Fan), `whip` (Flame Lash), `clap_overhead` (Thunderclap), `push_both` (Ball Lightning), `circle_overhead` (Hail Crown), `stomp_rake` (Spine Ridge), `lift_palm` and `shove` (Obelisk), `fist_pull` (Gravity Well), `beam_hold` (Eclipse, loop) | 0.4 to 0.8 s | eleven clips cover fifteen spells |
| Borran | `maul_cleave`, `kiln_roar`, `slag_heave`, `horn_charge` (start, loop, toss), `bulwark_raise`, `bulwark_hold` | 0.7, 0.9, 0.8, 0.25 + loop + 0.4, 0.08, 1.2 s | section 7.7 and 6.4 |
| Ysra | `glide`, `glide_fast`, `swim`, `rear_up`, `tidehook`, `riptide`, `riptide_ride` (loop), `mirrorpool`, `pour` (loop), and the Constrict set below | | 10b.3 |
| Hernshaw | `stalk`, `lope`, `glide_hop`, `still`, `look`, `one_leg`, `strike`, `pinions`, `reedbed`, `stillpoint_hold`, `stillpoint_strike`, `moult`, `crossing`, `revive` | | section 10.2 and 7.9 |
| Reaver | `guard_circle` (loop), `lunge` (0.45 + 0.2 + 0.5 s), `block`, `slip`, `knockdown`, `getup`, `bound`, `float`, `die` | | `slip` is for ice; `float` for lifts and floods; `bound` for Constrict |
| Bowman | `draw` (0.8 s), `loose`, `backstep`, plus the shared reactions | | |
| Brute | `overhead` (0.9 s), `sweep` (0.7 s), `bound_struggle` (loop), `tear_free` (0.5 s) | | |
| Hexer | `bolt` (0.6 s), `hex` (0.9 s), `ward_hold`, `dash` (0.4 s), `bound`, `fizzle` | | |
| Ritualist | `plant` (2.0 s), `inscribe` (0.9 s), `draw` (loop), `release`, `backlash` (1.0 s) | | |
| Magister | the Hexer's and Ritualist's sets, five one-handed shift gestures (0.7 s), `phase_change` (2.0 s) | | |

Every enemy also needs a frozen state (the pose is simply held), a withering death (it sags and comes apart into leaves) and a shattered death (the body is hidden on the burst frame).

### 10b.3 The naga

**How she moves.** She has no walk cycle. Her torso stays upright and level, without any bob, and the tail does the work.

- The 26 tail bones follow the path her hips have taken ("follow the leader": each bone samples the hips' past positions at its own distance along the body), so the tail passes through every curve she made instead of swinging sideways behind her.
- On top of that a travelling wave: amplitude 0.25 m, wavelength 2.2 m, speed tied to her ground speed.
- Slow: she stands tall, hips at 1.3 m. Fast (`glide_fast`): she lowers to 1.0 m and leans 25° forwards, hood flat, arms back.
- Stopping: the tail overtakes her and winds itself into the resting coil of the sheet, one and a half loops of 0.55 m radius, in 0.6 s. Casting: `rear_up` lifts her hips to 1.6 m on a column of tail, hood spread.
- In water she swims at full speed, body flat on the surface, with a V-shaped wake.
- The crest tendrils, earrings, skirt and censer swing as pendulums.

**Constrict** [U]. A physical hold with her modelled tail. Nothing is conjured. Her tail is 6.54 m long and 0.30 m thick; 0.5 m joins her hips to the first coil and at least 1.0 m stays on the ground as an anchor, so about 5.0 m can go around a body. The coil counts below follow from that. If the model's tail changes, keep the coil radius and reduce the turns.

1. **Strike, 0.25 s.** 0.12 s of wind-up: she sinks, the front third of her body draws back into a tight S, the hood flares. Then her torso shoots at the target, arms forwards, up to 5 m in 0.13 s. Her tail tip stays planted where she was: the body goes out like a rope. On a miss she lies stretched out past the target for 0.5 s, then pulls herself together.
2. **Wind, 0.4 s.** Her torso passes the victim's left side and goes round behind it; the body follows as a rising helix, anticlockwise seen from above, each coil laid above the one before; the rest of the tail is hauled in from behind and braces on the ground in a curve. She ends behind the victim's shoulder, head beside its head, one hand on its far shoulder, hood spread. The coils then lift.

| Victim | Coil radius (centre of the tail) | Coils | Where they lie | What stays free |
|---|---|---|---|---|
| Slim caster (Hexer, Ritualist, Bowman) | 0.39 m | 2 | upper: across the chest and both upper arms, just under the shoulders. Lower: across the hips, pinning forearms and hands to the thighs | head, shoulders, legs from the mid-thigh down. Feet hang 0.3 m off the ground |
| Raider (Reaver) | 0.43 m | 1 3/4 | upper: across the chest, with the shield trapped flat against it and the axe arm pinned at the elbow. Lower: three quarters of a turn around the hips, ending at the front | head, lower legs, the axe hand (it opens; the axe drops at 0.2 s). Feet hang 0.3 m |
| Brute | 0.70 m | 1, the ends crossing | once around the chest, binding the weapon arm to the body; the crossing lies on the weapon-side shoulder | head, the other arm, both legs. Only the heels leave the ground, 0.1 m. Her tail is stretched tight and it shows |
| Magister | 0.46 m | 1 1/2 | chest and upper arms; half a turn at the waist | head, forearms, legs |

3. **Hold.** The victim's weapon or staff falls. A cast in progress fizzles in the pinned hand; a ritual circle cracks. Between squeezes the victim struggles: shoulders twisting 10° each way, legs pedalling slowly, head turning from her. The Brute's free hand claws at the coil. She can bite the shoulder beside her head (`constrict_bite`, 0.4 s, plain teeth).
4. **Squeeze, every 0.5 s.** The helix radius shrinks by 12 % in 0.08 s, holds 0.1 s, and eases back to 2 % tighter than before; eight squeezes leave it 16 % tighter. A bulge of muscle (bone scale 1.08) and a jade highlight run along the tail from tip to hips at 10 m/s. The slack is taken up by the anchor sliding. The victim's body on each squeeze: the spine arches back, the head snaps back, the free hands spring open, the legs kick once; a puff of dust from its armour. A ring of water drops is wrung out of it (the first coil soaked it), and a bundle of mana threads is wrung out and flies to the party member with the least mana. Sound: a creak of leather and a dull thud, a semitone higher each time.
5. **Release.** By choice: the coils loosen from the top down in 0.3 s and the unwinding spins the victim out 2 m onto hands and knees (0.6 s to recover); she drops back into her resting coil in 0.4 s. Victim dead: it goes limp on the last squeeze and slides out of the coils. Torn free (Brute after 2.5 s, Magister after 1.5 s with a ward pulse): the free arm hooks the coil and wrenches it over the head; she is thrown back 2 m and rolls in an S for 0.5 s.

Build notes: the upper body uses authored clips; the tail is solved in code as a helix around the victim's root with the parameters above and blended in over the 0.4 s of the wind. Victims play `bound` in three sizes. On a frozen victim the coils lie on the ice shell; a squeeze that causes Shatter throws the coils outwards by 0.3 m for one beat.

Marks for the player: the aim preview of 7.11 (brackets, and a ring of two turns around the victim's feet). While she holds, a jade ring `#3FA98A` of 1.2 m lies under victim and naga together and drains clockwise over the 4 s (2.5 s for a Brute, 1.5 s for the Magister); her portrait shows a coil icon. Each squeeze has a hit stop of 40 ms on the victim only and a ring of white drops; the camera does not shake. Her mana cells tick down by 6 per second while she holds.

### 10b.4 The party on model: what the concept shots got wrong

The three models and the sheets in `reference/sheets/` are the truth for the characters, so these points cannot go wrong on the models themselves. They are listed because portraits, icons and any later picture must match them, and because the shots must not be taken as licence to change them.

| Character | On the sheet and in the game | Wrong in the shots, not to be copied |
|---|---|---|
| Borran | his horns are not a pair: his right horn curls up and inwards into a tall crescent; his left horn sweeps straight out sideways, almost level, as long as his head is wide, with only its tip turned up. From behind, the level horn is on the left of the picture. Black-brown hide, black mane, orange eyes | two crescents in 01, 05, 06, 07 and 08; a tan bull with short horns in the portrait of 03 |
| Varn | belt charms on the front left hip; the kilt's front tab carries the attunement glyph; no tail; eyes take the attunement colour (ice blue `#8FD8FF` in Frost) | charms on the back of the belt (01, 03, 05, 07); no front tab anywhere; an amber eye in Frost (01); a charcoal Fire coat (04 and the portrait of 08) |
| Ysra | jade scales (`#2F8F74`), a dark high-collared bodice that covers her back, an open pale hood, the bronze censer on her belt | a violet tail (07); a bare scaled back (01) |
| Hernshaw | grey, with a black stripe over the amber eye running back into black crest plumes, a horn-yellow beak; the coin hangs at the front of her belt and is half gold, half black | a white egret with a white crest in the portrait of 03; the coin on her back (01); a plain gold coin (08) |

## 11. Desktop HUD

### 11.1 Principles

- HTML and CSS over the canvas. Sizes below are for 1920 x 1080; scale by `clamp(min(w / 1920, h / 1080), 0.75, 1.5)`. Each block is anchored to its screen edge.
- Panels are ink `#1B1526` at 72 % with brushed edges (`ui-ink-panel.png` as a nine-slice border) and bronze hairlines `#B08A4A`. Text is parchment `#E8DCC0`.
- Type: `"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`. Labels in small caps with 0.08 em spacing, tabular numerals. Sizes 12, 14, 18, 22, 28 px. No font download [D].
- The HUD is drawn sharp: no painterly filter, no grain.
- An element is never shown by colour alone: always colour and glyph.
- No damage numbers [D]. Bars, body treatments and reaction names carry it.
- Out of scope per `DESIGN.md`: no inventory, level, loot or dialogue controls anywhere.

### 11.2 Layout

```
+------------------------------------------------------------------------------------------------+
|                                       .------------------.                     [ COMPASS    ]  |
| (Z Varn)      ward/health/mana, pips  | TARGET, 360 x 56 |                     quest line      |
|                                       '------------------'                                     |
| (X Borran)    ward/health/mana, pips                                                           |
|                                                                                                |
| (C Ysra)      ward/health/mana, pips                                                           |
|                                                                                                |
| (V Hernshaw)  ward/health/mana, pips, coin                                                     |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                                                                                |
|                                          prompt line                                           |
|                                 .------. { ward   [][][][][][][][]                             |
|                                 |WHEEL | 2:1 health ===================                        |
|                                 |QERTF | { mana   ::::::::::::::                               |
|                                 '------' [1] [2] [3] [4]  [B] [Tab]                            |
+------------------------------------------------------------------------------------------------+
```

One character is 20 x 45 px. `(Z Varn)` and the three rows under it: party portraits with their bars. `WHEEL QERTF`: the attunement wheel. `{ 2:1 {`: the bracket that joins the ward row and the mana grid. `[1]` to `[4]`: spell slots. `[B]`: call Bulwark. `[Tab]`: stance.

| Block | Anchor | Place and size |
|---|---|---|
| Party | top left | x 24, y 24; four rows, 92 px apart |
| Target frame | top centre | x 780 to 1140, y 24 to 80 |
| Compass, quest line | top right | x 1596 to 1896, y 24 to 52; quest text at y 60 |
| Prompt line | bottom centre | centred on x 960 at y 900 |
| Capacitor (ward, health, mana) | bottom centre | x 838 to 1198, y 936 to 980 |
| Attunement wheel | bottom centre | centre (748, 982), 148 px across |
| Spell slots 1 to 4 | bottom centre | 64 x 64 at x 838, 910, 982, 1054; y 992 |
| Bulwark call | bottom centre | 56 x 56 at x 1134, y 1000 |
| Stance | bottom centre | 48 x 48 at x 1198, y 1008 |
| Bottom panel | bottom centre | one ink panel behind capacitor, slots and the two buttons: x 826 to 1258, y 926 to 1066. The wheel stands against its left edge on its own ink disc of 156 px |
| Cadence pips | bottom centre | five diamonds of 10 px on an arc of radius 86 px about the wheel's centre, from 130° to 50°: x 693 to 803, y 896 to 916 |
| "PAUSED" (paused only) | top centre | centred on x 960 at y 104, 22 px, with a bronze hairline of 120 px to either side |
| Order slots (paused, or while orders are queued) | top left | three squares of 44 px, 4 px apart, starting at x 290 in each party row |
| Ritual tab (planted only) | bottom centre | ink panel x 876 to 1416, y 792 to 908, section 11.9 |

The whole bottom block spans x 674 to 1258 and y 896 to 1066. Nothing else may be drawn there, and the controlled character's feet stay above y 880 in Roam and Fight (they do: at the Fight preset his feet are at y 695, at Roam at y 794).

Against the pictures: shots 06 and 08 draw this block about 1.4 times larger (slots of 92 px at 1920 wide, a panel 820 px wide). The game keeps the sizes of this table. Shot 06's arrangement is the one specified: wheel at the left, health bar over two mana rows, four slots under them, two round buttons at the right.

### 11.3 The capacitor: ward, health and mana, and the 2 to 1 rule [U]

Three rows share one column grid of 17 px (cells 15 px wide), starting at x 862. A bracket glyph at x 838 to 858 joins the top and bottom rows and carries the engraving "2 : 1".

| Row | y | Content |
|---|---|---|
| Ward | 936 to 944 | **one row** of cells. One cell is 5 ward points. Wolf 8 cells, minotaur 12, naga 7, heron 6. Empty cells are outlines. Filled cells carry the ward's element colour and pattern |
| Health | 948 to 960 | one bar, 336 px, `#D2495A`, normalised to the character's health, with the number at its right end in 12 px |
| Mana | 964 to 980 | **two rows** of cells, 7 px each. One cell is 5 mana, so one column is 10 mana. Wolf 14 columns, minotaur 11, naga 19, heron 15. `#8FA2FF` |

How it explains itself: a ward cell and a mana column have the same width. Committing takes **one column, which is two cells, from the right end of the mana grid; the pair lifts, crosses the health bar, fuses into one cell and lands at the right end of the ward row.** Two go up, one arrives, the width is the same. At the wolf's rate that is 7 columns per second, each with a click. Nothing else in the HUD moves this way.

- Hold with too little mana: the last column shakes and the bracket flashes.
- Absorbing: ward cells break off the right end in the element's fragments; ghost cells stay 0.4 s.
- Broken: the ward row is a cracked empty frame with a sweep that closes in 1.2 s.
- Under Pour: the mana grid gets a green edge and fills from the left; if the ally is committing, the lifted pairs are green-edged, since she pays.
- Bulwark (minotaur): absorbed damage shows as quarter-cells draining from the mana grid, one cell per 20 points absorbed, with a spark at the Bulwark call icon.
- Spell costs: on hover or key-down the columns that the spell will take pulse.
- Colours: ward cells in the signal colour of the ward's element (section 4), so they are yellow in Storm as in shot 03 and never one fixed colour; health `#D2495A`; mana `#8FA2FF`. Empty cells are a 1 px outline of the same colour at 40 %.
- Against the pictures: health is always one bar, never cells (shot 08 draws cells); mana is always two rows (shot 03 draws one); the third row of a portrait is mana and periwinkle, never green (shot 08). Green on a mana grid means Pour and nothing else.

### 11.4 Attunement wheel and glyphs

- 148 px across. Five petals around a core of 52 px. Petal centres at 162° (Q, Frost), 90° (E, Fire), 18° (R, Storm), 306° (T, Stone), 234° (F, Void), so the keys read left to right over the top as on the keyboard.
- Each petal: the element's glyph (24 px), its key letter (12 px), the element's signal colour (section 4) at 55 % on its dark tone when inactive. The active petal is at 100 %, 12 % larger, with a bright rim in the pale tone.
- Each petal carries four small pips on its outer edge, one per spell slot, lit when that spell is ready, with the fourth (mobility) drawn as a small arc that fills as its cooldown runs. This is where the player sees cooldowns ticking on the attunements he is not in [U].
- Core: the current glyph, large (36 px). During a shift it flips in 0.25 s.
- Afterglow: a second arc in the old element's colour around the core, running out over 1.2 s.
- Cadence: five diamond pips of 10 px on an arc above the wheel, in the five colours, lit one by one; at five they pulse together.
- Reaction hint (7b.6): a bright notch on the petal's outer edge and a label of 14 px beside it with the reaction's name, joined by a hairline.
- Companions: the wheel is replaced by a single medallion of the same size with the locked element's glyph and the signature on Q (Bulwark, Pour, Crossing) with its cooldown. The heron's medallion **is** the coin, 11.6.

Glyphs are drawn in code as vector shapes on a 24 px grid, one weight (2 px), so they can be coloured and scaled:

| Element | Glyph |
|---|---|
| Frost | a six-armed star with one barb on each arm |
| Fire | a flame teardrop with an inner tongue |
| Storm | a bolt with one fork |
| Stone | a pentagon split by a level line into two slabs |
| Void | a ring with an offset filled disc inside it |
| Tide | a curling crest over two level lines |
| Life and Death | a circle split by an S-curve, one half filled |

Sigils (wedge, linked rings, bar and dot, nested arcs), the six form icons and the prime pips are drawn the same way.

Against the pictures: the wheel is always five petals with five glyphs, as in shot 06, and never a bladed wheel with one glyph (shot 08). Fire is the petal at the top; no petal points straight down (shot 06 has one). No glyph on the wolf's wheel may read as water or as wind: shot 06 gives Storm a swirl and Void a wave, and a wave would say that he can attune to Tide, which is the naga's alone. Stone is the split pentagon, not a mountain.

### 11.5 Spell slots

64 x 64. Key number top left (14 px), painted icon (section 14), mana cost bottom right (12 px, `#8FA2FF`).

| State | Look |
|---|---|
| Ready | full colour, bronze frame |
| Pressed, casting | frame flashes white for the cast point |
| Cooling down | a dark sweep clockwise; seconds in the centre (18 px) above 1 s |
| Not enough mana | icon without colour, a blue-grey bar along the bottom |
| Shifting, first 0.25 s | the four slots flip on their horizontal axis and show the new element's icons when they land; they cannot be used until then |
| Committing to a ward | all four dimmed to 50 % |
| Can go again (Boltstep, Riftwalk return, Obelisk launch) | a pulsing rim and a small "again" arrow |
| Queued while paused | a numbered corner flag in the character's identity colour |

### 11.6 Party portraits

Each row: a round portrait of 72 px in a brushed bronze ring (84 px and a gold ring for the controlled character), then to its right at 150 px width: a ward row (cells 8 x 4 px), a health bar (8 px), a mana grid (two rows of 3 px), and a row of 16 px pips for Mend, Flow and afflictions.

- Key letter (Z, X, C, V) in a 16 px disc at the lower left of the portrait.
- Stance mark at the lower right: a blade for tactical, a ring for strategic; while planting it fills over 1.2 s; the ritual cooldown of 14 s is a sweep on it.
- The wolf's portrait is painted neutral (white); a rim light and the eye colour in the attunement's colour are laid over it in CSS, and they change with the shift. A colour wash of the coat's body colour (5.2) at 60 %, blend mode multiply, goes over the fur as well, so the portrait never disagrees with the wolf in the scene (shot 08 shows a grey portrait beside an orange wolf).
- **The heron's coin**: a 28 px disc at the upper right of her portrait, gold face or black face up. When the next effect on a side is 40 % stronger, that face glows. It flips in 0.2 s with a small ring. When she is controlled, the same coin is the medallion in place of the wheel, 148 px, and the flip is large.
- Fallen: the portrait is grey with a feather across it; if Crossing can bring them back, the heron's key letter pulses on it.
- Order slots: three squares of 44 px to the right of each row (28 px in the first draft; 44 px is what shot 06 shows and what the phone uses), shown while paused or while orders are queued. A filled slot shows the order's icon (flag for move, brackets for attack, the spell's icon, the Bulwark chevrons, the shift's glyph) on the character's identity colour at 30 %, with its number, 1 to 3, in the upper left corner.
- AI call-outs: one line of 14 px to the right of the row for 1.5 s ("Soaked. Yours."), at x 290, or at x 440 while that row's order slots are showing.

### 11.7 Target frame, compass, prompts

- Target frame: name in small caps (18 px), the element glyph of a caster beside it, a ward row with the crimson base line, a health bar of 320 x 10, a poise bar of 320 x 4 in grey segments when cracked, prime pips. For a Ritualist: its seats as five small sockets and the predicted name in crimson.
- Compass: a strip with marks for the landmarks in view, the four anchors as thread icons (a broken thread for a broken anchor) and the waystone. Quest line of 14 px under it.
- Prompts: one line at a time, 16 px, a key cap and a verb ("G  Wake the waystone"), fading in 0.2 s.
- In-world, not HUD: enemy bars, tells, reaction names, order markers, Bulwark's aim arc.

### 11.8 Pause and queued orders

- Space. Over 0.3 s the **world** loses 60 % of its saturation and takes a cool tint (`#5A6088` at 20 %), with a darker brushed vignette. The HUD keeps its colours. "PAUSED" in small caps, 22 px, widely spaced, at the top centre under the target frame (y 104, whether or not a target is shown, so that it never jumps; shot 06 has it at the very top because nothing is targeted there). A world patch that was `#8E6E50` reads about `#4B4A5A` when paused.
- Every effect freezes in place and stays visible: a paused frame is a painting of the fight.
- Orders are shown in the world in the character's identity colour: a dotted path from the character through its orders; a **move** order is a ring of 0.6 m with a small flag; an **attack** order is a pair of brackets around the enemy; a **spell** order is the spell's icon in a disc of 0.5 m above the target point, and the spell's preview from 7.11 on the ground, in the element's pale tone at 40 % of its normal strength; a **Bulwark** order is its arc with the three chevrons; a **shift** order is the element's glyph in a disc at the wolf's feet. Beside each marker stands a numbered disc (18 px on screen, identity colour, ink numeral 1 to 3) that gives the order of execution. The path is dots of 6 cm every 0.4 m, and it starts at its own character: no chain ever hangs off another character's marker (in shot 06 the heron's reed order hangs off the wolf's flag).
- In the HUD the same orders fill the three slots beside the portrait; right-click removes one. A spell slot whose spell is queued carries a numbered corner flag (11.5).
- Enemy tells that were filling when the game was paused stay as they are, crimson and part-filled, and a Ritualist's footprint keeps its hatching and its name: the paused frame must show what is coming.
- The selected character's slots, wheel and capacitor show at the bottom, so the player can read cooldowns and mana while planning.
- Unpausing: colour returns in 0.2 s; the order markers stay until done.

### 11.9 Ritual HUD

When a controlled character is planted, the bottom block changes in place:

- The four slots become the four sigils (keys 1 to 4), each drawn in the current element's signal colour, with the cost of 16 mana shown as the columns that will go. All four have the same colour at any moment and change together when the wolf shifts: the colour says which element the next sigil will take, not which sigil it is (shot 08 draws Bind in magenta beside three orange ones: wrong). For the heron they take the colour of the coin's side.
- The wheel stays for the wolf, five petals as always: he shifts between sigils. For the heron the coin medallion stays: Q turns it.
- A **ritual tab** of ink stands on the bottom panel: x 876 to 1416, y 792 to 908. It holds the next four items. Call Bulwark and Stance keep their places: a rooted caster needs the wall more than ever.
- In the tab, centred on x 1018: a row of **five seats** (44 px sockets, 8 px apart: x 892 to 1144, y 848 to 892) that fill with each sigil's glyph in its element's signal colour. An empty seat is a dark socket with a 1 px bronze rim. A seat filled by Cadence has a five-coloured rim.
- Above the seats, centred on x 1018 at y 812: the **predicted name** in 22 px small caps, with two colour chips of 14 x 14 px to its right for dominant and undertone, in signal colours (Black Sun: `#FF9A2E` and `#D14BE6`). It updates with every sigil and every shift. With one element there is one chip.
- Right of the seats: the six **form icons** (32 px, 8 px apart: x 1160 to 1392, y 854 to 886), in the order Pillar, Rift, Wave, Field, Chain, Vortex; the recognised one lights and gets a 1 px frame while drawing. Under them the **ink gauge**, 232 x 6 px at x 1160 to 1392, y 894 to 900: the stroke budget, gold `#F2C76A` on a dark track, emptying from the right as the line grows.
- Prompt line, moved up to y 776 while planted: "1 to 4 inscribe. Drag to draw. Tab to leave."
- During the gathering the whole HUD fades to 30 %; it returns 1 s after the strike.
- Against shot 08: it puts the name and the seats in a tab above the panel and the form icons and the gauge inside the panel, where this file keeps Call Bulwark and Stance. The game keeps the two buttons and puts all four ritual items in the tab.

## 12. Phone HUD

Designed for a phone held in landscape with two thumbs. The left thumb moves. The right thumb does everything else, and the layout is built so that the right thumb can do it without the left ever leaving the stick: the dance between attunements is flick, tap, flick, tap.

### 12.1 Frame, safe areas, reach

- Reference viewport 844 x 390 CSS px, `viewport-fit=cover`. Safe insets used for the design: 48 px left and right, 21 px bottom, 0 top. Controls are anchored to the safe-area corners with `env(safe-area-inset-*)`, with a minimum margin of 16 px on devices without insets. The table gives positions for the reference viewport.
- Thumb pivots are the bottom corners of the safe area: (48, 369) and (796, 369). **Comfortable** is within 230 px of a pivot, **stretch** is 230 to 300 px. Everything used in a fight is comfortable. Commitments (stance, cancel) are at the stretch edge on purpose. Pause and map are outside it, in the top corners.
- Minimum touch target 44 px. Minimum text 11 px.
- In portrait orientation the game shows a card asking to turn the phone.

### 12.2 Tactical layout

```
+------------------------------------------------------------------------------------+
|     (P1)  (P2)  (P3)  (P4)   .-----------------------.                             |
|      Z     X     C     V     | TARGET ward health    |              (MAP)  (II)    |
|      =     =     =     =o    '-----------------------'                             |
|                                                                                    |
|                                                                                    |
|                                                                                    |
|                                                                                    |
|                                                                          (STN)     |
|                                                                                    |
|                                                                 (CALL)             |
|safe                              Varn stands here                              safe|
|                                                                    (S3)   (S4)     |
|        .-----------.                                     (ATT)                     |
|        |           |                                                               |
|        |           |                                           (S2)  .-------.     |
|        |  STICK o  |              o o o o o                          |       |     |
|        |           |         .-----------------------.               |   A   |     |
|        |           |         | ward / health / mana  | (W)    (S1)   |       |     |
|        '-----------'         '-----------------------'               '-------'     |
|                                                                                    |
+------------------------------------------------------------------------------------+
```

One character is 10 x 19.5 px. `(P1)` to `(P4)`: portraits with their bars, `o` is the heron's coin. `TARGET`: target frame. `(MAP)`, `(II)`: map and pause. `(STN)`: stance. `(CALL)`: call Bulwark. `(ATT)`: attunement flick, or the signature for a companion. `(S1)` to `(S4)`: spells, S4 is the mobility spell. `A`: basic attack. `(W)`: ward hold. `STICK o`: the floating stick at its rest place. `o o o o o`: Cadence pips. The box under them is the capacitor. `safe`: the 48 px insets, nothing interactive in them.

| Control | Centre (x, y) | Size | From the pivot | Gesture |
|---|---|---|---|---|
| Stick | appears where the left thumb lands, inside x 48 to 330, y 110 to 369; shown at rest at (140, 285) | base 124, knob 56, travel 44 | 125 | walk below 70 % of travel, run above |
| A, basic attack | (742, 315) | 76 | 76 | tap or hold: attack the assisted target. Drag: aim |
| S1 to S4, spells | (651, 331), (661, 272), (705, 231), (764, 226) | 56 | 150, 166, 165, 147 | tap: cast at the assisted target. Press and drag: aim. S4 is always the mobility spell and lies highest, under the tip of the thumb |
| W, ward | (583, 337) | 56 | 215 | hold to commit. The right thumb holds it, so casting stops while charging, as the rule says, and the left thumb keeps moving |
| ATT, attunement | (610, 236) | 64 | 229 | flick, 12.3. For a companion this is the signature: Bulwark (drag), Pour (hold and drag), Crossing (drag) |
| CALL, call Bulwark | (680, 176) | 48 | 225 | drag to place the wall; tap raises it in front of the controlled character |
| STN, stance | (764, 150) | 48 | 221 | tap to plant; a ring fills for 1.2 s; tap again to leave |
| Cancel, only while aiming | (700, 120) | 56 | 267 | drag onto it to cancel |
| II, pause | (772, 30) | 44 | | tap. A two-finger tap anywhere also pauses [D] |
| MAP | (716, 30) | 44 | | tap. While paused it reads MENU and opens map, help and settings |
| P1 to P4, portraits | (78, 30), (136, 30), (194, 30), (252, 30) | 52, with bars of 44 px below to y 70 | | tap to take control |
| Target frame | x 302 to 542, y 8 to 44 | 240 x 36 | | tap an enemy in the world to target it |
| Capacitor | x 302 to 542, y 320 to 366 | 240 x 46 | | read only |
| Interact, only when something is near | (422, 290) | 56 | | tap |

- **Aiming by drag.** Pressing a spell button and dragging shows the aim in the world: a line, cone, circle or arc on the ground in the element's pale colour. The drag direction, turned by the camera's yaw, is the direction from the character; 72 px of drag is the spell's full range. Releasing casts. The four spells that are held (Riptide, Stillpoint, Eclipse, Pour) start while the finger is down, after 0.15 s or 10 px of drag, and end when it lifts. The button stays lit while held, the other buttons dim to 30 %, and the cancel disc appears. A tap of under 0.2 s without movement casts at the assisted target.
- **Camera.** A drag that starts on free space orbits; a pinch zooms; without input the camera settles behind the direction of travel after 1.5 s.
- **Capacitor.** The same three rows as on the desktop on a grid of 12 px: ward cells 10 x 6 px at y 320, health 240 x 8 at y 331, mana in two rows of 4 px at y 344. The pair-lifts-and-fuses animation is the same. Five Cadence pips of 8 px sit above it at y 308. The heron's coin, 32 px, sits at its left end when she is controlled.
- **Button states.** Ready: icon at full colour in a brushed ring. Pressed: 92 % size, a white ring. Aiming: lit, with a small arrow showing the drag. Cooling down: a dark sweep and seconds in 14 px. Not enough mana: no colour, a blue-grey underline. Flipping during a shift: 0.25 s. Dimmed to 50 % while W is held. "Again" (Boltstep, Riftwalk, Obelisk): a pulsing ring.
- Haptics where the browser allows: 10 ms on a cast, 20 ms on a ward break, a 60 ms pulse on a ritual strike.
- **Feet line.** The Cadence pips and the capacitor begin at y 304. The controlled character's feet stay above y 296 in every tactical camera, and no bar is ever drawn over them. Shot 03 breaks this: its wolf is half the frame tall and the bars cover his feet.
- **The heron on the phone.** When Hernshaw is controlled, ATT is Crossing (drag to aim the glide). Her coin, 32 px, sits at the left end of the capacitor and only shows: it turns by itself as the rule says, with the ring of 7.12. In the strategic layout the coin takes the ATT position at 64 px and a tap turns it.
- **Against shot 03.** The picture is 16:9; the phone is 844 x 390, which is wider, so its positions are not measured from the picture. What holds is the arrangement, and it is the one in the table: portraits top left, target frame top centre, map and pause top right, stick lower left, capacitor bottom centre with the Cadence diamonds above it, the attack button lower right with four spell buttons in an arc above and left of it, ATT left of that arc, W beside the capacitor. The picture's buttons are 15 to 25 % smaller than the table's; the table's sizes hold, since 56 px is the size a thumb hits without looking. The picture's two small buttons above the arc are CALL and STN; their generic icons are not copied. Mana is two rows here as everywhere.

### 12.3 Attunement by flick

One button instead of five keys.

- Touching ATT opens a wheel of 200 px under the thumb with five sectors of 72°: Frost up-left (162°), Fire up (90°), Storm up-right (18°), Stone down-right (306°), Void down-left (234°), the same places as on the desktop wheel.
- Sliding at least 28 px into a sector and lifting shifts to it. The whole gesture takes about 0.15 s and can be done without looking once learnt.
- Lifting in the centre shifts back to the **previous** attunement: a two-element dance is tap, cast, tap, cast.
- While open, each sector shows the element's glyph, its name, and four pips for its spells' cooldowns.
- At rest the button shows the current glyph, five small rim arcs (one per attunement, lit when its mobility spell is ready), the Afterglow arc, and the reaction hint: the rim arc of a reacting element pulses and the reaction's name stands beside the button in 12 px.
- First use: the five directions are drawn once as a ghost over the button.

### 12.4 Strategic layout: inscribing and drawing with a finger

```
+------------------------------------------------------------------------------------+
|     (P1)  (P2)  (P3)  (P4)      (1)(2)(3)( )( ) seats                              |
|                                    BLACK SUN                               (II)    |
|                                 [=======.....] ink                                 |
|                                                                                    |
|                        .--------.                                                  |
|                        |        |                                                  |
|                        | LOUPE  |                                                  |
|                        |        |                                       (LEAVE)    |
|                        '--------'                                                  |
|                                                                                    |
|safe        _..--''''''''--x  finger                                            safe|
|        .-''                                                        (G3)   (G4)     |
|       /                                                  (ATT)                     |
|       |  line of light, drawn so far                                               |
|                                                                (G2)                |
|                               forms  o  -  )  O  z  @                              |
|                              .-----------------------.                             |
|                              | ward / health / mana  | (W)    (G1)                 |
|                              '-----------------------'                             |
|                                            G1 Strike  G2 Bind  G3 Dwell  G4 Echo   |
+------------------------------------------------------------------------------------+
```

`(1)(2)(3)( )( )`: the five seats, three filled. `BLACK SUN`: the predicted name. `[===...]`: the ink gauge. `(LEAVE)`: stance. `(G1)` to `(G4)`: the four sigils in the places of the four spells. `(ATT)`: the wolf still shifts here. `(W)`: ward hold. `LOUPE`: the magnified head of the line, above the finger `x`. `forms`: the six form icons, the recognised one lit.

- Planted, the stick disappears: the caster is rooted, and the whole view becomes the drawing surface.
- The four spell buttons become the four sigils in the same places. ATT stays for the wolf, the coin for the heron. W stays. A is removed so that nothing near the thumb can be hit by mistake. STN reads "leave".
- Top centre: five seats of 32 px (x 346 to 498, y 10 to 42), the predicted name in 16 px at y 56 with its two colour chips of 10 px, the ink gauge of 184 x 5 px at y 72. Bottom centre: the six form icons of 28 px, 4 px apart (x 328 to 516, y 282 to 310), above the capacitor. They take the place of the Cadence pips, which are hidden while planted: a seat that Cadence filled carries a five-coloured rim instead.
- **Drawing.** One finger on the view draws. Because the finger hides the line's head, a **loupe** of 96 px appears 85 px above the finger (to the side near the top edge) and shows the head of the line at 1.5 x with the form's name. Lifting the finger releases the ritual, as releasing the mouse does.
- A tap is not a Pillar. A Pillar is a **press held for 0.25 s** while a ring fills under the finger; this keeps a stray touch from spending a ritual.
- Two fingers pan the view; a pinch zooms along the ritual draw wheel of 3.3, from 12 m to 34 m (times 0.85 on the phone).
- The finger may start anywhere, also on the left where the stick was.

### 12.5 Paused layout

```
+------------------------------------------------------------------------------------+
|                                    P A U S E D                                     |
|                                                                     (MENU)         |
|      .-----.                                                                       |
|      | P1  | (o1) (o2) (o3)                                                        |
|      '-----'                                                                       |
|                                                                                    |
|      .-----.                                                                       |
|      | P2  | (o1) (o2) (o3)                                                        |
|      '-----'                                                                       |
|                                                                 (CALL)             |
|safe  .-----.                                                                   safe|
|      | P3  | (o1) (o2) (o3)                                        (S3)   (S4)     |
|      '-----'                                             (ATT)                     |
|                               tap ground: move                                     |
|      .-----.                  tap enemy: attack                (S2)  .--------.    |
|      | P4  | (o1) (o2) (o3)   spell, then target                     |        |    |
|      '-----'                 .-----------------------.               | RESUME |    |
|                              | ward / health / mana  |        (S1)   |        |    |
|                              '-----------------------'               '--------'    |
|                                                                                    |
+------------------------------------------------------------------------------------+
```

`P1` to `P4`: portraits, with order slots `(o1)` to `(o3)`. `(S1)` to `(S4)`, `(ATT)`, `(CALL)`: the selected character's buttons, tapped to queue. `RESUME` takes the place of the attack button. The three hint lines show the first time only.

- The portraits move to a column on the left, 64 px each at x 88 and y 76, 146, 216, 286, each with three order slots of 44 px to its right (x 148, 196, 244). Tapping a portrait selects that character; tapping a filled slot removes the order.
- Tap the ground: move. Tap an enemy: attack. Tap a spell button, then tap or drag in the world: queue that spell there. Tap ATT or the signature first to queue a shift or a signature.
- The right cluster shows the selected character's buttons. A is replaced by **Resume** (76 px). W and STN are hidden.
- Camera: one finger orbits, a pinch zooms, two fingers pan. There is no hurry, so nothing here needs to be within reach.
- The world is desaturated and the effects are frozen as on the desktop.
- Order markers in the world are the desktop's (11.8) with numbered discs of 20 px.

### 12.6 The six views in one table

Two HUDs, three states each. A cell says what is on screen; anything not named is hidden.

| | Tactical | Paused | Strategic (planted) |
|---|---|---|---|
| **Desktop** | party column top left; target frame top centre; compass top right; prompt line y 900; bottom block: wheel (or medallion, or coin), Cadence pips, capacitor, four spell slots, Call Bulwark, Stance | everything of Tactical, plus "PAUSED", three order slots per party row, order markers in the world; the world is desaturated, the HUD is not; the bottom block shows the **selected** character | party column; compass; bottom block with the four sigils in the slots, wheel or coin, capacitor, Call Bulwark, Stance; the ritual tab (name and chips, five seats, six form icons, ink gauge); prompt line y 776; target frame only for a Ritualist. Fades to 30 % during the gathering |
| **Phone** | portraits top left in a row; target frame; map and pause; stick; A; S1 to S4; ATT (or signature); W; CALL; STN; Cadence pips; capacitor (with the coin for the heron); Cancel only while aiming; Interact only near something | "PAUSED"; map; portraits in a column at the left with three order slots each; the selected character's S1 to S4, ATT and CALL; Resume in place of A; capacitor; the three hint lines the first time. No stick, W or STN | portraits; pause; seats, name and ink gauge top centre; G1 to G4 in the spell places; ATT (wolf) or coin (heron); W; Leave in place of STN; form icons over the capacitor; the loupe while a finger draws. No stick, no A, no Cadence pips |

## 13. Sound

Everything is synthesised in the browser with the Web Audio API: oscillators, three noise buffers made once (white, pink, brown), biquad filters, a wave shaper, delays, one convolver, one compressor. No samples.

### 13.1 Notes

All tuned sounds use D minor pentatonic, so any two elements sound well together and all five make one chord.

| Element | Note | Register of its tuned sounds |
|---|---|---|
| Stone | D | D1 to D2 (36.7 to 73.4 Hz) and D3 |
| Fire | F | F2 to F3 |
| Storm | G | G4 to G6 |
| Frost | A | A5 to A6 (880 to 1760 Hz) |
| Void | C | C2, and C6 for its thin chime |
| Tide | E, the colour note outside the scale | E2 (82.4 Hz), a bronze bowl |
| Life and Death | D and A, the outer notes | Life: A5. Death: D4. The same bell |

- A reaction sounds the two elements' notes together (7b.2). A Cadence step plays the next note upwards: D4, F4, G4, A4, C5; at five steps D5 is added and the chord holds for 1 s.
- Buses: ambience, world effects, HUD, music. A ducking gain sits over ambience and world effects; Void spells, Stillpoint and the held breath before a cataclysm use it.
- One convolver gives the valley its space: an impulse of 2.2 s of decaying noise made at start-up. Cataclysms also use the valley echo: three delayed copies at 0.35, 0.8 and 1.4 s, each low-passed further (4, 2, 1 kHz).

### 13.2 Element recipes

| Element | Body | Attack | Tail | Never |
|---|---|---|---|---|
| Frost | sine and triangle partials at glass ratios (1, 2.76, 5.4, 8.9) | instant, bright | a long ring; grains of high noise (20 to 60 ms at 4 to 9 kHz) for crackle; little reverb | low rumble, pitch bends |
| Fire | brown noise with 8 to 14 Hz flutter; a 60 to 120 Hz sine that falls for the whoomph | soft, swelling in 30 ms | crackle from band-passed noise with random gating; wide in stereo | pure tones |
| Storm | a 1 to 5 ms burst of high-passed white noise; saw sweeps from 200 to 2000 Hz in 60 ms; a square buzz at 100 Hz for arcs | the hardest attack in the game | low-passed rumble of 0.5 to 4 s with slap echoes; flickers panned hard left and right | slow attacks |
| Stone | sine thumps of 35 to 70 Hz with a 150 ms decay; grains of brown noise through 200 to 800 Hz for crunch | always preceded by 30 to 80 ms of low "heave" | gravel rattle, a slow grind; centred, nearly mono | anything above 3 kHz, upward sweeps |
| Void | envelopes played backwards: a swell that is cut off; a sine falling from 80 to 30 Hz | none: it arrives by taking sound away (duck 9 to 18 dB for 60 to 250 ms) | a thin sine chime falling a minor second; ambience low-passed and detuned 200 cents down while it lasts | noise bursts, crackle |
| Tide | noise through a low-pass that swells between 400 and 2500 Hz at 0.3 to 1.2 Hz; a bowl tone at E2 with a partial at 2.4 times | swelling, 100 to 300 ms | droplets: sine blips gliding from 600 to 1200 Hz in 30 ms at random; wet reverb | hard clicks, anything dry |
| Life and Death | one FM bell (ratio 1 to 3.5) at A5 for Life and D4 for Death; a feather is band-passed noise at 2 to 5 kHz with 25 Hz tremolo for 80 ms; reeds are filtered noise with a slow swell and a breathy flute note | soft | Life resolves upwards by a fifth, Death downwards by a fifth; withering is dry rustle with a falling filter | squelch, bubbling, hiss of gas |
| Mana | a triangle whine whose pitch is the charge (220 to 880 Hz), a click per cell | | a two-note chime when sealed; glass and a falling whine when broken | |

Borran's fire is the same recipe an octave lower with a metallic ring (two detuned square partials through a resonant filter): forge, not bonfire.

Character marks, since there is no voice acting: a short growl for Varn, a snort for Borran, a breath with a trace of water for Ysra, one dry rasp for Hernshaw (a saw tone through an 800 Hz band-pass with fast tremolo, 120 ms). They play with call-outs and on taking control.

The heron's coin: turning to Life is the bell at A5, struck softly, with a ring of metal over it (a sine at 3.5 kHz, 60 ms decay); turning to Death is the same at D4. A strong effect (7.12) doubles its impact sound at the octave. The mote of a withered death is one soft A5 chime on arrival.

### 13.3 Ritual build-up

1. Plant: a low drum, and the carving scrape circling in stereo.
2. Each sigil adds a layer on the beat at 100 beats per minute, in the timbre and on the note of its element: Strike a drum pulse, Bind a held low note, Dwell a slow pad a fifth above, Echo a 0.33 s repeat of everything and a high shimmer. Five sigils are five layers. With each, the ambience drops by 3 dB and the master low-pass opens further.
3. Drawing: a continuous tone in the dominant element's timbre whose pitch rises with the length of the line; a click and the interval of dominant and undertone when the form is recognised.
4. Gathering: all layers speed up from 100 to 160 beats per minute over the gathering time, under a rising tone made of stacked octaves.
5. The held breath: 120 ms at minus 40 dB.
6. Strike: a sub impact (30 to 50 Hz), the cataclysm's own sound (8.8), the valley echo.
7. Aftermath: the tail, the residue's ambience (crackle, drip, wind, tinkle) and one resolved chord of the elements used.

### 13.4 Ambience

| Region | Bed | Details |
|---|---|---|
| Lingmoor | wind in grass: pink noise through 300 to 1200 Hz with a slow swell | a far two-note bird call (sine glides) every 15 to 40 s; heather rustle underfoot |
| Silverholt | leaf shimmer: high-passed noise fluttering at 6 to 9 Hz | trunk creaks; a tapping pattern now and then |
| Vespermere | lapping water; reeds | the drowned bell: a 196 Hz sine with slow beating, low-passed, every 20 to 40 s |
| Hark Ridge | wind whistling through a resonant band that wanders from 600 to 1400 Hz | the stones' hum at 55 Hz when within 15 m |
| The Sear | ember crackle, hollow wind | a timber falling far off |
| Keening Pass | two resonant bands of noise a minor second apart, gusting: the keening | chains ringing; snow squeak in the steps |
| Marrowhold | almost nothing | the siphon drone: a saw at 49 Hz, low-passed; ash hiss |

Near an unbroken anchor the ambience is low-passed at 800 Hz and the siphon drone fades in. Breaking the anchor opens the filter over 2 s: the valley is heard again.

Music is a bed, not a score: a drone on D with slow partials that takes the region's colour; in a fight a frame drum at 100 beats per minute joins it, and reactions and Cadence notes fall on top as the melody the player makes.

Voice limits: 48 at once on the desktop, 24 on the phone. Priority: tells and wards, then the player's own spells, then reactions, then companions, then ambience details.

## 14. Runtime art to generate

Only what clearly beats code-made art: faces, icons, painted ground, the sky, brush marks and a few sprites. Glyphs, sigils, form icons, prime pips, the ritual circle, lightning, decals, water and the map (a top-down render of the real terrain through the painterly filter) are made in code.

Files go to `assets/art/`. Generate at the size given (the sizes the image tool makes), then cut, resize and compress in the build. Icon sheets are cut into cells of 512 px and stored at 128 px. Ground tiles are stored at 1024 px (512 px on Low) and made seamless in the build by an offset and cross-fade of 64 px. Sprites on magenta are keyed to alpha in the build; sprites on black use their brightness as alpha.

Style endings, appended to each prompt as marked:

- **[P]** `Stylised painterly dark-fantasy concept art with visible directional brush strokes, three or four flat values per form, violet shadows, warm lights and muted colours. No text, no watermark, no frame.`
- **[T]** `Hand-painted game ground texture seen exactly from above. Flat, even light: no cast shadows, no perspective, no horizon. Visible brush strokes in three or four values. The same density from edge to edge, no large feature and nothing centred, so that it can be tiled. Square. No text, no frame.`
- **[I]** `A sheet of hand-painted fantasy game spell icons in a regular grid of equal square cells. Each cell has a flat near-black background (#14101C) and one bold subject, centred, filling 80 percent of the cell, painted with thick visible brush strokes, glowing as if lit from within, with a silhouette that reads at 48 pixels. No frames, no lines between cells, no text, no numbers.`
- **[K]** `Painted game sprites in a regular grid of equal cells on a perfectly flat pure magenta background (#FF00FF): no shadow on the background, no gradient, nothing else. Each sprite is centred in its cell and does not touch the cell's edge. Visible brush strokes. No text.`

| File | Generate at | References | Prompt | Use |
|---|---|---|---|---|
| `portrait-varn.png` | 1024 x 1024 | `werewolf-head.png`, `werewolf-body.png` | `Bust portrait of the white werewolf from the attached sheets, three-quarter view facing right, head and spiky mane filling the frame, shoulders at the bottom edge. Fur off-white exactly as on the sheet. The veins on brow and cheek are thin pale grey lines, not red, and the eyes are pale grey with dark pupils: both are coloured in the game. Calm and alert, mouth closed. Soft warm light from the upper left, violet shadow side. Background a dark brushed violet (#2A2140), darker at the corners.` [P] | HUD portrait; the attunement's rim and eye colour are laid over it |
| `portrait-borran.png` | 1024 x 1024 | `minotaur-head.png`, `minotaur-body.png` | `Bust portrait of the black minotaur from the attached sheets, three-quarter view facing right: bull head, black-brown hide, shaggy black mane, small glowing orange eyes, scarred muzzle. His long pale horns are not a matching pair, exactly as on the sheet: his right horn curls up and inwards into a tall crescent; his left horn sweeps straight out sideways, almost level, with only its tip turned up. Both horns are kept fully inside the frame. Not a brown or tan bull, not two crescent horns. Stern and steady. Warm light from the upper left with an ember-orange rim on the shadow side. Background a dark brushed violet (#2A2140), darker at the corners.` [P] | HUD portrait |
| `portrait-ysra.png` | 1024 x 1024 | `naga-head.png`, `naga-body.png` | `Bust portrait of the naga from the attached sheets, three-quarter view facing right: cobra hood open with its pale inside showing, jade-green scales, crest of long scaled tendrils edged in violet, golden slit eyes, bronze disc earrings, the high collar of her violet dress at the bottom edge. Composed, watchful, a faint cold mist at the bottom of the frame. Background a dark brushed violet (#2A2140), darker at the corners.` [P] | HUD portrait |
| `portrait-hernshaw.png` | 1024 x 1024 | `heron-body.png` | `Bust portrait of the old grey heron from the attached sheet, in profile facing right: long horn-yellow dagger beak kept fully inside the frame, amber eye, black stripe over the eye running into long thin black crest plumes, pale streaked neck in an S-curve, the charcoal mantle with dull gold reed embroidery at the bottom edge. Still, patient, kind. A small warm lantern glow from below right. Background a dark brushed violet (#2A2140), darker at the corners.` [P] | HUD portrait |
| `icons-frost.png` | 1024 x 1024 | none | `Two by two grid. Top left: one long faceted ice shard flying to the upper right, a row of small needles hanging behind it. Top right: a fan of nine rows of ice needles spreading upwards from the bottom centre. Bottom left: six ice shards arranged in a hexagonal ring, seen at an angle. Bottom right: a curving ribbon of hexagonal ice plates with a small crouched white wolf sliding along it. Colours: blue white (#F2FAFF), ice blue (#9AD4FF), deep blue (#4A86D8).` [I] | Ice Lance, Rime Fan, Hail Crown, Glissade |
| `icons-fire.png` | 1024 x 1024 | none | `Two by two grid. Top left: three small fire bolts on curving paths that converge towards the right. Top right: a whip of fire drawn as one sweeping crescent with a cracking tip. Bottom left: a fireball falling steeply from the upper left with a long tail and black smoke. Bottom right: a firebird with spread wings, a beak and long tail feathers flying to the right, with an ember orange-brown wolf (#C4551F), clearly readable and not a black silhouette, inside its body. Colours: pale gold (#FFF3C4), orange (#FF9A2E), red (#E2451B).` [I] | Cinder Trio, Flame Lash, Comet, Phoenix Rush |
| `icons-storm.png` | 1024 x 1024 | none | `Two by two grid. Top left: one jagged lightning bolt that forks into three. Top right: two clawed hands clapping together with a ring-shaped shockwave around them. Bottom left: a glowing sphere with three arcs circling it. Bottom right: a jagged bolt arching from the lower left to the lower right, ending in a crouching wolf silhouette made of light. Colours: white, electric yellow (#FFE94A), indigo (#6A5CFF).` [I] | Arc, Thunderclap, Ball Lightning, Boltstep |
| `icons-stone.png` | 1024 x 1024 | none | `Two by two grid. Top left: a rough boulder with a patch of turf on top, tumbling through the air. Top right: a row of five stone spikes erupting from the ground in a line going away. Bottom left: a four-sided tapering stone pillar with one glowing sand-gold rune. Bottom right: a tilted slab of ground throwing a small figure in a high arc. Matt rock colours: warm grey (#8A8076), earth (#5A4A3C), dust (#C2AE8C), with thin sand-gold seams (#E9C57C).` [I] | Boulder, Spine Ridge, Obelisk, Quakestep |
| `icons-void.png` | 1024 x 1024 | none | `Two by two grid. Top left: a small black needle with a thin white ring around it and pale threads streaming back from it. Top right: a black sphere with one bright thin ring, dust and stones spiralling into it. Bottom left: two clawed hands forming a circle, a beam with a black core and a blazing thin edge leaving it to the right. Bottom right: a tall almond-shaped tear in the air with stars inside it and a magenta edge. Colours: black (#0E0816), white, magenta (#D14BE6), deep violet (#3B1E5C).` [I] | Null Dart, Gravity Well, Eclipse, Riftwalk |
| `icons-borran.png` | 1536 x 1024 | `minotaur-body.png`, `minotaur-head.png` | `Three columns by two rows. Row one: a great hammer whose head is glowing molten rock on a black slag haft, mid-swing with a trail of molten drops; the head of the black minotaur from the sheet roaring, a ring of hot air around it; five molten rocks on high arcs trailing black smoke. Row two: the minotaur's lowered horns, which do not match (one tall crescent, one sweeping out level, as on the sheet), with white-hot tips and a wedge of sparks in front; a curved wall of seven tall translucent amber plates edged in molten bronze with a sun disc on the centre plate; a round bronze sun-disc medallion as on the minotaur's belt. Colours: dark crust (#2B2024), red (#E2451B), orange (#FF9A2E), pale gold (#FFF3C4).` [I] | Magma Maul, Kiln Roar, Slag Barrage, Horn Charge, Bulwark, medallion |
| `icons-ysra.png` | 1536 x 1024 | `naga-body.png` | `Three columns by two rows. Row one: a rope of dark green water ending in a curled hook of white foam; a curling green wave with a foam crest rolling to the right; thick jade-green serpent coils as on the sheet wound twice around a dark human figure. Row two: a still dark round pool with pale mist hanging over it; an arc of water with a bright braided blue-white core passing between two hands; a small bronze censer ball on a chain pouring pale mist. Colours: deep river green (#0F4A3E), jade (#2F8F74), foam white (#E4F2E6), bronze (#B08A4A), a little violet (#4A3A6E). No blue ice, nothing frozen.` [I] | Tidehook, Riptide, Constrict, Mirrorpool, Pour, medallion |
| `icons-hernshaw.png` | 1536 x 1024 | `heron-body.png` | `Three columns by two rows. Row one: a fan of nine feathers, black on the left of the fan turning to bone white with gold edges on the right; a stand of pale reeds, the left half in bloom and glowing, the right half grey and bent; a heron's head from the sheet with its beak as one straight spear line pointing at a small ring. Row two: a figure shedding a coat of dark feathers and shining warm gold beneath; the heron from the sheet gliding low with both wings spread wide, pale gold undersides showing; an old coin seen from the front, half pale gold and half black, divided by one S-curve. Colours: bone white (#EDE3CC), lantern gold (#F2C76A), charcoal (#2A2622), ash grey (#7A746C). No green, no skulls, no scythe, no slime.` [I] | Pinions, Reedbed, Stillpoint, Moult, Crossing, coin (also the heron's medallion and the sky body of The Turning) |
| `brush-strokes.png` | 1024 x 1024 | none | `An abstract field of oil-paint brush strokes in greyscale, filling the whole square: long strokes, mostly running from lower left to upper right with some variation, each with visible bristle streaks and a slightly raised edge. Mid-grey overall, strokes between 30 and 80 percent grey. The same density everywhere, no focal point, no empty areas, no objects, no colour, no text.` | R channel of the brush texture. G is this image turned 90° at twice the scale, B its high-pass with a threshold; both made in the build |
| `canvas-grain.png` | 1024 x 1024 | none | `A flat close view of primed artist's canvas with a thin layer of dried paint: fine regular weave, a few low ridges of paint. Neutral mid-grey, very low contrast, even from edge to edge, no colour cast, no objects, no text.` | 6 % multiply overlay |
| `ground-heath.png` | 1024 x 1024 | none | `Dry moor grass as short overlapping strokes in russet ochre (#B08C62, #8E6E50) with darker gaps (#4A3B38) and a few small flecks of purple heather (#9A4A8A).` [T] | Lingmoor |
| `ground-leaflitter.png` | 1024 x 1024 | none | `Fallen birch leaves in yellow (#C9B24A) and rust (#D98A3A) on dark soil (#4A3A30), a few thin pale twigs, small patches of moss (#5E6A3A).` [T] | Silverholt |
| `ground-shore.png` | 1024 x 1024 | none | `Wet dark mud (#3A3230) and grey shingle with small pebbles, a few broken reed stalks (#B8A070), thin glossy streaks of water.` [T] | Vespermere |
| `ground-scree.png` | 1024 x 1024 | none | `Short wind-cropped turf (#7A7048) broken by grey scree and flat slabs of rock (#8A8590, #5E5A66) with spots of grey-green and orange lichen (#A8A070, #C8823A).` [T] | Hark Ridge |
| `ground-ash.png` | 1024 x 1024 | none | `Burnt ground: black char (#1E1A1C) under drifts of pale grey ash (#8A8680), thin cracks, scattered charcoal. No glow, no fire.` [T] | The Sear; glowing cracks are added in the shader |
| `ground-snow.png` | 1024 x 1024 | none | `Wind-packed snow in pale lilac white (#E6E4EE) with blue-violet shadows of low wind ridges (#7A86B8), all running the same diagonal way; a few dark specks of rock.` [T] | Keening Pass |
| `rock-paint.png` | 1024 x 1024 | none | `A flat weathered rock surface: grey stone (#8A8590, #5E5A66) with violet in the cracks (#2F2C3A) and blotches of grey-green lichen (#A8A070), painted in broad angular strokes.` [T] | boulders, cliffs, the Harkstones, abbey and keep walls (tinted) |
| `sky-clouds.png` | 1536 x 1024 | none | `A wide painted dusk sky and nothing else: no ground, no trees, no sun disc, no birds. The left edge faces a low hidden sun: there the sky near the bottom is salmon orange (#EC8C74) and the clouds are lit from below in coral (#D76865). Towards the right edge the sky darkens to deep plum (#4B3B5C) and the clouds lose their warm undersides and turn dusty rose and plum (#A25A6A, #684868). Long torn bands of cloud with ragged brushed edges cross the picture, larger and darker near the top, thinner near the bottom. The bottom edge is the horizon, the top edge is high sky. Keep the cloud shapes at the far left and far right edges simple, because the picture will be mirrored.` [P] | the sky dome: half a panorama from the sun's direction to the opposite one, mirrored to close the circle; tinted per region |
| `sky-moon.png` | 1024 x 1024 | none | `A full moon painted with visible curved brush strokes, centred, filling 80 percent of the frame, on a pure black background: pale jade white (#DDEFE2) with soft violet (#4A3A6E) seas. No stars, no glow outside the disc, no text.` | Spring Tide |
| `vfx-smoke.png` | 1024 x 1024 | none | `Four painted puffs in a two by two grid on a pure black background: a soft billow of steam; a denser rolling smoke puff with curled edges; a ragged burst of dust; a low flat wisp of mist. White to mid-grey only, dabbed brush strokes, each centred in its cell with black all around. No colour, no text.` | steam, smoke, dust, censer mist, fog banks (tinted in the shader) |
| `vfx-flame.png` | 1024 x 1024 | none | `Four painted flames in a two by two grid on a pure black background: a single tall tongue; a tongue curling to the right; a short flame split into two tips; a flame shaped like a long feather. White at the base through yellow to orange at the tips, bold brush strokes, each centred in its cell with black all around. No smoke, no text.` | all fire, the firebird's plumage |
| `vfx-feathers.png` | 1024 x 1024 | `heron-body.png` | `Two by two grid. A long black flight feather with a charcoal sheen and a thin gold edge; the same feather in bone white with a gold sheen towards the tip; a pale straw-coloured reed plume on a short stalk; one small leaf in rust and gold. Each drawn flat, seen from the side.` [K] | Pinions, Moult, Crossing, wards, Last Autumn, Reedbed |
| `foliage.png` | 1024 x 1024 | none | `Two by two grid. A tuft of dry ochre moor grass as a fan of brush strokes, darker at the base; a low cushion of purple heather in bloom; a hanging spray of small gold-green birch leaves; three pale reeds with dark plumes. Side views, painted in a few flat values.` [K] | grass, heather, birch canopy, reed cards |
| `ui-ink-panel.png` | 1536 x 1024 | none | `One wide rectangle of dark indigo ink wash (#1B1526) on a perfectly flat pure magenta background (#FF00FF). The rectangle fills 80 percent of the picture; its middle is flat and even; its four edges are rough and dry-brushed, with a few bristle streaks running off them. Nothing else, no text.` | nine-slice border for HUD panels |

The title screen uses concept shot 01 as its backdrop once that shot is accepted; verdict 1 rejects it for the minotaur's horns. Until then the title screen is a live Roam frame at the start waystone, which is the same view (section 16, target 01). No extra picture.

## 15. What to protect when performance is short

Never given up, on any tier, in this order of importance:

1. Enemy tells, the player's ground markers and ward ground rings.
2. The body treatments of primes, with Soaked and Frozen first.
3. The wolf's coat, eyes and the 0.7 s shift: gesture, colour front and sound.
4. Each element's shape and motion. Counts may fall; shapes may not be swapped for generic sparks.
5. The rhythm of a ritual: the build-up by sigil, the darkening sky, the held breath, the main module of the strike, the flash, the shake, the sound, and a ground mark afterwards.
6. Bands, brush variation and painted fog in the material.
7. 60 frames per second on the desktop, 30 on the phone.

Given up to keep those, first to last:

1. The painterly post filter (radius 3, then 2, then off).
2. The contour pass (the material's silhouette darkening takes over).
3. Shadow map size and range; then blob shadows for everyone but the party.
4. Grass density (to 50 %, then 25 %) and its draw distance.
5. Debris counts, precipitation rates and residue lifetimes (halve, then quarter).
6. Bloom (glow cards take over).
7. Distortion: heat shimmer, lensing, shock refraction (rings and dark discs take over).
8. Mirrored silhouettes in water and in Mirrorpool.
9. The animated cloud layers (one static layer).
10. Secondary motion: skirts, crest, tendrils; tail follow at half the bone rate.
11. Enemy animation beyond 25 m at 15 updates per second.
12. Render scale, down to 0.7.

Budgets for Low: 150 draw calls, 250,000 triangles on screen (the three models need a level of detail at about 25,000 each), 4,000 particles, 12 decals.

## 16. Concept shots and their targets

Ten pictures of the finished game. They are the build's visual targets. Prompts are in `reference/shots/prompts/`; the judgement of the pictures is in `reference/shots/verdict-1.md` (one accepted, seven rejected, two not made). A rejected picture is still a target for everything the entries below list under "must share"; what made it fail is listed under "do not copy".

| File | Shows | Region | Elements | Camera in the game | Interface | Picture |
|---|---|---|---|---|---|---|
| `01-roaming-lingmoor` | roaming with all four; the valley and the threads | Lingmoor | resting Frost coat | Roam | none | on disk, rejected (horns) |
| `02-shift-frost-to-fire` | an attunement shift at 0.50 to 0.55 s, in the middle of a fight | Silverholt | Frost, Fire | Fight, or the wheel's inner end orbited to his front | none | on disk, rejected (camera) |
| `03-fork-on-phone` | Fork at its peak through soaked Ashen, on the phone | Vespermere | Storm, Tide | Fight, phone | phone, tactical | on disk, rejected (two portraits) |
| `04-phoenix-rush` | Phoenix Rush back along a Glissade ribbon, with Thaw and Afterglow | Keening Pass | Fire, Frost | Fight, or the wheel at 9 m orbited to his side | none | on disk, rejected (grey wolf) |
| `05-wards-and-bulwark` | Bulwark's perfect block, three wards, an enemy Hexer | Hark Ridge | Fire (molten), Stone, Life and Death, Frost (enemy) | Fight | none | on disk, rejected (horns) |
| `06-pause-with-orders` | pause, queued orders for all four, an Ashen Ritualist's circle and filling footprint | The Sear | Frost, Fire (enemy), muted | wheel at 20 m (-50°) | desktop, paused | on disk, **accepted** |
| `07-ritual-inscribing` | the circle with three sigils, the party guarding and pouring | Lingmoor, Wether Gate | Fire, Void, Tide, Life | ritual wheel near its inner end, 14 m (-32°) | none in the picture | on disk, rejected (horns) |
| `08-ritual-drawing` | drawing a Field around the camp | Lingmoor, Wether Gate | Fire, Void | Ritual draw | desktop, ritual | on disk, rejected (horns) |
| `09-black-sun` | cataclysm: Black Sun, at the strike | Lingmoor, Wether Gate | Fire, Void | Witness | none | **not on disk**, prompt only |
| `10-spring-tide` | cataclysm: Spring Tide, at the end of the gathering | Silverholt | Tide | Witness | none | **not on disk**, prompt only |

Shots 07, 08 and 09 are one ritual seen in its three stages: Fire Strike, Void Bind and Fire Dwell inscribed (07), Fire Echo added and a Field drawn around the camp at Wether Gate (08), the strike (09).

**How a target is used.** Put the game into the state named, set the camera named, and capture on the High tier at 1920 x 1080 (target 03: 844 x 390 at device pixel ratio 2). The frame passes when all five "must share" points can be ticked by someone who has not read this file, and when the colour patches named are within 24 per channel (2.10). Composition may differ: where a figure stands, which way a cloud runs and how many enemies there are do not matter. Nothing under "do not copy" is a goal, and several of those points are errors that must not reach the game.

**In every picture, and never in the game:** Hernshaw is painted as the finished design of her sheet; the game shows the placeholder of section 10. Borran has two crescent horns; the game's model has the unmatched pair of 10b.4. Brush strokes are heavier and colours more saturated than the sheets; the game's level is set by 2.3 and 2.8, not by the pictures. Figures are larger in the frame than the cameras of 3.3 make them.

### Target 01: roaming Lingmoor

- **State and camera.** Lingmoor, between the start waystone (70, 60) and Wether Gate, walking north-east (bearing 40° to 50°). All four alive, no enemy within 25 m, Varn in Frost. Roam preset, untouched for 2 s. HUD hidden with the screenshot key.
- **Must share.**
  1. The skyline lies 26 to 34 % from the top, and one frame holds the lake as a pale strip, the leaning tower, the Harkstones as orange teeth on the east skyline, the two Teeth with Marrowhold between them, the Sear's smoke column and Silverholt's gold band at the left edge.
  2. Siphon threads are visible as hairlines meeting at Marrowhold's tower.
  3. Varn stands at 34 to 40 % of the width and is the brightest large shape; the companions fill the right half and nobody overlaps his head.
  4. Frost is readable from behind: a breath plume, at least three rime prints behind him, ice-blue veins across back and shoulders.
  5. The lantern's warm pool lies on the ground under Hernshaw, and the party's shadows fall to the right, 1.5 to 2.5 body heights long. One dark foreground shape sits in a lower corner.
- **Do not copy.** The figures' size (39 % of the frame's height; the game gives 32 %). The worn path in the grass. Two threads only (the game draws four until anchors break). The tower leaning to the right by 12° (the game: 8° to the west, which is to the left in this view). The wolf's charms on the back of his belt, his amber eye, the coin on the heron's back, the naga's bare back.
- **Colour check.** Sky at the top `#5A4164`; lit cloud `#D76865`; grass in half-tone `#744C43` to `#865953`, lit strokes `#925E4A`; heather `#A75F6A`; lake `#EE958B`; lantern pool `#F5AA5A`.

### Target 02: the shift, Frost to Fire

- **State and camera.** Silverholt, a fight with Reavers. Varn shifts from Frost to Fire while running; the frame is 0.50 to 0.55 s into the shift. One Reaver's Lunge tell is about half filled and points at him. An Ice Lance cast before the shift still stands in a trunk. Camera: the Fight preset from behind is what the player sees and is the frame that must pass. The picture's composition needs the wheel at its inner end (5 m, -10°, FOV 55°) orbited to his front right.
- **Must share.**
  1. The coat border: Fire coat on chest, head, upper arms and thighs; Frost coat on forearms, hands, shins and feet; a glowing ember edge at least 3 px wide exactly on elbows and knees.
  2. The Fire gesture: one fist opened above the head, the head thrown back, a twisting column of flame from the chest to 2.2 m, the crown of the mane burning while the tips behind are still white.
  3. Footprints: at least two rime prints behind him and one ember print under the leading foot.
  4. An enemy tell on the ground: crimson outline, part filled from the Reaver outwards; the Reaver helmed, fur-collared, with the eight-spoked crimson wheel on his shield.
  5. Silverholt: white trunks as verticals across the whole frame, the low sun between them, falling leaves, and the Ice Lance stuck in a trunk with its star of needles.
- **Do not copy.** The camera: low, in front of him, the wolf nine tenths of the frame tall. The tell drawn as a four-sided carpet (the game: a wedge of 3 m from the attacker). The fire veins drawn as wide cracks of light across the chest (the game: thin emissive veins, `#FF6A1A`). The file name's "0.4 s".
- **Colour check.** Fire coat in shade and light `#75423D`, `#BD846F`; burning mane `#E88141`; frosted limb `#B7979E`; flame column `#E06F42` to `#F9B85E`; tell fill `#97404A`, its edge `#CE504C`; ember print `#E86D2D`.

### Target 03: Fork, on the phone

- **State and camera.** Vespermere's west shore, in the shallows, looking east so that the abbey stands on the far shore. Phone, tactical layout, Varn controlled, in Storm, ward at 3 of 8 cells, Cadence at two steps. Ysra, holding Riptide, has ridden her wave in from the left and soaked five Ashen. Varn has cast Arc; the frame is 0.1 to 0.2 s after it struck the first of them. Phone Fight camera (8.5 m, -20°, FOV 57°).
- **Must share.**
  1. Fork: one bolt from his claws to the first victim and branches from it to every soaked enemy within 6 m, each bolt with a white core, a yellow body and an indigo after-image, all of it mirrored in the water, with thin arcs skating over the surface between the victims.
  2. Soaked reads on every victim: dark, glossy, dripping; at the fork white spray is blown off their shoulders.
  3. The word FORK, once, in parchment small caps above the first victim.
  4. The whole tactical layout of 12.2, each control in its place, with yellow ward cells, two lit Cadence diamonds, a lit ring on the spell in use and a gold ring on Varn's portrait.
  5. Ysra at the left on a wave of dark green water with white foam, with no blue in it; the far shore with the abbey's outline; the sun's reflection as a path of strokes on the lake.
- **Do not copy.** The 16:9 shape. The wolf half the frame tall with his feet under the bars (12.2, feet line). The pale grey Storm coat (the game: thundercloud blue `#3F4A7A`). The portraits of Borran and Hernshaw (a tan bull, a white egret). One mana row. The generic icons on the two small buttons. The sun sitting on the horizon.
- **Colour check.** Bolt body `#FFE94A` with a white core; ward cell `#FBD369`; lit Cadence diamond `#FDF28D`; health `#B43A44`; button disc `#3C2F3C`; mana is the game's `#8FA2FF`, not the picture's `#809FCF`.

### Target 04: Phoenix Rush over his own ice

- **State and camera.** Keening Pass above the snow line, on the path with the chain poles, Marrowhold ahead. Varn slid through a group with Glissade less than 5 s ago, shifted to Fire less than 1.2 s ago (Afterglow is running) and is at 60 % of Phoenix Rush, flying back along his ribbon. Behind him the ribbon has melted to a puddle strip with steam, and a chilled Reaver has given Thaw; ahead a frozen Reaver stands on the part of the ribbon that is still ice. A Bowman is drawing on him. Camera: the Fight preset from behind must pass; the picture's composition is the wheel at 9 m (-16°) orbited 80° to his side.
- **Must share.**
  1. The firebird: wings, a head with a beak ahead of his muzzle, tail feathers behind, in three flame tones; inside it the wolf, readable, in his Fire coat.
  2. Afterglow: his forearms are still rimed and pale against the fire.
  3. The ground tells the story in a line: intact hexagonal ice plates ahead that mirror the fire, then a puddle strip, steam and low flames on a lane 1.5 m wide behind him.
  4. Primes at a glance: ahead a Reaver frozen in a faceted shell with spikes; behind him Ashen burning, with flames from head and shoulders and smoke.
  5. The place: blue-shadowed snow, alpenglow on the Right Tooth, Marrowhold's tower with the threads meeting at a glint, the chain poles, snowfall, and the Bowman's thin crimson aim line.
- **Do not copy.** The charcoal-grey wolf (7.2). The side-on view as the normal camera. Wings of 6 m (the game: 4 m). Reavers thrown through the air (Phoenix Rush passes through and ignites; it does not throw). The threads as a fan of straight rays from above the tower (the game: arcs coming up from the valley). A steam wall as long as the whole lane (the game: wisps along the melted strip and one Thaw cloud of 4 m).
- **Colour check.** Flames `#FBBC70`, `#F99D51`, `#D15148`; ice plates `#898EB6` in light, `#666E9B` in shade; snow in shadow `#9182A9`; sky `#3A3B69`.

### Target 05: wards and Bulwark

- **State and camera.** Inside the ring of the Harkstones, looking east. Borran's Bulwark is in its perfect window (the first 0.18 s) and has just sent two arrows back. Hernshaw's ward is half charged (3 of 6 bands) and she is casting Pinions through the wall. Varn, in Stone, has a full ward (8 slabs) and is in Boulder's tell. Opposite: a Frost Hexer with a full ward, two Bowmen, a Brute. Fight preset.
- **Must share.**
  1. Bulwark: seven tall plates with a stepped top like a crown, the sun disc on the centre plate, white gold and opaque with a molten rim, bulging towards the enemy; two arrows on their way back with gold trails.
  2. Three wards that can be read without a hit landing: the heron's feather shell lit up to a fill line at half her height, the wolf's eight orbiting slabs, the Hexer's hexagonal lattice.
  3. Ground rings: the party's as smooth pale gold lines, the Hexer's crimson and toothed.
  4. The same feathers in two states: white on the party's side of the wall, black beyond it.
  5. The stones: tall, spiral-carved, with orange lichen, sunlit against the darkest sky; skyline 8 to 16 % from the top.
- **Do not copy.** The line from Borran's hoof drawn as a jagged bolt (6.4: straight ember dots on the ground). The gold shimmer across his waist. The returning arrows' paths drawn as curved diagram arrows with heads (the game: a straight gold trail behind each arrow). The pale grey Stone coat (the game: `#8E7E6A` with dark plated forearms). The heron's shell as an opaque basket (the game: bands at 18 %, the fill line bright, nothing above it). A wall 6 m wide (the game: 4.5 m).
- **Colour check.** Plates `#F9D89F`, molten rim `#E19A60`; party ring `#ECBF83`; turf `#664B44` in shade, `#B17D5F` in light; sky at the top `#4B3B5C`.

### Target 06: paused, with orders (the accepted picture)

- **State and camera.** The Sear, in front of Cinder Hall's ribs. Paused in a fight. Varn selected, in Frost. Queued: Varn a move; Borran a Bulwark, then an attack on a Brute; Ysra two spells on the Ritualist; Hernshaw a move, then a Reedbed. A Fire Ritualist with three sigils has drawn a Field around the party; its footprint is about half filled and named SUNFALL. An enemy fire bolt and an arrow hang in the air. Camera: the wheel at 20 m (-50°). Desktop, paused.
- **Must share.**
  1. The world is cool and drained of colour while the HUD, the order markers and every crimson warning keep theirs.
  2. PAUSED at the top centre between two hairlines; the bottom block shows the selected character: the five-petal wheel with Frost lit, the capacitor, four Frost spell icons, a numbered flag on a queued spell.
  3. Four order chains in the four identity colours, each beginning at its own character: dotted paths, a ring with a flag for a move, corner brackets for an attack, an icon disc for a spell, the arc with chevrons for Bulwark, and a numbered disc at every marker.
  4. The same orders in the slots beside the four portraits.
  5. The enemy ritual: a circle with dashed crimson-edged lines and three countable sigils, a dashed crimson footprint with hatching, its name in crimson small caps, and projectiles frozen in flight.
- **Do not copy.** The wheel's glyphs for Storm, Stone and Void (a swirl, a mountain, a wave) and the petal that points straight down (11.4). Two order slots per row (the game: three). The bottom block's size. PAUSED at the very top edge. The reed order hanging off the wolf's flag. The crimson veins on the wolf. The bars' sky blue.
- **Colour check.** Paused ground `#4B4A5A`; panel `#1F202D`; health `#BB4B52`; the crimson name `#C1565C`; paths as measured: Varn `#EAEAED`, Borran `#E88F4B`, Hernshaw `#E4BA66`; Ysra's is the game's `#3FA98A`.

### Target 07: inscribing

- **State and camera.** Lingmoor, 30 m from Wether Gate; the Ashen camp lies between, 18 m and more ahead. Varn is planted, in his Fire coat, with three sigils: Fire Strike, Void Bind, Fire Dwell. Ysra holds Pour on him. Hernshaw stands guard with one wing half open. Borran stands between the circle and the camp and is aiming Bulwark. The camp is awake: Reavers are running in and a Bowman is drawing. Camera: the ritual wheel pulled in to 14 m (-32°), looking at the Gate. The game shows the ritual HUD of 11.9 over this; the picture has none.
- **Must share.**
  1. The circle's anatomy, readable ring by ring: core, five sockets (three filled, two dark), spokes from the filled seats, the binding ring with its ticks, the trench with a wall of light, all in hand-carved lines.
  2. Three sigils, each made the way its element makes it: the Strike wedge pointing down with a needle of light standing on it, the Void Bind as linked rings cut into a dark hole with a magenta rim, the Fire Dwell as a bar and dot of coals with coals over the circle's floor.
  3. The build-up of three sigils: the world a little darker, pebbles and leaves hanging in the air, the party lit from below by the circle.
  4. The poses: Varn on one knee, left claws in the core, right hand drawing; the Pour stream, green with a blue-white braided core, landing on his chest; Borran facing the enemy with the aim arc and its chevrons on the ground.
  5. The threat in the same frame: the gate with two crimson banners, enemies running in, a thin crimson aim line.
- **Do not copy.** The naga's violet tail (the game: jade). Sockets of 0.9 m (the game: 0.7 m). A circle about a third larger than its 6.4 m. The missing arc of light from the Bind seat to its neighbours (8.3: it is there in the game).
- **Colour check.** Ritual lines: core `#FDD98C`, edge `#E57F48`; Void rim `#D14BE6`; Pour `#3FA98A` with a core of `#8FA2FF`; grass in half-tone `#744C43` to `#865953`.

### Target 08: drawing

- **State and camera.** The same ritual a moment later: Fire Echo on the fourth seat, the name BLACK SUN predicted. The player is dragging: the line runs around the camp and its end has just come within 1.5 m of its start, so the loop has snapped shut, the word FIELD has appeared at the line's head and the hatching is fading in. Ritual draw preset, panned towards the camp. Desktop, ritual HUD.
- **Must share.**
  1. The line of light on the ground: white core, Fire-coloured edges, lighting the ground beside it, the claw cursor at its head with FIELD beside it, 45° hatching inside the loop.
  2. The ritual HUD complete: BLACK SUN with an orange and a magenta chip; five seats, four filled, each in its own element's colour; four sigil slots; six form icons with the circle lit and framed; the ink gauge partly spent.
  3. The circle with four sigils and one echo ring outside the trench, and dark ticks on the binding ring in proportion to the line drawn.
  4. The party readable at about an eighth of the frame's height: Varn kneeling, orange; Ysra pouring; Hernshaw with her lantern's pool; Borran facing the camp.
  5. What the loop encloses: tents, a fire, the gate with its banners and every enemy in the camp.
- **Do not copy.** The Strike sigil pointing up in the circle. The Bind slot in magenta beside orange slots (11.9: all four take the current element's colour). The bladed wheel. Health as cells. Green third bars on the portraits. The plain green Pour stream. Bare-headed Reavers. The grey wolf and pale heron in the portraits. The form icons and the gauge inside the bottom panel (the game: in the tab). A loop about 60 m long: four sigils give 40 m of line, so the game's loop is 13 m across or the camp is smaller.
- **Colour check.** Line core `#FDD98C`, edge `#E57F48`; panel `#211822`; chips `#FF9A2E` and `#D14BE6`; ink gauge `#F2C76A` (the picture: `#FBAE2F`); health `#D2495A` (the picture: `#C83437`).

### Target 09: Black Sun (no picture yet)

`09-black-sun.png` does not exist. The target is the prompt `prompts/09-black-sun.md` together with 8.8, number 9; they agree. When a picture is made, add its "do not copy" list and colour check here.

- **State and camera.** The ritual of targets 07 and 08, released: the frame is in the first 0.25 s of the strike, which run at 0.3 times speed. Witness view: 10 m behind Varn, 4.5 m up, FOV 62°, the sky in the upper 55 % of the frame.
- **Must share.**
  1. The sky is deep indigo `#1E1838` and the dusk sun is covered by a black disc with a thin corona.
  2. A black sphere, 8 to 15 m across, with a corona of fire (`#FFF3C4`, `#FF9A2E`, `#E2451B`), hangs 20 m above the camp.
  3. It pours a cone of black flame, dark in its core and bright at its edges, onto the drawn Field, and a ring of flame runs outwards over the ground.
  4. The only light is the corona: the party, the gate and the stones are black shapes with a hard orange rim on the sun's side.
  5. The circle and the party are in the foreground, small against the sky: Varn on one knee in the centre, seen from behind, his free arm coming down (`ritual_strike`), Borran 4 m to the right of the circle.
- **Do not copy, from the prompt.** Its phrase for Borran's horns, "long pale horns sweeping up and outwards", describes a matching pair.

### Target 10: Spring Tide (no picture yet)

`10-spring-tide.png` does not exist. The target is the prompt `prompts/10-spring-tide.md` together with 8.8, number 16; they agree.

- **State and camera.** Silverholt, with the Mother Birch and its anchor far back at the right. Ysra is planted, Tide alone, and has released; the drawn shape is a band about 25 m across among the trunks that begins 8 m beyond her. The frame is the last moment of the gathering, before the tide goes out. Varn stands guard 5 m to the right of her circle. Witness view (10 m behind her, 4.5 m up, FOV 62°), placed so that the moon stands over the footprint.
- **Must share.**
  1. A moon 10° across, pale jade white `#DDEFE2` with violet seas, low over the footprint in a blue-green night sky `#1C2E44`.
  2. Dark water 1.2 m deep fills exactly the drawn shape between the birch trunks, with the moon lying on it in long strokes.
  3. Everything in the footprint floats: four Ashen off their feet, cloth and straps drifting upwards, fallen leaves on the water.
  4. Mist `#B9CFC6` pours from the censer across the water; Ysra's tail lies as a ring around her circle's core.
  5. The white trunks, the Mother Birch with its grey crown and the anchor's spike stand out of the flood, lit from behind by the moon.

### Corrections for the next round of pictures

These are for whoever owns the prompts. The prompts were not changed in this revision.

- Every prompt with Borran, 09 included: the horn wording of `verdict-1.md`.
- 03 and 05: the Storm and Stone coats of 5.2 (`#1F2444`, `#3F4A7A`, `#8E9BD0`; `#4A4038`, `#8E7E6A`, `#C8B694`) in place of the old hex values.
- 02: a camera behind his shoulder, and "0.5 s" in the file's description. 04: the wolf readable in his Fire coat.
- 05: the line from the hoof as straight ember dots on the ground.
- 06, if it is made again: name the five glyphs, three order slots, every chain from its own character.
- 08: Strike pointing down, four sigil slots in one colour, the five-petal wheel, a health bar, periwinkle mana, helmed Reavers, a loop of at most 40 m, the ritual tab of 11.9.
- 01: figures a third of the frame tall, the charms and the coin at the front, the tower leaning to the left.
- 09 and 10: not yet generated.

## 17. Decisions here that touch other documents [D]

For the owners of `DESIGN.md`, `TECH.md` and `ARCHITECTURE.md`. All are reversible.

- Names (section 1). `DESIGN.md` still says "the wolf", "the heron" and so on; rules text can keep that.
- One fixed dusk; no day and night cycle. The sun never moves, which is what allows baked terrain shadows.
- Anchors stand in Silverholt, Vesper Abbey, the Harkstones and the Sear. Siphon threads and the drained look within 60 m are visual only.
- Camera: a witness view during ritual release, so that the sky is in frame; a landmark pull while roaming.
- Rituals: stroke budget 10 m per sigil, reach 40 m; gathering 1.2 s plus 0.325 s per further sigil; cataclysm sizes minus 12 % per missing sigil.
- Residue that blocks movement or sight for a time: the range of Mountain's Wake (45 s), the jaw of Glacier's Teeth (30 s), the Lodestone monolith (20 s), the lake of Spring Tide (60 s). If the rules do not want blocking terrain, they stay as visuals that sink at once.
- Enemy casters use only the wolf's five elements. Ritualists plant in 2.0 s, inscribe in 0.9 s per sigil, and their footprint fills for 3.0 s; their cataclysms are 60 % size.
- Reaction names show every time, large the first time in a session. No damage numbers.
- Cadence tiers have a fixed colour order from the nape up.
- Phone: attunement by flick with "previous" on a plain tap; a Pillar needs a press of 0.25 s; a two-finger tap pauses; ward hold is on the right thumb.
- Art bake steps needed before the build: vein and iris mask into the B channel of the werewolf's skin mask; vertex attributes `_chest`, `_manet` and rest height for the mane tiers; a level of detail of about 25,000 triangles per model for the phone.
- The heron placeholder is 2.50 m tall with a 3.6 m span and has the sockets `Cast_L`, `Cast_R`, `Cast_Chest`, `Beak_Tip`, `Lantern`, `Coin`.
- Basic attacks: the wolf's claw swipe throws a small shard of his current element; the heron's is her neck strike.

Added in the revision against the concept shots (2026-12-31):

- Cameras (3.3): Fight is 10 m at -20° (was 11 m at -30°, which shows no sky). Ritual draw is 20 m at -38° around a point 2.5 m ahead of the caster (was 24 m at -66° around a point 6 m ahead). The wheel is one curve through both tactical presets; the ritual has its own wheel from 12 to 34 m.
- Dynamic shadows are cast from the sun's bearing at an elevation of 22°, not 7°: shadows 2.5 body heights long.
- Palette: the sky, cloud, far-fog and Lingmoor grass colours follow the style probe and the shots (2.10, 3.1). Mana stays periwinkle against the pictures.
- The wolf's Storm and Stone coats have new colours, and 5.2 has a test that any two coats must pass.
- The wolf's veins are never crimson in the game; the portrait prompt asks for grey veins and eyes.
- Vesper Abbey's tower leans 8°, not 4°.
- Wards in a fight are drawn stronger (shell 18 %, fill line 60 %) than out of one.
- Signal colours per element (section 4) are the one source for petals, pips, rings, cells and chips.
- Ranges and reaches marked [D] in 7.10 and 7.11 are visual defaults: the data file should set them, and then it wins.
- Ritual seats are 0.7 m in the world. The stroke-reading thresholds of 8.5 are a first setting.
- The heron's coin floats as a copy at her `Coin` socket; at the start Life shows (7.12).
- Desktop order slots are 44 px; order markers carry numbered discs; the ritual HUD's four items sit in a tab at x 876 to 1416, y 792 to 908, and the prompt line moves to y 776 while planted.
- Reavers wear a round iron helm with a slit visor; no Ashen is bare-headed.
- The title screen is a live Roam frame until shot 01 is accepted.
- For `WORKING.md`: `09-black-sun.png` and `10-spring-tide.png` do not exist; the prompts need the corrections listed at the end of section 16.
