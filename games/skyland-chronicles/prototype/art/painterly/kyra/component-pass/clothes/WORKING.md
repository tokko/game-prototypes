# Kyra traveling outfit, Three.js prototype

The editable packed master is Clothes.blend. Append the 61 Clothes_* mesh objects, parent them to the destination KyraRig and remap each Armature modifier to that same rig. Keep the existing local coordinates. Discard the source fitting mannequin, source rig and source actions after appending.

- The active +50% KyraFit shape is the pattern block. The independent bodice follows a lightly supported duplicate with a returned neckline, gold trim and darts. The original source shape is unchanged.
- Apply occlusion.json only on the game copy before changing body topology. The 8,388 entries are zero-based original KyraFit polygon IDs under the bodice, fitted sleeves, gloves, breeches and boots. Preserve the exposed upper chest and shoulders.
- Nine sRGB fabric tiles are packed in the master. All garment surfaces have UVs. Keep backface culling disabled for the split coat panels.
- Outfit cost is 15,952 triangles. Each vertex uses at most four normalized influences.
- The previous export, source and proofs are in pass-01.

## Rebuild and inspect

In Blender 5.3.1 background mode, open ../../finished/fit/source/kyra-base.blend and run tailor.py. It writes the master and face list beside this note. Run proof.py on the resulting Clothes.blend with a fresh process. The CPU proof applies the mask in memory and checks rig links, normalized weights, bone names and packed images.

Front, quarter, back and close show Idle 15. Walk uses Walk 1 and reach uses Raise 52. The mannequin has temporary proof skin and no hair or makeup. The integrated Three.js capture is separate.

The coat uses hip, thigh and hem bones without cloth simulation. The raised side of the coat can overlap the upper edge of the diagonal belt during a stride. The shoulder piece stays close to the collar at full reach. These samples do not establish collision clearance through every animation frame.
