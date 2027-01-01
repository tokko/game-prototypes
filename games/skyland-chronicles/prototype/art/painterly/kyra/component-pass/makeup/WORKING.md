# Kyra portrait for the traveling model

Open `Makeup.blend` as the working scene or append `KyraFit` and the six
`Makeup_*` pieces. Point their parents and armature modifiers at the one
`KyraRig`. Drop any old Study eyes. Apply the full active shape mix on an
export copy before masking clothes. Both the accepted volume key and
`Kyra | portrait landmarks` are at 1.0.

The body retains the approved 13,380 vertices, 13,378 quads, polygon order,
rig weights and original shape keys. The facial key changes lid, cheek,
nose and lip placement. The neck and body match the fitting master.
Slot 0 is the slate fitting layer and slot 1 is skin, including the
neckline above 1.232 m. Keep the repacked UVs and sRGB color textures.
The 2,048 px complexion and 512 px iris are packed into the blend.

Run `makeup.py` with Blender 5.3.1 in background mode to rebuild. It starts
from `finished/fit/source/kyra-base.blend` and invokes `paint.py` in the
local Python 3.10 install with NumPy, OpenCV and SciPy. It registers
features from all three painted `head-fit.png` panels against the shaped
mesh and bakes the complexion directly into its UV charts. The tapered
brow strokes are part of the skin. Run `proof.py` in background mode to
render `Front.png` and `ThreeQuarter.png` on CPU under different lights.

The two vaulted eye surfaces, lashes and lower lash lines add 1,304
triangles in total. They follow the head and have a fixed gaze and painted
catchlights. They are for gameplay with no independent gaze or blink rig.
The lower neck has two faint dimples in the bald close-up.

The final expression has a narrower lip opening and a slight half-smile.
`fallback-pass2.patch` restores the prior expression and paint settings
for an optional rebuild. Its paths are relative to this folder.
