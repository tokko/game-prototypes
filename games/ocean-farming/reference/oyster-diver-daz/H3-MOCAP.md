# Amber’s H3 motion workflow

The deployed character is `assets/oyster-diver-amber.glb`. Keep this as the rig, mesh, materials and original four clips. The additional `assets/amber-shore.glb` contains animation and a matching skeleton only. Three.js binds the new clips to the original character by bone name in `diver.js`.

## Reproduce the December capture

The local working files are in `%USERPROFILE%\.codex\artifacts\ocean-tidepools-20261222`. Retain the five source videos, opening frames, job JSON, tracking arrays, fitted arrays, `Amber-Tide-Pools.blend`, and the four Python scripts. The scripts use the existing diver tools on this workstation. For a new take, copy the four scripts to a fresh sibling directory, keep the same paths to the rig, pipeline and pose environment, and choose a new clip name. An existing MP4 is treated as a finished shot.

1. Choose a full-body side or three-quarter view with room for both hands and the feet to travel. Use an open backdrop with clear separation between the limbs. This run used the established Moss `Walk.png` and `Idle.png` in the sibling `ocean-farming-diver-moss-20261220` directory. A reference sets appearance. A frame-zero guide also fixes the initial pose. For a new location such as the pontoon, leave the guide out and use the reference alone.
2. Set one action per prompt in `capture.py`. Keep the camera and facing consistent. For sequential actions, extract the preceding take’s last usable frame with FFmpeg and reuse it as the next opening. Here `Recline` leads into `Bask`, which leads into `Rise`. Inspect the contact sheet before accepting a boundary.
3. Run through the shared GPU lease. The workstation’s `asset-pipeline/pipeline/trailer_h3.py` provides the MiniMax H3 preview graph for ComfyUI on port 8189. This run used 576 × 320, 24 fps, 25 sampling steps and 73 or 90 frames. Each job file records its seed, prompt and actual graph. Keep the lease until that job has returned its MP4.
4. `track.py` runs MediaPipe Pose on the CPU using the existing diver environment. It tries rotations for prone or inverted bodies, reverses those rotations in both pixel and metric coordinates and chooses a coherent sequence with a penalty for changing detector orientation. Each `.npy` is frames × 33 landmarks × 7 values (pixel x, y, depth, visibility, metric x, y, z). The orientation archives preserve all passes. Review the sheet and tracks together. High visibility alone will not detect a left/right swap or a hand missing the sand.
5. `solve.py` filters landmarks, measures the action in the camera plane, then solves Amber’s actual segment lengths. For a new action define its pose constraints and contact times using the footage. Local axes are +X anatomical left, +Y up, +Z forward. Keep one quaternion hemisphere across adjacent frames. Match clips at their support poses. Check the wrists, knees and heels while scrubbing. A single camera needs cleanup for hidden joints, depth and fingers.
6. `bake.py` imports the playable GLB into Blender, checks the armature’s rest basis, keys the rotations and hip translations, saves an NLA strip per take and exports the evaluated curves into the animation-only sidecar. A different rest basis needs a new conversion. The old MakeHuman solver and the Genesis rig have different bone names and rest axes.
7. The bake produces `candidate/assets/amber-shore.glb`. Test that candidate beside the unchanged production model. Inspect the game above and below water, the real-time pickup and recoil, the mat contact, and the dive through the handoff to the swim loop. Check the Farm buttons and a mid-shift save. Keep source footage, Blender files and frame dumps out of the playable asset path. The [game capture](../../captures/Amber-Shore.mp4) shows the results in Three.js.

```powershell
Set-Location "$env:USERPROFILE\.codex\artifacts\ocean-tidepools-20261222"
& 'L:\ai-tools\gpu-lease\gpulease.cmd' run --tool comfyui --owner ocean-amber-pools --wait-min 90 --vram-wait-min 8 -- python -u capture.py Forage Recline Swan Bask Rise

# Re-track an existing take without loading H3 again
& '..\ocean-farming-diver-mocap-20261220\mp\Scripts\python.exe' track.py Forage
python solve.py Forage Recline Bask Rise Swan
blender --background --factory-startup --python-exit-code 1 --python bake.py -- Forage Recline Bask Rise Swan
```

## This take


| Action | Tracked H3 frames | Game motion and cleanup |
| --- | --- | --- |
| Forage | 73 of 73 | The source ends folded over. Reuse its descent in reverse after the pickup. Lock the feet, brace one hand near the knee and drive the other to the shell. Speed the recovery up on the strike. |
| Recline | 90 of 90 | Use the shoulder angle and pelvis height above the feet to remove the moving camera. Match the back to the towel. Append the initial arm sweep and heel slide from Bask here, so she shades her eyes once. |
| Bask | 73 of 73 | The resting part of the take starts at frame 42. Loop it forward and back with a small breathing motion. Keep the elbow low, the wrist by the brow and one knee raised. |
| Rise | 90 of 90 | The camera crops the ankles late in this take. Use the thigh angle to measure the push upward. Constrain the planted feet, use the hand tracks for the push and start on the Bask contact pose. |
| Swan | 72 of 73 | Use the measured crouch, backswing, launch and trunk rotation. Clear the deck, apply the ballistic arc in `diver.js` and ease into the original swim stroke as visibility fails at entry. Match the splash to the fingertips. |

The five names must match `diver.js` exactly. The crew clock drives one-shot actions, so sampling at 30 or 60 fps reaches the same contacts. The idle loop runs independently. `crew.js` holds the shift lengths, four forage passes and break timing. `tide-pools.js` follows the animated hand for the lure, pickups and pouch transfer. The clips contain no shells, particles or scenery.

## Field references and game choices

The sand striker borrows the five antennae and sudden attack of a [Bobbit worm](https://ocean.si.edu/ocean-life/invertebrates/bobbit-worm). The smaller catch is modeled on the [giant beach worm](https://australian.museum/learn/animals/worms/giant-beach-worm/), a scavenger attracted by fish scraps and used for bait. The striker takes the scrap and retreats. It causes no damage.

A brine sprinkle brings up the [razor clams](https://www.gov.scot/publications/scottish-marine-freshwater-science-volume-5-number-14-electrofishing-razor/pages/2/). [Fan mussels](https://www.nparks.gov.sg/florafaunaweb/fauna/1/6/16) remain anchored in the sand. In the game a food cloud cues the shell opening, then Amber pulls the cluster free. Timing and animal scale are compressed for a readable encounter. These effects use the diver’s own supplies.

