# Kyra dark glam portrait

Open `Makeup.blend`, or append `KyraFit` and all six `Makeup_*` pieces to the
shared `KyraRig`. Remap parents and armature modifiers to that rig. Apply
the current shape mix on an export copy before masking the clothing.
`Local bust volume +72.5%` and `Kyra | portrait landmarks` are both at 1.

The portrait key matches the approved traveling model vertex for vertex.
All 13,380 body vertices, 13,378 quads, weights and original fit keys
match `../fit/source/kyra-base.blend`. Preserve the packed UV layout and
the two sRGB maps. Slot 0 is slate. Slot 1 is skin, including the neckline.

`makeup.py` runs in Blender 5.3.1 background mode. It calls `paint.py`
using local Python 3.10, NumPy, OpenCV and SciPy. It registers the
three portrait views from `../../head-fit.png`, then bakes a 2048 px
complexion atlas. The plum smoke tracks the upper and lower socket loops.
The Cupid’s bow, wine lip and highlight follow the asymmetric smile.
The violet iris and catchlights use a separate 512 px map. The two
eye caps, winged liner and waterlines add 1,312 triangles total.
Gaze and painted catchlights remain fixed for this prototype.

Run `proof.py` with Blender in background mode for CPU-only portraits
under neutral and alternate lighting. The isolated proofs omit hair
and clothes so the eyelids, cheek and jaw remain visible.
