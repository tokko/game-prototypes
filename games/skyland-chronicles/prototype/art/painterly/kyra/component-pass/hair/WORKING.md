# Kyra traveling hair

Pass 3 is a material-only wine-plum adjustment to the prototype judge’s pass 2 choice. Earlier masters and proofs are in `pass-01/` and `pass-02/`. The master uses Kyra’s continuous fitted MPFB body in `../../finished/fit/source/kyra-base.blend`.

Append only `Hair_SweptPlum` (4,920 triangles) and `Hair_ThreeStrand` (2,064) from `Hair.blend`. Keep their identity transforms, parent to the receiving `KyraRig`, remap both armature modifiers to it and retain the `Fiber` UVs. Both share one packed 1,024 × 1,024 opaque sRGB brush atlas. Total hair cost is 6,984 triangles.

The editable guide rails in `groom.py` define the scalp clearance, layered side part, rolled fringe, two free curls and alternating three-section plait. The plait follows `head` and `braid_0` through `braid_5`. The two curls follow `head`. The atlas uses layered procedural strokes and a plum ramp.

To rebuild from this folder, run Blender 5.3.1 in the background with `--factory-startup --python-exit-code 1 -P groom.py`, followed by `proof.py` with the same options. The latter renders five 560 px CPU Cycles fitting proofs. The game coordinator exports and captures the assembled WebGL model.

The reloaded master had normalized weights and the packed image. Across five samples each of Idle, Walk and Raise the exposed lower plait cleared the fitting body by at least 26 mm. This measures vertices below 1.49 m against the fitted body, excluding the assembled clothes and hair-to-hair contact. At close zoom a small plum speck is visible in the study ear canal and some of the overlapping upper lock edges are angular.
