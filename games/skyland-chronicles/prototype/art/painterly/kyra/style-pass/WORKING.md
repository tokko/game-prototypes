# Kyra · Corset fit and dark glam

This revision starts from the continuous traveling prototype. The fit raises the combined chest-wall volume estimate from 1,696.23 to 1,950.67 cm³. The centers of the forward cup samples move about 7 mm closer together. The face, neck, body topology and 66-joint binding carry through the revision.

The body master is `fit/source/kyra-base.blend`. Rebuild it with `../../body/source/build.py -- <output> --volume-ratio 1.725 --soften-underbust --gather-mm 10` through background Blender. The body check found zero overlapping non-neighbor polygon pairs in the bind pose and all sampled Idle, Walk and Raise frames. The measurement uses the same reconstructed chest wall as the earlier fit.

`clothes/` and `makeup/` contain the editable Blender lane sources and reviewed proofs. The bodice and outer trim cleared the unmasked torso at sampled Idle and Raise poses and every integer Walk frame. The lowest sole point stayed 0.3 mm above the floor during Walk. The assembled master and GLB use the traveling hair from `../component-pass/hair/`. Export through `../component-pass/assemble.py -- full --style` in background Blender. The GLB has 35,328 triangles and 22 material primitives.

Open the game with `?photo&kyra-style#overlook`, or add `&close` before the hash for the portrait. The [studio viewer](../../body/index.html?style&component=full) has corset and boot framing, both lighting setups and pose playback.
