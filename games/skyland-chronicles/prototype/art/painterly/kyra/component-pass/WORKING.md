# Kyra · Traveling prototype

Awaiting human visual review. The hair, traveling clothes and makeup each had a separate artist and independent reviewer. All three passed at prototype quality after a repair pass.

- Hair uses a swept wine-plum groom, two cheek curls and a three-strand plait. The rear crown has a dark patch with little strand detail under Undercity lighting.
- Newly tailored clothes use separate corset panels, sleeves, shoulder plates, split coat, belt, gloves and boots. The raised pauldron tips inward at full reach, and the coat can brush the belt in stride.
- Makeup retains the continuous head and neck of `KyraFit` and adds fitted eyes, an expression shape and UV paint. Gaze is fixed. The lip line remains dark in the front lighting.

`Kyra.blend` is the packed assembled master. Component source and review views are in `hair/`, `clothes/` and `makeup/`. `assemble.py -- full` in background Blender rebuilds `kyra-full.glb` from those sources. The export batches clothing by material and masks covered body faces. It preserves the approved 1,696.23 cm³ support shape and exports 34,220 triangles, 22 material primitives, one skin and 66 joints. The checked clips are Idle, Walk and Raise.

Open the game with `?photo&kyra-components#overlook` for the same Satellite Promenade camera, or add `&close` before the hash for the portrait. The [studio viewer](../../body/index.html?component=full) has pose playback, angle and light controls. The final game and studio screenshots are alongside the GLB.
