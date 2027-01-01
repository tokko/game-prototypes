# Kyra 5 editable master

## Source and replay

Start with the unmodified Kyra 4 Blender scene. Its SHA-256 is `3769B1694164BB887227D9E8CC8E08C5E7B5D91E746CB6878E57ADDD92DF3E0D`. The stage script checks the topology of Kyra, Normal and Common before applying the edits. It uses their existing vertex and face order. Reopening the Kyra 5 file and applying the script a second time will fail that check.

Use Blender 5.3.1 with the source scene, the edit script and a fresh output directory.

```powershell
& $blender -b -t 10 --factory-startup $kyra4 --python-exit-code 1 --python "$stage/kyra5.py" -- "$output"
```

The output is `kyra.blend`. The reviewed file saved at 04:40:36 has SHA-256 `25396531508C2247F585C18E0F8FE7BDFDE53075F12AEE8A00E4FCB23BD5109B`. Blender may generate a different file hash when replaying the edits. The existing Kyra 4 body parameters and generator describe the starting mesh. This pass only requires the saved scene. It makes no calls to MPFB, DAZ or the Kyra generator.

## Editable changes

- **Kyra** retains Basis and corset_shaping at its existing value. The same displacement is applied to both keys. The revised jaw carries more width beneath the mouth, the underside is lifted away from the throat and the cheek transitions are relaxed over adjacent topology. The face paint softens the cheek highlight, grades the lower plane and deepens the orbital fold. The eyelid boundaries move together with the corneal edge and liner in Common. The revised brow strips project onto the forehead surface. The packed amethyst paint has a cool upper shadow and an offset catchlight. Its UVs remain anchored to the eyes during the lid change.
- **Normal** retains the original sweetheart outline and supporting volume. Vertical highlight breaks follow the panel seams. The shoulder facings and gold lapel bindings end at the princess seams, underneath the existing rolled trim. The back yoke drops into a shallow point and both back darts follow the underlying corset surface. Both solid underside polygons on the shoulder plates have been replaced with turned gold rims. A separate set of sleeve loops within Normal blends the upper arm, mantle and spine. A side insert bridges the bodice and yoke as the arm rises. The elbow and forearm have additional volume, with weights shared through the elbow and wrist.
- **Braid** contains three complete bundles. Their centre paths follow a tapered figure eight with the phases separated by one third of a cycle. The section rotates as each bundle turns. All three cross the same six bone regions. The hair darkens near the scalp, changes to mulberry at the first crossings and finishes with a brighter raspberry tassel. The clasp and point share the tip weights. The primary crown and loose curls remain from the previous scene.
- **Coat_L and Coat_R** each wrap from the centre back around the seat and side seam into a front return. Four hand-shaped cross sections control the width and hem angle. Separate fold creases, satin interiors and turned edges retain their own materials. Both sides retain the original independent hem chains and pin to the hip inside the diagonal belt.
- **Actions** retain the existing rig, names, durations and animation channels. The mantle turns a fraction of the forward arm arc. The curled fingers in Aim and Shot close as a group. The live game controls weapon alignment, contact IK and wrist rotation. The isolated action renders cannot demonstrate that final contact.

## Export and inspection

Keep the dressed support key active on the editable master. For export, use the existing game export procedure on an in-memory copy, reveal the alternate costume and equipment objects, apply the current key mixture on Kyra, and clear the rig action and pose basis before exporting all actions. The Blender edit script intentionally stops at the editable scene.

The matched proof set uses the supplied `kyra-portraits.py` with CPU Cycles and Khronos PBR Neutral. The supplementary `look.py` uses the same lighting with closer views of the braid, armhole and face. Render proofs reload the saved scene and do not resave it.

The isolated Aim view shows the new sleeve under the rim and the covered underarm. The upper ends of the two back seams extend slightly onto the yoke. The right sleeve approaches the forward rim closely in the raised pose. The cloth uses the existing animation chains, without dynamic collision solving. Check the game stills and moving contact poses separately before judging acceptance.

The matched Cast proof also shows the near thigh crossing the front return of the coat. A short sliver of the thigh strap is visible through the cloth in the front silhouette.
