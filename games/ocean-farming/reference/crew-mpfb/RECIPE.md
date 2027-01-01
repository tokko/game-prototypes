# Ocean Farming crew | Native MPFB workflow

Updated 2026-12-27 after rebuilding, rigging, animating, and importing Freja (`curvy` R4) into the prototype as the native 55-bone MPFB HM08 pilot. Human likeness approval for Freja's **portrait** (`captures/Freja-Game-Portrait.png` / `game02.png`) is recorded; full-body 3D visual acceptance for `curvy` R4 and reference matrices for the remaining five employees await human review. Historical revision 05 notes remain archived below.

## Roster & inputs

Locked MOSS character turnaround sheets live in `L:/Videos/OceanFarming/ocean-farming-commercial-20261222/turnarounds`. Every adult employee follows the two-stage gate: **high-resolution 2048 × 2048 reference matrices reviewed by the human -> native MPFB 3D build & runtime import**.

| Employee | Locked MOSS Sheet | Key Visual & Motion Cues | Status (2026-12-27) |
| --- | --- | --- | --- |
| Freja (26) | `oyster_diver_s810101.png` + approved `game02.png` | Freckles, sea-green eyes, asymmetric closed smile, honey-blonde loose beach braid, coral tie-side bikini, barefoot, mask + harvest pouch, `Buoyancy` hair, `Blink` on sun break | Native 55-bone `curvy` R4 rigged, 9 clips exported, imported into `assets/crew/freja.glb` |
| Elena (28) | `scuba_diver_s830201.png` | Olive-tan hourglass, dark hazel eyes, quiet composed mouth, fuller lips, low chestnut braid, matte black wetsuit with burnt orange shoulders & seafoam seams, mid-sternum zip | High-res references queued for review (05 GLB untouched) |
| Maren (25) | `processing_crew_s830301.png` | Auburn messy top bun, feathered auburn brows, warm closed smile, navy/white zip swimsuit with orange seams, clear vinyl apron, royal-blue gloves, deck boots | High-res references queued for review (05 GLB untouched) |
| Claire (29) | `secretary_s850402.png` | Espresso sleek updo, dark brown eyes, black square glasses, restrained smile, open dark blazer, collared white blouse, pencil skirt, sheer tights, heels | High-res references queued for review (05 GLB untouched) |
| Tove (28) | `mechanic_clerk_s860501.png` | Sun-kissed tan athletic build, one-sided closed smile, crimson paisley bandanna, crimson tied bikini, faded one-strap denim overall shorts, barefoot | High-res references queued for review (05 GLB untouched) |
| Astrid (27) | `chef_s910102.png` | Mediterranean tan, dark eyes, warm resting smile, tall white pleated chef toque, opaque white halter bib apron with open back, black bikini bottoms, barefoot | High-res references queued for review (05 GLB untouched) |

## Stage 1: High-resolution 2048 × 2048 references & review matrices

1. Visually verify tight square `(x, y, size)` crops on the Front (`x ∈ [0, 512]`) and Three-quarter (`x ∈ [512, 1024]`) panels of each 1536 × 864 sheet using `crew-references/check_crops.py` (keep full headgear inside frame, e.g. `228×228` for Astrid's chef toque).
2. Run ComfyUI MOSS Image SFT (`moss_image_sft_int8_convrot.safetensors`) with edit LoRA `moss_image_edit_hq_armV5.safetensors`, text encoder `qwen3.5_9b_int8_convrot.safetensors`, and `flux2-vae.safetensors` through the workstation GPU lease:
   - Edit ref scale: `0.24 MP` (`lanczos`), starting latent: bicubic `2048 × 2048` crop.
   - Sampler: `euler`, scheduler `simple`, `30` steps, `CFG 2.8`, `denoise 0.94`.
   - Exact approved Freja graph archived at [Freja-portrait.json](Freja-portrait.json); batch cast generator at `%USERPROFILE%/.codex/artifacts/ocean-crew-20261225/crew-references/generate_refs.py`.
   - Always run under `L:/ai-tools/gpu-lease/gpulease.cmd run --tool comfyui --owner ocean-crew-refs --wait-min 90 --vram-wait-min 8 -- python -u generate_refs.py ...`.
3. Inspect every `2048 × 2048` Front and 3/4 portrait against its source crop, checking identity, expression, eye color, glasses/bandanna/toque integrity, and strap details. Re-roll drifted views before publishing matrices.
4. Compose phone-readable review matrices in `captures/`:
   - `Crew-HighRes-Portraits-Matrix.jpg` (all 6 crew × Source Front / 2048 Front / Source 3/4 / 2048 3/4)
   - `Crew-Cast-Overview-Matrix.jpg` (2 × 3 cast cohesion gallery)
   - `Crew-FullBody-Reference-Matrix.jpg` (full 3-view body turnarounds paired with high-res portraits)
5. Stop for human matrix sign-off before authoring new 3D bodies.

Rebuild Freja's crew card from the approved 2048 master when needed:
`ffmpeg -v error -y -i captures/Freja-Game-Portrait.png -frames:v 1 -vf scale=512:512:flags=lanczos -pix_fmt rgb24 -compression_level 9 assets/crew/freja.png`

## Stage 2: Native MPFB HM08 3D study & quality loop

Working root: `%USERPROFILE%/.codex/artifacts/ocean-crew-20261225/freja-native/portrait-reset/`.

1. Start cleanly from an independent MPFB HM08 seed (`Freja-foundation.blend`, 55-bone native armature with `pelvis`, `spine_01..03`, `neck_01`, `head`, `lookLeft`, `lookRight`, `clavicle/upperarm/lowerarm/hand`, full fingers, `thigh/calf/foot/ball`) created with Blender 5.3.1 user profile enabled. Never copy weights or rest bones from 04/05 or DAZ sources.
2. Author neutral head, sculpted asymmetric smile, eyeballs (`Cornea and sclera`), 252 individual eyelashes (`Lid margins and lashes`), brow fibres, scalp-rooted hair (`Honey | part and surf` + `Honey | beach braid` with `Buoyancy` morph key), and editable vertex-mask makeup (`sorbet/beauty.py`).
3. Fit body & garments cleanly from the upstream baseline in a single reproducible script (e.g. `curvy/fit.py` from `sorbet/Freja-360.blend`, never accumulating across revisions):
   - C1 monotone height, plumb posture, leg-axis, and clavicle alignment synchronized across all 55 rest edit bones.
   - Lock head/eyes/lashes/brows/hair cap rigidly (`max diff < 5e-5 mm`, verified `0.00001812 mm` on Freja `curvy` R4).
   - Reassign `upperarm_{l,r}` weights on torso garments to `clavicle_{l,r}` before relaxing arms (`upper_deg=30.5`) so arm adduction never drags cups or straps.
   - Sculpt bust/glutes/calves with smooth sacral and hip-line envelopes; use a C-infinity symmetric mirror-Gaussian bridge across the rear bottom cleft (no hard `v` cutoff cliffs or `col 1` chisel overrides) and symmetric custom split normals along centerline seams.
   - Verify `0/0/0/0/0` evaluated BVH overlaps (`skin/knit`, `skin/piping`, `braid/knit`, `braid/torso`, `arms/body`), floor plant `0.0..3.0 mm`, packed `FILE` images, and camera orbit via `verify.py`.
4. Render all 24 matched clothed views (8 primary `turn-*` at `840 × 1680` + 16 intermediate `step-*` at `512 × 1024`) through `gpulease.cmd run --tool blender` (or CPU fallback when ComfyUI holds the lease).
5. Build interactive Before/After phone viewer and boards via `display.py` (`pairs`, `details`, `all`, `view`), verify 24 matched pairs with `viewcheck.cjs`, publish versioned captures, and verify HTTP 200 + SHA-256 bytes over the private Tailscale endpoint.
6. Run independent fresh blind visual judges on anonymized multi-angle boards (including `315°` and close-ups), explicitly reporting judge verdicts separately from human acceptance. Change method after one flat round; stop and show the human after two flat rounds.

## Stage 3: Runtime baking, morph transfer, animation & Three.js import

Working directory for Freja: `%USERPROFILE%/.codex/artifacts/ocean-crew-20261225/freja-native/portrait-reset/runtime/`.

1. **Back up existing GLB** to `control/<name>-05-control.glb` before replacing `assets/crew/<name>.glb`.
2. **`prepare_rig.py`** (Blender 5.3.1, GPU via `gpulease.cmd run --tool blender`):
   - Bake Cycles multi-node skin makeup shader into 2048 × 2048 `sRGB` albedo (`freja-curvy-color.png`) and `Non-Color` roughness merged into the Green channel of `ORM` (`freja-curvy-orm.png`, preserving R=AO and B=Metallic).
   - Replace skin material with a clean glTF-native `Principled BSDF` (`Base Color`, `Separate Color -> Roughness/Metallic`, `glTF Material Output -> Occlusion`, `Normal Map`, `Emission Strength = 0.0`) and strip the 11 baked float vertex attributes so `m.vertexColors === false` in Three.js.
   - Author `Smile` (`Basis = rest - 0.30 * d_smile`, `Smile = rest`, default `1.0`) and `Blink` (`default 0.0`) shape keys on `Freja | Sun and salt`. Enforce cornea clearance strictly on **anterior outer-lid skin UV islands (`u > 0.50`, `y < eye_center.y - 0.008`)** so inner eye socket geometry is never pushed forward past the eyeball. Verify `0` remaining BVH overlaps at `Blink=1.0`.
   - Transfer `Smile`/`Blink` via `k=4` IDW onto `Lid margins and lashes` and `Smile` onto `MPFB • oral lining`.
   - Remove studio-only objects (including static `Honey | fine curves`), preserve active `Pigment` vertex colors and braid `Buoyancy` morph key, pack all images, save `Freja-rigged.blend`, and visually inspect 3-panel `rig_check.jpg` (`Smile=1/Blink=0`, `Blink=1`, `Smile=0.7`).
3. **`animate_curvy.py`** (Blender 5.3.1 CPU):
   - Retarget all 9 exact clip names from `ocean-farming-diver-mocap-20261220/{Idle,Walk,Swim,Collect}.json` and `ocean-tidepools-20261222/{Forage,Recline,Bask,Rise,Swan}.npy`, scaled cleanly to the character's rest pelvis height (`SCALE = pelvis_z / 0.835`, `pelvis_z = 0.8893 m` on Freja `curvy` R4).
   - Maintain quaternion hemisphere continuity, key `rotation_quaternion` on all non-eye/Root bones and `location` on `pelvis`, push each action to an NLA track, and verify grounded `Idle` sole Z (`0.0022 m`) and `Collect` frame-53 hand-to-pouch target.
   - Export `Freja.glb` with `export_animation_mode='NLA_TRACKS'`, `export_force_sampling=True`, `export_morph=True`, `export_skins=True`, `export_yup=True`, `export_vertex_color='ACTIVE'`, `export_rest_position_armature=True`.
   - Audit exported GLB JSON: 9 meshes, 55 joints, all 9 clips, morph targets (`Smile`, `Blink`, `Buoyancy`), embedded images, PBR/ORM/AO/normal textures.
4. **Prototype runtime compatibility (supports both native 55-bone and legacy 62-bone rigs side by side):**
   - `crew-face.js`: caches `lookLeft`/`lookRight` rest quaternions and applies viewer gaze deltas in eye-local space so non-identity native rest orientations aim correctly.
   - `tide-pools.js`: maps legacy joint names (`hip -> pelvis`, `rMid1 -> middle_01_r`, etc.) for towel contact shadows and shore prop attachment.
   - `diver.js`: sets `hipHeight = 0.889`, `node.frustumCulled = false` (prevents stale `SkinnedMesh` cull pop-outs across clip transitions such as `oysters -> Forage`), positions mask/bag relative to native `head`/`pelvis`, skips loading `amber-shore.glb` when `'Forage'` is already embedded in the character GLB, and enables wet glint on `Cornea` materials.
5. **Bundle & live verification:**
   - Rebuild `play.html`: `python "$HOME/.codex/artifacts/ocean-start-20261223/package_phone.py"`.
   - Run logic suite: `node "$HOME/.codex/artifacts/ocean-crew-20261224/final-check.mjs"`.
   - Run headless Edge Three.js check (`runtime/verify_live.cjs`, ZERO overrides): confirm all 6 crew models load with 0 errors, 60 Hz pickup interruption sync `< 1 mm`, `+4 oysters` shift credit, and inspect live renders (`captures/Freja-live-prototype.jpg`) covering portraits, full body, walk, swim/mask/`Buoyancy`, collect, stow, `Forage`, towel `Bask`/`Blink`, and `Swan` dive.

## Historical 05 archive

The prior 05 revision (`assets/crew/{elena,maren,claire,tove,astrid}.glb` still active as untouched controls; Freja 05 backed up to `control/freja-05-control.glb`) migrated bodies to MPFB HM08 while reusing private 04 fit/rig/wardrobe assets under `%USERPROFILE%/.codex/artifacts/ocean-crew-20261224/mpfb-05`. Historical captures remain at `captures/Crew-Faces-05.jpg`, `captures/Crew-Turnarounds-05.jpg`, and `captures/Crew-Bay-05.jpg`. New native builds do not consume 04/05 assets or rigs.
