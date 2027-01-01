# Kyra’s fitted traveling outfit, Three.js style pass

Append the 75 Clothes_* mesh objects from Clothes.blend. Keep the local coordinates and remap both parent and Armature modifier to the destination KyraRig. Keep the packed sRGB fabric tiles and render the coat double-sided. The clothing totals 16,972 triangles.

Apply the 8,348 original zero-based KyraFit polygon IDs in occlusion.json only to the assembled game copy, before modifying body topology. The matching pattern block is ../fit/source/kyra-base.blend with Local bust volume +72.5% active and the medial gather baked into that key.

## Construction

The new bodice follows the measured torso with denser center sampling and additional courses at the lower fold. Two curved cradle seams meet beneath a shaped center gore, and the gold neckline folds into the skin boundary. The back armholes dip below the moving shoulder. The body remains unchanged.

Each boot has a sprung toe, shaped vamp and instep, ankle creases, two calf seams, a narrower shaft, brass bands, stacked welt, arched outsole and an independent tapered heel. Heel strike and toe-off were checked against the authored walk and the outsole edges rounded to clear the ground.

## Rebuild and verification

Run Blender 5.3.1 in background mode on ../fit/source/kyra-base.blend with tailor.py to write the master and mask. Open the master in separate background processes with fit_check.py for Blender collision measurements and proof.py for CPU Cycles renders and checks of weights, rig links and packed images.

Idle 15, every integer Walk frame from 0 through 30, and Raise 52 had no intersections between the exposed upper torso and either the bodice or the outside of its neckline. The returned lip intentionally goes under the boundary. The lowest sole or heel point across the walk was 0.3 mm above the floor, rounded to 0.1 mm. This test covers sampled poses and excludes the other accessories and the interior trim.

The close, front, quarter, back, walk, reach, cup-front, cup-side, boots and boot-side renders use a temporary mannequin for clothing inspection. The integrated hair, makeup and Three.js presentation are reviewed separately.
