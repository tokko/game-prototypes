# Kyra’s continuous corset

Use the packed Clothes.blend for assembly. Append the 73 Clothes_* mesh objects, preserve their transforms, and point both parent and Armature modifier at the destination KyraRig. Keep the packed fabric tiles and double-sided coat. On the export copy only, mask the original KyraFit polygon indices listed in occlusion.json before any other topology change.

This pass keeps the 1,950.67 cm³ body. The front indigo cloth runs continuously from waist to gold binding. The two main stays move toward the side panels as they rise. The neckline uses a slightly broader central turn and a returned inner edge. Radial cross-sections use the active body shape directly. The smoothing weights account for row heights and ease the lower transition through the length of the panel.

In Blender 5.3.1 background mode run tailor.py on ../fit-calibration/source/kyra-base.blend. This writes the packed master and mask beside this note. Run fit_check.py and proof.py in fresh processes on Clothes.blend. The first checks exposed upper-body geometry against the bodice and outer band across integer action frames. The inward return extends below the skin boundary. The second checks rig assignments, weights and packed images before rendering temporary mannequin views on the CPU. Integrated WebGL captures are separate.

The master contains 16,896 clothing triangles. The current mask contains 8,348 original IDs. The 213-frame Blender check found zero upper torso intersections with the outer bodice or the outside of its band across Idle 0–120, Walk 0–30 and Raise 0–60. These checks cover integer samples and the active body shape. They do not measure other parts of the outfit, interior trim or subframes.
