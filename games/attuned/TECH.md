# Attuned: technical specification

How each hard thing is done, with numbers. `DESIGN.md` owns the rules, `VISUAL.md` the look and the sound, `ARCHITECTURE.md` the module contract and the work packages. **[U]** is a user requirement, **[D]** a decision made on the user's behalf on 2026-12-31; it is reversible.

Conventions: metres, seconds, +Y up. "High", "Medium" and "Low" are the tiers of `VISUAL.md` 2.2. A number marked *measured* comes from a run on 2026-12-31 on this machine (RTX 3090, Chrome, headless, Direct3D 11). A number marked *estimate* was not run.

Contents: 1 Evidence. 2 Renderer and delivery. 3 Tiers and budgets. 4 Painterly material. 5 Post. 6 World. 7 Character export. 8 Motion. 9 The coat. 10 Naga. 11 Heron. 12 Ashen. 13 VFX. 14 Rituals. 15 Combat simulation. 16 Reactions. 17 Mobility, wards, Bulwark. 18 AI. 19 Audio. 20 Input. 21 HUD. 22 Loading and saving. 23 Dev mode, capture, tests. 24 Corrections to other documents. 25 Not verified.

## 1. Evidence

| Question | Result | Kind |
|---|---|---|
| Do the three models load in Three.js 0.187 as Draco + WebP GLB? | Yes. All nine meshes arrive as `SkinnedMesh`, 99, 98 and 207 bones. Three L0 files in 260 ms, three L1 files in 170 ms, from localhost | measured |
| Frame cost, 1920 x 1080: three L0 models (292,270 triangles), one 2048 shadow map, 120,000 grass blades, banded lighting, 4x MSAA half-float target, 4-sector radius 3 filter | 2.4 ms per frame including a pixel read-back, 1.08 M triangles, 21 draw calls, 0.6 ms of JavaScript. No terrain detail, VFX, bloom or HUD | measured |
| The same scene, L1 models, 12,000 blades, 1280 x 591, no post | 1.4 ms, 335,000 triangles, 20 draw calls | measured |
| What is missing on a phone that opens `http://<LAN address>` | Not a secure context, so `navigator.gpu` is absent. The test page saw `isSecureContext = false`, `navigator.gpu = undefined` under a non-localhost host name | measured in desktop Chrome |
| LOD sizes | section 7.2 | measured |
| Does her real tail wind around a victim? | Yes, two coils on slim victims, one on the others. Skin deforms cleanly up to 38° per joint | measured in Blender |
| Are the six stroke forms separable? | With the thresholds of `VISUAL.md` 8.5 a hand-drawn straight line is read as a Rift in 13 % of cases or fewer. With the reader of section 14.2 every form is read correctly in 97 % or more, at up to 0.3 m of hand jitter | measured on 600 synthetic strokes per form |
| Vein mask by the rule of `VISUAL.md` 5.1 | Marks 10.4 % of the used texture, mostly claw roots, paw pads, ear insides and tongue. Section 9.2 has the replacement | measured |
| Do the chain lines of `DESIGN.md` come out under the rules of section 16? | Yes. Ice Lance, Comet, Arc; Comet, Boulder, Rime Fan, Quakestep; Riftwalk, Null Dart, Boltstep; Glissade, Phoenix Rush, Boltstep: 36 of 36 timings each (shift 0.05 to 0.3 s after the last impact, cast 0.25 to 0.5 s after the shift). Tidehook, Constrict, Ice Lance: 10 of 10 offsets. All 20 ordered pairs of the wolf react through Afterglow on a clean victim. With burning ground counted as a spell hit the first line fails in 36 of 36 | measured on a trial of the matcher in Node |
| Does `node --test tests/` find the tests? | No: Node 24.12.0 takes the folder for a module and stops. `node --test "tests/**/*.test.mjs"` works, subfolders included | measured |
| Custom attributes in Three.js 0.187 | `GLTFLoader` lower-cases their names (lines 2027 and 4952): the geometry has `_chest`, not `_CHEST` | read in the source |
| What is in a program's cache key in Three.js 0.187 | the number of point lights, the output colour space and tone mapping, both of which depend on the current render target | read in the source |

An RTX 3090 is four to five times a mid-range card. The measured 2.4 ms therefore becomes 10 to 12 ms there (*estimate*), which leaves about 5 ms for terrain, effects and bloom at 60 fps. That is enough only with the tier controller of section 3.

## 2. Renderer and delivery

- **Three.js 0.187.0, `WebGLRenderer`, WebGL 2** [D]. Not WebGPU: on the phone over the LAN the page is not a secure context and WebGPU does not exist there (measured). Service workers, `SharedArrayBuffer`, wake lock and the Gamepad API are treated as absent for the same reason (not measured), and audio does not use `AudioWorklet`, so nothing has to be proven about it.
- **Vendored** under `vendor/three/`, copied from `L:/Work/ai_projects/game-prototypes/games/necromancer/node_modules/three/` (MIT, keep `LICENSE`): `build/three.module.js`, `build/three.core.js`, `examples/jsm/loaders/GLTFLoader.js`, `examples/jsm/loaders/DRACOLoader.js`, `examples/jsm/utils/BufferGeometryUtils.js`, `examples/jsm/utils/SkeletonUtils.js`, `examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js`, `draco_decoder.wasm`. Transfer size with gzip: 129 + 290 + 26 + 6 + 63 KB = about 0.52 MB.
- **Plain ES modules with an import map, no bundler.** About 90 small files over HTTP/1.1 on a LAN cost about 0.5 s; `index.html` lists `<link rel="modulepreload">` for the boot set. A bundler is not needed.
- **Server**: `tools/serve.mjs`, Node, no packages. Binds `0.0.0.0:8130`, prints the localhost and LAN addresses, gzips `.js .css .json .html .wasm .bin .svg`, sends `Cache-Control: no-cache` with an `ETag`. `Play Attuned.cmd` starts it and opens the browser. Windows asks once whether Node may accept connections from the private network; the user has to allow that for the phone.
- The game also works from the repository's static site, because every path is relative. Adding it to the include list in `scripts/build-site.mjs` is outside this folder and stays with the user.
- Context: `antialias: false` on High and Medium (the scene target has MSAA), `true` on Low; `powerPreference: 'high-performance'`; `preserveDrawingBuffer: false`. On `webglcontextlost` the loop stops, a line of text asks for a reload, and the save is written first.
- Colour: textures of colour are sRGB, everything else linear; output sRGB. Tone mapping is applied once: in the post pass on High and Medium, in the material on Low.

## 3. Tiers, dynamic resolution, budgets

### 3.1 Choosing and changing the tier

1. Start tier. Coarse primary pointer: `Low` if the short side is below 600 CSS px, else `Medium` (tablets; an iPad only calls itself "Apple GPU", so its name does not help). Fine pointer: `Medium` if the unmasked renderer name matches `/Intel|UHD|Iris|Vega|Mali|Adreno|SwiftShader/`, else `High`. `Low` in every case if `MAX_TEXTURE_SIZE` < 8192.
2. During the title frame 60 frames are timed. Median above 20 ms on High or Medium: one tier down.
3. While playing, a controller looks at the 90th percentile of the last 90 frame times every 1.5 s. Above the budget (16.7 ms desktop, 33.3 ms phone) by 10 %: one step down. Below 70 % for 8 s: one step up. Steps, in this order: render scale 1.0, 0.92, 0.85, 0.78, 0.7; then the list of `VISUAL.md` 15 (filter radius, contour, shadow size, grass 50 % then 25 %, particle rates, bloom, distortion, mirrored silhouettes, second cloud layer, secondary motion). Never more than one step per 1.5 s, never during a ritual release, never in dev mode.
4. The player can fix a tier in the pause menu; `?tier=` fixes it for a test.

The frame rate on the phone is capped at 60 by the browser; nothing assumes a rate.

### 3.2 Budgets

| | High | Medium | Low |
|---|---|---|---|
| Resolution | 1920 x 1080 x 1.0 | x 0.85 | long side 1280, DPR at most 1.5 |
| Draw calls, all passes | 450 | 350 | **150** |
| Triangles, all passes | 2.0 M | 1.2 M | **250,000** on screen, 330,000 with the shadow pass |
| Party on screen | L0, L0, L0, heron | L0 controlled, L1 others | L1 controlled (28 k), L2 others (12 k), heron 3 k |
| Shadow casters | party L1, enemies E1, conjured solids | the same | party L2 and conjured solids; enemies have blob shadows |
| Enemies at once | 14: E0 for at most 4 within 12 m, E1 to 25 m, then E2 | 12: E1 under 20 m, then E2 | 10: E1 under 9 m, then E2 |
| Terrain triangles in view | 80,000 | 60,000 | 35,000 |
| Grass tufts and radius | 90,000 in 60 m | 45,000 in 45 m | 12,000 in 25 m |
| Particles alive | 12,000 | 8,000 | **4,000** |
| Decals of the game, never evicted | 26: tells 8, zones 16, previews 2 | 26 | 26 |
| Decals for looks, oldest goes first | 48 | 32 | **12** |
| Blended area: sum of all card and particle areas / screen area | 12 | 8 | **4** |
| Ribbons and bolts | 40 | 32 | 16 |
| Real point lights, always in the scene (14.4) | 2 (lantern, one effect) | 1 | 0, glow cards only |
| Texture memory, with mipmaps | 320 MB | 220 MB | 110 MB |
| JavaScript heap | 160 MB | 160 MB | 120 MB |
| GPU time of `bench` on this machine (RTX 3090), 1080p | **3.5 ms**: world and post 2.2, characters and shadows 0.6, effects 0.7 | | |
| Simulation per tick | 1.5 ms | 1.5 ms | 4 ms on the phone |
| Presentation JavaScript per frame | 4 ms | 4 ms | 9 ms |

The GPU line is the stand-in for a mid-range card: four to five times slower gives 14 to 17.5 ms. More pixels on the RTX 3090 would not show the cost of vertices, skinning, shadows and draw calls. It is measured with `EXT_disjoint_timer_query_webgl2` (present in this Chrome), uncapped, so that the card runs at its full clock.

**Shares of the 150 draw calls on Low** [D]. A package stays inside its own row; the sum is only safe if everybody does.

| Share | Calls | Kept by |
|---|---|---|
| World (P05, P14) | 45 | terrain 3 (6.2), grass 1, plants 6 and birches 2 (one instanced mesh per species for all visible chunks), props and near landmarks 22, far shapes 2, sky, hills, water, threads 4, spare 5 |
| Characters (P02, P06, P11) | 32 | each party model one skinned mesh with one atlas (7.2) 4, lantern and kilt glyph 2, ten Ashen x 2 (body, gear with the weapon in it) 20, all blob shadows 1, the Magister's orbs 5 |
| Shadow pass | 13 | party 4, conjured solids 9 |
| Effects (P07, P12, P13) | 40 | thirteen modules with at most 2 calls each 26, geometries of `chunks` and `growth` 8, ritual circle 6 |
| Reserve | 20 | |

Triangles on Low, on screen: world 110,000, characters 90,000 (party 55,000, ten Ashen 35,000), effects 20,000, reserve 30,000.

**Blended area.** What stalls a phone is a cloud around the camera: thirty near cards that each fill the view are thirty layers. The kernel estimates each card's area on screen on the CPU, fades cards nearer than 2.5 m to the camera to nothing, and drops the lowest importance first when the sum passes the budget. `stats()` reports the figure as `overdraw`.

A 1024 texture takes 5.6 MB with mipmaps. The Low column holds because characters use 512 maps there (about 1.4 MB each).

Allocation rule: after loading, nothing per frame allocates objects in the simulation, the pose sampler or the VFX kernel. Pools are created at load. The check is a heap sample over 60 s of the bench scene: growth under 5 MB.

## 4. Painterly material

One factory, `makePaint(options)`, returns a `MeshStandardMaterial` patched with `onBeforeCompile` and a `customProgramCacheKey` made of the option flags. Three's own lighting is replaced: the patch computes `s`, `t` and the bands of `VISUAL.md` 2.3 from `directLight`, the shadow factor and the normal, and writes `outgoingLight` itself. Standard keeps skinning, instancing, morphs, shadow receiving and alpha test working.

- Flags: the one list is in `ARCHITECTURE.md` 4.4. Skinned, instanced and low tier are detected, not passed. At most 14 paint programs, and at most 20 effect, post and shadow programs beside them; all are compiled during loading (14.4).
- **Extension hook** [D]: `makePaint({ ..., patch: { key, uniforms, vertex, fragment } })` adds code after the base colour is known and before the bands. The coat and the body treatments of primes are such patches and live in `src/chars/`, not in `src/render/`. The stub's `makePaint` has the same hook, so P06 does not wait for P05.
- Point lights are not banded: after the bands, `colour += albedo * sum(lightColour * attenuation * (0.5 * dot(N, L) + 0.5))`.
- Band tints are passed as the three multipliers of `VISUAL.md` 2.3, in linear space.
- Shared uniforms live in one object, `PAINT`, referenced by every material: sun direction and colour, fog colours and density, four anchors with radius and strength (the drained look), sky tint, ritual light, time, brush texture, wind, wetness of the shore. One write per frame updates all materials.
- Fog: the function of `VISUAL.md` 2.6 in a shader chunk `attuned_fog`, used by world, characters and effects. Three's own fog is off.
- Body treatments of primes (`VISUAL.md` 7b.1) are uniforms on the character material, not separate meshes, named after the status ids: `uChill`, `uBurn`, `uCharge`, `uCracked`, `uHollow`, `uSoaked`, `uWither`, `uSlagged`, each 0 to 1, and `uGrey = max(wither stacks / 8, 0.4 * hollow, stasis)`. The avatar sets them from the snapshot (`ARCHITECTURE.md` 7). Only the frozen shell, the slag crust, drips, flames and the lodged feathers are geometry (VFX).
- Character id: opaque world surfaces write alpha 1.0, characters alpha 0.5, into the scene target. Alpha-blended world surfaces use `CustomBlending` with source alpha factor zero and destination alpha factor one, so the id survives under water. The filter and the contour read it. This saves a second colour attachment.
- Hair cards: `alphaTest 0.5`, single sided, no blending, depth write on. The exported material says BLEND; the loader overrides it. **No `alphaToCoverage`** [D]: the GPU would turn the id alpha of 0.5 into half the samples and every mane into a dither. The alpha test runs on the texture's alpha; the id is written afterwards. If the edges look too hard on High, the id moves to a second colour attachment, and only then may coverage be used.
- Wind: one function, `windOffset(position, phase)`, for grass, reeds, leaves and banners. Direction east by default, strength per region. Shockwaves and rituals add up to four radial bend sources (`vec4` position and radius, strength), so grass answers to spells.

## 5. Post

High, in this order. Each full-screen pass is one triangle.

| Pass | Target | Work |
|---|---|---|
| 1 Scene | half float RGBA, 4x MSAA, with a depth texture | opaque world and characters, then water and blended world surfaces |
| 2 Paint | half float, full size, no MSAA | 4-sector Kuwahara: radius 3, four sectors of 16 taps; where alpha is 0.5 radius 1; beyond 60 m radius 4 is reached by doubling the tap spacing, not the count |
| 3 Contour | drawn in the same shader as 2 | Sobel on linear depth, 4 taps, only where the nearer pixel is a character; masked by the brush texture |
| 4 Effects | the same target | all additive and blended effects, sorted by layer (section 13) |
| 5 Bloom | half size, then two smaller levels | threshold 1.0, separable 9-tap blur, strength 0.9 |
| 6 Output | canvas | grade, vignette, canvas grain, neutral tone mapping, sRGB, screen flash, woodcut and inverted frames, Lens pinch |

- **Depth in the effects pass** [D]: effect shaders compare against the scene's depth texture themselves (`attuned_depth` chunk: discard behind the scene, fade over 0.3 m) instead of sharing a depth attachment. This works after the MSAA resolve, avoids a feedback loop and gives soft edges against the ground.
- Solid conjured geometry (Obelisk, spikes, ice, ridge rock, Bulwark's crust, frozen shells) belongs to pass 1 with the paint material and casts shadows. Only light belongs to pass 4.
- Medium: radius 2, no contour, bloom at quarter size. Low: no targets at all; pass 1 goes to the canvas, effects are drawn after it with hardware depth, the vignette is a plain CSS gradient with normal blending, the screen flash is a full-screen `div`. No canvas grain on Low [D]: a `div` with `mix-blend-mode` makes the browser copy the whole canvas every frame for an effect of 6 %.
- The pause look (cool, drained) is one uniform in pass 6, and on Low the shared `greyWorld` uniform of the paint material plus a tinted full-screen `div`.

## 6. World

### 6.1 Coordinates and height

- World axes: x east, y up, z south. From `VISUAL.md` positions (E, N): `x = E - 250`, `z = 250 - N`. The lake surface is y = 0. The valley spans -250 to 250 on x and z.
- `src/world/height.js` is a pure function without Three.js: region base heights as smooth radial and ridge functions, 3 octaves of value noise, flattening discs under camps, circles and buildings, the path's cut. It fills a 513 x 513 `Float32Array` once at load (cell 0.977 m, about 100 ms, *estimate*).
- Everything asks the same array with the same triangle interpolation: terrain mesh, simulation, stroke ray cast, footprint decals, grass, tail solver. There is no second ground.
- Walkability of the ground: slope over 40° or water deeper than 0.5 m blocks walking. Naga: deep water allowed at full speed. Valley edge: a soft push-back over the last 6 m. Movement never asks this alone: it asks `sim.canStand(x, z, actor)`, which also knows the ice (section 17).

### 6.2 Terrain

- 8 x 8 chunks of 62.5 m, drawn as instances of three patch meshes, one per step of 1, 2 or 4 samples (8,192, 2,048, 512 triangles, with skirts of 1.5 m that hide the seams): **three draw calls** on every tier [D]. An instance is only the chunk's offset; the vertex shader reads height and normal from the height texture (`texelFetch`). High: step 1 within 90 m. Low: step 2 within 60 m. Culled on the CPU: 20 to 28 chunks in view.
- Material: six ground textures in one `DataArrayTexture` (1024, on Low 512) plus `rock-paint`. A 512 x 512 RGBA splat map (four weights; two maps for eight layers) is computed at load from region masks, slope and height. Two texture samples per layer, at most two layers per pixel: the shader takes the two strongest weights.
- Far hills: one ring mesh from 500 to 1,500 m, 6,000 triangles, three flat values, no texture.
- **Baked sun map**, R8, 2048 on High, 1024 on Medium, made at load in two steps [D]. (a) The terrain alone: 64 steps per texel over the height texture, growing from 2 to 14 m, in 16 tiles over 16 frames, so that no draw is long enough to trip a watchdog. (b) The occluders of the region layouts, trunks of all 700 birches included, as instanced quads stretched from each occluder away from the sun and drawn with `MIN` blending; a texel is in shade where the ground lies below `top - distance * tan 7°`. A quad is at least one texel wide. Value 1 lit, 0 in shade, 2-texel soft edge. Materials multiply it into `shadow`. Low loads `assets/world/sunmap.webp` (1024, about 100 KB), written by `tools/capture.mjs --sunmap`; it carries a hash of the layouts and `check.mjs` fails when it is stale. Testing 128 occluders at every step, as an earlier version of this file said, would be 8.6 billion tests in one draw.
- Dynamic shadow map: 2048 over 60 m (Low 1024 over 30 m), direction at 22° elevation, texel snapped. The shadow camera draws **layer 1 only** (`shadow.camera.layers.set(1)`; Three.js uses these layers as soon as any bit above 0 is set). Every caster gets layer 1 through `render.caster()`; a level that only casts is on layer 1 alone, so High can show L0 and cast the shadow of L1.

### 6.3 Grass and plants

- Grass tufts are instances of one 3-blade strip (9 triangles near, 3 far) in a ring grid of 8 m cells around the camera. Instance position, size and tint come from a hash of the cell in the vertex shader; height comes from the height texture; density and species from a 512 region map. No per-blade data is uploaded when the player moves: only a list of up to 230 visible cells.
- Tufts shrink to nothing over the last 20 % of the radius, so there is no visible edge. Beyond it the ground texture carries the strokes.
- Heather, bracken, reeds, lily pads, cotton grass and litter: instanced crossed cards from `foliage.png`, scattered at load with a seeded Poisson pattern, about 9,000 in the valley. One instanced mesh per species; its list holds the plants of the chunks within 110 m (Low 60 m) and is rewritten when a chunk enters or leaves.
- Birches: 700 trunks (`InstancedMesh`, 60 triangles, bent slightly) and 6 leaf cards each; beyond 90 m one card per tree. Two draw calls per level of detail.
- Bend and burn: a 256 x 256 RGBA8 texture covers 64 m around the party (bend x, bend z, burnt or frosted, flattened), written by effects as small quads each frame and fading. It replaces per-spell grass code. On Low it is 128 and holds only burnt and flattened.

### 6.4 Ruins and props

- All props are converted to one format (section 7) and share one 1024 atlas plus `rock-paint`. Walls, pillars, rubble: `InstancedMesh` per piece. Abbey, tower, Wether Gate, Cinder Hall, Harkstones, Marrowhold: assembled at load from the pieces of `props.glb` and code-made blocks by the region file, then merged per landmark into at most three meshes. There is no `landmarks.glb`. The far version, under 400 triangles and visible across the valley, is its own file `regions/<id>.far.js`: P05 writes simple ones for all seven regions, P14 overwrites the same files. Neither KayKit nor Tevy has a tent, a waystone or an anchor spike; P03 makes those three in Blender.
- The Tevy models need Meshopt and KTX2 decoders. They are converted once, offline, to Draco + WebP in headless Chrome with Three's exporter; the game ships no KTX2 or Meshopt decoder. If the conversion takes more than an hour, the KayKit pieces replace them [D].
- Collision is never read from meshes: each region lists circles, boxes and segments by hand (`src/world/layout/*.js`), the same lists that feed the sun map.

### 6.5 Water

One plane mesh of 160 x 130 m with the lake outline cut in the shader by depth (`-height`). Colour: sky gradient sampled along the mirrored view ray and smeared vertically by the brush texture; body colour by depth; a sun streak; foam strokes where depth is below 0.12 m, moving with two scrolling noise samples. Mirrored silhouettes within 6 m on High and Medium: the party's L2 meshes (on the same skeleton, 7.2) drawn upside down in one flat dark colour, clipped at y = 0, at most four draw calls. Surfaces made by spells (puddles, sheets, ice) are decal meshes with the same shader and their own outline.

### 6.6 Sky

A dome of 600 triangles, unlit shader: four-stop gradient per region (blended over 40 m), sun disc with glow, two scrolling samples of `sky-clouds.webp`, then the ritual slots: global tint and darkening, one swirl (centre, angle, eye radius), two bodies (direction, size, texture, corona), one night window (direction, radius). Siphon threads: four camera-facing strips of 64 segments, width clamped to 1.5 px.

## 7. Character export

Sources stay read-only: `L:/Work/ai_projects/asset-pipeline/candidates/elemental-sorcerers-20261231/{werewolf/Werewolf,minotaur/Minotaur,naga/Naga}.blend`, opened with `--factory-startup --disable-autoexec`, never saved. Everything is made by scripts in `tools/blender/` and can be repeated.

SHA-256 on 2026-12-31: Werewolf `C74BCA22512B3DD80848A6A7930AD7F57E5A2CF92C3BD8AA473121B9317CA8CE`, Minotaur `9A4687DCDD5E8B2BCB5F651555509C3CF797F86A3BE8320E0C3DD8A3E31B2606`, Naga `AF9D68E393C52E8A4CAC649C03B63D1B145C5A62D0C8A7AAFDB46668168DB38A`.

### 7.1 Facts about the sources

Every vertex has at most four influences. One UV map each. Height, bones and triangles:

| | Body | Hair or crest | Outfit | Tail | Bones |
|---|---|---|---|---|---|
| Wolf | 51,174 | 18,240 (433 card pairs) | 22,306 | | 99 |
| Minotaur | 46,266 | 25,552 (623 pairs) | 29,844 | | 98 |
| Naga | 47,336 | in the body | 43,388 | 8,164 | 207 |

### 7.2 Levels of detail

| Level | Wolf | Minotaur | Naga | Maps | File size (Draco 6, WebP q85), measured |
|---|---|---|---|---|---|
| L0 | 91,720 | 101,662 | 98,888 | 1024 | 1,472, 1,717, 1,610 KB |
| L1 | 28,456 | 29,600 | 25,999 | 512 | 606, 647, 633 KB |
| L2 | 12,179 | 12,572 | 10,498 | 512 | 436, 460, 526 KB |

- Bodies: collapse decimation with vertex-group protection of face, hands and feet (weight 0.35). Outfits: collapse. Tail: un-subdivide around, never along, so all 26 bones keep a ring of vertices.
- Hair: collapse destroys cards. Drop whole pairs instead, largest first kept, and **widen the survivors** by `sqrt(pairs / kept)` across the card (at most 1.8). Kept: L1 45 %, L2 22 %. The trial export did not widen yet and the manes looked thin.
- **L1 and L2 are one mesh each** [D]: body, hair, outfit and tail merged into `<kind>_all` with one 1024 atlas of 512 cells per map; the flags of the paint material (coat, alpha test) are told apart by the masks. Only L0 keeps separate meshes. That is what makes four characters four draw calls on Low and one shadow call each on every tier.
- L1 and L2 share that atlas (put into the L1 file; the L2 file has no images and gets the L1 materials at load). That saves about 1 MB on the phone.
- **One skeleton per character**: all three levels have the same bone names, the same order and the same inverse bind matrices; the self-test compares them. The avatar makes one `Skeleton` and binds the `SkinnedMesh` of every level to it, so the pose, the springs and the tail are computed once although High shows L0, casts the shadow of L1 and mirrors L2 in water.
- The sizes above were measured before the merge and without the attributes of 7.4.
- Sockets `Cast_L`, `Cast_R`, `Cast_Chest` are bones; export with `export_def_bones=False`.
- Skin matrices go through a bone texture; 207 bones are no problem. `MAX_VERTEX_TEXTURE_IMAGE_UNITS` must be at least 4 (measured 16 on desktop).

### 7.3 Textures

- The mask maps are Unity style (R metal, G occlusion, B empty, A smoothness). Bake to glTF ORM: R = G, G = 1 - A, B = R.
- Colour and ORM and normal: WebP, quality 85, 80 and 90. The minotaur's emission maps (skin and outfit) are kept at 512.
- Wolf coat mask: a separate texture `wolf_coat.webp`, 1024, lossless: R veins, G iris, B fur (1) or not fur (0). Three separate channels, because codes such as 0.5 and 1.0 in one compressed channel bleed at the borders (`VISUAL.md` 5.1 proposed that) [D].

### 7.4 Vertex attributes

glTF custom attributes, float, exported on all levels. **Names in lower case**: `GLTFLoader` lower-cases them, and a shader that declares `_CHEST` reads zeros without an error. The self-test of P02 loads each file in Three.js and checks that every attribute exists and spans 0 to 1 (`_maneh`: 0 to 4).

| Attribute | On | Meaning |
|---|---|---|
| `_chest` | wolf, Magister | rest distance from the `UpperChest` bone along the body, 0 to 1 (`aChestDist`) |
| `_manet` | wolf hair | 0 at the root of a card, 1 at its tip (`aManeT`), from the card's own UV direction |
| `_maneh` | wolf hair | mane tier 0 to 4 from the root's rest height, 1.75 to 2.25 m |

`_chest` is a distance over the mesh's edges (Dijkstra from the chest), not a straight line, so the front does not jump from the chest to a hanging hand. Outfit vertices take the value of the nearest body vertex.

## 8. Motion

### 8.1 Retargeting, offline

UAL1 and UAL2 (CC0) go onto each rig in Blender with `reference/retarget-map.json`: world rotation `Wt = Ws * inverse(Ws0) * A * Wt0` per mapped bone, pelvis translation times `hipsScale` (wolf 1.309, minotaur 1.484, naga 1.418 with weight 0.25). Never copy bone translation or scale. The map file suggests doing this at load; doing it offline costs nothing at start and lets a person fix a clip by hand [D].

After the bake a script plants the feet: for each stance (foot speed under 0.15 m/s at the source) two-bone IK holds the foot. The wolf and the minotaur are digitigrade in the mesh but plantigrade in the rig (`Foot`, `Toes`), so the retargeted foot rotation is kept.

### 8.2 Clip files

`assets/chars/<kind>.clips.json` (names, length, loop, layer, events, ground speed, offsets) and `<kind>.clips.bin`. Track data: quaternions as 4 x int16, 30 samples per second for clips under 1 s and 15 for loops; pelvis position as 3 x float32. Tracks that never leave their rest value by 0.5° are dropped. Party character about 60 s of clips: 0.35 to 0.5 MB each (*estimate*); an enemy 0.2 to 0.3 MB.

### 8.3 Where each clip comes from

Names, lengths and layers are the table in `ARCHITECTURE.md` 8.8, which is the content of `data/clips.js`.

| Contract clip | Source |
|---|---|
| `idle` | Wolf Idle_Loop with a hunch pose offset; minotaur Idle_Shield_Loop, arms lowered; naga upper body of Idle_Loop at 40 % |
| `walk`, `run` | Walk_Loop; Jog_Fwd_Loop (wolf: a 14° forward lean and bent arms as offsets; minotaur: head low, rate 0.75) |
| `basic_1`, `basic_2` | wolf Zombie_Scratch cut into two halves, sped to 0.35 s; minotaur Melee_Hook and a hand-keyed stamp; naga keyed |
| `throw_overarm`, `flick`, `push_both`, `shove` | OverhandThrow; Spell_Simple_Shoot mirrored; Push_Loop upper body; Pistol_Shoot upper body, hands open |
| `sweep_low`, `whip`, `clap_overhead`, `circle_overhead`, `stomp_rake`, `lift_palm`, `fist_pull`, `beam_hold`, five `shift_*` | **hand-keyed**, 3 to 6 key poses each, authored as pose tables in Blender Python and interpolated with overshoot |
| `mob_glissade`, `mob_quake`, `mob_phoenix`, `mob_bolt_*`, `mob_rift_*` | Slide_Start as a base for the crouch only (UAL's slide is seated), NinjaJump_Start, Idle, Land; the rest keyed |
| `maul_cleave`, `horn_charge`, `slag_heave`, `kiln_roar`, `bulwark_*` | Sword_Heavy_Combo part 1; Shield_Dash; OverhandThrow two-handed; keyed; Shield_OneShot |
| `hit`, `stagger`, `knockdown`, `fall`, `rise` | Hit_Chest and Hit_Head as additive; Idle_Shield_Break; Hit_Knockback; Death01; LayToIdle |
| `swim` | Swim_Fwd_Loop; naga keyed |
| `ritual_*` | Fixing_Kneeling's kneel for `ritual_plant`; the rest keyed |
| Naga `rear_up`, `tidehook`, `riptide`, `riptide_ride`, `mirrorpool`, `pour`, the eight `constrict_*` | keyed, upper body only; the tail is code |
| Ashen | Sword_Dash (`lunge`), Sword_Block (`block`), Sword_Heavy_Combo (`overhead`), TreeChopping_Loop (`sweep`), Spell_Simple_* (`bolt`, `hex`), Farm_PlantSeed (`ritual_plant`); reactions as above under the same names |

A keyed clip is a table `{time: {bone: [x, y, z degrees]}}` in a rest-aligned frame, so it can be reviewed and changed in text. Every keyed clip is rendered to a contact sheet of eight frames and looked at before it is accepted.

### 8.4 Pose sampler and layers

Three's `AnimationMixer` blends by weight and has no bone masks, so a full-strength cast would still be averaged with the run. An own sampler (about 300 lines) works on flat arrays: 4 floats per bone, no allocation.

Order per frame:

1. **Base**: blend of `idle`, `walk`, `run` by speed, phase-locked to the distance travelled. Playback rate = speed / (ground speed of the clip).
2. **Full-body action**: `stagger`, `fall`, `mob_*`, `ritual_*`. Replaces the base with a fade of 0.06 to 0.15 s.
3. **Upper-body action**: casts, `ward_hold`, `basic_*`. Mask 1 on Chest, UpperChest, Neck, Head, both arms; 0.5 on Spine; 0 on Hips and legs. The legs never know that a spell was cast [U].
4. **Additive**: `shift_*`, `hit`. Added on top of 3 with the mask Spine and above, so shifting works during a cast, a run or a mobility spell [U].
5. **Code**: turn towards aim, look-at of the head (at most 70°), breathing, foot planting on slopes (two-bone IK, High and Medium).
6. **Springs** (8.6), then the **tail** (section 10).

Speed-up: casts are time-warped so that the clip's `release` event falls exactly on the simulation's cast point, whatever Cadence has done to it.

**Moving one way, aiming another.** No strafe clips exist. The simulation gives two angles: `yaw` (where the body faces) and `moveYaw`. The hips turn towards `moveYaw`, at most 100° away from `yaw`; Spine, Chest and UpperChest turn back by a third each. Beyond 110° the legs face the opposite way and the walk or run plays in reverse at up to 3 m/s.

### 8.5 Root motion

None. The simulation owns every position. Clips are in place. A mobility clip is stretched to the spell's duration.

### 8.6 Secondary motion

Damped rotational springs on bone chains, 60 Hz sub-steps, world-space target from the parent, gravity, wind, and one collision capsule for thighs:

| Chain | Bones | Stiffness, damping |
|---|---|---|
| Mane back and sides | 3 + 4 | 90, 9 (Storm x 1.6, Stone x 3) |
| Skirt strips | 8 x 3 | 60, 7, pushed out by two thigh capsules of 0.14 m |
| Naga crest | up to 14 x 4 | 40, 5 |
| Naga skirt, charms, censer, earrings | per rig | 45, 6 |

Party High: all chains. Low: every second frame, crest and skirt tips copied from their parents. Off beyond 25 m. After a teleport (Boltstep, Riftwalk, load) all springs are reset to their pose, or they whip across the screen.

## 9. The coat [U]

### 9.1 Shader

A patch of the paint material (section 4) in `src/chars/coat.js`, with `v` the painted value of the base colour:

1. `v` is stretched: 5th and 95th percentile of the fur (measured 0.36 and 0.81) map to 0 and 1.
2. Ramp per attunement: shadow at 0, body at 0.55, highlight at 1. The three colours and the extremity colour sit in a 5 x 8 texel data texture, indexed by element.
3. `old = coat(uFrom, v)`, `new = coat(uTo, v)`; `k = smoothstep(uFront - 0.03, uFront, _chest + (brush - 0.5) * 0.06)`; colour = mix(new, old, k). The edge is emissive where `k` is between 0 and 1, 5 cm wide or 3 px, whichever is larger (`fwidth`).
4. Fur only where the mask's B is 1. Claws, nose, pads, gums and tongue keep their own colour, darkened towards the coat's shadow colour by 25 %.
5. Veins: mask R times the attunement's emissive colour and pulse. Iris: mask G.
6. Afterglow: the front stops at 0.72 (elbows, mane tips) and creeps to 1 over 1.2 s, or in 0.1 s when a spell has used it. Cadence: `_maneh < uCadence` lights a tier.
7. Storm moves the front in four steps, Stone in patches (a cell noise decides the order), Void with a noisy ink edge: one `uFrontMode`.

All of these uniforms are set by the avatar from `ActorView.shift`, `afterglow` and `cadence`; no effect writes them, or the two would fight. The same shader colours the Magister's robe with his own table. The kilt keeps its colours; the glyph quad on its front tab is a separate small emissive mesh.

### 9.2 Making the mask

The rule `R - max(G, B) > 0.06` alone also marks claw roots, pads, ears and tongue. The bake does this:

1. Candidate: `R - max(G, B) > 0.06` and `|G - B| < 0.045` and `R > 0.45`.
2. Keep only the UV islands of head, torso front, torso back, neck, upper arms and thighs. Claw, finger, foot, ear, mouth and eye islands are excluded by name of their dominant bone and by a hand-written list of islands in the script.
3. 3 px median, then a soft edge of 1.5 px.
4. Iris: the two islands of `Eye_L` and `Eye_R`; the disc inside each is found by its rose colour.
5. Not fur: the warm islands (`R - B > 0.14`), pads and mouth from step 2.

Accept by eye on a render of the neutral coat with the mask in red, front and back.

## 10. Naga

### 10.1 Measured tail

26 bones, 6.51 m, each 0.21 to 0.26 m, first bone under `Hips`. The tail is not 0.30 m thick everywhere: radius 0.14 m at the hips, 0.19 m at bone 8, 0.13 m at bone 12, 0.195 m at bone 20, 0.04 m at the tip. **The bones' rolls are inconsistent**: the belly points in a different local direction on almost every bone. The export stores per bone `length`, `radius` and `bellyAngle` in `assets/chars/naga.tail.json`. The measured angles are smooth enough for bones 1 to 21; for 22 to 26 the solver carries the frame on from bone 21 (parallel transport), because the measurement there is noise and twisted the tip.

Belly angles in degrees around the bone's Y axis, bones 1 to 21: 89, 88, 86, 91, 81, 40, -82, -80, -161, -165, -80, -93, 162, -179, 163, -105, -103, -25, -35, -11, -28.

### 10.2 One solver, four curves

`solveTail(curve, out)` takes any curve as a function of arc length and lays the 26 bones on it by chord length: bone Y along the chord, belly towards the curve's "down" vector. It writes world rotations, then converts to local. The curves:

| Curve | How it is made |
|---|---|
| **Trail** | The hips' past positions every 0.1 m, in a ring of 80. The tail samples it at its own arc length. Add the wave `0.25 m * sin(2π (s / 2.2 - phase))` sideways, growing from 0 at the hips to full at 1.5 m; phase runs with ground speed. Height = ground + radius of the bone |
| **Rest** | One and a half loops of 0.55 m radius beside and behind her, tip outside. Built from the trail's last point so that it winds up in 0.6 s |
| **Column** | For casting (`rear_up`) and planting: hips at 1.6 m, an S down to the ground, then Rest or, in a ritual, one turn along the core's edge |
| **Helix** | Constrict, 10.3 |

Blends between curves mix the two solved sets of joint positions with a smooth 0.25 to 0.6 s weight and then restore bone lengths by one forward pass. Pops cannot occur because positions are blended, not angles.

Hips height is a spring (1.3 m slow, 1.0 m fast, 1.6 m rearing, water surface - 0.2 m swimming). Torso has no bob.

### 10.3 Constrict [U]

Inputs from the victim's data: body radius `r`, coil top `yTop` (under the shoulders), allowed lift. Axis: the victim's root, vertical. Working values, all from the trial with the real mesh:

```
Rt   = 0.19                      // tail radius used for clearance
R    = r + Rt                    // helix radius (centre of the tail)
hipsY = min(1.50, yTop + 0.12)   // her hips; the skirt hem must reach the coil below
hips = behind the victim, R + 0.40 from the axis
start = 38 degrees past the hips, y = yTop + lift
entry = Hermite curve from the tail's root to start, tangent scale 0.45
flat = 360 degrees (2 loops) or 200 degrees (1 loop) that stay on the body
pitch on the body = 0.38 per loop (2 loops), 0.10 over the flat part (1 loop)
then a smooth descent to the ground; over the last 150 degrees the radius widens by 0.40
the sweep always ends under her skirt; the rest of the tail lies on the ground in a curve
sense: anticlockwise seen from above
```

| Victim | r | yTop | R | Loops at normal length | Tail left on the ground | Largest bend per joint | Lift |
|---|---|---|---|---|---|---|---|
| Bowman, Hexer, Ritualist | 0.20 | 1.38 | 0.39 | 2 | 0.61 m | 38° | 0.18 |
| Reaver | 0.25 | 1.42 | 0.44 | 1; 2 with 8 % stretch (*estimate*) | 2.55 m; 0.4 m | 34° | 0.18 |
| Brute | 0.52 | 1.85 | 0.71 | 1 | 0.94 m | 22° | 0.05 |
| Magister | 0.27 | 1.70 | 0.46 | 1 | 2.43 m | 32° | 0.12 |

The coil table in `VISUAL.md` 10b.3 (2, 1¾, 1, 1½ coils with 1 m on the ground and 0.3 m of lift) does not fit the model: the way down from the chest to the floor alone takes 1 to 1.5 m of tail. The picture to aim for is unchanged: chest and hips bound on slim victims, one tight loop on big ones, a long brace of tail on the ground.

**Choosing the number of loops** (`fitCoil`, pure, also used by the preview): try 2 loops at stretch 1.0; then stretch up to 1.08; then an anchor of 0.3 m instead of 0.4; then 1 loop with the same three steps; if one loop does not fit (R above about 0.95 m) use the **arm grapple**: hips behind the victim, half a turn of tail at its thighs, both arms around its chest. The rules do not change with the picture: the simulation's hold is the same in all cases.

**Phases.** From the start of the strike to the end of the release she has the status `holding`: no move, cast or stance; allowed are the bite, her ward and slot 3 again, which lets go. While the hold exists, push, pull, lift and knockdown do nothing to holder and victim; damage, statuses and stagger count as always (Deadfall deals its damage in place, a stagger tears her off) [U: she is immobile, he is held].

| Phase | Time | Simulation | Presentation |
|---|---|---|---|
| Wind-up | 0.12 s | rooted, target locked | hips sink, body in an S |
| Strike | 0.13 s | root moves up to 5 m; hit test is a capsule of 0.6 m | trail curve with the tail tip fixed where it was |
| Miss | 0.5 s | status `exposed`: +25 % damage taken | lies stretched, then Trail |
| Wind | 0.4 s | `hold` begins, victim `bound`; a Tide hit without damage puts Soaked on it | curve blends from Trail to Helix; the sweep angle grows from 0, so the coil visibly runs around the body; the lift is applied in the last 0.15 s |
| Squeeze | every 0.5 s | crushing damage, `element: null`, tags `impact` and `squeeze` | R shrinks 12 % in 0.08 s and returns to 2 % tighter; bones scale x and z 1.08 in a pulse that runs from tip to hips at 10 m/s |
| Release | 0.4 s | victim free after 0.6 s | the wind backwards from the top; blend to Rest |
| Torn off, staggered | 0.5 s | she is thrown 2 m | helix radius grows to 1.4 R in 0.12 s, then Trail |
| Victim dead or shattered | 0.3 s | hold ends | radius pulse outwards, then the coils sink; the victim's body slides down inside them |

Interruptions can come in any phase. Each phase stores the solved joint positions of the last frame, and the next curve blends from them, so no phase needs to know its predecessor.

The victim's avatar plays `bound` with arms pinned, is lifted by `lift`, and arches on each squeeze (from `HoldView.lastSqueeze`). Coil contact is checked in the presentation only: the solver samples the victim's silhouette radius at five heights (from data) and uses the largest within each half loop, so the tail never sinks into a pauldron.

On uneven ground the axis stays vertical; the floor part follows the height field.

## 11. Heron

- Same `Avatar` interface as the skinned characters (`ARCHITECTURE.md` 7). Built in code from the build sheet in `VISUAL.md` 10.1: a tree of `Object3D` joints with the bone names of the interface.
- Drawing: all rigid parts are merged into **one** `SkinnedMesh` with one bone per part (weight 1) [D]. About 95 joints, under 3,000 triangles, one draw call plus one for the lantern panes. It counts as "no skinned character": every part stays rigid. Flat normals, vertex colours, two-sided blades by `gl_FrontFacing`.
- Clips are functions `(t, pose) -> joint angles`, registered under the shared clip names with the same lengths and events. Blade fans are driven by one number, `wingOpen` (0 to 1), and an 8 ms delay per blade.
- Head lock: during a stalking step the head's world position is held for 60 % of the step; the five neck joints are solved by FABRIK (3 iterations).
- Later replacement: put `heron.L0.glb` with the same socket and clip names into `assets/chars/` and change one line in `src/chars/kinds.js` from `heronPlaceholder` to `skinned`. Nothing else may know which one is used; a test loads both paths with the wolf's model standing in.

## 12. Ashen

Six bodies, built in Blender from CC0 parts on the 65-bone UAL skeleton (paths in `reference/asset-scout.md`), so UAL clips play without retargeting; only proportions change. Faces always hidden.

| Type | Body | Added in Blender | Weapon | Height scale |
|---|---|---|---|---|
| Reaver | Male_Peasant | iron helm (lathe with a slit), fur collar (24 cards), short cloak (3 bones) | bearded axe (KayKit axe with a longer beard), round shield of 0.8 m with an eight-spoke wheel | 1.00 |
| Bowman | Male_Ranger, hood pulled to a peak | quiver, cloth over the mouth | `bow.glb` | 0.97 |
| Brute | Male_Peasant, arms x 1.25, legs x 0.9 | one pauldron of 0.6 m, small helm sunk between the shoulders | grave slab on a chain-wrapped haft | 1.38 |
| Hexer | Female base with Female_Ranger, trench coat | high collar, blank mask with one slit | iron staff with a caged orb | 1.00 |
| Ritualist | Male_Ranger with trench coat, hem lengthened | iron ring of 0.9 m behind the head | carving staff | 1.05 |
| Magister | arcane heroine body, shoulders x 1.12, chest flattened, layered robe | circlet with two prongs, mask, five orbs (separate nodes `Orb_frost` ...) | staff | 1.27 |

- To fit the style: base colours are rebuilt, not reused. Each texture is reduced to four values with a 6 px median, tinted from the palette of `VISUAL.md` 9.1, and multiplied with brush strokes. One 1024 atlas per type, 512 on Low; ORM at half that size. Then the same paint material.
- Levels: E0 16,000 to 22,000 triangles (High, at most 4 within 12 m), E1 6,000, E2 2,500. In E2 the weapon is baked into the gear mesh, so an enemy is two draw calls.
- Element colours of casters are a uniform (slit, hands, orb, sash), not textures. The Magister's robe uses the coat shader.
- Strafe and bow draw are code on top of the clips, as the scout describes.
- Deaths: `fall`, wither (dissolve by brush threshold while leaves fly) and shatter (mesh hidden, shards from the pool).

## 13. VFX

### 13.1 Kernel

Effects never decide anything. They are started by simulation events and read the snapshot. The kernel offers a small set of modules; a recipe is a function that calls them. Each module is one draw call (two at most) for all its instances.

| Module | What it draws | How | Pool High / Low |
|---|---|---|---|
| `particles` | sparks, embers, drops, motes, needles, petals, flakes, dust | one instanced quad buffer per blend mode (additive, alpha). Birth data written once (position, velocity, time, life, size, colour, atlas cell, gravity, drag, mode); motion is computed in the vertex shader. Atlas steps at 12 fps | 12,000 / 4,000 |
| `cards` | smoke, steam, mist, flames, glow cards, light shafts | instanced billboards with brush erosion, CPU-updated positions | 400 / 120 |
| `ribbon` | trails, whips, ropes of water, sheaths, ritual line, mana threads | strips of 32 points in one buffer, texture along the length | 40 / 16 |
| `bolt` | lightning | polylines of 8 to 24 kinks with forks, rebuilt each 1/30 s while alive | 40 / 16 |
| `ring` | shock rings, prime rings, ground pulses, wards' ground arcs | instanced flat ring following the ground, two colours, angle range, teeth | 96 / 40 |
| `decal` | scorch, rime, cracks, puddles, tells, previews, residue | two instanced grid patches draped on the height field in the vertex shader: 12 x 12 vertices up to 6 m, 48 x 48 above; shape by signed distance (disc, capsule, sector, ring, polygon layer) | game 26 / 26, looks 48 / 12 |
| `chunks` | stones, ice, slabs, slag, turf | instanced meshes, ballistic path in the vertex shader with one bounce on the height at the landing point | 600 / 180 |
| `growth` | spikes, ice teeth, reeds, crystals, slabs, wedges | instanced meshes with rise, overshoot and sink; solid pass, casts shadows | 400 / 200 |
| `shell` | wards, frozen shells, stasis sphere, heron's feathers | ellipsoid with six pattern shaders in one program | 24 / 14 |
| `wall` | Bulwark, ritual wall of light, fronts, waves | ribbon wall extruded along a curve | 12 / 6 |
| `beam` | Eclipse, Pour, hairlines | camera-facing tube with inner core and rings | 8 / 6 |
| `light` | glow at emitters | up to 2 real point lights on High, else ground glow decals | |
| `screen` | flash, darken, lens, camera shake | uniforms of the output pass; CSS on Low | |

**Decals.** Two pools [D]. The game's decals (tells 8, zones 16, previews 2) are never evicted and never scaled down: they are the first thing `VISUAL.md` 15 protects, and some of them hurt. Decals for looks (scorch, residue, prints) replace the oldest. If a rule would open a 17th zone, the simulation ends the oldest zone of the same owner first, so a surface without a picture cannot exist. Polygons (fields, drawn lakes, Dwell zones, a Ritualist's footprint) share a texture array of 8 layers of 128 x 128 R8, one per live polygon, clamped at 4 m of distance; the distances are computed in a small fragment pass from the points, not in JavaScript. A patch samples the height at the terrain's current step at that place, is lifted 3 cm and uses `polygonOffset(-2, -2)`; with cells of 0.83 m on a 40 m field it stays on the ground at a crease, which 3.6 m cells did not (up to 0.4 m off). On High and Medium footprints above 6 m are projected through the scene's depth texture instead.

**Shapes stay when counts fall**: a recipe asks for a count and an importance (1 to 4); the kernel scales counts by tier and load, never below 30 %, and drops importance 1 first.

### 13.2 Recipes

- A recipe is registered under a key: `spell:<id>`, `react:<id>`, `status:<id>`, `zone:<kind>`, `shift:<element>`, `ward:<element>`, `break:<element>`, `basic:<kind>`, `tell:<shape>`, `cata:<id>`, `seat:<element>`, `ambient:<id>`, `event:<type>`. The registry is filled by the files in `src/vfx/recipes/`. A missing key draws a plain ring in the element's colour and logs once.
- A spell recipe has up to four parts called by events: `tell`, `travel`, `impact`, `residue`. Travel parts are attached to a projectile, zone, beam or actor id and follow the snapshot.
- Afterglow needs no recipe per pair: `sheath(old, core)` wraps any travel part with one of five sheaths.
- Heron effects take a `side` (`life` or `death`) and a `strong` flag and use the same feathers, reeds and light with a different curve and colour, never different modules.
- Bodies in primes: the avatar shades its body itself (section 4). Status recipes only own the attachments (shell, drips, flames, feathers) from the pools.
- **Ambient** [D]: `ambient:<region>` (40 falling leaves in Silverholt; 200 embers in the Sear, 60 on Low; snowfall in the pass), `ambient:anchor` (ash rising within 60 m of an unbroken anchor), `ambient:ashen` (6 flakes per second each) and `event:footstep` (prints, 20 s in the Sear's ash, from the pool for looks). They start from `snapshot.region`, the anchors and the actors, never from an event, and share 300 reserved particles on Low (High 900).
- Local fog (FogBank, Steamburst, Whiteout) is `render.sky.fogVolume(slot, ...)`: two spheres in the `attuned_fog` chunk, so that Low, which has few cards, still shows fog.
- Every recipe must finish by itself. The kernel kills a handle 10 s after its owner is gone and logs it.

### 13.3 Cost per effect

| Class | Particles | Cards, ribbons, bolts | Decals | Life |
|---|---|---|---|---|
| Basic attack | 20 | 1 | 0 | 0.4 s |
| Tactical spell | 150 to 300 | 4 | 1 to 2 | 1 s + residue |
| Reaction | 200 | 6 | 1 | 0.8 s |
| Shift | 120 | 4 | 1 | 0.7 s |
| Ward, held | 0 | 1 shell, 1 ring | 0 | |
| Cataclysm | 4,000 (Low 1,500) | 40 (Low 12) | 6 (Low 2) | 3 to 8 s + residue 20 to 60 s |

While a cataclysm plays, other effects of importance 1 and 2 are cut to 40 %.

### 13.4 Hit stop, shake, slow motion

Presentation only. `avatar.freeze(0.04 to 0.08)` stops that avatar's pose and holds its drawn position, then catches up in 0.05 s. Shake rotates the camera with noise, limited to 0.6°, off with the "reduce motion" setting. The slow motion of a strike (0.25 s at 0.3 x) is `clock.slow(0.3, 0.25)`: it scales how fast real time feeds the simulation clock; the simulation itself has no slow motion, so results do not depend on it. The clock is made first at boot and handed to `render` and `vfx`, the only two that may call it.

## 14. Rituals

### 14.1 Combination

Pure function `combine(sigils, casterKind)` in `src/sim/ritual/combine.js`:

1. Count sigils per element (for the heron per side). Dominant = highest count, ties to the first inscribed. Undertone = second highest, same tie rule; none if only one element.
2. Five different elements: `confluence`. Naga: `spring_tide`. Heron: `|life - death| <= 1` and at least two sigils: `the_turning`; else the larger side: `last_autumn` or `second_spring`. Otherwise look up the unordered pair in `data/cataclysms.js`; the record keeps which one is dominant.
3. Behaviour from counts: `strike`, `bind`, `dwell`, `echo` (0 to 5).

| Quantity | Formula (all constants in `data/tuning.js`) |
|---|---|
| Size factor | `1 - 0.12 * (5 - n)` (0.52 with one sigil, 1.0 with five); Ashen x 0.6 |
| Damage at reference area | `45 + 40 * strike + 14 * (n - strike)` |
| Area factor | `clamp(sqrt(120 / area), 0.55, 1.7)` |
| Bind | hold of `0.8 + 0.7 * bind` s, kind by dominant element |
| Dwell | zone of `8 * dwell` s, 12 % of the damage per second at one Dwell, +4 % each |
| Echo | `echo` repeats, 0.8 s apart, 60 % damage, reach + 4 m |
| Ink | `10 m * n`; reach 40 m |
| Gathering | `1.2 + 0.325 * (n - 1)` s |
| Heal (heron) at reference area | `25 + 15 * strike` health, times the area factor |

What each of the twenty does beyond its damage is data: the `effects` of its row in `ARCHITECTURE.md` 8.6 (Dead Star stores hits, Null Tempest collapses wards, Second Spring heals, fills wards and revives, The Turning moves life). A row without an effect on health, ward, status or position is a bug.

- **Bind** holds by the dominant element: Frost `frozen`; Storm `rooted` and `silenced`; Void a pull of 4 m to the centre, then `rooted`; all others `rooted`.
- **On the Life side** the four sigils read: Strike = more healing, Bind = longer Mend (5 s + 2 s each), Dwell = a healing meadow (4 health per s to allies in it, 8 s each), Echo = the healing again at 60 %.
- **A strike and primes.** The strike reacts once with **every** prime the victim carries (`DESIGN.md`), oldest first and without the 0.4 s lock: with the dominant element, or with the undertone if the prime is the dominant's own. Only the largest multiplier counts. Then the primes of the row are left on the survivors.

### 14.2 Reading the stroke

Pointer positions go to the ground by marching the camera ray over the height field (steps of 0.5 m, 6 bisections). Points nearer than 0.1 m to the last are dropped. The stroke is a list of (x, z); heights are looked up later. `readStroke(points, count, ritualId)` takes the caster's place, side and sigils from the ritual, because reach, ink, the outer side of a flat Wave and the size of an Ashen footprint depend on them. The `stroke` command with phase `end` runs the same internal function, so preview and strike cannot face opposite ways. A stroke longer than the ink is cut at the ink, also when a sigil is knocked out while drawing. The reading runs on every new point (under 0.1 ms for 100 points):

1. Resample every 0.5 m. `L` = length, `D` = distance between the ends.
2. `L < 1.5`: **Pillar** at the first point.
3. Smooth twice with (1, 2, 1) / 4, ends fixed. This is what makes a hand-drawn line readable; without it the thresholds of `VISUAL.md` fail on jitter.
4. `T` = sum of signed heading changes. Closing distance `snap = clamp(0.08 * L, 1.5, 3.0)`.
5. `D <= snap`, `L >= 6`, `225° <= |T| <= 450°`: **Field**. (A drawn square turns only 270° and loses a few degrees to jitter, hence 225.)
6. Largest distance from the chord `<= max(0.08 * D, 0.5)` and `D >= 0.85 * smoothed length`: **Rift**. Tested before Chain, because jitter on a line looks like small corners.
7. `|T| >= 500°` and the distance from the inner end's centre rises or falls steadily (correlation with the point index at least 0.7): **Vortex**.
8. Corner = local maximum of at least 55° of heading change within a window of 2.5 m. Two or more corners with at least one change of sign: **Chain**.
9. Otherwise **Wave**.

A form is announced after it has held for 0.15 s; release fixes it. Ties cannot occur, because the first rule wins. Measured on 600 strokes per form, jitter 0.05, 0.15 and 0.3 m: at least 100, 100 and 97 % correct. Real fingers are the next test; the thresholds are in `data/tuning.js`.

### 14.3 Footprints

`footprint(form, points, n, echo, size)` returns shapes and a schedule. Hits, preview, decals and cataclysm placement use the same object.

| Form | Shape | Order of strikes |
|---|---|---|
| Pillar | disc, radius `2.5 + 0.5 n` m | at once |
| Rift | capsule chain along the stroke, half width 3 m | runs along the stroke in 0.4 s |
| Wave | the region swept by the curve along its outer normal, 12 m + 4 m per Echo, in 0.8 s. Outer side = the convex side; for a curve with less than 20° of turn the side away from the caster | when the front passes a target |
| Field | polygon (stroke closed); self-crossing strokes use the non-zero rule | at once, visuals from the rim inwards |
| Chain | disc of 3.5 m at every corner and both ends | 0.15 s apart |
| Vortex | disc around the inner end, radius = largest distance | pull for 0.6 s, then at once |

- Area for the damage formula: exact for discs and polygons, sampled on a 1 m grid otherwise. An echo grows the shape by 4 m (offset by distance, not by scaling).
- Hit test: a target is inside if its circle touches the shape in the xz plane and its feet are within 3 m above or 2 m below the ground there. So a footprint drawn over a wall or a ledge follows the terrain, and someone on the tower is not hit.
- Drawing on the ground: the polygon gets one of the 8 distance layers of the `decal` module (13.1), refreshed on the GPU while the line is drawn. Any stroke, any slope.
- Residue that blocks movement (Mountain's Wake, Glacier's Teeth, Lodestone) adds segments to the dynamic collider list for its time. If the party would be walled in, a gap of 3 m is left towards the caster.

### 14.4 Sequence

`planting -> inscribing -> drawing -> gathering -> striking -> done`, all in the simulation with ticks. Shifting works in `inscribing` and `drawing`. The strike's hits are of class `spell` with `tags: ['ritual']` and go through the reaction system as 14.1 says. Planting is refused in water and on ice over deep water (`blocked`).

**What breaks a ritual**, one rule for both sides [D]: any status that blocks `cast` (`bound`, `frozen`, `stasis`, `silenced`), a stagger, a knockdown or death. The party member loses the sigils and is free; a Ritualist also gets the backlash of `VISUAL.md` 9.4 (ring of 4 m, knockdown 0.8 s). Heavy damage (15 or more in one hit past the ward) only removes the last sigil; losing the last one while gathering ends the ritual.

**Cooldown**: when a ritual is released, `ritualReadyAt` = strike time + 14 s. Leaving or being broken costs nothing. `stance` before that time is refused with the reason `cooldown`.

**Cadence at five steps** [D]: when planting ends, one Strike sigil in the attunement he has at that moment is inscribed for free (`free: true` in `RitualView.sigils`; the seat gets the five-coloured rim) and the five steps are used up.

The Ashen use the same machine with their own numbers; their drawing is a scripted stroke at 8 m/s, and `gathering` is their 3.0 s fill.

Cataclysm visuals: each entry of `data/cataclysms.js` names its modules and a time line; the modules of `VISUAL.md` 8.7 map to the kernel (Pillar, Front: `wall`; Debris: `chunks`; Growth: `growth`; Bolts: `bolt`; Precip: `particles` in area mode; Flood and FogBank: draped water and `cards`; sky and light modules: `render/sky` and `PAINT` uniforms).

**A release never compiles a shader.** Three.js puts the number of point lights and the output colour space into a program's key, so three things are needed: the tier's point lights (2, 1 or 0) stay in the scene for ever and only change intensity and place (off = intensity 0, never `visible = false`); `compile()` sets the scene target as the current render target first, holds one hidden object for every material and variant (skinned, instanced, plain) and then calls `compileAsync`; `warm()` draws each of them once and calls `initTexture` for the sky's moon and all effect sheets. `stats().programs` must not change between "Begin" and the end of `bench`.

## 15. Combat simulation

- Pure ES modules under `src/sim/`, no Three.js, no DOM, no `Date`, no `Math.random`. Runs in Node for tests. Fixed tick of 1/60 s. The frame loop accumulates real time, steps at most 5 ticks per frame, and drops the rest. Presentation interpolates between the last two ticks.
- Random numbers: `mulberry32`, separate streams `combat`, `ai`, `world` from one seed.
- Same seed and same commands give the same state hash after any number of ticks.

Order inside a tick: commands; AI decisions (each brain every 6th tick, staggered); act timers (casts, shifts, holds); movement and mobility; projectiles; zones, beams, orbits; hit queue; primes, damage over time, mana, wards; deaths and encounters; publish snapshot.

**Hits.** Everything that can hurt, heal or mark makes a `Hit` (fields in `ARCHITECTURE.md` 5.4) and puts it into a queue. The queue is processed first in, first out; reactions append new hits marked with their cause. At most 4 rounds and 128 hits per tick; what is left waits for the next tick.

Every hit has a **class** [D]. Without it a burning patch or a basic attack would spend the primes the player sets up.

| Class | What | Triggers reactions | Primes |
|---|---|---|---|
| `spell` | impacts of casts; shards of Hail Crown; zaps of Ball Lightning; every tick of Gravity Well and Eclipse; Constrict's first coil and squeezes; an enemy's first contact with a Reedbed (grown under it, walked or dragged in); ritual strikes; hits made by a reaction | yes | yes |
| `tick` | burning ground, slag, Borran's aura, a Reedbed after the first contact, standing in water, electrified water (carries no prime), Dwell zones, damage of statuses | never | only a victim that carries no prime of another element |
| `basic` | basic attacks | never | never |

**Source and victim on the same side** (no friendly fire). Damage, poise, push and pull are ignored. Then: amount = `heal` x 1.4 if the coin is strong x (1 - 0.08 x Wither stacks), clamped to the missing health; apply `mend` or `flow`; cleanse if the spell says so; emit `heal`; done. Wards, immunity and Stasis do not stop it. A fallen ally takes no healing, only a revive. Hernshaw may be her own target with Moult and Stillpoint when no ally is under the cursor [D].

**Source and victim on different sides:**

1. Drop it if the victim is dead or immune (first 0.2 s of a mobility spell).
2. In Stasis: store it, stop.
3. Reaction (section 16) decides multipliers and side effects.
4. Vulnerability: Slagged x 1.25, `exposed` x 1.25, Cracked x 1.10.
5. Ward: absorbs up to its charge. An Ashen ward loses 2 points per point absorbed if the hit's element is its answer (section 16), else 1. **A party ward always loses exactly 1 point per point absorbed** [U: 2 mana per point of health]. The rest goes to health.
6. Poise: Stone and impact fill the bar; full = stagger 0.8 s, which breaks casts, holds, guards and rituals. The bar empties after 3 s without a hit.
7. Prime: applied if some damage passed the ward, or if the prime says `throughWard` (Soaked, Hollow, and every prime of an Afterglow sheath) [D].
8. Knock and pull as velocity with friction, stopped by colliders and, for enemies, by deep water; nothing while `hold` exists.

**Movement.** Circles against circles, boxes and segments; three slide iterations; step 0.35 m; gravity only while airborne. Characters push each other softly.

**Projectiles.** Swept spheres from the old to the new position, tested in this order: Bulwark arc, solids and terrain, wards and bodies. A projectile faster than its own length per tick can therefore not pass through anything. Homing turns at a fixed rate; Magnetised targets bend any enemy projectile's path within 5 m by 180° per second.

**Hold spells** (`input: 'hold'`: Riptide, Stillpoint, Eclipse, Pour). `cast` starts them, `castEnd` ends them; the simulation decides at `releaseAt` whether `castEnd` has arrived. Riptide: arrived = a wave, not arrived = she rides it. Stillpoint waits until `castEnd`, at most 1.5 s. Eclipse runs until `castEnd`, at least 0.6 s and at most 3 s. Pour runs until `castEnd`.

**Orders and pause.** While paused `step()` applies commands and returns without advancing the tick. Up to 3 orders per character: move, attack, cast (signatures too), shift, ward, hold (stand still). A queued hold spell has no finger on it: Eclipse runs 3 s, Stillpoint waits 1.5 s, Pour runs until the ally is full or 2 s, Riptide is a wave unless the order says `ride: true`. An order that cannot run (dead target, no mana) waits 1 s and is dropped with an event. Taking control of a character clears nothing: his orders run until the player gives a direct movement or cast command. When the controlled character falls, control passes after 0.6 s to the next one standing in the order Z X C V, with a `control` event.

**Cooldowns** live per character and spell id, not per slot. All of them tick always, so an attunement that is not active recovers in the background [U].

## 16. Reactions

Data in `data/reactions.js`; one matcher in `src/sim/reactions.js`.

**Matching**, for a hit of class `spell` on a victim of the other side. The first of these that applies decides:

1. **Quench**: a `slagged` victim hit by Frost.
2. **Shatter on ice**: a frozen victim hit by impact or Stone, whatever else it carries.
3. **The newest prime.** Candidates are all reactions whose pair is {element of a prime on the victim, element or `impact` tag of the hit}. The order of the two does not matter. A reaction is never a candidate for a hit that it caused itself (`hit.cause`). The newest prime wins; at equal age the higher `priority`, then the order of the element ids. A prime's age is its **first** application: refreshing or stacking does not make it newer.
4. **The sheath** (Afterglow, below).

One reaction per hit and victim; ritual strikes react with every prime (14.1).

**The lock.** A victim that reacted less than 0.4 s ago does not react. The prime of the hit is still applied, unless the hit belongs to the very cast that caused that reaction: otherwise the second bolt of Cinder Trio would put Burn over the Soaked that the first one made. Two things pass the lock: Quench, which is the second half of Slag (0.23 s apart in `VISUAL.md` 7b.7), and a squeeze whose victim last reacted with Flash Freeze or Quench, so that "the next squeeze shatters" is true at every moment.

**The hint.** `predictReaction(victimId, element, tags, sheath)` runs the same function; `sheath` is by default the caster's current Afterglow, or the element he would shift away from. It ignores the lock.

**Shatter** has three strengths: x 3.0 on a frozen victim, x 1.5 on a chilled one, and x 1.5 when Frost hits a Cracked one that is neither [D]: the hit's own chill counts, so that Stone then Frost reacts like every other pair. It ends chill, frozen and cracked.

**Consumption.** The prime is removed, unless the row says `keep` (Winterkill, Open Wound). The hit's own prime is not applied when it caused a reaction, unless `leaves` says so: a status id (Thaw leaves Soaked), or `own` (the hit's prime is applied as usual). Effects that count something (Wither stacks, remaining burn) include what the hit itself would have applied, so both orders give the same.

**Winterkill** is possible only while the victim does not carry cold and Wither together; it leaves `own`. So Frost on a withered victim chills it, the second and third stack freeze it, and Wither does not run out as long as chill or frozen is on it. Shatter then sprays the stacks.

**Afterglow.** The first spell within 1.2 s after a shift carries `sheath: oldElement`. Per victim: if the core already reacts by rules 1 to 3, that reaction happens and the sheath is ignored for this victim. Otherwise the sheath applies its prime, through wards, and the core reacts with it; here only the pair {sheath, core element} counts, not the impact tag. The sheath counts once per victim and cast (Hail Crown, Eclipse, Gravity Well, Ball Lightning). An earlier version let the sheath prime first and always; then Comet, Arc gave Flashover instead of Fork, because the sheath's Burn was newer than the Soaked that Thaw had left.

**Extra rows** that are not counted among the 21: `quench` (Slagged + Frost: Frozen).

**Wards.** A ward has its owner's element, and each element has **one answer** [D] (`strippedBy` in `data/elements.js`): Frost by Fire, Fire by Void, Storm by Stone, Stone by Frost, Void by Storm. A hit of that element costs an Ashen ward 2 points per point absorbed. The old rule, "any pair in the table", made four of five attunements right and left nothing to read. A party ward is never stripped (15, step 5); what takes points from it without absorbing is Hollow, Blackout and the leak out of combat. For Superconduct the hit passes through the ward and, if it is an Ashen one, also strips its own damage from it. Ward answers show the strip effect, not a reaction.

**Surfaces.** `data/surfaces.js` has its own rules: {surface kind, element} to {new kind, effect}. They are evaluated when one of these touches a zone: a hit area, a projectile's end, a beam, a dash path, **an end point of a chain (Arc, Fork), the landing disc of a blink or strike (Boltstep, Riftwalk)**. Water zones that touch each other or the lake form one body (union-find over zones, updated when a zone starts or ends). Electrified water warns for 0.3 s, then arcs to everyone in the body once.

- **Water makes wet.** Every water surface (`puddle`, `water_sheet`, `mirrorpool`, `tide_lake`, the lake and its shallows) puts Soaked (6 s) on Ashen standing in it, checked every 0.5 s, as a `tick` of Tide, and not within 0.4 s of a reaction. Owner is the maker of the surface; for the lake whoever wet that enemy last, else nobody. The party does not get wet [D].
- **Water beats fire.** `burning` does nothing at a point that lies in a water surface. Phoenix Rush over his own ribbon therefore leaves flames only along the edges of the melted strip, and nobody it soaked is set alight or dried again.

**Mirrorpool.** *Echo* [D]: the next spell an ally casts from the pool is cast again 0.45 s after its first hit, at the latest 1.2 s after its release, from the same place at the same target: half damage, heal and poise, full prime stacks, no mana, no cooldown, no sheath, `echo: true`. 0.45 s is just past the lock, so the echo can finish what the first cast began. What a spell echoes is data (`echo: 'full' | 'landing' | 'none'`): mobility spells only their hit at the landing point, nobody is moved twice; hold spells, Constrict, Obelisk, Kiln Roar, Mirrorpool, signatures and rituals not at all, and then the charge stays for the next spell. *Mist*: allies in the pool are `hidden`. An enemy outside cannot start a tell or a homing shot at a hidden actor; it uses the last place it saw. What is already on its way still arrives.

**Fork** walks targets breadth first within 6 m; every soaked enemy forks once; the visited set belongs to the cast.

**Cadence.** A reaction counts when both sides belong to the wolf: the prime's `owner` and the hit's `src` are the wolf, neither is an echo, and the reaction is one of his ten pairs or uses a Soaked that he owns, from his Thaw or from ice he melted [D]. One step per cast at most per reaction id. Step: +6 mana, casts and shifts last `1 - 0.06 * steps` of their time.

**Attribution** of heals, kills, the coin and AI call-outs uses the same `src` and `cast` id.

**The coin.** The side is decided per effect by the target. A cast that touches both sides turns the coin once, after the cast, to the opposite of the side with the larger total [D]. Echoes do not turn it. It starts on Life (`tuning.coin.start`), so that her first heal is the strong one.

## 17. Mobility, wards, Bulwark

`planDash(actor, spell, aim)` is pure and returns the landing point, the path and a reason if it is blocked. The preview, the AI and the cast call the same function.

| Kind | Terrain and obstacles | Water |
|---|---|---|
| slide (Glissade) | follows the ground, stops before solids and slopes over 40° | crosses; lays ice |
| flight (Phoenix Rush) | 1.2 m above ground, passes over obstacles up to 1.2 m, stops before higher ones | crosses, must not end in deep water: extended up to 3 m to the shore or shortened |
| strike (Boltstep) | needs only a free landing spot within 14 m; searches 1.5 m around it | landing in shallows allowed |
| leap (Quakestep) | parabola of 4.5 m, clears anything lower; roof or wall higher: shortened | landing rule as flight |
| blink (Riftwalk) | through anything; landing as strike | as strike |
| charge (Horn Charge) | as slide; carries enemies until a solid stops it, which staggers them | stops at deep water |
| ride (Riptide) | as flight, 0.8 m high | free, she may end in deep water |
| glide (Crossing) | as flight, 1.0 m high | crosses; landing rule as flight |

The first 0.2 s are immune. From 60 % of the way another attunement's mobility spell may take over with speed and direction.

**Boltstep again.** The primes of all enemies within 2.5 m of the landing point are read **before** its own hit: Soaked or Charged there, or a Ball Lightning of his within 2.5 m, gives another step within 0.6 s. Read afterwards, Fork would have dried the wet ones and Boltstep's own Charge would mark every fresh one. `again.left` starts at 2: three steps in all.

**Standing on ice, and swimming** [D]. `sim.canStand(x, z, actor)`: an `ice_ribbon` or `ice_sheet` there, or `world.walkable`. Whoever is in deep water without ice (the ribbon lasts 5 s, a sheet 8 s), the naga excepted, **swims** at 2.5 m/s: the player steers; without a move command, and under AI, the course is `world.nearestShore`. A swimmer cannot cast, commit or plant; only a mobility spell with a valid landing works, so Glissade is a way out. Ashen in the water are Soaked. Push and pull stop enemies at the edge of deep water, so nothing is lost in the lake.

**Ward.** State: charge, capacity, element, `lockUntil`. Holding moves mana at the commit rate, 2 mana per point exactly; no casting while held. Broken: 1.2 s lock. Leak 2 points per second, 6 s after the last fight event.

**Pour** [D]. Up to 40 mana per second, one to one, and Ysra loses exactly what arrives. If the ally is charging a ward, his commit rate stays the limit and the ratio stays 2 to 1: the first 40 per second come from her, the rest from him. With a full ally, or a full ward and full mana, it costs nothing and shows it. Her own regeneration is 0 while she pours, also in a Mirrorpool, or Pour would be nearly free there.

**Bulwark.** An arc of 100° on a circle of 2.6 m around the aimed point. A projectile path crossing it is found by the segment-circle intersection, then the angle test, then the height (3.0 m above the ground at that point), and only from the outside in. Melee and ritual hits are stopped if the segment from attacker (or the footprint's centre) to victim crosses it. Cost 0.25 mana per point; if Borran's mana runs out in the middle of a hit, the rest passes. First 0.18 s: projectiles return to the sender at 1.2 x speed and belong to Borran. Cooldown 2.2 s from the raise.

## 18. AI

- Each brain scores a short list of options (8 to 14) every 0.1 s and keeps its choice for at least 0.4 s. Scores are products of 0 to 1 curves; weights are in `data/actors.js`. No behaviour tree.
- Shared blackboard per side: threats (projectiles, tells, footprints with their fill time), attackers per target, primes and what would react.
- **Fairness**: at most 2 melee attackers and 2 ranged tells aimed at the player at once, 3 and 3 at the party; the rest circle. Enemies outside the view add 0.3 s to their tell.
- **Companions**: follow in a loose formation (3.5 m behind and beside), stay out of the player's aim line (capsule of 1.2 m), prefer spells that complete a prime. Call-out through an event.
  - **Reserved primes** [D]: a prime that the controlled character owns, or that Ysra put on the controlled character's target, is reserved for 3 s. A companion may complete it only if the reaction leaves a prime the wolf can use, or if the controlled character is not the wolf or has the victim out of range. Everything else is free. Squeezes of Constrict are exempt. Without this the companions spend the Soaked the player is about to fork.
  - Minotaur: Bulwark against the biggest threat within 14 m, reaction time 0.25 to 0.45 s, aim error 6°, holds back when mana is under 15.
  - Naga: Pour under 30 % mana; Mirrorpool under a wolf who has stood for 1.5 s; Tidehook on stragglers and on targets the wolf aims at in Storm or Frost; Constrict on casters, first on a Ritualist, only if no blow over 20 damage will reach her within 1 s.
  - Heron: raise the fallen, then heal below 50 %, else the side the coin shows; Stillpoint on targets below 35 %.
- **Movement**: steering with whiskers against colliders; if a goal is not in line of sight, A* on a 2 m grid (250 x 250 cells, at most 4,000 expansions per request and one request per tick). A companion more than 35 m away while no fight is on is moved behind the camera.
- **Ashen**: ranges and timings from `data/actors.js`; the Ritualist looks for a spot 12 to 20 m from the party behind Brutes, aims at the party's centre plus 0.6 s of its velocity. The Magister runs three phases as a small script on top of the Hexer's and Ritualist's options and picks the element that reacts with what the party carries.

## 19. Audio

Web Audio with plain nodes, no samples, no worklets. Started on the first key press or touch.

- `engine.js`: buses (ambience, world, HUD, music), ducking gain, one convolver (2.2 s impulse, made at start in an `OfflineAudioContext`), limiter, three noise buffers of 2 s. Voice pool 48, phone 24, with priorities as in `VISUAL.md` 13.4; the oldest voice of the lowest priority is stolen with a 10 ms fade.
- `voices.js`: eight generators cover every recipe: `noise(filter, envelope)`, `tone(partials)`, `sweep`, `fm bell`, `grains`, `thump`, `whine`, `drone`. A recipe is data: a list of generator calls with times. Effects that repeat often (basic attacks, clicks, footsteps) are rendered once into buffers at load and played with ±4 % pitch.
- `recipes/`: keys mirror the VFX keys, plus `event:<type>` for things without a recipe of their own (coin, Cadence step, footstep, mote, anchor, waystone, pause) and `ui:<name>` for the HUD, so a spell's sound and picture start from the same event in the same frame.
- Ritual layers are scheduled 0.1 s ahead on a beat clock; pausing the game ramps the world bus to -18 dB with a low-pass and suspends beat scheduling.
- Panning: equal-power stereo by camera angle, distance gain `1 / (1 + d / 8)`, low-pass from 14 kHz to 2 kHz over 60 m. No HRTF.
- On iPhones the ring switch mutes Web Audio; the help page says so.

## 20. Input

Devices only produce **commands** (`ARCHITECTURE.md` 6). Mouse, keyboard and touch have one adapter each, and the simulation cannot tell them apart. No rule depends on a mouse.

- Desktop: spells fire on key press at the cursor: `cast` on press, `castEnd` on release. For a spell with `input: 'hold'` (Riptide, Stillpoint, Eclipse, Pour) the time between the two counts (section 15); there is no `held` field, because on press it would always be true. Bulwark on Q: press shows the aim, release sends `cast`; middle mouse or B raises at the cursor at once [D]. `Esc` opens and closes the menu (map, help, settings: tier, reduce motion, volume).
- Touch, normal spells: press and drag aims, release sends `cast`. **Touch, hold spells** [D]: `cast` is sent when the finger has been down 0.15 s or has moved 10 px, dragging sends `aim`, lifting sends `castEnd`; a shorter tap sends `cast` and `castEnd` together (Riptide as a wave, Stillpoint without a wait). Dragging onto Cancel sends `castEnd` with `cancel`.
- **Touch, drawing**: a contact shorter than 0.25 s and shorter than 1.5 m sends `stroke cancel`. A Pillar is a press held for 0.25 s. Otherwise a stray touch would spend the ritual.
- While paused on the phone the MAP button at (716, 30) becomes MENU with map, help and settings. Pausing itself stays at (772, 30).
- Opening a menu other than the title sends `pause {on: true}`, closing it restores what was before. There is no second kind of pause.
- Aim: the cursor's ground point plus a soft target: the nearest valid target within 1.2 m of the cursor ray. On the phone: tap = best target in a 60° cone by distance and angle; drag of 72 px = full range, direction turned by the camera's yaw.
- Touch: pointer events with one owner per pointer id; stick with a floating centre and a 10 px dead zone; the ward button is held by the right thumb; a two-finger tap (both down within 80 ms, under 200 ms) pauses. `touch-action: none`, no context menu, no double-tap zoom, `viewport-fit=cover` with safe areas.
- `Space`, `Tab`, `Shift` and `1` to `4` are prevented from scrolling, moving focus or typing. `blur` releases all held keys.
- Buffer: a cast pressed up to 0.2 s before it is possible is kept and fires when it is.
- Portrait orientation shows "turn the phone"; full screen is requested on the first tap where it exists (not on iPhones).

## 21. HUD

DOM and SVG over the canvas, one CSS file per layout, no framework. The HUD reads the snapshot every frame and writes only what changed (a small `set(node, prop, value)` cache). Budget 0.8 ms per frame. No `backdrop-filter`, no box shadow animation. The wheel, sweeps and pips are SVG with `stroke-dashoffset`; cells are one element with a mask. Markers in the world (rings, previews, order lines, tells, reaction names' underline) belong to VFX, because they must lie on the ground; names and health bars are DOM elements moved by `transform`, at most 14.

## 22. Loading and saving

Order: `index.html` and CSS (30 KB); boot modules and Three.js (0.6 MB); brush texture, Lingmoor ground, clouds; terrain and sun map; wolf at the tier's level: the title frame appears. Then, while the title is up: companions, Ashen, clips, props, icons, remaining ground, compiling and warming all programs (14.4), pool creation. "Begin" is enabled when all of that is done.

| Part | High | Low |
|---|---|---|
| Three.js, Draco, game code | 0.9 MB | 0.9 MB |
| Party models | 4.8 (L0) + 1.9 (L1) + 0.5 (L2 meshes) | 1.9 + 0.5 |
| Party clips and tail data | 1.5 | 1.5 |
| Ashen, six types with clips | 4.0 | 2.6 |
| Props | 2.5 | 1.8 |
| Painted art | 3.5 | 2.2 |
| **Total** | **19.6 MB** | **11.4 MB** |

All but the first line of models are estimates from measured parts. The limit is 25 MB; `tools/check.mjs --size` adds the files up and fails above 24.

Saving: `localStorage` key `attuned.save.v1`, JSON under 4 KB, written at waystones, after an anchor breaks and when the page is hidden: position (last waystone), broken anchors, cleared camps, quest step, lines already spoken, reactions discovered, attunement, settings. Unknown or damaged saves are ignored and kept under `attuned.save.bad`. No save in the middle of a fight.

## 23. Dev mode, capture, tests

- `?dev=1` creates `window.__attuned` and accepts `scene`, `tick`, `tier`, `seed`, `hud`, `phone`, `freeze`. With `freeze=1` real time is ignored and the same address gives the same picture: the page calls `advanceFrame(1/60, false)` of `boot.js` exactly `tick` times and then draws once. `advanceFrame(dt, draw)` is the one frame function of the game: `sim.step`, `bus.emit`, then `update` of render, avatars, vfx and hud with alpha 1. Only `render.draw` is skipped. Running the simulation alone would show a straight tail, unsprung manes, no smoke and the camera at its start. Time-dependent shaders use simulation time.
- `window.__attuned = { ready, sim, send, render, avatars, vfx, audio, hud, clock, stats(), run(ticks), scene(name) }`. Two dev operations are not the simulation's and are handled by `src/dev/dev.js`: `play { actorId, clip, layer }` for the scene `avatar:<kind>:<clip>`, and `view { preset, yaw, pitch, distance }`.
- Until P10 lands, `src/sim/ritual/fake.js` (P01) turns the dev operation `ritual { cataclysm, form, sigils, at }` into a complete `RitualView` and all `ritual.*` events at the right times.
- Scenes: `target-01` to `target-10` (states of `VISUAL.md` 16) and generated ones: `spell:<id>`, `react:<id>`, `cata:<id>:<form>`, `coat:<element>`, `shift:<from>:<to>`, `avatar:<kind>:<clip>`, `constrict:<enemy>`, `ward:<element>`, `region:<id>`, `bench` (defined in `ARCHITECTURE.md` 8.9; all budgets are measured on it).
- `tools/capture.mjs` uses `playwright-core` 1.66.1 (installed offline into `tools/node_modules`, which the repository ignores) and Chrome at `%LOCALAPPDATA%/Google/Chrome/Application/chrome.exe` with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`. It starts its own server on a free port, waits up to 90 s for `__attuned.ready`, writes PNGs, prints `stats()`, closes the browser and the server in `finally`, with a hard limit of 240 s.
- Phone context: 844 x 390, DPR 3 (target 03: 2), `isMobile`, `hasTouch`. It checks layout and Low tier, not phone speed.
- Before judging a frame rate read `L:/ai-tools/gpu-lease/state/lease.json`; if a lease is held, wait or say so. `--disable-gpu-vsync --disable-frame-rate-limit` only for the bench: uncapped, so that the GPU timer sees the card at full clock.
- Tests: `node --test "tests/**/*.test.mjs"`, no packages. Simulation, data, combination, strokes, coil fitting, commands. A replay file (seed and commands) pins a fight; its state hash must not change unless the rules change.

## 24. Corrections to other documents [D]

| Where | Says | Build this |
|---|---|---|
| `VISUAL.md` 10b.3 coil table | 2, 1¾, 1, 1½ coils, lift 0.3 m, tail 0.30 m thick | section 10.3: 2, 1 (or 2 stretched), 1, 1; lift 0.05 to 0.18 m; hips at most 1.5 m |
| `VISUAL.md` 5.1 vein bake | one threshold, written to the mask's B channel | section 9.2, separate coat mask |
| `VISUAL.md` 8.5 stroke rules | raw stroke, 95 % rule, order Vortex, Chain, Rift | section 14.2 |
| `VISUAL.md` 8.5, 8.6 Pillar radius | 3 m in the preview, 4 m plus 1 m per sigil in the strike | one footprint: `2.5 + 0.5 n` m, 3 m with one sigil; the light column may be wider at its flare |
| `VISUAL.md` 2.8 id buffer | a character id buffer | alpha of the scene target |
| `reference/retarget-map.json` `bake_D` | bake at load | baked offline |
| `VISUAL.md` 2.7 Low shadows | map for the party and enemies | map for the party and conjured solids, blob shadows for enemies (3.2) |
| `VISUAL.md` 2.9 canvas grain on Low | a `div` with `mix-blend-mode: multiply` | no grain on Low (section 5) |
| `VISUAL.md` 7.2 Phoenix Rush residue | a lane of 11 x 1.5 m | the same lane, but no fire where it crosses water or the strip it has just melted (section 16) |
| `VISUAL.md` 7b.4 the sheath lands first | it always primes | only on victims with whom the core does not react already (section 16) |
| `VISUAL.md` 12.2 "Releasing casts" | all spells | hold spells start while the finger is down (section 20) |
| `DESIGN.md` Afterglow | primes with the old, hits with the new | the same, with the order of section 16: an existing prime comes first |
| `DESIGN.md` wards | "the right answer" | one answer per element, Ashen wards only (section 16) |
| `DESIGN.md` Shatter | frozen or chilled | also Cracked + Frost, at the strength of chilled (section 16) |
| `DESIGN.md` Mirrorpool | the next spell is cast again | with the exceptions of section 16 |
| `DESIGN.md` heron "no skinned mesh" | separate rigid parts | rigid parts in one `SkinnedMesh`, one bone per part at weight 1 (section 11): one draw call instead of about 95. Nothing bends |
| `reference/asset-scout.md` bake of UAL clips, `VISUAL.md` 10b clip names | several names for one clip | the table in `ARCHITECTURE.md` 8.8 |
| `VISUAL.md` 16 | ten shots | 09 and 10 do not exist; targets 09 and 10 are judged by their text |

## 25. Not verified

- Any real phone: speed, memory, touch, audio start, browser bars. The Low tier is designed to budget only.
- Speed on a mid-range desktop card. Only an RTX 3090 was measured.
- The id-in-alpha trick, effects with depth test in the shader, the terrain as instanced patches, the two-step sun map: standard techniques, not tried here.
- The shares of the Low draw calls and of the 3.5 ms GPU time are estimates until `bench` runs with the real modules (P09).
- L1 and L2 as one merged mesh with one atlas: file sizes and the look of the seams.
- The two-loop coil on the Reaver with 8 % stretch.
- Clip file sizes, height field time, load times over Wi-Fi.
- The recogniser with real hands and fingers.
- Foot planting after retargeting on the digitigrade legs.
