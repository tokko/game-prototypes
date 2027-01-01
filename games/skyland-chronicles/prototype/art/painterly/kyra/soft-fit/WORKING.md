# Kyra · Softer corset fit

This pass retains the last 1,950.67 cm³ chest-wall estimate. The deformation fairs the supported surface and redistributes projection through a broader chest transition. The final editable body source is `fit-calibration/source/kyra-base.blend`. The earlier fit is under `fit/`. The `fit-profile/` trial improved the measured side slope slightly and introduced a visible crease in the Promenade lighting.

Rebuild the body with `../../body/source/build.py -- <output> --volume-ratio 1.725 --soften-underbust --gather-mm 10 --soft-tissue` in Blender. The assembly transfers this body shape to the continuous skin and makeup master from `style-pass`. The fitted clothes are authored in `clothes/` and use the traveling rig and the existing boots.

Rebuild the dressed GLB with `../component-pass/assemble.py -- full --soft-fit`. Open `?photo&kyra-soft#overlook` in the game or use the [studio viewer](../../body/index.html?soft&component=full) to see the front, side and motion under both lights.

The final supported skin and the corset were checked in Blender. The body had no overlapping non-adjacent polygons in the bind pose or 213 animation frames. The bodice and outer neckline trim had no intersections with exposed torso faces in those 213 Idle, Walk and Raise frames. The Three.js views show the continuous textile surface, with the old under-cup welt removed.

## Face profile correction

The continuous face from `face-profile/Makeup.blend` adds about 7 mm of nose-tip projection and separates the lower lip and chin planes. The GLB comparison confirmed identical geometry below the neck and on the hair and wardrobe. Use `../component-pass/assemble.py -- full --soft-fit --face-profile` to rebuild `kyra-profile.glb`. Open `?photo&kyra-face&close#overlook`, or compare `face-profile-before.png` and `face-profile-after.png` at the matched level camera. Independent review passed for prototype and noted the slightly sharper tip.
