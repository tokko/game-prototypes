# Demon Siege visual specification

Procedural build specification for the first-night renderer rewrite (`src/render/world.js`, `src/render/actors.js`), authored from the twelve reference PNGs on 2026-11-28. It replaces the earlier specification. [Architecture](architecture.md) is the frozen contract for layout, camera, Snapshot/Event schema and module interfaces; nothing here changes it. Everything at runtime is procedural Three.js: geometry, materials, shader patches, canvas-generated textures and particles. No image files are loaded and the reference PNGs never ship.

Governing references: [04 ice-wall funnel](../reference/04-ice-wall-funnel.png) is the primary gameplay frame (night palette, cliffs, ice, road, knight scale). [05 sunfall portal](../reference/05-sunfall-portal.png) governs the portal, dusk and block-jointed rock. [07 dawn](../reference/07-soul-harvest-at-dawn.png) governs dawn light, burning demons and souls. [09 knight](../reference/09-arcane-knight.png) and [11 beast](../reference/11-horde-beast.png) are the character canon. [06](../reference/06-chain-lightning.png) and [08](../reference/08-mana-grid.png) supply stacked rock blocks, melting ice and night beasts; [01](../reference/01-daylight-gathering.png), [02](../reference/02-golem-wagon.png) and [03](../reference/03-element-radial.png) supply daylight and dusk colour. The captures in `../reference/slice-01/` show the rejected renderer and are used only as anti-patterns (section 11).

## 0. Constraints and simulation facts that shape the visuals

- The import map exposes core `three` only (0.187). No addons: no EffectComposer, OutlinePass or BufferGeometryUtils. Write the small weld/merge helpers locally. World and actors share no module, so each keeps its own copy of the toon helper described in section 1.
- `main.js` (composition, not rewritten) sets ACES filmic tone mapping at exposure 1.12, sRGB output, `PCFShadowMap` and a pixel ratio cap of 1.5. ACES greys and darkens this palette, so **every material in both modules sets `toneMapped = false`** and every colour canvas texture uses `SRGBColorSpace`. All hex values in this document are sRGB.
- All shapes and placements come from a seeded PRNG derived from `layout.seed`. Cosmetic particles may use a local PRNG. Merge static geometry per mass and instance repeated pieces (tufts, stones, logs, pine tiers); keep the frame near 300 draw calls.
- `main.js` calls `handleEvents` before `update` in the same frame, so a removed entity's mesh still exists when its removal event arrives. Use it for the exact transform, then hand the mesh to a finite effect.

Facts verified in `src/sim/index.js` (tuning may change; read the snapshot where possible):

| Fact | Visual consequence |
| --- | --- |
| Dusk lasts 4 s, night 55 s; dawn `phaseProgress` runs 0 to 1 over 42 s and equals wall `melt` for walls built before dawn | Dusk is a short opening state. Daylight settles and ice melts across the same 42 s |
| Player actions: sword 0.40 s, cast 0.35 s, hurt 0.30 s. Sword damage lands at `actionT = 0`. She can move during all three | Front-load the swing. Layer upper-body action over leg locomotion |
| Player 4.5 units/s, beast 1.45 units/s (0.35x while hurt) | Knight sprints; beasts lope. Drive both leg cycles by distance travelled |
| When the player dies the simulation stops stepping: `time` and every `actionT` freeze, and `portal.active` becomes false | Death collapse, portal swirl and ambient loops need a local clock accumulated from `dt`. Keep the portal burning when `outcome === 'dead'` |
| Demon `actionT` resets on every action change and on every strike. Each strike (player every 1.2 s, wall every 1.4 s) emits `bite` with `entityId` = that demon, followed by `hit` or `wallHit` | Attack is a crouch loop; the strike is keyed to `actionT` from 0 after each reset and to that beast's own `bite` event |
| Killed demons stay in `snapshot.demons` as `action: 'dead'` with `actionT` frozen at 0 until dawn, then every one receives `demonBurned` | Corpses persist as dark husks and burn at dawn, as in reference 07 |
| Bolts fly in the simulation: snapshot `x,z` advance every tick from just ahead of the knight, homing on the target beast or flying straight to range. Every bolt ends with one `boltImpact` (`entityId` = bolt, `value` = damage dealt, 0 on a miss) at the impact point, plus `hit` on the beast when it connects. Cliffs, ice and obstacle trees stop bolts | Render the bolt at its snapshot position, interpolated between ticks; never simulate travel locally. `boltImpact` drives the burst |
| Each spawn emits `cast` with `entityId: 'portal'`. `spawnProgress` holds at 1 while three beasts live and wraps on spawn | Actors ignore that cast. World detects the wrap for the spawn pulse |
| Wall segments are at most 0.8 long, 0.8 wide, 2.4 high, 8 hp; one `wallBuilt` per segment. A broken segment stays in `snapshot.walls` with `melt = 1` until dawn | Per-segment crystal clusters. Treat `melt >= 1` as gone: hide the mesh at once and let `wallBroken` supply the effect |
| `layout.scenery` holds a sparse set of `pine` and `rock` obstacles inside the bounds, each with `radius` (collision), `height` (pine canopy top), `resource` (`wood`/`stone`) and `amount`. They block movement, routing, wall placement and bolts. The sim keeps pine canopies off the road in projection. No lantern or banner entries | Each pine renders as a real conifer at exactly `height`, trunk footprint matching `radius`; each rock as a solid boulder matching `radius`. World still places rear trees, lanterns and banners itself |

## 1. Overall look

The references read as painted cel animation: saturated local colour, three flat value bands with hard edges, dark ink contours around every form, a thin cool or warm rim on lit silhouettes, and night shown as blue-violet daylight rather than darkness. Emissive accents (ice, portal, souls, lanterns) are the only pure brights. Detail lives in silhouette and plane breaks, not in gradients.

- **Shading:** `MeshToonMaterial` everywhere except emissive/unlit effects. Gradient map: 32-texel `RedFormat` `DataTexture`, linear filtered, no mipmaps, three steps on `N·L`: below 0 gives 0 (shadow), 0 to 0.38 gives 0.5 (mid), above 0.38 gives 1.0 (light). That is texels 0 to 15 at 0, 16 to 21 at 128 and 22 to 31 at 255. Rock, ice, plates and pines are flat shaded (non-indexed with face normals). Bodies, limbs and hair use smooth normals so band edges curve around forms.
- **Shadow hue** comes from the hemisphere light, never from black. Cast shadows are on for cliffs, trees, portal, ice and actors. Ground and cliffs receive. Actors cast only (no self-shadow acne).
- **Ink outlines:** inverted hull per part. Build the hull from a position-welded copy with averaged normals, push vertices out along those normals at build time, render `BackSide` with an unlit `MeshBasicMaterial`. Width in world units (the camera is orthographic, so world width is screen width): actors 0.022 (about 2.3 px at 900p), pines and props 0.03, cliff blocks 0.025. Ink is `#1a1016` for actors and `#12131f` for scenery. Ice uses a bright hull instead (section 6). Effects, ground and far silhouettes have no outline.
- **Rim light:** patch the toon fragment shader with `onBeforeCompile`, adding before the final output chunk a hard band `rim = step(0.55, 1 - N.z) * step(0.15, dot(N, rimDir))` in view space (orthographic view vector is `(0,0,1)`), then `outgoingLight += rimColor * rim`. Apply at full strength to actors and the portal frame, half strength to cliff blocks and pine tips. `rimDir` and colour per phase are in section 3.
- **Readability lift (actors only):** set `emissive` equal to the base colour with `emissiveIntensity` 0.25 on the knight and 0.12 on beasts at night, 0.12 and 0.06 at dusk, 0 at dawn and day. The references paint both noticeably brighter than moonlight allows.
- **Painted surface:** the ground carries a painted canvas texture (section 4). Rock may carry a faint tiling brush-hatch canvas (256 px, light and dark strokes at 8 percent) through `map`. No normal maps, no PBR, no bloom or other post-processing.
- **Effects:** unlit, mostly additive, short-lived, built from a pooled `THREE.Points` (soft round sprite, per-particle size and colour) plus a few pooled meshes (rings, ribbons, glow quads, four-point stars) in each module. Canvas textures needed: radial glow, ring, four-point star, diamond rune glyph.

## 2. Camera, projection and size targets

The camera is the contract's: orthographic, direction `(1, sqrt 2, 1)` normalised, target `(0, 1.13, 0)`, 8.5-unit vertical span at 16:9. Useful projection (screen units from frame centre; multiply by `viewportHeight / 8.5` for pixels, 105.9 px per unit at 1600 by 900):

`sx = (x - z) / 1.4142`, `sy = 0.7071 * y - (x + z) / 2 - 0.80`

World height and ground depth are foreshortened to 74.9 px per unit; widths across the screen stay at 105.9 px per unit. Because height shrinks and width does not, build characters at the slender end of every width range.

| Element | World size | Projected at 1600 by 900 |
| --- | --- | --- |
| Knight | 2.4 tall, 0.42 shoulder span | 180 px tall (accept 170 to 200), about 45 px wide; spawn feet near px (336, 566) |
| Sword | 1.15 blade, 1.5 overall | Up to 125 px when across the screen |
| Beast | 1.9 nose to rump plus 0.7 tail, 1.05 at the withers | 140 to 200 px long by orientation, about 80 px tall |
| Portal | 3.6 wide, 4.4 tall | About 330 px tall, 330 px along its base; base centre near px (1197, 402), crown near (1197, 73) |
| Ice wall | 2.4 tall peaks, 0.8 thick | 180 px peaks, the knight's height |
| Rear-left cliff | 3.6 high | 270 px face; crest corner near px (673, 122) |
| Right shoulder / near-right low cliff | 2.8 / 1.0 high | 210 px / 75 px |
| Soul | 0.42 tall body, 0.9 halo | 30 px body, 95 px halo |
| Rear pines | 3.6 to 5.6 tall | 270 to 420 px |

Composition: knight lower-left, road running to the portal in the upper-right third, the rear-left cliff filling the top-left, the right shoulder at mid-right, near-edge dressing in the bottom-left triangle, a sliver of sky and ridge line only in the top-right corner (about the right 30 percent of the width by the top 12 percent of the height). The visible ground diamond spans roughly X and Z from -10.5 to 9, so exterior terrain must cover it.

**Occlusion sweep test (mandatory for every object taller than 0.3).** A point at `(x, y, z)` covers the ground point `G = (x - 0.7071 y, z - 0.7071 y)`. Sample each object's tip and silhouette rim (for trees, eight rim points per tier) and reject or shrink the placement if any `G`, with 0.3 margin, is walkable (inside bounds and outside every cliff rectangle). Consequences: tall things are free behind the rear bounds and on the far side of the rear-left mass; outside the near bounds an object of height `h` and radius `r` must sit at least `0.7071 h + r + 0.3` beyond the bound; nothing may rise above layout height on `right-shoulder` or `front-right-low`, because the shoulder crest already passes about 55 px below the portal's right foot.

## 3. Lighting and atmosphere per phase

Rig owned by world: one `HemisphereLight`; two shadow-casting `DirectionalLight`s, `sun` and `moon`, crossfaded (never swing a light across the sky; reposition `sun` while its intensity is 0); at most four non-shadow `PointLight`s (portal, three lanterns); `scene.fog = new Fog(...)`; a backdrop. Shadow cameras: orthographic half-extent 11, near 1, far 40, 2048 map, bias -0.0006, normalBias 0.03, light placed 20 units from the target along its direction. Disable `castShadow` on a directional light whose intensity is below 0.02.

Intensities are Three `intensity` values for r187, where the Lambert term divides by pi: a white surface facing a directional light of intensity 3.14 returns 1.0. If the scene comes out about three times too dark or bright, that convention is the cause. Directions point from the scene toward the light.

| | Dusk (0 to 4 s) | Night | Dawn (first light) | Day (survived) |
| --- | --- | --- | --- | --- |
| Key | `sun` `#ff9d6a` 1.9 | `moon` `#c6c6ff` 1.45 | `sun` `#ffd27a` 3.1 | `sun` `#fff0cf` 2.8 |
| Key direction | (0.75, 0.55, -0.37): low, from screen right | (0.46, 0.79, -0.41): high, from screen right | (-0.59, 0.56, 0.59): low, from screen left | (-0.41, 0.82, 0.41) |
| Shadows fall | Screen left, long | Screen left, short | Screen right, long | Screen right, short |
| Hemisphere sky / ground | `#c9a6ff` / `#a58a8a` 1.25 | `#c4b9ff` / `#ab99a4` 0.85 | `#cfe0ff` / `#8a9a7a` 1.4 | `#d6e6ff` / `#9aa58a` 1.55 |
| Rim colour, view-space direction | `#ffb07a`, (0.6, 0.7, 0.2) | `#9fc4ff`, (0.6, 0.7, 0.2) | `#ffe1a0`, (-0.6, 0.7, 0.2) | `#fff3d6` at half, (-0.6, 0.7, 0.2) |
| Fog colour (near 22, far 46; camera 18 from target) | `#7a5aa0` | `#2e3391` | `#f3c690` | `#c4d8ea` |
| Sky top / mid / horizon | `#3e3159` / `#844b9b` / `#d98ad0`, orange band `#f2925e` at the ridge | `#2f2f9a` / `#4644c1` / `#c074e6`, pink band `#e782e0` at the ridge | `#f4b9a3` / `#fcd38a` / `#fdf09e` | `#7fb6e6` / `#a9cfee` / `#dcecf6` |
| Sky body | None (glow band only) | Crescent `#fbecce`, halo `#bd7dd0`, near px (1480, 45); two dark cloud streaks `#151c45` | None: the crescent fades during the blend; the sun is off-frame to the left | None |
| Lanterns (point `#ffb055`, distance 5) | 5 | 6.5 | Fade to 0 over 6 s | 0 |
| Portal point light `#ff6a3c`, distance 9 | 3 (dormant) | 16, plus pulses | Fade to 0 over 1.5 s | 0 |

The rig makes the two lane-facing faces of the rear-left mass trade roles: at dusk and night the long `x = -2.2` face is lit and the `z = -0.5` face is in shadow; at dawn they swap and the mass throws a diagonal shadow across the rear-left of the lane, the hard light edge of reference 07.

On-screen checks for an unshadowed, upward-facing surface (colour-pick a screenshot; the albedos are in section 10):

| Surface | Dusk lit / shadowed | Night lit / shadowed | Dawn lit / shadowed | Day lit |
| --- | --- | --- | --- | --- |
| Grass | `#66583f` / `#363a39` | `#485c4d` / `#2b352e` | `#7c8d48` / `#3b553c` | `#7a995c` |
| Road | `#ba6359` / `#674151` | `#86686c` / `#533d43` | `#df9e65` / `#706055` | `#dcac80` |
| Cliff top | `#6e538c` | `#4e57a9` | `#86859e` | `#8491c6` |
| Cliff +X face / +Z face | `#644b70` / `#312e61` | `#464f97` / `#272a54` | `#314064` / `#787781` | `#38466b` / `#7683ac` |
| Pine, upward frond | `#35434d` | `#24475e` | `#416d58` | `#407770` |

These land on reference samples: 04 night grass `#3a4340` to `#51514f`, road `#89656b`, cliff `#4752ae` / `#373d62` / `#272a41`, pine `#23465b`; 05 dusk shade `#3a3c41` and `#634e5c`; 03 dusk light `#c7835b`; 07 dawn `#415a3f` shade and `#dba25e` sunlit road. At night the knight's lit skin should read near `#b98278`, her robe `#76203f` and beast hide `#913239`.

**Timing.** Derive blends from the snapshot plus local `dt` timers so a restart is correct without events. Dusk holds through `phase === 'dusk'`. Night blend is `smoothstep` over the 3 s after the phase turns `night`. Dawn blend runs night to dawn over 4 s (ease-out) from the moment the phase turns `dawn`, then dawn to day follows `smoothstep(0.1, 0.7, phaseProgress)`. Lighting freezes with the simulation on death; ambient motion does not. Actors cannot read world's lights, so they apply the same phase timings to their own rim and lift values.

**Backdrop.** With a 45-degree orthographic camera there is no horizon, so fake one. Render no ground behind `z = -7.2` (the back of the rear rock wall, section 4), and place camera-facing layers at `target - d * v` (`v` is the unit vector toward the camera), each spanning the frame, unlit with fog off, and showing only where no terrain is drawn: a sky quad at `d = 40` (three-stop vertical gradient shader mapped over `sy` 2.7 to 4.25, `depthWrite` off, lowest render order), the sky body at 39, a far ridge silhouette at 38 with its crest between `sy` 3.1 and 3.7, and a near forested ridge at 36 with its crest between `sy` 2.7 and 3.3 (jagged `ShapeGeometry` profiles rising toward the left). Far ridge colour is the midpoint of horizon and fog; near ridge is fog at 0.8 value (night check: `#4243c5` and `#293193`). `scene.background` is the fog colour as a fallback.

**Dawn shafts.** At the `dawn` event three additive ground bands (1.2 to 2.2 wide, soft-edged, `#f7be2d` peaking at alpha 0.35) slide in along the sun's ground direction (toward +X, -Z) over 2.5 s with about 60 drifting gold motes, then fade by 12 s as full daylight settles. Light may be added over actors, never opacity.

## 4. Landscape

### Cliffs

Shape language (04, 05, 06): block-jointed slate. Vertical prisms with flat, slightly tilted tops at stepped heights, hard chamfered edges, dark joints between blocks, horizontal strata joints, a few diagonal fractures, small fallen blocks at the foot, moss on tops and ledges. Faces are large flat planes. There are no random triangle spikes, no noise displacement and no rounded boulders.

Build two connected masses from the layout rectangles (A: `rear-left-main` + `rear-left-step`; B: `right-shoulder` + `front-right-low`), each as one merged geometry plus one merged hull:

1. Lay one lattice over the whole mass with lines about 0.9 apart, snapped so every rectangle edge lies on a line. Jitter interior vertices up to 0.18 in XZ. Vertices on the footprint boundary move at most 0.08 inward or 0.12 outward, inside the contract's 0.2 tolerance. A shared lattice makes the joins seamless.
2. Each cell is a column with height `rect.height * f`. Interior cells use `f` 0.92 to 1.0. Cells on a lane-facing edge use 0.62 to 0.85, never equal for neighbours, with at least one full-height column per face. Where a tall rectangle meets a lower one, its boundary cells step down so the join reads as a staircase. No column exceeds its layout height.
3. Each column is a stack of one to three blocks with joints at 35 to 65 percent and 70 to 85 percent of its height. A block is the cell quad inset 0.02 to 0.05 (the joint), rotated up to 3 degrees, upper blocks inset 0.03 to 0.08 more than lower ones. The top block gets a 0.07 chamfer and up to 5 degrees of tilt; the chamfer catches the light band and draws the bright top edge seen in every reference.
4. Split a quarter of lane-facing columns diagonally into two wedges with a 0.04 gap. Give 15 percent a ledge block at mid-height protruding 0.1.
5. Put one unlit box of ink `#151522` inside each rectangle (inset 0.1, a little lower than its shortest column) so every joint reads as a dark line.
6. Talus: one or two tilted blocks 0.2 to 0.45 across per unit of lane-facing foot, within 0.2 of the footprint, then flat pebbles under 0.1 high further out.
7. Vertex colour: base `#6f7fb8`, value jitter 7 percent, 30 percent of blocks shifted to violet `#7a78b8`; top faces `#7887c2`; lowest 0.4 of side faces at 0.8; inset joint faces at 0.6.
8. Moss on 35 percent of tops and all ledges: irregular five to seven sided patches of `#7a8a45` lifted 0.01, with drip triangles 0.1 to 0.25 long over the edge.
9. Ward runes: three unlit additive decals of a diamond rune glyph (0.35 by 0.6, `#61c9f1`, slow 20 percent pulse), two on mass A's lane faces at about 1.6 high and one on mass B.

Render-only masses in the same language remove the floating-board look and pass the sweep test by position: mass A continues behind `x < -5` and `z < -4.5` to about -8, rising to 4.4; a rear wall stands at `z` from -7.2 to -4.65 across `x` from -2.2 to 7, 3.4 to 4.0 high behind the portal (its front crest projects level with the portal crown, so the arch reads as set into rock) and stepping down to 3.0 then 2.0 for `x > 2.8` so forest, ridges and sky show in the top-right; mass B continues beyond `x > 5` no higher than its neighbour.

### Ground and road

Two meshes at `y = 0` with `MeshToonMaterial` and a painted canvas `map`: an inner square covering X and Z from -5.5 to 5.5 (2048 px, edges fading to transparent) laid 0.01 above an outer sheet covering X from -11 to 9.5 and Z from -7.2 to 9.5 (1024 px). Paint both canvases with one routine working in world coordinates, in this order, from the seeded PRNG:

1. Grass fill `#6f8f5a`, then about 40 soft blotches 0.8 to 2.5 across in `#5c7c4f`, `#86a05e` and teal `#5a8068` at 35 percent.
2. Road: a smoothed curve through `layout.path`, extended toward (-4.5, 5.5) at the camp end and into the portal mouth, width wandering between 1.5 and 2.1. Fill `#c9a07d`, a lighter worn track `#d4ae8c` 0.8 wide down the middle, a darker edge band `#a8846e`. Break the edge with about 300 grass-coloured bites and 200 dirt splats, and add six to eight bare-soil patches beside it. The edge must never be a clean ribbon.
3. Dry-mud cracks: about 120 short polylines `#7a5a55`, mostly on the road, forming loose plates as in 04.
4. Painted pebbles and flat stone chips in rock colour with a dark underside stroke.
5. About 6000 short grass strokes in darker and lighter green, drawn along the texture diagonal that runs up the screen, denser at road edges and cliff feet.
6. Blue flower specks in groups, and a few ochre dry tufts `#a39a55`.
7. Contact darkening: multiply `#3a3f55` at 35 percent in a 0.5 band around every cliff footprint and under the portal; a warm scorch `#5a3030` at 50 percent, 1.6 in radius, at the portal mouth.

Three scales of variation must survive at the gameplay camera: blotches, road and cracks, strokes and specks. The central lane stays quiet enough to read feet, souls and the wall preview.

### Scatter

- Grass tufts: one `InstancedMesh` of a five-blade fan (blades 0.03 wide, bent outward), about 900 instances, colours from the grass set with lighter tips. Height at most 0.12 within 0.55 of the road centre line, up to 0.3 near cliffs and outside bounds. None on the road core.
- Flowers: lupin spikes of three to five stacked dots, 0.12 to 0.2 tall, `#2663dd` and `#1e45ad` with `#6f9cff` tips, about 14 clusters of five to nine along cliff feet and grass, with emissive lift 0.3 so they stay blue at night; a few white `#e8e8f0` daisies.
- Stones: squashed, jittered, flat-shaded icosahedra 0.15 to 0.45 across and at most 0.14 high in the lane, lighter tops, rock colours, about 60, plus 150 pebbles. Larger boulders only as talus or outside bounds.
- `layout.scenery` are obstacles and future resources, so they must read as solid and gatherable. `pine`: a full conifer built as below at H = `height`, visible trunk radius about `radius * 0.6` with a root flare and a ring of needles/fallen cones at its foot so the collision footprint is legible. `rock`: a faceted boulder 0.6 to 1.0 tall whose ground footprint matches `radius`, with a lit chamfered top and a contact shadow. Use `scale` and `yaw` for variety. No grass tufts inside an obstacle's `radius`.

### Conifers and rear forest

Reference pines are stacked tiers of drooping, serrated fronds with dark gaps between tiers, a narrow spire and a visible red-brown trunk. A stack of smooth cones is wrong.

- Trunk: six-sided taper, radius 0.03 H at the top of the visible part to 0.045 H at the base, visible for the lowest 0.2 H, `#5a3a36`.
- Crown: six to eight tiers from 0.22 H to 0.93 H. Tier radius `0.24 H * (1 - t)^0.85`. Each tier is a pleated skirt: an inner ring at 0.12 of the tier radius, raised 0.42 radius, fanned to an outer zigzag of 9 to 13 fronds whose tips sit at full radius and droop 0.10 radius below the tier line, with notches at 0.58 radius raised 0.06. Jitter tips 12 percent in radius and 10 degrees in angle, rotate each tier randomly, tilt up to 6 degrees, and increase droop on lower tiers. A dark inner cone (0.55 radius, `#244a4e`) blocks see-through. Finish with a spire 0.05 H wide and 0.12 H tall.
- Colour by vertex: tips `#4f8473`, body `#3a6f6d`, inner `#244a4e`; 15 percent of trees shifted warmer to `#4f7a55`. One hull outline per tree.
- Placement, all through the sweep test: H 2.4 to 3.8 on the tops of mass A at least 1.0 in from its lane-facing edges; H 3.6 to 5.6 on the rear wall top, on mass A's exterior extension and on open ground left of `x < -5.7` for `z < 2.5`; small pines under the sweep limit beyond `x > 5.6`. No decorative trees on mass B or on walkable ground; the only trees inside the bounds are the `layout.scenery` obstacle pines, whose placement the sim has already cleared against the road.
- Depth: full pines nearest, then 20 to 30 simplified four-tier pines without outlines tinted 40 percent toward fog, then the ridge silhouettes, the nearer one carrying a sawtooth treeline.

### Near-edge dressing, lanterns and banners

The bottom-left triangle beyond `z > 4.5` reads as the defended end without usable-looking buildings. Every piece obeys the height rule from section 2.

- Palisade: sharpened logs 0.8 to 1.0 tall, radius 0.09, cone tips, alternating heights, wood `#8a5a44`, a thicker post with a gold pyramid cap `#c79a4a` about every 1.6. Run it roughly through (-6.5, 3.8), (-5.6, 5.0), (-4.5, 5.75), (-1.5, 5.8), (1.5, 5.75), leaving a 1.6 gap where the road exits. Add a few crates and barrels 0.35 to 0.5 high at `z >= 5.5`, low rocks and grass.
- Lanterns at (-5.5, 2.9), (-3.6, 6.1) and (0.6, 6.1): a 1.5 post with a bracket arm and a hanging hexagonal cage 0.22 by 0.3, frame `#4c261a`, glass `#f49e3e` unlit, core `#fdf19e`, a small additive halo, an additive ground pool 1.6 in radius (`#e98a35` at 35 percent) and one point light each. The first stands beside the spawn so its pool warms the start of the road.
- Banners at (-5.7, 3.9) and (-2.0, 6.5): a 2.0 to 2.2 pole with a gold spike finial and crossbar, cloth 0.4 by 0.95 with a pointed lower edge, field `#2f5390` (night reads as `#1c347d`), gold border, unlit cyan diamond glyph `#5bc4d3`, slow two-degree sway.

## 5. Portal (world)

Reference 05: a jagged arch of charred, twisted, thorned limbs, rim-lit orange on its inner edges, holding a spiral vortex and spilling warm light down the road. It is not a doorway of slabs.

- Placement: frame plane 0.5 behind the layout position (`portal.z - 0.5`), facing `portal.yaw` (+Z), 3.6 wide by 4.4 tall, opening 2.3 wide by 3.0 tall so every spawn point lies inside or in front of the mouth. It stands against the render-only rear wall. The point light sits in the mouth at 1.4 high.
- Frame: two pillars as chains of six tapered, twisted, five-sided flat-shaded segments (radius 0.34 down to 0.18) along leaning paths, left through (-1.55, 0), (-1.45, 1.0), (-1.30, 2.0), (-1.0, 2.9), (-0.5, 3.6), (0, 3.9) in portal-local x and y, the right mirrored with jitter and peaking higher at (0.25, 4.1). Add 10 to 14 four-sided thorns 0.35 to 0.9 long pointing outward and upward, four to six short fangs pointing into the opening, and three roots per pillar sprawling 0.5 to 0.8 across the ground. Colour `#3a2433`, hull outline, full rim light. Hair-thin ember cracks `#8c3844` on inner faces.
- Dormant (dusk): the opening is dark except for a jagged vertical fissure of light 0.15 wide by 2.4 tall (`#f96a54` core, `#ab3841` edge) that flickers, with a few rising embers and the point light at 3.
- Sunfall: over 1.2 s the fissure tears open into the full vortex with a brightness overshoot, an orange ground ring expanding to radius 4 over 0.8 s, about 30 embers thrown forward, and the point light ramping to 16.
- Active: an elliptical disc with a shader spiral, `s = sin(3.0 * angle + 9.0 * log(r + 0.08) - 2.2 * t)`, banded into `#ab3841`, `#ed5148` and `#fc8a65`, core `#ffd9a8`, falling to `#4e1d29` at the rim, slight radial wobble; an additive outer glow quad; 12 to 20 embers drifting up and forward; an additive ground spill `#db725f` reaching 3 units down the road.
- Spawn pulse from `spawnProgress` p: glow `0.75 + 0.25 p`, spin and ember rate rising with p, core whitening above 0.8. When p drops by more than 0.5 between frames: disc brightness 1.8x decaying over 0.5 s, an elliptical ring scaling 1 to 1.5 and fading in 0.45 s, 14 embers forward, point light 1.6x. Hold the charged look while p stays at 1.
- Dawn: the vortex implodes to the fissure and out over 1.0 s, the cracks cool to grey, and the frame remains as a sunlit dead arch. On player death keep the active state.

## 6. Ice walls and wall preview (world)

References 04 and 08: a continuous barrier of overlapping quartz-like prisms with chiselled, off-centre points, a jagged skyline, bright ridges, deeper blue bodies and a frost apron. Not a slab, not a row of thin cones, not fence posts.

- Per segment: five or six crystals seeded from the quantised segment position (so preview and built wall match). Each is an irregular five or six sided prism, 0.35 to 0.6 across, stretched 1.2x along the wall, body 72 to 85 percent of its height, then a tip whose apex is offset up to 0.35 of the radius from a slanted shoulder ring. Primary spires at full `segment.height` every second or third crystal, fillers at 55 to 75 percent, lean up to 6 degrees, neighbours overlapping 25 to 40 percent so no ground shows through the line.
- Shading: self-lit, identical in every phase. `MeshBasicMaterial` with vertex colours baked from the world-space facet normal after the segment yaw is applied: upward and tip facets `#a1e7fa` to `#c8f3f8`, facets facing +Z `#61c9f1`, facing +X `#3ea6d6` to `#3084b5`, back facets `#2d6191`, the lowest fifth darkened toward `#2d6191`. Opacity 0.85 with `depthWrite` on. Ridge lines from `EdgesGeometry` (15 degrees) in `#e6fbff`. A bright hull `#c9f6ff` at 0.02 gives the glowing silhouette. Glow goes on the ground only: an additive strip `#3ec8f0` 0.9 wide. Add three to five twinkling four-point glints on tips. Never lay an additive glow over the crystal faces.
- Base: a spiky frost apron polygon `#d8f6ff` at 85 percent, reaching 0.25 to 0.4 beyond the footprint.
- `wallBuilt`: crystals grow from the ground, scaleY 0 to 1.08 to 1 over 0.35 s, staggered 0.03 s each; the apron spreads in 0.25 s; 10 to 12 chips fly up; a white flash at the base.
- `wallHit`: the segment flashes 60 percent white for 0.18 s, shakes 0.04 for 0.15 s and sheds six chips from mid-height. Damage state from `hp / maxHp`: above 0.66 pristine; 0.33 to 0.66 shows a first set of white crack lines and one snapped filler tip; below 0.33 a second set, two more snapped tips and a duller `#9cc7d9` cast.
- `wallBroken`: hide the segment and, from its cached transform, burst 14 to 18 crystal chunks (0.15 to 0.4) outward with spin and gravity for 0.7 s, six frost puffs that expand and fade in 0.5 s, the ground glow dying in 0.4 s, and a frost stain that remains 2 s. No puddle.
- Melt (dawn): scaleY is `1 - melt` per the contract. Also thin the crystals to `1 - 0.35 melt` in XZ, shift colour toward `#bfeaf5`, drop opacity to 0.55, fade ridge lines, and grow a blobby puddle under the segment (radius `0.3 + 0.7 * smoothstep(melt)`, `#318dba` at 55 percent with `#95eaf5` highlights, as in 08) that lingers 3 s after the segment is gone.
- Preview (`setWallPreview`), after the ground stroke in 04: a glowing line 0.06 wide along segment centres at `y = 0.03`, a hollow diamond 0.28 at every joint and 0.4 at both ends, a footprint ribbon of segment width at 12 percent, and three ghost crystals per segment at full height (22 percent fill, ridge lines at 70 percent) so the barrier and its gap are visible before casting. Valid: line `#76eef5`, soft `#45a9ba`, slow breathing. Invalid, for any non-empty `reason`: line and diamonds `#ff5a3c` with amber `#ffb347` end caps, alternate segments hidden for a dashed read, a 4 Hz pulse, and no ghost crystals, only a ribbon 0.4 high, so an invalid stroke never looks like a wall. Draw nothing when `segments` is empty. Cost text belongs to the UI.

## 7. Arcane knight (actors)

Canon is reference 09: an adult woman about 8.5 heads tall, long legs (crotch at 54 percent of height), narrow waist, bare shoulders and upper arms, one pauldron, open-front split robe, high braid. Facing +Z at rest, her right is -X: sword in the right hand, casting with the left, pauldron on the left shoulder.

Landmark heights: ankle 0.23, knee 0.78, crotch 1.29, belt 1.50, waist 1.66, bust 1.87, shoulder 1.96, chin 2.12, crown 2.40. Elbow at 1.56 and wrist at 1.30 with arms down.

| Part | Construction | Colour |
| --- | --- | --- |
| Pelvis | Lathe, y 1.26 to 1.52, radius 0.10 to 0.175 to 0.17, depth scaled 0.70 | Leggings `#2b262b` |
| Bodice | Lathe, y 1.50 to 1.82, radius 0.17, 0.105 at the waist, 0.15; depth 0.72; gold rings at both rims and a gold diamond at the front | Armour `#3a3439` |
| Chest and shoulders | Lathe, y 1.80 to 2.03, radius 0.155, 0.16, 0.06; depth 0.62 | Skin `#e0a07a` |
| Bust and cups | Two spheres of radius 0.10 at (+/-0.082, 1.86, 0.10); armour caps of radius 0.106 over their lower-outer 60 percent with a gold rim, leaving a V of skin | Skin, armour, gold |
| Neck, collar | Cylinder radius 0.05; open standing collar radius 0.065, 0.07 high, 250 degree arc open at the front, gold lip | Skin, armour |
| Head | Ellipsoid 0.25 by 0.28 by 0.27 centred at 2.26, lower half narrowed 0.85; two dark eye marks with amber dots, a small nose wedge | Skin |
| Hair | Shell over top, back and sides with two curled temple locks to the jaw; bun of radius 0.06 at (0, 2.40, -0.10) with a gold ring | `#5a2646`, streaks `#8a3a72` |
| Braid | Six links 0.18 long from the bun, radius 0.075 to 0.04, alternate links twisted 25 degrees, gold cuff on the fifth, tapered tuft; hangs to about 1.35 | Hair |
| Pauldron (left) | Two nested angular plates, 0.26 by 0.14 by 0.24 at (0.235, 2.0, 0) and 0.22 by 0.10 below, upswept outer point 0.10, gold edges, unlit cyan rune; armband below | Armour light `#6a6468`, gold |
| Arms | Upper arm capsule radius 0.048, length 0.36; bracer radius 0.058 flaring to 0.07 with a pointed elbow cop, length 0.30, gold edge and cyan inlay; gloved hand 0.07 by 0.10 by 0.035 | Skin, armour |
| Belt | Two tilted rings at 1.50 and 1.46, gold diamond buckle; pouch on the right hip; cyan flask of radius 0.045 on the left hip | Leather `#6b4034` |
| Legs | Thigh radius 0.105 to 0.078, length 0.52, from (+/-0.09, 1.30), with a diagonal gold band; diamond kneeguard 0.13 by 0.17 by 0.06; shin lathe radius 0.07, 0.075, 0.05, length 0.55; foot wedge 0.24 long with a 0.09 heel | Leggings, armour light, gold |
| Robe | Four cloth panels on belt pivots at -55, +55, -130 and +130 degrees from front: each a curved strip three rows deep, 0.17 wide at the belt to 0.34 at a pointed hem, flaring 14 degrees. Front pair hem at 0.45, back pair at 0.30. Open gap at the front (0.10 widening to 0.30) and a split at the back. Gold border 0.022, gold diamond glyph near the hem, a second face inside | Burgundy `#8f2a40`, lining `#14585c` |
| Sword | Blade 1.15 by 0.11 tapering to 0.085 with a 0.2 point, diamond section 0.02 thick; fuller strip 0.03 by 0.8, unlit cyan with rune dashes; gold guard 0.34 wide with forward-curved tips and a cyan gem; grip 0.20; diamond pommel | Steel `#7f93ad`, edge `#cfe6f5`, grip `#7a2636` |

Rig: rigid groups for hips, chest, head, shoulders, elbows, hands, thighs, knees, feet, four robe panels and braid links. Smooth all joint targets (about 25 per second) so action flips never pop, and turn the root toward `yaw` by the shortest arc at about 18 rad/s. Lower body follows locomotion whenever `moving` is true; upper body follows `action`. Braid and panels trail motion with damped lag. A soft contact blob (radius 0.45, 30 percent) sits under her.

| Action | Pose and timing |
| --- | --- |
| idle | Contrapposto: pelvis 4 degrees, chest -3, weight on the left leg, right knee bent 12. Breathing 0.25 Hz. Sword low at the right, pointing forward and down 55 degrees and 25 outward, tip about 0.15 above the ground. With Ice prepared, the left forearm rises 70 degrees, palm up, holding a small frost wisp, and the fuller brightens 1.6x |
| run | Distance-driven cycle, 2.8 units per cycle: thighs swing 42 degrees, recovery knee to 85, torso leans 12, bob 0.05 twice per cycle, hips yaw 8. Left arm swings 35 against the left leg; sword arm trails low. Braid streams 35 to 50 degrees back; panels fly back 25 to 40 and open so both legs read |
| sword (0.40 s) | 0 to 0.06 wind-up: chest twists -35, blade high behind the right shoulder. 0.06 to 0.16 slash: chest to +50, blade sweeps about 200 degrees from high right to low left at radius 1.5, left leg lunges 0.3, hips drop 0.08. 0.16 to 0.26 hold with cloth and braid overshoot. 0.26 to 0.40 recover |
| cast (0.35 s) | 0 to 0.07 the left arm snaps out at shoulder height toward aim, fingers spread, chest +20, sword arm trailing back and down, stance widening. Hold to 0.22 with palm glow. Return by 0.35 |
| hurt (0.30 s) | 0 to 0.08 torso back 15, head back, knees drop 0.06, whole-body flash toward `#ffd0c8`; recover by 0.30 |
| dead (local timer) | 0 to 0.25 stagger, sword released. 0.25 to 0.8 collapse to lying (root pitched 82 degrees, hips at 0.22), arms splayed. Then settled: braid and cloth draped, sword 0.6 away, cyan accents faded over 1 s |

## 8. Horde beast (actors)

Canon is reference 11, with the spiked mane and glowing eyes of 04 and 07: a low, deep-chested, tucked-belly quadruped whose head hangs forward below the spine. Origin at the body centre, facing +Z: nose tip at z +1.0, rump at -0.9, withers 1.05 high, head carried at 0.75, shoulder width 0.62 (0.78 with plates), hips 0.42.

| Part | Construction | Colour |
| --- | --- | --- |
| Torso | Lathe along Z with (z, radius): (0.55, 0.18), (0.40, 0.29), (0.22, 0.33), (-0.05, 0.27), (-0.32, 0.19), (-0.55, 0.22), (-0.75, 0.20), (-0.90, 0.09); width scaled 0.8; sections hung from a nearly straight back line falling from 1.05 to 0.98 so the belly tucks up | Hide `#c2473f`, belly `#9a6a66`, dark haunch dapples `#7a2a2e` |
| Neck | Tapered cylinder, radius 0.18 to 0.14, from (0, 0.85, 0.50) forward and down to the skull | Hide |
| Head | Wedge skull 0.30 by 0.24 by 0.30 centred near (0, 0.74, 0.68), tapering to a muzzle 0.34 long, 0.16 wide; hinged lower jaw 0.28 long; dark interior with orange glow; four upper and two lower fangs 0.05 to 0.07; two back-swept ears | Hide, mouth `#2a0d12`, fang `#eadaca` |
| Eyes | Two slanted unlit diamonds 0.045 with additive halos 0.16; they must read as two glowing dots at gameplay size | `#ffb020`, halo `#e5710a` |
| Horns | Two chains of four tapered frustums, 0.42 long, radius 0.055 to 0.012, sweeping up and back then curling forward | Base `#6a4a3c` to `#c8a187` |
| Shoulder plates | Each an extruded six-point angular shield 0.55 by 0.5, 0.05 thick, bevelled, bent over the shoulder at 35 degrees, with two rear lamellae 0.3 by 0.14 and pointed trailing edges, centred at (+/-0.36, 0.86, 0.22) | `#5f5b68`, edges `#8a8790` |
| Spines and mane | Eight to ten back-raked flat spikes from skull to hips, 0.22 tall at the withers falling to 0.08, with a three-row cluster over the shoulders | `#3a2226` |
| Rib fissures | Four slanted unlit slits per flank behind the plate, 0.03 by 0.2, pulsing 25 percent at 0.8 Hz; a zigzag glow line at each mouth corner | Core `#f59610`, edge `#bd4511` |
| Legs | Front: upper 0.36 (radius 0.10 to 0.075), lower 0.34, from (+/-0.24, 0.72, 0.30). Hind: thigh 0.38 angled back, shank 0.36 angled forward, short metatarsal, from (+/-0.19, 0.74, -0.62). Paws 0.16 by 0.12 by 0.07 with three claws 0.09 | Hide; claws `#ba957c` with `#3d2a23` tips |
| Tail | Five links, 0.7 long, radius 0.07 to 0.015, drooping then hooked up | Hide to tip `#251d1c` |

| Action | Pose and timing |
| --- | --- |
| run | Distance-driven lope, 1.2 units per cycle (the sim speed is a stalk, so a full gallop would skate): front and hind pairs half a cycle apart, 0.12 offset within a pair, body pitch 4 degrees, bob 0.04, hips flex 6, head thrust 0.05, tail counter-swing 15. A fresh ID scales in from 0.6 to 1 over 0.25 s with an orange tint as it leaves the portal |
| idle | Braced prowl: breathing, head sway, tail flick, weight shifts |
| attack | Crouch loop: hind legs compressed, head low, jaw open 25 degrees, small feints. On that beast's own `bite` event (`entityId` match; `actionT` is also reset to 0), it strikes: lunge 0.45 forward in 0.12 s, jaw to 40 degrees then shut, forelegs reaching, return over 0.3 s. Same strike against walls; world owns the ice chips from `wallHit` |
| hurt (0.25 s) | Shoved back 0.15, head whipped 30 degrees aside, spine arched, white-cyan flash for 0.07 s |
| dead (local timer) | 0 to 0.12 jolt and flash. 0.12 to 0.5 legs buckle and the body rolls 80 degrees onto its side, head down, jaw slack. Eyes and fissures out by 0.6 s. Settle to a husk: flattened to 0.8 of its lying height, colours pulled 45 percent toward `#4a2a30`, outline kept. It stays until `demonBurned` |

All cosmetic offsets return to zero and never move the simulation position.

## 9. Ice bolt, souls and event effects

- **Ice bolt (actors):** a faceted spindle 0.7 long by 0.14 wide (front pyramid 0.5, rear 0.2), baked ice colours with a white tip `#e8fbff`, bright hull, a tapered additive ribbon trail 1.2 long (`#7cf0f1`), five shed motes and a 0.5 glow. Position comes from the snapshot `x,z` (interpolated between ticks) and heading from `yaw`. Height starts at the left palm (1.6) and eases to 0.9 over the first 0.15 s of the ID's life. On `boltImpact` (matching `entityId`), detach at the event point: with `value > 0` a cyan-white shatter burst (twelve ice shards, frost star 0.7 across, 0.2 s); with `value = 0` a smaller frost puff and three shards that drop.
- **Loose soul (actors):** reference 07. A lathe teardrop 0.30 wide by 0.42 tall, unlit `#19f1f1` at 85 percent, with an inner core at half scale `#e4fdfc`, an additive shell 1.25x `#7cf0f1`, a camera-facing halo 0.9 across, a ground glow 0.8 across and three or four motes spiralling down beneath it. It hovers at 0.85 so it clears a husk, bobbing 0.06 at 0.6 Hz, scaled `0.85 + 0.05 * value`. A new soul rises from 0.5 over 0.4 s. It is round, upright and still; the bolt is long, level and fast.

| Event | Owner | Effect |
| --- | --- | --- |
| `sword` | Actors | Additive ribbon swept by the blade over the last 0.10 s, cyan-white, fading by `actionT` 0.26 |
| `cast` | Actors | Six-point frost star 0.5 across at the left palm for 0.15 s plus eight motes. When `entityId` is the player (wall), add a thin cyan ground ring expanding 0.4 to 1.3 over 0.35 s. Ignore `entityId: 'portal'` |
| `hit` | Actors | On a beast: four-point white-cyan flash 0.6 across for 0.08 s, eight cyan sparks and six dark-red flecks thrown away from the knight. On the player: three parallel claw arcs `#ff6a3c` to `#c5303a` for 0.18 s, six red sparks |
| `bite` | Actors | Starts that beast's strike (section 8). Two short orange claw/jaw streaks at the muzzle for 0.1 s |
| `boltImpact` | Actors | Ends that bolt (section 9 bolt bullet) |
| `demonKilled` | Actors | Twelve dark shards and eight orange embers from the body; start the death timer. The corpse stays |
| `soulCollected` | Actors | The soul mesh detaches and flies an S-curve to the knight's chest in 0.28 s, homing, with an eight-point ribbon; on arrival a small cyan ring, six absorbed motes, and her cyan accents doubling for 0.3 s |
| `demonBurned` | Actors | Detach the mesh. It turns gold-white and dissolves over 0.9 s (0.7 s for husks) with 40 rising sparks (24 for husks) `#fcf5a9`, `#fac428`, `#ba6a35`, ten ash flecks `#3e2e29` and an additive ground disc `#f7be2d` |
| `soulBurned` | Actors | The soul turns `#fcf5a9`, stretches 1.8x upward while narrowing to nothing over 0.5 s, with ten gold sparks and a pale puff. No streak to the knight |
| `playerDied` | Actors | Dark-red ground ring, ten slow motes turning cyan to grey, start the death timer |
| `survived` | Actors | Twelve gold motes rising 1.5 around her over 1.2 s and a four-point glint on the blade; she straightens and lowers the sword |
| `rejected` | Actors | Small grey-cyan puff and three dull falling sparks at the left palm, 0.25 s. Nothing larger |
| `wallBuilt`, `wallHit`, `wallBroken` | World | Section 6 |
| `sunfall` | World | Portal ignition (section 5); lanterns brighten |
| `dawn` | World | Sun shafts (section 3), portal collapse, lanterns fade. Lighting itself follows the snapshot |

Effects stay local and brief. No particle cloud may hide a beast body, the casting arm, the wall gap or a footprint.

## 10. Palette

Lit materials list the albedo given to the material; phase lighting produces the screen colour (section 3 checks). Unlit entries are the screen colour.

| Element | Hex | Sampled from |
| --- | --- | --- |
| Scenery ink / actor ink | `#12131f` / `#1a1016` | 04 cliff joints `#151522`; 09 and 11 contours `#1d161a`, `#1d1011` |
| Cliff base / violet / top | `#6f7fb8` / `#7a78b8` / `#7887c2` | 04 night `#4752ae`, `#373d62`, `#272a41`; 05 `#514e86`; 01 day `#859aaf` |
| Moss | `#7a8a45` | 04 `#55532f` at night |
| Grass base / dark / light / teal / dry | `#6f8f5a` / `#5c7c4f` / `#86a05e` / `#5a8068` / `#a39a55` | 04 `#3a4340` to `#51514f`; 08 `#5b734f`; 07 shade `#415a3f` |
| Road base / worn / edge / crack | `#c9a07d` / `#d4ae8c` / `#a8846e` / `#7a5a55` | 04 `#89656b`, `#715b6b`; 07 sunlit `#dba25e`; 01 `#c89d6d` |
| Pine tip / body / inner / trunk | `#4f8473` / `#3a6f6d` / `#244a4e` / `#5a3a36` | 04 `#23465b`, `#1b3041`, `#111b26` at night |
| Flowers | `#2663dd`, `#1e45ad`, tip `#6f9cff` | 04 flower clusters |
| Wood / gold cap | `#8a5a44` / `#c79a4a` | 04 fence `#694846`, `#4a343a` at night |
| Banner field / glyph | `#2f5390` / `#5bc4d3` | 04 banner `#1b3470`, `#5bc4d3` |
| Lantern core / glass / frame / pool | `#fdf19e` / `#f49e3e` / `#4c261a` / `#e98a35` | 04 lantern and its ground pool |
| Ice tip / light / mid / body / deep | `#c8f3f8` / `#a1e7fa` / `#61c9f1` / `#3ea6d6`, `#3084b5` / `#2d6191` | 04 wall; 08 wall `#c8f3f8`, `#6ae3f5` |
| Ice ridge / hull / frost / ground glow | `#e6fbff` / `#c9f6ff` / `#d8f6ff` / `#3ec8f0` | 04 and 08 edges and apron |
| Puddle / highlight | `#318dba` / `#95eaf5` | 08 melt pools |
| Preview valid / soft | `#76eef5` / `#45a9ba` | 04 ground stroke |
| Preview invalid / end caps | `#ff5a3c` / `#ffb347` | Not in the references; chosen against cyan |
| Portal frame / ember crack | `#3a2433` / `#8c3844` | 05 `#29111b`, `#3d2133`, `#5e3656` |
| Vortex core / light / mid / dark / rim | `#ffd9a8` / `#fc8a65` / `#ed5148` / `#ab3841` / `#4e1d29` | 05 swirl |
| Portal ground spill / fissure | `#db725f` / `#f96a54` | 05 road by the portal |
| Skin | `#e0a07a` | 09 `#e29c7b`, `#d78f70`; 04 at night `#cea07c` |
| Hair / streak | `#5a2646` / `#8a3a72` | 09 `#562c41`, `#4d2233`; 03 `#5b133a` |
| Armour / armour light / leggings | `#3a3439` / `#6a6468` / `#2b262b` | 09 `#2e2a2e` to `#494249`, `#626265`, `#221d22` |
| Gold low / mid / high | `#96704a` / `#c9965e` / `#eacf90` | 09 trim and pauldron |
| Robe / lining / leather / grip | `#8f2a40` / `#14585c` / `#6b4034` / `#7a2636` | 09 `#7f253a`, `#11464b`, `#69433b`; 04 night robe `#62142d` |
| Cyan accent / white core | `#37d6e6` / `#e7fcfd` | 09 runes `#37c5c9`, gem `#25cfda`, flask `#07e4fa` |
| Blade / edge | `#7f93ad` / `#cfe6f5` | 09 `#546378`, `#8c90a7`, `#b9dbee`, lifted to the lighter in-game blade of 04 |
| Beast hide / dapple / belly | `#c2473f` / `#7a2a2e` / `#9a6a66` | 11 `#9a433d`, `#703434`; 04 at night `#872631` to `#c55152`; 07 belly |
| Plate / plate edge | `#5f5b68` / `#8a8790` | 11 `#565361`, `#686570`, `#7b7a80` |
| Horn base / tip, claw / tip, fang | `#6a4a3c` / `#c8a187`, `#ba957c` / `#3d2a23`, `#eadaca` | 11 detail row |
| Spines, tail tip, mouth, husk | `#3a2226`, `#251d1c`, `#2a0d12`, `#4a2a30` | 11 `#4a2d2f`, `#251d1c`; 04 mane `#341e2a` |
| Fissure core / edge, eye / halo | `#f59610` / `#bd4511`, `#ffb020` / `#e5710a` | 11 flank and eye |
| Soul core / body / edge / deep | `#e4fdfc` / `#19f1f1` / `#1cacb1` / `#177077` | 07 soul |
| Dawn burn sparks / ash / ground | `#fcf5a9`, `#f7dd67`, `#fac428`, `#eda121`, `#ba6a35` / `#3e2e29` / `#f7be2d` | 07 burning beast and sunbeam |
| Kill embers, claw arcs, dust | `#c5303a`, `#ff6a3c`; `#966d6f` | 04 and 05 beasts; 05 running dust |

## 11. Fidelity priorities and anti-patterns

Ranked. Do not spend effort on a lower item while a higher one fails at the gameplay camera.

1. **Colour and light pipeline.** Tone mapping off per material, three hard bands, hue-shifted shadows, night as saturated blue-violet daylight. The section 3 checks must land before anything else is judged.
2. **Composition and clearance.** Contract framing, knight at 170 to 200 px, lane and portal unobstructed, exterior terrain and the top-right sky sliver instead of a void.
3. **Ink contours and rim** on actors, portal, pines and rock blocks.
4. **Cliffs as block-jointed masses** with flat lit tops, dark joints, stepped crests and talus.
5. **Knight silhouette:** head, braid, waist, pauldron, open robe panels, long legs, sword; then the sword and cast poses.
6. **Beast silhouette:** low head, horns, mane spikes, plates, tucked belly, four separate legs, glowing eyes.
7. **Ice wall mass:** overlapping prisms, jagged skyline, bright ridges, frost apron, a visible gap.
8. **Portal:** thorned arch, spiral vortex, warm spill, clear dormant and active states.
9. **Painted ground:** ragged road edge, cracks, three scales of variation, tufts, flowers, stones.
10. **Layered pines and rear forest**, then lanterns, banners and palisade.
11. **Dawn as a scene change:** light direction flips, shafts, gold burns, melt puddles.
12. **Motion and effect polish.**

Anti-patterns, each visible in the `slice-01` captures unless noted:

- Muddy, compressed values with near-black shadows; night shown as darkness; dawn almost identical to dusk.
- Untextured ground with huge blurry blotches, a road drawn as a clean ribbon with polygon corners, and a vignette void beyond the map.
- Cliffs as crumpled triangle spikes with no flat tops, joints or strata; loose faceted boulders like dice; in the rebuild, flat grey slabs cluttering the lane.
- Portal as two black slabs and a lintel around flat red polygons, with no arch, vortex or state change.
- Ice as one soap-bar slab, and in the rebuild as a few thin identical cones that neither span the stroke nor read as a barrier.
- Knight as stacked spheres with ball shoulders, no neck or waist, stick legs and a closed skirt; a head lost in the torso; a wedge for a sword.
- Beasts as rubber-toy lozenges with cone noses, no plates, no mane and no readable legs; a beast clipping into rock.
- No outlines or rim anywhere, so forms merge with the ground.
- Trees as one dark blob or as smooth stacked cones; in the rebuild, a flat-roofed dark cottage mass and a strip of grey triangles standing in for mountains.
- A lantern as a glowing prism on a stick with no pool of light.
- Not in the captures but equally wrong: additive glow washing out ice facets or the portal frame; particles hiding actors; black outlines on effects; any canopy, post or crest that fails the sweep test; transparent foliage used to excuse an obstruction; zooming out to fit scenery.

## 12. Deferred elements, HUD and review

Deferred, shown in the references but outside this slice:

- Worker golem (12, 02): later worker identity; no mesh.
- Wagon and harness (02, 12): deferred with the golem.
- Mana grid, capacitor, conduit and turret (08): deferred.
- Elite demon knight (10, 06): later enemy; never substitute it for the horde beast.
- Chain lightning (06): deferred with the other later spells and the rune stones of 04.
- Camp buildings, tents, towers, resource stations and water (01 to 05, 08): only palisade, lanterns and banners appear.

The HUD is composition-owned and not part of this rewrite; its existing guidance stands: dark navy panels with restrained gold borders, cyan mana, warm health, a two-node Water and Cold radial with distinct glyphs, the real mana value including zero, and distinct death and survival overlays that leave the world visible.

Review with ordinary browser captures at 1600 by 900 against the linked references, in the priority order above: dusk with knight and dormant portal; night with a sword engagement, a husk and a loose soul; a painted wall against the cliff with beasts at its open end and a valid then invalid preview; a spawn pulse; dawn burn and melt with survival; the death outcome. Watch running, the sword swing, casting and a beast strike at normal speed. For each mismatch record what is visible, the owning file and a geometric, framing or lighting correction. Matching colours on missing silhouettes is not a match.

## 13. Renderer implementation deviations

Deliberate departures taken in the 2026-11-28 procedural rewrite, one line each:

- Section 0: world and actors share one stateless helper, `src/render/toon.js` (toon material patch, hull builder, merge, canvas textures, particle pool, phase clock); palettes stay per module.
- Section 1: the rim band edge is a per-material threshold; cliff blocks use `1 - N.z >= 0.8` at 0.4 strength, because the jittered lattice turns whole faces past the 0.55 test and floods them peach.
- Section 3: `sun` and `moon` keep `castShadow` on at every intensity; toggling it recompiles every program and hitches at each phase change.
- Section 3: portal and lantern point lights use decay 2 so the portal no longer washes the whole lane warm at night.
- Section 6: build growth staggers 0.03 s per segment within a cast batch rather than per crystal.
- Section 8: shoulder plates are curved faceted shells (about 0.5 by 0.55, 29 degrees off vertical) instead of flat extruded shields, which read as hex nuts at gameplay scale.
- Section 8: the hurt flinch is timed locally from the `hit` event, because the sim's `hurt` state lasts about one tick.
- Section 9: the soul pickup trail is a dense stream of motes rather than an eight-point ribbon mesh.
- Sections 4 and 10 (cliffs, human-approved polish): slate albedos `#727c96` / `#6c7393` / top `#8d97ab` replace the lavender set; lattice spacing is irregular (0.7 to 1.7) with merged two-cell slabs, random cleave splits, leaning tapered slabs and per-vertex cap drops; render-only low ground in front of mass B is sparse slabs and boulders; ink cores are dark slate `#272c40`.
- Sections 4 and 10 (pines, human-approved polish): tier radius `0.17 H`, crown from about 0.3 H so the trunk shows, ragged off-axis tiers with heavier droop, a per-tree lean up to 4 degrees, and darker teal `#3f7568` / `#2b5b5d` / `#173a3d`; obstacle pines get fern undergrowth.
- Review round 1 (art-director punch list, human-approved): cliff, stone and portal-slab materials take a per-phase colour multiplier toward blue (k 0.6 dusk, 1 night, 0.35 dawn/day) while moss stays untinted; cliff tops are flat with one chipped corner on some exposed columns, cores are per cell in `#151522`, and wide faces carry zigzag cracks.
- Review round 1: pines use tier radius 0.20 H (0.24 H for obstacle pines), crown from 0.16 to 0.20 H, thin trunks, and the lighter teal `#5a9482` / `#3d7672` / `#1f474b` with a small night lift; this supersedes the polish line above.
- Review round 1: portal point light 9 at distance 6, spill 3.0 by 4.4 at 0.30, glow at most 0.45, a thin ember band on inward faces near the opening, and slate slabs gripping each pillar foot; lantern lights distance 3.5 at level 4 to 4.5; dawn key 2.7 and shafts at 0.22.
- Review round 1: obstacle rocks are three seeded slab-cluster variants capped at 0.55 visual height (the list asked for 0.75, which still read as posts on a 0.3 radius); scatter stones 28 near features.
- Review round 1: the dominant ice crystal per segment is 0.6 to 0.75 across (the list's "radius" read as diameter, since a 0.6 radius is wider than the 0.8 wall), fillers 0.3 to 0.5 across.
- Review round 2: rock no longer takes a colour multiply; a per-material `uLitTint` scales only direct light (night 0.60/0.75/1.90, dusk 0.95/0.80/1.20, day 1), so shadow faces stay grey-navy. This supersedes the round 1 rock tint line.
- Review round 2: cliffs are one faceted skin per mass (smoothed lattice heights, four facets per cell around a jittered centre, three-row skirts, ink crack and moss strips, one hull) instead of block columns; `CLIFF_CREST_LEAN` = 0.5 (human-approved), faces leaning inward up to 0.5 while the foot stays on the footprint.
- Review round 2: portal point light 4.5 at distance 3.5; lantern level 2.5 to 3 with pools at 0.2; dawn shafts 0.14.
- Review round 2: the knight follows the painted silhouette (topknot, temple locks, braid over the right shoulder, camera-facing blade, lighter armour) but keeps modelled detail per the human's feedback: full bust with a cleavage cleft and gold V trim, bracer and boot bands, robe fold bands, rim back to 1.0.
- Review round 3: cliff faces use one five-band profile for every vertex (rows are shared along edges, so a height-dependent profile would break them), lattice step 0.5 to 1.1, skirt columns about 0.5, per-facet value 0.84 to 1.14 with per-facet violet, light chipped-edge and crest strips in the tinted rock material but outside the hull, more cracks with in-facet zigzags, and moss only on near-horizontal edges.
- Review round 3: obstacle rocks get a flat slanted cap and a low wide shoulder; per-instance x scale is 1.0 to 1.12 (not 1.25) so the rock stays within its collision radius.
- Knight face and bust rebuild (human-requested, construction spec in the review notes): the section 7 head ellipsoid, hair shell, bust spheres, cups and bodice lathe are replaced by one relief head grid (0.70 width to height) with a nose wedge and eye, brow and lip forms laid on it, ridged strand-column hair with face-framing locks, one torso skin grid with push-up mounds and a baked cleft, and an offset corset shell with busk, seams, boning and piping. Head ink is 0.011, idle head pitch -0.35, and the belt and robe pivots sit at 1.475, 1.43 and 1.465.
- Knight costume (human-requested, construction spec 2 in the review notes): harder cinch and higher bust, wider lower face with face normals blended halfway forward, trousers replaced by a charcoal brief over bare section-table thighs, knee-high heeled boots with a knee-pivot ball and half-bend kneeguards, a two-leaf burgundy loincloth, robe side panels at ±82° and back panels at ±135° driven by leg-angle clearance floors; cast and dead roll the thighs outward (inward crossed them), and the pouch and flask moved forward of the side panels.
- Knight arms (human-requested, construction spec 3 in the review notes): section-table arm skins with unoutlined 0.0385 elbow spheres, glove sleeve, gold cuff and faceted vambrace, static hand-pose meshes on a 0.010 hull, and a right fist solved per frame onto a sabre grip (sword origin at the grip centre, hilt 0.08 shorter); the pauldron lifts with the left arm above 35 degrees, and the armband sits 0.05 lower than specified so it clears the real pauldron.
- Review round 2: the beast uses the painted head (1.28 scale), shell-projected plates with a bright bevel, muscled legs with large paws, slanted fissures with rib ridges and a three-row mane; rim 0.75 with a stricter band edge (0.68) so it reads as contour rather than white stripes.
