# Oyster diver | Approved Genesis 8.1 body and face

Historical study. On 2026-12-24 the user requested migration of all six employees to MPFB. The [crew recipe](../crew-mpfb/RECIPE.md) now owns the live crew models, including Freja. Rebuilding this study over the crew folder would undo that migration. The earlier approvals below still apply to the named studies.

The player approved the Lagoon proportions on 2026-12-22 against the [Moss turnaround](../oyster-diver-turnaround/Turnaround.png). Use the revised column of [the comparison](../../captures/Lagoon-comparison.jpg) and [the pose check](../../captures/Lagoon-poses.jpg). The navy suit is a temporary fit shader. This approval covers body proportions and the motion study. The production outfit is a bright orange tied bikini.

## Approved face

The player approved the [ReefHead face study](../../captures/ReefHead-study.jpg) on 2026-12-22. Use the [front portrait](../../captures/ReefHead-front.png) for continuity. The middle row of the study shows the approved diver. The top row is the Moss reference.

The DAZ source is `Amber.duf` with its matching `Amber.dbz` in the local working folder below. The face combines SASE Blaise (0.34), Victoria 8 (0.30) and E3D Sasha (0.16). Keep the individual feature settings in `dials-Amber.json` and the LUXE FiberLashes settings in `dials-Amber-lash.json`. Preserve the Blaise skin, freckles, rose lip and eye makeup.

In Blender, run `head_final.py` on `Amber-joints.blend`, then `polish.py` to produce `ReefHead.blend`. The two scripts use `relaxed.py` and `fitcheck.py` for the neutral facial pose and lash roots. Keep both lip keys, `Cove • resting lips` and `Moss • relaxed smile`, at 1.0. Use `port_reef.py` for the portrait setup in `ReefHead-Studio.blend` and `head_motion.py` on the corrected head for `Oyster-Diver-Head-Mocap.blend`.

Fit the wardrobe and hair on copies. Retain the corrected face and lashes from the animated Blender file when transferring wearables from DAZ. The raw DAZ export lacks the final Blender corrections.

## Body build

Start from Genesis 8.1 Basic Female in Daz Studio 4.24. Use only the body channels below, leaving the head controls free. The local working folder is `%USERPROFILE%/.codex/artifacts/ocean-daz-20261222`. Its source pair is `lagoon.duf` and `lagoon.dbz`. Keep that pair intact when developing the face and costume.

| Morph | Value |
| --- | ---: |
| `FBMVictoria8` | 0.31 |
| `FBM-SASEBlaise` | 0.24 |
| `FBMFitnessSize` | 0.13 |
| `FBMFitnessDetails` | 0.1 |
| `FBMVoluptuous` | 0.065 |
| `PBMWaistWidth` | 0.115 |
| `PBMHipSize` | 0.085 |
| `PBMGlutesSize` | -0.035 |
| `PBMThighsTone` | 0.12 |
| `PBMShouldersSize` | 0.055 |
| `PBMBreastsSize` | 0.33 |
| `PBMBreastsHeavy` | 0.035 |
| `PBMBreastsCleavage` | 0.365 |
| `PBMBreastsUnderCurve` | 0 |
| `PBMTorsoLength` | 0.44 |
| `PBMLegsLength` | -0.34 |
| `PBMBreastsDiameter` | 0.105 |
| `PBMGlutesLowerDepth` | -0.12 |
| `PBMGlutesUpperDepth` | -0.04 |
| `PBMThighsSize` | -0.055 |
| `PBMBreastsUpwardSlope` | 0.08 |
| `PBMRibcageSize` | 0.04 |

## Transfer and motion

Export the fitted base mesh and armature using Diffeomorphic DBZ. Import the scene in Blender 5.2 with `DBZFILE` fitting and Extended Principled materials. Import the Genesis joint corrections (94 driven shape keys). Continue in Blender 5.3 with the native skeleton. `Lagoon-Animations.blend` holds the editable actions and `Lagoon-Motion-Preview.blend` holds the clothed camera test.

Use the Moss and H3 capture actions in `ocean-farming-diver-moss-20261220/Oyster-Diver.blend`. The conversion scripts in the local working folder are `moss.py`, `motion.py`, `lagoon_measure.py`, `lagoon_actions.py` and `lagoon_check.py`. They transfer rest-relative rotations, align limb directions, distribute shoulder lift, and ground the planted foot. At 30 fps the review timeline plays Idle (1–73), Walk (74–104), Swim (105–161) and Collect (162–217). Swim and Collect include the 86.4° dive rotation that the browser applies separately. Avoid applying it twice on any runtime export.

## Dressed character and playable export

The private working directory is `%USERPROFILE%/.codex/artifacts/ocean-daz-outfit-20261222`. Use `Oyster-Diver-Dressed-Final.blend` for editing. This version keeps the approved facial corrections, all 94 joint corrections, the full LUXE fibers, 31 packed images and the four native NLA strips. `Archive-Cycles9.png` is the clothed Cycles check. The original Lagoon and Amber files remain separate. The wardrobe pass has not had a separate user sign-off.

1. Fit Arki Qabbalah, Pretty3D PBNG8 Basic Bikini Bottom and Linday dForce Classic Long Hair to a copy of Amber in DAZ. `Tangerine.duf`, `Tangerine.dbz` and `Tangerine.blend` retain the original wearable assets. The body and face for the final character come from `Oyster-Diver-Head-Mocap.blend`.
2. Run `geometry.py`, `geometry_sub.py` and `motion_data.py` in background Blender on the approved animation file. Run `extract.py` and `outfit.py` to fit the transferred garments. `recut.py` reshapes the fitted shell into gathered triangles and fits the halter, binding and lower string. `bottom7.py` narrows the hip ties while retaining the original knots. `drape7.py` and `full7.py` settle the exported hair guides around the head and shoulders. The editable version uses all 1,301 source locks. The browser uses 625. Both use a buoyancy shape during dives. This is a fitted drape with animated displacement rather than a live dForce solver.
3. Use `archive7.py` followed by `archive9.py` for the packed Blender scene. The second pass adds garment clearance after the native joint corrections, smooths the cloth and adjusts the studio reflections. Use `finalcheck.py` for the reload check.
4. The gameplay export uses `ao6.py` for contact shading, `adjust.py` for motion clearance and `pack8.py` with `wear7.py` and `writegltf5.py` for the GLB. Keep the 60 animated bones, the 30 fps samples and the separate `BendFit` garment weights in the four clips. `diver.js` supplies the dive angle and blends the hair independently. The mask, bag and pickup attach to `head`, `hip` and `rMid1`. The idle point is beside the crew board.

The game asset is `assets/oyster-diver-amber.glb`. Three.js reads glTF physically based materials. The skin uses the Blaise Iray source maps with blush, freckles and rose lips. The game bakes bump into normal detail and derives roughness from the specular maps. The face uses 2560-pixel color, 2048-pixel normal and 1024-pixel roughness. The torso uses 1536, 1024 and 768 pixels respectively. The limbs use 1152, 896 and 576 pixels. Eyes retain the 2000-pixel color map. The Blender scene retains the Diffeomorphic conversion with the original 4096-pixel skin maps. Neither renderer runs the native Iray shader.

Keep the DAZ scenes, source textures, Blender files and build intermediates outside the served game. This is a private prototype. Asset redistribution permissions for a public release have not been verified.

## Freja and crew fit revision 02

The crew controller loads `assets/crew/freja.glb`. The user liked the first braided Freja and requested a small adjustment to the glutes. Preserve that starting point in the private `%USERPROFILE%/.codex/artifacts/ocean-crew-20261224/shape-v2/before` folder. To reconstruct the braid from the original Amber binary, follow `freja/REBUILD.md` and run `braid2.py` from the private crew workspace.

Run `python refit.py` inside `shape-v2` to shape the rear of Freja's swimsuit and body together and fit the upper torso and garments of the other five characters. The script works in glTF rest space and carries the normals and cloth morphs through each deformation. Keep the existing clips, bone weights and shore actions. See the private `shape-v2/README.md` for the editable scene and comparison steps. The new fits are review candidates.

