# Kyra 7 proportion and garment edit

## Replay

The only inputs for this mesh pass are the composed revision 6 scene and `kyra7.py`. Use Blender 5.3.1 with the bundled Python and NumPy. The script depends on revision 6 topology. Start from the archived revision 6 scene with the authored Jump action already in place. Use a separate, existing output directory.

```powershell
& $blender -b -t 7 --factory-startup $kyra6 --python-exit-code 1 --python "$source/kyra7.py" -- "$output"
```

- Revision 6 input SHA-256 `DEEF78CBC658597454BAC43DDDB23A0EF64997520664049F335683FBA769B325`
- Frozen revision 7 mesh master SHA-256 `1F94C4805F0F7E851941E5B87A21AE482A6B5360E64F738FFEEEDC40F154D273`

The edit writes `kyra.blend`. The output hash identifies the specific reviewed file, and can vary when Blender reserializes the scene. The script changes no armature rest transforms, action keys or sockets. The final game master has a separate contact and animation pass after these edits.

## Landmark comparison

The front and rear reference views were cropped to crown-to-sole height, then compared with the same-height front and rear Cycles silhouettes. The candidate stands at a slight angle with a relaxed weight shift. The proportions below are visual estimates, not exact camera-matched measurements.

| Landmark | Sheet | Revision 6 | Revision 7 |
| --- | ---: | ---: | ---: |
| Front buckle centre, fraction down from crown | 39–40% | 44% | 40% |
| Upper boot band, fraction down from crown | 77% | 80% | 77% |
| Crown width divided by outer shoulder width | 0.53 | 0.41 | 0.49 |

The approved sweetheart contour, supported anatomy and fuller chest remain. The first five lower corset rings were recut below the cups, moving the waist break from 1.074 to 1.106 metres. The new diagonal belt sits about 70 mm higher at the centre. It shares the lower corset profile and skin weights, with rolled edges and a fitted facing to the trousers. Both buckles, the scabbard, guard, pouch and coat roots follow the new seat. The lower front darts follow the new panels. The two short gold darts on the back have been removed. The upper boot bands rise by 48 mm while the ankle and soles stay in place.

## Face, hair and silhouette

The mouth is slightly smaller with a softer seam. The cheek is filled and relaxed toward the jaw, the chin eased backward and the plane below the lower lip carried forward. The same edits affect both shape key layers. The eyes and brow positions are retained.

The crown widens across the main sweep, the first two plait crossings have more volume, and the pointed end broadens below the clasp. The temple under the disguise gains its own side hair panels. The shoulder plates lose 17.5 mm of maximum overhang on each side with a corresponding decrease in sleeve width. The high-shoulder hinge remains intact.

The coat has a new belt seat and two angled lower edges. The upper front returns gain additional clearance and share more weight with the rising thigh. The rear pleats retain their independent animated hem controls.

## Verification and limits

The frozen mesh was inspected in front, rear, profile, portrait, three-quarter, Cast and Run renders. Supplemental views covered the rear and frontal sword twist, raised shoulder, high knee, step and seated disguise. In the equal-height comparison the belt and boots now track the sheet more closely, with the crown still a little narrower relative to the armour. The rear coat split reads clearly. A high stride can still hide part of the sheathed weapon, the lower coat can look broad from the side, and the café sleeve can meet the lower edge of the velvet cap.

The optional `clearance.py` diagnostic reopens the saved mesh and checks both complete coat panels, including lining and edges, against posed leg and thigh-strap triangles (trouser faces between 0.30 and 0.89 m in rest coordinates, with at least one vertex below 0.875 m) at every integer frame of each action except Sit, where the panels are hidden. The frozen mesh had zero detected intersections in 738 panel checks across 369 sampled frames. This test excludes the upper pelvis, scabbard, pouch, other accessories, inter-panel contact, interpolated subframes, runtime IK and blends. A second run on the composed scene also returned zero intersections in 738 panel checks.

```powershell
& $blender -b -t 7 --factory-startup $kyra7 --python-exit-code 1 --python "$source/clearance.py" -- "$output"
```


