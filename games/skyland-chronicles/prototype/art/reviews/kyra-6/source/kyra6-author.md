# Kyra 6 mesh and action source

## Replaying the edit

The only inputs for this mesh pass are the frozen revision 5 master and `kyra6.py`. Use Blender 5.3.1 with the bundled Python and NumPy. Neither an add-on nor a precomputed motion file is required. The NPZ files produced during diagnostics were intermediate readouts. The edit computes its own contact surfaces from the scene. The script depends on revision 5 vertex order.

- Revision 5 source SHA-256 `25396531508C2247F585C18E0F8FE7BDFDE53075F12AEE8A00E4FCB23BD5109B`
- Revision 6 mesh master SHA-256 `BF3C59D52C732720E0AB65AAB02511A941F0616304E90B680FC31414351260C5`

Use an existing, separate output folder. Blender saves the scene as `kyra.blend`. The output hash identifies the specific reviewed file, and can vary when Blender reserializes the scene.

```powershell
& $blender -b -t 7 --factory-startup $kyra5 --python-exit-code 1 --python "$source/kyra6.py" -- "$output"
```

This produces the editable scene before the separate jump and runtime contact pass. The game export must use the composed master.

## What changed

**Riding coat.** Each forward return now spans the hip, the moving thigh and at most two hem bones. The rear pleats retain their independent hem chains. The cut increases room immediately below the belt, opens around the thigh and ends in a sharper, angled corner. The two sides have slightly different hem heights.

The edit evaluates the animated trousers and straps at two-frame intervals. It builds triangle trees from those surfaces and separates the hip and thigh contribution of each coat vertex from the movable hem contribution. Each trial rotates only the hem part of that blend about its posed root and introduces bounded lateral travel. It tries the smallest outward angle first, then eases large changes into adjacent keyframes. The result is baked into the existing hem root rotations and translations. The original Jump samples needed zero additional translation. No new bones, runtime collision system or morph targets are needed.

**Shoulder and glove.** The gilt edge rises at the front of the pauldron. The under-sleeve blends into the cap as the arm elevates. Each plate follows 44 percent of the shoulder rotation and rises by 12 mm times the lift factor. The velvet dress cap has more volume. At the elbow, separate weight profiles preserve the outer point and fold the inside locally. The wrist uses 86 percent of its former rotation in Idle, Walk and Run. Those three actions use 89, 69 and 52 percent of their prior finger rotations from knuckles to fingertips. The palm size, finger mesh, weapon grip actions and sockets remain unchanged.

**Face, hair and equipment.** The outer lids rise with the lashes and corneal boundary. Brow peaks are more angular and the cheek tapers into a slightly longer lower face. The original support key and sweetheart volume are intact. A faceted underlayer connects the area behind each ear to the braid root. The tapered braid and its bone chain remain intact. The gold back darts end where the pointed yoke meets the bodice. A wrapped grip, guard and pommel now follow the stowed scabbard.

## Inspection and remaining limits

The frozen master was reopened for a separate overlap check against the evaluated trouser and thigh-strap triangles. This checked the outer coat sheets, with the two panels counted separately. Of 124 panel samples across 62 poses, 123 had no detected intersection. The exception was Run frame 15, with 11 right-panel triangles touching the upper leg near the front return, rows 1–3 and columns 8–11. The test excluded the hidden riding coat in Sit.

The samples were the odd frames of Cast 1–23, Strike 1–21, Run 1–19 and Walk 1–25, plus frame 1 of Idle, Aim, Ride and Ward, Hurt 1/6/11, Jump 1/7/13/19, and Chute 1/9/17/25/33. They precede the separate jump edit and exclude animation blending, player-driven IK, coat lining and accessory contact.

All seven matched CPU Cycles renders were inspected. The large trouser patch previously visible in Cast has cleared. A short folded edge still shows beside the belt. The supplementary Aim and Strike renders show a continuous gold shoulder edge. In the seated costume a small peak of burgundy intrudes into the plum sleeve cap. The supplementary seated view checks the sleeve only. The game attaches and places the separate gown and weapons.

